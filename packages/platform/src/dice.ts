/**
 * Dice: shared maths for the platform (which settles rolls) and the client (which draws the bar and
 * re-checks every roll after a seed reveal).
 *
 * Roll: first 32 bits of HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`) → n, k = ⌊n × 10000 / 2³²⌋,
 * roll = k / 100, so 0.00 to 99.99 with all 10,000 values equally likely.
 *
 * Range types (points are in hundredths, 0.01 steps, ascending):
 *   under    [t]           wins on roll < t
 *   over     [t]           wins on roll ≥ t
 *   between  [a, b]        wins on a ≤ roll < b
 *   outside  [a, b]        wins on roll < a or roll ≥ b
 *   double   [a, b, c, d]  wins on a ≤ roll < b or c ≤ roll < d (b ≤ c)
 * Every window is half-open, so the win chance is exactly the share of 0–100 that wins.
 * Multiplier = RTP ÷ chance (99% unless the casino sets it lower), rounded down to 4 decimals: every choice returns the RTP (never more).
 * Win chance 0.01% to 98%, so 1.0102× to 9,900×.
 */
import { hmacBytes } from './crypto.js';

export type DiceMode = 'under' | 'over' | 'between' | 'outside' | 'double';
export const DICE_MODES: DiceMode[] = ['under', 'over', 'between', 'outside', 'double'];
export const DICE_POINTS: Record<DiceMode, number> = { under: 1, over: 1, between: 2, outside: 2, double: 4 };
export const DICE_MIN_CHANCE = 0.01;
export const DICE_MAX_CHANCE = 98;
export const DICE_EDGE = 0.99;
export const DICE_MAX_X = 9900;

/** 0.01 steps */
export const diceRound2 = (v: number) => Math.round(v * 100) / 100;
/** the winning windows of a choice, each [from, to) */
export function diceWindows(mode: DiceMode, p: number[]): [number, number][] {
  switch (mode) {
    case 'under': return [[0, p[0]!]];
    case 'over': return [[p[0]!, 100]];
    case 'between': return [[p[0]!, p[1]!]];
    case 'outside': return [[0, p[0]!], [p[1]!, 100]];
    case 'double': return [[p[0]!, p[1]!], [p[2]!, p[3]!]];
  }
}
/** the win chance (%) of a choice */
export const diceChanceOf = (mode: DiceMode, p: number[]) => diceRound2(diceWindows(mode, p).reduce((s, [a, b]) => s + (b - a), 0));
/** the multiplier paid for a win chance (%), rounded down to 4 decimals */
export const diceMultiplier = (chance: number, rtp = DICE_EDGE) => Math.floor(((rtp * 100) / chance) * 10000 + 1e-7) / 10000;
/** the win chance (%) for a multiplier, to 2 decimals (the nearest offered) */
export const diceChanceFor = (x: number, rtp = DICE_EDGE) => Math.min(DICE_MAX_CHANCE, Math.max(DICE_MIN_CHANCE, diceRound2((rtp * 100) / x)));
export const diceWinsRange = (roll: number, mode: DiceMode, p: number[]) => diceWindows(mode, p).some(([a, b]) => roll >= a - 1e-9 && roll < b - 1e-9);

export function diceValidRange(mode: unknown, p: unknown): p is number[] {
  if (!DICE_MODES.includes(mode as DiceMode) || !Array.isArray(p) || p.length !== DICE_POINTS[mode as DiceMode]) return false;
  for (let i = 0; i < p.length; i++) {
    const v = p[i];
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v >= 100) return false;
    if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) return false;
    // ascending; the two windows of a double may touch
    if (i > 0 && !(v > p[i - 1]! || (mode === 'double' && i === 2 && v === p[1]))) return false;
  }
  const c = diceChanceOf(mode as DiceMode, p);
  return c >= DICE_MIN_CHANCE - 1e-9 && c <= DICE_MAX_CHANCE + 1e-9;
}

// over/under shorthands (the bar's classic one-handle choice)
export const diceChance = (target: number, over: boolean) => diceChanceOf(over ? 'over' : 'under', [target]);
export const diceTarget = (chance: number, over: boolean) => diceRound2(over ? 100 - chance : chance);
export const diceValid = (target: unknown, over: unknown) => typeof over === 'boolean' && diceValidRange(over ? 'over' : 'under', [target]);
export const diceWins = (roll: number, target: number, over: boolean) => diceWinsRange(roll, over ? 'over' : 'under', [target]);

export async function diceInt(serverSeed: string, clientSeed: string, nonce: number) {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  return new DataView(h.buffer).getUint32(0);
}
/** 0…9999: the roll in hundredths */
export const diceRollK = (n: number) => Math.floor((n * 10000) / 2 ** 32);
export const diceRoll = (n: number) => diceRollK(n) / 100;
/** the exact return of a choice: chance × multiplier */
export const diceRtpOf = (mode: DiceMode, p: number[], rtp = DICE_EDGE) => (diceChanceOf(mode, p) / 100) * diceMultiplier(diceChanceOf(mode, p), rtp);
export const diceRtp = (target: number, over: boolean, rtp = DICE_EDGE) => diceRtpOf(over ? 'over' : 'under', [target], rtp);
/** tag form of the points: hundredths joined by '-' */
export const dicePointsTag = (p: number[]) => p.map((v) => Math.round(v * 100)).join('-');
export const dicePointsFromTag = (s: string) => s.split('-').map((v) => Number(v) / 100);
