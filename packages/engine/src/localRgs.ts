/**
 * In-browser stand-in for the RGS, used for previews and gate reviews.
 * Picks books with the same provably fair algorithm as the server SDK
 * (HMAC-SHA256, 48-bit rejection sampling), using WebCrypto.
 */

export interface DemoBook {
  id: number;
  payout: number;
  tags: string[];
  events: unknown[];
}

export interface DemoMode {
  cost: number;
  rtp: number;
  books: DemoBook[];
  weights: number[];
}

/** Player-facing game facts, generated from the maths build (paytable, rules). */
export interface GameInfo {
  mechanic?: 'scatterPaysTumble' | 'waysHoldWin' | 'wheelRespin';
  symbols: { id: string; role: string; pays?: Record<string, number> }[];
  /** scatter-pays games */
  minCount?: number;
  scatter?: { symbolId: string; triggerCount: number; awardSpins: number; retriggerCount: number; retriggerSpins: number; pays: Record<string, number> };
  multipliers?: { min: number; max: number };
  /** ways + Hold & Win games */
  wild?: { symbolId: string; expand: boolean };
  coin?: { symbolId: string; values: string[] };
  holdWin?: { triggerCount: number; respins: number; buyStartCoins: number };
  jackpots?: { mini: number; minor: number; major: number; grand: number };
  /** wheel games */
  lines?: number[][];
  bolt?: { symbolId: string; buyStartBolts: number };
  tiers?: { id: 'super' | 'mega' | 'ultra'; minBolts: number; values: number[] }[];
  coins?: { symbols: string[]; values: number[] };
  maxWheel?: { prize: number };
  maxWin: number;
  rtp: { base: number; bonusBuy?: number; [mode: string]: number | undefined };
  /** purchasable features (wheel games list several) */
  buys?: { id: string; name: string; desc: string; cost: number; kind?: string }[];
  volatility: string;
  hitRate: number;
  featureOdds: number;
}

export interface DemoData {
  game: { id: string; name: string; mechanic?: string; cols: number; rows: number; maxWin: number; bonusBuyCost?: number };
  info?: GameInfo;
  note: string;
  modes: { base: DemoMode; bonusBuy?: DemoMode; [mode: string]: DemoMode | undefined };
}

const MAX = 2 ** 48;
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(s: string) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}

async function hmac(key: string, msg: string): Promise<DataView> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new DataView(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

export async function fairInt(total: number, serverSeed: string, clientSeed: string, nonce: number): Promise<number> {
  const limit = Math.floor(MAX / total) * total;
  for (let cursor = 0; cursor < 1000; cursor++) {
    const h = await hmac(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
    for (let off = 0; off + 6 <= h.byteLength; off += 6) {
      const n = h.getUint16(off) * 2 ** 32 + h.getUint32(off + 2);
      if (n < limit) return n % total;
    }
  }
  throw new Error('fairInt exhausted');
}

export interface RoundRecord { nonce: number; clientSeed: string; mode: string; bookId: number; ticket: number; forced: boolean }

export type ForceOption = 'none' | 'win' | 'bigWin' | 'freeSpins' | 'best' | 'surge';

class ModeTable {
  readonly cum: number[];
  readonly total: number;
  constructor(readonly mode: DemoMode) {
    let acc = 0;
    this.cum = mode.weights.map((w) => (acc += w));
    this.total = acc;
  }
  at(ticket: number): DemoBook {
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ticket < this.cum[mid]!) hi = mid;
      else lo = mid + 1;
    }
    return this.mode.books[lo]!;
  }
}

/**
 * What the game needs from a round server. LocalRgs (in-browser demo maths) and
 * the platform client both implement it; a platform session also returns the
 * wallet balance after each round.
 */
/** a feature round the player left mid-way, to finish showing on the next launch */
export interface ResumeRound {
  roundId: string;
  book: DemoBook;
  bet: number;
  mode: string;
  win: number;
}

export interface RgsLike {
  serverSeedHash: string;
  clientSeed: string;
  history: RoundRecord[];
  init(): Promise<void | { balance?: number; currency?: string; fun?: boolean; betLevels?: number[]; replay?: { bet: number; mode: string }; resume?: ResumeRound }>;
  play(mode: string, force: ForceOption, bet: number): Promise<{ book: DemoBook; record: RoundRecord; balance?: number; roundId?: string; feature?: boolean }>;
  /** operator-granted free spins in play: their fixed bet (in currency units) and how many are left */
  freeRound?(mode?: string): { bet: number; remaining: number; total: number; mode?: string } | undefined;
  /** tell the server a feature round was shown to the end (so it is not replayed on the next launch) */
  seen?(roundId: string): Promise<void>;
  rotate(): Promise<{ revealed: string; revealedHash: string; rounds: RoundRecord[] }>;
  verify(serverSeed: string, expectedHash: string, rounds: RoundRecord[]): Promise<{ ok: boolean; checked: number; reason?: string }>;
}

export class LocalRgs implements RgsLike {
  serverSeed = '';
  serverSeedHash = '';
  clientSeed = 'my-lucky-seed';
  nonce = 0;
  history: RoundRecord[] = [];
  private tables: Record<string, ModeTable> = {};

  constructor(readonly data: DemoData) {
    this.tables.base = new ModeTable(data.modes.base);
    for (const [m, d] of Object.entries(data.modes)) if (m !== 'base' && d) this.tables[m] = new ModeTable(d);
  }

  async init() {
    await this.rotate();
  }

  /** Reveal the current server seed and commit to a new one. */
  async rotate(): Promise<{ revealed: string; revealedHash: string; rounds: RoundRecord[] }> {
    const revealed = this.serverSeed;
    const revealedHash = this.serverSeedHash;
    const rounds = this.history;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    this.serverSeed = [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
    this.serverSeedHash = await sha256Hex(this.serverSeed);
    this.nonce = 0;
    this.history = [];
    return { revealed, revealedHash, rounds };
  }

  async play(mode: string, force: ForceOption = 'none', _bet = 1): Promise<{ book: DemoBook; record: RoundRecord }> {
    const table = this.tables[mode];
    if (!table) throw new Error(`mode ${mode} not available`);
    const nonce = ++this.nonce;
    let book: DemoBook;
    let ticket = -1;
    if (force === 'none') {
      ticket = await fairInt(table.total, this.serverSeed, this.clientSeed, nonce);
      book = table.at(ticket);
    } else {
      // review tool only: not a fair draw, flagged in history
      const books = table.mode.books;
      const pool =
        force === 'best'
          ? [...books].sort((a, b) => b.payout - a.payout).slice(0, 3)
          : books.filter((b) =>
              force === 'surge' ? b.tags.includes('maxWheel') : force === 'freeSpins' ? b.tags.some((t) => t === 'freeSpins' || t === 'holdWin' || t === 'mega' || t === 'ultra') : force === 'bigWin' ? b.payout >= 15 * table.mode.cost : b.payout > 0,
            );
      book = pool[Math.floor(Math.random() * pool.length)] ?? books[0]!;
    }
    const record: RoundRecord = { nonce, clientSeed: this.clientSeed, mode, bookId: book.id, ticket, forced: force !== 'none' };
    this.history.push(record);
    return { book, record };
  }

  /** Recompute fair rounds from a revealed seed; returns mismatches. */
  async verify(serverSeed: string, expectedHash: string, rounds: RoundRecord[]) {
    if ((await sha256Hex(serverSeed)) !== expectedHash) return { ok: false, checked: 0, reason: 'seed does not match its hash' };
    let checked = 0;
    for (const r of rounds) {
      if (r.forced) continue;
      const t = this.tables[r.mode]!;
      const ticket = await fairInt(t.total, serverSeed, r.clientSeed, r.nonce);
      if (t.at(ticket).id !== r.bookId) return { ok: false, checked, reason: `round ${r.nonce} mismatch` };
      checked++;
    }
    return { ok: true, checked };
  }
}
