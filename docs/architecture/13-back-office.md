# 13. Back office

One page app at `/admin/` (`apps/web/src/admin.ts`, `admin.css`), calling `/api/admin/*` (212 calls, listed with
their permissions in [reference/api.md](reference/api.md#back-office-calls-apiadmin)).

## Signing in

- Email and password, then a **required second factor**: an authenticator app code or a passkey (`STAFF_MFA` is on in
  production). A new staff member's first session can only set one up.
- Passkey-only sign-in is supported (`passkeyLoginOptions`, `passkeyLogin`).
- Robot check (Turnstile) on the password step when configured; rate limit 8 tries then one every 5 s per address;
  accounts lock after 8 wrong tries for 15 minutes.
- Allowed networks: `ADMIN_IP_ALLOW` on the server (blocks the whole `/api/admin/*`), and the staff address list in
  System → Security (checked at sign-in; a refused sign-in raises a critical alert).
- Sessions: 12 hours, ending after 15/30/60/120 minutes idle (60 by default). A sign-in from a new browser or network
  raises the `staffnew` alert. Signing out removes the session; removing a staff member removes all theirs.
- The first owner is created from `ADMIN_EMAIL` / `ADMIN_PASSWORD` on first start; never from a web form in production.

## Roles and permissions

| Role | Can |
|---|---|
| owner | everything, including managing staff (`admins:write`) |
| admin | everything except managing staff |
| finance | read; change balances, approve withdrawals, cash requests, refunds (`wallet:adjust`); game server jobs (`rgs:write`) |
| marketing | read; promotions, emails, campaigns, segments, content (`marketing:write`) |
| risk | read; player actions (`players:write`) |
| support | read; player actions (`players:write`) |
| viewer | read only |

Permissions: `read`, `operators:write`, `games:write`, `players:write`, `wallet:adjust`, `admins:write`,
`settings:write`, `rgs:write`, `marketing:write` (`ROLE_PERMS` in `platform.ts`). Checked on the server for every call.

**Two people:** a balance change of $500 or more, and a withdrawal of $1,000 or more, need a second staff member.

## Areas and pages

| Area | Pages |
|---|---|
| **Overview** | Snapshot (GGR, turnover, RTP, players, deposits for a range), Alerts, Live now (who's on and what they're doing), Daily reports |
| **Insights** | Performance (the business against the previous period), Breakdown (by game, device, country, channel), Player experience, Retention (weekly cohorts), Audience (devices, browsers, time on site), Visitors, Countries |
| **Player 360** | Players (search and views: recent, newest, valuable, winning, struggling, churning), Risk & safety, Bets (every round, with verify, complete, void, refund), Activity (the live event stream), Chat safety |
| **Money** | Profit & loss, Cash requests, Withdrawals, Deposits, Bonus cost |
| **Content** | Home page, Casino page, Footer, SEO & guides, Media, Branding |
| **Marketing** | Traffic & links, Churn & win-back, Campaigns, Promo codes, Emails, Email results, Missions, Boosts, Segments, Promotions & VIP, Tournaments, Affiliates, Refer-A-Friend, Free spins, Booster packs, Chat rain, Weekly Raffle, What's new |
| **Sports** | Performance (and the sportsbook rules and Bet Stacks boosts), Player limits, Waitlist, Odds feed |
| **Games** | Games (performance per game), Launches, PAR sheets |
| **System** | Site status (maintenance, blocked countries, terms version), Site health, Security, Game server jobs, Team & settings, Audit log, Help centre |
| Off the menu (open by link) | Games setup; Partners: Operators, Reconciliation, API & SDKs |

The back office checks the cash request count often and plays a sound when it goes up.

## The player page (Player 360)

Account (email, username, country, VIP level, tags, notes, KYC), balance and every transaction, bets, sports bets,
payments, rewards and claims, sessions and devices (and other accounts on the same device), security events, limits
and breaks, messages, the event timeline. Actions: see [CRM](12-crm-players-and-risk.md#risk-and-safety-player-360--risk--safety).

## Audit log

Every staff action, every operator API change and every system decision (job runs, round resolutions, automatic
unblocks, VIP moves, chain checks) is an `audit` entry: who, what, which record, details, time. The log is
hash-chained and append-only ([Database](03-database.md#hash-chains-ledger-and-audit-log)) and searchable in System →
Audit log.

## Front-end notes

- Pages render from the API on demand; heavy reports are cached on the server for a few minutes.
- The admin pages can't be tested locally against production data; a local server with `STAFF_MFA=off` and
  `TEST_TOOLS=on` is the test bed.
- Site setup (lobby content, SEO, branding, media, game setup) is off the menu because it's done through Claude; the
  pages still open by link.
