# Slotzi platform (RGS, lobby, back office): v1, 6 Dec 2026 · updated 14 Dec 2026

One TypeScript core runs in two places:
- **Server** (`apps/server`): the real RGS that operators integrate with. Node + SQLite (`node:sqlite`, no native deps); the store is an interface, so Postgres can replace it.
- **Browser** (`packages/platform/src/client.ts`): the same core on IndexedDB, seeded with demo data. The published demo uses this; it switches to the server automatically when `/api/health` answers.

## Pieces

| Path | What |
|---|---|
| `packages/platform/src/platform.ts` | The RGS: operators, catalogue, sessions, provably fair rounds, wallet debit/credit/rollback, retry of pending wins, replays, verification, daily rollups, admin users and roles, audit log |
| `packages/platform/src/wallet.ts` | `InternalWallet` (ledger we hold) and `SeamlessWallet` (operator holds funds; signed HTTP calls with retries) |
| `packages/platform/src/walletCheck.ts` | **Wallet test harness**: go-live checks against an operator's seamless wallet |
| `packages/platform/src/sandboxWallet.ts` | `sandbox://reference` (a correct wallet) and `sandbox://naive` (the common mistakes), for demos and comparison |
| `packages/platform/src/dispatch.ts` | RPC surface for our web apps: `game.*`, `lobby.*`, `admin.*` (role-checked) |
| `packages/platform/src/gameRgs.ts` | Game-side client: `?session=` plays through the platform, `?replay=` replays a round |
| `apps/server/src/main.ts` | HTTP server: operator API (`/v1/*`, signed), RPC (`/api/*`), mock operator wallet, static site |
| `apps/server/src/books.ts` | Full maths from `games/<id>/build`: lookup tables in memory, books unpacked once with a byte index for replays |
| `apps/web` | Lobby (`index.html`) and back office (`admin/`) |
| `tools/platform/build.sh` | Builds catalogue, demo seed, lobby, back office and every game into `apps/web/dist` |
| `tools/platform/operator-demo.ts` | Example operator integration (signing, launch, play, lookup, history) |
| `tools/operator/wallet-check.ts` | CLI for operators to run the wallet check against their own endpoint |

## Run it

```bash
./tools/platform/build.sh                       # site into apps/web/dist
cd apps/server && ADMIN_PASSWORD=… PUBLIC_URL=https://rgs.example.com/ npm start
# or just serve apps/web/dist statically for the in-browser demo
```
Env: `PORT` (8080), `DATA_DIR`, `WEB_DIR`, `GAMES_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PUBLIC_URL`.

## Operator API (v1)

Every request carries `X-Operator-Id`, `X-Timestamp` (ms) and `X-Signature = hex(HMAC_SHA256(secret, timestamp + "." + payload))`. The payload is the JSON body for POST and the path + query string for GET. Requests older than 5 minutes and calls from addresses outside the IP allow-list are refused.

| Call | Purpose |
|---|---|
| `POST /v1/sessions` `{ playerId, gameId, currency, mode?: real\|fun, country?, lobbyUrl? }` | Returns `{ sessionId, launchUrl, expiresAt }` |
| `GET /v1/games` | Catalogue for this operator: RTP variant, volatility, max win, bonus buy, art |
| `GET /v1/rounds/{id}` | Round, replay URL and fairness check |
| `GET /v1/players/{playerId}/rounds?limit=` | Player history |
| `GET /v1/reports/daily?from=&to=` | Daily GGR rows for reconciliation |

**Seamless wallet** (we call the operator): `POST {walletUrl}/balance|debit|credit|rollback`, signed the same way. The body includes `txId` (stable across retries), `roundId`, `gameId`, `sessionId`, `currency`, `amount` in micro-units (1,000,000 = 1.00) and `type`. Rollbacks carry `refTxId`.
- Reply `{ balance }` or `{ error: INSUFFICIENT_FUNDS | INVALID_SESSION | LIMIT_EXCEEDED }`.
- Bets are not retried; an unknown debit outcome is rolled back.
- Wins and rollbacks retry with backoff, then every 15 s until acknowledged. The back office shows these as "win pending".

## Limits (per operator)

- `minBet`, `maxBet` (USD-equivalent micros).
- `maxWinX`: cap on a round's payout as a multiple of the stake (0 = the game's own max).
- **`maxWin`**: cap on any one round's payout as an amount (USD-equivalent micros; 0 = none). New operators default to **250,000 USD**. `winCap()` takes the lowest of game max, `maxWinX` and `maxWin ÷ stake`, and every game respects it:
  - **slots / Plinko / Wheel**: the payout is capped;
  - **Crash**: a bet's auto cash-out is set at the cap (a lower auto target the player chose is kept);
  - **Chicken**: the crossing pays out automatically when the next multiplier reaches the cap ("Max win reached").
- The game shows "Max win per round: X" in its rules, from `authenticate.maxWinAmount` in the session currency.

## Wallet check (go-live harness)

15 checks against an operator's wallet, using their secret and a funded test player. It moves 0.01 amounts and reverses them.
1. Reachable; balance returned in integer micros; test player funded.
2. Rejects a bad signature (**fail** if not) and stale timestamps (**warn**).
3. Debit, and idempotent debit on `txId` (a retry must not charge twice).
4. Credit, and idempotent credit.
5. Rollback refunds the bet; rollback is idempotent.
6. A rollback of a bet the wallet never took pays nothing (otherwise a timed-out bet is refunded twice).
7. INSUFFICIENT_FUNDS on a bet above the balance.
8. Six-decimal precision (a 0.123457 bet).
9. Unknown player refused (**warn**).
10. p95 latency (warn above 500 ms, fail above 1.5 s).

Run it from the back office (operator page → **Wallet check**, which accepts `sandbox://reference` and `sandbox://naive` for demos) or with the CLI:
```bash
WALLET_URL=https://wallet.casino.example/slotzi OPERATOR_ID=… OPERATOR_SECRET=… PLAYER_ID=test-player-1 CURRENCY=USDT \
  npx tsx tools/operator/wallet-check.ts
```
Each run is written to the audit log.

## Rounds

1. Validate the session, operator, game, bet limits (USD-equivalent) and player.
2. Pick the outcome: `HMAC_SHA256(serverSeed, clientSeed:nonce:cursor)` → ticket → weighted book from the lookup table for the session's RTP variant.
3. Debit the stake, then credit the win (capped by `winCap`), then close. Write ledger txs (`{round}:bet`, `{round}:win`, `{round}:rb`).
4. Roll up into daily stats (operator × game × currency): turnover, wins, expected wins at theoretical RTP, features, bonus buys, big wins, players.

Players rotate their seed in the game's Fairness tab; the browser re-checks every ticket. Support can verify any round in the back office and open a replay.

## Back office

- **Roles:** owner, admin, finance, support and viewer; actions are checked on the server.
- **Dashboard:** KPIs vs the prior period, GGR and RTP by day, by game and by operator, live rounds, big wins, wallet incidents with retry.
- **Games:** status for every operator at once.
- **Operators:** settings, limits (including max win per round), IP allow-list, credentials with secret rotation, **wallet check**, and per-game enable, RTP variant and bonus buy.
- **Players:** search, block, balance adjustment (logged).
- **Rounds:** filters, transactions, verify, replay.
- **Reports:** CSV export.
- **Audit log** and **Team & settings** (reporting FX rates, big-win threshold).

## Not built yet

- Free rounds / campaigns API
- Multiplayer Crash (one shared round, live bets and cash-outs feed)
- Progressive and network jackpots
- Tournaments and drops
- Postgres store + horizontal scaling
- Rate limiting
- 2FA for back-office users
- Multiple RTP variant builds per game (94/92)
- Per-market config
- Responsible-gambling hooks (reality check, session timer)
- Sound for the originals
- Hosting (e.g. AWS: container + managed Postgres + CDN for game assets)
