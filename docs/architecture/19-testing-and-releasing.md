# 19. Testing and releasing

## Automated tests

Vitest, 387 tests in 63 files (23 Dec 2026), all passing. Run with `npx vitest run`.

| Where | Covers |
|---|---|
| `packages/platform/test/` (49 files) | the platform through `dispatch()` and directly: rounds and settlement for every game, wallets and the ledger (`walletRace.test.ts`: overlapping bets, every movement in the ledger, spending never below zero), withdrawals and approvals, crash/chicken/blackjack/dice maths and recovery, free rounds, promotions, VIP and missions, raffle (also on Postgres via PGlite, `rafflepg.test.ts`), rain, referrals, CRM and profiles, emails, alerts, operator API and webhooks, security (passwords, 2-step, sessions) |
| `packages/platform/src/*.test.ts` (10 files) | the sportsbook (OpticOdds feed parsing, placing, limits, Bet Stacks offers), chat sharing, boosts, wager totals, email alerts, revenue reports |
| `packages/math/test/` (3 files) | slot maths: simulation, books, provably fair |
| `apps/web/test/` (1 file) | 2-step codes (TOTP) against the RFC 6238 test vectors |

Tests use `MemoryStore` (fast), a delayed store where timing matters, or PGlite (real Postgres in process) for SQL
behaviour. Time is injected (`now: () => …`), so time-dependent rules (cool-downs, expiries, daily limits) are tested
without waiting.

## Type checks

```
npx tsc -p packages/platform --noEmit    # src only must be clean (test files have known loose types)
npx tsc -p apps/web --noEmit
npx tsc -p apps/server --noEmit
```

## Continuous integration (`.github/workflows/ci.yml`)

On every push to `main` and every pull request: `npm ci`, all tests, the three type checks, and
`npm audit --omit=dev --audit-level=high`. Any failure blocks the merge. (The audit step was failing on `nodemailer`
until it was upgraded on 23 Dec 2026.)

## Slot maths

`packages/math` simulates each slot for millions of spins and builds its certified tables with fixed seeds; the PAR
sheet (RTP, hit rate, volatility, feature frequency) comes from the same run. The server refuses any table whose
SHA-256 doesn't match ([Casino and RGS](06-casino-and-rgs.md#slot-maths-from-spec-to-production)).

## Running locally

```
npm ci
bash tools/platform/build.sh                 # the site and every game into apps/web/dist
npx tsx apps/server/src/main.ts              # SQLite in apps/server/data, serves the site on :8080
# optional: PORT, DATA_DIR, OPTICODDS_API_KEY (or OPTICODDS_BASE to a stand-in feed), STAFF_MFA=off, TEST_TOOLS=on
```

`docker-compose.yml` runs the server with a local Postgres for testing the production store.

## How changes are released today

1. Changes are made and committed on a working branch, tested with the suite above and checked by eye on a local
   preview (the built site served on localhost against a local server and a stand-in sports feed). UI changes are
   built from the reference designs in [`docs/design/README.md`](../design/README.md) and checked by the
   `design-reviewer` agent first.
2. Chris reviews the local preview on desktop and phone.
3. Chris merges and pushes to `main` himself.
4. CI runs; Vercel builds the site and Render builds and deploys the server automatically.
5. Chris checks production.

There is no staging environment and no automated browser test suite in CI. Both are worth adding before a larger team
works on it: a staging Render service and Supabase project fed from a `staging` branch, and Playwright tests of the main
journeys (sign up, deposit request, play a slot, place a sports bet, claim a reward, back office sign-in).

## Rolling back

Render keeps previous deploys: "Rollback" in its dashboard returns the server to an earlier image in about a minute.
Vercel can promote an earlier deployment the same way. The database has no down-migrations (tables only ever gain
fields), so an older server runs against a newer database; new fields are ignored by older code.
