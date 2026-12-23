# API reference (generated from the code)

Every call our own web apps make. Generated from `packages/platform/src/dispatch.ts` by `docs/architecture/tools/gen-reference.py`; re-run it after changing the API.

**Transport:** `POST /api/{scope}/{method}` with a JSON body. Answers are `{ "data": … }` on success, or `{ "error": CODE, "message": "…" }` with an HTTP status (see [Errors](#errors)). The browser demo calls the same functions in-process (no network).

**Who can call what**
- `game`: the game clients, with a game session id (`session`) from `lobby.launch`. Every call on one session runs under a lock, so two requests on a session never interleave.
- `lobby`: the site. A signed-in player sends `X-Player-Token`; the server pins the call to that account whatever `playerId` the body says. Calls marked **account** need a signed-in player (they move money or change an account); unmarked calls also serve guests (fun play). While the casino is in maintenance only calls marked **maint** answer.
- `admin`: the back office, with `Authorization: Bearer <staff token>`. The **permission** column is checked against the staff member's role (see [roles](#staff-roles-and-permissions)). `login`, `passkeyLogin*`, `needsSetup` and `setupOwner` need no token (the last two are refused on a production server).
- Operators (B2B) use the separate signed REST API at `/v1/*`: see `sdk/INTEGRATION.md`.

Totals: 28 game calls, 133 lobby calls, 212 back office calls.

## Game calls (`/api/game/…`)

| Call | Runs | Notes |
|---|---|---|
| `authenticate` | `authenticate` | Game client start: balance, limits, fairness commitment. |
| `play` | `play` | One round: validate → provably fair pick → debit stake → credit win → close. A failed debit is rolled back; a failed credit leaves the round open with a pending win tx that `retryPending()` keeps paying until the wallet acknowledges. |
| `seen` | `seen` | the client finished showing a feature round |
| `setClientSeed` | `setClientSeed` |  |
| `rotateSeed` | `rotateSeed` | Reveal the active server seed (so every round on it can be checked) and commit to a new one. |
| `history` | `history` |  |
| `replay` | `replay` |  |
| `crashNext` | `crashNext` | Join the shared round (idempotent while it's the same round); settles this player's last one first. |
| `crashLive` | `crashLive` | the shared round's live table (polled while betting is open and while it flies) |
| `crashBet` | `crashBet` | Bet on the announced round; only before take-off. `auto` 0 = manual cash-out only. |
| `crashCancel` | `crashCancel` | Take a bet back before take-off. |
| `crashCashout` | `crashCashout` | Cash out now, at the multiplier on the platform clock; too late once the round has crashed. |
| `crashResult` | `crashResult` | After the crash: reveal the crash point and settle what is still open (auto cash-outs, losses). |
| `chickenState` | `chickenState` | The crossing in progress, if any (to resume after a reload). |
| `chickenStart` | `chickenStart` |  |
| `chickenStep` | `chickenStep` | Cross the next lane. A car there ends the round; the last lane pays the top multiplier. |
| `chickenCashout` | `chickenCashout` | Take the multiplier for the lanes crossed so far. |
| `bjState` | `bjState` | The hand in progress, if any (to resume after a reload). |
| `bjStart` | `bjStart` |  |
| `bjAct` | `bjAct` |  |
| `scratchBet` | `scratchBet` | One scratch card: the win is drawn from the card series, then the card is printed to pay it. Pays scratchPay(card) — what the printed card shows — which always equals the drawn win. |
| `crapsState` | `crapsState` | the table as it stands: the point and every bet still up |
| `crapsRoll` | `crapsRollDice` | One roll. `table` is every bet the player wants up for this roll: anything new is debited, anything taken down is returned, then the dice settle what they settle and the rest stays on the table. The round's bet is what went on this roll; its win is what came back (winnings plus anything taken down). |
| `rouletteBet` | `rouletteBet` | Roulette: one spin settles every chip on the table; x is what they return ÷ what they cost |
| `diceBet` | `diceBet` | One Dice roll: roll = ⌊first 32 bits × 10000 / 2³²⌋ ÷ 100. The player picks a range type (under, over, between, outside, double) and its points; the multiplier is 99 ÷ the win chance. Plain over/under still works. |
| `coinflipBet` | `coinflipBet` | One Coin Flip: up to 20 coins from the first 32 bits of the round's hash (coin i is heads when bit 31 − i is set). The player picks a side, the coins and the least that must land on that side; a win pays RTP ÷ chance. |
| `wheelBet` | `wheelBet` | One Wheel spin: segment = ⌊first 32 bits × N / 2³²⌋. |
| `plinkoBet` | `plinkoBet` | One Plinko ball: path from the seeds, one byte per row. |

## Site calls (`/api/lobby/…`)

| Call | Access | Runs | Notes |
|---|---|---|---|
| `games` | **maint** | `settings` |  |
| `brand` | **maint** | `brand` | public: the lobby's and the back office's look, before anyone signs in |
| `packs` | anyone | `packShop` | booster packs: buy and open, see what you got, play it or sell it back |
| `openPacks` | anyone | `openPacks` | Open packs for a player. charge: take the price from the internal wallet (the house lobby); an operator with its own wallet charges the player itself and opens with charge off. demo: nothing is charged or kept; the reveal is real but the prize is not. |
| `myPacks` | anyone | `packInventory` | a player's pack prizes, newest first |
| `redeemPack` | **account** | `redeemPack` | turn a prize into free spins (or a free bonus round) on its game; the game then opens with it on |
| `sellPack` | **account** | `sellPack` | sell a prize back for its sell value (internal wallets; an operator with its own wallet credits the player itself). A prize waiting to play (Play pressed, not a spin used yet) can still be sold: its spins are cancelled |
| `rewards` | anyone | `rewards` | each reward with what it would pay now and when it is next claimable |
| `freeSpins` | anyone | `myFreeSpins` | free spins given to this player and not yet played (Rewards lists them, with Play) |
| `claim` | **account** | `claimReward` | claim one reward: credits the player's balance if it is ready |
| `vip` | anyone | `vip` | the player's VIP level, progress to the next one, and the whole ladder for the VIP Club page |
| `missions` | anyone | `missions` | This week's missions: one a day, Monday to Saturday, and Sunday's chest. A day's mission counts that day's real-money rounds only. Done missions can be claimed until the week ends; a past day left unfinished is missed. The tier is fixed for the week when first seen. |
| `referrals` | anyone | `referrals` | Refer-A-Friend page: the player's code, friends, and commission |
| `rainInfo` | anyone | `rainInfo` | the rains now: free house rain, Rain Pot, any open staff rain, and the last draw of each, for this player |
| `raffle` | anyone | `raffleInfo` | The raffle for the lobby: this week's draw, the player's tickets (new ones handed out here, so the lobby can reveal them), what's left to wager for the next ticket, and the last draws' winning tickets. |
| `checkIn` | **account** | `checkIn` | The welcome-back check-in: where the player stands now (VIP, today's race, raffle tickets, today's mission, what they can claim) and what happened since `since` (their last visit): a raffle drawn, yesterday's race, tips in, new games. One call, so the pop-up opens with everything at once. |
| `raffleFree` | **account** | `raffleClaimFree` | claim this week's free ticket (signed-in, email confirmed, not on a break) |
| `raffleSeen` | **account** | `raffleSeen` | the player has watched their new tickets revealed |
| `chatPost` | **account** | `chatPost` | Post a chat message: who may chat, staff mutes, spam limits, then the words (chat.ts). Returns the text to show (swearing bleeped), or why it wasn't sent. Two rule breaks in a day bring a mute that gets longer each time. |
| `chatShareBet` | **account** | `chatShareBet` |  |
| `chatShareWin` | **account** | `chatShareWin` | share a casino win in chat: the card comes from the round itself, and stays in the room like any line |
| `chatShareLevel` | **account** | `chatShareLevel` | share your VIP level in chat (the level you're really at) |
| `chatFeed` | anyone | `chatFeed` |  |
| `chatOnline` | anyone | `chatOnline` |  |
| `chatReport` | **account** | `chatReport` | a player reports a chat message; staff see reports in Chat safety |
| `rainJoin` | **account** | `rainJoin` |  |
| `content` | **maint** | `content` |  |
| `boosts` | **maint** | `lobbyBoosts` | the boosts a player can see in the lobby: running now or starting within a day, for their VIP tier (signed out: the ones for everyone). Each comes with its current or next window, so the lobby counts down by itself. |
| `siteStatus` | **maint** | `siteStatus` |  |
| `acceptTerms` | **account** | `acceptTerms` | a player accepts the current terms (asked again whenever the version goes up) |
| `affClick` | **maint** | `affiliateClick` | someone opened an affiliate's link (the lobby sends this once per browser per code) |
| `seo` | **maint** | `seo` | lobby content: banners on Home and Casino, and the Casino carousels |
| `rainClaim` | **account** | `rainClaim` | old clients: joining was collecting. Now it's joining |
| `chatSpend` | **account** | `chatSpend` | spend from your own balance into chat: make it rain on other players, or tip one |
| `myBets` | anyone | `myBets` |  |
| `myRound` | anyone | `myRound` | One of the player's own rounds, to watch again and check: the picture rebuilt from the record, and the fairness proof. The server seed only shows once the player has rotated it (until then, only its hash). Nothing about the player or where they played from goes back. |
| `myTransactions` | anyone | `myTransactions` | Transactions: money in and out that isn't a bet or a win (deposits, rewards and bonuses, packs, refunds) |
| `register` | anyone | `registerPlayer` | sign-up: each attempt is kept on the visitor (Insights → Visitors), failures with the reason |
| `login` | anyone | `loginPlayer` |  |
| `passkeyLoginOptions` | anyone | `passkeyLoginOptions` |  |
| `passkeyLogin` | anyone | `passkeyLogin` | sign in with a passkey: no password, and it counts as two factors (the device, and the face, finger or PIN) |
| `setName` | anyone | `setPlayerName` | The username other players see (chat, races, big wins). 3–20 letters, numbers, dots, dashes or underscores, and nobody else's: two players can't share one, whatever the case. |
| `sportsInfo` | anyone | `sportsInfo` | Sports (coming soon): the waitlist |
| `sportsNotify` | anyone | `sportsNotify` | Notify me: this player hears when Sports opens (a note in their timeline, and they're findable for that email) |
| `sportsBoard` | anyone | `sportsBoard` | the sportsbook board and one game |
| `sportsEvent` | anyone | `sportsEvent` | one game: its prices and the chance chart |
| `sportsAccess` | anyone | `sportsAccess` | sports bets on the real wallet: sports test accounts only (the PIN-gated demo), signed in |
| `sportsPlace` | **account** | `sportsPlace` | Place a sports bet: every leg is priced again from the feed now. A price that moved is taken or refused by the player's setting (accept: never, higher, any); refused, nothing is placed and the new prices come back. |
| `betStack` | anyone | `betStack` |  |
| `betStackPass` | **account** | `betStackPass` | a casino offer skipped or let run out: gone for good |
| `betStackDone` | **account** | `betStackDone` | they reached the end of a stack: the next one is ready an hour later |
| `betStackClaim` | **account** | `betStackClaim` |  |
| `sportsOffer` | **account** | `sportsOffer` |  |
| `sportsOfferAccept` | **account** | `sportsOfferAccept` |  |
| `sportsMyBets` | **account** | `sportsMyBets` | a player's sports bets, newest first, after settling any that are due |
| `sportsMyLimits` | **account** | `sportsMyLimits` | the bet slip: this player's smallest and largest stake (in the currency they bet in) and what's open to them |
| `sportsSgp` | anyone | `sportsSgp` | the betslip asks: how its same game parlays will be priced (the same answer the bet gets when placed) |
| `sportsCashout` | **account** | `sportsCashout` | cash out at today's value; if it moved more than a cent from what the player saw, the new value comes back instead |
| `nameFree` | anyone | `nameFree` |  |
| `security` | **account** | `securityInfo` | the Security page: where the account is signed in, its passkeys, 2-step, and alerts not seen yet |
| `securityAlertsSeen` | **account** | `securityAlertsSeen` |  |
| `revokeSession` | **account** | `revokeSession` | sign one device out (not this one: that's Log out) |
| `signOutOthers` | **account** | `signOutOthers` | sign every other device out (every old key stops working); this device gets a fresh key |
| `resetPassword` | anyone | `resetPassword` | the player opens the link and picks a new password: every device is signed out and any sign-in lock lifts |
| `requestPasswordReset` | anyone | `requestPasswordReset` | Forgot password, step one: a 6-digit code to the account's email, good for 15 minutes. The answer is the same whether or not the email has an account, so nobody can use it to find out who plays here. One code a minute. |
| `resetWithCode` | anyone | `resetWithCode` | forgot password, step two: the code and a new password; every device is signed out and any lock lifts |
| `changePassword` | **account** | `changePassword` | change the password: the current one (and 2-step code) first; every other device is signed out |
| `passkeyOptions` | **account** | `passkeyOptions` | players: add a passkey (a step-up first: password and 2-step code) |
| `passkeyAdd` | **account** | `passkeyAdd` |  |
| `passkeyRemove` | **account** | `passkeyRemove` |  |
| `logout` | **account**, **maint** | `logoutSession` | sign out everywhere: every session key for this account stops working |
| `tfa` | **account** | `playerTfa` |  |
| `finishSignup` | anyone | `finishSignup` | step two of sign-up: a username (unique) and the email code |
| `resendCode` | anyone | `resendCode` | a fresh sign-up code (the old one stops working) |
| `account` | anyone | `account` | the signed-in player's account, as they see it |
| `welcomeOffer` | **maint** | `welcomeOffer` |  |
| `testDeposit` | **account** | `testDeposit` | a test deposit: only where the site allows it (no cashier yet). Logged like a deposit; the first one is the FTD |
| `deposit` | **account** | `startDeposit` | a deposit that waits for the network's confirmations (crypto) or the bank's approval (card) before it lands |
| `payments` | **account** | `myPayments` | a player's deposits still on their way, and the ones that landed in the last day (for the wallet) |
| `myCashRequest` | **account** | `myCashRequest` | the player's side: whether they can ask, what they'd get, and their last request |
| `requestCash` | **account** | `requestCash` | a player asks for cash: straight in (auto), or an alert for staff to give it |
| `withdraw` | **account** | `requestWithdrawal` | A player asks to withdraw: the money leaves their balance straight away (so it can't be played or asked for twice) and waits for staff. Rejected or cancelled, it goes back. |
| `cancelWithdrawal` | **account** | `cancelWithdrawal` | the player takes back a withdrawal nobody has approved yet |
| `track` | anyone | `trackClient` | the page's own behaviour: page views and clicks, for the CRM |
| `ping` | anyone | `ping` | the page's heartbeat while it's open: where the player is, for the back office's 'on the site now' |
| `land` | **maint** | `land` | A browser landed on the site (once per visit): where it came from, on what, and from which country. Keyed by the browser's device id, so a returning visitor is one visitor; a new visit counts after 30 minutes away. |
| `myPhone` | **account** | `myPhone` | what the account page shows about the mobile number, and the gift on offer if none yet |
| `mySurvey` | **account** | `mySurvey` | the survey to show this player now, if any: live, aimed at them, not answered and not put off in the last 3 days |
| `myMailPrefs` | **account** | `myMailPrefs` |  |
| `setMailPrefs` | **account** | `setMailPrefs` |  |
| `laterSurvey` | **account** | `laterSurvey` | "not now": the survey comes back in three days |
| `answerSurvey` | **account** | `answerSurvey` |  |
| `setMyPhone` | **account** | `setMyPhone` | The player adds or changes their mobile number. The first time, if the mobile gift is on, a small cash bonus is paid (once per account, whatever number they add later). |
| `verifyMyPhone` | **account** | `verifyMyPhone` | the code texted to the new number: it's confirmed and saved (and the mobile gift paid, the first time) |
| `resendPhoneCode` | **account** | `resendPhoneCode` | text the code again to the number waiting for it |
| `setMySmsTfa` | **account** | `setMySmsTfa` | Two-step sign-in by text: turning it on or off texts a code to the verified number first (step one, no code), then takes that code (step two). |
| `myLimits` | **account** | `rgStatus` | a player's limits, what applies now, and how much of each is used (the account page and Player 360) |
| `setMyLimits` | **account** | `setMyLimits` | the player sets their own limits: lower (or new) ones apply now; a raise or removal waits 24 hours |
| `affLogin` | anyone | `affLogin` | the partner area (affiliates): its own sign-in, carried as affToken |
| `affAcceptInvite` | anyone | `affAcceptInvite` | the affiliate opens their invite and sets a password; signed in straight away |
| `affRequestReset` | anyone | `affRequestReset` | forgot password in the partner area: a code by email, the same answer for any email |
| `affResetWithCode` | anyone | `affResetWithCode` |  |
| `affPortal` | anyone | `affPortal` | The partner area: the affiliate's own figures, link, players (no names or contact details) and our brand assets. Figures are shared with the back office and kept for five minutes. |
| `affUpdate` | anyone | `affUpdate` | the affiliate keeps their own business, channel and payout details up to date (deal and status stay with staff) |
| `visitStep` | anyone | `visitStep` | a visitor's step on the way in (played a demo round, opened sign-up); only the first time counts |
| `visitPage` | anyone | `visitPage` | a signed-out visitor looked at a page (or tried a game in demo): what they're doing, for Insights → Visitors |
| `inbox` | anyone | `inbox` | the player's on-site messages from staff, newer than they've already got |
| `chatRain` | **account** | `chatRain` | A player makes it rain in a chat room: the amount is split evenly between players who chatted there in the last 10 minutes (up to `seats`, picked at random, never the sender). Same rules as tips. Only what's actually shared leaves their balance; the room sees who caught it; each catcher gets a note. |
| `sendTip` | **account** | `sendTip` | A tip to another player: from a fully verified account (confirmed email and a mobile number), $1 to $1,000 a tip, $500 a day in all, never during a break. The money leaves the sender's balance and lands in the other player's at once; both see it in their wallet, the receiver gets a note and an email. |
| `inviteInfo` | anyone | `inviteInfo` | an invite link was opened: the email to fill in on the sign-up, and the inviter sees it was opened (30 days) |
| `redeemCode` | **account** | `redeemCode` | a player types a code in the wallet: checked, then what it unlocks goes straight in (once per player) |
| `findPlayers` | **account** | `findPlayers` |  |
| `myBreak` | **account** | `myBreak` |  |
| `takeBreak` | **account** | `takeBreak` | start a break: 1, 7 or 30 days (or carry over a break set on this browser before breaks were kept on the account) |
| `breakUnlockCode` | **account** | `breakUnlockCode` | "end it early": a 6-digit code to their email (15 minutes); they type it to end the break |
| `breakUnlock` | **account** | `breakUnlock` |  |
| `feedbackSurvey` | **account** | `feedbackSurvey` | The Beta feedback survey, opened from the Beta tag next to the logo: always there for signed-in players, answered as often as they like (once an hour). It sits in Marketing → Surveys like any other, so staff can change its questions and read the answers; made with these questions the first time it's asked for. |
| `referralInvite` | **account** | `referralInvite` | Invite a friend by email (Refer a friend): checked, then the friend gets one email with the player's link. Not your own address, not someone who already has an account, not a throwaway inbox; 10 invites a day; the same address is emailed at most once a month whoever invites it. |
| `useReferral` | **account** | `applyReferral` | a new player arrived through a referral link: link them to its owner (once, never to themselves) |
| `claimMission` | **account** | `claimMission` | claim a finished mission: cash to the balance, or free spins on its game |
| `playing` | anyone | `playing` |  |
| `gameRanks` | **maint** | `gameRanks` |  |
| `feed` | **maint** | `feed` |  |
| `race` | anyone | `race` | today's race: the clock, the pool, the top of the board and where you stand |
| `gameStats` | anyone | `gameStats` | The game page under the player: return to players over 24 hours, 7 and 28 days and all time, the biggest wins and luckiest multipliers, and the player's own figures. Real money only, in USD. |
| `tournaments` | anyone | `tournaments` | the lobby's tournaments: running, coming up, and the ones that ended in the last day |
| `tournament` | anyone | `tournament` | one tournament with its leaderboard (top 50, and your row wherever you are) |
| `tournamentJoin` | **account** | `tournamentJoin` | enter: cash tournaments take the fee from your balance; either way you get the starting stack |
| `tournamentRebuy` | **account** | `tournamentRebuy` | rebuy: out of credits in a cash tournament with rebuys left, pay the entry again for a fresh stack. The stack is added to what you've received, so profit stays fair; 90% of the fee joins the pool. |
| `tournamentLaunch` | **account** | `tournamentLaunch` | open one of the tournament's games on your stack of credits |
| `launch` | anyone | `createSession` |  |
| `balance` | anyone | `playerBalance` |  |
| `wins` | anyone | `settings` |  |

## Back office calls (`/api/admin/…`)

| Call | Permission | Runs | Notes |
|---|---|---|---|
| `me` | signed-in staff |  |  |
| `updateMyLogin` | signed-in staff | `updateMyLogin` | Staff change their own sign-in email or password. Their current password (and 2FA code, when it's on) proves it's them; a new password follows the same rules as everyone's; every other session of theirs is signed out. |
| `passkeys` | signed-in staff | `adminPasskeys` |  |
| `passkeyOptions` | signed-in staff | `adminPasskeyOptions` | staff: passkeys for the back office |
| `passkeyAdd` | signed-in staff | `adminPasskeyAdd` |  |
| `passkeyRemove` | signed-in staff | `adminPasskeyRemove` |  |
| `logout` | signed-in staff | `logout` |  |
| `dashboard` | read | `summary` | GGR / turnover / RTP for a day range, in USD-equivalent micros. |
| `gameRanks` | read | `gameRanks` |  |
| `smsStatus` | read | `smsStatus` | the back office: is a text-message provider connected? |
| `liveNow` | read | `liveNow` | Who is on the site right now (signed in, seen in the last two minutes): counts for everyone, and one page of players, filtered, searched and sorted. Built to scale: everything it filters and sorts on is kept on the profile (where they are, device, name, this visit's stake), so only the page shown reads players and events. |
| `liveMoney` | read | `liveMoney` | The money, live: today so far (UTC day) against the same point yesterday, the last hour minute by minute, and deposits still waiting on the network or the bank. USD-equivalent; real-money rounds only. |
| `summary` | read | `summary` | GGR / turnover / RTP for a day range, in USD-equivalent micros. |
| `dailyRows` | read | `dailyRows` |  |
| `siteHealth` | read | `siteHealth` | Site health, hour by hour: players on, bets, sign-ins, sign-ups, deposits and casino win, so peaks show; plus the server's own requests, errors and response times when it's running. |
| `retention` | read | `retention` | Retention, Mixpanel style: players grouped by the week they joined, and the share of each group who played again in each week after (week 0 = the week they joined). Plus day 1 / 7 / 30 return rates. "Played" = any bet on that day (from the daily stats); real accounts only on the real site. |
| `deposits` | read | `depositsList` | deposits, newest first, for Money → Deposits |
| `games` | read | `brand` | The brand in force: the platform's, with an operator's override for its games. |
| `updateGame` | games:write | `updateGame` |  |
| `operators` | read | `operators` |  |
| `operator` | read | `operator` |  |
| `createOperator` | operators:write | `createOperator` |  |
| `updateOperator` | operators:write | `updateOperator` |  |
| `setOperatorGame` | operators:write | `setOperatorGame` |  |
| `rotateSecret` | operators:write | `rotateSecret` |  |
| `walletCheck` | operators:write | `walletCheck` | Run the wallet test harness against an operator's seamless wallet (their URL, or a sandbox:// URL), using their signing secret and a funded test player. Logged in the audit trail. |
| `players` | read |  |  |
| `playersBoard` | read | `playersBoard` | the Players page: views (recent, newest, oldest, valuable, winning, struggling, churning) with each account's totals |
| `player` | read | `player` |  |
| `setPlayerTest` | players:write | `setPlayerTest` | back office: mark a player as a staff test account (left out of reports and marketing; can bet in the Sports demo) |
| `sportsStats` | read | `sportsStats` | Back office → Sports → Performance: handle, payouts, GGR and hold over a period; open bets and what they could cost (liability); by sport, league and market; the biggest games, wins and open bets. Money in USD. |
| `setSportsTest` | players:write | `setSportsTest` | back office: let a player bet real balance in the sports demo, or stop them (players:write, audited) |
| `setSportsLimits` | players:write | `setSportsLimits` | back office (Player 360 → Sportsbook limits): limit or block a player on the sportsbook, or clear it (audited) |
| `sportsLimitedPlayers` | read | `sportsLimitedPlayers` | back office, Sports → Player limits: everyone limited or blocked, with what they've bet |
| `sportsPlayerLimits` | read | `sportsLimitsOf` | what one player may do on the sportsbook: the house rules narrowed by their own limits (amounts in USD) |
| `createTestPlayer` | players:write | `registerPlayer` |  |
| `setPlayerBlocked` | players:write | `setPlayerBlocked` |  |
| `securityOverview` | settings:write | `securityOverview` | System → Security: who can get in, from where, and who's been trying |
| `revokeStaffSession` | settings:write | `revokeStaffSession` |  |
| `unblockIp` | settings:write | `unblockIp` |  |
| `updateSecurity` | settings:write | `updateSecurity` |  |
| `withdrawals` | read | `withdrawalsList` | Money → Withdrawals: the queue and what's been decided, with who the player is |
| `approveWithdrawal` | wallet:adjust | `approveWithdrawal` | Staff approve a withdrawal. At or above the two-approval amount it needs two different people; the last approval sends it. No payout provider is connected yet, so sending is recorded with a test transaction id. |
| `rejectWithdrawal` | wallet:adjust | `rejectWithdrawal` |  |
| `moneyRules` | settings:write | `updateMoneyRules` |  |
| `liability` | read | `liability` |  |
| `profitLoss` | read | `profitLoss` | Profit and loss, day by day: what players bet and won (GGR), minus bonuses (NGR), minus payment fees, gives the casino's profit. Our own games cost nothing to run per bet. Deposits and withdrawals show the cash moving. |
| `siteSettings` | read | `settings` |  |
| `updateSite` | settings:write | `updateSite` | System → Site status: maintenance and the notice strip; saved, checked and audited |
| `tourTemplates` | read | `settings` |  |
| `saveTours` | marketing:write | `saveTours` | Marketing → Tournaments: the repeating schedule; checked, saved and audited |
| `alerts` | read | `alerts` | Home → Alerts: open alerts a page at a time, newest first, with counts by level and area |
| `alertDoneRule` | players:write | `alertDoneRule` | mark every open alert of one kind done at once (e.g. all of today's big wins) |
| `alertChannels` | settings:write | `alertChannels` | the channels, with webhook addresses hidden (they're secrets: anyone with one can post) |
| `saveAlertChannel` | settings:write | `saveAlertChannel` |  |
| `deleteAlertChannel` | settings:write | `deleteAlertChannel` |  |
| `testAlertChannel` | settings:write | `testAlertChannel` | send a test message to one channel |
| `exportPlayer` | players:write | `exportPlayer` | GDPR: everything we hold about a player, as one file for them |
| `erasePlayer` | admins:write | `erasePlayer` | GDPR: remove a player's personal details at their request. Money and play records stay (the law requires them), but no longer say who it was: email, name, devices and notes go, and the account is closed. |
| `deletePlayer` | admins:write | `deletePlayer` | Delete a player from the back office: their personal details are erased (as for GDPR) and the account is hidden from every list and search. Bets, payments and the audit log stay, as the money records must, but no longer say who it was. Refused while they still have money, a game in play or a payment waiting. |
| `alertDone` | players:write | `alertDone` |  |
| `alertRules` | settings:write | `updateAlertRules` |  |
| `dailySummary` | read | `dailySummary` | The morning summary: yesterday's numbers (UTC day) and what needs a look. It's sent by email at the set hour once an email provider is connected; the back office shows the same summary any time. |
| `updateSummary` | settings:write | `updateSummary` |  |
| `affiliates` | read | `affiliates` | ------------------------------------------------------------------ affiliates |
| `saveAffiliate` | marketing:write | `saveAffiliate` | add or change an affiliate (by code); checked and audited |
| `affiliateInvite` | marketing:write | `affiliateInvite` | staff invite an affiliate to the partner area: a one-time link to set their password (7 days; a new one replaces it) |
| `affiliateReport` | read | `affiliateReport` | Affiliates report for a period: per affiliate, their sign-ups, first deposits, deposits, what their players made the casino (NGR) and the commission owed; plus where all new players came from (affiliates, friends' referrals, direct). |
| `riskOverview` | read | `riskOverview` | Risk & safety: what needs a look today, in one place. Shared devices (several accounts on one browser), big wins to review, players waiting on KYC, and accounts suspended, self-excluded or closed. |
| `playerResetLink` | players:write | `playerResetLink` | support: a one-time link that lets the player set a new password (lasts 24 hours; a new one replaces the old) |
| `player360` | read | `player360` | Player 360: the whole account on one page |
| `setPlayerKyc` | players:write | `setPlayerKyc` | KYC: 'required' holds withdrawals until the documents are checked (with the cashier), 'verified' once they are |
| `rebuildProfile` | players:write | `rebuildProfile` | rebuild a profile from history (support: when its totals look wrong) |
| `events` | read | `events` | the CRM event stream: everyone's, by kind or group, newest first; and how many of each in the last day |
| `eventCounts` | read | `eventCounts` | how many of each event in the last `hours` |
| `addPlayerNote` | players:write | `addPlayerNote` |  |
| `sendMessage` | players:write | `sendMessage` | Staff message a player: an on-site notification (their bell, and a pop-up if they're on the site), an email, or both. Email goes out once an email provider (Optimove) is connected; until then it waits in the outbox, marked so. Every message is in the audit log and in the player's 360. |
| `playerMessages` | read | `playerMessages` | what staff have sent this player, newest first |
| `playerTimeline` | read | `playerTimeline` | everything a player did, newest first, with filters (Player 360 → Timeline) |
| `chatMute` | players:write | `chatMutePlayer` | staff mute a player in chat for a while (0 minutes lifts it) |
| `endBreak` | players:write | `endBreak` | staff end a break (the player asked, e.g. took one by mistake): logged with the reason |
| `setVipLevel` | players:write | `setVipLevel` | staff place a player at a VIP level (or back to what they've wagered, with 0); reason kept in the audit log |
| `vipKeepStatus` | read | `vipKeepStatus` | where a player stands against their VIP keep target (Player 360) |
| `segments` | read | `segmentsWithCounts` | all segments with how many players are in each now (the standard ones are added the first time) |
| `missionMonth` | read | `missionMonth` | Marketing → Missions & levels: a month of missions for every tier, with the level boosts running |
| `saveMissionDate` | marketing:write | `saveMissionDate` | plan a date: the Bronze mission (every tier scales from it) and any tier set by hand; null puts it back to automatic |
| `saveMissionScale` | marketing:write | `saveMissionScale` |  |
| `launches` | read | `launchesView` | Games → Launches: new games and how players were told |
| `featuresView` | read | `featuresView` |  |
| `announceFeature` | marketing:write | `announceFeature` |  |
| `announceLaunch` | marketing:write | `announceLaunch` | Tell players a game is out: the bell, the check-in and (when Email is on, or staff send it) an email to everyone who takes Tips and news emails, once per game. Returns how many were emailed. |
| `saveLaunchPrefs` | marketing:write | `saveLaunchPrefs` |  |
| `levelBoosts` | read | `levelBoosts` |  |
| `gameSds` | read | `gameSd` | how much one round's payout swings for a game (its PAR sheet's standard deviation, base game), for drift checks |
| `boostReport` | read | `boostReport` | What a boost did in one of its windows, from real rounds and deposits: turnover, GGR, players, deposits, what the boost cost (extra rakeback, or extra VIP progress), the same figures for the same time a week before, a timeline across the window, and the games and players that made it. Who it applied to is checked against today's VIP levels and segments. |
| `trafficReport` | read | `trafficReport` | Marketing → Traffic: tracked links, spend and where players came from; Refer-A-Friend; email results |
| `saveLink` | marketing:write | `saveLink` | a new tracked link, or a change to one (its code never changes once made: it's in posts already) |
| `archiveLink` | marketing:write | `archiveLink` |  |
| `addSpend` | marketing:write | `addSpend` |  |
| `deleteSpend` | marketing:write | `deleteSpend` |  |
| `referralReport` | read | `referralReport` | How Refer-A-Friend is doing: who refers, how many friends joined and deposited, what those friends are worth to the casino, and the commission earned and paid. Commission is the same as the player sees: their friends' real-money wagers times the rate. |
| `sportsWaitlist` | read | `sportsWaitlist` | back office, Sports → Waitlist: who asked to hear when Sports opens, newest first, and sign-ups per day (30 days) |
| `sportsFeed` | read | `sportsFeed` |  |
| `sportsRules` | read | `sportsRules` | the sportsbook's own rules (Sports → Performance): open to everyone or tests only, the most one bet can pay, and the smallest and largest stake for everyone (unset = the casino's per-bet limits) |
| `setSportsRules` | settings:write | `setSportsRules` |  |
| `sportsFeedTest` | read | `sportsFeedTest` | back office, Sports → Feed → Test: a real call to OpticOdds (its leagues for a sport, and the fixtures with odds) |
| `visitorsList` | read | `visitorsList` | back office, Insights → Visitors: every browser seen in the period (signed out or not), newest first: where they are, their device, where they came from, what they looked at, and how far they got (sign-up attempts included) |
| `emailResults` | read | `emailResults` | Every email over the last `days` days: how many went out, were opened and clicked, and what the players did in the 7 days after opening (deposited, played): the money each email brought in. Plus the latest sends, one by one. |
| `saveLevelBoost` | marketing:write | `saveLevelBoost` |  |
| `deleteLevelBoost` | marketing:write | `deleteLevelBoost` |  |
| `deepDive` | read | `deepDive` | A stat, opened up: its trend by day, how it splits by VIP level, device, country and where players came from, the spread behind an average (deposit sizes, bet sizes…), and the players who make it. From the same records as Breakdown. |
| `audience` | read | `audience` |  |
| `breakdown` | read | `breakdown` |  |
| `cxReport` | read | `cxReport` | Player experience for the last `days`: how happy players are (chat mood, NPS and satisfaction from surveys, and one happiness score made of them), what they talk about, who's unhappy, and how they play. |
| `surveys` | read | `surveys` | surveys with how many players they're aimed at and how many answered |
| `saveSurvey` | marketing:write | `saveSurvey` |  |
| `surveyStatus` | marketing:write | `setSurveyStatus` |  |
| `deleteSurvey` | marketing:write | `deleteSurvey` |  |
| `surveyResults` | read | `surveyResults` | a survey's results: per question (NPS, ratings, choices, written answers with their mood) |
| `seedSegments` | marketing:write | `seedSegments` | Add the standard segments (VIP levels, lifecycle, value…). Runs once by itself; after that, only the ones missing by name are added, when staff ask for them back. |
| `churnReport` | read | `churnReport` | The churn detector: every player with an account put in a stage (new, active, churning, lapsed, dormant, never deposited), what each stage is worth a month, how long players have been quiet, and the most valuable players slipping away. "Churning" is judged against each player's own pace: a daily player quiet for 4 days is churning, a weekly player isn't. |
| `stageSegment` | marketing:write | `stageSegment` | the saved segment for one stage, made the first time it's needed ("Churning players", "Lapsed players"…) |
| `segmentPreview` | read | `segmentPreview` |  |
| `saveSegment` | marketing:write | `saveSegment` |  |
| `deleteSegment` | marketing:write | `deleteSegment` |  |
| `campaigns` | read | `campaigns` |  |
| `promoCodes` | read | `promoCodes` | ------------------------------------------------------------------ promo codes (Marketing → Promo codes) |
| `savePromoCode` | marketing:write | `savePromoCode` | create or change a code: what it unlocks, the limits and the window |
| `deletePromoCode` | marketing:write | `deletePromoCode` |  |
| `saveCampaign` | marketing:write | `saveCampaign` | add or change a campaign; checked and audited |
| `campaignStatus` | marketing:write | `setCampaignStatus` |  |
| `emailTemplates` | read | `emailTemplates` | every email, what it says now, whether it's on, and how many went out in the last 7 days |
| `cashRequests` | read | `cashRequests` | Money → Cash requests: waiting ones first, then the latest decided |
| `cashRequestCount` | read | `cashRequestCount` | how many are waiting (the back office checks this often, and plays a sound when it goes up) |
| `chatDelete` | players:write | `chatDelete` | staff take a message down (Chat safety); it disappears for everyone |
| `giveCash` | wallet:adjust | `giveCash` | staff (or the auto setting) give the cash: into the balance like a deposit, so the welcome offer and deposit campaigns work |
| `declineCash` | wallet:adjust | `declineCash` |  |
| `saveCashRequestSettings` | settings:write | `saveCashRequestSettings` |  |
| `emailPreview` | read | `emailPreview` | an email as players see it, with made-up details (the back office's preview) |
| `saveEmail` | marketing:write | `saveEmail` | save staff's wording (blank fields go back to ours) and whether it's on |
| `testEmail` | marketing:write | `testEmail` | send an email to a member of staff with made-up details, marked as a test |
| `sendCampaign` | marketing:write | `sendCampaign` | a one-off campaign: everyone in the segment gets it now (once each) |
| `campaignResults` | read | `campaignResults` | what a campaign did: who got it, what it cost, and how many have played or deposited since |
| `giftPlayer` | marketing:write | `giftPlayer` | A gift to one player from Player 360: cash (a bonus on their balance; a second approval from the usual amount) or free spins / free bets on games picked. Both count as bonus cost, show in their history and in the audit log. |
| `playerLimits` | read | `rgStatus` | a player's limits, what applies now, and how much of each is used (the account page and Player 360) |
| `setPlayerLimits` | players:write | `setStaffLimits` | staff set limits on a player (affordability, a request through support); the player can't raise past these |
| `chatAllow` | players:write | `chatAllow` | Staff say a blocked message was fine: the player's strike for it is taken back, it leaves the blocked list, and with `always` the same message always goes through from now on. |
| `chatSafety` | read | `chatSafety` | for the back office: reports, blocked messages and mutes over the last week |
| `sharedDevices` | read | `sharedDevices` | for staff: accounts that share a device with another account, grouped by device, waiting for a look |
| `clearSharedDevice` | players:write | `clearSharedDevice` | staff looked and it's fine (a household, a tester): the flag comes off and stays off for these accounts |
| `setPlayerTags` | players:write | `setPlayerTags` |  |
| `playerSupport` | players:write | `playerSupport` | support actions on an account: lift a sign-in lock, remove 2FA (lost phone), or sign out everywhere |
| `refundTx` | wallet:adjust | `refundTx` | Staff give back a bet or a pack buy (a game fault, a goodwill gesture): the amount goes back to the balance as its own line, logged with who and why, and only once per transaction. |
| `adjustBalance` | wallet:adjust | `requestAdjust` | A balance change from staff. Small ones happen straight away; from the set amount (Money rules) a second person must approve it, so no single staff member can move a lot of money alone. |
| `approvals` | read | `approvals` |  |
| `decideApproval` | wallet:adjust | `decideApproval` | a second staff member approves (it happens now) or turns it down |
| `rounds` | read | `round` |  |
| `round` | read | `round` |  |
| `verifyRound` | read | `verify` | Recompute a round's pick. Uses the revealed seed if the player rotated it, otherwise (back office only) the active server seed, without revealing it. |
| `replayUrl` | read | `replaySession` |  |
| `bonusReport` | read | `bonusReport` |  |
| `revenueWhy` | read | `revenueWhy` | why NGR and GGR moved: both periods side by side, bonuses by type, games, who got the bonuses (Performance deep dives) |
| `biReport` | read | `biReport` | The business view for the last `days` days against the same stretch before it: money, play, players, devices, countries, where players came from and VIP. Game figures come from the daily totals; player splits read every player once, so the result is kept for five minutes. |
| `roundRecord` | read | `roundRecord` | A recorded round that staff can watch in the back office. Slots replay in the game itself (it plays the recorded book). Originals and scratch cards draw their outcome from the seeds, so the record is rebuilt from them (the same sums Verify runs) and shown as it happened: the ball's path, the segment, the crash curve, the lanes, the cards, the scratched card. |
| `roundContext` | read | `roundContext` | Everything staff want beside a replay: the round, who played it (account, VIP, flags) and where from (IP, location, device, system, browser). The game session records the request that opened the game; rounds from before that, or from launches that didn't say, fall back to the player's latest sign-in. |
| `retryPending` | wallet:adjust | `retryPending` | Pay out pending wins / rollbacks (run on a timer by the server). |
| `audit` | read |  |  |
| `admins` | read | `admins` |  |
| `createAdmin` | admins:write | `createAdmin` |  |
| `updateAdmin` | admins:write | `updateAdmin` |  |
| `removeAdmin` | admins:write | `removeAdmin` | Remove a team member for good: their account, sign-ins and passkeys go; the audit log keeps what they did. Never the owner, and never yourself (change your own sign-in instead). |
| `rgsHealth` | read | `rgsHealth` | RGS operations: health, interrupted rounds, payments, reconciliation, chains, free spins |
| `packs` | read | `packReport` | back office: each pack with its maths and what players have done with it |
| `packOpens` | read | `packOpensList` |  |
| `updatePack` | games:write | `updatePack` | back office: change a pack (price, odds, sell back, status) |
| `runJob` | rgs:write | `runJob` | Run a background job now and record how it went (the server also runs them on timers). |
| `unfinishedRounds` | read | `unfinishedRounds` | Rounds still open or mid-settlement, oldest first. |
| `resolveRound` | rgs:write | `resolveRound` | Finish an unfinished round. `complete` plays it out the safest way for the player (blackjack: decline insurance and stand; chicken: cash out the lanes crossed; crash: settle at the crash point; slots: pay the drawn win). `void` refunds every stake taken. Either way the round records who did it and why. |
| `pendingTxs` | read |  |  |
| `ledger` | read | `ledger` |  |
| `verifyChain` | read | `verifyChain` | Recompute every link of a chain; a changed, inserted or deleted entry shows where it happened. |
| `recons` | read | `recons` |  |
| `recon` | read | `recon` |  |
| `reconTxs` | read | `operatorTxs` | Our transactions for an operator's day, for the operator to reconcile on their side. |
| `runRecon` | rgs:write | `reconcile` | Reconcile one operator's day against our ledger: totals per currency, pending and failed payments, unfinished rounds, and rounds whose stake or win does not equal the sum of their transactions. |
| `importRecon` | rgs:write | `reconcileImport` | Match the operator's own transaction report for a day against ours, transaction by transaction. |
| `freeRounds` | read | `freeRoundGrants` |  |
| `freeRoundCampaigns` | read | `freeRoundCampaigns` | grants rolled up per campaign: reach, spins used and what they paid |
| `grantFreeRounds` | rgs:write | `grantFreeRounds` |  |
| `cancelFreeRounds` | rgs:write | `cancelFreeRounds` |  |
| `rains` | read | `rainList` | back office: rains, newest first |
| `raffles` | read | `raffleList` | back office: draws, newest first, with how many played; the seed only once drawn |
| `raffleNow` | read | `raffleNow` | back office: this week's draw with its entries (busiest first) |
| `raffleTestDraw` | settings:write | `raffleTestDraw` | A local test server only: draw this week's raffle in `minutes` (0 = now, 5 = after the 5-minute call), so the whole flow can be watched without waiting for the real draw time. |
| `rainNow` | read | `rainInfo` | the rains now: free house rain, Rain Pot, any open staff rain, and the last draw of each, for this player |
| `startRain` | marketing:write | `startRain` | back office: start a rain now (free to join), drawn when its timer ends |
| `setWebhook` | operators:write | `setWebhook` | developers: webhooks and the API console |
| `hookDeliveries` | read | `hookDeliveries` |  |
| `resendHook` | operators:write | `resendHook` | Send a delivery again (a failed one, or one the operator lost). |
| `testWebhook` | operators:write | `operator` |  |
| `apiTry` | operators:write | `operator` | run an operator API call as that operator, exactly as the live API would (writes are audited as the admin) |
| `brand` | read | `brand` | The brand in force: the platform's, with an operator's override for its games. |
| `updateBrand` | settings:write | `updateBrand` | Set the platform brand (scope 'platform') or an operator's override (scope = operator id; empty clears it). |
| `settings` | read | `settings` |  |
| `tfa` | signed-in staff | `adminTfa` | two-factor sign-in for the signed-in staff member's own account |
| `updateSettings` | settings:write | `updateSettings` |  |
| `promos` | read | `promos` | promotions and VIP figures: what the back office set, over the launch defaults |
| `updatePromos` | marketing:write | `updatePromos` | change part of the promotions (one section at a time from the back office); checked, saved and audited |
| `content` | read | `content` |  |
| `seo` | read | `seo` | lobby content: banners on Home and Casino, and the Casino carousels |
| `updateSeo` | marketing:write | `updateSeo` | change SEO copy, guides or social links; checked, saved and audited |
| `updateContent` | marketing:write | `updateContent` | replace parts of the lobby content (banners or carousels); checked against the catalogue, saved and audited |

## Staff roles and permissions

From `ROLE_PERMS` in `packages/platform/src/platform.ts`.

| Role | read | operators:write | games:write | players:write | wallet:adjust | admins:write | settings:write | rgs:write | marketing:write |
|---|---|---|---|---|---|---|---|---|---|
| owner | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| admin | ✓ | ✓ | ✓ | ✓ | ✓ |  | ✓ | ✓ | ✓ |
| finance | ✓ |  |  |  | ✓ |  |  | ✓ |  |
| marketing | ✓ |  |  |  |  |  |  |  | ✓ |
| risk | ✓ |  |  | ✓ |  |  |  |  |  |
| support | ✓ |  |  | ✓ |  |  |  |  |  |
| viewer | ✓ |  |  |  |  |  |  |  |  |

## Errors

| Code | HTTP | Meaning |
|---|---|---|
| `INVALID_SESSION` | 401 | game session unknown or expired |
| `UNAUTHORIZED` | 401 | sign in needed / token invalid |
| `BAD_SIGNATURE` | 401 | operator API signature wrong |
| `TFA_REQUIRED` | 401 | 2-step code needed |
| `REAUTH_REQUIRED` | 401 | sign in again for this action |
| `FORBIDDEN` | 403 | not allowed (role, country, closed feature) |
| `NOT_FOUND` | 404 | no such call or record |
| `INSUFFICIENT_FUNDS` | 402 | balance too low |
| `LIMIT_EXCEEDED` | 422 | stake or payout over a limit |
| `GAME_DISABLED` | 423 | game switched off |
| `PLAYER_BLOCKED` | 423 | account blocked |
| `OPERATOR_SUSPENDED` | 423 | operator suspended |
| `BAD_REQUEST` | 400 | invalid input (message says what) |
| `RATE_LIMITED` | 429 | too many requests from this address |
| `WALLET_ERROR` | 502 | an operator's wallet failed |
| `MAINTENANCE` | 503 | casino closed for maintenance |
| `INTERNAL` | 500 | unexpected error (reported to Sentry) |
