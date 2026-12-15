import { ScatterPaysTumble } from './mechanics/scatterPaysTumble.js';
import { WaysHoldWin } from './mechanics/waysHoldWin.js';
import { WheelRespin } from './mechanics/wheelRespin.js';
import { ClusterLanterns } from './mechanics/clusterLanterns.js';
import { Xoshiro128 } from './rng.js';
import type { Book, GameMode, GameSpec, LookupRow } from './types.js';

export interface SimulationResult {
  mode: GameMode;
  books: Book[];
  /** uniform weights (1) before optimisation */
  lookup: LookupRow[];
}

export function createMechanic(spec: GameSpec) {
  switch (spec.mechanic) {
    case 'scatterPaysTumble':
      return new ScatterPaysTumble(spec);
    case 'waysHoldWin':
      return new WaysHoldWin(spec);
    case 'wheelRespin':
      return new WheelRespin(spec);
    case 'clusterLanterns':
      return new ClusterLanterns(spec);
  }
}

/**
 * Simulate `count` rounds and return books + an unweighted lookup table.
 * Deterministic for a given (spec, mode, count, seed).
 */
export function simulate(spec: GameSpec, mode: GameMode, count: number, seed: number): SimulationResult {
  const mech = createMechanic(spec);
  const rng = new Xoshiro128(seed);
  const books: Book[] = new Array(count);
  const lookup: LookupRow[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const r = mech.playRound(mode, rng);
    const id = i + 1;
    books[i] = { id, mode, payout: r.payout, tags: r.tags, events: r.events };
    lookup[i] = { id, weight: 1, payout: r.payout, tags: r.tags };
  }
  return { mode, books, lookup };
}
