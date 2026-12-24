import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import '@fontsource-variable/outfit';
import './style.css';
import { gsap } from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { mountWheel, type Wheel3D } from './wheel3d';
import { Fx, HUE } from '../../blackjack/client/fx.js';
gsap.registerPlugin(MotionPathPlugin);
import {
  ROULETTE_RED, ROULETTE_RTP, ROULETTE_WHEEL, rouletteColour, rouletteCovers, rouletteInt, roulettePays, roulettePocket, rouletteReturn,
} from '../../../packages/platform/src/roulette.js';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { balanceTarget } from '../../../packages/shell/src/balanceTarget.js';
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

// ------------------------------------------------------------------ portrait phones: the table turned sideways
/**
 * On a phone held upright the 14 × 5 table is drawn turned: zero at the top, the numbers running down in three
 * columns (1 2 3 across, like a real table seen from its end), dozens and the even-money bets down the left. Only the
 * drawing turns: every bet, split and corner is still worked out in table units, so the rules never change.
 * Table point (x, y) → board fractions: across = (5 − y) / 5, down = x / 14.
 */
const tallQ = matchMedia('(max-width: 767px) and (orientation: portrait)');
let TALL = tallQ.matches;
/** a table point as left/top percentages on the board */
const pct = (x: number, y: number): [number, number] => (TALL ? [((5 - y) / 5) * 100, (x / 14) * 100] : [(x / 14) * 100, (y / 5) * 100]);
/** a table rectangle as left/top/width/height percentages */
const rectPct = (x: number, y: number, w: number, h: number) =>
  TALL ? [((5 - y - h) / 5) * 100, (x / 14) * 100, (h / 5) * 100, (w / 14) * 100] : [(x / 14) * 100, (y / 5) * 100, (w / 14) * 100, (h / 5) * 100];

// ------------------------------------------------------------------ markup
const DIAMOND = '<svg viewBox="0 0 24 14" aria-hidden="true"><path d="M12 1 23 7 12 13 1 7z"/></svg>';
function boardHtml() {
  const cells: string[] = [];
  const cell = (x: number, y: number, w: number, h: number, cls: string, label: string, data = '') =>
    cells.push(((r) => `<div class="cell ${cls}" style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%" ${data}><span>${label}</span></div>`)(rectPct(x, y, w, h)));
  cell(0, 0, 1, 3, 'num g zero', '0', 'data-n="0"');
  for (let n = 1; n <= 36; n++) cell(colOf(n), rowOf(n), 1, 1, `num ${ROULETTE_RED.has(n) ? 'r' : 'b'}`, String(n), `data-n="${n}"`);
  for (let c = 1; c <= 3; c++) cell(13, 3 - c, 1, 1, 'out col', '2:1', `data-k="col:${c}"`);
  for (let d = 1; d <= 3; d++) cell(1 + (d - 1) * 4, 3, 4, 1, 'out', ['1st 12', '2nd 12', '3rd 12'][d - 1]!, `data-k="dozen:${d}"`);
  OUTSIDE.forEach((k, i) => cell(1 + i * 2, 4, 2, 1, `out ${k === 'red' ? 'dr' : k === 'black' ? 'db' : ''}`, k === 'red' || k === 'black' ? DIAMOND : OUT_LABEL[k]!, `data-k="${k}"`));
  return `<div class="board${TALL ? ' tall' : ''}" data-board>${cells.join('')}<div class="chips" data-chips></div><div class="ghost" data-ghost hidden></div></div>`;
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
        <canvas class="fx back" data-fx-back></canvas>
        <div class="tablewrap">
          <div class="wheelwrap" data-wheel><div class="result" data-result hidden><b data-res-n></b></div></div>
          <div class="boardwrap">${boardHtml()}<p class="tip" data-tip>Tap a number, or the line between numbers, to place a chip</p></div>
        </div>
        <div class="hud" data-hud>
          <div class="recent" data-hist aria-label="Last numbers"></div>
          <div class="toast" data-toast hidden></div>
          <div class="banner" data-banner hidden><small data-bn-t></small><b data-bn-amt></b></div>
        </div>
        <div class="aim" data-aim hidden></div>
        <canvas class="fx front" data-fx-front></canvas>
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
const audio = new GameAudio({ music_base: './sfx/music_base.mp3', amb: './sfx/amb.mp3', spin_take: './sfx/spin_take.mp3', ball_hop_1: './sfx/ball_hop_1.mp3', ball_hop_2: './sfx/ball_hop_2.mp3', push: './sfx/push.mp3' }, { sfx: 0.9, music: 0.45, amb: 0.45 });
audio.song('music_base');
const take = (k: string, n: number) => `${k}_${1 + Math.floor(Math.random() * n)}`;
let bets = new Map<string, number>();
const undo: Map<string, number>[] = [];
let last: Map<string, number> | null = null;
let chip = Math.min(CHIPS.length - 1, Math.max(0, parseInt(store.get('chip', '0'), 10) || 0));
const total = () => [...bets.values()].reduce((a, b) => a + b, 0);
// ------------------------------------------------------------------ free bets (booster packs, offers)
let fb: FreeBets | null = null;
const freeNow = () => fb?.active() ?? null;
function setBets(next: Map<string, number>, remember = true) {
  if (remember) undo.push(new Map(bets));
  if (undo.length > 80) undo.shift();
  bets = next;
  drawChips();
  sync();
}
function place(key: string, sign = 1) {
  if (st.busy) return;
  // a free bet: each tap places what's left of it (never more than the chip), so a $0.20 free bet is one tap with any chip
  const free = freeNow();
  const left = free ? free.bet - total() : 0;
  if (free && sign > 0 && left <= 0) return toast(`Your ${fmt(free.bet)} free bet is on the table: spin, or tap Undo to move it`, 'info');
  const v = free ? Math.min(Math.round(CHIPS[chip]!.v * MICRO), left) : Math.round(CHIPS[chip]!.v * MICRO);
  const next = new Map(bets);
  const now = next.get(key) ?? 0;
  if (sign < 0) {
    if (!now) return;
    next.delete(key);
  } else {
    if (!next.has(key) && next.size >= 60) return toast('That’s the most bets on one spin', 'info');
    if (!free && total() + v > st.maxBet) return toast(`Table max is ${fmt(st.maxBet)}`, 'info');
    if (!free && total() + v > st.balance) return toast('Not enough balance', 'err');
    next.set(key, now + v);
  }
  audio.play(take('chip', 4), { gain: 0.7, rate: 0.95 + Math.random() * 0.1 });
  setBets(next);
  const el = $(`[data-chips] [data-key="${CSS.escape(key)}"]`);
  if (el && sign > 0 && !st.reduced) el.animate([{ transform: 'translate(-50%, -70%) scale(1.25)', opacity: 0.4 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.5,.4,1)' });
}
function scale(k: number) {
  if (st.busy || !bets.size) return;
  if (freeNow()) return toast('A free bet is a set amount: tap Use balance to change your stake', 'info');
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
/** how a bet's chip sits on its cell: on a number or column (beside the label), on an outside bet (under it), or on a line */
const chipKind = (key: string) => {
  if (/^(n|col):/.test(key)) return 'k-n';
  if (!key.includes(':') || key.startsWith('dozen:')) return 'k-out';
  // a split between a number and the next one down the table (5 and 8) sits on the line between two rows: to the side, clear of both numbers
  const [a, b] = key.startsWith('split:') ? key.slice(6).split('-').map(Number) : [0, 0];
  return a && b! - a === 3 ? 'k-line k-sv' : 'k-line';
};
/** the cell a bet's chip sits on, when it sits on one */
const cellOf = (key: string) => (key.startsWith('n:') ? $(`.cell[data-n="${key.slice(2)}"]`) : $(`.cell[data-k="${key}"]`));
function drawChips() {
  // a cell with a chip on it moves its label aside, so the number is never hidden under the chip
  $$('.cell.has').forEach((c) => c.classList.remove('has'));
  for (const key of bets.keys()) if (!chipKind(key).startsWith('k-line')) cellOf(key)?.classList.add('has');
  $('[data-chips]').innerHTML = [...bets]
    .map(([key, v]) => {
      const [l, t] = pct(...anchor(key));
      const c = chipFor(v);
      return `<i class="bchip ${chipKind(key)}" data-key="${key}" style="left:${l}%;top:${t}%;--c:${c.c};--d:${c.d};--k:${c.ink}${'e' in c ? ';--e:' + c.e : ''}" title="${NAME(key)} · ${fmt(v)}"><span>${short(v)}</span></i>`;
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
let w3d: Wheel3D | null = null;
function drawBall() {
  w3d?.setBall(ballA, ballR);
}
function drawRotor() {
  if (!w3d) return;
  w3d.setRotor(rotor);
  w3d.setLight(!st.busy);
  w3d.render();
}
const STEP = 360 / 37;
/** spin the rotor one way and the ball the other; the ball drops into `pocket` near the top */
function spinTo(pocket: number, quick: boolean) {
  return new Promise<void>((done) => {
    const i = ROULETTE_WHEEL.indexOf(pocket);
    const land = -90 + (Math.random() * 2 - 1) * 28; // where the ball comes to rest, near the top
    // the pocket's centre is at rotor + i·step − 90 (degrees); set the rotor so it ends under the ball
    let rf = land + 90 - i * STEP;
    const dur = st.reduced ? 0.6 : quick ? 1.8 : st.fast ? 2.8 : 4.6;
    // a real wheel never stops: it slows back down to its cruising speed and keeps turning
    const r0 = rotor;
    while (rf < r0 + IDLE_SPEED * dur + (quick ? 360 : 720)) rf += 360;
    const extra = rf - r0 - IDLE_SPEED * dur;
    // where the pocket will be when the ball stops chasing it and starts riding it, so there's no jump
    const settle = dur * 0.92;
    const rAt = (t: number) => r0 + IDLE_SPEED * t + extra * (1 - (1 - t / dur) ** 3);
    const b0 = ballA;
    let bf = land + (rAt(settle) - rf);
    while (bf > b0 - (quick ? 720 : 1800)) bf -= 360;
    const ride = bf - rAt(settle);
    // the moment the falling ball first hits the pockets: the rolling stops and the hop plays
    const hit = dur * 0.72;
    ballR = TRACK;
    // your full spin take: the flick and the ball rolling round, cut off as it drops in
    audio.loop('spin_take', 0.9, false);
    spinning = true;
    const o = { r: rotor, p: 0, b: b0, rad: TRACK };
    const tl = gsap.timeline({
      onUpdate: () => {
        o.r = r0 + IDLE_SPEED * Math.min(tl.time(), dur) + extra * o.p;
        // once it settles the ball rides round with its pocket
        if (tl.time() >= settle) o.b = o.r + ride;
        rotor = o.r;
        ballA = o.b;
        ballR = o.rad;
        drawBall();
        drawRotor();
      },
      onComplete: () => {
        spinning = false;
        idleSince = 0;
        done();
      },
    });
    tl.to(o, { p: 1, duration: dur, ease: 'power3.out' }, 0);
    tl.to(o, { b: bf, duration: settle, ease: 'power3.out' }, 0);
    // the ball rides the track, then falls in with a small hop
    tl.to(o, { rad: POCKET + 8, duration: dur * 0.22, ease: 'power2.in' }, dur * 0.5);
    tl.call(() => {
      audio.stop('spin_take', 0.12);
      audio.play(take('ball_hop', 2), { gain: 0.95 });
    }, [], hit);
    tl.to(o, { rad: POCKET + 3, duration: dur * 0.08, ease: 'power1.out' }, hit);
    tl.to(o, { rad: POCKET, duration: dur * 0.12, ease: 'bounce.out' }, dur * 0.8);
  });
}
let spinning = false;
const IDLE_SPEED = 24; // degrees a second: the wheel's cruising speed between spins
/** between spins the wheel turns slowly, the ball resting in its pocket */
let idleSince = 0;
function idle() {
  if (spinning || st.reduced) return;
  const now = performance.now();
  const dt = idleSince ? (now - idleSince) / 1000 : 0;
  idleSince = now;
  rotor += dt * IDLE_SPEED;
  if (ballR) ballA += dt * IDLE_SPEED;
  drawBall();
  drawRotor();
}

// ------------------------------------------------------------------ a spin
type BetRes = { roundId: string; nonce: number; serverSeedHash: string; pocket: number; x: number; win: number; balance: number };
async function spin() {
  if (st.busy) return;
  if (!bets.size) return toast('Pick a chip and tap the table', 'info');
  const t = total();
  // a free bet: chips worth exactly its value, spread however you like
  const free = freeNow();
  if (free && Math.abs(t - free.bet) > 1)
    return toast(t > free.bet ? `Your free bet is ${fmt(free.bet)}: tap Clear, then tap a number` : `Your free bet is ${fmt(free.bet)}: tap the table to place the rest`, 'info');
  if (!free && t > st.balance) return toast('Not enough balance', 'err');
  if (!free && t < st.minBet) return toast(`Table min is ${fmt(st.minBet)}`, 'info');
  st.busy = true;
  idleSince = 0;
  sync();
  hideBanner();
  $('[data-result]').hidden = true;
  $$('[data-n].win').forEach((c) => c.classList.remove('win'));
  $$('.bchip').forEach((c) => (c.classList.remove('won', 'lost'), gsap.set(c, { clearProps: 'opacity,visibility' })));
  const placed = new Map(bets);
  audio.play('chips_stack', { gain: 0.6 });
  try {
    const list = [...placed].map(([key, amount]) => ({ key, amount }));
    const r = await call<BetRes>('rouletteBet', { bets: list, ...(free ? { freeRoundId: free.id } : {}) });
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    if (free) {
      fb!.won(r.win);
      fb!.played();
    }
    setBalance(r.balance - r.win);
    await spinTo(r.pocket, false);
    showResult(r.pocket);
    await payout(r, t);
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
// ------------------------------------------------------------------ the payout: the polish from Blackjack
let fx: Fx;
const stageBox = () => $('[data-stage]').getBoundingClientRect();
// positions in viewport pixels: the fly layer and the light canvases cover the whole window, above everything
const centreOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
};
/** a loose copy of a chip on the fly layer, at the chip's spot */
function lift(c: HTMLElement, dx = 0, dy = 0) {
  const p = centreOf(c);
  const k = c.cloneNode(true) as HTMLElement;
  k.classList.remove('won', 'lost');
  k.classList.add('flychip');
  k.style.cssText += `;left:${p.x - p.w / 2 + dx}px;top:${p.y - p.h / 2 + dy}px;width:${p.w}px;height:${p.h}px`;
  $('[data-fly]').appendChild(k);
  return { k, x: p.x + dx, y: p.y + dy };
}
const wait = (s: number) => new Promise<void>((r) => gsap.delayedCall(s, r));
async function payout(r: BetRes, staked: number) {
  const calm = st.reduced;
  const won = (key: string) => (rouletteCovers(key) ?? []).includes(r.pocket);
  const chips = $$<HTMLElement>('.bchip');
  const winners = chips.filter((c) => won(c.dataset.key!));
  const losers = chips.filter((c) => !won(c.dataset.key!));
  const cell = $(`[data-n="${r.pocket}"]`);
  // the winning number lights up on the table
  if (cell) {
    const p = centreOf(cell);
    fx.bloom(p.x, p.y, p.w * 2.2, r.pocket === 0 ? HUE.green : rouletteColour(r.pocket) === 'red' ? HUE.red : HUE.white, 0.5, 1, true);
    fx.land(p.x, p.y, HUE.white, p.w / 90);
  }
  // the dealer sweeps the losing chips off towards the wheel (they come back for the next spin)
  const wheel = centreOf($('[data-wheel]'));
  const sweep = losers.map((c, i) => {
    const f = lift(c);
    c.classList.add('lost');
    gsap.set(c, { autoAlpha: 0 });
    return new Promise<void>((done) => {
      gsap.to(f.k, {
        x: wheel.x - f.x, y: wheel.y - f.y + wheel.h * 0.1, scale: 0.35, rotation: -160 - i * 20, autoAlpha: 0,
        duration: calm ? 0.35 : 0.65, delay: (calm ? 0.1 : 0.35) + i * 0.035, ease: 'power2.in',
        onStart: () => void (i % 3 === 0 && audio.play(take('chip', 4), { gain: 0.35, rate: 0.9 })),
        onComplete: () => (f.k.remove(), done()),
      });
    });
  });
  if (!winners.length) {
    audio.play('push', { gain: 0.9 });
    await Promise.all(sweep);
    losers.forEach((c, i) => gsap.to(c, { autoAlpha: 1, duration: 0.3, delay: i * 0.02 }));
    setBalance(r.balance);
    return;
  }
  // a win that doesn't cover the stake gets Blackjack's push sound, not a win
  if (r.win < staked) audio.play('push', { gain: 0.8 });
  else audio.play(r.win >= staked * 10 ? 'win_big' : 'win');
  // each winning bet: the chip glows, a tag counts up its return, and the dealer pays chips beside it
  const pays: ReturnType<typeof lift>[] = [];
  winners.forEach((c, i) => {
    c.classList.add('won');
    const key = c.dataset.key!, amt = bets.get(key) ?? 0;
    const ret = Math.round((amt * 36) / (rouletteCovers(key) ?? [1]).length);
    const p = centreOf(c);
    const tag = document.createElement('em');
    tag.className = 'wtag';
    tag.style.cssText = `left:${p.x}px;top:${p.y - p.h * 0.95}px`;
    $('[data-fly]').appendChild(tag);
    const o = { v: 0 };
    gsap.fromTo(tag, { autoAlpha: 0, y: 8, scale: 0.8 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, delay: 0.15 + i * 0.08, ease: 'back.out(2)' });
    gsap.to(o, { v: ret, duration: 0.7, delay: 0.25 + i * 0.08, ease: 'power2.out', onUpdate: () => void (tag.textContent = '+' + fmt(Math.round(o.v))) });
    gsap.to(tag, { autoAlpha: 0, y: -10, duration: 0.3, delay: calm ? 1.2 : 2.1 });
    setTimeout(() => tag.remove(), 3000);
    fx.rise(p.x, p.y, HUE.green, calm ? 4 : 12, p.w * 1.6);
    // payment chips stack up beside the winner, out of the wheel's side of the table
    const n = Math.min(4, 1 + Math.floor(Math.log2(Math.max(1, ret / Math.max(1, amt)))));
    for (let j = 0; j < n; j++) {
      const f = lift(c, p.w * 0.55, -j * p.h * 0.14);
      f.k.classList.add('paid');
      gsap.from(f.k, { x: wheel.x - f.x, y: wheel.y - f.y, scale: 0.5, autoAlpha: 0, rotation: 120, duration: calm ? 0.3 : 0.55, delay: 0.2 + i * 0.08 + j * 0.07, ease: 'power3.out',
        onComplete: () => audio.play(take('chip', 4), { gain: 0.45, rate: 1 + j * 0.05 }) });
      pays.push(f);
    }
  });
  banner('You win', r.win);
  if (r.win >= staked * 10 && !calm) {
    const b = centreOf($('[data-banner]'));
    fx.burst(b.x, b.y, HUE.green, 60, 1.1);
    fx.bloom(b.x, b.y, 260, HUE.green, 0.4, 1.4, true);
  }
  await Promise.all(sweep);
  await wait(calm ? 0.5 : 1.15);
  // the winnings fly up into the balance: each chip that lands nudges the pill
  const bt = balanceTarget();
  const pill = bt?.el;
  const flock = [...winners.map((c) => lift(c)), ...pays].reverse();
  if (pill) {
    const to = { x: bt!.rect.left + bt!.rect.width / 2, y: bt!.rect.top + bt!.rect.height / 2, w: bt!.rect.width };
    const tx = to.x - to.w / 2 + Math.min(26, to.w * 0.25), ty = to.y;
    let first = true;
    await Promise.all(flock.map((f, i) => new Promise<void>((done) => {
      const dx = tx - f.x, dy = ty - f.y;
      gsap.to(f.k, {
        motionPath: { path: [{ x: 0, y: 0 }, { x: dx * 0.8, y: dy * 0.2 + 24 }, { x: dx, y: dy }], curviness: 1.25 },
        scale: 0.42, rotation: 200 + i * 25, duration: calm ? 0.45 : 0.8, delay: i * (calm ? 0.03 : 0.055), ease: 'power1.in',
        onUpdate: () => {
          if (!calm) fx.trail(f.x + (gsap.getProperty(f.k, 'x') as number), f.y + (gsap.getProperty(f.k, 'y') as number), HUE.green, f.k);
        },
        onComplete: () => {
          f.k.remove();
          audio.play(take('chip', 4), { gain: 0.4, rate: 1.1 });
          if (first) (first = false), setBalance(r.balance);
          pill.animate([{ scale: '1' }, { scale: '1.07' }, { scale: '1' }], { duration: 240, easing: 'cubic-bezier(.2,1.6,.4,1)' });
          done();
        },
      });
    })));
  } else flock.forEach((f) => f.k.remove());
  setBalance(r.balance);
  losers.forEach((c, i) => gsap.to(c, { autoAlpha: 1, duration: 0.3, delay: i * 0.02 }));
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
function boardPoint(e: { clientX: number; clientY: number }) {
  const b = $('[data-board]').getBoundingClientRect();
  const fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height;
  return TALL ? keyAt(fy * 14, 5 - fx * 5) : keyAt(fx * 14, fy * 5);
}
/** the dashed ring where a chip would go */
function showGhost(k: string | null) {
  const g = $('[data-ghost]');
  if (!k) return void (g.hidden = true);
  const [l, t] = pct(...anchor(k));
  g.hidden = false;
  g.style.left = `${l}%`;
  g.style.top = `${t}%`;
  g.title = NAME(k);
}
/**
 * Touch: while the finger is down the bet under it lights up, a ghost chip shows where it will sit and a label above
 * the finger names it (the finger hides the table, so the label floats clear of it). Lifting places the chip; sliding
 * off the table cancels. Moving between numbers is how you aim at a split or a corner.
 */
let aim: { id: number; key: string | null; x: number; y: number } | null = null;
function aimAt(e: PointerEvent) {
  const k = boardPoint(e);
  if (aim && k !== aim.key) audio.play('ui_tap', { gain: 0.18, rate: 1.4 });
  aim = { id: e.pointerId, key: k, x: e.clientX, y: e.clientY };
  highlight(k);
  showGhost(k);
  const lab = $('[data-aim]');
  if (!k) return void (lab.hidden = true);
  const stage = $('[data-stage]').getBoundingClientRect();
  lab.hidden = false;
  lab.innerHTML = `<i class="aim-chip" style="--c:${CHIPS[chip]!.c};--d:${CHIPS[chip]!.d};--k:${CHIPS[chip]!.ink}"><span>${CHIPS[chip]!.label}</span></i><span>${NAME(k)}</span>`;
  const w = lab.offsetWidth;
  lab.style.left = `${Math.max(8, Math.min(stage.width - w - 8, e.clientX - stage.left - w / 2))}px`;
  lab.style.top = `${Math.max(8, e.clientY - stage.top - 78)}px`;
}
function endAim(place_: boolean) {
  const a = aim;
  aim = null;
  highlight(null);
  $('[data-ghost]').hidden = true;
  $('[data-aim]').hidden = true;
  if (place_ && a?.key) place(a.key);
}
function wire() {
  // the board is redrawn when a phone turns, so its events are taken on the wrap around it
  const wrap = $('.boardwrap');
  const onBoard = (e: Event) => !!(e.target as Element).closest('[data-board]');
  wrap.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || st.busy || !onBoard(e)) return;
    e.preventDefault();
    // a finger normally keeps its first element; let it slide across the table (aiming at a split or corner)
    try {
      (e.target as Element).releasePointerCapture?.(e.pointerId);
    } catch {
      /* not captured */
    }
    aimAt(e);
  });
  wrap.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      if (aim && aim.id === e.pointerId) aimAt(e);
      return;
    }
    if (st.busy) return;
    const k = onBoard(e) ? boardPoint(e) : null;
    highlight(k);
    showGhost(k);
  });
  // a touch places its chip when the finger lifts; the browser then sends a click for the same tap
  // (on iPhone not marked as touch), which must not place it again
  let touchAt = 0;
  addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') touchAt = performance.now();
    if (aim && aim.id === e.pointerId) endAim(!st.busy && !!aim.key);
  });
  addEventListener('pointercancel', (e) => {
    if (aim && aim.id === e.pointerId) endAim(false);
  });
  wrap.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    highlight(null);
    $('[data-ghost]').hidden = true;
  });
  wrap.addEventListener('click', (e) => {
    if (!onBoard(e) || (e as PointerEvent).pointerType === 'touch' || aim || performance.now() - touchAt < 800) return;
    const k = boardPoint(e);
    if (k) place(k);
  });
  wrap.addEventListener('contextmenu', (e) => {
    if (!onBoard(e)) return;
    e.preventDefault();
    const k = boardPoint(e);
    if (k) place(k, -1);
  });
  // a phone turned: the table is redrawn the other way round, chips and all
  tallQ.addEventListener('change', () => {
    TALL = tallQ.matches;
    endAim(false);
    $('[data-board]').outerHTML = boardHtml();
    drawChips();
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
    if (t.closest('[data-clear]')) return bets.size && !st.busy ? (audio.play('chips_stack', { gain: 0.75, rate: 0.92 }), setBets(new Map())) : undefined;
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
  const a = await call<{ freeRounds?: FreeRound[]; balance: number; maxWinAmount?: number; limits?: { minBet: number; maxBet: number }; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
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
    subtitle: 'European, single zero · up to 35 to 1 · Provably fair',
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
  if (a.session.mode !== 'fun') {
    fb = freeBets({ host: $('[data-ctl] .mid'), money: (m) => fmt(m), hint: (f) => `Tap a number to place your ${fmt(f.bet)} free bet, then spin. It's on us`, onChange: () => sync() });
    fb.set(a.freeRounds ?? []);
  }
  w3d = mountWheel($('[data-wheel]'));
  // flying chips and win tags live above everything (the stage clips, and they fly up to the balance)
  const flyLayer = document.createElement('div');
  flyLayer.className = 'fly';
  flyLayer.dataset.fly = '';
  document.body.appendChild(flyLayer);
  fx = new Fx($('[data-fx-back]') as HTMLCanvasElement, $('[data-fx-front]') as HTMLCanvasElement);
  // the light canvases join the fly layer, so trails pass over the board on the way to the balance
  flyLayer.prepend($('[data-fx-back]'), $('[data-fx-front]'));
  const fitFx = () => fx.resize(window.innerWidth, window.innerHeight);
  window.addEventListener('resize', fitFx);
  fitFx();
  ballR = POCKET;
  ballA = -90 + rotor;
  drawBall();
  drawRotor();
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
