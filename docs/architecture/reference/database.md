# Database reference (generated from the code)

Every table, its fields and what they mean. Generated from the record types in `packages/platform/src/types.ts` (and `packs.ts`) by `docs/architecture/tools/gen-reference.py`. How the tables are stored, indexed and locked is in [../03-database.md](../03-database.md).

42 tables. Every table has the same physical columns in Postgres: `id` (text, primary key), `sk` (the sort key below), the seven indexed columns (`operatorId`, `playerId`, `gameId`, `status`, `day`, `roundId`, `campaignId`: filled when the record has that field) and `doc` (JSONB, the whole record). The fields below live inside `doc`.

Money is stored in **micros**: 1 unit of a currency = 1,000,000 (so $2.50 is `2500000`). Times are epoch milliseconds (UTC) unless the field says otherwise.

## Contents

- **Money and play:** [`accounts`](#accounts), [`txs`](#txs), [`ledger`](#ledger), [`rounds`](#rounds), [`sessions`](#sessions), [`seeds`](#seeds), [`freeRounds`](#freerounds), [`payments`](#payments), [`cashRequests`](#cashrequests), [`stats`](#stats), [`recons`](#recons)
- **Sportsbook:** [`sportsBets`](#sportsbets), [`sportsHist`](#sportshist)
- **Players and security:** [`players`](#players), [`creds`](#creds), [`devices`](#devices), [`profiles`](#profiles), [`events`](#events)
- **Staff and system:** [`admins`](#admins), [`adminSessions`](#adminsessions), [`audit`](#audit), [`settings`](#settings), [`heads`](#heads), [`alerts`](#alerts), [`operators`](#operators), [`hooks`](#hooks), [`games`](#games)
- **Rewards and social:** [`packs`](#packs), [`packOpens`](#packopens), [`tourEntries`](#tourentries), [`rains`](#rains), [`raffles`](#raffles), [`raffleEntries`](#raffleentries), [`chatLines`](#chatlines), [`messages`](#messages)
- **Marketing and analytics:** [`visitors`](#visitors), [`links`](#links), [`spend`](#spend), [`mails`](#mails), [`cxSignals`](#cxsignals), [`surveyAnswers`](#surveyanswers), [`affLogins`](#afflogins)

## Money and play

### accounts

Internal wallet account (operators on internal wallet, and our own demo casino)

- Record type: `Account`
- Sort key (`sk`): `id` (text); lists are ordered and ranged on it
- Indexed columns in use: `playerId`, `operatorId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `${playerId}\|${currency}` |
| `playerId` | `string` |  |
| `operatorId` | `string` |  |
| `currency` | `string` |  |
| `balance` | `Micros` |  |

### txs

- Record type: `Tx`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `roundId`, `operatorId`, `playerId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | stable across retries |
| `roundId`? | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `type` | `TxType` |  |
| `amount` | `Micros` |  |
| `currency` | `string` |  |
| `balanceAfter`? | `Micros` |  |
| `status` | `'ok' \| 'failed' \| 'pending'` |  |
| `error`? | `string` |  |
| `createdAt` | `number` |  |
| `refTxId`? | `string` | rollback: the tx it reverses |
| `note`? | `string` | adjustments: why (reward:rakeback, mission:…, a back-office note) |
| `attempts`? | `number` | pending wins and rollbacks: delivery attempts so far and when the next one is due |
| `nextAttemptAt`? | `number` |  |
| `review`? | `boolean` | still pending after many attempts: shown to finance in the back office |
| `promo`? | `{ grantId: string; campaignId: string }` | the win came from an operator-granted free spin |

### ledger

Append-only, hash-chained record of every money movement (each tx state change is one entry).

- Record type: `LedgerEntry`
- Sort key (`sk`): `seq` (number); lists are ordered and ranged on it
- Indexed columns in use: `roundId`, `operatorId`, `playerId`, `status`
- **Append-only:** a database trigger refuses UPDATE and DELETE; each entry carries the previous entry's hash (`prev`, `hash`)

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `lg_` + zero-padded seq |
| `seq` | `number` |  |
| `at` | `number` |  |
| `txId` | `string` |  |
| `roundId`? | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `type` | `TxType` |  |
| `amount` | `Micros` |  |
| `currency` | `string` |  |
| `status` | `Tx['status']` |  |
| `balanceAfter`? | `Micros` |  |
| `prev` | `string` |  |
| `hash` | `string` |  |

### rounds

- Record type: `Round`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `gameId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `sessionId` | `string` |  |
| `gameId` | `string` |  |
| `mode` | `Mode` |  |
| `playMode` | `PlayMode` |  |
| `currency` | `string` |  |
| `bet` | `Micros` |  |
| `stake` | `Micros` | price paid: bet × mode cost |
| `win` | `Micros` |  |
| `payoutX` | `number` |  |
| `bookId` | `number` |  |
| `rtpVariant` | `string` |  |
| `serverSeedHash` | `string` |  |
| `clientSeed` | `string` |  |
| `nonce` | `number` |  |
| `ticket` | `number` |  |
| `status` | `RoundStatus` |  |
| `error`? | `string` |  |
| `tags` | `string[]` | feature tags from the book (freeSpins, holdWin, ...) |
| `createdAt` | `number` |  |
| `closedAt`? | `number` |  |
| `tournamentId`? | `string` | played with tournament credits |
| `resolution`? | `RoundResolution` | set when the round was finished by the recovery sweeper or an admin |
| `freeRound`? | `{ grantId: string; campaignId: string }` | played on an operator-granted free spin |
| `seen`? | `boolean` | a feature round (free spins, bonus) the client has not finished showing; replayed on the next launch |

### sessions

- Record type: `Session`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `gameId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | opaque token handed to the game client |
| `client`? | `LaunchClient` | who opened it (lobby launches) |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `gameId` | `string` |  |
| `currency` | `string` |  |
| `mode` | `PlayMode` |  |
| `rtpVariant` | `string` |  |
| `createdAt` | `number` |  |
| `expiresAt` | `number` |  |
| `lobbyUrl`? | `string` |  |
| `freeRoundId`? | `string` | the free spins the player pressed Play on: they play first unless another set on this game is already under way |
| `funBalance`? | `Micros` | fun-mode balance lives on the session |
| `tournamentId`? | `string` | a tournament session: funBalance is the entrant's stack of credits |
| `crash`? | `CrashState` | Crash: the round in progress for this session (crash point stays on the server until it happens) |
| `chicken`? | `ChickenState` | Chicken: the crossing in progress (car slots stay on the server until it ends) |
| `blackjack`? | `BlackjackState` | Blackjack: the hand in progress (the shoe stays on the server until the hand is over) |
| `craps`? | `{ point: number; bets: Record<string, number> }` | Craps: the table (point and the bets still up); every roll is its own round |

### seeds

Provably fair seed pair per player and game

- Record type: `SeedPair`
- Sort key (`sk`): `id` (text); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `${playerId}\|${gameId}` |
| `serverSeed` | `string` |  |
| `serverSeedHash` | `string` |  |
| `clientSeed` | `string` |  |
| `nonce` | `number` |  |
| `revealed` | `{ serverSeed: string; serverSeedHash: string; clientSeed: string; lastNonce: number; at: number }[]` | previously revealed seeds, newest first (kept short) |

### freeRounds

Free spins an operator (or the back office) gave a player

- Record type: `FreeRoundGrant`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `campaignId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `campaignId` | `string` | groups grants for reporting, e.g. 'welcome-dec' |
| `gameIds` | `string[]` |  |
| `currency` | `string` |  |
| `bet` | `Micros` | bet per spin, micros |
| `total` | `number` |  |
| `used` | `number` |  |
| `won` | `Micros` | total won on these spins, micros |
| `expiresAt` | `number` |  |
| `status` | `'active' \| 'used' \| 'expired' \| 'cancelled'` |  |
| `createdAt` | `number` |  |
| `createdBy` | `string` |  |
| `externalRef`? | `string` | operator's own reference, echoed back on wins |
| `mode`? | `string` | a bonus round instead of spins: the game mode it plays (spins are 'base') |

### payments

Money moving through a payment method: a deposit is pending until the network (confirmations) or the bank approves it

- Record type: `Payment`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `kind` | `'deposit' \| 'withdrawal'` | deposits come in; withdrawals go out (held from the balance the moment they're asked for) |
| `method` | `'crypto' \| 'card'` |  |
| `coin`? | `string` | crypto: the coin and network it was sent on |
| `network`? | `string` |  |
| `amount` | `Micros` |  |
| `currency` | `string` |  |
| `amountUsd` | `number` |  |
| `status` | `'pending' \| 'completed' \| 'failed' \| 'rejected' \| 'cancelled'` | withdrawals: pending until staff approve (completed = sent), or rejected by staff, or cancelled by the player |
| `address`? | `string` | withdrawals: where it goes, the staff who approved it (two above the limit), why it was stopped, and what to check |
| `approvals`? | `{ by: string; at: number }[]` |  |
| `needsTwo`? | `boolean` |  |
| `rejectReason`? | `string` |  |
| `decidedBy`? | `string` |  |
| `flags`? | `string[]` |  |
| `confirmations` | `number` | confirmations seen and needed (a card needs one: the bank's approval) |
| `needed` | `number` |  |
| `createdAt` | `number` |  |
| `updatedAt` | `number` |  |
| `completedAt`? | `number` |  |
| `txHash`? | `string` |  |
| `test`? | `boolean` | test money (no cashier connected): confirmations arrive on a timer, one every stepMs |
| `stepMs`? | `number` |  |
| `failReason`? | `string` |  |
| `first`? | `boolean` | what completing it gave: first deposit, and the welcome free spins if any |
| `welcome`? | `{ grantId: string; count: number; gameId: string; gameName: string; betUsd: number }` |  |

### cashRequests

A player asking for cash to play with, while no cashier is connected (Money → Cash requests). Staff give it (any amount) or turn it down; or the site gives a set amount straight away.

- Record type: `CashRequest`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `amountUsd` | `number` |  |
| `status` | `'pending' \| 'given' \| 'declined'` |  |
| `createdAt` | `number` |  |
| `decidedAt`? | `number` |  |
| `by`? | `string` | staff email, or "auto" |
| `givenUsd`? | `number` |  |
| `reason`? | `string` |  |

### stats

Daily rollup: one row per day × operator × game × currency

- Record type: `DailyStat`
- Sort key (`sk`): `day` (text); lists are ordered and ranged on it
- Indexed columns in use: `day`, `operatorId`, `gameId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `${day}\|${operatorId}\|${gameId}\|${currency}` |
| `day` | `string` |  |
| `operatorId` | `string` |  |
| `gameId` | `string` |  |
| `currency` | `string` |  |
| `rounds` | `number` |  |
| `stake` | `Micros` | total stakes (turnover) |
| `win` | `Micros` |  |
| `expected` | `Micros` | expected win at theoretical RTP, for realised-vs-theoretical |
| `features` | `number` |  |
| `bonusBuys` | `number` |  |
| `players` | `string[]` | players seen that day (approximate: distinct ids kept up to 5000) |
| `hours`? | `{ stake: number[]; win: number[]; rounds: number[] }` | the day hour by hour (UTC): real stakes (free rounds not counted), wins and rounds, so "today so far" and "the same point yesterday" read 24 numbers, not every round |
| `bigWins` | `number` |  |

### recons

One operator's day, matched against our ledger and (when sent) the operator's own report

- Record type: `Recon`
- Sort key (`sk`): `day` (text); lists are ordered and ranged on it
- Indexed columns in use: `day`, `operatorId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `${operatorId}\|${day}` |
| `day` | `string` |  |
| `operatorId` | `string` |  |
| `status` | `'clean' \| 'issues' \| 'matched' \| 'mismatch'` |  |
| `totals` | `Record<string, ReconTotals>` |  |
| `txs` | `number` |  |
| `pending` | `number` |  |
| `failed` | `number` |  |
| `unfinished` | `number` | rounds of the day still open or debited |
| `roundIssues` | `{ roundId: string; problem: string }[]` | rounds whose stake or win does not equal the sum of their transactions |
| `operatorReport`? | `{ rows: number; totals: Record<string, ReconTotals>; receivedAt: number; by: string }` |  |
| `diffs`? | `{ txId: string; problem: 'missingAtOperator' \| 'missingAtUs' \| 'amountMismatch' \| 'typeMismatch'; ours?: Mi` |  |
| `runAt` | `number` |  |
| `runBy` | `string` |  |

## Sportsbook

### sportsBets

a sports bet on the real wallet: its money moves through a round (game id `sports`), like any casino bet

- Record type: `SportsBet`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `roundId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `roundId` | `string` |  |
| `currency` | `string` |  |
| `stake` | `Micros` | what was staked, in the currency's micros |
| `legs` | `SportsLeg[]` |  |
| `dec` | `number` | the bet's decimal price, Parlay Boost included |
| `boost`? | `number` |  |
| `sgp`? | `Record<string, { n: number; f: number }>` | same game parlays priced by OpticOdds: each game's factor (see sportsPricing SgpFactors) |
| `status` | `'open' \| 'won' \| 'lost' \| 'push' \| 'cashout' \| 'void'` |  |
| `results` | `Record<string, 'won' \| 'lost' \| 'push'>` | per leg (fid:mid:side): won, lost or push |
| `paid` | `Micros` | paid back to the player when it settled or was cashed out |
| `createdAt` | `number` |  |
| `settledAt`? | `number` |  |

### sportsHist

a game's chance over time (the chart and Top movers), kept so a restart doesn't wipe it

- Record type: `SportsHist`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string; at: number; h: { t: number; p: number[] }[]` |  |

## Players and security

### players

- Record type: `Player`
- Sort key (`sk`): `lastSeenAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `${operatorId}:${externalId}` |
| `operatorId` | `string` |  |
| `externalId` | `string` |  |
| `currency` | `string` |  |
| `country`? | `string` |  |
| `createdAt` | `number` |  |
| `lastSeenAt` | `number` |  |
| `blocked`? | `boolean` |  |
| `blockKind`? | `'suspended' \| 'closed' \| 'excluded'` | why the account is shut: staff suspension, closed for good, or self-excluded at the player's request; and when it reopens by itself (none = until staff reopen it) |
| `blockedUntil`? | `number` |  |
| `resetHash`? | `string` | a one-time password reset link support created: its hash and when it stops working |
| `resetCode`? | `{ hash: string; until: number; tries: number; sentAt: number }` | forgot password: a 6-digit code sent by email (kept hashed), its expiry and wrong tries |
| `resetUntil`? | `number` |  |
| `chat`? | `import('./chat.js').ChatState` | chat: spam limits and strikes (see chat.ts), and any mute staff set |
| `chatMute`? | `{ until: number; reason: string; by: string }` |  |
| `claims`? | `Record<string, number>` | reward id → when it was last claimed |
| `carts`? | `Record<string, number>` | collector progress per game (Lantern Lode's mine cart) |
| `vipPaid`? | `number` | VIP: the highest level whose level-up bonus has been paid |
| `missionClaims`? | `Record<string, number>` | missions: `${week}:${day}` → when its reward was claimed |
| `missionWeek`? | `{ week: number; tier: string }` | missions: the tier a week's missions were set at (fixed for the week once seen) |
| `mailPrefs`? | `{ tours?: boolean; boosts?: boolean; rewards?: boolean; news?: boolean; social?: boolean }` | emails the player has turned off (on unless set to false) |
| `heldRewards`? | `Record<string, { usd?: number; spins?: { gameId: string; count: number; betUsd: number; days: number }; title:` | survey thank-yous earned before the email was confirmed: paid the moment it is (survey id → the reward) |
| `email`? | `string` | casino accounts (Real Site): login email, password hash and salt, display name; test accounts are made in the back office |
| `passwordHash`? | `string` |  |
| `salt`? | `string` |  |
| `pwIter`? | `number` | PBKDF2 work factor of passwordHash (unset: the old 120k) |
| `tokenVer`? | `number` | bumped on sign-out everywhere: session keys made before it stop working |
| `tfaSecret`? | `string` | two-factor sign-in: the authenticator secret once turned on, and one being set up |
| `tfaPending`? | `string` |  |
| `loginFails`? | `number` | failed sign-ins in a row, and the lock they triggered |
| `lockedUntil`? | `number` |  |
| `notes`? | `{ id: string; at: number; by: string; text: string }[]` | staff notes (newest last) and tags, from Player 360 |
| `tags`? | `string[]` |  |
| `blockedReason`? | `string` | why staff blocked the account |
| `kyc`? | `'required' \| 'verified'` | KYC: 'required' holds withdrawals until the documents are checked; 'verified' once they are |
| `terms`? | `{ version: number; at: number }` | the version of the terms they accepted, and when |
| `erasedAt`? | `number` | personal data removed at their request (GDPR): the account stays for the money records only |
| `deletedAt`? | `number` | deleted by staff in the back office: erased and left out of every list; the money records stay |
| `affiliate`? | `string` | the affiliate who sent them (their code), set once at sign-up |
| `vipFloor`? | `number` | VIP level staff placed them at (VIP Match); their real level is never lower than this |
| `phone`? | `string` | mobile number (+ country code), when it was added, and whether the add-your-mobile gift was paid |
| `phoneAt`? | `number` |  |
| `phoneGift`? | `boolean` |  |
| `phoneVerified`? | `boolean` | the number on file was confirmed with a code texted to it |
| `phonePending`? | `string` | a number being added or changed, waiting for its code |
| `smsTfa`? | `boolean` | two-step sign-in by text message (to the verified number) |
| `smsSent`? | `number[]` | when codes were last texted (the last hour), to keep sends in check |
| `smsLocal`? | `{ to: string; hash: string; until: number; tries: number }` | a code made here when no SMS provider is connected (test servers only): its hash, number, expiry and tries |
| `campaigns`? | `Record<string, number>` | campaigns this player has already had (campaign id → when): each gives once per player |
| `cx`? | `{ chat?: { avg: number; n: number; at: number }; nps?: number; npsAt?: number; csat?: number; csatAt?: number;` | how happy they seem: their chat mood (rolling, -1 to 1), their latest survey scores, and surveys answered or put off |
| `rgLimits`? | `{ player?: RgLimitSet; staff?: RgLimitSet & { reason?: string; by?: string; at?: number }; pending?: { set: Rg` | Play limits (responsible gambling): the player's own, and staff's (affordability, a support request). The lower of the two applies. A player lowers theirs at once; raising or removing one waits 24 hours (`pending`). |
| `vipKeep`? | `{ level: number; wagerUsd: number; days: number; fallback: number; since: number; startWagerUsd: number; kept:` | a target to keep the level staff placed them at: wager this much every so many days, or move to `fallback` |
| `kycNote`? | `string` |  |
| `name`? | `string` |  |
| `rgBreak`? | `{ until: number; at: number; days: number }` | a break the player took (Take a break): no bets, deposits, tournaments or rain until `until` |
| `breakUnlock`? | `{ hash: string; expiresAt: number; tries: number }` | an emailed code to end a break early (hashed; 15 minutes, 5 tries) |
| `invites`? | `{ email: string; at: number; openedAt?: number }[]` | friends invited by email from Refer a friend (newest first): pending until they join |
| `nameKey`? | `string` | the username in lower case: no two players on an operator share one |
| `test`? | `boolean` |  |
| `verified`? | `boolean` | email confirmed with the sign-up code; until then the account finishes sign-up on its next login |
| `verify`? | `{ code: string; expiresAt: number; tries: number }` |  |
| `firstDepositAt`? | `number` | first deposit (FTD) |
| `referredBy`? | `string` | Refer-A-Friend: the player who referred this one, and when |
| `sportsNotifyAt`? | `number` | asked to hear when Sports opens (the Sports page's Notify me) |
| `sportsTest`? | `boolean` | staff let this player bet their real balance in the sports demo (Player 360 → Sports test account) |
| `sportsLimits`? | `SportsLimits` | sportsbook limits set by staff (Player 360 → Sportsbook limits); absent = normal |
| `referredAt`? | `number` |  |
| `refPaidUsd`? | `number` | Refer-A-Friend: commission already paid out, in USD |
| `rainClaims`? | `Record<string, number>` | chat rain drops already collected, by rain id |
| `sessions`? | `PlayerSessionInfo[]` | where the account is signed in: each session key names one of these; removing it signs that device out |
| `devices`? | `string[]` | browsers (device ids) this account has signed in from |
| `secAlerts`? | `SecurityAlert[]` | security events the player hasn't seen yet (a sign-in from a new device, a password change) |
| `pwBreached`? | `boolean` | the password was found in a public breach at its last sign-in: the player is asked to change it |
| `passwordChangedAt`? | `number` |  |

### creds

a passkey (WebAuthn credential) on a player or staff account

- Record type: `Credential`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | the credential id (base64url) |
| `owner` | `'player' \| 'admin'` |  |
| `ownerId` | `string` |  |
| `publicKey` | `string` |  |
| `counter` | `number` |  |
| `transports`? | `string[]` |  |
| `name` | `string` |  |
| `createdAt` | `number` |  |
| `lastUsedAt`? | `number` |  |

### devices

a browser (device id) and the accounts seen on it: several accounts on one device is how bonus farms look

- Record type: `DeviceSeen`
- Sort key (`sk`): `lastAt` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `players` | `string[]` |  |
| `firstAt` | `number` |  |
| `lastAt` | `number` |  |

### profiles

A player's behaviour profile, kept current from their events (amounts in USD)

- Record type: `PlayerProfile`
- Sort key (`sk`): `lastActiveAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | the player id |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `registeredAt`? | `number` |  |
| `lastActiveAt` | `number` |  |
| `lastLoginAt`? | `number` |  |
| `logins` | `number` |  |
| `deposits` | `{ count: number; usd: number; firstAt?: number; lastAt?: number; lastUsd?: number }` |  |
| `play` | `{ rounds: number; stakeUsd: number; wonUsd: number; freeRounds: number; bestX: number; lastAt?: number; firstA` |  |
| `vipWagerUsd` | `number` | VIP progress (Originals counted at the promos multiplier) and the level it has reached |
| `vipLevel` | `number` |  |
| `bonusUsd` | `number` |  |
| `bonusBy` | `Record<string, number>` |  |
| `byGame` | `Record<string, { rounds: number; stakeUsd: number }>` |  |
| `gamesOpened` | `number` |  |
| `country`? | `string` |  |
| `source`? | `string` |  |
| `referrer`? | `string` |  |
| `updatedAt` | `number` |  |
| `today`? | `{ day: string; netUsd: number; depUsd: number; depAt: number[]; nearLimit: number; lossAlerted?: boolean }` | today's running totals (UTC day), kept as play happens so alerts never need to re-read rounds |
| `rg`? | `{ day: string; week: string; month: string; wager: Record<RgPeriod, number>; loss: Record<RgPeriod, number>; d` | running totals for play limits: this day, ISO week and month (UTC), in USD |
| `live`? | `{ at: number; since: number; view?: string; gameId?: string; device?: 'phone' \| 'desktop'; name?: string; acc` | on the site right now: the lobby's heartbeat (what page or game, which kind of device, since when) |
| `visit`? | `{ since: number; rounds: number; stakeUsd: number; winUsd: number }` | this visit's real-money play, kept as it happens (so Live now never re-reads rounds): reset when a new visit starts |
| `region`? | `string` | where they are (from the edge: region and town), kept up to date while they're on the site |
| `city`? | `string` |  |
| `time`? | `Record<string, Record<string, number>>` | time on the site by day and area (lobby views, or a game as `game:<id>`), in ms; the last 90 days |
| `visitDays`? | `Record<string, { n: number; ms: number }>` | visits by day: how many, and how long in total (ms) |
| `exits`? | `Record<string, number>` | where visits ended: the area they were in when they left |

### events

One thing a player did, as the CRM sees it: account, money, play, loyalty, social and lobby behaviour

- Record type: `PlayerEvent`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `type` | `string` |  |
| `at` | `number` |  |
| `data`? | `Record<string, unknown>` |  |

## Staff and system

### admins

- Record type: `AdminUser`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `email` | `string` |  |
| `name` | `string` |  |
| `role` | `Role` |  |
| `passwordHash` | `string` |  |
| `salt` | `string` |  |
| `pwIter`? | `number` |  |
| `createdAt` | `number` |  |
| `lastLoginAt`? | `number` |  |
| `disabled`? | `boolean` |  |
| `tfaSecret`? | `string` | two-factor sign-in for staff |
| `tfaPending`? | `string` |  |
| `loginFails`? | `number` |  |
| `lockedUntil`? | `number` |  |

### adminSessions

- Record type: `AdminSession`
- Sort key (`sk`): `expiresAt` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `userId` | `string` |  |
| `expiresAt` | `number` |  |
| `lastAt`? | `number` | last use: a session left idle for an hour ends |
| `limited`? | `boolean` | signed in without a second factor where one is required: only setting up 2-step or a passkey is allowed |
| `ip`? | `string` |  |
| `createdAt`? | `number` | when it was opened, and the browser it was opened in |
| `device`? | `string` |  |

### audit

- Record type: `AuditEntry`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- **Append-only:** a database trigger refuses UPDATE and DELETE; each entry carries the previous entry's hash (`prev`, `hash`)

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `at` | `number` |  |
| `actor` | `string` |  |
| `action` | `string` |  |
| `target` | `string` |  |
| `detail`? | `unknown` |  |
| `seq`? | `number` | hash chain: position, previous entry's hash, this entry's hash |
| `prev`? | `string` |  |
| `hash`? | `string` |  |

### settings

- Record type: `Settings`
- Sort key (`sk`): `id` (text); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `launches`? | `{ notify: boolean; email: boolean }` | new games: tell players in the bell and check-in, and email them (both on unless turned off) |
| `segments`? | `import('./segments.js').Segment[]` | saved player segments (Marketing → Segments) and campaigns aimed at them |
| `segmentsSeeded`? | `number` | when the standard segments were first added (so a deleted one isn't added back by itself) |
| `campaigns`? | `Campaign[]` |  |
| `promoCodes`? | `PromoCode[]` | promo codes players type in the wallet's Redeem tab (Marketing → Promo codes) |
| `surveys`? | `Survey[]` |  |
| `missionPlans`? | `Record<string, Record<string, (import('./loyalty.js').MissionDef \| null)[]>>` | missions planned by staff: week number → VIP tier → the seven days (null keeps the automatic mission) |
| `missionDays`? | `Record<string, { base: import('./loyalty.js').MissionDef; overrides?: Record<string, import('./loyalty.js').Mi` | missions planned by date (YYYY-MM-DD, UTC): the Bronze mission, and any tier set by hand |
| `missionScale`? | `Record<string, import('./loyalty.js').MissionScale>` | how each tier's missions scale from Bronze: wager targets, counts (rounds, wins) and rewards |
| `levelBoosts`? | `LevelBoost[]` |  |
| `emails`? | `Record<string, import('./emails.js').EmailOverride>` | player emails as staff changed them (Marketing → Emails): wording, and off for the ones that can be switched off |
| `vipWatch`? | `string[]` | players with a VIP keep target, checked by the alerts sweep (few: VIP Matches) |
| `id` | `'global'` |  |
| `security`? | `{ staffIps?: string[]; idleMin?: number }` | sign-in protection for the back office: staff may only sign in from these addresses (empty: anywhere), and how long an idle session lasts |
| `alertRules`? | `Partial<AlertRules>` | alert thresholds (Alerts → Rules) and alerts staff have dealt with (key → when) |
| `alertsDone`? | `Record<string, number>` |  |
| `alertChannels`? | `AlertChannel[]` | where alerts go: Slack or Mattermost channels (incoming webhook) and email groups |
| `summary`? | `{ on: boolean; to: string[]; hourUtc: number; lastSent?: string }` | the morning summary: on, who it goes to, at what hour (UTC) |
| `tours`? | `import('./tournaments.js').TourTemplate[]` | tournaments set in the back office; unset, the launch schedule |
| `affiliates`? | `Affiliate[]` | affiliates: partners who send players, their deal and the clicks on their links |
| `site`? | `{ maintenance?: { on: boolean; title: string; message: string; from?: number; backAt?: number }; notice?: { on` |  |
| `approvals`? | `{ id: string; kind: 'adjust'; playerId: string; currency: string; amount: number; usd: number; reason: string;` | staff requests waiting for a second person (balance changes from the set amount) |
| `betStacks`? | `{ games?: string[]; count?: number; freeBetUsd?: number; perDay?: number }` | Bet Stacks' casino cards: which originals, how many free bets, each worth (USD), and claims a day per player |
| `sports`? | `{ open?: boolean; maxPayoutUsd?: number; minStakeUsd?: number; maxStakeUsd?: number; limited?: string[]; offer` |  |
| `money`? | `{ adjustApprovalUsd?: number; twoApprovalUsd?: number; minWithdrawUsd?: number; cardFeePct?: number; cryptoFee` |  |
| `promos`? | `Partial<import('./promos.js').Promos>` | promotions and VIP figures edited in the back office (see promos.ts); unset parts use the launch defaults |
| `sessionSecret`? | `string` | signs player session keys when the host doesn't set SESSION_SECRET; never sent to the back office |
| `content`? | `Partial<import('./content.js').Content>` | lobby banners and Casino carousels edited in the back office (see content.ts) |
| `seo`? | `Partial<import('./seo.js').Seo>` | SEO copy, guides and social links (seo.ts) |
| `fxToUsd` | `Record<string, number>` | reporting rates to USD, per currency |
| `bigWinX` | `number` | payout multiple that counts as a big win (feeds, alerts) |
| `studioName` | `string` | studio name shown in the lobby and catalogue |
| `rgs`? | `RgsPolicy` | unfinished rounds and payment retries |
| `brand`? | `Partial<import('./brand.js').Brand>` | white-label branding of the lobby, back office and games |
| `demoReferrals`? | `boolean` | house demo only (on unless set to false; the server and the Real Site always set it false): give a new player a few of the seeded players as referred friends, so Refer-A-Friend has something to show |
| `originalStudios`? | `string[]` | studios whose games are ours (Originals): they count double towards VIP progress |
| `demoTournaments`? | `boolean` | demo: tournaments have a simulated field of other entrants |
| `showOtp`? | `boolean` | no email service yet (Real Site in the browser): show the sign-up code on screen, clearly marked as test |
| `testDeposits`? | `boolean` | no cashier yet (Real Site in the browser): players can make logged test deposits. Never on in production |
| `cashRequests`? | `Partial<CashRequestSettings>` |  |

### heads

Head of a hash chain, or a background job's last run

- Record type: `Head`
- Sort key (`sk`): `id` (text); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | 'audit' \| 'ledger' \| 'job:<name>' |
| `seq` | `number` |  |
| `hash` | `string` |  |
| `at` | `number` |  |
| `detail`? | `unknown` |  |

### alerts

- Record type: `AlertDoc`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `playerId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `at` | `number` |  |
| `firstAt` | `number` |  |
| `rule` | `string` |  |
| `level` | `'critical' \| 'warning' \| 'info'` |  |
| `area` | `'Money' \| 'Players' \| 'Games' \| 'Security' \| 'System' \| 'Marketing'` |  |
| `title` | `string` |  |
| `detail` | `string` |  |
| `link` | `string` |  |
| `playerId`? | `string` |  |
| `status` | `'open' \| 'done' \| 'resolved'` | open until someone marks it done; resolved when the sweep sees it's no longer true |
| `count` | `number` |  |
| `auto`? | `boolean` | raised by the sweep: it closes by itself when the condition clears |
| `doneBy`? | `string` |  |
| `doneAt`? | `number` |  |

### operators

- Record type: `Operator`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `name` | `string` |  |
| `status` | `'active' \| 'suspended'` |  |
| `walletMode` | `WalletMode` |  |
| `walletUrl`? | `string` | seamless wallet base URL (operator side) |
| `apiKey` | `string` |  |
| `secret` | `string` | HMAC-SHA256 secret for both directions |
| `ipAllow` | `string[]` |  |
| `currencies` | `string[]` |  |
| `limits` | `Limits` |  |
| `games` | `Record<string, OperatorGameConfig>` |  |
| `openingBalance`? | `Micros` | what a new player's internal wallet opens with (defaults to funBalance; the Real Site opens at 0) |
| `funBalance` | `Micros` |  |
| `brand`? | `Partial<import('./brand.js').Brand>` | this casino's look in the games (logo, accent, powered-by), over the platform brand |
| `webhook`? | `{ url: string; events: string[] }` | where we push events (signed like every other call); events: names, or ' ' for all |
| `createdAt` | `number` |  |

### hooks

One webhook event for one operator, and its delivery state

- Record type: `HookDelivery`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `wh_…`: also sent as X-Slotzi-Delivery so the operator can ignore repeats |
| `operatorId` | `string` |  |
| `event` | `string` |  |
| `data` | `unknown` |  |
| `createdAt` | `number` |  |
| `status` | `'pending' \| 'delivered' \| 'failed'` |  |
| `attempts` | `number` |  |
| `nextAttemptAt`? | `number` |  |
| `deliveredAt`? | `number` |  |
| `responseStatus`? | `number` |  |
| `lastError`? | `string` |  |
| `url`? | `string` |  |

### games

- Record type: `GameEntry`
- Sort key (`sk`): `releasedAt` (text); lists are ordered and ranged on it
- Indexed columns in use: `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `name` | `string` |  |
| `studio` | `string` |  |
| `mechanic` | `string` |  |
| `tags` | `string[]` | lobby categories |
| `grid` | `string` |  |
| `volatility` | `string` |  |
| `maxWinX` | `number` |  |
| `rtpVariants` | `Record<string, number>` | RTP per variant id, e.g. { '96': 0.9601 } |
| `rtpRange`? | `[number, number]` | when the return depends on the player's choices (board, cash-out point): lowest and highest RTP |
| `bonusBuyCost`? | `number` |  |
| `modes`? | `string[]` | every mode the game's maths has (base + buys) |
| `collector`? | `{ capacity: number; mode: string }` | a persistent collector (Lantern Lode's mine cart): base rounds fill it, a full one plays `mode` free |
| `hitRate`? | `number` |  |
| `featureOdds`? | `number` |  |
| `url` | `string` | relative URL of the game client |
| `thumb`? | `string` |  |
| `card`? | `string` | lobby card: transparent PNG, the character breaking out over the card's top edge |
| `tile`? | `string` | lobby tile: flat portrait art, title baked in |
| `promo`? | `string` |  |
| `hero`? | `string` |  |
| `banner`? | `string` | transparent cut-out for promo cards |
| `spotlight`? | `'game-of-the-week' \| 'hot' \| 'popular'` | lobby banner label: 'game-of-the-week' \| 'hot' \| 'popular' |
| `releasedAt` | `string` |  |
| `status` | `'live' \| 'disabled' \| 'development'` |  |
| `description` | `string` |  |

## Rewards and social

### packs

- Record type: `Pack`
- Sort key (`sk`): `sort` (number); lists are ordered and ranged on it
- Indexed columns in use: `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `name` | `string` |  |
| `label` | `string` | strip under the art: FREE SPINS PACK / BONUS PACK |
| `blurb` | `string` | one line for the shop |
| `price` | `Micros` | USD micros |
| `art` | `string` | painted front, relative to the site root |
| `color` | `string` | strip and glow colour |
| `sellBack` | `number` | share of a prize's value paid when the player sells it back |
| `status` | `'live' \| 'hidden'` |  |
| `sort` | `number` |  |
| `prizes` | `PackPrize[]` |  |
| `updatedAt`? | `number` |  |

### packOpens

what a player got from one pack

- Record type: `PackOpen`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `packId` | `string` |  |
| `packName` | `string` |  |
| `prize` | `PackPrize` |  |
| `title` | `string` | the prize as players read it |
| `tier` | `number` |  |
| `chance` | `number` | chance of this prize, 0..1 |
| `currency` | `string` |  |
| `price` | `Micros` | what was paid, in the currency (0 for an operator-charged or demo open) |
| `value` | `Micros` | average return of the prize, in the currency |
| `worth`? | `Micros` | what the prize would cost to buy (spins × bet, or the bonus buy price), in the currency |
| `sellValue` | `Micros` | paid if sold back, in the currency |
| `status` | `'unclaimed' \| 'redeemed' \| 'sold'` |  |
| `grantId`? | `string` |  |
| `serverSeed` | `string` | provably fair: the pick is fairInt(total weight, serverSeed, clientSeed, nonce) |
| `serverSeedHash` | `string` |  |
| `clientSeed` | `string` |  |
| `nonce` | `number` |  |
| `ticket` | `number` |  |
| `createdAt` | `number` |  |
| `closedAt`? | `number` |  |

### tourEntries

a player's place in a tournament (one per player per tournament)

- Record type: `TourEntry`
- Sort key (`sk`): `joinedAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `playerId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `${tourId}\|${playerId}` |
| `tourId` | `string` |  |
| `playerId` | `string` |  |
| `name` | `string` | what the board shows |
| `currency` | `string` | the currency the fee was paid in, and the prize is paid in |
| `paidUsd` | `number` |  |
| `start` | `Micros` | credits received in total (the first stack plus every rebuy), micros: profit is measured from it |
| `rebuys`? | `number` | rebuys taken |
| `credits` | `Micros` | credits at the last look (the live figure is on the session) |
| `sessionId`? | `string` | the tournament session the stack lives on |
| `joinedAt` | `number` |  |
| `rank`? | `number` | after the end: final rank and prize (USD), and when it was paid |
| `prizeUsd`? | `number` |  |
| `settledAt`? | `number` |  |
| `remindedAt`? | `number` | the "starts in 10 minutes" email went out |

### rains

A rain in chat. Players join while it is open; when the timer ends it is drawn: winners are picked at random (provably fair: the server seed's hash is shown while it is open) and the pot is split equally between them. house: free, on a schedule. pot: paid entry, seeded by the casino, every entry grows the pot. admin: started by staff.

- Record type: `RainDrop`
- Sort key (`sk`): `opensAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `kind` | `'house' \| 'pot' \| 'admin'` |  |
| `seedUsd` | `number` | the casino's money in the pot (USD) |
| `entryUsd` | `number` | price to join (USD); 0 is free |
| `seats` | `number` | winners: up to this many (house, admin), or this share of entrants (pot, 0..1) |
| `winShare`? | `number` |  |
| `opensAt` | `number` |  |
| `closesAt` | `number` |  |
| `status` | `'open' \| 'drawn'` |  |
| `entrants` | `{ playerId: string; name: string; currency: string; at: number }[]` |  |
| `serverSeed` | `string` |  |
| `serverSeedHash` | `string` |  |
| `winners`? | `{ playerId: string; name: string; amountUsd: number }[]` |  |
| `eachUsd`? | `number` | what each winner got (USD) |
| `potUsd`? | `number` |  |
| `drawnAt`? | `number` |  |
| `createdBy`? | `string` |  |

### raffles

A week of the Weekly Raffle. Tickets are numbered 1, 2, 3… in the order they're given out; at `drawAt` the `winners` tickets with the lowest HMAC(serverSeed, drawId:ticket) win an equal share of the prize (provably fair: the seed's hash is shown all week and the seed after the draw).

- Record type: `RaffleDraw`
- Sort key (`sk`): `drawAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `day`, `status`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `no` | `number` | the draw's number (#1, #2…) |
| `day` | `string` | the draw's date, yyyy-mm-dd (UTC) |
| `opensAt` | `number` |  |
| `drawAt` | `number` |  |
| `status` | `'open' \| 'drawn'` |  |
| `prizeUsd` | `number` |  |
| `winners` | `number` |  |
| `perTicketUsd` | `number` |  |
| `sold` | `number` | tickets given out so far: the last ticket's number |
| `serverSeed` | `string` |  |
| `serverSeedHash` | `string` |  |
| `soonAt`? | `number` | when the "draws in an hour" reminder went to ticket holders, to how many, and how many of them got the email |
| `soonHolders`? | `number` |  |
| `soonSent`? | `number` |  |
| `calledAt`? | `number` |  |
| `results`? | `{ ticket: number; playerId: string; name: string; amountUsd: number; paid: boolean }[]` |  |
| `players`? | `number` |  |
| `drawnAt`? | `number` |  |

### raffleEntries

One player's tickets in one draw

- Record type: `RaffleEntry`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`, `day`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | `<drawId>:<playerId>` |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `day` | `string` | the draw's date (its id's day), to list a draw's entries |
| `drawId` | `string` |  |
| `free` | `boolean` | the free ticket was claimed |
| `tickets` | `number[]` |  |
| `seen` | `number` | how many tickets the player has seen revealed (the pop-up shows the rest) |
| `at` | `number` |  |
| `updatedAt` | `number` |  |

### chatLines

a message in the community chat, kept so everyone sees it and it's still there after a refresh

- Record type: `ChatLine`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `room` | `string` |  |
| `at` | `number` |  |
| `playerId` | `string` |  |
| `name` | `string` |  |
| `tier` | `string` | the VIP tier's badge shown beside the name |
| `text` | `string` |  |
| `deleted`? | `boolean` | removed by staff (Chat safety): no longer shown |
| `rain`? | `{ eachUsd: number; names: string[]; more: number }` | a player made it rain: who caught it and how much each |
| `bet`? | `ChatBet` | a sports bet the player shared, built from their real bet (never from what the page sent) |
| `win`? | `{ gameId: string; game: string; x: number; win: number; bet: number; currency: string }` | a casino win the player shared, built from their real round |
| `level`? | `{ name: string; tier: string }` | a VIP level the player shared (their real level) |

### messages

a message staff sent a player: on the site (their bell, and a pop-up if they're on), by email, or both

- Record type: `StaffMessage`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `operatorId`, `playerId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `operatorId` | `string` |  |
| `playerId` | `string` |  |
| `at` | `number` |  |
| `title` | `string` |  |
| `body` | `string` |  |
| `link`? | `string` | where its button leads: view:<page>, game:<id> or an https address |
| `channels` | `('site' \| 'email')[]` |  |
| `by` | `string` | the staff member who sent it (system:tip, system:mention for player-to-player notes) |
| `kind`? | `'team' \| 'tip' \| 'mention' \| 'raffle' \| 'tour' \| 'gift'` | what kind of note it is in the player's bell: a team message, a tip, a chat mention |
| `email`? | `{ to?: string; status: 'queued' \| 'sent' \| 'failed' \| 'no-email' }` | email: waiting for the email provider, or no address on the account |

## Marketing and analytics

### visitors

One browser that landed on the site (keyed by its device id): where it came from, and how far it got. Signed-out visitors are counted here; once they sign up it links to the player, so the funnel runs from landing to playing.

- Record type: `Visitor`
- Sort key (`sk`): `firstAt` (number); lists are ordered and ranged on it
- Indexed columns in use: `playerId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `firstAt` | `number` |  |
| `lastAt` | `number` |  |
| `visits` | `number` |  |
| `source` | `string` | utm_source, an affiliate, a referring site, or "direct" |
| `referrer`? | `string` |  |
| `landing`? | `string` |  |
| `campaign`? | `string` | utm_campaign: one of our tracked links (its code), an email (its template) or the campaign's own name |
| `mail`? | `string` | came from an email: the send it was (Marketing → Emails results) |
| `country`? | `string` |  |
| `device`? | `'phone' \| 'tablet' \| 'desktop'` |  |
| `demoAt`? | `number` | milestones: played a demo round, opened sign-up, signed up, first deposit, first real-money round |
| `registerOpenAt`? | `number` |  |
| `signupAt`? | `number` |  |
| `ftdAt`? | `number` |  |
| `realPlayAt`? | `number` |  |
| `playerId`? | `string` |  |
| `pages`? | `Record<string, number>` | what they looked at while signed out: page views by page, the last page, and the games they tried in demo |
| `lastPage`? | `string` |  |
| `demoGames`? | `string[]` |  |
| `signupTries`? | `{ at: number; ok: boolean; email?: string; why?: string }[]` | every sign-up attempt, newest last (the last 10): the email tried, and why it failed |

### links

A tracked link (Marketing → Traffic): a short address for one post, bio or ad (rawcasino.io/go/<id>) that counts its clicks and sends the visitor on with the channel and the link's code, so their visit, sign-up and deposits are credited to it.

- Record type: `TrackLink`
- Sort key (`sk`): `createdAt` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | the short code in the address |
| `name` | `string` |  |
| `channel` | `string` |  |
| `dest` | `string` | a page of the site: "/", "/casino/originals", "/promotions" |
| `createdAt` | `number` |  |
| `by` | `string` |  |
| `clicks` | `number` |  |
| `clickDays`? | `Record<string, number>` | clicks by day (YYYY-MM-DD), the last 120 days |
| `lastClickAt`? | `number` |  |
| `archived`? | `boolean` |  |

### spend

Money spent on marketing: an ad, an influencer, a boosted post. Against a channel, and a link if it had one

- Record type: `SpendEntry`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `at` | `number` | the day the money went on |
| `channel` | `string` |  |
| `linkId`? | `string` |  |
| `amountUsd` | `number` |  |
| `note` | `string` |  |
| `by` | `string` |  |
| `createdAt` | `number` |  |

### mails

One email sent to one player, and what came of it: opened (the image loaded), clicked (a link in it)

- Record type: `MailSend`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `playerId`, `operatorId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `at` | `number` |  |
| `playerId` | `string` |  |
| `operatorId` | `string` |  |
| `template` | `string` |  |
| `step`? | `string` |  |
| `opens` | `number` |  |
| `openAt`? | `number` |  |
| `clicks` | `number` |  |
| `clickAt`? | `number` |  |
| `lastAt`? | `number` |  |

### cxSignals

something a player said in chat, with its mood and what it was about (for Player experience)

- Record type: `CxSignal`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `playerId`, `operatorId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `at` | `number` |  |
| `playerId` | `string` |  |
| `operatorId` | `string` |  |
| `kind` | `'chat'` |  |
| `score` | `number` |  |
| `topics` | `string[]` |  |
| `text` | `string` |  |
| `vipLevel` | `number` |  |

### surveyAnswers

one player's answers to one survey (campaignId holds the survey id, so answers can be listed by survey)

- Record type: `SurveyAnswer`
- Sort key (`sk`): `at` (number); lists are ordered and ranged on it
- Indexed columns in use: `campaignId`, `playerId`, `operatorId`

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `campaignId` | `string` |  |
| `playerId` | `string` |  |
| `operatorId` | `string` |  |
| `at` | `number` |  |
| `answers` | `Record<string, number \| string \| string[]>` |  |
| `textScore`? | `number` | the mood of what they wrote in words (-1 to 1), if they wrote anything |
| `vipLevel` | `number` |  |

### affLogins

- Record type: `AffLogin`
- Sort key (`sk`): `id` (text); lists are ordered and ranged on it

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `email` | `string` |  |
| `passwordHash`? | `string` |  |
| `salt`? | `string` |  |
| `pwIter`? | `number` |  |
| `tokenVer`? | `number` |  |
| `inviteHash`? | `string` |  |
| `inviteUntil`? | `number` |  |
| `resetCode`? | `{ hash: string; until: number; tries: number; sentAt: number }` |  |
| `loginFails`? | `number` |  |
| `lockedUntil`? | `number` |  |

