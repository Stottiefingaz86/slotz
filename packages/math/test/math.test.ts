import { describe, expect, it } from 'vitest';
import {
  FairLookup,
  computeStats,
  fairInt,
  hashServerSeed,
  isMultiplierCell,
  optimise,
  simulate,
  verifyRound,
  type Book,
  type BookEvent,
} from '../src/index.js';
import { spec } from '../../../games/proto/spec.js';

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Re-derive a round's payout purely from its events (what the client shows). */
function replayPayout(book: Book): number {
  let total = 0;
  let spinWin = 0;
  let capped = false;
  for (const e of book.events as BookEvent[]) {
    switch (e.type) {
      case 'reveal':
        spinWin = 0;
        break;
      case 'winInfo':
        spinWin += e.wins.reduce((a, w) => a + w.payout, 0);
        break;
      case 'applyMultiplier':
        spinWin = e.total;
        break;
      case 'scatterPay':
        total += e.payout;
        break;
      case 'freeSpinTrigger':
      case 'freeSpinRetrigger':
      case 'setTotalWin':
        break;
      case 'maxWinCapped':
        capped = true;
        break;
    }
    // a spin's win is banked when the next reveal starts or the round ends
    if (e.type === 'freeSpinTrigger' || e.type === 'setTotalWin' || e.type === 'finalWin') {
      total += spinWin;
      spinWin = 0;
    }
  }
  return capped ? spec.maxWin : round2(total);
}

describe('mechanic: scatter pays tumble', () => {
  const sim = simulate(spec, 'base', 4000, 42);

  it('is deterministic for the same seed', () => {
    const again = simulate(spec, 'base', 200, 42);
    expect(again.books.map((b) => b.payout)).toEqual(sim.books.slice(0, 200).map((b) => b.payout));
  });

  it('every book replays to exactly its stated payout', () => {
    for (const b of sim.books) {
      // each displayed win is rounded to 0.01x, so allow at most half a cent per win line
      const lines = b.events.reduce((a, e) => a + (e.type === 'winInfo' ? e.wins.length : e.type === 'applyMultiplier' ? 1 : 0), 0);
      expect(Math.abs(replayPayout(b) - b.payout)).toBeLessThanOrEqual(0.005 * lines + 0.0101);
    }
  });

  it('every revealed grid is 6×5 with known symbols', () => {
    const known = new Set(spec.symbols.map((s) => s.id));
    for (const b of sim.books) {
      for (const e of b.events) {
        if (e.type !== 'reveal') continue;
        expect(e.grid).toHaveLength(6);
        for (const col of e.grid) {
          expect(col).toHaveLength(5);
          for (const c of col) expect(known.has(c) || isMultiplierCell(c)).toBe(true);
        }
      }
    }
  });

  it('wins always need 8+ symbols and tumble fills replace exactly what was removed', () => {
    for (const b of sim.books) {
      for (let i = 0; i < b.events.length; i++) {
        const e = b.events[i]!;
        if (e.type === 'winInfo') for (const w of e.wins) expect(w.count).toBeGreaterThanOrEqual(8);
        if (e.type === 'tumble') {
          const removedPerCol = new Array(6).fill(0);
          for (const p of e.removed) removedPerCol[p.col]++;
          e.fill.forEach((cells, c) => expect(cells.length).toBe(removedPerCol[c]));
        }
      }
    }
  });

  it('multipliers only appear in free spins', () => {
    for (const b of sim.books) {
      for (const e of b.events) {
        if (e.type === 'reveal' && e.mode === 'base') expect(e.grid.flat().some(isMultiplierCell)).toBe(false);
      }
    }
  });

  it('bonus buy always triggers free spins', () => {
    const buy = simulate(spec, 'bonusBuy', 300, 7);
    expect(buy.books.every((b) => b.tags.includes('freeSpins'))).toBe(true);
  });
});

describe('optimiser', () => {
  it('hits the target RTP within 0.001%', () => {
    const sim = simulate(spec, 'base', 20000, 99);
    const { lookup, rtp } = optimise(sim.lookup, { targetRtp: 0.96 });
    expect(Math.abs(rtp - 0.96)).toBeLessThan(1e-5);
    expect(computeStats(lookup, { maxWin: spec.maxWin }).rtp).toBeCloseTo(0.96, 4);
    expect(lookup.every((r) => Number.isInteger(r.weight) && r.weight >= 1)).toBe(true);
  });

  it('supports several RTP variants from the same books', () => {
    const sim = simulate(spec, 'base', 20000, 5);
    for (const t of [0.92, 0.94, 0.96]) expect(optimise(sim.lookup, { targetRtp: t }).rtp).toBeCloseTo(t, 4);
  });

  it('rejects an unreachable target clearly', () => {
    const sim = simulate(spec, 'base', 500, 5);
    expect(() => optimise(sim.lookup, { targetRtp: 500 })).toThrow(/unreachable/);
  });
});

describe('provably fair', () => {
  const server = 'a'.repeat(64);
  const client = 'player-chosen-seed';

  it('is deterministic and in range', () => {
    for (let n = 0; n < 200; n++) {
      const a = fairInt(1_000_003, server, client, n);
      expect(a).toBe(fairInt(1_000_003, server, client, n));
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1_000_003);
    }
  });

  it('changes with client seed and nonce', () => {
    expect(fairInt(2 ** 40, server, client, 1)).not.toBe(fairInt(2 ** 40, server, client, 2));
    expect(fairInt(2 ** 40, server, client, 1)).not.toBe(fairInt(2 ** 40, server, 'other', 1));
  });

  it('is roughly uniform (chi-square over 10 bins)', () => {
    const bins = new Array(10).fill(0);
    const N = 20000;
    for (let n = 0; n < N; n++) bins[Math.floor((fairInt(1000, server, client, n) / 1000) * 10)]++;
    const exp = N / 10;
    const chi = bins.reduce((a, o) => a + ((o - exp) ** 2) / exp, 0);
    expect(chi).toBeLessThan(27.9); // p ≈ 0.001 for 9 dof
  });

  it('verifies honest rounds and rejects tampering', () => {
    const sim = simulate(spec, 'base', 2000, 3);
    const lookup = new FairLookup(optimise(sim.lookup, { targetRtp: 0.96 }).lookup);
    const hash = hashServerSeed(server);
    const { row } = lookup.pick(server, client, 17);
    expect(verifyRound({ serverSeed: server, serverSeedHash: hash, clientSeed: client, nonce: 17, lookup, claimedBookId: row.id }).ok).toBe(true);
    expect(verifyRound({ serverSeed: server, serverSeedHash: hash, clientSeed: client, nonce: 17, lookup, claimedBookId: row.id + 1 }).ok).toBe(false);
    expect(verifyRound({ serverSeed: 'b'.repeat(64), serverSeedHash: hash, clientSeed: client, nonce: 17, lookup, claimedBookId: row.id }).ok).toBe(false);
  });

  it('realised RTP from fair picks converges on the lookup RTP', () => {
    const sim = simulate(spec, 'base', 20000, 11);
    const lookup = new FairLookup(optimise(sim.lookup, { targetRtp: 0.96 }).lookup);
    let paid = 0;
    const N = 60000;
    for (let n = 0; n < N; n++) paid += lookup.pick(server, client, n).row.payout;
    expect(paid / N).toBeGreaterThan(0.85);
    expect(paid / N).toBeLessThan(1.07);
  });
});
