import '@fontsource-variable/outfit';
import './style.css';
import { gsap } from 'gsap';
import {
  BJ_RTP, PP_LABEL, PP_PAYS, PP_RTP, T21_LABEL, T21_PAYS, T21_RTP, basicStrategy, bjReplay, bjShoe, cardName, shoeTicket,
  type BjAction, type BjPublic, type PairKind, type T21Kind,
} from '../../../packages/platform/src/blackjack.js';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { balanceTarget } from '../../../packages/shell/src/balanceTarget.js';
import { GameAudio } from '../../../packages/shell/src/gameAudio.js';
import { freeBets, type FreeBets, type FreeRound } from '../../../packages/shell/src/freeBets.js';
import { CHIPS, cardEl, chipHtml, chipsFor, setFace, suitSvg } from './cards.js';
import { Table } from './table.js';

// ------------------------------------------------------------------ types and state
type View = BjPublic & { roundId: string; nonce: number; serverSeedHash: string; clientSeed: string; status: 'open' | 'done' | 'none'; balance?: number; log?: string[] };
type Done = { at: number; nonce: number; bet: number; pp: number; t21: number; staked: number; returned: number; actions: BjAction[]; serverSeedHash: string; clientSeed: string; player: number[][]; dealer: number[]; result: string };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];
const ic = (k: keyof typeof icons, cls = 'ic') => `<span class="${cls}">${icons[k] ?? ''}</span>`;
const embedded = window.parent !== window;
// played inside the casino, the casino's own bar has the way out: don't show a second one
document.documentElement.classList.toggle('embedded', embedded);
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem('sm.blackjack.' + k) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem('sm.blackjack.' + k, v); } catch { /* private mode */ }
  },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  balance: 0,
  /** table limits (USD-equivalent micros from the operator) */
  minBet: 0,
  maxBet: Infinity,
  view: null as View | null,
  busy: false,
  done: [] as Done[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  hint: store.get('hint', '0') === '1',
  fast: store.get('fast', '0') === '1',
};
let table: Table;
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sym = () => (['USDT', 'USD', 'USDC'].includes(st.currency) ? '$' : '');
const fmt = (micros: number) => `${sym()}${money(micros)}`;
/** chips on the felt are counted in the session currency */
const units = (micros: number) => micros / MICRO;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
const open = () => st.view?.status === 'open';

// ------------------------------------------------------------------ markup
const ACTIONS: { a: BjAction; label: string; key: string; icon: string }[] = [
  { a: 'hit', label: 'Hit', key: 'H', icon: '<svg viewBox="0 0 24 24"><defs><mask id="bjh-gap"><rect width="24" height="24" fill="#fff"/><circle cx="17.6" cy="17.6" r="6.4" fill="#000"/></mask><mask id="bjh-plus"><rect width="24" height="24" fill="#fff"/><path d="M17.6 15.2v4.8M15.2 17.6h4.8" stroke="#000" stroke-width="1.9" stroke-linecap="round"/></mask></defs><g mask="url(#bjh-gap)"><rect x="3" y="6.5" width="9.5" height="13.5" rx="2" transform="rotate(-12 7.75 13.25)" opacity=".45"/><rect x="8.5" y="3" width="10" height="14" rx="2" transform="rotate(7 13.5 10)" fill="currentColor" fill-opacity=".22"/></g><circle cx="17.6" cy="17.6" r="4.6" fill="currentColor" stroke="none" mask="url(#bjh-plus)"/></svg>' },
  { a: 'stand', label: 'Stand', key: 'S', icon: '<svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V12M14 11.5V6a1.5 1.5 0 013 0v8.5c0 3.6-2.6 6.5-6 6.5-2.4 0-4-1.2-5.2-3.2L4.3 15a1.5 1.5 0 012.6-1.5L8 15"/></svg>' },
  { a: 'double', label: 'Double', key: 'D', icon: '<svg viewBox="0 0 24 24"><path d="M4 8l5 8M9 8l-5 8M13 9.5c0-1.6 1.3-2.5 3-2.5s3 1 3 2.6c0 2.6-6 4-6 6.9h6.2"/></svg>' },
  { a: 'split', label: 'Split', key: 'P', icon: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="8" height="12" rx="2" transform="rotate(-8 6.5 11)"/><rect x="13.5" y="5" width="8" height="12" rx="2" transform="rotate(8 17.5 11)"/></svg>' },
];

/** a side bet in the control bar: its circle (adds the chip) and a small amount field */
const sideCol = (k: 'pp' | 't21', name: string) => `
        <div class="sideb ${k}" data-sideb="${k}">
          <small>${name}</small>
          <div class="sb-wrap">
          <button class="sb-spot" data-spot="${k}" aria-label="Add the selected chip to ${name}"><span class="dash"></span><span class="plus">+</span><span class="sb-chips" data-sb-chips="${k}"></span></button>
          <button class="sb-x" data-sx="${k}" aria-label="Remove the ${name} bet">×</button>
          <div class="mini"><button data-sh="${k}" aria-label="Halve ${name}">½</button><input data-sm="${k}" inputmode="decimal" aria-label="${name} bet"><button data-sd="${k}" aria-label="Double ${name}">2×</button></div>
          </div>
          <em class="sb-v" data-sv="${k}"></em>
        </div>`;

function render() {
  $('#app').innerHTML = `
  <div class="bj">
    <div class="game">
      <header class="hd" data-hd></header>
      <main class="stage" data-stage>
        <div class="felt" aria-hidden="true">
          <div class="tabletext" data-tabletext><b>BLACKJACK PAYS 3 TO 2</b><span>Dealer stands on all 17s<i></i>Insurance pays 2 to 1</span></div>
        </div>
        <canvas class="fx back" data-fx-back></canvas>
        <div class="hand" data-cards></div>
        <canvas class="fx front" data-fx-front></canvas>
        <div class="hud" data-hud>
          <div class="recent" data-hist aria-label="Last results"></div>
          <div class="toast" data-toast hidden></div>
          <div class="banner" data-banner hidden><small data-bn-t></small><b data-bn-amt></b></div>
        </div>
      </main>
      <section class="ctl" data-ctl>
        ${sideCol('pp', 'Perfect Pairs')}
        <div class="floatrow" data-float><button class="act clr" data-clear data-clr tabindex="-1" aria-label="Clear bets"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg><b>Clear</b></button><button class="act bet" data-deal><b>Place bet</b><small data-deal-s></small></button></div>
        <div class="mid">
          <div class="moves" data-moves>
            ${ACTIONS.map((x) => `<button class="mv ${x.a}" data-a="${x.a}" title="${x.label} (${x.key})"><span class="mi">${x.icon}</span><b>${x.label}</b></button>`).join('')}
          </div>
          <div class="betrow">
            <div class="rack" data-rack role="group" aria-label="Chips: tap to add to your bet">
              ${CHIPS.map((c, i) => `<button class="rchip" data-chip="${i}" style="--c:${c.c};--d:${c.d};--k:${c.ink}${'e' in c ? ';--e:' + c.e : ''}" aria-label="Add ${c.label}"><span>${c.label}</span></button>`).join('')}
            </div>
            <div class="field bet">
              <span class="cur" data-cur></span><input data-main inputmode="decimal" aria-label="Your bet">
              <button class="nochip" data-half aria-label="Halve the bets">½</button><button class="nochip" data-double aria-label="Double the bets">2×</button>
              <button class="addslot" data-spot="main" aria-label="Add the chip to your bet"><span class="dash"></span><span class="plus">+</span></button>
              <button class="exitchip" data-exitchip aria-label="Done adding chips">×</button>
            </div>
          </div>
        </div>
        ${sideCol('t21', '21+3')}
        <div class="ins" data-ins hidden>
          <h4>${ic('shield')}Take insurance?</h4>
          <p class="cost">Cost <b data-ins-cost></b></p>
          <div class="two"><button class="mv yes" data-a="insurance"><b>Yes</b></button><button class="mv no" data-a="noInsurance"><b>No</b></button></div>
          <p class="note">${ic('info')}The dealer shows an ace. Insurance costs half your bet and pays 2 to 1 if the dealer has blackjack.</p>
        </div>
        <footer class="foot">
          <label class="tg"><input type="checkbox" data-opt="sides"${store.get('sides', '1') === '1' ? ' checked' : ''}><i></i>Side bets</label>
          <label class="tg"><input type="checkbox" data-opt="hint"${st.hint ? ' checked' : ''}><i></i>Best move hint</label>
          <label class="tg"><input type="checkbox" data-opt="fast"${st.fast ? ' checked' : ''}><i></i>Fast deal</label>
          <span class="grow"></span>
          <button class="lnk" data-undo>Undo chip</button><button class="lnk" data-clear>Clear bets</button>
        </footer>
      </section>
      </section>
    </div>
    <section class="mybets" style="display:none" aria-hidden="true">
      <h3>Your bets</h3>
      <table><thead><tr><th>Round</th><th>Bet</th><th>Your hand</th><th>Dealer</th><th>Result</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="6">Your hands this session show here.</td></tr></tbody></table>
    </section>
  </div>
`;
}

// ------------------------------------------------------------------ inputs
type Bets = { main: number; pp: number; t21: number };
/** like Rainbet: every visit starts with an empty felt; bets carry over between hands, not between visits */
const loadBets = (): Bets => ({ main: 0, pp: 0, t21: 0 });
let bets: Bets = loadBets();
const undo: Bets[] = [];
/** chip mode (Rainbet's): a chip is armed; + slots add it to the bet or a side bet until × */
let chipMode = false;
function setChipMode(on: boolean) {
  chipMode = on;
  $('[data-ctl]').classList.toggle('chip-mode', on);
  if (!on) $$('[data-chip]').forEach((b) => b.setAttribute('aria-checked', 'false'));
  else pickChip(chip);
}
let chip = Math.min(CHIPS.length - 1, Math.max(0, parseInt(store.get('chip2', '0'), 10) || 0));
const betMicros = () => bets.main;
const sideMicros = () => ({ pp: bets.pp, t21: bets.t21 });
const betTotal = () => bets.main + bets.pp + bets.t21;
// free bets (Bet Stacks, booster packs): the hand is played at the free bet's value, no side bets, hit or stand
let fb: FreeBets | null = null;
let betsBeforeFree: Bets | null = null;
let freeHand = false;
const freeNow = () => fb?.active() ?? null;
function freeChanged(fr: FreeRound | null) {
  if (fr) {
    if (!betsBeforeFree) betsBeforeFree = { ...bets };
    setBets({ main: fr.bet, pp: 0, t21: 0 }, false);
  } else if (betsBeforeFree) {
    const b = betsBeforeFree;
    betsBeforeFree = null;
    setBets(b, false);
  }
}
function setBets(b: Bets, remember = true) {
  if (remember) undo.push({ ...bets });
  if (undo.length > 50) undo.shift();
  // side bets can be up to the main bet
  b.pp = Math.min(b.pp, b.main);
  b.t21 = Math.min(b.t21, b.main);
  bets = b;
  void preview();
  sync();
}
/** a chip onto a spot on the felt */
// recorded sound: a lounge track under the table; short effects ship packed (sfx/pack.mp3)
const audio = new GameAudio({
  music_base: './sfx/music_base.mp3',
  amb: './sfx/amb.mp3',
}, { sfx: 0.9, music: 0.45, amb: 0.45 });
audio.song('music_base');
/** numbered takes (deal_1, _2 …): pick one of those loaded, so a card never sounds twice the same */
const TAKES: Record<string, number> = { deal: 3, flip: 2, chip: 4 };
const take = (k: string) => {
  const have = Array.from({ length: TAKES[k] ?? 0 }, (_, i) => `${k}_${i + 1}`).filter((n) => audio.has(n));
  return have.length ? have[Math.floor(Math.random() * have.length)]! : k;
};
function tableSfx(k: string) {
  // cards are soft and close: a felt table, not a snap; a touch lower in pitch keeps them warm
  if (k === 'deal') audio.play(take('deal'), { gain: 0.8, rate: 0.9 + Math.random() * 0.08 });
  else if (k === 'flip') audio.play(take('flip'), { gain: 0.7, rate: 0.9 + Math.random() * 0.06 });
  else if (k === 'stack') audio.play('chips_stack');
  else if (k === 'chip') audio.play(take('chip'), { gain: 0.7, rate: 0.95 + Math.random() * 0.1 });
}

function addChip(spot: 'main' | 'pp' | 't21') {
  if (open() || st.busy) return;
  audio.play(take('chip'), { rate: 0.95 + Math.random() * 0.1 });
  const v = Math.round(CHIPS[chip]!.v * MICRO);
  const b = { ...bets };
  if (spot !== 'main' && b.main === 0) return toast('Place your main bet first', 'info');
  if (spot === 'main' && b.main + v > st.maxBet) {
    if (b.main >= st.maxBet) return toast(`Table max is ${fmt(st.maxBet)}`, 'info');
    b.main = st.maxBet;
    toast(`Table max is ${fmt(st.maxBet)}`, 'info');
  } else if (spot !== 'main' && b[spot] + v > b.main) {
    if (b[spot] >= b.main) return toast('Side bets can be up to your main bet', 'info');
    b[spot] = b.main;
  } else b[spot] += v;
  if (b.main + b.pp + b.t21 > st.balance) return toast('Not enough balance', 'err');
  setBets(b);
}
function scaleBets(k: number) {
  if (open() || st.busy) return;
  const r = (m: number) => Math.max(0, Math.round((m * k) / (MICRO / 100)) * (MICRO / 100));
  const b = { main: Math.min(st.maxBet, r(bets.main)), pp: r(bets.pp), t21: r(bets.t21) };
  b.pp = Math.min(b.pp, b.main);
  b.t21 = Math.min(b.t21, b.main);
  if (b.main + b.pp + b.t21 > st.balance) return toast('Not enough balance', 'err');
  setBets(b);
}
function pickChip(i: number) {
  chip = i;
  store.set('chip2', String(i));
  $$('[data-chip]').forEach((b) => {
    const on = Number(b.dataset.chip) === i && chipMode;
    const was = b.getAttribute('aria-checked') === 'true';
    b.setAttribute('aria-checked', String(on));
    if (on && !was) {
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
    }
  });
}
/** the stake chips on the felt between hands (a finished hand is swept off first) */
async function preview() {
  if (open() || st.busy) return;
  if (table.settled) {
    st.busy = true;
    await table.clear();
    st.busy = false;
    hideBanner();
  }
  table.previewBets(betMicros(), sideMicros(), fmt, units);
  sync();
}

// ------------------------------------------------------------------ a hand
let speed = 1;
function applySpeed() {
  speed = st.fast ? 1.8 : 1;
  gsap.globalTimeline.timeScale(speed);
}
const pause = (s: number) => new Promise<void>((r) => gsap.delayedCall(s, r));

async function deal() {
  if (st.busy || open()) return;
  const free = freeNow();
  const bet = free ? free.bet : betMicros();
  const side = free ? { pp: 0, t21: 0 } : sideMicros();
  if (!free) {
    if (!(bet > 0)) return toast('Pick a chip and tap the Bet circle', 'info');
    if (bet < st.minBet) return toast(`Minimum bet is ${fmt(st.minBet)}`, 'info');
    if (bet > st.maxBet) return toast(`Table max is ${fmt(st.maxBet)}`, 'info');
    if (bet + side.pp + side.t21 > st.balance) return toast('Not enough balance', 'err');
  }
  st.busy = true;
  sync();
  try {
    hideBanner();
    await table.clear();
    const v = await call<View>('bjStart', { bet, pp: side.pp, t21: side.t21, ...(free ? { freeRoundId: free.id } : {}) });
    if (free) {
      freeHand = true;
      fb!.played();
    }
    audio.play('chips_stack');
    st.nonce = v.nonce;
    st.serverSeedHash = v.serverSeedHash;
    if (v.balance !== undefined) setBalance(v.balance, v);
    table.setBets([bet], fmt, units, side);
    // the first four: player, dealer, player, dealer face down, a beat apart (each flips as it lands)
    const p = v.hands[0]!.cards;
    const flights = [
      table.deal(0, p[0]!),
      pause(0.3).then(() => table.deal('d', v.dealer[0]!)),
      pause(0.6).then(() => table.deal(0, p[1]!)),
      pause(0.9).then(() => table.deal('d', null, { up: false })),
    ].map((f) => f.then(() => table.totals(v)));
    await Promise.all(flights);
    sideBets(v);
    await settleOrContinue(v);
  } catch (e) {
    toast(msg(e), 'err');
    table.settled = false;
  } finally {
    releaseBalance();
    st.busy = false;
    sync();
  }
}

/** side bets pay on the first cards: show them now */
function sideBets(v: View) {
  const pp = v.side.pp, t21 = v.side.t21;
  if (pp?.kind) table.sideWin('pp', `${PP_LABEL[pp.kind as PairKind]} · ${pp.x}:1`, `+${fmt(pp.win! - pp.bet)}`);
  if (t21?.kind) setTimeout(() => table.sideWin('t21', `${T21_LABEL[t21.kind as T21Kind]} · ${t21.x}:1`, `+${fmt(t21.win! - t21.bet)}`), pp?.kind ? 350 : 0);
}

async function act(a: BjAction) {
  const v0 = st.view;
  if (st.busy || !v0 || v0.status !== 'open' || !v0.actions.includes(a)) return;
  // a soft tap on every decision (hit, stand, double, split, insurance)
  audio.play('ui_tap', { rate: 0.97 + Math.random() * 0.06 });
  st.busy = true;
  sync();
  try {
    const v = await call<View>('bjAct', { action: a });
    if (v.balance !== undefined) setBalance(v.balance, v);
    if (a === 'split') {
      table.setActive(-1);
      await table.split();
      table.setBets(v.hands.map((h) => h.bet), fmt, units);
      // each hand gets its second card
      for (let i = 0; i < v.hands.length; i++) {
        const got = table.hands[i]!.length;
        for (let k = got; k < v.hands[i]!.cards.length; k++) {
          await table.deal(i, v.hands[i]!.cards[k]!);
          table.totals(v);
        }
      }
    } else if (a === 'hit' || a === 'double') {
      const i = v0.active;
      if (a === 'double') table.setBets(v.hands.map((h) => h.bet), fmt, units);
      const h = v.hands[i]!;
      for (let k = table.hands[i]!.length; k < h.cards.length; k++) {
        await table.deal(i, h.cards[k]!, { sideways: a === 'double' });
        table.totals(v);
      }
      if (h.total.total > 21) {
        table.bust(i);
        await pause(0.35);
      }
    }
    await settleOrContinue(v);
  } catch (e) {
    toast(msg(e), 'err');
  } finally {
    releaseBalance();
    st.busy = false;
    sync();
  }
}

/** either the next decision, or the dealer plays out and the hand settles */
async function settleOrContinue(v: View) {
  st.view = v;
  if (v.status === 'open') {
    table.totals(v);
    table.setActive(v.phase === 'player' ? v.active : -1);
    if (v.phase === 'insurance') toast('Dealer shows an ace', 'info');
    return;
  }
  // the dealer's turn: turn the hole card, draw to 17
  table.setActive(-1);
  const d = v.dealer as number[];
  if (table.dealer.length < 2) await table.deal('d', d[1]!);
  else await table.reveal(d[1]!);
  table.totals(v);
  for (let k = table.dealer.length; k < d.length; k++) {
    await pause(0.22);
    await table.deal('d', d[k]!);
    table.totals(v);
  }
  await pause(0.15);
  const best = await table.results(v, fmt, units);
  if (freeHand) {
    freeHand = false;
    fb?.won(v.returned);
    fb?.settle();
  }
  finish(v, best ?? 'lose');
  await payIn();
}

/** winnings fly into the balance: each chip that lands nudges the pill, then the total counts up */
async function payIn() {
  if (heldBalance === null) return;
  const bt = balanceTarget();
  const pill = bt?.el;
  if (pill) {
    let first = true;
    await table.collect(bt!.rect, () => {
      tableSfx('chip');
      if (first) {
        first = false;
        releaseBalance();
      }
      pill.animate([{ scale: '1' }, { scale: '1.07' }, { scale: '1' }], { duration: 240, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    });
  }
  releaseBalance();
}
function releaseBalance() {
  if (heldBalance !== null) setBalance(heldBalance);
}

function finish(v: View, best: string) {
  const net = v.returned - v.staked;
  // a blackjack without its own take plays the win, brighter
  if (best === 'blackjack' && !audio.has('blackjack')) audio.play('win', { rate: 1.12 });
  else audio.play(best === 'blackjack' ? 'blackjack' : net > 0 ? 'win' : net === 0 && v.returned > 0 ? 'push' : 'lose');
  if (best === 'blackjack') banner('Blackjack', v.returned, 'bj');
  else if (net > 0) banner('You win', v.returned, 'win');
  else if (net === 0 && v.returned > 0) banner('Push', v.returned, 'push');
  st.done.unshift({
    at: Date.now(),
    nonce: v.nonce, bet: v.bet, pp: v.side.pp?.bet ?? 0, t21: v.side.t21?.bet ?? 0, staked: v.staked, returned: v.returned, actions: [],
    serverSeedHash: v.serverSeedHash, clientSeed: v.clientSeed, player: v.hands.map((h) => h.cards), dealer: v.dealer as number[], result: best,
  });
  st.done.length = Math.min(st.done.length, 200);
  renderHistory();
  renderBets();
}

// ------------------------------------------------------------------ the control bar
const lockBets = () => open() || st.busy;
function sync() {
  const v = st.view;
  const live = open();
  const insurance = live && v!.phase === 'insurance';
  const playing = live && v!.phase === 'player';

  $('[data-ins]').hidden = !insurance;
  const dealBtn = $<HTMLButtonElement>('[data-deal]');
  dealBtn.disabled = st.busy || live;
  const side = sideMicros();
  const total = betTotal();
  $('[data-deal-s]').textContent = st.busy ? 'Dealing…' : total ? fmt(total) : 'Tap a chip';
  const put = (sel: string, m: number) => {
    const el = $<HTMLInputElement>(sel);
    if (document.activeElement !== el) el.value = money(m);
  };
  put('[data-main]', bets.main);
  put('[data-sm="pp"]', bets.pp);
  put('[data-sm="t21"]', bets.t21);
  $('[data-sv="pp"]').textContent = bets.pp ? fmt(bets.pp) : '';
  $('[data-sv="t21"]').textContent = bets.t21 ? fmt(bets.t21) : '';
  $('[data-sideb="pp"]').classList.toggle('has', !!bets.pp && !lockBets());
  $('[data-sideb="t21"]').classList.toggle('has', !!bets.t21 && !lockBets());
  for (const k of ['pp', 't21'] as const) $(`[data-sb-chips="${k}"]`).innerHTML = bets[k] ? chipsFor(bets[k] / MICRO, 3).map(chipHtml).join('') : '';
  $('[data-float]').classList.toggle('away', live || insurance);
  $('[data-tabletext]').classList.toggle('hide', live || table?.dealer.length > 0);
  const hint = st.hint && playing ? basicStrategy(v!) : null;
  $$<HTMLButtonElement>('[data-a]').forEach((b) => {
    const a = b.dataset.a as BjAction;
    b.disabled = st.busy || !live || !v!.actions.includes(a);
    b.classList.toggle('hinted', hint === a && !b.disabled);
  });
  if (insurance) $('[data-ins-cost]').textContent = fmt(Math.floor(v!.bet / 2));
  const lock = live || st.busy;
  if (lock && chipMode) setChipMode(false);
  // a free bet fixes the bet: no chips, no side bets
  $$<HTMLButtonElement | HTMLInputElement>('.rack button, .field.bet button, .field.bet input, .sideb button, .sideb input').forEach((el) => (el.disabled = lock || !!freeNow()));
  $('[data-deal]').classList.toggle('busy', live);
  ($('[data-undo]') as HTMLButtonElement).disabled = lock || !undo.length;
  $$<HTMLButtonElement>('[data-clear]').forEach((b) => (b.disabled = lock || !total));
  $('[data-float]').classList.toggle('has', !lock && total > 0);
  ($('[data-clr]') as HTMLButtonElement).tabIndex = !lock && total > 0 ? 0 : -1;
  $('.ctl').classList.toggle('locked', lock);
  $('[data-stage]').classList.toggle('betting', !lock);
  // nothing staked yet: the bet circle calls for a chip
  $('[data-stage]').classList.toggle('need-bet', !lock && !bets.main && !table?.dealer.length);
}

let chrome: GameChrome;
/** a settled win's balance waits on the felt until its chips fly up into the pill */
let heldBalance: number | null = null;
function setBalance(b: number, v?: View) {
  st.balance = b;
  if (v && v.status === 'done' && v.returned > 0) {
    heldBalance = b;
    chrome?.balance((b - v.returned) / MICRO, st.fun);
    return;
  }
  heldBalance = null;
  chrome?.balance(b / MICRO, st.fun);
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists and messages
const RESULT: Record<string, string> = { blackjack: 'Blackjack', win: 'Win', push: 'Push', lose: 'Lose', bust: 'Bust' };
function renderHistory() {
  $('[data-hist]').innerHTML = st.done.slice(0, 6).map((d, i) => {
    const x = d.returned / Math.max(1, d.staked);
    const cls = d.result === 'blackjack' ? 'hbj' : d.returned > d.staked ? 'won' : d.returned === d.staked && d.returned > 0 ? 'push' : 'lost';
    const label = d.result === 'blackjack' ? 'BJ' : `${x === 0 ? '0' : x.toFixed(2).replace(/\.00$/, '')}×`;
    return `<span class="chip ${cls}${i === 0 ? ' new' : ''}" title="Round ${d.nonce}">${label}</span>`;
  }).join('');
}
const handStr = (cards: number[]) => cards.map((c) => cardName(c)).join(' ');
function renderBets() {
  $('[data-bets]').innerHTML = st.done.length
    ? st.done.slice(0, 50).map((b) => {
      const p = b.returned - b.staked;
      return `<tr><td>${b.nonce}</td><td>${money(b.staked)}</td><td class="hand">${b.player.map(handStr).join(' <i>|</i> ')}</td><td class="hand">${handStr(b.dealer)}</td><td>${RESULT[b.result] ?? b.result}</td><td class="${p > 0 ? 'g' : p < 0 ? 'r' : ''}">${p > 0 ? '+' : ''}${money(p)}</td></tr>`;
    }).join('')
    : `<tr class="empty"><td colspan="6">Your hands this session show here.</td></tr>`;
}

let bannerT = 0;
function banner(title: string, amount: number, kind: 'bj' | 'win' | 'push') {
  const el = $('[data-banner]');
  el.hidden = false;
  el.className = `banner ${kind}`;
  $('[data-tabletext]').classList.add('hide');
  $('[data-bn-t]').textContent = title;
  const amtEl = $('[data-bn-amt]');
  // measured at its final width, then placed where it covers nothing
  amtEl.textContent = fmt(amount);
  el.style.left = el.style.top = '';
  const at = table.bannerSpot(el.offsetWidth, el.offsetHeight);
  el.style.left = at.x + 'px';
  el.style.top = at.y + 'px';
  $('[data-stage]').classList.toggle('banner-cover', !!at.cover);
  gsap.killTweensOf(el);
  gsap.fromTo(el, { autoAlpha: 0, y: 14, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.8)' });
  const o = { v: 0 };
  gsap.to(o, { v: amount, duration: kind === 'bj' ? 1 : 0.7, ease: 'power2.out', onUpdate: () => void (amtEl.textContent = fmt(Math.round(o.v))) });
  clearTimeout(bannerT);
  bannerT = window.setTimeout(hideBanner, kind === 'bj' ? 3200 : 2400);
}
function hideBanner() {
  const el = $('[data-banner]');
  if (el.hidden) return;
  gsap.to(el, { autoAlpha: 0, y: -8, duration: 0.25, onComplete: () => void (el.hidden = true) });
  $('[data-stage]').classList.remove('banner-cover');
  $('[data-tabletext]').classList.remove('hide');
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
  return /INSUFFICIENT/.test(m) ? 'Not enough balance' : /side bet/.test(m) ? 'A side bet can be up to your main bet' : /LIMIT/.test(m) ? `Table limits are ${fmt(st.minBet)} to ${fmt(st.maxBet)}` : m.replace(/^[A-Z_]+:\s*/, '');
};

// ------------------------------------------------------------------ the menu: paytable, rules, history, fairness
const fact = (label: string, v: string) => `<div class="sm-fact"><span class="sm-label">${label}</span><b>${v}</b></div>`;
const paytableHtml = () => `
  <h3>Main bet</h3>
  <div class="sm-facts">${fact('Blackjack', '3 to 2')}${fact('Win', '1 to 1')}${fact('Insurance', '2 to 1')}${fact('Push', 'Bet back')}</div>
  <h3>Perfect Pairs · ${(PP_RTP * 100).toFixed(2)}% RTP</h3>
  <p>Your first two cards are a pair.</p>
  <div class="sm-facts">${(Object.keys(PP_PAYS) as PairKind[]).map((k) => fact(PP_LABEL[k], `${PP_PAYS[k]} to 1`)).join('')}</div>
  <h3>21+3 · ${(T21_RTP * 100).toFixed(2)}% RTP</h3>
  <p>Your first two cards and the dealer's up card make a poker hand. A-2-3 and Q-K-A count as straights.</p>
  <div class="sm-facts">${(Object.keys(T21_PAYS) as T21Kind[]).map((k) => fact(T21_LABEL[k], `${T21_PAYS[k]} to 1`)).join('')}</div>`;
const rulesHtml = () => `
  <div class="sm-facts">${fact('RTP', `${(BJ_RTP * 100).toFixed(2)}%`)}${fact('Blackjack', '3:2')}${fact('Decks', '8')}${fact('Dealer', 'Stands on 17')}</div>
  <h3>How to play</h3>
  <p>Pick a chip and tap the bet circle (or type an amount), add any side bets, and hit <b>Bet</b>. You and the dealer get two cards; the dealer's second card is face down.</p>
  <p>Get closer to 21 than the dealer without going over. <b>Hit</b> takes a card, <b>Stand</b> keeps your total, <b>Double</b> doubles your bet for exactly one more card, and <b>Split</b> turns a pair into two hands.</p>
  <p>Then the dealer turns the hole card and draws to 17 or more. Beat the dealer's total, or let the dealer bust, to win even money. Ties push.</p>
  <h3>Table rules</h3>
  <p>8 decks, freshly shuffled for every hand. The dealer stands on all 17s and checks for blackjack with an ace or a ten showing. Insurance is offered on a dealer ace; it costs half your bet and pays 2 to 1. Double on any first two cards, also after splitting. Split once; split aces get one card each, and 21 after a split counts as 21, not blackjack. Side bets can be up to your main bet.</p>
  <p>The ${(BJ_RTP * 100).toFixed(2)}% return assumes the best play on every hand; the Best move hint shows it. Shortcuts: Space deals, H hit, S stand, D double, P split, I / N for insurance.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>
  <p>Malfunction voids all pays and plays.</p>`;
const historyHtml = () => {
  if (!st.done.length) return '<div class="sm-empty">No hands yet this session.</div>';
  const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `<div class="sm-hist">${st.done.slice(0, 200).map((d) => {
    const p = d.returned - d.staked;
    return `<div class="sm-h"><span>${t(d.at)} · ${RESULT[d.result] ?? d.result}</span><span class="w ${p > 0 ? 'pos' : ''} sm-num">${p > 0 ? '+' : ''}${fmt(p)}</span>
      <span class="meta">You ${d.player.map(handStr).join(' | ')} · Dealer ${handStr(d.dealer)}</span><span class="meta sm-num">Bet ${fmt(d.staked)} · #${d.nonce}</span></div>`;
  }).join('')}</div>`;
};
const escH = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let fairOut = '';
const fairHtml = () => `
  <p>Every hand is dealt from a freshly shuffled shoe of 8 decks, fixed before you see a card. HMAC-SHA256 of the server seed with your client seed, the nonce and a counter drives a Fisher–Yates shuffle of all 416 cards. Cards come off the top: you, dealer, you, dealer, then in order as you play. Reveal the seed at any time to check every hand.</p>
  <span class="sm-label">Server seed hash</span><code>${st.serverSeedHash}</code>
  <span class="sm-label">Your client seed</span><input type="text" data-bj="seed" value="${escH(st.clientSeed)}" spellcheck="false" autocomplete="off">
  <span class="sm-label">Next hand</span><code>#${st.nonce + 1}</code>
  <button class="sm-cta" data-bj="rotate">Reveal seed and verify my hands</button>
  <div data-bj="out" style="margin-top:12px">${fairOut}</div>
  <h3>Check any shoe</h3>
  <span class="sm-label">Server seed</span><input type="text" data-bj="vss" spellcheck="false" autocomplete="off">
  <span class="sm-label">Client seed</span><input type="text" data-bj="vcs" spellcheck="false" autocomplete="off">
  <span class="sm-label">Nonce</span><input type="text" data-bj="vn" inputmode="numeric">
  <button class="sm-cta" data-bj="calc">Show the top of the shoe</button>
  <div data-bj="calc-out" style="margin-top:12px"></div>`;
async function rotate() {
  if (open()) return chrome.toast('Finish the hand first');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.done.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const shoe = await bjShoe(seed, d.clientSeed, d.nonce);
      const first = [d.player[0]![0], d.dealer[0], d.player[0]![1], d.dealer[1]];
      return first.every((c, i) => c === shoe[i]);
    }));
    const ok = hashOk && rows.every(Boolean);
    fairOut = ok
      ? `<b>✓ ${rows.length} hand${rows.length === 1 ? '' : 's'} verified: each shoe re-shuffled here deals exactly the cards you saw.</b><span class="sm-label">Revealed seed</span><code>${seed}</code><p>A new seed is now committed.</p>`
      : `<b>✗ ${hashOk ? 'A shoe did not match' : 'The seed does not match its hash'}</b>`;
    chrome.render();
  } catch (e) {
    chrome.toast(msg(e));
  }
}
function wireFair(body: HTMLElement) {
  const q = (k: string) => body.querySelector<HTMLInputElement>(`[data-bj=${k}]`)!;
  q('seed').addEventListener('change', async () => {
    const v = q('seed').value.trim();
    if (!v) return;
    const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
    st.clientSeed = r.clientSeed;
    chrome.toast('Client seed changed: it applies from the next hand');
  });
  q('rotate').addEventListener('click', () => void rotate());
  q('calc').addEventListener('click', async () => {
    const ss = q('vss').value.trim(), cs = q('vcs').value.trim(), n = parseInt(q('vn').value, 10);
    const out = body.querySelector<HTMLElement>('[data-bj="calc-out"]')!;
    if (!(ss && cs && n >= 0)) return void (out.textContent = 'Fill in both seeds and the nonce.');
    const shoe = await bjShoe(ss, cs, n);
    out.innerHTML = `<span class="sm-label">Top of the shoe</span><code>${handStr(shoe.slice(0, 12))}</code><span class="sm-label">Shoe fingerprint</span><code>${shoeTicket(shoe).toString(16)}</code>`;
  });
}
let maxWinAmount = 0;

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-deal]')) return void deal();
    const mv = t.closest<HTMLElement>('[data-a]');
    if (mv) return void act(mv.dataset.a as BjAction);
    const sx = t.closest<HTMLElement>('[data-sx]');
    if (sx) {
      if (lockBets()) return;
      return setBets({ ...bets, [sx.dataset.sx as 'pp' | 't21']: 0 });
    }
    const sp = t.closest<HTMLElement>('[data-spot]');
    if (sp) {
      if (!chipMode) setChipMode(true);
      return addChip(sp.dataset.spot as 'main' | 'pp' | 't21');
    }
    const ch = t.closest<HTMLElement>('[data-chip]');
    if (ch) {
      const i = Number(ch.dataset.chip);
      if (chipMode && i === chip) return setChipMode(false);
      pickChip(i);
      return setChipMode(true);
    }
    if (t.closest('[data-exitchip]')) return setChipMode(false);
    const sh = t.closest<HTMLElement>('[data-sh]'), sd = t.closest<HTMLElement>('[data-sd]');
    if (sh || sd) {
      if (lockBets()) return;
      const k = (sh ?? sd)!.dataset[sh ? 'sh' : 'sd'] as 'pp' | 't21';
      const b = { ...bets };
      b[k] = Math.round((b[k] * (sh ? 0.5 : 2)) / (MICRO / 100)) * (MICRO / 100);
      if (sd && b[k] > b.main) toast('Side bets can be up to your main bet', 'info');
      if (b.main + Math.min(b.pp, b.main) + Math.min(b.t21, b.main) > st.balance) return toast('Not enough balance', 'err');
      return setBets(b);
    }
    if (t.closest('[data-half]')) return sfx.bet(false), scaleBets(0.5);
    if (t.closest('[data-double]')) return sfx.bet(true), scaleBets(2);
    if (t.closest('[data-clear]')) return setBets({ main: 0, pp: 0, t21: 0 });
    if (t.closest('[data-undo]')) {
      const b = undo.pop();
      if (b) setBets(b, false);
      return;
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.opt === 'hint') {
      st.hint = t.checked;
      store.set('hint', t.checked ? '1' : '0');
      sync();
    }
    if (t.dataset.opt === 'sides') {
      store.set('sides', t.checked ? '1' : '0');
      $('[data-ctl]').classList.toggle('no-sides', !t.checked);
      if (!t.checked && (bets.pp || bets.t21)) setBets({ ...bets, pp: 0, t21: 0 });
      table.sidesVisible(t.checked);
    }
    if (t.dataset.opt === 'fast') {
      st.fast = t.checked;
      store.set('fast', t.checked ? '1' : '0');
      applySpeed();
    }
  });
  // typed amounts: main bet and the side bets
  document.addEventListener('focusout', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.matches('[data-main], [data-sm]')) return;
    const m = Math.round(Math.max(0, parseFloat(t.value.replace(/,/g, '')) || 0) * MICRO);
    const b = { ...bets };
    if (t.matches('[data-main]')) {
      b.main = Math.min(m, st.maxBet);
      if (m > st.maxBet) toast(`Table max is ${fmt(st.maxBet)}`, 'info');
    } else if (t.dataset.sm) b[t.dataset.sm as 'pp' | 't21'] = m;
    else b[t.dataset.sv as 'pp' | 't21'] = m;
    if (b.main + Math.min(b.pp, b.main) + Math.min(b.t21, b.main) > st.balance) {
      toast('Not enough balance', 'err');
      return sync();
    }
    if (b.main !== bets.main || b.pp !== bets.pp || b.t21 !== bets.t21) setBets(b);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('[data-main], [data-sm]') && e.key === 'Enter') (e.target as HTMLElement).blur();
    if (e.key === 'Escape' && chipMode) setChipMode(false);
    if ((e.target as HTMLElement).matches('input, select')) return;
    if (chrome.menuOpen) return;
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && !open()) void deal();
      return;
    }
    const map: Record<string, BjAction> = { h: 'hit', s: 'stand', d: 'double', p: 'split', i: 'insurance', n: 'noInsurance' };
    const a = map[e.key.toLowerCase()];
    if (a && open()) void act(a);
  });
}

// ------------------------------------------------------------------ start
async function boot() {
  // the brand mark (card backs, chips), relative to this page
  // card backs and chips carry the white-label mark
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
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: 'blackjack', playerId: guest, mode: 'fun' });
    session = l.sessionId;
  }
  st.session = session;
  const a = await call<{ freeRounds?: FreeRound[]; balance: number; maxWinAmount?: number; limits?: { minBet: number; maxBet: number }; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  st.minBet = a.limits?.minBet ?? 0;
  st.maxBet = a.limits?.maxBet ?? Infinity;
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  $$('[data-cur]').forEach((el) => (el.textContent = sym() || st.currency));
  chrome = new GameChrome({
    name: 'Blackjack',
    subtitle: 'Blackjack pays 3:2 · 8 decks · Provably fair',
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
    soundSub: 'Cards, chips and wins',
    onSettings: (s) => {
      audio.setSfx(s.sound);
      audio.setMusic(s.music);
      table && (table.calm = calm || s.reducedMotion);
      table && (table.fx.calm = calm || s.reducedMotion);
    },
    theme: { '--sm-accent': 'var(--brand, #7c5cff)', '--sm-accent-2': 'var(--brand-2, #b6a4ff)', '--sm-accent-ink': 'var(--brand-ink, #fff)', '--sm-surface-solid': '#1a1b1e', '--sm-surface-2': '#222327', '--sm-glass': 'rgba(24,25,28,.72)' },
  });
  chrome.mount();
  setBalance(a.balance);
  // free bets: a card above the bet controls; they switch on by themselves (pause them to play your own bets)
  if (!st.fun) {
    const field = $('.field.bet');
    const host = field.closest<HTMLElement>('[data-ctrl], .ctrl, .controls, .panel') ?? field.parentElement!;
    fb = freeBets({ host, before: host.firstElementChild, money: (m) => fmt(m), hint: (fr) => `${fmt(fr.bet)} a hand · hit or stand`, later: true, onChange: freeChanged });
    fb.set(a.freeRounds ?? []);
  }
  await Promise.all(['800 40px "Outfit Variable"'].map((f) => document.fonts.load(f).catch(() => undefined)));
  table = new Table($('[data-stage]'));
  table.sfx = tableSfx;
  table.calm = calm;
  table.fx.calm = calm;
  applySpeed();
  // a hand left open (reload, lost connection) picks up where it was
  const s = await call<View>('bjState');
  if (s.status === 'open') {
    st.view = s;
    table.setBets(s.hands.map((h) => h.bet), fmt, units, { pp: s.side.pp?.bet ?? 0, t21: s.side.t21?.bet ?? 0 });
    table.restore(s);
    table.totals(s);
    table.setActive(s.phase === 'player' ? s.active : -1);
    toast('Your hand is still on', 'info');
  } else void preview();
  setChipMode(false);
  if (store.get('sides', '1') !== '1') {
    $('[data-ctl]').classList.add('no-sides');
    table.sidesVisible(false);
  }
  sync();
  (window as unknown as { bj: unknown }).bj = { st, table, deal, act, cardEl, setFace };
  const bootEl = $('#boot');
  bootEl.classList.add('done');
  setTimeout(() => bootEl.remove(), 450);
}

void boot().catch((e) => {
  console.error(e);
  $('#boot span').textContent = 'Could not start the game. Please reload.';
});

export { bjReplay };
