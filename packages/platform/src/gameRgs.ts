import { connect, type PlatformClient } from './client.js';
import type { DemoModeData } from './books.js';
import { fairInt, sha256Hex } from './crypto.js';
import { MICRO, type Mode } from './types.js';

type Record_ = { nonce: number; clientSeed: string; mode: Mode; bookId: number; ticket: number; forced: boolean };
type Book = { id: number; payout: number; tags: string[]; events: unknown[] };

/**
 * The game client's view of a platform session (implements the engine's RgsLike):
 * every spin goes through the platform, which debits and credits the wallet.
 * With `replay`, it plays back one recorded round instead (support / disputes).
 */
export class PlatformRgs {
  serverSeedHash = '';
  history: Record_[] = [];
  lobbyUrl?: string;
  private cs = '';
  private totals: Partial<Record<Mode, number>> = {};
  private replayData?: { round: { bet: number; mode: Mode; nonce: number; clientSeed: string; bookId: number; ticket: number; currency: string }; book: Book };

  private constructor(private client: PlatformClient, private session?: string, private replayId?: string) {}

  static async connect(opts: { base: string; session?: string | null; replay?: string | null; maths?: { gameId: string; variant: string; modes: Partial<Record<Mode, DemoModeData>> } }) {
    const client = await connect(opts.base, { maths: opts.maths });
    return new PlatformRgs(client, opts.session ?? undefined, opts.replay ?? undefined);
  }

  get clientSeed() {
    return this.cs;
  }
  set clientSeed(v: string) {
    this.cs = v;
    if (this.session) void this.client.call('game', 'setClientSeed', { session: this.session, clientSeed: v });
  }

  async init() {
    if (this.replayId) {
      this.replayData = await this.client.call('game', 'replay', { roundId: this.replayId });
      const r = this.replayData!.round;
      this.serverSeedHash = 'replay';
      return { currency: r.currency, replay: { bet: r.bet / MICRO, mode: r.mode } };
    }
    const a = await this.client.call<{ balance: number; betLevels: number[]; session: { currency: string; lobbyUrl?: string }; fairness: { serverSeedHash: string; clientSeed: string }; tables: Partial<Record<Mode, number>> }>('game', 'authenticate', { session: this.session });
    this.serverSeedHash = a.fairness.serverSeedHash;
    this.cs = a.fairness.clientSeed;
    this.totals = a.tables;
    this.lobbyUrl = a.session.lobbyUrl;
    return { balance: a.balance / MICRO, currency: a.session.currency, betLevels: a.betLevels, cart: (a as { cart?: { count: number; capacity: number } }).cart };
  }

  async play(mode: Mode, _force: unknown, bet: number) {
    if (this.replayData) {
      const r = this.replayData.round;
      const record: Record_ = { nonce: r.nonce, clientSeed: r.clientSeed, mode: r.mode, bookId: r.bookId, ticket: r.ticket, forced: false };
      return { book: this.replayData.book, record };
    }
    type Res = { round: { nonce: number; clientSeed: string; bookId: number; ticket: number; mode?: Mode }; book: Book; balance: number; fairness: { serverSeedHash: string }; cart?: { count: number; capacity: number; added: number; full: boolean }; bonus?: Res };
    const res = await this.client.call<Res>('game', 'play', { session: this.session, mode, bet: Math.round(bet * MICRO) });
    const record: Record_ = { nonce: res.round.nonce, clientSeed: res.round.clientSeed, mode, bookId: res.round.bookId, ticket: res.round.ticket, forced: false };
    this.serverSeedHash = res.fairness.serverSeedHash;
    this.history.push(record);
    let bonus: { book: Book; record: Record_; balance: number } | undefined;
    if (res.bonus) {
      const b = res.bonus;
      const m = (b.round.mode ?? 'motherLode') as Mode;
      const rec: Record_ = { nonce: b.round.nonce, clientSeed: b.round.clientSeed, mode: m, bookId: b.round.bookId, ticket: b.round.ticket, forced: false };
      this.history.push(rec);
      bonus = { book: b.book, record: rec, balance: b.balance / MICRO };
    }
    return { book: res.book, record, balance: res.balance / MICRO, cart: res.cart, bonus };
  }

  async rotate() {
    const rounds = this.history;
    const r = await this.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: this.session });
    this.history = [];
    this.serverSeedHash = r.next.serverSeedHash;
    this.cs = r.next.clientSeed;
    return { revealed: r.revealed.serverSeed, revealedHash: r.revealed.serverSeedHash, rounds };
  }

  /** Checked here in the browser, not by the server: hash commitment, then every ticket. */
  async verify(serverSeed: string, expectedHash: string, rounds: Record_[]) {
    if ((await sha256Hex(serverSeed)) !== expectedHash) return { ok: false, checked: 0, reason: 'seed does not match its hash' };
    let checked = 0;
    for (const r of rounds) {
      const total = this.totals[r.mode];
      if (!total) continue;
      if ((await fairInt(total, serverSeed, r.clientSeed, r.nonce)) !== r.ticket) return { ok: false, checked, reason: `round ${r.nonce} does not match` };
      checked++;
    }
    return { ok: true, checked };
  }
}

/**
 * Game page bootstrap: `?session=` plays through the platform, `?replay=` replays
 * a recorded round, neither = standalone demo. In the lobby the game runs in an
 * overlay iframe; home closes it.
 */
export async function platformFromUrl(gameId: string, data: { modes: Partial<Record<Mode, DemoModeData>> }, base = '../../') {
  const q = new URLSearchParams(location.search);
  const session = q.get('session');
  const replay = q.get('replay');
  if (!session && !replay) return {};
  const rgs = await PlatformRgs.connect({ base, session, replay, maths: { gameId, variant: '96', modes: data.modes } });
  const embedded = window.parent !== window;
  const onHome = () => {
    if (embedded) window.parent.postMessage({ type: 'slotmaker:close' }, '*');
    else if (rgs.lobbyUrl) location.href = rgs.lobbyUrl;
    else history.back();
  };
  const notify = (balance: number) => embedded && window.parent.postMessage({ type: 'slotmaker:balance', balance }, '*');
  return { rgs, onHome, notify, replay: !!replay };
}
