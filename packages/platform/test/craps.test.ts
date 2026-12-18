import { describe, expect, it } from 'vitest';
import { crapsChange, crapsDice, crapsRoll, ODDS_PAYS, PLACE_PAYS, type CrapsState } from '../src/craps.js';

const st = (point: number, bets: Record<string, number>): CrapsState => ({ point, bets });

describe('craps', () => {
  it('dice are 1–6 and come from the seeds', async () => {
    const seen = new Set<number>();
    for (let n = 1; n <= 300; n++) {
      const [a, b] = await crapsDice('server-seed', 'client', n);
      expect(a).toBeGreaterThanOrEqual(1); expect(a).toBeLessThanOrEqual(6);
      expect(b).toBeGreaterThanOrEqual(1); expect(b).toBeLessThanOrEqual(6);
      seen.add(a); seen.add(b);
    }
    expect(seen.size).toBe(6);
    expect(await crapsDice('s', 'c', 5)).toEqual(await crapsDice('s', 'c', 5));
  });

  it('come-out: 7 wins the pass line, craps loses it, a point number sets the point', () => {
    expect(crapsRoll(st(0, { pass: 100 }), [3, 4]).paid).toBe(200);
    expect(crapsRoll(st(0, { pass: 100 }), [1, 1]).paid).toBe(0);
    const r = crapsRoll(st(0, { pass: 100 }), [2, 4]);
    expect(r.point).toBe(6);
    expect(r.bets.pass).toBe(100);
  });

  it("don't pass pushes on 12 and wins on 2 or 3", () => {
    const r = crapsRoll(st(0, { dontpass: 100 }), [6, 6]);
    expect(r.paid).toBe(0);
    expect(r.bets.dontpass).toBe(100);
    expect(crapsRoll(st(0, { dontpass: 100 }), [1, 2]).paid).toBe(200);
  });

  it('point made: pass and odds win at true odds; seven out pays the dark side', () => {
    const made = crapsRoll(st(6, { pass: 100, passodds: 500 }), [3, 3]);
    expect(made.paid).toBe(200 + 500 + Math.floor(500 * ODDS_PAYS[6]!));
    expect(made.point).toBe(0);
    const out = crapsRoll(st(4, { pass: 100, passodds: 300, dontpass: 100, dontodds: 200 }), [5, 2]);
    expect(out.paid).toBe(200 + 200 + Math.floor(200 * 0.5));
    expect(out.point).toBe(0);
  });

  it('come bets travel, place bets stay up after a win, hardways lose the easy way', () => {
    const r = crapsRoll(st(5, { come: 50, 'place:8': 60, 'hard:8': 10 }), [5, 3]);
    expect(r.bets['come:8']).toBe(50);
    expect(r.bets['place:8']).toBe(60);
    expect(r.bets['hard:8']).toBeUndefined();
    expect(r.paid).toBe(Math.floor(60 * PLACE_PAYS[8]!));
    const h = crapsRoll(st(5, { 'hard:8': 10 }), [4, 4]);
    expect(h.paid).toBe(90);
    expect(h.bets['hard:8']).toBe(10);
  });

  it('one-roll bets: field and props', () => {
    expect(crapsRoll(st(0, { field: 10 }), [1, 1]).paid).toBe(30);
    expect(crapsRoll(st(0, { field: 10 }), [6, 6]).paid).toBe(40);
    expect(crapsRoll(st(0, { field: 10, any7: 10, yo: 10 }), [5, 6]).paid).toBe(20 + 160);
  });

  it('table changes: the line closes once a point is on, odds need a point', () => {
    expect(crapsChange(st(0, {}), { pass: 100 })).toEqual({ add: 100, refund: 0 });
    expect('error' in crapsChange(st(6, {}), { pass: 100 })).toBe(true);
    expect('error' in crapsChange(st(6, { pass: 100 }), {})).toBe(true);
    expect(crapsChange(st(6, { pass: 100 }), { pass: 100, passodds: 500 })).toEqual({ add: 500, refund: 0 });
    expect('error' in crapsChange(st(6, { pass: 100 }), { pass: 100, passodds: 600 })).toBe(true);
    expect('error' in crapsChange(st(0, {}), { come: 10 })).toBe(true);
    expect(crapsChange(st(6, { 'place:8': 60 }), {})).toEqual({ add: 0, refund: 60 });
  });

  it('the pass line returns about 98.6% over every outcome of a whole decision', () => {
    // exact: P(win) = 244/495
    let ev = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
      const r = crapsRoll(st(0, { pass: 1e6 }), [a, b]);
      if (!r.point) { ev += r.paid / 36; continue; }
      const p = r.point, ways = 6 - Math.abs(7 - p);
      ev += (ways / (ways + 6)) * 2e6 / 36;
    }
    expect(ev / 1e6).toBeCloseTo(488 / 495, 4);
  });
});
