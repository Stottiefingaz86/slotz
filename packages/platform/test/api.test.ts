import { describe, expect, it } from 'vitest';
import { API_ENDPOINTS, openApi } from '../src/apiSpec.js';
import { DemoBookSource } from '../src/books.js';
import { hmacHex } from '../src/crypto.js';
import { HOUSE } from '../src/dispatch.js';
import { NO_ROUTE, operatorApi } from '../src/operatorApi.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT: GameEntry = {
  id: 'g1', name: 'Test Slot', studio: 'Slotzi', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 1000,
  rtpVariants: { '96': 0.96 }, url: 'games/g1/', releasedAt: '2026-12-01', status: 'live', description: 'test',
};

async function setup(fetchImpl?: typeof fetch) {
  const clock = { t: Date.parse('2026-12-16T10:00:00Z') };
  const b = new DemoBookSource();
  b.add('g1', '96', { base: { cost: 1, rtp: 2, books: [{ id: 2, payout: 2, tags: ['win'], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b, now: () => clock.t, fetch: fetchImpl });
  await p.upsertGame(SLOT);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
  return { p, clock, op: await p.operator(HOUSE) };
}

describe('operator API', () => {
  it('answers every endpoint in the spec (and only those)', async () => {
    const { p, op } = await setup();
    for (const e of API_ENDPOINTS) {
      const path = e.path.replace('{gameId}', 'g1').replace('{roundId}', 'rnd_x').replace('{playerId}', '88123').replace('{grantId}', 'fr_x').replace('{deliveryId}', 'wh_x').replace('{packId}', 'power-monger').replace('{openId}', 'po_x');
      try {
        await operatorApi(p, op, { method: e.method, path, query: new URLSearchParams('day=2026-12-16&from=2026-12-16&to=2026-12-16'), body: e.body ?? {} });
      } catch (err) {
        // a missing record or bad input is fine here; an unrouted path is not
        expect(String((err as Error).message), `${e.method} ${e.path}`).not.toContain(NO_ROUTE);
      }
    }
    await expect(operatorApi(p, op, { method: 'GET', path: '/v1/nope', query: new URLSearchParams() })).rejects.toThrow(NO_ROUTE);
    expect(Object.keys(openApi().paths).length).toBeGreaterThanOrEqual(14);
  });

  it('streams settlements after a cursor without gaps or repeats', async () => {
    const { p, op } = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'g1', currency: 'USDT' });
    for (let i = 0; i < 5; i++) await p.play(sessionId, { mode: 'base', bet: MICRO });
    const a = (await operatorApi(p, op, { method: 'GET', path: '/v1/settlements', query: new URLSearchParams('after=0&limit=4') })) as { settlements: { seq: number; playerId: string }[]; next: number; more: boolean };
    expect(a.settlements).toHaveLength(4);
    expect(a.more).toBe(true);
    expect(a.settlements[0]!.playerId).toBe('ann');
    const b = (await operatorApi(p, op, { method: 'GET', path: '/v1/settlements', query: new URLSearchParams(`after=${a.next}`) })) as { settlements: { seq: number }[] };
    expect(b.settlements).toHaveLength(6); // 5 bets + 5 wins = 10
    expect(new Set([...a.settlements, ...b.settlements].map((x) => x.seq)).size).toBe(10);
  });
});

describe('webhooks', () => {
  it('pushes signed events, retries with back-off and records every delivery', async () => {
    const got: { event: string; body: string; ts: string; sig: string }[] = [];
    let up = false;
    const fetchStub = (async (_url: string, init: RequestInit) => {
      const h = init.headers as Record<string, string>;
      if (!up) return new Response('down', { status: 503 });
      got.push({ event: h['x-slotzi-event']!, body: String(init.body), ts: h['x-timestamp']!, sig: h['x-signature']! });
      return new Response('ok', { status: 200 });
    }) as unknown as typeof fetch;
    const { p, clock, op } = await setup(fetchStub);
    await operatorApi(p, op, { method: 'PUT', path: '/v1/webhook', query: new URLSearchParams(), body: { url: 'https://casino.example/hooks', events: ['round.settled', 'freerounds.used'] } });
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bo', gameId: 'g1', currency: 'USDT' });
    await p.play(sessionId, { mode: 'base', bet: MICRO });
    await new Promise((r) => setTimeout(r, 0)); // the round event is queued asynchronously
    expect((await p.deliverHooks()).delivered).toBe(0); // their server is down
    const [d] = await p.hookDeliveries(HOUSE);
    expect(d).toMatchObject({ event: 'round.settled', status: 'pending', attempts: 1, responseStatus: 503 });
    up = true;
    expect((await p.deliverHooks()).due).toBe(0); // backing off
    clock.t += 11_000;
    expect((await p.deliverHooks()).delivered).toBe(1);
    const e = got[0]!;
    expect(e.event).toBe('round.settled');
    expect(e.sig).toBe(await hmacHex(op.secret, `${e.ts}.${e.body}`));
    expect(JSON.parse(e.body).data).toMatchObject({ playerId: 'bo', gameId: 'g1', win: 2 * MICRO });
    // free spins events, filtered by subscription (granted is not subscribed)
    const g = await p.grantFreeRounds(HOUSE, { playerId: 'bo', campaignId: 'c1', gameIds: ['g1'], currency: 'USDT', bet: MICRO, count: 1 }, 'crm');
    await p.play(sessionId, { mode: 'base', bet: MICRO, freeRoundId: g.id });
    await new Promise((r) => setTimeout(r, 0));
    await p.deliverHooks();
    expect(got.map((x) => x.event)).toEqual(['round.settled', 'freerounds.used', 'round.settled']);
    // a test ping goes out at once
    const t = (await operatorApi(p, op, { method: 'POST', path: '/v1/webhook/test', query: new URLSearchParams(), body: {} })) as { delivery: { status: string } };
    expect(t.delivery.status).toBe('delivered');
  });
});
