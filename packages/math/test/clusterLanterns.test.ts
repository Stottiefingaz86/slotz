import { describe, expect, it } from 'vitest';
import { simulate } from '../src/index.js';
import { spec } from '../../../games/lantern-lode/spec.js';
import type { BookEvent } from '../src/types.js';

describe('lantern lode maths', () => {
  it('books add up: every round pays the sum of its cluster wins, grids stay full, lanterns never collide', () => {
    for (const mode of ['base']) {
      const sim = simulate(spec, mode, mode === 'base' ? 3000 : 300, 99);
      for (const b of sim.books) {
        let sum = 0;
        let capped = false;
        for (const e of b.events as BookEvent[]) {
          if (e.type === 'winInfo') for (const w of e.wins) {
            sum += w.payout;
            expect(w.count).toBeGreaterThanOrEqual(5);
            expect(w.payout).toBeCloseTo((w.base ?? 0) * (w.multiplier ?? 1), 1);
          }
          if (e.type === 'maxWinCapped') capped = true;
          if (e.type === 'cascade' || e.type === 'reveal') {
            expect(e.grid).toHaveLength(8);
            for (const col of e.grid) {
              expect(col).toHaveLength(8);
              for (const cell of col) expect(cell).toBeTruthy();
            }
          }
          if (e.type === 'lanterns') {
            const keys = e.lanterns.map((l) => `${l.pos.col},${l.pos.row}`);
            expect(new Set(keys).size).toBe(keys.length);
            for (const l of e.lanterns) expect(l.mult).toBeGreaterThanOrEqual(1);
          }
        }
        if (!capped) expect(b.payout).toBeCloseTo(sum, 0);
        else expect(b.payout).toBe(spec.maxWin);
      }
    }
  });
  it('free spins come from 3+ lanterns and the collector counts nuggets', () => {
    const sim = simulate(spec, 'base', 6000, 5);
    for (const b of sim.books) {
      const n = Number(b.tags.find((t) => t.startsWith('nuggets:'))?.slice(8) ?? 0);
      const seen = (b.events as BookEvent[]).filter((e) => e.type === 'nuggets').reduce((a, e) => a + (e.type === 'nuggets' ? e.count : 0), 0);
      expect(seen).toBe(n);
      if (b.tags.includes('freeSpins')) {
        const trig = (b.events as BookEvent[]).find((e) => e.type === 'freeSpinTrigger');
        expect(trig && trig.type === 'freeSpinTrigger' ? trig.positions.length : 0).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('Lantern Lode Gold Rush (Mother Lode)', () => {
  it('pays exactly its coins (plus the jackpot on a full board), coins never share a cell, respins reset on a new coin', () => {
    const sim = simulate(spec, 'motherLode', 400, 77);
    for (const r of sim.books) {
      const ev = r.events as BookEvent[];
      expect(r.tags).toContain('goldRush');
      const start = ev.find((e) => e.type === 'goldRushStart') as Extract<BookEvent, { type: 'goldRushStart' }>;
      const spins = ev.filter((e) => e.type === 'goldRushSpin') as Extract<BookEvent, { type: 'goldRushSpin' }>[];
      const end = ev.find((e) => e.type === 'goldRushEnd') as Extract<BookEvent, { type: 'goldRushEnd' }>;
      const all = [...start.coins, ...spins.flatMap((s) => s.added)];
      expect(new Set(all.map(([p]) => p)).size).toBe(all.length);
      let left = start.respins;
      for (const s of spins) {
        left = s.added.length ? start.respins : left - 1;
        expect(s.respins).toBe(left);
      }
      const sum = all.reduce((a, [, v]) => a + v, 0) + (end.full ? end.jackpot : 0);
      expect(end.total).toBeCloseTo(Math.min(sum, spec.maxWin), 2);
      expect(r.payout).toBeCloseTo(end.total, 2);
    }
  });
});
