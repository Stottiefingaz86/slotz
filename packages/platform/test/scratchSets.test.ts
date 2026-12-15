import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { SET_COLOURS, SETS_HIT, SETS_LOSERS, SETS_PANELS, SETS_RTP, SETS_SERIES, SETS_SERIES_SIZE, setsCard, setsPay } from '../src/scratchSets.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const CARD: GameEntry = {
  id: 'tycoon-street', name: 'Tycoon Street', studio: 'Slotzi', mechanic: 'scratch', tags: ['scratch'], grid: '—', volatility: 'medium',
  maxWinX: 10000, rtpVariants: { '92': 0.92 }, url: 'games/tycoon-street/', releasedAt: '2026-12-15', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(CARD);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'kim', gameId: CARD.id, currency: 'USDT' });
  return { p, s: sessionId };
}

describe('tycoon street series', () => {
  it('returns exactly 92% and wins on 1 card in 3.13', () => {
    expect(SETS_SERIES.reduce((a, r) => a + r.count, 0) + SETS_LOSERS).toBe(SETS_SERIES_SIZE);
    expect(SETS_RTP).toBeCloseTo(0.92, 12);
    expect(1 / SETS_HIT).toBeCloseTo(3.135, 2);
  });
  it('every win in the series prints a card that pays exactly that win', async () => {
    let start = 0;
    for (const row of SETS_SERIES) {
      for (let i = 0; i < 40; i++) {
        const c = await setsCard('srv' + i, 'cli', i, start + (i % row.count));
        const p = setsPay(c);
        expect(p.x).toBe(c.x);
        expect(p.sets.sort()).toEqual([...row.sets].sort());
        expect(c.mult).toBe(row.mult);
      }
      start += row.count;
    }
  });
  it('cards are well formed and losing cards complete no set', async () => {
    for (let i = 0; i < 1500; i++) {
      const c = await setsCard('seed', 'client', i);
      expect(c.panels).toHaveLength(SETS_PANELS);
      for (const p of c.panels) expect(SET_COLOURS).toContain(p.colour);
      expect(setsPay(c).x).toBe(c.x);
      if (c.x === 0) expect(setsPay(c).sets).toEqual([]);
    }
    expect(await setsCard('a', 'b', 3)).toEqual(await setsCard('a', 'b', 3));
  });
});

describe('tycoon street rounds', () => {
  it('settles each card and verifies it after a reveal', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 40; i++) {
      const r = await p.scratchBet(s, { bet: 1 * MICRO });
      expect((r.card as { type?: string }).type).toBe('sets');
      expect(r.x).toBe(setsPay(r.card as never).x);
      bal += r.win - 1 * MICRO;
      expect(r.balance).toBe(bal);
    }
    const r = (await dispatch(p, 'game', 'scratchBet', { session: s, bet: 2 * MICRO })) as { roundId: string; card: unknown; x: number };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; card: unknown };
    expect(v.ok).toBe(true);
    expect(v.card).toEqual(r.card);
  });
});
