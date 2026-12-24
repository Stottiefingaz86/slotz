# Raw Casino: architecture and operations documentation

This folder describes how the whole platform works: what runs where, how data is stored, how money moves, and how
each part of the product (casino, sportsbook, rewards, chat, emails, back office) is built. It is written for
architects and engineers who need to review the platform for scale and security, or take it over and run it on
internal services.

Everything here was written from the code as it stands on 23 December 2026: commit `43cb9d2` plus four fixes found
while writing it (balance changes queued per account, every money movement in the ledger, balance changes refused
below zero, `nodemailer` upgraded; see
[Security](16-security.md#review-findings)). Where
the code and an older document disagree, the code wins. The three files in `reference/` are generated from the code by
`tools/gen-reference.py`; re-run it after changing the API, the record types or the emails.

## Reading order

| # | Document | What it covers |
|---|---|---|
| 1 | [System overview](01-system-overview.md) | The pieces, how a request flows, the repo map, the tech stack, key numbers |
| 2 | [Hosting and configuration](02-hosting-and-configuration.md) | Vercel, Render, Supabase, the Docker image, every server setting, deploys |
| 3 | [Database](03-database.md) | The storage design, tables by area, indexes, locks, the hash-chained ledger and audit trail |
| 4 | [API and request flow](04-api-and-request-flow.md) | The three APIs, sign-in and tokens, rate limits, maintenance, errors, the operator API |
| 5 | [Wallets and payments](05-wallets-and-payments.md) | Balances, transactions, the ledger, deposits, withdrawals, cash requests, approvals |
| 6 | [Casino and RGS](06-casino-and-rgs.md) | Games, sessions, rounds, provably fair maths, RTP, recovery, reconciliation |
| 7 | [Sportsbook](07-sportsbook.md) | OpticOdds, pricing and margin, placing, grading, cash out, limits, Bet Stacks |
| 8 | [Rewards and promotions](08-rewards-and-promotions.md) | VIP, rakeback, missions, races, tournaments, raffle, rain, packs, codes, campaigns, boosts |
| 9 | [Emails and notifications](09-emails-and-notifications.md) | Every email and trigger, providers, the bell, What's New, Welcome back, texts, staff alerts |
| 10 | [Chat](10-chat.md) | Rooms, moderation, sharing, rain and tips, mentions, reports |
| 11 | [Search](11-search.md) | How site search finds games, sports, teams and pages |
| 12 | [CRM, players and risk](12-crm-players-and-risk.md) | Events, profiles, segments, campaigns, churn, CX, risk, KYC, responsible gambling, affiliates |
| 13 | [Back office](13-back-office.md) | Every section and page, staff roles, approvals, the audit log |
| 14 | [Background jobs](14-background-jobs.md) | Every timer the server runs, what it does and what breaks if it stops |
| 15 | [Monitoring and reports](15-monitoring-and-reports.md) | Health checks, Sentry, logs, alerts and their rules, site health, daily reports, gaps |
| 16 | [Security](16-security.md) | Accounts, staff, sessions, data protection, headers, abuse controls, review findings |
| 17 | [Scaling and moving to internal services](17-scaling-and-internal-services.md) | What blocks horizontal scaling, the work to fix it, replacing each outside service |
| 18 | [Front end](18-front-end.md) | The lobby, sportsbook, back office and game clients; build, routing, browser storage |
| 19 | [Testing and releasing](19-testing-and-releasing.md) | Tests, type checks, the build, the release flow |
| 20 | [Front-end codebase review](20-front-end-codebase-review.md) | What the front end uses, measured: tokens, CSS, bundle sizes; the plan for a shadcn-style component library and organised tokens |

Reference (generated):

- [reference/api.md](reference/api.md): every API call (373), who may call it and what it runs
- [reference/database.md](reference/database.md): every table (42) and every field (651)
- [reference/emails.md](reference/emails.md): every email (40), when it goes and what sends it
- [reference/settings.md](reference/settings.md): every server setting (environment variable)

Older documents that are still accurate for their area: [`../rgs.md`](../rgs.md) (the game server in depth),
[`../../sdk/INTEGRATION.md`](../../sdk/INTEGRATION.md) (the operator integration guide), [`../security.md`](../security.md)
(the security plan). Where they differ from this folder (table counts, dates), this folder is current.

Design: [`../design/README.md`](../design/README.md) is the design guide (reference designs, colour tokens, rules and
checklist), used with the `design-reviewer` agent in `.claude/agents/`.

## Key facts

- **Product:** a crypto-first online casino and sportsbook, Raw Casino, live at `rawcasino.io`. Offshore; one operator (the "house"). The same platform can host other operators (B2B) through a signed API.
- **Shape:** one TypeScript codebase. One Node server process (API, game server, background jobs), one Postgres database, a static web build on Vercel. No queue, cache server or microservices yet.
- **Size:** about 38,000 lines in the main source files: the server's logic is one 13,500-line module (`packages/platform/src/platform.ts`), the back office front end 9,300 lines, the lobby 7,700, the sportsbook 5,100.
- **API:** 373 calls (28 game, 133 site, 212 back office) on one RPC endpoint pattern, plus a signed REST API for operators.
- **Data:** 42 tables, each storing records as JSONB documents with a few indexed columns.
- **Outside services:** OpticOdds (sports data), Resend or SMTP (email), Twilio Verify (texts), Cloudflare Turnstile (bot check), Sentry (errors), Have I Been Pwned (breached passwords), Slack/Mattermost webhooks (staff alerts). Hosting: Vercel, Render, Supabase.
- **Tests:** 387 automated tests (Vitest), all passing.

## Words used in these documents

| Word | Meaning |
|---|---|
| House | Our own operator (`house`): Raw Casino's players and money |
| Operator | A business whose players play our games (B2B); the house is one |
| Round | One bet and its outcome, in any game; a sports bet is also a round (game id `sports`) |
| Micros | Money stored as integers: 1 unit = 1,000,000 micros |
| Original | A game we made (crash, plinko, blackjack, slots, scratch cards…) |
| RGS | Remote game server: the part that runs rounds and talks to wallets |
| Book | A slot's pre-computed outcome table; a round picks one entry provably fairly |
| Free round | A free spin or free bet given to a player; plays like a round with no stake |
| GGR / NGR | Gross gaming revenue (stakes − wins) / net (GGR − bonus cost) |
| Profile | A player's running totals, kept current from their events (CRM) |
| Segment | A saved rule set that picks a group of players |
| Boost (supercharge) | A time window where rakeback or VIP progress is multiplied |
| Bet Stacks | A deck of sports picks made for a player, each briefly offered at a boosted price |
