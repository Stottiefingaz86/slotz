import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { PLINKO_RISKS, PLINKO_TABLES, pathBucket, plinkoChance, plinkoPath, plinkoRtp } from '../src/plinko.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const PLINKO: GameEntry = {
  id: 'plinko', name: 'Plinko', studio: 'Slotmaker', mechanic: 'plinko', tags: ['originals'], grid: '—', volatility: 'variable',
  maxWinX: 1000, rtpVariants: { '96': 0.99 }, url: 'games/plinko/', releasedAt: '2026-12-14', status: 'live', description: 'test',
};

async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(PLINKO);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'plinko', currency: 'USDT' });
  return { p, s: sessionId, store };
}

describe('plinko maths', () => {
  it('every board returns between 98.5% and 99.00% (never above the advertised 99%), symmetric, peaking at the edges', () => {
    for (const risk of PLINKO_RISKS)
      for (let rows = 8; rows <= 16; rows++) {
        const t = PLINKO_TABLES[risk][rows];
        expect(t.length).toBe(rows + 1);
        expect([...t].reverse()).toEqual(t);
        expect(t[0]).toBe(Math.max(...t));
        const r = plinkoRtp(risk, rows);
        expect(r).toBeGreaterThan(0.985);
        expect(r).toBeLessThanOrEqual(0.99);
      }
    expect(PLINKO_TABLES.high[16][0]).toBe(1000);
    expect(plinkoChance(16, 0)).toBe(1 / 65536);
  });

  it('paths are 50/50 per row and land binomially', async () => {
    const rows = 12;
    const hist = new Array(rows + 1).fill(0);
    const N = 6000;
    for (let i = 0; i < N; i++) hist[pathBucket(await plinkoPath('server', 'client', i, rows), rows)]++;
    for (let k = 3; k <= 9; k++) expect(Math.abs(hist[k] / N - plinkoChance(rows, k))).toBeLessThan(0.02);
    expect(await plinkoPath('a', 'b', 3, 16)).toBe(await plinkoPath('a', 'b', 3, 16));
  });
});

describe('plinko bets', () => {
  it('settles each ball at once and matches the table', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 40; i++) {
      const r = await p.plinkoBet(s, { bet: 1 * MICRO, risk: 'high', rows: 10 });
      expect(r.x).toBe(PLINKO_TABLES.high[10][r.bucket]);
      expect(r.bucket).toBe(pathBucket(r.path, 10));
      bal += r.win - 1 * MICRO;
      expect(r.balance).toBe(bal);
    }
  });

  it('refuses boards it does not offer and bets it cannot cover', async () => {
    const { p, s } = await setup();
    await expect(p.plinkoBet(s, { bet: 1 * MICRO, risk: 'insane' as never, rows: 10 })).rejects.toThrow();
    await expect(p.plinkoBet(s, { bet: 1 * MICRO, risk: 'low', rows: 17 })).rejects.toThrow();
    await expect(p.plinkoBet(s, { bet: 5000 * MICRO, risk: 'low', rows: 8 })).rejects.toThrow();
  });

  it('verifies a ball after the seed is revealed, through dispatch', async () => {
    const { p, s, store } = await setup();
    const r = (await dispatch(p, 'game', 'plinkoBet', { session: s, bet: 2 * MICRO, risk: 'medium', rows: 16 })) as { roundId: string; bucket: number; x: number };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; bookId: number; plinkoX: number; revealed: boolean };
    expect(v.ok).toBe(true);
    expect(v.revealed).toBe(true);
    expect(v.bookId).toBe(r.bucket);
    expect(v.plinkoX).toBe(r.x);
    expect((await store.get('rounds', r.roundId))!.status).toBe('closed');
  });
});
