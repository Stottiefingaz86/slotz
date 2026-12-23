# Security plan: Raw Casino and Raw Studio

> The full, current architecture and operations documentation is in [`docs/architecture/`](architecture/README.md)
> (written from the code on 23 Dec 2026). Where this page and that folder disagree, the folder is current.

Gaming sites are attacked every day: bots stuffing leaked passwords, account takeovers to drain balances,
bonus abuse with many accounts, staff phishing, and floods. This is what is built, what to switch on when
going live, and what the company still needs to own.

## Built into the platform

### Player accounts
- **Passwords**: at least 10 characters with a letter and a number; common passwords and ones built from the
  email are refused. Hashed with PBKDF2 (600,000 rounds). New passwords are checked against known breaches
  (Have I Been Pwned, k-anonymity: only 5 characters of a hash leave the server). A player whose current
  password shows up in a breach is asked to change it.
- **Passkeys** (Face ID, fingerprint, PIN): can't be phished or reused. Challenges are signed, single-use and
  expire after 5 minutes; only our own domain is accepted.
- **Two-step codes** (authenticator app). Turning them off needs the password and a code.
- **Sign-in**: same answer and same timing for unknown emails (no account discovery); the account locks after
  8 wrong tries; blocked accounts can't sign in.
- **Sessions per device**: players see where they're signed in, can sign out one device or all others.
  Changing the password signs out every other device.
- **New-device alerts** in the bell, and a Security activity list.
- **Step-up**: sensitive changes (password, 2-step off) ask for the password again.
- **Throwaway email domains** refused at sign-up.
- **Shared devices**: several accounts on one device are tagged `shared-device`, kept out of rains, and
  shown to staff (bonus abuse).

### Staff (back office)
- **Second factor required** for every staff account (passkey or authenticator app). Until it's set up, a
  staff session can only set one up.
- Staff sessions end after **1 hour idle**. Roles and permissions per page; everything is in the audit log,
  which is a hash chain (tampering shows).
- **IP allowlist** for the back office (`ADMIN_IP_ALLOW`).
- The owner account comes from the host's settings only; the setup screen is off in production.

### Bots and floods
- **Human check** (Cloudflare Turnstile) on sign-in, sign-up and staff sign-in when keys are set.
- **Rate limits** per IP and route (sign-in and codes are slow; chat 1 a second).
- Request size limits, strict JSON, no stack traces to the client.

### The site itself
- **Content Security Policy** on every page: only our own scripts and the human check can run. Games run
  without `eval`. API answers can't run or be framed.
- `X-Frame-Options`, `frame-ancestors`, `nosniff`, HSTS, strict referrer, no camera/mic/location.
- Player text is always escaped (no HTML from players).

### Chat
- Every message is checked on the server before anyone sees it:
  - plain text only: invisible characters stripped, look-alike letters and leetspeak folded, shouting lowered;
  - **blocked**: links (also "dot com" spellings), emails, phone numbers, crypto wallet addresses, scam lines
    ("DM me", "double your BTC", "seed phrase", fake support), hate, slurs and threats;
  - **bleeped**: swearing (f***), in English, Spanish, Portuguese, German and Turkish;
  - staff add their own blocked and bleeped words in **Players → Chat safety**.
- **Spam limits like Twitch**: one message every 2 s, at most 6 in 20 s, no repeats, at most 3 mentions,
  160 characters.
- **Strikes and mutes**: two rule breaks in a day, or flooding, bring a mute that grows: 1 min, 5 min,
  1 hour, 24 hours. Staff can mute or unmute from Player 360.
- **Reports** from players go to Chat safety with the message.
- Who may chat: confirmed email (on), a real-money bet (optional).
- Tips and rains move money only through the platform, never from chat text.

### Money
- Every balance change is a ledger entry in a hash chain; deposits are pending until confirmed; payments are
  held when KYC is needed. Game results are provably fair and replayable.

### Code
- CI runs tests, type checks and `npm audit` (high/critical fail the build) on every push.
- Dependabot opens weekly update pull requests.
- `/.well-known/security.txt` tells researchers how to report a problem.

## Settings to switch on (Render)

| Setting | What it does |
| --- | --- |
| `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY` | turns on the human check |
| `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGINS` | the domain passkeys belong to, e.g. `rawcasino.com` and `https://rawcasino.com` |
| `ADMIN_IP_ALLOW` | office/VPN addresses allowed into the back office, e.g. `203.0.113.0/24` |
| `STAFF_MFA` | leave on (only `off` turns it off) |
| `BREACH_CHECK` | leave on (only `off` turns it off) |
| `PROXY_HOPS` | proxies in front of the server, so rate limits see real addresses |

## What the company needs to own
1. **Edge protection**: Cloudflare (or similar) in front of everything: DDoS, bot management, WAF rules,
   rate limits at the edge, and WebSocket limits for live chat.
2. **Secrets**: only in the host's settings; rotate on staff leaving; nothing in the repo.
3. **Custody**: player funds and crypto keys in a custody provider with withdrawal limits and approvals,
   never in the app.
4. **Pen test before launch** and once a year; a **bug bounty** after launch.
5. **Monitoring and alerts**: failed sign-ins, new staff devices, unusual withdrawals, error spikes.
6. **Incident plan**: who decides, how to freeze withdrawals, how to tell players, backups tested monthly.
7. **Help desk rule**: support never resets 2-step or changes an email without checks; staff never ask
   players for passwords or codes (players are told this in chat).
8. **Company tools**: Iris, Bocato, Optimove and Voltron connect through API keys with the least access they
   need, each key on its own and easy to revoke.
