import '@fontsource-variable/outfit';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { DICE_MAX_CHANCE, DICE_MIN_CHANCE, DICE_POINTS, diceChanceFor, diceChanceOf, diceInt, diceMultiplier, diceRoll, diceRound2, diceValidRange, diceWindows, diceWinsRange, type DiceMode } from '../../../packages/platform/src/dice.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { chainScroll } from '../../../packages/shell/src/scrollChain.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameAudio, speaker } from '../../../packages/shell/src/gameAudio.js';

// short effects ship packed (sfx/pack.mp3), all taken from our other games: Blackjack's chips for the bet and the
// roll, Lantern Lode's crystal clack for the landing, Blackjack's win / blackjack / lose stings, Wheel's clicker for the handles
const audio = new GameAudio({}, { sfx: 0.9, music: 0.4 });
let lastTick = 0;
function tickSound() {
  const now = performance.now();
  if (now - lastTick < 40) return;
  lastTick = now;
  audio.play('tick_1', { rate: 1.15 + Math.random() * 0.15, gain: 0.1 });
}

/** the white-label logo the page head applied (cached brand, or the build default) */
const brandLogo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? './art/raw-casino.png';

// ------------------------------------------------------------------ types and state
type BetRes = { roundId: string; nonce: number; serverSeedHash: string; roll: number; x: number; win: number; balance: number };
type Roll = { nonce: number; bet: number; mode: DiceMode; points: number[]; roll: number; x: number; win: number; serverSeedHash: string; clientSeed: string };
type Adjust = { mode: 'reset' | 'inc'; pct: number };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const ICON: Record<string, keyof typeof icons> = { fair: 'shield', close: 'close', info: 'info' };
const ic = (k: string, cls = 'ic') => `<span class="${cls}">${icons[ICON[k] ?? (k as keyof typeof icons)] ?? ''}</span>`;
const embedded = window.parent !== window;
document.documentElement.classList.toggle('embedded', embedded);
chainScroll();
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.dice.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.dice.' + k, v); } catch { /* private mode */ }
  },
};

const clampChance = (c: number) => Math.min(DICE_MAX_CHANCE, Math.max(DICE_MIN_CHANCE, diceRound2(c)));
const MODES: { id: DiceMode; label: string; icon: string }[] = [
  { id: 'under', label: 'Roll under', icon: '<line class="t" x1="2" y1="7" x2="32" y2="7"/><line class="w" x1="2" y1="7" x2="15" y2="7"/><rect class="h" x="14" y="1" width="3.5" height="12" rx="1.5"/>' },
  { id: 'over', label: 'Roll over', icon: '<line class="t" x1="2" y1="7" x2="32" y2="7"/><line class="w" x1="17" y1="7" x2="32" y2="7"/><rect class="h" x="15.5" y="1" width="3.5" height="12" rx="1.5"/>' },
  { id: 'between', label: 'Between', icon: '<line class="t" x1="2" y1="7" x2="32" y2="7"/><line class="w" x1="10" y1="7" x2="24" y2="7"/><rect class="h" x="8" y="1" width="3.5" height="12" rx="1.5"/><rect class="h" x="22.5" y="1" width="3.5" height="12" rx="1.5"/>' },
  { id: 'outside', label: 'Outside', icon: '<line class="t" x1="2" y1="7" x2="32" y2="7"/><line class="w" x1="2" y1="7" x2="10" y2="7"/><line class="w" x1="24" y1="7" x2="32" y2="7"/><rect class="h" x="8" y="1" width="3.5" height="12" rx="1.5"/><rect class="h" x="22.5" y="1" width="3.5" height="12" rx="1.5"/>' },
  { id: 'double', label: 'Two windows', icon: '<line class="t" x1="1" y1="7" x2="33" y2="7"/><line class="w" x1="4" y1="7" x2="13" y2="7"/><line class="w" x1="21" y1="7" x2="30" y2="7"/><rect class="h" x="2.5" y="1" width="3" height="12" rx="1.3"/><rect class="h" x="11.5" y="1" width="3" height="12" rx="1.3"/><rect class="h" x="19.5" y="1" width="3" height="12" rx="1.3"/><rect class="h" x="28.5" y="1" width="3" height="12" rx="1.3"/>' },
];
const DEFAULTS: Record<DiceMode, number[]> = { under: [49.5], over: [50.5], between: [25.25, 74.75], outside: [24.75, 75.25], double: [10, 34.75, 60, 84.75] };
const savedPts = (() => {
  const all = { ...DEFAULTS };
  try {
    const s = JSON.parse(store.get('points', '{}')) as Partial<Record<DiceMode, number[]>>;
    for (const m of Object.keys(DEFAULTS) as DiceMode[]) if (s[m] && diceValidRange(m, s[m])) all[m] = s[m]!;
  } catch { /* first visit */ }
  return all;
})();
const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  serverBalance: 0,
  /** the win on the roll still landing: shown when it lands */
  pending: 0,
  mode: ((MODES.some((m) => m.id === store.get('mode', 'over')) ? store.get('mode', 'over') : 'over') as DiceMode),
  pts: savedPts,
  tab: 'manual' as 'manual' | 'auto',
  advanced: store.get('advanced', '0') === '1',
  busy: false,
  rolling: false,
  rolls: [] as Roll[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  auto: { running: false, remaining: 0, infinite: false, base: 0, current: 0, profit: 0, last: 0, onWin: { mode: 'reset', pct: 0 } as Adjust, onLoss: { mode: 'reset', pct: 0 } as Adjust, stopProfit: 0, stopLoss: 0 },
};
const points = () => st.pts[st.mode];
const chance = () => diceChanceOf(st.mode, points());
const mult = () => diceMultiplier(chance());
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (micros: number) => `${micros >= 0 ? '+' : '−'}$${money(Math.abs(micros))}`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
const fmtX = (x: number) => `${x >= 1000 ? Math.round(x).toLocaleString('en-US') : x.toFixed(x >= 100 ? 2 : 4).replace(/0+$/, '').replace(/\.$/, '')}×`;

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
      <div class="payout"><b data-payout>$0.00</b><span>Payout on win</span></div>
      <label class="fl"><span>Range type</span><span class="muted" data-mode-name></span></label>
      <div class="ranges" role="radiogroup" aria-label="Range type">${MODES.map((m) => `<button type="button" role="radio" data-mode-pick="${m.id}" title="${m.label}" aria-label="${m.label}"><svg viewBox="0 0 34 14">${m.icon}</svg></button>`).join('')}</div>
      <div class="auto-only">
        <label class="fl"><span>Number of Bets</span></label>
        <div class="field"><input data-count inputmode="numeric" placeholder="Infinite" value="${store.get('count', '')}" aria-label="Number of bets, empty for infinite"><span class="suffix inf">∞</span></div>
        <label class="adv-row"><span>Advanced</span><input type="checkbox" class="sw" data-advanced ${st.advanced ? 'checked' : ''} aria-label="Advanced autobet"></label>
        <div class="adv" data-adv ${st.advanced ? '' : 'hidden'}>
          ${adjustField('win', 'On Win')}
          ${adjustField('loss', 'On Loss')}
          <div class="two">
            <div><label class="fl"><span>Stop on Profit</span></label><div class="field"><span class="cur" data-cur></span><input data-stop-profit inputmode="decimal" placeholder="0.00"></div></div>
            <div><label class="fl"><span>Stop on Loss</span></label><div class="field"><span class="cur" data-cur></span><input data-stop-loss inputmode="decimal" placeholder="0.00"></div></div>
          </div>
          <div class="profits"><div><small>Current Profit</small><b data-cur-profit>$0.00</b></div><div><small>Last Game Profit</small><b data-last-profit>$0.00</b></div></div>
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
        <span class="bal" data-balance-pill><b data-balance>—</b><em data-fun-tag>Fun</em></span>
        <button class="gb" data-speaker aria-label="Sound"></button>
        <button class="gb" data-rules aria-label="Rules">${ic('info')}</button>
      </div>
      <div class="recent" data-hist aria-label="Last rolls"></div>
      <div class="toast" data-toast hidden></div>
      <div class="cashcard" data-card hidden><small>Win</small><b data-card-amt></b><span data-card-x></span></div>
      <div class="bigroll" data-bigroll aria-hidden="true"></div>
      <div class="board">
        <div class="track-wrap" data-wrap>
          <div class="marker" data-marker hidden><i class="glow" data-glow></i><i class="beam" data-beam></i><b class="val" data-die><span data-roll>0.00</span></b></div>
          <div class="track" data-track><div class="rail" data-rail><i class="shine" data-shine></i></div><div data-handles></div></div>
          <div class="scale">${[0, 25, 50, 75, 100].map((v) => `<span style="left:${v}%">${v}</span>`).join('')}</div>
        </div>
        <div class="nums">
          <label class="num"><small>Multiplier</small><span class="field"><input data-mult inputmode="decimal" aria-label="Multiplier"><span class="suffix">×</span></span></label>
          <label class="num"><small data-dir-label>Roll Over</small><span class="field ro"><output data-target></output><button type="button" class="swap" data-swap aria-label="Switch to the opposite range"><svg viewBox="0 0 24 24"><path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/></svg></button></span></label>
          <label class="num"><small>Win Chance</small><span class="field"><input data-chance inputmode="decimal" aria-label="Win chance"><span class="suffix">%</span></span></label>
        </div>
      </div>
      <div class="foot">
        <button class="net" data-fair-open><i></i>Provably fair · 99% RTP · Max 9,900×</button>
        <span class="grow"></span>
        <span class="muted" data-nonce></span>
      </div>
    </main>
    <section class="mybets">
      <h3>Your bets</h3>
      <table><thead><tr><th>Roll</th><th>Bet</th><th>Range</th><th>Result</th><th>Multiplier</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="6">Your bets this session show here.</td></tr></tbody></table>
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
function setBet(micros: number) {
  $<HTMLInputElement>('[data-bet]').value = (micros / MICRO).toFixed(2);
  store.set('bet', (micros / MICRO).toFixed(2));
  sync();
}
/** the one place the target changes: from the bar, the multiplier, the chance or the swap */
const locked = () => st.auto.running || st.busy;
const modeLabel = (m: DiceMode) => MODES.find((x) => x.id === m)!.label;
const rangeText = (m: DiceMode, p: number[]) => m === 'under' ? `< ${p[0]!.toFixed(2)}` : m === 'over' ? `≥ ${p[0]!.toFixed(2)}` : m === 'double' ? `${p[0]!.toFixed(2)}–${p[1]!.toFixed(2)} · ${p[2]!.toFixed(2)}–${p[3]!.toFixed(2)}` : `${p[0]!.toFixed(2)} – ${p[1]!.toFixed(2)}`;

/** store the points of the current range type (and remember them per type) */
function setPoints(p: number[], from?: 'mult' | 'chance') {
  const before = chance();
  st.pts[st.mode] = p.map(diceRound2);
  store.set('points', JSON.stringify(st.pts));
  if (chance() !== before) tickSound();
  drawBar();
  if (from !== 'mult') $<HTMLInputElement>('[data-mult]').value = mult().toFixed(4);
  if (from !== 'chance') $<HTMLInputElement>('[data-chance]').value = chance().toFixed(2);
  sync();
}
/**
 * A typed win chance resizes the current range around where it already sits: one handle moves for over and under,
 * a window grows or shrinks about its middle, and the two windows of a double share the chance between them.
 */
function pointsForChance(c: number): number[] | null {
  const p = points(), m = st.mode;
  const fit = (a: number, b: number): [number, number] => {
    const w = b - a;
    if (a < 0.01) return [0.01, 0.01 + w];
    if (b > 99.99) return [99.99 - w, 99.99];
    return [a, b];
  };
  let out: number[];
  if (m === 'under') out = [c];
  else if (m === 'over') out = [100 - c];
  else if (m === 'between') {
    const mid = (p[0]! + p[1]!) / 2;
    out = fit(mid - c / 2, mid + c / 2);
  } else if (m === 'outside') {
    const mid = (p[0]! + p[1]!) / 2, lose = 100 - c;
    out = fit(mid - lose / 2, mid + lose / 2);
  } else {
    const share = (p[1]! - p[0]!) / Math.max(0.01, p[1]! - p[0]! + p[3]! - p[2]!);
    const w1 = c * share, w2 = c - w1;
    let [a, b] = fit((p[0]! + p[1]!) / 2 - w1 / 2, (p[0]! + p[1]!) / 2 + w1 / 2);
    let [cc, d] = fit((p[2]! + p[3]!) / 2 - w2 / 2, (p[2]! + p[3]!) / 2 + w2 / 2);
    // the windows may not overlap: push them apart, or start from an even split
    if (cc < b) {
      const gap = (100 - c) / 3;
      [a, b, cc, d] = [gap, gap + w1, 2 * gap + w1, 2 * gap + w1 + w2];
    }
    out = [a, b, cc, d];
  }
  out = out.map(diceRound2);
  return diceValidRange(m, out) ? out : null;
}
function setChance(c: number, from?: 'mult' | 'chance') {
  if (locked()) return;
  const p = pointsForChance(clampChance(c));
  if (p) setPoints(p, from);
}
/** the opposite range: under ↔ over keeps the chance; between ↔ outside keeps the handles */
function swap() {
  if (locked() || st.mode === 'double') return;
  const p = points();
  const next: Record<DiceMode, DiceMode> = { under: 'over', over: 'under', between: 'outside', outside: 'between', double: 'double' };
  const m = next[st.mode];
  let q = m === 'over' ? [diceRound2(100 - p[0]!)] : m === 'under' ? [diceRound2(100 - p[0]!)] : [...p];
  if (!diceValidRange(m, q)) q = DEFAULTS[m];
  st.mode = m;
  store.set('mode', m);
  sfx.bet(true);
  const b = $('[data-swap]');
  b.classList.toggle('spin');
  setPoints(q);
}
function setMode(m: DiceMode) {
  if (locked() || m === st.mode) return;
  st.mode = m;
  store.set('mode', m);
  audio.play('chip_1', { gain: 0.35, rate: 1.1 });
  setPoints(points());
}

/** the rail's inset inside the track (22px, 16px on phones) */
const pad = () => ($('[data-rail]') as HTMLElement).offsetLeft || 22;
/** the bar: red underneath, the winning windows green on top, one diamond per point with its value */
function drawBar() {
  const p = points(), m = st.mode;
  const rail = $('[data-rail]');
  rail.querySelectorAll('.win').forEach((w) => w.remove());
  for (const [a, b] of diceWindows(m, p)) {
    const w = document.createElement('i');
    w.className = 'win';
    w.style.cssText = `left:${a}%;width:${b - a}%`;
    w.dataset.a = String(a);
    w.dataset.b = String(b);
    rail.prepend(w);
  }
  const box = $('[data-handles]');
  if (box.childElementCount !== p.length) {
    box.innerHTML = p.map((_, i) => `<button type="button" class="handle" data-h="${i}" role="slider" aria-label="Point ${i + 1}" aria-valuemin="0" aria-valuemax="100"><span class="grip"><i></i><i></i><i></i></span><b></b></button>`).join('');
  }
  box.querySelectorAll<HTMLElement>('[data-h]').forEach((h, i) => {
    // left of the 14px track padding, as a share of the rail's width
    h.style.left = `calc(${pad()}px + (100% - ${2 * pad()}px) * ${p[i]! / 100})`;
    h.setAttribute('aria-valuenow', p[i]!.toFixed(2));
    h.querySelector('b')!.textContent = p[i]!.toFixed(2);
  });
  $('[data-target]').textContent = rangeText(m, p);
  $('[data-dir-label]').textContent = modeLabel(m);
  $('[data-mode-name]').textContent = modeLabel(m);
  document.querySelectorAll<HTMLElement>('[data-mode-pick]').forEach((b) => {
    b.classList.toggle('on', b.dataset.modePick === m);
    b.setAttribute('aria-checked', String(b.dataset.modePick === m));
  });
  ($('[data-swap]') as HTMLButtonElement).disabled = m === 'double' || locked();
}

/** move one point, kept in order and inside 0.01%–98% win chance (it stops at the nearest allowed spot) */
function moveHandle(i: number, v: number) {
  const p = [...points()], m = st.mode;
  const lo = i > 0 ? p[i - 1]! + (m === 'double' && i === 2 ? 0 : 0.01) : 0.01;
  const hi = i < p.length - 1 ? p[i + 1]! - (m === 'double' && i === 1 ? 0 : 0.01) : 99.99;
  const want = Math.round(Math.min(hi, Math.max(lo, v)) * 100), from = Math.round(p[i]! * 100);
  const ok = (k: number) => {
    const q = [...p];
    q[i] = k / 100;
    return diceValidRange(m, q);
  };
  let k = want;
  if (!ok(k)) {
    // walk back towards where it was until the chance is allowed again
    let a = from, b = want;
    while (Math.abs(b - a) > 1) {
      const mid = Math.round((a + b) / 2);
      if (ok(mid)) a = mid;
      else b = mid;
    }
    k = a;
  }
  if (k === from) return;
  p[i] = k / 100;
  setPoints(p);
}

/** dragging a diamond (or tapping the rail, which takes the nearest) sets a point, in 0.01 steps */
function wireBar() {
  const track = $('[data-track]');
  let active = -1;
  const valueAt = (clientX: number) => {
    const r = track.getBoundingClientRect();
    return Math.min(100, Math.max(0, ((clientX - r.left - pad()) / (r.width - 2 * pad())) * 100));
  };
  track.addEventListener('pointerdown', (e) => {
    if (locked()) return;
    const v = valueAt(e.clientX);
    const h = (e.target as HTMLElement).closest<HTMLElement>('[data-h]');
    if (h) active = Number(h.dataset.h);
    else {
      const p = points();
      active = p.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(p[best]! - v) ? i : best), 0);
    }
    track.setPointerCapture(e.pointerId);
    track.classList.add('drag');
    track.querySelector(`[data-h="${active}"]`)?.classList.add('active');
    moveHandle(active, v);
  });
  track.addEventListener('pointermove', (e) => active >= 0 && moveHandle(active, valueAt(e.clientX)));
  const end = () => {
    track.querySelectorAll('.active').forEach((x) => x.classList.remove('active'));
    active = -1;
    track.classList.remove('drag');
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
  track.addEventListener('keydown', (e) => {
    const h = (e.target as HTMLElement).closest<HTMLElement>('[data-h]');
    if (!h || locked()) return;
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const i = Number(h.dataset.h);
    moveHandle(i, points()[i]! + dir * (e.shiftKey ? 1 : 0.01));
  });
}

// ------------------------------------------------------------------ rolling
let markerAt = 50;
async function roll(bet: number) {
  if (st.busy) return false;
  if (!(bet > 0)) {
    toast('Enter a bet amount', 'err');
    return false;
  }
  if (bet > st.serverBalance - st.pending) {
    stopAuto('Not enough balance');
    toast('Not enough balance', 'err');
    return false;
  }
  st.busy = true;
  sync();
  const mode = st.mode, pts = [...points()], clientSeed = st.clientSeed;
  const quick = st.auto.running;
  if (!quick) audio.play('chip_1', { gain: 0.45, rate: 0.95 + Math.random() * 0.1 });
  try {
    const r = await call<BetRes>('diceBet', { bet, mode, points: pts });
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    st.serverBalance = r.balance;
    st.pending = r.win;
    showBalance();
    await land(r.roll, r.win > 0, quick, r.win - bet, r.x);
    st.pending = 0;
    showBalance();
    st.rolls.unshift({ nonce: r.nonce, bet, mode, points: pts, roll: r.roll, x: r.x, win: r.win, serverSeedHash: r.serverSeedHash, clientSeed });
    st.rolls.length = Math.min(st.rolls.length, 200);
    renderHistory();
    renderBets();
    st.busy = false;
    if (st.auto.running) afterAutoRoll(bet, r.win);
    sync();
    return true;
  } catch (e) {
    st.busy = false;
    toast(msg(e), 'err');
    stopAuto();
    sync();
    return false;
  }
}

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** where a value sits, in px from the left of the track-wrap */
function xOf(v: number) {
  const w = $('[data-wrap]').clientWidth;
  return pad() + ((w - 2 * pad()) * v) / 100;
}

/**
 * The landing. The die hops from where it last landed to the roll, tumbling a full turn while the number runs up,
 * squashes as it lands and sends a ripple along the rail. A win lights its window, throws sparks, floats the profit
 * and (from 10×) shows the win card; a loss flashes red and the die shudders.
 */
function land(value: number, won: boolean, quick: boolean, profit: number, x: number) {
  return new Promise<void>((done) => {
    const m = $('[data-marker]'), die = $('[data-die]'), label = $('[data-roll]'), glow = $('[data-glow]');  // die: the result pill
    const ms = reduceMotion() ? 0 : quick ? 330 : 640;
    const from = markerAt;
    m.hidden = false;
    m.classList.remove('won', 'lost');
    m.style.setProperty('--x', `${xOf(value)}px`);
    audio.play('chips_stack', { gain: quick ? 0.22 : 0.4, rate: 1.05 + Math.random() * 0.15 });
    if (ms) {
      const dist = Math.min(1, Math.abs(value - from) / 60);
      m.animate([{ left: `${xOf(from)}px` }, { left: `${xOf(value)}px` }], { duration: ms, easing: 'cubic-bezier(.22,.9,.3,1)' });
      const hop = quick ? 10 : 18 + 18 * dist, tilt = (value >= from ? 1 : -1) * (quick ? 4 : 8);
      die.animate([
        { transform: 'translate(-50%, 0) rotate(0deg) scale(1)' },
        { transform: `translate(-50%, ${-hop}px) rotate(${tilt}deg) scale(1.06)`, offset: 0.42 },
        { transform: `translate(-50%, 0) rotate(0deg) scale(1.14, .86)`, offset: 0.86 },
        { transform: 'translate(-50%, 0) rotate(0deg) scale(1)' },
      ], { duration: ms + (quick ? 40 : 120), easing: 'cubic-bezier(.3,.7,.4,1)' });
    }
    const t0 = performance.now();
    const step = (now: number) => {
      const u = ms ? Math.min(1, (now - t0) / ms) : 1;
      const e = 1 - Math.pow(1 - u, 3);
      label.textContent = (from + (value - from) * e).toFixed(2);
      if (u < 1) return void requestAnimationFrame(step);
      label.textContent = value.toFixed(2);
      markerAt = value;
      m.classList.add(won ? 'won' : 'lost');
      const big = $('[data-bigroll]');
      big.textContent = value.toFixed(2);
      big.className = `bigroll ${won ? 'won' : 'lost'}`;
      if (!reduceMotion()) {
        $('[data-beam]').animate([{ transform: 'scaleY(0)', opacity: 1 }, { transform: 'scaleY(1)', opacity: 1, offset: 0.35 }, { transform: 'scaleY(1)', opacity: 0 }], { duration: quick ? 380 : 700, easing: 'ease-out' });
        big.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(.92)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }], { duration: 420, easing: 'ease-out' });
      }
      audio.play('land', { gain: quick ? 0.35 : 0.55, rate: 0.95 + Math.random() * 0.1 });
      impact(value, won, quick);
      if (won) {
        audio.play(x >= 10 ? 'win_big' : 'win', { gain: quick ? 0.35 : x >= 10 ? 0.8 : 0.6 });
        if (!quick) floatProfit(value, profit);
        if (x >= 10 && !quick) winCard(profit + 0, x);
      } else {
        audio.play('lose', { gain: quick ? 0.12 : 0.3 });
        if (!reduceMotion()) die.animate([{ transform: 'translate(-50%, 0)' }, { transform: 'translate(calc(-50% - 6px), 0) rotate(-4deg)' }, { transform: 'translate(calc(-50% + 5px), 0) rotate(3deg)' }, { transform: 'translate(calc(-50% - 2px), 0)' }, { transform: 'translate(-50%, 0)' }], { duration: 320 });
      }
      if (!reduceMotion()) glow.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 700, easing: 'ease-out' });
      setTimeout(done, quick ? 70 : 220);
    };
    requestAnimationFrame(step);
  });
}

/** what the landing does to the bar and the stage */
function impact(value: number, won: boolean, quick: boolean) {
  const col = won ? 'var(--win)' : 'var(--lose)';
  const stage = $('.stage');
  stage.style.setProperty('--hx', `${(xOf(value) / $('[data-wrap]').clientWidth) * 100}%`);
  stage.style.setProperty('--hc', won ? '#2fd27a' : '#ff5a5f');
  stage.classList.remove('flash');
  void stage.offsetWidth;
  stage.classList.add('flash');
  // the sweep of light from the landing spot
  const sh = $('[data-shine]');
  sh.classList.remove('run');
  sh.style.left = `${value}%`;
  void sh.offsetWidth;
  sh.classList.add('run');
  if (reduceMotion()) return;
  const track = $('[data-track]');
  // a ripple on the rail where it landed
  const rp = document.createElement('i');
  rp.className = 'ripple';
  rp.style.cssText = `left:${xOf(value)}px;--c:${col}`;
  track.appendChild(rp);
  rp.animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: `scale(${quick ? 3 : 5})`, opacity: 0 }], { duration: quick ? 380 : 620, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => rp.remove();
  if (!won) {
    track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 220 });
    return;
  }
  // the window it landed in lights up
  $('[data-rail]').querySelectorAll<HTMLElement>('.win').forEach((w) => {
    if (value >= Number(w.dataset.a) && value < Number(w.dataset.b)) {
      w.classList.remove('pulse');
      void w.offsetWidth;
      w.classList.add('pulse');
    }
  });
  // sparks out of the die
  const wrap = $('[data-wrap]');
  const n = quick ? 6 : 14, cx = xOf(value), cy = 84;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.cssText = `left:${cx}px;top:${cy}px;--c:${i % 3 ? '#2fd27a' : '#bfffd8'}`;
    wrap.appendChild(s);
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5, d = (quick ? 26 : 44) + Math.random() * 40;
    s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.8 - 10}px) scale(.2)`, opacity: 0 }], { duration: 520 + Math.random() * 300, easing: 'cubic-bezier(.15,.8,.3,1)' }).onfinish = () => s.remove();
  }
}

/** the profit rises out of the die and fades */
function floatProfit(value: number, profit: number) {
  if (reduceMotion() || profit <= 0) return;
  const f = document.createElement('b');
  f.className = 'float';
  f.textContent = `+$${money(profit)}`;
  f.style.cssText = `left:${xOf(value)}px;top:30px`;
  $('[data-wrap]').appendChild(f);
  f.animate([{ transform: 'translate(-50%, 10px) scale(.8)', opacity: 0 }, { transform: 'translate(-50%, -8px) scale(1.05)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%, -40px) scale(1)', opacity: 0 }], { duration: 1300, easing: 'ease-out' }).onfinish = () => f.remove();
}
/** from 10×: the win card in the middle of the stage for a moment */
let cardT = 0;
function winCard(profit: number, x: number) {
  const c = $('[data-card]');
  $('[data-card-amt]').textContent = `$${money(profit)}`;
  $('[data-card-x]').textContent = `${fmtX(x)} win`;
  clearTimeout(cardT);
  c.hidden = false;
  c.className = 'cashcard in';
  cardT = window.setTimeout(() => {
    c.className = 'cashcard out';
    cardT = window.setTimeout(() => (c.hidden = true), 300);
  }, 1700);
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
  store.set('count', count ? String(count) : '');
  const adv = st.advanced;
  Object.assign(st.auto, {
    running: true, infinite: count === 0, remaining: count, base: bet, current: bet, profit: 0, last: 0,
    // without Advanced, every bet is the same and nothing stops it but the count or you
    onWin: adv ? readAdjust('win') : { mode: 'reset', pct: 0 }, onLoss: adv ? readAdjust('loss') : { mode: 'reset', pct: 0 },
    stopProfit: adv ? Math.round((parseFloat($<HTMLInputElement>('[data-stop-profit]').value) || 0) * MICRO) : 0,
    stopLoss: adv ? Math.round((parseFloat($<HTMLInputElement>('[data-stop-loss]').value) || 0) * MICRO) : 0,
  });
  showProfits();
  void roll(st.auto.current);
  sync();
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  if (reason) toast(reason, 'info');
  sync();
}
function afterAutoRoll(bet: number, win: number) {
  const a = st.auto;
  a.last = win - bet;
  a.profit += a.last;
  showProfits();
  const adj = win > 0 ? a.onWin : a.onLoss;
  a.current = adj.mode === 'reset' ? a.base : Math.max(1, Math.round(bet * (1 + adj.pct / 100)));
  setBet(a.current);
  if (!a.infinite && --a.remaining <= 0) return stopAuto('Autobet finished');
  if (a.stopProfit > 0 && a.profit >= a.stopProfit) return stopAuto(`Stopped on profit: ${signed(a.profit)}`);
  if (a.stopLoss > 0 && -a.profit >= a.stopLoss) return stopAuto(`Stopped on loss: ${signed(a.profit)}`);
  setTimeout(() => {
    if (st.auto.running) void roll(st.auto.current);
  }, 220);
}
function showProfits() {
  const put = (sel: string, v: number) => {
    const el = $(sel);
    el.textContent = signed(v).replace('+', '');
    el.className = v > 0 ? 'g' : v < 0 ? 'r' : '';
  };
  put('[data-cur-profit]', st.auto.profit);
  put('[data-last-profit]', st.auto.last);
}

// ------------------------------------------------------------------ main button
function mainAction() {
  if (st.tab === 'auto') return st.auto.running ? stopAuto() : startAuto();
  const bet = betMicros();
  store.set('bet', (bet / MICRO).toFixed(2));
  void roll(bet);
}

function sync() {
  const btn = $<HTMLButtonElement>('[data-act]');
  const t = $('[data-act-t]'), sub = $('[data-act-s]');
  let label = 'Bet', small = '', cls = '';
  if (st.tab === 'auto') {
    label = st.auto.running ? 'Stop Autobet' : 'Start Autobet';
    cls = st.auto.running ? 'stop' : '';
    small = st.auto.running ? `${st.auto.infinite ? '∞' : st.auto.remaining} left · ${signed(st.auto.profit)}` : '';
  } else if (st.busy) {
    small = 'Rolling…';
    cls = 'locked';
  }
  if (t.textContent !== label) t.textContent = label;
  if (sub.textContent !== small) sub.textContent = small;
  btn.className = `act ${cls}`;
  btn.disabled = cls === 'locked';
  const auto = st.auto.running;
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.panel input, .panel .field button, .seg button').forEach((el) => {
    if (el.closest('.adj') && el.matches('[data-pct]')) el.disabled = auto || $('button.on', el.closest('.adj')!).dataset.mode === 'reset';
    else el.disabled = auto;
  });
  const boardLocked = locked();
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('[data-mult], [data-chance], [data-h], [data-mode-pick]').forEach((el) => (el.disabled = boardLocked));
  ($('[data-swap]') as HTMLButtonElement).disabled = boardLocked || st.mode === 'double';
  $('.board').classList.toggle('locked', boardLocked);
  $('[data-payout]').textContent = `$${money(Math.floor(betMicros() * mult()))}`;
  $('[data-nonce]').textContent = st.nonce ? `Roll ${st.nonce}` : '';
}

function showBalance() {
  const b = st.serverBalance - st.pending;
  $('[data-balance]').textContent = `$${money(b)}`;
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists
function renderHistory() {
  $('[data-hist]').innerHTML = st.rolls.slice(0, 6).map((d, i) => `<span class="chip ${d.win > 0 ? 'w' : 'l'}${i === 0 ? ' new' : ''}" title="Roll ${d.nonce}">${d.roll.toFixed(2)}</span>`).join('');
}
function renderBets() {
  $('[data-bets]').innerHTML = st.rolls.length
    ? st.rolls.slice(0, 50).map((b) => `<tr><td>${b.nonce}</td><td>$${money(b.bet)}</td><td class="r">${rangeText(b.mode, b.points)}</td><td class="${b.win > 0 ? 'g' : 'r'}">${b.roll.toFixed(2)}</td><td class="${b.win > 0 ? 'g' : 'r'}">${b.win > 0 ? fmtX(b.x) : '0×'}</td><td class="${b.win > 0 ? 'g' : 'r'}">${signed(b.win - b.bet)}</td></tr>`).join('')
    : `<tr class="empty"><td colspan="6">Your bets this session show here.</td></tr>`;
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
function fairness(extra = '') {
  openModal(`<h2>${ic('fair')} Fairness</h2>
    <p class="lead">Every roll comes from your seeds: <code>HMAC-SHA256(server seed, client seed:nonce)</code>, first 32 bits → <code>n</code>; the roll is <code>⌊n × 10000 ÷ 2³²⌋ ÷ 100</code>, so 0.00 to 99.99. The server seed is fixed before you bet; you see its hash now and the seed itself when you rotate.</p>
    <label class="fl"><span>Active client seed</span></label>
    <div class="field"><input data-cs value="${st.clientSeed}" aria-label="Client seed"><button class="txt" data-cs-save>Change</button></div>
    <label class="fl"><span>Active server seed (hashed)</span></label>
    <div class="field ro mono"><output>${st.serverSeedHash}</output></div>
    <label class="fl"><span>Next roll nonce</span></label>
    <div class="field ro"><output>${st.nonce + 1}</output></div>
    <button class="act ghost wide" data-rotate><b>Rotate seed pair</b><small>Reveals this server seed so you can check every roll made with it</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any roll</h3>
    <div class="two"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"></div>
    <div class="two"><input data-v-n placeholder="Nonce" inputmode="numeric"><button class="act wide" data-v-go><b>Calculate</b></button></div>
    <p class="calc" data-v-res></p>`);
}
async function rotate() {
  if (st.busy) return toast('Rotate once the roll lands', 'err');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.rolls.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const v = diceRoll(await diceInt(seed, d.clientSeed, d.nonce));
      return { d, v, ok: v === d.roll && diceWinsRange(v, d.mode, d.points) === d.win > 0 };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
      <b>${ok ? 'Verified' : 'Mismatch'}: ${hashOk ? 'the revealed seed matches its hash' : 'the seed does not match its hash'}${rows.length ? ` and all ${rows.length} rolls re-computed here match` : ''}.</b>
      <div class="field ro mono"><output>${seed}</output></div>
      ${rows.length ? `<table><thead><tr><th>Nonce</th><th>Shown</th><th>Re-computed</th></tr></thead><tbody>${rows.slice(0, 12).map((q) => `<tr><td>${q.d.nonce}</td><td>${q.d.roll.toFixed(2)}</td><td class="${q.ok ? 'g' : 'r'}">${q.v.toFixed(2)} ${q.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>`);
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e), 'err');
  }
}
function rules() {
  const rows = [[2, 49.5], [5, 19.8], [10, 9.9], [100, 0.99], [1000, 0.099]].map(([x, c]) => `<tr><td>${fmtX(x!)}</td><td>${c}%</td></tr>`).join('');
  openModal(`<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Pick a <b>range type</b>: roll under, roll over, between two numbers, outside them, or inside either of two windows.</li><li>Drag the diamonds, or type a <b>multiplier</b> or <b>win chance</b>, to size the green.</li><li>Hit <b>Bet</b>. A roll from 0.00 to 99.99 lands on the bar: on green you win your bet × the multiplier.</li></ol>
    <div class="facts"><span><b>99%</b>RTP</span><span><b>9,900×</b>Max</span><span><b>0.01%</b>Min chance</span><span><b>98%</b>Max chance</span></div>
    <table><thead><tr><th>Multiplier</th><th>Win chance</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">Multiplier = 99 ÷ win chance, so every number you pick returns 99%. Each green window includes its left number and stops just short of its right one, so the win chance is exactly the green share of the bar. Shortcuts: Space bets, A halves and S doubles the bet, Q switches to the opposite range.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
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
    if (t.closest('[data-swap]')) return swap();
    const pick = t.closest<HTMLElement>('[data-mode-pick]');
    if (pick) return setMode(pick.dataset.modePick as DiceMode);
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
      return toast('Client seed changed: it applies from the next roll', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      if (!(ss && cs && n >= 0)) {
        $('[data-v-res]').textContent = 'Fill in seeds and nonce';
        return;
      }
      $('[data-v-res]').textContent = `Roll ${diceRoll(await diceInt(ss, cs, n)).toFixed(2)}`;
      return;
    }
    if (t.closest('[data-home]')) {
      if (embedded) window.parent.postMessage({ type: 'slotmaker:close' }, '*');
      else history.back();
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-advanced]')) {
      st.advanced = t.checked;
      store.set('advanced', t.checked ? '1' : '0');
      $('[data-adv]').hidden = !t.checked;
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-bet]')) store.set('bet', t.value);
    if (t.matches('[data-chance]')) {
      const c = parseFloat(t.value);
      if (c >= DICE_MIN_CHANCE && c <= DICE_MAX_CHANCE) setChance(c, 'chance');
    }
    if (t.matches('[data-mult]')) {
      const x = parseFloat(t.value);
      if (x >= diceMultiplier(DICE_MAX_CHANCE) && x <= diceMultiplier(DICE_MIN_CHANCE)) setChance(diceChanceFor(x), 'mult');
    }
    sync();
  });
  // typed values settle to what's offered when you leave the field
  $('[data-chance]').addEventListener('blur', () => {
    setChance(parseFloat($<HTMLInputElement>('[data-chance]').value) || chance());
    $<HTMLInputElement>('[data-chance]').value = chance().toFixed(2);
  });
  $('[data-mult]').addEventListener('blur', () => {
    setChance(diceChanceFor(parseFloat($<HTMLInputElement>('[data-mult]').value) || mult()));
    $<HTMLInputElement>('[data-mult]').value = mult().toFixed(4);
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
    if (e.key === 'q') swap();
    if (e.key === 'Escape') $('[data-modal]').hidden = true;
  });
}

// ------------------------------------------------------------------ start
async function start() {
  render();
  wire();
  wireBar();
  drawBar();
  $<HTMLInputElement>('[data-mult]').value = mult().toFixed(4);
  $<HTMLInputElement>('[data-chance]').value = chance().toFixed(2);
  addEventListener('resize', () => {
    drawBar();
    if (!$('[data-marker]').hidden) $('[data-marker]').style.setProperty('--x', `${xOf(markerAt)}px`);
  });
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'dice', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ balance: number; maxWinAmount?: number; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  document.querySelectorAll('[data-cur]').forEach((el) => (el.textContent = '$'));
  $('[data-fun-tag]').hidden = !st.fun;
  st.serverBalance = a.balance;
  showBalance();
  speaker($('[data-speaker]'), audio);
  sync();
  setInterval(sync, 400);

  (window as unknown as { __dice: unknown }).__dice = { st };
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
}

void start().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

