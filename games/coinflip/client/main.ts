import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import { demoRtpNote } from '../../../packages/shell/src/demoRtp.js';
import '@fontsource-variable/outfit';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { COIN_MAX, coinChance, coinFaces, coinFacesText, coinflipInt, coinMinK, coinMultiplier, type CoinSide } from '../../../packages/platform/src/coinflip.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { chainScroll } from '../../../packages/shell/src/scrollChain.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameAudio, speaker } from '../../../packages/shell/src/gameAudio.js';
import { Coin, fit, type Face } from './coins.js';

// the toss is Chris's ElevenLabs coin flip; Blackjack's card flip as each coin lands; the win every game plays; the
// shared bet-down sound on a loss; its chips and stings, Dice's tink for the tally and Lantern Lode's gold for the target
const audio = new GameAudio({}, { sfx: 0.9, music: 0.4 });

/** the white-label logo the page head applied (cached brand, or the build default) */
const brandLogo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? './art/raw-casino.png';

// ------------------------------------------------------------------ types and state
type Mode = 'classic' | 'target';
type BetRes = { roundId: string; nonce: number; serverSeedHash: string; faces: string; hits: number; x: number; win: number; balance: number };
type Flip = { nonce: number; bet: number; side: CoinSide; n: number; k: number; faces: string; hits: number; x: number; win: number; serverSeedHash: string; clientSeed: string };
type Adjust = { mode: 'reset' | 'inc'; pct: number };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const ICON: Record<string, keyof typeof icons> = { fair: 'shield', close: 'close', info: 'info' };
const ic = (k: string, cls = 'ic') => `<span class="${cls}">${icons[ICON[k] ?? (k as keyof typeof icons)] ?? ''}</span>`;
const embedded = window.parent !== window;
document.documentElement.classList.toggle('embedded', embedded);
chainScroll();
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.coinflip.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.coinflip.' + k, v); } catch { /* private mode */ }
  },
};

/** the RTP the casino set for Coin Flip (99% unless lower): every multiplier and the smallest choice follow it */
let RTP = 0.99;
const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  serverBalance: 0,
  /** the win on the flip still landing: shown when it lands */
  pending: 0,
  mode: (store.get('mode', 'classic') === 'target' ? 'target' : 'classic') as Mode,
  side: (store.get('side', 'heads') === 'tails' ? 'tails' : 'heads') as CoinSide,
  coins: Math.min(COIN_MAX, Math.max(1, Number(store.get('coins', '5')) || 5)),
  atLeast: Math.max(1, Number(store.get('atLeast', '3')) || 3),
  tab: 'manual' as 'manual' | 'auto',
  advanced: store.get('advanced', '0') === '1',
  busy: false,
  flips: [] as Flip[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  auto: { running: false, remaining: 0, infinite: false, base: 0, current: 0, profit: 0, last: 0, onWin: { mode: 'reset', pct: 0 } as Adjust, onLoss: { mode: 'reset', pct: 0 } as Adjust, stopProfit: 0, stopLoss: 0 },
};
/** how many coins this flip uses, and the least that must land on the side */
const nCoins = () => (st.mode === 'classic' ? 1 : st.coins);
const kMin = () => coinMinK(nCoins(), RTP);
const needK = () => (st.mode === 'classic' ? 1 : Math.min(nCoins(), Math.max(kMin(), st.atLeast)));
const mult = () => coinMultiplier(nCoins(), needK(), RTP);
const chance = () => coinChance(nCoins(), needK());
const sideName = (s: CoinSide, n = 2) => (s === 'heads' ? (n === 1 ? 'head' : 'heads') : n === 1 ? 'tail' : 'tails');
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (micros: number) => `${micros >= 0 ? '+' : '−'}$${money(Math.abs(micros))}`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
const fmtX = (x: number) => `${x >= 1000 ? Math.floor(x).toLocaleString('en-US') : x.toFixed(x >= 100 ? 2 : 4).replace(/0+$/, '').replace(/\.$/, '')}×`;
const fmtPct = (c: number) => {
  const p = c * 100;
  return `${p >= 1 ? p.toFixed(2) : p >= 0.001 ? p.toFixed(4) : p.toPrecision(3)}%`;
};
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ markup
function render() {
  $('#app').innerHTML = `
  <div class="cr">
    <aside class="panel">
      <div class="grp g-tab">
        <div class="seg" role="tablist">
          <button class="on" data-tab="manual" role="tab">Manual</button>
          <button data-tab="auto" role="tab">Auto</button>
        </div>
      </div>
      <div class="grp g-bet">
        <label class="fl"><span>Bet Amount</span></label>
        <div class="field bet">
          <span class="cur" data-cur></span>
          <input data-bet inputmode="decimal" value="${store.get('bet', '1.00')}" aria-label="Bet amount">
          <button data-half aria-label="Halve bet">½</button><button data-double aria-label="Double bet">2×</button>
        </div>
        <div class="payout"><b data-payout>$0.00</b><span>Payout on win</span></div>
      </div>
      <div class="grp g-mode">
        <label class="fl"><span>Game</span></label>
        <div class="seg mode" role="radiogroup" aria-label="Game">
          <button type="button" role="radio" data-mode="classic">Classic</button>
          <button type="button" role="radio" data-mode="target">Target</button>
        </div>
      </div>
      <div class="grp g-side">
        <label class="fl"><span>Pick a side</span><span class="muted kbd">Q switches</span></label>
        <div class="sides" role="radiogroup" aria-label="Side">
          <button type="button" role="radio" class="side h" data-side="heads"><span class="mini"><img src="./art/heads.webp" alt=""></span><b>Heads</b></button>
          <button type="button" role="radio" class="side t" data-side="tails"><span class="mini"><img src="./art/tails.webp" alt=""></span><b>Tails</b></button>
        </div>
      </div>
      <div class="target-only">
        <label class="fl"><span>Coins</span><span class="muted">1 to ${COIN_MAX}</span></label>
        <div class="field rows"><output data-n></output><input type="range" min="1" max="${COIN_MAX}" step="1" data-coins aria-label="Number of coins"></div>
        <label class="fl"><span>At least</span><span class="muted" data-k-hint></span></label>
        <div class="field step">
          <button type="button" data-k-dn aria-label="Fewer">${ic('minus')}</button>
          <span class="kread"><output data-k></output><small data-k-of></small></span>
          <button type="button" data-k-up aria-label="More">${ic('plus')}</button>
        </div>
      </div>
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
      <div class="recent" data-hist aria-label="Last flips"></div>
      <div class="toast" data-toast hidden></div>
      <div class="cashcard" data-card hidden><small>Win</small><b data-card-amt></b><span data-card-x></span></div>
      <div class="float" data-float hidden></div>
      <div class="board">
        <div class="arena" data-arena><div class="coins" data-coinbox></div></div>
        <div class="tally" data-tally aria-live="polite">
          <div class="tl-bar" data-pips></div>
          <div class="tl-read"><b data-tl-n>0</b><span data-tl-t></span></div>
        </div>
        <div class="nums">
          <label class="num"><small>Multiplier</small><span class="field ro"><output data-mult></output></span></label>
          <label class="num"><small>Win Chance</small><span class="field ro"><output data-chance></output></span></label>
        </div>
      </div>
      <canvas class="fx" data-fx aria-hidden="true"></canvas>
      <div class="foot">
        <button class="net" data-fair-open><i></i>Provably fair</button>
        <span class="grow"></span>
        <span class="muted" data-nonce></span>
      </div>
    </main>
  </div>
  <div class="modal" data-modal hidden><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-modal-x aria-label="Close">${ic('close')}</button><div data-modal-body></div></div></div>`;
}

function adjustField(k: 'win' | 'loss', label: string) {
  return `<label class="fl"><span>${label}</span></label>
  <div class="field adj" data-adj="${k}">
    <button class="on" data-mode-adj="reset">Reset</button><button data-mode-adj="inc">Increase by</button>
    <input data-pct inputmode="decimal" value="0" aria-label="${label} percent" disabled><span class="suffix">%</span>
  </div>`;
}

// ------------------------------------------------------------------ the coins on the table
let coins: Coin[] = [];
/** the coins the table shows: one big coin for Classic, the chosen number for Target, sized to fit */
function layout(animate = true) {
  const n = nCoins();
  const box = $('[data-coinbox]');
  const arena = $('[data-arena]');
  const w = arena.clientWidth, h = arena.clientHeight;
  const phone = innerWidth < 768;
  const { cols, size } = fit(n, Math.max(120, w), Math.max(120, h), n === 1 ? (phone ? 210 : 300) : phone ? 120 : 176);
  while (coins.length > n) coins.pop()!.dispose();
  while (coins.length < n) {
    const c = new Coin(st.side, size);
    if (animate && !reduceMotion()) {
      c.el.classList.add('pop');
      c.el.style.setProperty('--d', `${(coins.length % 10) * 22}ms`);
      setTimeout(() => c.el.classList.remove('pop'), 700);
    }
    coins.push(c);
    box.appendChild(c.el);
  }
  box.style.setProperty('--cols', String(cols));
  box.style.setProperty('--cs', `${size}px`);
  box.classList.toggle('one', n === 1);
  for (const c of coins) c.resize(size);
}
/** every coin shows the picked side again (after a pick, or a change of coins) */
function showPick() {
  coins.forEach((c, i) => {
    c.clearMark();
    setTimeout(() => void c.turnTo(st.side), i * 24);
  });
  tallyIdle();
}

// ------------------------------------------------------------------ the tally under the coins (Target)
let tallyState = { hits: 0, landed: 0, done: false, missed: false };
function drawPips(n: number, k: number) {
  const bar = $('[data-pips]');
  bar.style.setProperty('--n', String(n));
  bar.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'need' : 'extra'}${i === k - 1 ? ' goal' : ''}"></i>`).join('');
}
function tallyIdle() {
  const n = nCoins(), k = needK();
  tallyState = { hits: 0, landed: 0, done: false, missed: false };
  const t = $('[data-tally]');
  t.className = `tally ${st.side === 'tails' ? 'is-t' : 'is-h'}`;
  t.hidden = st.mode === 'classic';
  drawPips(n, k);
  $('[data-tl-n]').textContent = String(k);
  $('[data-tl-t]').textContent = `of ${n} must land ${sideName(st.side)}`;
}
function tallyStart() {
  tallyState = { hits: 0, landed: 0, done: false, missed: false };
  const t = $('[data-tally]');
  t.classList.remove('won', 'lost');
  t.classList.add('live');
  t.querySelectorAll('i').forEach((p) => p.classList.remove('on', 'pop'));
  $('[data-tl-n]').textContent = '0';
  $('[data-tl-t]').textContent = `of ${needK()} ${sideName(st.side)}`;
}
function tallyLand(hit: boolean, n: number, k: number) {
  const s = tallyState;
  s.landed++;
  const read = $('[data-tl-n]');
  if (hit) {
    s.hits++;
    const pip = $('[data-pips]').children[s.hits - 1] as HTMLElement | undefined;
    pip?.classList.add('on', 'pop');
    read.textContent = String(s.hits);
    read.classList.remove('bump');
    void read.offsetWidth;
    read.classList.add('bump');
    // each hit rings a step higher: the tally climbs towards the target
    audio.play('tink', { gain: 0.32, rate: 0.9 + Math.min(1.2, s.hits * 0.07) });
    if (s.hits === k) {
      $('[data-tally]').classList.add('won');
      $('[data-tl-t]').textContent = n > k ? `Target hit · ${n - s.landed} still landing` : 'Target hit';
      if (n > 1) audio.play('target', { gain: 0.45 });
    }
  }
  if (!s.missed && s.hits < k && s.hits + (n - s.landed) < k) {
    s.missed = true;
    $('[data-tally]').classList.add('lost');
    $('[data-tl-t]').textContent = `of ${k} · can't reach it now`;
  }
  if (s.landed === n) {
    $('[data-tally]').classList.remove('live');
    $('[data-tl-t]').textContent = s.hits >= k ? `${sideName(st.side)} of ${n} · target ${k}` : `${sideName(st.side, s.hits)} of ${n} · needed ${k}`;
  }
}

// ------------------------------------------------------------------ inputs
const betMicros = () => Math.round(Math.max(0, parseFloat($<HTMLInputElement>('[data-bet]').value) || 0) * MICRO);
const locked = () => st.auto.running || st.busy;

// free bets (booster packs, offers)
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
function setMode(m: Mode) {
  if (locked() || m === st.mode) return;
  st.mode = m;
  store.set('mode', m);
  audio.play('chip_1', { gain: 0.35, rate: 1.1 });
  $('.panel').classList.toggle('is-target', m === 'target');
  layout();
  showPick();
  sync();
}
function setSide(s: CoinSide) {
  if (locked() || s === st.side) return;
  st.side = s;
  store.set('side', s);
  sfx.bet(s === 'heads');
  const b = $(`[data-side="${s}"] .mini`);
  b.classList.remove('spin');
  void b.offsetWidth;
  b.classList.add('spin');
  showPick();
  sync();
}
function setCoins(n: number) {
  n = Math.min(COIN_MAX, Math.max(1, Math.round(n)));
  if (locked() || n === st.coins) return;
  // the least keeps its share of the coins (3 of 5 becomes 6 of 10), inside what the new count offers
  const share = needK() / nCoins();
  st.coins = n;
  store.set('coins', String(n));
  st.atLeast = Math.min(n, Math.max(coinMinK(n, RTP), Math.round(share * n)));
  store.set('atLeast', String(st.atLeast));
  audio.play('tick_1', { rate: 1 + n * 0.02, gain: 0.12 });
  layout();
  tallyIdle();
  sync();
}
function setK(k: number) {
  const n = nCoins();
  k = Math.min(n, Math.max(kMin(), Math.round(k)));
  if (locked() || k === needK()) return;
  st.atLeast = k;
  store.set('atLeast', String(k));
  audio.play('tick_1', { rate: 0.9 + k * 0.03, gain: 0.14 });
  tallyIdle();
  sync();
}

// ------------------------------------------------------------------ flipping
async function play(bet: number) {
  if (st.busy) return false;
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
  const side = st.side, n = nCoins(), k = needK(), clientSeed = st.clientSeed;
  const quick = st.auto.running;
  // the coins gather themselves while the flip is on its way
  coins.forEach((c) => {
    c.clearMark();
    c.crouch(true);
  });
  if (!quick) audio.play('chip_1', { gain: 0.45, rate: 0.95 + Math.random() * 0.1 });
  try {
    const r = await call<BetRes>('coinflipBet', { bet, side, coins: n, atLeast: k, ...(free ? { freeRoundId: free.id } : {}) });
    st.nonce = r.nonce;
    st.serverSeedHash = r.serverSeedHash;
    st.serverBalance = r.balance;
    if (free) {
      fb!.won(r.win);
      fb!.played();
    }
    st.pending = r.win;
    showBalance();
    await toss(r.faces, side, k, quick);
    st.pending = 0;
    showBalance();
    result(r.win, bet, r.x, quick);
    st.flips.unshift({ nonce: r.nonce, bet, side, n, k, faces: r.faces, hits: r.hits, x: r.x, win: r.win, serverSeedHash: r.serverSeedHash, clientSeed });
    st.flips.length = Math.min(st.flips.length, 200);
    renderHistory();
    st.busy = false;
    if (st.auto.running) afterAuto(bet, r.win);
    sync();
    return true;
  } catch (e) {
    coins.forEach((c) => c.crouch(false));
    st.busy = false;
    toast(msg(e), 'err');
    stopAuto();
    sync();
    return false;
  }
}

/**
 * The toss: every coin goes up, left to right a beat apart, and comes down on what the seeds gave it. Each landing
 * clinks; a coin on your side rings gold and climbs the tally, the rest dim. Many coins land as a rolling clatter.
 */
function toss(faces: string, side: CoinSide, k: number, quick: boolean) {
  const n = faces.length;
  if (n > 1) tallyStart();
  const gap = n === 1 ? 0 : quick ? Math.min(26, 360 / n) : Math.min(80, 1100 / n);
  const air = quick ? 440 : n === 1 ? 980 : 760;
  const settle = quick ? 200 : n === 1 ? 520 : 400;
  audio.play('toss', { gain: quick ? 0.45 : 1, rate: 0.97 + Math.random() * 0.06 });
  // a second and third flick for a big handful, so the sound fills out like the table does
  if (n >= 6 && !quick) for (const at of [0.33, 0.66]) setTimeout(() => audio.play('toss', { gain: 0.6, rate: 1.04 + Math.random() * 0.1 }), gap * n * at);
  return Promise.all(coins.map((c, i) => {
    c.crouch(false);
    const face: Face = faces[i] === 'H' ? 'heads' : 'tails';
    return c.flip(face, {
      delay: i * gap, air, settle, turns: quick ? 2 : n === 1 ? 5 : 4, lift: c.size * (n === 1 ? 1.2 : 1.1),
      onLand: () => {
        const hit = face === side;
        // each coin lands with Blackjack's card flip (quieter when many drop)
        audio.play('flip', { gain: quick ? 0.25 : n > 1 ? Math.max(0.3, 0.7 - n * 0.02) : 0.8, rate: 0.92 + Math.random() * 0.08 });
        c.mark(hit);
        if (n > 1) tallyLand(hit, n, k);
      },
    });
  })).then(() => undefined);
}

/** what the landing means: the stage breathes gold or red, wins float their payout, big wins get the card and coins */
function result(win: number, bet: number, x: number, quick: boolean) {
  const stage = $('.stage');
  stage.style.setProperty('--hc', win > 0 ? 'rgba(255,196,61,1)' : 'rgba(255,90,95,1)');
  stage.classList.remove('flash');
  void stage.offsetWidth;
  stage.classList.add('flash');
  if (win > 0) {
    // the win every game plays
    audio.play('win', { gain: quick ? 0.3 : 0.6 });
    // the payout, as Payout on win shows it (and as Plinko and Wheel show a win), not just the profit
    if (!quick) floatProfit(win);
    if (x >= 10 && !quick) winCard(win, x);
    if (!quick && !reduceMotion()) {
      const s = stage.getBoundingClientRect(), a = $('[data-arena]').getBoundingClientRect();
      if (x >= 50) fx.shower(Math.min(110, 40 + Math.round(Math.log10(x) * 22)));
      else if (x >= 5) fx.burst(a.left - s.left + a.width / 2, a.top - s.top + a.height / 2, 22, 1.25, 20);
    }
  } else audio.play('bet_down', { gain: quick ? 0.15 : 0.5 }); // a loss: the coin-down sound
}
let floatT = 0;
function floatProfit(profit: number) {
  const f = $('[data-float]');
  // it rises from just above the coins, never across a face
  const box = $('[data-coinbox]').getBoundingClientRect(), stage = $('.stage').getBoundingClientRect();
  f.style.top = `${Math.max(70, box.top - stage.top - 6)}px`;
  f.textContent = signed(profit);
  f.hidden = false;
  f.classList.remove('go');
  void f.offsetWidth;
  f.classList.add('go');
  clearTimeout(floatT);
  floatT = window.setTimeout(() => (f.hidden = true), 1400);
}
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
  }, 1900);
}

// ------------------------------------------------------------------ coin particles (bursts and the big-win shower)
const fx = (() => {
  type P = { x: number; y: number; vx: number; vy: number; r: number; ph: number; vph: number; rot: number; vrot: number; life: number; max: number };
  const imgs = ['heads', 'tails'].map((s) => Object.assign(new Image(), { src: `./art/${s}.webp` }));
  let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D, raf = 0, last = 0;
  const parts: P[] = [];
  const size = () => {
    const s = $('.stage');
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = s.clientWidth * dpr;
    cv.height = s.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const step = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const H = cv.height;
    ctx.clearRect(0, 0, cv.width, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]!;
      p.life += dt;
      p.vy += 1500 * dt;
      p.vx *= 1 - 0.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.ph += p.vph * dt;
      p.rot += p.vrot * dt;
      if (p.life > p.max || p.y > H) {
        parts.splice(i, 1);
        continue;
      }
      const c = Math.cos(p.ph);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (p.max - p.life) * 3);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      // spinning end over end like the real ones: squashed by the turn, darker edge-on
      ctx.scale(1, Math.max(0.08, Math.abs(c)));
      const img = imgs[c >= 0 ? 0 : 1]!;
      if (img.complete) ctx.drawImage(img, -p.r, -p.r, p.r * 2, p.r * 2);
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(step) : 0;
    if (!raf) ctx.clearRect(0, 0, cv.width, H);
  };
  const go = () => {
    if (!raf) {
      size();
      last = performance.now();
      raf = requestAnimationFrame(step);
    }
  };
  return {
    init() {
      cv = $<HTMLCanvasElement>('[data-fx]');
      ctx = cv.getContext('2d')!;
    },
    burst(x: number, y: number, count: number, power: number, r: number) {
      if (reduceMotion()) return;
      for (let i = 0; i < count; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = (380 + Math.random() * 520) * power;
        parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: r * (0.7 + Math.random() * 0.6), ph: Math.random() * 6, vph: 10 + Math.random() * 14, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 6, life: 0, max: 1.1 + Math.random() * 0.5 });
      }
      go();
    },
    shower(count: number) {
      if (reduceMotion()) return;
      const w = $('.stage').clientWidth;
      for (let i = 0; i < count; i++) {
        parts.push({ x: Math.random() * w, y: -40 - Math.random() * 260, vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 200, r: 12 + Math.random() * 16, ph: Math.random() * 6, vph: 8 + Math.random() * 12, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 4, life: 0, max: 2.6 + Math.random() * 0.8 });
      }
      go();
    },
    resize: () => cv && raf && size(),
  };
})();

// ------------------------------------------------------------------ autobet
function readAdjust(k: 'win' | 'loss'): Adjust {
  const el = $(`[data-adj="${k}"]`);
  const mode = $('button.on', el).dataset.modeAdj as Adjust['mode'];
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
    onWin: adv ? readAdjust('win') : { mode: 'reset', pct: 0 }, onLoss: adv ? readAdjust('loss') : { mode: 'reset', pct: 0 },
    stopProfit: adv ? Math.round((parseFloat($<HTMLInputElement>('[data-stop-profit]').value) || 0) * MICRO) : 0,
    stopLoss: adv ? Math.round((parseFloat($<HTMLInputElement>('[data-stop-loss]').value) || 0) * MICRO) : 0,
  });
  showProfits();
  void play(st.auto.current);
  sync();
}
function stopAuto(reason?: string) {
  if (!st.auto.running) return;
  st.auto.running = false;
  if (reason) toast(reason, 'info');
  sync();
}
function afterAuto(bet: number, win: number) {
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
    if (st.auto.running) void play(st.auto.current);
  }, 260);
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

// ------------------------------------------------------------------ main button and the read-outs
function mainAction() {
  if (st.tab === 'auto') return st.auto.running ? stopAuto() : startAuto();
  const bet = betMicros();
  store.set('bet', (bet / MICRO).toFixed(2));
  void play(bet);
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
    small = 'Flipping…';
    cls = 'locked';
  }
  if (t.textContent !== label) t.textContent = label;
  if (sub.textContent !== small) sub.textContent = small;
  btn.className = `act ${cls}`;
  btn.disabled = cls === 'locked';
  const auto = st.auto.running, busy = locked();
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.panel input, .panel .field button, .seg:not(.mode) button').forEach((el) => {
    if (el.closest('.adj') && el.matches('[data-pct]')) el.disabled = auto || $('button.on', el.closest('.adj')!).dataset.modeAdj === 'reset';
    else if (el.closest('.target-only')) return;
    else el.disabled = auto || (!!freeNow() && !!el.closest('.field.bet'));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-mode], [data-side], [data-coins], [data-k-dn], [data-k-up]').forEach((el) => (el.disabled = busy));
  const n = nCoins(), k = needK();
  if (!busy) {
    ($('[data-k-dn]') as HTMLButtonElement).disabled = k <= kMin();
    ($('[data-k-up]') as HTMLButtonElement).disabled = k >= n;
  }
  document.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === st.mode);
    b.setAttribute('aria-checked', String(b.dataset.mode === st.mode));
  });
  document.querySelectorAll<HTMLElement>('[data-side]').forEach((b) => {
    b.classList.toggle('on', b.dataset.side === st.side);
    b.setAttribute('aria-checked', String(b.dataset.side === st.side));
  });
  $('.panel').classList.toggle('is-target', st.mode === 'target');
  const range = $<HTMLInputElement>('[data-coins]');
  if (range.value !== String(st.coins)) range.value = String(st.coins);
  range.style.setProperty('--p', `${((st.coins - 1) / (COIN_MAX - 1)) * 100}%`);
  $('[data-n]').textContent = String(st.coins);
  $('[data-k]').textContent = String(k);
  $('[data-k-of]').textContent = `of ${n} ${sideName(st.side)}`;
  $('[data-k-hint]').textContent = kMin() > 1 ? `${kMin()} to ${n}` : `1 to ${n}`;
  $('[data-mult]').textContent = fmtX(mult());
  $('[data-chance]').textContent = fmtPct(chance());
  $('[data-payout]').textContent = `$${money(Math.floor(betMicros() * mult()))}`;
  $('[data-nonce]').textContent = st.nonce ? `Flip ${st.nonce}` : '';
  $('[data-hint]').textContent = st.mode === 'classic' ? `One coin: land on ${st.side} to win ${fmtX(mult())}` : `${n} coins: at least ${k} on ${st.side} wins ${fmtX(mult())}`;
}

function showBalance() {
  const b = st.serverBalance - st.pending;
  $('[data-balance]').textContent = `$${money(b)}`;
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists
function renderHistory() {
  $('[data-hist]').innerHTML = st.flips.slice(0, 6).map((f, i) => {
    const won = f.win > 0, cls = `chip ${won ? 'w' : 'l'}${i === 0 ? ' new' : ''}`;
    const title = `Flip ${f.nonce}: ${f.n === 1 ? (f.faces === 'H' ? 'heads' : 'tails') : `${f.hits} of ${f.n} ${f.side}`}`;
    return f.n === 1
      ? `<span class="${cls} c1" title="${title}"><img src="./art/${f.faces === 'H' ? 'heads' : 'tails'}.webp" alt=""></span>`
      : `<span class="${cls}" title="${title}">${f.hits}/${f.n}</span>`;
  }).join('');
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
const facesRow = (f: string) => `<span class="fr">${[...f].map((c) => `<i class="${c === 'H' ? 'h' : 't'}">${c}</i>`).join('')}</span>`;
function fairness(extra = '') {
  openModal(`<h2>${ic('fair')} Fairness</h2>
    <p class="lead">Every flip comes from your seeds: <code>HMAC-SHA256(server seed, client seed:nonce)</code>, first 32 bits → <code>n</code>. Coin 1 is the top bit, coin 2 the next, and so on: a 1 is heads, a 0 tails, so every coin is an even 50/50. The server seed is fixed before you bet; you see its hash now and the seed itself when you rotate.</p>
    <label class="fl"><span>Active client seed</span></label>
    <div class="field"><input data-cs value="${st.clientSeed}" aria-label="Client seed"><button class="txt" data-cs-save>Change</button></div>
    <label class="fl"><span>Active server seed (hashed)</span></label>
    <div class="field ro mono"><output>${st.serverSeedHash}</output></div>
    <label class="fl"><span>Next flip nonce</span></label>
    <div class="field ro"><output>${st.nonce + 1}</output></div>
    <button class="act ghost wide" data-rotate><b>Rotate seed pair</b><small>Reveals this server seed so you can check every flip made with it</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any flip</h3>
    <div class="two"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"></div>
    <div class="two"><input data-v-n placeholder="Nonce" inputmode="numeric"><input data-v-c placeholder="Coins (1–20)" inputmode="numeric"></div>
    <button class="act wide" data-v-go><b>Calculate</b></button>
    <p class="calc" data-v-res></p>`);
}
async function rotate() {
  if (st.busy) return toast('Rotate once the coins land', 'err');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.flips.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const v = coinFacesText(coinFaces(await coinflipInt(seed, d.clientSeed, d.nonce), d.n));
      return { d, v, ok: v === d.faces };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
      <b>${ok ? 'Verified' : 'Mismatch'}: ${hashOk ? 'the revealed seed matches its hash' : 'the seed does not match its hash'}${rows.length ? ` and all ${rows.length} flips re-computed here match` : ''}.</b>
      <div class="field ro mono"><output>${seed}</output></div>
      ${rows.length ? `<table><thead><tr><th>Nonce</th><th>Shown</th><th>Re-computed</th></tr></thead><tbody>${rows.slice(0, 12).map((q) => `<tr><td>${q.d.nonce}</td><td>${facesRow(q.d.faces)}</td><td class="${q.ok ? 'g' : 'r'}">${facesRow(q.v)} ${q.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>`);
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e), 'err');
  }
}
function rules() {
  const pc = Math.round(RTP * 100);
  const ex: [number, number][] = [[1, 1], [2, 2], [5, 3], [5, 5], [10, 8], [10, 10], [15, 12], [20, 20]];
  const rows = ex.filter(([n, k]) => k >= coinMinK(n, RTP)).map(([n, k]) => `<tr><td>${n === 1 ? 'Classic: 1 coin' : `${k} of ${n}`}</td><td>${fmtPct(coinChance(n, k))}</td><td>${fmtX(coinMultiplier(n, k, RTP))}</td></tr>`).join('');
  openModal(`<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Pick <b>heads</b> (the gold coin) or <b>tails</b> (the silver one).</li><li><b>Classic</b> flips one coin. <b>Target</b> flips up to ${COIN_MAX}: choose how many, and the least that must land on your side.</li><li>Hit <b>Bet</b>. Land enough on your side and you win your bet × the multiplier.</li></ol>
    <div class="facts"><span><b>${pc}%</b>RTP</span><span><b>${fmtX(coinMultiplier(COIN_MAX, COIN_MAX, RTP))}</b>Max</span><span><b>${COIN_MAX}</b>Coins</span><span><b>${fmtX(coinMultiplier(1, 1, RTP))}</b>Classic</span></div>
    <table><thead><tr><th>Choice</th><th>Win chance</th><th>Pays</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted small">Multiplier = ${pc}% ÷ win chance, so every choice returns ${pc}%. A choice that would pay under 1.01× isn't offered, so with more coins the least you can ask for goes up. Shortcuts: Space bets, A halves and S doubles the bet, Q switches sides.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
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
    const m = t.closest<HTMLElement>('[data-mode]');
    if (m) return setMode(m.dataset.mode as Mode);
    const sd = t.closest<HTMLElement>('[data-side]');
    if (sd) return setSide(sd.dataset.side as CoinSide);
    if (t.closest('[data-k-dn]')) return setK(needK() - 1);
    if (t.closest('[data-k-up]')) return setK(needK() + 1);
    const adj = t.closest<HTMLElement>('.adj [data-mode-adj]');
    if (adj) {
      adj.parentElement!.querySelectorAll('[data-mode-adj]').forEach((b) => b.classList.toggle('on', b === adj));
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
      return toast('Client seed changed: it applies from the next flip', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim();
      const n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10), c = Math.min(COIN_MAX, Math.max(1, parseInt($<HTMLInputElement>('[data-v-c]').value, 10) || 1));
      if (!(ss && cs && n >= 0)) {
        $('[data-v-res]').textContent = 'Fill in seeds and nonce';
        return;
      }
      $('[data-v-res]').innerHTML = `Coins ${facesRow(coinFacesText(coinFaces(await coinflipInt(ss, cs, n), c)))}`;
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
    if (t.matches('[data-coins]')) return setCoins(Number(t.value));
    sync();
  });
  $('[data-bet]').addEventListener('blur', () => setBet(betMicros()));
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input:not([type=range]), select')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) mainAction();
    }
    if (e.key === 'a' && !st.auto.running) sfx.bet(false), setBet(Math.round(betMicros() / 2));
    if (e.key === 's' && !st.auto.running) sfx.bet(true), setBet(Math.min(st.serverBalance - st.pending, betMicros() * 2));
    if (e.key === 'q') setSide(st.side === 'heads' ? 'tails' : 'heads');
    if (e.key === 'Escape') $('[data-modal]').hidden = true;
  });
  let rt = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(rt);
    rt = requestAnimationFrame(() => {
      layout(false);
      fx.resize();
    });
  });
}

// ------------------------------------------------------------------ start
async function start() {
  render();
  wire();
  fx.init();
  const q = new URLSearchParams(location.search);
  st.client = await connect('../../');
  let session = q.get('session');
  if (!session) {
    let guest = store.get('guest', '');
    if (!guest) store.set('guest', (guest = 'guest-' + Math.random().toString(36).slice(2, 8)));
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'coinflip', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ freeRounds?: FreeRound[]; balance: number; maxWinAmount?: number; originalRtp?: number; realRtp?: number; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  RTP = a.originalRtp ?? 0.99;
  if (a.realRtp !== undefined) demoRtpNote(RTP, a.realRtp);
  st.atLeast = Math.min(st.coins, Math.max(coinMinK(st.coins, RTP), st.atLeast));
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  document.querySelectorAll('[data-cur]').forEach((el) => (el.textContent = '$'));
  $('[data-fun-tag]').hidden = !st.fun;
  st.serverBalance = a.balance;
  if (!st.fun) {
    const field = $('[data-bet]').closest('.field')!;
    fb = freeBets({ host: field.parentElement!, before: field.previousElementSibling, money: (m) => `$${money(m)}`, onChange: freeChanged });
    fb.set(a.freeRounds ?? []);
  }
  showBalance();
  speaker($('[data-speaker]'), audio);
  sync();
  layout(false);
  tallyIdle();
  setInterval(sync, 400);

  (window as unknown as { __coinflip: unknown }).__coinflip = { st, coins };
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
  // the coins arrive: each drops onto the table showing your side
  if (!reduceMotion()) coins.forEach((c, i) => {
    c.el.classList.add('pop');
    c.el.style.setProperty('--d', `${120 + i * 30}ms`);
    setTimeout(() => c.el.classList.remove('pop'), 900 + i * 30);
  });
}

void start().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

// tell the lobby a round is still on screen, so My Bets waits for it to finish playing out
setInterval(() => document.documentElement.toggleAttribute('data-busy', st.busy), 150);
