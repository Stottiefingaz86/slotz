# Emails reference (generated from the code)

Every email the casino sends, when it goes and which code sends it. From `EMAILS` in `packages/platform/src/emails.ts`. How sending works (providers, tracking, unsubscribe, preferences) is in [../09-emails-and-notifications.md](../09-emails-and-notifications.md).

**Category** decides whether a player can turn it off (Settings → Emails). Account, money and partner emails always go. **Locked** emails can't be switched off by staff either (sign-in codes). Staff can reword or switch off the rest in Marketing → Emails.

40 emails.

| Email (id) | Group | Sent when | Category | Locked | Sent from (code) |
|---|---|---|---|---|---|
| Sign-up code (`signup-code`) | Sign-up and sign-in | Someone signs up, or asks for a new code | Account (always sent) | yes | `registerPlayer`, `resendCode` |
| Confirm your email (reminder) (`verify-reminder`) | Sign-up and sign-in | 1 hour, 1 day and 3 days after sign-up, until the email is confirmed | Account (always sent) |  | `lifecycleMail` |
| End a break early: code (`break-unlock`) | Sign-up and sign-in | A player on a break asks to end it early | Account (always sent) | yes | `breakUnlockCode` |
| Password reset code (`reset-code`) | Sign-up and sign-in | A player asks to reset their password | Account (always sent) | yes | `requestPasswordReset` |
| New sign-in (`new-device`) | Account and security | An account is signed in on a device we haven’t seen before | Account (always sent) |  | `mailOnEvent` |
| Security change (`security-change`) | Account and security | Password, 2-step, passkey, mobile number or limits change | Account (always sent) |  | `mailOnEvent` |
| Verify your identity (`kyc-required`) | Account and security | Staff ask a player for ID documents | Account (always sent) |  | `mailOnEvent` |
| Identity verified (`kyc-verified`) | Account and security | A player’s documents are approved | Account (always sent) |  | `mailOnEvent` |
| Message from the team (`team-message`) | Account and security | Staff send a player a message with Email ticked | Account (always sent) |  | `sendMessage` |
| Deposit arrived (`deposit`) | Money | A deposit lands in a player’s balance | Money (always sent) |  | `mailOnEvent (deposit.made)` |
| Withdrawal requested (`withdrawal-requested`) | Money | A player asks to withdraw | Money (always sent) |  | `mailOnEvent` |
| Withdrawal sent (`withdrawal-sent`) | Money | A withdrawal is approved and sent | Money (always sent) |  | `mailOnEvent` |
| Withdrawal not sent (`withdrawal-rejected`) | Money | Staff turn down a withdrawal | Money (always sent) |  | `mailOnEvent` |
| Cash added (`cash-given`) | Money | Staff give a player the cash they asked for (Money → Cash requests) | Money (always sent) |  | `giveCash` |
| Cash request not given (`cash-declined`) | Money | Staff turn down a cash request | Money (always sent) |  | `declineCash` |
| VIP level up (`level-up`) | Rewards and VIP | A player reaches a new VIP level | Rewards and VIP |  | `claimReward`, `mailOnEvent`, `rewards` |
| Free spins added (`free-spins`) | Rewards and VIP | The team gives a player free spins or free bets | Rewards and VIP |  | `mailOnEvent`, `revenueWhy` |
| Campaign gift (`campaign`) | Rewards and VIP | A player gets a campaign reward (Marketing → Campaigns) | Rewards and VIP |  | `campaignGive`, `campaignResults`, `sendCampaign` |
| A friend joined (`friend-joined`) | Rewards and VIP | Someone signs up with a player’s referral link | Rewards and VIP |  | `mailOnEvent` |
| Tip received (`tip-received`) | Money | Another player sends this player a tip | Money (always sent) |  | `sendTip` |
| Raffle draw soon (`raffle-soon`) | Rewards and VIP | One hour before the Weekly Raffle draw (to players holding a ticket) | Rewards and VIP |  | `drawRaffles` |
| Raffle win (`raffle-won`) | Rewards and VIP | A player’s ticket is drawn in the Weekly Raffle | Rewards and VIP |  | `drawRaffles` |
| Raffle results (`raffle-drawn`) | Rewards and VIP | The Weekly Raffle is drawn (to players who had a ticket and didn’t win) | Rewards and VIP |  | `drawRaffles` |
| Mentioned in chat (`chat-mention`) | Rewards and VIP | Someone @mentions the player in the chat (at most one email every 30 minutes) | Chat mentions |  | `chatMentions` |
| Invite from a friend (`refer-invite`) | Rewards and VIP | A player invites a friend by email from Refer a friend (to the friend, once) | Partner (always sent) |  | `referralInvite` |
| Tournament starting (`tour-soon`) | Tournaments and boosts | 10 minutes before a tournament the player joined | Tournaments |  | `tourReminders` |
| Tournament starting (to everyone) (`tour-open`) | Tournaments and boosts | 30 minutes before a tournament that’s announced to all players (Marketing → Tournaments) | Tournaments |  | `tourReminders` |
| Tournament prize (`tour-won`) | Tournaments and boosts | A tournament ends and the player finished in the prizes | Tournaments |  | `settleTour` |
| Supercharge live (`boost-live`) | Tournaments and boosts | A boost window starts (Marketing → Boosts) | Supercharges |  | `boostAnnouncements` |
| New game is live (`game-launch`) | New games | A new game goes live on the site (Games → Launches), to everyone who takes Tips and news emails | Tips and news |  | `announceLaunch (reminders job → gameLaunches)` |
| New feature: Bet Stacks (`feature-bet-stacks`) | New games | Sent from Marketing → What’s new, to everyone who takes Tips and news emails | Tips and news |  | `announceFeature` |
| Day 0: Welcome (`welcome`) | First week | Straight after a player confirms their email | Tips and news |  | `grantWelcome`, `mailOnEvent`, `sendWelcome` |
| Day 1: Our Originals (`series-originals`) | First week | One day after sign-up | Tips and news |  | `lifecycleMail`, `seriesVars` |
| Day 2: Rewards (`series-rewards`) | First week | Two days after sign-up | Tips and news |  | `lifecycleMail` |
| Day 3: VIP Club (`series-vip`) | First week | Three days after sign-up | Tips and news |  | `lifecycleMail`, `seriesVars` |
| Day 5: Tournaments (`series-compete`) | First week | Five days after sign-up | Tips and news |  | `lifecycleMail` |
| Day 7: Welcome offer (no deposit yet) (`series-nudge`) | First week | A week after sign-up, if they haven’t deposited | Tips and news |  | `lifecycleMail`, `seriesVars` |
| Day 7: Your first week (`series-week`) | First week | A week after sign-up, if they have deposited | Tips and news |  | `lifecycleMail`, `seriesVars` |
| Partner invite (`partner-invite`) | Partners | Staff invite an affiliate to the partner area | Partner (always sent) |  | `affiliateInvite` |
| Partner reset code (`partner-code`) | Partners | A partner asks to reset their password | Partner (always sent) | yes | `affRequestReset` |
