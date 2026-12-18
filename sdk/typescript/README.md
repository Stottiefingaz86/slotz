# @slotzi/operator-sdk (TypeScript / JavaScript)

The Slotzi operator API for Node 18+, Deno, Bun and edge runtimes. No dependencies.

```bash
npm install ./slotzi-operator-sdk      # this folder, or the package from your Slotzi contact
```

```ts
import { SlotziClient, toMicros } from '@slotzi/operator-sdk';

const slotzi = new SlotziClient({ baseUrl: process.env.SLOTZI_URL!, operatorId: process.env.SLOTZI_OPERATOR!, secret: process.env.SLOTZI_SECRET! });

const { launchUrl } = await slotzi.sessions.create({ playerId: '88123', gameId: 'thunder-wheel', currency: 'USDT' });
await slotzi.freeRounds.grant({ playerId: '88123', campaignId: 'welcome-dec', gameIds: ['thunder-wheel'], currency: 'USDT', bet: toMicros(1), count: 20, externalRef: 'crm-55120' });

let cursor = 0; // keep it in your database
for await (const s of slotzi.settlements.stream(cursor)) { /* s.type, s.amount, s.playerId */ cursor = s.seq; }
```

## Methods

| Method | Call | |
|---|---|---|
| `sessions.create(…)` | `POST /v1/sessions` | Launch a game for a player |
| `games.list(…)` | `GET /v1/games` | List your games |
| `par.list(…)` | `GET /v1/par` | The maths for all your games |
| `par.get(…)` | `GET /v1/games/{gameId}/par` | One game’s PAR sheet |
| `rounds.get(…)` | `GET /v1/rounds/{roundId}` | One round, with replay and fairness check |
| `rounds.forPlayer(…)` | `GET /v1/players/{playerId}/rounds` | A player’s recent rounds |
| `reports.daily(…)` | `GET /v1/reports/daily` | Daily totals per game and currency |
| `settlements.since(after, limit) · settlements.stream(after)` | `GET /v1/settlements` | Live feed of every money movement |
| `transactions.forDay(day)` | `GET /v1/transactions` | All transactions of one day |
| `reconciliation.send(…)` | `POST /v1/reconciliation` | Match your report against ours |
| `reconciliation.get(…)` | `GET /v1/reconciliation` | The reconciliation of a day |
| `freeRounds.grant(…)` | `POST /v1/freerounds` | Give a player free spins |
| `freeRounds.list(…)` | `GET /v1/freerounds` | List free-spin grants |
| `freeRounds.cancel(…)` | `DELETE /v1/freerounds/{grantId}` | Cancel a grant |
| `packs.list(…)` | `GET /v1/packs` | Packs on sale |
| `packs.open(…)` | `POST /v1/packs/{packId}/open` | Open packs for a player |
| `packs.redeem(…)` | `POST /v1/packs/prizes/{openId}/redeem` | Redeem a prize |
| `packs.sell(…)` | `POST /v1/packs/prizes/{openId}/sell` | Sell a prize back |
| `webhook.get(…)` | `GET /v1/webhook` | Your webhook settings |
| `webhook.set(…)` | `PUT /v1/webhook` | Set your webhook |
| `webhook.test(…)` | `POST /v1/webhook/test` | Send a test event |
| `webhook.deliveries(…)` | `GET /v1/webhook/deliveries` | Recent deliveries |
| `webhook.resend(…)` | `POST /v1/webhook/deliveries/{deliveryId}/resend` | Send a delivery again |

Plus `request(method, path, { query, body })` for any call.

## Receiving from Slotzi

```ts
import { verifyWebhook, verifyWalletRequest } from '@slotzi/operator-sdk';

const event = await verifyWebhook(secret, req.headers, rawBody);        // throws SlotziError('BAD_SIGNATURE') if forged or stale
const call = await verifyWalletRequest(secret, req.headers, rawBody);   // your seamless wallet endpoints
```

Use the **raw** body text exactly as received. Full servers in `examples/`.

## Errors

Every failure throws `SlotziError` with `code` (e.g. `INSUFFICIENT_FUNDS`, `NOT_FOUND`, `BAD_SIGNATURE`) and `status`.

See `INTEGRATION.md` for the full guide.
