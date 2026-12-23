# Slotzi RGS

> The full, current architecture and operations documentation is in [`docs/architecture/`](architecture/README.md)
> (written from the code on 23 Dec 2026). Where this page and that folder disagree, the folder is current.

The remote game server: it owns game sessions, draws every outcome, validates
every bet, moves money through the operator's wallet, finishes interrupted
rounds, reconciles with operators and keeps tamper-evident logs. Game clients
only display what it decides.

| Piece | Where |
|---|---|
| Platform (all game and money logic) | `packages/platform/src/platform.ts` |
| RPC for our own apps (game, lobby, back office) | `packages/platform/src/dispatch.ts` → `POST /api/{scope}/{method}` |
| Server: operator API, jobs, rate limits, static files | `apps/server/src/main.ts` |
| Storage | `apps/server/src/postgres.ts` (production), `sqlite.ts` (development) |
| Certified maths loader | `apps/server/src/books.ts` |
| Hash chains | `packages/platform/src/chain.ts` |
| Tests | `packages/platform/test/rgs.test.ts` (runs on in-memory and embedded Postgres) |

## Demo vs production

The public demo site is static: the same platform code runs **in the browser**
on IndexedDB, so the lobby and back office work without a server. That is fine
for fake money and never for real money.

A production build sets `VITE_RGS_ONLY=1` (`npm run build:prod`, and the
Dockerfile does it). Its games and lobby **refuse to start without the RGS**;
they never fall back to the browser. Outcomes, seeds and balances then exist
only on the server.

## Sessions

* Operators create a session with a signed `POST /v1/sessions`; the game is
  launched with `?session=<token>`.
* Sessions expire after 12 hours (`INVALID_SESSION`).
* **One call at a time per session.** Every game call takes a lock on its
  session (in-process, plus a Postgres advisory lock when several RGS instances
  share a database). Two requests can never interleave, so there's no double
  spend and no nonce reuse.

## Round lifecycle

```
open ──debit ok──▶ debited ──win credited / no win──▶ closed
  │                   │
  │ debit declined    │ win not acknowledged ──▶ debited + WIN_PENDING ──retry──▶ closed
  ▼                   ▼
failed            (abandoned) ──recovery──▶ closed (completed) │ voided (stakes refunded)
  │
  └ debit outcome unknown ──▶ rollback ──▶ rolledBack
```

* **Outcome first, money second.** Each outcome is drawn from the player's seed pair:
  `HMAC(serverSeed, clientSeed:nonce)` picks a row of the certified lookup
  table. The server seed is committed by its hash before play and revealed on
  rotation, so players can verify every round.
* **Bet validation.** Checks cover operator status, game enabled, player not
  blocked, currency enabled, and min/max bet in USD-equivalent. Max win is checked
  per round (stake multiple and amount). Each game also validates its own moves:
  blackjack actions, chicken lanes and crash cash-out timing.
* **Idempotent money.** Every wallet call has a stable `txId`
  (`<roundId>:bet`, `:win`, `:double`, `:split`, `:insurance`, `:rb`…).
  Operators must treat a repeated `txId` as the same transaction.

## Settlement

| Case | What the RGS does |
|---|---|
| Debit declined (funds, limits) | Round `failed`, nothing to undo |
| Debit timed out / unknown | Rollback sent (`refTxId` = the bet), round `rolledBack` |
| Win not acknowledged | Tx `pending`; **payment retry** job re-sends with back-off (15 s, 30 s, 1 min … up to the policy gap) until the wallet confirms; after *N* attempts it's flagged for review in the back office (it keeps retrying) |
| Free-spin win | Credited like any win, with `promo: { grantId, campaignId }` so the operator can apply bonus rules |

## Interrupted sessions

| Game type | On reload / relaunch | If the player never comes back |
|---|---|---|
| Slots, scratch, plinko, wheel (one call) | Outcome and money are already settled. A **feature round** (free spins, bonus) the player didn't see to the end is **replayed** on the next launch (`authenticate → resume`), then marked `seen` | A round stuck mid-settlement (server crash) is **repaired** after `repairAfterSec`: stake confirmed → win paid; stake unconfirmed → refunded |
| Blackjack, chicken (several calls) | A new session for the same player and game **adopts the hand or crossing** in progress | After `autoCompleteAfterMin`, **completed** (blackjack declines insurance and stands; chicken cashes out the lanes crossed, or refunds if none) or **voided** (all stakes refunded). The policy decides which |
| Crash | Rejoin shows the running round | Settled at its crash point once it has crashed |

Admins can also **Complete** or **Void** any unfinished round from the back
office (reason required). Every resolution is stored on the round (`resolution`)
and in the audit trail.

## Reconciliation

* **Reconciliation job (hourly):** for every operator, yesterday (final) and today (so far):
  totals per currency (bets, wins, refunds, net), pending and declined payments,
  unfinished rounds, and every round whose stake/win doesn't equal the sum of
  its transactions.
* **Operator side:** pull our ledger with `GET /v1/transactions?day=`, push
  theirs with `POST /v1/reconciliation`. The RGS matches line by line:
  *missing at operator*, *not in our ledger*, *amount differs*, *type differs*.
  The same match can be run in the back office by uploading their CSV.

## Audit trail and money ledger

* **Audit trail:** every back-office, operator-API and system action, including
  logins, settings changes, round resolutions, free-spin grants and job runs.
* **Money ledger:** one entry per wallet transaction and per change of its state.
* Both are **hash chains**: each entry stores the previous entry's hash, and its
  own hash = `sha256(prev | canonical JSON)`. The **chain check** job (every 6 h,
  or on demand) recomputes every link and reports exactly where a chain breaks.
* On Postgres both tables have triggers that **refuse UPDATE and DELETE**.

## Certified maths

Each game's `games/<id>/build` holds books and lookup tables with their
`lookupSha256`. The server **refuses to load a lookup table that doesn't match
its hash**, so the maths in production is exactly what was certified. Books are
release artefacts. They are never regenerated on deploy.

## Free spins (operator-granted)

* `POST /v1/freerounds` with
  `{ playerId, campaignId, gameIds[], currency, bet (micros), count, expiresInDays | expiresAt, externalRef? }`.
  Grants are idempotent on `externalRef`.
* `GET /v1/freerounds?playerId=&campaignId=` and `DELETE /v1/freerounds/:id`.
* The game shows "FREE SPINS 3 of 10 · $1.00 each · won $4.20". Each spin costs
  nothing, its bet is fixed by the grant, and one spin is used before the outcome
  is drawn. A voided free spin is given back. Grants expire automatically.

## Operator API (signed)

Headers on every request: `X-Operator-Id`, `X-Timestamp` (ms), `X-Signature` =
`hex(HMAC_SHA256(secret, timestamp + "." + payload))`. The payload is the JSON
body, or the path and query for GET/DELETE. Stale timestamps and IPs outside
the allow-list are rejected.

| Method | Path | |
|---|---|---|
| POST | `/v1/sessions` | launch a game for a player |
| GET | `/v1/games` | catalogue with this operator's RTP variant |
| GET | `/v1/rounds/:id` | round, replay URL, fairness check |
| GET | `/v1/players/:id/rounds` | a player's recent rounds |
| GET | `/v1/reports/daily?from=&to=` | daily rows |
| GET | `/v1/transactions?day=&offset=` | our ledger for reconciliation |
| POST / GET | `/v1/reconciliation` | send your report / read the result |
| POST / GET / DELETE | `/v1/freerounds` | free spins |
| GET | `/v1/settlements?after=` | live feed of every money movement after a cursor |
| GET / PUT | `/v1/webhook` | webhook settings |
| POST | `/v1/webhook/test` | send a signed test event |
| GET | `/v1/webhook/deliveries` (+ `POST …/{id}/resend`) | delivery log |

The endpoints are described once in `packages/platform/src/apiSpec.ts`. The back office
Developers page, `sdk/openapi.json`, the SDK READMEs and `sdk/INTEGRATION.md` are generated
from it (`tools/platform/sdk-pack.ts`), and a test checks every documented endpoint is answered.

## Webhooks

Events pushed to the operator as they happen: `round.settled`, `win.big`, `round.resolved`,
`freerounds.granted|used|completed|expired|cancelled`, `payment.review`. Signed like every
call, with `X-Slotzi-Event` and a unique `X-Slotzi-Delivery`. Anything but a 2xx is retried
(10 s doubling to 1 h, 20 attempts); every delivery is listed in the back office with a Resend.

## SDKs and the integration pack

`sdk/typescript` (Node 18+, Deno, Bun; no dependencies) and `sdk/php` (PHP 7.4+, one file)
cover every endpoint plus `verifyWebhook` and `verifyWalletRequest` for what we send the
operator. Both are tested end to end against a running RGS. The back office Developers page
zips them per operator with the guide, the OpenAPI file and the operator's connection settings
(never the secret).

## Media packs

The back office Media page packs every live game's logo, lobby art, banners, desktop and
phone screenshots and a fact sheet (`tools/platform/media_shots.py` takes the screenshots,
`tools/platform/media.py` writes the index).

**Seamless wallet (operator implements):** `POST {walletUrl}/balance|debit|credit|rollback`,
signed the same way by us, body `{ txId, roundId, gameId, sessionId, playerId, currency, amount, type, refTxId?, promo? }`,
reply `{ balance }` or `{ error: INSUFFICIENT_FUNDS | LIMIT_EXCEEDED | INVALID_SESSION }`.
The **wallet check** in the back office runs these calls against an operator's
endpoint before go-live.

## Background jobs

| Job | Every | |
|---|---|---|
| Payment retry | 15 s | pending wins and refunds, with back-off |
| Round recovery | 30 s | repair, complete or void unfinished rounds; expire free spins |
| Reconciliation | 1 h | operator-days |
| Chain check | 6 h | audit trail and money ledger |

Each run is recorded and shown on **RGS health** in the back office, where any
job can be run on demand. With several instances, set `JOBS=off` on all but one.

## Rate limits

Per IP: admin login 8 attempts then 1 per 5 s; game calls 20/s (burst 60);
other app calls 10/s (burst 40); operator API 50/s (burst 200). Over the limit → `429`.

## Deploying

Vercel hosts only the static demo. The RGS needs an always-on Node host and Postgres.

* **Locally, production-like:** `ADMIN_PASSWORD=… docker compose up --build` →
  http://localhost:8080/admin/
* **Fly.io:** `fly.toml` (always-on machine, readiness check on `/api/ready`),
  `fly postgres create && fly postgres attach`, `fly secrets set ADMIN_PASSWORD=… PUBLIC_URL=…`,
  `fly deploy`. Railway, Render or AWS ECS + RDS work the same way with the Dockerfile.
* Environment: see `.env.example`. Production needs `MOCK_OPERATOR=off`.

## Before real money

Done in code: everything above, with 101 automated tests. Still outside the code:

1. **Hosting decision**, then Postgres backups and point-in-time recovery.
2. **Secrets** (operator secrets, admin passwords) in the host's secret store;
   server seeds encrypted at rest.
3. **Monitoring and alerts** on `/api/ready`, job failures and payments flagged for review.
4. **Load test and penetration test.**
5. **Certification:** RNG and each game's maths by an accredited lab (GLI,
   iTech Labs or BMM), per target market. This has to be booked with the lab.
