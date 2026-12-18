import '@fontsource-variable/outfit';
import './style.css';
import { gsap } from 'gsap';
import {
  ROULETTE_RED, ROULETTE_RTP, ROULETTE_WHEEL, rouletteColour, rouletteCovers, rouletteInt, roulettePays, roulettePocket, rouletteReturn,
} from '../../../packages/platform/src/roulette.js';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { GameAudio } from '../../../packages/shell/src/gameAudio.js';
import { CHIPS } from '../../blackjack/client/cards.js';

// ------------------------------------------------------------------ state
type Spin = { at: number; nonce: number; pocket: number; staked: number; returned: number; bets: [string, number][]; serverSeedHash: string; clientSeed: string };
const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];
const ic = (k: keyof typeof icons, cls = 'ic') => `<span class="${cls}">${icons[k] ?? ''}</span>`;
const embedded = window.parent !== window;
document.documentElement.classList.toggle('embedded', embedded);
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.roulette.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.roulette.' + k, v); } catch { /* private mode */ }
  },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  balance: 0,
  minBet: 0,
  maxBet: Infinity,
  busy: false,
  done: [] as Spin[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  fast: store.get('fast', '0') === '1',
  reduced: calm,
};
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sym = () => (['USDT', 'USD', 'USDC'].includes(st.currency) ? '$' : '');
const fmt = (micros: number) => `${sym()}${money(micros)}`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });

// ------------------------------------------------------------------ the table: 14 × 5 units (0 | 12 streets | 2 to 1; dozens; even-money)
const OUTSIDE = ['low', 'even', 'red', 'black', 'odd', 'high'] as const;
const OUT_LABEL: Record<string, string> = { low: '1 to 18', even: 'Even', red: '', black: '', odd: 'Odd', high: '19 to 36' };
const colOf = (n: number) => Math.ceil(n / 3);
const rowOf = (n: number) => 2 - ((n - 1) % 3);
/** where a bet's chip sits, in table units */
function anchor(key: string): [number, number] {
  const [kind, arg = ''] = key.split(':');
  const nums = arg.split('-').map(Number);
  switch (kind) {
    case 'n': {
      const n = nums[0]!;
      return n === 0 ? [0.5, 1.5] : [colOf(n) + 0.5, rowOf(n) + 0.5];
    }
    case 'split': {
      const [a, b] = nums as [number, number];
      if (a === 0) return [1, rowOf(b) + 0.5];
      return b - a === 3 ? [colOf(a) + 1, rowOf(a) + 0.5] : [colOf(a) + 0.5, rowOf(a)];
    }
    case 'street': return [Number(arg) + 0.5, 3];
    case 'line': return [Number(arg) + 1, 3];
    case 'corner': {
      const a = nums[0]!;
      return [colOf(a) + 1, rowOf(a)];
    }
    case 'trio': return [1, arg === '1' ? 2 : 1];
    case 'basket': return [1, 3];
    case 'dozen': return [1 + (Number(arg) - 1) * 4 + 2, 3.5];
    case 'col': return [13.5, 3 - Number(arg) + 0.5];
    default: {
      const i = OUTSIDE.indexOf(kind as (typeof OUTSIDE)[number]);
      return [1 + i * 2 + 1, 4.5];
    }
  }
}
/** which bet a point on the table means (units): the cell, or the line or corner you're on */
function keyAt(ux: number, uy: number): string | null {
  if (uy < 0 || uy >= 5 || ux < 0 || ux >= 14) return null;
  if (uy >= 4) return ux >= 1 && ux < 13 ? OUTSIDE[Math.floor((ux - 1) / 2)]! : null;
  if (uy >= 3) {
    // the bottom edge of the grid (streets and lines) reaches a little into the dozens row
    if (uy < 3.18 && ux >= 1 && ux < 13) return edgeKey(ux, 2.999);
    return ux >= 1 && ux < 13 ? `dozen:${Math.floor((ux - 1) / 4) + 1}` : null;
  }
  if (ux >= 13) return `col:${3 - Math.floor(uy)}`;
  if (ux < 1) return ux > 0.82 ? edgeKey(1.0001, uy) : 'n:0';
  return edgeKey(ux, uy);
}
function edgeKey(ux: number, uy: number) {
  const E = 0.24;
  const col = Math.floor(ux), r = Math.floor(uy);
  const fx = ux - col, fy = uy - r;
  const n = 3 * col - r;
  const L = fx < E, R = fx > 1 - E, T = fy < E, B = fy > 1 - E;
  const key = (k: string) => (rouletteCovers(k) ? k : `n:${n}`);
  // the grid's bottom edge: streets, and lines where two streets meet
  if (B && r === 2) {
    if (L) return col === 1 ? 'basket' : `line:${col - 1}`;
    if (R) return col === 12 ? 'street:12' : `line:${col}`;
    return `street:${col}`;
  }
  const vn = T && r > 0 ? n + 1 : B && r < 2 ? n - 1 : null; // the number above or below
  if ((L || R) && vn !== null) {
    if (L && col === 1) {
      const lo = Math.min(n, vn);
      return lo === 1 ? 'trio:1' : 'trio:2';
    }
    if (R && col === 12) return key(`split:${Math.min(n, vn)}-${Math.max(n, vn)}`);
    const a = Math.min(n, vn) - (L ? 3 : 0);
    return key(`corner:${a}`);
  }
  if (L) return col === 1 ? key(`split:0-${n}`) : key(`split:${n - 3}-${n}`);
  if (R) return col === 12 ? `n:${n}` : key(`split:${n}-${n + 3}`);
  if (vn !== null) return key(`split:${Math.min(n, vn)}-${Math.max(n, vn)}`);
  return `n:${n}`;
}
const NAME = (key: string) => {
  const [kind, arg = ''] = key.split(':');
  const nice: Record<string, string> = { n: 'Straight', split: 'Split', street: 'Street', corner: 'Corner', line: 'Six line', trio: 'Trio', basket: 'First four', dozen: 'Dozen', col: 'Column', red: 'Red', black: 'Black', odd: 'Odd', even: 'Even', low: '1–18', high: '19–36' };
  const covers = rouletteCovers(key) ?? [];
  const what = kind === 'dozen' ? ['1st 12', '2nd 12', '3rd 12'][Number(arg) - 1] : kind === 'col' ? `${arg}${['st', 'nd', 'rd'][Number(arg) - 1]} column` : ['n', 'split', 'street', 'corner', 'line', 'trio', 'basket'].includes(kind!) ? covers.join(', ') : '';
  return `${nice[kind!] ?? kind}${what ? ` ${what}` : ''} · pays ${roulettePays(key) - 1} to 1`;
};

// ------------------------------------------------------------------ markup
const DIAMOND = '<svg viewBox="0 0 24 14" aria-hidden="true"><path d="M12 1 23 7 12 13 1 7z"/></svg>';
function boardHtml() {
  const cells: string[] = [];
  const cell = (x: number, y: number, w: number, h: number, cls: string, label: string, data = '') =>
    cells.push(`<div class="cell ${cls}" style="left:${(x / 14) * 100}%;top:${(y / 5) * 100}%;width:${(w / 14) * 100}%;height:${(h / 5) * 100}%" ${data}><span>${label}</span></div>`);
  cell(0, 0, 1, 3, 'num g zero', '0', 'data-n="0"');
  for (let n = 1; n <= 36; n++) cell(colOf(n), rowOf(n), 1, 1, `num ${ROULETTE_RED.has(n) ? 'r' : 'b'}`, String(n), `data-n="${n}"`);
  for (let c = 1; c <= 3; c++) cell(13, 3 - c, 1, 1, 'out col', '2:1', `data-k="col:${c}"`);
  for (let d = 1; d <= 3; d++) cell(1 + (d - 1) * 4, 3, 4, 1, 'out', ['1st 12', '2nd 12', '3rd 12'][d - 1]!, `data-k="dozen:${d}"`);
  OUTSIDE.forEach((k, i) => cell(1 + i * 2, 4, 2, 1, `out ${k === 'red' ? 'dr' : k === 'black' ? 'db' : ''}`, k === 'red' || k === 'black' ? DIAMOND : OUT_LABEL[k]!, `data-k="${k}"`));
  return `<div class="board" data-board>${cells.join('')}<div class="chips" data-chips></div><div class="ghost" data-ghost hidden></div></div>`;
}
function wheelSvg() {
  const R = 180, step = 360 / 37;
  const pt = (r: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  };
  const wedge = (r0: number, r1: number, a0: number, a1: number) => `M${pt(r0, a0)} L${pt(r1, a0)} A${r1} ${r1} 0 0 1 ${pt(r1, a1)} L${pt(r0, a1)} A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z`;
  // the rotor: the number ring, the pockets under it with chrome frets, then the cone and turret
  const ring = ROULETTE_WHEEL.map((n, i) => {
    const a0 = i * step - step / 2, a1 = a0 + step, c = rouletteColour(n);
    return `<path class="nb ${c}" d="${wedge(120, 146, a0, a1)}"/><path class="pf ${c}" d="${wedge(96, 120, a0, a1)}"/>
      <text class="pn" transform="rotate(${i * step}) translate(0 -133) rotate(0)" text-anchor="middle" dominant-baseline="central">${n}</text>`;
  }).join('');
  const frets = ROULETTE_WHEEL.map((_, i) => `<line class="fret" x1="0" y1="-97" x2="0" y2="-146" transform="rotate(${i * step - step / 2})"/>`).join('');
  const diamonds = Array.from({ length: 8 }, (_, i) => `<path class="dm" d="M0 -162 L3 -157 L0 -152 L-3 -157Z" transform="rotate(${i * 45 + 22.5})"/>`).join('');
  return `<svg class="wheel" viewBox="-${R + 6} -${R + 6} ${2 * R + 12} ${2 * R + 12}" aria-hidden="true">
    <defs>
      <radialGradient id="rw-bowl" cx="50%" cy="42%" r="58%"><stop offset=".7" stop-color="#1b1e23"/><stop offset="1" stop-color="#101215"/></radialGradient>
      <radialGradient id="rw-track" cx="50%" cy="50%" r="50%"><stop offset=".86" stop-color="#121418"/><stop offset="1" stop-color="#1a1d22"/></radialGradient>
      <linearGradient id="rw-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe3e8"/><stop offset="1" stop-color="#8a929c"/></linearGradient>
      <radialGradient id="rw-cone" cx="40%" cy="30%" r="78%"><stop offset="0" stop-color="#5a616b"/><stop offset=".5" stop-color="#363b43"/><stop offset=".85" stop-color="#22262b"/><stop offset="1" stop-color="#16181c"/></radialGradient>
      <radialGradient id="rw-ball" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#e9ecf0"/><stop offset="1" stop-color="#8d96a1"/></radialGradient>
      <radialGradient id="rw-pocket" cx="50%" cy="50%" r="50%"><stop offset=".53" stop-color="#000" stop-opacity=".55"/><stop offset=".66" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="rw-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <circle r="${R + 4}" fill="url(#rw-bowl)"/>
    <circle r="${R + 3}" class="rim"/>
    <circle r="168" fill="url(#rw-track)"/>
    ${diamonds}
    <circle r="148" class="ring-edge"/>
    <g class="rotor" data-rotor>
      ${ring}
      <circle r="96" fill="url(#rw-pocket)"/>
      ${frets}
      <circle r="146" class="band"/><circle r="120" class="band thin"/>
      <circle r="96" fill="url(#rw-cone)"/>
      <circle r="96" class="cone-edge"/>
      <circle r="74" class="cone-ring"/>
    </g>
    <circle r="7" class="ball" fill="url(#rw-ball)" data-ball cx="0" cy="-158"/>
  </svg>`;
}
function render() {
  $('#app').innerHTML = `
  <div class="bj rl">
    <div class="game">
      <header class="hd" data-hd></header>
      <main class="stage" data-stage>
        <div class="felt" aria-hidden="true"></div>
        <div class="tablewrap">
          <div class="wheelwrap" data-wheel><div class="w3">${Array.from({ length: 9 }, (_, i) => `<i class="lay" style="--z:${(i + 1) * 3.5}"></i>`).join('')}${wheelSvg()}<i class="wshade" aria-hidden="true"></i><i class="wlight" aria-hidden="true"></i><div class="turret"><svg viewBox="0 0 40 72" aria-hidden="true"><defs>
  <linearGradient id="tu-cyl" x1="0" x2="1"><stop offset="0" stop-color="#6d7681"/><stop offset=".28" stop-color="#f4f6f8"/><stop offset=".5" stop-color="#c3c9d1"/><stop offset=".82" stop-color="#7c8590"/><stop offset="1" stop-color="#4c535c"/></linearGradient>
  <radialGradient id="tu-ball" cx="36%" cy="30%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#e3e7ec"/><stop offset=".8" stop-color="#8a939e"/><stop offset="1" stop-color="#5b636d"/></radialGradient>
  <radialGradient id="tu-base" cx="40%" cy="20%" r="90%"><stop offset="0" stop-color="#e6eaee"/><stop offset=".6" stop-color="#8d96a1"/><stop offset="1" stop-color="#454c55"/></radialGradient></defs>
  <ellipse cx="20" cy="68" rx="17" ry="3.4" fill="rgba(0,0,0,.45)"/>
  <path d="M5 67c0-4 7-7 15-7s15 3 15 7c0 1.8-6.7 3.2-15 3.2S5 68.8 5 67z" fill="url(#tu-base)"/>
  <path d="M15 61c.6-9 2.4-17 2.6-26h4.8c.2 9 2 17 2.6 26z" fill="url(#tu-cyl)"/>
  <rect x="12" y="27" width="16" height="8" rx="4" fill="url(#tu-cyl)"/>
  <circle cx="20" cy="17" r="10" fill="url(#tu-ball)"/>
  <ellipse cx="16.5" cy="13" rx="3.4" ry="2.2" fill="rgba(255,255,255,.85)"/></svg></div></div><div class="result" data-result hidden><b data-res-n></b></div></div>
          <div class="boardwrap">${boardHtml()}<p class="tip" data-tip>Tap a number, or the line between numbers, to place a chip</p></div>
        </div>
        <div class="hud" data-hud>
          <div class="recent" data-hist aria-label="Last numbers"></div>
          <div class="toast" data-toast hidden></div>
          <div class="banner" data-banner hidden><small data-bn-t></small><b data-bn-amt></b></div>
        </div>
      </main>
      <section class="ctl" data-ctl>
        <div class="floatrow has" data-float><button class="act clr" data-undo aria-label="Undo the last chip"><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg><b>Undo</b></button><button class="act bet" data-spin><b>Spin</b><small data-spin-s></small></button><button class="act clr" data-clear aria-label="Clear the table"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg><b>Clear</b></button></div>
        <div class="mid">
          <div class="betrow">
            <div class="rack" data-rack role="radiogroup" aria-label="Chip value">
              ${CHIPS.map((c, i) => `<button class="rchip" data-chip="${i}" role="radio" style="--c:${c.c};--d:${c.d};--k:${c.ink}${'e' in c ? ';--e:' + c.e : ''}" aria-label="${c.label} chip"><span>${c.label}</span></button>`).join('')}
            </div>
            <div class="field bet tot"><small>Total bet</small><b data-total>0.00</b>
              <button data-half aria-label="Halve every bet">½</button><button data-double aria-label="Double every bet">2×</button>
            </div>
          </div>
        </div>
        <footer class="foot">
          <label class="tg"><input type="checkbox" data-opt="fast"${st.fast ? ' checked' : ''}><i></i>Fast spin</label>
          <span class="grow"></span>
          <button class="lnk" data-rebet>Rebet</button><button class="lnk" data-clear>Clear bets</button>
        </footer>
      </section>
    </div>
  </div>`;
}

// ------------------------------------------------------------------ bets
const audio = new GameAudio({ music_base: './sfx/music_base.mp3' });
audio.song('music_base');
const take = (k: string, n: number) => `${k}_${1 + Math.floor(Math.random() * n)}`;
let bets = new Map<string, number>();
const undo: Map<string, number>[] = [];
let last: Map<string, number> | null = null;
let chip = Math.min(CHIPS.length - 1, Math.max(0, parseInt(store.get('chip', '0'), 10) || 0));
const total = () => [...bets.values()].reduce((a, b) => a + b, 0);
function setBets(next: Map<string, number>, remember = true) {
  if (remember) undo.push(new Map(bets));
  if (undo.length > 80) undo.shift();
  bets = next;
  drawChips();
  sync();
}
function place(key: string, sign = 1) {
  if (st.busy) return;
  const v = Math.round(CHIPS[chip]!.v * MICRO);
  const next = new Map(bets);
  const now = next.get(key) ?? 0;
  if (sign < 0) {
    if (!now) return;
    next.delete(key);
  } else {
    if (!next.has(key) && next.size >= 60) return toast('That’s the most bets on one spin', 'info');
    if (total() + v > st.maxBet) return toast(`Table max is ${fmt(st.maxBet)}`, 'info');
    if (total() + v > st.balance) return toast('Not enough balance', 'err');
    next.set(key, now + v);
  }
  audio.play(take('chip', 4), { gain: 0.7, rate: 0.95 + Math.random() * 0.1 });
  setBets(next);
  const el = $(`[data-chips] [data-key="${CSS.escape(key)}"]`);
  if (el && sign > 0 && !st.reduced) el.animate([{ transform: 'translate(-50%, -70%) scale(1.25)', opacity: 0.4 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.5,.4,1)' });
}
function scale(k: number) {
  if (st.busy || !bets.size) return;
  const next = new Map<string, number>();
  for (const [key, v] of bets) {
    const m = Math.round((v * k) / (MICRO / 100)) * (MICRO / 100);
    if (m > 0) next.set(key, m);
  }
  const t = [...next.values()].reduce((a, b) => a + b, 0);
  if (t > st.maxBet) return toast(`Table max is ${fmt(st.maxBet)}`, 'info');
  if (t > st.balance) return toast('Not enough balance', 'err');
  sfx.bet(k > 1);
  setBets(next);
}
/** a chip on the table: the colour of the biggest chip the amount reaches, and the amount on it */
function chipFor(micros: number) {
  const v = micros / MICRO;
  let c = CHIPS[0]!;
  for (const ch of CHIPS) if (v >= ch.v) c = ch;
  return c;
}
const short = (micros: number) => {
  const v = micros / MICRO;
  return v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v >= 100 ? String(Math.round(v)) : String(+v.toFixed(2));
};
function drawChips() {
  $('[data-chips]').innerHTML = [...bets]
    .map(([key, v]) => {
      const [x, y] = anchor(key);
      const c = chipFor(v);
      return `<i class="bchip" data-key="${key}" style="left:${(x / 14) * 100}%;top:${(y / 5) * 100}%;--c:${c.c};--d:${c.d};--k:${c.ink}${'e' in c ? ';--e:' + c.e : ''}" title="${NAME(key)} · ${fmt(v)}"><span>${short(v)}</span></i>`;
    })
    .join('');
}
function highlight(key: string | null) {
  const cov = key ? new Set(rouletteCovers(key) ?? []) : new Set<number>();
  $$('[data-n]').forEach((c) => c.classList.toggle('hl', cov.has(Number(c.dataset.n))));
  $$('[data-k]').forEach((c) => c.classList.toggle('hl', c.dataset.k === key));
}

// ------------------------------------------------------------------ the wheel
let rotor = 0; // degrees, clockwise
let ballA = -90; // degrees, absolute, 0 = 3 o'clock
let ballR = 0;
const TRACK = 158, POCKET = 108;
function drawBall() {
  const a = (ballA * Math.PI) / 180;
  const b = $('[data-ball]');
  b.setAttribute('cx', (ballR * Math.cos(a)).toFixed(2));
  b.setAttribute('cy', (ballR * Math.sin(a)).toFixed(2));
}
function drawRotor() {
  $('[data-rotor]').setAttribute('transform', `rotate(${rotor})`);
}
const STEP = 360 / 37;
/** spin the rotor one way and the ball the other; the ball drops into `pocket` near the top */
function spinTo(pocket: number, quick: boolean) {
  return new Promise<void>((done) => {
    const i = ROULETTE_WHEEL.indexOf(pocket);
    const land = -90 + (Math.random() * 2 - 1) * 28; // where the ball comes to rest, near the top
    // the pocket's centre is at rotor + i·step − 90 (degrees); set the rotor so it ends under the ball
    let rf = land + 90 - i * STEP;
    while (rf < rotor + (quick ? 360 : 720)) rf += 360;
    const b0 = ballA;
    let bf = land;
    while (bf > b0 - (quick ? 720 : 1800)) bf -= 360;
    const dur = st.reduced ? 0.6 : quick ? 1.6 : st.fast ? 2.4 : 4.6;
    ballR = TRACK;
    let lastPocket = -1;
    let lastTick = 0;
    const o = { r: rotor, b: b0, rad: TRACK };
    const tl = gsap.timeline({
      onUpdate: () => {
        // once it settles the ball rides round with its pocket
        if (tl.time() >= dur * 0.92) o.b = land + (o.r - rf);
        rotor = o.r;
        ballA = o.b;
        ballR = o.rad;
        drawRotor();
        drawBall();
        // the ball clicks over the frets once it's down among the pockets
        if (ballR < TRACK - 6) {
          const rel = Math.floor((((ballA + 90 - rotor) % 360) + 360) % 360 / STEP);
          const now = performance.now();
          if (rel !== lastPocket && now - lastTick > 55) {
            lastTick = now;
            audio.play('tick_1', { gain: 0.32, rate: 1.1 + Math.random() * 0.2 });
          }
          lastPocket = rel;
        }
      },
      onComplete: () => {
        audio.play('land', { gain: 0.7 });
        done();
      },
    });
    tl.to(o, { r: rf, duration: dur, ease: 'power3.out' }, 0);
    tl.to(o, { b: bf, duration: dur * 0.92, ease: 'power3.out' }, 0);
    // the ball rides the track, then falls in with a small hop
    tl.to(o, { rad: POCKET + 8, duration: dur * 0.22, ease: 'power2.in' }, dur * 0.5);
    tl.to(o, { rad: POCKET + 3, duration: dur * 0.08, ease: 'power1.out' }, dur * 0.72);
    tl.to(o, { rad: POCKET, duration: dur * 0.12, ease: 'bounce.out' }, dur * 0.8);
  });
}
/** between spins the wheel turns slowly, the ball resting in its pocket */
let idleSince = 0;
function idle() {
  if (st.busy || st.reduced) return;
  const now = performance.now();
  const dt = idleSince ? (now - idleSince) / 1000 : 0;
  idleSince = now;
  rotor += dt * 6;
  if (ballR) ballA += dt * 6;
  drawRotor();
  drawBall();
}

// ------------------------------------------------------------------ a spin
type BetRes = { roundId: string; nonce: number; serverSeedHash: string; pocket: number; x: number; win: number; balance: number };
async function spin() {
  if (st.busy) return;
  if (!bets.size) return toast('Pick a chip and tap the table', 'info');
  const t = total();
  if (t > st.balance) return toast('Not enough balance', 'err');
  if (t < st.minBet) return toast(`Table min is ${fmt(st.minBet)}`, 'info');
  st.busy = true;
  idleSince = 0;
  sync();
  hideBanner();
  $('[data-result]').hidden = true;
  $$('[data-n].win').forEach((c) => c.classList.remove('win'));
  $$('.bchip').forEach((c) => c.classList.remove('won', 'lost'));
  const placed = new Map(bets);
  audio.play('chips_stack', { gain: 0.6 });
  try {
    const list = [...placed].map(([key, amount]) => ({ key, amount }));
    const r = await call<BetRes>('rouletteBet', { bets: list });
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    setBalance(r.balance - r.win);
    await spinTo(r.pocket, false);
    showResult(r.pocket);
    // the chips that won glow; the rest dim (they stay on for the next spin)
    $$<HTMLElement>('.bchip').forEach((c) => c.classList.add((rouletteCovers(c.dataset.key!) ?? []).includes(r.pocket) ? 'won' : 'lost'));
    if (r.win > 0) {
      audio.play(r.win >= t * 10 ? 'win_big' : 'win');
      banner('You win', r.win);
    } else audio.play('lose', { gain: 0.6 });
    setBalance(r.balance);
    last = placed;
    st.done.unshift({ at: Date.now(), nonce: r.nonce, pocket: r.pocket, staked: t, returned: r.win, bets: [...placed], serverSeedHash: r.serverSeedHash, clientSeed: st.clientSeed });
    st.done.length = Math.min(st.done.length, 200);
    renderHistory();
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    st.busy = false;
    idleSince = 0;
    sync();
  }
}
function showResult(n: number) {
  const el = $('[data-result]');
  el.className = `result ${rouletteColour(n)}`;
  $('[data-res-n]').textContent = String(n);
  el.hidden = false;
  if (!st.reduced) gsap.fromTo(el, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(2)' });
  $(`[data-n="${n}"]`)?.classList.add('win');
}

// ------------------------------------------------------------------ controls
function sync() {
  const t = total();
  $('[data-total]').textContent = fmt(t);
  $('[data-spin-s]').textContent = st.busy ? 'Spinning…' : t ? fmt(t) : 'Place a chip';
  $<HTMLButtonElement>('[data-spin]').disabled = st.busy;
  ($('[data-undo]') as HTMLButtonElement).disabled = st.busy || !undo.length;
  $$<HTMLButtonElement>('[data-clear]').forEach((b) => (b.disabled = st.busy || !t));
  ($('[data-rebet]') as HTMLButtonElement).disabled = st.busy || !last || !!t;
  $$<HTMLButtonElement>('.rack button, [data-half], [data-double]').forEach((b) => (b.disabled = st.busy));
  $('[data-ctl]').classList.toggle('locked', st.busy);
  $('[data-stage]').classList.toggle('betting', !st.busy);
  $('[data-tip]').classList.toggle('gone', t > 0);
  $$('[data-chip]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.chip) === chip)));
}
let chrome: GameChrome;
function setBalance(b: number) {
  st.balance = b;
  chrome?.balance(b / MICRO, st.fun);
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}
function renderHistory() {
  $('[data-hist]').innerHTML = st.done
    .slice(0, 8)
    .map((d, i) => `<span class="chip ${rouletteColour(d.pocket)}${i === 0 ? ' new' : ''}" title="Spin ${d.nonce}">${d.pocket}</span>`)
    .join('');
}
let bannerT = 0;
function banner(title: string, amount: number) {
  const el = $('[data-banner]');
  el.hidden = false;
  el.className = 'banner win';
  $('[data-bn-t]').textContent = title;
  const amtEl = $('[data-bn-amt]');
  gsap.killTweensOf(el);
  gsap.fromTo(el, { autoAlpha: 0, y: 14, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.8)' });
  const o = { v: 0 };
  gsap.to(o, { v: amount, duration: 0.7, ease: 'power2.out', onUpdate: () => void (amtEl.textContent = fmt(Math.round(o.v))) });
  clearTimeout(bannerT);
  bannerT = window.setTimeout(hideBanner, 2600);
}
function hideBanner() {
  const el = $('[data-banner]');
  if (el.hidden) return;
  gsap.to(el, { autoAlpha: 0, y: -8, duration: 0.25, onComplete: () => void (el.hidden = true) });
}
let toastT = 0;
function toast(text: string, kind: 'win' | 'err' | 'info' = 'info') {
  if (kind === 'err') sfx.play('error');
  const el = $('[data-toast]');
  el.textContent = text;
  el.className = `toast ${kind}`;
  el.hidden = false;
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (el.hidden = true), 2400);
}
const msg = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return /INSUFFICIENT/.test(m) ? 'Not enough balance' : /LIMIT/.test(m) ? `Table limits are ${fmt(st.minBet)} to ${fmt(st.maxBet)}` : m.replace(/^[A-Z_]+:\s*/, '');
};

// ------------------------------------------------------------------ the menu: paytable, rules, history, fairness
const fact = (label: string, v: string) => `<div class="sm-fact"><span class="sm-label">${label}</span><b>${v}</b></div>`;
const paytableHtml = () => `
  <h3>Inside bets</h3>
  <div class="sm-facts">${fact('Straight (1 number)', '35 to 1')}${fact('Split (2)', '17 to 1')}${fact('Street (3)', '11 to 1')}${fact('Corner (4)', '8 to 1')}${fact('First four (0–3)', '8 to 1')}${fact('Six line (6)', '5 to 1')}</div>
  <h3>Outside bets</h3>
  <div class="sm-facts">${fact('Dozen', '2 to 1')}${fact('Column', '2 to 1')}${fact('Red or black', '1 to 1')}${fact('Odd or even', '1 to 1')}${fact('1–18 or 19–36', '1 to 1')}</div>
  <p>Every bet returns ${(ROULETTE_RTP * 100).toFixed(2)}%. Zero loses every outside bet.</p>`;
const rulesHtml = () => `
  <div class="sm-facts">${fact('RTP', `${(ROULETTE_RTP * 100).toFixed(2)}%`)}${fact('Wheel', 'European, single 0')}${fact('Top pay', '35 to 1')}${fact('Max bets', '60 a spin')}</div>
  <h3>How to play</h3>
  <p>Pick a chip, then tap the table. Tap a number for a straight bet, the line between two numbers for a split, the corner where four meet for a corner, the table's bottom edge for a street (or a six line where two streets meet), or any outside box. Tap again to add more; right-click a chip to take it off.</p>
  <p>Press <b>Spin</b>. The ball lands in one of 37 pockets, 0 to 36, and every chip covering that number pays. Your bets stay on the table for the next spin: change them, double them, or clear them.</p>
  <p>Shortcuts: Space spins, Ctrl+Z undoes the last chip.</p>
  <p>Malfunction voids all pays and plays.</p>`;
const historyHtml = () => {
  if (!st.done.length) return '<div class="sm-empty">No spins yet this session.</div>';
  const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `<div class="sm-hist">${st.done.map((d) => {
    const p = d.returned - d.staked;
    return `<div class="sm-h"><span>${t(d.at)} · <b class="pk-${rouletteColour(d.pocket)}">${d.pocket}</b></span><span class="w ${p > 0 ? 'pos' : ''} sm-num">${p > 0 ? '+' : ''}${fmt(p)}</span><span class="meta">${d.bets.length} bet${d.bets.length === 1 ? '' : 's'}</span><span class="meta sm-num">Bet ${fmt(d.staked)} · #${d.nonce}</span></div>`;
  }).join('')}</div>`;
};
const escH = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let fairOut = '';
const fairHtml = () => `
  <p>Every spin's pocket is fixed before the ball moves. The first 32 bits of HMAC-SHA256(server seed, client seed:nonce) give a number n, and the pocket is ⌊n × 37 ÷ 2³²⌋: 0 to 36, all equally likely. Reveal the seed at any time to check every spin.</p>
  <span class="sm-label">Server seed hash</span><code>${st.serverSeedHash}</code>
  <span class="sm-label">Your client seed</span><input type="text" data-rl="seed" value="${escH(st.clientSeed)}" spellcheck="false" autocomplete="off">
  <span class="sm-label">Next spin</span><code>#${st.nonce + 1}</code>
  <button class="sm-cta" data-rl="rotate">Reveal seed and verify my spins</button>
  <div data-rl="out" style="margin-top:12px">${fairOut}</div>
  <h3>Check any spin</h3>
  <span class="sm-label">Server seed</span><input type="text" data-rl="vss" spellcheck="false" autocomplete="off">
  <span class="sm-label">Client seed</span><input type="text" data-rl="vcs" spellcheck="false" autocomplete="off">
  <span class="sm-label">Nonce</span><input type="text" data-rl="vn" inputmode="numeric">
  <button class="sm-cta" data-rl="calc">Show the pocket</button>
  <div data-rl="calc-out" style="margin-top:12px"></div>`;
async function rotate() {
  if (st.busy) return chrome.toast('Wait for the ball to land');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.done.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => roulettePocket(await rouletteInt(seed, d.clientSeed, d.nonce)) === d.pocket && Math.round(rouletteReturn(d.bets.map(([key, amount]) => ({ key, amount })), d.pocket)) === d.returned));
    const ok = hashOk && rows.every(Boolean);
    fairOut = ok
      ? `<b>✓ ${rows.length} spin${rows.length === 1 ? '' : 's'} verified: every pocket and payout re-computed here matches.</b><span class="sm-label">Revealed seed</span><code>${seed}</code><p>A new seed is now committed.</p>`
      : `<b>✗ ${hashOk ? 'A spin did not match' : 'The seed does not match its hash'}</b>`;
    chrome.render();
  } catch (e) {
    chrome.toast(msg(e));
  }
}
function wireFair(body: HTMLElement) {
  const q = (k: string) => body.querySelector<HTMLInputElement>(`[data-rl=${k}]`)!;
  q('seed').addEventListener('change', async () => {
    const v = q('seed').value.trim();
    if (!v) return;
    const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
    st.clientSeed = r.clientSeed;
    chrome.toast('Client seed changed: it applies from the next spin');
  });
  q('rotate').addEventListener('click', () => void rotate());
  q('calc').addEventListener('click', async () => {
    const ss = q('vss').value.trim(), cs = q('vcs').value.trim(), n = parseInt(q('vn').value, 10);
    const out = body.querySelector<HTMLElement>('[data-rl="calc-out"]')!;
    if (!(ss && cs && n >= 0)) return void (out.textContent = 'Fill in both seeds and the nonce.');
    const p = roulettePocket(await rouletteInt(ss, cs, n));
    out.innerHTML = `<span class="sm-label">Pocket</span><code>${p} (${rouletteColour(p)})</code>`;
  });
}

// ------------------------------------------------------------------ events
function boardPoint(e: PointerEvent | MouseEvent) {
  const b = $('[data-board]').getBoundingClientRect();
  return keyAt(((e.clientX - b.left) / b.width) * 14, ((e.clientY - b.top) / b.height) * 5);
}
function wire() {
  const board = $('[data-board]');
  board.addEventListener('pointermove', (e) => {
    if (st.busy || e.pointerType === 'touch') return;
    const k = boardPoint(e);
    highlight(k);
    const g = $('[data-ghost]');
    if (k) {
      const [x, y] = anchor(k);
      g.hidden = false;
      g.style.left = `${(x / 14) * 100}%`;
      g.style.top = `${(y / 5) * 100}%`;
      g.title = NAME(k);
    } else g.hidden = true;
  });
  board.addEventListener('pointerleave', () => {
    highlight(null);
    $('[data-ghost]').hidden = true;
  });
  board.addEventListener('click', (e) => {
    const k = boardPoint(e);
    if (k) place(k);
  });
  board.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const k = boardPoint(e);
    if (k) place(k, -1);
  });
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-spin]')) return void spin();
    const ch = t.closest<HTMLElement>('[data-chip]');
    if (ch) {
      chip = Number(ch.dataset.chip);
      store.set('chip', String(chip));
      audio.play('ui_tap', { gain: 0.5 });
      return sync();
    }
    if (t.closest('[data-half]')) return scale(0.5);
    if (t.closest('[data-double]')) return scale(2);
    if (t.closest('[data-clear]')) return bets.size && !st.busy ? setBets(new Map()) : undefined;
    if (t.closest('[data-undo]')) {
      const b = undo.pop();
      if (b && !st.busy) setBets(b, false);
      return;
    }
    if (t.closest('[data-rebet]') && last && !st.busy) {
      const tt = [...last.values()].reduce((a, b) => a + b, 0);
      if (tt > st.balance) return toast('Not enough balance', 'err');
      return setBets(new Map(last));
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.opt === 'fast') {
      st.fast = t.checked;
      store.set('fast', t.checked ? '1' : '0');
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input, select')) return;
    if (chrome?.menuOpen) return;
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) void spin();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const b = undo.pop();
      if (b && !st.busy) setBets(b, false);
    }
  });
}

// ------------------------------------------------------------------ start
let maxWinAmount = 0;
async function boot() {
  const mark = (window as { __brand?: { mark?: string } }).__brand?.mark;
  document.documentElement.style.setProperty('--s-img', `url("${new URL(mark ?? './art/coin_s.png', location.href).href}")`);
  render();
  wire();
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'roulette', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ balance: number; maxWinAmount?: number; limits?: { minBet: number; maxBet: number }; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  void maxWinAmount;
  st.minBet = a.limits?.minBet ?? 0;
  st.maxBet = a.limits?.maxBet ?? Infinity;
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  chrome = new GameChrome({
    name: 'Roulette',
    subtitle: `RTP ${(ROULETTE_RTP * 100).toFixed(2)}% · European, single zero · up to 35 to 1`,
    currency: st.currency,
    inline: $('[data-hd]'),
    onHome: () => (embedded ? window.parent.postMessage({ type: 'slotmaker:close' }, '*') : history.back()),
    paytable: paytableHtml,
    rules: rulesHtml,
    history: historyHtml,
    fair: fairHtml,
    onRender: (tab, body) => {
      if (tab === 'fair') wireFair(body);
    },
    soundSub: 'Chips, the wheel and wins',
    onSettings: (s) => {
      audio.setSfx(s.sound);
      audio.setMusic(s.music);
      st.reduced = calm || s.reducedMotion;
    },
    theme: { '--sm-accent': 'var(--brand, #7c5cff)', '--sm-accent-2': 'var(--brand-2, #b6a4ff)', '--sm-accent-ink': 'var(--brand-ink, #fff)', '--sm-surface-solid': '#1a1b1e', '--sm-surface-2': '#222327', '--sm-glass': 'rgba(24,25,28,.72)' },
  });
  chrome.mount();
  setBalance(a.balance);
  ballR = POCKET;
  ballA = -90 + rotor;
  drawRotor();
  drawBall();
  gsap.ticker.add(idle);
  sync();
  (window as unknown as { rl: unknown }).rl = { st, place, spin, keyAt, anchor, bets: () => bets };
  const bootEl = $('#boot');
  bootEl.classList.add('done');
  setTimeout(() => bootEl.remove(), 450);
}

void boot().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});
