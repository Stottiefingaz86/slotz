import type { Mode } from './types.js';

/** One weighted row of a game's lookup table. */
export interface LookupRow {
  id: number;
  weight: number;
  payout: number;
  tags: string[];
}

export interface ModeTable {
  /** price of the mode in bets (1 for base, e.g. 75 for a bonus buy) */
  cost: number;
  rtp: number;
  rows: LookupRow[];
  cum: number[];
  total: number;
}

export function makeTable(cost: number, rtp: number, rows: LookupRow[]): ModeTable {
  let acc = 0;
  const cum = rows.map((r) => (acc += r.weight));
  return { cost, rtp, rows, cum, total: acc };
}

export function rowAt(t: ModeTable, ticket: number): LookupRow {
  let lo = 0;
  let hi = t.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ticket < t.cum[mid]!) hi = mid;
    else lo = mid + 1;
  }
  return t.rows[lo]!;
}

/**
 * Where the platform gets a game's maths. The RGS never computes outcomes:
 * it picks a pre-simulated book from the weighted table for the session's RTP variant.
 */
export interface BookSource {
  table(gameId: string, mode: Mode, variant: string): Promise<ModeTable | undefined>;
  /** the event stream of one book, for replays */
  book(gameId: string, mode: Mode, variant: string, id: number): Promise<unknown | undefined>;
  /** a mode's total weight without loading its table (opening a game) */
  total?(gameId: string, mode: Mode, variant: string): Promise<number | undefined>;
}

/** Demo data shape the game clients already ship (books + weights per mode). */
export interface DemoModeData {
  cost: number;
  rtp: number;
  books: { id: number; payout: number; tags: string[]; events: unknown[] }[];
  weights: number[];
}

/** Book source over the clients' demo.json files (one RTP variant per game). */
export class DemoBookSource implements BookSource {
  private tables = new Map<string, ModeTable>();
  private books = new Map<string, Map<number, unknown>>();

  add(gameId: string, variant: string, modes: Partial<Record<Mode, DemoModeData>>) {
    for (const [mode, m] of Object.entries(modes) as [Mode, DemoModeData | undefined][]) {
      if (!m) continue;
      const rows = m.books.map((b, i) => ({ id: b.id, weight: m.weights[i]!, payout: b.payout, tags: b.tags }));
      this.tables.set(`${gameId}|${mode}|${variant}`, makeTable(m.cost, m.rtp, rows));
      this.books.set(`${gameId}|${mode}|${variant}`, new Map(m.books.map((b) => [b.id, b])));
    }
  }

  has(gameId: string) {
    for (const k of this.tables.keys()) if (k.startsWith(gameId + '|')) return true;
    return false;
  }

  async table(gameId: string, mode: Mode, variant: string) {
    return this.tables.get(`${gameId}|${mode}|${variant}`) ?? this.firstVariant(gameId, mode);
  }

  async book(gameId: string, mode: Mode, variant: string, id: number) {
    const k = `${gameId}|${mode}|${variant}`;
    const m = this.books.get(k) ?? [...this.books.entries()].find(([key]) => key.startsWith(`${gameId}|${mode}|`))?.[1];
    return m?.get(id);
  }

  private firstVariant(gameId: string, mode: Mode) {
    for (const [k, t] of this.tables) if (k.startsWith(`${gameId}|${mode}|`)) return t;
    return undefined;
  }
}
