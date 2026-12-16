/**
 * Booster packs in the lobby: the shop row and page, a pack's page (what's inside, odds,
 * buy 1/3/5, try free), tearing the pack open, the prize reel, and the prize: play it now
 * (the game opens with the bonus on), sell it back, or open the next pack.
 */
import fireConfetti from 'canvas-confetti';
import './packs.css';
import type { PlatformClient } from '../../../packages/platform/src/client.js';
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
  launch: (gameId: string) => void;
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

export function initPacks(c: PackCtx) {
  ctx = c;
  // the pouch outline and foil, resolved against the page (CSS custom properties keep the URL as written)
  const root = document.documentElement.style;
  root.setProperty('--pk-mask', `url("${new URL('packs/mask.png', location.href).href}")`);
  root.setProperty('--pk-foil', `url("${new URL('packs/foil.png', location.href).href}")`);
  root.setProperty('--pk-holo', `url("${new URL('packs/holo.jpg', location.href).href}")`);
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

export const unclaimed = () => prizes.filter((p) => p.status === 'unclaimed');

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
  root.querySelectorAll<HTMLElement>('.pk-card .pk').forEach((el) => tilt(el, 10));
}

// ------------------------------------------------------------------ prizes

/** a prize card for the reel and the result: game art, what it is, its tier */
function prizeCard(x: { gameId: string; kind: string; mode: string; count: number; bet: number; title: string; tier: number }, cur: string) {
  const art = ctx.promo(x.gameId);
  const [what, game] = x.title.split(': ');
  const head = x.kind === 'spins' ? `${x.count} × ${cash(x.bet, cur)}` : what!.replace(/ at .*/, '');
  const sub = x.kind === 'spins' ? 'Free spins' : `Bonus round · ${cash(x.bet, cur)} bet`;
  return `<div class="pz t${x.tier}">
    ${art ? `<img src="${esc(art)}" alt="" draggable="false">` : ''}
    <div class="pz-shade"></div>
    <div class="pz-txt"><b>${esc(head)}</b><span>${esc(sub)}</span><small>${esc(game ?? '')}</small></div>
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
const ARROWS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l6 6-6 6M13 6l6 6-6 6"/></svg>';

/** a prize tile for "What's inside" */
function insideTile(x: ShopPrize, cur: string) {
  const art = ctx.promo(x.gameId);
  const [what, game] = x.title.split(': ');
  const head = x.kind === 'spins' ? `${x.count} free spins` : what!.replace(/ at .*/, '');
  const sub = x.kind === 'spins' ? `${cash(x.bet, cur)} each` : `${cash(x.bet, cur)} bet`;
  return `<div class="pk-in t${x.tier}">
    <div class="pk-in-art">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : ''}<span class="pk-in-odds">${pctText(x.chance)}</span></div>
    <span class="pk-in-k">${x.kind === 'spins' ? 'Free spins' : 'Bonus round'} · ${esc(game ?? '')}</span>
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
    toast(/INSUFFICIENT/.test(m) ? 'Not enough balance for that many packs' : m, 'err');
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
      <div class="pk-hint">${ARROWS}${HAND}<span>Drag across the top to tear it open</span></div>
      <div class="pk-tear-stage">${packHtml(p, 'pk-lg pk-tearable')}<div class="pk-guide"><i></i></div></div>
      <button class="pk-tap" data-tap>Tap to open</button>
    </div>`,
    p.color,
  );
  const pk = el.querySelector<HTMLElement>('.pk-tearable')!;
  tilt(pk, 8);
  const top = pk.querySelector<HTMLElement>('.pk-top')!;
  let progress = 0;
  let done = false;
  let start: { x: number; w: number } | null = null;
  const set = (t: number) => {
    progress = Math.max(0, Math.min(1, t));
    pk.style.setProperty('--tear', String(progress));
  };
  const finish = () => {
    if (done) return;
    done = true;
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

function reel(p: ShopPack, opens: Opened[], i: number) {
  const o = opens[i]!;
  const N = 46;
  const AT = 38;
  const cards = reelCards(p, o, N, AT);
  const el = overlay(
    `<div class="pk-reel-wrap">
      ${o.demo ? '<div class="pk-demo"><b>DEMO</b>Nothing is charged or kept</div>' : ''}
      ${thumbs(p, opens, i)}
      <div class="pk-reel"><div class="pk-strip-r">${cards.map((x) => prizeCard(x, p.currency)).join('')}</div><div class="pk-streaks"></div></div>
      <div class="pk-result" hidden></div>
    </div>`,
    p.color,
  );
  const strip = el.querySelector<HTMLElement>('.pk-strip-r')!;
  const items = [...strip.children] as HTMLElement[];
  const wrap = el.querySelector<HTMLElement>('.pk-reel')!;
  // layout sizes (not the turned, scaled boxes)
  const card = () => items[0]!.offsetWidth;
  const gap = () => parseFloat(getComputedStyle(strip).columnGap || '18') || 18;
  const target = () => wrap.clientWidth / 2 - (AT * (card() + gap()) + card() / 2);
  // land a little off centre, then settle onto it
  const jitter = (Math.random() - 0.5) * 0.6;
  const dur = 5600;
  const t0 = performance.now();
  let last = 0;
  let lastT = t0;
  const ease = (t: number) => 1 - (1 - t) ** 4.2;
  const place = (pos: number) => {
    strip.style.transform = `translate3d(${pos}px,0,0)`;
    // coverflow: cards turn away from the centre
    const w = card() + gap();
    const mid = wrap.clientWidth / 2;
    items.forEach((it, k) => {
      const d = (pos + k * w + card() / 2 - mid) / w;
      if (Math.abs(d) > 5) return;
      const a = Math.max(-1, Math.min(1, d));
      it.style.transform = `rotateY(${-a * 34}deg) scale(${1 - Math.min(1.5, Math.abs(d)) * 0.14})`;
      it.style.opacity = String(1 - Math.min(0.55, Math.abs(d) * 0.22));
      it.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
    });
  };
  const frame = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    const endX = target() - jitter * card();
    const pos = endX * ease(k) + (wrap.clientWidth / 2 - card() / 2) * (1 - ease(k));
    place(pos);
    // speed: motion blur and streaks while it flies
    const v = Math.abs(pos - last) / Math.max(1, t - lastT);
    last = pos;
    lastT = t;
    wrap.style.setProperty('--blur', `${Math.min(10, v * 1.6).toFixed(1)}px`);
    wrap.style.setProperty('--speed', Math.min(1, v / 4).toFixed(2));
    if (k < 1) requestAnimationFrame(frame);
    else settle(pos);
  };
  const settle = (from: number) => {
    // ease the last bit of the jitter out so the prize sits dead centre
    const to = target();
    const s0 = performance.now();
    wrap.style.setProperty('--blur', '0px');
    wrap.style.setProperty('--speed', '0');
    const step = (t: number) => {
      const k = Math.min(1, (t - s0) / 520);
      place(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
      else {
        items[AT]!.classList.add('won');
        wrap.classList.add('landed');
        setTimeout(() => showResult(p, opens, i), 350);
      }
    };
    requestAnimationFrame(step);
  };
  requestAnimationFrame(frame);
}

function showResult(p: ShopPack, opens: Opened[], i: number) {
  const o = opens[i]!;
  const el = ov!;
  const box = el.querySelector<HTMLElement>('.pk-result')!;
  const left = opens.length - i - 1;
  const art = ctx.promo(o.gameId);
  const [what, game] = o.title.split(': ');
  const head = o.prize.kind === 'spins' ? `${o.prize.count} × ${cash(o.prize.bet, o.currency)}` : what!.replace(/ at .*/, '');
  const sub = o.prize.kind === 'spins' ? `Free spins on ${game}` : `Bonus round on ${game} · ${cash(o.prize.bet, o.currency)} bet`;
  const acts = o.demo
    ? `<div class="pk-acts"><button class="pk-buy" data-again>Buy this pack · ${cash(p.price, p.currency)}</button><button class="pk-try" data-retry>Try again</button></div>
       <p class="pk-note">Demo: no real prize. Nothing was charged or credited.</p>`
    : `<div class="pk-acts"><button class="pk-buy" data-play>Play now</button><button class="pk-try" data-sell>Sell for ${cash(o.sellValue, o.currency)}</button></div>
       ${left > 0 ? `<button class="pk-next" data-next>${ARROWS}<span>Open next pack</span><small>${left} left</small></button>` : '<button class="pk-later" data-later>Keep it for later</button>'}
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
  on('[data-later]', () => closeOverlay());
  on('[data-retry]', (b) => void buyAndOpen(p, 1, true, b));
  on('[data-again]', () => openPackPage(p.id));
  on('[data-play]', (b) => void redeem(o, b));
  on('[data-sell]', (b) => void sell(o, b, () => (left > 0 ? opening(p, opens, i + 1) : closeOverlay())));
}

export async function redeem(o: Opened, btn?: HTMLButtonElement) {
  if (btn) btn.disabled = true;
  try {
    const r = await ctx.api().call<{ gameId: string }>('lobby', 'redeemPack', { playerId: ctx.player(), openId: o.id });
    prizes = prizes.map((x) => (x.id === o.id ? { ...x, status: 'redeemed' } : x));
    ctx.changed();
    closeOverlay();
    ctx.launch(r.gameId);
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
    toast(`Sold for ${cash(r.amount, o.currency)}`, 'ok');
    after?.();
  } catch (e) {
    if (btn) btn.disabled = false;
    toast(errMsg(e), 'err');
  }
}

// ------------------------------------------------------------------ the packs page

/** shop grid and the player's prizes waiting to be played */
export function packsPage() {
  const mine = unclaimed();
  const cur = ctx.currency();
  return `<section class="pk-shop">
    <div class="pk-hero"><div><h2>Booster Packs</h2><p>Free spins and bonus rounds inside. Open one, play it straight away, or sell it back.</p></div></div>
    <div class="pk-grid">${shop.map(packCard).join('')}</div>
    ${
      mine.length
        ? `<div class="row-h pk-mine-h"><h2>Your prizes<small>${mine.length}</small></h2></div>
           <div class="pk-mine">${mine
             .map(
               (o) => `<div class="pk-prize" data-prize="${esc(o.id)}">
                 ${prizeCard({ ...o.prize, title: o.title, tier: o.tier }, o.currency)}
                 <div class="pk-prize-acts"><button class="pk-buy sm" data-prize-play="${esc(o.id)}">Play</button><button class="pk-try sm" data-prize-sell="${esc(o.id)}">Sell ${cash(o.sellValue, o.currency || cur)}</button></div>
               </div>`,
             )
             .join('')}</div>`
        : ''
    }
  </section>`;
}

/** clicks inside the lobby content that belong to packs; true if handled */
export function packClick(t: HTMLElement) {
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
