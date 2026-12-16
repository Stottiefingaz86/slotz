# Standalone casino: user journeys and build plan

**Status:** draft for Chris's sign-off · 16 Dec 2026

**Decisions so far**
- **Money:** play money now, built so real money switches on later.
  - The wallet, ledger and cashier work exactly as they would with real funds.
  - Only the payment, KYC and chat providers are stand-ins.
- **Build or buy:** we build our own core and plug providers in behind adapters.
  - **Ours:** accounts, wallet, bonuses, rewards, races, tournaments, alerts and back office.
  - **Plugged in:** payments, identity checks (KYC) and live chat. Each is mocked first and swapped for a real provider later without touching the site.
- **Scope:** every journey below. Nothing ships without its journey test passing (see Quality).

---

## 1. How it fits together

Today the platform is a games studio:
- the RGS runs rounds;
- operators plug in through the operator API and their own wallet;
- the lobby is a demo with a pretend balance.

The standalone casino becomes **our own first operator**. It is a new **casino core** service that sits on our existing RGS through the same signed operator API and seamless wallet any outside operator uses. That keeps the RGS honest: if our own casino works through the public API, every outside operator can too.

```
Player ── casino site (lobby, account, cashier, rewards, races, support)
              │
        Casino core (new)
        • players & auth      • wallet & ledger        • bonus engine
        • VIP & rewards       • races & tournaments    • alerts & notifications
        • KYC / payments / chat adapters (mock → real provider)
              │  operator API + seamless wallet (existing)
        RGS (existing): rounds, provably fair, free rounds, reconciliation
              │
        Back office (existing, extended for casino operations)
```

---

## 2. User journeys

Every journey must work on desktop and mobile, logged out and logged in, and be resumable after a refresh.

### A. Arrive and browse (logged out)

1. **Landing**
   - Home loads with the hero sting, games, promos and a live wins feed.
   - The header shows **Sign in** and **Register** instead of the wallet.
2. **Playing logged out**
   - Every game opens in **demo mode**, with a banner offering to register to play.
   - Tapping a money action (deposit, claim, enter race) opens Register, then returns the player to where they were.
3. **Gates**
   - Age confirmation (18+), cookie consent, and a geo-restricted country page.
   - A maintenance page when the site is down.

### B. Register

1. Email, username and password, plus optional promo or referral code.
2. Country, date of birth and terms acceptance.
3. Sign-up form rules:
   - Strength meter on the password.
   - Username uniqueness checked as the player types.
   - No dark patterns: the marketing opt-in starts unticked.
4. Email verification code. The player can still play while unverified, but withdrawals are blocked.
5. **First-run:**
   - welcome offer shown;
   - a "first deposit" nudge;
   - a quick tour of Rewards (skippable).
6. Later: social sign-in (Google, Apple) and wallet sign-in (Web3), through the same account model.

### C. Sign in and security

1. Email or username and password, with "Remember this device".
2. Two-factor (authenticator app), optional but required for withdrawals.
3. Recovery:
   - forgotten password by emailed link;
   - lost 2FA through support, with identity check.
4. Sessions:
   - a list of active devices, with sign-out from any of them;
   - a new-device alert by email;
   - lockout after repeated failures.

### D. Account

1. **Profile:** username, avatar (from our art) and a public profile showing VIP level and stats (can be hidden).
2. **Preferences:**
   - display currency (show balances in USD, EUR…);
   - language and sound;
   - "hide my stats" and ghost mode in the live feed.
3. **Verification (KYC), level by level:**

   | Level | Asks for | Unlocks |
   |---|---|---|
   | 1 | Name, address, date of birth | Deposits and withdrawals up to a limit |
   | 2 | ID document and selfie | Higher limits |
   | 3 | Proof of address | Full limits |
   | 4 | Source of funds | Only when risk asks for it |

   - Each level shows its status: not started → pending → approved or rejected (with a reason).
   - Mock provider for now; Sumsub-style later.
4. **Responsible gambling:**
   - deposit, loss and wager limits (daily, weekly, monthly);
   - session reminder (reality check);
   - cool-off (24 h to 6 weeks) and self-exclusion (6 months to permanent).
   - Limits apply at once when lowered, and after 24 h when raised.
5. **History:**
   - transactions (deposits, withdrawals, bonuses, rakeback);
   - bets (every round, with replay and fairness check, from the RGS).

### E. Deposit (cashier)

The existing wallet modal becomes real.

1. Pick a coin and network, then get a **personal deposit address and QR** from the payments adapter.
   - The mock simulates confirmations: pending → 1/12 → credited.
2. The **minimum deposit and expected confirmations** are shown before the player sends.
3. "Buy crypto" with a card hands off to an on-ramp provider (mock page now).
4. On credit:
   - a toast and a notification appear;
   - the balance animates;
   - any **deposit bonus** in play is offered or applied (see G).
5. Deposit limits (from D4) are checked before an address is shown.

### F. Withdraw

1. Pick a coin, network, address and amount.
   - Network fee and the amount received are shown live.
   - Saved addresses can be labelled.
2. **2FA** code required, and verification level checked.
3. Rules:
   - active bonus wagering must be finished, or the player confirms forfeiting the bonus;
   - minimum and maximum amounts apply.
4. The request goes to **pending**:
   - auto-approved under a risk threshold;
   - otherwise it goes to the back office approval queue.
   - The player can cancel while it is pending.
5. Status lifecycle: pending → approved → sent (with transaction hash) → completed, or rejected with a reason. The player is emailed at each step.

### G. Bonuses and claims

1. **Welcome package**, configurable. Example:
   - 1st deposit 100% up to $500 plus 50 free spins on Power Monger;
   - 2nd deposit 50%.
2. **Bonus wallet rules:**
   - wagering requirement (e.g. 40× bonus);
   - games contribute different percentages (slots 100%, originals 10%…);
   - max bet while wagering;
   - expiry;
   - excluded games.
   - A **wagering progress bar** sits in Rewards and on the wallet.
3. **Free spins:** granted through our RGS free-rounds API. The game shows "Free spins 3 of 50".
4. **Promo codes:** a redeem box in the wallet and in Rewards. Codes can be one-off or limited-use.
5. **The Rewards hub** is today's popover, grown up. It is the one place for everything claimable:
   - daily reward;
   - rakeback (claim any time);
   - weekly and monthly boosts;
   - level-up rewards;
   - booster packs and their prizes (already built);
   - free spins waiting;
   - a badge count in the header.

### H. VIP and rewards

1. **VIP levels** by total wagered: Bronze → Silver → Gold → Platinum 1–6 → Diamond.
   - Progress bar in the profile and the Rewards hub.
   - Names and look to be decided with Chris.
2. Each level raises:
   - rakeback %;
   - weekly and monthly boost size;
   - level-up bonus;
   - booster pack drops.
3. From Platinum: a VIP host contact (a support queue) and invites to VIP-only tournaments.
4. **Referral:** the player's link, referred friends, and commission earned (claimable).

### I. Races and tournaments

1. **Races (wager races):**
   - daily $10,000 and weekly $50,000 races;
   - ranked by amount wagered;
   - live leaderboard with the player's position pinned;
   - countdown;
   - prizes paid automatically at the end, with a notification.
2. **Tournaments (multiplier):**
   - ranked by best single-spin win ÷ bet, so it is fair across stake sizes;
   - picked games;
   - opt-in;
   - an in-game rank overlay through the RGS event feed.
3. **Challenges:**
   - "first to hit 500× on Lantern Lode wins $200";
   - shown on the game tile and in Rewards.
4. Pages: lobby cards for each, plus a "Promotions" page listing everything live, upcoming and finished (with winners).

### J. Alerts, notifications and support

1. **Site alerts:** banners set in the back office (maintenance, new game, outage), dismissible, targeted (everyone, a VIP level, a country).
2. **Notifications centre** (bell in the header):
   - deposit credited, withdrawal sent;
   - bonus granted or expiring;
   - race result, level up;
   - KYC result.
   - Read and unread state; deep links to the right screen.
3. **Help centre:** searchable articles (deposits, withdrawals, bonuses, fairness, RG), written by us.
4. **Live chat:** an Intercom-style widget.
   - Logged-in players arrive identified (username, VIP level, KYC, last deposit), so support never asks who they are.
   - Mock widget first; the real provider is configured in the back office.
5. **Email:** a small branded template set for verification, password reset, deposit, withdrawal, KYC, bonus, VIP level-up and security alerts.

---

## 3. Back office for running the casino

Added to the existing back office (roles: owner, admin, finance, support, viewer, plus new **risk** and **CRM**).

- **Player 360:** profile, balance and bonus balances, KYC, limits, sessions and devices, transactions, bets, bonuses, notes, tags, linked accounts.
- **Queues:**
  - KYC review (approve or reject with a reason);
  - withdrawal approvals (with a risk score);
  - flagged players.
- **Bonus and campaign manager:** welcome package, reloads, promo codes, free spins, wagering rules, game contribution table.
- **VIP config:** levels, thresholds and rewards per level.
- **Races and tournaments:** create, schedule, pick games, set prizes, see results.
- **CMS:** hero and promo banners, site alerts, help articles, email templates.
- **Risk:**
  - duplicate accounts (device, IP, address);
  - bonus abuse patterns;
  - large-win review;
  - velocity rules.
- **Reports:** GGR, NGR (after bonuses), deposits and withdrawals, bonus cost, VIP cost, cohort retention, the funnel (visit → register → verify → deposit → second deposit).

---

## 4. Build order

Each phase ends with a working demo Chris can play, journey tests passing, and an update for the push.

| Phase | Delivers | Depends on |
|---|---|---|
| **0. Foundations** | Casino core service; player and ledger tables (Postgres-ready, play money); the casino wired to our RGS as operator #1; logged-out and logged-in site states; the journey test runner | none |
| **1. Accounts** | Register, verify email, sign in, 2FA, recovery, sessions, profile, preferences, RG limits, cool-off and self-exclusion, age, geo and cookie gates | 0 |
| **2. Cashier** | Payments adapter (mock), deposit with simulated confirmations, withdraw with 2FA and approval queue, transaction and bet history, display currency, KYC levels (mock provider) | 1 |
| **3. Bonuses and rewards** | Bonus engine (wagering, contribution, max bet, expiry), welcome package, promo codes, free spins via RGS, Rewards hub, VIP levels, rakeback, boosts, referral; booster packs folded in | 2 |
| **4. Engagement and support** | Races, tournaments, challenges, Promotions page, live wins feed, notifications centre, site alerts, help centre, live chat widget (mock), emails | 3 |
| **5. Back office for the casino** | Player 360, KYC and withdrawal queues, bonus, VIP and race managers, CMS, risk rules, casino reports | built alongside 1–4, finished here |
| **6. Real-money switch** | Licence-driven settings, real payment, KYC and chat providers behind the same adapters, AML checks, T&Cs and bonus terms, security review, hosting | a licence and provider contracts |

---

## 5. Quality: journey tests

Every journey above becomes an automated browser test that plays it the way a player would. Each runs before any update is handed over for the push. For example:
- register;
- verify;
- deposit;
- claim the welcome offer;
- play through free spins;
- hit the wagering target;
- withdraw;
- approve it in the back office;
- see the email.

The same suite covers every game: intro, features, bonus buys, tap and slam mid-spin, turbo, resize, and switching tabs. It fails on any error, stuck reel or speed that doesn't reset.

---

## 6. Decisions (16 Dec)

- **Brand:** the casino is **Raw Casino** (wordmark and RC crown mark). The games stay "by Raw Studio".
- **Sign-up:** email and password, plus social sign-in and Web3 wallet sign-in at launch.
- **Language selector** in the header from Phase 1.
- **Logged out = demo play.** Everything can be browsed and every game played in demo; money actions open Register.
- **Design bar:** match Stake, Rainbet and Winna (see `research/vip-and-missions-teardown.md`).
  - Imagery leads: a 3D hero render, a custom icon set and tier badges, all made before a page is built.
  - No text-only placeholder screens on the demo.

## 7. Still open

1. Welcome package shape.
2. Languages at launch (English plus which others).
3. Live chat provider (Intercom or an alternative).
