/**
 * Wheel: shared maths for the platform (which settles spins) and the client (which draws the wheel
 * and re-checks every spin after a seed reveal).
 *
 * Result: first 32 bits of HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`) → n, segment = ⌊n × N / 2³²⌋.
 * Layouts: risk × segments (10–50). Every layout's multipliers sum to exactly 0.99 × N, so each
 * returns 99%. Low pays often (1.2× / 1.3×), Medium half the wheel (1.5× – 2× plus one big
 * segment), High one segment at 0.99 × N (up to 49.5×).
 */
import { hmacBytes } from './crypto.js';

export type WheelRisk = 'low' | 'medium' | 'high';
export const WHEEL_RISKS: WheelRisk[] = ['low', 'medium', 'high'];
export const WHEEL_SEGMENTS = [10, 20, 30, 40, 50] as const;

/** multiplier per segment, clockwise from the top */
export const WHEEL_TABLES: Record<WheelRisk, Record<number, number[]>> = {
  low: {
    10: [1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2],
    20: [1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2],
    30: [1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2],
    40: [1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2],
    50: [1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.3, 1.2, 1.2, 0, 1.3, 1.2, 1.2, 0, 1.3, 1.2],
  },
  medium: {
    10: [0, 1.5, 0, 3, 0, 2, 0, 1.7, 0, 1.7],
    20: [0, 1.5, 0, 2, 0, 1.7, 0, 4, 0, 1.5, 0, 2, 0, 1.7, 0, 2, 0, 1.7, 0, 1.7],
    30: [0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 2, 0, 1.7, 0, 2, 0, 1.7, 0, 1.7],
    40: [0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 6, 0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 2, 0, 1.7, 0, 2, 0, 1.7, 0, 2, 0, 1.7, 0, 1.7],
    50: [0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 8, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 1.5, 0, 2, 0, 1.7, 0, 1.7, 0, 1.7, 0, 1.7],
  },
  high: {
    10: [0, 0, 0, 0, 0, 0, 0, 0, 0, 9.9],
    20: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 19.8],
    30: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 29.7],
    40: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 39.6],
    50: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 49.5],
  },
};

export const WHEEL_MAX_X = 49.5;

export async function wheelInt(serverSeed: string, clientSeed: string, nonce: number) {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  return new DataView(h.buffer).getUint32(0);
}
export const wheelSegment = (n: number, segments: number) => Math.floor((n * segments) / 2 ** 32);

/** a layout at the casino's RTP: the 99% layout scaled down, multipliers on 2 decimals (never above the RTP) */
export function wheelTable(risk: WheelRisk, segments: number, rtp = 0.99) {
  const t = WHEEL_TABLES[risk][segments]!;
  if (rtp >= 0.99) return t;
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  let f = rtp / (sum(t) / segments);
  // scale, round to 2 decimals, and step down until it's at or just under the RTP
  for (let i = 0; i < 400; i++, f -= 0.0002) {
    const out = t.map((x) => Math.round(x * f * 100) / 100);
    if (sum(out) / segments <= rtp + 1e-12) return out;
  }
  return t.map((x) => Math.floor(x * f * 100) / 100);
}

export function wheelRtp(risk: WheelRisk, segments: number, rtp = 0.99) {
  const t = wheelTable(risk, segments, rtp);
  return t.reduce((a, b) => a + b, 0) / segments;
}

export function wheelValid(risk: unknown, segments: unknown): risk is WheelRisk {
  return WHEEL_RISKS.includes(risk as WheelRisk) && (WHEEL_SEGMENTS as readonly number[]).includes(segments as number);
}
