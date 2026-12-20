/**
 * Chicken: shared maths for the platform (which settles crossings) and the client (which draws the
 * road and re-checks every round after a seed reveal).
 *
 * The road is 25 slots; a difficulty hides M cars among them (Mines maths, like the genre). The
 * chicken crosses lanes 0, 1, 2… in order; there are 25 − M lanes. It survives k lanes with
 * probability C(25 − k, M) / C(25, M), so the multiplier after k lanes is
 * 0.99 × C(25, k) / C(25 − M, k), floored to 2 decimals: every cash-out point returns ≤ 99%.
 *
 * Cars: draw M distinct slots without replacement, each pick uniform over what is left, from
 * HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`) in 48-bit chunks with rejection.
 */
import { hmacBytes } from './crypto.js';

export type ChickenDifficulty = 'easy' | 'medium' | 'hard' | 'daredevil';
export const CHICKEN_DIFFICULTIES: ChickenDifficulty[] = ['easy', 'medium', 'hard', 'daredevil'];
export const CHICKEN_SLOTS = 25;
export const CHICKEN_CARS: Record<ChickenDifficulty, number> = { easy: 1, medium: 3, hard: 5, daredevil: 10 };
export const CHICKEN_RTP = 0.99;

export const chickenLanes = (d: ChickenDifficulty) => CHICKEN_SLOTS - CHICKEN_CARS[d];

/** survival chance across the first k lanes */
export function chickenSurvival(d: ChickenDifficulty, k: number) {
  const m = CHICKEN_CARS[d];
  let p = 1;
  for (let i = 0; i < k; i++) p *= (CHICKEN_SLOTS - m - i) / (CHICKEN_SLOTS - i);
  return p;
}

/** multiplier after k safe lanes (k = 1 … lanes), floored to 2 decimals */
export function chickenMultiplier(d: ChickenDifficulty, k: number, rtp = CHICKEN_RTP) {
  if (k <= 0) return 1;
  return Math.floor((rtp / chickenSurvival(d, k)) * 100 + 1e-9) / 100;
}

export const chickenLadder = (d: ChickenDifficulty, rtp = CHICKEN_RTP) => Array.from({ length: chickenLanes(d) }, (_, i) => chickenMultiplier(d, i + 1, rtp));

/** the car slots for a round, as a 25-bit mask (bit i = a car in lane i) */
export async function chickenCars(serverSeed: string, clientSeed: string, nonce: number, d: ChickenDifficulty) {
  const m = CHICKEN_CARS[d];
  const free = Array.from({ length: CHICKEN_SLOTS }, (_, i) => i);
  let mask = 0;
  const MAX = 2 ** 48;
  let cursor = 0;
  let buf: Uint8Array | null = null;
  let off = 0;
  const next48 = async () => {
    if (!buf || off + 6 > buf.byteLength) {
      buf = await hmacBytes(serverSeed, `${clientSeed}:${nonce}:${cursor++}`);
      off = 0;
    }
    const v = new DataView(buf.buffer, buf.byteOffset);
    const n = v.getUint16(off) * 2 ** 32 + v.getUint32(off + 2);
    off += 6;
    return n;
  };
  for (let i = 0; i < m; i++) {
    const total = free.length;
    const limit = Math.floor(MAX / total) * total;
    let n = await next48();
    while (n >= limit) n = await next48();
    const [slot] = free.splice(n % total, 1);
    mask |= 1 << slot!;
  }
  return mask;
}

export const carIn = (mask: number, lane: number) => ((mask >> lane) & 1) === 1;
export const carLanes = (mask: number) => Array.from({ length: CHICKEN_SLOTS }, (_, i) => i).filter((i) => carIn(mask, i));

export function chickenValid(d: unknown): d is ChickenDifficulty {
  return CHICKEN_DIFFICULTIES.includes(d as ChickenDifficulty);
}
