# Hosting: Vercel + Render + Supabase

Set up 17 Dec 2026. The site stays on Vercel; the casino server runs on Render; the database is Supabase Postgres.

## How it fits
- **Vercel:** lobby, back office pages, games and art (static). `vercel.json` sends `/api/*` to the server, so everything is one address for players.
- **Render:** the casino server (`apps/server`, built from the `Dockerfile` via `render.yaml`). Runs the RGS, the lobby and back office APIs and the background jobs (payment retries, round recovery, reconciliation, ledger checks). It must be always on: Starter plan, not free.
- **Supabase:** the shared database. Use the **Session pooler** connection string (IPv4, long-lived connections) with `?sslmode=require` on the end.

## Behaviour
- **Beta (default site mode):** uses the server when `/api/health` answers, otherwise falls back to the in-browser Beta.
- **Demo:** always runs in the visitor's browser, with the seeded crowd and $5,000 play money. It never touches the server.
- **On the server:**
  - real accounts open at $0;
  - `SITE_STAGE=beta` shows sign-up codes on screen and allows logged test deposits;
  - `SITE_STAGE=live` turns both off, once an email service and payments provider are connected.
- **Owner account:** in production the server won't start without `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The first owner is created from them; there is no default password.

## Security (17 Dec)
- **Player sessions:**
  - signing in or up returns a signed session key that lasts 30 days;
  - the lobby sends it with every request, and the server works out the account from the key, never from a player id the page sends;
  - without a key, account players are refused, and guests (fun play) can't move real money;
  - sign out everywhere invalidates every key.
- **Lockout:** 8 wrong passwords or 2FA codes lock an account for 15 minutes. This applies to players and staff.
- **Two-factor:**
  - authenticator-app codes are checked by the server at sign-in;
  - players turn it on in My Account → Security;
  - staff turn it on in Team & settings → Your sign-in.
- **Passwords:** PBKDF2-SHA256 at 600k iterations. Older 120k hashes still work and are upgraded at the next sign-in.
- **Rate limits:** set per real client address. `PROXY_HOPS=2` tells the server which address to trust (Vercel + Render sit in front). Sign-in, sign-up, email codes and 2FA have tighter limits.
- **Headers:** nosniff, SAMEORIGIN framing, strict referrer, a permissions policy, and HTTPS-only (HSTS). Set by both Vercel and the server.
- **Database:** row-level security is on for every table, with no policies. Supabase's public API keys therefore see nothing, and the server's own database user is unaffected.
- **Session secret:** `SESSION_SECRET` signs player keys. Render generates it.

## Chris's setup steps
1. **Supabase:**
   - create a project in an EU region;
   - in Connect, copy the **Session pooler** string, put the database password in, and add `?sslmode=require`;
   - in Project Settings → Data API, switch the Data API off (we don't use it).
2. **Render:** sign up with GitHub → New → **Blueprint** → pick the repo. Render reads `render.yaml` and asks for:
   - `DATABASE_URL`: the Supabase string above;
   - `PUBLIC_URL`: the Vercel site address with a trailing slash;
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the back office owner.

   `SESSION_SECRET` is generated automatically.
3. Deploy, then check `https://<service>.onrender.com/api/health` shows `"ok":true` and `"store":"postgres"`.
4. **Vercel:** `vercel.json` points at `https://raw-casino-server.onrender.com`. If Render gave the service a different address, that one line changes, then push.
5. Sign in to the back office and turn on 2-step sign-in (Team & settings).
6. Open the site in Beta mode, sign up and deposit, then check the back office lists the account.

Secrets live only in Render's environment settings, never in the repo or in chat.

## Still needed before real money
- An email service (Resend or Postmark) for codes and receipts.
- A payments provider.
- KYC (Sumsub or Veriff).
- Country blocking per the licence (Cloudflare or Vercel firewall).
- Bot protection on sign-up (Cloudflare Turnstile).
- The licence.

## Verified locally (17 Dec)
- The server refuses to start in production without an owner password.
- Two separate browsers each signed up and made a test deposit, and each saw the other's bet in the shared live feed.
- The demo made zero server calls.
- The back office listed both real accounts.
- Security, checked on a live server:
  - a stranger using another player's id was refused on reads, deposits and claims (401);
  - a lost key falls back to signed out, and signing back in restores the account and balance;
  - staff 2FA setup shows a QR code and key.
