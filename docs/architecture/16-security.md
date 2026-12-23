# 16. Security

This page lists the controls in the code and the findings of a review done while writing these documents
(23 December 2026). The older security plan, [`docs/security.md`](../security.md), lists the same controls by area and
the settings and company processes still to put in place.

## Controls in place

### Player accounts

| Control | Where |
|---|---|
| Passwords: PBKDF2-SHA256, 600,000 iterations, per-user salt; older hashes upgraded at next sign-in | `crypto.ts` |
| New passwords checked against common passwords and Have I Been Pwned (k-anonymity: only 5 characters of the hash leave the server) | `security.ts` (`BREACH_CHECK`) |
| Email confirmation by 6-digit code (15 min, limited tries); disposable email domains refused | `platform.ts`, `security.ts` |
| Second factor: authenticator app (TOTP), text code (Twilio Verify) or passkey (WebAuthn) | `totp.ts`, SimpleWebAuthn |
| 8 wrong passwords or codes: 15-minute lock; an address with repeated failures across accounts blocked for 1 hour | `platform.ts` |
| Sign-in answers the same for unknown emails and wrong passwords, with the same work (no account discovery) | `loginPlayer` |
| Session keys signed with `SESSION_SECRET` (HMAC-SHA256), 30 days, listed per device; sign out one device or everywhere; password change signs out everywhere | `playerToken`, `playerFromToken` |
| New browser: security alert and email | `secAlert` |
| Withdrawals need a confirmed email and, with 2-step on, a code | `requestWithdrawal` |
| Robot check (Turnstile) on sign-up and sign-in | `main.ts` |

### Staff

| Control | Where |
|---|---|
| Second factor required (app or passkey); first session can only set one up | `STAFF_MFA`, `MFA_SETUP` |
| Roles with permissions checked on every call | `ROLE_PERMS`, `dispatch.ts` |
| Two people for balance changes from $500 and withdrawals from $1,000 | `requestAdjust`, `approveWithdrawal` |
| Network allow list (server-wide and staff list); refused attempts raise a critical alert | `ADMIN_IP_ALLOW`, `security.staffIps` |
| 12-hour sessions with an idle timeout (default 60 min) | `adminFromToken` |
| New browser or network: alert | `staffnew` |
| Every action in a hash-chained, append-only audit log | `audit`, `chain.ts` |
| First owner only from host settings in production | `main.ts` |

### The site and API

| Control | Where |
|---|---|
| HTTPS everywhere; HSTS one year | Vercel, `SECURITY_HEADERS` |
| Per-page Content Security Policy with script hashes (no inline script from elsewhere runs) | `tools/platform/csp.ts` |
| `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`, `nosniff`, strict referrer, permissions policy | `vercel.json`, `main.ts` |
| API answers: `default-src 'none'`, `no-store`, same-site resource policy | `main.ts` |
| Keys in headers, not cookies, so no cross-site request forgery | `client.ts` |
| Rate limits per address (only proxy-added `X-Forwarded-For` entries trusted) | `main.ts` (`PROXY_HOPS`) |
| Location headers set by our edge middleware, replacing anything the browser sent | `middleware.ts` |
| Request bodies capped at 1 MB | `main.ts` |
| Errors to Sentry without bodies, headers, cookies or addresses | `monitor.ts` |
| Outgoing webhooks refuse redirects; email click links only redirect to our own site | `main.ts`, `mailClicked` |

### Data and money

| Control | Where |
|---|---|
| Database reachable only by the server's user (row-level security, no policies) | `postgres.ts` |
| Ledger and audit log append-only at the database (triggers) and hash-chained, checked every 6 h | `postgres.ts`, `verify` job |
| Every wallet call idempotent on its `txId`; operators' calls HMAC-signed with a 5-minute window | `wallet.ts`, `verifyOperator` |
| Certified slot tables refused if their SHA-256 doesn't match | `books.ts` |
| Provably fair outcomes: committed seeds, revealed on rotation | `seeds`, `crash.ts` |
| Secrets only in Render's environment; none in the repo (checked: only local placeholders in `.env.example` and `docker-compose.yml`) | — |

## Review findings

Severity: **H** high, **M** medium, **L** low. Status as of this document.

| Id | Sev | Finding | Status / fix |
|---|---|---|---|
| H-1 | H | **Overlapping balance changes could be lost.** A balance change is read → add → write, and callers lock different things (game session, sports bets, claims). Two game tabs betting at once could both read the old balance. Shown by a test with database-like delays. | **Fixed 23 Dec 2026**: changes to one account are queued in order (`InternalWallet`), test `walletRace.test.ts`. Still per process: before running more than one API instance, make the change one SQL statement (`UPDATE accounts SET doc = jsonb_set(…) WHERE … AND balance + $1 >= 0 RETURNING …`). |
| H-2 | H | **The ledger missed every money movement outside a round**: deposits, withdrawals, staff balance changes, refunds, and every reward, mission, tournament, raffle, rain, tip, promo-code and campaign payout were only in `txs`. The tamper-evident record of money was incomplete and the operator settlements feed lacked them. | **Fixed 23 Dec 2026**: `recordTx` writes both; test added. Entries before that date cover bets, wins and packs only. |
| H-3 | H | **Balance changes outside a round stopped at zero instead of refusing.** Tips, rain, entry fees, withdrawals and packs check the balance, then change it; a bet landing in between made the change take less than it recorded, while the other side (a tip's receiver) got the full amount. | **Fixed 23 Dec 2026**: the change is refused below zero like a bet; test added. |
| S-1 | M | **Staff session keys are stored as they are**: the key is the `adminSessions` row id. Anyone who can read that table can act as a signed-in staff member. | Store `SHA-256(key)` as the id and compare hashes. |
| S-2 | M | **Player session keys live in the browser's localStorage** (`slotzi.pt`), readable by any script on the page. The CSP blocks injected scripts, which is the main protection. | Keep the CSP strict; consider an HttpOnly, SameSite cookie for the key (then add CSRF protection). |
| S-3 | M | **Unrevealed seeds and the next crash point are in the database** (`seeds`, `settings` id `crash`). Database access equals knowing outcomes in advance. | Normal for an RGS; keep database access to the server only, audit Supabase dashboard access, consider encrypting seeds with a key held only by the server. |
| S-4 | M | **Database TLS isn't verified unless `DATABASE_CA` is set.** The connection is encrypted but a man-in-the-middle certificate would be accepted. | Set `DATABASE_CA` on Render (Supabase → Database settings → SSL certificate). |
| M-1 | M | Rate limits, sign-in failure counters and address blocks are in one process's memory: they reset on deploy and aren't shared between instances. | Move to Redis (or the edge: Vercel/Cloudflare rate limiting) before scaling out. |
| M-2 | M | When a debit's outcome is unknown, a rollback is sent; the internal wallet credits it without checking the debit happened, so a database error at that moment could return a stake never taken. | Make the internal rollback a no-op unless the referenced debit moved money (part of the atomic balance change). |
| M-3 | M | Password reset by link finds the player by reading every player and comparing hashes. Slow at scale and a cheap way to load the server. | Store the reset token hash in an indexed lookup (`heads` or a column) and fetch by it. |
| M-4 | M | Operator API requests can be replayed within the 5-minute window (no nonce). Most calls are idempotent; a free-rounds grant without `externalRef` isn't. | Require `externalRef` on grants, or keep seen signatures for 5 minutes. |
| M-5 | M | Sports: live bets are accepted at once at the cached price (up to 10 s old when the odds stream is down). No in-play delay. | Hold live bets 3–8 s and re-price before accepting; refuse while a market is suspended. |
| M-6 | M | Cash requests in `auto` mode give $100 a day per account with no human check. Contained while withdrawals are off. | Before the cashier opens: switch to `manual`, or require a deposit history, and review accounts with cash-request balances. |
| M-7 | M | `nodemailer` 7.0.13 was behind about 20 advisories (SMTP command and header injection, address-parser bugs), and the CI audit step (`npm audit --audit-level=high`) failed on it. `@sentry/node` 9.x pulls in moderate OpenTelemetry advisories. | **nodemailer fixed 23 Dec 2026**: upgraded to 11.1.0 and tested with a real send. Sentry: upgrade to 11.x when convenient (moderate only; CI passes). |
| L-1 | L | The whole `settings` record is read, changed and written back without a lock in several places (approvals, cash-request settings): two staff saving different settings at once can lose one change. | Lock `settings` writes, or split frequently changed parts into their own records. |
| L-2 | L | Country falls back to the browser's time zone when no edge country is present (only when a request didn't come through Vercel). | Refuse sign-up when the country is unknown, or require the edge header. |
| L-3 | L | Email uniqueness is checked in code, not by the database; two sign-ups with the same email at the same moment could both succeed. | A unique index on `(operatorId, lower(doc->>'email'))`. |
| L-4 | L | No graceful shutdown: a deploy stops requests mid-way (recovery repairs rounds). | Handle `SIGTERM`: stop taking requests, finish in-flight ones, then exit. |
| L-5 | L | KYC is a status staff set by hand; there is no ID verification provider. | Connect a KYC provider before large withdrawals open. |

## Before real-money withdrawals open

1. Connect the cashier (deposit webhooks to `confirmPayment`, payouts on approval) and test both ends.
2. Fix S-1, S-4, M-2, M-6.
3. Set `TURNSTILE_SECRET`, `ADMIN_IP_ALLOW` (or the staff list), `DATABASE_CA`, `SENTRY_DSN`, `SITE_STAGE=live`.
4. External uptime monitoring and a paging route for critical alerts ([Monitoring](15-monitoring-and-reports.md)).
5. A penetration test of the site, the API and the back office.
