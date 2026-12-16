import { DatabaseSync } from 'node:sqlite';
import { matches, sortPage, SORT_KEY, type ListQuery, type Store } from '../../../packages/platform/src/store.js';
import type { Coll, Collections } from '../../../packages/platform/src/types.js';

const COLLS = Object.keys(SORT_KEY) as Coll[];
/** columns pulled out of the JSON for indexed filtering */
const INDEXED = ['operatorId', 'playerId', 'gameId', 'status', 'day', 'roundId', 'campaignId'] as const;

/**
 * SQLite store (node:sqlite, no native deps). One table per collection:
 * id, sort key, a few indexed columns, and the JSON document.
 * Swap for Postgres in production by implementing the same Store interface.
 */
export class SqliteStore implements Store {
  readonly kind = 'sqlite';
  private db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;');
    for (const c of COLLS) {
      this.db.exec(`CREATE TABLE IF NOT EXISTS "${c}" (id TEXT PRIMARY KEY, sk, ${INDEXED.map((k) => `"${k}" TEXT`).join(', ')}, doc TEXT NOT NULL)`);
      // columns added after a database was created: add and backfill from the JSON
      const have = new Set((this.db.prepare(`PRAGMA table_info("${c}")`).all() as { name: string }[]).map((r) => r.name));
      for (const k of INDEXED)
        if (!have.has(k)) {
          this.db.exec(`ALTER TABLE "${c}" ADD COLUMN "${k}" TEXT`);
          this.db.exec(`UPDATE "${c}" SET "${k}" = json_extract(doc, '$.${k}')`);
        }
      this.db.exec(`CREATE INDEX IF NOT EXISTS "${c}_sk" ON "${c}"(sk)`);
      for (const k of INDEXED) this.db.exec(`CREATE INDEX IF NOT EXISTS "${c}_${k}" ON "${c}"("${k}")`);
    }
  }

  async get<C extends Coll>(c: C, id: string) {
    const row = this.db.prepare(`SELECT doc FROM "${c}" WHERE id = ?`).get(id) as { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as Collections[C]) : undefined;
  }

  async put<C extends Coll>(c: C, v: Collections[C]) {
    const o = v as unknown as Record<string, unknown>;
    this.db
      .prepare(`INSERT INTO "${c}" (id, sk, ${INDEXED.map((k) => `"${k}"`).join(', ')}, doc) VALUES (?, ?, ${INDEXED.map(() => '?').join(', ')}, ?) ON CONFLICT(id) DO UPDATE SET sk=excluded.sk, ${INDEXED.map((k) => `"${k}"=excluded."${k}"`).join(', ')}, doc=excluded.doc`)
      .run(String(o.id), (o[SORT_KEY[c]] as string | number) ?? null, ...INDEXED.map((k) => (o[k] == null ? null : String(o[k]))), JSON.stringify(v));
  }

  async del(c: Coll, id: string) {
    this.db.prepare(`DELETE FROM "${c}" WHERE id = ?`).run(id);
  }

  async list<C extends Coll>(c: C, q?: ListQuery<Collections[C]>) {
    // push indexed equality + range filters into SQL, finish the rest in JS
    const where: string[] = [];
    const args: (string | number)[] = [];
    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(q?.where ?? {})) {
      if ((INDEXED as readonly string[]).includes(k) && v != null) {
        where.push(`"${k}" = ?`);
        args.push(String(v));
      } else rest[k] = v;
    }
    if (q?.from !== undefined) {
      where.push('sk >= ?');
      args.push(q.from);
    }
    if (q?.to !== undefined) {
      where.push('sk <= ?');
      args.push(q.to);
    }
    const desc = q?.desc ?? true;
    const simple = Object.keys(rest).length === 0;
    const limit = simple && q?.limit !== undefined ? ` LIMIT ${Math.floor(q.limit)} OFFSET ${Math.floor(q.offset ?? 0)}` : '';
    const rows = this.db.prepare(`SELECT doc FROM "${c}"${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY sk ${desc ? 'DESC' : 'ASC'}${limit}`).all(...args) as { doc: string }[];
    const docs = rows.map((r) => JSON.parse(r.doc) as Collections[C]);
    if (simple) return docs;
    const key = SORT_KEY[c];
    return sortPage(docs.filter((d) => matches(d, { where: rest as Partial<Collections[C]> }, key)), q, key);
  }

  async count(c: Coll, q?: ListQuery<unknown>) {
    if (!q) return (this.db.prepare(`SELECT COUNT(*) n FROM "${c}"`).get() as { n: number }).n;
    return (await this.list(c, q as never)).length;
  }

  transaction<T>(fn: () => T) {
    this.db.exec('BEGIN');
    try {
      const r = fn();
      this.db.exec('COMMIT');
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
}
