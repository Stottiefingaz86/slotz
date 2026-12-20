/**
 * Coin Flip: shared maths for the platform (which settles flips) and the client (which flips the coins and
 * re-checks every flip after a seed reveal).
 *
 * Coins: first 32 bits of HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`) → n. Coin i (0-based, up to 20)
 * lands heads when bit (31 − i) of n is 1, so every coin is a fair, independent 50/50.
 *
 * The player picks a side, how many coins to flip (1–20) and the least that must land on that side (k).
 * Classic is one coin with k = 1.
 *   win chance  = Σ C(n, i) for i = k…n, ÷ 2ⁿ
 *   multiplier  = RTP ÷ win chance, rounded down to 4 decimals (so every choice returns the RTP, never more)
 * Choices that would pay under 1.0102× are not offered (at 99% that is a win chance over 98%), so the smallest
 * k grows with the coins: 1 up to 5 coins, then 2, 3… The top choice, 20 of 20, pays 1,038,090.24× at 99%.
 */
import { hmacBytes } from './crypto.js';

export type CoinSide = 'heads' | 'tails';
export const COIN_SIDES: CoinSide[] = ['heads', 'tails'];
export const COIN_MAX = 20;
export const COIN_MAX_CHANCE = 0.98;
/** the smallest multiplier a win may pay */
export const COIN_MIN_X = 1.0102;
export const COIN_EDGE = 0.99;

const BINOM: number[][] = (() => {
  const t: number[][] = [[1]];
  for (let n = 1; n <= COIN_MAX; n++) {
    const row = [1];
    for (let k = 1; k < n; k++) row.push(t[n - 1]![k - 1]! + t[n - 1]![k]!);
    row.push(1);
    t.push(row);
  }
  return t;
})();
/** the outcomes (of 2ⁿ) with at least k coins on the player's side */
export function coinWays(n: number, k: number) {
  let s = 0;
  for (let i = k; i <= n; i++) s += BINOM[n]![i]!;
  return s;
}
/** the win chance, 0–1 */
export const coinChance = (n: number, k: number) => coinWays(n, k) / 2 ** n;
/** what a win pays, rounded down to 4 decimals */
export const coinMultiplier = (n: number, k: number, rtp = COIN_EDGE) => Math.floor(((rtp * 2 ** n) / coinWays(n, k)) * 10000 + 1e-7) / 10000;
/** the exact return of a choice: chance × multiplier */
export const coinRtpOf = (n: number, k: number, rtp = COIN_EDGE) => coinChance(n, k) * coinMultiplier(n, k, rtp);
/** the highest win chance offered at an RTP: 98%, or less when the RTP is lower, so a win always pays 1.0102× or more */
export const coinMaxChance = (rtp = COIN_EDGE) => Math.min(COIN_MAX_CHANCE, rtp / COIN_MIN_X + 1e-12);
/** the smallest k offered for n coins */
export function coinMinK(n: number, rtp = COIN_EDGE) {
  let k = 1;
  while (k < n && coinChance(n, k) > coinMaxChance(rtp)) k++;
  return k;
}
export const COIN_MAX_X = coinMultiplier(COIN_MAX, COIN_MAX);

export function coinValid(side: unknown, n: unknown, k: unknown, rtp = COIN_EDGE): boolean {
  if (!COIN_SIDES.includes(side as CoinSide)) return false;
  if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > COIN_MAX) return false;
  if (!Number.isInteger(k) || (k as number) > (n as number)) return false;
  return (k as number) >= coinMinK(n as number, rtp);
}

export async function coinflipInt(serverSeed: string, clientSeed: string, nonce: number) {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  return new DataView(h.buffer).getUint32(0);
}
/** how each coin landed, first to last: true = heads */
export const coinFaces = (int: number, n: number) => Array.from({ length: n }, (_, i) => ((int >>> (31 - i)) & 1) === 1);
/** how many coins landed on the player's side */
export const coinHits = (int: number, n: number, side: CoinSide) => coinFaces(int, n).filter((h) => h === (side === 'heads')).length;
/** the faces as a tag-friendly string: H and T */
export const coinFacesText = (faces: boolean[]) => faces.map((h) => (h ? 'H' : 'T')).join('');
