import { describe, expect, it } from 'vitest';
import { WaysHoldWin, coinValue, isCoinCell, simulate } from '../src/index.js';
import type { BookEvent, WaysHoldWinSpec } from '../src/types.js';
import { spec as raw } from '../../../games/thunder-herd/spec.js';

const spec = raw as WaysHoldWinSpec;
const round2 = (x: number) => Math.round(x * 100) / 100;

/** Rebuild a round's payout from its events alone (what the client shows). */
function replay(events: BookEvent[]) {
  let total = 0;
  for (const e of events) {
    if (e.type === 'winInfo') total += e.wins.reduce((a, w) => a + w.payout, 0);
    if (e.type === 'holdWinEnd') total += e.total;
  }
  return round2(Math.min(total, spec.maxWin));
}

describe('mechanic: ways + Hold & Win', () => {
  const base = simulate(spec, 'base', 20_000, 11);
  const buy = simulate(spec, 'bonusBuy', 2_000, 12);

  it('is deterministic for the same seed', () => {
    const again = simulate(spec, 'base', 500, 11);
    expect(again.books.map((b) => b.payout)).toEqual(base.books.slice(0, 500).map((b) => b.payout));
  });

  it('every book replays to its stated payout', () => {
    for (const b of [...base.books, ...buy.books]) expect(Math.abs(replay(b.events) - b.payout)).toBeLessThanOrEqual(0.02);
  });

  it('ways wins are 3+ adjacent reels from the left, ways = product of hits per reel', () => {
    for (const b of base.books.slice(0, 5000))
      for (const e of b.events) {
        if (e.type !== 'winInfo') continue;
        for (const w of e.wins) {
          expect(w.count).toBeGreaterThanOrEqual(3);
          const cols = new Set(w.positions.map((p) => p.col));
          expect([...cols].sort()).toEqual([...Array(w.count).keys()]);
          const perReel = [...Array(w.count).keys()].map((c) => w.positions.filter((p) => p.col === c).length);
          expect(w.ways).toBe(perReel.reduce((a, n) => a * n, 1));
        }
      }
  });

  it('wilds only land on reels 2–4 and expand to cover the reel except coins', () => {
    for (const b of base.books.slice(0, 5000)) {
      const reveal = b.events.find((e) => e.type === 'reveal')!;
      if (reveal.type !== 'reveal') continue;
      expect(reveal.grid[0]!.includes('W') || reveal.grid[4]!.includes('W')).toBe(false);
      const ex = b.events.find((e) => e.type === 'wildExpand');
      if (ex && ex.type === 'wildExpand') for (const c of ex.cols) expect(ex.grid[c]!.every((x) => x === 'W' || isCoinCell(x))).toBe(true);
    }
  });

  it('Hold & Win triggers exactly on 6+ coins, and bonus buy always triggers', () => {
    for (const b of base.books) {
      const reveal = b.events[0]!;
      if (reveal.type !== 'reveal') continue;
      const coins = reveal.grid.flat().filter(isCoinCell).length;
      expect(b.tags.includes('holdWin')).toBe(coins >= spec.holdWin.triggerCount);
    }
    expect(buy.books.every((b) => b.tags.includes('holdWin'))).toBe(true);
  });

  it('respins reset on every landing and the total adds up', () => {
    for (const b of [...base.books, ...buy.books]) {
      if (!b.tags.includes('holdWin')) continue;
      const board = new Map<string, number>();
      for (const e of b.events) {
        if (e.type === 'holdWinTrigger') for (const c of e.coins) board.set(`${c.pos.col},${c.pos.row}`, c.value);
        if (e.type === 'holdWinRespin') {
          if (e.landed.length) expect(e.respinsLeft).toBe(spec.holdWin.respins);
          for (const l of e.landed) board.set(`${l.pos.col},${l.pos.row}`, l.value);
        }
        if (e.type === 'holdWinCollect') {
          const k = `${e.pos.col},${e.pos.row}`;
          const others = [...board].filter(([kk]) => kk !== k).reduce((a, [, v]) => a + v, 0);
          expect(e.value).toBeCloseTo(round2(others), 2);
          board.set(k, e.value);
        }
        if (e.type === 'holdWinEnd') {
          const full = board.size === spec.grid.cols * spec.grid.rows;
          const expected = [...board.values()].reduce((a, v) => a + v, 0) + (full ? spec.jackpots.grand : 0);
          expect(e.total).toBeCloseTo(round2(expected), 1);
        }
      }
    }
  });

  it('coin values resolve jackpots from the table', () => {
    expect(coinValue('C:mini', spec.jackpots)).toBe(spec.jackpots.mini);
    expect(coinValue('C:major', spec.jackpots)).toBe(spec.jackpots.major);
    expect(coinValue('C:8', spec.jackpots)).toBe(8);
    expect(new WaysHoldWin(spec)).toBeTruthy();
  });
});
