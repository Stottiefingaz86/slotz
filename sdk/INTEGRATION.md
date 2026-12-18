# Slotzi integration guide

Version 1.0.0. Everything a casino needs to put Slotzi games live: credentials, the wallet,
launching games, free spins, webhooks, settlements and reconciliation.

## 1. Credentials

From the Slotzi back office (**Developers**) you get:

| | |
|---|---|
| Base URL | the RGS address, e.g. `https://rgs.slotzi.io` |
| Operator id | sent as `X-Operator-Id` on every call |
| Signing secret | signs every call both ways. **Server-side only**, never in a browser or app |
| IP allow-list | optional: only these addresses may call the API |

## 2. Signing

Every request, both ways, carries:

```
X-Operator-Id: <operator id>
X-Timestamp:   <milliseconds since epoch>
X-Signature:   hex(HMAC_SHA256(secret, timestamp + "." + payload))
```

`payload` is the JSON body for POST/PUT, and the path with its query (e.g. `/v1/settlements?after=0`)
for GET/DELETE. Timestamps more than 5 minutes off are refused. The SDKs do all of this for you.

**Money is always integer micros**: 1,000,000 = 1.00 of the currency (`toMicros(1.5)` = 1,500,000).

## 3. Your wallet (seamless)

The money stays with you. We call these on your server (POST, signed as above). Answer `{ "balance": micros }`
or `{ "error": "INSUFFICIENT_FUNDS" }`.

### /balance
The player’s balance.

```json
{
  "playerId": "88123",
  "currency": "USDT"
}
```
→ `{"balance":150400000}`

### /debit
Take a stake. Never retried: on a timeout we send a rollback instead.

```json
{
  "txId": "rnd_7f3a91c2b04e:bet",
  "roundId": "rnd_7f3a91c2b04e",
  "gameId": "thunder-wheel",
  "sessionId": "ses_4be1…",
  "playerId": "88123",
  "currency": "USDT",
  "amount": 1000000,
  "type": "bet"
}
```
→ `{"balance":149400000}`

### /credit
Pay a win. Retried until you answer; the same txId must not pay twice.

```json
{
  "txId": "rnd_7f3a91c2b04e:win",
  "roundId": "rnd_7f3a91c2b04e",
  "gameId": "thunder-wheel",
  "sessionId": "ses_4be1…",
  "playerId": "88123",
  "currency": "USDT",
  "amount": 12500000,
  "type": "win",
  "promo": {
    "grantId": "fr_1c9e04a7b2",
    "campaignId": "welcome-dec"
  }
}
```
→ `{"balance":161900000}`

### /rollback
Refund a stake (refTxId = the bet). Answer with the balance even if you never saw that bet.

```json
{
  "txId": "rnd_7f3a91c2b04e:bet:rb",
  "roundId": "rnd_7f3a91c2b04e",
  "gameId": "thunder-wheel",
  "sessionId": "ses_4be1…",
  "playerId": "88123",
  "currency": "USDT",
  "amount": 1000000,
  "type": "rollback",
  "refTxId": "rnd_7f3a91c2b04e:bet"
}
```
→ `{"balance":150400000}`

Rules: a `txId` must never move money twice (store it with a unique index and answer the same balance on a repeat);
answer a rollback of a bet you never saw with the balance. Wins carrying `promo` came from free spins.
Before go-live, run **Wallet check** in the back office: it calls each endpoint and reports what passes.

## 4. Launch a game

`POST /v1/sessions` → open `launchUrl` in an iframe or a new tab. The game's home button goes to your `lobbyUrl`.

## 5. Webhooks

Set a URL (`PUT /v1/webhook` or the back office) and we push events as they happen, signed like every call.
Answer 2xx; anything else is retried (10 s doubling to 1 h, 20 attempts). Each delivery has a unique `id`
(`X-Slotzi-Delivery`) so you can skip repeats.

| Event | When |
|---|---|
| `round.settled` | A real-money round is fully paid |
| `win.big` | A settled round paid at least the big-win multiple |
| `round.resolved` | An unfinished round was completed or voided by recovery or an admin |
| `freerounds.granted` | Free spins were given (by you or our back office) |
| `freerounds.used` | One free spin was played |
| `freerounds.completed` | The last spin of a grant was played |
| `freerounds.expired` | A grant expired with spins unplayed |
| `freerounds.cancelled` | A grant was cancelled |
| `payment.review` | A win or refund still isn’t confirmed by your wallet after many attempts (we keep retrying) |

Body: `{ "id": "wh_…", "event": "round.settled", "createdAt": 1797400001300, "data": { … } }`

<details><summary><code>round.settled</code> data</summary>

```json
{
  "roundId": "rnd_7f3a91c2b04e",
  "playerId": "88123",
  "gameId": "thunder-wheel",
  "currency": "USDT",
  "mode": "base",
  "bet": 1000000,
  "stake": 1000000,
  "win": 12500000,
  "payoutX": 12.5,
  "closedAt": 1797400001200
}
```
</details>
<details><summary><code>win.big</code> data</summary>

```json
{
  "roundId": "rnd_7f3a91c2b04e",
  "playerId": "88123",
  "gameId": "thunder-wheel",
  "currency": "USDT",
  "mode": "base",
  "bet": 1000000,
  "stake": 1000000,
  "win": 250000000,
  "payoutX": 250,
  "closedAt": 1797400001200
}
```
</details>
<details><summary><code>round.resolved</code> data</summary>

```json
{
  "roundId": "rnd_7f3a91c2b04e",
  "playerId": "88123",
  "gameId": "thunder-wheel",
  "currency": "USDT",
  "action": "voided",
  "by": "system:recovery",
  "reason": "left unfinished for over 1440 min",
  "stake": 2000000,
  "win": 0,
  "status": "voided"
}
```
</details>
<details><summary><code>freerounds.granted</code> data</summary>

```json
{
  "grantId": "fr_1c9e04a7b2",
  "campaignId": "welcome-dec",
  "externalRef": "crm-55120",
  "playerId": "88123",
  "currency": "USDT",
  "gameIds": [
    "thunder-wheel"
  ],
  "bet": 1000000,
  "total": 20,
  "expiresAt": 1798004800000
}
```
</details>
<details><summary><code>freerounds.used</code> data</summary>

```json
{
  "grantId": "fr_1c9e04a7b2",
  "campaignId": "welcome-dec",
  "externalRef": "crm-55120",
  "playerId": "88123",
  "currency": "USDT",
  "gameId": "thunder-wheel",
  "roundId": "rnd_7f3a91c2b04e",
  "win": 2400000,
  "won": 8400000,
  "used": 6,
  "total": 20,
  "remaining": 14
}
```
</details>
<details><summary><code>freerounds.completed</code> data</summary>

```json
{
  "grantId": "fr_1c9e04a7b2",
  "campaignId": "welcome-dec",
  "externalRef": "crm-55120",
  "playerId": "88123",
  "currency": "USDT",
  "gameId": "thunder-wheel",
  "roundId": "rnd_90bd…",
  "win": 0,
  "won": 31200000,
  "used": 20,
  "total": 20,
  "remaining": 0
}
```
</details>
<details><summary><code>freerounds.expired</code> data</summary>

```json
{
  "grantId": "fr_1c9e04a7b2",
  "campaignId": "welcome-dec",
  "externalRef": "crm-55120",
  "playerId": "88123",
  "currency": "USDT",
  "used": 4,
  "total": 20,
  "won": 3100000
}
```
</details>
<details><summary><code>freerounds.cancelled</code> data</summary>

```json
{
  "grantId": "fr_1c9e04a7b2",
  "campaignId": "welcome-dec",
  "externalRef": "crm-55120",
  "playerId": "88123",
  "currency": "USDT",
  "used": 6,
  "total": 20,
  "won": 8400000
}
```
</details>
<details><summary><code>payment.review</code> data</summary>

```json
{
  "txId": "rnd_7f3a91c2b04e:win",
  "roundId": "rnd_7f3a91c2b04e",
  "playerId": "88123",
  "type": "win",
  "amount": 12500000,
  "currency": "USDT",
  "attempts": 12,
  "lastError": "WALLET_ERROR: HTTP 503"
}
```
</details>

## 6. Settlements and reconciliation

- **Live:** `GET /v1/settlements?after=<cursor>` returns every bet, win and refund after your cursor, in order.
  Keep `next`; nothing is missed or repeated. Feed it to your bonus engine or dashboards.
- **Daily:** `GET /v1/transactions?day=` for the whole day; send yours to `POST /v1/reconciliation` and we
  match line by line. We also reconcile every day ourselves and flag anything that doesn't add up.

## 7. Endpoints

### Sessions

| | | |
|---|---|---|
| `POST` | `/v1/sessions` | Launch a game for a player |
| `GET` | `/v1/games` | List your games |

### PAR sheets

| | | |
|---|---|---|
| `GET` | `/v1/par` | The maths for all your games |
| `GET` | `/v1/games/{gameId}/par` | One game’s PAR sheet |

### Rounds

| | | |
|---|---|---|
| `GET` | `/v1/rounds/{roundId}` | One round, with replay and fairness check |
| `GET` | `/v1/players/{playerId}/rounds` | A player’s recent rounds |

### Reports & settlements

| | | |
|---|---|---|
| `GET` | `/v1/reports/daily` | Daily totals per game and currency |
| `GET` | `/v1/settlements` | Live feed of every money movement |
| `GET` | `/v1/transactions` | All transactions of one day |

### Reconciliation

| | | |
|---|---|---|
| `POST` | `/v1/reconciliation` | Match your report against ours |
| `GET` | `/v1/reconciliation` | The reconciliation of a day |

### Free spins

| | | |
|---|---|---|
| `POST` | `/v1/freerounds` | Give a player free spins |
| `GET` | `/v1/freerounds` | List free-spin grants |
| `DELETE` | `/v1/freerounds/{grantId}` | Cancel a grant |

### Booster packs

| | | |
|---|---|---|
| `GET` | `/v1/packs` | Packs on sale |
| `POST` | `/v1/packs/{packId}/open` | Open packs for a player |
| `POST` | `/v1/packs/prizes/{openId}/redeem` | Redeem a prize |
| `POST` | `/v1/packs/prizes/{openId}/sell` | Sell a prize back |

### Webhooks

| | | |
|---|---|---|
| `GET` | `/v1/webhook` | Your webhook settings |
| `PUT` | `/v1/webhook` | Set your webhook |
| `POST` | `/v1/webhook/test` | Send a test event |
| `GET` | `/v1/webhook/deliveries` | Recent deliveries |
| `POST` | `/v1/webhook/deliveries/{deliveryId}/resend` | Send a delivery again |

Full detail with examples: `openapi.json` (import into Postman or Insomnia), or the Developers page.

## 8. Errors

Errors answer `{ "error": CODE, "message": "…" }`:

| Code | HTTP | Meaning |
|---|---|---|
| `BAD_SIGNATURE` | 401 | Signature wrong, or timestamp more than 5 minutes off |
| `UNAUTHORIZED` | 401 | Unknown operator id |
| `INVALID_SESSION` | 401 | Session expired (12 h) or unknown |
| `FORBIDDEN` | 403 | Your IP is not on your allow-list |
| `NOT_FOUND` | 404 | Round, grant or game not found |
| `BAD_REQUEST` | 400 | Missing or invalid input (the message says which) |
| `LIMIT_EXCEEDED` | 422 | Bet outside your limits |
| `GAME_DISABLED` | 423 | Game not enabled for you |
| `PLAYER_BLOCKED` | 423 | Player blocked in the back office |
| `OPERATOR_SUSPENDED` | 423 | Your account is suspended |
| `RATE_LIMITED` | 429 | More than 50 requests a second (burst 200) |
