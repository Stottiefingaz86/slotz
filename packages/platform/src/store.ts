import type { Coll, Collections } from './types.js';

export interface ListQuery<T> {
  /** equality filters on top-level fields */
  where?: Partial<T>;
  /** createdAt/at/day lower bound (inclusive), compared on the `sortKey` field */
  from?: number | string;
  to?: number | string;
  /** newest first by sortKey (default true) */
  desc?: boolean;
  limit?: number;
  offset?: number;
}

/** Field each collection sorts and ranges on. */
export const SORT_KEY: { [K in Coll]: keyof Collections[K] & string } = {
  operators: 'createdAt',
  games: 'releasedAt',
  players: 'lastSeenAt',
  sessions: 'createdAt',
  seeds: 'id',
  rounds: 'createdAt',
  txs: 'createdAt',
  accounts: 'id',
  stats: 'day',
  admins: 'createdAt',
  adminSessions: 'expiresAt',
  audit: 'at',
  settings: 'id',
  ledger: 'seq',
  heads: 'id',
  recons: 'day',
  freeRounds: 'createdAt',
  hooks: 'createdAt',
  packs: 'sort',
  packOpens: 'createdAt',
  tourEntries: 'joinedAt',
  events: 'at',
  profiles: 'lastActiveAt',
  payments: 'createdAt',
  rains: 'opensAt',
  creds: 'createdAt',
  devices: 'lastAt',
  messages: 'at',
  alerts: 'at',
  visitors: 'firstAt',
  affLogins: 'id',
  links: 'createdAt',
  spend: 'at',
  mails: 'at',
  cxSignals: 'at',
  surveyAnswers: 'at',
  cashRequests: 'createdAt',
  chatLines: 'at',
  raffles: 'drawAt',
  raffleEntries: 'at',
  sportsBets: 'createdAt',
  sportsHist: 'at',
};

/**
 * Storage the platform runs on. Implementations: in-memory (tests), IndexedDB
 * (browser demo) and SQLite (server). All records are plain JSON with an `id`.
 */
export interface Store {
  get<C extends Coll>(c: C, id: string): Promise<Collections[C] | undefined>;
  put<C extends Coll>(c: C, v: Collections[C]): Promise<void>;
  del(c: Coll, id: string): Promise<void>;
  list<C extends Coll>(c: C, q?: ListQuery<Collections[C]>): Promise<Collections[C][]>;
  count(c: Coll, q?: ListQuery<unknown>): Promise<number>;
  /**
   * Run `fn` while holding a named lock. Optional: stores shared by several
   * server instances (Postgres) implement it; otherwise the platform locks in-process.
   */
  lock?<T>(key: string, fn: () => Promise<T>): Promise<T>;
  /** short name for health pages ('memory', 'indexeddb', 'sqlite', 'postgres') */
  readonly kind?: string;
}

export function matches<T>(v: T, q: ListQuery<T> | undefined, key: string): boolean {
  if (!q) return true;
  if (q.where) for (const [k, want] of Object.entries(q.where)) if ((v as Record<string, unknown>)[k] !== want) return false;
  const s = (v as Record<string, unknown>)[key] as number | string;
  if (q.from !== undefined && s < q.from) return false;
  if (q.to !== undefined && s > q.to) return false;
  return true;
}

export function sortPage<T>(rows: T[], q: ListQuery<T> | undefined, key: string): T[] {
  const desc = q?.desc ?? true;
  rows.sort((a, b) => {
    const x = (a as Record<string, unknown>)[key] as number | string;
    const y = (b as Record<string, unknown>)[key] as number | string;
    if (x !== y) return x < y ? (desc ? 1 : -1) : desc ? -1 : 1;
    // ties break on id, the same as the SQL stores
    const i = (a as { id?: string }).id ?? '';
    const j = (b as { id?: string }).id ?? '';
    return i < j ? (desc ? 1 : -1) : i > j ? (desc ? -1 : 1) : 0;
  });
  const off = q?.offset ?? 0;
  return q?.limit !== undefined ? rows.slice(off, off + q.limit) : off ? rows.slice(off) : rows;
}

export class MemoryStore implements Store {
  readonly kind = 'memory';
  private data = new Map<Coll, Map<string, unknown>>();
  private coll(c: Coll) {
    let m = this.data.get(c);
    if (!m) this.data.set(c, (m = new Map()));
    return m;
  }
  async get<C extends Coll>(c: C, id: string) {
    const v = this.coll(c).get(id);
    return v ? (structuredClone(v) as Collections[C]) : undefined;
  }
  async put<C extends Coll>(c: C, v: Collections[C]) {
    this.coll(c).set((v as { id: string }).id, structuredClone(v));
  }
  async del(c: Coll, id: string) {
    this.coll(c).delete(id);
  }
  async list<C extends Coll>(c: C, q?: ListQuery<Collections[C]>) {
    const key = SORT_KEY[c];
    const rows = [...this.coll(c).values()].filter((v) => matches(v as Collections[C], q, key)).map((v) => structuredClone(v) as Collections[C]);
    return sortPage(rows, q, key);
  }
  async count(c: Coll, q?: ListQuery<unknown>) {
    const key = SORT_KEY[c];
    let n = 0;
    for (const v of this.coll(c).values()) if (matches(v, q, key)) n++;
    return n;
  }
}
