import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import { demoRtpNote } from '../../../packages/shell/src/demoRtp.js';
import '@fontsource-variable/outfit';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { WHEEL_SEGMENTS, wheelInt, wheelRtp, wheelSegment, wheelTable, type WheelRisk } from '../../../packages/platform/src/wheel.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { chainScroll } from '../../../packages/shell/src/scrollChain.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameAudio, speaker } from '../../../packages/shell/src/gameAudio.js';

// recorded sound: a disco loop under the wheel; short effects ship packed (sfx/pack.mp3)
const audio = new GameAudio({ music_base: './sfx/music_base.mp3' }, { sfx: 0.9, music: 0.4 });
audio.song('music_base');
let lastTick = 0;
/** the clicker: low and soft while the wheel flies, higher and heavier as it crawls to a stop */
function tickSound(u: number) {
  const now = performance.now();
  // fast spins would rattle: never closer than 55 ms
  if (now - lastTick < 55) return;
  lastTick = now;
  const take = ['tick_1', 'tick_2', 'tick_3'].filter((n) => audio.has(n));
  const k = u * u;
  audio.play(take[Math.floor(Math.random() * take.length)] ?? 'tick_1', { rate: 0.9 + k * 0.3 + Math.random() * 0.03, gain: 0.14 + k * 0.22 });
}
/** the result, as the wheel stops: Blackjack's win up to 3×, its blackjack sting from 3×; 0× stays quiet */
function resultSound(x: number) {
  if (x <= 0) return;
  audio.play(x >= 3 ? 'win_big' : 'win_small');
}
import { WheelView, fmtX, rgb, segColor } from './wheel.js';

/** the white-label logo the page head applied (cached brand, or the build default) */
const brandLogo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? './art/raw-casino.png';

// ------------------------------------------------------------------ types and state
type BetRes = { roundId: string; nonce: number; serverSeedHash: string; segment: number; x: number; win: number; balance: number };
type Spin = { nonce: number; bet: number; x: number; win: number; risk: WheelRisk; segments: number; segment: number; serverSeedHash: string; clientSeed: string };
type Adjust = { mode: 'reset' | 'inc'; pct: number };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const ICON: Record<string, keyof typeof icons> = { chev: 'plus', chevl: 'minus', fair: 'shield', close: 'close', info: 'info' };
const ic = (k: string, cls = 'ic') => `<span class="${cls}">${icons[ICON[k] ?? (k as keyof typeof icons)] ?? ''}</span>`;
const embedded = window.parent !== window;
// played inside the casino, the casino's own bar has the way out: don't show a second one
document.documentElement.classList.toggle('embedded', embedded);
chainScroll();
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.wheel.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.wheel.' + k, v); } catch { /* private mode */ }
  },
};
const RISKS: { id: WheelRisk; label: string }[] = [{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }];
const segIn = (v: number) => (WHEEL_SEGMENTS as readonly number[]).includes(v) ? v : 30;

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  serverBalance: 0,
  /** the win on the spin still turning: shown when it stops */
  pending: 0,
  risk: (store.get('risk', 'medium') as WheelRisk),
  segments: segIn(parseInt(store.get('segments', '30'), 10)),
  tab: 'manual' as 'manual' | 'auto',
  busy: false,
  spins: [] as Spin[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  auto: { running: false, remaining: 0, infinite: false, base: 0, current: 0, profit: 0, onWin: { mode: 'reset', pct: 0 } as Adjust, onLoss: { mode: 'reset', pct: 0 } as Adjust, stopProfit: 0, stopLoss: 0 },
};
let view: WheelView;
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
/** the RTP the casino set for Wheel (99% unless lower): every layout's multipliers come from it */
let RTP = 0.99;
const table = () => wheelTable(st.risk, st.segments, RTP);

// ------------------------------------------------------------------ markup
function render() {
  $('#app').innerHTML = `
  <div class="cr">
    <aside class="panel">
      <div class="seg" role="tablist">
        <button class="on" data-tab="manual" role="tab">Manual</button>
        <button data-tab="auto" role="tab">Auto</button>
      </div>
      <label class="fl"><span>Bet Amount</span></label>
      <div class="field bet">
        <span class="cur" data-cur></span>
        <input data-bet inputmode="decimal" value="${store.get('bet', '1.00')}" aria-label="Bet amount">
        <button data-half aria-label="Halve bet">½</button><button data-double aria-label="Double bet">2×</button>
      </div>
      <label class="fl"><span>Risk</span><span class="muted" data-rtp></span></label>
      <div class="seg risk">${RISKS.map((r) => `<button data-risk="${r.id}" class="${r.id === st.risk ? 'on' : ''}">${r.label}</button>`).join('')}</div>
      <label class="fl"><span>Segments</span><span class="muted" data-max></span></label>
      <div class="field rows">
        <output data-segs>${st.segments}</output>
        <input type="range" min="10" max="50" step="10" value="${st.segments}" data-segs-range aria-label="Segments">
        <button data-segs-dn aria-label="Fewer segments">${ic('chevl')}</button><button data-segs-up aria-label="More segments">${ic('chev')}</button>
      </div>
      <div class="auto-only">
        <label class="fl"><span>Number of Bets</span><span class="muted">0 = until stopped</span></label>
        <div class="field"><input data-count inputmode="numeric" value="${store.get('count', '10')}" aria-label="Number of bets"><span class="suffix">∞</span></div>
        ${adjustField('win', 'On Win')}
        ${adjustField('loss', 'On Loss')}
        <div class="two">
          <div><label class="fl"><span>Stop on Profit</span></label><div class="field"><span class="cur" data-cur></span><input data-stop-profit inputmode="decimal" value="0.00"></div></div>
          <div><label class="fl"><span>Stop on Loss</span></label><div class="field"><span class="cur" data-cur></span><input data-stop-loss inputmode="decimal" value="0.00"></div></div>
        </div>
      </div>
      <button class="act" data-act><b data-act-t>Bet</b><small data-act-s></small></button>
      <p class="hint" data-hint></p>
      <div class="brandmark" aria-hidden="true"><img data-brand-logo src="${brandLogo()}" alt=""></div>
    </aside>
    <main class="stage">
      <div class="gbar">
        <button class="gb home" data-home aria-label="Back to lobby">${ic('home')}</button>
        <span class="grow"></span>
        <span class="bal" data-balance-pill><span class="coin" data-coin></span><b data-balance>—</b><em data-fun-tag>Fun</em></span>
        <button class="gb" data-speaker aria-label="Sound"></button>
        <button class="gb" data-rules aria-label="Rules">${ic('info')}</button>
      </div>
      <div class="graph"><canvas data-canvas></canvas><div class="recent" data-hist aria-label="Last results"></div><div class="toast" data-toast hidden></div></div>
      <div class="legend" data-legend></div>
      <div class="foot">
        <button class="net" data-fair-open><i></i>Provably fair</button>
        <span class="grow"></span>
        <span class="muted" data-nonce></span>
      </div>
    </main>
    <section class="mybets" style="display:none" aria-hidden="true">
      <h3>Your bets</h3>
      <table><thead><tr><th>Spin</th><th>Bet</th><th>Wheel</th><th>Multiplier</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="5">Your bets this session show here.</td></tr></tbody></table>
    </section>
  </div>
  <div class="modal" data-modal hidden><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-modal-x aria-label="Close">${ic('close')}</button><div data-modal-body></div></div></div>`;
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
function setBet(micros: number) {
  $<HTMLInputElement>('[data-bet]').value = (micros / MICRO).toFixed(2);
  store.set('bet', (micros / MICRO).toFixed(2));
  sync();
}
function setWheel(risk: WheelRisk, segments: number) {
  if (view.spinning || st.auto.running) return;
  st.risk = risk;
  st.segments = Math.min(50, Math.max(10, Math.round(segments / 10) * 10));
  store.set('risk', st.risk);
  store.set('segments', String(st.segments));
  view.setTable(table());
  document.querySelectorAll<HTMLElement>('[data-risk]').forEach((b) => b.classList.toggle('on', b.dataset.risk === st.risk));
  $('[data-segs]').textContent = String(st.segments);
  $<HTMLInputElement>('[data-segs-range]').value = String(st.segments);
  renderLegend();
  sync();
}

// ------------------------------------------------------------------ spinning
async function spin(bet: number) {
  if (st.busy || view.spinning) return false;
  if (!(bet > 0)) {
    toast('Enter a bet amount', 'err');
    return false;
  }
  const free = freeNow();
  if (free) bet = free.bet;
  if (!free && bet > st.serverBalance - st.pending) {
    stopAuto('Not enough balance');
    toast('Not enough balance', 'err');
    return false;
  }
  st.busy = true;
  sync();
  const risk = st.risk, segments = st.segments, clientSeed = st.clientSeed;
  try {
    const r = await call<BetRes>('wheelBet', { bet, risk, segments , ...(free ? { freeRoundId: free.id } : {}) });
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    st.serverBalance = r.balance;
    if (free) {
      fb!.won(r.win);
      fb!.played();
    }
    st.pending = r.win;
    showBalance();
    const label = r.win > 0 ? `${r.win >= bet ? '+' : ''}${money(r.win)} ${st.currency}` : '';
    audio.play('spin_start', { rate: 0.96 + Math.random() * 0.08, gain: 0.5 });
    view.spinTo(r.segment, r.x, st.auto.running, () => {
      resultSound(r.x);
      st.pending = 0;
      showBalance();
      st.spins.unshift({ nonce: r.nonce, bet, x: r.x, win: r.win, risk, segments, segment: r.segment, serverSeedHash: r.serverSeedHash, clientSeed });
      st.spins.length = Math.min(st.spins.length, 200);
      renderHistory();
      renderBets();
      highlightLegend(r.x);
      st.busy = false;
      if (st.auto.running) afterAutoSpin(bet, r.win);
      sync();
    }, label);
    return true;
  } catch (e) {
    st.busy = false;
    toast(msg(e), 'err');
    stopAuto();
    sync();
    return false;
  }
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
  void spin(st.auto.current);
  sync();
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  if (reason) toast(reason, 'info');
  sync();
}
function afterAutoSpin(bet: number, win: number) {
  const a = st.auto;
  a.profit += win - bet;
  const adj = win >= bet ? a.onWin : a.onLoss;
  a.current = adj.mode === 'reset' ? a.base : Math.max(1, Math.round(bet * (1 + adj.pct / 100)));
  setBet(a.current);
  if (!a.infinite && --a.remaining <= 0) return stopAuto('Autobet finished');
  if (a.stopProfit > 0 && a.profit >= a.stopProfit) return stopAuto(`Stopped on profit: +${money(a.profit)} ${st.currency}`);
  if (a.stopLoss > 0 && -a.profit >= a.stopLoss) return stopAuto(`Stopped on loss: ${money(a.profit)} ${st.currency}`);
  setTimeout(() => {
    if (st.auto.running) void spin(st.auto.current);
  }, 450);
}

// ------------------------------------------------------------------ main button
function mainAction() {
  if (st.tab === 'auto') return st.auto.running ? stopAuto() : startAuto();
  const bet = betMicros();
  store.set('bet', (bet / MICRO).toFixed(2));
  void spin(bet);
}

function sync() {
  const btn = $<HTMLButtonElement>('[data-act]');
  const t = $('[data-act-t]'), sub = $('[data-act-s]');
  const turning = st.busy || (view?.spinning ?? false);
  let label = 'Bet', small = '', cls = '';
  if (st.tab === 'auto') {
    label = st.auto.running ? 'Stop Autobet' : 'Start Autobet';
    cls = st.auto.running ? 'stop' : '';
    small = st.auto.running ? `${st.auto.infinite ? '∞' : st.auto.remaining} left · ${st.auto.profit >= 0 ? '+' : ''}${money(st.auto.profit)}` : '';
  } else if (turning) {
    small = 'Spinning…';
    cls = 'locked';
  }
  if (t.textContent !== label) t.textContent = label;
  if (sub.textContent !== small) sub.textContent = small;
  btn.className = `act ${cls}`;
  btn.disabled = cls === 'locked';
  const locked = st.auto.running;
  const wheelLocked = locked || turning;
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.panel input, .panel .field button, .seg button').forEach((el) => {
    if (el.closest('.adj') && el.matches('[data-pct]')) el.disabled = locked || $('button.on', el.closest('.adj')!).dataset.mode === 'reset';
    else if (el.matches('[data-risk], [data-segs-range], [data-segs-up], [data-segs-dn]')) el.disabled = wheelLocked;
    else el.disabled = locked || (!!freeNow() && !!el.closest('.field.bet'));
  });
  $('.panel').classList.toggle('board-locked', wheelLocked);
  $('[data-rtp]').textContent = `RTP ${(wheelRtp(st.risk, st.segments, RTP) * 100).toFixed(2)}%`;
  $('[data-max]').textContent = `Max ${fmtX(Math.max(...table()))}`;
  $('[data-hint]').textContent = '';
  $('[data-nonce]').textContent = st.nonce ? `Spin ${st.nonce}` : '';
}

function showBalance() {
  const b = st.serverBalance - st.pending;
  // dollars only: no coin icon, a $ amount
  $('[data-balance]').textContent = `$${money(b)}`;
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ legend, lists
/** one chip per multiplier on the wheel; hover shows its chance and profit */
function renderLegend() {
  const t = table();
  const counts = new Map<number, number>();
  for (const x of t) counts.set(x, (counts.get(x) ?? 0) + 1);
  const xs = [...counts.keys()].sort((a, b) => a - b);
  $('[data-legend]').innerHTML = xs.map((x) => {
    const n = counts.get(x)!;
    return `<button class="lg" data-x="${x}" style="--c:${rgb(segColor(x))}"><b>${fmtX(x)}</b><span class="tip">Chance ${((n / t.length) * 100).toFixed(n / t.length < 0.1 ? 1 : 0)}%<br>${n} of ${t.length} segments<br>${x > 0 ? `Profit ${fmtX(x - 1).replace('×', '')}× your bet` : 'No win'}</span></button>`;
  }).join('');
}
function highlightLegend(x: number) {
  document.querySelectorAll<HTMLElement>('.lg').forEach((el) => {
    el.classList.remove('hit');
    if (Number(el.dataset.x) === x) {
      void el.offsetWidth;
      el.classList.add('hit');
    }
  });
}
function renderHistory() {
  $('[data-hist]').innerHTML = st.spins.slice(0, 6).map((d, i) => {
    const col = segColor(d.x);
    return `<span class="chip${i === 0 ? ' new' : ''}${d.x <= 0 ? ' zero' : ''}" style="--c:${rgb(col)};--d:${rgb(col.map((v) => Math.round(v * 0.55)))}" title="Spin ${d.nonce}">${fmtX(d.x)}</span>`;
  }).join('');
}
function renderBets() {
  $('[data-bets]').innerHTML = st.spins.length
    ? st.spins.slice(0, 50).map((b) => `<tr><td>${b.nonce}</td><td>${money(b.bet)}</td><td class="r">${b.risk[0]!.toUpperCase() + b.risk.slice(1)} · ${b.segments}</td><td class="${b.x >= 1 ? 'g' : 'r'}">${fmtX(b.x)}</td><td class="${b.win >= b.bet ? 'g' : 'r'}">${b.win >= b.bet ? '+' : ''}${money(b.win - b.bet)}</td></tr>`).join('')
    : `<tr class="empty"><td colspan="5">Your bets this session show here.</td></tr>`;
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
function openModal(html: string) {
  $('[data-modal-body]').innerHTML = html;
  $('[data-modal]').hidden = false;
}
const riskOpts = (sel: WheelRisk) => RISKS.map((r) => `<option value="${r.id}"${r.id === sel ? ' selected' : ''}>${r.label}</option>`).join('');
function fairness(extra = '') {
  openModal(`<h2>${ic('fair')} Fairness</h2>
    <p class="lead">Every spin comes from your seeds: <code>HMAC-SHA256(server seed, client seed:nonce)</code>, first 32 bits → <code>n</code>; the segment is <code>⌊n × segments ÷ 2³²⌋</code>, counted clockwise from the top. The server seed is fixed before you bet; you see its hash now and the seed itself when you rotate.</p>
    <label class="fl"><span>Active client seed</span></label>
    <div class="field"><input data-cs value="${st.clientSeed}" aria-label="Client seed"><button class="txt" data-cs-save>Change</button></div>
    <label class="fl"><span>Active server seed (hashed)</span></label>
    <div class="field ro mono"><output>${st.serverSeedHash}</output></div>
    <label class="fl"><span>Next spin nonce</span></label>
    <div class="field ro"><output>${st.nonce + 1}</output></div>
    <button class="act ghost wide" data-rotate><b>Rotate seed pair</b><small>Reveals this server seed so you can check every spin made with it</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any spin</h3>
    <div class="two"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"></div>
    <div class="three"><input data-v-n placeholder="Nonce" inputmode="numeric"><select data-v-risk>${riskOpts(st.risk)}</select><select data-v-segs>${WHEEL_SEGMENTS.map((n) => `<option${n === st.segments ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <button class="act wide" data-v-go><b>Calculate</b></button>
    <p class="calc" data-v-res></p>`);
}
async function rotate() {
  if (view.spinning || st.busy) return toast('Rotate once the wheel stops', 'err');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.spins.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const seg = wheelSegment(await wheelInt(seed, d.clientSeed, d.nonce), d.segments);
      return { d, x: wheelTable(d.risk, d.segments, RTP)[seg]!, ok: seg === d.segment };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
      <b>${ok ? 'Verified' : 'Mismatch'}: ${hashOk ? 'the revealed seed matches its hash' : 'the seed does not match its hash'}${rows.length ? ` and all ${rows.length} spins re-computed here match` : ''}.</b>
      <div class="field ro mono"><output>${seed}</output></div>
      ${rows.length ? `<table><thead><tr><th>Nonce</th><th>Shown</th><th>Re-computed</th></tr></thead><tbody>${rows.slice(0, 12).map((q) => `<tr><td>${q.d.nonce}</td><td>${fmtX(q.d.x)}</td><td class="${q.ok ? 'g' : 'r'}">${fmtX(q.x)} ${q.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>`);
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e), 'err');
  }
}
function rules() {
  const t = table();
  const counts = new Map<number, number>();
  for (const x of t) counts.set(x, (counts.get(x) ?? 0) + 1);
  const rows = [...counts.entries()].sort((a, b) => b[0] - a[0]).map(([x, n]) => `<tr><td><span class="sw" style="background:${rgb(segColor(x))}"></span>${fmtX(x)}</td><td>${n} of ${t.length}</td><td>${((n / t.length) * 100).toFixed(n / t.length < 0.1 ? 1 : 0)}%</td></tr>`).join('');
  openModal(`<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Pick your <b>risk</b> and how many <b>segments</b> the wheel has (10 to 50).</li><li>Hit <b>Bet</b> to spin. The segment under the pointer when it stops is your result.</li><li>You win your bet × that segment's multiplier. Grey segments pay nothing.</li></ol>
    <div class="facts"><span><b>${(wheelRtp(st.risk, st.segments, RTP) * 100).toFixed(2)}%</b>RTP</span><span><b>${fmtX(Math.max(...t))}</b>Max</span><span><b>${t.length}</b>Segments</span><span><b>${st.risk[0]!.toUpperCase() + st.risk.slice(1)}</b>Risk</span></div>
    <table><thead><tr><th>Multiplier</th><th>Segments</th><th>Chance</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">Low risk wins often at 1.2× and 1.3×. Medium covers half the wheel with 1.5×–2× and one big segment. High is a single segment worth ${RTP >= 0.99 ? '0.99' : `about ${RTP.toFixed(2)}`} × the segment count, up to ${fmtX(wheelTable('high', 50, RTP)[49]!)}. ${RTP >= 0.99 ? 'Every layout returns exactly 99%.' : `Every layout returns just under ${Math.round(RTP * 100)}%.`} Shortcuts: Space spins, A halves and S doubles the bet.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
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
    if (t.closest('[data-double]')) return sfx.bet(true), setBet(Math.min(st.serverBalance - st.pending, betMicros() * 2));
    const risk = t.closest<HTMLElement>('[data-risk]');
    if (risk) return setWheel(risk.dataset.risk as WheelRisk, st.segments);
    if (t.closest('[data-segs-up]')) return setWheel(st.risk, st.segments + 10);
    if (t.closest('[data-segs-dn]')) return setWheel(st.risk, st.segments - 10);
    const mode = t.closest<HTMLElement>('.adj [data-mode]');
    if (mode) {
      mode.parentElement!.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b === mode));
      return sync();
    }
    if (t.closest('[data-fair-open]')) return fairness();
    if (t.closest('[data-rules]')) return rules();
    if (t.closest('[data-modal-x]') || t.matches('[data-modal]')) return void ($('[data-modal]').hidden = true);
    if (t.closest('[data-rotate]')) return void rotate();
    if (t.closest('[data-cs-save]')) {
      const v = $<HTMLInputElement>('[data-cs]').value.trim();
      if (!v) return;
      const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
      st.clientSeed = r.clientSeed;
      return toast('Client seed changed: it applies from the next spin', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      const rk = $<HTMLSelectElement>('[data-v-risk]').value as WheelRisk, sg = parseInt($<HTMLSelectElement>('[data-v-segs]').value, 10);
      if (!(ss && cs && n >= 0)) {
        $('[data-v-res]').textContent = 'Fill in seeds and nonce';
        return;
      }
      const seg = wheelSegment(await wheelInt(ss, cs, n), sg);
      $('[data-v-res]').textContent = `Segment ${seg + 1} of ${sg}: ${fmtX(wheelTable(rk, sg, RTP)[seg]!)}`;
      return;
    }
    if (t.closest('[data-home]')) {
      if (embedded) window.parent.postMessage({ type: 'slotmaker:close' }, '*');
      else history.back();
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches('[data-bet]')) store.set('bet', (e.target as HTMLInputElement).value);
    if (t.matches('[data-segs-range]')) return setWheel(st.risk, parseInt((t as HTMLInputElement).value, 10));
    sync();
  });
  $('[data-bet]').addEventListener('blur', () => setBet(betMicros()));
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input, select')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) mainAction();
    }
    if (e.key === 'a' && !st.auto.running) sfx.bet(false), setBet(Math.round(betMicros() / 2));
    if (e.key === 's' && !st.auto.running) sfx.bet(true), setBet(Math.min(st.serverBalance - st.pending, betMicros() * 2));
    if (e.key === 'Escape') $('[data-modal]').hidden = true;
  });
}

// ------------------------------------------------------------------ start
async function start() {
  render();
  wire();
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'wheel', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ freeRounds?: FreeRound[]; balance: number; maxWinAmount?: number; originalRtp?: number; realRtp?: number; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  RTP = a.originalRtp ?? 0.99;
  if (a.realRtp !== undefined) demoRtpNote(RTP, a.realRtp);
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  document.querySelectorAll('[data-cur]').forEach((el) => (el.textContent = st.currency === 'USDT' || st.currency === 'USD' || st.currency === 'USDC' ? '$' : st.currency));
  $('[data-fun-tag]').hidden = !st.fun;
  $('[data-coin]').style.display = 'none';
  st.serverBalance = a.balance;
  if (!st.fun) {
    const field = $('[data-bet]').closest('.field')!;
    fb = freeBets({ host: field.parentElement!, before: field.previousElementSibling, money: (m) => `$${money(m)}`, onChange: freeChanged });
    fb.set(a.freeRounds ?? []);
  }
  showBalance();
  await document.fonts.load('800 40px "Outfit Variable"').catch(() => undefined);
  view = new WheelView($<HTMLCanvasElement>('[data-canvas]'));
  view.onTick = tickSound;
  speaker($('[data-speaker]'), audio);
  {
    const logo = new Image();
    logo.onload = () => view.setLogo(logo);
    logo.src = brandLogo();
  }
  view.setTable(table());
  const fit = () => view.setInsets(innerWidth < 768 ? 100 : 14, innerWidth < 768 ? 72 : 84);
  fit();
  addEventListener('resize', fit);
  renderLegend();
  sync();
  setInterval(sync, 300);

  (window as unknown as { __wheel: unknown }).__wheel = { st, view };
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
}

void start().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

// tell the lobby a round is still on screen, so My Bets waits for it to finish playing out
setInterval(() => document.documentElement.toggleAttribute('data-busy', st.busy || !!view?.spinning), 150);
