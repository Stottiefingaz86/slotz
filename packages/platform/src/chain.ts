import { sha256Hex } from './crypto.js';

/** The hash every chain starts from. */
export const GENESIS = '0'.repeat(64);

/** JSON with object keys sorted at every level, so the same record always hashes the same. */
export function canonical(v: unknown): string {
  if (v === undefined) return 'null';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  const o = v as Record<string, unknown>;
  return (
    '{' +
    Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => JSON.stringify(k) + ':' + canonical(o[k]))
      .join(',') +
    '}'
  );
}

/** hash = sha256(prev | canonical(entry without its own hash)) */
export async function chainHash(prev: string, entry: Record<string, unknown>): Promise<string> {
  const { hash: _h, ...rest } = entry;
  return sha256Hex(prev + '|' + canonical(rest));
}

export interface ChainCheck {
  chain: string;
  ok: boolean;
  /** entries checked */
  checked: number;
  /** first entry that does not fit, if any */
  brokenAt?: { seq: number; id: string; problem: 'hash' | 'link' | 'gap' };
  head?: { seq: number; hash: string };
  at: number;
}

/**
 * Walk entries in seq order and recompute every link. Any edited, inserted or
 * deleted entry breaks the chain at that point.
 */
export async function verifyEntries(
  chain: string,
  entries: { id: string; seq?: number; prev?: string; hash?: string }[],
  start: { seq: number; hash: string } = { seq: 0, hash: GENESIS },
  now = Date.now(),
): Promise<ChainCheck> {
  let prev = start.hash;
  let seq = start.seq;
  let checked = 0;
  for (const e of entries) {
    if (e.seq === undefined) continue; // written before the chain existed
    if (e.seq !== seq + 1) return { chain, ok: false, checked, brokenAt: { seq: e.seq, id: e.id, problem: 'gap' }, at: now };
    if (e.prev !== prev) return { chain, ok: false, checked, brokenAt: { seq: e.seq, id: e.id, problem: 'link' }, at: now };
    if ((await chainHash(prev, e as Record<string, unknown>)) !== e.hash) return { chain, ok: false, checked, brokenAt: { seq: e.seq, id: e.id, problem: 'hash' }, at: now };
    prev = e.hash!;
    seq = e.seq;
    checked++;
  }
  return { chain, ok: true, checked, head: { seq, hash: prev }, at: now };
}
