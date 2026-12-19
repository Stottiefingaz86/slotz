import { SORT_KEY, type ListQuery, type Store } from '../../../packages/platform/src/store.js';
import type { Coll, Collections } from '../../../packages/platform/src/types.js';

const COLLS = Object.keys(SORT_KEY) as Coll[];
/** fields pulled out of the document into indexed columns */
const INDEXED = ['operatorId', 'playerId', 'gameId', 'status', 'day', 'roundId', 'campaignId'] as const;
/** collections whose sort key is text (dates, ids); the rest sort on epoch milliseconds / sequence numbers */
const TEXT_SK = new Set<Coll>(['games', 'seeds', 'accounts', 'stats', 'settings', 'heads', 'recons', 'affLogins']);

/** Anything with pg's `query(text, params) → { rows }`: a pg Pool, or PGlite in tests. */
export interface SqlRunner {
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: R[] }>;
}

/** A pg Pool that can lend a dedicated connection (for advisory locks). */
export interface SqlPool extends SqlRunner {
  connect(): Promise<SqlRunner & { release(): void }>;
}

const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;

/**
 * Postgres store for production. One table per collection:
 * id, sort key, indexed columns, and the JSONB document. Locks are Postgres
 * advisory locks, so several RGS instances can share one database.
 */
export class PgStore implements Store {
  readonly kind = 'postgres';
  constructor(private db: SqlRunner) {}

  /** Create tables and indexes (idempotent). */
  async init() {
    for (const c of COLLS) {
      const t = ident(c);
      await this.db.query(
        `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, sk ${TEXT_SK.has(c) ? 'TEXT' : 'DOUBLE PRECISION'}, ${INDEXED.map((k) => `${ident(k)} TEXT`).join(', ')}, doc JSONB NOT NULL)`,
      );
      await this.db.query(`CREATE INDEX IF NOT EXISTS ${ident(c + '_sk')} ON ${t} (sk)`);
      // locked to everyone but the server's own database user: hosted Postgres (Supabase) can expose tables through a
      // public API key, and row-level security with no policies refuses every row to those roles (the table owner is exempt)
      await this.db.query(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
      for (const k of INDEXED) await this.db.query(`CREATE INDEX IF NOT EXISTS ${ident(`${c}_${k}`)} ON ${t} (${ident(k)}, sk)`);
    }
    // the ledger and audit trail are append-only: refuse updates and deletes at the database
    await this.db.query(`CREATE OR REPLACE FUNCTION slotzi_append_only() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'append-only table: %', TG_TABLE_NAME; END; $$ LANGUAGE plpgsql`);
    for (const c of ['ledger', 'audit']) {
      await this.db.query(`DROP TRIGGER IF EXISTS ${ident(c + '_append_only')} ON ${ident(c)}`);
      await this.db.query(`CREATE TRIGGER ${ident(c + '_append_only')} BEFORE UPDATE OR DELETE ON ${ident(c)} FOR EACH ROW EXECUTE FUNCTION slotzi_append_only()`);
    }
    return this;
  }

  private skOf(c: Coll, v: Record<string, unknown>) {
    const s = v[SORT_KEY[c]];
    if (s == null) return null;
    return TEXT_SK.has(c) ? String(s) : Number(s);
  }

  async get<C extends Coll>(c: C, id: string) {
    const { rows } = await this.db.query<{ doc: Collections[C] }>(`SELECT doc FROM ${ident(c)} WHERE id = $1`, [id]);
    return rows[0]?.doc;
  }

  async put<C extends Coll>(c: C, v: Collections[C]) {
    const o = v as unknown as Record<string, unknown>;
    const cols = ['id', 'sk', ...INDEXED, 'doc'];
    const vals = [String(o.id), this.skOf(c, o), ...INDEXED.map((k) => (o[k] == null ? null : String(o[k]))), JSON.stringify(v)];
    const append = c === 'ledger' || c === 'audit';
    await this.db.query(
      `INSERT INTO ${ident(c)} (${cols.map(ident).join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})` +
        (append ? '' : ` ON CONFLICT (id) DO UPDATE SET ${cols.slice(1).map((k) => `${ident(k)} = excluded.${ident(k)}`).join(', ')}`),
      vals,
    );
  }

  async del(c: Coll, id: string) {
    await this.db.query(`DELETE FROM ${ident(c)} WHERE id = $1`, [id]);
  }

  private where(c: Coll, q: ListQuery<unknown> | undefined) {
    const parts: string[] = [];
    const args: unknown[] = [];
    for (const [k, v] of Object.entries((q?.where ?? {}) as Record<string, unknown>)) {
      if (v === undefined) continue;
      if ((INDEXED as readonly string[]).includes(k) && v !== null) {
        args.push(String(v));
        parts.push(`${ident(k)} = $${args.length}`);
      } else {
        // any other field: compare inside the document (works for strings, numbers and booleans)
        args.push(JSON.stringify(v));
        parts.push(`doc -> $${args.length + 1} = $${args.length}::jsonb`);
        args.push(k);
      }
    }
    const cast = (x: number | string) => (TEXT_SK.has(c) ? String(x) : Number(x));
    if (q?.from !== undefined) {
      args.push(cast(q.from));
      parts.push(`sk >= $${args.length}`);
    }
    if (q?.to !== undefined) {
      args.push(cast(q.to));
      parts.push(`sk <= $${args.length}`);
    }
    return { sql: parts.length ? ' WHERE ' + parts.join(' AND ') : '', args };
  }

  async list<C extends Coll>(c: C, q?: ListQuery<Collections[C]>) {
    const { sql, args } = this.where(c, q as ListQuery<unknown>);
    const desc = q?.desc ?? true;
    let tail = ` ORDER BY sk ${desc ? 'DESC' : 'ASC'} NULLS LAST, id ${desc ? 'DESC' : 'ASC'}`;
    if (q?.limit !== undefined) tail += ` LIMIT ${Math.max(0, Math.floor(q.limit))}`;
    if (q?.offset) tail += ` OFFSET ${Math.max(0, Math.floor(q.offset))}`;
    const { rows } = await this.db.query<{ doc: Collections[C] }>(`SELECT doc FROM ${ident(c)}${sql}${tail}`, args);
    return rows.map((r) => r.doc);
  }

  async count(c: Coll, q?: ListQuery<unknown>) {
    const { sql, args } = this.where(c, q);
    const { rows } = await this.db.query<{ n: string | number }>(`SELECT COUNT(*) AS n FROM ${ident(c)}${sql}`, args);
    return Number(rows[0]?.n ?? 0);
  }

  /** Advisory lock held on a dedicated connection for the length of `fn` (when the runner is a pool). */
  async lock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const pool = this.db as Partial<SqlPool>;
    if (typeof pool.connect !== 'function') return fn();
    const conn = await pool.connect();
    try {
      await conn.query('SELECT pg_advisory_lock(hashtextextended($1, 0))', [key]);
      try {
        return await fn();
      } finally {
        await conn.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [key]);
      }
    } finally {
      conn.release();
    }
  }
}
