/**
 * Wallet modal (Rainbet-style): Deposit · Withdraw · Buy · Tip · Redeem.
 * Demo build: there is no cashier behind it, so addresses are clearly marked as
 * demo and money-moving buttons explain that the operator's cashier plugs in here.
 */
import qrcode from 'qrcode-generator';
import { coin } from '../../../packages/shell/src/icons.js';
import { errMsg, esc, modal, toast } from './ui.js';

type Net = { id: string; name: string; min: string; conf: number; tag?: boolean };

export const COIN_NAME: Record<string, string> = { USDT: 'Tether', USDC: 'USD Coin', BTC: 'Bitcoin', ETH: 'Ethereum', LTC: 'Litecoin', SOL: 'Solana', DOGE: 'Dogecoin', BCH: 'Bitcoin Cash', XRP: 'XRP', TRX: 'TRON' };

const NETS: Record<string, Net[]> = {
  USDT: [
    { id: 'ETH', name: 'Ethereum (ERC20)', min: '10 USDT', conf: 12 },
    { id: 'TRX', name: 'Tron (TRC20)', min: '5 USDT', conf: 20 },
    { id: 'BSC', name: 'BNB Smart Chain (BEP20)', min: '5 USDT', conf: 15 },
    { id: 'SOL', name: 'Solana', min: '5 USDT', conf: 1 },
  ],
  USDC: [
    { id: 'ETH', name: 'Ethereum (ERC20)', min: '10 USDC', conf: 12 },
    { id: 'SOL', name: 'Solana', min: '5 USDC', conf: 1 },
    { id: 'BSC', name: 'BNB Smart Chain (BEP20)', min: '5 USDC', conf: 15 },
  ],
  BTC: [{ id: 'BTC', name: 'Bitcoin', min: '0.0001 BTC', conf: 1 }],
  ETH: [
    { id: 'ETH', name: 'Ethereum (ERC20)', min: '0.005 ETH', conf: 12 },
    { id: 'BASE', name: 'Base', min: '0.002 ETH', conf: 10 },
  ],
  LTC: [{ id: 'LTC', name: 'Litecoin', min: '0.01 LTC', conf: 3 }],
  SOL: [{ id: 'SOL', name: 'Solana', min: '0.05 SOL', conf: 1 }],
  DOGE: [{ id: 'DOGE', name: 'Dogecoin', min: '20 DOGE', conf: 6 }],
  BCH: [{ id: 'BCH', name: 'Bitcoin Cash', min: '0.005 BCH', conf: 3 }],
  XRP: [{ id: 'XRP', name: 'XRP Ledger', min: '5 XRP', conf: 1, tag: true }],
  TRX: [{ id: 'TRX', name: 'Tron (TRC20)', min: '20 TRX', conf: 20 }],
};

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

export type WalletCtx = {
  player: string;
  /** the dollar balance, in micros */
  balance: number;
  logo: string;
  /** the white-label name, for "lands in your … wallet" */
  brandName?: string;
  amount: (micros: number) => string;
  /** Real Site with no cashier yet: a logged test deposit (resolves once it's in the balance) */
  testDeposit?: (usd: number) => Promise<void>;
  /** the welcome offer, while the player hasn't deposited yet */
  offer?: { count: number; gameName: string; minUsd: number };
};

export function openWallet(ctx: WalletCtx, tab: 'deposit' | 'withdraw' | 'buy' | 'tip' | 'redeem' = 'deposit') {
  const st = { tab, cur: '' as string, net: '' as string, wcur: 'USDT', wnet: 'TRX' };
  const { panel, close } = modal(`<div class="wl" data-wl></div>`, { wide: true });
  panel.classList.add('wl-panel');
  const root = panel.querySelector<HTMLElement>('[data-wl]')!;
  const tabs = [
    ['deposit', 'Deposit'],
    ['withdraw', 'Withdraw'],
    ['buy', 'Buy'],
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
    // Real Site, no cashier yet: one tap puts test money in, logged as a deposit (the first is the FTD)
    const test = ctx.testDeposit
      ? `${ctx.offer ? `<div class="wl-offer"><span class="wl-offer-k">Welcome offer</span><span>Deposit <b>$${ctx.offer.minUsd}+</b> and get <b>${ctx.offer.count} free spins</b> on ${esc(ctx.offer.gameName)}</span></div>` : ''}<div class="wl-test"><div class="wl-test-t"><b>Test deposit</b><small>No cashier is connected yet. This adds test money and is logged as a deposit, like a real one.</small></div>
          <div class="wl-test-amts">${[20, 50, 100, 250].map((v) => `<button data-td="${v}">$${v}</button>`).join('')}</div></div>`
      : '';
    return `${test}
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

  function withdraw() {
    const n = netOf(st.wcur, st.wnet);
    const bal = ctx.balance;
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
            <button class="wl-cta" data-wsend>Withdraw</button>
            <p class="wl-note">Withdrawals go through the operator's cashier. This demo wallet doesn't send funds.</p>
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
        `<p class="wl-note">Buy crypto and it lands straight in your ${esc(ctx.brandName ?? 'Slotzi')} wallet. Operators connect their own on-ramp partner here.</p>
        <div class="wl-amt"><span class="wl-usd">$</span><input class="wl-in" inputmode="decimal" placeholder="Amount"><span class="wl-cur">USD</span></div>
        <button class="wl-cta" data-soon="Buying crypto">Continue</button>`,
      ),
    tip: () =>
      simple(
        'Send a Tip',
        `<label><h3>Username</h3><input class="wl-in" placeholder="Who are you tipping?" autocomplete="off"></label>
        <label><h3>Amount</h3><div class="wl-amt"><span class="wl-usd">$</span><input class="wl-in" inputmode="decimal" placeholder="0.00"><span class="wl-cur">USD</span></div></label>
        <button class="wl-cta" data-soon="Tips">Send Tip</button>`,
      ),
    redeem: () =>
      simple(
        'Redeem a Code',
        `<p class="wl-note">Got a bonus or promo code? Enter it here.</p>
        <input class="wl-in" data-code placeholder="Enter code" autocomplete="off" spellcheck="false">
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

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const td = t.closest<HTMLButtonElement>('[data-td]');
    if (td && ctx.testDeposit) {
      root.querySelectorAll<HTMLButtonElement>('[data-td]').forEach((b) => (b.disabled = true));
      void ctx
        .testDeposit(Number(td.dataset.td))
        .then(close)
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
    if (t.closest('[data-wsend]')) {
      if (!st.wnet) return toast('Pick a network first', 'err');
      if (!root.querySelector<HTMLInputElement>('[data-waddr]')!.value.trim()) return toast(`Paste a ${st.wcur} address`, 'err');
      return toast('This is a play-money wallet.', 'info', { title: 'Withdrawals are off' });
    }
    const soon = t.closest<HTMLElement>('[data-soon]');
    if (soon) return toast(`${soon.dataset.soon} come from the operator's cashier (demo)`, 'info');
    if (t.closest('[data-redeem]')) {
      const v = root.querySelector<HTMLInputElement>('[data-code]')!.value.trim();
      return toast(v ? `Code "${v}" isn't valid` : 'Enter a code', 'err');
    }
    if (!t.closest('.wl-sel')) {
      root.querySelectorAll<HTMLElement>('.wl-menu').forEach((m) => (m.hidden = true));
      root.querySelectorAll('.wl-sel').forEach((s) => s.classList.remove('open'));
    }
  });
  return close;
}
