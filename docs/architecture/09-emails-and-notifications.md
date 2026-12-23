# 9. Emails and notifications

Every email, when it goes and what sends it, is in [reference/emails.md](reference/emails.md). This page explains how
the sending works and every other way players and staff are told things.

## Ways a player is told something

| Channel | What it is | Where it lives |
|---|---|---|
| Email | 40 templates (account, money, rewards, tournaments, boosts, news, chat mentions) | `emails.ts`, `Platform.sendTemplate` |
| The bell | on-site notes: staff messages, system notes (tips, mentions, raffle, tournaments, gifts), new games, new features | `messages` table, plus launches and features added on read; fetched by `lobby.inbox` every 12 s |
| Toast / pop-up | a new bell note while the player is on the site | the lobby, from `inbox` |
| What's New | the feature list in the lobby, and a pop-up the first time | `heads` record `features`, `Platform.FEATURES` |
| Welcome back check-in ("Since you left") | one pop-up after 6+ hours away (at most every 12 hours): VIP, today's race, raffle tickets, today's mission, claimable rewards, what happened (raffle drawn, race result, tips in, new games, new features such as Bet Stacks) | `lobby.checkIn` → `Platform.checkIn`; `apps/web/src/checkin.ts` |
| Security alerts | new sign-in, password or 2-step changes: in the account's Security page and by email | `players.secAlerts`, `secAlert()` |
| Text message | codes only (confirm a number, 2-step sign-in by text, withdrawals) | Twilio Verify |

## How an email is sent

```mermaid
flowchart LR
  T["Trigger<br/>(event, job, staff button)"] --> ST["sendTemplate(to, id, vars, {player})"]
  ST --> C{"Template on?<br/>Optional kind?"}
  C -- "off, or player opted out / unconfirmed / test / blocked" --> X["not sent"]
  C -- "send" --> R["renderEmail: staff wording over the default,<br/>house layout, unsubscribe link, tracking id"]
  R --> M["sendMail → mailer (SMTP or Resend), 8–15 s timeout"]
  M -- "ok" --> L["mails record (opens, clicks),<br/>email.sent event in the timeline"]
  M -- "refused" --> A["critical alert 'Player emails aren’t sending'<br/>+ Sentry"]
```

- **Providers:** SMTP when `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` are set (good for a beta: Gmail caps at about 500 a
  day), otherwise Resend (`RESEND_API_KEY`), from `MAIL_FROM`. With neither, `sendMail` returns false: sign-up codes
  show on screen in the beta stage, and nothing else is sent.
- **Categories** (`cat`): account, money and partner emails always go. Rewards, tournaments, boosts, tips and news, and
  chat mentions can be turned off by the player (Settings → Emails, or the one-click link) and by staff per template
  (Marketing → Emails). Locked templates (sign-in codes) can't be turned off.
- **Who never gets optional emails:** test accounts, closed or excluded accounts, unconfirmed addresses, players who
  turned that kind off.
- **Unsubscribe:** each optional email has a signed link `/api/email/unsub?t=…` (a page that asks first, because link
  checkers open links) and the `List-Unsubscribe` / `List-Unsubscribe-Post: One-Click` headers, so mail apps show
  their own Unsubscribe button.
- **Tracking:** an open pixel `/api/email/o/<id>.gif` and the button's link `/api/email/c/<id>?u=/page`, which only
  ever redirects to a page of our own site, with `utm` tags. Results: Marketing → Email results (`emailResults`): sent,
  opened, clicked, and what players did in the 7 days after opening (deposits, play).
- **Wording:** staff can reword any template in Marketing → Emails (stored in `settings.emails`); the defaults are in
  `emails.ts`. Emails are rendered to HTML and plain text.
- **Throttles:** a run of level-ups sends one email per 30 minutes; chat mentions at most one email per 30 minutes per
  player.

## Triggers

| Trigger | Emails |
|---|---|
| Sign-up, resend code, password reset, 2-step | sign-up code, reset code (locked) |
| An event on the player (`MAIL_EVENTS`): `account.verified`, `account.newDevice`, `account.security`, `account.kyc`, `withdraw.requested`, `withdraw.sent`, `withdraw.rejected`, `vip.levelup`, `freespins.granted`, `referral.joined`, and `deposit.made` | welcome, new device, security change, ID check, withdrawal requested/sent/rejected, level up, free spins, friend joined, deposit received |
| `lifecycleMail` (reminders job, every minute) | confirm-your-email reminders at 1 h, 1 day, 3 days; the welcome series: Originals (day 1), rewards (2), VIP (3), tournaments (5), and day 7 (the welcome offer again, or how the first week went) |
| `tourReminders` (every minute) | tournament starting in 10 minutes |
| `boostAnnouncements` (every minute) | a supercharge has started (once per window) |
| `gameLaunches` (every minute) | a new game is live (once per game) |
| `drawRaffles` (every 2 s) | raffle draws soon, raffle results |
| Staff buttons | a new feature (What's New → Email everyone), a survey, a message to a player |
| Chat | @mention |
| Tips and rain | tip received |

**Automatic vs by hand:** the bell, What's New and Welcome back announce a new feature automatically from its launch
time for 14 days (`FEATURES[id].launchedAt`). **Emailing everyone about a feature is a button** in Marketing → What's
New (`announceFeature` with `email: true`), recorded so it can only go once.

## Bulk sending: a scaling note

Mass emails (a feature, a game launch, a boost) are sent in a loop inside the request or job that started them, one
provider call at a time. That works for thousands of players. For hundreds of thousands the staff button's request
would time out, and a restart mid-loop would stop the run part way. A queue with workers (or the provider's batch API)
is the fix; see [Scaling](17-scaling-and-internal-services.md#6-bulk-email).

## Text messages (Twilio Verify)

`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID`. Twilio makes, sends and checks every code; nothing
about the code is stored here. Used for confirming a mobile number, 2-step sign-in by text (for players without an
authenticator app) and confirming withdrawals. Without the keys, a local test server shows codes on screen.

## Staff notifications

Back-office alerts go to the Alerts page and to channels (Slack, Mattermost, email groups) with the level each channel
takes; the morning summary goes once a day. All in [Monitoring and reports](15-monitoring-and-reports.md).
