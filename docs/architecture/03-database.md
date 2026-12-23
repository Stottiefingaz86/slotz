# 3. Database

Every table and field is listed in [reference/database.md](reference/database.md). This page explains how they are
stored, how they're read and written safely, and what to watch.

## The storage design

The platform talks to storage through one small interface, `Store` (`packages/platform/src/store.ts`):

```ts
get(table, id)          put(table, record)       del(table, id)
list(table, { where, from, to, desc, limit, offset })
count(table, { where, from, to })
lock(key, fn)           // optional: run fn holding a named lock
```

Every record is a plain JSON object with an `id`. Four stores implement it:

| Store | File | Used by |
|---|---|---|
| `PgStore` | `apps/server/src/postgres.ts` | production (Supabase) |
| `SqliteStore` | `apps/server/src/sqlite.ts` | a local server without `DATABASE_URL` |
| `IdbStore` | `packages/platform/src/idb.ts` | the in-browser demo |
| `MemoryStore` | `packages/platform/src/store.ts` | tests |

The same tests run against Postgres through PGlite (`packages/platform/test/*pg*.test.ts`).

### Physical layout in Postgres

One table per collection (42 tables), all with the same columns:

```sql
CREATE TABLE "<table>" (
  id          TEXT PRIMARY KEY,
  sk          DOUBLE PRECISION,      -- TEXT for games, seeds, accounts, stats, settings, heads, recons, affLogins
  "operatorId" TEXT, "playerId" TEXT, "gameId" TEXT, "status" TEXT, "day" TEXT, "roundId" TEXT, "campaignId" TEXT,
  doc         JSONB NOT NULL         -- the whole record
);
CREATE INDEX "<table>_sk" ON "<table>" (sk);
CREATE INDEX "<table>_<col>" ON "<table>" ("<col>", sk);   -- for each of the seven columns
ALTER TABLE "<table>" ENABLE ROW LEVEL SECURITY;           -- no policies: only the owner (the server) can read
```

- `sk` is the table's **sort key**, copied from one field of the record (`SORT_KEY` in `store.ts`: `createdAt` for
  rounds, `seq` for the ledger, `at` for events, and so on). Lists are ordered by it and `from`/`to` ranges compare it.
- The seven **indexed columns** are copied from the record when it has that field. A `where` on one of them uses its
  index (`(column, sk)`); a `where` on any other field compares inside the JSON (`doc -> 'field' = '…'::jsonb`), which
  is a scan. The code is written so hot paths filter on indexed columns (for example the alert sweep reads stuck
  rounds by `status`, never the whole table).
- `put` is an upsert (`INSERT … ON CONFLICT (id) DO UPDATE`) of the whole document. **Last writer wins**: a change is
  only safe from another change to the same record if both run under the same lock (below).
- Tables, indexes, row-level security and triggers are created by `PgStore.init()` on every start. There are no
  migration files: a new field needs nothing, a new table is a new entry in `SORT_KEY`, and a new indexed column would
  need an `ALTER TABLE` added to `init()`.
- `tools/platform/schema-sql.ts` prints the same schema as SQL (`docs/supabase/schema.sql`);
  [`docs/supabase/README.md`](../supabase/README.md) describes setting up Supabase.

### Append-only tables

`ledger` (every money movement) and `audit` (every staff and system action) refuse `UPDATE` and `DELETE` with a
trigger:

```sql
CREATE FUNCTION slotzi_append_only() RETURNS trigger AS $$
  BEGIN RAISE EXCEPTION 'append-only table: %', TG_TABLE_NAME; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER ledger_append_only BEFORE UPDATE OR DELETE ON ledger FOR EACH ROW EXECUTE FUNCTION slotzi_append_only();
```

`PgStore.put` inserts into these two without `ON CONFLICT`, so writing an existing id fails rather than replacing it.

## Hash chains (ledger and audit log)

Each `ledger` and `audit` entry has a sequence number `seq`, the previous entry's hash `prev`, and its own `hash`:
`hash = SHA-256(prev + canonical JSON of the entry)` (`chain.ts`). The head of each chain (last `seq` and `hash`) is
kept in `heads` (ids `ledger`, `audit`).

- **Appending** (`Platform.chainAppend`) runs under the lock `chain:ledger` or `chain:audit`: read the head, write the
  entry, write the new head. If the server stopped between the two writes, the next append finds the entry past the
  head and moves the head forward first.
- **Checking** (`verifyChain`, the `verify` job every 6 hours, and on demand in System → Game server jobs) re-hashes
  every entry in order. Any change, insertion or deletion shows the first broken `seq`. A broken chain raises an audit
  entry `chain.broken`. The result is kept in `heads` as `verify:ledger` / `verify:audit`.
- The ledger has one entry per money movement or change of its state (a pending win, then the same win paid), so
  balances can be rebuilt from it.

**Cost:** the ledger chain is one global lock. Every money movement on the whole casino (bets, wins, deposits,
rakeback claims, tips) waits its turn for `chain:ledger`, and each append is three database round trips (head, entry,
new head). This is the main throughput limit; see [Scaling](17-scaling-and-internal-services.md#1-the-ledger-chain-lock).

## Locks

`Platform.withLock(key, fn)` (`platform.ts`) first queues calls with the same key inside the process, then, when the
store has `lock` (Postgres), takes a Postgres advisory lock on `hashtextextended(key, 0)` on a dedicated pooled
connection for the length of `fn`. So the same key is safe across several server instances sharing a database.

| Lock key | Held while |
|---|---|
| `ses:<sessionId>` | every game call on one game session (no double spend, no nonce reuse) |
| `sports:<playerId>` | placing, cashing out or settling a player's sports bets |
| `chain:ledger`, `chain:audit` | appending to a hash chain |
| `profile:<playerId>` | updating a player's CRM profile |
| `wallet:<operator>:<player>` | saving a player's withdrawal address |
| `cashreq:<id>`, `cashgive:<id>`, `pay:<id>`, `refund:<player>` | cash requests, payments, refunds |
| `rain:<id>`, `tip:<id>`, `raffle:<id>`, `chat:<op>:<player>` | rain, tips, raffle, chat posting |
| `approvals`, `settings-emails`, `mail:<key>`, `link:<id>`, `visit:<id>`, `cx:<player>` | settings and tracking |

**Balances** are additionally queued per account inside the process by `InternalWallet` (`wallet.ts`), because a
player's balance can be changed under different locks at once (two game tabs, a spin while a sports bet settles).
That queue is per process: with more than one server instance the balance change must become one atomic SQL statement
(see [Scaling](17-scaling-and-internal-services.md#2-balances-across-instances)).

Every advisory lock holds a pooled connection while it waits and while it runs, and `PG_POOL` is 8 in production. Lock
waits therefore also consume connections.

## Money in the database

- **Amounts are integers in micros** (1 unit = 1,000,000). The casino's currency is USDT (1:1 with USD); other
  currencies convert with `settings.fxToUsd`.
- **Balance:** `accounts`, id `<playerId>|<currency>`, field `balance`. Changed only by `InternalWallet`
  (`debit`, `credit`, `rollback`, `adjust`), never below zero.
- **Every movement:** `txs` (id = the call's `txId`, e.g. `<roundId>:bet`, `<roundId>:win`; status `ok`, `pending`,
  `failed`), and one or more `ledger` entries per tx.
- **Every bet:** `rounds` (status `open` → `debited` → `closed`, or `failed`, `rolledBack`). Sports bets are rounds with
  `gameId: 'sports'` plus a `sportsBets` record with the legs.
- **Idempotency:** a wallet call whose `txId` is already `ok` returns the earlier result and moves nothing.
- **Daily totals:** `stats` (per operator, game, currency and day) and `recons` (each day's reconciliation result).

## The `heads` table (small key–value records)

`heads` holds chain heads and many small pieces of state, each `{ id, seq, hash, at, detail? }`:

| id | What it is |
|---|---|
| `ledger`, `audit` | chain heads |
| `verify:ledger`, `verify:audit` | the last chain check's result |
| `job:<name>` | each background job's last run: ok or error, how long, its result |
| `launches` | games already announced as launched |
| `features` | features already announced (What's New, the bell) |
| `stack:<playerId>` | Bet Stacks: when the player last finished a stack and which picks they've seen |
| `offerday:<playerId>:<YYYY-MM-DD>` | Bet Stacks boosts accepted today |
| `refinvt:*`, `refinv:*` | Refer-A-Friend invitations |
| `pctry:*` | player country cache |
| `mention:*` | chat @mention email throttling |
| `tourann:*` | tournament announcements sent |

## Data kept, and for how long

| Data | Kept |
|---|---|
| Money: `accounts`, `txs`, `ledger`, `rounds`, `payments`, `sportsBets`, `stats`, `recons` | forever (regulatory record) |
| `audit` | forever |
| `events` (the CRM activity stream) | 90 days (`EVENT_DAYS`, the `events` job deletes older ones; profiles keep running totals) |
| `sportsHist` (price history for charts) | 3 days |
| `chatLines` | not deleted; the chat shows the latest 60 per room |
| `mails`, `visitors`, `cxSignals`, `surveyAnswers`, `alerts` | not deleted |
| `adminSessions` | until signed out or expired; removed when a staff member is removed |

**Erasing a player** (GDPR, Player 360 → Delete or Erase): email, name, password hash, 2-step secret, notes, tags,
country and devices are removed and the account is closed. Money and play records stay but no longer name them.
Refused while they have a balance, a game in play or a payment waiting. **Exporting** a player's data
(`exportPlayer`) gives one file with their account (without secrets), transactions, rounds, activity, payments and
messages.

## Growth and indexes to add

The largest tables grow with play: `rounds`, `txs` and `ledger` get at least one row per bet (two or three for a
winning bet), `events` several per session. Things a database review should know:

- Queries that filter on a field that isn't one of the seven indexed columns scan inside JSON. Most such queries are
  bounded by an indexed column first (`playerId`, `status`), but reports that read a period read every row in it. The
  back office caches heavy reports for a few minutes (BI, breakdown, audience, CX, affiliates).
- Useful indexes to add as data grows: `rounds (doc->>'playMode')`, `txs (status)` is already covered,
  `events (doc->>'type', sk)`, and `players ("operatorId", (doc->>'email'))`: player sign-in finds the account by
  operator (indexed) and email (inside the JSON), so today it scans every house player. Email uniqueness is checked
  in code, not by a database constraint.
- `list` with a large `offset` is used for paging in a few back-office tables; keyset paging on `sk` would be needed at
  scale.
- There's no partitioning. `rounds`, `txs`, `ledger` and `events` are the candidates (by month).
