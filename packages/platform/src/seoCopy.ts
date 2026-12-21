/**
 * The launch SEO copy: the block above the footer on every lobby page, the copy made for each game page, and the
 * guides. Staff override any of it in the back office (Content → SEO & guides). `{brand}` becomes the casino's name.
 *
 * Rules for this copy:
 * - facts only, from the catalogue and the promotion rules; nothing a setting can change (prize pools, rates, dates);
 * - a short opening paragraph (the part shown before "See more"), then sections with ## headings, lists, links to
 *   the pages they mention, and a few real questions under "## … FAQ" as ### headings;
 * - plain words, no keyword stuffing: each page names its subject the way a player would search for it.
 */
import type { Guide, SeoPage } from './seo.js';

/** the launch copy for each page; staff override any part in the back office */
export const DEFAULT_PAGES: Record<string, SeoPage> = {
  start: {
    title: '{brand}: Online Casino, Slots and Originals',
    description: 'Play slots, provably fair Originals and scratch cards at {brand}. Cash rakeback on every bet, daily races, a weekly raffle and a VIP Club.',
    heading: 'Online casino where every bet counts',
    body: `{brand} is an online casino built around games we make ourselves: [online slots](/casino/slots) from Raw Studio, provably fair [Originals](/casino/originals) like Crash, Plinko and Blackjack, and instant-win [scratch cards](/casino/scratch-cards). Every bet earns rakeback, and every round can be checked.

## Casino games made in-house
We design and build our own games, so you won’t find them anywhere else.

- **Slots**: feature-led video slots such as [Lantern Lode](/casino/games/lantern-lode) and [Power Monger](/casino/games/power-monger), at 96% RTP.
- **Originals**: fast, simple games with the highest returns in the lobby, from 97.3% to 99.5% RTP: Crash, Plinko, Dice, Wheel, Chicken, Roulette, Blackjack and Craps.
- **Scratch cards**: Emerald Fortune, Tycoon Street and Gold Bullion, with wins up to 10,000x your stake.

Every game has a free demo mode, so you can learn how it plays before you bet real money. Browse them all in the [casino lobby](/casino).

## Rewards on every bet
You don’t need a promo code or an opt-in. Rewards start with your first bet.

- **Rakeback**: a share of every bet comes back to you, ready to claim whenever you like.
- **VIP Club**: seven tiers from Bronze to Obsidian, each with a higher rakeback rate and a level-up reward. See the [VIP Club](/vip-club).
- **Daily races and tournaments**: climb the board to share a prize pool. See [promotions](/promotions).
- **Weekly Raffle**: a free ticket every week and more as you play, drawn live. See the [Weekly Raffle](/promotions/raffle).
- **Booster packs**: open a pack for free spins and bonus rounds on our slots. See [Booster Packs](/booster-packs).

## Provably fair casino games
Every round at {brand} is decided by seeds that are fixed before you bet, and you can check the result afterwards in your own browser. That covers our Originals, our scratch cards and our slots. Read [how provably fair works](/guides/provably-fair) and [what RTP means](/guides/what-is-rtp).

## Play on your phone
The whole casino runs in your phone’s browser with nothing to install. Games fill the screen, and the controls are sized for thumbs.

## Play responsibly
Gambling is entertainment, not a way to make money. Set a budget, take breaks, and use the limits and time-out tools in your account settings. You must be 18 or over to play. Read our guide to [playing responsibly](/guides/responsible-gambling).

## {brand} FAQ
### Are the games at {brand} fair?
Yes. Each result comes from a server seed, your own client seed and a counter. You see the server seed’s fingerprint before you play, and you can reveal it later to check every round.

### Can I play casino games for free?
Yes. Every game opens in demo mode with play credits. Switch to real money when you’re ready.

### What is rakeback?
Rakeback is a share of each bet returned to you as a reward, win or lose. It builds up as you play, and you claim it from Rewards.

### How do I get a raffle ticket?
Create an account, confirm your email and claim your free ticket on the Weekly Raffle page. You earn more tickets as you wager during the week.`,
  },
  home: {
    title: 'Casino Games: Slots, Originals and Scratch Cards | {brand}',
    description: 'Browse every casino game at {brand}: online slots, provably fair Originals, scratch cards, new releases and bonus buy games. Free demo on every game.',
    heading: 'Casino games at {brand}',
    body: `The {brand} casino lobby holds every game we make: [online slots](/casino/slots), provably fair [Originals](/casino/originals) and instant-win [scratch cards](/casino/scratch-cards). Each one has a free demo, shows its RTP before you play, and can be checked for fairness afterwards.

## Find a game
- [Slots](/casino/slots): video slots with bonus rounds, wilds and free spins.
- [Originals](/casino/originals): Coin Flip, Crash, Plinko, Dice, Wheel, Chicken, Roulette, Blackjack and Craps.
- [Scratch Cards](/casino/scratch-cards): scratch and win in seconds.
- [New Releases](/casino/new-releases): our latest games, newest first.
- [Trending Games](/casino/trending): what players are on right now.
- [Bonus Buy](/casino/bonus-buy): slots where you can buy the bonus round.
- [Wheel Games](/casino/wheel-games) and [Tumbles](/casino/tumbles): games grouped by how they play.

Use the search at the top of the menu to find a game by name, and tap the heart on any game to keep it in your favourites.

## Try any game free
Every game in the lobby opens in demo mode. You get play credits, the same maths and the same features as the real game, so you can learn the rules and the bonus round before betting real money.

## RTP and volatility, shown up front
Each game’s info panel lists its **RTP** (the share of stakes it pays back over the long run), its volatility and its biggest win. Our slots run at 96% RTP, our scratch cards at 92%, and our Originals between 97.3% and 99.5%. Read [what RTP means](/guides/what-is-rtp).

## Every bet earns rewards
Whatever you play, each real-money bet earns rakeback, moves you up the [VIP Club](/vip-club) and counts in the daily race. Bets on Originals count double towards your VIP level. See all [promotions](/promotions).

## Casino games FAQ
### Which casino game has the highest RTP?
Blackjack, at 99.51% with the best play. Our Originals (Crash, Dice, Plinko, Wheel and Chicken) pay up to 99%, and each game's info panel shows its exact RTP.

### Can I play these casino games on mobile?
Yes. Every game runs in your phone’s browser and fills the screen, with no app to install.

### How do I know a result wasn’t changed?
Each round is fixed by seeds before you bet. Open a game’s Fairness menu, or read [how provably fair works](/guides/provably-fair).`,
  },
  slots: {
    title: 'Online Slots: Play Raw Studio Slots | {brand}',
    description: 'Play online slots from Raw Studio at {brand}: cluster pays, tumbles, wheel bonuses and bonus buy features at 96% RTP. Free demo on every slot.',
    heading: 'Online slots',
    body: `Our online slots are made in-house by Raw Studio, each built around one strong feature rather than a copy of another game. They run at 96% RTP, show their rules and paytable before you spin, and can all be played free in demo mode.

## Slots to play now
- [Lantern Lode](/casino/games/lantern-lode): an 8×8 cluster-pays slot that tumbles. Lantern wilds grow with every win and hop to a new cell, and a mine cart you fill over time pays a free Mother Lode bonus. Wins up to 20,000x.
- [Power Monger](/casino/games/power-monger): a 3×3 respin slot with a prize wheel at its side. Lock bolts to charge the Storm, Lightning or Tempest wheel for up to 5,000x.

New slots join the lobby as we finish them. See the latest in [New Releases](/casino/new-releases).

## How online slots work
You choose a bet and spin. The result of each spin is fixed the moment you press the button, from seeds set before you bet. Wins come from matching symbols on paylines, in clusters or anywhere on the grid, depending on the game. The paytable in each slot’s menu shows exactly what pays.

## Slot features explained
- **Wilds** stand in for other symbols to complete a win.
- **Tumbles** remove winning symbols and drop new ones in, so one spin can win several times. See [Tumbles](/casino/tumbles).
- **Free spins** are a bonus round of spins that cost nothing, usually with stronger features.
- **Bonus buy** lets you pay a set price to enter the bonus round straight away. See [Bonus Buy](/casino/bonus-buy).

## RTP and volatility
RTP is the share of all stakes a slot pays back over millions of spins; ours is 96%. **Volatility** describes how those wins arrive: a high-volatility slot pays less often but can pay far more in one hit. Read [what RTP means](/guides/what-is-rtp) before you choose.

## Online slots FAQ
### Can I play slots for free?
Yes. Every slot has a demo mode with play credits and the full set of features.

### Are online slots at {brand} fair?
Yes. Each spin can be checked from its seeds after you reveal them. Read [how provably fair works](/guides/provably-fair).

### Do slot bets count towards rewards?
Yes. Every real-money spin earns rakeback and counts towards your [VIP level](/vip-club) and the daily race.`,
  },
  originals: {
    title: 'Originals: Crash, Plinko, Dice, Blackjack and more | {brand}',
    description: 'Provably fair Originals at {brand}: Crash, Plinko, Dice, Wheel, Chicken, Roulette, Blackjack and Craps, up to 99.5% RTP. Bets count double towards VIP.',
    heading: '{brand} Originals',
    body: `Originals are our own fast casino games: simple rules, quick rounds and the highest returns in the lobby, from 97.3% to 99.5% RTP. Every Original is provably fair, and bets on them count double towards your VIP level.

## The Originals
- [Crash](/casino/games/crash): ride the rocket and cash out before it crashes, up to 1,000,000x.
- [Plinko](/casino/games/plinko): drop a ball through 8 to 16 rows of pegs at low, medium or high risk. Up to 1,000x.
- [Dice](/casino/games/dice): roll over or under a number you choose, with a win chance from 0.01% to 98%.
- [Wheel](/casino/games/wheel): pick the risk and the number of segments, then spin for the multiplier.
- [Chicken](/casino/games/chicken): cross the road one lane at a time and cash out when you like. Four difficulties.
- [Roulette](/casino/games/roulette): European roulette with a single zero. 97.3% RTP.
- [Blackjack](/casino/games/blackjack): eight decks, blackjack pays 3:2, with Perfect Pairs and 21+3 side bets. 99.51% RTP with the best play.
- [Craps](/casino/games/craps): the full table with 3D dice, the Pass Line and true odds.

## Why play Originals
- **Clear RTP**: every Original shows its exact return in the game's info panel, and every result can be checked.
- **You set the risk**: choose your win chance, difficulty or risk level, so the same game can be steady or swingy.
- **Fast rounds**: a round takes seconds, with auto-bet where it fits.
- **Double VIP progress**: every bet on an Original counts twice towards your [VIP level](/vip-club).

## Provably fair, every round
Each result is produced from a server seed, your client seed and a counter, using HMAC-SHA256. You see the server seed’s hash before you bet, and you can reveal the seed later to recheck every round in your browser. Read [how provably fair works](/guides/provably-fair).

## Originals FAQ
### Which Original has the best odds?
Blackjack returns 99.51% with the best play. Each Original shows its exact RTP in its info panel, and it applies to every bet.

### Can I try Originals without betting?
Yes. Each Original has a demo mode with play credits.

### What is the biggest win on an Original?
Crash can pay up to 1,000,000x your bet, and Chicken’s hardest road goes higher still.`,
  },
  scratch: {
    title: 'Online Scratch Cards: Scratch and Win | {brand}',
    description: 'Instant-win online scratch cards at {brand}: Emerald Fortune, Tycoon Street and Gold Bullion, with wins up to 10,000x your stake. Built for phones.',
    heading: 'Online scratch cards',
    body: `Scratch a card and know in seconds whether you’ve won. Our online scratch cards look and feel like the real thing, with holographic foil and a coin to scratch with, and they pay up to 10,000x your stake.

## Our scratch cards
- [Emerald Fortune](/casino/games/emerald-fortune): match any of your 15 numbers to the 4 winning numbers. A star wins an instant prize and an emerald wins all 15. About 1 in 3 cards wins.
- [Tycoon Street](/casino/games/tycoon-street): scratch 12 title deeds and collect all 3 streets of a colour to win its rent, boosted by a multiplier up to x10.
- [Gold Bullion](/casino/games/gold-bullion): scratch 9 gold bars and find the same prize on 3 of them, then look for a key in the vault bonus.

## How online scratch cards work
Choose your stake and buy a card. The result is fixed when you buy it, from seeds set before you pay, so scratching only reveals it. You can scratch with your finger or mouse, or reveal the whole card at once. Any win goes straight to your balance.

## Odds, RTP and top prize
Each card shows its prize table and how often it wins before you buy. Our scratch cards return 92% of stakes over the long run, and around 1 card in 3 is a winner. The top prize on each card is 10,000x your stake.

## Scratch cards FAQ
### Can I play scratch cards on my phone?
Yes. They’re built for phones: the card fills the screen and you scratch with your finger.

### Are online scratch cards fair?
Yes. Every card can be checked from its seeds. Read [how provably fair works](/guides/provably-fair).

### Can I try a scratch card for free?
Yes. Each card has a demo mode with play credits.`,
  },
  trending: {
    title: 'Trending Casino Games | {brand}',
    description: 'The casino games players are on right now at {brand}: the Game of the Week, the most-played slots and the busiest Originals. Free demo on each.',
    heading: 'Trending casino games',
    body: `These are the games {brand} players are on right now, led by the Game of the Week. The list follows real play, so it changes through the day.

## How trending works
We rank games by how many players are in them and how much they’re being played at the moment. A new release often climbs quickly; a big win in chat can send a game up the list too.

## What’s usually near the top
- Fast [Originals](/casino/originals) such as Crash, Plinko and Dice, where a round takes seconds.
- Our newest [slots](/casino/slots) and anything picked as Game of the Week.
- [Scratch cards](/casino/scratch-cards) after a top prize has landed.

## Try a trending game first
Every game opens in demo mode with play credits. Check its RTP and biggest win in the info panel before you play for real money, and read [what RTP means](/guides/what-is-rtp) if you’re new to it.

## Trending games FAQ
### What is the Game of the Week?
A game we pick out each week. It leads this page and often comes with a promotion.

### Do trending games pay more?
No. Being popular doesn’t change a game’s maths. Each game’s RTP is fixed and shown in its info panel.`,
  },
  new: {
    title: 'New Casino Games and Slots | {brand}',
    description: 'The newest casino games at {brand}: fresh slots, Originals and scratch cards from Raw Studio. Be first to play the latest releases, free in demo.',
    heading: 'New casino games',
    body: `New games from Raw Studio land here first, newest at the top. Every release is made in-house, so these are games you can only play at {brand}.

## What counts as new
A game stays in New Releases for 30 days after it launches. It carries a New tag in the lobby for the same time.

## Recently added
- **Originals**: Dice, Roulette and Craps joined Crash, Plinko, Wheel, Chicken and Blackjack. See all [Originals](/casino/originals).
- **Slots**: [Lantern Lode](/casino/games/lantern-lode), an 8×8 cluster slot, and [Power Monger](/casino/games/power-monger), a 3×3 wheel slot. See all [slots](/casino/slots).
- **Scratch cards**: Emerald Fortune, Tycoon Street and Gold Bullion. See all [scratch cards](/casino/scratch-cards).

## Try new games free
Each new game has a demo mode, so you can learn the features with play credits before betting. The info panel shows the RTP, volatility and biggest win.

## New games FAQ
### How often does {brand} add new games?
We release games as they’re finished and tested, and announce each one on the site.

### Are new games tested before launch?
Yes. Each game’s maths is simulated over hundreds of millions of rounds, and every round you play can be checked. Read [how provably fair works](/guides/provably-fair).`,
  },
  'bonus-buy': {
    title: 'Bonus Buy Slots: Buy the Bonus Round | {brand}',
    description: 'Bonus buy slots at {brand}: pay a set price and go straight into the bonus round. See the price, the feature and the RTP before you buy.',
    heading: 'Bonus buy slots',
    body: `Bonus buy slots let you skip the wait: pay a set price and the bonus round starts on your next spin. The price, the feature you’re buying and its RTP are all shown before you confirm.

## How bonus buy works
Open the slot’s buy menu, choose a feature and confirm. The price is a multiple of your bet, so a bigger bet means a bigger buy and bigger possible wins. The bonus then plays exactly as if you had triggered it in normal play.

## Bonus buy slots at {brand}
- [Power Monger](/casino/games/power-monger): buy straight into its respin feature, where locked bolts charge the Storm, Lightning or Tempest wheel for up to 5,000x.

More bonus buy slots are added as new [slots](/casino/slots) launch.

## Is buying the bonus worth it?
A bonus buy doesn’t improve a slot’s return; it concentrates it. You pay more per round and get the feature every time, so results swing harder in both directions. It suits players who enjoy the bonus round most and have budgeted for the higher cost per spin. Try it in demo mode first.

## Bonus buy FAQ
### How much does a bonus buy cost?
It depends on the slot and the feature. The price is shown as a multiple of your bet before you confirm.

### Can I try a bonus buy for free?
Yes. Demo mode includes the buy menu, paid with play credits.

### Do bonus buys count towards rewards?
Yes. The price of the buy counts as a bet for rakeback, your [VIP level](/vip-club) and the daily race.`,
  },
  'hold-and-win': { title: 'Hold and Win Slots | {brand}', description: 'Hold and win slots at {brand}: collect cash symbols, respin and fill the screen for the biggest prizes.', heading: 'Hold & win slots', body: 'Land cash symbols to start respins; every new symbol resets the count. Fill the screen for the top prize.' },
  jackpots: { title: 'Jackpot Games | {brand}', description: 'Jackpot slots and games at {brand}, with fixed and growing prizes on every spin.', heading: 'Jackpot games', body: 'Games with jackpot prizes on top of their normal wins.' },
  wheel: {
    title: 'Wheel Games: Spin for Multipliers | {brand}',
    description: 'Wheel games at {brand}: spin our provably fair Wheel Original for up to 49.5x, or charge the prize wheel in the Power Monger slot for up to 5,000x.',
    heading: 'Wheel games',
    body: `Wheel games come down to one moment: the wheel slows, and the pointer picks your prize. At {brand} you can spin a pure wheel game or play a slot with a prize wheel as its bonus.

## Wheel games to play
- [Wheel](/casino/games/wheel): our provably fair Original. Choose low, medium or high risk and 10 to 50 segments, then spin for the multiplier under the pointer. Up to 49.5x.
- [Power Monger](/casino/games/power-monger): a 3×3 slot with a wheel at its side. Lock bolts on respins to charge the Storm, Lightning or Tempest wheel, for up to 5,000x.

## How risk changes the wheel
On the Wheel Original, low risk fills the wheel with small, frequent multipliers. High risk leaves most segments empty and puts large multipliers on a few. The RTP stays the same either way; only the swings change.

## Wheel games FAQ
### Is the wheel random?
Yes. Where it stops is fixed by seeds before you bet, and you can check it afterwards. Read [how provably fair works](/guides/provably-fair).

### Can I play wheel games for free?
Yes. Both games have a demo mode with play credits.`,
  },
  tumble: {
    title: 'Tumble Slots: Cascading Wins | {brand}',
    description: 'Tumble slots at {brand}: winning symbols vanish and new ones drop in, so a single spin can win again and again. Play Lantern Lode free in demo.',
    heading: 'Tumble slots',
    body: `In a tumble slot, a win isn’t the end of the spin. Winning symbols disappear, the symbols above fall into the gaps, and if that makes a new win it happens again, all for the price of one spin.

## Tumble slots at {brand}
- [Lantern Lode](/casino/games/lantern-lode): clusters of 5 or more gems pay on an 8×8 grid that tumbles. Lantern wilds grow with each win they take part in and hop to a new cell, and three of them start free spins where they stay for the whole bonus. Wins up to 20,000x at 96% RTP.

## Why players like tumbles
- One spin can produce a chain of wins.
- Features often build during a chain, such as growing wilds or rising multipliers.
- The grid changes shape as it clears, so no two spins look the same.

## Tumble slots FAQ
### Are tumbles the same as cascades or avalanches?
Yes. Different studios use different names for the same idea: winning symbols are replaced and the spin can win again.

### Do tumbles cost extra?
No. Every tumble in a chain is part of the same spin.`,
  },
  tourneys: {
    title: 'Casino Tournaments: Freerolls and Cash Entries | {brand}',
    description: 'Live and upcoming casino tournaments at {brand}: freerolls and cash entries. Everyone starts level and the top 10 by profit share the prize pool.',
    heading: 'Casino tournaments',
    body: `Casino tournaments at {brand} are a level contest: everyone starts with the same stack of tournament credits, plays the same games for the same time, and the top 10 by profit share the prize pool.

## How tournaments work
- **Join**: enter a freeroll for nothing, or pay the entry for a cash tournament.
- **Play**: you get a stack of tournament credits to use on the tournament’s games. Your own balance isn’t touched while you play.
- **Climb**: the leaderboard ranks players by profit on their stack, live.
- **Win**: when time runs out, the top 10 share the prize pool, paid as cash.

## Freerolls and cash entries
Freerolls cost nothing to enter and are a good way to learn the format. Cash-entry tournaments build their prize pool from the entries, and some let you buy a fresh stack if yours runs out.

## Tournament FAQ
### Does a bigger balance help?
No. Everyone plays the same starting stack, so results come down to how the games run for you in the time allowed.

### Where do I see the schedule?
On the [Tournaments](/promotions/tournaments) page, with what’s live now and what’s next.`,
  },
  promos: {
    title: 'Casino Promotions and Rewards | {brand}',
    description: 'Promotions at {brand}: rakeback on every bet, daily races, tournaments, the Weekly Raffle, daily missions, chat rain and booster packs.',
    heading: 'Casino promotions',
    body: `Promotions at {brand} reward play you were going to do anyway. There are no promo codes to hunt for and no opt-ins: bet, and the rewards build.

## Always on
- **Rakeback**: a share of every bet comes back to you. Claim it from Rewards whenever you like.
- **VIP Club**: seven tiers with rising rakeback and a level-up reward at each. See the [VIP Club](/vip-club).
- **Refer-A-Friend**: earn commission on everything your friends wager. See [Refer a Friend](/refer-a-friend).

## Daily and weekly
- **Daily race**: every real-money bet counts. The players who wager most that day share the prize pool.
- **Daily missions**: a new mission each day, with a reward when you complete it and a chest on Sunday.
- **Weekly Raffle**: a free ticket every week, more as you play, and winning tickets drawn live. See the [Weekly Raffle](/promotions/raffle).
- **Chat rain**: cash shared between players who are active in chat when it rains.

## Compete
- **Tournaments**: everyone starts with the same stack and the top 10 by profit share the pool. See [Tournaments](/promotions/tournaments).
- **Challenges**: be first to hit a target multiplier on a game. Coming soon.

## Booster packs
Open a pack for free spins and bonus rounds on our slots, and sell back any prize you don’t want. See [Booster Packs](/booster-packs).

## Promotions FAQ
### Do I need a bonus code?
No. Rakeback, races and VIP progress start with your first real-money bet.

### How are rewards paid?
Rakeback, level-up rewards, race prizes and raffle prizes are paid as cash to your balance.

### Do demo bets count?
No. Only real-money bets earn rewards and count in races and the raffle.`,
  },
  tournaments: {
    title: 'Slot and Originals Tournaments | {brand}',
    description: 'Join slot and Originals tournaments at {brand}: freerolls and cash entries, the same starting stack for everyone, and the top 10 by profit share the pool.',
    heading: 'Tournaments',
    body: `In a {brand} tournament everyone starts level. You get the same stack of tournament credits as every other player, play the tournament’s games against the clock, and the top 10 by profit share the prize pool.

## How to play a tournament
- **Pick one**: this page shows what’s live and what starts next, with the games, the length and the prize pool.
- **Enter**: freerolls are free. Cash tournaments charge an entry that goes into the pool.
- **Play your stack**: bets come from your tournament credits, not your balance.
- **Watch the board**: the leaderboard updates live, ranked by profit on your stack.

## Prizes
When the tournament ends, the top 10 share the pool and prizes are paid as cash to your balance. The split is shown on each tournament before you join.

## Tips
- Read the rules for the game list and whether you can buy a new stack.
- Higher-volatility games give more chance of a big finish, and more chance of running out.
- Join early: more time means more rounds.

## Tournaments FAQ
### What happens if I run out of credits?
You keep your place on the board. Some cash tournaments let you buy a fresh stack.

### Do tournament bets earn rakeback?
No. Tournament credits aren’t real-money bets. Your entry and prizes are real money.`,
  },
  challenges: {
    title: 'Casino Challenges: Hit the Target Multiplier | {brand}',
    description: 'Casino challenges are coming soon to {brand}: be the first player to hit the target multiplier on a game and win the prize.',
    heading: 'Challenges',
    body: `Challenges are coming soon to {brand}. Each one names a game and a target multiplier: the first player to hit it on a real-money bet wins the prize.

## How challenges will work
- A challenge shows the game, the multiplier to hit, the smallest bet that counts and the prize.
- Play the game as normal. If a round pays the target multiplier or more, and you’re first, the prize is yours.
- Winners are shown on the challenge with the bet that won it.

## While you wait
Join a [tournament](/promotions/tournaments), claim your free ticket in the [Weekly Raffle](/promotions/raffle), or see every offer on the [promotions](/promotions) page.`,
  },
  raffle: {
    title: 'Weekly Raffle: Free Ticket Every Week | {brand}',
    description: 'The {brand} Weekly Raffle: claim a free ticket every week, earn more as you play, and watch the winning tickets drawn live for cash prizes.',
    heading: 'Weekly Raffle',
    body: `The {brand} Weekly Raffle gives every player a free ticket each week and more tickets as they play. Winning tickets are drawn live once a week, and each one pays a cash prize straight to its holder’s balance.

## How to get raffle tickets
- **Free ticket**: sign in, confirm your email and claim it on this page. There’s a new one every draw.
- **Tickets from play**: you earn another ticket each time your real-money wagers that week reach the amount shown above.

Your tickets appear on this page with their numbers, alongside a bar showing how close you are to the next one.

## The live draw
An hour before the draw, ticket holders get an email. Five minutes before, a reminder appears on the site with a link to watch. The winning tickets then come out one at a time, with each winner’s name and prize. If your ticket is drawn, the prize is in your balance right away.

## Prizes
The prize pool and the number of winning tickets are shown at the top of this page. The pool is split equally between the winning tickets, so one player can win more than once.

## A provably fair draw
Before tickets go out, we fix a secret seed for the draw and publish its fingerprint. After the draw the seed is revealed, and anyone can check that the winning tickets are the ones it picks. Read [how provably fair works](/guides/provably-fair).

## Weekly Raffle FAQ
### Do I have to watch the draw to win?
No. Prizes are paid automatically, and you get a notification and an email if you win.

### Do more tickets mean a better chance?
Yes. Every ticket has the same chance, so each extra ticket adds to yours.

### Where can I see past winners?
In the Results table on this page, draw by draw.`,
  },
  vip: {
    title: 'VIP Club: Rakeback and Level-up Rewards | {brand}',
    description: 'The {brand} VIP Club: seven tiers from Bronze to Obsidian, rakeback on every bet, level-up rewards, weekly and monthly bonuses and a personal host.',
    heading: 'The {brand} VIP Club',
    body: `The {brand} VIP Club has nothing to join. Every real-money bet counts towards your level from your first spin, and each tier raises your rakeback and pays a level-up reward.

## VIP tiers
There are seven tiers: **Bronze, Silver, Gold, Platinum, Diamond, Black and Obsidian**. Your tier comes from your lifetime wagers, so it never goes down.

## What each tier adds
- **Bronze**: rakeback, daily missions and a monthly bonus.
- **Silver**: a weekly boost.
- **Gold**: weekly free spins.
- **Platinum**: reloads and a personal VIP host.
- **Diamond**: exclusive events.
- **Black**: higher limits.
- **Obsidian**: bespoke rewards.

A perk that opens at one tier stays with you on every tier above it.

## Rakeback on every bet
Rakeback is a share of each bet returned to you, win or lose. The rate rises with your tier. It builds up as you play and you claim it from Rewards whenever you like.

## Level up faster
Bets on our [Originals](/casino/originals) count double towards your VIP level. Each new tier pays a one-off level-up reward as cash.

## VIP Club FAQ
### How do I join the VIP Club?
You’re already in. Your first real-money bet starts your progress.

### Can I lose my VIP level?
No. Levels are based on lifetime wagers.

### I’m a VIP at another casino. Can you match it?
Talk to our support team about VIP Match.

Read the full guide: [the VIP Club explained](/guides/vip-club).`,
  },
  packs: {
    title: 'Booster Packs: Free Spins and Bonus Rounds | {brand}',
    description: 'Open booster packs at {brand} for free spins and bonus rounds on our slots. See what’s inside and the odds first, and sell back any prize for cash.',
    heading: 'Booster packs',
    body: `A booster pack is a sealed pack with a prize inside: free spins or a bonus round on one of our slots, with rarer prizes worth far more than the pack. You tear it open, the reel spins and your prize lands.

## How booster packs work
- **Choose a pack**: each pack shows its price, everything that can be inside and the chance of each prize.
- **Open it**: tear the top and watch the reel. Prizes come in four tiers: Common, Rare, Epic and Legendary.
- **Play or sell**: play the prize on its slot, keep it in Rewards for later, or sell it back for cash before your first spin.

## What’s inside
Prizes are free spins at a set bet, or a bonus round bought for you, on slots such as [Lantern Lode](/casino/games/lantern-lode) and [Power Monger](/casino/games/power-monger). The pack’s page lists each prize with its value and its odds.

## Try a pack first
Every pack has a demo open. You see the full opening and what you would have won, with nothing charged and nothing kept.

## Fair openings
Each opening is decided by a seed fixed before you buy, shown with your prize so it can be checked. Read [how provably fair works](/guides/provably-fair).

## Booster packs FAQ
### Can I sell a prize I don’t want?
Yes. Sell it back for the cash value shown, any time before you start playing it.

### Do prizes expire?
Kept prizes wait in Rewards. Open the prize there to see how long it’s good for.

Read the full guide: [how booster packs work](/guides/booster-packs).`,
  },
  sports: {
    title: 'Raw Sports: Sports Betting Coming Soon | {brand}',
    description: 'Sports betting is coming to {brand}: football, basketball, baseball, hockey, soccer and more, with live prices, cash out any time and rakeback on every bet. Get told the day it opens.',
    heading: 'Raw Sports is coming',
    body: `Sports betting is coming to {brand}: football, basketball, baseball, hockey, soccer, MMA, tennis, racing, esports and cricket, with live prices that move with the game.

## What to expect
- **Live prices**: odds that update on every play.
- **Cash out any time**: take your winnings at the live price, no waiting for the final whistle.
- **Rakeback on every bet**: win or lose, part of every bet comes back to you, like the casino.
- **One wallet**: bet with the same balance you play the casino with.

Tap **Notify me** on this page and we’ll tell you the day Sports opens.`,
  },
  refer: {
    title: 'Refer a Friend: Earn Commission | {brand}',
    description: 'Invite friends to {brand} and earn commission on every bet they place, paid in cash. Share your link, track your friends and claim any time.',
    heading: 'Refer a friend',
    body: `Invite a friend to {brand} and you earn commission on every real-money bet they place, for as long as they play. It’s paid in cash and there’s no limit on how many friends you invite.

## How Refer-A-Friend works
- **Share your link**: copy it from this page, or send an invite by email from here.
- **Your friend signs up**: they register through your link, so their account is tied to yours.
- **You earn on every bet**: a share of everything they wager becomes your commission, win or lose.
- **Claim when you like**: commission builds up in Rewards with no minimum to claim.

## Track your referrals
This page lists each friend who joined through your link, when they were last active, how much they’ve wagered and what you’ve earned from them.

## Refer-A-Friend FAQ
### How much commission do I earn?
The current rate is shown at the top of this page.

### Does my friend lose anything?
No. Commission is paid by {brand}, not taken from your friend’s bets or winnings.

### Can I refer myself with a second account?
No. One account per person. Self-referrals are removed and the commission cancelled.`,
  },
  guides: {
    title: 'Casino Guides: RTP, Provably Fair and Rewards | {brand}',
    description: 'Guides from {brand}: what RTP means, how provably fair works, the VIP Club, booster packs and playing responsibly. Plain answers, no jargon.',
    heading: 'Casino guides',
    body: `Plain-English guides to how {brand} works: how our games decide their results, what the numbers in a game’s info panel mean, and how the rewards add up.

## Start here
- [What is RTP?](/guides/what-is-rtp) Return to player and volatility explained.
- [How provably fair works](/guides/provably-fair): check any round yourself.
- [The VIP Club explained](/guides/vip-club): tiers, rakeback and level-up rewards.
- [How booster packs work](/guides/booster-packs): opening, playing and selling prizes.
- [Playing responsibly](/guides/responsible-gambling): keeping play fun, and where to get help.

## Have a question we haven’t covered?
Open Live Support from the menu and ask. We add guides for the questions players ask most.`,
  },
};

// ------------------------------------------------------------------ game pages
/** what a game page's copy is built from (the catalogue entry) */
export interface SeoGame {
  id: string;
  name: string;
  studio: string;
  mechanic?: string;
  tags: string[];
  grid?: string;
  volatility?: string;
  maxWinX?: number;
  bonusBuyCost?: number;
  description?: string;
}
/** how a round goes, by mechanic */
const HOW: Record<string, string[]> = {
  crash: ['Set your bet and, if you like, an auto cash-out multiplier.', 'The rocket takes off and the multiplier climbs from 1.00x.', 'Cash out before it crashes to win your bet times the multiplier. Wait too long and the bet is lost.'],
  plinko: ['Choose your bet, the number of rows (8 to 16) and low, medium or high risk.', 'Drop the ball. It bounces left or right off each peg on the way down.', 'You win your bet times the multiplier of the slot it lands in. The edges pay most.'],
  dice: ['Drag the bar to set your target and choose roll over or roll under.', 'The lower your win chance, the bigger the multiplier.', 'Roll. If the number lands on your side of the target, you win.'],
  wheel: ['Choose your bet, the risk level and how many segments the wheel has (10 to 50).', 'Spin the wheel.', 'You win your bet times the multiplier under the pointer when it stops.'],
  chicken: ['Choose your bet and one of four difficulties.', 'Move the chicken across one lane at a time. Each lane it survives raises the multiplier.', 'Cash out whenever you like, or keep going for the golden egg. If a car hits, the bet is lost.'],
  roulette: ['Put chips on the table: single numbers, splits, streets, corners and lines, or outside bets like red or black, odd or even, dozens and columns.', 'Spin the wheel.', 'Bets that cover the number the ball lands on are paid, from 1:1 on even-money bets to 35:1 on a single number.'],
  blackjack: ['Place your bet, plus the Perfect Pairs or 21+3 side bets if you want them.', 'You and the dealer are dealt two cards. Hit, stand, double or split to get closer to 21 than the dealer without going over.', 'The dealer draws to 17 and stands on all 17s. A blackjack pays 3:2 and a normal win pays 1:1.'],
  craps: ['Start with a Pass Line bet and roll the dice.', 'A 7 or 11 on the come-out roll wins; 2, 3 or 12 loses. Any other number becomes the point.', 'Back your bet with odds, then roll the point again before a 7 to win. Come, Place, Field, Hardways and one-roll bets are all on the table.'],
  scratch: ['Choose your stake and buy a card.', 'Scratch the panels with your finger or mouse, or reveal the whole card at once.', 'Match the symbols as the card describes to win the prize shown. Wins go straight to your balance.'],
};
const SLOT_HOW = ['Choose your bet.', 'Spin. Wins are paid as shown in the game’s paytable.', 'Look out for the bonus feature, which is where the biggest wins come from.'];
const kindOf = (g: SeoGame) => (g.tags.includes('originals') ? 'Original' : g.tags.includes('scratch') ? 'Scratch card' : 'Slot');
const times = (x: number) => `${x.toLocaleString('en-US', { maximumFractionDigits: 2 })}x`;

/**
 * A game page's copy, from its catalogue entry: what it is, how to play it, its numbers, the demo, fairness and
 * a few questions. `rtp` is the game's return as shown to players ("96%", "98.5–99%").
 */
export function gameSeo(g: SeoGame, rtp: string, brand: string): SeoPage {
  const kind = kindOf(g);
  const k = kind.toLowerCase();
  const list = kind === 'Original' ? ['Originals', 'casino/originals'] : kind === 'Scratch card' ? ['Scratch Cards', 'casino/scratch-cards'] : ['Slots', 'casino/slots'];
  const how = HOW[g.tags.includes('scratch') ? 'scratch' : g.mechanic ?? ''] ?? SLOT_HOW;
  const ownRisk = g.volatility === 'you choose';
  const facts = [
    `**RTP**: ${rtp}`,
    g.volatility ? `**Volatility**: ${ownRisk ? 'you set the risk yourself' : g.volatility}` : '',
    g.maxWinX ? `**Biggest win**: ${times(g.maxWinX)} your bet` : '',
    g.grid && /\d/.test(g.grid) ? `**Grid**: ${g.grid}` : '',
    g.bonusBuyCost ? `**Bonus buy**: from ${times(g.bonusBuyCost)} your bet` : '',
    `**Made by**: ${g.studio}`,
  ].filter(Boolean);
  const body = `${g.description ?? ''}

## How to play ${g.name}
${how.map((s) => `- ${s}`).join('\n')}

## ${g.name} RTP, volatility and biggest win
${facts.map((f) => `- ${f}`).join('\n')}

RTP is the share of all stakes the game pays back over a very long run, not what you should expect from one session. Read [what RTP means](/guides/what-is-rtp).

## Play ${g.name} free in demo
${g.name} has a demo mode with play credits and the same maths as the real game. Use it to learn the rules${kind === 'Slot' ? ' and see the bonus feature' : ''} before you bet real money, then switch to real play from the game’s top bar.

## Is ${g.name} fair?
Yes. ${g.name} is provably fair: each result comes from a server seed, your own client seed and a counter, all fixed before you bet. Open the game’s Fairness menu to see the seed’s hash, change your client seed, and reveal the server seed to recheck your rounds. Read [how provably fair works](/guides/provably-fair).

## Rewards when you play ${g.name}
Every real-money bet on ${g.name} earns rakeback and counts towards your [VIP level](/vip-club)${kind === 'Original' ? ', at double the normal rate because it’s an Original,' : ''} and the daily race. See all [promotions](/promotions).

## ${g.name} FAQ
### What is the RTP of ${g.name}?
${g.name} has an RTP of ${rtp}.

### What is the biggest win on ${g.name}?
${g.maxWinX ? `Up to ${times(g.maxWinX)} your bet.` : 'The paytable in the game’s menu shows its top prize.'}

### Can I play ${g.name} on my phone?
Yes. It runs in your phone’s browser and fills the screen, with no app to install.

### Can I play ${g.name} for free?
Yes. Open it in demo mode to play with credits.

More games like this in [${list[0]}](/${list[1]}).`;
  return {
    title: `${g.name} ${kind === 'Slot' ? 'Slot' : kind === 'Scratch card' ? 'Scratch Card' : ''}`.trim() + `: Play Online, ${rtp} RTP | ${brand}`,
    description: `Play ${g.name}, ${kind === 'Original' ? 'an Original' : `a ${k}`} by ${g.studio} with ${rtp} RTP${g.maxWinX ? ` and wins up to ${times(g.maxWinX)}` : ''}. Free demo, provably fair, on ${brand}.`.slice(0, 160),
    heading: `${g.name}: ${kind === 'Original' ? 'provably fair Original' : kind === 'Scratch card' ? 'online scratch card' : 'online slot'} by ${g.studio}`,
    body,
  };
}

// ------------------------------------------------------------------ guides
const DAY = Date.UTC(2026, 11, 20);
export const DEFAULT_GUIDES: Guide[] = [
  {
    slug: 'what-is-rtp',
    title: 'What is RTP? Return to player explained',
    description: 'What return to player means on slots and Originals, how it’s measured, how volatility changes a session, and the RTP of every game type at {brand}.',
    updatedAt: DAY,
    published: true,
    body: `RTP, or **return to player**, is the share of all money staked on a game that it pays back as wins over a very long run. A slot with 96% RTP pays back $96 for every $100 staked, averaged over millions of rounds. The other 4% is the **house edge**.

## How RTP is measured
RTP comes from the game’s maths, not from recent results. Before a game launches, its rules are simulated over hundreds of millions of rounds to confirm the figure. A game doesn’t "know" what it has paid lately and never adjusts to catch up: every round is independent.

## What RTP doesn’t tell you
RTP is an average across every player and every round. In one session you can win far more, or lose more, than it suggests. Two things explain why:

- **Sample size**: a few hundred rounds is tiny next to the millions the average is built on.
- **Volatility**: how a game spreads its wins.

## Volatility explained
A **low-volatility** game pays small wins often, so your balance moves gently. A **high-volatility** game pays less often but can pay far more in one hit, so sessions swing harder. Two games with the same RTP can feel completely different. On many of our [Originals](/casino/originals) you choose the volatility yourself by setting the risk or the win chance.

## RTP and house edge of common games
- **Blackjack**: 99.51% with the best play (0.49% edge).
- **Crash, Dice, Plinko, Wheel and Chicken**: up to 99%; the exact figure is in each game's info panel.
- **Craps**: 98.59% on the Pass Line, and odds bets with no house edge.
- **European roulette**: 97.3% (2.7% edge).
- **Slots**: 96% (4% edge).
- **Scratch cards**: 92% (8% edge).

## Where to find a game’s RTP
Every game at {brand} shows its RTP, volatility and biggest win in its info panel before you play.

## RTP FAQ
### Does a higher RTP mean I’ll win?
No. It means the game keeps less over the long run. Any single session can go either way.

### Does RTP change with my bet size?
No. The percentage is the same at every stake.

### Can a casino change a game’s RTP mid-session?
Not here. Each result is fixed by seeds before you bet and can be checked. See [how provably fair works](/guides/provably-fair).`,
  },
  {
    slug: 'provably-fair',
    title: 'How provably fair works',
    description: 'Every round at {brand} can be checked: how server seeds, client seeds and nonces prove a result was fixed before you bet and never changed.',
    updatedAt: DAY,
    published: true,
    body: `Provably fair means you can prove, with maths, that a round’s result was fixed before you placed your bet and wasn’t changed afterwards. You don’t have to take our word for it.

## The three parts
- **Server seed**: a secret random value we choose. Before you play, you see its **hash**, a fingerprint that commits us to that seed without revealing it.
- **Client seed**: a value from your side. You can change it any time, so we can’t predict it.
- **Nonce**: a counter that goes up by one with every bet.

## How a result is made
Each round’s result comes from combining all three with HMAC-SHA256, a standard cryptographic function. The same three inputs always give the same output, and it’s not practical to find a seed that matches a given hash. Because we committed to the server seed’s hash before you bet, and you control the client seed, neither side can steer the outcome.

## Check a round yourself
- Open a game’s menu and choose **Fairness**. You’ll see the server seed’s hash and can set your own client seed.
- Play as normal.
- Choose **Reveal seed**. The old server seed is shown, a new one takes over, and every round you played with the old one is rechecked in your browser.

You can also open any bet in [My Bets](/my-bets) to see its seeds.

## What it covers at {brand}
Most crypto casinos apply this method only to their own simple games. We apply it to everything we serve: our [Originals](/casino/originals), our [scratch cards](/casino/scratch-cards), every spin of our [slots](/casino/slots), booster pack openings and the [Weekly Raffle](/promotions/raffle) draw.

## Provably fair FAQ
### What does the hash prove?
That the server seed existed before your bet. If we changed the seed afterwards, it would no longer match the hash you were shown.

### Why should I change my client seed?
You don’t have to, but setting your own makes it plain that the result depended on a value we couldn’t know in advance.

### Does provably fair change my odds?
No. It doesn’t affect a game’s [RTP](/guides/what-is-rtp); it proves the stated rules were followed.`,
  },
  {
    slug: 'vip-club',
    title: 'The {brand} VIP Club explained',
    description: 'How VIP levels work at {brand}: seven tiers, rakeback on every bet, level-up rewards, weekly and monthly bonuses, and why Originals count double.',
    updatedAt: DAY,
    published: true,
    body: `Every real-money bet counts towards your VIP level, from your first spin. There’s nothing to join and no opt-in.

## The tiers
There are seven: **Bronze, Silver, Gold, Platinum, Diamond, Black and Obsidian**. Your tier is set by your lifetime wagers, so you never drop a level. Each new tier pays a one-off **level-up reward** straight to your balance.

## Rakeback
Rakeback returns a share of every bet to you, win or lose. The rate grows with your tier. It builds up as you play, and you claim it from Rewards whenever you like.

## Weekly and monthly bonuses
On top of rakeback, a weekly and a monthly bonus are worked out from how much you played in that period.

## Perks by tier
- **Bronze**: daily missions and the monthly bonus.
- **Silver**: a weekly boost.
- **Gold**: weekly free spins.
- **Platinum**: reloads and a personal VIP host.
- **Diamond**: exclusive events.
- **Black**: higher limits.
- **Obsidian**: bespoke rewards.

Each perk stays with you on every tier above the one that opens it.

## Level up faster
Bets on our [Originals](/casino/originals) count double towards your progress. They also have the highest [RTP](/guides/what-is-rtp) in the lobby.

## VIP Club FAQ
### Where do I see my level?
On the [VIP Club](/vip-club) page, with your progress to the next tier.

### Do demo bets count?
No. Only real-money bets move your level.

### Can you match my VIP status from another casino?
Ask our support team about VIP Match.`,
  },
  {
    slug: 'booster-packs',
    title: 'Booster packs: how they work',
    description: 'Open a booster pack at {brand} for free spins and bonus rounds on our slots. What’s inside, the prize tiers and odds, and how to sell a prize back.',
    updatedAt: DAY,
    published: true,
    body: `A booster pack holds one prize: free spins or a bonus round on one of our slots, and sometimes something worth far more than the pack cost.

## Opening a pack
Pick a pack in [Booster Packs](/booster-packs). Its page shows the price, every prize that can be inside and the chance of each. Buy it, tear the top open, and the reel spins and lands on your prize.

## Prize tiers
Prizes come in four tiers: **Common, Rare, Epic and Legendary**. Rarer prizes are bigger: more spins, higher bets or a bought bonus round.

## Playing your prize
Choose **Play now** to open the slot with your prize ready, or keep it in Rewards and play it whenever you like.

## Selling a prize
Don’t fancy the game? Sell the prize back for the cash value shown, any time before your first spin.

## Free spins one set at a time
If you already have free spins running on that game, they finish first. Your pack’s spins start straight after.

## Demo opens
Each pack can be opened in demo. You see the whole opening and what you would have won, with nothing charged and nothing kept.

## Booster packs FAQ
### Are pack openings fair?
Yes. Each opening is decided by a seed fixed before you buy, shown with your prize. See [how provably fair works](/guides/provably-fair).

### Can I buy several packs at once?
Yes. Buy more than one and open them one after another.`,
  },
  {
    slug: 'responsible-gambling',
    title: 'Playing responsibly',
    description: 'Simple ways to keep play fun at {brand}: set a budget and limits, take breaks, know the warning signs, and where to get help if gambling stops being fun.',
    updatedAt: DAY,
    published: true,
    body: `Gambling should be entertainment, never a way to make money or solve problems. Every game has a house edge, so over time the casino is expected to win.

## Keep it fun
- Decide what you can afford to lose before you play, and stop when it’s gone.
- Set a time limit as well as a money limit.
- Take regular breaks, and don’t chase losses.
- Don’t play when you’re upset, tired or have been drinking.

## Tools in your account
- **Limits**: set limits on your play in your account settings.
- **Take a break**: lock your account for a time you choose. While it’s locked you can’t play.

## Warning signs
- Spending more money or time than you planned.
- Hiding your gambling from people close to you.
- Borrowing to gamble, or gambling to win back losses.
- Feeling anxious or low about your play.

If any of these sound familiar, take a break and talk to someone.

## Getting help
Talk to our support team any time, and reach out to an organisation such as [GamCare](https://www.gamcare.org.uk) or [Gamblers Anonymous](https://www.gamblersanonymous.org).

## Under 18s
You must be 18 or over to play at {brand}.`,
  },
  {
    slug: 'terms',
    title: 'Terms of Service',
    description: 'The terms that apply when you play at {brand}.',
    updatedAt: Date.UTC(2026, 11, 17),
    published: true,
    body: `Our full terms of service are being finalised and will be published here.

Until then, please contact our support team for the current terms before you deposit. You must be 18 or over to play.`,
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'How {brand} collects, uses and protects your personal data.',
    updatedAt: Date.UTC(2026, 11, 17),
    published: true,
    body: `Our full privacy policy is being finalised and will be published here.

We only collect what we need to run your account, keep it safe and meet our legal duties, and we never sell your data. For any question about your data, contact our support team.`,
  },
];
