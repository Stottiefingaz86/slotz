# CRM and bonus engine

Decided with Chris, 17 Dec 2026. Supersedes the "bonus balances / wagering rules" lines in `plans/standalone-casino-plan.md`.

## Decisions
- **All bonuses are cash.** No bonus balance, no wagering requirement. Rakeback, rewards, welcome-spin wins, challenge and race prizes all land in the cash balance.
- **Bonuses are driven by behaviour:** events → player profile → segments → triggers → bonus.
- **Optimove (or a similar CRM) plugs in on top.** Our platform tracks every event and can pay every bonus. Optimove can run the campaigns, and our built-in triggers cover the basics without it.
- **Server first.** Behaviour tracking only means something on the shared server (Render + Supabase, site on Vercel). On the browser-only Beta, each visitor has their own database.

## 1. Behaviour tracking (event stream)
One stream of player events, stored server-side and sent out through the existing signed, retried webhook system.

| Group | Events |
|---|---|
| Account | registered, email verified, logged in, session start and end, profile changed, self-excluded or limit set |
| Money | deposit (first, second, nth), withdrawal requested and paid, balance low |
| Play | game opened, round settled (bet, win, multiplier, game, mode), big win, bonus feature hit, free spins started and finished, pack bought and opened |
| Loyalty | level up, reward claimed (daily, weekly, monthly, level-up), rakeback claimed, mission completed, race finished, rain joined |
| Social | referral link shared, friend joined, chat message |
| Lobby | page viewed, game tile viewed and clicked, promotion viewed and clicked |

**Player profile attributes**, kept up to date and exported with events:
- VIP level, lifetime wager, net revenue (NGR), deposit count and total, last deposit;
- last active, favourite games, average bet, country, sign-up source and referrer.

Already in the platform: `round.settled`, `round.resolved`, `win.big` and the `freerounds.*` webhooks. They're used for casino integrations, and the rest of the stream extends them.

## 2. Bonus actions (what can be paid)
All are cash, with each payment tagged by campaign for cost reporting:
- **Cash bonus:** a fixed amount or a % of a deposit, with a cap.
- **Free spins:** game, count, spin value, expiry. Exists already.
- **Booster pack:** exists already.
- **Rakeback boost:** an extra % for a set time.
- **Notification, email or toast:** tells the player what they got.

Every action has caps per player, per day and per campaign, plus a campaign budget that stops it automatically. Each payment writes to the audit log.

## 3. Segments and triggers (back office, works without Optimove)
- **Segments:** rules on profile attributes and events. Examples: "Gold+ who haven't deposited in 14 days", "first deposit, no second within 3 days", "played Power Monger 50+ rounds this week".
- **Triggers:** event + conditions + segment → bonus action. Each has a delay, schedule, frequency cap and on/off switch. Examples:
  - first deposit ≥ $20 → 50 free spins (today's welcome offer, now configurable);
  - level up → level-up cash, by level;
  - 7 days inactive and VIP Silver+ → $5 cash plus a notification;
  - big win ≥ 500× → "Share to chat" prompt.
- **VIP and level config:** thresholds, rakeback %, level-up cash, weekly and monthly bonus sizes per level, all editable.
- **Bonus settings now in code**, to move into the back office:
  - the welcome offer;
  - the REWARDS amounts;
  - the rakeback and level-up figures in TIERS;
  - the missions pool and rewards;
  - the daily race pool and prize split;
  - RAIN size and timing;
  - REF_RATE (referral commission);
  - the Originals 2× rakeback multiplier.

## 4. Optimove connector
- **Outbound:** the event stream and profile attributes are sent to Optimove's API in near real time, plus a nightly full export of profiles. Exact format to confirm against Optimove's integration docs.
- **Inbound:** Optimove campaigns call our bonus API (cash, free spins, pack, notification). We check caps and budgets, pay, tag the payment with the Optimove campaign id, and confirm back.
- **Back office:** connection settings, an event delivery log, and replay for failed sends.

## 5. Reporting
- **Bonus cost vs revenue:** bonus spend against GGR and NGR, by campaign, trigger, segment, VIP level and player.
- **Funnel:** visit → register → verify → first deposit → second deposit, plus retention cohorts.

## Build order
1. Shared server live (Render + Supabase, Vercel sends `/api/` to it).
2. Event stream and player profile.
3. Bonus settings out of code into the back office, with VIP config per level.
4. Bonus actions with caps, budgets and cost tagging.
5. Segments and triggers.
6. Bonus cost reporting.
7. Optimove connector.
8. Challenges and tournaments (they use the same events and actions).
