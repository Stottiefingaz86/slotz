import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MATCH_BARS, MATCH_HIT, MATCH_LOSERS, MATCH_PRIZES, MATCH_RTP, MATCH_SERIES, MATCH_SERIES_SIZE, matchCard, matchPay } from '../src/scratchMatch.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const CARD: GameEntry = {
  id: 'gold-bullion', name: 'Gold Bullion', studio: 'Slotzi', mechanic: 'scratch', tags: ['scratch'], grid: '—', volatility: 'medium',
  maxWinX: 10000, rtpVariants: { '92': 0.92 }, url: 'games/gold-bullion/', releasedAt: '2026-12-15', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(CARD);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'kim', gameId: CARD.id, currency: 'USDT' });
  return { p, s: sessionId };
}

describe('gold bullion series', () => {
  it('returns exactly 92% and wins on 1 card in 3.30', () => {
    expect(MATCH_SERIES.reduce((a, r) => a + r.count, 0) + MATCH_LOSERS).toBe(MATCH_SERIES_SIZE);
    expect(MATCH_RTP).toBeCloseTo(0.92, 12);
    expect(1 / MATCH_HIT).toBeCloseTo(3.295, 2);
    for (const r of MATCH_SERIES) {
      if (r.m) expect(MATCH_PRIZES).toContain(r.m);
      if (r.v) expect(MATCH_PRIZES).toContain(r.v);
    }
  });
  it('every win in the series prints a card that pays exactly that win', async () => {
    let start = 0;
    for (const row of MATCH_SERIES) {
      for (let i = 0; i < 40; i++) {
        const c = await matchCard('srv' + i, 'cli', i, start + (i % row.count));
        const p = matchPay(c);
        expect(p.x).toBe(c.x);
        expect(p.triple).toBe(row.m);
        expect(p.vault).toBe(row.v);
      }
      start += row.count;
    }
  });
  it('cards are well formed and losing cards win nothing', async () => {
    for (let i = 0; i < 1500; i++) {
      const c = await matchCard('seed', 'client', i);
      expect(c.bars).toHaveLength(MATCH_BARS);
      for (const b of c.bars) expect(MATCH_PRIZES).toContain(b);
      expect(MATCH_PRIZES).toContain(c.vault.prize);
      expect(matchPay(c).x).toBe(c.x);
      if (c.x === 0) expect(c.vault.key).toBe(false);
    }
    expect(await matchCard('a', 'b', 3)).toEqual(await matchCard('a', 'b', 3));
  });
});

describe('gold bullion rounds', () => {
  it('settles each card and verifies it after a reveal', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 40; i++) {
      const r = await p.scratchBet(s, { bet: 1 * MICRO });
      expect((r.card as { type?: string }).type).toBe('match3');
      expect(r.x).toBe(matchPay(r.card as never).x);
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
