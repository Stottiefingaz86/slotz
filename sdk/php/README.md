# Slotzi operator SDK (PHP)

The Slotzi operator API for PHP 7.4+ (curl and json extensions). One file, no dependencies.

```php
require 'slotzi-sdk-php/src/SlotziClient.php';   // or: composer require slotzi/operator-sdk (path repository)

use Slotzi\{SlotziClient, Slotzi};

$slotzi = new SlotziClient(getenv('SLOTZI_URL'), getenv('SLOTZI_OPERATOR'), getenv('SLOTZI_SECRET'));

$s = $slotzi->createSession(['playerId' => '88123', 'gameId' => 'thunder-wheel', 'currency' => 'USDT']);
$slotzi->grantFreeRounds(['playerId' => '88123', 'campaignId' => 'welcome-dec', 'gameIds' => ['thunder-wheel'],
    'currency' => 'USDT', 'bet' => Slotzi::toMicros(1), 'count' => 20, 'externalRef' => 'crm-55120']);

$page = $slotzi->settlementsSince($cursor);   // keep $page['next'] as your cursor
```

## Methods

| Method | Call | |
|---|---|---|
| `createSession($input)` | `POST /v1/sessions` | Launch a game for a player |
| `listGames()` | `GET /v1/games` | List your games |
| `listPar()` | `GET /v1/par` | The maths for all your games |
| `getPar($gameId)` | `GET /v1/games/{gameId}/par` | One game’s PAR sheet |
| `getRound($roundId)` | `GET /v1/rounds/{roundId}` | One round, with replay and fairness check |
| `playerRounds($playerId, $limit)` | `GET /v1/players/{playerId}/rounds` | A player’s recent rounds |
| `dailyReport($from, $to)` | `GET /v1/reports/daily` | Daily totals per game and currency |
| `settlementsSince($after, $limit)` | `GET /v1/settlements` | Live feed of every money movement |
| `transactionsForDay($day)` | `GET /v1/transactions` | All transactions of one day |
| `sendReconciliation($day, $transactions)` | `POST /v1/reconciliation` | Match your report against ours |
| `getReconciliation($day)` | `GET /v1/reconciliation` | The reconciliation of a day |
| `grantFreeRounds($input)` | `POST /v1/freerounds` | Give a player free spins |
| `listFreeRounds($filter)` | `GET /v1/freerounds` | List free-spin grants |
| `cancelFreeRounds($grantId)` | `DELETE /v1/freerounds/{grantId}` | Cancel a grant |
| `listPacks()` | `GET /v1/packs` | Packs on sale |
| `openPack()` | `POST /v1/packs/{packId}/open` | Open packs for a player |
| `redeemPackPrize()` | `POST /v1/packs/prizes/{openId}/redeem` | Redeem a prize |
| `sellPackPrize()` | `POST /v1/packs/prizes/{openId}/sell` | Sell a prize back |
| `getWebhook()` | `GET /v1/webhook` | Your webhook settings |
| `setWebhook($url, $events)` | `PUT /v1/webhook` | Set your webhook |
| `testWebhook()` | `POST /v1/webhook/test` | Send a test event |
| `webhookDeliveries($limit)` | `GET /v1/webhook/deliveries` | Recent deliveries |
| `resendDelivery($deliveryId)` | `POST /v1/webhook/deliveries/{deliveryId}/resend` | Send a delivery again |

Plus `request($method, $path, $query, $body)` for any call.

## Receiving from Slotzi

```php
$event = Slotzi::verifyWebhook($secret, getallheaders(), file_get_contents('php://input'));       // webhooks
$call  = Slotzi::verifyWalletRequest($secret, getallheaders(), file_get_contents('php://input')); // your wallet endpoints
```

Both throw `Slotzi\SlotziError` (`getCodeName()` = `BAD_SIGNATURE`) if forged or stale. Full endpoints in `examples/`.

## Errors

Every failure throws `SlotziError`: `getCodeName()` (e.g. `INSUFFICIENT_FUNDS`), `getStatus()` (HTTP).

See `INTEGRATION.md` for the full guide.
