/**
 * The operator API, described once. The back office's Developers page, the
 * OpenAPI file and the SDK docs are all generated from this, and a test checks
 * that every endpoint here is answered by operatorApi().
 *
 * Money is always integer micros: 1_000_000 = 1.00 of the currency.
 */

export interface ApiParam {
  name: string;
  in: 'path' | 'query' | 'body';
  type: string;
  required?: boolean;
  desc: string;
}

export interface ApiEndpoint {
  id: string;
  group: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  summary: string;
  desc: string;
  params: ApiParam[];
  /** example JSON body */
  body?: Record<string, unknown>;
  /** example response */
  response: unknown;
  /** SDK method, as `client.<sdk>(…)` */
  sdk: string;
}

export const API_GROUPS = ['Sessions', 'PAR sheets', 'Rounds', 'Reports & settlements', 'Reconciliation', 'Free spins', 'Booster packs', 'Webhooks'] as const;

const round = {
  id: 'rnd_7f3a91c2b04e', gameId: 'thunder-wheel', mode: 'base', playMode: 'real', currency: 'USDT', bet: 1_000_000, stake: 1_000_000, win: 12_500_000, payoutX: 12.5,
  bookId: 48211, serverSeedHash: '9c1e…a07b', clientSeed: 'b3f19e0a', nonce: 214, ticket: 7712093, status: 'closed', createdAt: 1797400000000,
};

export const API_ENDPOINTS: ApiEndpoint[] = [
  {
    id: 'createSession', group: 'Sessions', method: 'POST', path: '/v1/sessions', sdk: 'sessions.create',
    summary: 'Launch a game for a player',
    desc: 'Creates a 12-hour game session and returns the URL to open (in an iframe or a new tab). Use mode "fun" for play money.',
    params: [
      { name: 'playerId', in: 'body', type: 'string', required: true, desc: 'Your own id for the player' },
      { name: 'gameId', in: 'body', type: 'string', required: true, desc: 'From GET /v1/games' },
      { name: 'currency', in: 'body', type: 'string', required: true, desc: 'One of your enabled currencies, e.g. USDT' },
      { name: 'mode', in: 'body', type: '"real" | "fun"', desc: 'Default real' },
      { name: 'lobbyUrl', in: 'body', type: 'string', desc: 'Where the game’s home button goes' },
      { name: 'country', in: 'body', type: 'string', desc: 'ISO country code, for reporting' },
    ],
    body: { playerId: '88123', gameId: 'thunder-wheel', currency: 'USDT', mode: 'real', lobbyUrl: 'https://casino.example/lobby' },
    response: { sessionId: 'ses_4be1…', launchUrl: 'https://rgs.example.com/games/thunder-wheel/?session=ses_4be1…', expiresAt: 1797443200000 },
  },
  {
    id: 'listGames', group: 'Sessions', method: 'GET', path: '/v1/games', sdk: 'games.list',
    summary: 'List your games',
    desc: 'Every game enabled for you, with your RTP variant, max win, art and whether bonus buy is on.',
    params: [],
    response: { games: [{ id: 'thunder-wheel', name: 'Power Monger', mechanic: 'wheelRespin', rtp: 0.96, maxWinX: 5000, volatility: 'very high', bonusBuy: true, thumb: 'art/thunder-wheel/thumb.jpg' }] },
  },
  {
    id: 'listPar', group: 'PAR sheets', method: 'GET', path: '/v1/par', sdk: 'par.list',
    summary: 'The maths for all your games',
    desc: 'One line per game and mode: declared and exact RTP, hit rate, volatility, and the simulation that proves it. The same numbers as the back office’s PAR library.',
    params: [],
    response: { generatedAt: '2026-12-15T20:20:26.174Z', games: [{ id: 'thunder-wheel', name: 'Power Monger', kind: 'slot', maxWinX: 5000, modes: [{"mode": "base", "declaredRtp": 0.9599999999287158, "rtp": 0.96, "hitRate": 0.2886, "volatility": "very high", "simulated": 4000000, "pass": true}, {"mode": "bonusBuy", "declaredRtp": 0.9620000000323575, "rtp": 0.962, "hitRate": 1.0, "volatility": "medium", "simulated": 1000000, "pass": true}] }] },
  },
  {
    id: 'getPar', group: 'PAR sheets', method: 'GET', path: '/v1/games/{gameId}/par', sdk: 'par.get',
    summary: 'One game’s PAR sheet',
    desc: 'The full sheet, mode by mode: exact RTP from the tables the round server pays from, hit rate, max win and its odds, volatility, the win distribution, feature frequencies, the book integrity check and a 1 to 4 million round simulation through the live random functions. The Excel version downloads from the back office.',
    params: [{ name: 'gameId', in: 'path', type: 'string', required: true, desc: 'From GET /v1/games, e.g. thunder-wheel' }],
    response: { par: { id: 'thunder-wheel', name: 'Power Monger', kind: 'slot', maxWinX: 5000, modes: [{"mode": "base", "declaredRtp": 0.96, "exact": {"rtp": 0.96, "hitRate": 0.2886, "maxOdds": 102841.4157}, "volatility": "very high", "integrity": {"books": 400000, "mismatched": 0}, "mc": {"rounds": 4000000, "rtp": 0.9451, "pass": true}}, '…'] } },
  },
  {
    id: 'getRound', group: 'Rounds', method: 'GET', path: '/v1/rounds/{roundId}', sdk: 'rounds.get',
    summary: 'One round, with replay and fairness check',
    desc: 'The round as settled, a link that replays it exactly as the player saw it, and the provably fair check.',
    params: [{ name: 'roundId', in: 'path', type: 'string', required: true, desc: 'e.g. rnd_7f3a91c2b04e' }],
    response: { round: { ...round, playerId: '88123' }, replayUrl: 'https://rgs.example.com/games/thunder-wheel/?session=ses_replay…', verify: { ok: true, ticket: 7712093, bookId: 48211, revealed: false } },
  },
  {
    id: 'playerRounds', group: 'Rounds', method: 'GET', path: '/v1/players/{playerId}/rounds', sdk: 'rounds.forPlayer',
    summary: 'A player’s recent rounds',
    desc: 'Newest first, for support screens and player history.',
    params: [
      { name: 'playerId', in: 'path', type: 'string', required: true, desc: 'Your id for the player' },
      { name: 'limit', in: 'query', type: 'number', desc: 'Up to 200, default 50' },
    ],
    response: { rounds: [round] },
  },
  {
    id: 'dailyReport', group: 'Reports & settlements', method: 'GET', path: '/v1/reports/daily', sdk: 'reports.daily',
    summary: 'Daily totals per game and currency',
    desc: 'Turnover, wins, rounds, players, features and big wins per day, game and currency. For your own dashboards and invoicing.',
    params: [
      { name: 'from', in: 'query', type: 'YYYY-MM-DD', required: true, desc: 'First day' },
      { name: 'to', in: 'query', type: 'YYYY-MM-DD', required: true, desc: 'Last day' },
    ],
    response: { rows: [{ day: '2026-12-15', operatorId: 'northstar', gameId: 'thunder-wheel', currency: 'USDT', rounds: 18_204, stake: 21_480_000_000, win: 20_570_000_000, expected: 20_620_000_000, features: 61, bonusBuys: 212, players: 744, bigWins: 9 }] },
  },
  {
    id: 'settlements', group: 'Reports & settlements', method: 'GET', path: '/v1/settlements', sdk: 'settlements.since',
    summary: 'Live feed of every money movement',
    desc: 'Every bet, win and refund (and each change of its state) in order, after a cursor. Store `next` and ask again: nothing is ever missed or repeated. Ideal for a bonus engine or a real-time dashboard.',
    params: [
      { name: 'after', in: 'query', type: 'number', desc: 'The `next` from your last call (0 to start)' },
      { name: 'limit', in: 'query', type: 'number', desc: 'Up to 2,000, default 500' },
    ],
    response: { settlements: [{ seq: 90412, at: 1797400001200, txId: 'rnd_7f3a91c2b04e:win', roundId: 'rnd_7f3a91c2b04e', playerId: '88123', type: 'win', amount: 12_500_000, currency: 'USDT', status: 'ok', balanceAfter: 151_400_000 }], next: 90412, more: false },
  },
  {
    id: 'transactions', group: 'Reports & settlements', method: 'GET', path: '/v1/transactions', sdk: 'transactions.forDay',
    summary: 'All transactions of one day',
    desc: 'Our ledger for a day (UTC), paged, as the basis for reconciling on your side.',
    params: [
      { name: 'day', in: 'query', type: 'YYYY-MM-DD', required: true, desc: 'UTC day' },
      { name: 'offset', in: 'query', type: 'number', desc: 'From the previous page’s `next`' },
      { name: 'limit', in: 'query', type: 'number', desc: 'Up to 5,000, default 1,000' },
    ],
    response: { day: '2026-12-15', offset: 0, next: null, transactions: [{ txId: 'rnd_7f3a91c2b04e:bet', roundId: 'rnd_7f3a91c2b04e', playerId: '88123', type: 'bet', amount: 1_000_000, currency: 'USDT', status: 'ok', createdAt: 1797400000100 }] },
  },
  {
    id: 'sendReconciliation', group: 'Reconciliation', method: 'POST', path: '/v1/reconciliation', sdk: 'reconciliation.send',
    summary: 'Match your report against ours',
    desc: 'Send your transactions for a day; we match them line by line and return every difference.',
    params: [
      { name: 'day', in: 'body', type: 'YYYY-MM-DD', required: true, desc: 'UTC day' },
      { name: 'transactions', in: 'body', type: '{ txId, type, amount, currency }[]', required: true, desc: 'Your booked transactions (amount in micros)' },
    ],
    body: { day: '2026-12-15', transactions: [{ txId: 'rnd_7f3a91c2b04e:bet', type: 'bet', amount: 1_000_000, currency: 'USDT' }] },
    response: { status: 'mismatch', diffs: [{ txId: 'rnd_7f3a91c2b04e:win', problem: 'missingAtOperator', ours: 12_500_000 }], totals: {}, theirTotals: {} },
  },
  {
    id: 'getReconciliation', group: 'Reconciliation', method: 'GET', path: '/v1/reconciliation', sdk: 'reconciliation.get',
    summary: 'The reconciliation of a day',
    desc: 'Our totals, pending payments, unfinished rounds and the differences from your last report.',
    params: [{ name: 'day', in: 'query', type: 'YYYY-MM-DD', required: true, desc: 'UTC day' }],
    response: { status: 'matched', totals: { USDT: { bets: 18_204, bet: 21_480_000_000, wins: 5_210, win: 20_570_000_000, rollbacks: 0, rollback: 0, net: 910_000_000 } }, pending: 0, unfinished: 0, diffs: [], runAt: 1797400800000 },
  },
  {
    id: 'grantFreeRounds', group: 'Free spins', method: 'POST', path: '/v1/freerounds', sdk: 'freeRounds.grant',
    summary: 'Give a player free spins',
    desc: 'The player sees them the next time they open one of the games. Each spin costs nothing; wins are paid through your wallet carrying `promo: { grantId, campaignId }` so your bonus rules apply. Send `externalRef` and a retried request returns the same grant instead of doubling it.',
    params: [
      { name: 'playerId', in: 'body', type: 'string', required: true, desc: 'Your id for the player' },
      { name: 'campaignId', in: 'body', type: 'string', required: true, desc: 'Groups grants in reports, e.g. welcome-dec' },
      { name: 'gameIds', in: 'body', type: 'string[]', required: true, desc: 'Slots the spins can be played on' },
      { name: 'currency', in: 'body', type: 'string', required: true, desc: 'The player’s currency' },
      { name: 'bet', in: 'body', type: 'micros', required: true, desc: 'Bet per spin' },
      { name: 'count', in: 'body', type: 'number', required: true, desc: '1 to 1,000 spins' },
      { name: 'expiresInDays', in: 'body', type: 'number', desc: 'Default 7 (or expiresAt, ms epoch)' },
      { name: 'externalRef', in: 'body', type: 'string', desc: 'Your reference: makes the call safe to retry' },
      { name: 'mode', in: 'body', type: 'string', desc: 'A free bonus round instead of spins: the bonus to play (e.g. bonusBuy, motherLode), one game, count 1' },
    ],
    body: { playerId: '88123', campaignId: 'welcome-dec', gameIds: ['thunder-wheel', 'lantern-lode'], currency: 'USDT', bet: 1_000_000, count: 20, expiresInDays: 7, externalRef: 'crm-55120' },
    response: { grant: { id: 'fr_1c9e04a7b2', operatorId: 'northstar', playerId: 'northstar:88123', campaignId: 'welcome-dec', gameIds: ['thunder-wheel', 'lantern-lode'], currency: 'USDT', bet: 1_000_000, total: 20, used: 0, won: 0, expiresAt: 1798004800000, status: 'active', createdAt: 1797400000000, createdBy: 'operator:northstar', externalRef: 'crm-55120' } },
  },
  {
    id: 'listFreeRounds', group: 'Free spins', method: 'GET', path: '/v1/freerounds', sdk: 'freeRounds.list',
    summary: 'List free-spin grants',
    desc: 'With spins used and won so far. Filter by player, campaign or status.',
    params: [
      { name: 'playerId', in: 'query', type: 'string', desc: 'Your id for the player' },
      { name: 'campaignId', in: 'query', type: 'string', desc: '' },
      { name: 'status', in: 'query', type: '"active" | "used" | "expired" | "cancelled"', desc: '' },
    ],
    response: { grants: [{ id: 'fr_1c9e04a7b2', campaignId: 'welcome-dec', total: 20, used: 6, won: 8_400_000, status: 'active' }] },
  },
  {
    id: 'cancelFreeRounds', group: 'Free spins', method: 'DELETE', path: '/v1/freerounds/{grantId}', sdk: 'freeRounds.cancel',
    summary: 'Cancel a grant',
    desc: 'Spins not yet played are withdrawn; spins already played stay settled.',
    params: [{ name: 'grantId', in: 'path', type: 'string', required: true, desc: 'e.g. fr_1c9e04a7b2' }],
    response: { grant: { id: 'fr_1c9e04a7b2', status: 'cancelled', used: 6, total: 20 } },
  },
  {
    id: 'listPacks', group: 'Booster packs', method: 'GET', path: '/v1/packs', sdk: 'packs.list',
    summary: 'Packs on sale',
    desc: 'Each pack with its price, RTP and every prize: what it is, its chance, tier (1 is the rarest) and average value. Show these in your shop.',
    params: [{ name: 'currency', in: 'query', type: 'string', required: true, desc: 'Prices and values in this currency' }],
    response: { packs: [{ id: 'power-monger', name: 'Power Monger', label: 'FREE SPINS PACK', price: 20_000_000, currency: 'USDT', rtp: 0.95, art: 'packs/power-monger.jpg', prizes: [{ id: 'p9', title: 'Surge Bonus at $0.50: Power Monger', tier: 1, chance: 0.0097, value: 481_000_000 }] }] },
  },
  {
    id: 'openPack', group: 'Booster packs', method: 'POST', path: '/v1/packs/{packId}/open', sdk: 'packs.open',
    summary: 'Open packs for a player',
    desc: 'You charge the player for the packs in your own wallet first, then call this. Each pack is opened provably fair: the prize is the one at fairInt(total weight, serverSeed, clientSeed, nonce), and the server seed is returned so the player can check it. Prizes wait in the player’s inventory until redeemed or sold.',
    params: [
      { name: 'packId', in: 'path', type: 'string', required: true, desc: 'e.g. power-monger' },
      { name: 'playerId', in: 'body', type: 'string', required: true, desc: 'Your id for the player' },
      { name: 'currency', in: 'body', type: 'string', required: true, desc: 'The player’s currency' },
      { name: 'qty', in: 'body', type: 'number', desc: '1 to 10 packs, default 1' },
    ],
    body: { playerId: '88123', currency: 'USDT', qty: 1 },
    response: { opens: [{ id: 'po_4b81c0e9a2', packId: 'power-monger', packName: 'Power Monger', title: 'Bonus Buy at $1.00: Power Monger', tier: 2, chance: 0.0631, gameId: 'thunder-wheel', prize: { id: 'p6', gameId: 'thunder-wheel', kind: 'bonus', mode: 'bonusBuy', count: 1, bet: 1_000_000, weight: 6310 }, currency: 'USDT', price: 0, value: 28_860_000, sellValue: 23_088_000, status: 'unclaimed', serverSeed: '5e0c…91fa', serverSeedHash: '0b7d…44c2', clientSeed: '9a1f02c4', nonce: 1, ticket: 63210, createdAt: 1797400000000 }] },
  },
  {
    id: 'redeemPackPrize', group: 'Booster packs', method: 'POST', path: '/v1/packs/prizes/{openId}/redeem', sdk: 'packs.redeem',
    summary: 'Redeem a prize',
    desc: 'Turns the prize into free spins, or a free bonus round, on its game (a free-spin grant with campaignId pack-<packId>). Launch the game and it opens with the bonus on.',
    params: [
      { name: 'openId', in: 'path', type: 'string', required: true, desc: 'e.g. po_4b81c0e9a2' },
      { name: 'playerId', in: 'body', type: 'string', required: true, desc: 'Your id for the player' },
    ],
    body: { playerId: '88123' },
    response: { gameId: 'thunder-wheel', grant: { id: 'fr_77a0c1d2e3', campaignId: 'pack-power-monger', gameIds: ['thunder-wheel'], mode: 'bonusBuy', bet: 1_000_000, total: 1, used: 0, status: 'active' } },
  },
  {
    id: 'sellPackPrize', group: 'Booster packs', method: 'POST', path: '/v1/packs/prizes/{openId}/sell', sdk: 'packs.sell',
    summary: 'Sell a prize back',
    desc: 'Marks the prize sold and returns its sell-back amount. Credit that to the player in your wallet.',
    params: [
      { name: 'openId', in: 'path', type: 'string', required: true, desc: 'e.g. po_4b81c0e9a2' },
      { name: 'playerId', in: 'body', type: 'string', required: true, desc: 'Your id for the player' },
    ],
    body: { playerId: '88123' },
    response: { amount: 23_088_000 },
  },
  {
    id: 'getWebhook', group: 'Webhooks', method: 'GET', path: '/v1/webhook', sdk: 'webhook.get',
    summary: 'Your webhook settings',
    desc: 'The URL we push events to, and which events.',
    params: [],
    response: { webhook: { url: 'https://casino.example/hooks/raw', events: ['round.settled', 'freerounds.used'] } },
  },
  {
    id: 'setWebhook', group: 'Webhooks', method: 'PUT', path: '/v1/webhook', sdk: 'webhook.set',
    summary: 'Set your webhook',
    desc: 'Where to push events, and which ("*" for all). An empty url turns webhooks off.',
    params: [
      { name: 'url', in: 'body', type: 'string', required: true, desc: 'https URL that answers 2xx' },
      { name: 'events', in: 'body', type: 'string[]', desc: 'Event names, or ["*"]' },
    ],
    body: { url: 'https://casino.example/hooks/raw', events: ['round.settled', 'freerounds.used', 'freerounds.completed'] },
    response: { webhook: { url: 'https://casino.example/hooks/raw', events: ['round.settled', 'freerounds.used', 'freerounds.completed'] } },
  },
  {
    id: 'testWebhook', group: 'Webhooks', method: 'POST', path: '/v1/webhook/test', sdk: 'webhook.test',
    summary: 'Send a test event',
    desc: 'Delivers a signed `test.ping` right away and returns how it went.',
    params: [],
    body: {},
    response: { delivery: { id: 'wh_51a0c39e7d42', event: 'test.ping', status: 'delivered', attempts: 1, responseStatus: 200 } },
  },
  {
    id: 'webhookDeliveries', group: 'Webhooks', method: 'GET', path: '/v1/webhook/deliveries', sdk: 'webhook.deliveries',
    summary: 'Recent deliveries',
    desc: 'Each event we sent you, its status, attempts and your server’s answer.',
    params: [{ name: 'limit', in: 'query', type: 'number', desc: 'Up to 500, default 100' }],
    response: { deliveries: [{ id: 'wh_51a0c39e7d42', event: 'round.settled', status: 'delivered', attempts: 1, responseStatus: 200, createdAt: 1797400001300 }] },
  },
  {
    id: 'resendDelivery', group: 'Webhooks', method: 'POST', path: '/v1/webhook/deliveries/{deliveryId}/resend', sdk: 'webhook.resend',
    summary: 'Send a delivery again',
    desc: 'Queues it again (same id, so your handler can ignore it if it already has it).',
    params: [{ name: 'deliveryId', in: 'path', type: 'string', required: true, desc: 'e.g. wh_51a0c39e7d42' }],
    body: {},
    response: { delivery: { id: 'wh_51a0c39e7d42', status: 'pending' } },
  },
];

export interface WebhookEventDoc {
  name: string;
  when: string;
  data: Record<string, unknown>;
}

const rd = { roundId: 'rnd_7f3a91c2b04e', playerId: '88123', gameId: 'thunder-wheel', currency: 'USDT' };
const fr = { grantId: 'fr_1c9e04a7b2', campaignId: 'welcome-dec', externalRef: 'crm-55120', playerId: '88123', currency: 'USDT' };

export const WEBHOOK_EVENT_DOCS: WebhookEventDoc[] = [
  { name: 'round.settled', when: 'A real-money round is fully paid', data: { ...rd, mode: 'base', bet: 1_000_000, stake: 1_000_000, win: 12_500_000, payoutX: 12.5, closedAt: 1797400001200 } },
  { name: 'win.big', when: 'A settled round paid at least the big-win multiple', data: { ...rd, mode: 'base', bet: 1_000_000, stake: 1_000_000, win: 250_000_000, payoutX: 250, closedAt: 1797400001200 } },
  { name: 'round.resolved', when: 'An unfinished round was completed or voided by recovery or an admin', data: { ...rd, action: 'voided', by: 'system:recovery', reason: 'left unfinished for over 1440 min', stake: 2_000_000, win: 0, status: 'voided' } },
  { name: 'freerounds.granted', when: 'Free spins were given (by you or our back office)', data: { ...fr, gameIds: ['thunder-wheel'], bet: 1_000_000, total: 20, expiresAt: 1798004800000 } },
  { name: 'freerounds.used', when: 'One free spin was played', data: { ...fr, gameId: 'thunder-wheel', roundId: 'rnd_7f3a91c2b04e', win: 2_400_000, won: 8_400_000, used: 6, total: 20, remaining: 14 } },
  { name: 'freerounds.completed', when: 'The last spin of a grant was played', data: { ...fr, gameId: 'thunder-wheel', roundId: 'rnd_90bd…', win: 0, won: 31_200_000, used: 20, total: 20, remaining: 0 } },
  { name: 'freerounds.expired', when: 'A grant expired with spins unplayed', data: { ...fr, used: 4, total: 20, won: 3_100_000 } },
  { name: 'freerounds.cancelled', when: 'A grant was cancelled', data: { ...fr, used: 6, total: 20, won: 8_400_000 } },
  { name: 'payment.review', when: 'A win or refund still isn’t confirmed by your wallet after many attempts (we keep retrying)', data: { txId: 'rnd_7f3a91c2b04e:win', roundId: 'rnd_7f3a91c2b04e', playerId: '88123', type: 'win', amount: 12_500_000, currency: 'USDT', attempts: 12, lastError: 'WALLET_ERROR: HTTP 503' } },
];

export interface WalletCallDoc {
  path: string;
  summary: string;
  body: Record<string, unknown>;
  response: Record<string, unknown>;
}

/** What an operator on the seamless wallet implements: we call these, signed. */
export const WALLET_CALLS: WalletCallDoc[] = [
  { path: '/balance', summary: 'The player’s balance', body: { playerId: '88123', currency: 'USDT' }, response: { balance: 150_400_000 } },
  { path: '/debit', summary: 'Take a stake. Never retried: on a timeout we send a rollback instead', body: { txId: 'rnd_7f3a91c2b04e:bet', roundId: 'rnd_7f3a91c2b04e', gameId: 'thunder-wheel', sessionId: 'ses_4be1…', playerId: '88123', currency: 'USDT', amount: 1_000_000, type: 'bet' }, response: { balance: 149_400_000 } },
  { path: '/credit', summary: 'Pay a win. Retried until you answer; the same txId must not pay twice', body: { txId: 'rnd_7f3a91c2b04e:win', roundId: 'rnd_7f3a91c2b04e', gameId: 'thunder-wheel', sessionId: 'ses_4be1…', playerId: '88123', currency: 'USDT', amount: 12_500_000, type: 'win', promo: { grantId: 'fr_1c9e04a7b2', campaignId: 'welcome-dec' } }, response: { balance: 161_900_000 } },
  { path: '/rollback', summary: 'Refund a stake (refTxId = the bet). Answer with the balance even if you never saw that bet', body: { txId: 'rnd_7f3a91c2b04e:bet:rb', roundId: 'rnd_7f3a91c2b04e', gameId: 'thunder-wheel', sessionId: 'ses_4be1…', playerId: '88123', currency: 'USDT', amount: 1_000_000, type: 'rollback', refTxId: 'rnd_7f3a91c2b04e:bet' }, response: { balance: 150_400_000 } },
];

/** OpenAPI 3.1 for import into Postman, Insomnia or code generators. */
export function openApi(serverUrl = 'https://rgs.example.com') {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const e of API_ENDPOINTS) {
    const op: Record<string, unknown> = {
      operationId: e.id,
      tags: [e.group],
      summary: e.summary,
      description: e.desc,
      parameters: e.params.filter((p) => p.in !== 'body').map((p) => ({ name: p.name, in: p.in, required: !!p.required || p.in === 'path', description: p.desc, schema: { type: p.type === 'number' ? 'number' : 'string' } })),
      responses: { '200': { description: 'OK', content: { 'application/json': { example: e.response } } }, '4XX': { description: '{ error: CODE, message }' } },
      security: [{ operatorId: [], timestamp: [], signature: [] }],
    };
    if (e.body) {
      const props: Record<string, unknown> = {};
      for (const p of e.params.filter((x) => x.in === 'body')) props[p.name] = { description: `${p.type}. ${p.desc}` };
      op.requestBody = { required: true, content: { 'application/json': { schema: { type: 'object', properties: props, required: e.params.filter((x) => x.in === 'body' && x.required).map((x) => x.name) }, example: e.body } } };
    }
    (paths[e.path] ??= {})[e.method.toLowerCase()] = op;
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Raw Studio Operator API', version: '1.0.0', description: 'Signed with HMAC-SHA256: X-Signature = hex(HMAC_SHA256(secret, X-Timestamp + "." + payload)), where payload is the JSON body, or the path and query for GET and DELETE. Money is integer micros (1,000,000 = 1.00).' },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: {
        operatorId: { type: 'apiKey', in: 'header', name: 'X-Operator-Id' },
        timestamp: { type: 'apiKey', in: 'header', name: 'X-Timestamp' },
        signature: { type: 'apiKey', in: 'header', name: 'X-Signature' },
      },
    },
    paths,
  };
}
