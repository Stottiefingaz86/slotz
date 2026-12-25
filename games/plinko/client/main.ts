import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import { demoRtpNote } from '../../../packages/shell/src/demoRtp.js';
import '@fontsource-variable/outfit';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { pathBucket, pathDirs, plinkoChance, plinkoPath, plinkoRtp, plinkoTable, type PlinkoRisk } from '../../../packages/platform/src/plinko.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { chainScroll } from '../../../packages/shell/src/scrollChain.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameAudio, speaker } from '../../../packages/shell/src/gameAudio.js';

// recorded sound: short effects ship packed (sfx/pack.mp3); music joins when it is made
const audio = new GameAudio({});
/** a tink per peg, a little higher the lower the ball gets; never closer than 22 ms, so a rain of balls stays a patter */
let lastPeg = 0;
function pegSound(row: number, rows: number) {
  const now = performance.now();
  if (now - lastPeg < 22) return;
  lastPeg = now;
  const take = ['peg_hit_1', 'peg_hit_2', 'peg_hit_3', 'peg_hit_4'].filter((n) => audio.has(n));
  audio.play(take[Math.floor(Math.random() * take.length)] ?? 'peg_hit_1', { rate: 0.92 + (row / Math.max(1, rows)) * 0.3 + Math.random() * 0.05, gain: 0.55 });
}
/**
 * the landing: one cheerful pop for every bucket, pitched by what it pays: low buckets sit low and soft,
 * 1× is the take as recorded, and each doubling above that climbs ~3 semitones (capped at ~1.25 octaves)
 */
function landSound(x: number) {
  const semis = Math.max(-8, Math.min(15, Math.log2(Math.max(0.05, x)) * 3));
  audio.play('land', { rate: Math.pow(2, semis / 12), gain: x >= 1 ? Math.min(1.2, 0.85 + Math.log10(x) * 0.15) : 0.6 });
}
import { Board, bucketRgb, fmtX, rgb } from './board.js';

/** the white-label logo the page head applied (cached brand, or the build default) */
const brandLogo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? './art/raw-casino.png';

// ------------------------------------------------------------------ types and state
type BetRes = { roundId: string; nonce: number; serverSeedHash: string; path: number; bucket: number; x: number; win: number; balance: number };
type Drop = { nonce: number; bet: number; x: number; win: number; risk: PlinkoRisk; rows: number; path: number; serverSeedHash: string; clientSeed: string; bucket: number };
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
    try { return localStorage.getItem('sm.plinko.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.plinko.' + k, v); } catch { /* private mode */ }
  },
};

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  /** balance as the platform has it (wins included the moment a ball is bet) */
  serverBalance: 0,
  /** wins on balls still falling: shown when they land */
  pending: 0,
  risk: (store.get('risk', 'medium') as PlinkoRisk),
  rows: Math.min(16, Math.max(8, parseInt(store.get('rows', '16'), 10) || 16)),
  tab: 'manual' as 'manual' | 'auto',
  inflightReq: false,
  drops: [] as Drop[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  auto: { running: false, remaining: 0, infinite: false, base: 0, current: 0, profit: 0, onWin: { mode: 'reset', pct: 0 } as Adjust, onLoss: { mode: 'reset', pct: 0 } as Adjust, stopProfit: 0, stopLoss: 0, timer: 0 },
};
let board: Board;
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const xfmt = (x: number) => `${fmtX(x)}×`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
/** the RTP the casino set for Plinko (99% unless lower): every board's multipliers come from it */
let RTP = 0.99;
const table = () => plinkoTable(st.risk, st.rows, RTP);
const RISKS: { id: PlinkoRisk; label: string }[] = [{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }];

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
      <label class="fl"><span>Risk</span></label>
      <div class="seg risk" data-risk-seg>${RISKS.map((r) => `<button data-risk="${r.id}" class="${r.id === st.risk ? 'on' : ''}">${r.label}</button>`).join('')}</div>
      <label class="fl"><span>Rows</span><span class="muted" data-max></span></label>
      <div class="field rows">
        <output data-rows>${st.rows}</output>
        <input type="range" min="8" max="16" step="1" value="${st.rows}" data-rows-range aria-label="Rows">
        <button data-rows-dn aria-label="Fewer rows">${ic('chevl')}</button><button data-rows-up aria-label="More rows">${ic('chev')}</button>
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
      <div class="graph"><canvas data-canvas></canvas><div class="recent" data-hist aria-label="Last results"></div><div class="toast" data-toast hidden></div><div class="cashcard" data-cashcard hidden><small data-cc-t>BIG WIN</small><b data-cc-amt></b><span data-cc-x></span></div></div>
      <div class="foot">
        <button class="net" data-fair-open><i></i>Provably fair</button>
        <span class="grow"></span>
        <span class="muted" data-nonce></span>
      </div>
    </main>
    <section class="mybets" style="display:none" aria-hidden="true">
      <h3>Your bets</h3>
      <table><thead><tr><th>Ball</th><th>Bet</th><th>Board</th><th>Multiplier</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="5">Your bets this session show here.</td></tr></tbody></table>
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
function setBoard(risk: PlinkoRisk, rows: number) {
  if (board.inFlight > 0 || st.auto.running) return;
  st.risk = risk;
  st.rows = Math.min(16, Math.max(8, rows));
  store.set('risk', st.risk);
  store.set('rows', String(st.rows));
  board.setBoard(st.rows, table());
  document.querySelectorAll<HTMLElement>('[data-risk]').forEach((b) => b.classList.toggle('on', b.dataset.risk === st.risk));
  $('[data-rows]').textContent = String(st.rows);
  $<HTMLInputElement>('[data-rows-range]').value = String(st.rows);
  sync();
}

// ------------------------------------------------------------------ dropping
async function dropBall(bet: number) {
  if (st.inflightReq) return false;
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
  st.inflightReq = true;
  const risk = st.risk, rows = st.rows, clientSeed = st.clientSeed;
  try {
    const r = await call<BetRes>('plinkoBet', { bet, risk, rows , ...(free ? { freeRoundId: free.id } : {}) });
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    st.serverBalance = r.balance;
    if (free) {
      fb!.won(r.win);
      fb!.played();
    }
    st.pending += r.win;
    showBalance();
    board.drop(pathDirs(r.path, rows), () => {
      landSound(r.x);
      st.pending -= r.win;
      showBalance();
      const d: Drop = { nonce: r.nonce, bet, x: r.x, win: r.win, risk, rows, path: r.path, serverSeedHash: r.serverSeedHash, clientSeed, bucket: r.bucket };
      st.drops.unshift(d);
      st.drops.length = Math.min(st.drops.length, 200);
      renderHistory();
      renderBets();
      if (r.x >= 10) bigWin(r.x, r.win);
      if (st.auto.running) afterAutoBall(bet, r.win);
      sync();
    });
    return true;
  } catch (e) {
    toast(msg(e), 'err');
    stopAuto();
    return false;
  } finally {
    st.inflightReq = false;
    sync();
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
  // drops is how many balls are still to be released; results adjust the stake as they land
  autoTick();
  sync();
}
let autoLeft = 0;
function autoTick() {
  const a = st.auto;
  if (!a.running) return;
  if (a.timer) return;
  if (!a.infinite && autoLeft === 0) autoLeft = a.remaining;
  const release = async () => {
    a.timer = 0;
    if (!a.running) return;
    if (!a.infinite && autoLeft <= 0) return;
    const ok = await dropBall(a.current);
    if (!ok) return;
    if (!a.infinite) autoLeft--;
    sync();
    if (a.running && (a.infinite || autoLeft > 0)) a.timer = window.setTimeout(release, 320);
  };
  void release();
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  clearTimeout(st.auto.timer);
  st.auto.timer = 0;
  autoLeft = 0;
  if (reason) toast(reason, 'info');
  sync();
}
function afterAutoBall(bet: number, win: number) {
  const a = st.auto;
  a.profit += win - bet;
  const adj = win >= bet ? a.onWin : a.onLoss;
  a.current = adj.mode === 'reset' ? a.base : Math.max(1, Math.round(bet * (1 + adj.pct / 100)));
  setBet(a.current);
  if (!a.infinite && --a.remaining <= 0) return stopAuto('Autobet finished');
  if (a.stopProfit > 0 && a.profit >= a.stopProfit) return stopAuto(`Stopped on profit: +${money(a.profit)} ${st.currency}`);
  if (a.stopLoss > 0 && -a.profit >= a.stopLoss) return stopAuto(`Stopped on loss: ${money(a.profit)} ${st.currency}`);
}

// ------------------------------------------------------------------ main button
/** taps while a bet is still on its way are queued (a few at most), so fast clicking never loses a ball */
let queue = Promise.resolve();
let queued = 0;
function mainAction() {
  if (st.tab === 'auto') return st.auto.running ? stopAuto() : startAuto();
  const bet = betMicros();
  store.set('bet', (bet / MICRO).toFixed(2));
  if (queued >= 4) return;
  queued++;
  queue = queue.then(() => dropBall(bet)).then(() => void queued--, () => void queued--);
}

function sync() {
  const btn = $<HTMLButtonElement>('[data-act]');
  const t = $('[data-act-t]'), sub = $('[data-act-s]');
  let label = 'Bet', small = '', cls = '';
  if (st.tab === 'auto') {
    label = st.auto.running ? 'Stop Autobet' : 'Start Autobet';
    cls = st.auto.running ? 'stop' : '';
    small = st.auto.running ? `${st.auto.infinite ? '∞' : st.auto.remaining} left · ${st.auto.profit >= 0 ? '+' : ''}${money(st.auto.profit)}` : '';
  } else if (board?.inFlight) small = `${board.inFlight} ball${board.inFlight > 1 ? 's' : ''} dropping`;
  if (t.textContent !== label) t.textContent = label;
  if (sub.textContent !== small) sub.textContent = small;
  btn.className = `act ${cls}`;
  btn.disabled = false;
  const locked = st.auto.running;
  // the board can't change while balls are on it
  const boardLocked = locked || (board?.inFlight ?? 0) > 0;
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.panel input, .panel .field button, .seg button').forEach((el) => {
    if (el.closest('.adj') && el.matches('[data-pct]')) el.disabled = locked || $('button.on', el.closest('.adj')!).dataset.mode === 'reset';
    else if (el.matches('[data-risk], [data-rows-range], [data-rows-up], [data-rows-dn]')) el.disabled = boardLocked;
    else el.disabled = locked || (!!freeNow() && !!el.closest('.field.bet'));
  });
  $('.panel').classList.toggle('board-locked', boardLocked);
  const t0 = table();
  $('[data-max]').textContent = `Max ${xfmt(t0[0]!)}`;
  $('[data-hint]').textContent = boardLocked && st.tab === 'manual' && !locked ? 'Risk and rows unlock when the balls land' : '';
  $('[data-nonce]').textContent = st.nonce ? `Ball ${st.nonce}` : '';
}

function showBalance() {
  const b = st.serverBalance - st.pending;
  // dollars only: no coin icon, a $ amount
  $('[data-balance]').textContent = `$${money(b)}`;
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists
function renderHistory() {
  // newest first, like the bucket it landed in; a short list (no fade-out strip)
  $('[data-hist]').innerHTML = st.drops.slice(0, 6).map((d, i) => {
    const col = bucketRgb(d.bucket, d.rows);
    return `<span class="chip${i === 0 ? ' new' : ''}" style="--c:${rgb(col)};--d:${rgb(col.map((v) => Math.round(v * 0.55)))}" title="Ball ${d.nonce}">${fmtX(d.x)}×</span>`;
  }).join('');
}
function renderBets() {
  $('[data-bets]').innerHTML = st.drops.length
    ? st.drops.slice(0, 50).map((b) => `<tr><td>${b.nonce}</td><td>${money(b.bet)}</td><td class="r">${b.risk[0]!.toUpperCase() + b.risk.slice(1)} · ${b.rows}</td><td class="${b.x >= 1 ? 'g' : 'r'}">${xfmt(b.x)}</td><td class="${b.win >= b.bet ? 'g' : 'r'}">${b.win >= b.bet ? '+' : ''}${money(b.win - b.bet)}</td></tr>`).join('')
    : `<tr class="empty"><td colspan="5">Your bets this session show here.</td></tr>`;
}

let cardT = 0;
function bigWin(x: number, win: number) {
  const el = $('[data-cashcard]');
  el.hidden = false;
  el.classList.remove('in', 'out');
  void el.offsetWidth;
  el.classList.add('in');
  $('[data-cc-t]').textContent = x >= 100 ? 'MEGA WIN' : 'BIG WIN';
  $('[data-cc-x]').textContent = `${xfmt(x)} multiplier`;
  const amt = $('[data-cc-amt]');
  const t0 = performance.now();
  const tick = () => {
    const u = Math.min(1, (performance.now() - t0) / 800);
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
  }, 2400);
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
const riskOpts = (sel: PlinkoRisk) => RISKS.map((r) => `<option value="${r.id}"${r.id === sel ? ' selected' : ''}>${r.label}</option>`).join('');
function fairness(extra = '') {
  openModal(`<h2>${ic('fair')} Fairness</h2>
    <p class="lead">Every bounce comes from your seeds: <code>HMAC-SHA256(server seed, client seed:nonce)</code> gives 32 bytes; at row <i>i</i> the ball goes right when byte <i>i</i> is 128 or more. The bucket is the number of rights. The server seed is fixed before you bet; you see its hash now and the seed itself when you rotate.</p>
    <p class="lead">The ball you see is real physics: a free drop, chosen from real drops that land in the bucket your seeds decided. Its bounces are for show; the payout is set by the seeds.</p>
    <label class="fl"><span>Active client seed</span></label>
    <div class="field"><input data-cs value="${st.clientSeed}" aria-label="Client seed"><button class="txt" data-cs-save>Change</button></div>
    <label class="fl"><span>Active server seed (hashed)</span></label>
    <div class="field ro mono"><output>${st.serverSeedHash}</output></div>
    <label class="fl"><span>Next ball nonce</span></label>
    <div class="field ro"><output>${st.nonce + 1}</output></div>
    <button class="act ghost wide" data-rotate><b>Rotate seed pair</b><small>Reveals this server seed so you can check every ball dropped with it</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any ball</h3>
    <div class="two"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"></div>
    <div class="three"><input data-v-n placeholder="Nonce" inputmode="numeric"><select data-v-risk>${riskOpts(st.risk)}</select><input data-v-rows placeholder="Rows" inputmode="numeric" value="${st.rows}"></div>
    <button class="act wide" data-v-go><b>Calculate</b></button>
    <p class="calc" data-v-res></p>`);
}
async function rotate() {
  if (board.inFlight) return toast('Rotate once the balls have landed', 'err');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.drops.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const bits = await plinkoPath(seed, d.clientSeed, d.nonce, d.rows);
      return { d, x: plinkoTable(d.risk, d.rows, RTP)[pathBucket(bits, d.rows)]!, ok: bits === d.path };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
      <b>${ok ? 'Verified' : 'Mismatch'}: ${hashOk ? 'the revealed seed matches its hash' : 'the seed does not match its hash'}${rows.length ? ` and all ${rows.length} balls re-computed here match` : ''}.</b>
      <div class="field ro mono"><output>${seed}</output></div>
      ${rows.length ? `<table><thead><tr><th>Nonce</th><th>Shown</th><th>Re-computed</th></tr></thead><tbody>${rows.slice(0, 12).map((q) => `<tr><td>${q.d.nonce}</td><td>${xfmt(q.d.x)}</td><td class="${q.ok ? 'g' : 'r'}">${xfmt(q.x)} ${q.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>`);
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e), 'err');
  }
}
function rules() {
  const t = table();
  // one line per multiplier (buckets on both sides, and neighbours paying the same, merged)
  const lines: { x: number; k: number; p: number }[] = [];
  for (let k = 0; k <= st.rows / 2; k++) {
    const p = plinkoChance(st.rows, k) * (k === st.rows - k ? 1 : 2);
    const last = lines[lines.length - 1];
    if (last && last.x === t[k]) last.p += p;
    else lines.push({ x: t[k]!, k, p });
  }
  const rows = lines.map(({ x, k, p }) => `<tr><td><span class="sw" style="background:${rgb(bucketRgb(k, st.rows))}"></span>${xfmt(x)}</td><td>${p * 100 >= 0.01 ? (p * 100).toFixed(2) + '%' : '1 in ' + Math.round(1 / p).toLocaleString('en-US')}</td></tr>`).join('');
  openModal(`<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Pick your <b>risk</b> and how many <b>rows</b> of pegs (8 to 16).</li><li>Hit <b>Bet</b> to drop a ball. It bounces left or right at every peg and lands in a bucket.</li><li>You win your bet × the bucket's multiplier. Drop as many balls as you like at once.</li></ol>
    <div class="facts"><span><b>${(plinkoRtp(st.risk, st.rows, RTP) * 100).toFixed(2)}%</b>RTP</span><span><b>${xfmt(t[0]!)}</b>Max</span><span><b>${st.rows}</b>Rows</span><span><b>${st.risk[0]!.toUpperCase() + st.risk.slice(1)}</b>Risk</span></div>
    <table><thead><tr><th>Bucket (either side)</th><th>Chance</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">More rows and higher risk mean bigger edge multipliers and smaller centre ones. ${RTP >= 0.99 ? 'Every board returns between 98.5% and 99%' : `Every board returns just under ${Math.round(RTP * 100)}%`}; the exact figure for the board you pick shows above. Shortcuts: Space drops a ball, A halves and S doubles the bet.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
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
    if (risk) return setBoard(risk.dataset.risk as PlinkoRisk, st.rows);
    if (t.closest('[data-rows-up]')) return setBoard(st.risk, st.rows + 1);
    if (t.closest('[data-rows-dn]')) return setBoard(st.risk, st.rows - 1);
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
      return toast('Client seed changed: it applies from the next ball', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      const rk = $<HTMLSelectElement>('[data-v-risk]').value as PlinkoRisk, rw = parseInt($<HTMLInputElement>('[data-v-rows]').value, 10);
      if (!(ss && cs && n >= 0 && rw >= 8 && rw <= 16)) {
        $('[data-v-res]').textContent = 'Fill in seeds, nonce and rows (8–16)';
        return;
      }
      const bits = await plinkoPath(ss, cs, n, rw);
      const k = pathBucket(bits, rw);
      $('[data-v-res]').textContent = `Path ${pathDirs(bits, rw).map((d) => (d ? 'R' : 'L')).join('')} → bucket ${k + 1} of ${rw + 1}: ${xfmt(plinkoTable(rk, rw, RTP)[k]!)}`;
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
    if (t.matches('[data-rows-range]')) return setBoard(st.risk, parseInt((t as HTMLInputElement).value, 10));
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
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'plinko', playerId: guest, mode: 'fun' });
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
  board = new Board($<HTMLCanvasElement>('[data-canvas]'));
  board.onPeg = pegSound;
  speaker($('[data-speaker]'), audio);
  board.setBoard(st.rows, table());
  const fit = () => board.setInsets(innerWidth < 768 ? 104 : 66, 30);
  fit();
  addEventListener('resize', fit);
  // painted art, when present
  const load = async (src: string) => {
    const im = new Image();
    im.src = src;
    await im.decode().catch(() => undefined);
    return im;
  };
  void Promise.all([load('./art/bg.jpg'), load('./art/mascot_idle.png'), load('./art/mascot_cheer.png'), load('./art/launcher.png')]).then(([bg, idle, cheer, launcher]) => {
    board.setBackdrop(bg);
    board.setMascot(idle, cheer);
    board.setLauncher(launcher);
  });
  sync();
  // refresh the "balls dropping" label and board lock as balls land
  setInterval(sync, 250);
  (window as unknown as { __plinko: unknown }).__plinko = { st, board };
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
}

void start().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

// tell the lobby a round is still on screen, so My Bets waits for it to finish playing out
setInterval(() => document.documentElement.toggleAttribute('data-busy', (board?.inFlight ?? 0) > 0), 150);
