# 7. Sportsbook (Raw Sports)

## Pieces

| File | Role |
|---|---|
| `packages/platform/src/opticFeed.ts` | The OpticOdds client and cache: fixtures, odds, results, streams, futures, injuries, same-game-parlay pricer, grader |
| `packages/platform/src/optic.ts` | HTTP helpers for OpticOdds (`OPTIC_BASE = https://api.opticodds.com/api/v3`) |
| `packages/platform/src/sportsPricing.ts` | Prices: margin, parlays, Parlay Boost, same-game parlays, cash out |
| `packages/platform/src/sportsSim.ts`, `sportsTeams.ts` | The simulated feed (used when no OpticOdds key is set, and in tests) and team data |
| `packages/platform/src/platform.ts` (`sports*`, `betStack*`) | Placing, limits, settling, cash out, Bet Stacks, reports |
| `apps/web/src/sports.ts`, `sports.css` | The sportsbook front end: board, game pages, betslip, My Bets, Bet Stacks |

When `OPTICODDS_API_KEY` is set the board reads OpticOdds; without it, `sportsFeedNow()` returns the simulation.

## Leagues carried

23 leagues (`OPTIC_LEAGUES`): NFL, NBA, NHL, MLB, College Football, College Basketball, Premier League, La Liga,
Serie A, Bundesliga, Ligue 1, Championship, FA Cup, Eredivisie, Primeira Liga, MLS, Liga MX, Champions League, Europa
League, Conference League, UFC, EuroLeague, WNBA. Soccer and some basketball league ids are looked up by name at start
because OpticOdds changes them between seasons.

## The feed and its cache

Nothing a player opens waits for OpticOdds: the server fills an in-memory cache on a timer (the `sports` job, every
15 s, calls `OpticFeed.sync()`), and every read comes from the cache.

| Data | Source | Refresh |
|---|---|---|
| Fixtures per league | `/fixtures/active` | every 60 s per league |
| Main prices (moneyline, spread, total, alternates) | Pinnacle (`book`) | live games: 10 s, or 60 s while the odds stream is healthy; games starting within 48 h: 60 s; later games: 180 s |
| Player props and other markets Pinnacle doesn't offer | DraftKings (`depth`) | with the game page |
| A game's full market list | on demand when someone opens the game page | 15 s live, 60 s otherwise |
| Scores and clocks | `/fixtures/results` and the results stream | streams; polling every 60 s when a stream isn't healthy |
| Live odds | server-sent-event streams per sport (`OPTICODDS_STREAM=off` to disable) | continuous; restarted after 60 s of silence |
| Futures | per league | list every 6 h, headline odds every 30 min |
| Injuries | per league | every 30 min |
| Same game parlay factors | OpticOdds parlay pricer (POST) | per request, cached |
| Grading | `/grader/odds` | per leg once its game is over; repeated at most every 30 min per pick |
| Price history (for charts, Top movers) | from the cache | kept in `sportsHist` for 3 days so a deploy doesn't lose it |

Team logos come with the feed (logo colours are read once and cached); league logos are ours.

## Pricing

- **Main lines:** Pinnacle's price with its margin removed and ours put in: **4.5%** (`OPTIC_DEFAULTS.margin`).
- **Props and other markets:** DraftKings' price as offered (DraftKings' own margin).
- **Copilot option:** `OPTICODDS_SOURCE=copilot` takes prices from our OpticOdds Copilot configuration instead.
- **Parlays:** the legs' decimal prices multiplied. **Parlay Boost** raises the winnings for 3+ qualifying legs (legs
  priced -200 or longer): 3 legs ×1.05, rising by 0.05 per leg to 12 legs ×1.50.
- **Same game parlays:** OpticOdds' factor for those legs when it can price them; otherwise a flat 0.93 per extra leg
  (`SGP_CUT`).
- **Cash out:** stake × price × the chance every remaining leg still comes in (from each leg's price now) × 0.95
  (`CASH_KEEP`). If the value moved more than a cent from what the player saw, the new value comes back for them to
  accept.

## Placing a bet (`sportsPlace`)

1. Signed-in account only; sports open to this player (`settings.sports.open`, or test accounts only).
2. Lock `sports:<playerId>`.
3. Every leg is **priced again from the cache now**. A price that moved is taken or refused by the player's setting:
   accept never, only higher, or any. Refused: nothing is placed and the new prices come back.
4. Limits: the house rules narrowed by the player's own sportsbook limits (Sports → Player limits): smallest and
   largest stake (default: the casino's $0.10–$1,000 per bet), and the most one bet can pay (**$25,000**,
   `maxPayoutUsd`). Over it, the message says the largest stake allowed.
5. Play limits (responsible gambling) and balance.
6. The bet is a **round** with `gameId: 'sports'` through the normal wallet path (debit, tx, ledger), plus a
   `sportsBets` record with the legs, prices, boost and same-game factors. Races, VIP progress and missions count it
   when it settles.

There is **no in-play delay**: a live bet is accepted at once at the cached price, which can be up to 10 s old when
the odds stream is down. Most sportsbooks hold live bets for a few seconds and re-check the price
([Security](16-security.md), finding M-5).

## Settling (`sportsSettle`, every 15 s)

- The sweep takes the 1,000 oldest open bets. For each leg whose game is final (or more than 4 hours past its start and
  gone from the board), it asks OpticOdds' grader: won, lost, or push/refund.
- A lost leg loses the bet. When every leg is in, pushed legs drop out and the rest pay at their prices with the boost.
  All pushed: the stake comes back.
- Paying is the normal win credit (tx, ledger). A player opening My Bets also settles their own bets that are due.
- **No staff tool** exists to settle or void a sports bet by hand. A bet whose game is never graded (abandoned game,
  grader outage) stays open; with more than 1,000 open bets, newer ones are only settled when their player looks.
  Both are on the list in [Scaling](17-scaling-and-internal-services.md).

## Bet Stacks

A deck of tickets made for the player: sports picks (and sometimes a casino card), swiped one by one.

- **Picks:** from the live board, excluding picks the player has already been shown (kept in `heads` record
  `stack:<playerId>`, last 2,000). After a stack is finished, the next one is ready **1 hour** later
  (`STACK_COOLDOWN_MS`); the site shows a countdown on the menu, the Welcome back check-in and the banner.
- **Boosted offer** (`sportsOffer` → `sportsOfferAccept`): a pick offered with its winnings boosted for **12 seconds**.
  Rules (Sports → Performance → Bet Stacks boosts, `setSportsRules`):

  | Rule | Default |
  |---|---|
  | Boost | +15% on the winnings |
  | Offer lasts | 12 s |
  | Most staked on a boosted bet | $50 |
  | Long shots (decimal price over) | 3.0: boost +10%, most staked $25 |
  | No boost at all over | decimal 10.0 |
  | Boosted bets per player per day | 20 (`heads` record `offerday:<player>:<date>`) |

  An accepted offer is held for 15 minutes for the bet. **Offers are kept in the server's memory**
  (`offers`, `stackCards` maps), so a restart drops offers in flight.
- **Casino card:** a casino offer in the stack, claimed once, one a day.

## Back office (Sports area)

| Page | What it does |
|---|---|
| Performance | handle, payouts, GGR and hold over a period; open bets and the liability; by sport, league and market; biggest games, wins and open bets; sportsbook rules (open to all or tests only, stakes, most one bet can pay, Bet Stacks boosts) |
| Player limits | limit or block a player on sports; everyone limited, with what they've bet |
| Waitlist | players who asked to hear when Sports opened |
| Odds feed | the feed's state: leagues, last updates, streams, errors; "Test" makes a real call to OpticOdds |

## Running it on internal services

- The cache, the streams and the grading throttle live in one process. Running more than one server needs one feed
  process (or the `JOBS` instance) to own OpticOdds and share the cache through Redis or similar, otherwise each
  instance makes its own OpticOdds calls (and its own rate-limit use).
- OpticOdds limits requests per key; the refresh tiers above decide how many calls 23 leagues make, so adding leagues
  or instances needs checking against the plan's limit.
