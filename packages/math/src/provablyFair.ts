import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { LookupRow } from './types.js';

/**
 * Provably fair book selection.
 *
 * Before play the player sees sha256(serverSeed). Each round uses
 * HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`) to draw an
 * unbiased integer in [0, totalWeight) (rejection sampling, 48-bit chunks),
 * which selects a book from the cumulative lookup table. When the server seed
 * is rotated it is revealed, and anyone can recompute every pick.
 */

export const MAX_TOTAL_WEIGHT = 2 ** 48;

export function newServerSeed(): string {
  return randomBytes(32).toString('hex');
}

export function hashServerSeed(serverSeed: string): string {
  return createHash('sha256').update(serverSeed).digest('hex');
}

/** Unbiased integer in [0, total) from the seed triple. */
export function fairInt(total: number, serverSeed: string, clientSeed: string, nonce: number): number {
  if (!Number.isSafeInteger(total) || total <= 0 || total > MAX_TOTAL_WEIGHT) {
    throw new Error(`total must be a positive integer <= 2^48, got ${total}`);
  }
  const limit = Math.floor(MAX_TOTAL_WEIGHT / total) * total;
  for (let cursor = 0; cursor < 1000; cursor++) {
    const h = createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${cursor}`).digest();
    // 32 bytes -> five 48-bit chunks per digest
    for (let off = 0; off + 6 <= h.length; off += 6) {
      const n = h.readUIntBE(off, 6);
      if (n < limit) return n % total;
    }
  }
  throw new Error('fairInt: rejection sampling exhausted (should be impossible)');
}

export class FairLookup {
  private readonly cum: number[];
  readonly total: number;
  constructor(readonly rows: LookupRow[]) {
    let acc = 0;
    this.cum = rows.map((r) => (acc += r.weight));
    this.total = acc;
    if (this.total > MAX_TOTAL_WEIGHT) throw new Error('lookup total weight exceeds 2^48');
  }
  /** Index of the row containing integer ticket t in [0, total). */
  rowAt(t: number): LookupRow {
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (t < this.cum[mid]!) hi = mid;
      else lo = mid + 1;
    }
    return this.rows[lo]!;
  }
  pick(serverSeed: string, clientSeed: string, nonce: number): { row: LookupRow; ticket: number } {
    const ticket = fairInt(this.total, serverSeed, clientSeed, nonce);
    return { row: this.rowAt(ticket), ticket };
  }
}

/** Player-side verification: recompute the pick from revealed seeds. */
export function verifyRound(args: {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  lookup: FairLookup;
  claimedBookId: number;
}): { ok: boolean; reason?: string } {
  if (hashServerSeed(args.serverSeed) !== args.serverSeedHash) return { ok: false, reason: 'server seed does not match committed hash' };
  const { row } = args.lookup.pick(args.serverSeed, args.clientSeed, args.nonce);
  if (row.id !== args.claimedBookId) return { ok: false, reason: `expected book ${row.id}, got ${args.claimedBookId}` };
  return { ok: true };
}
