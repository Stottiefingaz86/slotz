import type { Rng, WeightTable } from './types.js';

/**
 * xoshiro128** — fast, well-distributed PRNG used only for offline simulation
 * (building books). Live outcome selection uses provablyFair.ts instead.
 */
export class Xoshiro128 implements Rng {
  private s: Uint32Array;
  constructor(seed: number) {
    // splitmix32 to expand the seed into 4 words
    const s = new Uint32Array(4);
    let x = seed >>> 0;
    for (let i = 0; i < 4; i++) {
      x = (x + 0x9e3779b9) >>> 0;
      let z = x;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
      s[i] = (z ^ (z >>> 16)) >>> 0;
    }
    if (s.every((v) => v === 0)) s[0] = 1;
    this.s = s;
  }
  private nextU32(): number {
    const s = this.s;
    const result = Math.imul(rotl(Math.imul(s[1]!, 5), 7), 9) >>> 0;
    const t = (s[1]! << 9) >>> 0;
    s[2]! ^= s[0]!;
    s[3]! ^= s[1]!;
    s[1]! ^= s[2]!;
    s[0]! ^= s[3]!;
    s[2]! ^= t;
    s[3] = rotl(s[3]!, 11);
    return result;
  }
  next(): number {
    // 53-bit float from two draws
    const hi = this.nextU32() >>> 5; // 27 bits
    const lo = this.nextU32() >>> 6; // 26 bits
    return (hi * 67108864 + lo) / 9007199254740992;
  }
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** Precomputed cumulative table for fast weighted draws. */
export class WeightedPicker<T> {
  readonly items: T[];
  private cum: number[];
  readonly total: number;
  constructor(entries: [T, number][]) {
    const valid = entries.filter(([, w]) => w > 0);
    if (!valid.length) throw new Error('WeightedPicker: no positive weights');
    this.items = valid.map(([k]) => k);
    this.cum = [];
    let acc = 0;
    for (const [, w] of valid) {
      acc += w;
      this.cum.push(acc);
    }
    this.total = acc;
  }
  pick(rng: Rng): T {
    const r = rng.next() * this.total;
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (r < this.cum[mid]!) hi = mid;
      else lo = mid + 1;
    }
    return this.items[lo]!;
  }
}

export function pickerFromTable(table: WeightTable): WeightedPicker<string> {
  return new WeightedPicker(Object.entries(table));
}
