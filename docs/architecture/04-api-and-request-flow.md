# 4. API and request flow

Every call is listed in [reference/api.md](reference/api.md). This page explains the routes, sign-in, limits and
errors.

## Routes on the server (`apps/server/src/main.ts`)

| Route | Method | What it is |
|---|---|---|
| `/api/health`, `/v1/health` | GET | Liveness: `{ ok, service, store, stage, mail, uptimeSec, time }`. Doesn't touch the database |
| `/api/ready` | GET | Readiness: counts `settings` in the database; 200 only if the database answers. Render's health check |
| `/api/config` | GET | What the page needs before sign-in: the robot-check public key |
| `/api/whereami` | GET | The country/region/city the server sees for you and where it came from (no addresses) |
| `/api/{game\|lobby\|admin}/{method}` | POST | Our own web apps (RPC); see below |
| `/v1/*` | GET/POST/… | The operator API (B2B), HMAC-signed |
| `/api/email/unsub?t=…` | GET, POST | Unsubscribe page (GET asks first, because link checkers open links) and one-click unsubscribe (POST) |
| `/api/email/o/<id>.gif` | GET | Email open pixel |
| `/api/email/c/<id>?u=/path` | GET | Email button click, then a redirect to the site |
| `/api/go/<code>` (Vercel `/go/<code>`) | GET | Tracked marketing link: counted, then redirected |
| `/mock-operator/wallet/*`, `/mock-operator/webhook` | POST/GET | Test operator wallet and webhook receiver; only when `MOCK_OPERATOR` isn't `off` |
| anything else | GET | Static files from `WEB_DIR` (used when the server serves the site itself) |

Every JSON answer carries `content-type: application/json`, `cache-control: no-store`, `content-security-policy:
default-src 'none'; frame-ancestors 'none'`, `cross-origin-resource-policy: same-site` and the security headers in
[Security](16-security.md). Request bodies over 1 MB are refused.

## The RPC API (our web apps)

`POST /api/{scope}/{method}` with a JSON body of arguments. The answer is `{ "data": … }` with status 200, or
`{ "error": "CODE", "message": "…" }` with the status below. The browser client is `packages/platform/src/client.ts`.

Order of checks for every call:

1. **Metrics:** the call is timed and counted for Site health (`metrics.ts`), except the two health routes.
2. **Rate limit** by the caller's address (table below). Over the limit: 429 `RATE_LIMITED`.
3. **Back office network:** `/api/admin/*` from an address not in `ADMIN_IP_ALLOW` (when set): 403. Staff sign-in is also
   checked against the allowed staff addresses set in System → Security.
4. **First-owner setup** (`needsSetup`, `setupOwner`) is refused on a production server.
5. **Robot check:** `lobby/register`, `lobby/login`, `admin/login` need a passed Cloudflare Turnstile token in
   `X-Turnstile`, when `TURNSTILE_SECRET` is set.
6. `dispatch()` (`packages/platform/src/dispatch.ts`):
   - unknown method: 404;
   - **maintenance:** while the casino is closed, game calls and every site call except a short read-only list
     (`gameRanks`, `land`, `affClick`, `siteStatus`, `content`, `boosts`, `seo`, `games`, `config`, `brand`,
     `welcomeOffer`, `feed`, `logout`) answer 503 `MAINTENANCE`;
   - **players** (`lobby`): the session key in `X-Player-Token` is checked and the call is pinned to that account,
     replacing any `playerId` in the body. Without a key, the 68 calls that move money or change an account
     (`ACCOUNT_ONLY`), a real-money `launch` and opening real packs are refused (401), and a bare `playerId` that belongs
     to an account with an email is refused. Guests can play for fun;
   - **staff** (`admin`): `Authorization: Bearer <key>` must be a live staff session. A session still waiting for its
     second factor reaches only `me`, `tfa`, `passkeys`, `passkeyOptions`, `passkeyAdd`, `logout`. Each call's
     permission is checked against the role;
   - **games** (`game`): the call runs under the lock `ses:<session>`, so calls on one game session never overlap.
7. The platform function runs. Expected errors are `PlatformError`s with a code; anything else is a 500, logged and
   sent to Sentry.

### Request headers the server reads

| Header | Set by | Used for |
|---|---|---|
| `X-Player-Token` | the site | the player's session key |
| `Authorization: Bearer …` | the back office | the staff session key |
| `X-Device` | the site (a random id kept in the browser) | new-device alerts, linking accounts on one device (risk), visit tracking |
| `X-Tz` | the site | the browser's time zone (a country guess when the edge gives none) |
| `X-Turnstile` | the site | robot-check token |
| `x-raw-country`, `x-raw-region`, `x-raw-city` | Vercel middleware | where the player is |
| `X-Forwarded-For` | Vercel and Render | the caller's address (only the last `PROXY_HOPS` entries are trusted) |
| `User-Agent`, `Origin` | browser | device label in the sessions list; passkeys |

### Rate limits

Per caller address, token buckets kept in the server's memory (they reset on restart and aren't shared between
instances). The first rule that matches the path applies.

| Path | Refill per second | Burst |
|---|---|---|
| `/api/admin/login` | 0.2 (one every 5 s) | 8 |
| `/api/lobby/` sign-in, sign-up, codes, 2-step, password change and reset, passkeys, affiliate sign-in | 0.2 | 10 |
| `/api/admin/passkey*`, `/api/admin/tfa` | 0.2 | 10 |
| `/api/lobby/chatPost` | 1 | 5 (the platform also allows one message per 2 s per player) |
| `/api/lobby/land`, `/api/lobby/visitStep` | 0.1 | 6 |
| `/api/lobby/chatReport` | 0.1 | 5 |
| `/api/game/*` | 20 | 60 |
| any other `/api/*` | 10 | 40 |
| `/v1/*` (operators) | 50 | 200 |

Separately, accounts lock for 15 minutes after 8 wrong passwords or codes in a row, and the platform blocks an address
for an hour after repeated failed sign-ins across accounts (`authFails`, `blockedIps`, in memory).

### Sessions and keys

| Who | Key | Lifetime | Stored |
|---|---|---|---|
| Player | `pt.<base64 JSON {player, generation, expiry, session}>.<HMAC-SHA256 with SESSION_SECRET>` | 30 days | Not stored: the key is checked by its signature. The account keeps a list of up to 10 sessions (device, masked address, country, last used); removing one from the list, or raising the account's generation ("sign out everywhere", password change), ends it |
| Staff | a random key | 12 hours, ending sooner after 60 minutes idle (15/30/60/120, set in System → Security) | `adminSessions` table (id = the key) |
| Game | a session id from `lobby.launch` | 12 hours (a tournament session ends with the tournament) | `sessions` table |
| Operator | operator id + secret, HMAC per request | — | `operators` table |

### Errors

| Code | HTTP |
|---|---|
| `BAD_REQUEST` | 400 |
| `INVALID_SESSION`, `UNAUTHORIZED`, `BAD_SIGNATURE`, `TFA_REQUIRED`, `REAUTH_REQUIRED` | 401 |
| `INSUFFICIENT_FUNDS` | 402 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 |
| `LIMIT_EXCEEDED` | 422 |
| `GAME_DISABLED`, `PLAYER_BLOCKED`, `OPERATOR_SUSPENDED` | 423 |
| `RATE_LIMITED` | 429 |
| `INTERNAL` | 500 |
| `WALLET_ERROR` | 502 |
| `MAINTENANCE` | 503 |

Messages are written for the person reading them (players see them as-is); nothing internal is sent back on a 500.

## The operator API (`/v1/*`)

For businesses whose players play our games (B2B). Full guide, signing examples and SDKs: `sdk/INTEGRATION.md`,
`sdk/openapi.json`, `packages/platform/src/operatorApi.ts`, `apiSpec.ts`.

- **Signing:** `X-Operator-Id`, `X-Timestamp` (ms), `X-Signature = HMAC_SHA256(secret, "<timestamp>.<raw body>")`
  (for GET and DELETE, the path and query instead of the body). A timestamp more than 5 minutes from the server's clock
  is refused. A suspended operator is refused. An operator can be limited to a list of addresses.
- **Endpoints:** `POST /v1/sessions` (launch a game for a player); `GET /v1/games`, `/v1/par`, `/v1/games/{id}/par`;
  `GET /v1/rounds/{id}`, `/v1/players/{id}/rounds`; `GET /v1/reports/daily`, `/v1/transactions`, `/v1/settlements`;
  `POST|GET /v1/reconciliation`; `POST|GET /v1/freerounds`, `DELETE /v1/freerounds/{id}`; `GET /v1/packs`,
  `POST /v1/packs/{id}/open`, `/v1/packs/prizes/{id}/redeem|sell`; `GET|PUT /v1/webhook`, `POST /v1/webhook/test`,
  `GET /v1/webhook/deliveries`, `POST /v1/webhook/deliveries/{id}/resend`.
- **Their wallet (seamless):** when an operator holds the money, we call `POST {walletUrl}/{balance|debit|credit|rollback}`
  with the same signature scheme, an 8-second timeout, and the same `txId` on every retry, so their side must be
  idempotent (`SeamlessWallet` in `wallet.ts`). `walletCheck.ts` and `sandboxWallet.ts` test an operator's wallet
  before they go live.
- **Webhooks to them:** events (round closed, big win, …) are queued in `hooks` and posted to their URL, signed the
  same way, with `X-Slotzi-Event` and `X-Slotzi-Delivery` headers. Anything but a 2xx is retried with back-off from 10 s
  doubling to 1 hour, for 20 attempts (the `webhooks` job, every 5 s).

## In-browser mode

On a local computer the site can run the whole platform inside the browser (IndexedDB) for demos, calling the same
`dispatch()` in the page instead of over HTTP; nothing is checked by a server then. A deployed site never does this:
it always talks to the server and waits for it during a restart (`connect()` in `client.ts`).
