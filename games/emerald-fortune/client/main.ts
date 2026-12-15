import '@fontsource-variable/outfit';
import '@fontsource/titan-one';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './style.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { sha256Hex } from '../../../packages/platform/src/crypto.js';
import { SCRATCH_HIT, SCRATCH_LOSERS, SCRATCH_RTP, SCRATCH_SERIES, SCRATCH_SERIES_SIZE, scratchCard, scratchPay, type ScratchSpot } from '../../../packages/platform/src/scratch.js';
import { MICRO } from '../../../packages/platform/src/types.js';
import { icons } from '../../../packages/shell/src/icons.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { CardView } from './card.js';
import { money as fmtPrize } from './print.js';
import { Sound } from './sound.js';

const GAME = 'emerald-fortune';
type Card = { winning: number[]; spots: ScratchSpot[] };
type Bought = { roundId: string; nonce: number; serverSeedHash: string; card: Card; ticket: number; x: number; win: number; balance: number };
type Done = { nonce: number; bet: number; x: number; win: number; serverSeedHash: string; clientSeed: string; card: Card };

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const ic = (k: keyof typeof icons, cls = 'ic') => `<span class="${cls}">${icons[k] ?? ''}</span>`;
const embedded = window.parent !== window;
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem(`sm.${GAME}.${k}`) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem(`sm.${GAME}.${k}`, v); } catch { /* private mode */ }
  },
};

const st = {
  client: null as unknown as PlatformClient,
  session: '',
  currency: 'USDT',
  fun: true,
  balance: 0,
  tab: 'manual' as 'manual' | 'auto',
  busy: false,
  /** the card on the table */
  cur: null as (Bought & { bet: number; clientSeed: string; finished: boolean }) | null,
  revealing: false,
  done: [] as Done[],
  serverSeedHash: '',
  clientSeed: '',
  nonce: 0,
  auto: { running: false, remaining: 0, infinite: false },
};
let card: CardView;
let chrome: GameChrome;
let brand: HTMLImageElement, coinImg: HTMLImageElement;
const sound = new Sound();
const curSym = () => (['USDT', 'USD', 'USDC'].includes(st.currency) ? '$' : st.currency);
const money = (micros: number) => (micros / MICRO).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtX = (x: number) => `${x.toLocaleString('en-US', { maximumFractionDigits: 2 })}×`;
const call = <T>(method: string, args: Record<string, unknown> = {}) => st.client.call<T>('game', method, { session: st.session, ...args });
const live = () => !!st.cur && !st.cur.finished;
const ODDS = (1 / SCRATCH_HIT).toFixed(2);

// ------------------------------------------------------------------ markup
function render() {
  $('#app').innerHTML = `
  <div class="ck">
    <div class="game">
      <main class="stage" data-stage>
        <div class="table" aria-hidden="true"></div>
        <div class="recent" data-hist aria-label="Last cards"></div>
        <div class="toast" data-toast hidden></div>
        <div class="wincard" data-wincard hidden><small data-wc-t>YOU WON</small><b data-wc-amt></b><span data-wc-x></span></div>
      </main>
      <section class="ctl">
        <div class="col c">
          <button class="act bet" data-act><b data-act-t>Buy card</b><small data-act-s></small></button>
        </div>
        <div class="col l">
          <label class="fl"><span>Stake</span><span class="muted" data-top></span></label>
          <div class="field bet">
            <span class="cur" data-cur></span>
            <input data-bet inputmode="decimal" value="${store.get('bet', '1.00')}" aria-label="Stake per card">
            <button data-half aria-label="Halve stake">½</button><button data-double aria-label="Double stake">2×</button>
          </div>
        </div>
        <div class="col r">
          <div class="auto-only">
            <label class="fl"><span>Number of cards</span><span class="muted">0 = until stopped</span></label>
            <div class="field"><input data-count inputmode="numeric" value="${store.get('count', '10')}" aria-label="Number of cards"><span class="suffix">cards</span></div>
          </div>
          <div class="manual-only odds"><span class="fl"><span>Odds</span></span><div class="oddsline"><b>1 in ${ODDS}</b> cards wins · RTP ${(SCRATCH_RTP * 100).toFixed(0)}%</div></div>
          <div class="seg mode" role="tablist">
            <button class="on" data-tab="manual" role="tab">Manual</button>
            <button data-tab="auto" role="tab">Auto</button>
          </div>
        </div>
      </section>
    </div>
    <section class="mybets">
      <h3>Your cards</h3>
      <table><thead><tr><th>Card</th><th>Stake</th><th>Winning numbers</th><th>Multiplier</th><th>Profit</th></tr></thead><tbody data-bets><tr class="empty"><td colspan="5">Your cards this session show here.</td></tr></tbody></table>
    </section>
  </div>`;
}

// ------------------------------------------------------------------ inputs
const betMicros = () => Math.round(Math.max(0, parseFloat($<HTMLInputElement>('[data-bet]').value) || 0) * MICRO);
function setBet(micros: number) {
  $<HTMLInputElement>('[data-bet]').value = (micros / MICRO).toFixed(2);
  store.set('bet', (micros / MICRO).toFixed(2));
  sync();
}
function setBalance(b: number) {
  st.balance = b;
  chrome?.balance(b / MICRO);
}

// ------------------------------------------------------------------ a card
async function buy() {
  if (st.busy || live()) return false;
  const bet = betMicros();
  if (!(bet > 0)) {
    toast('Enter a stake', 'err');
    return false;
  }
  if (bet > st.balance) {
    stopAuto();
    toast('Not enough balance', 'err');
    return false;
  }
  st.busy = true;
  sync();
  try {
    const r = await call<Bought>('scratchBet', { bet });
    st.nonce = r.nonce;
    st.cur = { ...r, bet, clientSeed: st.clientSeed, finished: false };
    setBalance(r.balance - r.win); // the win is added once the card is scratched
    $('[data-wincard]').hidden = true;
    if (!st.done.length && st.tab === 'manual') toast('Scratch the silver with your finger or mouse', 'info');
    await card.dealOut();
    card.print({
      winning: r.card.winning, spots: r.card.spots, stake: bet / MICRO, cur: curSym(), odds: ODDS,
      serial: `${r.serverSeedHash.slice(0, 7).toUpperCase()}-${String(r.nonce).padStart(4, '0')}`, brand, coin: coinImg, seed: r.ticket ^ r.nonce,
    });
    await card.dealIn();
    card.setActive(true);
    saveCurrent();
    return true;
  } catch (e) {
    stopAuto();
    toast(msg(e), 'err');
    return false;
  } finally {
    st.busy = false;
    sync();
  }
}

/** a scratch area came clean: mark wins as they become visible */
function onReveal(id: string) {
  const c = st.cur;
  if (!c) return;
  sound.reveal();
  const pay = scratchPay(c.card);
  if (pay.winAll) {
    const at = c.card.spots.findIndex((s) => s.kind === 'all');
    if (id === `s${at}` && !st.revealing) {
      card.ring(id, '#d99a00');
      sound.match();
      toast('◆ WIN ALL 15 PRIZES!', 'win');
      void revealAll();
    }
  } else {
    const mark = (i: number) => {
      const s = c.card.spots[i]!;
      if (!pay.wins.includes(i)) return;
      if (s.kind === 'star') {
        if (card.isRevealed(`s${i}`)) {
          card.ring(`s${i}`);
          sound.match();
        }
        return;
      }
      const w = c.card.winning.indexOf(s.n!);
      if (card.isRevealed(`s${i}`) && card.isRevealed(`w${w}`)) {
        card.ring(`s${i}`);
        card.ring(`w${w}`);
        sound.match();
      }
    };
    if (id.startsWith('s')) mark(Number(id.slice(1)));
    else {
      const n = c.card.winning[Number(id.slice(1))]!;
      c.card.spots.forEach((s, i) => s.kind === 'num' && s.n === n && mark(i));
    }
  }
  saveCurrent();
  if (card.allRevealed) void finish();
  sync();
}

async function revealAll() {
  if (!live() || st.revealing) return;
  st.revealing = true;
  sync();
  await card.revealAll(st.auto.running && st.auto.remaining > 20);
  st.revealing = false;
  if (scratchPay(st.cur!.card).winAll) card.glowAll();
  sync();
}

async function finish() {
  const c = st.cur;
  if (!c || c.finished) return;
  c.finished = true;
  card.setActive(false);
  setBalance(c.balance);
  clearCurrent();
  st.done.unshift({ nonce: c.nonce, bet: c.bet, x: c.x, win: c.win, serverSeedHash: c.serverSeedHash, clientSeed: c.clientSeed, card: c.card });
  renderHist();
  renderBets();
  if (c.win > 0) {
    const big = c.x >= 50;
    sound.win(big);
    card.celebrate(big ? 120 : 40);
    winCard(c.x >= 500 ? 'MEGA WIN' : big ? 'BIG WIN' : 'YOU WON', c.x, c.win);
  } else {
    sound.lose();
    toast('No win this time', 'info');
  }
  sync();
  if (st.auto.running) {
    await new Promise((r) => setTimeout(r, c.win > 0 ? 1300 : 550));
    void autoNext();
  }
}

// ------------------------------------------------------------------ auto
async function autoNext() {
  if (!st.auto.running) return;
  if (!st.auto.infinite && st.auto.remaining <= 0) return stopAuto();
  if (!st.auto.infinite) st.auto.remaining--;
  if (await buy()) await revealAll();
  sync();
}
function startAuto() {
  const n = Math.max(0, parseInt($<HTMLInputElement>('[data-count]').value, 10) || 0);
  st.auto = { running: true, remaining: n, infinite: n === 0 };
  store.set('count', String(n));
  void autoNext();
}
function stopAuto() {
  st.auto.running = false;
  sync();
}

function mainAction() {
  if (st.auto.running) return stopAuto();
  if (live()) return void revealAll();
  if (st.tab === 'auto') return startAuto();
  void buy();
}

// ------------------------------------------------------------------ resume a card left half-scratched
function saveCurrent() {
  try {
    if (st.cur && !st.cur.finished && st.cur.roundId !== 'preview') sessionStorage.setItem(`sm.${GAME}.cur`, JSON.stringify(st.cur));
  } catch { /* ignore */ }
}
function clearCurrent() {
  try { sessionStorage.removeItem(`sm.${GAME}.cur`); } catch { /* ignore */ }
}
function loadCurrent() {
  try {
    const s = sessionStorage.getItem(`sm.${GAME}.cur`);
    return s ? (JSON.parse(s) as NonNullable<typeof st.cur>) : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ view
function sync() {
  const a = $('[data-act]');
  const t = $('[data-act-t]'), s = $('[data-act-s]');
  const bet = betMicros();
  a.classList.remove('bet', 'go', 'stop');
  if (st.auto.running) {
    a.classList.add('stop');
    t.textContent = 'Stop auto';
    s.textContent = st.auto.infinite ? 'until stopped' : `${st.auto.remaining} cards left`;
  } else if (live()) {
    a.classList.add('go');
    t.textContent = 'Reveal all';
    s.textContent = 'or scratch it yourself';
  } else {
    a.classList.add('bet');
    t.textContent = st.tab === 'auto' ? 'Start auto' : 'Buy card';
    s.textContent = `${curSym() === '$' ? '$' : ''}${money(bet)}${curSym() === '$' ? '' : ' ' + st.currency}`;
  }
  (a as HTMLButtonElement).disabled = st.busy || (live() && st.revealing && !st.auto.running);
  const lock = live() || st.auto.running || st.busy;
  document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('[data-bet], [data-half], [data-double], [data-count], [data-tab]').forEach((el) => (el.disabled = lock));
  $('[data-top]').textContent = `Top prize ${curSym() === '$' ? '$' : ''}${(bet / MICRO * 10000).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (chrome?.menuOpen) chrome.render();
}

const fmtOdds = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1).replace(/\.0$/, ''));

function renderHist() {
  $('[data-hist]').innerHTML = st.done.slice(0, 6).map((d, i) => `<span class="chip ${d.win > 0 ? 'won' : 'lost'}${i === 0 ? ' new' : ''}" title="Card ${d.nonce}">${d.win > 0 ? fmtX(d.x) : '0×'}</span>`).join('');
}
function renderBets() {
  $('[data-bets]').innerHTML = st.done.length
    ? st.done.slice(0, 50).map((b) => `<tr><td>${b.nonce}</td><td>${money(b.bet)}</td><td class="r">${b.card.winning.map((n) => String(n).padStart(2, '0')).join(' · ')}</td><td class="${b.win > 0 ? 'g' : 'r'}">${b.win > 0 ? fmtX(b.x) : '0×'}</td><td class="${b.win > b.bet ? 'g' : 'r'}">${b.win > b.bet ? '+' : ''}${money(b.win - b.bet)}</td></tr>`).join('')
    : `<tr class="empty"><td colspan="5">Your cards this session show here.</td></tr>`;
}

let cardT = 0;
function winCard(title: string, x: number, win: number) {
  const el = $('[data-wincard]');
  el.hidden = false;
  el.classList.remove('in', 'out');
  void el.offsetWidth;
  el.classList.add('in');
  el.classList.toggle('big', x >= 50);
  $('[data-wc-t]').textContent = title;
  $('[data-wc-x]').textContent = `${fmtX(x)} your stake`;
  const amt = $('[data-wc-amt]');
  const t0 = performance.now();
  const dur = x >= 50 ? 1600 : 700;
  const tick = () => {
    const u = Math.min(1, (performance.now() - t0) / dur);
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
  }, x >= 50 ? 3600 : 2200);
}

let toastT = 0;
function toast(text: string, _kind: 'win' | 'err' | 'info' = 'info') {
  void toastT;
  chrome.toast(text);
}
const msg = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return /INSUFFICIENT/.test(m) ? 'Not enough balance' : /LIMIT/.test(m) ? 'Stake is outside the table limits' : m.replace(/^[A-Z_]+:\s*/, '');
};
let maxWinAmount = 0;

// ------------------------------------------------------------------ menu tabs (shared slot menu)
let fairExtra = '';
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
function paytableHtml() {
  const bet = betMicros();
  const rows = SCRATCH_SERIES.map((r) => `<tr><td>${fmtX(r.x)}</td><td>${fmtPrize((r.x * bet) / MICRO, curSym())}</td><td>${r.count.toLocaleString('en-US')}</td><td>1 in ${fmtOdds(SCRATCH_SERIES_SIZE / r.count)}</td></tr>`).join('');
  return `<div class="sm-feature"><span class="sym num">07</span><p><b>Match a number</b>Any of YOUR NUMBERS that matches any WINNING NUMBER wins the prize printed under it.</p></div>
    <div class="sm-feature"><span class="sym star">★</span><p><b>Star</b>Wins the prize under it instantly.</p></div>
    <div class="sm-feature"><span class="sym gem">◆</span><p><b>Emerald</b>Wins all 15 prizes on the card.</p></div>
    <h3>Prizes at your stake, in every 10,000,000 cards</h3>
    <table class="ef-pay"><thead><tr><th>Pays</th><th>Prize</th><th>Cards</th><th>Odds</th></tr></thead><tbody>${rows}<tr class="dim"><td>0×</td><td>No win</td><td>${SCRATCH_LOSERS.toLocaleString('en-US')}</td><td></td></tr></tbody></table>`;
}
function rulesHtml() {
  return `<div class="sm-facts">
      <div class="sm-fact"><span class="sm-label">RTP</span><b>${pct(SCRATCH_RTP)}</b></div>
      <div class="sm-fact"><span class="sm-label">Top prize</span><b>10,000×</b></div>
      <div class="sm-fact"><span class="sm-label">Cards that win</span><b>1 in ${ODDS}</b></div>
      <div class="sm-fact"><span class="sm-label">Chances per card</span><b>15</b></div>
    </div>
    <h3>How to play</h3>
    <p>Pick your stake and buy a card. Every prize printed on it is a multiple of your stake.</p>
    <p>Scratch the silver with your finger or mouse, or press <b>Reveal all</b>. Match any of <b>YOUR NUMBERS</b> to any of the <b>WINNING NUMBERS</b> to win the prize shown for that number. A <b>★</b> wins its prize instantly; an <b>◆</b> wins all 15 prizes. A card's total is the sum of everything it wins.</p>
    <h3>Fairness and maths</h3>
    <p>Every card is drawn from the same fixed series of 10,000,000 cards (see Paytable), so each card has the same chance. The card is paid when bought; the win is added to your balance once it is scratched. Theoretical RTP ${pct(SCRATCH_RTP)}.</p>
    <p>Shortcuts: Space buys a card or reveals it; A halves and S doubles the stake.${maxWinAmount ? ` Max win per card: ${(maxWinAmount / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${st.currency}.` : ''}</p>
    <p>Malfunction voids all pays and plays.</p>`;
}
function historyHtml() {
  if (!st.done.length) return '<div class="sm-empty">No cards yet this session.</div>';
  return `<div class="sm-hist">${st.done
    .map((d) => `<div class="sm-h"><span>Card #${d.nonce}</span><span class="w ${d.win > 0 ? 'pos' : ''} sm-num">${d.win > 0 ? '+' : ''}${money(d.win)}</span>
      <span class="meta">Stake ${money(d.bet)} · winning ${d.card.winning.join(', ')}</span><span class="meta sm-num">${fmtX(d.x)}</span></div>`)
    .join('')}</div>`;
}
function fairHtml() {
  return `<p>Every card comes from your own seeds. <code>HMAC-SHA256(server seed, client seed:nonce:block)</code> first picks the card's place in the fixed series of 10,000,000 cards (that sets the win), then prints the card. You see the hashed server seed now and the seed itself when you rotate; every card can be printed again from the seeds.</p>
    <span class="sm-label">Server seed hash</span><code>${st.serverSeedHash}</code>
    <span class="sm-label">Your client seed</span><div class="ef-row"><input data-cs value="${st.clientSeed}" spellcheck="false" autocomplete="off"><button class="sm-ghost" data-cs-save>Change</button></div>
    <span class="sm-label">Next card nonce</span><code>${st.nonce + 1}</code>
    <button class="sm-cta" data-rotate>Reveal seed and verify my cards</button>
    ${fairExtra}
    <h3>Print any card again</h3>
    <div class="ef-row"><input data-v-ss placeholder="Server seed"><input data-v-cs placeholder="Client seed"></div>
    <div class="ef-row"><input data-v-n placeholder="Nonce" inputmode="numeric"><button class="sm-ghost" data-v-go>Print</button></div>
    <p class="calc" data-v-res></p>`;
}
const cardLine = (c: Card) => `Winning ${c.winning.join(', ')} · ${c.spots.map((s) => (s.kind === 'num' ? s.n : s.kind === 'star' ? '★' : '◆') + '=' + s.prize + '×').join(' ')}`;
async function rotate() {
  if (live()) return toast('Finish this card first');
  try {
    const r = await st.client.call<{ revealed: { serverSeed: string; serverSeedHash: string }; next: { serverSeedHash: string; clientSeed: string } }>('game', 'rotateSeed', { session: st.session });
    st.serverSeedHash = r.next.serverSeedHash;
    st.clientSeed = r.next.clientSeed;
    st.nonce = 0;
    const seed = r.revealed.serverSeed;
    const hashOk = (await sha256Hex(seed)) === r.revealed.serverSeedHash;
    const mine = st.done.filter((d) => d.serverSeedHash === r.revealed.serverSeedHash);
    const rows = await Promise.all(mine.map(async (d) => {
      const c = await scratchCard(seed, d.clientSeed, d.nonce);
      return { d, x: scratchPay(c).x, ok: JSON.stringify({ w: c.winning, s: c.spots }) === JSON.stringify({ w: d.card.winning, s: d.card.spots }) };
    }));
    const ok = hashOk && rows.every((q) => q.ok);
    fairExtra = `<div data-v="fairResult" class="${ok ? 'ok' : 'bad'}" style="margin-top:12px"><b>${ok ? '✓' : '✗'} ${hashOk ? 'The revealed seed matches its hash' : 'The seed does not match its hash'}${rows.length ? ` and all ${rows.length} cards printed again match yours` : ''}.</b>
      <span class="sm-label">Revealed seed</span><code>${seed}</code>
      ${rows.length ? `<div class="sm-hist">${rows.slice(0, 12).map((q) => `<div class="sm-h"><span>Card #${q.d.nonce}</span><span class="w ${q.ok ? 'pos' : ''}">${q.ok ? '✓' : '✗'}</span><span class="meta">Pays ${fmtX(q.x)}</span></div>`).join('')}</div>` : ''}<p>A new seed is now committed.</p></div>`;
    chrome.openMenu('fair');
    ($('[data-v-ss]') as HTMLInputElement).value = seed;
  } catch (e) {
    toast(msg(e));
  }
}

// ------------------------------------------------------------------ events
function wire() {
  document.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const tab = t.closest<HTMLElement>('[data-tab]');
    if (tab && !st.auto.running && !live()) {
      st.tab = tab.dataset.tab as 'manual' | 'auto';
      document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === tab));
      $('.ctl').classList.toggle('is-auto', st.tab === 'auto');
      return sync();
    }
    if (t.closest('[data-act]')) return mainAction();
    if (t.closest('[data-half]')) return setBet(Math.round(betMicros() / 2));
    if (t.closest('[data-double]')) return setBet(Math.min(st.balance, betMicros() * 2));
    if (t.closest('[data-rotate]')) return void rotate();
    if (t.closest('[data-cs-save]')) {
      const v = $<HTMLInputElement>('[data-cs]').value.trim();
      if (!v) return;
      const r = await st.client.call<{ clientSeed: string }>('game', 'setClientSeed', { session: st.session, clientSeed: v });
      st.clientSeed = r.clientSeed;
      return toast('Client seed changed: it applies from the next card', 'info');
    }
    if (t.closest('[data-v-go]')) {
      const ss = $<HTMLInputElement>('[data-v-ss]').value.trim(), cs = $<HTMLInputElement>('[data-v-cs]').value.trim(), n = parseInt($<HTMLInputElement>('[data-v-n]').value, 10);
      if (!(ss && cs && n >= 0)) {
        $('[data-v-res]').textContent = 'Fill in seeds and nonce';
        return;
      }
      const c = await scratchCard(ss, cs, n);
      $('[data-v-res]').textContent = `Pays ${fmtX(scratchPay(c).x)}. ${cardLine(c)}`;
      return;
    }
  });
  document.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).matches('[data-bet]')) store.set('bet', (e.target as HTMLInputElement).value);
    sync();
  });
  $('[data-bet]').addEventListener('blur', () => setBet(betMicros()));
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input, select') || chrome?.menuOpen) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) mainAction();
    }
    const idle = !st.auto.running && !live();
    if (e.key === 'a' && idle) setBet(Math.round(betMicros() / 2));
    if (e.key === 's' && idle) setBet(Math.min(st.balance, betMicros() * 2));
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
    const l = await st.client.call<{ sessionId: string }>('lobby', 'launch', { gameId: GAME, playerId: guest, mode: 'fun' });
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
  document.querySelectorAll('[data-cur]').forEach((el) => (el.textContent = curSym()));
  chrome = new GameChrome({
    name: 'Emerald Fortune',
    subtitle: `Scratch card · RTP ${(SCRATCH_RTP * 100).toFixed(0)}% · Top prize 10,000× · 1 in ${ODDS} wins`,
    currency: st.currency,
    onHome: () => (embedded ? window.parent.postMessage({ type: 'slotmaker:close' }, '*') : history.back()),
    paytable: paytableHtml,
    rules: rulesHtml,
    history: historyHtml,
    fair: fairHtml,
    onSettings: (s) => sound.setOn(s.sound),
    theme: { '--sm-accent': '#22c55e', '--sm-accent-2': '#86efac', '--sm-accent-ink': '#052814', '--sm-surface-solid': '#121816', '--sm-glass': 'rgba(12,20,16,.62)' },
  });
  chrome.mount();
  setBalance(a.balance);
  const load = async (src: string) => {
    const im = new Image();
    im.src = src;
    await im.decode().catch(() => undefined);
    return im;
  };
  [brand, coinImg] = await Promise.all([load('./art/slotzi.png'), load('./art/coin_s.png')]);
  await Promise.all(['24px "Titan One"', '700 14px "Barlow Condensed"', '800 14px "Barlow Condensed"', '600 14px "Barlow Condensed"', '600 14px "Outfit Variable"'].map((f) => document.fonts.load(f).catch(() => undefined)));
  card = new CardView($('[data-stage]'));
  card.onReveal = onReveal;
  card.onScratch = (n, v) => sound.scratch(n, v);
  await card.prepare();
  // the coin you scratch with, as the pointer
  {
    const k = document.createElement('canvas');
    k.width = k.height = 44;
    const c = k.getContext('2d')!;
    const g = c.createLinearGradient(6, 4, 38, 40);
    g.addColorStop(0, '#fff3b8');
    g.addColorStop(0.45, '#f2c443');
    g.addColorStop(1, '#a86b06');
    c.shadowColor = 'rgba(0,0,0,.45)';
    c.shadowBlur = 4;
    c.shadowOffsetY = 2;
    c.beginPath();
    c.arc(22, 21, 17, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 2;
    c.strokeStyle = '#7a4a00';
    c.stroke();
    c.beginPath();
    c.arc(22, 21, 12.5, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(122,74,0,.55)';
    c.lineWidth = 1;
    c.stroke();
    if (coinImg.naturalWidth) c.drawImage(coinImg, 15, 12, 14, 18);
    card.el.style.setProperty('--coin', `url(${k.toDataURL()}) 22 21`);
  }
  // a card left half-scratched (reload): put it back, with fresh latex
  const prev = loadCurrent();
  const spec = (r: { card: Card; serverSeedHash: string; nonce: number; ticket: number }, stake: number) => ({
    winning: r.card.winning, spots: r.card.spots, stake, cur: curSym(), odds: ODDS, serial: `${r.serverSeedHash.slice(0, 7).toUpperCase()}-${String(r.nonce).padStart(4, '0')}`, brand, coin: coinImg, seed: r.ticket ^ r.nonce,
  });
  if (prev && !prev.finished) {
    st.cur = prev;
    setBalance(prev.balance - prev.win);
    card.print(spec(prev, prev.bet / MICRO));
    card.setActive(true);
  } else if (/^#preview=\d+$/.test(location.hash)) {
    const t = Number(location.hash.slice(9));
    const demo = await scratchCard('preview', 'preview', t, t);
    st.cur = { roundId: 'preview', nonce: 0, serverSeedHash: 'PREVIEW0', card: { winning: demo.winning, spots: demo.spots }, ticket: t, x: demo.x, win: Math.round(demo.x * betMicros()), balance: st.balance, bet: betMicros(), clientSeed: '', finished: false };
    card.print({ ...spec({ card: demo, serverSeedHash: 'PREVIEW0', nonce: 0, ticket: t }, betMicros() / MICRO), serial: 'REVIEW-ONLY' });
    card.setActive(true);
  } else {
    // a sample card waits on the table, latex on, until the first buy
    const demo = await scratchCard('sample', 'sample', 3);
    card.print({ ...spec({ card: demo, serverSeedHash: 'SAMPLE00', nonce: 0, ticket: 1 }, betMicros() / MICRO), serial: 'SAMPLE-CARD' });
  }
  await card.dealIn();
  sync();
  document.getElementById('boot')?.classList.add('done');
}
void boot();
