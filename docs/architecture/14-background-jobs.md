# 14. Background jobs

The server runs its jobs on timers inside the same process as the API (`startJobs` in `apps/server/src/main.ts`).
Each job has one runner: a run that takes longer than its interval is never overlapped by the next tick. Each run goes
through `Platform.runJob(name)`, which records the outcome in `heads` as `job:<name>` (ok or error, how long, the
result). A failed run is logged and sent to Sentry (`reportJob`). Staff can run any job now from System → Game server
jobs (audited as `job.run`).

`JOBS=off` starts a server with no jobs, so jobs can move to one dedicated instance when the API runs on several.

| Job | Every (first run after start) | Runs | What it does | If it stops |
|---|---|---|---|---|
| `retry` | 15 s (15 s) | `retryPending` | pays pending wins and rollbacks with back-off (15 s, 30 s, 1 min… up to 1 h); after 12 attempts flags for review but keeps trying | wins stay unpaid; the `stuck` alert fires |
| `webhooks` | 5 s (3 s) | `deliverHooks` | posts queued events to operators' webhooks, signed; retries 10 s doubling to 1 h, 20 attempts | operators stop getting events |
| `recovery` | 30 s (5 s) | `recoverRounds` | repairs single-call rounds stuck mid-settlement; settles crash bets whose round ended; completes or voids old blackjack hands and chicken crossings per the policy; closes expired free spins | stuck rounds stay open |
| `reconcile` | 1 h (60 s) | `reconcileDaily` | reconciles yesterday (final) and today for every operator into `recons` | no reconciliation reports |
| `verify` | 6 h (2 min) | `verifyChain('audit')`, `verifyChain('ledger')` | re-hashes both chains; a break is an audit entry `chain.broken` and the job fails | tampering goes unnoticed until the next check |
| `events` | 6 h (5 min) | `purgeEvents` | deletes events older than 90 days | the events table grows |
| `payments` | 3 s (2 s) | `settlePayments` | moves pending deposits on (test deposits on their timer; real ones when their provider reports) | test deposits don't land |
| `rain` | 2 s (1 s) | `drawRains` | draws every chat rain and Rain Pot whose time is up and pays winners; also runs the Weekly Raffle draw and its reminders | rains and the raffle don't draw |
| `alerts` | 2 min (30 s) | `alertSweep(true)` | the site-wide checks (stuck wins, withdrawals waiting, approvals, game losses, RTP drift, GGR drop, bonus budget, failed sign-ins, request errors, maintenance); also the VIP keep-target review and the churn campaigns; resolves alerts whose condition has cleared | no automatic alerts, VIP reviews or win-back campaigns |
| `summary` | 10 min (60 s) | `summaryDue` | sends the morning summary once a day at its hour (UTC) | no morning summary |
| `reminders` | 1 min (20 s) | `tourReminders`, `settleTournaments`, `boostAnnouncements`, `gameLaunches`, `lifecycleMail` | tournament reminders, tournament prizes, boost start emails, new game announcements, sign-up and first-week emails | those messages and tournament payouts stop |
| `sports` | 15 s (10 s) | `OpticFeed.sync()`, `sportsSettle` | refreshes the OpticOdds cache (fixtures, odds, results, streams, futures, injuries) and settles finished sports bets | the board goes stale and bets don't settle |

Other timers in the process (not jobs):

| Timer | Every | What |
|---|---|---|
| Rate-limit bucket cleanup | 10 min | forgets addresses idle for 10 minutes |
| Metrics buckets | per request | hourly request counts kept for 7 days |
| OpticOdds streams | continuous | server-sent events per sport, restarted after 60 s of silence |
| Books warm-up | once at start | loads every game's books into memory |

## Things to know

- **They run in the API process.** A heavy job (a big reconciliation, a long chain check, a mass email) takes CPU from
  requests. The chain check reads the whole ledger and audit log in pages of 2,000 and re-hashes all of it every 6
  hours, which grows with the casino's age.
- **One instance only.** With two API instances both running jobs, most jobs are safe (locks and "once" records) but
  do the work twice; rain draws, raffle draws and payouts are under locks; mass emails record what was sent. Run jobs
  on one instance (`JOBS=off` on the others).
- **No catch-up by design:** a job runs on its interval from start; missed windows (the morning summary hour, a
  tournament end) are handled because each job checks "is anything due" rather than "is it exactly now".
- **Status:** System → Game server jobs shows each job's last run, result and duration from `heads`; Site health
  shows the server's uptime and memory.
