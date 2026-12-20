/**
 * Wallet modal (Rainbet-style): Deposit · Withdraw · Buy · Tip · Redeem.
 * Demo build: there is no cashier behind it, so addresses are clearly marked as
 * demo and money-moving buttons explain that the operator's cashier plugs in here.
 */
import qrcode from 'qrcode-generator';
import { coin } from '../../../packages/shell/src/icons.js';
import { errMsg, esc, modal, toast } from './ui.js';

import { COIN_NAME, NETWORKS as NETS } from '../../../packages/platform/src/payments.js';
import type { Payment } from '../../../packages/platform/src/types.js';
export { COIN_NAME };

/** a stable, format-shaped demo address per player / coin / network (never a real wallet) */
function demoAddress(player: string, cur: string, net: string) {
  let h = 2166136261;
  const seed = `${player}|${cur}|${net}`;
  const rnd = () => {
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 13), 2246822507) >>> 0;
    return h / 4294967296;
  };
  const pick = (alpha: string, n: number) => Array.from({ length: n }, () => alpha[Math.floor(rnd() * alpha.length)]).join('');
  const hex = '0123456789abcdef', b58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', b32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  switch (net) {
    case 'BTC': return 'bc1q' + pick(b32, 38);
    case 'LTC': return 'ltc1q' + pick(b32, 38);
    case 'BCH': return 'bitcoincash:q' + pick(b32, 41);
    case 'DOGE': return 'D' + pick(b58, 33);
    case 'XRP': return 'r' + pick(b58, 33);
    case 'TRX': return 'T' + pick(b58, 33);
    case 'SOL': return pick(b58, 44);
    default: return '0x' + pick(hex, 40);
  }
}

function qrSvg(text: string) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

const chev = '<svg class="wl-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const copyIc = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" fill="currentColor"/><path d="M5 15.5V6a2 2 0 0 1 2-2h9.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const warnIc = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" fill="currentColor"/><path d="M12 9v4.5M12 16.6v.1" stroke="#1a1012" stroke-width="2.2" stroke-linecap="round"/></svg>';

/** coins the cashier takes; the wallet itself is kept in US dollars */
export const DEPOSIT_COINS = ['USDT', 'USDC', 'BTC', 'ETH', 'LTC', 'SOL', 'DOGE', 'BCH', 'XRP', 'TRX'];

/** the player's cash-request state, as the wallet shows it */
export type CashInfo = { on: boolean; withdrawalsOff?: boolean; mode: 'manual' | 'auto'; amountUsd: number; everyHours?: number; nextAt: number; last: { status: 'pending' | 'given' | 'declined'; amountUsd: number; givenUsd?: number; reason?: string; createdAt: number } | null };
export type WalletCtx = {
  player: string;
  /** the dollar balance, in micros */
  balance: number;
  logo: string;
  /** the white-label name, for "lands in your … wallet" */
  brandName?: string;
  amount: (micros: number) => string;
  /** Real Site with no cashier yet: start a test deposit; it waits for its confirmations like a real one */
  deposit?: (usd: number, how: { method: 'crypto' | 'card'; coin: string; network: string }) => Promise<void>;
  /** real withdrawals (signed in on the Real Site): resolves once the request is in; a code is asked for when two-step is on */
  withdraw?: (usd: number, to: { coin: string; network: string; address: string; code?: string }) => Promise<void>;
  /** withdrawals asked for: waiting ones can be cancelled */
  withdrawals?: { id: string; amountUsd: number; status: string; createdAt: number; rejectReason?: string }[];
  cancelWithdrawal?: (id: string) => Promise<void>;
  /** no cashier yet: the player asks for cash and staff add it (or the site does, straight away) */
  cash?: {
    info: CashInfo;
    request: () => Promise<CashInfo>;
  };
  /** a promo code (Redeem): resolves with what it unlocked, in words */
  redeem?: (code: string) => Promise<{ what: string; kind: 'cash' | 'spins'; gameId: string | null }>;
  /** send a tip: resolves once it's in their balance */
  sendTip?: (to: string, usd: number) => Promise<{ to: string; amountUsd: number; balance: number }>;
  /** usernames matching what's typed (Tip): signed-in players on the real site */
  findPlayers?: (q: string) => Promise<{ name: string }[]>;
  /** the welcome offer, while the player hasn't deposited yet */
  offer?: { count: number; gameName: string; minUsd: number; kind?: string };
};

/** deposits on their way (and ones that just landed), kept current by the lobby while it watches them */
let payments: Payment[] = [];
let redrawPending: (() => void) | undefined;
/** the open wallet's cash request changed (staff gave it, or turned it down): show the new state */
let redrawCash: ((info: CashInfo) => void) | undefined;
export function setCashInfo(info: CashInfo) {
  redrawCash?.(info);
}
export function setWalletPayments(list: Payment[]) {
  payments = list;
  redrawPending?.();
}
const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** one deposit: what it is, how far the network (or bank) has got, and what happens next */
function payRow(d: Payment) {
  const what = d.method === 'card' ? 'Card' : `${esc(d.coin ?? '')} on ${esc(NETS[d.coin ?? '']?.find((n) => n.id === d.network)?.name ?? d.network ?? '')}`;
  if (d.status === 'completed')
    return `<div class="wl-pay done"><span class="wl-pay-ic">${tick}</span><div class="wl-pay-t"><b>${usd(d.amountUsd)}<span>${what}</span></b><small>Confirmed · in your balance</small></div></div>`;
  if (d.status === 'failed')
    return `<div class="wl-pay bad"><span class="wl-pay-ic">!</span><div class="wl-pay-t"><b>${usd(d.amountUsd)}<span>${what}</span></b><small>${esc(d.failReason ?? 'Not completed')}</small></div></div>`;
  const pct = Math.round((d.confirmations / Math.max(1, d.needed)) * 100);
  const step = d.method === 'card' ? 'Waiting for your bank to approve' : `${d.confirmations} of ${d.needed} confirmation${d.needed === 1 ? '' : 's'}`;
  return `<div class="wl-pay"><span class="wl-pay-ic spin">${d.method === 'card' ? '' : coin(d.coin ?? 'USDT')}</span><div class="wl-pay-t"><b>${usd(d.amountUsd)}<span>${what}</span></b>
    <div class="wl-bar"><i style="width:${Math.max(6, pct)}%"></i></div><small>${step}. It lands in your balance once ${d.method === 'card' ? 'approved' : 'confirmed'}.</small></div></div>`;
}
/** only deposits still on their way (two at most); the rest, and everything confirmed, is in the transaction history */
function pendingBlock() {
  const pend = payments.filter((d) => d.status === 'pending');
  if (!pend.length) return '';
  const more = pend.length - 2;
  return `<div class="wl-pend"><div class="wl-pend-h"><h3>On its way</h3><button class="wl-hist" data-view="txs" data-wl-hist>Transaction history</button></div>${pend.slice(0, 2).map(payRow).join('')}${more > 0 ? `<p class="wl-more">+${more} more on the way</p>` : ''}</div>`;
}

export function openWallet(ctx: WalletCtx, tab: 'deposit' | 'withdraw' | 'buy' | 'tip' | 'redeem' = 'deposit') {
  const st = { tab: (tab === 'buy' ? 'deposit' : tab) as typeof tab, cur: '' as string, net: '' as string, wcur: 'USDT', wnet: 'TRX', how: 'crypto' as 'crypto' | 'card' };
  const { panel, close } = modal(`<div class="wl" data-wl></div>`, { wide: true });
  panel.classList.add('wl-panel');
  const root = panel.querySelector<HTMLElement>('[data-wl]')!;
  const tabs = [
    ['deposit', 'Deposit'],
    ['withdraw', 'Withdraw'],
    ['tip', 'Tip'],
    ['redeem', 'Redeem'],
  ] as const;

  const select = (kind: 'cur' | 'net' | 'wcur' | 'wnet', label: string, value: string, items: { v: string; html: string }[], placeholder: string, disabled = false) => `
    <div class="wl-sel${disabled ? ' off' : ''}${value ? ' set' : ''}" data-sel="${kind}">
      <button class="wl-sel-b" data-open="${kind}" ${disabled ? 'disabled' : ''} aria-haspopup="listbox">${value ? label : `<span class="wl-ph">${placeholder}</span>`}${chev}</button>
      <div class="wl-menu" hidden role="listbox">${items.map((i) => `<button data-pick="${kind}" data-v="${i.v}" class="${i.v === value ? 'on' : ''}">${i.html}</button>`).join('')}</div>
    </div>`;
  const curItems = DEPOSIT_COINS.map((c) => ({ v: c, html: `${coin(c)}<b>${c}</b><span>${COIN_NAME[c] ?? ''}</span>` }));
  const curLabel = (c: string) => `${coin(c)}<b>${c}</b><span>${COIN_NAME[c] ?? ''}</span>`;
  const netItems = (c: string) => (NETS[c] ?? []).map((n) => ({ v: n.id, html: `<b>${n.id}</b><span>${n.name}</span>` }));
  const netOf = (c: string, id: string) => (NETS[c] ?? []).find((n) => n.id === id);

  function deposit() {
    const n = netOf(st.cur, st.net);
    const addr = n ? demoAddress(ctx.player, st.cur, n.id) : '';
    const tag = n?.tag ? String(100000 + (parseInt(addr.slice(-6).replace(/\D/g, '') || '0', 10) % 900000)) : '';
    // Real Site, no cashier yet: a test deposit runs the real flow (pending, then confirmations or the bank, then the balance)
    const tc = st.cur || 'USDT';
    const tn = netOf(tc, st.net) ?? netOf(tc, tc === 'USDT' ? 'TRX' : tc) ?? (NETS[tc] ?? [])[0];
    const how = st.how === 'card' ? 'A card deposit waits for your bank to approve it.' : `Test ${esc(tc)} on ${esc(tn?.name ?? '')}: it waits for ${tn?.conf ?? 1} network confirmation${tn?.conf === 1 ? '' : 's'}, like a real one.`;
    const test = ctx.deposit
      ? `${ctx.offer ? `<div class="wl-offer"><span class="wl-offer-k">Welcome offer</span><span>Deposit <b>$${ctx.offer.minUsd}+</b> and get <b>${ctx.offer.count} ${ctx.offer.kind === 'bets' ? 'free bets' : 'free spins'}</b> on ${esc(ctx.offer.gameName)}</span></div>` : ''}<div class="wl-test"><div class="wl-test-t"><b>Test deposit</b><small>No cashier is connected yet. ${how}</small></div>
          <div class="wl-how" role="radiogroup" aria-label="Pay with"><button role="radio" aria-checked="${st.how === 'crypto'}" data-how="crypto">Crypto</button><button role="radio" aria-checked="${st.how === 'card'}" data-how="card">Card</button></div>
          <div class="wl-test-amts">${[20, 50, 100, 250].map((v) => `<button data-td="${v}">$${v}</button>`).join('')}</div></div>`
      : '';
    // no cashier yet and cash requests on: ask for cash instead of a deposit address
    if (ctx.cash?.info.on && !ctx.deposit) return cashBlock();
    return `<div data-wl-pend>${pendingBlock()}</div>${test}
      <div class="wl-steps">
        <div class="wl-step"><i class="wl-n${st.cur ? ' on' : ''}">1</i>
          <div class="wl-grid2">
            <div><h3>Select Crypto</h3>${select('cur', st.cur ? curLabel(st.cur) : '', st.cur, curItems, `<span class="wl-stack">${coin('BTC')}${coin('ETH')}${coin('USDT')}</span>Select Crypto`)}</div>
            <div><h3 class="${st.cur ? '' : 'dim'}">Select Network</h3>${select('net', n ? `<b>${n.id}</b><span>${n.name}</span>` : '', st.net, netItems(st.cur), 'Select', !st.cur)}</div>
          </div>
        </div>
        <div class="wl-step"><i class="wl-n${n ? ' on' : ''}">2</i>
          <div>
            <h3 class="${n ? '' : 'dim'}">${n ? `${esc(st.cur)} Address` : 'Deposit Address'}</h3>
            <div class="wl-addr${n ? ' on' : ''}"><span data-addr>${esc(addr)}</span>${n ? '<em class="wl-demo">Demo</em>' : ''}<button data-copy="${esc(addr)}" ${n ? '' : 'disabled'} aria-label="Copy address">${copyIc}</button></div>
            ${tag ? `<div class="wl-addr on tag"><small>Destination tag</small><span>${tag}</span><button data-copy="${tag}" aria-label="Copy tag">${copyIc}</button></div>` : ''}
            <div class="wl-qrrow">
              <div class="wl-qr${n ? ' on' : ''}">${n ? qrSvg(addr) : `<img src="${esc(ctx.logo)}" alt="">`}</div>
              <div class="wl-warn${n ? ' full' : ''}">
                <p>${warnIc}${n ? `Send only ${esc(st.cur)} on the ${esc(n.id)} network.` : 'Please select a crypto to see your deposit address'}</p>
                ${n ? `<div><b>${esc(n.min)}</b> minimum deposit, ${n.conf} confirmation${n.conf === 1 ? '' : 's'} required. Credited to your balance in US dollars.${tag ? ' Include the destination tag or the deposit is lost.' : ''}<small>Demo wallet: this address isn't real, so don't send funds to it.</small></div>` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  /** the play-cash voucher: a printed note with a foil amount and a holographic strip; its stamp says where the request is */
  let justAsked = false;
  function cashBlock() {
    const c = ctx.cash!.info;
    const amt = `$${c.amountUsd.toLocaleString('en-US')}`;
    const when = (ms: number) => new Date(ms).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    const last = c.last;
    const s = last?.status === 'pending' ? 'wait' : last?.status === 'given' && c.nextAt ? 'given' : last?.status === 'declined' ? 'bad' : 'ready';
    const shown = s === 'given' ? usd(last!.givenUsd ?? last!.amountUsd).replace(/\.00$/, '') : amt;
    const stamp = s === 'wait' ? 'Requested' : s === 'given' ? 'Added' : s === 'bad' ? 'Not given' : '';
    const slam = justAsked && s !== 'ready' ? ' slam' : '';
    justAsked = false;
    const line = s === 'wait'
      ? `Asked ${when(last!.createdAt)}. ${c.mode === 'auto' ? 'It’s on its way.' : 'Our team adds it soon, and we’ll email you when it’s in.'}`
      : s === 'given'
        ? `${usd(last!.givenUsd ?? last!.amountUsd)} went into your balance ${when(last!.createdAt)}.`
        : s === 'bad'
          ? esc(last!.reason ?? 'Your last request wasn’t given. You can ask again.')
          : c.mode === 'auto' ? `Deposits open soon. Until then, tap below and ${amt} goes straight into your balance.` : `Deposits open soon. Until then, ask and our team adds ${amt} to your balance.`;
    const span = c.everyHours;
    const btn = s === 'given'
      ? `<button class="wl-cta vch-wait" disabled data-vch-next="${c.nextAt}" ${span ? `data-vch-span="${span * 3_600_000}"` : ''}><span>Ask again in <b data-vch-left>${left(c.nextAt)}</b></span><i class="vch-bar"><i data-vch-fill></i></i></button>`
      : s === 'wait'
        ? '<button class="wl-cta" disabled>Requested</button>'
        : `<button class="wl-cta" data-cash>Request ${amt}</button>`;
    return `${ctx.offer ? `<div class="wl-offer"><span class="wl-offer-k">Welcome offer</span><span>Your first <b>$${ctx.offer.minUsd}+</b> gets <b>${ctx.offer.count} ${ctx.offer.kind === 'bets' ? 'free bets' : 'free spins'}</b> on ${esc(ctx.offer.gameName)}</span></div>` : ''}
      <div class="wl-cash">
        <div class="vch s-${s}${slam}" data-vch aria-hidden="true">
          <i class="vch-sweep"></i>
          <div class="vch-l"><span class="vch-k">Play cash</span><b class="vch-amt">${shown}</b><span class="vch-by">${esc(ctx.brandName ?? 'Raw Casino')}</span></div>
          <div class="vch-strip"><span>${Array(8).fill(esc((ctx.brandName ?? 'Raw Casino').toUpperCase())).join(' · ')}</span></div>
          ${stamp ? `<span class="vch-stamp">${stamp}</span>` : ''}
        </div>
        <h3>${s === 'given' ? 'It’s in your balance' : s === 'wait' ? 'Request sent' : `Get ${amt} to play with`}</h3>
        <p>${line}</p>
        ${btn}
      </div>`;
  }
  /** "58:12" or "2h 05m" until the next ask */
  function left(at: number) {
    const ms = Math.max(0, at - Date.now());
    const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), sec = Math.floor((ms % 60_000) / 1000);
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(sec).padStart(2, '0')}`;
  }
  // the countdown on the button ticks while the wallet is open; at zero the voucher is ready again
  const cashTick = window.setInterval(() => {
    if (!document.body.contains(panel)) return window.clearInterval(cashTick);
    const b = root.querySelector<HTMLElement>('[data-vch-next]');
    if (!b) return;
    const at = Number(b.dataset.vchNext);
    if (Date.now() >= at && ctx.cash) {
      ctx.cash.info = { ...ctx.cash.info, nextAt: 0, last: null };
      return draw();
    }
    const l = b.querySelector('[data-vch-left]');
    if (l) l.textContent = left(at);
    const span = Number(b.dataset.vchSpan || 0);
    const f = b.querySelector<HTMLElement>('[data-vch-fill]');
    if (f && span) f.style.transform = `scaleX(${Math.min(1, Math.max(0, 1 - (at - Date.now()) / span))})`;
  }, 1000);

  function withdraw() {
    const n = netOf(st.wcur, st.wnet);
    const bal = ctx.balance;
    // no cashier yet: nothing to pay out with, so the tab says so plainly instead of offering a form that can't work
    if (ctx.cash?.info.withdrawalsOff)
      return `<div class="wl-off"><span class="wl-off-ic">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z"/></svg>'}</span>
        <h3>Withdrawals aren’t open yet</h3>
        <p>We’re connecting our cashier. Until then you can play with your balance of <b>${ctx.amount(bal)}</b>, and it stays safe in your account.</p></div>`;
    return `
      <div class="wl-steps">
        <div class="wl-step"><i class="wl-n on">1</i>
          <div class="wl-grid2">
            <div><h3>Select Crypto</h3>${select('wcur', curLabel(st.wcur), st.wcur, curItems, 'Select Crypto')}</div>
            <div><h3>Select Network</h3>${select('wnet', n ? `<b>${n.id}</b><span>${n.name}</span>` : '', st.wnet, netItems(st.wcur), 'Select')}</div>
          </div>
        </div>
        <div class="wl-step"><i class="wl-n${n ? ' on' : ''}">2</i>
          <div class="wl-form">
            <label><h3>${esc(st.wcur)} Address</h3><input class="wl-in" data-waddr placeholder="Paste your ${esc(st.wcur)} address" autocomplete="off" spellcheck="false"></label>
            <label><h3>Amount <small>Balance ${ctx.amount(bal)}</small></h3>
              <div class="wl-amt"><span class="wl-usd">$</span><input class="wl-in" data-wamt inputmode="decimal" placeholder="0.00"><button data-max>Max</button></div></label>
            <p class="wl-note">Paid out in ${esc(st.wcur)} at the rate when it's sent.</p>
            <label class="wl-code" data-wcode hidden><h3>Code from your authenticator app</h3><input class="wl-in" data-wcodein inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"></label>
            <button class="wl-cta" data-wsend>Withdraw</button>
            <p class="wl-note">${ctx.withdraw ? 'Our team checks every withdrawal before it’s sent. You can cancel it until then.' : 'Withdrawals go through the operator’s cashier. This demo wallet doesn’t send funds.'}</p>
            ${(ctx.withdrawals ?? []).length ? `<div class="wl-pend"><div class="wl-pend-h"><h3>Your withdrawals</h3></div>${ctx.withdrawals!.slice(0, 4).map((x) => `<div class="wl-pay${x.status === 'completed' ? ' done' : x.status === 'rejected' ? ' bad' : ''}"><span class="wl-pay-ic">${x.status === 'completed' ? tick : x.status === 'rejected' ? '!' : '…'}</span><div class="wl-pay-t"><b>${usd(x.amountUsd)}<span>${x.status === 'pending' ? 'Being checked' : x.status === 'completed' ? 'Sent' : x.status === 'rejected' ? 'Not sent: back in your balance' : 'Cancelled'}</span></b><small>${x.rejectReason ? esc(x.rejectReason) : new Date(x.createdAt).toLocaleString()}</small></div>${x.status === 'pending' && ctx.cancelWithdrawal ? `<button class="wl-hist" data-wcancel="${esc(x.id)}">Cancel</button>` : ''}</div>`).join('')}</div>` : ''}
          </div>
        </div>
      </div>`;
  }

  const simple = (title: string, body: string) => `<div class="wl-simple"><h3>${title}</h3>${body}</div>`;
  const views: Record<string, () => string> = {
    deposit,
    withdraw,
    buy: () =>
      simple(
        'Buy Crypto',
        `<p class="wl-note">Buy crypto and it lands straight in your ${esc(ctx.brandName ?? 'Raw Casino')} wallet. Operators connect their own on-ramp partner here.</p>
        <div class="wl-amt"><span class="wl-usd">$</span><input class="wl-in" inputmode="decimal" placeholder="Amount"><span class="wl-cur">USD</span></div>
        <button class="wl-cta" data-soon="Buying crypto">Continue</button>`,
      ),
    tip: () =>
      simple(
        'Send a Tip',
        `<label class="wl-who"><h3>Username</h3><input class="wl-in" data-tipto placeholder="Who are you tipping?" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="wl-who-list" aria-autocomplete="list"><div class="wl-who-list" id="wl-who-list" role="listbox" data-tiplist hidden></div></label>
        <label><h3>Amount</h3><div class="wl-amt"><span class="wl-usd">$</span><input class="wl-in" data-tipamt inputmode="decimal" placeholder="0.00"><span class="wl-cur">USD</span></div></label>
        <p class="wl-err" data-tip-err role="alert" hidden></p>
        <button class="wl-cta" data-tipsend>Send Tip</button>
        <p class="wl-note">Goes straight to their balance and can’t be undone. $1 to $1,000 a tip, up to $500 a day. You need a confirmed email and your mobile number on your account.</p>`,
      ),
    redeem: () =>
      simple(
        'Redeem a Code',
        `<p class="wl-note">Got a bonus or promo code? Enter it here.</p>
        <input class="wl-in" data-code placeholder="Enter code" autocomplete="off" spellcheck="false" autocapitalize="characters">
        <p class="wl-err" data-code-err role="alert" hidden></p>
        <button class="wl-cta" data-redeem>Redeem</button>`,
      ),
  };

  function draw() {
    root.innerHTML = `
      <div class="wl-top">
        <div class="wl-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" class="${st.tab === k ? 'on' : ''}" aria-selected="${st.tab === k}">${l}</button>`).join('')}</div>
      </div>
      <div class="wl-body">${views[st.tab]!()}</div>`;
  }
  draw();
  // deposits on their way update in place while the wallet is open
  redrawPending = () => {
    const el = root.querySelector('[data-wl-pend]');
    if (el) el.innerHTML = pendingBlock();
  };
  redrawCash = (info) => {
    if (!document.body.contains(panel) || !ctx.cash) return;
    ctx.cash.info = info;
    if (st.tab === 'deposit') draw();
  };
  // Tip: usernames show as you type (a short pause between keystrokes, so it doesn't ask on every letter)
  let whoTimer = 0, whoSeq = 0, whoPick = -1;
  const whoList = () => root.querySelector<HTMLElement>('[data-tiplist]');
  const whoClose = () => {
    const l = whoList();
    if (l) l.hidden = true;
    root.querySelector('[data-tipto]')?.setAttribute('aria-expanded', 'false');
    whoPick = -1;
  };
  const whoMark = () => whoList()?.querySelectorAll<HTMLElement>('[data-who]').forEach((b, n) => b.setAttribute('aria-selected', String(n === whoPick)));
  root.addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement;
    if (!inp.matches('[data-tipto]')) return;
    clearTimeout(whoTimer);
    const q = inp.value.trim().replace(/^@/, '');
    if (q.length < 2 || !ctx.findPlayers) return whoClose();
    whoTimer = window.setTimeout(async () => {
      const seq = ++whoSeq;
      const hits = await ctx.findPlayers!(q).catch(() => [] as { name: string }[]);
      const l = whoList();
      if (seq !== whoSeq || !l || inp.value.trim().replace(/^@/, '') !== q) return;
      const mark = (n: string) => {
        const i = n.toLowerCase().indexOf(q.toLowerCase());
        return i < 0 ? esc(n) : `${esc(n.slice(0, i))}<b>${esc(n.slice(i, i + q.length))}</b>${esc(n.slice(i + q.length))}`;
      };
      l.innerHTML = hits.length
        ? hits.map((h) => `<button type="button" role="option" aria-selected="false" data-who="${esc(h.name)}"><i>${esc(h.name[0]!.toUpperCase())}</i><span>${mark(h.name)}</span></button>`).join('')
        : `<p class="wl-who-none">No player called “${esc(q)}”</p>`;
      l.hidden = false;
      whoPick = -1;
      inp.setAttribute('aria-expanded', 'true');
    }, 160);
  });
  root.addEventListener('keydown', (e) => {
    const inp = e.target as HTMLInputElement;
    if (!inp.matches('[data-tipto]')) return;
    const opts = [...(whoList()?.querySelectorAll<HTMLElement>('[data-who]') ?? [])];
    if (whoList()?.hidden || !opts.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      whoPick = (whoPick + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
      whoMark();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      inp.value = (opts[Math.max(0, whoPick)] ?? opts[0]!).dataset.who!;
      whoClose();
    } else if (e.key === 'Escape') whoClose();
  });
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-who]');
    if (b) {
      const inp = root.querySelector<HTMLInputElement>('[data-tipto]');
      if (inp) inp.value = b.dataset.who!;
      whoClose();
    } else if (!(e.target as HTMLElement).closest('.wl-who')) whoClose();
  });
  panel.closest('.modal')?.addEventListener('transitionend', () => {
    if (!document.body.contains(panel)) redrawPending = redrawCash = undefined;
  });

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    // the history opens in the lobby: the wallet closes and the click carries on to the page
    if (t.closest('[data-wl-hist]')) return close();
    const hw = t.closest<HTMLElement>('[data-how]');
    if (hw) {
      st.how = hw.dataset.how === 'card' ? 'card' : 'crypto';
      return draw();
    }
    const cb = t.closest<HTMLButtonElement>('[data-cash]');
    if (cb && ctx.cash) {
      cb.disabled = true;
      root.querySelector('[data-vch]')?.classList.add('asking');
      void ctx.cash
        .request()
        .then((info) => {
          ctx.cash!.info = info;
          justAsked = true;
          draw();
        })
        .catch((er) => {
          cb.disabled = false;
          toast(errMsg(er), 'err');
        });
      return;
    }
    const td = t.closest<HTMLButtonElement>('[data-td]');
    if (td && ctx.deposit) {
      root.querySelectorAll<HTMLButtonElement>('[data-td]').forEach((b) => (b.disabled = true));
      const c = st.cur || 'USDT';
      const n = netOf(c, st.net) ?? netOf(c, c === 'USDT' ? 'TRX' : c) ?? (NETS[c] ?? [])[0];
      void ctx
        .deposit(Number(td.dataset.td), { method: st.how, coin: c, network: n?.id ?? c })
        .then(() => {
          root.querySelectorAll<HTMLButtonElement>('[data-td]').forEach((b) => (b.disabled = false));
          root.querySelector('.wl-body')?.scrollTo({ top: 0, behavior: 'smooth' });
        })
        .catch((er) => {
          root.querySelectorAll<HTMLButtonElement>('[data-td]').forEach((b) => (b.disabled = false));
          toast(errMsg(er), 'err');
        });
      return;
    }
    const tb = t.closest<HTMLElement>('[data-tab]');
    if (tb) {
      st.tab = tb.dataset.tab as typeof st.tab;
      return draw();
    }
    const op = t.closest<HTMLElement>('[data-open]');
    if (op) {
      const menu = op.parentElement!.querySelector<HTMLElement>('.wl-menu')!;
      const show = menu.hidden === true;
      root.querySelectorAll<HTMLElement>('.wl-menu').forEach((m) => (m.hidden = true));
      root.querySelectorAll('.wl-sel').forEach((s) => s.classList.remove('open'));
      menu.hidden = !show;
      op.parentElement!.classList.toggle('open', show);
      return;
    }
    const pk = t.closest<HTMLElement>('[data-pick]');
    if (pk) {
      const v = pk.dataset.v!;
      const k = pk.dataset.pick!;
      if (k === 'cur') {
        st.cur = v;
        const nets = NETS[v] ?? [];
        st.net = nets.length === 1 ? nets[0]!.id : '';
      } else if (k === 'net') st.net = v;
      else if (k === 'wcur') {
        st.wcur = v;
        const nets = NETS[v] ?? [];
        st.wnet = nets.length === 1 ? nets[0]!.id : '';
      } else st.wnet = v;
      return draw();
    }
    const cp = t.closest<HTMLElement>('[data-copy]');
    if (cp && cp.dataset.copy) {
      void navigator.clipboard?.writeText(cp.dataset.copy).then(
        () => toast('Paste it into your wallet app.', 'ok', { title: 'Address copied' }),
        () => toast("Couldn't copy, select it instead", 'err'),
      );
      return;
    }
    if (t.closest('[data-max]')) {
      const i = root.querySelector<HTMLInputElement>('[data-wamt]');
      if (i) i.value = (ctx.balance / 1_000_000).toFixed(2);
      return;
    }
    const wc = t.closest<HTMLElement>('[data-wcancel]');
    if (wc && ctx.cancelWithdrawal) {
      void ctx.cancelWithdrawal(wc.dataset.wcancel!).then(() => close()).catch((er) => toast(String((er as Error).message ?? er), 'err'));
      return;
    }
    if (t.closest('[data-wsend]')) {
      if (!st.wnet) return toast('Pick a network first', 'err');
      const address = root.querySelector<HTMLInputElement>('[data-waddr]')!.value.trim();
      if (!address) return toast(`Paste a ${st.wcur} address`, 'err');
      if (!ctx.withdraw) return toast('This is a play-money wallet.', 'info', { title: 'Withdrawals are off' });
      const amt = Number(root.querySelector<HTMLInputElement>('[data-wamt]')!.value.replace(',', '.'));
      if (!(amt > 0)) return toast('Enter an amount', 'err');
      const codeBox = root.querySelector<HTMLElement>('[data-wcode]')!;
      const code = codeBox.hidden ? undefined : root.querySelector<HTMLInputElement>('[data-wcodein]')!.value.trim();
      const btn = t.closest<HTMLButtonElement>('[data-wsend]')!;
      btn.disabled = true;
      void ctx.withdraw(amt, { coin: st.wcur, network: st.wnet, address, code })
        .then(() => close())
        .catch((er: { code?: string; message?: string }) => {
          if (er.code === 'TFA_REQUIRED') {
            codeBox.hidden = false;
            // a code by text says where it went; the label follows
            if (/texted/i.test(er.message ?? '')) codeBox.querySelector('h3')!.textContent = 'Code from the text we sent';
            root.querySelector<HTMLInputElement>('[data-wcodein]')!.focus();
          }
          toast(er.message ?? 'Couldn’t send that', 'err');
        })
        .finally(() => (btn.disabled = false));
      return;
    }
    if (t.closest('[data-tipsend]')) {
      const to = root.querySelector<HTMLInputElement>('[data-tipto]')!;
      const amt = root.querySelector<HTMLInputElement>('[data-tipamt]')!;
      const err = root.querySelector<HTMLElement>('[data-tip-err]')!;
      const fail = (m: string, el: HTMLInputElement) => {
        err.textContent = m;
        err.hidden = false;
        el.setAttribute('aria-invalid', 'true');
        el.focus();
      };
      err.hidden = true;
      to.removeAttribute('aria-invalid');
      amt.removeAttribute('aria-invalid');
      const who = to.value.trim().replace(/^@/, '');
      const usd = Number(amt.value.replace(/[^0-9.]/g, ''));
      if (!who) return fail('Who are you tipping? Type their username.', to);
      if (!(usd >= 1)) return fail('The smallest tip is $1.', amt);
      if (!ctx.sendTip) return fail('Sign in to send tips.', to);
      const btn = t.closest<HTMLButtonElement>('[data-tipsend]')!;
      btn.disabled = true;
      void ctx
        .sendTip(who, usd)
        .then((r) => {
          ctx.balance = r.balance;
          const body = root.querySelector<HTMLElement>('.wl-simple');
          if (body) body.innerHTML = `<div class="wl-off wl-won"><span class="wl-off-ic">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.6 16.2 5.4 12l-1.4 1.4 5.6 5.6 10.4-10.4-1.4-1.4z"/></svg>'}</span><h3>Tip sent</h3><p><b>${esc(ctx.amount(Math.round(r.amountUsd * 1_000_000)))}</b> is in ${esc(r.to)}’s balance. They’ve been told it’s from you.</p></div>`;
        })
        .catch((er: unknown) => fail(errMsg(er), amt))
        .finally(() => (btn.disabled = false));
      return;
    }
    const soon = t.closest<HTMLElement>('[data-soon]');
    if (soon) return toast(`${soon.dataset.soon} come from the operator's cashier (demo)`, 'info');
    if (t.closest('[data-redeem]')) {
      const inp = root.querySelector<HTMLInputElement>('[data-code]')!;
      const err = root.querySelector<HTMLElement>('[data-code-err]');
      const v = inp.value.trim();
      const fail = (m: string) => {
        if (err) (err.textContent = m), (err.hidden = false);
        inp.setAttribute('aria-invalid', 'true');
        inp.focus();
      };
      if (err) err.hidden = true;
      inp.removeAttribute('aria-invalid');
      if (!v) return fail('Enter a code.');
      if (!ctx.redeem) return fail('Sign in to use a promo code.');
      const btn = t.closest<HTMLButtonElement>('[data-redeem]')!;
      btn.disabled = true;
      void ctx
        .redeem(v)
        .then((r) => {
          inp.value = '';
          const body = root.querySelector<HTMLElement>('.wl-simple');
          if (body) body.innerHTML = `<div class="wl-off wl-won"><span class="wl-off-ic">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.6 16.2 5.4 12l-1.4 1.4 5.6 5.6 10.4-10.4-1.4-1.4z"/></svg>'}</span><h3>Code applied</h3><p><b>${esc(r.what)}</b> ${r.kind === 'cash' ? 'is in your balance.' : 'are waiting for you in Rewards.'}</p></div>`;
        })
        .catch((er: unknown) => fail(errMsg(er)))
        .finally(() => (btn.disabled = false));
      return;
    }
    if (!t.closest('.wl-sel')) {
      root.querySelectorAll<HTMLElement>('.wl-menu').forEach((m) => (m.hidden = true));
      root.querySelectorAll('.wl-sel').forEach((s) => s.classList.remove('open'));
    }
  });
  return close;
}
