/**
 * The right-hand panel (Stake's "extensions"): community Chat and For You.
 * Chat follows the Onsite Chat PRD: rooms by language, @mentions, replies, emoji, rules, online count,
 * paused-on-scroll, rain drops with a countdown, Make it rain, tips, profiles, big-win sharing.
 * Until the chat server exists the other players are simulated, and the panel says so.
 * Money (rain, tips) only ever moves through the platform.
 */
import { modal } from './ui.js';
import { siteMode } from '../../../packages/platform/src/client.js';
/** the Real Site has no simulated room: only real people (for now, just you) */
const REAL = siteMode() === 'real';

type Game = { id: string; name: string; thumb?: string; tile?: string; promo?: string; kind: string; status: string };
type Rain = { id: string; poolUsd: number; seats: number; startsAt: number; closesAt: number; next: number };
export interface PanelCtx {
  svg: (k: string, cls?: string) => string;
  esc: (s: string) => string;
  toast: (msg: string, kind?: 'ok' | 'err' | 'info' | 'warn' | 'pending' | 'user', o?: { title?: string; ms?: number; action?: { label: string; run: () => void } }) => { close: () => void };
  call: <T>(method: string, args?: Record<string, unknown>) => Promise<T>;
  cash: (micros: number) => string;
  games: () => Game[];
  recent: () => string[];
  launch: (id: string) => void;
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
  sfx: (name: 'rain_make' | 'rain_join' | 'rain_start' | 'rain_alert') => void;
}
let c: PanelCtx;
let el: HTMLElement;
let tab: 'chat' | 'foryou' = 'chat';
let room = (() => {
  try {
    const k = localStorage.getItem('chatRoom');
    return k === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
})();
let paused = false;
let unseen = 0;
let rain: Rain | null = null;
let joined = '';
let announced = '';
let lastSent = 0;
const blocked = new Set<string>();

const ROOMS: [string, string, string][] = [['en', 'English', 'gb'], ['es', 'Español', 'es']];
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
  'power monger bonus finally landed', 'crash went 40x and I cashed at 2 😭', 'weekly chest tomorrow 🙏', 'plinko high risk is wild', 'gm', 'need one more level for bronze',
  'scratch cards hitting tonight', 'rakeback adds up ngl', 'anyone tried the mega bonus pack?', 'that 3d foil on the vip page 🤩', 'nice hit!', 'lets gooo 🚀', 'brb', 'ty for the rain ❤️',
];
const tierOf = (n: string) => TIERS[[...n].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7) % TIERS.length]!;
const rnd = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
const fmtUsd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const clean = (s: string) =>
  s
    .replace(/https?:\/\/\S+|www\.\S+/gi, '[link removed]')
    .replace(/\b(fuck|shit|cunt|bitch|bastard)\w*/gi, (m) => m[0] + '•'.repeat(m.length - 1));

export function initPanel(ctx: PanelCtx) {
  c = ctx;
  el = document.createElement('aside');
  el.className = 'xp';
  el.hidden = true;
  el.setAttribute('aria-label', 'Chat and For You');
  document.body.appendChild(el);
  el.innerHTML = `<header class="xp-h">
      <div class="xp-seg" role="tablist"><button data-xp-tab="chat">Chat</button><button data-xp-tab="foryou">For You</button></div>
      <button class="xp-x" data-xp-close aria-label="Close">${c.svg('close')}</button>
    </header>
    <div class="xp-body" data-xp-body></div>`;
  el.addEventListener('click', (e) => void onClick(e));
  el.addEventListener('submit', (e) => void onSubmit(e));
  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-xc-in]')) el.querySelector('[data-xc-left]')!.textContent = String(160 - t.value.length);
  });
  void c.call<Rain>('rainInfo').then((r) => (rain = r)).catch(() => undefined);
  setInterval(tickRain, 1000);
  scheduleChatter();
  // ?rain=preview shows the rain alert a few seconds after load, to see it without waiting for a drop
  if (new URLSearchParams(location.search).get('rain') === 'preview')
    setTimeout(() => {
      if (!rain || (!el.hidden && tab === 'chat')) return;
      c.sfx('rain_alert');
      rainAlert('0:59');
      if (alertEl) alertEl.dataset.preview = '1';
      setTimeout(dropAlert, 12_000);
    }, 4000);
}

export function openPanel(which: 'chat' | 'foryou') {
  if (which === 'foryou' && !c.signedIn()) return c.signUp();
  tab = which;
  if (which === 'chat') dropAlert();
  el.hidden = false;
  document.body.classList.add('xp-open');
  render();
  requestAnimationFrame(() => el.classList.add('in'));
}
export function closePanel() {
  el.classList.remove('in');
  document.body.classList.remove('xp-open');
  setTimeout(() => (el.hidden = true), 220);
}
export const panelOpen = () => !el.hidden;

function render() {
  el.querySelectorAll<HTMLElement>('[data-xp-tab]').forEach((b) => b.classList.toggle('on', b.dataset.xpTab === tab));
  const body = el.querySelector<HTMLElement>('[data-xp-body]')!;
  body.innerHTML = tab === 'chat' ? chatHtml() : forYouHtml();
  if (tab === 'chat') {
    const list = body.querySelector<HTMLElement>('[data-xc-list]')!;
    for (const m of history) list.appendChild(m.cloneNode(true));
    paused = false;
    toEnd(list);
    list.addEventListener('scroll', () => {
      if (Date.now() < autoUntil) return;
      const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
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
function chatHtml() {
  const r = ROOMS.find((x) => x[0] === room)!;
  return `<div class="xc">
    <div class="xc-top">
      <div class="xc-room"><button type="button" class="xc-rbtn" data-xc-rbtn aria-haspopup="listbox" aria-expanded="false">${flag(r[2])}<b>${r[1]}</b>${c.svg('chev', 'ic xc-chev')}</button>
        <div class="xc-rmenu" role="listbox" data-xc-rmenu hidden>${ROOMS.map(([k, n, f]) => `<button type="button" role="option" aria-selected="${k === room}" class="${k === room ? 'on' : ''}" data-xc-room="${k}">${flag(f)}<span>${n}</span>${k === room ? c.svg('check', 'ic xc-tick') : ''}</button>`).join('')}</div></div>
      <span class="xc-prev" title="The chat server isn't live yet: other players here are simulated">Preview</span>
    </div>
    <div class="xc-rain" data-xc-rain></div>
    <div class="xc-list" data-xc-list aria-live="polite"></div>
    <button class="xc-paused" data-xc-paused hidden>${c.svg('pip')}Chat paused due to scroll<b data-xc-new></b></button>
    <form class="xc-form" data-xc-form>
      <div class="xc-in"><input data-xc-in maxlength="160" placeholder="${c.signedIn() ? 'Type your message' : 'Sign in to chat'}" autocomplete="off" ${c.signedIn() ? '' : 'disabled'}><button type="button" class="xc-emo" data-xc-emo aria-label="Emoji">😀</button></div>
      <div class="xc-emoji" data-xc-emoji hidden>${EMOJI.map((e) => `<button type="button" data-xc-e="${e}">${e}</button>`).join('')}</div>
      <div class="xc-foot">
        <span class="xc-on"><i></i>Online: <b data-xc-online>${online().toLocaleString('en-US')}</b></span>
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
function msgEl(o: { name: string; tier?: string; text?: string; reply?: { to: string; text: string }; win?: { game: Game | undefined; x: number; win: string; bet: string }; me?: boolean; system?: string }) {
  const d = document.createElement('div');
  if (o.system) {
    d.className = 'xm sys';
    d.innerHTML = o.system;
    return d;
  }
  if (blocked.has(o.name)) return null;
  const tier = o.tier ?? tierOf(o.name)[0];
  d.className = `xm${o.me ? ' me' : ''}`;
  const meName = c.me().name;
  const text = c.esc(o.text ?? '').replace(/@([\w.-]+)/g, (m, n) => `<span class="xm-at${n === meName ? ' you' : ''}">${m}</span>`);
  const winCard = o.win
    ? `<div class="xw"><span class="xw-th">${o.win.game?.thumb ? `<img src="${c.esc(o.win.game.thumb)}" alt="">` : ''}</span><span class="xw-t"><small>Big win</small><b>${c.esc(o.win.game?.name ?? '')}</b><em>${o.win.x.toFixed(2)}× · ${c.esc(o.win.win)}</em></span>${o.win.game ? `<button class="xw-go" data-xc-play="${c.esc(o.win.game.id)}">Play</button>` : ''}</div>`
    : '';
  d.innerHTML = `${o.reply ? `<div class="xm-re">Replying to <span class="xm-at">@${c.esc(o.reply.to)}</span><span>${c.esc(o.reply.text)}</span></div>` : ''}
    <div class="xm-l"><span class="xm-b">${c.badge(tier)}</span><button class="xm-u" data-xc-user="${c.esc(o.name)}">${c.esc(o.name)}</button>:${text ? ` <span class="xm-t">${text}</span>` : ''}</div>${winCard}
    ${o.me ? '' : `<button class="xm-more" data-xc-reply="${c.esc(o.name)}" aria-label="Reply">${c.svg('chev')}</button>`}`;
  return d;
}
function post(m: HTMLElement | null) {
  if (!m) return;
  history.push(m);
  if (history.length > 100) history.shift();
  const list = el.querySelector<HTMLElement>('[data-xc-list]');
  if (!list || tab !== 'chat' || el.hidden) return;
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
    return;
  }
  const games = () => c.games().filter((g) => g.status === 'live');
  // a little history so the room isn't empty
  for (let i = 0; i < 14; i++) post(fakeMsg(games()));
  const loop = () => {
    post(fakeMsg(games()));
    onlineN = Math.max(900, onlineN + Math.round((Math.random() - 0.5) * 14));
    const on = el.querySelector('[data-xc-online]');
    if (on) on.textContent = onlineN.toLocaleString('en-US');
    setTimeout(loop, 1400 + Math.random() * 2600);
  };
  setTimeout(loop, 1500);
}
const lines = () => (room === 'es' ? LINES_ES : LINES);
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
    return msgEl({ name, reply: { to, text: rnd(lines()) }, text: rnd(room === 'es' ? ['igual', 'nada 😂', 'suerte!', 'sí señor', 'todavía no'] : ['same', 'nope 😂', 'gl!', 'yes sir', 'not yet']) });
  }
  if (r < 0.33) return msgEl({ name, text: `@${rnd(NAMES.filter((n) => n !== name))} ${rnd(room === 'es' ? ['buen premio', 'gg', '¿qué juego?', 'enséñame'] : ['nice hit', 'gg', 'what game?', 'teach me'])}` });
  return msgEl({ name, text: rnd(lines()) });
}

/** a level-up shared to chat: a system line with the new level's medal */
export function shareLevel(name: string, tier: string) {
  if (!c.signedIn()) return c.signIn();
  post(msgEl({ name: '', system: `<span class="xc-lvl">${c.badge(tier)}</span><span><b>${c.esc(c.me().name)}</b> reached <b>${c.esc(name)}</b> in the VIP Club</span>` }));
  openPanel('chat');
  resume();
}

/** shared from a game or from My Bets */
export function shareWin(w: { gameId: string; x: number; win: string; bet: string }) {
  if (!c.signedIn()) return c.signIn();
  const game = c.games().find((g) => g.id === w.gameId);
  const me = c.me();
  post(msgEl({ name: me.name, tier: me.tier, me: true, text: '', win: { game, x: w.x, win: w.win, bet: w.bet } }));
  openPanel('chat');
  resume();
  c.toast('Your win is in the chat.', 'ok', { title: 'Shared' });
}

// ------------------------------------------------------------------ rain
function tickRain() {
  const box = el?.querySelector<HTMLElement>('[data-xc-rain]');
  if (!rain) return;
  const now = Date.now();
  if (now >= rain.next) {
    void c.call<Rain>('rainInfo').then((r) => (rain = r)).catch(() => undefined);
    return;
  }
  const open = now < rain.closesAt;
  const left = Math.max(0, Math.ceil(((open ? rain.closesAt : rain.next) - now) / 1000));
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (open && announced !== rain.id) {
    announced = rain.id;
    post(rainCard('Rain drop', `<b>${fmtUsd(rain.poolUsd)}</b> is falling on ${rain.seats} players. Join in the next minute.`));
    if (!el.hidden && tab === 'chat') {
      c.sfx('rain_start');
      shower(18, 2200);
    } else if (joined !== rain.id) {
      c.sfx('rain_alert');
      rainAlert(mm);
    }
  }
  // the alert lives while the rain is open and the chat is closed; its clock ticks with the banner's
  if (alertEl) {
    if ((!open && !alertEl.dataset.preview) || joined === rain.id || (!el.hidden && tab === 'chat')) dropAlert();
    else if (alertEl.dataset.preview) { /* the preview keeps its own clock */ }
    else alertEl.querySelector('[data-xr-aclock]')!.textContent = mm;
  }
  if (!box) return;
  // the banner is a purple foil pack: build it when its state changes, then only the clock ticks (so the foil's shine keeps moving)
  const key = open ? `open:${joined === rain.id}` : 'next';
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    box.dataset.open = open ? '1' : '';
    box.className = `xc-rain foil t-pack${open ? ' open' : ''}`;
    const drops = open ? `<span class="xr-sky" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-delay:${(i * 0.37) % 1.6}s;animation-duration:${0.9 + (i % 4) * 0.18}s"></i>`).join('')}</span>` : '';
    box.innerHTML = `<i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="xr-crimp" aria-hidden="true"></i>${drops}
      <span class="xr-plate"><i class="rain-holo" aria-hidden="true"></i></span>
      <span class="xr-t"><small>${open ? 'Raining now' : 'Next rain'}</small><b>${fmtUsd(rain.poolUsd)}</b><em>${open ? `shared by ${rain.seats} players` : `on ${rain.seats} players`}</em></span>
      <span class="xr-pill"><small>${open ? 'Closes in' : 'Drops in'}</small><b data-xr-clock>${mm}</b></span>
      ${open ? (joined === rain.id ? '<span class="xr-in">' + c.svg('check') + 'Joined</span>' : '<button class="xr-join" data-xc-join>Join rain</button>') : ''}`;
  }
  const clk = box.querySelector('[data-xr-clock]');
  if (clk) clk.textContent = mm;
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
  if (!rain) return;
  alertEl?.remove();
  const a = document.createElement('div');
  a.className = 'xc-rain foil t-pack open xr-alert';
  a.setAttribute('role', 'button');
  a.tabIndex = 0;
  a.setAttribute('aria-label', `Rain is falling: ${fmtUsd(rain.poolUsd)} on ${rain.seats} players. Open the chat to join.`);
  const drops = Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-delay:${(i * 0.37) % 1.6}s;animation-duration:${0.9 + (i % 4) * 0.18}s"></i>`).join('');
  a.innerHTML = `<i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="xr-crimp" aria-hidden="true"></i><span class="xr-sky" aria-hidden="true">${drops}</span>
    <span class="xr-plate"><i class="rain-holo" aria-hidden="true"></i></span>
    <span class="xr-t"><small>Raining now</small><b>${fmtUsd(rain.poolUsd)}</b><em>Tap to join in the chat</em></span>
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
  if (ro) return setRoom(ro.dataset.xcRoom!);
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
  const u = t.closest<HTMLElement>('[data-xc-user]');
  if (u) return profile(u.dataset.xcUser!);
  if (t.closest('[data-xc-rules]')) return rules();
  if (t.closest('[data-xc-make]')) return makeItRain();
  if (t.closest('[data-xc-join]')) {
    if (!c.signedIn()) return c.signIn();
    if (!rain) return;
    const id = rain.id;
    try {
      const r = await c.call<{ amount: number; balance: number; shareUsd: number }>('rainClaim', { id });
      joined = id;
      c.sfx('rain_join');
      shower(26, 1800);
      c.setBalance(r.balance);
      c.toast(`${c.cash(r.amount)} landed in your balance.`, 'ok', { title: 'You caught the rain' });
      post(rainCard('Rain', `<b>${c.esc(c.me().name)}</b> caught <b>${fmtUsd(r.shareUsd)}</b> from the rain drop.`));
    } catch (err) {
      joined = id;
      c.toast(c.errMsg(err), 'info', { title: 'Rain' });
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
  const text = clean(i.value.trim()).slice(0, 160);
  if (!text) return;
  if (Date.now() - lastSent < 2000) return void c.toast('One message every couple of seconds keeps the chat readable.', 'warn', { title: 'Slow down', ms: 2500 });
  lastSent = Date.now();
  const me = c.me();
  post(msgEl({ name: me.name, tier: me.tier, text, me: true }));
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
  for (let i = 0; i < 10; i++) post(fakeMsg(c.games().filter((g) => g.status === 'live')));
  render();
}

function rules() {
  const { panel } = modal(
    `<div class="xc-rules"><h2>Chat rules</h2><ol>
      <li>Be kind. No harassment, hate or threats.</li><li>No spam, begging or repeated messages.</li><li>No links, ads or promo codes from other sites.</li>
      <li>Don’t share personal details, yours or anyone else’s.</li><li>English in the English room; each language has its own.</li><li>Moderators can mute or ban; their call is final.</li></ol>
      <p>Rain drops every 15 minutes for active players. Tips and Make it rain come from your own balance and can’t be undone.</p></div>`,
    { sheet: true },
  );
  panel.classList.add('xc-modal');
}

function profile(name: string) {
  const me = c.me();
  const isMe = name === me.name;
  const [tier, tname] = isMe ? [me.tier, me.tierName] : tierOf(name);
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
    c.toast('Thanks. A moderator will take a look.', 'ok', { title: 'Reported' });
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
  if (REAL) return void c.toast('Nobody else is in the chat yet. Rain shares your balance with other players once they join.', 'info', { title: 'Make it rain' });
  if (!c.signedIn()) return c.signIn();
  const drops = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 6.3 + 3) % 100}%;animation-delay:${(i * 173) % 1400}ms;animation-duration:${900 + ((i * 97) % 600)}ms"></i>`).join('');
  const { panel, close } = modal(
    `<form class="mr">
      <div class="mr-hero"><div class="mr-sky" aria-hidden="true">${drops}</div><span class="mr-ic foil t-rain"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="rain-holo" aria-hidden="true"></i></span><h2>Make it rain</h2><p>Share some of your balance with the players in the ${ROOMS.find((x) => x[0] === room)![1]} room.</p></div>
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
    try {
      const r = await c.call<{ amount: number; balance: number }>('chatSpend', { kind: 'rain', amountUsd: usd, to: `room:${room}:${seats}` });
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
