import { describe, expect, it } from 'vitest';
import { simulate } from '../src/index.js';
import { spec } from '../../../games/lantern-lode/spec.js';
import type { BookEvent } from '../src/types.js';

describe('lantern lode maths', () => {
  it('books add up: every round pays the sum of its cluster wins, grids stay full, lanterns never collide', () => {
    for (const mode of ['base', 'motherLode']) {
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
