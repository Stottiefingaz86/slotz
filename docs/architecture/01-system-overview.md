# 1. System overview

## The pieces

```mermaid
flowchart LR
  subgraph Browser["Player's browser"]
    L["Lobby + sportsbook<br/>(apps/web/src/lobby.ts, sports.ts)"]
    G["Game client in an iframe<br/>(games/&lt;id&gt;/client)"]
    BO["Back office<br/>(apps/web/src/admin.ts)"]
  end
  subgraph Vercel["Vercel (rawcasino.io)"]
    S["Static web build<br/>apps/web/dist"]
    MW["Edge middleware<br/>middleware.ts: adds country/region/city"]
  end
  subgraph Render["Render (raw-casino-server, Docker, Frankfurt)"]
    API["Node server<br/>apps/server/src/main.ts"]
    P["Platform logic<br/>packages/platform (Platform class)"]
    J["Background jobs<br/>(timers in the same process)"]
  end
  DB[("Supabase Postgres<br/>42 tables, JSONB")]
  OO["OpticOdds<br/>REST + streams"]
  EM["Resend or SMTP"]
  TW["Twilio Verify"]
  CF["Cloudflare Turnstile"]
  SE["Sentry"]
  WH["Slack / Mattermost webhooks"]
  OP["Operators (B2B)<br/>signed /v1 API + their wallet"]

  L -- "GET pages, JS, art" --> S
  L -- "POST /api/lobby/*" --> MW
  G -- "POST /api/game/*" --> MW
  BO -- "POST /api/admin/*" --> MW
  MW -- "rewrite to Render" --> API
  API --> P --> DB
  J --> P
  P --> OO
  P --> EM
  P --> TW
  API --> CF
  API --> SE
  P --> WH
  OP -- "HMAC-signed /v1/*" --> API
  P -- "seamless wallet calls" --> OP
```

- **Vercel** serves the static site (lobby, back office at `/admin/`, partner area at `/partners/`, every game client
  under `/games/<id>/`). It rewrites `/api/*` and `/go/*` to the Render server (`vercel.json`). Edge middleware
  (`middleware.ts`) runs on every `/api/*` call and adds the player's real country, region and city as
  `x-raw-country`, `x-raw-region`, `x-raw-city`, replacing anything the browser sent under those names, because Render
  only ever sees Vercel's address.
- **Render** runs one Docker container: a plain Node HTTP server (no framework) that answers the API, the operator API,
  email tracking, tracked links and health checks, and runs the background jobs on timers. It can also serve the static
  build itself (used when running without Vercel).
- **Supabase** provides Postgres. The server is the only client: tables have row-level security turned on with no
  policies, so Supabase's public API keys can't read them.
- **The platform logic** (`packages/platform`) is plain TypeScript with no server dependencies. The same code runs on the
  server and, for a local demo, inside the browser against IndexedDB (see [Front end](18-front-end.md)).

## How a request flows

```mermaid
sequenceDiagram
  participant B as Browser
  participant V as Vercel edge
  participant R as Render server (main.ts)
  participant D as dispatch.ts
  participant P as Platform
  participant DB as Postgres
  B->>V: POST /api/lobby/sportsPlace {legs, stake}<br/>X-Player-Token, X-Device, X-Tz
  V->>V: middleware adds x-raw-country/region/city
  V->>R: proxied request
  R->>R: per-address rate limit (token bucket)
  R->>R: Turnstile check (sign-up/sign-in only)
  R->>D: dispatch('lobby', 'sportsPlace', args, token, meta)
  D->>D: maintenance check, player token → account (pins playerId)
  D->>P: platform.sportsPlace(...)
  P->>DB: read player, settings, limits
  P->>P: re-price every leg from the live feed
  P->>DB: write round, tx, ledger entry, bet (under a lock)
  P-->>D: result
  D-->>R: data
  R-->>B: 200 {"data": …}
```

Every API answer is `application/json`, `cache-control: no-store`, with security headers (see [Security](16-security.md)).

## How a casino game is played

```mermaid
sequenceDiagram
  participant L as Lobby
  participant G as Game iframe
  participant R as Server
  participant W as Wallet (internal or operator)
  L->>R: lobby.launch {gameId, mode real|fun}
  R-->>L: launch URL with a session id
  L->>G: open /games/<id>/?session=…
  G->>R: game.authenticate {session}
  R-->>G: balance, bet limits, fairness commitment (server seed hash)
  loop each bet
    G->>R: game.play {session, bet, mode}
    R->>R: lock the session
    R->>W: debit stake (txId = round:bet)
    R->>R: pick the outcome (HMAC of server seed, client seed, nonce)
    R->>W: credit win (txId = round:win)
    R-->>G: outcome, new balance
  end
```

A failed debit is rolled back; a failed credit stays "pending" and the `retry` job pays it later. See
[Casino and RGS](06-casino-and-rgs.md).

## Repository map

| Path | What it is |
|---|---|
| `apps/server/src/main.ts` | The HTTP server: routes, rate limits, bot check, email/SMS/alert providers, background job timers, static files |
| `apps/server/src/postgres.ts`, `sqlite.ts` | The two storage back ends on the server (Postgres in production, SQLite locally) |
| `apps/server/src/monitor.ts`, `metrics.ts` | Sentry reporting; in-memory request metrics for Site health |
| `apps/server/src/books.ts` | Loads each slot's certified books (outcome tables) from disk, checked against their hashes |
| `packages/platform/src/platform.ts` | **All business logic** in one class, `Platform` (13,500 lines): accounts, wallets, rounds, sportsbook, rewards, CRM, chat, emails, reports, back office |
| `packages/platform/src/dispatch.ts` | The API: maps `/api/{game,lobby,admin}/{method}` to platform functions, with auth and permissions |
| `packages/platform/src/types.ts` | Every record type (the database schema) and settings shapes |
| `packages/platform/src/store.ts` | The storage interface and the in-memory store (tests) |
| `packages/platform/src/opticFeed.ts`, `optic.ts`, `sportsPricing.ts`, `sportsSim.ts`, `sportsTeams.ts` | Sportsbook: OpticOdds client and cache, pricing, the simulated feed, teams |
| `packages/platform/src/loyalty.ts`, `promos.ts`, `race.ts`, `tournaments.ts`, `packs.ts` | VIP levels, missions, promotions config, Daily Race, tournaments, booster packs |
| `packages/platform/src/crm.ts`, `segments.ts`, `sentiment.ts`, `channels.ts` | Event stream and profiles, segments, chat/survey sentiment, traffic channels |
| `packages/platform/src/emails.ts` | Every player email's content and the HTML renderer |
| `packages/platform/src/chat.ts` | Chat moderation rules |
| `packages/platform/src/security.ts`, `totp.ts`, `crypto.ts`, `chain.ts` | Password rules, 2-step codes, hashing/HMAC, hash chains |
| `packages/platform/src/wallet.ts`, `payments.ts`, `walletCheck.ts`, `sandboxWallet.ts` | Internal and seamless wallets, deposit networks, the operator wallet test harness |
| `packages/platform/src/operatorApi.ts`, `apiSpec.ts` | The signed operator REST API and its OpenAPI spec |
| `packages/platform/src/{crash,plinko,dice,wheel,chicken,coinflip,blackjack,roulette,craps,scratch}.ts` | Each Original's maths, shared by the server and the client |
| `packages/platform/src/idb.ts`, `client.ts` | The browser store (IndexedDB) and the API client for the web apps |
| `packages/math` | Slot maths SDK: simulator, book builder, RTP optimiser, provably fair |
| `packages/engine` | The slot game engine (PixiJS 8 + GSAP) |
| `packages/shell` | The in-game interface shared by every game (bet bar, free spins, free bets, balance) |
| `apps/web/src/lobby.ts`, `sports.ts`, `panel.ts`, `loyalty.ts`, `checkin.ts`, … | The site: lobby, sportsbook, chat and side panel, VIP and missions, Welcome back |
| `apps/web/src/admin.ts` | The back office (one page app, 9,300 lines) |
| `apps/web/src/partners.ts` | The affiliate partner area |
| `games/<id>/` | Each game: `client/` (front end), `spec.ts` (slot maths spec), `build/` (certified tables, built in Docker) |
| `tools/platform/` | Build steps: catalogue, seed, SDK pack, CSP, SEO pages, book unpacking |
| `sdk/` | Operator SDKs (TypeScript, PHP), OpenAPI spec and the integration guide |
| `middleware.ts`, `vercel.json` | Vercel edge middleware (location headers) and routing |
| `Dockerfile`, `render.yaml` | The server image and the Render blueprint |
| `docs/` | Documentation; `docs/project/` mirrors the product planning documents |

## Technology

| Layer | Choice |
|---|---|
| Language | TypeScript 7 everywhere (server run with `tsx`, no separate compile step) |
| Runtime | Node 24 (Docker `node:24-slim`) |
| HTTP | Node's built-in `http` server; no framework |
| Database | Postgres (Supabase) through `pg`; SQLite locally; IndexedDB in the browser demo; in-memory in tests |
| Front end | Vanilla TypeScript and DOM (no framework), Vite 8 build; games on PixiJS 8 + GSAP; some 3D with three.js |
| Tests | Vitest 5 (387 tests); PGlite for Postgres tests |
| Error tracking | Sentry (`@sentry/node`, `@sentry/browser`) |
| Passkeys | SimpleWebAuthn |
| Email | Resend HTTP API or any SMTP server (nodemailer) |
| Texts | Twilio Verify |
| Bot check | Cloudflare Turnstile |
| Sports data | OpticOdds API v3 (REST and server-sent events) |

## Key numbers

| | |
|---|---|
| API calls | 373 (28 game, 133 site, 212 back office) |
| Tables | 42 |
| Record fields | 651 |
| Emails | 40 |
| Background jobs | 12 job kinds on timers from 2 seconds to 6 hours |
| Server settings | 41 environment variables |
| Live games | 14 (2 slots, 3 scratch cards, 9 table games and Originals) plus the sportsbook |
| Sports leagues | 23 (NFL, NBA, NHL, MLB, college, top European soccer, UFC, EuroLeague, WNBA, …) |
| Tests | 387 |

## Modes the same code runs in

| Mode | Where | Storage | Used for |
|---|---|---|---|
| Production | Render | Postgres (Supabase) | rawcasino.io |
| Local server | `npx tsx apps/server/src/main.ts` | SQLite in `DATA_DIR` | development and preview |
| Browser demo | Only on a local computer (localhost), when Demo is chosen in My Account | IndexedDB, seeded from `seed.json` | demos without a server |
| Tests | Vitest | In memory (or PGlite) | automated tests |

A deployed site (any address that isn't local) always uses the server: during a deploy or restart it shows
"Connecting to Raw Casino…" and keeps asking `/api/health` for up to about 90 seconds rather than falling back to the
browser. The production build also sets `VITE_RGS_ONLY=1`, so games never run their maths in the browser
(`connect()` in `packages/platform/src/client.ts`).
