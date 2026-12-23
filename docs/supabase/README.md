# Setting up the Raw Casino database on Supabase

This is everything Cursor needs to set up the database. (The server creates the same tables itself on start, so this is
only needed to prepare a database ahead of time. Full database documentation: [`../architecture/03-database.md`](../architecture/03-database.md).) The server is not connected yet (that is a Render step for
another day); this only prepares the database so it is ready.

## What to paste into Cursor

> Set up the database for Raw Casino in my Supabase project. The exact schema is in `docs/supabase/schema.sql` in this
> repo: run that file as it is, with no changes. Do not rename tables or columns, do not add columns, do not split the
> `doc` column into separate columns, and do not add foreign keys: the server reads and writes these tables directly and
> expects exactly this shape.
>
> After running it:
> 1. Check there are 42 tables in the `public` schema (listed below), and that Row Level Security is ON for every one of
>    them with NO policies.
> 2. Check the triggers `ledger_append_only` and `audit_append_only` exist (they stop anyone editing or deleting money
>    and audit records).
> 3. Turn off the Data API (Project Settings → API), or confirm the `anon` and `authenticated` roles can't read any of
>    these tables. Players never talk to Supabase directly; only our server does.
> 4. Don't create any Supabase Auth users, storage buckets, edge functions or seed data. The casino has its own sign-in.
> 5. Tell me the region the project is in.
>
> Never show or paste the database password or connection string in chat.

## The tables (42)

| Table | What it holds |
|---|---|
| operators | the casino itself (the "house" operator): currencies, limits, game settings |
| games | the game catalogue and each game's settings |
| players | player accounts: sign-in, status, VIP, missions, mobile, survey state |
| sessions | game sessions (a player in a game) |
| seeds | provably-fair seeds |
| rounds | every round played: stake, win, outcome |
| txs | wallet transactions: bets, wins, deposits, bonuses, adjustments |
| accounts | wallet balances |
| stats | daily totals per game and currency |
| admins | back-office staff |
| adminSessions | staff sign-ins |
| audit | the audit log of every staff and system action (append-only) |
| settings | everything set in the back office (content, promotions, segments, campaigns, surveys, missions, boosts…) |
| ledger | the money ledger, hash-chained (append-only) |
| heads | the latest hash of each chain |
| recons | daily reconciliations |
| freeRounds | free spins granted to players |
| hooks | outgoing webhooks waiting to be sent |
| packs | booster packs |
| packOpens | booster packs opened |
| tourEntries | tournament entries |
| events | player activity (for the CRM and alerts) |
| profiles | each player's behaviour profile (deposits, play, VIP progress, time on site, location) |
| payments | deposits and withdrawals |
| rains | chat rains |
| creds | passkeys |
| devices | devices seen (security) |
| messages | staff messages to players |
| alerts | back-office alerts |
| visitors | visitors before they sign up (landing → sign-up funnel) |
| affLogins | affiliate partner-area sign-ins |
| cxSignals | chat messages with their mood (Player experience) |
| surveyAnswers | survey answers |
| links | tracked marketing links (`/go/<code>`) |
| spend | ad spend entered by staff (cost per sign-up) |
| mails | each player email sent, with opens and clicks |
| cashRequests | players' requests for cash while there's no cashier |
| chatLines | chat messages, including shared bets, wins and levels |
| raffles | Weekly Raffle draws |
| raffleEntries | raffle tickets per player per draw |
| sportsBets | sports bets and their legs |
| sportsHist | sports price history for charts (3 days) |

Every table has the same shape: `id` (primary key), `sk` (the sort key: a time, a sequence number or a date), seven
indexed columns pulled out of the record for fast lookups (`operatorId`, `playerId`, `gameId`, `status`, `day`,
`roundId`, `campaignId`), and `doc`, the whole record as JSONB. New fields never need a database change: they live in
`doc`.

## Security, in short

- **Row Level Security is on for every table, with no policies.** Supabase's public keys (`anon`, `authenticated`) can't
  read or change a single row. Our server connects as the database owner, which RLS doesn't apply to.
- **The ledger and the audit log refuse updates and deletes** at the database, even from the owner (a trigger).
- **The connection string is a secret.** It goes only into Render's Environment settings as `DATABASE_URL` (with
  `?sslmode=require` on the end), never into the code, chat, Cursor or a file in the repo.

## Later: connecting the server (Render, another day)

1. In Supabase: Connect → **Session pooler** → copy the connection string, add `?sslmode=require`.
2. In Render: Environment → `DATABASE_URL` = that string → redeploy.
3. The server runs the same schema on start (it's safe to run twice) and starts writing to Supabase.
4. Pick the Supabase region nearest the Render server, and turn on backups (point-in-time recovery before real money).

## If the tables ever change

The schema comes from the server code (`apps/server/src/postgres.ts`). Regenerate this file with:

```
npx tsx tools/platform/schema-sql.ts > docs/supabase/schema.sql
```
