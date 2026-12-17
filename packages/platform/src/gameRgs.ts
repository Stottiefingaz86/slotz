import { connect, type PlatformClient } from './client.js';
import type { DemoModeData } from './books.js';
import { fairInt, sha256Hex } from './crypto.js';
import { MICRO, type Mode } from './types.js';
import { modeName } from './packs.js';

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
    type Auth = {
      balance: number; betLevels: number[]; session: { currency: string; lobbyUrl?: string; mode?: string }; fairness: { serverSeedHash: string; clientSeed: string }; tables: Partial<Record<Mode, number>>;
      cart?: { count: number; capacity: number };
      freeRounds?: FreeRounds[];
      resume?: { round: { id: string; bet: number; mode: Mode; win: number }; book: Book };
    };
    const a = await this.client.call<Auth>('game', 'authenticate', { session: this.session });
    this.serverSeedHash = a.fairness.serverSeedHash;
    this.cs = a.fairness.clientSeed;
    this.totals = a.tables;
    this.lobbyUrl = a.session.lobbyUrl;
    this.currency = a.session.currency;
    // the RGS sends the sets in the order they play, one at a time: a set under way, then the one the player chose
    this.queue = (a.freeRounds ?? []).filter((f) => f.remaining > 0);
    this.fr = this.queue.shift();
    this.gameId = gameIdFromPath();
    if (this.fr) freePill(this.fr, this.currency, 'start', this.gameId);
    // the pill's switch: free spins off plays with the balance at any bet; on again picks them back up
    if (typeof window !== 'undefined')
      window.addEventListener('sz-free-switch', () => {
        if (!this.fr) return;
        this.frOff = !this.frOff;
        freePill(this.fr, this.currency, this.frOff ? 'off' : 'update', this.gameId);
        window.dispatchEvent(new Event('sz-free'));
      });
    const resume = a.resume ? { roundId: a.resume.round.id, book: a.resume.book, bet: a.resume.round.bet / MICRO, mode: a.resume.round.mode, win: a.resume.round.win / MICRO } : undefined;
    this.fun = a.session.mode === 'fun';
    return { balance: a.balance / MICRO, currency: a.session.currency, betLevels: a.betLevels, cart: a.cart, resume, fun: this.fun };
  }

  /** fun play (play money): the balance is labelled Fun */
  fun = false;
  /** free spins granted by the operator, in play for this game */
  private fr?: FreeRounds;
  /** the sets waiting behind it: each starts when the one before is finished */
  private queue: FreeRounds[] = [];
  private gameId = '';
  private currency = '';

  /** the player switched their free spins off to play with their balance (they stay saved for later) */
  private frOff = false;
  /** the grant in play; with a mode, only a grant for that mode (spins are 'base', a free bonus round its bonus) */
  freeRound(mode?: string) {
    const f = this.fr;
    if (!f || f.remaining <= 0 || this.frOff || (mode !== undefined && (f.mode ?? 'base') !== mode)) return undefined;
    return { bet: f.bet / MICRO, remaining: f.remaining, total: f.total, mode: f.mode ?? 'base' };
  }

  async seen(roundId: string) {
    if (this.session) await this.client.call('game', 'seen', { session: this.session, roundId }).catch(() => undefined);
  }

  async play(mode: Mode, _force: unknown, bet: number) {
    if (this.replayData) {
      const r = this.replayData.round;
      const record: Record_ = { nonce: r.nonce, clientSeed: r.clientSeed, mode: r.mode, bookId: r.bookId, ticket: r.ticket, forced: false };
      return { book: this.replayData.book, record };
    }
    type Res = {
      round: { id: string; nonce: number; clientSeed: string; bookId: number; ticket: number; mode?: Mode };
      book: Book; balance: number; fairness: { serverSeedHash: string };
      cart?: { count: number; capacity: number; added: number; full: boolean };
      bonus?: Res; feature?: boolean; freeRound?: FreeRounds;
    };
    const free = this.fr && !this.frOff && this.fr.remaining > 0 && (this.fr.mode ?? 'base') === mode ? this.fr : undefined;
    const res = await this.client.call<Res>('game', 'play', { session: this.session, mode, bet: Math.round(bet * MICRO), freeRoundId: free?.id });
    if (res.freeRound) {
      this.fr = res.freeRound;
      freePill(res.freeRound, this.currency, res.freeRound.remaining > 0 ? 'update' : 'done', this.gameId);
      if (res.freeRound.remaining <= 0) {
        this.fr = undefined;
        // the next set starts by itself, once the win has had its moment
        const next = this.queue.shift();
        if (next)
          setTimeout(() => {
            this.fr = next;
            freePill(next, this.currency, this.frOff ? 'off' : 'next', this.gameId);
            if (typeof window !== 'undefined') window.dispatchEvent(new Event('sz-free'));
          }, 3200);
      }
    }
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
    return { book: res.book, record, balance: res.balance / MICRO, cart: res.cart, bonus, roundId: res.round.id, feature: res.feature };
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

interface FreeRounds {
  id: string;
  remaining: number;
  total: number;
  /** micros */
  bet: number;
  /** micros won on the grant so far */
  won: number;
  /** a free bonus round: the mode it plays ('base' for spins) */
  mode?: string;
}

/**
 * The free-spins pill: a small glass bar under the game's top bar while operator
 * free spins are in play ("FREE SPINS 3 of 10 · $1.00 · won $4.20"), and a short
 * summary when the last one lands.
 */
/** games live at …/games/<id>/ */
function gameIdFromPath() {
  return typeof location === 'undefined' ? '' : (/\/games\/([\w-]+)\//.exec(location.pathname)?.[1] ?? '');
}

function freePill(f: FreeRounds, currency: string, phase: 'start' | 'update' | 'done' | 'off' | 'next', gameId = '') {
  if (typeof document === 'undefined') return;
  const money = (m: number) => {
    const v = m / MICRO;
    return currency === 'USD' || currency === 'USDT' || currency === 'USDC' ? '$' + v.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : `${v.toLocaleString('en', { maximumFractionDigits: 8 })} ${currency}`;
  };
  let el = document.getElementById('sz-free');
  if (!el) {
    const css = document.createElement('style');
    css.textContent = `#sz-free{position:fixed;left:50%;top:calc(74px + var(--sm-top,env(safe-area-inset-top,0px)));transform:translate(-50%,-8px);z-index:6;display:flex;align-items:center;gap:10px;
      padding:7px 14px 7px 8px;border-radius:999px;background:rgba(18,14,32,.78);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
      box-shadow:0 8px 30px rgba(0,0,0,.45),inset 0 0 0 1px rgba(var(--brand-rgb,182,164,255),.22);color:#efeaff;font:600 13px/1 system-ui,-apple-system,'Segoe UI',sans-serif;
      letter-spacing:.01em;white-space:nowrap;opacity:0;transition:opacity .35s ease,transform .35s ease;pointer-events:none}
      #sz-free.on{opacity:1;transform:translate(-50%,0)}
      #sz-free .t{padding:5px 9px;border-radius:999px;background:linear-gradient(180deg,var(--brand-hi,#8b6cff),var(--brand-lo,#6a4cf0));color:var(--brand-ink,#fff);font-weight:800;font-size:11px;letter-spacing:.08em}
      #sz-free .n{font-variant-numeric:tabular-nums}#sz-free .d{opacity:.45}
      #sz-free .w{color:var(--brand-2,#b9a6ff);font-variant-numeric:tabular-nums}
      #sz-free .sw{pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:7px;margin-left:2px;padding:3px 3px 3px 9px;border:0;border-radius:999px;background:rgba(255,255,255,.08);color:#efeaff;font:700 11px/1 system-ui,-apple-system,sans-serif;letter-spacing:.04em}
      #sz-free .sw i{position:relative;width:30px;height:18px;border-radius:999px;background:linear-gradient(180deg,var(--brand-hi,#8b6cff),var(--brand-lo,#6a4cf0));transition:background .2s}
      #sz-free .sw i::after{content:'';position:absolute;top:2px;left:14px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .2s}
      #sz-free .sw[aria-checked=false] i{background:rgba(255,255,255,.22)}#sz-free .sw[aria-checked=false] i::after{left:2px}
      #sz-free.off .t{background:rgba(255,255,255,.14);color:#cfc8e8}
      @media (max-width:420px){#sz-free{font-size:12px;gap:8px}#sz-free .each{display:none}}`;
    document.head.appendChild(css);
    el = document.createElement('div');
    el.id = 'sz-free';
    el.setAttribute('role', 'status');
    el.addEventListener('click', (e) => {
      if ((e.target as Element).closest('.sw')) window.dispatchEvent(new Event('sz-free-switch'));
    });
    document.body.appendChild(el);
  }
  const bonus = (f.mode ?? 'base') !== 'base';
  // free spins (not a free bonus round) can be switched off to play for real, and back on
  const sw = (on: boolean) => `<button class="sw" role="switch" aria-checked="${on}" aria-label="Use free spins">${on ? 'ON' : 'OFF'}<i></i></button>`;
  el.innerHTML = bonus
    ? phase === 'done'
      ? `<span class="t">FREE BONUS</span><span>${modeName(gameId, f.mode!)}</span><span class="d">·</span><span class="w">You won ${money(f.won)}</span>`
      : `<span class="t">${phase === 'next' ? 'NEXT UP' : 'FREE BONUS'}</span><span>${modeName(gameId, f.mode!)}</span><span class="d each">·</span><span class="n each">${money(f.bet)} bet</span><span class="d">·</span><span>Press spin</span>`
    : phase === 'done'
      ? `<span class="t">FREE SPINS</span><span>Complete</span><span class="d">·</span><span class="w">You won ${money(f.won)}</span>`
      : phase === 'off'
        ? `<span class="t">FREE SPINS</span><span class="n">${f.remaining} saved</span><span class="d each">·</span><span class="each">playing with your balance</span>${sw(false)}`
        : `<span class="t">${phase === 'next' ? 'NEXT SET' : 'FREE SPINS'}</span><span class="n">${f.remaining} left</span><span class="d each">·</span><span class="n each">${money(f.bet)} each</span>${f.won ? `<span class="d">·</span><span class="w">won ${money(f.won)}</span>` : ''}${sw(true)}`;
  el.classList.toggle('off', phase === 'off');
  requestAnimationFrame(() => el!.classList.add('on'));
  if (phase === 'done') setTimeout(() => el?.classList.remove('on'), 5000);
}
