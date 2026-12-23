# Server settings (environment variables)

Every environment variable the server reads (all in `apps/server/src/main.ts` unless noted). **Secret** values are set
only in Render's Environment page, never in the repo, in chat or in a ticket. To check the code still matches this
list: `grep -rhoE "process\.env\.[A-Z_]+" apps packages | sort -u`.

## Required in production

| Setting | Default | What it does | Secret |
|---|---|---|---|
| `DATABASE_URL` | unset → SQLite file in `DATA_DIR` | Postgres address (Supabase session pooler, ending `?sslmode=require`) | yes |
| `PUBLIC_URL` | `http://localhost:PORT/` | The site's public address: game launch links, email links, alert links, passkeys | |
| `ADMIN_EMAIL` | `admin@slotmaker.dev` | The first back-office owner, created only when there are no staff accounts | |
| `ADMIN_PASSWORD` | `change-me-now` (refused in production: the server exits) | That owner's first password | yes |
| `SESSION_SECRET` | one is made and kept in the `settings` table | Signs player session keys. Render generates it. Changing it signs every player out | yes |
| `NODE_ENV` | — | `production` turns off test tools and first-owner setup from a web form | |
| `PROXY_HOPS` | `0` | How many proxies sit in front (Vercel + Render = `2`). Only the addresses they add to `X-Forwarded-For` are trusted for rate limits and sign-in records | |
| `MOCK_OPERATOR` | on | `off` in production: removes the test operator and its `/mock-operator/*` wallet | |

## Server and storage

| Setting | Default | What it does |
|---|---|---|
| `PORT` | `8080` | HTTP port |
| `DATA_DIR` | `apps/server/data` (`/data` in Docker) | SQLite file and the books cache when no `BOOKS_CACHE` |
| `WEB_DIR` | `apps/web/dist` | The built site, served when the server serves pages itself |
| `GAMES_DIR` | `games` | Game folders with their certified maths |
| `BOOKS_CACHE` | `DATA_DIR/books-cache` | Unpacked slot books (the Docker build fills `/app/books-cache`) |
| `PG_POOL` | `20` (Render: `8`) | Most database connections at once. Keep under the Supabase pooler's limit |
| `DATABASE_CA` | unset | Supabase's TLS certificate (PEM, `\n` for line breaks). Set, the database certificate is verified; unset, the connection is encrypted but not verified. **Secret-adjacent: not secret, but set it** |
| `JOBS` | on | `off`: this instance runs no background jobs (for a second instance) |
| `SITE_STAGE` | `beta` | `beta`: a sign-up code shows on screen if its email didn't send, and the Demo/Beta switch shows. `live`: neither. Also Sentry's environment name |
| `TEST_TOOLS` | off | `on` (and not production): back-office test buttons such as "draw the raffle now" |
| `STAFF_MFA` | on | `off` only on a local test server: staff may sign in without a second factor |
| `ADMIN_IP_ALLOW` | unset (any address) | Comma list of addresses or IPv4 ranges (`81.34.1.2,10.0.0.0/8`) allowed to reach `/api/admin/*` |
| `RENDER_GIT_COMMIT` | set by Render | The release name in Sentry (`monitor.ts`) |

## Outside services

| Setting | What it does | Secret |
|---|---|---|
| `OPTICODDS_API_KEY` | Turns the sportsbook on (unset: Sports is a coming-soon page) | yes |
| `OPTICODDS_BASE` | Feed address (default `https://api.opticodds.com/api/v3`; tests point it at a stand-in) | |
| `OPTICODDS_SOURCE` | `copilot`: prices from our OpticOdds Copilot configuration. Unset: Pinnacle's lines with our margin, props from DraftKings | |
| `OPTICODDS_STREAM` | `off`: no live streams, polling only | |
| `RESEND_API_KEY` | Player and staff emails through Resend (used when SMTP isn't set) | yes |
| `SMTP_HOST`, `SMTP_PORT` (465), `SMTP_USER`, `SMTP_PASS` | Emails through any mail server instead (all three of host, user, password needed). Takes priority over Resend | `SMTP_PASS` |
| `MAIL_FROM` | Sender, e.g. `Raw Casino <hello@mail.rawcasino.io>` | |
| `ALERTS_FROM` | Older name for the sender; used when `MAIL_FROM` is unset | |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID` | Text-message codes through Twilio Verify (all three needed) | `TWILIO_AUTH_TOKEN` |
| `TURNSTILE_SECRET` | Turns on the robot check for player sign-up, player sign-in and staff sign-in | yes |
| `TURNSTILE_SITE_KEY` | The check's public key, handed to the page by `/api/config` | |
| `SENTRY_DSN` | Server error reporting (`monitor.ts`) | yes |
| `BREACH_CHECK` | on; `off` skips checking new passwords against Have I Been Pwned | |
| `WEBAUTHN_RP_ID` | Passkeys: the site's domain, e.g. `rawcasino.io` | |
| `WEBAUTHN_ORIGINS` | Passkeys: comma list of pages allowed to use them, e.g. `https://rawcasino.io` | |

## Front end (Vercel build environment)

| Setting | What it does |
|---|---|
| `VITE_RGS_ONLY` | `1` in production (`npm run build:prod`, Dockerfile): games always use the server |
| `VITE_SENTRY_DSN` | Browser error reporting (`packages/shell/src/monitor.ts`) |
| `VITE_SENTRY_ENV`, `VITE_RELEASE` | Sentry environment and release for the browser |

## Tools only (not the server)

`tools/platform/*` and `sdk/` scripts read `SEO_JSON`, `SITE_URL`, `SEED`, `BRAND_NAME`, `CURRENCY`, `OPERATOR_ID`,
`OPERATOR_SECRET`, `PLAYER_ID`, `RGS_URL`, `SLOTZI_URL`, `SLOTZI_OPERATOR`, `SLOTZI_SECRET` for builds and the SDK
examples. None is needed to run the casino.
