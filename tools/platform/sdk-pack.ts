/**
 * Builds the operator integration pack from the one API spec:
 *   - compiles the TypeScript SDK
 *   - writes each SDK's README, INTEGRATION.md and openapi.json
 *   - bundles every file as text in apps/web/public/dev/sdk-files.json, which the
 *     back office zips per operator ("Integration pack") without a server.
 *
 *   npx tsx tools/platform/sdk-pack.ts
 */
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { API_ENDPOINTS, API_GROUPS, WALLET_CALLS, WEBHOOK_EVENT_DOCS, openApi } from '../../packages/platform/src/apiSpec.js';

const root = join(import.meta.dirname, '../..');
const sdk = join(root, 'sdk');
const VERSION = JSON.parse(readFileSync(join(sdk, 'typescript/package.json'), 'utf8')).version as string;

execSync('npx tsc -p sdk/typescript/tsconfig.json', { cwd: root, stdio: 'inherit' });

const ERRORS: [string, number, string][] = [
  ['BAD_SIGNATURE', 401, 'Signature wrong, or timestamp more than 5 minutes off'],
  ['UNAUTHORIZED', 401, 'Unknown operator id'],
  ['INVALID_SESSION', 401, 'Session expired (12 h) or unknown'],
  ['FORBIDDEN', 403, 'Your IP is not on your allow-list'],
  ['NOT_FOUND', 404, 'Round, grant or game not found'],
  ['BAD_REQUEST', 400, 'Missing or invalid input (the message says which)'],
  ['LIMIT_EXCEEDED', 422, 'Bet outside your limits'],
  ['GAME_DISABLED', 423, 'Game not enabled for you'],
  ['PLAYER_BLOCKED', 423, 'Player blocked in the back office'],
  ['OPERATOR_SUSPENDED', 423, 'Your account is suspended'],
  ['RATE_LIMITED', 429, 'More than 50 requests a second (burst 200)'],
];

const json = (v: unknown) => JSON.stringify(v, null, 2);
const groups = API_GROUPS.map((g) => ({ g, eps: API_ENDPOINTS.filter((e) => e.group === g) }));

const php: Record<string, string> = {
  createSession: 'createSession($input)', listGames: 'listGames()', listPar: 'listPar()', getPar: 'getPar($gameId)', getRound: 'getRound($roundId)', playerRounds: 'playerRounds($playerId, $limit)',
  dailyReport: 'dailyReport($from, $to)', settlements: 'settlementsSince($after, $limit)', transactions: 'transactionsForDay($day)',
  sendReconciliation: 'sendReconciliation($day, $transactions)', getReconciliation: 'getReconciliation($day)', grantFreeRounds: 'grantFreeRounds($input)',
  listFreeRounds: 'listFreeRounds($filter)', cancelFreeRounds: 'cancelFreeRounds($grantId)', getWebhook: 'getWebhook()', setWebhook: 'setWebhook($url, $events)',
  testWebhook: 'testWebhook()', webhookDeliveries: 'webhookDeliveries($limit)', resendDelivery: 'resendDelivery($deliveryId)',
};
const ts: Record<string, string> = {
  settlements: 'settlements.since(after, limit) · settlements.stream(after)', transactions: 'transactions.forDay(day)', reconciliation: '',
};

const integration = `# Slotzi integration guide

Version ${VERSION}. Everything a casino needs to put Slotzi games live: credentials, the wallet,
launching games, free spins, webhooks, settlements and reconciliation.

## 1. Credentials

From the Slotzi back office (**Developers**) you get:

| | |
|---|---|
| Base URL | the RGS address, e.g. \`https://rgs.slotzi.io\` |
| Operator id | sent as \`X-Operator-Id\` on every call |
| Signing secret | signs every call both ways. **Server-side only**, never in a browser or app |
| IP allow-list | optional: only these addresses may call the API |

## 2. Signing

Every request, both ways, carries:

\`\`\`
X-Operator-Id: <operator id>
X-Timestamp:   <milliseconds since epoch>
X-Signature:   hex(HMAC_SHA256(secret, timestamp + "." + payload))
\`\`\`

\`payload\` is the JSON body for POST/PUT, and the path with its query (e.g. \`/v1/settlements?after=0\`)
for GET/DELETE. Timestamps more than 5 minutes off are refused. The SDKs do all of this for you.

**Money is always integer micros**: 1,000,000 = 1.00 of the currency (\`toMicros(1.5)\` = 1,500,000).

## 3. Your wallet (seamless)

The money stays with you. We call these on your server (POST, signed as above). Answer \`{ "balance": micros }\`
or \`{ "error": "INSUFFICIENT_FUNDS" }\`.

${WALLET_CALLS.map((w) => `### ${w.path}\n${w.summary}.\n\n\`\`\`json\n${json(w.body)}\n\`\`\`\n→ \`${JSON.stringify(w.response)}\``).join('\n\n')}

Rules: a \`txId\` must never move money twice (store it with a unique index and answer the same balance on a repeat);
answer a rollback of a bet you never saw with the balance. Wins carrying \`promo\` came from free spins.
Before go-live, run **Wallet check** in the back office: it calls each endpoint and reports what passes.

## 4. Launch a game

\`POST /v1/sessions\` → open \`launchUrl\` in an iframe or a new tab. The game's home button goes to your \`lobbyUrl\`.

## 5. Webhooks

Set a URL (\`PUT /v1/webhook\` or the back office) and we push events as they happen, signed like every call.
Answer 2xx; anything else is retried (10 s doubling to 1 h, 20 attempts). Each delivery has a unique \`id\`
(\`X-Slotzi-Delivery\`) so you can skip repeats.

| Event | When |
|---|---|
${WEBHOOK_EVENT_DOCS.map((e) => `| \`${e.name}\` | ${e.when} |`).join('\n')}

Body: \`{ "id": "wh_…", "event": "round.settled", "createdAt": 1797400001300, "data": { … } }\`

${WEBHOOK_EVENT_DOCS.map((e) => `<details><summary><code>${e.name}</code> data</summary>\n\n\`\`\`json\n${json(e.data)}\n\`\`\`\n</details>`).join('\n')}

## 6. Settlements and reconciliation

- **Live:** \`GET /v1/settlements?after=<cursor>\` returns every bet, win and refund after your cursor, in order.
  Keep \`next\`; nothing is missed or repeated. Feed it to your bonus engine or dashboards.
- **Daily:** \`GET /v1/transactions?day=\` for the whole day; send yours to \`POST /v1/reconciliation\` and we
  match line by line. We also reconcile every day ourselves and flag anything that doesn't add up.

## 7. Endpoints

${groups.map(({ g, eps }) => `### ${g}\n\n| | | |\n|---|---|---|\n${eps.map((e) => `| \`${e.method}\` | \`${e.path}\` | ${e.summary} |`).join('\n')}`).join('\n\n')}

Full detail with examples: \`openapi.json\` (import into Postman or Insomnia), or the Developers page.

## 8. Errors

Errors answer \`{ "error": CODE, "message": "…" }\`:

| Code | HTTP | Meaning |
|---|---|---|
${ERRORS.map(([c, h, m]) => `| \`${c}\` | ${h} | ${m} |`).join('\n')}
`;

const tsReadme = `# @slotzi/operator-sdk (TypeScript / JavaScript)

The Slotzi operator API for Node 18+, Deno, Bun and edge runtimes. No dependencies.

\`\`\`bash
npm install ./slotzi-operator-sdk      # this folder, or the package from your Slotzi contact
\`\`\`

\`\`\`ts
import { SlotziClient, toMicros } from '@slotzi/operator-sdk';

const slotzi = new SlotziClient({ baseUrl: process.env.SLOTZI_URL!, operatorId: process.env.SLOTZI_OPERATOR!, secret: process.env.SLOTZI_SECRET! });

const { launchUrl } = await slotzi.sessions.create({ playerId: '88123', gameId: 'thunder-wheel', currency: 'USDT' });
await slotzi.freeRounds.grant({ playerId: '88123', campaignId: 'welcome-dec', gameIds: ['thunder-wheel'], currency: 'USDT', bet: toMicros(1), count: 20, externalRef: 'crm-55120' });

let cursor = 0; // keep it in your database
for await (const s of slotzi.settlements.stream(cursor)) { /* s.type, s.amount, s.playerId */ cursor = s.seq; }
\`\`\`

## Methods

| Method | Call | |
|---|---|---|
${API_ENDPOINTS.map((e) => `| \`${ts[e.id] || e.sdk + '(…)'}\` | \`${e.method} ${e.path}\` | ${e.summary} |`).join('\n')}

Plus \`request(method, path, { query, body })\` for any call.

## Receiving from Slotzi

\`\`\`ts
import { verifyWebhook, verifyWalletRequest } from '@slotzi/operator-sdk';

const event = await verifyWebhook(secret, req.headers, rawBody);        // throws SlotziError('BAD_SIGNATURE') if forged or stale
const call = await verifyWalletRequest(secret, req.headers, rawBody);   // your seamless wallet endpoints
\`\`\`

Use the **raw** body text exactly as received. Full servers in \`examples/\`.

## Errors

Every failure throws \`SlotziError\` with \`code\` (e.g. \`INSUFFICIENT_FUNDS\`, \`NOT_FOUND\`, \`BAD_SIGNATURE\`) and \`status\`.

See \`INTEGRATION.md\` for the full guide.
`;

const phpReadme = `# Slotzi operator SDK (PHP)

The Slotzi operator API for PHP 7.4+ (curl and json extensions). One file, no dependencies.

\`\`\`php
require 'slotzi-sdk-php/src/SlotziClient.php';   // or: composer require slotzi/operator-sdk (path repository)

use Slotzi\\{SlotziClient, Slotzi};

$slotzi = new SlotziClient(getenv('SLOTZI_URL'), getenv('SLOTZI_OPERATOR'), getenv('SLOTZI_SECRET'));

$s = $slotzi->createSession(['playerId' => '88123', 'gameId' => 'thunder-wheel', 'currency' => 'USDT']);
$slotzi->grantFreeRounds(['playerId' => '88123', 'campaignId' => 'welcome-dec', 'gameIds' => ['thunder-wheel'],
    'currency' => 'USDT', 'bet' => Slotzi::toMicros(1), 'count' => 20, 'externalRef' => 'crm-55120']);

$page = $slotzi->settlementsSince($cursor);   // keep $page['next'] as your cursor
\`\`\`

## Methods

| Method | Call | |
|---|---|---|
${API_ENDPOINTS.map((e) => `| \`${php[e.id] ?? e.id + '()'}\` | \`${e.method} ${e.path}\` | ${e.summary} |`).join('\n')}

Plus \`request($method, $path, $query, $body)\` for any call.

## Receiving from Slotzi

\`\`\`php
$event = Slotzi::verifyWebhook($secret, getallheaders(), file_get_contents('php://input'));       // webhooks
$call  = Slotzi::verifyWalletRequest($secret, getallheaders(), file_get_contents('php://input')); // your wallet endpoints
\`\`\`

Both throw \`Slotzi\\SlotziError\` (\`getCodeName()\` = \`BAD_SIGNATURE\`) if forged or stale. Full endpoints in \`examples/\`.

## Errors

Every failure throws \`SlotziError\`: \`getCodeName()\` (e.g. \`INSUFFICIENT_FUNDS\`), \`getStatus()\` (HTTP).

See \`INTEGRATION.md\` for the full guide.
`;

writeFileSync(join(sdk, 'INTEGRATION.md'), integration);
writeFileSync(join(sdk, 'typescript/README.md'), tsReadme);
writeFileSync(join(sdk, 'php/README.md'), phpReadme);
writeFileSync(join(sdk, 'openapi.json'), json(openApi()));

// every text file of the pack, by path inside the zip
const files: Record<string, string> = {};
const walk = (dir: string, prefix: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) continue;
    if (statSync(p).isDirectory()) walk(p, prefix);
    else files[prefix + relative(dir.startsWith(join(sdk, 'typescript')) ? join(sdk, 'typescript') : join(sdk, 'php'), p).replaceAll('\\', '/')] = readFileSync(p, 'utf8');
  }
};
walk(join(sdk, 'typescript'), 'slotzi-sdk-typescript/');
walk(join(sdk, 'php'), 'slotzi-sdk-php/');
files['INTEGRATION.md'] = integration;
files['openapi.json'] = json(openApi());

const out = join(root, 'apps/web/public/dev');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'sdk-files.json'), JSON.stringify({ version: VERSION, builtAt: new Date().toISOString().slice(0, 10), files }));
console.log(`sdk pack ${VERSION}: ${Object.keys(files).length} files, ${(JSON.stringify(files).length / 1024).toFixed(0)} KB`);
