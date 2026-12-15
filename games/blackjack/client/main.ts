import '@fontsource-variable/outfit';
import '@fontsource-variable/fraunces';
import './style.css';
import { gsap } from 'gsap';
import {
  BJ_RTP, PP_LABEL, PP_PAYS, PP_RTP, T21_LABEL, T21_PAYS, T21_RTP, basicStrategy, bjReplay, bjShoe, cardName, shoeTicket,
  type BjAction, type BjPublic, type PairKind, type T21Kind,
} from '../../../packages/platform/src/blackjack.js';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { coin, icons } from '../../../packages/shell/src/icons.js';
import { cardEl, setFace, suitSvg } from './cards.js';
import { Table } from './table.js';

// ------------------------------------------------------------------ types and state
type View = BjPublic & { roundId: string; nonce: number; serverSeedHash: string; clientSeed: string; status: 'open' | 'done' | 'none'; balance?: number; log?: string[] };
type Done = { nonce: number; bet: number; pp: number; t21: number; staked: number; returned: number; actions: BjAction[]; serverSeedHash: string; clientSeed: string; player: number[][]; dealer: number[]; result: string };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];
const ic = (k: keyof typeof icons, cls = 'ic') => `<span class="${cls}">${icons[k] ?? ''}</span>`;
const embedded = window.parent !== window;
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
/** chips on the felt: one unit = 0.10 of the currency */
const units = (micros: number) => Math.round(micros / (MICRO / 10));
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
const open = () => st.view?.status === 'open';

// ------------------------------------------------------------------ markup
const ACTIONS: { a: BjAction; label: string; key: string; icon: string }[] = [
  { a: 'hit', label: 'Hit', key: 'H', icon: '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="17" rx="2.5"/><path d="M12 8v7M8.5 11.5h7"/></svg>' },
  { a: 'stand', label: 'Stand', key: 'S', icon: '<svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V12M14 11.5V6a1.5 1.5 0 013 0v8.5c0 3.6-2.6 6.5-6 6.5-2.4 0-4-1.2-5.2-3.2L4.3 15a1.5 1.5 0 012.6-1.5L8 15"/></svg>' },
  { a: 'double', label: 'Double', key: 'D', icon: '<svg viewBox="0 0 24 24"><path d="M4 8l5 8M9 8l-5 8M13 9.5c0-1.6 1.3-2.5 3-2.5s3 1 3 2.6c0 2.6-6 4-6 6.9h6.2"/></svg>' },
  { a: 'split', label: 'Split', key: 'P', icon: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="8" height="12" rx="2" transform="rotate(-8 6.5 11)"/><rect x="13.5" y="5" width="8" height="12" rx="2" transform="rotate(8 17.5 11)"/></svg>' },
];

function render() {
  $('#app').innerHTML = `
  <div class="bj">
    <div class="game">
      <header class="hd">
        <button class="gb home" data-home aria-label="Back to lobby">${ic('close')}</button>
        <button class="hd-i" data-rules aria-label="How to play">${ic('info')}</button>
        <span class="hd-t"><span class="hd-ico">${suitSvg(0)}</span>Blackjack</span><span class="hd-by" aria-hidden="true"><img src="./art/slotzi.png" alt=""></span>
        <span class="grow"></span>
        <span class="bal"><span class="coin" data-coin></span><b data-balance>—</b><em data-fun-tag>Fun</em></span>
        <button class="hd-fair" data-fair-open>${ic('shield')}<span>Provably fair</span></button>
      </header>
      <main class="stage" data-stage>
        <div class="felt" aria-hidden="true">
          <div class="rim"></div>
          <svg class="arc" viewBox="0 0 1000 140" preserveAspectRatio="xMidYMid meet">
            <defs><path id="arcp" d="M90 30 Q500 170 910 30"/></defs>
            <text><textPath href="#arcp" startOffset="50%" text-anchor="middle">BLACKJACK PAYS 3 TO 2</textPath></text>
          </svg>
          <p class="rules-line">Dealer stands on all 17s <i></i> Insurance pays 2 to 1</p>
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
      <section class="ctl">
        <div class="col c">
          <button class="act bet" data-deal><b>Bet</b><small data-deal-s>Deal a hand</small></button>
          <div class="moves" data-moves hidden>
            ${ACTIONS.map((x) => `<button class="mv ${x.a}" data-a="${x.a}"><span class="mi">${x.icon}</span><b>${x.label}</b><kbd>${x.key}</kbd><small data-cost="${x.a}"></small></button>`).join('')}
          </div>
          <div class="ins" data-ins hidden>
            <p><b>Insurance?</b><span>The dealer shows an ace. Insurance costs <b data-ins-cost></b> and pays 2 to 1 if the dealer has blackjack.</span></p>
            <div class="two"><button class="mv yes" data-a="insurance"><b>Insure</b><kbd>I</kbd></button><button class="mv no" data-a="noInsurance"><b>No thanks</b><kbd>N</kbd></button></div>
          </div>
        </div>
        <div class="col l">
          <label class="fl"><span>Bet Amount</span><span class="muted" data-total></span></label>
          <div class="field bet">
            <span class="cur" data-cur></span>
            <input data-bet inputmode="decimal" value="${store.get('bet', '1.00')}" aria-label="Bet amount">
            <button data-half aria-label="Halve bet">½</button><button data-double aria-label="Double bet">2×</button>
          </div>
          <div class="opts">
            <label class="tg"><input type="checkbox" data-opt="hint"${st.hint ? ' checked' : ''}><i></i>Best move hint</label>
            <label class="tg"><input type="checkbox" data-opt="fast"${st.fast ? ' checked' : ''}><i></i>Fast deal</label>
          </div>
        </div>
        <div class="col r">
          <label class="fl"><span>Side bets</span><span class="muted">up to your bet</span></label>
          <div class="sides">
            <div class="field sb" title="Perfect Pairs: your first two cards pair up. Pays up to 25 to 1.">
              <span class="sbl">Perfect Pairs<small>to 25:1</small></span>
              <span class="cur" data-cur></span><input data-pp inputmode="decimal" value="${store.get('pp', '0.00')}" aria-label="Perfect Pairs side bet">
            </div>
            <div class="field sb" title="21+3: your two cards and the dealer's up card make a poker hand. Pays up to 100 to 1.">
              <span class="sbl">21+3<small>to 100:1</small></span>
              <span class="cur" data-cur></span><input data-t21 inputmode="decimal" value="${store.get('t21', '0.00')}" aria-label="21+3 side bet">
            </div>
          </div>
        </div>
      </section>
    </div>
    <section class="mybets">
      <h3>Your bets</h3>
      <table><thead><tr><th>Round</th><th>Bet</th><th>Your hand</th><th>Dealer</th><th>Result</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="6">Your hands this session show here.</td></tr></tbody></table>
    </section>
  </div>
  <div class="modal" data-modal hidden><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-modal-x aria-label="Close">${ic('close')}</button><div data-modal-body></div></div></div>`;
}

// ------------------------------------------------------------------ inputs
const amt = (sel: string) => Math.round(Math.max(0, parseFloat($<HTMLInputElement>(sel).value) || 0) * MICRO);
const betMicros = () => amt('[data-bet]');
const sideMicros = () => ({ pp: Math.min(amt('[data-pp]'), betMicros()), t21: Math.min(amt('[data-t21]'), betMicros()) });
function setBet(micros: number) {
  $<HTMLInputElement>('[data-bet]').value = (micros / MICRO).toFixed(2);
  store.set('bet', (micros / MICRO).toFixed(2));
  preview();
  sync();
}
function preview() {
  if (open() || st.busy || table.settled) return;
  table.previewBets(betMicros(), sideMicros(), fmt, units);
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
  const bet = betMicros();
  const side = sideMicros();
  if (!(bet > 0)) return toast('Enter a bet amount', 'err');
  if (bet + side.pp + side.t21 > st.balance) return toast('Not enough balance', 'err');
  store.set('bet', (bet / MICRO).toFixed(2));
  st.busy = true;
  sync();
  try {
    hideBanner();
    await table.clear();
    const v = await call<View>('bjStart', { bet, pp: side.pp, t21: side.t21 });
    st.nonce = v.nonce;
    st.serverSeedHash = v.serverSeedHash;
    if (v.balance !== undefined) setBalance(v.balance);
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
  st.busy = true;
  sync();
  try {
    const v = await call<View>('bjAct', { action: a });
    if (v.balance !== undefined) setBalance(v.balance);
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
  finish(v, best ?? 'lose');
}

function finish(v: View, best: string) {
  const net = v.returned - v.staked;
  if (best === 'blackjack') banner('Blackjack', v.returned, 'bj');
  else if (net > 0) banner('You win', v.returned, 'win');
  else if (net === 0 && v.returned > 0) banner('Push', v.returned, 'push');
  st.done.unshift({
    nonce: v.nonce, bet: v.bet, pp: v.side.pp?.bet ?? 0, t21: v.side.t21?.bet ?? 0, staked: v.staked, returned: v.returned, actions: [],
    serverSeedHash: v.serverSeedHash, clientSeed: v.clientSeed, player: v.hands.map((h) => h.cards), dealer: v.dealer as number[], result: best,
  });
  st.done.length = Math.min(st.done.length, 200);
  renderHistory();
  renderBets();
}

// ------------------------------------------------------------------ the control bar
function sync() {
  const v = st.view;
  const live = open();
  const insurance = live && v!.phase === 'insurance';
  const playing = live && v!.phase === 'player';
  $('[data-deal]').hidden = live;
  $('[data-moves]').hidden = !playing;
  $('[data-ins]').hidden = !insurance;
  const dealBtn = $<HTMLButtonElement>('[data-deal]');
  dealBtn.disabled = st.busy;
  const bet = betMicros(), side = sideMicros();
  const total = bet + side.pp + side.t21;
  $('[data-deal-s]').textContent = st.busy ? 'Dealing…' : side.pp || side.t21 ? `${fmt(total)} with side bets` : 'Deal a hand';
  $('[data-total]').textContent = side.pp || side.t21 ? `Total ${fmt(total)}` : '';
  const hint = st.hint && playing ? basicStrategy(v!) : null;
  $$<HTMLButtonElement>('[data-a]').forEach((b) => {
    const a = b.dataset.a as BjAction;
    b.disabled = st.busy || !live || !v!.actions.includes(a);
    b.classList.toggle('hinted', hint === a && !b.disabled);
  });
  if (playing) {
    const h = v!.hands[v!.active]!;
    $('[data-cost="double"]').textContent = v!.actions.includes('double') ? `+${fmt(h.bet)}` : '';
    $('[data-cost="split"]').textContent = v!.actions.includes('split') ? `+${fmt(v!.bet)}` : '';
  }
  if (insurance) $('[data-ins-cost]').textContent = fmt(Math.floor(v!.bet / 2));
  const lock = live || st.busy;
  $$<HTMLInputElement | HTMLButtonElement>('.ctl .field input, .ctl .field button').forEach((el) => (el.disabled = lock));
  $('.ctl').classList.toggle('locked', lock);
}

function setBalance(b: number) {
  st.balance = b;
  $('[data-balance]').textContent = money(b);
  if (embedded && !st.fun) window.parent.postMessage({ type: 'slotmaker:balance', balance: b / MICRO }, '*');
}

// ------------------------------------------------------------------ lists and messages
const RESULT: Record<string, string> = { blackjack: 'Blackjack', win: 'Win', push: 'Push', lose: 'Lose', bust: 'Bust' };
function renderHistory() {
  $('[data-hist]').innerHTML = st.done.slice(0, 6).map((d, i) => {
    const x = d.returned / Math.max(1, d.staked);
    const cls = d.result === 'blackjack' ? 'bj' : d.returned > d.staked ? 'won' : d.returned === d.staked && d.returned > 0 ? 'push' : 'lost';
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
  gsap.to('.arc, .rules-line', { autoAlpha: 0, duration: 0.2 });
  $('[data-bn-t]').textContent = title;
  const amtEl = $('[data-bn-amt]');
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
  gsap.to('.arc, .rules-line', { autoAlpha: 1, duration: 0.4, delay: 0.1 });
}
let toastT = 0;
function toast(text: string, kind: 'win' | 'err' | 'info' = 'info') {
  const el = $('[data-toast]');
  el.textContent = text;
  el.className = `toast ${kind}`;
  el.hidden = false;
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (el.hidden = true), 2400);
}
const msg = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return /INSUFFICIENT/.test(m) ? 'Not enough balance' : /side bet/.test(m) ? 'A side bet can be up to your main bet' : /LIMIT/.test(m) ? 'Bet is outside the table limits' : m.replace(/^[A-Z_]+:\s*/, '');
};

// ------------------------------------------------------------------ fairness and rules
function openModal(html: string) {
  $('[data-modal-body]').innerHTML = html;
  $('[data-modal]').hidden = false;
}
function fairness(extra = '') {
  openModal(`<h2>${ic('shield')} Fairness</h2>
    <p class="lead">Every hand is dealt from a freshly shuffled shoe of 8 decks, fixed before you see a card: <code>HMAC-SHA256(server seed, client seed:nonce:cursor)</code> gives 48-bit numbers that drive a Fisher–Yates shuffle of all 416 cards (with rejection, so every order is equally likely). Cards come off the top: you, dealer, you, dealer, then in order as you play. You see the hashed server seed now and the seed itself when you rotate.</p>
    <label class="fl"><span>Active client seed</span></label>
    <div class="field"><input data-cs value="${st.clientSeed}" aria-label="Client seed"><button class="txt" data-cs-save>Change</button></div>
    <label class="fl"><span>Active server seed (hashed)</span></label>
    <div class="field ro mono"><output>${st.serverSeedHash}</output></div>
    <label class="fl"><span>Next hand nonce</span></label>
    <div class="field ro"><output>${st.nonce + 1}</output></div>
    <button class="act ghost wide" data-rotate><b>Rotate seed pair</b><small>Reveals this server seed so you can check every hand dealt with it</small></button>
    <div data-verify-out>${extra}</div>
    <h3>Check any shoe</h3>
    <div class="three"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"><input data-v-n placeholder="Nonce" inputmode="numeric"></div>
    <button class="act wide" data-v-go><b>Show the top of the shoe</b></button>
    <p class="calc" data-v-res></p>`);
}
async function rotate() {
  if (open()) return toast('Finish the hand first', 'err');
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
      // the cards you were dealt must be the top of this shoe, in deal order
      const first = [d.player[0]![0], d.dealer[0], d.player[0]![1], d.dealer[1]];
      const ok = first.every((c, i) => c === shoe[i]);
      return { d, ok, top: shoe.slice(0, 6) };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairness(`<div class="verified ${ok ? 'ok' : 'bad'}">
      <b>${ok ? 'Verified' : 'Mismatch'}: ${hashOk ? 'the revealed seed matches its hash' : 'the seed does not match its hash'}${rows.length ? ` and the shoes of all ${rows.length} hands re-shuffled here deal exactly the cards you saw` : ''}.</b>
      <div class="field ro mono"><output>${seed}</output></div>
      ${rows.length ? `<table><thead><tr><th>Nonce</th><th>Top of the shoe</th><th></th></tr></thead><tbody>${rows.slice(0, 12).map((q) => `<tr><td>${q.d.nonce}</td><td class="hand">${handStr(q.top)}</td><td class="${q.ok ? 'g' : 'r'}">${q.ok ? '✓' : '✗'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>`);
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e), 'err');
  }
}
function rules() {
  const pp = (Object.keys(PP_PAYS) as PairKind[]).map((k) => `<tr><td>${PP_LABEL[k]}</td><td>${PP_PAYS[k]} to 1</td></tr>`).join('');
  const t = (Object.keys(T21_PAYS) as T21Kind[]).map((k) => `<tr><td>${T21_LABEL[k]}</td><td>${T21_PAYS[k]} to 1</td></tr>`).join('');
  openModal(`<h2>${ic('info')} How to play</h2>
    <ol class="steps"><li>Set your <b>bet</b> (and any <b>side bets</b>) and hit <b>Bet</b>. You and the dealer get two cards; the dealer's second is face down.</li><li>Get closer to <b>21</b> than the dealer without going over. <b>Hit</b> takes a card, <b>Stand</b> keeps your total, <b>Double</b> doubles your bet for exactly one more card, <b>Split</b> turns a pair into two hands.</li><li>Then the dealer turns the hole card and draws to 17 or more. Beat the dealer's total, or let the dealer bust, to win even money.</li></ol>
    <div class="facts"><span><b>${(BJ_RTP * 100).toFixed(2)}%</b>RTP</span><span><b>3:2</b>Blackjack</span><span><b>8</b>Decks</span><span><b>S17</b>Dealer</span></div>
    <h3>Table rules</h3>
    <ul class="small rules">
      <li>8 decks, freshly shuffled for every hand.</li>
      <li>Dealer stands on all 17s and checks for blackjack with an ace or a ten showing.</li>
      <li>Blackjack pays 3 to 2. Insurance (offered on a dealer ace) costs half your bet and pays 2 to 1.</li>
      <li>Double on any first two cards, also after splitting.</li>
      <li>Split once. Split aces get one card each, and 21 after a split counts as 21, not blackjack.</li>
    </ul>
    <h3>Perfect Pairs · ${(PP_RTP * 100).toFixed(2)}% RTP</h3>
    <p class="muted small">Your first two cards are a pair.</p>
    <table><tbody>${pp}</tbody></table>
    <h3>21+3 · ${(T21_RTP * 100).toFixed(2)}% RTP</h3>
    <p class="muted small">Your first two cards and the dealer's up card make a poker hand (A-2-3 and Q-K-A are straights).</p>
    <table><tbody>${t}</tbody></table>
    <p class="muted small">The ${(BJ_RTP * 100).toFixed(2)}% return assumes the best play on every hand; the hint shows it. Shortcuts: Space deals, H hit, S stand, D double, P split, I / N insurance.${maxWinAmount ? ` Max win per round: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>`);
}
let maxWinAmount = 0;

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-deal]')) return void deal();
    const mv = t.closest<HTMLElement>('[data-a]');
    if (mv) return void act(mv.dataset.a as BjAction);
    if (t.closest('[data-half]')) return setBet(Math.round(betMicros() / 2));
    if (t.closest('[data-double]')) return setBet(Math.min(st.balance, betMicros() * 2));
    if (t.closest('[data-fair-open]')) return fairness();
    if (t.closest('[data-rules]')) return rules();
    if (t.closest('[data-modal-x]') || t.matches('[data-modal]')) return void ($('[data-modal]').hidden = true);
    if (t.closest('[data-rotate]')) return void rotate();
    if (t.closest('[data-cs-save]')) {
      const v = $<HTMLInputElement>('[data-cs]').value.trim();
      if (!v) return;
      const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
      st.clientSeed = r.clientSeed;
      return toast('Client seed changed: it applies from the next hand', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      if (!(ss && cs && n >= 0)) {
        $('[data-v-res]').textContent = 'Fill in seeds and nonce';
        return;
      }
      const shoe = await bjShoe(ss, cs, n);
      $('[data-v-res]').innerHTML = `Top of the shoe: <b class="hand">${handStr(shoe.slice(0, 12))}</b><br><span class="muted">Shoe fingerprint ${shoeTicket(shoe).toString(16)}</span>`;
      return;
    }
    if (t.closest('[data-home]')) {
      if (embedded) window.parent.postMessage({ type: 'slotmaker:close' }, '*');
      else history.back();
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.opt === 'hint') {
      st.hint = t.checked;
      store.set('hint', t.checked ? '1' : '0');
      sync();
    }
    if (t.dataset.opt === 'fast') {
      st.fast = t.checked;
      store.set('fast', t.checked ? '1' : '0');
      applySpeed();
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches('[data-bet]')) store.set('bet', (t as HTMLInputElement).value);
    if (t.matches('[data-pp]')) store.set('pp', (t as HTMLInputElement).value);
    if (t.matches('[data-t21]')) store.set('t21', (t as HTMLInputElement).value);
    preview();
    sync();
  });
  for (const k of ['[data-bet]', '[data-pp]', '[data-t21]'])
    $(k).addEventListener('blur', () => {
      const el = $<HTMLInputElement>(k);
      el.value = (amt(k) / MICRO).toFixed(2);
      preview();
      sync();
    });
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input, select')) return;
    if (e.key === 'Escape') $('[data-modal]').hidden = true;
    if (!$('[data-modal]').hidden) return;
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
  // the gold Slotzi S (card backs, chips), relative to this page
  document.documentElement.style.setProperty('--s-img', `url(${new URL('./art/coin_s.png', location.href).href})`);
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
  const a = await call<{ balance: number; maxWinAmount?: number; session: { mode: string; currency: string }; fairness: { serverSeedHash: string; clientSeed: string; nonce: number } }>('authenticate');
  maxWinAmount = a.maxWinAmount ?? 0;
  st.currency = a.session.currency;
  st.fun = a.session.mode === 'fun';
  st.serverSeedHash = a.fairness.serverSeedHash;
  st.clientSeed = a.fairness.clientSeed;
  st.nonce = a.fairness.nonce;
  $$('[data-cur]').forEach((el) => (el.textContent = sym() || st.currency));
  $('[data-fun-tag]').hidden = !st.fun;
  $('[data-coin]').innerHTML = coin(st.currency);
  setBalance(a.balance);
  await Promise.all(['800 40px "Outfit Variable"', '600 40px "Fraunces Variable"'].map((f) => document.fonts.load(f).catch(() => undefined)));
  table = new Table($('[data-stage]'));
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
  } else preview();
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
