# 15. Monitoring and reports

What watches the platform, what tells people when something is wrong, and every report the business reads.

```mermaid
flowchart TB
  subgraph Server["Render: the server process"]
    REQ["Every API request"] --> MET["metrics.ts<br/>hourly requests, 5xx, p50/p95<br/>(memory, 7 days)"]
    REQ -- "500s" --> SEN["Sentry (server)"]
    JOBS["Background jobs"] -- "failed run" --> SEN
    JOBS --> HEADS["heads job:&lt;name&gt;<br/>last run, result, duration"]
    SWEEP["alerts job every 2 min<br/>+ event rules as they happen"] --> AL["alerts table"]
    MET --> SWEEP
    LOG["console output"] --> RL["Render logs"]
  end
  BR["Browser (site, games)"] -- "errors" --> SENB["Sentry (browser)"]
  AL --> BO["Back office: Alerts"]
  AL --> CH["Channels: Slack, Mattermost, email<br/>by level and area"]
  SUM["summary job: morning summary"] --> CH
  RENDER["Render health check<br/>GET /api/ready every 30 s"] --> Server
```

## Health checks

| Check | What it proves | Used by |
|---|---|---|
| `GET /api/ready` | the process is up and the database answers | Render's health check and the Docker `HEALTHCHECK` (every 30 s, 5 s timeout): an unhealthy instance is restarted, and a deploy only takes traffic once it passes |
| `GET /api/health` | the process is up (no database call): store kind, stage, mail provider, uptime | uptime monitors, people |
| `GET /api/whereami` | country detection works | people |

**Gap:** nothing outside Render watches the site. An external uptime monitor (Better Stack, UptimeRobot, Pingdom)
on `https://rawcasino.io/api/ready` and on the home page would catch Vercel, DNS or Render-wide problems that Render's
own check can't.

## Errors (Sentry)

- **Server** (`apps/server/src/monitor.ts`, `@sentry/node`): on when `SENTRY_DSN` is set. Sends unexpected errors only
  (500s, unhandled rejections, failed background job runs, email and text provider refusals), never expected ones
  (wrong password, insufficient funds). Environment = `SITE_STAGE`; release = `RENDER_GIT_COMMIT`. No request bodies,
  cookies, headers or IP addresses: the request is cut to method and path without query, the user to an id.
  Performance tracing is off (`tracesSampleRate: 0`).
- **Browser** (`packages/shell/src/monitor.ts`, `@sentry/browser`): on when the site is built with
  `VITE_SENTRY_DSN`; environment `VITE_SENTRY_ENV`, release `VITE_RELEASE`. Covers the lobby, the back office and every
  game.

## Logs

The server writes to standard output (`console.log`, `console.error`): start-up steps, job failures (first 400
characters of the result), feed problems, unexpected errors with their stack. Render keeps them for its plan's
retention and can stream them to a log service (syslog: Better Stack, Datadog, Papertrail); the stream's token is set
only in Render. Logs are not structured (no JSON lines, no request ids) and carry no personal data by design.

## Traffic metrics (Site health)

`apps/server/src/metrics.ts` counts every API request except health checks: per hour, requests, server errors (5xx)
and a sample of response times (p50, p95), for the last 7 days, plus the last 500 errors by kind of request (scope and
method, never an id) and status. **Kept in memory:** they start again on every restart or deploy, and with several
instances each has its own.

**System → Site health** (`siteHealth`, 6 hours to 7 days) shows, hour by hour: players on, bets, sign-ins, sign-ups,
deposits and casino win (so peaks show), and the server's requests, errors and response times; the server's uptime
and memory; the database kind; and which requests failed.

**System → Game server jobs** (`rgsHealth`): each job's last run, result and duration; interrupted rounds; pending
payments; the last reconciliations; the last chain checks; free spins outstanding.

## Alerts

Alerts are `alerts` records (`AlertDoc`: rule, level, area, title, detail, link to the page, player, first seen, last
seen, status). They are raised two ways:

1. **As things happen** (from the event stream and the code paths): big win, big loss, large deposit, quick deposits,
   structuring, withdrawal with little play, cash request, staff sign-in refused or from a new browser, emails not
   sending, a network blocked, large tip or rain, VIP level kept or lost, boost started or finished, game launched,
   survey sent.
2. **By the sweep** (`alerts` job, every 2 minutes): conditions over the whole site. An automatic alert whose condition
   has cleared is resolved by the next sweep.

Each alert has a stable id (for example `rgloss:<player>:<day>`), so it's raised once and updated rather than repeated.
Staff mark alerts done in Overview → Alerts.

### Alert rules

Thresholds are in `settings.alertRules`, edited in Overview → Alerts (defaults below).

| Rule | Level | Area | Fires when | Default |
|---|---|---|---|---|
| `stuck` | critical | Money | wins the wallet hasn't confirmed (rounds `debited` with `WIN_PENDING`) | any |
| `wdold` | warning | Money | withdrawals waiting longer than the limit | 24 h (`withdrawalWaitH`) |
| `wd` | info | Money | withdrawals waiting for review | any |
| `approval` | warning | Money | a balance change waiting for a second person | any |
| `cash.request` | warning | Money | a player asked for cash (manual mode) | each |
| `ggrdrop` | warning | Money | GGR so far today is down on the same time last week (only when last week's day had over $200) | 40% (`ggrDropPct`) |
| `gameloss` | warning | Games | the casino is down on one game today | $2,000 (`gameLossUsd`) |
| `drift` | critical / warning | Games | a game paying back more than expected over 7 days, outside what luck explains (needs 300+ rounds; warning tier needs 1,000+) | 5 points (`rtpDriftPts`) |
| `game.launched` | info | Games | a game went live | each |
| `bigwin` | info | Players | one win at or over | $2,500 (`bigWinUsd`) |
| `rgloss` | warning | Players | a player's loss today at or over | $2,000 (`playerLossUsd`) |
| `bigdep` | warning | Players | one deposit at or over | $5,000 (`bigDepositUsd`) |
| `rgdep` | warning | Players | deposits by one player within an hour | 4 (`depositsPerHour`) |
| `struct` | warning | Players | 3+ deposits in a day at 90–99% of $1k / $2k / $5k / $10k | 3 |
| `aml` | warning | Players | a withdrawal after playing less than the last deposit | each |
| `tip.big` | warning | Players | a large tip or rain | — |
| `vipKeep` | info | Players | a player kept or lost their VIP level at review | each |
| `fails` | critical | Security | failed sign-ins site-wide in the last hour | 50 (`failedSignins`) |
| `ipblock` | warning | Security | a network was blocked for attacking sign-in | each |
| `staffip` | critical | Security | a back-office sign-in from a network that isn't allowed | each |
| `staffnew` | warning | Security | a staff sign-in from a new browser or network | each |
| `errors` | warning / critical | System | over 1% of requests failing in the last 2 hours (with 100+ requests); critical at 20+ errors and over 2%. Says what failed and whether the server just restarted | 1% |
| `mail.failed` | critical | System | the email provider refused an email (with its reason) | each, per hour |
| `maint` | info | System | the casino is in maintenance | while on |
| `summary` | info | System | the morning summary | daily |
| `test` | info | System | a test from the back office | on demand |
| `budget` | warning / critical | Marketing | bonus spend this month at 80% / 100% of the budget | `money.bonusBudgetMonthUsd` |
| `boost.started`, `boost.finished` | info | Marketing | a boost window started / finished (report ready) | each |
| `surveySent` | info | Marketing | a survey was sent | each |

### Channels

Set in Overview → Alerts → Channels (`settings.alertChannels`, type `AlertChannel`):

- **Slack** and **Mattermost**: an incoming webhook address (a secret, kept in the database, shown masked). The
  message has the level icon, title, detail and a link to the page in the back office. Redirects are refused, 8 s
  timeout, failures go to Sentry and are dropped (a slow channel never holds up the casino).
- **Email groups**: sent through the same provider as player emails (`ALERTS_FROM` / `MAIL_FROM`).
- Each channel takes chosen **levels** (critical, warning, info) and optionally only some **areas**, and can take the
  morning summary. A **Send test** button raises the `test` alert.

### The morning summary

Once a day at the set hour (UTC; 7 by default), when switched on (`settings.summary`), to its email list and to any
channel marked for it: yesterday's GGR (and the change on the same day last week), profit, amount wagered, deposits,
new players, first deposits, and how many alerts need a look with the top three. The back office shows the same
summary for any day (`dailySummary`).

## Reports (back office)

| Report | Page | What it shows | Source |
|---|---|---|---|
| Snapshot | Overview → Snapshot | GGR, turnover, RTP, players, deposits for a date range | `dashboard` / `summary` over `stats` |
| Live now | Overview → Live now | who's on, where, doing what | profiles' `live` field from the heartbeat |
| Daily reports | Overview → Daily reports | the morning summary for any day | `dailySummary` |
| Performance (BI) | Insights → Performance | money, play, players, devices, countries, channels and VIP for the last N days against the period before | `biReport` (cached) |
| Breakdown | Insights → Breakdown | by game, device, country, channel; sampled when a period holds too many rounds | `breakdown` (cached) |
| Player experience | Insights → Player experience | happiness score, chat mood, NPS, topics, unhappy players | `cxReport` (cached) |
| Retention | Insights → Retention | weekly sign-up cohorts and the share who played in each following week | `retention` |
| Audience, Visitors, Countries | Insights | devices, browsers, time on site; visits and sign-up funnel; by country | `audience`, visitors |
| Profit & loss | Money → Profit & loss | GGR, bonus cost, payment fees, NGR, by day | `profitLoss` |
| Bonus cost | Money → Bonus cost | every bonus by kind against the monthly budget | `bonusReport` |
| Deposits, Withdrawals, Cash requests | Money | lists with status and checks | payments, cash requests |
| Churn & win-back | Marketing | players by churn stage and value at risk | `churnReport` |
| Email results | Marketing | sent, opened, clicked, deposits and play after opening, per email | `emailResults` |
| Traffic & links | Marketing | tracked links, spend, cost per sign-up and first deposit, Refer-A-Friend, email | `trafficReport` |
| Affiliates, Refer-A-Friend | Marketing | sign-ups, deposits, NGR and commission per partner / referrer | `affiliateReport`, `referralReport` |
| Boost report | Marketing → Boosts | turnover, GGR, players, deposits and cost of one boost window | `boostReport` |
| Sports performance | Sports → Performance | handle, payouts, GGR, hold; open bets and liability; by sport, league, market | `sportsStats` |
| Games | Games → Games | per game: rounds, turnover, GGR, RTP against expected, players | stats |
| PAR sheets | Games → PAR sheets | each game's certified RTP, hit rate, volatility, features | `par.json` |
| Reconciliation | Partners → Reconciliation | per operator per day: totals, pending/failed payments, mismatches | `recons` |
| Audit log | System → Audit log | every action | `audit` |

Operators get their own reports through the API: `/v1/reports/daily`, `/v1/transactions`, `/v1/settlements`,
`/v1/reconciliation`.

**How reports are computed:** on request, in the server process, by reading the period's records (up to 200,000 rounds,
transactions or profiles in one read) and adding them up in memory; the heaviest are cached for a few minutes. Fine at
today's volume; at scale they belong in a reporting store (a read replica with SQL aggregates, or a warehouse fed from
the event stream). See [Scaling](17-scaling-and-internal-services.md#5-reports-in-the-api-process).

## What's missing for production-grade monitoring

| Gap | Suggested fix |
|---|---|
| No external uptime check | Uptime monitor on `/api/ready` and the home page, paging on failure |
| Metrics reset on deploy and aren't shared between instances | Export to Prometheus/OpenTelemetry or a hosted metrics service; keep Site health reading it |
| No tracing | Turn on Sentry performance sampling (e.g. 5%) or OpenTelemetry traces |
| No database monitoring in our tools | Supabase's dashboard (connections, slow queries) plus alerts on pool exhaustion and lock waits |
| No alert on a background job that stops running | Alert when `job:<name>` hasn't updated for 3× its interval (today a failed run reaches Sentry, but a job that silently stops doesn't) |
| Logs unstructured | JSON lines with a request id, level and route; ship to a log service |
| No paging rota | Route critical alerts to PagerDuty / Opsgenie as well as Slack |
