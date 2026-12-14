import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';
import { WHEEL_RISKS, WHEEL_SEGMENTS, WHEEL_TABLES, wheelInt, wheelRtp, wheelSegment } from '../src/wheel.js';

const WHEEL: GameEntry = {
  id: 'wheel', name: 'Wheel', studio: 'Slotmaker', mechanic: 'wheel', tags: ['originals'], grid: '—', volatility: 'variable',
  maxWinX: 49.5, rtpVariants: { '96': 0.99 }, url: 'games/wheel/', releasedAt: '2026-12-14', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(WHEEL);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'wheel', currency: 'USDT' });
  return { p, s: sessionId, store };
}

describe('wheel maths', () => {
  it('every layout has N segments and returns exactly 99%', () => {
    for (const risk of WHEEL_RISKS)
      for (const n of WHEEL_SEGMENTS) {
        expect(WHEEL_TABLES[risk][n]!.length).toBe(n);
        expect(wheelRtp(risk, n)).toBeCloseTo(0.99, 10);
      }
    expect(Math.max(...WHEEL_TABLES.high[50]!)).toBe(49.5);
  });
  it('segments are uniform and deterministic', async () => {
    const hist = new Array(10).fill(0);
    for (let i = 0; i < 5000; i++) hist[wheelSegment(await wheelInt('s', 'c', i), 10)]++;
    for (const h of hist) expect(Math.abs(h / 5000 - 0.1)).toBeLessThan(0.02);
    expect(wheelSegment(0, 50)).toBe(0);
    expect(wheelSegment(2 ** 32 - 1, 50)).toBe(49);
  });
});

describe('wheel spins', () => {
  it('settles each spin at once and matches the layout', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 40; i++) {
      const r = await p.wheelBet(s, { bet: 1 * MICRO, risk: 'medium', segments: 20 });
      expect(r.x).toBe(WHEEL_TABLES.medium[20]![r.segment]);
      bal += r.win - 1 * MICRO;
      expect(r.balance).toBe(bal);
    }
  });
  it('refuses layouts it does not offer', async () => {
    const { p, s } = await setup();
    await expect(p.wheelBet(s, { bet: 1 * MICRO, risk: 'low', segments: 25 })).rejects.toThrow();
    await expect(p.wheelBet(s, { bet: 1 * MICRO, risk: 'wild' as never, segments: 10 })).rejects.toThrow();
  });
  it('verifies a spin after the seed is revealed, through dispatch', async () => {
    const { p, s } = await setup();
    const r = (await dispatch(p, 'game', 'wheelBet', { session: s, bet: 2 * MICRO, risk: 'high', segments: 50 })) as { roundId: string; segment: number; x: number };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; bookId: number; wheelX: number; revealed: boolean };
    expect(v.ok).toBe(true);
    expect(v.revealed).toBe(true);
    expect(v.bookId).toBe(r.segment);
    expect(v.wheelX).toBe(r.x);
  });
});
