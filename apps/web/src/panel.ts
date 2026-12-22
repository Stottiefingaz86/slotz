/**
 * The right-hand panel (Stake's "extensions"): community Chat, For You and the Betslip.
 * Chat follows the Onsite Chat PRD: rooms by language, @mentions, replies, emoji, rules, online count,
 * paused-on-scroll, rain drops with a countdown, Make it rain, tips, profiles, big-win sharing.
 * On the real site messages are kept on the server: everyone in a room sees them, and they're still there after a
 * refresh. The Demo's room is simulated.
 * Money (rain, tips) only ever moves through the platform.
 */
import { screenChat } from '../../../packages/platform/src/chat.js';
import { RAIN_SHARED_DEVICE } from '../../../packages/platform/src/security.js';
import { modal } from './ui.js';
import { siteMode } from '../../../packages/platform/src/client.js';
/** the Real Site has no simulated room: only real people (for now, just you) */
const REAL = siteMode() === 'real';

type Game = { id: string; name: string; thumb?: string; tile?: string; promo?: string; kind: string; status: string };
/** a rain as the platform shows it: open to join until closesAt, then drawn (random winners share the pot equally) */
type Rain = {
  id: string; kind: 'house' | 'pot' | 'admin'; open: boolean; opensAt: number; closesAt: number; next: number;
  potUsd: number; seedUsd: number; entryUsd: number; seats: number; winShare?: number; entrants: number; joined: boolean;
  drawn: boolean; drawnAt?: number; eachUsd?: number; winnerCount?: number; winnerNames?: string[]; wonUsd?: number;
};
type Rains = { house?: Rain; pot?: Rain; admin?: Rain; last: Rain[]; eligible: boolean; why?: string };
export interface PanelCtx {
  svg: (k: string, cls?: string) => string;
  esc: (s: string) => string;
  toast: (msg: string, kind?: 'ok' | 'err' | 'info' | 'warn' | 'pending' | 'user', o?: { title?: string; ms?: number; action?: { label: string; run: () => void } }) => { close: () => void };
  /** keep it in the player's notifications (the bell), for when the toast is missed */
  note: (n: { id: string; title: string; body: string }) => void;
  call: <T>(method: string, args?: Record<string, unknown>) => Promise<T>;
  cash: (micros: number) => string;
  games: () => Game[];
  recent: () => string[];
  launch: (id: string) => void;
  playerId: () => string;
  me: () => { name: string; tier: string; tierName: string; progress: number; next: string };
  badge: (tier: string) => string;
  signedIn: () => boolean;
  signIn: () => void;
  /** For You is personal: signed out, it opens sign-up instead */
  signUp: () => void;
  setBalance: (m: number) => void;
  missionNote: () => string;
  rewardsReady: () => { id: string; name: string; amount: number }[];
  openRewards: () => void;
  go: (view: string) => void;
  errMsg: (e: unknown) => string;
  sfx: (name: 'rain_make' | 'rain_join' | 'rain_start' | 'rain_alert' | 'rain_win') => void;
  /** the balance changed on the platform (a rain paid out): fetch it */
  refreshBalance: () => void;
  /** the betslip changed (a pick added or removed) */
  slipChanged: () => void;
  /** a shared bet's price in the player's odds format, and the parlay mark */
  betOdds?: (dec: number) => string;
  betMark?: () => string;
}
let c: PanelCtx;
let el: HTMLElement;
let tab: 'chat' | 'foryou' = 'chat';

// ------------------------------------------------------------------ the betslip
/** a pick on a market. Sports is coming soon: picks can be made and the slip shows what they'd pay, but no bet can be
 *  placed until live odds are in */
export type SlipPick = { id: string; group: string; market: string; pick: string; side: 'Yes' | 'No'; cents: number; sport: string };
let slip: SlipPick[] = [];
export const slipHas = (id: string) => slip.some((p) => p.id === id);
/** the count on the Betslip item in the panel menu and on the panel's tab */
export const slipCountBadge = () => `<em class="bs-n" data-bs-n${slip.length ? '' : ' hidden'}>${slip.length}</em>`;
function syncSlip() {
  document.querySelectorAll<HTMLElement>('[data-bs-n]').forEach((n) => {
    n.textContent = String(slip.length);
    n.hidden = !slip.length;
  });
  c.slipChanged();
}
/** add a pick (the slip opens), or take it off if it's already there. One pick per market: a new one replaces it */
export function togglePick(p: SlipPick) {
  if (slipHas(p.id)) slip = slip.filter((x) => x.id !== p.id);
  else slip = [...slip.filter((x) => x.group !== p.group), p];
  syncSlip();
  if (slip.length) openSlip();
  else paintSlip();
}
/* The betslip is its own drawer (the Design Agent V5 slip): on phones a bottom sheet over a dimmed page, with a grip to
   drag it down; on desktop a 375px card docked at the bottom centre, opened from the Betslip bar on Sports */
let bs: HTMLElement | null = null;
function slipRoot() {
  if (bs) return bs;
  bs = document.createElement('div');
  bs.className = 'bs-root';
  bs.hidden = true;
  bs.innerHTML = `<button type="button" class="bs-back" data-bs-close aria-label="Close betslip"></button>
    <aside class="bs-sheet" role="dialog" aria-modal="true" aria-label="Betslip">
      <div class="bs-grip" data-bs-grip aria-hidden="true"><span></span></div>
      <header class="bs-h"><b>Betslip</b>${slipCountBadge()}<button type="button" class="bs-close" data-bs-close aria-label="Close">${c.svg('close')}</button></header>
      <div class="bs-body" data-bs-body></div>
    </aside>`;
  document.body.appendChild(bs);
  bs.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-bs-close]')) return closeSlip();
    const bx = t.closest<HTMLElement>('[data-bs-x]');
    if (bx) {
      slip = slip.filter((x) => x.id !== bx.dataset.bsX);
      syncSlip();
      return paintSlip();
    }
    if (t.closest('[data-bs-clear]')) {
      slip = [];
      syncSlip();
      return paintSlip();
    }
    const go = t.closest<HTMLElement>('[data-xc-go]');
    if (go) {
      closeSlip();
      c.go(go.dataset.xcGo!);
    }
  });
  // phones: drag the grip down to close
  const sheet = bs.querySelector<HTMLElement>('.bs-sheet')!;
  let y0 = 0;
  let dy = 0;
  bs.querySelector('[data-bs-grip]')!.addEventListener('touchstart', (e) => {
    y0 = (e as TouchEvent).touches[0]!.clientY;
    dy = 0;
    sheet.style.transition = 'none';
  }, { passive: true });
  bs.querySelector('[data-bs-grip]')!.addEventListener('touchmove', (e) => {
    dy = Math.max(0, (e as TouchEvent).touches[0]!.clientY - y0);
    sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  bs.querySelector('[data-bs-grip]')!.addEventListener('touchend', () => {
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (dy > 90) closeSlip();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && bs && !bs.hidden) closeSlip();
  });
  return bs;
}
function paintSlip() {
  if (!bs || bs.hidden) return;
  bs.querySelector<HTMLElement>('[data-bs-body]')!.innerHTML = slipHtml();
}
export function openSlip() {
  const r = slipRoot();
  if (!el.hidden) closePanel();
  r.hidden = false;
  paintSlip();
  document.body.classList.add('bs-open');
  requestAnimationFrame(() => r.classList.add('in'));
}
export function closeSlip() {
  if (!bs) return;
  bs.classList.remove('in');
  document.body.classList.remove('bs-open');
  setTimeout(() => bs && !bs.classList.contains('in') && (bs.hidden = true), 260);
}
function slipHtml() {
  if (!slip.length)
    return `<div class="bs-empty">${c.svg('bets')}<b>Your betslip is empty</b><span>Sports betting opens soon. Your picks will land here.</span></div>`;
  // what $10 would pay: a winning contract pays $1, so $10 at 59¢ buys 16.9 of them; a combo multiplies through
  const pays = 10 / slip.reduce((m, p) => m * (p.cents / 100), 1);
  return `<div class="bs">
    <div class="bs-list">${slip.map((p) => `<div class="bs-pick"><span class="bs-ic">${c.svg(p.sport)}</span><span class="bs-t"><b>${c.esc(p.pick)}</b><small>${c.esc(p.market)}</small></span><span class="bs-side ${p.side === 'Yes' ? 'y' : 'n'}">${p.side} ${p.cents}¢</span><button type="button" class="bs-x" data-bs-x="${c.esc(p.id)}" aria-label="Remove">${c.svg('close')}</button></div>`).join('')}</div>
    <div class="bs-foot">
      <div class="bs-sum"><span>${slip.length > 1 ? `Combo · ${slip.length} picks` : 'Single'}</span><span>$10 pays <b>$${pays.toFixed(2)}</b></span></div>
      <button type="button" class="bs-place" disabled>Betting opens soon</button>
      <p class="bs-note">A preview: bets open once live odds are in.</p>
      <button type="button" class="bs-clear" data-bs-clear>Clear betslip</button>
    </div>
  </div>`;
}
let room = (() => {
  try {
    const k = localStorage.getItem('chatRoom') ?? 'en';
    return ['en', 'es', 'vip', 'hr'].includes(k) ? k : 'en';
  } catch {
    return 'en';
  }
})();
let paused = false;
let unseen = 0;
let rains: Rains | null = null;
/** the free rain shown in the banner: a staff rain while one is open, else the house rain */
const freeRain = () => (rains?.admin?.open ? rains.admin : rains?.house) ?? null;
let announced = '';
/** draws already told about (so each result shows once) */
const told = new Set<string>();
let rainBusy = false;
let rainAt = 0;
async function loadRains() {
  if (rainBusy) return;
  rainBusy = true;
  try {
    const r = await c.call<Rains>('rainInfo');
    // the first load only remembers past draws, it doesn't announce them
    if (!rains) for (const d of r.last) told.add(d.id);
    rains = r;
    rainAt = Date.now();
    for (const d of r.last) if (!told.has(d.id)) rainDrawn(d);
  } catch {
    /* keep the last */
  } finally {
    rainBusy = false;
  }
}
let lastSent = 0;
let sending = false;
const blocked = new Set<string>();

/** chat rooms: [id, name, flag or badge tier, lowest VIP tier that can join (none = everyone)] */
const ROOMS: [string, string, string, string][] = [
  ['en', 'English', 'gb', 'none'],
  ['es', 'Español', 'es', 'none'],
  ['vip', 'VIP Lounge', 'platinum', 'platinum'],
  ['hr', 'High Rollers', 'diamond', 'diamond'],
];
const TIER_ORDER = ['none', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'black', 'obsidian'];
const TIER_NAME: Record<string, string> = { platinum: 'Platinum', diamond: 'Diamond' };
/** can the player in this room? VIP rooms need a tier, and an account */
const canJoin = (r: (typeof ROOMS)[number]) => r[3] === 'none' || (c.signedIn() && TIER_ORDER.indexOf(c.me().tier) >= TIER_ORDER.indexOf(r[3]));
const roomIc = (r: (typeof ROOMS)[number]) => (FLAGS[r[2]] ? flag(r[2]) : `<span class="xc-rb">${c.badge(r[2])}</span>`);
const curRoom = () => {
  const r = ROOMS.find((x) => x[0] === room)!;
  return canJoin(r) ? r : ROOMS[0]!;
};
/** flags drawn as SVG (emoji flags show as letters on Windows); the span rounds and rims them */
export const FLAGS: Record<string, string> = {
  gb: '<svg viewBox="0 0 60 40" aria-hidden="true"><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#C8102E" stroke-width="2.6" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="12" d="M30 0v40M0 20h60"/><path stroke="#C8102E" stroke-width="7" d="M30 0v40M0 20h60"/></svg>',
  es: '<svg viewBox="0 0 60 40" aria-hidden="true"><path fill="#AA151B" d="M0 0h60v40H0z"/><path fill="#F1BF00" d="M0 10h60v20H0z"/><rect x="13" y="15" width="6" height="10" rx="1.5" fill="#AA151B" opacity=".85"/></svg>',
};
export const flag = (k: string) => `<span class="flag">${FLAGS[k] ?? ''}</span>`;
const EMOJI = '😀 😂 🤣 😅 😎 🤩 🥳 😭 😤 🤯 🙏 👏 🔥 💯 💰 💸 🎰 🍀 🚀 🌧️ ⚡ 👑 💎 ❤️'.split(' ');
const TIERS: [string, string][] = [['none', 'Unranked'], ['bronze', 'Bronze'], ['silver', 'Silver'], ['gold', 'Gold'], ['platinum', 'Platinum'], ['diamond', 'Diamond'], ['black', 'Black'], ['obsidian', 'Obsidian']];
const NAMES = ['lucky_lemur', 'spinwizard', 'NeonNomad', 'reelqueen', 'CashCowboy', 'midnightminer', 'goldfinch', 'TurboTom', 'pixelpanda', 'quietbluff', 'jackpotjules', 'risingtide', 'mr_multiplier', 'ByteBandit', 'velvetvault', 'saltyseven', 'nova_x', 'thunderhoof', 'Ruby_R', 'lanternlad', 'crashtest', 'mintcondition', 'BigBlindBen', 'hopefulhal'];
const LINES_ES = [
  '¿alguna suerte hoy?', 'suerte a todos 🍀', 'lantern lode está que arde', 'misión diaria hecha ✅', '¿quién pilló la última lluvia?', 'chicken road en difícil es puro estrés 😅',
  'por fin entró el bono de power monger', 'crash llegó a 40x y yo saqué en 2 😭', 'mañana cofre semanal 🙏', 'plinko en alto riesgo es una locura', 'buenas', 'me falta un nivel para bronce',
  'los rasca y gana están pagando', 'el rakeback suma la verdad', 'buen premio!', 'vamooos 🚀', 'gracias por la lluvia ❤️', 'alguien de España? 🇪🇸',
];
const LINES = [
  'any luck today?', 'gl everyone 🍀', 'lantern lode is cooking rn', 'just maxed my daily mission', 'who caught the last rain?', 'chicken road on hard is pure stress 😅',
  'power monger bonus finally landed', 'crash went 40x and I cashed at 2 😭', 'weekly chest tomorrow 🙏', 'plinko high risk is wild', 'gm', 'need one more level for silver',
  'scratch cards hitting tonight', 'rakeback adds up ngl', 'anyone tried the mega bonus pack?', 'that 3d foil on the vip page 🤩', 'nice hit!', 'lets gooo 🚀', 'brb', 'ty for the rain ❤️',
];
const tierOf = (n: string) => TIERS[[...n].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7) % TIERS.length]!;
const rnd = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
const fmtUsd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** text written by players (tip notes): blocked text isn't shown, swearing is bleeped */
const clean = (s: string) => {
  const r = screenChat(s);
  return r.verdict === 'block' ? '' : r.text;
};

export function initPanel(ctx: PanelCtx) {
  c = ctx;
  el = document.createElement('aside');
  el.className = 'xp';
  el.hidden = true;
  el.setAttribute('aria-label', 'Chat and For You');
  document.body.appendChild(el);
  el.innerHTML = `<header class="xp-h">
      <div class="xp-seg" role="tablist"><button data-xp-tab="chat">Chat</button><button data-xp-tab="foryou">For You</button></div>
      <div class="xc-room" data-xc-roombox></div>
      <button class="xp-x" data-xp-close aria-label="Close">${c.svg('close')}</button>
    </header>
    <div class="xp-body" data-xp-body></div>`;
  el.addEventListener('click', (e) => void onClick(e));
  el.addEventListener('submit', (e) => void onSubmit(e));
  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-xc-in]')) el.querySelector('[data-xc-left]')!.textContent = String(160 - t.value.length);
  });
  void loadRains();
  setInterval(tickRain, 1000);
  scheduleChatter();
  // ?rain=preview shows the rain alert a few seconds after load, to see it without waiting for a drop
  if (new URLSearchParams(location.search).get('rain') === 'preview')
    setTimeout(() => {
      if (!freeRain() || (!el.hidden && tab === 'chat')) return;
      c.sfx('rain_alert');
      rainAlert('0:59');
      if (alertEl) alertEl.dataset.preview = '1';
      setTimeout(dropAlert, 12_000);
    }, 4000);
}

export function openPanel(which: 'chat' | 'foryou') {
  if (which === 'foryou' && !c.signedIn()) return c.signUp();
  tab = which;
  if (which === 'chat') {
    dropAlert();
    // catch up straight away
    void syncChat();
  }
  el.hidden = false;
  document.body.classList.add('xp-open');
  // opened from a game (a rain alert, the menu): it shows over the game page instead of behind it
  document.body.classList.toggle('xp-over', document.body.classList.contains('on-game'));
  render();
  requestAnimationFrame(() => el.classList.add('in'));
}
export function closePanel() {
  el.classList.remove('in');
  document.body.classList.remove('xp-open', 'xp-over');
  setTimeout(() => (el.hidden = true), 220);
}
export const panelOpen = () => !el.hidden;

function render() {
  el.querySelectorAll<HTMLElement>('[data-xp-tab]').forEach((b) => b.classList.toggle('on', b.dataset.xpTab === tab));
  el.querySelector<HTMLElement>('[data-xc-roombox]')!.innerHTML = tab === 'chat' ? roomPicker() : '';
  const body = el.querySelector<HTMLElement>('[data-xp-body]')!;
  body.innerHTML = tab === 'chat' ? chatHtml() : forYouHtml();
  if (tab === 'chat') {
    const list = body.querySelector<HTMLElement>('[data-xc-list]')!;
    for (const m of history) list.appendChild(m.cloneNode(true));
    // the Beta's room is real people only: say so while it's quiet
    if (REAL && !history.length) list.insertAdjacentHTML('beforeend', '<div class="xc-quiet" data-xc-quiet><b>It’s quiet in here</b><span>Be the first to say hi.</span></div>');
    paused = false;
    toEnd(list);
    const rainsBox = body.querySelector<HTMLElement>('.xc-rains');
    list.addEventListener('scroll', () => {
      // reading back through the chat: the rains slim down to one line each, and open again at the newest
      const end = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
      rainsBox?.classList.toggle('mini', !end);
      if (Date.now() < autoUntil) return;
      const atEnd = end;
      if (atEnd && paused) resume();
      else if (!atEnd && !paused) {
        paused = true;
        body.querySelector('[data-xc-paused]')!.removeAttribute('hidden');
      }
    });
    tickRain();
  }
}

// ------------------------------------------------------------------ chat
const history: HTMLElement[] = [];
/** the room dropdown in the panel header: language rooms, then VIP rooms locked below their tier */
function roomPicker() {
  const r = curRoom();
  const short: Record<string, string> = { vip: 'VIP', hr: 'High Rollers' };
  return `<button type="button" class="xc-rbtn" data-xc-rbtn aria-haspopup="listbox" aria-expanded="false" aria-label="Chat room: ${r[1]}">${roomIc(r)}<b>${short[r[0]] ?? r[1]}</b>${c.svg('chev', 'ic xc-chev')}</button>
    <div class="xc-rmenu" role="listbox" data-xc-rmenu hidden>${ROOMS.map((x) => {
      const [k, n, , min] = x;
      const on = k === r[0];
      const open = canJoin(x);
      const tail = on ? c.svg('check', 'ic xc-tick') : open ? '' : `<em class="xc-lock">${c.svg('lock', 'ic')}${TIER_NAME[min] ?? min}+</em>`;
      return `${k === 'vip' ? '<div class="xc-rsep">VIP rooms</div>' : ''}<button type="button" role="option" aria-selected="${on}" aria-disabled="${!open}" class="${on ? 'on' : ''}${open ? '' : ' locked'}" data-xc-room="${k}">${roomIc(x)}<span>${n}</span>${tail}</button>`;
    }).join('')}</div>`;
}
function chatHtml() {
  return `<div class="xc">

    <div class="xc-rains"><div class="xc-rain" data-xc-rain></div><div class="xc-rain" data-xc-pot></div></div>
    <div class="xc-list" data-xc-list aria-live="polite"></div>
    <button class="xc-paused" data-xc-paused hidden>${c.svg('pip')}Chat paused due to scroll<b data-xc-new></b></button>
    <form class="xc-form" data-xc-form>
      <div class="xc-who" data-xc-whobox role="dialog" aria-label="Who’s online" hidden></div>
      <div class="xc-in"><input data-xc-in maxlength="160" placeholder="${c.signedIn() ? 'Type your message' : 'Sign in to chat'}" autocomplete="off" ${c.signedIn() ? '' : 'disabled'}><button type="button" class="xc-emo" data-xc-emo aria-label="Emoji">😀</button></div>
      <div class="xc-emoji" data-xc-emoji hidden>${EMOJI.map((e) => `<button type="button" data-xc-e="${e}">${e}</button>`).join('')}</div>
      <div class="xc-foot">
        <button type="button" class="xc-on" data-xc-who aria-haspopup="dialog" aria-expanded="false" title="See who’s online"><i></i>Online: <b data-xc-online>${online().toLocaleString('en-US')}</b></button>
        <span class="xc-left" data-xc-left>160</span>
        <button type="button" class="xc-ic" data-xc-make title="Make it rain" aria-label="Make it rain">${RAIN_IC}</button>
        <button type="button" class="xc-ic" data-xc-rules title="Chat rules" aria-label="Chat rules">${c.svg('bets')}</button>
        <button class="xc-send">Send</button>
      </div>
    </form>
  </div>`;
}
const RAIN_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5a8.5 8.5 0 0 1 8.47 7.8c.05.6-.43 1.1-1.03 1.1H13v7.1a3 3 0 0 1-6 0 1 1 0 1 1 2 0 1 1 0 0 0 2 0v-7.1H4.56c-.6 0-1.08-.5-1.03-1.1A8.5 8.5 0 0 1 12 2.5Z"/></svg>';
let onlineN = 1180 + Math.floor(Math.random() * 300);
const online = () => onlineN;
/** players in the chat, short: 7, 950, 1k, 2.7k, 12k, 1.2m */
export function shortCount(n: number) {
  const t = (v: number, u: string) => `${(Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, '')}${u}`;
  return n < 1000 ? String(Math.max(0, Math.round(n))) : n < 10_000 ? t(n / 1000, 'k') : n < 1_000_000 ? `${Math.floor(n / 1000)}k` : t(n / 1_000_000, 'm');
}
/** the online badge for chat links in the menus (green dot and the short count); filled in as the count changes */
export const onlineBadge = () => `<em class="chat-on" data-chat-online aria-label="${onlineN.toLocaleString('en-US')} online"><i></i>${shortCount(onlineN)}</em>`;
function showOnline() {
  const on = el?.querySelector('[data-xc-online]');
  if (on) on.textContent = onlineN.toLocaleString('en-US');
  document.querySelectorAll<HTMLElement>('[data-chat-online]').forEach((b) => {
    b.innerHTML = `<i></i>${shortCount(onlineN)}`;
    b.setAttribute('aria-label', `${onlineN.toLocaleString('en-US')} online`);
  });
  // the phone's chat button: a green dot while people are in the chat (the sidebar's live count, as a dot)
  document.querySelectorAll<HTMLElement>('.mnav .mp-chat').forEach((b) => {
    b.classList.toggle('live', onlineN > 0);
    b.setAttribute('aria-label', onlineN > 0 ? `Chat, ${onlineN.toLocaleString('en-US')} online` : 'Chat');
  });
}

/** a rain message: a foil card like the VIP plates (blue for rain), the names as chips */
function rainCard(title: string, body: string, names: string[] = [], more = 0) {
  const d = document.createElement('div');
  d.className = 'xm rainm foil t-rain';
  d.innerHTML = `<i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
    <div class="rm-h"><i class="rain-holo" aria-hidden="true"></i><b>${c.esc(title)}</b></div>
    <div class="rm-b">${body}</div>
    ${names.length ? `<div class="rm-n">${names.map((n) => `<button class="rm-u" data-xc-user="${c.esc(n)}">${c.esc(n)}</button>`).join('')}${more ? `<em>+${more} more</em>` : ''}</div>` : ''}`;
  return d;
}
/** when a message was sent: the time today, the day and time this week, the date before that (the full date on hover) */
function stamp(at: number) {
  const d = new Date(at);
  const now = new Date();
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  const txt = days <= 0 ? hm : days === 1 ? `Yesterday ${hm}` : days < 7 ? `${d.toLocaleDateString([], { weekday: 'short' })} ${hm}` : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  const full = d.toLocaleString([], { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return `<time class="xm-time" datetime="${d.toISOString()}" title="${c.esc(full)}">${c.esc(txt)}</time>`;
}
function msgEl(o: { name: string; tier?: string; text?: string; reply?: { to: string; text: string }; win?: { game: Game | undefined; x: number; win: string; bet: string }; me?: boolean; system?: string; at?: number }) {
  const d = document.createElement('div');
  if (o.system) {
    d.className = 'xm sys';
    d.innerHTML = o.system;
    return d;
  }
  if (blocked.has(o.name)) return null;
  // VIP rooms: everyone else in there is at the room's tier or above
  const min = TIER_ORDER.indexOf(curRoom()[3]);
  const tier = o.tier ?? (min > 0 ? TIER_ORDER[min + ([...o.name].length % (TIER_ORDER.length - min))]! : tierOf(o.name)[0]);
  d.className = `xm${o.me ? ' me' : ''}`;
  const meName = c.me().name;
  const text = c.esc(o.text ?? '').replace(/@([\w.-]+)/g, (m, n) => `<span class="xm-at${n === meName ? ' you' : ''}">${m}</span>`);
  const winCard = o.win
    ? `<div class="xw"><span class="xw-th">${o.win.game?.thumb ? `<img src="${c.esc(o.win.game.thumb)}" alt="">` : ''}</span><span class="xw-t"><small>Big win</small><b>${c.esc(o.win.game?.name ?? '')}</b><em>${o.win.x.toFixed(2)}× · ${c.esc(o.win.win)}</em></span>${o.win.game ? `<button class="xw-go" data-xc-play="${c.esc(o.win.game.id)}">Play</button>` : ''}</div>`
    : '';
  d.innerHTML = `${stamp(o.at ?? Date.now())}${o.reply ? `<div class="xm-re">Replying to <span class="xm-at">@${c.esc(o.reply.to)}</span><span>${c.esc(o.reply.text)}</span></div>` : ''}
    <div class="xm-l"><span class="xm-b">${c.badge(tier)}</span><button class="xm-u" data-xc-user="${c.esc(o.name)}" data-xc-tier="${c.esc(tier)}">${c.esc(o.name)}</button>:${text ? ` <span class="xm-t">${text}</span>` : ''}</div>${winCard}
    ${o.me ? '' : `<button class="xm-more" data-xc-reply="${c.esc(o.name)}" aria-label="Reply">${c.svg('chev')}</button>`}`;
  return d;
}
function post(m: HTMLElement | null) {
  if (!m) return;
  history.push(m);
  if (history.length > 100) history.shift();
  const list = el.querySelector<HTMLElement>('[data-xc-list]');
  if (!list || tab !== 'chat' || el.hidden) return;
  list.querySelector('[data-xc-quiet]')?.remove();
  list.appendChild(m.cloneNode(true));
  while (list.children.length > 100) list.firstElementChild!.remove();
  if (paused) {
    unseen++;
    el.querySelector('[data-xc-new]')!.textContent = ` · ${unseen} new`;
  } else toEnd(list);
}
/** our own scrolls to the newest message don't count as the player scrolling up */
let autoUntil = 0;
function toEnd(list: HTMLElement) {
  autoUntil = Date.now() + 400;
  list.scrollTop = list.scrollHeight;
  requestAnimationFrame(() => {
    autoUntil = Date.now() + 400;
    list.scrollTop = list.scrollHeight;
  });
}
function resume() {
  paused = false;
  unseen = 0;
  const p = el.querySelector('[data-xc-paused]');
  p?.setAttribute('hidden', '');
  const n = el.querySelector('[data-xc-new]');
  if (n) n.textContent = '';
  const list = el.querySelector<HTMLElement>('[data-xc-list]');
  if (list) toEnd(list);
}

/** the simulated room: a message every couple of seconds, now and then a shared win, a reply, a mention */
function scheduleChatter() {
  if (REAL) {
    onlineN = 1;
    // the real room: what's been said (kept on the server), then new messages every few seconds while chat is open
    void syncChat();
    // every 3 seconds while the chat is open and on screen; every 20 seconds otherwise
    setInterval(() => {
      const open = !el.hidden && tab === 'chat' && document.visibilityState === 'visible';
      if (open || (!document.hidden && Date.now() - lastSync > 20_000)) void syncChat();
    }, 3000);
    return;
  }
  const games = () => c.games().filter((g) => g.status === 'live');
  // a little history so the room isn't empty
  for (let i = 0; i < 14; i++) post(fakeMsg(games()));
  const loop = () => {
    post(fakeMsg(games()));
    onlineN = Math.max(900, onlineN + Math.round((Math.random() - 0.5) * 14));
    showOnline();
    setTimeout(loop, 1400 + Math.random() * 2600);
  };
  setTimeout(loop, 1500);
}
// ------------------------------------------------------------------ the real room (kept on the server)
/** messages already shown (ours included), and the newest one's time */
const seenIds = new Set<string>();
let lastAt = 0;
let syncing = false;
let lastSync = 0;
/** this browser, for the Online count (no personal data: a random id kept here) */
const viewer = (() => {
  try {
    let v = localStorage.getItem('chatViewer');
    if (!v) localStorage.setItem('chatViewer', (v = Math.random().toString(36).slice(2, 12)));
    return v;
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
})();
function resetFeed() {
  seenIds.clear();
  lastAt = 0;
}
async function syncChat() {
  if (!REAL || syncing) return;
  syncing = true;
  lastSync = Date.now();
  const want = room;
  try {
    const r = await c.call<{ lines: { id: string; at: number; name: string; tier: string; text: string; rain?: { eachUsd: number; names: string[]; more: number }; bet?: ServerBet; win?: { gameId: string; game: string; x: number; win: number; bet: number; currency: string }; level?: { name: string; tier: string } }[]; online: number }>('chatFeed', { room: want, since: lastAt, viewer });
    if (want !== room) return;
    const me = c.me().name;
    for (const l of r.lines) {
      lastAt = Math.max(lastAt, l.at);
      if (seenIds.has(l.id)) continue;
      seenIds.add(l.id);
      if (l.rain) post(rainCard('Rain', `<b>${c.esc(l.name)}</b> made it rain on ${l.rain.names.length + l.rain.more} player${l.rain.names.length + l.rain.more === 1 ? '' : 's'}, <b>${fmtUsd(l.rain.eachUsd)}</b> each:`, l.rain.names, l.rain.more));
      else if (l.win) post(msgEl({ name: l.name, tier: l.tier, text: '', at: l.at, me: l.name === me && c.signedIn(), win: { game: c.games().find((g) => g.id === l.win!.gameId), x: l.win.x, win: money(l.win.win, l.win.currency), bet: money(l.win.bet, l.win.currency) } }));
      else if (l.level) post(levelLine(l.name, l.level.name, l.level.tier));
      else if (l.bet) {
        const d = msgEl({ name: l.name, tier: l.tier, text: '', at: l.at, me: l.name === me && c.signedIn() });
        d?.querySelector('.xm-l')?.after(serverBetCard(l.bet));
        post(d);
      } else post(msgEl({ name: l.name, tier: l.tier, text: l.text, at: l.at, me: l.name === me && c.signedIn() }));
    }
    onlineN = r.online;
    showOnline();
  } catch {
    /* next time */
  } finally {
    syncing = false;
  }
}
const lines = () => (curRoom()[0] === 'es' ? LINES_ES : LINES);
function fakeMsg(games: Game[]) {
  const name = rnd(NAMES);
  const r = Math.random();
  if (r < 0.12 && games.length) {
    const g = rnd(games);
    const x = Math.round((10 + Math.random() ** 3 * 600) * 100) / 100;
    const bet = rnd([0.2, 0.4, 1, 2, 5]);
    return msgEl({ name, text: rnd(['', 'finally!', 'insane 🔥', '']), win: { game: g, x, win: fmtUsd(Math.round(bet * x * 100) / 100), bet: fmtUsd(bet) } });
  }
  if (r < 0.15) {
    const seats = rnd([5, 10, 13, 20]);
    const lucky = [...NAMES].filter((n) => n !== name).sort(() => Math.random() - 0.5).slice(0, Math.min(seats, 8));
    return rainCard('Rain', `<b>${c.esc(name)}</b> made it rain on ${seats} players, <b>${fmtUsd(rnd([0.25, 0.5, 1, 2]))}</b> each:`, lucky, seats - lucky.length);
  }
  if (r < 0.25) {
    const to = rnd(NAMES.filter((n) => n !== name));
    return msgEl({ name, reply: { to, text: rnd(lines()) }, text: rnd(curRoom()[0] === 'es' ? ['igual', 'nada 😂', 'suerte!', 'sí señor', 'todavía no'] : ['same', 'nope 😂', 'gl!', 'yes sir', 'not yet']) });
  }
  if (r < 0.33) return msgEl({ name, text: `@${rnd(NAMES.filter((n) => n !== name))} ${rnd(curRoom()[0] === 'es' ? ['buen premio', 'gg', '¿qué juego?', 'enséñame'] : ['nice hit', 'gg', 'what game?', 'teach me'])}` });
  return msgEl({ name, text: rnd(lines()) });
}

/** a level-up shared to chat: a system line with the new level's medal (kept in the room for everyone, when live) */
const levelLine = (who: string, name: string, tier: string) => msgEl({ name: '', system: `<span class="xc-lvl">${c.badge(tier)}</span><span><b>${c.esc(who)}</b> reached <b>${c.esc(name)}</b> in the VIP Club</span>` });
export async function shareLevel(name: string, tier: string) {
  if (!c.signedIn()) return c.signIn();
  if (REAL) {
    try {
      await c.call('chatShareLevel', { room });
      openPanel('chat');
      resume();
      void syncChat();
    } catch (e) {
      c.toast(c.errMsg(e), 'info');
    }
    return;
  }
  post(msgEl({ name: '', system: `<span class="xc-lvl">${c.badge(tier)}</span><span><b>${c.esc(c.me().name)}</b> reached <b>${c.esc(name)}</b> in the VIP Club</span>` }));
  openPanel('chat');
  resume();
}

/** a sports bet shared to chat: the slip as a card under the player's line */
type ShareCard = { title: string; odds: string; legs: string[]; stake: string; win: string; mark: string; tail?: string; settled?: string };
/** a shared bet's card (the same for one shared now and one from the room's history) */
function betCard(b: ShareCard) {
  const card = document.createElement('div');
  card.className = 'xbt';
  if (b.tail) {
    card.dataset.sbTail = b.tail;
    card.setAttribute('role', 'button');
    card.title = 'Add this bet to your slip';
  }
  card.innerHTML = `<div class="xbt-h"><span class="xbt-ic">${b.mark}</span><b>${c.esc(b.title)}</b><em>${c.esc(b.odds)}</em></div><ul>${b.legs.map((l) => `<li>${c.esc(l)}</li>`).join('')}</ul><div class="xbt-f"><span>${c.esc(b.stake)} stake</span><b>${b.settled ? c.esc(b.settled) : `To win ${c.esc(b.win)}`}</b></div>${b.tail ? '<span class="xbt-tail">Tap to bet the same</span>' : ''}`;
  return card;
}
type ServerBet = { id: string; title: string; dec: number; legs: string[]; currency: string; stake: number; win: number; status: string; tail: string };
const money = (n: number, cur: string) => (cur === 'USDT' || cur === 'USDC' || cur === 'USD' ? `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${n.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${cur}`);
function serverBetCard(b: ServerBet) {
  const won = b.status === 'won' || b.status === 'cashout';
  return betCard({
    title: b.title, odds: c.betOdds ? c.betOdds(b.dec) : b.dec.toFixed(2), legs: b.legs, stake: money(b.stake, b.currency), win: money(Math.max(0, b.win - b.stake), b.currency), mark: c.betMark ? c.betMark() : '', tail: b.tail || undefined,
    settled: b.status === 'open' ? undefined : won ? `${b.status === 'cashout' ? 'Cashed out' : 'Won'} ${money(b.win, b.currency)}` : b.status === 'lost' ? 'Lost' : b.status === 'push' ? 'Push: stake back' : 'Void',
  });
}
/** share one of your real bets: the server builds the card from the bet and keeps it in the room for everyone */
export async function shareRealBet(id: string) {
  if (!c.signedIn()) return c.signIn();
  try {
    await c.call('chatShareBet', { id, room });
    openPanel('chat');
    resume();
    void syncChat();
    c.toast('Your bet is in the chat.', 'ok', { title: 'Shared' });
  } catch (e) {
    c.toast(c.errMsg(e), 'info');
  }
}
export function shareBet(b: { title: string; odds: string; legs: string[]; stake: string; win: string; mark: string; tail?: string }) {
  const me = c.me();
  const d = msgEl({ name: me.name, tier: me.tier, me: true, text: '' });
  if (!d) return;
  d.querySelector('.xm-l')?.after(betCard(b));
  post(d);
  openPanel('chat');
  resume();
  c.toast('Your bet is in the chat.', 'ok', { title: 'Shared' });
}

/** shared from a game or from My Bets: live, the server builds the card from the round and keeps it in the room */
export async function shareWin(w: { id?: string; gameId: string; x: number; win: string; bet: string }) {
  if (!c.signedIn()) return c.signIn();
  if (REAL && w.id) {
    try {
      await c.call('chatShareWin', { id: w.id, room });
      openPanel('chat');
      resume();
      void syncChat();
      c.toast('Your win is in the chat.', 'ok', { title: 'Shared' });
    } catch (e) {
      c.toast(c.errMsg(e), 'info');
    }
    return;
  }
  const game = c.games().find((g) => g.id === w.gameId);
  const me = c.me();
  post(msgEl({ name: me.name, tier: me.tier, me: true, text: '', win: { game, x: w.x, win: w.win, bet: w.bet } }));
  openPanel('chat');
  resume();
  c.toast('Your win is in the chat.', 'ok', { title: 'Shared' });
}

// ------------------------------------------------------------------ rain
const clock = (ms: number) => {
  const left = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), sec = left % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
};
const winOdds = (r: Rain) => (r.winShare ? `1 in ${Math.round(1 / r.winShare)} win` : `${r.seats} winners`);
function tickRain() {
  if (!rains) return;
  const now = Date.now();
  // refresh: often while a rain is open or the chat is showing, right after a close (for the draw), else now and then
  const free = freeRain();
  const live = [free, rains.pot].filter((r): r is Rain => !!r);
  const due = live.some((r) => (r.open && now >= r.closesAt) || (!r.open && now >= r.next));
  const every = live.some((r) => r.open) || (!el.hidden && tab === 'chat') ? 4000 : 20000;
  if (due ? now - rainAt > 1500 : now - rainAt > every) void loadRains();
  if (free) {
    const open = free.open && now < free.closesAt;
    const mm = clock((open ? free.closesAt : free.next) - now);
    if (open && announced !== free.id) {
      announced = free.id;
      post(rainCard(free.kind === 'admin' ? 'Bonus rain' : 'Rain drop', `<b>${fmtUsd(free.potUsd)}</b> is falling. Join before the timer ends: up to <b>${free.seats}</b> players are picked at random and share it.`));
      if (!el.hidden && tab === 'chat') {
        c.sfx('rain_start');
        shower(18, 2200);
      } else if (!free.joined) {
        c.sfx('rain_alert');
        rainAlert(mm);
      }
    }
    // the alert lives while the rain is open and the chat is closed; its clock ticks with the banner's
    if (alertEl) {
      if ((!open && !alertEl.dataset.preview) || free.joined || (!el.hidden && tab === 'chat')) dropAlert();
      else if (!alertEl.dataset.preview) alertEl.querySelector('[data-xr-aclock]')!.textContent = mm;
    }
    rainBox(el?.querySelector<HTMLElement>('[data-xc-rain]'), free, open, mm);
  }
  const pot = rains.pot;
  const potBox = el?.querySelector<HTMLElement>('[data-xc-pot]');
  if (pot) {
    const open = pot.open && now < pot.closesAt;
    rainBox(potBox, pot, open, clock((open ? pot.closesAt : pot.next) - now));
  } else if (potBox) potBox.innerHTML = '';
}
/** a rain banner: a foil pack. Built when its state changes; then only the clock ticks (so the shine keeps moving) */
function rainBox(box: HTMLElement | null | undefined, r: Rain, open: boolean, mm: string) {
  if (!box) return;
  const pot = r.kind === 'pot';
  const key = `${r.id}:${open}:${r.joined}:${r.entrants}:${r.potUsd}`;
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    box.className = `xc-rain foil t-pack${open ? ' open' : ''}${pot ? ' xr-pot' : ''}`;
    const drops = open ? `<span class="xr-sky" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-delay:${(i * 0.37) % 1.6}s;animation-duration:${0.9 + (i % 4) * 0.18}s"></i>`).join('')}</span>` : '';
    const label = pot ? (open ? 'Rain Pot' : 'Next Rain Pot') : open ? (r.kind === 'admin' ? 'Bonus rain' : 'Raining now') : 'Next rain';
    const sub = open
      ? r.joined
        ? pot ? `${r.entrants.toLocaleString('en-US')} in the pot` : `You're in · ${r.entrants.toLocaleString('en-US')} joined`
        : pot ? `${winOdds(r)} · ${r.entrants.toLocaleString('en-US')} in` : `Up to ${r.seats} winners · ${r.entrants.toLocaleString('en-US')} in`
      : pot ? `${fmtUsd(r.entryUsd)} to enter · ${winOdds(r)}` : `Up to ${r.seats} winners`;
    const act = open
      ? r.joined
        ? `<span class="xr-in">${c.svg('check')}In the draw</span>`
        : `<button class="xr-join" data-xc-join="${c.esc(r.id)}">${pot ? `Enter ${fmtUsd(r.entryUsd)}` : 'Join rain'}</button>`
      : '';
    box.innerHTML = `<i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="xr-crimp" aria-hidden="true"></i>${drops}
      <span class="xr-plate"><i class="rain-holo" aria-hidden="true"></i></span>
      <span class="xr-t"><small><span class="xr-long">${label}</span><span class="xr-short">${pot ? 'Rain Pot' : open ? 'Raining' : 'Rain'}</span></small><b>${fmtUsd(r.potUsd)}</b><em>${sub}</em></span>
      <span class="xr-pill"><small>${open ? 'Draw in' : 'Opens in'}</small><b data-xr-clock>${mm}</b></span>
      ${act}`;
  }
  const clk = box.querySelector('[data-xr-clock]');
  if (clk) clk.textContent = mm;
}
/** a rain was drawn: the result in the chat, and a word to the player if they were in it */
function rainDrawn(d: Rain) {
  told.add(d.id);
  const name = d.kind === 'pot' ? 'Rain Pot' : d.kind === 'admin' ? 'Bonus rain' : 'Rain';
  if (d.winnerCount) post(rainCard(`${name} drawn`, `<b>${fmtUsd(d.potUsd)}</b> shared by <b>${d.winnerCount}</b> of ${d.entrants} players, <b>${fmtUsd(d.eachUsd ?? 0)}</b> each:`, d.winnerNames ?? [], Math.max(0, d.winnerCount - (d.winnerNames?.length ?? 0))));
  if (!d.joined) return;
  if (d.wonUsd) {
    c.sfx('rain_win');
    if (!el.hidden && tab === 'chat') shower(26, 1800);
    c.refreshBalance();
    c.toast(`${fmtUsd(d.wonUsd)} from the ${name.toLowerCase()} landed in your balance.`, 'ok', { title: 'You caught the rain!', ms: 7000 });
    c.note({ id: `rain-${d.id}`, title: `You caught the ${name.toLowerCase()}: ${fmtUsd(d.wonUsd)}`, body: `${fmtUsd(d.wonUsd)} landed in your balance, shared by ${d.winnerCount} of ${d.entrants} players.` });
  } else {
    const next = (d.kind === 'pot' ? rains?.pot : freeRain())?.next;
    c.toast(`${d.winnerCount} of ${d.entrants} players were picked this time.${next ? ` Next ${d.kind === 'pot' ? 'Rain Pot' : 'rain'} in ${clock(next - Date.now())}.` : ''}`, 'info', { title: 'Not this time', ms: 6000 });
  }
}

/** chat closed when the rain starts: a small rain pack slides in at the top right; pressing it opens the chat to join */
let alertEl: HTMLElement | null = null;
function dropAlert() {
  const a = alertEl;
  alertEl = null;
  if (!a) return;
  a.classList.remove('in');
  setTimeout(() => a.remove(), 260);
}
function rainAlert(mm: string) {
  const rain = freeRain();
  if (!rain) return;
  // one popup at a time: no rain alert over an open popup or sheet, nor over the panel on phones (it covers the drawer:
  // the Betslip, For You); the chat tab shows the rain itself
  if (document.querySelector('.modal')) return;
  if (!el.hidden && innerWidth < 768) return;
  alertEl?.remove();
  const a = document.createElement('div');
  a.className = 'xc-rain foil t-pack open xr-alert';
  a.setAttribute('role', 'button');
  a.tabIndex = 0;
  a.setAttribute('aria-label', `Rain is falling: ${fmtUsd(rain.potUsd)} for up to ${rain.seats} players. Open the chat to join.`);
  const drops = Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-delay:${(i * 0.37) % 1.6}s;animation-duration:${0.9 + (i % 4) * 0.18}s"></i>`).join('');
  a.innerHTML = `<i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="xr-crimp" aria-hidden="true"></i><span class="xr-sky" aria-hidden="true">${drops}</span>
    <span class="xr-plate"><i class="rain-holo" aria-hidden="true"></i></span>
    <span class="xr-t"><small>Raining now</small><b>${fmtUsd(rain.potUsd)}</b><em>Tap to join in the chat</em></span>
    <span class="xr-pill"><small>Closes in</small><b data-xr-aclock>${mm}</b></span>
    <button class="xr-ax" data-xr-ax aria-label="Dismiss">${c.svg('close')}</button>`;
  const go = () => {
    dropAlert();
    openPanel('chat');
    requestAnimationFrame(() => el.querySelector('[data-xc-rain]')?.scrollIntoView({ block: 'nearest' }));
  };
  a.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-xr-ax]')) return void dropAlert();
    go();
  });
  a.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    if (e.key === 'Escape') dropAlert();
  });
  document.body.appendChild(a);
  alertEl = a;
  requestAnimationFrame(() => requestAnimationFrame(() => a.classList.add('in')));
}

// ------------------------------------------------------------------ for you
function forYouHtml() {
  const me = c.me();
  const games = c.games().filter((g) => g.status === 'live');
  const recent = c.recent().map((id) => games.find((g) => g.id === id)).filter((g): g is Game => !!g).slice(0, 8);
  const kinds = new Map<string, number>();
  for (const g of recent) kinds.set(g.kind, (kinds.get(g.kind) ?? 0) + 1);
  const fav = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  let picks = games.filter((g) => !recent.some((r) => r.id === g.id)).sort((a, b) => (b.kind === fav ? 1 : 0) - (a.kind === fav ? 1 : 0)).slice(0, 6);
  if (picks.length < 3) picks = games.slice(0, 6);
  const sameKind = picks.filter((g) => g.kind === fav).length >= 3;
  const tile = (g: Game) => `<button class="fy-g" data-xc-play="${c.esc(g.id)}" aria-label="${c.esc(g.name)}"><img src="${c.esc(g.tile ?? g.thumb ?? '')}" alt="" loading="lazy"></button>`;
  const card = (go: string, title: string, sub: string, vis: string) => `<button class="fy-c" data-xc-go="${go}">${vis}<span class="fy-ct"><b>${c.esc(title)}</b><small>${c.esc(sub)}</small></span></button>`;
  const plate = (tier: string, inner: string) => `<span class="fy-ci fy-v"><span class="fy-plate foil t-${c.esc(tier)}"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>${inner}</span></span>`;
  const kindName = fav === 'scratch' ? 'scratch cards' : fav === 'originals' ? 'Originals' : 'slots';
  return `<div class="fy">
    <button class="fy-hi" data-xc-go="vip"><span class="fy-b">${c.badge(me.tier)}</span><span class="fy-ht"><small>Welcome back</small><b>${c.esc(me.name)}</b><span class="fy-bar"><i style="width:${Math.round(me.progress * 100)}%"></i></span><em>${c.esc(me.tierName)}${me.next ? ` · ${c.esc(me.next)}` : ''}</em></span></button>
    ${c.missionNote() ? `<section>${c.missionNote()}</section>` : ''}
    ${recent.length ? `<section><h4>Jump back in</h4><div class="fy-row">${recent.map(tile).join('')}</div></section>` : ''}
    <section><h4>${sameKind ? `More ${kindName} for you` : 'Picked for you'}</h4><div class="fy-grid">${picks.map(tile).join('')}</div></section>
    <section><h4>Made for you</h4><div class="fy-cards">
      ${card('vip', 'VIP Club', 'See what your next level pays', plate(me.tier, c.badge(me.tier)))}
      ${card('refer', 'Refer-A-Friend', 'Earn on your friends’ bets', plate('none', '<i class="fy-stamp s-refer" aria-hidden="true"></i>'))}
      ${card('tournaments', 'Tournaments', 'Freerolls and cash tournaments, live now', plate('none', '<i class="fy-stamp s-promos" aria-hidden="true"></i>'))}
      ${card('packs', 'Booster Packs', 'Bonus rounds in a pack', '<span class="fy-ci fy-pack"><img src="packs/mega-bonus.jpg" alt="" loading="lazy"></span>')}
    </div></section>
  </div>`;
}

// ------------------------------------------------------------------ events
async function onClick(e: Event) {
  const t = e.target as HTMLElement;
  if (t.closest('[data-xp-close]')) return closePanel();
  const menu = el.querySelector<HTMLElement>('[data-xc-rmenu]');
  const rb = t.closest<HTMLElement>('[data-xc-rbtn]');
  if (rb && menu) {
    menu.hidden = !menu.hidden;
    rb.setAttribute('aria-expanded', String(!menu.hidden));
    return;
  }
  const ro = t.closest<HTMLElement>('[data-xc-room]');
  if (ro) {
    const x = ROOMS.find((r) => r[0] === ro.dataset.xcRoom)!;
    if (!canJoin(x)) {
      if (menu) menu.hidden = true;
      const need = TIER_NAME[x[3]] ?? x[3];
      if (!c.signedIn()) return c.signIn();
      return void c.toast(`The ${x[1]} is for ${need} members and above. Keep playing to unlock it.`, 'warn', { title: `${need} and above`, ms: 5000, action: { label: 'See VIP Club', run: () => c.go('vip') } });
    }
    return setRoom(x[0]);
  }
  if (menu && !menu.hidden && !t.closest('[data-xc-rmenu]')) {
    menu.hidden = true;
    el.querySelector('[data-xc-rbtn]')?.setAttribute('aria-expanded', 'false');
  }
  const tb = t.closest<HTMLElement>('[data-xp-tab]');
  if (tb) {
    if (tb.dataset.xpTab === 'foryou' && !c.signedIn()) return c.signUp();
    tab = tb.dataset.xpTab as typeof tab;
    return render();
  }
  if (t.closest('[data-xc-paused]')) return resume();
  const play = t.closest<HTMLElement>('[data-xc-play]');
  const go = t.closest<HTMLElement>('[data-xc-go]');
  // on phones the panel covers the page: get out of the way when you pick something
  if ((play || go) && innerWidth < 768) closePanel();
  if (play) return c.launch(play.dataset.xcPlay!);
  if (go) return c.go(go.dataset.xcGo!);
  if (t.closest('[data-xc-rewards]')) return c.openRewards();
  if (t.closest('[data-xc-emo]')) return void el.querySelector('[data-xc-emoji]')!.toggleAttribute('hidden');
  const em = t.closest<HTMLElement>('[data-xc-e]');
  if (em) {
    const i = el.querySelector<HTMLInputElement>('[data-xc-in]')!;
    i.value = (i.value + em.dataset.xcE).slice(0, 160);
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return i.focus();
  }
  const re = t.closest<HTMLElement>('[data-xc-reply]');
  if (re) {
    const i = el.querySelector<HTMLInputElement>('[data-xc-in]')!;
    i.value = `@${re.dataset.xcReply} `;
    return i.focus();
  }
  const whoBox = el.querySelector<HTMLElement>('[data-xc-whobox]');
  if (t.closest('[data-xc-who]')) return void toggleWho();
  if (whoBox && !whoBox.hidden && !t.closest('[data-xc-whobox]')) closeWho();
  const u = t.closest<HTMLElement>('[data-xc-user]');
  if (u) {
    closeWho();
    return profile(u.dataset.xcUser!, u.dataset.xcTier);
  }
  if (t.closest('[data-xc-rules]')) return rules();
  if (t.closest('[data-xc-make]')) return makeItRain();
  const jb = t.closest<HTMLButtonElement>('[data-xc-join]');
  if (jb) {
    if (!c.signedIn()) return c.signIn();
    if (rains && !rains.eligible) {
      if (rains.why === RAIN_SHARED_DEVICE) return rainPausedSheet();
      return void c.toast(rains.why ?? 'You can’t join this rain.', 'info', { title: 'Rain' });
    }
    const id = jb.dataset.xcJoin!;
    jb.disabled = true;
    try {
      const r = await c.call<{ joined: boolean; balance?: number; entrants: number; potUsd: number }>('rainJoin', { id });
      if (r.balance !== undefined) c.setBalance(r.balance);
      c.sfx('rain_join');
      for (const x of [rains?.house, rains?.pot, rains?.admin]) if (x?.id === id) Object.assign(x, { joined: true, entrants: r.entrants, potUsd: r.potUsd });
      const pot = rains?.pot?.id === id;
      c.toast(pot ? 'Your entry is in the pot. Winners are drawn when the timer ends.' : 'You’re in the draw. Winners are picked when the timer ends.', 'ok', { title: pot ? 'Entered the Rain Pot' : 'Joined the rain' });
    } catch (err) {
      jb.disabled = false;
      if (c.errMsg(err).startsWith(RAIN_SHARED_DEVICE.slice(0, 40))) rainPausedSheet();
      else c.toast(c.errMsg(err), 'info', { title: 'Rain' });
    }
    tickRain();
  }
}
async function onSubmit(e: Event) {
  const f = e.target as HTMLFormElement;
  if (!f.matches('[data-xc-form]')) return;
  e.preventDefault();
  if (!c.signedIn()) return c.signIn();
  const i = f.querySelector<HTMLInputElement>('[data-xc-in]')!;
  const raw = i.value.trim();
  if (!raw || sending) return;
  // quick check here so a slow message doesn't wait on the network; the server applies the same rules and has the final say
  if (Date.now() - lastSent < 2000) return void c.toast('One message every couple of seconds keeps the chat readable.', 'warn', { title: 'Slow down', ms: 2500 });
  sending = true;
  let r: { ok: true; id?: string; at?: number; text: string; masked: boolean } | { ok: false; kind: string; reason: string; mutedUntil?: number };
  try {
    r = await c.call('chatPost', { text: raw, room });
  } catch (err) {
    sending = false;
    return void c.toast((err as Error).message || 'Message not sent. Try again.', 'warn', { title: 'Not sent', ms: 3000 });
  }
  sending = false;
  if (!r.ok) {
    const title = r.kind === 'muted' ? 'Muted' : r.kind === 'slow' ? 'Slow down' : r.kind === 'spam' ? 'Already sent' : 'Not sent';
    return void c.toast(r.reason, r.kind === 'muted' ? 'err' : 'warn', { title, ms: r.kind === 'muted' ? 6000 : 3500 });
  }
  lastSent = Date.now();
  const me = c.me();
  if (r.id) seenIds.add(r.id);
  if (r.at) lastAt = Math.max(lastAt, r.at);
  post(msgEl({ name: me.name, tier: me.tier, text: r.text, me: true, at: r.at }));
  i.value = '';
  el.querySelector('[data-xc-left]')!.textContent = '160';
  el.querySelector('[data-xc-emoji]')?.setAttribute('hidden', '');
  resume();
}
function setRoom(k: string) {
  if (k === room) return;
  room = k;
  try {
    localStorage.setItem('chatRoom', k);
  } catch {
    /* fine */
  }
  history.length = 0;
  // the Beta has no simulated room: only real people, from the server
  if (!REAL) for (let i = 0; i < 10; i++) post(fakeMsg(c.games().filter((g) => g.status === 'live')));
  else resetFeed();
  render();
  if (REAL) void syncChat();
}

/**
 * Rain is paused because another account signs in on this device: say why in full, give the player ID (support, and
 * Intercom later, find the account by it in the back office) and a way to reach support.
 */
function rainPausedSheet() {
  const id = c.playerId();
  const { panel, close } = modal(
    `<div class="xpf rp-paused"><span class="rp-ic">${RAIN_IC}</span><h2>Rain is paused on your account</h2>
      <p>More than one account has signed in on this device. To keep rains fair, we pause them on accounts that share a device, so nobody can claim the same rain twice.</p>
      <p>Sharing a computer or phone with family or a friend, or testing with a second account? That’s fine: send support your player ID and they’ll switch rains back on, usually within minutes. Everything else on your account works as normal.</p>
      <div class="rp-id"><span>Your player ID</span><code data-no-tr>${c.esc(id)}</code><button class="rp-copy" data-copy-id="${c.esc(id)}">${c.svg('copy')}Copy</button></div>
      <div class="rp-btns"><button class="rp-ok" data-rp-ok>OK</button><button class="rp-go" data-support>Contact support</button></div></div>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal');
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-rp-ok], [data-support]')) close();
  });
}

function rules() {
  const { panel } = modal(
    `<div class="xc-rules"><h2>Chat rules</h2><ol>
      <li>Be kind. No harassment, hate or threats.</li><li>No spam, begging or repeated messages.</li><li>No links, ads or promo codes from other sites.</li>
      <li>Don’t share personal details, yours or anyone else’s.</li><li>English in the English room; each language has its own.</li><li>Moderators can mute or ban; their call is final.</li></ol>
      <p>Rain: join before the timer ends and winners are picked at random to share it. A free rain every 15 minutes, and the Rain Pot every hour (a small entry, the casino seeds the pot). Open to players with a confirmed email who have bet today. Tips and Make it rain come from your own balance and can’t be undone.</p></div>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal');
}

// ------------------------------------------------------------------ who's online
type Online = { players: { name: string; tier: string; level: number; levelName: string }[]; more: number; online: number };
let whoReq = 0;
function closeWho() {
  const box = el?.querySelector<HTMLElement>('[data-xc-whobox]');
  if (!box || box.hidden) return;
  box.classList.add('out');
  el.querySelector('[data-xc-who]')?.setAttribute('aria-expanded', 'false');
  setTimeout(() => {
    box.hidden = true;
    box.classList.remove('out');
  }, 140);
}
async function toggleWho() {
  const box = el.querySelector<HTMLElement>('[data-xc-whobox]');
  if (!box) return;
  if (!box.hidden) return closeWho();
  const btn = el.querySelector('[data-xc-who]');
  btn?.setAttribute('aria-expanded', 'true');
  const n = online();
  box.innerHTML = whoHead(n) + `<div class="xw-list">${'<div class="xw-row sk"><i></i><b></b></div>'.repeat(Math.min(4, Math.max(2, n)))}</div>`;
  box.hidden = false;
  const req = ++whoReq;
  if (!REAL) return void paintWho(box, demoOnline(n));
  try {
    const r = await c.call<Online>('chatOnline', {});
    if (req !== whoReq || box.hidden) return;
    onlineN = r.online;
    showOnline();
    paintWho(box, r);
  } catch {
    if (req === whoReq) box.querySelector('.xw-list')!.innerHTML = '<p class="xw-empty">Couldn’t load the list. Try again in a moment.</p>';
  }
}
const whoHead = (n: number) => `<div class="xw-head"><span class="xw-dot"></span><b>Online now</b><em>${n.toLocaleString('en-US')}</em><button type="button" class="xw-x" data-xc-who aria-label="Close">${c.svg('close')}</button></div>`;
function paintWho(box: HTMLElement, r: Online) {
  const me = c.signedIn() ? c.me().name : '';
  const rows = r.players
    .map((p) => `<button type="button" class="xw-row${p.name === me ? ' me' : ''}" data-xc-user="${c.esc(p.name)}" data-xc-tier="${c.esc(p.tier)}">
        <span class="xw-b">${c.badge(p.tier)}</span><span class="xw-n"><b>${c.esc(p.name)}</b>${p.name === me ? '<em>You</em>' : ''}</span><small>${c.esc(p.levelName)}</small></button>`)
    .join('');
  const more = r.more > 0 ? `<p class="xw-more">${r.players.length ? '+ ' : ''}${r.more.toLocaleString('en-US')} ${r.more === 1 ? 'visitor' : 'visitors'} watching</p>` : '';
  box.innerHTML = whoHead(r.online) + `<div class="xw-list">${rows || (more ? '' : '<p class="xw-empty">Just you for now.</p>')}${more}</div>`;
}
/** the demo's chat is made up: so is its list (names from the room, levels from the name) */
function demoOnline(n: number): Online {
  const players = NAMES.slice(0, 14).map((name) => {
    const [tier, levelName] = tierOf(name);
    return { name, tier, level: TIER_ORDER.indexOf(tier), levelName };
  }).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  return { players, more: Math.max(0, n - players.length), online: n };
}

function profile(name: string, knownTier?: string) {
  const me = c.me();
  const isMe = name === me.name;
  const known = knownTier ? TIERS.find(([k]) => k === knownTier) : undefined;
  const [tier, tname] = isMe ? [me.tier, me.tierName] : known ?? tierOf(name);
  const { panel, close } = modal(
    `<div class="xpf"><span class="xpf-b">${c.badge(tier)}</span><h2>${c.esc(name)}</h2><em>${c.esc(tname)}</em>
      ${isMe ? '<p>This is you.</p>' : `<div class="xpf-a"><button data-p="tip">${c.svg('gift')}Send tip</button><button data-p="at">@ Mention</button><button data-p="block">${blocked.has(name) ? 'Unblock' : 'Block'}</button><button data-p="report">Report</button></div>`}</div>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal');
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]');
    if (!b) return;
    close();
    const k = b.dataset.p;
    if (k === 'tip') return tip(name);
    if (k === 'at') {
      const i = el.querySelector<HTMLInputElement>('[data-xc-in]');
      if (i) {
        i.value = `@${name} `;
        i.focus();
      }
      return;
    }
    if (k === 'block') {
      if (blocked.has(name)) blocked.delete(name);
      else blocked.add(name);
      return void c.toast(blocked.has(name) ? `You won’t see messages from ${name}.` : `${name}’s messages will show again.`, 'info', { title: blocked.has(name) ? 'Blocked' : 'Unblocked' });
    }
    report(name);
  });
}

/** report a player: pick why, and their latest message goes to the moderators with it */
function report(name: string) {
  const said = [...el.querySelectorAll<HTMLElement>('.xm')].reverse().find((m) => m.querySelector('[data-xc-user]')?.getAttribute('data-xc-user') === name)?.querySelector('.xm-t')?.textContent ?? '';
  const { panel, close } = modal(
    `<div class="xpf xrep"><h2>Report ${c.esc(name)}</h2><p>What’s wrong? A moderator will look at their messages.</p>
      <div class="xrep-o">${[['spam', 'Spam or flooding'], ['scam', 'Scam, links or asking for money'], ['abuse', 'Abuse, hate or threats'], ['other', 'Something else']].map(([k, l]) => `<button data-why="${k}">${l}</button>`).join('')}</div></div>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal');
  panel.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-why]');
    if (!b) return;
    close();
    try {
      await c.call('chatReport', { about: name, text: said, why: b.dataset.why });
      blocked.add(name);
      c.toast(`Thanks. A moderator will take a look, and you won’t see ${name}’s messages for now.`, 'ok', { title: 'Reported' });
    } catch (err) {
      c.toast((err as Error).message || 'Report not sent. Try again.', 'warn', { title: 'Not sent' });
    }
  });
}

function amountPicker(title: string, sub: string, extra: string, cta: string, run: (usd: number, form: HTMLFormElement) => Promise<void>) {
  const { panel, close } = modal(
    `<form class="xt"><h2>${title}</h2><p>${sub}</p>
      <div class="xt-amts">${[5, 10, 25, 50, 100].map((v, i) => `<label><input type="radio" name="amt" value="${v}" ${i === 1 ? 'checked' : ''}><span>$${v}</span></label>`).join('')}<label class="xt-cust"><input type="number" name="custom" min="1" max="1000" step="1" placeholder="Custom"></label></div>
      ${extra}<button class="xt-go">${cta}</button><small>Comes from your balance and can’t be undone.</small></form>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal');
  const f = panel.querySelector<HTMLFormElement>('form')!;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const usd = Number(fd.get('custom')) || Number(fd.get('amt'));
    if (!(usd >= 1 && usd <= 1000)) return void c.toast('Pick between $1 and $1,000.', 'warn', { title: 'Check the amount' });
    const b = f.querySelector<HTMLButtonElement>('.xt-go')!;
    b.disabled = true;
    try {
      await run(usd, f);
      close();
    } catch (err) {
      b.disabled = false;
      c.toast(/INSUFFICIENT|not enough/i.test(c.errMsg(err)) ? 'Top up or pick a smaller amount.' : c.errMsg(err), 'warn', { title: /INSUFFICIENT|not enough/i.test(c.errMsg(err)) ? 'Not enough balance' : 'Couldn’t send' });
    }
  });
}
function tip(name: string) {
  if (!c.signedIn()) return c.signIn();
  amountPicker(`Tip ${c.esc(name)}`, 'Say thanks for a tip-off or a good call.', '<input class="xt-note" name="note" maxlength="50" placeholder="Add a note (optional)">', 'Send tip', async (usd, f) => {
    const r = await c.call<{ amount: number; balance: number }>('chatSpend', { kind: 'tip', amountUsd: usd, to: name });
    c.setBalance(r.balance);
    const note = String(new FormData(f).get('note') ?? '').trim();
    post(msgEl({ name: '', system: `${c.svg('gift')}<span><b>${c.esc(c.me().name)}</b> tipped <b>${c.esc(name)}</b> ${fmtUsd(usd)}${note ? `: “${c.esc(clean(note))}”` : ''}</span>` }));
    c.toast(`${fmtUsd(usd)} sent to ${name}.`, 'ok', { title: 'Tip sent' });
  });
}
/** rain falling over the chat: drops and coins, then gone */
function shower(n: number, ms: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const host = el.querySelector<HTMLElement>('.xc') ?? el;
  const layer = document.createElement('div');
  layer.className = 'xr-fx';
  for (let i = 0; i < n; i++) {
    const coin = i % 3 === 0;
    const d = document.createElement('i');
    d.className = coin ? 'xr-coin' : 'xr-drop';
    d.style.left = `${Math.random() * 100}%`;
    d.style.animationDelay = `${Math.random() * (ms * 0.55)}ms`;
    d.style.animationDuration = `${700 + Math.random() * 700}ms`;
    if (coin) d.textContent = '$';
    layer.appendChild(d);
  }
  host.appendChild(layer);
  setTimeout(() => layer.remove(), ms + 1600);
}

function makeItRain() {
  if (!c.signedIn()) return c.signIn();
  const drops = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 6.3 + 3) % 100}%;animation-delay:${(i * 173) % 1400}ms;animation-duration:${900 + ((i * 97) % 600)}ms"></i>`).join('');
  const { panel, close } = modal(
    `<form class="mr">
      <div class="mr-hero"><div class="mr-sky" aria-hidden="true">${drops}</div><span class="mr-ic foil t-rain"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="rain-holo" aria-hidden="true"></i></span><h2>Make it rain</h2><p>Share some of your balance with the players in the ${curRoom()[1]}${curRoom()[3] === 'none' ? ' room' : ''}.</p></div>
      <div class="mr-body">
        <div class="mr-total"><b data-mr-total>$10</b><span data-mr-each>about $1.00 each for 10 players</span></div>
        <div class="xt-amts">${[5, 10, 25, 50, 100].map((v, i) => `<label><input type="radio" name="amt" value="${v}" ${i === 1 ? 'checked' : ''}><span>$${v}</span></label>`).join('')}<label class="xt-cust"><input type="number" name="custom" min="1" max="1000" step="1" placeholder="Custom"></label></div>
        <div class="xt-seats"><small>Split between</small>${[5, 10, 20, 50].map((n, i) => `<label><input type="radio" name="seats" value="${n}" ${i === 1 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
        <button class="xt-go mr-go">${RAIN_IC}<span data-mr-cta>Make it rain $10</span></button>
        <small class="mr-note">Comes from your balance and can’t be undone. Players who chatted in the last 10 minutes are picked.</small>
      </div>
    </form>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal', 'mr-panel');
  const f = panel.querySelector<HTMLFormElement>('form')!;
  const read = () => {
    const fd = new FormData(f);
    const usd = Number(fd.get('custom')) || Number(fd.get('amt'));
    const seats = Number(fd.get('seats')) || 10;
    return { usd, seats };
  };
  const sync = () => {
    const { usd, seats } = read();
    const ok = usd >= 1 && usd <= 1000;
    panel.querySelector('[data-mr-total]')!.textContent = ok ? fmtUsd(usd) : '—';
    panel.querySelector('[data-mr-each]')!.textContent = ok ? `about ${fmtUsd(Math.floor((usd / seats) * 100) / 100)} each for ${seats} players` : 'Pick between $1 and $1,000';
    panel.querySelector('[data-mr-cta]')!.textContent = ok ? `Make it rain ${fmtUsd(usd)}` : 'Make it rain';
  };
  f.addEventListener('input', () => {
    if ((f.querySelector<HTMLInputElement>('[name=custom]')!.value || '') !== '') f.querySelectorAll<HTMLInputElement>('[name=amt]').forEach((r) => (r.checked = false));
    sync();
  });
  f.addEventListener('change', (e) => {
    if ((e.target as HTMLInputElement).name === 'amt') f.querySelector<HTMLInputElement>('[name=custom]')!.value = '';
    sync();
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { usd, seats } = read();
    if (!(usd >= 1 && usd <= 1000)) return void c.toast('Pick between $1 and $1,000.', 'warn', { title: 'Check the amount' });
    const b = f.querySelector<HTMLButtonElement>('.mr-go')!;
    b.disabled = true;
    // the real site: shared between real players who chatted here in the last 10 minutes; the room sees it on its next sync
    if (REAL) {
      try {
        const r = await c.call<{ players: number; eachUsd: number; totalUsd: number; balance: number }>('chatRain', { room: curRoom()[0], amountUsd: usd, seats });
        c.setBalance(r.balance);
        close();
        c.sfx('rain_make');
        shower(40, 2600);
        void syncChat();
        c.toast(`${fmtUsd(r.totalUsd)} shared between ${r.players} player${r.players === 1 ? '' : 's'}, ${fmtUsd(r.eachUsd)} each.`, 'ok', { title: 'You made it rain' });
      } catch (err) {
        b.disabled = false;
        const low = /INSUFFICIENT|not enough/i.test(c.errMsg(err));
        c.toast(low ? 'Top up or pick a smaller amount.' : c.errMsg(err), 'warn', { title: low ? 'Not enough balance' : 'Couldn’t make it rain' });
      }
      return;
    }
    try {
      const r = await c.call<{ amount: number; balance: number }>('chatSpend', { kind: 'rain', amountUsd: usd, to: `room:${curRoom()[0]}:${seats}` });
      c.setBalance(r.balance);
      close();
      c.sfx('rain_make');
      shower(40, 2600);
      const lucky = [...NAMES].sort(() => Math.random() - 0.5).slice(0, Math.min(seats, 6));
      post(rainCard('Rain', `<b>${c.esc(c.me().name)}</b> made it rain on ${seats} players, <b>${fmtUsd(Math.floor((usd / seats) * 100) / 100)}</b> each:`, lucky, seats - lucky.length));
      setTimeout(() => post(msgEl({ name: rnd(lucky), text: rnd(['ty for the rain ❤️', 'legend 🙏', 'thank you!!', 'rain king 👑']) })), 1600);
      setTimeout(() => post(msgEl({ name: rnd(lucky), text: rnd(['🌧️🌧️🌧️', 'caught it!', 'W 🙌']) })), 2900);
      c.toast(`${fmtUsd(usd)} shared between ${seats} players.`, 'ok', { title: 'You made it rain' });
    } catch (err) {
      b.disabled = false;
      const low = /INSUFFICIENT|not enough/i.test(c.errMsg(err));
      c.toast(low ? 'Top up or pick a smaller amount.' : c.errMsg(err), 'warn', { title: low ? 'Not enough balance' : 'Couldn’t send' });
    }
  });
}
