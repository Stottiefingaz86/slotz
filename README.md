# Raw Casino

A crypto-first online casino and sportsbook, live at [rawcasino.io](https://rawcasino.io): our own games and game server
(RGS), a sportsbook on OpticOdds, rewards and VIP, chat, CRM and a full back office. One TypeScript codebase.

## Start here

**[docs/architecture/](docs/architecture/README.md)** is the full architecture and operations documentation, written
from the code: how every part works, how it is hosted and set up, the database, the API, wallets, the game server,
the sportsbook, emails and notifications, chat, search, the back office, background jobs, monitoring and alerts, a
security review, and what to change to scale or move onto company services.

Generated from the code (re-run `python3 docs/architecture/tools/gen-reference.py` after changes):
[every API call](docs/architecture/reference/api.md) ·
[every table and field](docs/architecture/reference/database.md) ·
[every email](docs/architecture/reference/emails.md) ·
[every server setting](docs/architecture/reference/settings.md)

## Run it locally

Needs Node 22+.

```
npm ci
bash tools/platform/build.sh          # builds the site and every game into apps/web/dist
npx tsx apps/server/src/main.ts       # local server on http://localhost:8080 (SQLite, no setup)
npx vitest run                        # 387 tests
```

No keys are needed to run the casino locally: sign-up codes show on screen, and email, text messages and the robot
check stay off. Real sports odds need an OpticOdds key (`OPTICODDS_API_KEY`); without one the server falls back to a
simulated feed. To use real services, set the environment variables in
[docs/architecture/reference/settings.md](docs/architecture/reference/settings.md) (OpticOdds, Resend or SMTP, Twilio,
Turnstile, Sentry, Postgres). No secrets are kept in this repo: in production they are set only in the host's
environment settings.

## Layout

| Path | What it is |
|---|---|
| `apps/server` | the HTTP server, storage back ends, monitoring |
| `apps/web` | the lobby, sportsbook, back office and partner area |
| `packages/platform` | all business logic, the API and the record types |
| `packages/math`, `packages/engine`, `packages/shell` | slot maths, the slot engine, the shared in-game interface |
| `games/<id>` | each game's client and maths spec |
| `sdk/` | the operator (B2B) API guide, OpenAPI spec and SDKs |
| `docs/` | documentation; [`docs/design/`](docs/design/README.md) is the design guide (reference designs, tokens, rules) |
| `.claude/agents/` | the `design-reviewer` agent that checks UI changes against the design guide; `CLAUDE.md` holds working notes for Claude, the AI assistant used to build this |

Production: the site on Vercel, the server on Render (Docker), the database on Supabase (Postgres). Details in
[hosting and configuration](docs/architecture/02-hosting-and-configuration.md).
