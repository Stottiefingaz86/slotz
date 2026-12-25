import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import { demoRtpNote } from '../../../packages/shell/src/demoRtp.js';
import '@fontsource-variable/outfit';
import './style.css';
import { CHICKEN_CARS, CHICKEN_DIFFICULTIES, carLanes, chickenCars, chickenLadder, chickenLanes, chickenSurvival, type ChickenDifficulty } from '../../../packages/platform/src/chicken.js';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { goldMark } from '../../../packages/platform/src/brand.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { GameAudio } from '../../../packages/shell/src/gameAudio.js';

// recorded sound: the street ambience loops under the game; effects join as they're made
const audio = new GameAudio({
  amb: './sfx/amb_road.mp3',
  music_base: './sfx/music_base.mp3',
  hop: './sfx/hop.mp3',
  land_cover_1: './sfx/land_cover_1.mp3',
  cluck_1: './sfx/cluck_1.mp3',
  coin: './sfx/coin.mp3',
  barrier_slam: './sfx/barrier_slam.mp3',
  car_pass_1: './sfx/car_pass_1.mp3',
  car_brake: './sfx/car_brake.mp3',
  hit: './sfx/hit.mp3',
  cashout: './sfx/cashout.mp3',
}, { sfx: 0.9, music: 0.4, amb: 0.3 }); // the street sits under the music, hops and clucks
audio.song('music_base');
/** a road cue → a recorded sound; numbered takes (land_cover_1, _2 …) are picked at random */
const TAKES: Record<string, number> = { land_cover: 2, cluck: 3, car_pass: 2 };
const take = (k: string) => {
  const have = Array.from({ length: TAKES[k] ?? 0 }, (_, i) => `${k}_${i + 1}`).filter((n) => audio.has(n));
  return have.length ? have[Math.floor(Math.random() * have.length)]! : k;
};
let lastCar = 0;
function roadSfx(k: string, near = 0) {
  if (k === 'hop') {
    audio.play('hop', { rate: 0.95 + Math.random() * 0.1 });
    // the chicken clucks on nearly every hop, never quite the same pitch twice
    if (Math.random() < 0.85) audio.play(take('cluck'), { gain: 1.3, rate: 0.9 + Math.random() * 0.25 });
  } else if (k === 'land') {
    audio.play(take('land_cover'), { gain: 0.5 });
    // now and then a second, smaller cluck as it lands
    if (Math.random() < 0.3) setTimeout(() => audio.play(take('cluck'), { gain: 0.8, rate: 1.05 + Math.random() * 0.2 }), 90);
  }
  // each lane's coin a semitone higher than the last, up to an octave and a half: the run builds as you go
  else if (k === 'coin') audio.play('coin', { rate: Math.pow(2, Math.min(18, Math.max(0, near - 1)) / 12) });
  else if (k === 'barrier') audio.play('barrier_slam');
  else if (k === 'brake') audio.play('car_brake', { gain: 0.6 });
  else if (k === 'hit') audio.play('hit');
  else if (k === 'car') {
    // passing traffic: the nearer the lane, the louder; never a wall of cars
    const now = performance.now();
    if (now - lastCar < 700) return;
    lastCar = now;
    audio.play(take('car_pass'), { gain: Math.max(0.15, 0.55 - near * 0.12), rate: 0.92 + Math.random() * 0.16 });
  }
}
import { Road, fmtX } from './road.js';

/** the white-label logo the page head applied (cached brand, or the build default) */
const brandLogo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? './art/raw-casino.png';

// ------------------------------------------------------------------ types and state
type Pub = { roundId: string; rtp?: number; nonce: number; serverSeedHash: string; clientSeed: string; difficulty: ChickenDifficulty; bet: number; lane: number; lanes: number; status: 'open' | 'cashed' | 'hit' | 'crossed' | 'none'; x: number; win?: number; cars?: number[]; balance?: number; hitLane?: number; capped?: boolean };
type Done = { nonce: number; bet: number; difficulty: ChickenDifficulty; lane: number; x: number; win: number; status: string; serverSeedHash: string; clientSeed: string; cars: number[] };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const ICON: Record<string, keyof typeof icons> = { fair: 'shield', close: 'close', info: 'info' };
const ic = (k: string, cls = 'ic') => `<span class="${cls}">${icons[ICON[k] ?? (k as keyof typeof icons)] ?? ''}</span>`;
const embedded = window.parent !== window;
// played inside the casino, the casino's own bar has the way out: don't show a second one
document.documentElement.classList.toggle('embedded', embedded);
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.chicken.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.chicken.' + k, v); } catch { /* private mode */ }
  },
};
const LABEL: Record<ChickenDifficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', daredevil: 'Daredevil' };

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  balance: 0,
  difficulty: (CHICKEN_DIFFICULTIES.includes(store.get('difficulty', 'medium') as ChickenDifficulty) ? store.get('difficulty', 'medium') : 'medium') as ChickenDifficulty,
  tab: 'manual' as 'manual' | 'auto',
  round: null as Pub | null,
  busy: false,
  done: [] as Done[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  auto: { running: false, remaining: 0, infinite: false, lanes: 3, profit: 0 },
};
let road: Road;
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
/** the RTP the casino set for Chicken (99% unless lower); a crossing keeps the one it started at */
let RTP = 0.99;
const rtpOf = (r?: { rtp?: number } | null) => r?.rtp ?? RTP;
const ladder = () => chickenLadder(st.round?.difficulty ?? st.difficulty, rtpOf(st.round));
const open = () => st.round?.status === 'open';

// ------------------------------------------------------------------ markup
function render() {
  $('#app').innerHTML = `
  <div class="ck">
    <div class="game">
      <header class="hd" data-hd></header>
      <main class="stage">
        <div class="graph"><canvas data-canvas></canvas><div class="recent" data-hist aria-label="Last results"></div><div class="toast" data-toast hidden></div><div class="wincard" data-wincard hidden><small data-wc-t>CASHED OUT</small><b data-wc-amt></b><span data-wc-x></span></div></div>
      </main>
      <section class="ctl">
        <div class="col c">
          <button class="act" data-act><b data-act-t>Bet</b><small data-act-s></small></button>
          <div class="cashrow manual-only">
            <div class="field ro next" title="What the next lane pays"><span class="cur" data-cur></span><output data-next-win>0.00</output><span class="suffix" data-next-x></span></div>
            <button class="act cashout" data-cash><b>Cash out</b><small data-cash-s></small></button>
          </div>
        </div>
        <div class="col l">
          <label class="fl"><span>Bet Amount</span><span class="muted" data-next-chance></span></label>
          <div class="field bet">
            <span class="cur" data-cur></span>
            <input data-bet inputmode="decimal" value="${store.get('bet', '1.00')}" aria-label="Bet amount">
            <button data-half aria-label="Halve bet">½</button><button data-double aria-label="Double bet">2×</button>
          </div>
          <div class="auto-only">
            <label class="fl"><span>Number of Bets</span><span class="muted">0 = until stopped</span></label>
            <div class="field"><input data-count inputmode="numeric" value="${store.get('count', '10')}" aria-label="Number of bets"><span class="suffix">∞</span></div>
          </div>
        </div>
        <div class="col r">
          <label class="fl"><span>Difficulty</span><span class="muted" data-diff-info></span></label>
          <div class="field sel"><select data-diff aria-label="Difficulty">${CHICKEN_DIFFICULTIES.map((d) => `<option value="${d}"${d === st.difficulty ? ' selected' : ''}>${LABEL[d]}</option>`).join('')}</select><span class="chev">⌄</span></div>
          <div class="auto-only">
            <label class="fl"><span>Cash out after</span><span class="muted">lanes</span></label>
            <div class="field"><input data-auto-lanes inputmode="numeric" value="${store.get('autoLanes', '3')}" aria-label="Lanes before cashing out"><span class="suffix">lanes</span></div>
          </div>
          <div class="seg mode" role="tablist">
            <button class="on" data-tab="manual" role="tab">Manual</button>
            <button data-tab="auto" role="tab">Auto</button>
          </div>
        </div>
        <p class="hint" data-hint></p>
      </section>
    </div>
    <section class="mybets" style="display:none" aria-hidden="true">
      <h3>Your bets</h3>
      <table><thead><tr><th>Round</th><th>Bet</th><th>Difficulty</th><th>Lanes</th><th>Multiplier</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="6">Your bets this session show here.</td></tr></tbody></table>
    </section>
  </div>
`;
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
function setDifficulty(d: ChickenDifficulty) {
  if (open() || st.busy || st.auto.running) return;
  st.difficulty = d;
  store.set('difficulty', d);
  $<HTMLSelectElement>('[data-diff]').value = d;
  road.reset(chickenLadder(d, RTP));
  sync();
}

// ------------------------------------------------------------------ round
async function start(bet: number) {
  if (st.busy || open()) return false;
  const free = freeNow();
  if (free) bet = free.bet;
  if (!(bet > 0)) {
    toast('Enter a bet amount', 'err');
    return false;
  }
  if (!free && bet > st.balance) {
    stopAuto('Not enough balance');
    toast('Not enough balance', 'err');
    return false;
  }
  st.busy = true;
  sync();
  try {
    const r = await call<Pub>('chickenStart', { bet, difficulty: st.difficulty, ...(free ? { freeRoundId: free.id } : {}) });
    freeRound = !!free;
    if (free) fb!.played();
    st.round = r;
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    setBalance(r.balance!);
    road.reset(chickenLadder(r.difficulty, rtpOf(r)));
    return true;
  } catch (e) {
    toast(msg(e), 'err');
    stopAuto();
    return false;
  } finally {
    st.busy = false;
    sync();
  }
}

/** one lane: ask the platform, then play the hop (and the car, if there was one) */
async function go() {
  if (st.busy || !open() || road.busy) return;
  st.busy = true;
  sync();
  try {
    const r = await call<Pub>('chickenStep');
    const outcome = r.status === 'hit' ? 'hit' : r.status === 'crossed' ? 'cross' : 'safe';
    await road.step(outcome);
    st.round = r;
    if (r.status !== 'open') end(r);
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    st.busy = false;
    sync();
  }
}

async function cashOut() {
  if (st.busy || !open() || road.busy || (st.round?.lane ?? 0) < 1) return;
  st.busy = true;
  sync();
  try {
    const r = await call<Pub>('chickenCashout');
    st.round = r;
    road.finish('cashed');
    audio.play('cashout');
    end(r);
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    st.busy = false;
    sync();
  }
}

/** the crossing on screen was a free bet */
let freeRound = false;
function end(r: Pub) {
  if (freeRound) {
    fb?.won(r.win ?? 0);
    fb?.settle();
  }
  freeRound = false;
  if (r.balance !== undefined) setBalance(r.balance);
  road.reveal(r.cars ?? []);
  st.done.unshift({ nonce: r.nonce, bet: r.bet, difficulty: r.difficulty, lane: r.lane, x: r.x, win: r.win ?? 0, status: r.status, serverSeedHash: r.serverSeedHash, clientSeed: r.clientSeed, cars: r.cars ?? [] });
  st.done.length = Math.min(st.done.length, 200);
  renderHistory();
  renderBets();
  if (r.status === 'cashed' || r.status === 'crossed') {
    if (r.capped) road.finish('won');
    if (r.status === 'crossed') audio.play('cashout');
    winCard(r.capped ? 'MAX WIN REACHED' : r.status === 'crossed' ? 'GOLDEN EGG!' : 'CASHED OUT', r.x, r.win ?? 0);
  }
  if (st.auto.running) afterAuto(r);
}

// ------------------------------------------------------------------ autobet: cross N lanes, cash out, repeat
function startAuto() {
  const bet = betMicros();
  if (!(bet > 0)) return toast('Enter a bet amount', 'err');
  const count = Math.max(0, Math.floor(parseFloat($<HTMLInputElement>('[data-count]').value) || 0));
  const lanes = Math.max(1, Math.min(chickenLanes(st.difficulty), Math.floor(parseFloat($<HTMLInputElement>('[data-auto-lanes]').value) || 1)));
  store.set('count', String(count));
  store.set('autoLanes', String(lanes));
  Object.assign(st.auto, { running: true, infinite: count === 0, remaining: count, lanes, profit: 0 });
  void autoRound();
  sync();
}
async function autoRound() {
  if (!st.auto.running) return;
  if (!(await start(betMicros()))) return;
  await new Promise((r) => setTimeout(r, 250));
  while (st.auto.running && open() && (st.round?.lane ?? 0) < st.auto.lanes) await go();
  if (open() && st.auto.running) await cashOut();
  else if (open()) return; // stopped mid-crossing: the player finishes it by hand
}
function afterAuto(r: Pub) {
  const a = st.auto;
  a.profit += (r.win ?? 0) - r.bet;
  if (!a.infinite && --a.remaining <= 0) return stopAuto('Autobet finished');
  setTimeout(() => {
    if (st.auto.running) void autoRound();
  }, 900);
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  if (reason) toast(reason, 'info');
  sync();
}

// ------------------------------------------------------------------ main buttons
function mainAction() {
  if (st.tab === 'auto') return st.auto.running ? stopAuto() : startAuto();
  if (open()) return void go();
  const bet = betMicros();
  store.set('bet', (bet / MICRO).toFixed(2));
  void start(bet);
}

function sync() {
  const btn = $<HTMLButtonElement>('[data-act]'), cash = $<HTMLButtonElement>('[data-cash]');
  const t = $('[data-act-t]'), sub = $('[data-act-s]');
  const r = st.round;
  const live = open();
  const d = r?.difficulty ?? st.difficulty;
  const lad = chickenLadder(d, live ? rtpOf(r) : RTP);
  const lane = live ? r!.lane : 0;
  let label = 'Bet', small = 'Start a crossing', cls = 'bet';
  if (st.tab === 'auto') {
    label = st.auto.running ? 'Stop Autobet' : 'Start Autobet';
    cls = st.auto.running ? 'stop' : 'bet';
    small = st.auto.running ? `${st.auto.infinite ? '∞' : st.auto.remaining} left · ${st.auto.profit >= 0 ? '+' : ''}${money(st.auto.profit)}` : '';
  } else if (live) {
    label = 'Cross';
    small = `Next lane ${fmtX(lad[lane] ?? lad[lad.length - 1]!)}`;
    cls = 'go';
  }
  if (t.textContent !== label) t.textContent = label;
  if (sub.textContent !== small) sub.textContent = small;
  btn.className = `act ${cls}`;
  btn.disabled = st.busy || road?.busy || false;
  // cash out appears once a lane is crossed
  const canCash = live && lane >= 1 && st.tab === 'manual';
  cash.disabled = !canCash || st.busy || (road?.busy ?? false);
  $('[data-cash-s]').textContent = canCash ? `${money(Math.round(r!.bet * lad[lane - 1]!))} ${st.currency} · ${fmtX(lad[lane - 1]!)}` : live ? 'Cross a lane first' : 'Start a crossing';
  const locked = st.auto.running || live || st.busy;
  $<HTMLSelectElement>('[data-diff]').disabled = locked;
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.ctl input, .ctl .field button, [data-tab]').forEach((el) => (el.disabled = st.auto.running || live || (!!freeNow() && !!el.closest('.field.bet'))));
  $('.ctl').classList.toggle('board-locked', locked);
  // next lane preview: what the next hop pays and how likely it is
  const bet = live ? r!.bet : betMicros();
  const nx = lad[lane] ?? lad[lad.length - 1]!;
  const chance = lane < lad.length ? chickenSurvival(d, lane + 1) / chickenSurvival(d, lane) : 1;
  $('[data-next-win]').textContent = money(Math.round(bet * nx));
  $('[data-next-x]').textContent = fmtX(nx);
  $('[data-next-chance]').textContent = `Next lane safe ${(chance * 100).toFixed(chance > 0.99 ? 1 : 0)}%`;
  $('[data-diff-info]').textContent = `${CHICKEN_CARS[st.difficulty]} car${CHICKEN_CARS[st.difficulty] > 1 ? 's' : ''} · ${chickenLanes(st.difficulty)} lanes`;
  $('[data-hint]').textContent = live && st.tab === 'manual' ? 'Space or tap the road to cross · C to cash out' : '';
}

function setBalance(b: number) {
  st.balance = b;
  chrome?.balance(b / MICRO, st.fun);
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists
function renderHistory() {
  $('[data-hist]').innerHTML = st.done.slice(0, 6).map((d, i) => `<span class="chip ${d.win > 0 ? 'won' : 'lost'}${i === 0 ? ' new' : ''}" title="Round ${d.nonce}">${d.win > 0 ? fmtX(d.x) : '0×'}</span>`).join('');
}
function renderBets() {
  $('[data-bets]').innerHTML = st.done.length
    ? st.done.slice(0, 50).map((b) => `<tr><td>${b.nonce}</td><td>${money(b.bet)}</td><td class="r">${LABEL[b.difficulty]}</td><td>${b.lane}</td><td class="${b.win > 0 ? 'g' : 'r'}">${b.win > 0 ? fmtX(b.x) : '0×'}</td><td class="${b.win > b.bet ? 'g' : 'r'}">${b.win > b.bet ? '+' : ''}${money(b.win - b.bet)}</td></tr>`).join('')
    : `<tr class="empty"><td colspan="6">Your bets this session show here.</td></tr>`;
}

let cardT = 0;
function winCard(title: string, x: number, win: number) {
  const el = $('[data-wincard]');
  el.hidden = false;
  el.classList.remove('in', 'out');
  void el.offsetWidth;
  el.classList.add('in');
  $('[data-wc-t]').textContent = title;
  $('[data-wc-x]').textContent = `${fmtX(x)} multiplier`;
  const amt = $('[data-wc-amt]');
  const t0 = performance.now();
  const tick = () => {
    const u = Math.min(1, (performance.now() - t0) / 700);
    amt.textContent = `+${money(Math.round(win * (1 - Math.pow(1 - u, 3))))} ${st.currency}`;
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
  st.done.length
    ? `<div class="sm-hist">${st.done.slice(0, 100).map((d) => `<div class="sm-h"><span>${LABEL[d.difficulty]} · ${d.lane} lane${d.lane === 1 ? '' : 's'}</span><span class="w ${d.win > d.bet ? 'pos' : ''} sm-num">${d.win > d.bet ? '+' : ''}${money(d.win - d.bet)}</span><span class="meta">Bet ${money(d.bet)} · round #${d.nonce}</span><span class="meta sm-num">${d.win > 0 ? fmtX(d.x) : '0×'}</span></div>`).join('')}</div>`
    : '<div class="sm-empty">No crossings yet this session.</div>';
function fairness(extra = fairExtra) {
  fairExtra = extra;
  showTab('fair', `<h2>${ic('fair')} Fairness</h2>
    <p class="lead">The road has 25 slots and your difficulty hides that many cars among them, fixed before you start: <code>HMAC-SHA256(server seed, client seed:nonce:cursor)</code> gives 48-bit numbers; each car takes a slot <code>n mod remaining</code> (with rejection so every slot is equally likely). Lane <i>i</i> has a car if slot <i>i</i> does. You see the hashed server seed now and the seed itself when you rotate.</p>
    <label class="fl"><span>Active client seed</span></label>
    <div class="field"><input data-cs value="${st.clientSeed}" aria-label="Client seed"><button class="txt" data-cs-save>Change</button></div>
    <label class="fl"><span>Active server seed (hashed)</span></label>
    <div class="field ro mono"><output>${st.serverSeedHash}</output></div>
    <label class="fl"><span>Next round nonce</span></label>
    <div class="field ro"><output>${st.nonce + 1}</output></div>
    <button class="act ghost wide" data-rotate><b>Rotate seed pair</b><small>Reveals this server seed so you can check every crossing made with it</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any round</h3>
    <div class="two"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"></div>
    <div class="two"><input data-v-n placeholder="Nonce" inputmode="numeric"><select data-v-d>${CHICKEN_DIFFICULTIES.map((d) => `<option value="${d}"${d === st.difficulty ? ' selected' : ''}>${LABEL[d]}</option>`).join('')}</select></div>
    <button class="act wide" data-v-go><b>Calculate</b></button>
    <p class="calc" data-v-res></p>`);
}
async function rotate() {
  if (open()) return toast('Finish the crossing first', 'err');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.done.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const lanes = carLanes(await chickenCars(seed, d.clientSeed, d.nonce, d.difficulty)).filter((l) => l < chickenLanes(d.difficulty));
      return { d, lanes, ok: lanes.join() === d.cars.join() };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
      <b>${ok ? 'Verified' : 'Mismatch'}: ${hashOk ? 'the revealed seed matches its hash' : 'the seed does not match its hash'}${rows.length ? ` and the cars of all ${rows.length} crossings re-computed here match` : ''}.</b>
      <div class="field ro mono"><output>${seed}</output></div>
      ${rows.length ? `<table><thead><tr><th>Nonce</th><th>Cars in lanes</th><th></th></tr></thead><tbody>${rows.slice(0, 12).map((q) => `<tr><td>${q.d.nonce}</td><td>${q.lanes.map((l) => l + 1).join(', ') || '—'}</td><td class="${q.ok ? 'g' : 'r'}">${q.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>`);
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e), 'err');
  }
}
function rules() {
  const d = st.difficulty;
  const lad = chickenLadder(d, RTP);
  const show = [1, 2, 3, 5, 8, 10, 15, 20, lad.length].filter((k, i, a) => k <= lad.length && a.indexOf(k) === i);
  const rows = show.map((k) => `<tr><td>${k}</td><td>${fmtX(lad[k - 1]!)}</td><td>${(chickenSurvival(d, k) * 100).toFixed(chickenSurvival(d, k) < 0.001 ? 5 : 2)}%</td></tr>`).join('');
  showTab('rules', `<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Pick a <b>difficulty</b> and hit <b>Bet</b>. The cars are fixed before you start.</li><li>Hit <b>Go</b> (or tap the next lane) to hop one lane. Each safe lane raises the multiplier.</li><li><b>Cash out</b> any time after the first lane, or reach the <b>golden egg</b> for the top prize. A car ends the round.</li></ol>
    <div class="facts"><span><b>${RTP >= 0.99 ? '98.3–99%' : `up to ${Math.round(RTP * 100)}%`}</b>RTP</span><span><b>${CHICKEN_CARS[d]}</b>Cars</span><span><b>${lad.length}</b>Lanes</span><span><b>${fmtX(lad[lad.length - 1]!)}</b>Golden egg</span></div>
    <table><thead><tr><th>Lanes crossed</th><th>Pays</th><th>Chance</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">Easy hides 1 car in 25 slots, Medium 3, Hard 5, Daredevil 10. Every cash-out point returns ${RTP >= 0.99 ? 'between 98.3% and 99%' : `just under ${Math.round(RTP * 100)}%`} (multipliers are rounded down to two decimals). Shortcuts: Space hops, C cashes out, A halves and S doubles the bet.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
}

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const tab = t.closest<HTMLElement>('[data-tab]');
    if (tab && !st.auto.running && !open()) {
      st.tab = tab.dataset.tab as 'manual' | 'auto';
      document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === tab));
      $('.ctl').classList.toggle('is-auto', st.tab === 'auto');
      return sync();
    }
    if (t.closest('[data-act]')) return mainAction();
    if (t.closest('[data-cash]')) return void cashOut();
    if (t.closest('[data-half]')) return sfx.bet(false), setBet(Math.round(betMicros() / 2));
    if (t.closest('[data-double]')) return sfx.bet(true), setBet(Math.min(st.balance, betMicros() * 2));
    if (t.closest('[data-canvas]') && open() && st.tab === 'manual') return void go();
    if (t.closest('[data-fair-open]')) return chrome.openMenu('fair');
    if (t.closest('[data-rotate]')) return void rotate();
    if (t.closest('[data-cs-save]')) {
      const v = $<HTMLInputElement>('[data-cs]').value.trim();
      if (!v) return;
      const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
      st.clientSeed = r.clientSeed;
      return toast('Client seed changed: it applies from the next round', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      const d = $<HTMLSelectElement>('[data-v-d]').value as ChickenDifficulty;
      if (!(ss && cs && n >= 0)) {
        $('[data-v-res]').textContent = 'Fill in seeds and nonce';
        return;
      }
      const lanes = carLanes(await chickenCars(ss, cs, n, d)).filter((l) => l < chickenLanes(d));
      $('[data-v-res]').textContent = `Cars in lanes: ${lanes.map((l) => l + 1).join(', ') || 'none — a clear road to the golden egg'}`;
      return;
    }
  });
  $<HTMLSelectElement>('[data-diff]').addEventListener('change', (e) => setDifficulty((e.target as HTMLSelectElement).value as ChickenDifficulty));
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches('[data-bet]')) store.set('bet', (e.target as HTMLInputElement).value);
    sync();
  });
  $('[data-bet]').addEventListener('blur', () => setBet(betMicros()));
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input, select')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) mainAction();
    }
    if (e.key === 'c' && open()) void cashOut();
    if (e.key === 'a' && !st.auto.running && !open()) sfx.bet(false), setBet(Math.round(betMicros() / 2));
    if (e.key === 's' && !st.auto.running && !open()) sfx.bet(true), setBet(Math.min(st.balance, betMicros() * 2));
  });
}

// ------------------------------------------------------------------ start
async function boot() {
  render();
  wire();
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'chicken', playerId: guest, mode: 'fun' });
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
  chrome = new GameChrome({
    name: 'Chicken',
    subtitle: 'Four difficulties · Provably fair',
    currency: st.currency,
    // Raw purple (the shell's default accent is a slot orange)
    theme: { '--sm-accent': 'var(--brand, #7c5cff)', '--sm-accent-2': 'var(--brand-2, #b6a4ff)', '--sm-accent-ink': 'var(--brand-ink, #fff)' },
    inline: $('[data-hd]'),
    onHome: () => (embedded ? window.parent.postMessage({ type: 'slotmaker:close' }, '*') : history.back()),
    paytable: tabHtml('rules'),
    rules: tabHtml('rules'),
    history: historyHtml,
    fair: tabHtml('fair'),
    soundSub: 'Hops, cars and cash outs',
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
  road = new Road($<HTMLCanvasElement>('[data-canvas]'));
  road.sfx = roadSfx;
  // the top bar floats over the road: keep the chicken and the lane discs clear of it
  const fit = () => road.setInsets(innerWidth < 900 ? 58 : 66, 8);
  fit();
  addEventListener('resize', fit);
  const load = async (src: string) => {
    const im = new Image();
    im.src = src;
    await im.decode().catch(() => undefined);
    return im;
  };
  const [idle, hop, ko, egg, mark, brand, ...cars] = await Promise.all(['idle', 'hop', 'ko'].map((k) => load(`./art/chicken_${k}.png`)).concat([load('./art/egg.png'), goldMark('./art/coin_s.png'), load(brandLogo()), ...['red', 'taxi', 'teal', 'van'].map((k) => load(`./art/car_${k}.png`))]));
  road.setSprites({ idle, hop, ko, egg, mark, brand, cars: cars.filter((c) => c.naturalWidth > 0) });
  // resume a crossing left open (reload, lost connection)
  const s = await call<Pub>('chickenState');
  road.reset(chickenLadder(s.status === 'open' ? s.difficulty : st.difficulty, s.status === 'open' ? rtpOf(s) : RTP));
  if (s.status === 'open') {
    st.round = s;
    st.difficulty = s.difficulty;
    $<HTMLSelectElement>('[data-diff]').value = s.difficulty;
    for (let i = 0; i < s.lane; i++) await road.step('safe');
    toast('Your crossing is still on: Go or cash out', 'info');
  }
  sync();
  setInterval(sync, 250);
  (window as unknown as { __chicken: unknown }).__chicken = { st, road };
  const bootEl = $('#boot');
  bootEl.classList.add('done');
  setTimeout(() => bootEl.remove(), 450);
}

void boot().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

// tell the lobby a round is still on screen, so My Bets waits for it to finish playing out
setInterval(() => document.documentElement.toggleAttribute('data-busy', st.busy || open() || !!road?.busy), 150);
