import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import {
  SCRATCH_HIT, SCRATCH_LOSERS, SCRATCH_PRIZES, SCRATCH_RTP, SCRATCH_SERIES, SCRATCH_SERIES_SIZE, SCRATCH_SPOTS,
  numberCaption, scratchCard, scratchPay, scratchWinAt,
} from '../src/scratch.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const CARD: GameEntry = {
  id: 'emerald-fortune', name: 'Emerald Fortune', studio: 'Slotzi', mechanic: 'scratch', tags: ['scratch'], grid: '—', volatility: 'medium',
  maxWinX: 10000, rtpVariants: { '92': 0.92 }, url: 'games/emerald-fortune/', releasedAt: '2026-12-15', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(CARD);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: CARD.id, currency: 'USDT' });
  return { p, s: sessionId };
}

describe('scratch series', () => {
  it('returns exactly 92% and wins on 1 card in 3.01', () => {
    expect(SCRATCH_SERIES.reduce((a, r) => a + r.count, 0) + SCRATCH_LOSERS).toBe(SCRATCH_SERIES_SIZE);
    expect(SCRATCH_RTP).toBe(0.92);
    expect(1 / SCRATCH_HIT).toBeCloseTo(3.007, 2);
    for (const r of SCRATCH_SERIES) expect(SCRATCH_PRIZES).toContain(r.x);
  });
  it('maps the series index to its win', () => {
    expect(scratchWinAt(0)).toBe(10000);
    expect(scratchWinAt(9)).toBe(10000);
    expect(scratchWinAt(10)).toBe(1000);
    expect(scratchWinAt(SCRATCH_SERIES_SIZE - SCRATCH_LOSERS - 1)).toBe(1);
    expect(scratchWinAt(SCRATCH_SERIES_SIZE - SCRATCH_LOSERS)).toBe(0);
    expect(scratchWinAt(SCRATCH_SERIES_SIZE - 1)).toBe(0);
  });
});

describe('printed cards', () => {
  it('every win in the series prints a card that pays exactly that win', async () => {
    let start = 0;
    for (const row of SCRATCH_SERIES) {
      for (let i = 0; i < 60; i++) {
        const c = await scratchCard('srv' + i, 'cli', i, start + (i % row.count));
        expect(scratchPay(c).x).toBe(row.x);
      }
      start += row.count;
    }
  });
  it('cards are well formed, deterministic and pay what they print', async () => {
    for (let i = 0; i < 1500; i++) {
      const c = await scratchCard('seed', 'client', i);
      expect(c.spots).toHaveLength(SCRATCH_SPOTS);
      expect(new Set(c.winning).size).toBe(4);
      const nums = c.spots.filter((s) => s.kind === 'num').map((s) => s.n);
      expect(new Set(nums).size).toBe(nums.length);
      for (const s of c.spots) expect(SCRATCH_PRIZES).toContain(s.prize as never);
      expect(scratchPay(c).x).toBe(c.x);
      if (c.x === 0) expect(c.spots.every((s) => s.kind === 'num' && !c.winning.includes(s.n!))).toBe(true);
    }
    expect(await scratchCard('a', 'b', 7)).toEqual(await scratchCard('a', 'b', 7));
  });
  it('captions every number', () => {
    for (let n = 1; n <= 40; n++) expect(numberCaption(n).length).toBeGreaterThan(1);
  });
});

describe('scratch rounds', () => {
  it('settles each card at once and pays the printed card', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 60; i++) {
      const r = await p.scratchBet(s, { bet: 1 * MICRO });
      expect(r.x).toBe(scratchPay(r.card).x);
      bal += r.win - 1 * MICRO;
      expect(r.balance).toBe(bal);
    }
  });
  it('verifies a card after the seed is revealed, through dispatch', async () => {
    const { p, s } = await setup();
    const r = (await dispatch(p, 'game', 'scratchBet', { session: s, bet: 2 * MICRO })) as { roundId: string; x: number; card: unknown };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; card: unknown; revealed: boolean; bookId: number };
    expect(v.ok).toBe(true);
    expect(v.revealed).toBe(true);
    expect(v.card).toEqual(r.card);
    expect(v.bookId).toBe(r.x);
  });
});
