import { closeSync, createReadStream, existsSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { makeTable, type BookSource, type LookupRow, type ModeTable } from '../../../packages/platform/src/books.js';
import type { Mode } from '../../../packages/platform/src/types.js';

interface BuildIndex {
  game: string;
  modes: Partial<Record<Mode, { cost: number; books: string; lookup: string; rtp: number; lookupSha256?: string }>>;
}

/**
 * Full maths from each game's build folder (games/<id>/build): lookup tables in
 * memory, books unpacked once to a cache file with a byte-offset index so any
 * book can be read for a replay without holding millions in memory.
 * Variants: build/ is the default variant; build-<variant>/ adds more (e.g. build-94).
 */
export class BuildBookSource implements BookSource {
  private tables = new Map<string, ModeTable>();
  private offsets = new Map<string, { file: string; ids: Uint32Array; offs: Float64Array; lens: Uint32Array }>();
  private pending = new Map<string, Promise<void>>();

  constructor(private gamesDir: string, private cacheDir: string, private defaultVariant = '96') {}

  private dir(gameId: string, variant: string) {
    const v = join(this.gamesDir, gameId, `build-${variant}`);
    return existsSync(v) ? v : join(this.gamesDir, gameId, 'build');
  }

  private index(gameId: string, variant: string): BuildIndex | undefined {
    const p = join(this.dir(gameId, variant), 'index.json');
    return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as BuildIndex) : undefined;
  }

  async table(gameId: string, mode: Mode, variant = this.defaultVariant) {
    const key = `${gameId}|${mode}|${variant}`;
    const hit = this.tables.get(key);
    if (hit) return hit;
    const ix = this.index(gameId, variant);
    const m = ix?.modes[mode];
    if (!m) return undefined;
    const raw = readFileSync(join(this.dir(gameId, variant), m.lookup));
    // the certified maths: a lookup table that does not match its recorded hash is never used
    if (m.lookupSha256 && createHash('sha256').update(raw).digest('hex') !== m.lookupSha256) {
      console.error(`[books] ${gameId}/${mode}/${variant}: lookup table does not match its sha256; refusing to load it`);
      return undefined;
    }
    // rows with the same tags share one array (a game has a handful of tag sets across hundreds of thousands of rows)
    const NONE: string[] = [];
    const tagSets = new Map<string, string[]>();
    const rows: LookupRow[] = raw
      .toString('utf8')
      .split('\n')
      .slice(1)
      .filter(Boolean)
      .map((l) => {
        const [id, weight, payout, tags] = l.split(',');
        let t = NONE;
        if (tags) {
          t = tagSets.get(tags) ?? tags.split('|');
          tagSets.set(tags, t);
        }
        return { id: Number(id), weight: Number(weight), payout: Number(payout), tags: t };
      });
    const t = makeTable(m.cost, m.rtp, rows);
    this.tables.set(key, t);
    return t;
  }

  private totals = new Map<string, number>();
  /** a mode's total weight, without building its table (opening a game needs only this) */
  async total(gameId: string, mode: Mode, variant = this.defaultVariant) {
    const key = `${gameId}|${mode}|${variant}`;
    const have = this.tables.get(key)?.total ?? this.totals.get(key);
    if (have !== undefined) return have;
    const ix = this.index(gameId, variant);
    const m = ix?.modes[mode];
    if (!m) return undefined;
    const raw = readFileSync(join(this.dir(gameId, variant), m.lookup), 'utf8');
    let total = 0;
    let at = raw.indexOf('\n') + 1;
    while (at > 0 && at < raw.length) {
      const end = raw.indexOf('\n', at);
      const line = raw.slice(at, end < 0 ? raw.length : end);
      const c1 = line.indexOf(','), c2 = line.indexOf(',', c1 + 1);
      if (c1 > 0) total += Number(line.slice(c1 + 1, c2 < 0 ? line.length : c2));
      if (end < 0) break;
      at = end + 1;
    }
    this.totals.set(key, total);
    return total;
  }

  private async unpack(gameId: string, mode: Mode, variant: string) {
    const key = `${gameId}|${mode}|${variant}`;
    if (this.offsets.has(key)) return;
    let p = this.pending.get(key);
    if (!p) {
      p = (async () => {
        const ix = this.index(gameId, variant);
        const m = ix?.modes[mode];
        if (!m) return;
        const src = join(this.dir(gameId, variant), m.books);
        const outDir = join(this.cacheDir, gameId, variant);
        mkdirSync(outDir, { recursive: true });
        const file = join(outDir, `${mode}.jsonl`);
        // the index is three columns of numbers in a small binary file: id, where the book starts, how long it is
        const idxFile = join(outDir, `${mode}.idx.bin`);
        const fresh = existsSync(idxFile) && existsSync(file) && statSync(idxFile).mtimeMs >= statSync(src).mtimeMs;
        if (!fresh) {
          const out = createWriteStream(file);
          const ids: number[] = [], offs: number[] = [], lens: number[] = [];
          let pos = 0;
          const rl = createInterface({ input: createReadStream(src).pipe(createGunzip()), crlfDelay: Infinity });
          for await (const line of rl) {
            if (!line) continue;
            const id = Number(/"id":(\d+)/.exec(line)?.[1]);
            const buf = Buffer.from(line + '\n');
            ids.push(id);
            offs.push(pos);
            lens.push(buf.length - 1);
            pos += buf.length;
            if (!out.write(buf)) await new Promise((r) => out.once('drain', r));
          }
          await new Promise((r) => out.end(r));
          // sorted by id, so a book is found by binary search
          const order = ids.map((_, i) => i).sort((a, b) => ids[a]! - ids[b]!);
          const n = order.length;
          const bin = Buffer.alloc(4 + n * 16);
          bin.writeUInt32LE(n, 0);
          order.forEach((i, k) => {
            bin.writeUInt32LE(ids[i]! >>> 0, 4 + k * 4);
            bin.writeDoubleLE(offs[i]!, 4 + n * 4 + k * 8);
            bin.writeUInt32LE(lens[i]!, 4 + n * 12 + k * 4);
          });
          writeFileSync(idxFile, bin);
        }
        const bin = readFileSync(idxFile);
        const n = bin.readUInt32LE(0);
        const ab = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
        this.offsets.set(key, { file, ids: new Uint32Array(ab.slice(4, 4 + n * 4)), offs: new Float64Array(ab.slice(4 + n * 4, 4 + n * 12)), lens: new Uint32Array(ab.slice(4 + n * 12, 4 + n * 16)) });
      })();
      this.pending.set(key, p);
    }
    await p;
  }

  async book(gameId: string, mode: Mode, variant = this.defaultVariant, id: number) {
    await this.unpack(gameId, mode, variant);
    const o = this.offsets.get(`${gameId}|${mode}|${variant}`);
    if (!o) return undefined;
    let lo = 0, hi = o.ids.length - 1, k = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (o.ids[mid] === id) {
        k = mid;
        break;
      }
      if (o.ids[mid]! < id) lo = mid + 1;
      else hi = mid - 1;
    }
    if (k < 0) return undefined;
    const len = o.lens[k]!, off = o.offs[k]!;
    const fd = openSync(o.file, 'r');
    try {
      const buf = Buffer.alloc(len);
      readSync(fd, buf, 0, len, off);
      return JSON.parse(buf.toString('utf8'));
    } finally {
      closeSync(fd);
    }
  }

  /** unpack every game up front (server start), so the first replay is instant */
  async warm(gameIds: string[]) {
    for (const g of gameIds) {
      const idx = (() => { try { return this.index(g, this.defaultVariant); } catch { return undefined; } })();
      for (const m of Object.keys(idx?.modes ?? { base: 1, bonusBuy: 1 }) as Mode[]) await this.unpack(g, m, this.defaultVariant).catch(() => undefined);
    }
  }
}
