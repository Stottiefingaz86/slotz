import '@fontsource-variable/outfit';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { AFTER_MS, BETTING_MS, MIN_CASHOUT, crashPoint, multAt } from '../../../packages/platform/src/crash.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { css as shellCss } from '../../../packages/shell/src/styles.js';
import { coin, icons } from '../../../packages/shell/src/icons.js';
import { Graph, type Phase } from './graph.js';

/**
 * Crash on the standard Slotmaker game GUI: the same stylesheet, icons, top bar, dock, sheets
 * and intro as every slot, so it reads as one studio. Only the dock's contents differ:
 * cash-out target | fairness · BET / CASH OUT · autobet | bet.
 */

// ------------------------------------------------------------------ types and state
type RoundInfo = { nonce: number; serverSeedHash: string; clientSeed: string; startAt: number; now: number; crashX?: number; bet?: { bet: number; auto: number; cashedX?: number; win?: number }; balance?: number; lost?: boolean };
type MyBet = { bet: number; auto: number; placed: boolean; cashedX?: number; win?: number; lost?: boolean };
type Past = { nonce: number; crashX: number; serverSeedHash: string; clientSeed: string };
type BetRow = { nonce: number; bet: number; x: number; win: number; at: number };
type Tab = 'rules' | 'settings' | 'history' | 'fair';

const TARGETS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 25, 50, 100];
const TABS: [Tab, string, keyof typeof icons][] = [
  ['rules', 'How to play', 'book'],
  ['settings', 'Settings', 'gear'],
  ['history', 'History', 'clock'],
  ['fair', 'Fairness', 'shield'],
];

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const embedded = window.parent !== window;
const store = {
  get: <T>(k: string, d: T): T => {
    try {
      const v = localStorage.getItem('sm.crash.' + k);
      return v === null ? d : (JSON.parse(v) as T);
    } catch {
      return d;
    }
  },
  set: (k: string, v: unknown) => {
    try {
      localStorage.setItem('sm.crash.' + k, JSON.stringify(v));
    } catch {
      /* private mode */
    }
  },
};

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  balance: 0,
  levels: [] as number[],
  bet: 0,
  target: store.get('target', 2) as number,
  offset: 0,
  round: null as RoundInfo | null,
  phase: 'betting' as Phase,
  crashX: 0,
  crashSeenAt: 0,
  my: null as MyBet | null,
  queued: null as { bet: number; auto: number } | null,
  history: [] as Past[],
  bets: [] as BetRow[],
  busy: false,
  polling: false,
  advancing: false,
  serverSeedHash: '',
  clientSeed: '',
  sheet: '' as '' | 'menu' | 'bet' | 'target' | 'auto',
  tab: 'rules' as Tab,
  settings: { sound: store.get('sound', true), reduced: store.get('reduced', false), space: store.get('space', true) },
  autoChoice: store.get('autoChoice', { rounds: 25, onWin: 0, onLoss: 0, stopProfit: 0, stopLoss: 0 }),
  auto: { running: false, remaining: 0, infinite: false, base: 0, profit: 0 },
  verified: '' as string,
};
const now = () => Date.now() + st.offset;
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const xfmt = (x: number) => `${x.toFixed(2)}×`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
let graphRef: Graph | null = null;

// ------------------------------------------------------------------ markup (shell classes)
function render() {
  const root = document.createElement('div');
  root.className = 'sm';
  root.id = 'sm';
  root.innerHTML = `
    <div class="sm-top">
      <div class="sm-group sm-glass">
        <button class="sm-ib" data-a="home" aria-label="Home">${icons.home}</button><span class="sep"></span>
        <button class="sm-ib" data-a="menu" aria-label="Menu, rules and fairness">${icons.menu}</button><span class="sep"></span>
        <button class="sm-ib" data-a="sound" aria-label="Sound"></button>
      </div>
      <div class="sm-right">
        <span class="sm-clock sm-num" data-v="clock"></span>
        <div class="sm-balance sm-glass" role="status" aria-label="Balance"><span class="coin" data-v="coin"></span><b class="sm-num" data-v="balance">—</b></div>
      </div>
    </div>
    <div class="cr-hist" data-v="hist" aria-label="Recent results"></div>
    <div class="cr-card" data-v="card" hidden><span class="sm-label">Cashed out</span><b class="sm-num" data-v="cardAmt"></b><small data-v="cardSub"></small></div>
    <div class="sm-bar"><div class="sm-bar-in">
      <div class="sm-pill sm-bet sm-glass buy cr-target">
        <button class="sm-step" data-a="tDown" aria-label="Lower cash-out target">${icons.minus}</button>
        <button class="t" data-a="target" aria-label="Choose cash-out target"><span class="sm-label">Cash out</span><b class="sm-num" data-v="target">—</b></button>
        <button class="sm-step" data-a="tUp" aria-label="Raise cash-out target">${icons.plus}</button>
      </div>
      <div class="sm-pill sm-bet sm-glass bet">
        <button class="sm-step" data-a="betDown" aria-label="Lower bet">${icons.minus}</button>
        <button class="t" data-a="bet" aria-label="Choose bet"><span class="sm-label">Bet</span><b class="sm-num" data-v="bet">—</b></button>
        <button class="sm-step" data-a="betUp" aria-label="Raise bet">${icons.plus}</button>
      </div>
      <div class="sm-ctrls">
        <button class="sm-round sm-glass" data-a="fairQuick" aria-label="Fairness">${icons.shield}</button>
        <button class="sm-spin cr-act" data-a="act" aria-label="Bet"><span class="cr-act-t" data-v="actT">BET</span><span class="cr-act-s sm-num" data-v="actS"></span></button>
        <button class="sm-round sm-glass" data-a="auto" aria-label="Autobet">${icons.auto}</button>
      </div>
    </div></div>
    <div class="sm-scrim" data-a="close"></div>
    <section class="sm-sheet" data-sheet="menu" role="dialog" aria-label="Menu">
      <div class="grab"></div>
      <header><div><h2>Crash</h2><div class="sub">RTP 99.00% · Max win 1,000,000× · Provably fair</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
      <nav class="sm-seg cr-seg" role="tablist">${TABS.map(([t, label, icon]) => `<button class="sm-tab" role="tab" data-tab="${t}">${icons[icon]}<span>${label}</span></button>`).join('')}</nav>
      <div class="sm-body" data-v="tab"></div>
    </section>
    <section class="sm-sheet small" data-sheet="bet" role="dialog" aria-label="Bet">
      <div class="grab"></div>
      <header><div><h2>Bet</h2><div class="sub">Per round</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
      <div class="sm-body">
        <div class="sm-betnow"><button class="sm-step" data-a="betDown" aria-label="Lower bet">${icons.minus}</button><div class="v"><span class="sm-label">Current bet</span><b class="sm-num" data-v="betNow"></b></div><button class="sm-step" data-a="betUp" aria-label="Raise bet">${icons.plus}</button></div>
        <div class="sm-chips" data-v="bets"></div>
        <button class="sm-cta" data-a="close">Done</button>
      </div>
    </section>
    <section class="sm-sheet small" data-sheet="target" role="dialog" aria-label="Cash-out target">
      <div class="grab"></div>
      <header><div><h2>Cash out at</h2><div class="sub">Cashes out for you when the rocket gets there</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
      <div class="sm-body">
        <div class="sm-betnow"><button class="sm-step" data-a="tDown" aria-label="Lower target">${icons.minus}</button><div class="v"><span class="sm-label">Target · <span data-v="chance"></span></span><b class="sm-num" data-v="targetNow"></b></div><button class="sm-step" data-a="tUp" aria-label="Raise target">${icons.plus}</button></div>
        <div class="sm-chips" data-v="targets"></div>
        <h3>Your own target</h3>
        <input type="text" inputmode="decimal" data-v="targetIn" placeholder="e.g. 3.75" aria-label="Custom cash-out target">
        <button class="sm-cta" data-a="targetSet">Set target</button>
      </div>
    </section>
    <section class="sm-sheet small" data-sheet="auto" role="dialog" aria-label="Autobet">
      <div class="grab"></div>
      <header><div><h2>Autobet</h2><div class="sub">Bets every round at your cash-out target</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
      <div class="sm-body" data-v="autoBody"></div>
    </section>
    <div class="sm-toast sm-glass" role="status" aria-live="polite"></div>`;
  document.body.appendChild(root);
  const style = document.createElement('style');
  style.textContent = shellCss;
  document.head.prepend(style);
  // studio theme for originals: violet and pink, same tokens the slots use
  for (const [k, v] of Object.entries({ '--sm-accent': '#7b5cff', '--sm-accent-2': '#b7a6ff', '--sm-accent-ink': '#fff', '--sm-spin-a': '#7b5cff', '--sm-spin-b': '#ff5fa2' })) document.documentElement.style.setProperty(k, v);
}
const q = <T extends HTMLElement = HTMLElement>(v: string) => $<T>(`[data-v="${v}"]`);

// ------------------------------------------------------------------ bet and target
function stepBet(dir: 1 | -1) {
  if (st.auto.running) return;
  const L = st.levels;
  let i = L.findIndex((v) => v >= st.bet - 1);
  if (i < 0) i = L.length - 1;
  if (L[i]! > st.bet + 1 && dir > 0) i--;
  st.bet = L[Math.max(0, Math.min(L.length - 1, i + dir))]!;
  store.set('bet', st.bet);
  bump('bet');
  sync();
}
function setTarget(x: number) {
  if (st.auto.running) return;
  st.target = Math.max(MIN_CASHOUT, Math.min(1_000_000, Math.round(x * 100) / 100));
  store.set('target', st.target);
  bump('target');
  sync();
}
function stepTarget(dir: 1 | -1) {
  const i = TARGETS.findIndex((v) => v >= st.target - 1e-9);
  const cur = i < 0 ? TARGETS.length : i;
  const exact = TARGETS[cur] !== undefined && Math.abs(TARGETS[cur]! - st.target) < 1e-9;
  const next = dir > 0 ? (exact ? cur + 1 : cur) : cur - 1;
  setTarget(TARGETS[Math.max(0, Math.min(TARGETS.length - 1, next))]!);
}
function bump(v: string) {
  const el = q(v);
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

// ------------------------------------------------------------------ round loop (unchanged rules)
async function nextRound() {
  if (st.advancing) return;
  st.advancing = true;
  try {
    const r = await call<RoundInfo>('crashNext');
    st.offset = r.now - Date.now();
    st.round = r;
    st.serverSeedHash = r.serverSeedHash;
    st.clientSeed = r.clientSeed;
    st.phase = now() >= r.startAt ? 'running' : 'betting';
    st.crashX = 0;
    st.my = r.bet ? { bet: r.bet.bet, auto: r.bet.auto, placed: true, cashedX: r.bet.cashedX, win: r.bet.win } : null;
    if (st.phase === 'betting' && !st.my) {
      if (st.queued) {
        const qd = st.queued;
        st.queued = null;
        await place(qd.bet, qd.auto);
      } else if (st.auto.running) await place(st.bet, st.target);
    }
  } catch (e) {
    toast(msg(e));
    setTimeout(() => void nextRound(), 2000);
  } finally {
    st.advancing = false;
    sync();
  }
}

async function place(bet: number, auto: number) {
  if (bet > st.balance) {
    stopAuto('Not enough balance');
    return toast('Not enough balance');
  }
  st.busy = true;
  sync();
  try {
    const r = await call<RoundInfo>('crashBet', { bet, auto });
    st.my = { bet, auto: r.bet?.auto ?? auto, placed: true };
    setBalance(r.balance!);
  } catch (e) {
    toast(msg(e));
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
    setBalance(r.balance!);
    cashMoment(st.my.cashedX!, st.my.win!, st.my.bet);
  } catch (e) {
    toast(msg(e));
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
    st.my = null;
    setBalance(r.balance!);
  } catch (e) {
    toast(msg(e));
  } finally {
    st.busy = false;
    sync();
  }
}

async function poll() {
  if (st.polling || st.phase !== 'running') return;
  st.polling = true;
  try {
    onCrash(await call<RoundInfo>('crashResult'));
  } catch {
    /* still flying */
  } finally {
    st.polling = false;
  }
}

function onCrash(r: RoundInfo) {
  if (st.phase === 'crashed') return;
  st.phase = 'crashed';
  st.crashX = r.crashX!;
  st.crashSeenAt = performance.now();
  st.history.unshift({ nonce: r.nonce, crashX: r.crashX!, serverSeedHash: r.serverSeedHash, clientSeed: r.clientSeed });
  st.history.length = Math.min(st.history.length, 60);
  if (r.balance !== undefined) setBalance(r.balance);
  const my = st.my;
  if (my?.placed) {
    if (!my.cashedX && r.bet?.cashedX) {
      my.cashedX = r.bet.cashedX;
      my.win = r.bet.win;
    }
    if (!my.cashedX) my.lost = true;
    const win = my.win ?? 0;
    st.bets.unshift({ nonce: r.nonce, bet: my.bet, x: my.cashedX ?? 0, win, at: Date.now() });
    st.bets.length = Math.min(st.bets.length, 100);
    if (st.auto.running) afterAutoRound(my.bet, win);
  }
  renderHistory();
  if (st.sheet === 'menu' && st.tab === 'history') renderTab();
  sync();
}

// ------------------------------------------------------------------ autobet
function startAuto() {
  const c = st.autoChoice;
  Object.assign(st.auto, { running: true, infinite: c.rounds === 0, remaining: c.rounds, base: st.bet, profit: 0 });
  closeSheet();
  if (st.phase === 'betting' && !st.my) void place(st.bet, st.target);
  sync();
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  if (reason) toast(reason);
  sync();
}
function afterAutoRound(bet: number, win: number) {
  const a = st.auto, c = st.autoChoice;
  a.profit += win - bet;
  const pct = win > 0 ? c.onWin : c.onLoss;
  st.bet = pct ? Math.max(1, Math.round(bet * (1 + pct / 100))) : a.base;
  if (!a.infinite && --a.remaining <= 0) return stopAuto('Autobet finished');
  if (c.stopProfit > 0 && a.profit >= c.stopProfit * a.base) return stopAuto(`Stopped on profit: +${money(a.profit)} ${st.currency}`);
  if (c.stopLoss > 0 && -a.profit >= c.stopLoss * a.base) return stopAuto(`Stopped on loss: ${money(a.profit)} ${st.currency}`);
}

// ------------------------------------------------------------------ the action button
function mainAction() {
  if (st.busy) return;
  if (st.auto.running) return stopAuto();
  if (st.queued) return void cancel();
  if (st.my?.placed && !st.my.cashedX && st.phase === 'running') return void cashOut();
  if (st.my?.placed && st.phase === 'betting') return void cancel();
  if (st.phase === 'betting' && !st.my) return void place(st.bet, st.target);
  st.queued = { bet: st.bet, auto: st.target };
  sync();
}

function sync() {
  const act = $<HTMLButtonElement>('[data-a="act"]');
  const m = st.phase === 'running' ? multAt(now() - (st.round?.startAt ?? 0)) : 1;
  let t = 'BET', s = '', cls = '';
  if (st.auto.running) {
    t = 'STOP';
    s = st.auto.infinite ? '∞' : String(st.auto.remaining);
    cls = 'auto';
  } else if (st.queued) {
    t = 'CANCEL';
    s = 'next round';
    cls = 'wait';
  } else if (st.my?.placed && st.phase === 'running' && !st.my.cashedX) {
    t = 'CASH OUT';
    s = money(Math.round(st.my.bet * m));
    cls = 'cash';
  } else if (st.my?.placed && st.phase === 'betting') {
    t = 'CANCEL';
    s = 'waiting';
    cls = 'wait';
  } else if (st.phase !== 'betting') {
    t = 'BET';
    s = 'next round';
  }
  if (q('actT').textContent !== t) q('actT').textContent = t;
  if (q('actS').textContent !== s) q('actS').textContent = s;
  act.className = `sm-spin cr-act ${cls}`;
  act.disabled = st.busy;
  act.setAttribute('aria-label', t === 'CASH OUT' ? `Cash out ${s}` : t.toLowerCase());
  q('bet').innerHTML = `${money(st.bet)}<small>${esc(st.currency)}</small>`;
  q('target').textContent = xfmt(st.target);
  const locked = st.auto.running;
  document.querySelectorAll<HTMLButtonElement>('[data-a="betDown"],[data-a="betUp"],[data-a="bet"],[data-a="tDown"],[data-a="tUp"],[data-a="target"]').forEach((b) => (b.disabled = locked));
  $('[data-a="auto"]').classList.toggle('on', st.auto.running);
  if (st.sheet === 'bet') q('betNow').innerHTML = `${money(st.bet)}<small>${esc(st.currency)}</small>`;
  if (st.sheet === 'target') {
    q('targetNow').textContent = xfmt(st.target);
    q('chance').textContent = `${(99 / st.target).toFixed(2)}% chance`;
  }
}

function setBalance(b: number) {
  const up = b > st.balance && st.balance > 0;
  st.balance = b;
  q('balance').textContent = money(b);
  if (up) {
    const el = $('.sm-balance');
    el.classList.remove('up');
    void el.offsetWidth;
    el.classList.add('up');
  }
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ cash-out moment
let cardT = 0;
function cashMoment(x: number, win: number, bet: number) {
  graphRef?.celebrate(x);
  const el = q('card');
  el.hidden = false;
  el.classList.remove('in', 'out');
  void el.offsetWidth;
  el.classList.add('in');
  q('cardSub').textContent = `at ${xfmt(x)} · profit +${money(win - bet)}`;
  const amt = q('cardAmt');
  const t0 = performance.now();
  const tick = () => {
    const u = Math.min(1, (performance.now() - t0) / 700);
    amt.innerHTML = `+${money(Math.round(win * (1 - Math.pow(1 - u, 3))))}<small>${esc(st.currency)}</small>`;
    if (u < 1) requestAnimationFrame(tick);
  };
  tick();
  clearTimeout(cardT);
  cardT = window.setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => (el.hidden = true), 350);
  }, 2200);
}

// ------------------------------------------------------------------ results strip, toast
function pillCls(x: number) {
  return x >= 10 ? 'gold' : x >= 2 ? 'green' : '';
}
function renderHistory() {
  q('hist').innerHTML = st.history.slice(0, 10).map((h, i) => `<span class="cr-pill sm-num ${pillCls(h.crashX)}${i === 0 ? ' new' : ''}">${xfmt(h.crashX)}</span>`).join('');
}
let toastT = 0;
function toast(text: string) {
  const el = $('.sm-toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = window.setTimeout(() => el.classList.remove('show'), 2400);
}
const msg = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return /INSUFFICIENT/.test(m) ? 'Not enough balance' : /LIMIT/.test(m) ? 'Bet is outside the table limits' : m.replace(/^[A-Z_]+:\s*/, '');
};

// ------------------------------------------------------------------ sheets
function openSheet(name: typeof st.sheet) {
  closeSheet(true);
  st.sheet = name;
  if (name === 'bet') q('bets').innerHTML = st.levels.map((v) => `<button class="sm-chip ${v === st.bet ? 'on' : ''}" data-bet="${v}">${money(v)}</button>`).join('');
  if (name === 'target') q('targets').innerHTML = TARGETS.map((v) => `<button class="sm-chip ${v === st.target ? 'on' : ''}" data-target="${v}">${xfmt(v)}</button>`).join('');
  if (name === 'auto') renderAuto();
  if (name === 'menu') renderTab();
  $(`[data-sheet="${name}"]`).classList.add('open');
  $('.sm-scrim').classList.add('open');
  sync();
}
function closeSheet(quiet = false) {
  document.querySelectorAll('.sm-sheet.open').forEach((s) => s.classList.remove('open'));
  $('.sm-scrim').classList.remove('open');
  st.sheet = '';
  if (!quiet) sync();
}

function renderAuto() {
  const c = st.autoChoice;
  const chip = (k: string, v: number, label: string) => `<button class="sm-chip ${(c as Record<string, number>)[k] === v ? 'on' : ''}" data-ap="${k}" data-val="${v}">${label}</button>`;
  q('autoBody').innerHTML = `
    <h3>Number of bets</h3><div class="sm-chips seg">${[10, 25, 50, 100].map((n) => chip('rounds', n, String(n))).join('')}${chip('rounds', 0, '∞')}</div>
    <h3>On win</h3><div class="sm-chips seg">${chip('onWin', 0, 'Reset')}${[25, 50, 100].map((n) => chip('onWin', n, `+${n}%`)).join('')}</div>
    <h3>On loss</h3><div class="sm-chips seg">${chip('onLoss', 0, 'Reset')}${[25, 50, 100].map((n) => chip('onLoss', n, `+${n}%`)).join('')}</div>
    <h3>Stop on profit</h3><div class="sm-chips seg">${[0, 10, 50, 100].map((n) => chip('stopProfit', n, n ? `${n}× bet` : 'Off')).join('')}</div>
    <h3>Stop on loss</h3><div class="sm-chips seg">${[0, 10, 20, 50].map((n) => chip('stopLoss', n, n ? `${n}× bet` : 'Off')).join('')}</div>
    <p class="lead" style="margin-top:16px">Cashes out at <b>${xfmt(st.target)}</b> with a <b>${money(st.bet)} ${esc(st.currency)}</b> bet. Change either in the dock first.</p>
    <button class="sm-cta" data-a="autoStart">Start autobet</button>`;
}

function renderTab() {
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.tab === st.tab));
  const body = q('tab');
  if (st.tab === 'rules') {
    const rows = [1.5, 2, 3, 5, 10, 100, 1000].map((x) => `<li><span>${xfmt(x)}<small>pays ${(x - 1).toFixed(2)}× profit</small></span><span>${(99 / x).toFixed(x >= 100 ? 3 : 2)}%</span></li>`).join('');
    body.innerHTML = `
      <div class="sm-facts"><div class="sm-fact"><span class="sm-label">RTP</span><b>99.00%</b></div><div class="sm-fact"><span class="sm-label">Max win</span><b>1,000,000×</b></div><div class="sm-fact"><span class="sm-label">Min cash out</span><b>1.01×</b></div><div class="sm-fact"><span class="sm-label">Betting window</span><b>5 s</b></div></div>
      <h3>How a round works</h3>
      <p>Place a bet in the <b>5 seconds before take-off</b>. The rocket climbs and the multiplier rises from 1.00×. Press <b>Cash out</b> any time to win your bet × the multiplier, or let your <b>Cash out at</b> target do it for you.</p>
      <p>If the rocket crashes before you cash out, the bet is lost. About 1 round in 100 crashes at 1.00×.</p>
      <h3>Chance of reaching a target</h3>
      <ul class="sm-tiers">${rows}</ul>
      <p class="lead">The return is 99% whatever target you choose: higher targets pay more and are reached less often. Space bets or cashes out.</p>`;
  } else if (st.tab === 'settings') {
    const row = (k: keyof typeof st.settings, icon: keyof typeof icons, label: string, sub: string) =>
      `<div class="sm-row"><span class="ico">${icons[icon]}</span><span class="txt">${label}<small>${sub}</small></span><button class="sm-sw" role="switch" aria-checked="${st.settings[k]}" data-set="${k}" aria-label="${label}"></button></div>`;
    body.innerHTML = `<div class="sm-list">${row('sound', 'soundOn', 'Sound', 'Game sounds')}${row('reduced', 'motion', 'Reduce motion', 'Calmer camera, fewer particles')}${row('space', 'keyboard', 'Space to bet', 'Space bets and cashes out')}</div>`;
  } else if (st.tab === 'history') {
    body.innerHTML = st.bets.length
      ? `<div class="sm-hist">${st.bets.map((b) => `<div class="sm-h"><span>Round ${b.nonce}<span class="sm-tag">${b.x ? xfmt(b.x) : 'CRASHED'}</span></span><span class="w ${b.win > 0 ? 'pos' : ''}">${b.win > 0 ? '+' : ''}${money(b.win - b.bet)}</span><span class="meta">Bet ${money(b.bet)} ${esc(st.currency)} · ${new Date(b.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>`).join('')}</div>`
      : `<div class="sm-empty">Your bets this session show here.</div>`;
  } else {
    body.innerHTML = `
      <p class="lead">Every crash point comes from your seeds: <b>HMAC-SHA256(server seed, client seed:nonce)</b>, first 32 bits n → max(1, ⌊99 × 2³² ÷ (n + 1)⌋ ÷ 100). The server seed is fixed before you bet; you see its hash now and the seed itself when you rotate.</p>
      <h3>Server seed (hashed)</h3><code>${st.serverSeedHash}</code>
      <h3>Client seed</h3><input type="text" data-v="cs" value="${esc(st.clientSeed)}" aria-label="Client seed">
      <h3>Next nonce</h3><code>${(st.round?.nonce ?? 0) + 1}</code>
      <button class="sm-ghost" data-a="csSave">Change client seed</button>
      <button class="sm-cta" data-a="rotate">Rotate and verify</button>
      ${st.verified}`;
  }
}

async function rotate() {
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const rows = await Promise.all(st.history.filter((h) => h.serverSeedHash === r.revealed.serverSeedHash).map(async (h) => ({ h, x: await crashPoint(seed, h.clientSeed, h.nonce) })));
    const ok = hashOk && rows.every((x) => x.x === x.h.crashX);
    st.verified = `<h3>Revealed seed</h3><code>${seed}</code>
      <p class="${ok ? 'ok' : 'bad'}"><b>${ok ? 'Verified' : 'Mismatch'}:</b> ${hashOk ? 'the seed matches its hash' : 'the seed does not match its hash'}${rows.length ? `, and all ${rows.length} rounds re-computed here match` : ''}.</p>
      ${rows.length ? `<div class="sm-hist">${rows.slice(0, 12).map((x) => `<div class="sm-h"><span>Nonce ${x.h.nonce}</span><span class="w ${x.x === x.h.crashX ? 'pos' : ''}">${xfmt(x.x)} ${x.x === x.h.crashX ? '✓' : '✗'}</span></div>`).join('')}</div>` : ''}`;
    renderTab();
  } catch (e) {
    toast(/wait/.test(msg(e)) ? 'Rotate between rounds, after this one crashes' : msg(e));
  }
}

// ------------------------------------------------------------------ intro splash (shell's)
function intro(rocket: string) {
  if (store.get('introSkip', false)) return;
  const el = document.createElement('div');
  el.className = 'sm-intro';
  el.innerHTML = `<div class="in">
      <div class="brand">Crash</div>
      <div class="tag">Win up to 1,000,000× your bet</div>
      <div class="cards">
        <div class="card"><div class="art"><img src="${rocket}" alt="" style="width:120px;height:auto"></div><div><b>Bet before take-off</b><p>Five seconds to place a bet, then the rocket launches.</p></div></div>
        <div class="card"><div class="art cr-ico">${icons.coins}</div><div><b>Cash out in time</b><p>Your win is the bet × the multiplier when you cash out.</p></div></div>
        <div class="card"><div class="art cr-ico">${icons.shield}</div><div><b>99% RTP, provably fair</b><p>Every crash point comes from your own seeds.</p></div></div>
      </div>
      <button class="sm-cta play" data-a="introPlay">Play</button>
      <label class="skip"><input type="checkbox" data-v="introSkip"> Don't show this again</label>
    </div>`;
  $('#sm').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
}

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const a = t.closest<HTMLElement>('[data-a]')?.dataset.a;
    const chipBet = t.closest<HTMLElement>('[data-bet]');
    if (chipBet && !st.auto.running) {
      st.bet = Number(chipBet.dataset.bet);
      store.set('bet', st.bet);
      document.querySelectorAll('[data-bet]').forEach((c) => c.classList.toggle('on', c === chipBet));
      return sync();
    }
    const chipT = t.closest<HTMLElement>('[data-target]');
    if (chipT) {
      setTarget(Number(chipT.dataset.target));
      document.querySelectorAll('[data-target]').forEach((c) => c.classList.toggle('on', c === chipT));
      return;
    }
    const ap = t.closest<HTMLElement>('[data-ap]');
    if (ap) {
      (st.autoChoice as Record<string, number>)[ap.dataset.ap!] = Number(ap.dataset.val);
      store.set('autoChoice', st.autoChoice);
      return renderAuto();
    }
    const tab = t.closest<HTMLElement>('[data-tab]');
    if (tab) {
      st.tab = tab.dataset.tab as Tab;
      return renderTab();
    }
    const sw = t.closest<HTMLElement>('[data-set]');
    if (sw) {
      const k = sw.dataset.set as keyof typeof st.settings;
      st.settings[k] = !st.settings[k];
      store.set(k, st.settings[k]);
      applySettings();
      return renderTab();
    }
    switch (a) {
      case 'act': return mainAction();
      case 'betDown': return stepBet(-1);
      case 'betUp': return stepBet(1);
      case 'tDown': return stepTarget(-1);
      case 'tUp': return stepTarget(1);
      case 'bet': return openSheet('bet');
      case 'target': return openSheet('target');
      case 'auto': return st.auto.running ? stopAuto() : openSheet('auto');
      case 'autoStart': return startAuto();
      case 'menu': return openSheet('menu');
      case 'fairQuick':
        st.tab = 'fair';
        return openSheet('menu');
      case 'close': return closeSheet();
      case 'targetSet': {
        const v = parseFloat(q<HTMLInputElement>('targetIn').value);
        if (Number.isFinite(v) && v >= MIN_CASHOUT) setTarget(v);
        else toast(`Targets start at ${xfmt(MIN_CASHOUT)}`);
        return;
      }
      case 'sound':
        st.settings.sound = !st.settings.sound;
        store.set('sound', st.settings.sound);
        return applySettings();
      case 'rotate': return void rotate();
      case 'csSave': {
        const v = q<HTMLInputElement>('cs').value.trim();
        if (!v) return;
        const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
        st.clientSeed = r.clientSeed;
        return toast('Client seed changed: it applies from the next round');
      }
      case 'introPlay': {
        const el = $('.sm-intro');
        if (q<HTMLInputElement>('introSkip').checked) store.set('introSkip', true);
        el.classList.remove('show');
        return void setTimeout(() => el.remove(), 400);
      }
      case 'home':
        if (embedded) window.parent.postMessage({ type: 'slotmaker:close' }, '*');
        else history.back();
        return;
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input')) return;
    if (e.code === 'Space' && st.settings.space && !st.sheet) {
      e.preventDefault();
      mainAction();
    }
    if (e.key === 'Escape') closeSheet();
  });
}

function applySettings() {
  $('[data-a="sound"]').innerHTML = st.settings.sound ? icons.soundOn : icons.soundOff;
  if (graphRef) graphRef.reduced = st.settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clock() {
  const tick = () => (q('clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  tick();
  setInterval(tick, 15_000);
}

// ------------------------------------------------------------------ frame loop
function frame(graph: Graph) {
  const r = st.round;
  if (r) {
    const n = now();
    if (st.phase === 'betting' && n >= r.startAt) {
      st.phase = 'running';
      sync();
    }
    if (st.phase === 'running') {
      const t = n - r.startAt;
      const m = multAt(t);
      if (st.my?.placed && !st.my.cashedX && st.my.auto && m >= st.my.auto) {
        st.my.cashedX = st.my.auto;
        st.my.win = Math.round(st.my.bet * st.my.auto);
        cashMoment(st.my.auto, st.my.win, st.my.bet);
        sync();
      }
      void poll();
      if (st.my?.placed && !st.my.cashedX) sync();
      graph.draw({ phase: 'running', t, m, countdown: 0, secondsLeft: 0, marks: marks() });
    } else if (st.phase === 'crashed') {
      graph.draw({ phase: 'crashed', t: Math.log(st.crashX) / 0.00007, m: st.crashX, countdown: 0, secondsLeft: 0, marks: marks() });
      if (performance.now() - st.crashSeenAt > AFTER_MS && !st.advancing) void nextRound();
    } else {
      const left = Math.max(0, r.startAt - n);
      graph.draw({ phase: 'betting', t: 0, m: 1, countdown: left / BETTING_MS, secondsLeft: left / 1000, marks: [] });
    }
  }
  requestAnimationFrame(() => frame(graph));
}
const marks = () => (st.my?.cashedX ? [{ x: st.my.cashedX, label: `+${money(st.my.win! - st.my.bet)} @ ${xfmt(st.my.cashedX)}` }] : []);

// ------------------------------------------------------------------ start
async function start() {
  render();
  wire();
  clock();
  const qs = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = qs.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'crash', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ balance: number; betLevels: number[]; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string } }>('authenticate');
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.levels = a.betLevels.map((v) => Math.round(v * MICRO));
  const saved = store.get('bet', 0);
  st.bet = st.levels.includes(saved) ? saved : (st.levels.find((v) => v >= MICRO) ?? st.levels[0]!);
  q('coin').innerHTML = coin(st.currency);
  setBalance(a.balance);
  await document.fonts.load('800 40px "Outfit Variable"').catch(() => undefined);

  const graph = new Graph($<HTMLCanvasElement>('[data-canvas]'));
  graphRef = graph;
  const load = async (src: string) => {
    const im = new Image();
    im.src = src;
    await im.decode().catch(() => undefined);
    return im;
  };
  const [bg, mid, near, rocket, space, boom] = await Promise.all(['bg.jpg', 'canyon_mid.png', 'rocks_near.png', 'rocket.png', 'space.jpg', 'boom.png'].map((f) => load(`./art/${f}`)));
  graph.setBackdrop(bg!);
  graph.setMidground(mid!);
  graph.setForeground(near!);
  graph.setHero(rocket!, 0.12);
  graph.setSpace(space!);
  graph.setExplosion(boom!);
  applySettings();
  // keep the graph clear of the bars, like the slots fit between them
  const measure = () => {
    const top = $('.sm-top').getBoundingClientRect().bottom + $('.cr-hist').getBoundingClientRect().height + 6;
    const bar = $('.sm-bar-in').getBoundingClientRect();
    graph.setInsets(top, Math.max(0, innerHeight - bar.top + 8));
    document.documentElement.style.setProperty('--cr-dock', `${Math.round(innerHeight - bar.top)}px`);
  };
  new ResizeObserver(measure).observe($('.sm-bar'));
  addEventListener('resize', measure);
  measure();

  await nextRound();
  sync();
  requestAnimationFrame(() => frame(graph));
  intro('./art/rocket.png');
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
}

void start().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});
