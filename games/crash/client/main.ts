import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import '@fontsource-variable/outfit';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { AFTER_MS, BETTING_MS, MIN_CASHOUT, crashFromInt, crashSharedInt, multAt } from '../../../packages/platform/src/crash.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameAudio } from '../../../packages/shell/src/gameAudio.js';
import { Graph, type Phase } from './graph.js';

// recorded sound: the music loops under every round; effects are added as they're made
const audio = new GameAudio({
  music_wait: './sfx/music_wait.mp3',
  countdown_tick: './sfx/countdown_tick.mp3',
  takeoff: './sfx/takeoff.mp3',
  engine_loop: './sfx/engine_loop.mp3',
  wind_rise: './sfx/wind_rise.mp3',
  cashout: './sfx/cashout.mp3',
  crash: './sfx/crash.mp3',
  bet_placed: './sfx/bet_placed.mp3',
});
/** sound state for the round: the last countdown second ticked, whether the wind has come in */
const snd = { sec: -1, wind: false };
audio.song('music_wait');

/** the white-label logo the page head applied (cached brand, or the build default) */
const brandLogo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? './art/raw-casino.png';

// ------------------------------------------------------------------ types and state
type Player = { name: string; tier?: string; level?: string; me?: boolean; currency: string; bet: number; usd: number; cashedX?: number; win?: number; lost?: boolean };
type Shared = { no: number; crashX: number; hash: string; seed: string; rtp?: number };
type RoundInfo = { nonce: number; serverSeedHash: string; clientSeed: string; startAt: number; now: number; crashX?: number; bet?: { bet: number; auto: number; cashedX?: number; win?: number }; balance?: number; lost?: boolean;
  round?: number; roundHash?: string; roundSeed?: string; rtp?: number; players?: Player[]; history?: Shared[]; last?: { no: number; crashX: number; players: Player[] } };
type MyBet = { bet: number; auto: number; placed: boolean; cashedX?: number; win?: number; lost?: boolean; /** played as a free bet */ free?: boolean };
type Past = { nonce: number; crashX: number; serverSeedHash: string; clientSeed: string; seed?: string; rtp?: number };
/** the RTP the casino set for Crash (99% unless lower); each round keeps the one it was drawn at */
let RTP = 0.99;
type BetRow = { nonce: number; bet: number; x: number; win: number };
type Adjust = { mode: 'reset' | 'inc'; pct: number };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
/** the slots' stroke icon set, so every game shares one look */
const ICON: Record<string, keyof typeof icons> = { chev: 'plus', chevl: 'minus', fair: 'shield', close: 'close', info: 'info' };
const ic = (k: string, cls = 'ic') => `<span class="${cls}">${icons[ICON[k] ?? (k as keyof typeof icons)] ?? ''}</span>`;
const embedded = window.parent !== window;
// played inside the casino, the casino's own bar has the way out: don't show a second one
document.documentElement.classList.toggle('embedded', embedded);
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.crash.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.crash.' + k, v); } catch { /* private mode */ }
  },
};

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  balance: 0,
  offset: 0,
  round: null as RoundInfo | null,
  phase: 'betting' as Phase,
  crashX: 0,
  crashSeenAt: 0,
  my: null as MyBet | null,
  queued: null as { bet: number; auto: number } | null,
  history: [] as Past[],
  bets: [] as BetRow[],
  /** everyone in the shared round */
  players: [] as Player[],
  /** the last round's results, for the leaderboard under the live table */
  last: null as null | { no: number; crashX: number; players: Player[] },
  liveAt: 0,
  living: false,
  tab: 'manual' as 'manual' | 'auto',
  busy: false,
  polling: false,
  advancing: false,
  serverSeedHash: '',
  clientSeed: '',
  auto: { running: false, remaining: 0, infinite: false, base: 0, current: 0, profit: 0, onWin: { mode: 'reset', pct: 0 } as Adjust, onLoss: { mode: 'reset', pct: 0 } as Adjust, stopProfit: 0, stopLoss: 0 },
};
const now = () => Date.now() + st.offset;
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const xfmt = (x: number) => `${x.toFixed(2)}×`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });

// ------------------------------------------------------------------ markup
function render() {
  $('#app').innerHTML = `
  <div class="cr">
    <aside class="panel">
      <div class="seg" role="tablist">
        <button class="on" data-tab="manual" role="tab">Manual</button>
        <button data-tab="auto" role="tab">Auto</button>
      </div>
      <label class="fl"><span>Bet Amount</span><span class="muted" data-bet-usd></span></label>
      <div class="field bet">
        <span class="cur" data-cur></span>
        <input data-bet inputmode="decimal" value="${store.get('bet', '1.00')}" aria-label="Bet amount">
        <button data-half aria-label="Halve bet">½</button><button data-double aria-label="Double bet">2×</button>
      </div>
      <div class="auto-only">
        <!-- manual play cashes out with the button; the target is for autobet only -->
        <label class="fl"><span>Cashout At</span><span class="muted" data-chance></span></label>
        <div class="field">
          <input data-cash inputmode="decimal" value="${store.get('cash', '2.00')}" aria-label="Cash out at">
          <span class="suffix">×</span>
          <button data-cash-dn aria-label="Lower target">${ic('chevl')}</button><button data-cash-up aria-label="Raise target">${ic('chev')}</button>
        </div>
        <label class="fl"><span>Number of Bets</span><span class="muted">0 = until stopped</span></label>
        <div class="field"><input data-count inputmode="numeric" value="${store.get('count', '0')}" aria-label="Number of bets"><span class="suffix">∞</span></div>
        ${adjustField('win', 'On Win')}
        ${adjustField('loss', 'On Loss')}
        <div class="two">
          <div><label class="fl"><span>Stop on Profit</span></label><div class="field"><span class="cur" data-cur></span><input data-stop-profit inputmode="decimal" value="0.00"></div></div>
          <div><label class="fl"><span>Stop on Loss</span></label><div class="field"><span class="cur" data-cur></span><input data-stop-loss inputmode="decimal" value="0.00"></div></div>
        </div>
      </div>
      <button class="act" data-act><b data-act-t>Bet</b><small data-act-s></small></button>
      <p class="hint" data-hint></p>
      <div class="players" data-players>
        <div class="ph"><b>Players</b><span data-pl-n>0</span><span class="grow"></span><span class="muted" data-pl-tot></span></div>
        <div class="pl-list" data-pl><p class="pl-empty">No bets yet this round</p></div>
        <div class="lr" data-last hidden>
          <div class="ph"><b>Last round</b><span class="lr-no" data-lr-no></span><span class="grow"></span><span class="lr-x" data-lr-x></span></div>
          <div class="pl-list" data-lr></div>
        </div>
      </div>
      <div class="brandmark" aria-hidden="true"><img data-brand-logo src="${brandLogo()}" alt=""></div>
    </aside>
    <main class="stage">
      <div class="gbar">
        <div class="gtop" data-hd></div>
        <div class="hist" data-hist></div>
      </div>
      <div class="graph"><canvas data-canvas></canvas><div class="toast" data-toast hidden></div><div class="cashcard" data-cashcard hidden><small>CASHED OUT</small><b data-cc-amt></b><span data-cc-x></span></div></div>
      <div class="foot">
        <button class="net" data-fair-open><i></i>Provably fair</button>
        <span class="grow"></span>
        <span class="muted" data-nonce></span>
      </div>
    </main>
    <section class="mybets" style="display:none" aria-hidden="true">
      <h3>Your bets</h3>
      <table><thead><tr><th>Round</th><th>Bet</th><th>Cash out</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="4">Your bets this session show here.</td></tr></tbody></table>
    </section>
  </div>
`;
}

function adjustField(k: 'win' | 'loss', label: string) {
  return `<label class="fl"><span>${label}</span></label>
  <div class="field adj" data-adj="${k}">
    <button class="on" data-mode="reset">Reset</button><button data-mode="inc">Increase by</button>
    <input data-pct inputmode="decimal" value="0" aria-label="${label} percent" disabled><span class="suffix">%</span>
  </div>`;
}

// ------------------------------------------------------------------ inputs
const betMicros = () => Math.round(Math.max(0, parseFloat($<HTMLInputElement>('[data-bet]').value) || 0) * MICRO);

// ------------------------------------------------------------------ free bets (booster packs, offers)
let fb: FreeBets | null = null;
let betBeforeFree = 0;
const freeNow = () => fb?.active() ?? null;
/** a free bet fixes the bet at its value; when they're paused or finished the player's own bet comes back */
function freeChanged(fr: FreeRound | null) {
  const input = $<HTMLInputElement>('[data-bet]');
  if (fr) {
    if (!betBeforeFree) betBeforeFree = betMicros();
    input.value = (fr.bet / MICRO).toFixed(2);
  } else if (betBeforeFree) {
    input.value = (betBeforeFree / MICRO).toFixed(2);
    betBeforeFree = 0;
    if (st.auto.running) stopAuto('Free bets finished');
  }
  sync();
}
const cashTarget = () => {
  const v = parseFloat($<HTMLInputElement>('[data-cash]').value);
  return Number.isFinite(v) ? Math.max(MIN_CASHOUT, Math.round(v * 100) / 100) : 2;
};
function setBet(micros: number) {
  $<HTMLInputElement>('[data-bet]').value = (micros / MICRO).toFixed(2);
  store.set('bet', (micros / MICRO).toFixed(2));
  sync();
}
function setCash(x: number) {
  $<HTMLInputElement>('[data-cash]').value = Math.max(MIN_CASHOUT, Math.round(x * 100) / 100).toFixed(2);
  store.set('cash', $<HTMLInputElement>('[data-cash]').value);
  sync();
}

// ------------------------------------------------------------------ round loop
async function nextRound() {
  if (st.advancing) return;
  st.advancing = true;
  try {
    const r = await call<RoundInfo>('crashNext');
    st.offset = r.now - Date.now();
    st.round = r;
    applyShared(r);
    st.serverSeedHash = r.serverSeedHash;
    st.clientSeed = r.clientSeed;
    st.phase = now() >= r.startAt ? 'running' : 'betting';
    st.crashX = 0;
    st.my = r.bet ? { bet: r.bet.bet, auto: r.bet.auto, placed: true, cashedX: r.bet.cashedX, win: r.bet.win } : null;
    if (st.phase === 'betting' && !st.my) {
      if (st.queued) {
        const q = st.queued;
        st.queued = null;
        await place(q.bet, q.auto);
      } else if (st.auto.running) await place(st.auto.current, cashTarget());
    }
  } catch (e) {
    toast(msg(e), 'err');
    setTimeout(() => void nextRound(), 2000);
  } finally {
    st.advancing = false;
    sync();
  }
}

async function place(bet: number, auto: number) {
  const free = freeNow();
  if (free) bet = free.bet;
  if (!(bet > 0)) return toast('Enter a bet amount', 'err');
  if (!free && bet > st.balance) {
    stopAuto('Not enough balance');
    return toast('Not enough balance', 'err');
  }
  st.busy = true;
  sync();
  try {
    const r = await call<RoundInfo>('crashBet', { bet, auto, ...(free ? { freeRoundId: free.id } : {}) });
    st.my = { bet, auto: r.bet?.auto ?? auto, placed: true, ...(free ? { free: true } : {}) };
    if (free) fb!.played();
    audio.play('bet_placed');
    setBalance(r.balance!);
  } catch (e) {
    toast(msg(e), 'err');
    if (st.auto.running) stopAuto();
  } finally {
    st.busy = false;
    sync();
  }
}

async function cashOut() {
  if (!st.my?.placed || st.my.cashedX || st.phase !== 'running') return;
  st.busy = true;
  try {
    const r = await call<RoundInfo>('crashCashout');
    if (r.lost) return;
    st.my.cashedX = r.bet!.cashedX;
    st.my.win = r.bet!.win;
    if (st.my.free) {
      fb?.won(st.my.win ?? 0);
      fb?.settle();
    }
    setBalance(r.balance!);
    cashMoment(st.my.cashedX!, st.my.win!, st.my.bet);
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    st.busy = false;
    sync();
  }
}

async function cancel() {
  if (st.queued) {
    st.queued = null;
    return sync();
  }
  if (!st.my?.placed || st.phase !== 'betting') return;
  st.busy = true;
  try {
    const r = await call<RoundInfo>('crashCancel');
    if (st.my?.free) fb?.back();
    st.my = null;
    setBalance(r.balance!);
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    st.busy = false;
    sync();
  }
}

/** the shared table: everyone's bets and cash-outs (polled while betting is open and while it flies) */
function applyShared(r: RoundInfo) {
  if (r.history) {
    st.history = r.history.map((h) => ({ nonce: h.no, crashX: h.crashX, serverSeedHash: h.hash, clientSeed: 'shared', seed: h.seed, rtp: h.rtp }));
    if (r.rtp) RTP = r.rtp;
    renderHistory();
  }
  if (r.last) st.last = r.last;
  if (r.players) {
    const before = new Map(st.players.map((p) => [p.name + p.bet, p.cashedX]));
    st.players = r.players;
    // someone else just cashed out: a little sound, like the table reacting
    if (st.phase === 'running' && r.players.some((p) => !p.me && p.cashedX && !before.get(p.name + p.bet))) audio.play('bet_placed', { gain: 0.25, rate: 1.4 });
    renderPlayers();
  }
}
async function live() {
  if (st.living || st.phase === 'crashed' || !st.round) return;
  if (performance.now() - st.liveAt < 700) return;
  st.living = true;
  st.liveAt = performance.now();
  try {
    const r = await call<RoundInfo>('crashLive');
    if (r.round === st.round.round) applyShared({ ...r, history: undefined });
  } catch {
    /* next tick */
  } finally {
    st.living = false;
  }
}
const short = (micros: number) => {
  const v = micros / MICRO;
  return v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v.toFixed(2);
};
/** a player's amount in dollars: their bet's USD value scaled to whatever we're showing */
const usd = (p: Player, micros: number) => `$${short(p.bet ? Math.round((micros * p.usd) / p.bet) : micros)}`;
function renderLast() {
  const L = st.last;
  $('[data-last]').hidden = !L;
  if (!L) return;
  $('[data-lr-no]').textContent = `#${L.no}`;
  const x = $('[data-lr-x]');
  x.textContent = `Crashed ${xfmt(L.crashX)}`;
  x.className = `lr-x ${pillCls(L.crashX)}`;
  // the leaderboard: who cashed out, at what, and how much, best first; then who rode it down
  $('[data-lr]').innerHTML = L.players.length
    ? L.players.slice(0, 40).map((p, i) => `<div class="pl${p.me ? ' me' : ''}${p.cashedX ? ' won' : ' lost'}"><span class="nm">${p.cashedX && i < 3 ? `<i class="rk r${i + 1}">${i + 1}</i>` : ''}${vip(p)}<b>${p.name}</b>${lvl(p)}${p.me ? ' <i class="you">you</i>' : ''}</span><span class="x">${p.cashedX ? xfmt(p.cashedX) : 'Crashed'}</span><span class="amt">${p.cashedX ? '+' + usd(p, (p.win ?? 0) - p.bet) : '-' + usd(p, p.bet)}</span></div>`).join('')
    : '<p class="pl-empty">Nobody played that round</p>';
}
function renderPlayers() {
  renderLast();
  const list = st.players;
  $('[data-pl-n]').textContent = String(list.length);
  $('[data-pl-tot]').textContent = list.length ? `$${short(list.reduce((a, p) => a + p.usd, 0))}` : '';
  $('[data-pl]').innerHTML = list.length
    ? list.slice(0, 60).map((p) => `<div class="pl${p.me ? ' me' : ''}${p.cashedX ? ' won' : p.lost ? ' lost' : ''}"><span class="nm">${vip(p)}<b>${p.name}</b>${lvl(p)}${p.me ? ' <i class="you">you</i>' : ''}</span><span class="x">${p.cashedX ? xfmt(p.cashedX) : p.lost ? '—' : st.phase === 'running' ? 'Playing' : ''}</span><span class="amt">${p.cashedX ? '+' + usd(p, (p.win ?? 0) - p.bet) : usd(p, p.bet)}</span></div>`).join('')
    : '<p class="pl-empty">No bets yet this round</p>';
}

/** while flying, ask the platform whether the round has crashed (it answers only once it has) */
async function poll() {
  if (st.polling || st.phase !== 'running') return;
  st.polling = true;
  try {
    const r = await call<RoundInfo>('crashResult');
    onCrash(r);
  } catch {
    /* still flying */
  } finally {
    st.polling = false;
  }
}

function onCrash(r: RoundInfo) {
  if (st.phase === 'crashed') return;
  st.phase = 'crashed';
  audio.stop('engine_loop', 0.05);
  audio.stop('takeoff', 0.05);
  audio.stop('wind_rise', 0.05);
  audio.play('crash', { gain: st.my?.placed && !st.my.cashedX ? 1 : 0.6 });
  st.crashX = r.crashX!;
  st.crashSeenAt = performance.now();
  st.history.unshift({ nonce: r.nonce, crashX: r.crashX!, serverSeedHash: r.serverSeedHash, clientSeed: r.clientSeed, seed: r.roundSeed, rtp: r.rtp });
  if (r.players) {
    st.players = r.players;
    renderPlayers();
  }
  st.history.length = Math.min(st.history.length, 60);
  if (r.balance !== undefined) setBalance(r.balance);
  const my = st.my;
  if (my?.placed) {
    if (!my.cashedX && r.bet?.cashedX) {
      // auto cash-out paid by the platform at its target
      my.cashedX = r.bet.cashedX;
      my.win = r.bet.win;
      if (my.free) fb?.won(my.win ?? 0);
    }
    if (!my.cashedX) my.lost = true;
    if (my.free) fb?.settle();
    const win = my.win ?? 0;
    st.bets.unshift({ nonce: r.nonce, bet: my.bet, x: my.cashedX ?? 0, win });
    st.bets.length = Math.min(st.bets.length, 50);
    if (st.auto.running) afterAutoRound(my.bet, win);
  }
  renderHistory();
  renderBets();
  sync();
}

// ------------------------------------------------------------------ autobet
function readAdjust(k: 'win' | 'loss'): Adjust {
  const el = $(`[data-adj="${k}"]`);
  const mode = $('button.on', el).dataset.mode as Adjust['mode'];
  return { mode, pct: Math.max(0, parseFloat($<HTMLInputElement>('[data-pct]', el).value) || 0) };
}
function startAuto() {
  const bet = betMicros();
  if (!(bet > 0)) return toast('Enter a bet amount', 'err');
  const count = Math.max(0, Math.floor(parseFloat($<HTMLInputElement>('[data-count]').value) || 0));
  store.set('count', String(count));
  Object.assign(st.auto, {
    running: true, infinite: count === 0, remaining: count, base: bet, current: bet, profit: 0,
    onWin: readAdjust('win'), onLoss: readAdjust('loss'),
    stopProfit: Math.round((parseFloat($<HTMLInputElement>('[data-stop-profit]').value) || 0) * MICRO),
    stopLoss: Math.round((parseFloat($<HTMLInputElement>('[data-stop-loss]').value) || 0) * MICRO),
  });
  if (st.phase === 'betting' && !st.my) void place(st.auto.current, cashTarget());
  sync();
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  if (reason) toast(reason, 'info');
  sync();
}
function afterAutoRound(bet: number, win: number) {
  const a = st.auto;
  a.profit += win - bet;
  const adj = win > 0 ? a.onWin : a.onLoss;
  a.current = adj.mode === 'reset' ? a.base : Math.max(1, Math.round(bet * (1 + adj.pct / 100)));
  setBet(a.current);
  if (!a.infinite && --a.remaining <= 0) return stopAuto('Autobet finished');
  if (a.stopProfit > 0 && a.profit >= a.stopProfit) return stopAuto(`Stopped on profit: +${money(a.profit)} ${st.currency}`);
  if (a.stopLoss > 0 && -a.profit >= a.stopLoss) return stopAuto(`Stopped on loss: ${money(a.profit)} ${st.currency}`);
}

// ------------------------------------------------------------------ main button
function mainAction() {
  if (st.busy) return;
  if (st.tab === 'auto') return st.auto.running ? stopAuto() : startAuto();
  if (st.queued) return void cancel();
  if (st.my?.placed && !st.my.cashedX && st.phase === 'running') return void cashOut();
  if (st.my?.placed && st.phase === 'betting') return void cancel();
  const bet = betMicros();
  store.set('bet', (bet / MICRO).toFixed(2));
  // bets are only taken in the betting window; once the rocket is up, wait for the next round
  if (st.phase === 'betting' && !st.my) return void place(bet, 0);
}

function sync() {
  const btn = $<HTMLButtonElement>('[data-act]');
  const t = $('[data-act-t]'), sub = $('[data-act-s]');
  let label = 'Bet', small = '', cls = '';
  const m = st.phase === 'running' ? multAt(now() - (st.round?.startAt ?? 0)) : 1;
  if (st.tab === 'auto') {
    label = st.auto.running ? 'Stop Autobet' : 'Start Autobet';
    cls = st.auto.running ? 'stop' : '';
    small = st.auto.running ? `${st.auto.infinite ? '∞' : st.auto.remaining} left · ${st.auto.profit >= 0 ? '+' : ''}${money(st.auto.profit)}` : '';
  } else if (st.queued) {
    label = 'Cancel';
    small = 'Bet placed for the next round';
    cls = 'ghost';
  } else if (st.my?.placed && st.phase === 'running' && !st.my.cashedX) {
    label = `Cash Out`;
    small = `${money(Math.round(st.my.bet * m))} ${st.currency}`;
    cls = 'cash';
  } else if (st.my?.placed && st.phase === 'betting') {
    label = 'Cancel';
    small = 'Waiting for take-off';
    cls = 'ghost';
  } else if (st.phase !== 'betting') {
    label = 'Bet';
    small = st.phase === 'running' ? 'Round in progress' : 'Next round starting';
    cls = 'locked';
  }
  if (t.textContent !== label) t.textContent = label;
  if (sub.textContent !== small) sub.textContent = small;
  btn.className = `act ${cls}`;
  btn.disabled = st.busy || cls === 'locked';
  const locked = st.auto.running;
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.panel input, .panel .field button, .seg button').forEach((el) => {
    if (el.closest('.adj') && el.matches('[data-pct]')) el.disabled = locked || $('button.on', el.closest('.adj')!).dataset.mode === 'reset';
    else el.disabled = locked || (!!freeNow() && !!el.closest('.field.bet'));
  });
  const x = cashTarget();
  $('[data-chance]').textContent = `Win chance ${((99 / x)).toFixed(2)}%`;
  $('[data-hint]').textContent = st.tab === 'manual' && st.phase !== 'crashed' && st.my?.placed && st.my.auto && !st.my.cashedX ? `Auto cash out at ${xfmt(st.my.auto)}` : '';
  $('[data-nonce]').textContent = st.round ? `Round ${st.round.nonce}` : '';
}

function setBalance(b: number) {
  st.balance = b;
  chrome?.balance(b / MICRO, st.fun);
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists
function pillCls(x: number) {
  return x >= 10 ? 'gold' : x >= 2 ? 'green' : '';
}
function renderHistory() {
  $('[data-hist]').innerHTML = st.history.slice(0, 14).map((h, i) => `<span class="pill ${pillCls(h.crashX)}${i === 0 ? ' new' : ''}" title="Round ${h.nonce}">${xfmt(h.crashX)}</span>`).join('');
}
function renderBets() {
  $('[data-bets]').innerHTML = st.bets.length
    ? st.bets.map((b) => `<tr><td>${b.nonce}</td><td>${money(b.bet)}</td><td class="${b.x ? 'g' : 'r'}">${b.x ? xfmt(b.x) : '—'}</td><td class="${b.win > 0 ? 'g' : 'r'}">${b.win > 0 ? '+' : ''}${money(b.win - b.bet)}</td></tr>`).join('')
    : `<tr class="empty"><td colspan="4">Your bets this session show here.</td></tr>`;
}

let cardT = 0;
let graphRef: Graph | null = null;
/** the cash-out moment: card springs up and counts the win up; coins and rings burst on the curve */
function cashMoment(x: number, win: number, bet: number) {
  audio.play('cashout');
  graphRef?.celebrate(x);
  const el = $('[data-cashcard]');
  el.hidden = false;
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
  $('[data-cc-x]').textContent = `at ${xfmt(x)} · profit +${money(win - bet)}`;
  const amt = $('[data-cc-amt]');
  const t0 = performance.now();
  const tick = () => {
    const u = Math.min(1, (performance.now() - t0) / 700);
    const e = 1 - Math.pow(1 - u, 3);
    amt.textContent = `+${money(Math.round(win * e))} ${st.currency}`;
    if (u < 1) requestAnimationFrame(tick);
  };
  tick();
  clearTimeout(cardT);
  cardT = window.setTimeout(() => {
    el.classList.remove('in');
    el.classList.add('out');
    setTimeout(() => {
      el.hidden = true;
      el.classList.remove('out');
    }, 350);
  }, 2200);
}

let toastT = 0;
function toast(text: string, kind: 'win' | 'err' | 'info' = 'info') {
  if (kind === 'err') sfx.play('error');
  const el = $('[data-toast]');
  el.textContent = text;
  el.className = `toast ${kind}`;
  el.hidden = false;
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (el.hidden = true), 2600);
}
const msg = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return /INSUFFICIENT/.test(m) ? 'Not enough balance' : /LIMIT/.test(m) ? 'Bet is outside the table limits' : m.replace(/^[A-Z_]+:\s*/, '');
};

/** the operator's cap on one round's payout, in the session currency (0 = none) */
let maxWinAmount = 0;

// ------------------------------------------------------------------ fairness and rules
// rules and fairness live in the slots' menu sheet (Paytable · Rules · Settings · History · Fairness)
let chrome: GameChrome;
const cache = { fair: '', rules: '' };
let building = false;
let fairExtra = '';
function showTab(tab: 'fair' | 'rules', html: string) {
  cache[tab] = html;
  if (building) return;
  if (chrome.menuOpen) chrome.render();
  else chrome.openMenu(tab);
}
const wrap = (h: string) => `<div class="sheet bare">${h}</div>`;
const tabHtml = (tab: 'fair' | 'rules') => () => {
  building = true;
  if (tab === 'fair') fairness();
  else rules();
  building = false;
  return wrap(cache[tab]);
};
const historyHtml = () =>
  st.history.length
    ? `<div class="sm-hist">${st.history.slice(0, 60).map((h) => `<div class="sm-h"><span>Round #${h.nonce}</span><span class="w sm-num">${xfmt(h.crashX)}</span><span class="meta">Crashed at ${xfmt(h.crashX)}</span><span class="meta"></span></div>`).join('')}</div>`
    : '<div class="sm-empty">No rounds yet this session.</div>';
function fairness(extra = fairExtra) {
  fairExtra = extra;
  const r = st.round;
  const rows = st.history.filter((h) => h.seed).slice(0, 12);
  showTab('fair', `<h2>${ic('fair')} Fairness</h2>
    <p class="lead">Everyone plays the same round. Before betting opens, the platform fixes a secret seed for the round and shows you its SHA-256 hash. Once the round crashes it reveals the seed, so anyone can check it: the hash matches, and the crash point is <code>HMAC-SHA256(seed, "raw-crash:" + round)</code>, first 32 bits → <code>max(1, ⌊99 × 2³² ÷ (n + 1)⌋ ÷ 100)</code>. Nobody, the house included, can change a crash point once its hash is out.</p>
    <label class="fl"><span>This round</span></label>
    <div class="field ro"><output>#${r?.round ?? '—'}</output></div>
    <label class="fl"><span>This round's seed (hashed)</span></label>
    <div class="field ro mono"><output>${r?.roundHash ?? ''}</output></div>
    <button class="act ghost wide" data-verify-recent><b>Check the last ${rows.length || ''} rounds</b><small>Re-computes each crash point here from its revealed seed</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any round</h3>
    <div class="two"><input data-v-ss placeholder="Round seed"><input data-v-n placeholder="Round number" inputmode="numeric"></div>
    <button class="act wide" data-v-go><b>Calculate</b></button>
    <p class="calc" data-v-res></p>`);
}
async function verifyRecent() {
  const rows = await Promise.all(st.history.filter((h) => h.seed).slice(0, 12).map(async (h) => {
    const hashOk = (await sha256Hex(h.seed!)) === h.serverSeedHash;
    const x = crashFromInt(await crashSharedInt(h.seed!, h.nonce), h.rtp ?? 0.99);
    return { h, x, ok: hashOk && x === h.crashX };
  }));
  const ok = rows.length > 0 && rows.every((r2) => r2.ok);
  fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
    <b>${rows.length ? (ok ? `Verified: all ${rows.length} rounds match their hash and crash point.` : 'Mismatch: a round did not check out.') : 'No revealed rounds yet: wait for one to crash.'}</b>
    ${rows.length ? `<table><thead><tr><th>Round</th><th>Shown</th><th>Re-computed</th></tr></thead><tbody>${rows.map((r2) => `<tr><td>#${r2.h.nonce}</td><td>${xfmt(r2.h.crashX)}</td><td class="${r2.ok ? 'g' : 'r'}">${xfmt(r2.x)} ${r2.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
  </div>`);
}
function rules() {
  const pc = Math.round(RTP * 100);
  const rows = [1.5, 2, 3, 5, 10, 100, 1000].map((x) => `<tr><td>${xfmt(x)}</td><td>${(pc / x).toFixed(x >= 100 ? 3 : 2)}%</td><td>${(x - 1).toFixed(2)}× profit</td></tr>`).join('');
  showTab('rules', `<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Place a bet in the 5-second window before take-off. In <b>Auto</b> mode, <b>Cashout At</b> cashes out for you.</li><li>The multiplier climbs from 1.00×. Hit <b>Cash Out</b> any time to win your bet × the multiplier.</li><li>If the rocket crashes before you cash out, the bet is lost.</li></ol>
    <div class="facts"><span><b>${pc}%</b>RTP</span><span><b>${100 - pc}%</b>House edge</span><span><b>1,000,000×</b>Max</span><span><b>1.01×</b>Min cash out</span></div>
    <table><thead><tr><th>Cash out at</th><th>Chance</th><th>Pays</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">The return is ${pc}% whatever target you pick: a higher target pays more but is reached less often. About ${Math.round((1 - RTP / 1.01) * 100)} rounds in 100 crash at 1.00×. Shortcuts: Space bets or cashes out, A halves and S doubles the bet.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
}

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const tab = t.closest<HTMLElement>('[data-tab]');
    if (tab && !st.auto.running) {
      st.tab = tab.dataset.tab as 'manual' | 'auto';
      document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === tab));
      $('.panel').classList.toggle('is-auto', st.tab === 'auto');
      return sync();
    }
    if (t.closest('[data-act]')) return mainAction();
    if (t.closest('[data-half]')) return sfx.bet(false), setBet(Math.round(betMicros() / 2));
    if (t.closest('[data-double]')) return sfx.bet(true), setBet(Math.min(st.balance, betMicros() * 2));
    if (t.closest('[data-cash-up]')) return setCash(cashTarget() < 2 ? cashTarget() + 0.1 : cashTarget() + 1);
    if (t.closest('[data-cash-dn]')) return setCash(cashTarget() <= 2 ? cashTarget() - 0.1 : cashTarget() - 1);
    const mode = t.closest<HTMLElement>('.adj [data-mode]');
    if (mode) {
      mode.parentElement!.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b === mode));
      return sync();
    }
    if (t.closest('[data-fair-open]')) return chrome.openMenu('fair');
    if (t.closest('[data-verify-recent]')) return void verifyRecent();
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      $('[data-v-res]').textContent = ss && n >= 1 ? `Crash point: ${xfmt(crashFromInt(await crashSharedInt(ss, n), st.history.find((h) => h.nonce === n)?.rtp ?? RTP))} · hash ${(await sha256Hex(ss)).slice(0, 16)}…` : 'Fill in the seed and the round';
      return;
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches('[data-bet]')) store.set('bet', (e.target as HTMLInputElement).value);
    if (t.matches('[data-cash]')) store.set('cash', (e.target as HTMLInputElement).value);
    sync();
  });
  $('[data-cash]').addEventListener('blur', () => setCash(cashTarget()));
  $('[data-bet]').addEventListener('blur', () => setBet(betMicros()));
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      mainAction();
    }
    if (e.key === 'a' && !st.auto.running) sfx.bet(false), setBet(Math.round(betMicros() / 2));
    if (e.key === 's' && !st.auto.running) sfx.bet(true), setBet(Math.min(st.balance, betMicros() * 2));
  });
}

// ------------------------------------------------------------------ frame loop
function frame(graph: Graph) {
  const r = st.round;
  if (r) {
    const n = now();
    if (st.phase === 'betting' && n >= r.startAt) {
      st.phase = 'running';
      snd.wind = false;
      audio.loop('takeoff', 0.35, false);
      audio.loop('engine_loop', 0.4);
      sync();
    }
    if (st.phase === 'running') {
      const t = n - r.startAt;
      const m = multAt(t);
      // the engine strains higher as the multiplier climbs
      audio.bend('engine_loop', Math.min(1.5, 1 + Math.log10(m) * 0.25), 0.1);
      // past 3× the climb gets fast: wind rushes in over the engine
      if (!snd.wind && m >= 3) {
        snd.wind = true;
        audio.loop('wind_rise', 0.55, false);
      }

      // auto target passed: the platform pays it at the target; show it now
      if (st.my?.placed && !st.my.cashedX && st.my.auto && m >= st.my.auto) {
        st.my.cashedX = st.my.auto;
        st.my.win = Math.round(st.my.bet * st.my.auto);
        cashMoment(st.my.auto, st.my.win, st.my.bet);
        sync();
      }
      void poll();
      void live();
      if (st.my?.placed && !st.my.cashedX) sync();
      graph.draw({ phase: 'running', t, m, countdown: 0, secondsLeft: 0, marks: marks() });
    } else if (st.phase === 'crashed') {
      const t = Math.log(st.crashX) / 0.00007;
      graph.draw({ phase: 'crashed', t, m: st.crashX, countdown: 0, secondsLeft: 0, marks: marks() });
      if (performance.now() - st.crashSeenAt > AFTER_MS && !st.advancing) void nextRound();
    } else {
      const left = Math.max(0, r.startAt - n);
      // a tick each second of the countdown; the last three climb in pitch
      const sec = Math.ceil(left / 1000);
      if (sec !== snd.sec && sec > 0) audio.play('countdown_tick', { rate: sec <= 3 ? 1 + (4 - sec) * 0.08 : 1 });
      void live();
      snd.sec = sec;
      graph.draw({ phase: 'betting', t: 0, m: 1, countdown: left / BETTING_MS, secondsLeft: left / 1000, marks: [] });
    }
  }
  requestAnimationFrame(() => frame(graph));
}
/** my own cash-out on the graph: my name, VIP badge and level, profit in dollars */
const meMark = (x: number, profit: number) => {
  const p = st.players.find((q) => q.me);
  return { x, label: `${p?.name ?? 'You'} +${p ? usd(p, profit) : '$' + money(profit)} @ ${xfmt(x)}`, tier: p?.tier, level: p?.level };
};
/** a player's VIP badge and level beside their name in the lists */
const vip = (p: Player) => (p.tier ? `<i class="vm t-${p.tier}" title="${p.level ?? ''}"></i>` : '');
const lvl = (p: Player) => (p.level ? `<small class="lv t-${p.tier}">${p.level}</small>` : '');
const marks = () => [
  ...st.players.filter((p) => !p.me && p.cashedX).slice(0, 6).map((p) => ({ x: p.cashedX!, label: `${p.name} +${usd(p, (p.win ?? 0) - p.bet)} @ ${xfmt(p.cashedX!)}`, tier: p.tier, level: p.level })),
  ...(st.my?.cashedX ? [meMark(st.my.cashedX, st.my.win! - st.my.bet)] : []),
];

// ------------------------------------------------------------------ start
async function start() {
  render();
  wire();
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    // opened on its own: play for fun as a local guest
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'crash', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ freeRounds?: FreeRound[]; balance: number; maxWinAmount?: number; originalRtp?: number; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  RTP = a.originalRtp ?? 0.99;
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  document.querySelectorAll('[data-cur]').forEach((el) => (el.textContent = st.currency === 'USDT' || st.currency === 'USD' || st.currency === 'USDC' ? '$' : st.currency));
  chrome = new GameChrome({
    name: 'Crash',
    subtitle: 'Max win 1,000,000× · Provably fair',
    currency: st.currency,
    // Raw purple (the shell's default accent is a slot orange)
    theme: { '--sm-accent': 'var(--brand, #7c5cff)', '--sm-accent-2': 'var(--brand-2, #b6a4ff)', '--sm-accent-ink': 'var(--brand-ink, #fff)' },
    inline: $('[data-hd]'),
    onHome: () => (embedded ? window.parent.postMessage({ type: 'slotmaker:close' }, '*') : history.back()),
    paytable: tabHtml('rules'),
    rules: tabHtml('rules'),
    history: historyHtml,
    fair: tabHtml('fair'),
    soundSub: 'Take-off, cash outs and crashes',
    onSettings: (s) => {
      audio.setSfx(s.sound);
      audio.setMusic(s.music);
    },
  });
  chrome.mount();
  setBalance(a.balance);
  if (!st.fun) {
    const field = $('[data-bet]').closest('.field')!;
    fb = freeBets({ host: field.parentElement!, before: field.previousElementSibling, money: (m) => `$${money(m)}`, onChange: freeChanged, later: true });
    fb.set(a.freeRounds ?? []);
  }
  await document.fonts.load('800 40px "Outfit Variable"').catch(() => undefined);
  const graph = new Graph($<HTMLCanvasElement>('[data-canvas]'));
  graphRef = graph;
  // keep the axes clear of the top bar and the footer line
  const fit = () => graph.setInsets(innerWidth < 768 ? 104 : 66, 30);
  fit();
  addEventListener('resize', fit);
  const bg = new Image();
  bg.src = './art/bg.jpg';
  await bg.decode().catch(() => undefined);
  graph.setBackdrop(bg);
  const mid = new Image();
  mid.src = './art/canyon_mid.png';
  await mid.decode().catch(() => undefined);
  graph.setMidground(mid);
  const near = new Image();
  near.src = './art/rocks_near.png';
  await near.decode().catch(() => undefined);
  graph.setForeground(near);
  const rocket = new Image();
  rocket.src = './art/rocket.png';
  await rocket.decode().catch(() => undefined);
  graph.setHero(rocket, 0.12);
  const load = async (src: string) => {
    const im = new Image();
    im.src = src;
    await im.decode().catch(() => undefined);
    return im;
  };
  const [space, boom] = await Promise.all([load('./art/space.jpg'), load('./art/boom.png')]);
  graph.setSpace(space);
  graph.setExplosion(boom);
  await nextRound();
  sync();
  requestAnimationFrame(() => frame(graph));
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
}

void start().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

// tell the lobby a round is still on screen, so My Bets waits for it to finish playing out
setInterval(() => document.documentElement.toggleAttribute('data-busy', st.busy), 150);
