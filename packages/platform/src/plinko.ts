/**
 * Plinko: shared maths for the platform (which settles bets) and the game client
 * (which draws the drop and re-checks every ball after a seed reveal).
 *
 * Path: HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`) → 32 bytes. Row i goes right when
 *   byte i ≥ 128, so every row is an exact 50/50 and the bucket is the number of rights.
 * Payouts: one table per risk × rows, each tuned so Σ P(bucket) × multiplier ≈ 99%.
 */
import { hmacBytes } from './crypto.js';

export type PlinkoRisk = 'low' | 'medium' | 'high';
export const PLINKO_RISKS: PlinkoRisk[] = ['low', 'medium', 'high'];
export const PLINKO_MIN_ROWS = 8;
export const PLINKO_MAX_ROWS = 16;

/** multiplier per bucket, left to right (symmetric); the comment is each table's exact return */
export const PLINKO_TABLES: Record<PlinkoRisk, Record<number, number[]>> = {
  low: {
    8: [6, 3.1, 1.4, 0.7, 0.5, 0.7, 1.4, 3.1, 6], // 98.98%
    9: [6.8, 4, 2, 0.9, 0.5, 0.5, 0.9, 2, 4, 6.8], // 98.98%
    10: [7.3, 4.5, 2.7, 1.2, 0.6, 0.5, 0.6, 1.2, 2.7, 4.5, 7.3], // 98.98%
    11: [8.3, 5.4, 3.1, 1.7, 0.8, 0.5, 0.5, 0.8, 1.7, 3.1, 5.4, 8.3], // 98.99%
    12: [9.5, 6.3, 3.8, 2, 1.1, 0.6, 0.5, 0.6, 1.1, 2, 3.8, 6.3, 9.5], // 98.96% (trimmed from 99.01% on 14 Dec 2026)
    13: [11, 7.3, 4.6, 2.9, 1.4, 0.7, 0.5, 0.5, 0.7, 1.4, 2.9, 4.6, 7.3, 11], // 98.97% (trimmed from 99.01% on 14 Dec 2026)
    14: [12, 8.1, 5.3, 3.4, 1.8, 0.9, 0.6, 0.5, 0.6, 0.9, 1.8, 3.4, 5.3, 8.1, 12], // 98.98% (trimmed from 99.00% on 14 Dec 2026)
    15: [14, 9.8, 6.5, 4.2, 2.3, 1.2, 0.7, 0.5, 0.5, 0.7, 1.2, 2.3, 4.2, 6.5, 9.8, 14], // 98.99%
    16: [16, 13, 7.4, 4.9, 2.8, 1.6, 0.8, 0.6, 0.5, 0.6, 0.8, 1.6, 2.8, 4.9, 7.4, 13, 16], // 98.96% (trimmed from 99.00% on 14 Dec 2026)
  },
  medium: {
    8: [14, 5, 1.4, 0.4, 0.3, 0.4, 1.4, 5, 14], // 98.52%
    9: [18, 7.1, 2.3, 0.6, 0.3, 0.3, 0.6, 2.3, 7.1, 18], // 98.79%
    10: [25, 9.6, 3.4, 1.1, 0.3, 0.3, 0.3, 1.1, 3.4, 9.6, 25], // 98.98%
    11: [33, 14, 5, 1.5, 0.5, 0.3, 0.3, 0.5, 1.5, 5, 14, 33], // 98.94%
    12: [43, 18, 7.5, 2.5, 0.7, 0.3, 0.3, 0.3, 0.7, 2.5, 7.5, 18, 43], // 98.96% (trimmed from 99.01% on 14 Dec 2026)
    13: [59, 24, 10, 3.8, 1.1, 0.4, 0.3, 0.3, 0.4, 1.1, 3.8, 10, 24, 59], // 98.97%
    14: [66, 32, 14, 5.5, 1.7, 0.6, 0.3, 0.3, 0.3, 0.6, 1.7, 5.5, 14, 32, 66], // 98.98%
    15: [84, 43, 20, 8.2, 2.8, 0.8, 0.3, 0.3, 0.3, 0.3, 0.8, 2.8, 8.2, 20, 43, 84], // 98.98%
    16: [110, 61, 28, 12, 4.1, 1.2, 0.4, 0.3, 0.3, 0.3, 0.4, 1.2, 4.1, 12, 28, 61, 110], // 98.98%
  },
  high: {
    8: [31, 6.5, 0.9, 0.2, 0.2, 0.2, 0.9, 6.5, 31], // 98.75%
    9: [46, 11, 1.6, 0.3, 0.2, 0.2, 0.3, 1.6, 11, 46], // 98.83%
    10: [72, 18, 3.1, 0.4, 0.2, 0.2, 0.2, 0.4, 3.1, 18, 72], // 98.96%
    11: [110, 29, 5.6, 0.7, 0.2, 0.2, 0.2, 0.2, 0.7, 5.6, 29, 110], // 98.72%
    12: [169, 46, 9.4, 1.3, 0.3, 0.2, 0.2, 0.2, 0.3, 1.3, 9.4, 46, 169], // 98.96% (trimmed from 99.01% on 14 Dec 2026)
    13: [270, 74, 16, 2.4, 0.4, 0.2, 0.2, 0.2, 0.2, 0.4, 2.4, 16, 74, 270], // 98.95%
    14: [410, 120, 26, 4.4, 0.7, 0.2, 0.2, 0.2, 0.2, 0.2, 0.7, 4.4, 26, 120, 410], // 98.91%
    15: [670, 190, 44, 8.1, 1.1, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 1.1, 8.1, 44, 190, 670], // 98.97%
    16: [1000, 300, 72, 14, 2, 0.3, 0.2, 0.2, 0.2, 0.2, 0.2, 0.3, 2, 14, 72, 300, 1000], // 98.90%
  },
};

export const PLINKO_MAX_X = 1000;

/** the return of a list of multipliers on `rows` rows: Σ C(n,k)/2^n × multiplier */
const tableRtp = (t: number[], rows: number) => {
  let sum = 0;
  for (let k = 0; k <= rows; k++) sum += plinkoChance(rows, k) * t[k]!;
  return sum;
};
/**
 * A table at the casino's RTP: at 99% the tables above; lower, each one is scaled down to the RTP with every
 * multiplier on 2 decimals, so it returns just under it (never more).
 */
export function plinkoTable(risk: PlinkoRisk, rows: number, rtp = 0.99) {
  const t = PLINKO_TABLES[risk][rows]!;
  if (rtp >= 0.99) return t;
  let f = rtp / tableRtp(t, rows);
  if (f >= 1) return t;
  // scale, round to 2 decimals, and step down until it's at or just under the RTP (closer than flooring every bucket)
  for (let i = 0; i < 400; i++, f -= 0.0002) {
    const out = t.map((x) => Math.round(x * f * 100) / 100);
    if (tableRtp(out, rows) <= rtp + 1e-12) return out;
  }
  return t.map((x) => Math.floor(x * f * 100) / 100);
}
/** exact return of one table */
export function plinkoRtp(risk: PlinkoRisk, rows: number, rtp = 0.99) {
  return tableRtp(plinkoTable(risk, rows, rtp), rows);
}

/** chance of landing in bucket k */
export function plinkoChance(rows: number, k: number) {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (rows - i)) / (i + 1);
  return c / 2 ** rows;
}

/** the path as bits (bit i = 1 → right at row i) */
export async function plinkoPath(serverSeed: string, clientSeed: string, nonce: number, rows: number) {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  let bits = 0;
  for (let i = 0; i < rows; i++) if (h[i]! >= 128) bits |= 1 << i;
  return bits;
}

export const pathDirs = (bits: number, rows: number) => Array.from({ length: rows }, (_, i) => (bits >> i) & 1);
export const pathBucket = (bits: number, rows: number) => pathDirs(bits, rows).reduce((a, b) => a + b, 0);

export function plinkoValid(risk: unknown, rows: unknown): risk is PlinkoRisk {
  return PLINKO_RISKS.includes(risk as PlinkoRisk) && Number.isInteger(rows) && (rows as number) >= PLINKO_MIN_ROWS && (rows as number) <= PLINKO_MAX_ROWS;
}
