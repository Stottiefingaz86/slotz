/**
 * Roulette (European, single zero): shared maths for the platform (which settles spins) and the client
 * (which lays out the table and re-checks every spin after a seed reveal).
 *
 * Pocket: first 32 bits of HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`) → n, pocket = ⌊n × 37 / 2³²⌋,
 * so 0 to 36, each equally likely. Every bet returns 36/37 (97.30%).
 *
 * A bet is a key and an amount. Keys (the table: three columns, twelve streets; 1 is bottom-left):
 *   n:17            straight up        returns 36×
 *   split:17-20     two neighbours     18×   (side by side, one above the other, or 0 with 1, 2 or 3)
 *   street:6        3 numbers, row 6   12×   (16, 17, 18)
 *   trio:1 / trio:2 0-1-2 / 0-2-3      12×
 *   corner:16       4 numbers          9×    (16, 17, 19, 20: the corner's lowest number)
 *   basket          0-1-2-3            9×
 *   line:6          2 streets          6×    (streets 6 and 7: 16 to 21)
 *   dozen:1|2|3     1–12, 13–24, 25–36 3×
 *   col:1|2|3       1, 4 … 34 / 2 … 35 / 3 … 36   3×
 *   red, black, odd, even, low (1–18), high (19–36)   2×
 */
import { hmacBytes } from './crypto.js';

export const ROULETTE_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
/** the European wheel, clockwise from 0 */
export const ROULETTE_WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const ROULETTE_RTP = 36 / 37;
export const ROULETTE_MAX_BETS = 60;

export type RouletteBet = { key: string; amount: number };

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** the numbers a bet covers, or null if the key isn't a legal bet */
export function rouletteCovers(key: string): number[] | null {
  const [kind, arg] = key.split(':') as [string, string | undefined];
  const int = (s?: string) => (s !== undefined && /^\d+$/.test(s) ? Number(s) : NaN);
  switch (kind) {
    case 'n': {
      const x = int(arg);
      return x >= 0 && x <= 36 ? [x] : null;
    }
    case 'split': {
      const [a, b] = (arg ?? '').split('-').map(int) as [number, number];
      if (!(a >= 0 && b <= 36 && a < b)) return null;
      if (a === 0) return b <= 3 ? [0, b] : null;
      if (b - a === 3) return [a, b];
      if (b - a === 1 && a % 3 !== 0) return [a, b];
      return null;
    }
    case 'street': {
      const s = int(arg);
      return s >= 1 && s <= 12 ? range(3 * s - 2, 3 * s) : null;
    }
    case 'trio': {
      const t = int(arg);
      return t === 1 ? [0, 1, 2] : t === 2 ? [0, 2, 3] : null;
    }
    case 'corner': {
      const a = int(arg);
      return a >= 1 && a <= 32 && a % 3 !== 0 ? [a, a + 1, a + 3, a + 4] : null;
    }
    case 'basket':
      return arg === undefined ? [0, 1, 2, 3] : null;
    case 'line': {
      const s = int(arg);
      return s >= 1 && s <= 11 ? range(3 * s - 2, 3 * s + 3) : null;
    }
    case 'dozen': {
      const d = int(arg);
      return d >= 1 && d <= 3 ? range(12 * d - 11, 12 * d) : null;
    }
    case 'col': {
      const c = int(arg);
      return c >= 1 && c <= 3 ? range(0, 11).map((i) => 3 * i + c) : null;
    }
    case 'red':
    case 'black':
      return arg === undefined ? range(1, 36).filter((x) => ROULETTE_RED.has(x) === (kind === 'red')) : null;
    case 'odd':
    case 'even':
      return arg === undefined ? range(1, 36).filter((x) => x % 2 === (kind === 'odd' ? 1 : 0)) : null;
    case 'low':
      return arg === undefined ? range(1, 18) : null;
    case 'high':
      return arg === undefined ? range(19, 36) : null;
  }
  return null;
}
/** what a winning bet returns, stake included (36 ÷ numbers covered) */
export const roulettePays = (key: string) => {
  const c = rouletteCovers(key);
  return c ? 36 / c.length : 0;
};
/** a list of bets is valid: legal keys, positive amounts, no repeats, not too many */
export function rouletteValid(bets: RouletteBet[]) {
  if (!bets.length || bets.length > ROULETTE_MAX_BETS) return false;
  const seen = new Set<string>();
  for (const b of bets) {
    if (seen.has(b.key) || !rouletteCovers(b.key) || !(b.amount > 0) || !Number.isFinite(b.amount)) return false;
    seen.add(b.key);
  }
  return true;
}
export const rouletteTotal = (bets: RouletteBet[]) => bets.reduce((a, b) => a + b.amount, 0);
/** what the bets return on a pocket */
export function rouletteReturn(bets: RouletteBet[], pocket: number) {
  return bets.reduce((a, b) => a + (rouletteCovers(b.key)!.includes(pocket) ? b.amount * roulettePays(b.key) : 0), 0);
}
export const rouletteColour = (x: number) => (x === 0 ? 'green' : ROULETTE_RED.has(x) ? 'red' : 'black');

export async function rouletteInt(serverSeed: string, clientSeed: string, nonce: number) {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  return ((h[0]! << 24) | (h[1]! << 16) | (h[2]! << 8) | h[3]!) >>> 0;
}
export const roulettePocket = (n: number) => Math.floor((n * 37) / 2 ** 32);

/** bets in a round's tags: "bets:key=amount,key=amount" */
export const rouletteBetsTag = (bets: RouletteBet[]) => bets.map((b) => `${b.key}=${Math.round(b.amount)}`).join(',');
export const rouletteBetsFromTag = (t: string): RouletteBet[] =>
  t
    ? t.split(',').map((p) => {
        const [key, amount] = p.split('=') as [string, string];
        return { key, amount: Number(amount) };
      })
    : [];
