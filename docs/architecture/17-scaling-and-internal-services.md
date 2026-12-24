# 17. Scaling and moving to internal services

## Where it stands

The platform is one Node process, one Postgres database and a static site. That is simple to run and right for the
launch. It scales **up** (a bigger Render instance, a bigger database) without code changes. It does **not** yet scale
**out** (several API instances), because some state lives in the process. This page lists every blocker, what it
costs, and the change that removes it, roughly in the order to do them.

### Rough capacity of one instance today

- Game rounds: each real-money round is about 8–12 database round trips, three of them under the global ledger lock.
  With Supabase in the same region, the ledger lock allows on the order of a few hundred money movements a second
  across the whole casino. That is the ceiling for bets per second, not CPU.
- Polling: about 1 request per 3 s per player with chat open, 1 per 12 s for the bell, 1 per 15 s heartbeat; game
  calls on top.
- `PG_POOL=8`: at most 8 database operations at once, including lock waits.

These are estimates from the code, not load-test results. A load test (k6 or Artillery against a staging copy) is the
first task of any scaling work.

## Blockers and fixes

### 1. The ledger chain lock

Every money movement on the casino appends to one hash chain under the lock `chain:ledger` (read head, write entry,
write head). Bets from different players wait for each other.

**Fix:** chain per account (or per player shard) instead of one global chain, with a periodic global checkpoint that
hashes the shard heads; or write ledger rows without the in-line chain and build the chain asynchronously in a single
writer (append order from a sequence). The audit chain is low volume and can stay global.

### 2. Balances across instances

Balance changes are queued per account inside one process (added 23 Dec 2026 to stop lost updates). Two instances
would each have their own queue.

**Fix:** one SQL statement per change, checked by the database:

```sql
UPDATE accounts
   SET doc = jsonb_set(doc, '{balance}', to_jsonb((doc->>'balance')::bigint + $2))
 WHERE id = $1 AND (doc->>'balance')::bigint + $2 >= 0
RETURNING (doc->>'balance')::bigint;
```

with the `txs` row, ledger entry and round update in the same database transaction (the `Store` interface needs a
`transaction(fn)` method; today each `put` is its own statement). That also removes the partial-write cases the
recovery job repairs today, and fixes finding M-2 ([Security](16-security.md)).

### 3. State in the process's memory

| State | Used for | Move to |
|---|---|---|
| Rate-limit buckets, sign-in failure counts, blocked addresses | abuse limits | Redis, or the edge (Vercel / Cloudflare rate limiting) |
| OpticOdds cache, streams, grading throttle, price history (partly saved) | the sportsbook board | one feed worker that owns OpticOdds and publishes to Redis; API instances read Redis |
| Bet Stacks offers and casino cards in flight (`offers`, `stackCards`) | 12-second boosted offers | Redis with a TTL, or a table |
| Who's in chat (`chatSeen`), share gaps (`shareAt`) | online count, spam gap | Redis |
| Passkey challenges (`usedChallenges`) | WebAuthn replay protection | Redis with a TTL |
| Request metrics (`metrics.ts`) | Site health | Prometheus / OpenTelemetry |
| Report caches (BI, breakdown, audience, CX, affiliates, segments) | speed | Redis, or precomputed tables |
| In-process lock queue (`Platform.locks`) | ordering before the advisory lock | fine as is (Postgres advisory locks already cover instances) |

### 4. Whole-table reads

68 reads load 20,000 or more rows into memory, and 11 of them read the whole `players` table (up to 2,000,000 rows):
the back office player search and Players page, the tip/mention name finder, password reset by link, segments,
BI, churn, retention, the sportsbook waitlist, Refer-A-Friend and affiliate reports.

**Fix:** push filters and paging into SQL with expression indexes on the JSON fields they use
(`doc->>'email'`, `doc->>'name'`, `doc->>'nameKey'`, `doc->>'referredBy'`, `doc->>'affiliate'`), trigram indexes for
search, and keyset paging on `sk`. For heavy analytics, see 5.

### 5. Reports in the API process

Reports add up rounds, transactions and profiles in memory on request (caps of 200,000 rows; some sample beyond). At
volume they will be slow, partial, and take CPU from players.

**Fix:** a reporting path separate from the API: a Postgres read replica with SQL aggregates and materialised daily
tables (`stats` is already a start), or stream events and rounds to a warehouse (BigQuery, ClickHouse, Snowflake) and
point the Insights pages at it.

### 6. Bulk email

Mass emails are a loop in the request or job that started them.

**Fix:** a queue (`mail_jobs` table with `SELECT … FOR UPDATE SKIP LOCKED`, or SQS/RabbitMQ) and workers; the
provider's batch API.

### 7. Background jobs in the API process

**Fix:** run them on one dedicated instance (`JOBS=off` on API instances — already supported). Longer term, split
`sports` (feed worker), `webhooks`/`retry` (money worker), and the rest (scheduler).

### 8. Polling

Chat (3 s), the bell (12 s), the heartbeat (15 s), crash's live table.

**Fix:** server-sent events or WebSockets for chat, notifications and crash, behind a pub/sub (Redis), so the API
pushes changes instead of answering polls.

### 9. Documents and indexes

Records are JSONB with seven generic indexed columns. Good for speed of development; at scale:

- add expression indexes for hot filters (listed in [Database](03-database.md#growth-and-indexes-to-add));
- partition `rounds`, `txs`, `ledger`, `events` by month;
- consider promoting money tables (`accounts`, `txs`, `ledger`, `rounds`) to typed columns, which also allows
  constraints (non-negative balance, unique `txId`).

### 10. Sports settlement

The sweep takes the 1,000 oldest open bets every 15 s; there is no manual settle/void tool.

**Fix:** settle from OpticOdds' results stream per fixture (event-driven), index open bets by fixture, add a back-office
"settle / void leg" action with audit.

### 11. Front-end weight

Every visitor downloads the whole server logic (for a local demo) and all CSS for every area on the first page.
**Fix:** steps 1 and 6 in [Front-end codebase review](20-front-end-codebase-review.md#the-work-step-by-step).

## Suggested order

1. Load test; set `DATABASE_CA`; fix S-1 ([Security](16-security.md)).
2. Database transactions in `Store` + atomic balance update (2) + per-account ledger chains (1).
3. Redis for the state in 3; `JOBS=off` on API instances; two API instances behind the load balancer.
4. SQL-side search and paging (4); reporting replica (5); email queue (6).
5. Push instead of polling (8); event-driven sports settlement (10).

## Moving to internal services

Every outside service sits behind one small seam in the code, so each can be swapped without touching the rest.

| Today | Seam in the code | Internal replacement |
|---|---|---|
| Vercel (static site, edge middleware, rewrites) | `vercel.json`, `middleware.ts`; the server can serve the site itself (`WEB_DIR`) | any CDN or nginx in front of the server; the edge must set `x-raw-country/region/city` (or the server reads a GeoIP database) |
| Render (container) | `Dockerfile`; env vars only | Kubernetes / ECS / VMs; health check `/api/ready`; one jobs instance |
| Supabase (Postgres) | `PgStore`, `DATABASE_URL`, `DATABASE_CA`, `PG_POOL` | any Postgres 14+; tables are created on start |
| OpticOdds | `opticFeed.ts`, `optic.ts`; the simulated feed shows the shapes (`sportsSim.ts`) | an internal odds/trading feed implementing the same feed interface (fixtures, markets, results, grade) |
| Resend / SMTP | `platform.setMailer(fn)` in `main.ts` | the company's mail service or Optimove (send, return ok/error) |
| Twilio Verify | `platform.setSms({ send, check })` | the company's SMS/OTP service |
| Cloudflare Turnstile | `humanCheck` in `main.ts` | any bot check that verifies a token server-side |
| Sentry | `monitor.ts` (`report`, `reportJob`) | the company's error tracker |
| Slack / Mattermost alerts | `platform.setNotifier(fn)` | the company's alerting / paging |
| Have I Been Pwned | `isBreachedPassword` | an internal breached-password list, or off (`BREACH_CHECK=off`) |

### Plugging into BetOnline's own tools

Raw Casino has its own versions of these for now; each has a clear point to connect:

| Tool | What it does there | Where it connects here |
|---|---|---|
| Optimove (CRM, triggers, email/push) | campaigns and messaging | the event stream (`events`, 41 types, `crm.ts`) as the feed; `setMailer` for sending; segments and campaigns could hand over to it |
| Iris (customer management) | block players, history | the back-office API (`players`, `player360`, `playerTimeline`, `setPlayerBlocked`, `setPlayerLimits`, `setPlayerKyc`) behind a service account with a role |
| Bocato (bonus tool) | bonuses | free rounds (`grantFreeRounds`, also `/v1/freerounds`), cash gifts (`giftPlayer`), promo codes |
| Voltron (casino manager) | games and lobby | game settings and catalogue (`games`, `updateGame`, `setOperatorGame`), the operator API |
| Sanity (CMS) | banners and content | the Content pages store lobby content in `settings`; a Sanity source could feed the same shapes |
| Intercom (support, wanted) | live chat support | the lobby's "Live Support" entry; identify players with a signed id |

A service account for these would be a staff account with a role, signing in with a passkey or a long-lived key
(not yet supported: staff keys are 12-hour sessions; an API-key role would need adding).
