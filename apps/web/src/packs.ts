/**
 * Booster packs in the lobby: the shop row and page, a pack's page (what's inside, odds,
 * buy 1/3/5, try free), tearing the pack open, the prize reel, and the prize: play it now
 * (the game opens with the bonus on), sell it back, or open the next pack.
 */
import { sfx } from '../../../packages/shell/src/sfx.js';
import fireConfetti from 'canvas-confetti';
import './packs.css';
import type { PlatformClient } from '../../../packages/platform/src/client.js';
import { freeWord, modeName } from '../../../packages/platform/src/packs.js';
/** Free spins / Free bets / Free cards, as the game calls them */
const freeName = (gameId: string, cap = true) => `${cap ? 'Free' : 'free'} ${freeWord(gameId)}`;
import { errMsg, esc, toast } from './ui.js';

export interface ShopPrize {
  id: string; gameId: string; gameName: string; kind: 'spins' | 'bonus'; mode: string; count: number; bet: number; value: number; worth: number; chance: number; tier: number; title: string;
}
export interface ShopPack {
  id: string; name: string; label: string; blurb: string; art: string; color: string; sellBack: number; price: number; currency: string; rtp: number; top: number; prizes: ShopPrize[];
}
export interface Opened {
  id: string; packId: string; packName: string; gameId: string; title: string; tier: number; chance: number; currency: string; value: number; sellValue: number;
  worth?: number; status: 'unclaimed' | 'redeemed' | 'sold'; demo?: boolean; createdAt: number;
  /** Play was pressed but its spins wait behind another set: still in Your prizes, still sellable */
  waiting?: boolean; grantId?: string; left?: number; started?: boolean; queued?: boolean;
  prize: { id: string; gameId: string; kind: 'spins' | 'bonus'; mode: string; count: number; bet: number };
  serverSeed: string; serverSeedHash: string; clientSeed: string; nonce: number; ticket: number;
}

export interface PackCtx {
  api: () => PlatformClient;
  player: () => string;
  currency: () => string;
  /** the white-label logo, for the pack's top band */
  logo: () => string;
  /** art for a game: promo banner (landscape) */
  promo: (gameId: string) => string | undefined;
  setBalance: (micros: number) => void;
  launch: (gameId: string, grantId?: string) => void;
  /** free spins play one set at a time: true when nothing else is under way on the game, or the player chose to go on */
  finishFirst: (gameId: string, next: { title: string; sub: string }, excludeId?: string, laterLabel?: string) => Promise<false | 'now' | 'after'>;
  /** lobby was re-rendered (e.g. prizes changed) */
  changed: () => void;
}

const M = 1_000_000;
let ctx: PackCtx;
export let shop: ShopPack[] = [];
export let prizes: Opened[] = [];

const usdLike = (c: string) => /^(USD|USDT|USDC)$/i.test(c);
export const cash = (m: number, c = ctx?.currency() ?? 'USDT') => {
  const v = m / M;
  return usdLike(c) ? `$${v.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${v.toLocaleString('en', { maximumFractionDigits: 8 })} ${c}`;
};
const pctText = (x: number) => (x >= 0.1 ? `${(x * 100).toFixed(0)}%` : x >= 0.01 ? `${(x * 100).toFixed(1)}%` : `${(x * 100).toFixed(2)}%`);
const TIER = ['', 'Legendary', 'Epic', 'Rare', 'Common'];
/** packs whose painted art already carries the game's logo */
const LOGO_IN_ART = new Set(['power-monger', 'lantern-lode']);

sfx.preload();

export function initPacks(c: PackCtx) {
  ctx = c;
  // the pouch outline and foil, resolved against the page (CSS custom properties keep the URL as written)
  const root = document.documentElement.style;
  root.setProperty('--pk-mask', `url("${new URL('packs/mask.png', document.baseURI).href}")`);
  root.setProperty('--pk-foil', `url("${new URL('packs/foil.png', document.baseURI).href}")`);
  root.setProperty('--pk-holo', `url("${new URL('packs/holo.jpg', document.baseURI).href}")`);
  root.setProperty('--bp-topo', `url("${new URL('packs/topo.svg', document.baseURI).href}")`);
  root.setProperty('--pk-etch', `url("${new URL('packs/etch.png', document.baseURI).href}")`);
}

export async function loadPacks() {
  try {
    shop = await ctx.api().call<ShopPack[]>('lobby', 'packs', { currency: ctx.currency() });
  } catch {
    shop = [];
  }
  await loadPrizes();
}

export async function loadPrizes() {
  try {
    prizes = await ctx.api().call<Opened[]>('lobby', 'myPacks', { playerId: ctx.player() });
  } catch {
    prizes = [];
  }
}

export const unclaimed = () => prizes.filter((p) => p.status === 'unclaimed' || (p.status === 'redeemed' && p.waiting));

// ------------------------------------------------------------------ the pack itself

/** a pack, as a pouch: painted art, the casino's seal band, title and strip, foil and crimps */
export function packHtml(p: ShopPack, cls = '') {
  const title = LOGO_IN_ART.has(p.id) ? '' : `<div class="pk-title">${esc(p.name.toUpperCase())}</div>`;
  return `<div class="pk ${cls}" style="--pk:${esc(p.color)}" data-pk="${esc(p.id)}">
    <div class="pk-main">
      <img class="pk-art" src="${esc(p.art)}" alt="" draggable="false" decoding="async">
      <div class="pk-shade"></div>
      ${title}
      <div class="pk-strip"><span>${esc(p.label)}</span></div>
      <img class="pk-logo" src="${esc(ctx.logo())}" alt="" draggable="false">
      <div class="pk-tag">${cash(p.price, p.currency)}</div>
      <div class="pk-seal-b"></div>
      <div class="pk-foil"></div>
      <div class="pk-holo"></div>
      <div class="pk-gloss"></div>
      <div class="pk-light"></div>
    </div>
    <div class="pk-top">
      <img class="pk-art pk-art-top" src="${esc(p.art)}" alt="" draggable="false">
      <div class="pk-band"></div>
      <div class="pk-foil"></div>
      <div class="pk-holo"></div>
      <div class="pk-gloss"></div>
    </div>
  </div>`;
}

/** a promo printed on a booster pack (the welcome offer): same foil, seals, holo and glare as the shop packs */
export function promoPack(o: { art: string; title: string; label: string; tag: string; color?: string }) {
  return `<div class="pk pk-promo" style="--pk:${esc(o.color ?? '#8b5cf6')}">
    <div class="pk-main">
      <img class="pk-art" src="${esc(o.art)}" alt="" draggable="false" decoding="async">
      <div class="pk-shade"></div>
      <div class="pk-title">${o.title}</div>
      <div class="pk-strip"><span>${esc(o.label)}</span></div>
      <img class="pk-logo" src="${esc(ctx.logo())}" alt="" draggable="false">
      <div class="pk-tag">${esc(o.tag)}</div>
      <div class="pk-seal-b"></div>
      <div class="pk-foil"></div>
      <div class="pk-holo"></div>
      <div class="pk-gloss"></div>
    </div>
    <div class="pk-top">
      <img class="pk-art pk-art-top" src="${esc(o.art)}" alt="" draggable="false">
      <div class="pk-band"></div>
      <div class="pk-foil"></div>
      <div class="pk-gloss"></div>
    </div>
  </div>`;
}
/** let a pack tilt and catch the light under the pointer */
export function tiltPack(el: HTMLElement, max = 14) {
  tilt(el, max);
}

/** shop card: the pack, then its name and price */
export function packCard(p: ShopPack) {
  return `<button class="pk-card" data-open-pack="${esc(p.id)}" aria-label="${esc(p.name)} pack, ${cash(p.price)}">
    ${packHtml(p, 'pk-sm')}
    <span class="pk-kicker">Booster pack</span>
    <b class="pk-name">${esc(p.name)}</b>
    <span class="pk-price">${cash(p.price)}</span>
  </button>`;
}

/** pointer tilt and a moving foil highlight */
function tilt(el: HTMLElement, max = 12) {
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--rx', `${(0.5 - y) * max}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * max}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  };
  const leave = () => {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '30%');
    el.style.setProperty('--my', '20%');
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
}

export function bindShop(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.pk-card .pk').forEach((el) => tilt(el, 22));
}

// ------------------------------------------------------------------ prizes

/** the painted piece that stands for a prize: the game's hero for spins, the bonus's own symbol for a bonus */
const CUT: Record<string, Record<string, string>> = {
  'thunder-wheel': { base: 'art/thunder-wheel/banner.png', bonusBuy: 'games/thunder-wheel/art/B.png', buyCoins: 'games/thunder-wheel/art/C.png', buyCharged: 'games/thunder-wheel/art/H2.png', buySurge: 'games/thunder-wheel/art/B.png' },
  'lantern-lode': { base: 'games/lantern-lode/art/digby_cheer.png', motherLode: 'games/lantern-lode/art/cart_lit.png' },
};
export const prizeCut = (gameId: string, mode: string) => CUT[gameId]?.[mode] ?? CUT[gameId]?.base;

/** a prize card for the reel: a stage lit in its tier colour, the painted piece, what it is */
function prizeCard(x: { gameId: string; kind: string; mode: string; count: number; bet: number; title: string; tier: number }, cur: string) {
  const art = ctx.promo(x.gameId);
  const cut = prizeCut(x.gameId, x.mode);
  const [what, game] = x.title.split(': ');
  const head = x.kind === 'spins' ? `${x.count} × ${cash(x.bet, cur)}` : what!.replace(/ at .*/, '');
  const sub = x.kind === 'spins' ? freeName(x.gameId) : `Bonus · ${cash(x.bet, cur)} bet`;
  return `<div class="pz t${x.tier}">
    ${art ? `<img class="pz-bg" src="${esc(art)}" alt="" draggable="false">` : ''}
    <div class="pz-shade"></div>
    <div class="pz-foil"></div><div class="pz-glint"></div>
    ${cut ? `<img class="pz-cut${x.kind === 'spins' ? ' hero' : ''}" src="${esc(cut)}" alt="" draggable="false">` : ''}
    <div class="pz-txt"><span class="pz-tier">${TIER[x.tier]}</span><b>${esc(head)}</b><span>${esc(sub)}</span><small>${esc(game ?? '')}</small></div>
  </div>`;
}

// ------------------------------------------------------------------ the pack page

let ov: HTMLElement | null = null;

function closeOverlay() {
  if (!ov) return;
  const el = ov;
  ov = null;
  el.classList.remove('open');
  document.body.classList.remove('pk-lock');
  setTimeout(() => el.remove(), 260);
  window.removeEventListener('keydown', onKey);
}
/** the packs' full-screen stage, shared with the raffle's reveals */
export const stage = (html: string, color: string) => overlay(html, color);
export const closeStage = () => closeOverlay();
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') closeOverlay();
};

function overlay(html: string, packColor: string) {
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'pk-ov';
    document.body.appendChild(ov);
    document.body.classList.add('pk-lock');
    requestAnimationFrame(() => ov?.classList.add('open'));
    window.addEventListener('keydown', onKey);
  }
  ov.style.setProperty('--pk', packColor);
  ov.innerHTML = `<button class="pk-x" data-pk-close aria-label="Close">${X}</button>${html}`;
  ov.querySelector('[data-pk-close]')!.addEventListener('click', closeOverlay);
  return ov;
}
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 013 0V11m0-1.5V4a1.5 1.5 0 013 0v6m0-1a1.5 1.5 0 013 0v2m0-.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-2.2a6 6 0 01-4.6-2.2L4.6 15.6a1.6 1.6 0 012.4-2.1L8 14.5"/></svg>';
const SCISSORS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12"/></svg>';
const ARROWS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l6 6-6 6M13 6l6 6-6 6"/></svg>';

/** a prize tile for "What's inside" */
function insideTile(x: ShopPrize, cur: string) {
  const art = ctx.promo(x.gameId);
  const [what, game] = x.title.split(': ');
  const head = x.kind === 'spins' ? `${x.count} ${freeName(x.gameId, false)}` : what!.replace(/ at .*/, '');
  const sub = x.kind === 'spins' ? `${cash(x.bet, cur)} each` : `${cash(x.bet, cur)} bet`;
  return `<div class="pk-in t${x.tier}">
    <div class="pk-in-art">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : ''}<span class="pk-in-odds">${pctText(x.chance)}</span></div>
    <span class="pk-in-k">${x.kind === 'spins' ? freeName(x.gameId) : 'Bonus round'} · ${esc(game ?? '')}</span>
    <b>${esc(head)} <em>${esc(sub)}</em></b>
    <span class="pk-in-v">Worth ${cash(x.worth, cur)}<small>avg win ${cash(x.value, cur)}</small></span>
  </div>`;
}

/** the chosen number of packs, fanned out */
function fan(p: ShopPack, n: number) {
  return Array.from({ length: n }, (_, k) => {
    const off = k - (n - 1);
    return `<div class="pk-fan-i" style="--k:${off};z-index:${10 + k}">${packHtml(p, 'pk-lg')}</div>`;
  }).join('');
}

export function openPackPage(id: string) {
  const p = shop.find((x) => x.id === id);
  if (!p) return;
  let qty = 1;
  const tiers = [1, 2, 3, 4]
    .map((t) => {
      const list = p.prizes.filter((x) => x.tier === t);
      if (!list.length) return '';
      const chance = list.reduce((s, x) => s + x.chance, 0);
      return `<div class="pk-tier-h t${t}"><b>${TIER[t]}</b><span>${pctText(chance)}</span></div>
        <div class="pk-ins">${list.map((x) => insideTile(x, p.currency)).join('')}</div>`;
    })
    .join('');
  const others = shop.map((x) => `<button class="pk-sw${x.id === p.id ? ' on' : ''}" data-switch="${esc(x.id)}" aria-label="${esc(x.name)}">${packHtml(x, 'pk-xs')}</button>`).join('');
  const el = overlay(
    `<div class="pk-page">
      <section class="pk-hero">
        <div class="pk-left">
          <span class="pk-kicker">Booster pack</span>
          <h2 class="pk-big">${esc(p.name)}</h2>
          <div class="pk-per"><b>${cash(p.price, p.currency)}</b><span>per pack</span></div>
          <p class="pk-blurb">${esc(p.blurb)} Sell back anything you don't want for ${Math.round(p.sellBack * 100)}% of its value.</p>
          <div class="pk-buyrow">
            <div class="pk-qty" role="group" aria-label="How many packs">${[1, 2, 3, 4, 5].map((n) => `<button data-qty="${n}" class="${n === 1 ? 'on' : ''}">${n}</button>`).join('')}</div>
            <button class="pk-buy" data-buy>Buy for ${cash(p.price, p.currency)}</button>
            <button class="pk-try" data-try>Demo</button>
          </div>
          <div class="pk-facts"><span>Top prize <b>${cash(p.top, p.currency)}</b></span><span>RTP <b>${(p.rtp * 100).toFixed(1)}%</b></span><span>Provably fair</span></div>
        </div>
        <div class="pk-fan" data-fan>${fan(p, 1)}</div>
      </section>
      <section class="pk-switch"><h3>Switch packs</h3><div class="pk-sw-row">${others}</div></section>
      <section class="pk-inside">
        <h3>What's inside?</h3>
        <p>Every pack holds one prize, picked provably fair. <b>Worth</b> is what those spins or that bonus would cost to buy; <b>avg win</b> is what it pays back on average. Prizes open the game with the bonus on and last 30 days.</p>
        ${tiers}
      </section>
    </div>`,
    p.color,
  );
  const fanEl = el.querySelector<HTMLElement>('[data-fan]')!;
  const tiltTop = () => {
    const all = fanEl.querySelectorAll<HTMLElement>('.pk');
    if (all.length) tilt(all[all.length - 1]!, 14);
  };
  tiltTop();
  const buy = el.querySelector<HTMLButtonElement>('[data-buy]')!;
  el.querySelectorAll<HTMLButtonElement>('[data-qty]').forEach((b) =>
    b.addEventListener('click', () => {
      qty = Number(b.dataset.qty);
      el.querySelectorAll('[data-qty]').forEach((x) => x.classList.toggle('on', x === b));
      buy.textContent = `Buy for ${cash(p.price * qty, p.currency)}`;
      fanEl.innerHTML = fan(p, qty);
      fanEl.dataset.n = String(qty);
      tiltTop();
    }),
  );
  el.querySelectorAll<HTMLButtonElement>('[data-switch]').forEach((b) => b.addEventListener('click', () => {
    openPackPage(b.dataset.switch!);
    ov?.scrollTo({ top: 0 });
  }));
  buy.addEventListener('click', () => void buyAndOpen(p, qty, false, buy));
  el.querySelector<HTMLButtonElement>('[data-try]')!.addEventListener('click', (e) => void buyAndOpen(p, 1, true, e.currentTarget as HTMLButtonElement));
}

async function buyAndOpen(p: ShopPack, qty: number, demo: boolean, btn: HTMLButtonElement) {
  btn.disabled = true;
  try {
    const r = await ctx.api().call<{ opens: Opened[]; balance?: number }>('lobby', 'openPacks', { playerId: ctx.player(), currency: ctx.currency(), packId: p.id, qty, demo });
    if (r.balance !== undefined && !demo) ctx.setBalance(r.balance);
    if (!demo) {
      prizes = [...r.opens, ...prizes];
      ctx.changed();
    }
    opening(p, r.opens, 0);
  } catch (e) {
    btn.disabled = false;
    const m = errMsg(e);
    toast(/INSUFFICIENT/.test(m) ? 'Top up or pick fewer packs.' : m, /INSUFFICIENT/.test(m) ? 'warn' : 'err', /INSUFFICIENT/.test(m) ? { title: 'Not enough balance' } : {});
  }
}

// ------------------------------------------------------------------ tear it open

function thumbs(p: ShopPack, opens: Opened[], i: number) {
  return opens.length > 1 ? `<div class="pk-thumbs">${opens.map((_, k) => `<span class="${k < i ? 'done' : k === i ? 'now' : ''}"><img src="${esc(p.art)}" alt=""></span>`).join('')}</div>` : '';
}

function opening(p: ShopPack, opens: Opened[], i: number) {
  const o = opens[i]!;
  const el = overlay(
    `<div class="pk-opening">
      ${o.demo ? '<div class="pk-demo"><b>DEMO</b>Nothing is charged or kept</div>' : ''}
      ${thumbs(p, opens, i)}
      <div class="pk-hint">${SCISSORS}<span>Drag along the top to tear it open</span></div>
      <div class="pk-tear-stage">${packHtml(p, 'pk-lg pk-tearable')}<div class="pk-guide"><span class="pk-cutline"></span><i>${SCISSORS}</i></div></div>
      <button class="pk-tap" data-tap>Tap to open</button>
    </div>`,
    p.color,
  );
  const pk = el.querySelector<HTMLElement>('.pk-tearable')!;
  sfx.play('pack_start');
  tilt(pk, 8);
  const top = pk.querySelector<HTMLElement>('.pk-top')!;
  let progress = 0;
  let done = false;
  let start: { x: number; w: number } | null = null;
  // the rip sound once, as soon as the tear is properly under way
  let ripped = false;
  const rip = () => {
    if (ripped) return;
    ripped = true;
    sfx.play('pack_tear');
  };
  const set = (t: number) => {
    progress = Math.max(0, Math.min(1, t));
    if (progress > 0.18) rip();
    pk.style.setProperty('--tear', String(progress));
  };
  const finish = () => {
    if (done) return;
    done = true;
    rip();
    pk.classList.add('torn');
    el.querySelector('.pk-hint')?.classList.add('gone');
    el.querySelector('.pk-tap')?.classList.add('gone');
    set(1);
    setTimeout(() => pk.classList.add('burst'), 380);
    setTimeout(() => reel(p, opens, i), 1150);
  };
  top.addEventListener('pointerdown', (e) => {
    if (done) return;
    const r = pk.getBoundingClientRect();
    start = { x: e.clientX, w: r.width };
    top.setPointerCapture(e.pointerId);
    pk.classList.add('tearing');
    sfx.play('pack_crinkle');
  });
  top.addEventListener('pointermove', (e) => {
    if (!start || done) return;
    set((e.clientX - start.x) / (start.w * 0.75));
    if (progress >= 0.98) finish();
  });
  const up = () => {
    if (!start || done) return;
    start = null;
    pk.classList.remove('tearing');
    if (progress > 0.5) finish();
    else set(0);
  };
  top.addEventListener('pointerup', up);
  top.addEventListener('pointercancel', up);
  // a tap on the pack (not a drag) tears it for you
  el.querySelector('[data-tap]')!.addEventListener('click', () => autoTear());
  pk.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('.pk-top')) autoTear();
  });
  function autoTear() {
    if (done) return;
    pk.classList.add('tearing', 'auto');
    sfx.play('pack_crinkle');
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 650);
      set(1 - (1 - k) ** 2);
      if (k < 1) requestAnimationFrame(step);
      else finish();
    };
    requestAnimationFrame(step);
  }
}

// ------------------------------------------------------------------ the prize reel

/** cards the reel shows, drawn by the same odds, with the real prize at `at` */
function reelCards(p: ShopPack, win: Opened, n: number, at: number) {
  const total = p.prizes.reduce((s, x) => s + x.chance, 0);
  const pick = () => {
    let r = Math.random() * total;
    for (const x of p.prizes) if ((r -= x.chance) <= 0) return x;
    return p.prizes[0]!;
  };
  // near misses: rarer prizes show up around the landing spot more than their odds, so the reel teases
  const rare = [...p.prizes].sort((a, b) => a.tier - b.tier).slice(0, 3);
  const cards = Array.from({ length: n }, (_, k) => (Math.abs(k - at) <= 2 && Math.random() < 0.5 ? rare[Math.floor(Math.random() * rare.length)]! : pick()));
  const real = p.prizes.find((x) => x.id === win.prize.id);
  cards[at] = real ?? cards[at]!;
  return cards.map((x, k) => (k === at ? { ...x, title: win.title, tier: win.tier } : x));
}

const TIER_COLOR: Record<number, string> = { 1: '#ff5fd8', 2: '#b79bff', 3: '#4cc4ff', 4: '#c9d3de' };

/** glowing sparks thrown off the pointer as the cards grind past it, and a burst when it lands */
function sparkLayer(wrap: HTMLElement, cv: HTMLCanvasElement, color: string, cardH: () => number) {
  const g = cv.getContext('2d')!;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  // a soft glow sprite per colour: white-hot middle, coloured halo
  const sprites = new Map<string, HTMLCanvasElement>();
  const sprite = (c: string) => {
    let sp = sprites.get(c);
    if (sp) return sp;
    sp = document.createElement('canvas');
    sp.width = sp.height = 64;
    const x = sp.getContext('2d')!;
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.12, 'rgba(255,255,255,.95)');
    gr.addColorStop(0.3, c);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    sprites.set(c, sp);
    return sp;
  };
  type S = { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; r: number; tr: number[] };
  const list: S[] = [];
  let v = 0;
  let acc = 0;
  let w = 0;
  let h = 0;
  const fit = () => {
    w = wrap.clientWidth;
    h = wrap.clientHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
  };
  fit();
  const add = (x: number, y: number, vx: number, vy: number, c: string, life: number, r: number) => list.push({ x, y, vx, vy, life, max: life, c, r, tr: [x, y, x, y, x, y, x, y] });
  const tick = () => {
    if (!cv.isConnected) return;
    if (cv.width !== Math.round(wrap.clientWidth * dpr)) fit();
    // a fan of sparks from each pointer tip, thrown the way the cards travel, falling in an arc
    acc += Math.min(5, v * 0.9);
    const ch = cardH();
    while (acc >= 1) {
      acc -= 1;
      const top = Math.random() < 0.5;
      const y = h / 2 + (top ? -ch / 2 : ch / 2);
      const s = 0.5 + Math.min(1, v / 7);
      const ang = Math.PI + (top ? 0.25 : -0.25) + (Math.random() - 0.5) * 1.1;
      const sp = (5 + Math.random() * 11) * s;
      const ember = Math.random() < 0.12;
      add(w / 2, y, Math.cos(ang) * sp, Math.sin(ang) * sp * (top ? -1 : 1) - (top ? 2.5 : 0), Math.random() < 0.3 ? '#ffffff' : color, ember ? 40 + Math.random() * 30 : 18 + Math.random() * 22, ember ? 2.6 : 1.2 + Math.random() * 1.2);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (let k = list.length - 1; k >= 0; k--) {
      const s = list[k]!;
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.955;
      s.vy = s.vy * 0.955 + 0.42;
      s.life -= 1;
      if (s.life <= 0) {
        list.splice(k, 1);
        continue;
      }
      s.tr.unshift(s.x, s.y);
      s.tr.length = 10;
      const a = s.life / s.max;
      const hot = a * a;
      // tapering tail: thick and hot at the head, thin and cool behind
      for (let j = 0; j < 8; j += 2) {
        const f = 1 - j / 8;
        g.globalAlpha = a * f * 0.8;
        g.strokeStyle = j === 0 ? '#ffffff' : s.c;
        g.lineWidth = s.r * 1.6 * f;
        g.beginPath();
        g.moveTo(s.tr[j]!, s.tr[j + 1]!);
        g.lineTo(s.tr[j + 2]!, s.tr[j + 3]!);
        g.stroke();
      }
      // the glowing head
      const size = s.r * (3.5 + hot * 4.5);
      g.globalAlpha = 0.35 + hot * 0.65;
      g.drawImage(sprite(s.c), s.x - size / 2, s.y - size / 2, size, size);
    }
    g.globalAlpha = 1;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    speed(x: number) {
      v = x;
    },
    burst(c: string, n: number) {
      // thrown outward from the prize card's edges, so nothing crosses its text
      const hh = (cardH() * 1.1) / 2;
      const hw = hh * (16 / 9);
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        const cx = Math.cos(a);
        const cy = Math.sin(a);
        const r = Math.min(hw / Math.abs(cx || 1e-6), hh / Math.abs(cy || 1e-6));
        const sp = 4 + Math.random() * 10;
        const ember = Math.random() < 0.15;
        add(w / 2 + cx * r, h / 2 + cy * r, cx * sp, cy * sp * 0.8 - 3, Math.random() < 0.35 ? '#ffffff' : c, ember ? 50 + Math.random() * 30 : 26 + Math.random() * 26, ember ? 2.8 : 1.3 + Math.random() * 1.2);
      }
    },
  };
}

/** the space behind the spin: drifting stars, thin coloured light trails that rush past with the reel, and a few
 *  nothing else */
function warpField(host: HTMLElement, color: string) {
  const cv = document.createElement('canvas');
  cv.className = 'pk-warp';
  host.prepend(cv);
  const g = cv.getContext('2d')!;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  let w = 0;
  let h = 0;
  const fit = () => {
    w = host.clientWidth;
    h = host.clientHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
  };
  fit();
  const cols = [color, '#9fd8ff', '#ff9bdc', '#c7b6ff', '#ffffff'];
  const R = Math.random;
  const stars = Array.from({ length: 140 }, () => ({ x: R(), y: R(), z: 0.2 + R() * 0.8 }));
  const trails = Array.from({ length: 70 }, () => ({ x: R(), y: R(), z: 0.3 + R() * 0.7, c: cols[Math.floor(R() * cols.length)]! }));
  let v = 0;
  let sv = 0;
  const tick = () => {
    if (!cv.isConnected) return;
    if (host.clientWidth !== w || host.clientHeight !== h) fit();
    sv += (v - sv) * 0.12; // eased, so it never snaps
    const s = Math.min(1.4, sv / 5);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    // stars: slow drift, quicker with the reel
    g.fillStyle = '#fff';
    for (const st of stars) {
      st.x -= (0.00004 + s * 0.006) * st.z;
      if (st.x < 0) (st.x += 1), (st.y = R());
      g.globalAlpha = 0.15 + st.z * 0.35;
      g.fillRect(st.x * w, st.y * h, st.z * 1.6, st.z * 1.6);
    }
    // light trails: only show with speed, longer the faster it goes
    g.lineCap = 'round';
    for (const tr of trails) {
      tr.x -= (0.0002 + s * 0.02) * tr.z;
      if (tr.x < -0.3) (tr.x += 1.4), (tr.y = R());
      const len = (20 + s * 420) * tr.z;
      const x = tr.x * w;
      const y = tr.y * h;
      const gr = g.createLinearGradient(x, y, x + len, y);
      gr.addColorStop(0, tr.c);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = Math.min(0.7, s * 0.75) * tr.z;
      g.strokeStyle = gr;
      g.lineWidth = 1 + tr.z * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y);
      g.stroke();
    }
    g.globalAlpha = 1;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    speed(x: number) {
      v = x;
    },
  };
}

/**
 * The pack reel's drum, shared: spins the cards in `.pk-strip-r` (inside an overlay built with drumHtml) and lands
 * card `at` under the pointer, with the pull back, motion blur, coverflow, warp light, sparks and climbing ticks.
 * `land` runs after the beat of stillness, with the sparks to burst. Packs and the raffle draw both use it.
 */
export function spinDrum(el: HTMLElement, o: { at: number; run?: number; color: string; tension?: boolean; land: (x: { wrap: HTMLElement; items: HTMLElement[]; sparks: ReturnType<typeof sparkLayer> }) => void }) {
  const strip = el.querySelector<HTMLElement>('.pk-strip-r')!;
  const items = [...strip.children] as HTMLElement[];
  const wrap = el.querySelector<HTMLElement>('.pk-reel')!;
  // layout sizes (not the turned, scaled boxes)
  // layout sizes, measured once (and again if the window changes) rather than on every frame
  let cw = 0;
  let gw = 18;
  let vw = 0;
  const measure = () => {
    cw = items[0]!.offsetWidth;
    gw = parseFloat(getComputedStyle(strip).columnGap || '18') || 18;
    vw = wrap.clientWidth;
  };
  measure();
  window.addEventListener('resize', measure);
  const card = () => cw;
  const gap = () => gw;
  const target = () => vw / 2 - (o.at * (card() + gap()) + card() / 2);
  // the run, as a speed curve: a short pull back, a smooth launch, a moment at full speed, then a long even slowdown
  // that ends with no speed and no jolt. Position is that curve added up, so it lands exactly on the prize.
  const PULL = 320;
  const RUN = o.run ?? 6200;
  const prof = (() => {
    const n = 800;
    const out = new Float32Array(n + 1);
    const vel = (u: number) => {
      if (u < 0.08) {
        const x = u / 0.08;
        return x * x * (3 - 2 * x);
      }
      if (u < 0.2) return 1;
      return (1 - (u - 0.2) / 0.8) ** 3;
    };
    let acc = 0;
    for (let k = 1; k <= n; k++) {
      acc += (vel((k - 0.5) / n) * 1) / n;
      out[k] = acc;
    }
    for (let k = 0; k <= n; k++) out[k] = out[k]! / acc;
    return (u: number) => {
      const f = Math.max(0, Math.min(1, u)) * n;
      const k = Math.floor(f);
      return k >= n ? 1 : out[k]! + (out[k + 1]! - out[k]!) * (f - k);
    };
  })();
  const t0 = performance.now();
  let last = 0;
  let lastT = t0;
  sfx.play('pack_reel_start');
  const pointer = el.querySelector<HTMLElement>('.pk-pointer')!;
  const blurEl = el.querySelector('#pk-mb feGaussianBlur')!;
  const track = el.querySelector<HTMLElement>('.pk-track')!;
  // one warp field per stage, reused by every spin on it (the raffle draw spins once per winner)
  const host = el.querySelector<HTMLElement>('.pk-reel-wrap')! as HTMLElement & { _warp?: ReturnType<typeof warpField> };
  const warp = (host._warp ??= warpField(host, o.color));
  const sparks = sparkLayer(wrap, el.querySelector<HTMLCanvasElement>('.pk-sparks')!, o.color, () => items[0]!.offsetHeight);
  let near = -1;
  let lastTick = 0;
  /** how far through the run the reel is (0 → 1): the ticks climb in pitch and weight as it slows */
  let prog = 0;
  let tensed = false;
  const place = (pos: number) => {
    strip.style.transform = `translate3d(${pos}px,0,0)`;
    // coverflow: cards turn away from the centre
    const w = card() + gap();
    const mid = vw / 2;
    // a tick each time a new card crosses the pointer
    const n = Math.round((mid - pos - card() / 2) / w);
    if (n !== near) {
      items[near]?.classList.remove('hot');
      items[n]?.classList.add('hot');
      near = n;
      // a tick per card, but never closer than 45 ms (at full speed it would buzz)
      const now = performance.now();
      if (near >= 0 && now - lastTick > 45) {
        lastTick = now;
        // early ticks are a low blur; the last few are high, loud and far apart: every one counts
        const u = prog * prog;
        sfx.play('pack_reel_tick', { rate: 0.82 + u * 0.6 + Math.random() * 0.03, gain: 0.45 + u * 0.75 });
      }
      pointer.classList.remove('tick');
      void pointer.offsetWidth;
      pointer.classList.add('tick');
    }
    items.forEach((it, k) => {
      const d = (pos + k * w + card() / 2 - mid) / w;
      if (Math.abs(d) > 5) return;
      const a = Math.max(-1, Math.min(1, d));
      // a drum: cards either side turn in and fall back, so the row curves round the centre
      const t = Math.max(-1.6, Math.min(1.6, d));
      it.style.transform = `translateX(${(t * 34).toFixed(1)}px) translateZ(${(-Math.abs(t) * 110).toFixed(1)}px) rotateY(${(-t * 30).toFixed(2)}deg)`;
      it.style.opacity = String(Math.max(0, 1 - Math.max(0, Math.abs(d) - 1.6) * 0.8));
      it.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      it.style.setProperty('--d', a.toFixed(3));
    });
  };
  const frame = (t: number) => {
    const e = t - t0;
    const start = vw / 2 - card() / 2;
    // the pull back: the strip leans the wrong way for a moment, like a wheel being wound up
    const pull = e < PULL ? Math.sin((e / PULL) * Math.PI) * 0.16 * card() : 0;
    // the tension swell starts so that it peaks right as the reel stops
    const swell = sfx.duration('pack_reel_tension') * 1000;
    if (!tensed && o.tension !== false && swell && e >= PULL * 0.55 + RUN - swell) {
      tensed = true;
      sfx.play('pack_reel_tension', { gain: 1.3 });
    }
    const k = Math.min(1, Math.max(0, e - PULL * 0.55) / RUN);
    prog = k;
    const pos = start + (target() - start) * prof(k) + pull;
    place(pos);
    // speed drives the blur, the centre light and the sparks
    const v = Math.abs(pos - last) / Math.max(1, t - lastT);
    last = pos;
    lastT = t;
    const b = Math.min(30, v * 3.4);
    if (b > 0.3) {
      blurEl.setAttribute('stdDeviation', `${b.toFixed(2)} 0`);
      track.style.filter = 'url(#pk-mb)';
    } else track.style.filter = 'none';
    wrap.style.setProperty('--speed', Math.min(1, v / 4).toFixed(3));
    sparks.speed(v);
    warp.speed(v);
    if (k < 1) {
      requestAnimationFrame(frame);
      return;
    }
    track.style.filter = 'none';
    wrap.style.setProperty('--speed', '0');
    sparks.speed(0);
    window.removeEventListener('resize', measure);
    setTimeout(() => o.land({ wrap, items, sparks }), 180);
  };
  requestAnimationFrame(frame);
}
/** the drum's markup around a row of cards */
export function drumHtml(cards: string) {
  return `<div class="pk-reel"><svg class="pk-svg" width="0" height="0" aria-hidden="true"><filter id="pk-mb" x="-5%" y="0" width="110%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="0 0"/></filter></svg><div class="pk-rays"></div><div class="pk-centre"></div><div class="pk-track"><div class="pk-strip-r">${cards}</div></div><div class="pk-streaks"></div><canvas class="pk-sparks"></canvas><div class="pk-pointer"><i></i><i></i></div><div class="pk-flash"></div></div>`;
}

function reel(p: ShopPack, opens: Opened[], i: number) {
  const o = opens[i]!;
  const N = 40;
  const AT = 32;
  const cards = reelCards(p, o, N, AT);
  const el = overlay(
    `<div class="pk-reel-wrap">
      ${o.demo ? '<div class="pk-demo"><b>DEMO</b>Nothing is charged or kept</div>' : ''}
      ${thumbs(p, opens, i)}
      ${drumHtml(cards.map((x) => prizeCard(x, p.currency)).join(''))}
      <div class="pk-result" hidden></div>
    </div>`,
    p.color,
  );
  spinDrum(el, {
    at: AT,
    color: p.color,
    land: ({ wrap, items, sparks }) => {
      items[AT]!.classList.add('won');
      sfx.play('pack_land');
      // one reveal sting for every tier, and its own for a legendary (Chris, 16 Dec); rarer is bigger and brighter
      sfx.play(o.tier === 1 ? 'prize_legendary' : 'prize_epic', { gain: o.tier <= 2 ? 1.4 : 1.1, rate: o.tier <= 2 ? 1.06 : 1 });
      wrap.classList.add('landed', `t${o.tier}`);
      sparks.burst(TIER_COLOR[o.tier] ?? '#fff', o.tier <= 2 ? 60 : 22);
      setTimeout(() => showResult(p, opens, i), 1000);
    },
  });
}

function showResult(p: ShopPack, opens: Opened[], i: number) {
  const o = opens[i]!;
  const el = ov!;
  const box = el.querySelector<HTMLElement>('.pk-result')!;
  const left = opens.length - i - 1;
  const art = ctx.promo(o.gameId);
  const [what, game] = o.title.split(': ');
  const head = o.prize.kind === 'spins' ? `${o.prize.count} × ${cash(o.prize.bet, o.currency)}` : what!.replace(/ at .*/, '');
  const sub = o.prize.kind === 'spins' ? `${freeName(o.prize.gameId)} on ${game}` : `Bonus round on ${game} · ${cash(o.prize.bet, o.currency)} bet`;
  const acts = o.demo
    ? `<div class="pk-acts"><button class="pk-buy" data-again>Buy this pack · ${cash(p.price, p.currency)}</button><button class="pk-try" data-retry>Try again</button></div>
       <p class="pk-note">Demo: no real prize. Nothing was charged or credited.</p>`
    : `<div class="pk-acts"><button class="pk-buy" data-play>Play now</button><button class="pk-try" data-sell>Sell for ${cash(o.sellValue, o.currency)}</button></div>
       ${left > 0 ? `<button class="pk-next" data-next>${ARROWS}<span>Open next pack</span><small>${left} left</small></button>` : '<button class="pk-later" data-later>Keep it in Rewards</button>'}
       <p class="pk-proof">Provably fair · seed ${esc(o.serverSeed.slice(0, 10))}… · ticket ${o.ticket}</p>`;
  box.className = `pk-result t${o.tier}`;
  box.innerHTML = `<div class="pk-res">
      <div class="pk-res-art">${art ? `<img src="${esc(art)}" alt="">` : ''}<span class="pk-ribbon">${o.demo ? 'DEMO · ' : ''}${TIER[o.tier]} · ${pctText(o.chance)}</span></div>
      <div class="pk-res-body">
        <span class="pk-kicker">You got</span>
        <h3>${esc(head)}</h3>
        <p class="pk-res-sub">${esc(sub)}</p>
        <div class="pk-res-val"><span>Worth</span><b>${cash(o.worth ?? o.value, o.currency)}</b><small>avg win ${cash(o.value, o.currency)}</small></div>
        ${acts}
      </div>
    </div>`;
  box.hidden = false;
  el.querySelector('.pk-reel-wrap')?.classList.add('resulted');
  requestAnimationFrame(() => box.classList.add('in'));
  if (o.tier <= 2) {
    const c = getComputedStyle(box).getPropertyValue('--tier').trim() || '#b79bff';
    void fireConfetti({ particleCount: o.tier === 1 ? 180 : 90, spread: 80, startVelocity: 42, origin: { y: 0.45 }, colors: [c, '#ffffff', getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#8b5cf6'], zIndex: 90 });
  }
  const on = (sel: string, fn: (b: HTMLButtonElement) => void) => {
    const b = box.querySelector<HTMLButtonElement>(sel);
    if (b) b.addEventListener('click', () => fn(b));
  };
  on('[data-next]', () => opening(p, opens, i + 1));
  on('[data-later]', () => {
    closeOverlay();
    toast('Play it any time from the gift icon.', 'ok', { title: 'Saved to Rewards' });
  });
  on('[data-retry]', (b) => void buyAndOpen(p, 1, true, b));
  on('[data-again]', () => openPackPage(p.id));
  on('[data-play]', (b) => void redeem(o, b));
  on('[data-sell]', (b) => void sell(o, b, () => (left > 0 ? opening(p, opens, i + 1) : closeOverlay())));
}

export async function redeem(o: Opened, btn?: HTMLButtonElement) {
  if (btn) btn.disabled = true;
  // free spins already under way on this game finish first: say so, and let the player keep the prize for later instead
  const next = o.prize.kind === 'bonus' ? { title: modeName(o.prize.gameId, o.prize.mode), sub: `Free bonus round · ${cash(o.prize.bet, o.currency)} bet` } : { title: `${o.prize.count} ${freeName(o.prize.gameId, false)}`, sub: `${cash(o.prize.bet, o.currency)} each` };
  // its own spins never block it; another set under way on the game does
  const when = await ctx.finishFirst(o.prize.gameId, next, o.grantId ?? '', 'Keep for later');
  if (!when) {
    if (btn) btn.disabled = false;
    return;
  }
  // already pressed Play once and waiting: just open the game
  if (o.waiting && o.grantId) {
    closeOverlay();
    return ctx.launch(o.gameId, o.grantId);
  }
  try {
    const r = await ctx.api().call<{ gameId: string; grant: { id: string } }>('lobby', 'redeemPack', { playerId: ctx.player(), openId: o.id });
    // queued behind a set under way: it stays in Your prizes (and can still be sold) until its first spin
    prizes = prizes.map((x) => (x.id === o.id ? { ...x, status: 'redeemed', waiting: true, queued: when === 'after', left: o.prize.count, grantId: r.grant?.id } : x));
    ctx.changed();
    closeOverlay();
    ctx.launch(r.gameId, r.grant?.id);
  } catch (e) {
    if (btn) btn.disabled = false;
    toast(errMsg(e), 'err');
  }
}

export async function sell(o: Opened, btn?: HTMLButtonElement, after?: () => void) {
  if (btn) btn.disabled = true;
  try {
    const r = await ctx.api().call<{ amount: number; balance?: number }>('lobby', 'sellPack', { playerId: ctx.player(), openId: o.id });
    if (r.balance !== undefined) ctx.setBalance(r.balance);
    prizes = prizes.map((x) => (x.id === o.id ? { ...x, status: 'sold' } : x));
    ctx.changed();
    toast(`${cash(r.amount, o.currency)} added to your balance.`, 'ok', { title: 'Prize sold' });
    after?.();
  } catch (e) {
    if (btn) btn.disabled = false;
    toast(errMsg(e), 'err');
  }
}

// ------------------------------------------------------------------ the packs page

// ------------------------------------------------------------------ sports packs
/** a sports pack's prize: a free bet (pays the profit only), a parlay boost or an odds boost */
export interface SportPrize {
  kind: 'freebet' | 'parlay' | 'odds';
  /** dollars for a free bet, percent for a boost */
  amount: number;
  /** what it can go on */
  scope: string;
  /** the painted tile */
  art: 'freebet' | 'parlay' | 'oddsboost' | 'nfl' | 'nba' | 'soccer';
  /** a boost's limit, in words ("up to $50 extra") */
  cap?: string;
  tier: number;
  chance: number;
}
export interface SportPack { id: string; name: string; label: string; blurb: string; color: string; price: number; prizes: SportPrize[] }
/** the sports packs: shown in the shop now; buying opens when the server sells them */
export const SPORT_PACKS: SportPack[] = [
  { id: 'kickoff', name: 'Kick-Off', label: 'FREE BETS PACK', color: '#1fb57f', price: 5, blurb: 'A free bet for any sport, from $2 up to $50.', prizes: [
    { kind: 'freebet', amount: 50, scope: 'Any sport', art: 'freebet', tier: 1, chance: 0.02 },
    { kind: 'freebet', amount: 15, scope: 'Any sport', art: 'freebet', tier: 2, chance: 0.1 },
    { kind: 'freebet', amount: 5, scope: 'Soccer', art: 'soccer', tier: 3, chance: 0.3 },
    { kind: 'freebet', amount: 2, scope: 'Any sport', art: 'freebet', tier: 4, chance: 0.58 },
  ] },
  { id: 'parlay', name: 'Parlay Power', label: 'PARLAY BOOSTS PACK', color: '#2f8cff', price: 10, blurb: 'Boosts for parlays of 3 or more legs, +25% up to +200% on the profit.', prizes: [
    { kind: 'parlay', amount: 200, scope: '3+ legs', cap: 'up to $100 extra', art: 'parlay', tier: 1, chance: 0.02 },
    { kind: 'parlay', amount: 100, scope: '3+ legs', cap: 'up to $75 extra', art: 'parlay', tier: 2, chance: 0.1 },
    { kind: 'parlay', amount: 50, scope: '3+ legs', cap: 'up to $50 extra', art: 'parlay', tier: 3, chance: 0.3 },
    { kind: 'parlay', amount: 25, scope: '3+ legs', cap: 'up to $25 extra', art: 'parlay', tier: 4, chance: 0.58 },
  ] },
  { id: 'primetime', name: 'Primetime', label: 'NFL & NBA PACK', color: '#f97316', price: 20, blurb: 'NFL and NBA free bets, and an odds boost for one pick.', prizes: [
    { kind: 'freebet', amount: 100, scope: 'NFL', art: 'nfl', tier: 1, chance: 0.02 },
    { kind: 'odds', amount: 50, scope: 'NBA · one pick', cap: 'up to a $50 stake', art: 'oddsboost', tier: 2, chance: 0.1 },
    { kind: 'freebet', amount: 10, scope: 'NFL', art: 'nfl', tier: 3, chance: 0.3 },
    { kind: 'freebet', amount: 5, scope: 'NBA', art: 'nba', tier: 4, chance: 0.58 },
  ] },
  { id: 'biggame', name: 'Big Game', label: 'FREE BETS PACK', color: '#e8b13a', price: 50, blurb: 'Bigger free bets for any sport, up to $500.', prizes: [
    { kind: 'freebet', amount: 500, scope: 'Any sport', art: 'freebet', tier: 1, chance: 0.02 },
    { kind: 'freebet', amount: 150, scope: 'Any sport', art: 'freebet', tier: 2, chance: 0.08 },
    { kind: 'freebet', amount: 50, scope: 'Any sport', art: 'freebet', tier: 3, chance: 0.3 },
    { kind: 'freebet', amount: 20, scope: 'Any sport', art: 'freebet', tier: 4, chance: 0.6 },
  ] },
];
/** the painted art: the pack, and each prize's tile (in packs/, as the casino packs' art) */
const sportArt = (id: string) => new URL(`packs/sport-${id}.jpg`, document.baseURI).href;
const prizeArt = (k: SportPrize['art']) => new URL(`packs/sport-prize-${k}.jpg`, document.baseURI).href;
// until the painted art is in: a sports pack is a plain foil pouch in its colour, a prize tile plain
if (typeof document !== 'undefined')
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !/\/packs\/sport-/.test(img.src)) return;
    img.style.visibility = 'hidden';
  }, true);
/** a sports pack as a shop pack, so it wears the same pouch, foil and price sticker */
const asShop = (p: SportPack): ShopPack => ({ id: `sport-${p.id}`, name: p.name, label: p.label, blurb: p.blurb, art: sportArt(p.id), color: p.color, sellBack: 0, price: p.price * M, currency: 'USDT', rtp: 0, top: 0, prizes: [] });
/** a prize in words: "$15 free bet", "+50% parlay boost", "+50% odds boost" */
export const sportPrizeName = (x: SportPrize) => (x.kind === 'freebet' ? `$${x.amount} free bet` : `+${x.amount}% ${x.kind === 'parlay' ? 'parlay' : 'odds'} boost`);
const sportPrizeKind = (x: SportPrize) => (x.kind === 'freebet' ? 'Free bet' : x.kind === 'parlay' ? 'Parlay boost' : 'Odds boost');
function sportInside(x: SportPrize) {
  const pct = `${Math.round(x.chance * 1000) / 10}%`;
  const big = x.kind === 'freebet' ? `$${x.amount}` : `+${x.amount}%`;
  return `<div class="pk-in t${x.tier}">
    <div class="pk-in-art"><img src="${esc(prizeArt(x.art))}" alt="" loading="lazy"><span class="pk-in-odds">${pct}</span></div>
    <span class="pk-in-k">${sportPrizeKind(x)} · ${esc(x.scope)}</span>
    <b>${big} <em>${x.kind === 'freebet' ? 'free bet' : x.kind === 'parlay' ? 'on the profit' : 'on the price'}</em></b>
    <span class="pk-in-v">${x.kind === 'freebet' ? `Profit only<small>lasts 7 days</small>` : `${esc(x.cap ?? '')}<small>lasts 7 days</small>`}</span>
  </div>`;
}
/** a sports pack with a Coming soon sticker on the pouch (until the server sells them) */
const soonPack = (s: ShopPack, cls: string) => packHtml(s, cls).replace('<div class="pk-seal-b"></div>', '<div class="pk-soon"><span><b>Coming soon</b></span></div><div class="pk-seal-b"></div>');
function sportCard(p: SportPack) {
  const s = asShop(p);
  return `<button class="pk-card" data-open-spack="${esc(p.id)}" aria-label="${esc(p.name)} sports pack, coming soon">
    ${soonPack(s, 'pk-sm')}
    <span class="pk-kicker">Sports pack</span>
    <b class="pk-name">${esc(p.name)}</b>
    <span class="pk-price">${cash(p.price * M)}</span>
  </button>`;
}
/** a sports pack's page: the same page as a casino pack's; buying opens once the server sells them */
export function openSportPackPage(id: string) {
  const p = SPORT_PACKS.find((x) => x.id === id);
  if (!p) return;
  const s = asShop(p);
  const tiers = [1, 2, 3, 4]
    .map((t) => {
      const list = p.prizes.filter((x) => x.tier === t);
      if (!list.length) return '';
      const chance = list.reduce((a, x) => a + x.chance, 0);
      return `<div class="pk-tier-h t${t}"><b>${TIER[t]}</b><span>${pctText(chance)}</span></div><div class="pk-ins">${list.map(sportInside).join('')}</div>`;
    })
    .join('');
  const top = p.prizes.find((x) => x.tier === 1)!;
  const others = SPORT_PACKS.map((x) => `<button class="pk-sw${x.id === p.id ? ' on' : ''}" data-sswitch="${esc(x.id)}" aria-label="${esc(x.name)}">${soonPack(asShop(x), 'pk-xs')}</button>`).join('');
  const el = overlay(
    `<div class="pk-page">
      <section class="pk-hero">
        <div class="pk-left">
          <span class="pk-kicker">Sports pack</span>
          <h2 class="pk-big">${esc(p.name)}</h2>
          <div class="pk-per"><b>${cash(p.price * M)}</b><span>per pack</span></div>
          <p class="pk-blurb">${esc(p.blurb)} Prizes wait in your betslip under Free bets &amp; boosts, ready to use on your next bet.</p>
          <div class="pk-buyrow">
            <div class="pk-qty" role="group" aria-label="How many packs">${[1, 2, 3, 4, 5].map((n) => `<button data-qty="${n}" class="${n === 1 ? 'on' : ''}" disabled>${n}</button>`).join('')}</div>
            <button class="pk-buy" disabled>Coming soon</button>
          </div>
          <div class="pk-facts"><span>Top prize <b>${esc(sportPrizeName(top))}</b></span><span>Free bets pay <b>the profit</b></span><span>Provably fair</span></div>
        </div>
        <div class="pk-fan" data-fan>${fan(s, 1).replace('<div class="pk-seal-b"></div>', '<div class="pk-soon"><span><b>Coming soon</b></span></div><div class="pk-seal-b"></div>')}</div>
      </section>
      <section class="pk-switch"><h3>Switch packs</h3><div class="pk-sw-row">${others}</div></section>
      <section class="pk-inside">
        <h3>What's inside?</h3>
        <p>Every pack holds one prize, picked provably fair. A <b>free bet</b> pays the profit if it wins, not the stake. A <b>boost</b> adds to a winning bet's profit, up to its limit. Prizes last 7 days.</p>
        ${tiers}
      </section>
    </div>`,
    p.color,
  );
  const top3 = el.querySelector<HTMLElement>('[data-fan] .pk');
  if (top3) tilt(top3, 14);
  el.querySelectorAll<HTMLButtonElement>('[data-sswitch]').forEach((b) => b.addEventListener('click', () => {
    openSportPackPage(b.dataset.sswitch!);
    ov?.scrollTo({ top: 0 });
  }));
}
/** which packs the shop shows */
let packKind: 'all' | 'casino' | 'sports' = 'all';
export const setPackKind = (k: 'all' | 'casino' | 'sports') => (packKind = k);

/** the shop grid; prizes you keep wait in Rewards (header gift), with Play and Sell */
export function packsPage() {
  const tabs = `<div class="ac-kind pk-kind" role="tablist" aria-label="Pack type">${([['all', 'All'], ['casino', 'Casino'], ['sports', 'Sports']] as const).map(([id, l]) => `<button role="tab" class="${packKind === id ? 'on' : ''}" aria-selected="${packKind === id}" data-pk-kind="${id}">${l}</button>`).join('')}</div>`;
  const casino = packKind !== 'sports' ? shop.map(packCard).join('') : '';
  const sports = packKind !== 'casino' ? SPORT_PACKS.map(sportCard).join('') : '';
  const both = packKind === 'all';
  return `<section class="pk-shop">
    <div class="pk-hero"><div><h2>Booster Packs</h2><p>${packKind === 'sports' ? 'Free bets and betslip boosts inside. Use your prize on your next bet, or keep it in the betslip for later.' : 'Free spins, free bets, scratch cards and bonus rounds inside. Play your prize straight away, sell it back, or keep it in Rewards for later.'}</p></div></div>
    ${tabs}
    ${both ? `<h3 class="pk-sec">Casino</h3>` : ''}${casino ? `<div class="pk-grid">${casino}</div>` : ''}
    ${both ? `<h3 class="pk-sec">Sports</h3>` : ''}${sports ? `<div class="pk-grid">${sports}</div>` : ''}
  </section>`;
}

/** a kept prize as a Rewards row: what it is, where it plays, Play and Sell */
export function prizeRow(o: Opened) {
  const [what, game] = o.title.split(': ');
  const head = o.prize.kind === 'spins' ? `${o.prize.count} ${freeName(o.prize.gameId, false)}` : what!.replace(/ at .*/, '');
  const state = o.started ? `${o.left} of ${o.prize.count} left · ` : o.queued ? 'Up next · ' : '';
  const sub = `${state}${game ?? ''} · ${o.prize.kind === 'spins' ? `${cash(o.prize.bet, o.currency)} each` : `${cash(o.prize.bet, o.currency)} bet`}`;
  const art = ctx.promo(o.gameId);
  return `<div class="rw-row rw-prize t${o.tier}">
    <span class="rw-pz">${art ? `<img src="${esc(art)}" alt="" draggable="false">` : ''}</span>
    <div class="rw-t"><b>${esc(head)}</b><small><i class="rw-tier">${TIER[o.tier]}</i> ${esc(sub)}</small></div>
    <div class="rw-pz-acts"><button class="btn-claim" data-prize-play="${esc(o.id)}">Play</button>${o.started ? '' : `<button class="rw-sell" data-prize-sell="${esc(o.id)}">Sell ${cash(o.sellValue, o.currency)}</button>`}</div>
  </div>`;
}

/** clicks inside the lobby content that belong to packs; true if handled */
export function packClick(t: HTMLElement) {
  const sp = t.closest<HTMLElement>('[data-open-spack]');
  if (sp) {
    openSportPackPage(sp.dataset.openSpack!);
    return true;
  }
  const kind = t.closest<HTMLElement>('[data-pk-kind]');
  if (kind) {
    packKind = kind.dataset.pkKind as typeof packKind;
    const sec = kind.closest<HTMLElement>('.pk-shop');
    if (sec) {
      const host = sec.parentElement!;
      sec.outerHTML = packsPage();
      bindShop(host);
    }
    return true;
  }
  const open = t.closest<HTMLElement>('[data-open-pack]');
  if (open) {
    openPackPage(open.dataset.openPack!);
    return true;
  }
  const play = t.closest<HTMLButtonElement>('[data-prize-play]');
  if (play) {
    const o = prizes.find((x) => x.id === play.dataset.prizePlay);
    if (o) void redeem(o, play);
    return true;
  }
  const s = t.closest<HTMLButtonElement>('[data-prize-sell]');
  if (s) {
    const o = prizes.find((x) => x.id === s.dataset.prizeSell);
    if (o) void sell(o, s);
    return true;
  }
  return false;
}
