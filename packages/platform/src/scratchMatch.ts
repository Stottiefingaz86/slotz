/**
 * Scratch card type "match3" (Gold Bullion): nine gold bars and a vault bonus.
 *   - Each bar is stamped with a prize. Find the same prize on 3 bars: win it (at most one triple).
 *   - VAULT BONUS: a key wins the prize shown in the vault; a padlock wins nothing.
 *
 * Same method as the other cards: the win (bars + vault) is drawn first from a fixed series of
 * 10,000,000 cards, then the card is printed to pay exactly that. matchPay() reads the printed card
 * by the rules; tests check it always equals the drawn win. RTP 92.00% exactly, 1 in 3.30 wins.
 */
import { SeedStream } from './scratch.js';

/** the prizes that can be stamped on a bar or shown in the vault, × stake */
export const MATCH_PRIZES = [10000, 1000, 500, 200, 100, 50, 25, 20, 10, 5, 4, 3, 2, 1] as const;
export const MATCH_BARS = 9;
export const MATCH_SERIES_SIZE = 10_000_000;
export const MATCH_MAX_X = 10000;

/** every winning card in a series of 10,000,000: the bars' prize (m), the vault's prize (v), how many cards */
export const MATCH_SERIES: { m: number; v: number; count: number }[] = [
  { m: 10000, v: 0, count: 10 },
  { m: 1000, v: 0, count: 60 },
  { m: 0, v: 1000, count: 40 },
  { m: 500, v: 0, count: 150 },
  { m: 0, v: 500, count: 100 },
  { m: 200, v: 0, count: 600 },
  { m: 100, v: 100, count: 300 },
  { m: 100, v: 0, count: 2_500 },
  { m: 50, v: 50, count: 1_000 },
  { m: 50, v: 0, count: 6_000 },
  { m: 25, v: 25, count: 3_000 },
  { m: 25, v: 0, count: 12_000 },
  { m: 20, v: 5, count: 4_000 },
  { m: 20, v: 0, count: 20_000 },
  { m: 10, v: 10, count: 10_000 },
  { m: 10, v: 0, count: 60_000 },
  { m: 5, v: 5, count: 30_000 },
  { m: 5, v: 0, count: 150_000 },
  { m: 0, v: 5, count: 50_000 },
  { m: 4, v: 1, count: 40_000 },
  { m: 4, v: 0, count: 150_000 },
  { m: 3, v: 0, count: 250_000 },
  { m: 2, v: 1, count: 100_000 },
  { m: 2, v: 0, count: 700_000 },
  { m: 1, v: 1, count: 300_000 },
  { m: 1, v: 0, count: 800_000 },
  { m: 0, v: 1, count: 345_000 },
];
const WINNERS = MATCH_SERIES.reduce((a, r) => a + r.count, 0);
export const MATCH_LOSERS = MATCH_SERIES_SIZE - WINNERS;
export const MATCH_RTP = MATCH_SERIES.reduce((a, r) => a + r.count * (r.m + r.v), 0) / MATCH_SERIES_SIZE;
export const MATCH_HIT = WINNERS / MATCH_SERIES_SIZE;

export interface MatchCard {
  type: 'match3';
  /** the prize stamped on each of the nine bars, × stake */
  bars: number[];
  /** the vault: a key wins the prize shown */
  vault: { key: boolean; prize: number };
  /** the drawn win, × stake */
  x: number;
  ticket: number;
}

export function matchWinAt(ticket: number) {
  let r = ticket;
  for (const row of MATCH_SERIES) {
    if (r < row.count) return row;
    r -= row.count;
  }
  return null;
}

/** how often each prize turns up on a bar that isn't the winning triple (big ones tease) */
const FILL_W: Record<number, number> = { 10000: 3, 1000: 4, 500: 5, 200: 6, 100: 7, 50: 8, 25: 8, 20: 8, 10: 9, 5: 9, 4: 8, 3: 8, 2: 8, 1: 8 };
const VAULT_W: Record<number, number> = { 10000: 2, 1000: 4, 500: 5, 200: 6, 100: 8, 50: 9, 25: 10, 20: 10, 10: 10, 5: 9, 4: 7, 3: 7, 2: 6, 1: 6 };

/** Print the card for (serverSeed, clientSeed, nonce). forceTicket: tests only. */
export async function matchCard(serverSeed: string, clientSeed: string, nonce: number, forceTicket?: number): Promise<MatchCard> {
  const rng = new SeedStream(serverSeed, clientSeed, nonce);
  const drawn = await rng.below(MATCH_SERIES_SIZE);
  const ticket = forceTicket ?? drawn;
  const row = matchWinAt(ticket);
  const m = row?.m ?? 0;
  const v = row?.v ?? 0;
  const bars: number[] = m ? [m, m, m] : [];
  // the rest: any other prize, never three of one
  const count = new Map<number, number>();
  const pool = MATCH_PRIZES.filter((p) => p !== m);
  while (bars.length < MATCH_BARS) {
    const ok = pool.filter((p) => (count.get(p) ?? 0) < 2);
    const p = await rng.weighted(ok, ok.map((o) => FILL_W[o]!));
    count.set(p, (count.get(p) ?? 0) + 1);
    bars.push(p);
  }
  await rng.shuffle(bars);
  const vault = v ? { key: true, prize: v } : { key: false, prize: await rng.weighted([...MATCH_PRIZES], MATCH_PRIZES.map((p) => VAULT_W[p]!)) };
  return { type: 'match3', bars, vault, x: m + v, ticket };
}

/** Read a printed card by the rules: a prize on 3 bars, plus the vault prize if it shows a key. */
export function matchPay(card: Pick<MatchCard, 'bars' | 'vault'>) {
  const n = new Map<number, number>();
  for (const b of card.bars) n.set(b, (n.get(b) ?? 0) + 1);
  const triple = [...n].filter(([, k]) => k >= 3).reduce((a, [p]) => a + p, 0);
  const vault = card.vault.key ? card.vault.prize : 0;
  return { x: triple + vault, triple, vault };
}
