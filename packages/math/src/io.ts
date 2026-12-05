import { createReadStream, createWriteStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createGzip, gunzipSync } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import type { Book, LookupRow } from './types.js';

/** Books as gzipped JSONL: one book per line. */
export async function writeBooks(path: string, books: Book[]): Promise<void> {
  mkdirSync(dirname(path), { recursive: true });
  const lines = (function* () {
    for (const b of books) yield JSON.stringify(b) + '\n';
  })();
  await pipeline(Readable.from(lines), createGzip({ level: 6 }), createWriteStream(path));
}

export function readBooks(path: string): Book[] {
  return gunzipSync(readFileSync(path))
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Book);
}

/** Lookup table as CSV: id,weight,payout,tags */
export function writeLookup(path: string, rows: LookupRow[]): string {
  mkdirSync(dirname(path), { recursive: true });
  const csv = ['id,weight,payout,tags', ...rows.map((r) => `${r.id},${r.weight},${r.payout},${r.tags.join('|')}`)].join('\n');
  writeFileSync(path, csv);
  return createHash('sha256').update(csv).digest('hex');
}

export function readLookup(path: string): LookupRow[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .slice(1)
    .filter(Boolean)
    .map((l) => {
      const [id, weight, payout, tags] = l.split(',');
      return { id: Number(id), weight: Number(weight), payout: Number(payout), tags: tags ? tags.split('|') : [] };
    });
}

export { createReadStream };
