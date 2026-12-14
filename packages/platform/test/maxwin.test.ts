import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const game = (id: string, maxWinX: number): GameEntry => ({
  id, name: id, studio: 'Slotzi', mechanic: id, tags: ['originals'], grid: '—', volatility: 'variable',
  maxWinX, rtpVariants: { '96': 0.99 }, url: `games/${id}/`, releasedAt: '2026-12-14', status: 'live', description: 'test',
});

async function setup(gameId: string, maxWinX: number, maxWinUsd: number) {
  let t = 1_800_000_000_000;
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource(), now: () => t });
  await p.upsertGame(game(gameId, maxWinX));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  await p.updateOperator(HOUSE, { limits: { minBet: 0.1 * MICRO, maxBet: 100 * MICRO, maxWinX: 0, maxWin: maxWinUsd * MICRO } }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId, currency: 'USDT' });
  return { p, s: sessionId, store, tick: (ms: number) => (t += ms) };
}

describe('max win per round (operator amount cap)', () => {
  it('caps the multiplier by stake: smaller of game max, operator multiple and amount', async () => {
    const { p } = await setup('chicken', 3_300_000, 50_000);
    const op = await p.operator(HOUSE);
    const g = (await p.games()).find((x) => x.id === 'chicken')!;
    expect(await p.winCap(op, g, 10 * MICRO, 'USDT')).toBe(5000);
    expect(await p.winCap(op, g, 100 * MICRO, 'USDT')).toBe(500);
    expect(await p.winCap({ ...op, limits: { ...op.limits, maxWin: 0 } }, g, 100 * MICRO, 'USDT')).toBe(3_300_000);
    expect(await p.winCap({ ...op, limits: { ...op.limits, maxWinX: 200 } }, g, 10 * MICRO, 'USDT')).toBe(200);
  });

  it('chicken pays out automatically once the next lane would pass the cap', async () => {
    const { p, s, store } = await setup('chicken', 3_300_000, 50);
    await dispatch(p, 'game', 'chickenStart', { session: s, bet: 10 * MICRO, difficulty: 'easy' });
    const sess = (await store.get('sessions', s))!;
    sess.chicken!.cars = 0; // a clear road, so only the cap can end it
    await store.put('sessions', sess);
    let st = (await dispatch(p, 'game', 'chickenStep', { session: s })) as { status: string; lane: number; x: number; win?: number; capped?: boolean };
    while (st.status === 'open') st = (await dispatch(p, 'game', 'chickenStep', { session: s })) as typeof st;
    expect(st.status).toBe('cashed');
    expect(st.capped).toBe(true);
    expect(st.x).toBe(5);
    expect(st.win).toBe(50 * MICRO);
    expect(st.lane).toBeLessThan(24);
  });

  it('crash sets the auto cash-out at the cap', async () => {
    const { p, s } = await setup('crash', 1_000_000, 50);
    await p.crashNext(s);
    const r = (await p.crashBet(s, { bet: 10 * MICRO })) as { bet?: { auto: number } };
    expect(r.bet!.auto).toBe(5);
    await p.crashNext(s).catch(() => undefined);
  });

  it('crash keeps a lower auto target the player chose', async () => {
    const { p, s } = await setup('crash', 1_000_000, 50);
    await p.crashNext(s);
    const r = (await p.crashBet(s, { bet: 10 * MICRO, auto: 2 })) as { bet?: { auto: number } };
    expect(r.bet!.auto).toBe(2);
  });
});
