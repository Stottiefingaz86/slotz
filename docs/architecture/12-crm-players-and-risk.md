# 12. CRM, players and risk

## Players and accounts

- A **player** record (`players`, id `<operator>:<externalId>`) exists for anyone who plays, including guests trying
  games for fun. An **account** is a player with an email and password (`register`, `finishSignup`).
- Sign-up: email and password (checked against common passwords and, through Have I Been Pwned's k-anonymity API,
  breached ones), a 6-digit code by email (15 minutes, limited tries), disposable email domains refused, robot check.
  Username chosen later (`nameKey` keeps it unique, case-insensitive).
- Sign-in: password, then the second factor if set (authenticator app, text code, or passkey). 8 wrong tries in a row
  lock the account for 15 minutes. A new browser raises a security alert and an email.
- **Mobile number:** optional, confirmed by text; a one-off $2 gift; needed for tips.
- **Terms:** accepted again when their version goes up.
- **KYC (ID check):** a status on the player (`kyc: 'required' | 'verified'`) with a staff note. No ID provider is
  connected; staff set it. An ID check required shows on withdrawals ("ID not checked").

## The event stream and profiles (`crm.ts`)

Every meaningful thing a player does is a `PlayerEvent` in `events`: 41 types in groups Account, Money, Play, Loyalty,
Social, Lobby, Messages (`EVENT_TYPES`). Most are recorded by the platform as they happen; the lobby itself may send
only `page.viewed`, `game.clicked` and `promo.clicked`.

- Each event also updates the player's **profile** (`profiles`): first and last activity, deposits, wager, GGR, VIP
  level, devices, favourite games, churn stage, and so on (lock `profile:<player>`). Profiles keep their totals for
  good; events are kept **90 days**.
- Events feed: segments, campaigns, the alert rules on players (big win, big loss, quick deposits, deposits just under
  a limit), the morning summary, the Activity page (live), and any outside CRM. The code comments name Optimove as the
  intended outside CRM; no connector is built yet (the event stream is the integration point).
- Writes are "never in the way": recording an event can't fail the action that caused it (`note`).

## Segments, churn and campaigns

- **Segments** (`segments.ts`): rules over profiles, counted live (players and profiles are read and kept for two
  minutes). Used by campaigns, boosts, promo codes, missions and emails.
- **Churn** (`churnReport`): every account in a stage (new, active, churning, lapsed, dormant, never deposited),
  judged against each player's own pace (a daily player quiet for 4 days is churning; a weekly player isn't), with
  what each stage is worth a month and the most valuable players slipping away.
- **Campaigns:** see [Rewards](08-rewards-and-promotions.md#campaigns-and-segments).

## Player experience (CX)

`cxReport`: chat mood (`sentiment.ts` scores each chat line and its topics into `cxSignals`), surveys (NPS and
satisfaction, sent by staff, answered in the lobby, `surveyAnswers`), how players play, and one happiness score made of
them; what players talk about and who is unhappy.

## Traffic and attribution

- **Visitors** (`visitors`): `land` records a browser's arrival once per visit (30 minutes apart), keyed by its device
  id: where it came from (referrer, `utm`, tracked link, affiliate), device, country. `visitStep` records the first
  demo round and opening sign-up. A sign-up is linked to its visit.
- **Tracked links** (`links`, `/go/<code>`), ad **spend** entered by staff (`spend`), and email results give cost per
  sign-up and per first deposit by channel (`channels.ts`). Marketing → Traffic & links.
- **Affiliates** and **Refer-A-Friend**: see [Rewards](08-rewards-and-promotions.md).

## Risk and safety (Player 360 → Risk & safety)

| Signal | How it's found |
|---|---|
| Accounts sharing a device | the browser's device id (`X-Device`) seen on several accounts (`devices`, `linkDevice`): all are tagged `shared-device` and sit out free rain |
| Withdrawing with little play | played less than their last deposit before asking to withdraw (`aml` alert) |
| Large deposit | at or over $5,000 (`bigdep`) |
| Quick repeat deposits | 4 or more in an hour (`rgdep`) |
| Deposits just under a round limit | 3 or more in a day at 90–99% of $1k/$2k/$5k/$10k (`struct`, possible structuring) |
| Big loss in a day | $2,000 or more (`rgloss`) |
| Big win | $2,500 or more (`bigwin`) |
| Failed sign-ins | 50 an hour site-wide (`fails`); an address with repeated failures is blocked for an hour |
| New withdrawal address, first withdrawal, ID not checked | flags on the withdrawal |

Thresholds are in System → Alerts rules (`settings.alertRules`); all alerts in
[Monitoring](15-monitoring-and-reports.md#alert-rules).

Staff actions on a player: block (with a reason, optionally until a date), close, unlock sign-in, reset 2-step, sign
out everywhere, set limits, set KYC, add notes and tags, message them, gift, change balance (with approval from $500),
refund, export their data, erase or delete them. Every action is in the audit log.

## Responsible gambling

- **Limits** (`setMyLimits`, `assertRg`): deposit, wager and loss limits per day, week and month, set by the player
  and/or staff; the lower applies. A player's lowering applies at once; a raise or removal waits 24 hours. A bet or
  deposit that would pass a limit is stopped with when it resets.
- **Breaks** (`takeBreak`): 1, 7 or 30 days; no play, deposits, tips or chat spending. Ending a break early needs a
  code sent by email (`breakUnlockCode`).
- **Self-exclusion and blocks** by staff, with an end date that lifts by itself.
- **Alerts** for staff on big losses and quick deposits (above).
- Offshore licence: UK-specific rules are deliberately not applied.

## Countries

- **Site-wide** (`settings.site.blockedCountries`): no sign-up, sign-in or play; a page says the casino isn't
  available. The country comes from Vercel's edge (the player's address), or, without it, a guess from the browser's
  time zone.
- **Per game** (`blockedCountries` on the game's settings): hidden and refused at launch.
- A VPN changes the country seen, as on any site.

## Personal data

Held: email, username, optional name, mobile number, masked addresses (last part removed) and country on sessions,
device ids, browser labels, events for 90 days, chat lines, survey answers. Passwords are PBKDF2-SHA256 hashes (600,000 iterations, older hashes upgraded at the next sign-in) with a salt;
2-step secrets are stored to check codes. Export and erase: [Database](03-database.md#data-kept-and-for-how-long).
