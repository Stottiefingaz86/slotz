# 8. Rewards and promotions

All amounts are USD and all bonuses pay cash or free rounds (no wagering requirements). Settings live in
`settings.promos` (type `Promos`, `promos.ts`) over the launch defaults `DEFAULT_PROMOS`, and are edited in Marketing →
Promotions & VIP and the other Marketing pages. Every change is audited. Every payout is a balance change with its reason
(`adjustBalance`), so it appears in `txs`, the ledger, the audit log and Money → Bonus cost.

## VIP levels (`loyalty.ts`)

One level per tier, reached by lifetime wager (Originals count **2×**, `originalsX`; free rounds and tournament play
don't count). The running total is kept per player and checked against a full recount in tests
(`wagerTotals.test.ts`).

| Tier | Lifetime wager | Rakeback (share of every bet) | Cash on reaching it |
|---|---|---|---|
| Bronze | $0 | 0.6% | — |
| Silver | $20,000 | 0.7% | $50 |
| Gold | $100,000 | 0.8% | $250 |
| Platinum | $500,000 | 0.9% | $1,000 |
| Diamond | $3,000,000 | 1.0% | $5,000 |
| Black | $10,000,000 | 1.1% | $15,000 |
| Obsidian | $25,000,000 | 1.2% | $30,000 |

Thresholds, rakeback and level-up cash can be changed per tier. **Keep targets** (`vipReview`, in the alert sweep):
a player who doesn't keep up their play over a period moves to the fallback level staff chose; both outcomes are
audited and raise the `vipKeep` alert.

## Rewards page (claimed by the player)

| Reward | Default |
|---|---|
| Rakeback | the tier's share of every bet, claimable any time |
| Level-up cash | on reaching each tier |
| Weekly bonus | 0.1% of the week's wager, up to $1,000 |
| Monthly bonus | 0.1% of the month's wager, up to $5,000 |
| Daily bonus, daily reload | $0 (off) |
| Daily Race prize | yesterday's finishing place (below) |
| Mobile number gift | $2, once per account, for adding and confirming a number |

`rewards` shows what each would pay now; `claimReward` credits it once (claims are recorded on the player).

## Weekly missions

Six missions a week, one a day, and a chest on Sunday (`weekPlan` in `loyalty.ts`). Targets and rewards scale with the
tier (`missionTarget`, `missionReward`). Kinds: wager on a game, play rounds, win a multiple, play several games, and,
from the week of Monday 28 December 2026 when sports are open, **one sports mission a week** on a seeded day (back an
underdog, a 3-leg parlay, live bets, bets on 2 sports, or a number of bets). Rewards are cash or free spins on a game.
Staff can also write missions in Marketing → Missions.

## Daily Race

Everyone's real-money wager for the UTC day, ranked. Pool **$25,000**, shared by the top **250** places (`racePrize`).
The prize is claimed from Rewards the next day.

## Tournaments (`tournaments.ts`)

Free or paid entry, a starting stack of tournament credits on chosen games, a leaderboard, an optional rebuy. Entry fees
come from the balance. Finished tournaments are settled every minute by the `reminders` job and prizes paid; players
who joined get a reminder email 10 minutes before the start.

## Weekly Raffle

One free ticket a week (signed in, confirmed email, not on a break) and one more per **$500** wagered. Drawn every
Sunday at 20:00 UTC; **10** winning tickets share **$1,000**. The draw is checked every 2 s by the `rain` job and runs
under the lock `raffle:<id>`, from a committed seed, so it can be verified.

## Chat rain and Rain Pot

- **Free rain:** every 15 minutes, open to join for 60 s; up to 40 random joiners share **$50**. Only players who
  wagered in the last 24 hours with a confirmed email, and one account per device (accounts sharing a device sit out
  until staff clear them).
- **Rain Pot** (paid): every hour at :30, open 10 minutes; the casino seeds $100, each $1 entry adds to the pot, 20% of
  entrants (up to 200) share it.
- **Player rain and tips:** see [Wallets](05-wallets-and-payments.md#player-to-player-money).

## Booster packs (`packs.ts`)

Bought packs open into prizes (free spins or a bonus round on a game, each with a sell-back value). A prize can be
played (`redeemPack`) or sold back (`sellPack`). The demo opens packs without charging or keeping anything.
Operators can sell packs through `/v1/packs`.

## Welcome offer

50 free spins at $0.20 on Power Monger with a first deposit of at least $20, valid 7 days (`grantWelcome`, once per
player). Cash requests count as deposits for this.

## Promo codes

Created in Marketing → Promo codes: what the code unlocks (cash or free rounds), limits (total uses, per player once,
segments) and a time window. Players type them in the wallet (`redeemCode`).

## Campaigns and segments

- **Segments** (`segments.ts`): saved rules over player profiles (VIP level, deposits, last play, country, device,
  churn stage, tags, …), counted live.
- **Campaigns:** a reward sent to a segment, or a win-back given to players in a segment who haven't played for a set
  number of days (`campaignsSweep`, in the alert sweep every 2 minutes, a batch at a time). Bonus budget: a monthly
  limit (`money.bonusBudgetMonthUsd`) with alerts at 80% and 100%.

## Boosts (supercharges)

Time windows where rakeback or VIP progress is multiplied, for everyone or a segment (`levelBoosts`,
`saveLevelBoost`). When one starts (`boostAnnouncements`, every minute): a back-office alert and an email to eligible
players, once per window. `boostReport` shows what a window did: turnover, GGR, players, deposits and its cost.

## Refer-A-Friend

A referred friend's wager earns the referrer **0.3%** commission (`refRate`). Invitations by link or email. Reports in
Marketing → Refer-A-Friend. Made-up demo friends are removed on every start.

## Affiliates

Partners with their own portal (`/partners/`, `partners.ts`) and tracked links. Commission on what their players made
the casino (NGR). Report: Marketing → Affiliates (`affiliateReport`).

## Abuse controls on rewards

Disposable email domains are refused at sign-up (`security.ts`); devices shared by several accounts are tagged and
kept out of free rain; tips and rain need a fully verified account; every bonus is counted in Bonus cost against the
monthly budget.
