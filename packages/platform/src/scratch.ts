/**
 * Scratch cards: shared maths for the platform (which settles a card) and the client (which prints
 * and scratches it, and re-checks every card after a seed reveal).
 *
 * Game type "numbers" (a National Lottery style card):
 *   - 4 WINNING NUMBERS and 15 YOUR NUMBERS, each of YOUR NUMBERS with a prize under it.
 *   - Match any of YOUR NUMBERS to any WINNING NUMBER: win the prize under it.
 *   - Find a ★: win the prize under it instantly.
 *   - Find a ◆: win ALL 15 prizes (on those cards nothing else wins).
 *
 * How a card is made (all from the player's seeds, so it can be re-made after a reveal):
 *   1. The win is drawn first from a fixed series of 10,000,000 cards (SCRATCH_SERIES): an exact
 *      uniform pick by rejection sampling, so the RTP is exactly the series' RTP (92.00%).
 *   2. The card is then printed to pay exactly that win: the winning prizes go on matched numbers,
 *      stars or a ◆; every other spot gets a number that matches nothing and a decoy prize.
 *   3. scratchPay() reads the printed card by the rules above. Settlement pays scratchPay(card), and
 *      the tests check it always equals the drawn win.
 *
 * Random stream: HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${block}`), 8 × 32-bit words per block.
 */
import { hmacBytes } from './crypto.js';

export const SCRATCH_SERIES_SIZE = 10_000_000;
export const SCRATCH_NUMBERS = 40;
export const SCRATCH_WINNING = 4;
export const SCRATCH_SPOTS = 15;

/** every prize that can be printed on a card, as a multiple of the stake */
export const SCRATCH_PRIZES = [1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 100, 250, 500, 1000, 10000] as const;
export const SCRATCH_MAX_X = 10000;

/**
 * The series: how many cards in every 10,000,000 pay each total. Totals are always a printable prize.
 * RTP = Σ count × x / 10,000,000 = 92.00% exactly. Cards that win: 3,325,260 (1 in 3.01).
 */
export const SCRATCH_SERIES: { x: number; count: number }[] = [
  { x: 10000, count: 10 },
  { x: 1000, count: 100 },
  { x: 500, count: 250 },
  { x: 250, count: 400 },
  { x: 100, count: 3_500 },
  { x: 50, count: 9_000 },
  { x: 25, count: 8_000 },
  { x: 20, count: 25_000 },
  { x: 15, count: 20_000 },
  { x: 10, count: 75_000 },
  { x: 5, count: 235_000 },
  { x: 4, count: 150_000 },
  { x: 3, count: 350_000 },
  { x: 2, count: 950_000 },
  { x: 1, count: 1_500_000 },
];
const WINNERS = SCRATCH_SERIES.reduce((a, r) => a + r.count, 0);
/** losing cards fill the rest of the series */
export const SCRATCH_LOSERS = SCRATCH_SERIES_SIZE - WINNERS;
export const SCRATCH_RTP = SCRATCH_SERIES.reduce((a, r) => a + r.count * r.x, 0) / SCRATCH_SERIES_SIZE;
export const SCRATCH_HIT = WINNERS / SCRATCH_SERIES_SIZE;

/** totals that may be paid by a ◆ (all 15 prizes, each at least 1×) */
const WIN_ALL_TOTALS = new Set([15, 20, 25, 50, 100, 250, 500, 1000]);

export type SpotKind = 'num' | 'star' | 'all';
export interface ScratchSpot {
  kind: SpotKind;
  /** the printed number (kind 'num') */
  n?: number;
  /** prize under the spot, × stake */
  prize: number;
}
export interface ScratchCard {
  winning: number[];
  spots: ScratchSpot[];
  /** the drawn win, × stake (0 for a losing card) */
  x: number;
  /** position of the draw in the series, 0 … 9,999,999 */
  ticket: number;
}

/** A deterministic stream of 32-bit words from the player's seeds. */
export class SeedStream {
  private block = 0;
  private words: number[] = [];
  constructor(
    private serverSeed: string,
    private clientSeed: string,
    private nonce: number,
  ) {}
  async u32() {
    if (!this.words.length) {
      const h = await hmacBytes(this.serverSeed, `${this.clientSeed}:${this.nonce}:${this.block++}`);
      const v = new DataView(h.buffer);
      for (let i = 0; i < 8; i++) this.words.push(v.getUint32(i * 4));
    }
    return this.words.shift()!;
  }
  /** exact uniform integer in [0, n) by rejection */
  async below(n: number) {
    const lim = Math.floor(2 ** 32 / n) * n;
    for (;;) {
      const w = await this.u32();
      if (w < lim) return w % n;
    }
  }
  async pick<T>(list: readonly T[]) {
    return list[await this.below(list.length)]!;
  }
  /** pick by integer weights */
  async weighted<T>(items: readonly T[], weights: readonly number[]) {
    const tot = weights.reduce((a, b) => a + b, 0);
    let r = await this.below(tot);
    for (let i = 0; i < items.length; i++) {
      r -= weights[i]!;
      if (r < 0) return items[i]!;
    }
    return items[items.length - 1]!;
  }
  async shuffle<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = await this.below(i + 1);
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  }
}

/** the series index → win (× stake); index ≥ winners is a losing card */
export function scratchWinAt(ticket: number) {
  let r = ticket;
  for (const row of SCRATCH_SERIES) {
    if (r < row.count) return row.x;
    r -= row.count;
  }
  return 0;
}

/** decoy prizes for spots that do not win: mostly small, the big ones often enough to tease */
const DECOY_W = [10, 10, 8, 6, 8, 7, 4, 5, 3, 4, 3, 2, 2, 2, 1];

/**
 * k prizes from SCRATCH_PRIZES summing to total: start every spot at 1×, then raise random spots
 * to bigger printable prizes until the total is reached. Returns null if it gets stuck.
 */
async function splitInto(rng: SeedStream, total: number, k: number) {
  if (k > total) return null;
  const v = Array.from({ length: k }, () => 1);
  let left = total - k;
  for (let guard = 0; left > 0 && guard < 400; guard++) {
    const i = await rng.below(k);
    const ups = SCRATCH_PRIZES.filter((p) => p > v[i]! && p - v[i]! <= left);
    if (!ups.length) {
      if (v.every((x) => !SCRATCH_PRIZES.some((p) => p > x && p - x <= left))) return null;
      continue;
    }
    const p = await rng.pick(ups);
    left -= p - v[i]!;
    v[i] = p;
  }
  return left === 0 ? v : null;
}

/** Print the card for (serverSeed, clientSeed, nonce). */
export async function scratchCard(serverSeed: string, clientSeed: string, nonce: number, forceTicket?: number): Promise<ScratchCard> {
  const rng = new SeedStream(serverSeed, clientSeed, nonce);
  const drawn = await rng.below(SCRATCH_SERIES_SIZE);
  const ticket = forceTicket ?? drawn; // forceTicket: tests only, to print every win in the series
  const x = scratchWinAt(ticket);

  // winning numbers: 4 distinct of 1–40
  const pool = await rng.shuffle(Array.from({ length: SCRATCH_NUMBERS }, (_, i) => i + 1));
  const winning = pool.slice(0, SCRATCH_WINNING);
  const others = pool.slice(SCRATCH_WINNING); // never match
  const spots: ScratchSpot[] = [];

  // how the win is printed: parts (one prize per winning spot), or ◆ for all 15
  let parts: number[] | null = null;
  let winAll = false;
  if (x > 0) {
    if (WIN_ALL_TOTALS.has(x) && (await rng.below(100)) < 22) {
      const all = await splitInto(rng, x, SCRATCH_SPOTS);
      if (all) {
        winAll = true;
        parts = all;
      }
    }
    if (!parts) {
      const ks = [1, 2, 3, 4, 5, 6].filter((k) => k <= x);
      const kw = [50, 24, 13, 7, 4, 2].slice(0, ks.length);
      for (let tries = 0; !parts && tries < 12; tries++) parts = await splitInto(rng, x, await rng.weighted(ks, kw));
      if (!parts) parts = [x]; // every total is itself a printable prize
    }
  }

  const decoy = () => rng.weighted(SCRATCH_PRIZES, DECOY_W);
  if (winAll) {
    const at = await rng.below(SCRATCH_SPOTS);
    let o = 0;
    for (let i = 0; i < SCRATCH_SPOTS; i++) spots.push(i === at ? { kind: 'all', prize: parts![i]! } : { kind: 'num', n: others[o++]!, prize: parts![i]! });
  } else {
    const p = parts ?? [];
    // stars: each part has a 1 in 5 chance, and any parts beyond the 4 winning numbers must be stars
    const star: boolean[] = [];
    for (let i = 0; i < p.length; i++) star.push((await rng.below(5)) === 0);
    for (let i = 0; star.filter((s) => !s).length > SCRATCH_WINNING; i++) star[i] = true;
    const pos = (await rng.shuffle(Array.from({ length: SCRATCH_SPOTS }, (_, i) => i))).slice(0, p.length);
    const hits = await rng.shuffle([...winning]);
    let h = 0;
    let o = 0;
    for (let i = 0; i < SCRATCH_SPOTS; i++) {
      const w = pos.indexOf(i);
      if (w >= 0) spots.push(star[w] ? { kind: 'star', prize: p[w]! } : { kind: 'num', n: hits[h++]!, prize: p[w]! });
      else spots.push({ kind: 'num', n: others[o++]!, prize: await decoy() });
    }
  }
  return { winning, spots, x, ticket };
}

/** Read a printed card by the rules: what it pays, × stake, and which spots win. */
export function scratchPay(card: Pick<ScratchCard, 'winning' | 'spots'>) {
  if (card.spots.some((s) => s.kind === 'all')) return { x: card.spots.reduce((a, s) => a + s.prize, 0), wins: card.spots.map((_, i) => i), winAll: true };
  const wins = card.spots.map((s, i) => ((s.kind === 'star' || (s.kind === 'num' && card.winning.includes(s.n!))) ? i : -1)).filter((i) => i >= 0);
  return { x: wins.reduce((a, i) => a + card.spots[i]!.prize, 0), wins, winAll: false };
}

/** short printed captions under numbers and prizes, like a real ticket's verification text */
const ONES = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVN', 'TWLV', 'THRTN', 'FORTN', 'FIFTN', 'SIXTN', 'SVNTN', 'EGHTN', 'NINTN'];
export function numberCaption(n: number) {
  if (n < 20) return ONES[n]!;
  const t = ['', '', 'TW', 'TH', 'FO'][Math.floor(n / 10)]!;
  const u = n % 10;
  return u ? t + ['', 'ONE', 'TWO', 'THR', 'FOR', 'FIV', 'SIX', 'SVN', 'EGT', 'NIN'][u] : t + 'NTY';
}
export function prizeCaption(x: number) {
  return ({ 1: 'ONE', 2: 'TWO', 3: 'THREE', 4: 'FOUR', 5: 'FIVE', 10: 'TEN', 15: 'FIFTN', 20: 'TWNTY', 25: 'TWFIV', 50: 'FIFTY', 100: 'HUNDR', 250: 'TWFTY', 500: 'FVHND', 1000: 'THSND', 10000: 'TNTHS' } as Record<number, string>)[x] ?? String(x);
}
