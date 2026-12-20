/**
 * Crash: shared maths for the platform (which settles bets) and the game client
 * (which draws the curve and re-checks every round after a seed reveal).
 *
 * Crash point: first 32 bits of HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`) → n,
 *   crash = max(1, floor(100 × (1 − edge) × 2^32 / (n + 1)) / 100), capped at MAX_X.
 * So P(crash ≥ x) = rtp / x and any cash-out target returns the RTP, 99% unless set lower (Stake's Limbo formula).
 */
import { hmacBytes } from './crypto.js';

export const HOUSE_EDGE = 0.01;
export const MAX_X = 1_000_000;
/** growth rate per millisecond: m(t) = e^(K·t) → 2× ≈ 9.9 s, 10× ≈ 32.9 s, 100× ≈ 65.8 s */
export const K = 0.00007;
export const BETTING_MS = 5000;
/** pause on the crashed screen before the next betting window */
export const AFTER_MS = 3000;
export const MIN_CASHOUT = 1.01;

export async function crashInt(serverSeed: string, clientSeed: string, nonce: number) {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  return new DataView(h.buffer).getUint32(0);
}

/**
 * Shared rounds: one crash point for every player in round `no`, from a seed the platform commits to
 * (its SHA-256 is shown before betting opens) and reveals once the round has crashed.
 * crash = crashFromInt(first 32 bits of HMAC_SHA256(roundSeed, `raw-crash:${no}`)).
 */
export async function crashSharedInt(roundSeed: string, no: number) {
  const h = await hmacBytes(roundSeed, `raw-crash:${no}`);
  return new DataView(h.buffer).getUint32(0);
}

/** the crash point from the round's number; `rtp` is the return the casino set (99% unless lower) */
export function crashFromInt(n: number, rtp = 1 - HOUSE_EDGE) {
  const x = Math.floor((100 * rtp * 2 ** 32) / (n + 1)) / 100;
  return Math.min(MAX_X, Math.max(1, x));
}

export async function crashPoint(serverSeed: string, clientSeed: string, nonce: number, rtp = 1 - HOUSE_EDGE) {
  return crashFromInt(await crashInt(serverSeed, clientSeed, nonce), rtp);
}

/** multiplier shown t ms after take-off (two decimals, floored like every crash game) */
export const multAt = (t: number) => Math.floor(100 * Math.exp(K * Math.max(0, t))) / 100;
/** ms after take-off when the multiplier reaches x */
export const timeTo = (x: number) => Math.log(Math.max(1, x)) / K;
