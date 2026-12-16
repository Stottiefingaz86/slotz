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
  private offsets = new Map<string, { file: string; idx: Map<number, [number, number]> }>();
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
    const rows: LookupRow[] = raw
      .toString('utf8')
      .split('\n')
      .slice(1)
      .filter(Boolean)
      .map((l) => {
        const [id, weight, payout, tags] = l.split(',');
        return { id: Number(id), weight: Number(weight), payout: Number(payout), tags: tags ? tags.split('|') : [] };
      });
    const t = makeTable(m.cost, m.rtp, rows);
    this.tables.set(key, t);
    return t;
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
        const idxFile = join(outDir, `${mode}.idx.json`);
        const fresh = existsSync(idxFile) && statSync(idxFile).mtimeMs >= statSync(src).mtimeMs;
        if (!fresh) {
          const out = createWriteStream(file);
          const idx: [number, number, number][] = [];
          let pos = 0;
          const rl = createInterface({ input: createReadStream(src).pipe(createGunzip()), crlfDelay: Infinity });
          for await (const line of rl) {
            if (!line) continue;
            const id = Number(/"id":(\d+)/.exec(line)?.[1]);
            const buf = Buffer.from(line + '\n');
            idx.push([id, pos, buf.length - 1]);
            pos += buf.length;
            if (!out.write(buf)) await new Promise((r) => out.once('drain', r));
          }
          await new Promise((r) => out.end(r));
          writeFileSync(idxFile, JSON.stringify(idx));
        }
        const idx = JSON.parse(readFileSync(idxFile, 'utf8')) as [number, number, number][];
        this.offsets.set(key, { file, idx: new Map(idx.map(([id, o, l]) => [id, [o, l]])) });
      })();
      this.pending.set(key, p);
    }
    await p;
  }

  async book(gameId: string, mode: Mode, variant = this.defaultVariant, id: number) {
    await this.unpack(gameId, mode, variant);
    const o = this.offsets.get(`${gameId}|${mode}|${variant}`);
    const at = o?.idx.get(id);
    if (!o || !at) return undefined;
    const fd = openSync(o.file, 'r');
    try {
      const buf = Buffer.alloc(at[1]);
      readSync(fd, buf, 0, at[1], at[0]);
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
