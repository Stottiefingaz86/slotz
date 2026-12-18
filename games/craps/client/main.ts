import '@fontsource-variable/outfit';
import './style.css';
import { gsap } from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { mountDice, type Dice3D } from './dice3d';
import { Fx, HUE } from '../../blackjack/client/fx.js';
gsap.registerPlugin(MotionPathPlugin);
import {
  CRAPS_RTP, DONT_ODDS_MAX, HARD_PAYS, ODDS_MAX, PLACE_PAYS, PROPS, crapsChange, crapsDice, crapsRemovable, crapsRoll, type CrapsEvent, type CrapsTable,
} from '../../../packages/platform/src/craps.js';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { GameAudio } from '../../../packages/shell/src/gameAudio.js';
import { CHIPS } from '../../blackjack/client/cards.js';

// ------------------------------------------------------------------ state
type Roll = { at: number; nonce: number; dice: [number, number]; point: number; pointBefore: number; staked: number; returned: number; table: CrapsTable; serverSeedHash: string; clientSeed: string };
const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];
const embedded = window.parent !== window;
document.documentElement.classList.toggle('embedded', embedded);
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.craps.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.craps.' + k, v); } catch { /* private mode */ }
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
  done: [] as Roll[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  fast: store.get('fast', '0') === '1',
  reduced: calm,
  /** the point (0 = off) and the bets the server holds */
  point: 0,
  table: {} as CrapsTable,
  lastDice: [3, 4] as [number, number],
};
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sym = () => (['USDT', 'USD', 'USDC'].includes(st.currency) ? '$' : '');
const fmt = (micros: number) => `${sym()}${money(micros)}`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });

// ------------------------------------------------------------------ the layout: 12 × 6.4 units
const W = 12, H = 6.4;
const POINTS = [4, 5, 6, 8, 9, 10];
const PROP_ROW = ['hard:4', 'hard:6', 'hard:8', 'hard:10', 'any7', 'anycraps', 'two', 'three', 'yo', 'twelve'];
type Cell = { key: string; x: number; y: number; w: number; h: number; cls: string; label: string; sub?: string };
const frac = (r: number) => {
  // a payout ratio as "9:5", "7:6", "2:1"
  for (const d of [1, 2, 5, 6]) if (Math.abs(r * d - Math.round(r * d)) < 1e-9) return `${Math.round(r * d)}:${d}`;
  return `${r}:1`;
};
const PROP_LABEL: Record<string, string> = { any7: 'Any 7', anycraps: 'Craps', two: '2', three: '3', yo: '11', twelve: '12' };
const CELLS: Cell[] = [
  ...POINTS.map((n, i) => ({ key: `place:${n}`, x: i * 2, y: 0, w: 2, h: 1.5, cls: 'pl', label: n === 6 ? 'SIX' : n === 9 ? 'NINE' : String(n), sub: `Place ${frac(PLACE_PAYS[n]!)}` })),
  { key: 'come', x: 0, y: 1.5, w: 8, h: 1, cls: 'come', label: 'COME', sub: 'Pays 1:1' },
  { key: 'dontcome', x: 8, y: 1.5, w: 4, h: 1, cls: 'dk', label: "DON'T COME", sub: 'Bar 12' },
  { key: 'field', x: 0, y: 2.5, w: 12, h: 1.1, cls: 'fld', label: 'FIELD', sub: '2 · 3 · 4 · 9 · 10 · 11 · 12' },
  { key: 'dontpass', x: 0, y: 3.6, w: 8, h: 0.9, cls: 'dk', label: "DON'T PASS BAR", sub: 'Bar 12' },
  { key: 'dontodds', x: 8, y: 3.6, w: 4, h: 0.9, cls: 'odds dk', label: "DON'T ODDS", sub: 'True odds' },
  { key: 'pass', x: 0, y: 4.5, w: 8, h: 1, cls: 'line', label: 'PASS LINE', sub: 'Pays 1:1' },
  { key: 'passodds', x: 8, y: 4.5, w: 4, h: 1, cls: 'odds', label: 'ODDS', sub: 'True odds' },
  ...PROP_ROW.map((k, i) => {
    const hard = k.startsWith('hard:');
    const n = Number(k.split(':')[1]);
    return { key: k, x: i * 1.2, y: 5.5, w: 1.2, h: 0.9, cls: `prop${hard ? ' hard' : ''}${k === 'any7' ? ' seven' : ''}`, label: hard ? `${n / 2}·${n / 2}` : PROP_LABEL[k]!, sub: `${hard ? HARD_PAYS[n] : PROPS[k]!.pays}:1` };
  }),
];
const cellOf = (key: string) => CELLS.find((c) => c.key === key);
/** where a bet's chip sits, in table units */
function anchor(key: string): [number, number] {
  const [k, a] = key.split(':');
  if (k === 'come' && a) { const i = POINTS.indexOf(Number(a)); return [i * 2 + 0.45, 1.2]; }
  if (k === 'dc' && a) { const i = POINTS.indexOf(Number(a)); return [i * 2 + 1.55, 1.2]; }
  if (k === 'place') { const i = POINTS.indexOf(Number(a)); return [i * 2 + 1, 1.2]; }
  if (key === 'field') return [10.6, 3.05];
  const c = cellOf(key);
  if (!c) return [6, 3];
  if (key === 'pass' || key === 'dontpass' || key === 'come') return [c.x + c.w * 0.82, c.y + c.h / 2];
  if (key === 'passodds' || key === 'dontodds' || key === 'dontcome') return [c.x + c.w * 0.8, c.y + c.h / 2];
  return [c.x + c.w / 2, c.y + c.h / 2 + (c.h > 0.95 ? 0.1 : 0)];
}
const NAME = (key: string) => {
  const [k, a] = key.split(':');
  const n = Number(a);
  if (k === 'place') return `Place ${n} · pays ${frac(PLACE_PAYS[n]!)}`;
  if (k === 'hard') return `Hard ${n} · pays ${HARD_PAYS[n]} to 1`;
  if (k === 'come' && a) return `Come on ${n} · pays 1 to 1`;
  if (k === 'dc' && a) return `Don't come on ${n} · pays 1 to 1`;
  if (key in PROPS) return `${PROPS[key]!.label} · one roll · pays ${PROPS[key]!.pays} to 1`;
  return ({ pass: 'Pass line · 1 to 1', dontpass: "Don't pass · 1 to 1 (12 pushes)", come: 'Come · 1 to 1', dontcome: "Don't come · 1 to 1 (12 pushes)", field: 'Field · one roll · 2 pays 2 to 1, 12 pays 3 to 1', passodds: 'Odds · true odds, up to 3-4-5×', dontodds: `Don't odds · true odds, up to ${DONT_ODDS_MAX}×` } as Record<string, string>)[key] ?? key;
};

// ------------------------------------------------------------------ markup
const pc = (v: number) => `${(v / W) * 100}%`;
const pv = (v: number) => `${(v / H) * 100}%`;
function boardHtml() {
  const G = 3; // px of gap round each tile
  const cells = CELLS.map((c) => `<div class="cell ${c.cls}" data-k="${c.key}" style="left:calc(${pc(c.x)} + ${G}px);top:calc(${pv(c.y)} + ${G}px);width:calc(${pc(c.w)} - ${2 * G}px);height:calc(${pv(c.h)} - ${2 * G}px)"><span>${c.label}</span>${c.sub ? `<small>${c.sub}</small>` : ''}</div>`).join('');
  return `<div class="board cr" data-board>${cells}<div class="chips" data-chips></div><i class="puck" data-puck aria-hidden="true"><b>OFF</b></i></div>`;
}
function render() {
  $('#app').innerHTML = `
  <div class="bj rl cp">
    <div class="game">
      <header class="hd" data-hd></header>
      <main class="stage" data-stage>
        <div class="felt" aria-hidden="true"></div>
        <canvas class="fx back" data-fx-back></canvas>
        <div class="tablewrap">
          <div class="wheelwrap traywrap" data-tray><div class="result" data-result hidden><b data-res-n></b><small data-res-t></small></div></div>
          <div class="boardwrap">${boardHtml()}<p class="tip" data-tip>Pick a chip and tap the Pass Line to start</p></div>
        </div>
        <div class="hud" data-hud>
          <div class="recent" data-hist aria-label="Last rolls"></div>
          <div class="toast" data-toast hidden></div>
          <div class="banner" data-banner hidden><small data-bn-t></small><b data-bn-amt></b></div>
        </div>
        <canvas class="fx front" data-fx-front></canvas>
      </main>
      <section class="ctl" data-ctl>
        <div class="floatrow has" data-float><button class="act clr" data-undo aria-label="Undo the last chip"><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg><b>Undo</b></button><button class="act bet" data-spin><b>Roll</b><small data-spin-s></small></button><button class="act clr" data-clear aria-label="Take your bets down"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg><b>Clear</b></button></div>
        <div class="mid">
          <div class="betrow">
            <div class="rack" data-rack role="radiogroup" aria-label="Chip value">
              ${CHIPS.map((c, i) => `<button class="rchip" data-chip="${i}" role="radio" style="--c:${c.c};--d:${c.d};--k:${c.ink}${'e' in c ? ';--e:' + c.e : ''}" aria-label="${c.label} chip"><span>${c.label}</span></button>`).join('')}
            </div>
            <div class="field bet tot"><small>On the table</small><b data-total>0.00</b>
              <button data-half aria-label="Halve your new bets">½</button><button data-double aria-label="Double your new bets">2×</button>
            </div>
          </div>
        </div>
        <footer class="foot">
          <label class="tg"><input type="checkbox" data-opt="fast"${st.fast ? ' checked' : ''}><i></i>Fast roll</label>
          <span class="grow"></span>
          <button class="lnk" data-rebet>Rebet</button><button class="lnk" data-clear>Clear bets</button>
        </footer>
      </section>
    </div>
  </div>`;
}

// ------------------------------------------------------------------ bets
const audio = new GameAudio({ music_base: './sfx/music_base.mp3', amb: './sfx/amb.mp3', dice_land_1: './sfx/dice_land_1.mp3', dice_land_2: './sfx/dice_land_2.mp3', dice_hit_1: './sfx/dice_hit_1.mp3', dice_hit_2: './sfx/dice_hit_2.mp3', dice_hit_3: './sfx/dice_hit_3.mp3', dice_hit_4: './sfx/dice_hit_4.mp3', dice_hit_5: './sfx/dice_hit_5.mp3', dice_hit_6: './sfx/dice_hit_6.mp3', dice_hit_7: './sfx/dice_hit_7.mp3', dice_shake: './sfx/dice_shake.mp3', push: './sfx/push.mp3' }, { sfx: 0.9, music: 0.45, amb: 0.3 });
audio.song('music_base');
const take = (k: string, n: number) => `${k}_${1 + Math.floor(Math.random() * n)}`;
/** the table the player wants for the next roll (starts as what the server holds) */
let bets = new Map<string, number>();
const undo: Map<string, number>[] = [];
let last: Map<string, number> | null = null;
let chip = Math.min(CHIPS.length - 1, Math.max(0, parseInt(store.get('chip', '0'), 10) || 0));
const total = () => [...bets.values()].reduce((a, b) => a + b, 0);
const asTable = (m: Map<string, number>) => Object.fromEntries([...m].filter(([, v]) => v > 0)) as CrapsTable;
/** what the next roll costs: everything new on the table */
const adding = () => [...bets].reduce((a, [k, v]) => a + Math.max(0, v - (st.table[k] ?? 0)), 0);
const check = (m: Map<string, number>) => crapsChange({ point: st.point, bets: st.table }, asTable(m));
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
    const held = st.table[key] ?? 0;
    // new chips come off first; a bet already in play comes down only if the rules let it
    if (now > held) held ? next.set(key, held) : next.delete(key);
    else if (crapsRemovable(key, st.point)) next.delete(key);
    else return toast(`${NAME(key).split(' ·')[0]} stays up until it's decided`, 'info');
  } else {
    let amt = now + v;
    // odds: cap at the table's multiple instead of refusing
    if (key === 'passodds' && st.point) amt = Math.min(amt, (bets.get('pass') ?? 0) * ODDS_MAX[st.point]!);
    if (key === 'dontodds' && st.point) amt = Math.min(amt, (bets.get('dontpass') ?? 0) * DONT_ODDS_MAX);
    if (amt <= now) return toast(key === 'passodds' ? `Odds are capped at ${ODDS_MAX[st.point]}× your pass bet` : `Odds are capped at ${DONT_ODDS_MAX}× your don't pass bet`, 'info');
    next.set(key, amt);
    const c = check(next);
    if ('error' in c) return toast(why(key), 'info');
    if (c.add > st.balance) return toast('Not enough balance', 'err');
    if (c.add > st.maxBet) return toast(`Table max is ${fmt(st.maxBet)} a roll`, 'info');
  }
  audio.play(take('chip', 4), { gain: 0.7, rate: 0.95 + Math.random() * 0.1 });
  setBets(next);
  const el = $(`[data-chips] [data-key="${CSS.escape(key)}"]`);
  if (el && sign > 0 && !st.reduced) el.animate([{ transform: 'translate(-50%, -70%) scale(1.25)', opacity: 0.4 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.5,.4,1)' });
}
/** a plain answer for a bet that can't go on right now */
function why(key: string) {
  if ((key === 'pass' || key === 'dontpass') && st.point) return `The ${key === 'pass' ? 'pass line' : "don't pass"} opens again once the point (${st.point}) is decided`;
  if ((key === 'come' || key === 'dontcome') && !st.point) return 'Come bets open once a point is set: start on the Pass Line';
  if (key === 'passodds') return st.point ? 'Odds go behind a Pass Line bet' : 'Odds open once a point is set';
  if (key === 'dontodds') return st.point ? "Don't odds go behind a Don't Pass bet" : 'Odds open once a point is set';
  return 'That bet is not open right now';
}
function scale(k: number) {
  if (st.busy) return;
  const next = new Map<string, number>();
  for (const [key, v] of bets) {
    const held = st.table[key] ?? 0;
    const extra = v - held;
    // only the chips not yet in play are halved or doubled
    const m = held + Math.max(0, Math.round((extra * k) / (MICRO / 100)) * (MICRO / 100));
    if (m > 0) next.set(key, m);
  }
  const c = check(next);
  if ('error' in c) return toast('Odds are at their cap', 'info');
  if (c.add > st.balance) return toast('Not enough balance', 'err');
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
    .filter(([, v]) => v > 0)
    .map(([key, v]) => {
      const [x, y] = anchor(key);
      const c = chipFor(v);
      return `<i class="bchip" data-key="${key}" style="left:${pc(x)};top:${pv(y)};--c:${c.c};--d:${c.d};--k:${c.ink}${'e' in c ? ';--e:' + c.e : ''}" title="${NAME(key)} · ${fmt(v)}"><span>${short(v)}</span></i>`;
    })
    .join('');
  // a number box with chips in it drops its payout line, so nothing sits under a chip
  $$<HTMLElement>('.cell.pl').forEach((c) => {
    const n = c.dataset.k!.split(':')[1];
    c.classList.toggle('has', [`place:${n}`, `come:${n}`, `dc:${n}`].some((k) => (bets.get(k) ?? 0) > 0));
  });
}
/** the puck: ON over the point, OFF at rest; and which boxes are open */
function drawTable() {
  const puck = $('[data-puck]');
  if (st.point) {
    const i = POINTS.indexOf(st.point);
    puck.className = 'puck on';
    puck.style.left = pc(i * 2 + 1.7);
    puck.style.top = pv(0.3);
    puck.innerHTML = '<b>ON</b>';
  } else {
    puck.className = 'puck';
    puck.style.left = pc(0.36);
    puck.style.top = pv(4.05);
    puck.innerHTML = '<b>OFF</b>';
  }
  $$<HTMLElement>('[data-k]').forEach((c) => {
    const k = c.dataset.k!;
    const shut = (k === 'pass' || k === 'dontpass') ? !!st.point && !(bets.get(k)) : (k === 'come' || k === 'dontcome' || k === 'passodds' || k === 'dontodds') ? !st.point : k.startsWith('place:') || k.startsWith('hard:') ? false : false;
    c.classList.toggle('shut', shut);
    c.classList.toggle('pt', k === `place:${st.point}`);
  });
  $('[data-tip]').textContent = st.point ? `Point is ${st.point}: roll it again before a 7` : 'Pick a chip and tap the Pass Line to start';
}

// ------------------------------------------------------------------ a roll
type RollRes = { roundId: string; nonce: number; serverSeedHash: string; dice: [number, number]; sum: number; point: number; bets: CrapsTable; events: CrapsEvent[]; staked: number; refund: number; win: number; balance: number };
let dice3: Dice3D;
async function roll() {
  if (st.busy) return;
  if (!total()) return toast('Pick a chip and tap the Pass Line', 'info');
  const c = check(bets);
  if ('error' in c) return toast(c.error, 'err');
  if (c.add > st.balance) return toast('Not enough balance', 'err');
  st.busy = true;
  sync();
  hideBanner();
  $('[data-result]').hidden = true;
  $$('.cell.win').forEach((x) => x.classList.remove('win'));
  const want = asTable(bets);
  const pointBefore = st.point;
  // a shake in the hand while the roll is fetched, then the throw
  const shake = st.reduced ? 0 : st.fast ? 0.35 : 0.72;
  if (shake) audio.play('dice_shake', { gain: 0.9, rate: st.fast ? 1.25 : 1 });
  const shook = new Promise<void>((res) => setTimeout(res, shake * 1000));
  try {
    const r = await call<RollRes>('crapsRoll', { table: want });
    await shook;
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    setBalance(r.balance - r.win + r.refund);
    dice3.glow(false);
    // every bounce makes its own knock, timed to the dice
    await dice3.roll(r.dice[0], r.dice[1], { fast: st.fast, calm: st.reduced, onHit: (_die, v) => {
      // a knock on every bounce, louder the harder it hits, seven takes at varied pitch
      audio.play(take('dice_hit', 7), { gain: Math.min(0.6, 0.12 + v * 0.05), rate: 0.9 + Math.random() * 0.2 });
    }, onClash: (v) => audio.play(take('dice_hit', 7), { gain: Math.min(0.5, 0.1 + v * 0.05), rate: 1.2 + Math.random() * 0.15 }) });
    st.lastDice = r.dice;
    showResult(r, pointBefore);
    await payout(r);
    last = new Map(Object.entries(want));
    st.point = r.point;
    st.table = r.bets;
    bets = new Map(Object.entries(r.bets));
    undo.length = 0;
    drawChips();
    drawTable();
    st.done.unshift({ at: Date.now(), nonce: r.nonce, dice: r.dice, point: r.point, pointBefore, staked: r.staked, returned: r.win, table: want, serverSeedHash: r.serverSeedHash, clientSeed: st.clientSeed });
    st.done.length = Math.min(st.done.length, 200);
    renderHistory();
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    st.busy = false;
    dice3.glow(true);
    sync();
  }
}
/** what just happened, in a word or two */
function callOut(r: RollRes, before: number) {
  const s = r.sum, hard = r.dice[0] === r.dice[1];
  if (!before) {
    if (s === 7 || s === 11) return s === 11 ? 'Yo eleven' : 'Natural';
    if (s === 2 || s === 3 || s === 12) return 'Craps';
    return `Point ${s}`;
  }
  if (s === before) return 'Winner';
  if (s === 7) return 'Seven out';
  if (hard && [4, 6, 8, 10].includes(s)) return `Hard ${s}`;
  return s === 11 ? 'Yo' : s === 2 || s === 3 || s === 12 ? 'Craps' : 'No action';
}
function showResult(r: RollRes, before: number) {
  const el = $('[data-result]');
  const s = r.sum;
  el.className = `result ${s === 7 ? 'red' : before && s === before ? 'green' : 'black'}`;
  $('[data-res-n]').textContent = String(s);
  $('[data-res-t]').textContent = callOut(r, before);
  el.hidden = false;
  if (!st.reduced) gsap.fromTo(el, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(2)' });
  // the number rolled lights up on the table
  const box = $(`[data-k="place:${s}"]`);
  if (box) box.classList.add('win');
  if (!before && r.point) {
    audio.play('land', { gain: 0.8 });
    toast(`The point is ${r.point}`, 'info');
  }
}
// ------------------------------------------------------------------ the payout: the polish from Blackjack and Roulette
let fx: Fx;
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
async function payout(r: RollRes) {
  const calm = st.reduced;
  const chipEl = (key: string) => document.querySelector<HTMLElement>(`[data-chips] [data-key="${CSS.escape(key)}"]`);
  const tray = centreOf($('[data-tray]'));
  const ev = r.events;
  const lost = ev.filter((e) => e.result === 'lose');
  const won = ev.filter((e) => e.result === 'win');
  const pushed = ev.filter((e) => e.result === 'push');
  const moved = ev.filter((e) => e.result === 'move');
  // the dealer sweeps the losing chips off towards the dice
  const sweep = lost.map((e, i) => {
    const c = chipEl(e.key);
    if (!c) return Promise.resolve();
    const f = lift(c);
    gsap.set(c, { autoAlpha: 0 });
    return new Promise<void>((done) => {
      gsap.to(f.k, {
        x: tray.x - f.x, y: tray.y - f.y, scale: 0.35, rotation: -160 - i * 20, autoAlpha: 0,
        duration: calm ? 0.35 : 0.65, delay: (calm ? 0.1 : 0.3) + i * 0.04, ease: 'power2.in',
        onStart: () => void (i % 3 === 0 && audio.play(take('chip', 4), { gain: 0.35, rate: 0.9 })),
        onComplete: () => (f.k.remove(), done()),
      });
    });
  });
  // a come bet travels up to its number
  const travel = moved.map((e) => {
    const c = chipEl(e.key);
    if (!c || !e.to) return Promise.resolve();
    const f = lift(c);
    gsap.set(c, { autoAlpha: 0 });
    const b = $('[data-board]').getBoundingClientRect();
    const [ax, ay] = anchor(e.to);
    const tx = b.left + (ax / W) * b.width, ty = b.top + (ay / H) * b.height;
    return new Promise<void>((done) => gsap.to(f.k, { x: tx - f.x, y: ty - f.y, duration: calm ? 0.3 : 0.6, delay: 0.25, ease: 'power3.inOut', onComplete: () => (audio.play(take('chip', 4), { gain: 0.5 }), f.k.remove(), done()) }));
  });
  const winnings = won.reduce((a, e) => a + e.paid, 0);
  if (!won.length && !pushed.length) {
    if (lost.length) audio.play('push', { gain: 0.9 });
    await Promise.all([...sweep, ...travel]);
    setBalance(r.balance);
    return;
  }
  if (won.length) audio.play(winnings >= Math.max(1, r.staked) * 10 ? 'win_big' : 'win');
  // each winning bet: the chip glows, a tag counts up what it pays, and the dealer pays chips beside it
  const flock: ReturnType<typeof lift>[] = [];
  won.forEach((e, i) => {
    const c = chipEl(e.key);
    if (!c) return;
    c.classList.add('won');
    const stays = (r.bets[e.key] ?? 0) > 0;
    const amt = st.table[e.key] ?? bets.get(e.key) ?? 0;
    const p = centreOf(c);
    const tag = document.createElement('em');
    tag.className = 'wtag';
    tag.style.cssText = `left:${p.x}px;top:${p.y - p.h * 0.95}px`;
    $('[data-fly]').appendChild(tag);
    const o = { v: 0 };
    gsap.fromTo(tag, { autoAlpha: 0, y: 8, scale: 0.8 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, delay: 0.15 + i * 0.08, ease: 'back.out(2)' });
    gsap.to(o, { v: e.paid, duration: 0.7, delay: 0.25 + i * 0.08, ease: 'power2.out', onUpdate: () => void (tag.textContent = '+' + fmt(Math.round(o.v))) });
    gsap.to(tag, { autoAlpha: 0, y: -10, duration: 0.3, delay: calm ? 1.2 : 2.1 });
    setTimeout(() => tag.remove(), 3000);
    fx.rise(p.x, p.y, HUE.green, calm ? 4 : 12, p.w * 1.6);
    const n = Math.min(4, 1 + Math.floor(Math.log2(Math.max(1, e.paid / Math.max(1, amt)))));
    for (let j = 0; j < n; j++) {
      const f = lift(c, p.w * 0.55, -j * p.h * 0.14);
      f.k.classList.add('paid');
      gsap.from(f.k, { x: tray.x - f.x, y: tray.y - f.y, scale: 0.5, autoAlpha: 0, rotation: 120, duration: calm ? 0.3 : 0.55, delay: 0.2 + i * 0.08 + j * 0.07, ease: 'power3.out',
        onComplete: () => audio.play(take('chip', 4), { gain: 0.45, rate: 1 + j * 0.05 }) });
      flock.push(f);
    }
    // a bet that comes down flies home too; place bets and hardways stay up
    if (!stays) {
      flock.push(lift(c));
      gsap.set(c, { autoAlpha: 0 });
    }
  });
  for (const e of pushed) {
    const c = chipEl(e.key);
    if (c) (flock.push(lift(c)), gsap.set(c, { autoAlpha: 0 }));
  }
  if (winnings > 0) banner('You win', winnings);
  if (winnings >= Math.max(1, r.staked) * 10 && !calm) {
    const b = centreOf($('[data-banner]'));
    fx.burst(b.x, b.y, HUE.green, 60, 1.1);
    fx.bloom(b.x, b.y, 260, HUE.green, 0.4, 1.4, true);
  }
  await Promise.all([...sweep, ...travel]);
  await wait(calm ? 0.5 : 1.15);
  // the winnings fly up into the balance: each chip that lands nudges the pill
  const pill = document.querySelector<HTMLElement>('.hd .sm-balance');
  flock.reverse();
  if (pill) {
    const to = centreOf(pill);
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
}

// ------------------------------------------------------------------ controls
function sync() {
  const t = total(), add = adding();
  $('[data-total]').textContent = fmt(t);
  $('[data-spin-s]').textContent = st.busy ? 'Rolling…' : add ? `+${fmt(add)}` : t ? 'Bets are up' : 'Place a chip';
  $<HTMLButtonElement>('[data-spin]').disabled = st.busy;
  ($('[data-undo]') as HTMLButtonElement).disabled = st.busy || !undo.length;
  const removable = [...bets.keys()].some((k) => (bets.get(k) ?? 0) > (st.table[k] ?? 0) || crapsRemovable(k, st.point));
  $$<HTMLButtonElement>('[data-clear]').forEach((b) => (b.disabled = st.busy || !removable));
  ($('[data-rebet]') as HTMLButtonElement).disabled = st.busy || !last;
  $$<HTMLButtonElement>('.rack button, [data-half], [data-double]').forEach((b) => (b.disabled = st.busy));
  $('[data-ctl]').classList.toggle('locked', st.busy);
  $('[data-stage]').classList.toggle('betting', !st.busy);
  $$('[data-chip]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.chip) === chip)));
  drawTable();
}
let chrome: GameChrome;
function setBalance(b: number) {
  st.balance = b;
  chrome?.balance(b / MICRO, st.fun);
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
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

function renderHistory() {
  $('[data-hist]').innerHTML = st.done
    .slice(0, 8)
    .map((d, i) => {
      const s = d.dice[0] + d.dice[1];
      const cls = s === 7 ? 'red' : d.pointBefore && s === d.pointBefore ? 'green' : 'black';
      return `<span class="chip ${cls}${i === 0 ? ' new' : ''}" title="Roll ${d.nonce}: ${d.dice[0]} + ${d.dice[1]}">${s}</span>`;
    })
    .join('');
}

// ------------------------------------------------------------------ the menu: paytable, rules, history, fairness
const fact = (label: string, v: string) => `<div class="sm-fact"><span class="sm-label">${label}</span><b>${v}</b></div>`;
const paytableHtml = () => `
  <h3>Line bets</h3>
  <div class="sm-facts">${fact('Pass line', '1 to 1')}${fact("Don't pass", '1 to 1 (12 pushes)')}${fact('Come', '1 to 1')}${fact("Don't come", '1 to 1 (12 pushes)')}</div>
  <h3>Odds (true odds, no edge)</h3>
  <div class="sm-facts">${fact('4 or 10', '2 to 1')}${fact('5 or 9', '3 to 2')}${fact('6 or 8', '6 to 5')}${fact('Limit', '3-4-5× · don\u2019t odds 6×')}</div>
  <h3>Place bets</h3>
  <div class="sm-facts">${fact('4 or 10', '9 to 5')}${fact('5 or 9', '7 to 5')}${fact('6 or 8', '7 to 6')}</div>
  <h3>Hardways</h3>
  <div class="sm-facts">${fact('Hard 4 or 10', '7 to 1')}${fact('Hard 6 or 8', '9 to 1')}</div>
  <h3>One roll</h3>
  <div class="sm-facts">${fact('Field 3, 4, 9, 10, 11', '1 to 1')}${fact('Field 2', '2 to 1')}${fact('Field 12', '3 to 1')}${fact('Any 7', '4 to 1')}${fact('Any craps', '7 to 1')}${fact('2 or 12', '30 to 1')}${fact('3 or 11', '15 to 1')}</div>`;
const rulesHtml = () => `
  <div class="sm-facts">${fact('Pass line RTP', `${(CRAPS_RTP * 100).toFixed(2)}%`)}${fact("Don't pass RTP", '98.64%')}${fact('Odds', '100%')}${fact('Top pay', '30 to 1')}</div>
  <h3>How to play</h3>
  <p><b>Come-out roll.</b> With the puck OFF, bet the Pass Line and roll. 7 or 11 wins, 2, 3 or 12 (craps) loses. Any other number (4, 5, 6, 8, 9, 10) becomes the <b>point</b> and the puck goes ON.</p>
  <p><b>The point.</b> Keep rolling: the point again before a 7 wins the Pass Line; a 7 first (seven out) loses it. Don't Pass is the other side: it wins on 2 or 3 and on a seven out, pushes on 12.</p>
  <p><b>Odds.</b> Once a point is on, back your line bet with Odds: they pay true odds, so they carry no house edge.</p>
  <p><b>Come and Don't Come</b> work like a fresh Pass Line bet on the next roll, then move to the number that comes up. <b>Place</b> bets win whenever their number rolls before a 7 and stay up after a win. <b>Hardways</b> win on a pair (2·2, 3·3, 4·4, 5·5) before a 7 or the easy way. <b>Field</b> and the props in the bottom row are decided on the very next roll.</p>
  <p>Place bets and hardways are off on the come-out roll. Bets in play stay on the table between rolls; tap to add, right-click to take a bet down when the rules allow (a Pass Line bet can't come down once a point is on).</p>
  <p>Shortcuts: Space rolls, Ctrl+Z undoes the last chip.</p>
  <p>Malfunction voids all pays and plays.</p>`;
const historyHtml = () => {
  if (!st.done.length) return '<div class="sm-empty">No rolls yet this session.</div>';
  const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `<div class="sm-hist">${st.done.map((d) => {
    const p = d.returned - d.staked;
    return `<div class="sm-h"><span>${t(d.at)} · <b>${d.dice[0]} + ${d.dice[1]} = ${d.dice[0] + d.dice[1]}</b></span><span class="w ${p > 0 ? 'pos' : ''} sm-num">${p > 0 ? '+' : ''}${fmt(p)}</span><span class="meta">${d.pointBefore ? `Point ${d.pointBefore}` : 'Come-out'}</span><span class="meta sm-num">Bet ${fmt(d.staked)} · #${d.nonce}</span></div>`;
  }).join('')}</div>`;
};
const escH = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let fairOut = '';
const fairHtml = () => `
  <p>Every roll's dice are fixed before they leave your hand. HMAC-SHA256(server seed, client seed:nonce) gives 32 bytes; bytes 1–4 and 5–8 make two numbers n, and each die is ⌊n × 6 ÷ 2³²⌋ + 1. Reveal the seed at any time to check every roll.</p>
  <span class="sm-label">Server seed hash</span><code>${st.serverSeedHash}</code>
  <span class="sm-label">Your client seed</span><input type="text" data-rl="seed" value="${escH(st.clientSeed)}" spellcheck="false" autocomplete="off">
  <span class="sm-label">Next roll</span><code>#${st.nonce + 1}</code>
  <button class="sm-cta" data-rl="rotate">Reveal seed and verify my rolls</button>
  <div data-rl="out" style="margin-top:12px">${fairOut}</div>
  <h3>Check any roll</h3>
  <span class="sm-label">Server seed</span><input type="text" data-rl="vss" spellcheck="false" autocomplete="off">
  <span class="sm-label">Client seed</span><input type="text" data-rl="vcs" spellcheck="false" autocomplete="off">
  <span class="sm-label">Nonce</span><input type="text" data-rl="vn" inputmode="numeric">
  <button class="sm-cta" data-rl="calc">Show the dice</button>
  <div data-rl="calc-out" style="margin-top:12px"></div>`;
async function rotate() {
  if (st.busy) return chrome.toast('Wait for the dice to land');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.done.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const dice = await crapsDice(seed, d.clientSeed, d.nonce);
      return dice[0] === d.dice[0] && dice[1] === d.dice[1] && crapsRoll({ point: d.pointBefore, bets: d.table }, dice).point === d.point;
    }));
    const ok = hashOk && rows.every(Boolean);
    fairOut = ok
      ? `<b>✓ ${rows.length} roll${rows.length === 1 ? '' : 's'} verified: every pair of dice re-computed here matches.</b><span class="sm-label">Revealed seed</span><code>${seed}</code><p>A new seed is now committed.</p>`
      : `<b>✗ ${hashOk ? 'A roll did not match' : 'The seed does not match its hash'}</b>`;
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
    chrome.toast('Client seed changed: it applies from the next roll');
  });
  q('rotate').addEventListener('click', () => void rotate());
  q('calc').addEventListener('click', async () => {
    const ss = q('vss').value.trim(), cs = q('vcs').value.trim(), n = parseInt(q('vn').value, 10);
    const out = body.querySelector<HTMLElement>('[data-rl="calc-out"]')!;
    if (!(ss && cs && n >= 0)) return void (out.textContent = 'Fill in both seeds and the nonce.');
    const [a, b] = await crapsDice(ss, cs, n);
    out.innerHTML = `<span class="sm-label">Dice</span><code>${a} + ${b} = ${a + b}</code>`;
  });
}

// ------------------------------------------------------------------ events
function keyFrom(e: Event) {
  return (e.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k ?? (e.target as HTMLElement).closest<HTMLElement>('.bchip')?.dataset.key ?? null;
}
function wire() {
  const board = $('[data-board]');
  board.addEventListener('pointerover', (e) => {
    const k = keyFrom(e);
    $$('.cell.hl').forEach((c) => c.classList.remove('hl'));
    if (k && !st.busy) $(`[data-k="${CSS.escape(k)}"]`)?.classList.add('hl');
  });
  board.addEventListener('pointerleave', () => $$('.cell.hl').forEach((c) => c.classList.remove('hl')));
  board.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.bchip');
    // a chip on a come point or the place row: tapping it adds to that bet
    const k = t?.dataset.key ?? keyFrom(e);
    if (!k) return;
    if (k.startsWith('come:') || k.startsWith('dc:')) return toast(`${NAME(k).split(' ·')[0]}: it moved there on its own and plays until it's decided`, 'info');
    place(k);
  });
  board.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const t = (e.target as HTMLElement).closest<HTMLElement>('.bchip');
    const k = t?.dataset.key ?? keyFrom(e);
    if (k) place(k, -1);
  });
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-spin]')) return void roll();
    const ch = t.closest<HTMLElement>('[data-chip]');
    if (ch) {
      chip = Number(ch.dataset.chip);
      store.set('chip', String(chip));
      audio.play('ui_tap', { gain: 0.5 });
      return sync();
    }
    if (t.closest('[data-half]')) return scale(0.5);
    if (t.closest('[data-double]')) return scale(2);
    if (t.closest('[data-clear]')) {
      if (st.busy) return;
      // everything that may come down comes down; contract bets stay
      const next = new Map<string, number>();
      for (const [k] of bets) if (!crapsRemovable(k, st.point) && st.table[k]) next.set(k, st.table[k]!);
      if (next.size === bets.size && [...next].every(([k, v]) => bets.get(k) === v)) return;
      audio.play('chips_stack', { gain: 0.75, rate: 0.92 });
      return setBets(next);
    }
    if (t.closest('[data-undo]')) {
      const b = undo.pop();
      if (b && !st.busy) setBets(b, false);
      return;
    }
    if (t.closest('[data-rebet]') && last && !st.busy) {
      // put back what was on last roll, wherever the rules allow it now
      const next = new Map(bets);
      for (const [k, v] of last) {
        if (k.startsWith('come:') || k.startsWith('dc:')) continue;
        const trial = new Map(next);
        trial.set(k, Math.max(v, next.get(k) ?? 0));
        const c = check(trial);
        if (!('error' in c) && c.add <= st.balance) next.set(k, trial.get(k)!);
      }
      return setBets(next);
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
      if (!e.repeat) void roll();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const b = undo.pop();
      if (b && !st.busy) setBets(b, false);
    }
  });
}

// ------------------------------------------------------------------ start
async function boot() {
  const mark = (window as { __brand?: { mark?: string } }).__brand?.mark;
  document.documentElement.style.setProperty('--holo', `url("${new URL('./art/holo.jpg', location.href).href}")`);
  document.documentElement.style.setProperty('--s-img', `url("${new URL(mark ?? './art/coin_s.png', location.href).href}")`);
  render();
  wire();
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'craps', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ balance: number; limits?: { minBet: number; maxBet: number }; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  st.minBet = a.limits?.minBet ?? 0;
  st.maxBet = a.limits?.maxBet ?? Infinity;
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  // bets left up on the table come back with the session
  const t = await call<{ point: number; bets: CrapsTable; balance: number }>('crapsState');
  st.point = t.point;
  st.table = t.bets;
  bets = new Map(Object.entries(t.bets));
  chrome = new GameChrome({
    name: 'Craps',
    subtitle: `RTP ${(CRAPS_RTP * 100).toFixed(2)}% on the Pass Line · odds pay true · up to 30 to 1`,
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
    soundSub: 'Chips, dice and wins',
    onSettings: (s) => {
      audio.setSfx(s.sound);
      audio.setMusic(s.music);
      st.reduced = calm || s.reducedMotion;
    },
    theme: { '--sm-accent': 'var(--brand, #7c5cff)', '--sm-accent-2': 'var(--brand-2, #b6a4ff)', '--sm-accent-ink': 'var(--brand-ink, #fff)', '--sm-surface-solid': '#1a1b1e', '--sm-surface-2': '#222327', '--sm-glass': 'rgba(24,25,28,.72)' },
  });
  chrome.mount();
  setBalance(a.balance);
  dice3 = mountDice($('[data-tray]'));
  dice3.glow(true);
  const flyLayer = document.createElement('div');
  flyLayer.className = 'fly';
  flyLayer.dataset.fly = '';
  document.body.appendChild(flyLayer);
  fx = new Fx($('[data-fx-back]') as HTMLCanvasElement, $('[data-fx-front]') as HTMLCanvasElement);
  flyLayer.prepend($('[data-fx-back]'), $('[data-fx-front]'));
  const fitFx = () => fx.resize(window.innerWidth, window.innerHeight);
  window.addEventListener('resize', fitFx);
  fitFx();
  drawChips();
  sync();
  (window as unknown as { cp: unknown }).cp = { st, place, roll, bets: () => bets, dice: dice3 };
  const bootEl = $('#boot');
  bootEl.classList.add('done');
  setTimeout(() => bootEl.remove(), 450);
}

void boot().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});
