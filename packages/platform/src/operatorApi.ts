import { publicRound, type Platform } from './platform.js';
import { PlatformError, type Operator, type Round } from './types.js';

/** One signed request from an operator, already verified. */
export interface ApiRequest {
  method: string;
  /** path only, e.g. /v1/freerounds/fr_123 */
  path: string;
  query: URLSearchParams;
  /** parsed JSON body (POST / PUT) */
  body?: Record<string, any>;
}

/** Raised for a path no endpoint answers (distinct from a resource that isn't there). */
export const NO_ROUTE = 'no such endpoint';

const num = (q: URLSearchParams, k: string, d: number) => {
  const v = q.get(k);
  return v === null || v === '' ? d : Number(v);
};

/**
 * The operator API: every /v1 endpoint, after the server has checked the
 * signature. The back office's API console runs the same code, so what an
 * operator tries there is exactly what the live API does.
 */
export async function operatorApi(p: Platform, op: Operator, r: ApiRequest): Promise<unknown> {
  const { method, path, query: q } = r;
  const b = r.body ?? {};
  const actor = `operator:${op.id}`;
  let m: RegExpExecArray | null;

  // sessions and catalogue
  if (method === 'POST' && path === '/v1/sessions')
    return p.createSession({ operatorId: op.id, playerId: String(b.playerId ?? ''), gameId: String(b.gameId ?? ''), currency: String(b.currency ?? ''), mode: b.mode, country: b.country, lobbyUrl: b.lobbyUrl });
  if (method === 'GET' && path === '/v1/games') return { games: await p.catalogue(op.id) };

  // the maths: PAR sheets
  if (method === 'GET' && path === '/v1/par') return p.parSheets(op.id);
  if (method === 'GET' && (m = /^\/v1\/games\/([\w-]+)\/par$/.exec(path))) return p.parSheet(op.id, m[1]!);

  // rounds
  if (method === 'GET' && (m = /^\/v1\/rounds\/([\w-]+)$/.exec(path))) {
    const round = await p.round(m[1]!);
    if (round.operatorId !== op.id) throw new PlatformError('NOT_FOUND', 'round');
    return { round: { ...publicRound(round), playerId: round.playerId.split(':').slice(1).join(':'), resolution: round.resolution, freeRound: round.freeRound }, replayUrl: (await p.replaySession(round.id)).launchUrl, verify: await p.verify(round.id) };
  }
  if (method === 'GET' && (m = /^\/v1\/players\/([^/]+)\/rounds$/.exec(path))) {
    const rows = await p.rounds({ where: { playerId: `${op.id}:${decodeURIComponent(m[1]!)}` } as Partial<Round>, limit: Math.min(200, num(q, 'limit', 50)) });
    return { rounds: rows.map(publicRound) };
  }

  // reporting and settlements
  if (method === 'GET' && path === '/v1/reports/daily') {
    const rows = await p.dailyRows({ from: q.get('from') ?? '', to: q.get('to') ?? '', operatorId: op.id });
    return { rows: rows.map(({ players, ...row }) => ({ ...row, players: players.length })) };
  }
  if (method === 'GET' && path === '/v1/transactions') return p.operatorTxs(op.id, q.get('day') ?? '', num(q, 'offset', 0), num(q, 'limit', 1000));
  if (method === 'GET' && path === '/v1/settlements') return p.settlements(op.id, num(q, 'after', 0), num(q, 'limit', 500));

  // reconciliation
  if (method === 'POST' && path === '/v1/reconciliation') {
    const rec = await p.reconcileImport(op.id, String(b.day ?? ''), b.transactions ?? [], actor);
    return { status: rec.status, diffs: rec.diffs ?? [], totals: rec.totals, theirTotals: rec.operatorReport?.totals };
  }
  if (method === 'GET' && path === '/v1/reconciliation') {
    const rec = await p.recon(`${op.id}|${q.get('day') ?? ''}`);
    return { status: rec.status, totals: rec.totals, pending: rec.pending, unfinished: rec.unfinished, diffs: rec.diffs ?? [], runAt: rec.runAt };
  }

  // free spins
  if (method === 'POST' && path === '/v1/freerounds') return { grant: await p.grantFreeRounds(op.id, b as never, actor) };
  if (method === 'GET' && path === '/v1/freerounds') {
    const pid = q.get('playerId');
    return { grants: await p.freeRoundGrants({ operatorId: op.id, playerId: pid ? `${op.id}:${pid}` : undefined, campaignId: q.get('campaignId') ?? undefined, status: (q.get('status') ?? undefined) as never, limit: num(q, 'limit', 200) }) };
  }
  if (method === 'DELETE' && (m = /^\/v1\/freerounds\/([\w-]+)$/.exec(path))) return { grant: await p.cancelFreeRounds(m[1]!, actor, op.id) };

  // booster packs (the casino charges and credits the player in its own wallet)
  if (method === 'GET' && path === '/v1/packs') return { packs: await p.packShop(op.id, q.get('currency') ?? op.currencies[0]!) };
  if (method === 'POST' && (m = /^\/v1\/packs\/([\w-]+)\/open$/.exec(path))) {
    const r = await p.openPacks(op.id, String(b.playerId ?? ''), String(b.currency ?? ''), m[1]!, Number(b.qty ?? 1), { charge: false, actor });
    return { opens: r.opens };
  }
  if (method === 'POST' && (m = /^\/v1\/packs\/prizes\/([\w-]+)\/redeem$/.exec(path))) {
    const r = await p.redeemPack(op.id, String(b.playerId ?? ''), m[1]!);
    return { gameId: r.gameId, grant: r.grant };
  }
  if (method === 'POST' && (m = /^\/v1\/packs\/prizes\/([\w-]+)\/sell$/.exec(path))) {
    const r = await p.sellPack(op.id, String(b.playerId ?? ''), m[1]!);
    return { amount: r.amount };
  }

  // webhooks
  if (method === 'GET' && path === '/v1/webhook') return { webhook: (await p.operator(op.id)).webhook ?? null };
  if (method === 'PUT' && path === '/v1/webhook') return { webhook: await p.setWebhook(op.id, { url: b.url, events: b.events }, actor) };
  if (method === 'POST' && path === '/v1/webhook/test') {
    const h = await p.emit(op.id, 'test.ping', { message: 'Hello from Slotzi', at: Date.now() });
    if (!h) throw new PlatformError('BAD_REQUEST', 'set a webhook URL first');
    await p.deliverHooks({ force: true });
    return { delivery: await p.store.get('hooks', h.id) };
  }
  if (method === 'GET' && path === '/v1/webhook/deliveries') return { deliveries: await p.hookDeliveries(op.id, num(q, 'limit', 100)) };
  if (method === 'POST' && (m = /^\/v1\/webhook\/deliveries\/([\w-]+)\/resend$/.exec(path))) return { delivery: await p.resendHook(m[1]!, actor, op.id) };

  throw new PlatformError('NOT_FOUND', `${NO_ROUTE}: ${method} ${path}`);
}
