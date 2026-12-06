import '@fontsource-variable/outfit';
import './lobby.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import type { GameEntry } from '../../../packages/platform/src/types.js';
import { $, $$, ago, errMsg, esc, modal, money, mult, pct, toast } from './ui.js';

type LobbyGame = GameEntry & { rtp?: number };
type Win = { id: string; game: string; gameId: string; player: string; payoutX: number; win: number; currency: string; at: number };

const CATS = [
  { id: 'all', label: 'All games', icon: 'grid' },
  { id: 'new', label: 'New releases', icon: 'spark' },
  { id: 'hold-and-win', label: 'Hold & Win', icon: 'coin' },
  { id: 'jackpots', label: 'Jackpots', icon: 'crown' },
  { id: 'bonus-buy', label: 'Bonus buy', icon: 'bolt' },
  { id: 'tumble', label: 'Tumbles', icon: 'stack' },
] as const;

const ICON: Record<string, string> = {
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  spark: '<path d="M12 2l2.2 6.3L20 10l-5.8 1.7L12 18l-2.2-6.3L4 10l5.8-1.7z"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  stack: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  office: '<path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/>',
};
const svg = (k: string, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] ?? ''}</svg>`;

const store = {
  get: (k: string, d: string) => {
    try {
      return localStorage.getItem('sm.' + k) ?? d;
    } catch {
      return d;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem('sm.' + k, v);
    } catch {
      /* private mode */
    }
  },
};

const state = {
  api: undefined as unknown as PlatformClient,
  studio: 'Slotmaker',
  games: [] as LobbyGame[],
  currencies: ['USDT'],
  cat: 'all',
  q: '',
  player: store.get('player', ''),
  currency: store.get('currency', 'USDT'),
  mode: store.get('mode', 'real') as 'real' | 'fun',
  balance: 0,
  wins: [] as Win[],
};
if (!state.player) {
  state.player = 'guest-' + Math.random().toString(36).slice(2, 8);
  store.set('player', state.player);
}

const isNew = (g: GameEntry) => Date.now() - Date.parse(g.releasedAt) < 30 * 86_400_000;
const inCat = (g: LobbyGame, cat: string) =>
  cat === 'all' ? true : cat === 'new' ? isNew(g) : cat === 'bonus-buy' ? !!g.bonusBuyCost : g.tags.includes(cat);

function cardArt(g: LobbyGame) {
  if (g.thumb) return `<img src="${esc(g.thumb)}" alt="" loading="lazy" decoding="async">`;
  // generated cover for games without art yet
  return `<div class="gen-cover"><span>${esc(g.name)}</span><small>${esc(g.grid)} · ${esc(g.mechanic === 'scatterPaysTumble' ? 'Scatter pays' : g.mechanic)}</small></div>`;
}

function badge(g: LobbyGame) {
  if (g.status === 'development') return '<span class="badge dev">In development</span>';
  if (isNew(g)) return '<span class="badge new">New</span>';
  return '';
}

function card(g: LobbyGame) {
  return `<article class="card" data-game="${esc(g.id)}" tabindex="0" aria-label="${esc(g.name)}">
    <div class="card-art">${cardArt(g)}${badge(g)}
      <div class="card-hover">
        <button class="play" data-play="${esc(g.id)}" aria-label="Play ${esc(g.name)}">${svg('play')}</button>
        <button class="fun" data-fun="${esc(g.id)}">Try for fun</button>
      </div>
      <button class="card-info" data-info="${esc(g.id)}" aria-label="About ${esc(g.name)}">${svg('info')}</button>
    </div>
    <div class="card-meta"><b>${esc(g.name)}</b><span>${esc(g.studio)}</span></div>
  </article>`;
}

function shell() {
  $('#app').innerHTML = `
  <header class="top">
    <a class="brand" href="./" aria-label="${esc(state.studio)} lobby"><span class="mark">${svg('bolt', 'ic mk')}</span><span class="word">${esc(state.studio.toLowerCase())}</span></a>
    <label class="search">${svg('search')}<input type="search" placeholder="Search games" data-q aria-label="Search games"></label>
    <div class="top-r">
      <div class="seg" role="radiogroup" aria-label="Play mode">
        <button data-mode="real" role="radio">Real</button><button data-mode="fun" role="radio">Fun</button>
      </div>
      <button class="wallet" data-wallet aria-label="Wallet">
        <span class="cur">${esc(state.currency)}</span><b data-balance>—</b>
      </button>
    </div>
  </header>
  <aside class="side">
    <nav class="cats" aria-label="Categories">${CATS.map((c) => `<button data-cat="${c.id}">${svg(c.icon)}<span>${c.label}</span></button>`).join('')}</nav>
    <div class="side-sep"></div>
    <button class="side-link" data-fair>${svg('shield')}<span>Provably fair</span></button>
    <a class="side-link" href="admin/">${svg('office')}<span>Back office</span></a>
  </aside>
  <main class="main">
    <section class="hero" data-hero></section>
    <section class="wins"><div class="wins-h"><span class="live"></span>Live wins</div><div class="wins-track" data-wins></div></section>
    <nav class="tabs" aria-label="Filter">${CATS.map((c) => `<button data-cat="${c.id}">${c.label}</button>`).join('')}</nav>
    <section class="grid" data-grid></section>
    <footer class="foot">
      <div><b>18+</b> Play responsibly. Outcomes are provably fair: every round can be checked from its seeds.</div>
      <div class="muted">Demo platform: balances are play money. ${state.api.kind === 'browser' ? 'Running in your browser.' : 'Connected to the RGS server.'}</div>
    </footer>
  </main>`;
}

function renderHero() {
  const g = state.games.find((x) => x.hero && x.status === 'live') ?? state.games[0];
  if (!g) return;
  $('[data-hero]').innerHTML = `
    <div class="hero-art">${g.hero ? `<img src="${esc(g.hero)}" alt="">` : ''}</div>
    <div class="hero-copy">
      ${isNew(g) ? '<span class="kicker">New release</span>' : '<span class="kicker">Featured</span>'}
      ${g.id === 'thunder-herd' ? `<img class="hero-logo" src="art/thunder-herd/logo.png" alt="${esc(g.name)}">` : `<h1>${esc(g.name)}</h1>`}
      <p>${esc(g.description)}</p>
      <div class="chips"><span>RTP ${pct(g.rtp ?? 0.96)}</span><span>${esc(cap(g.volatility))} volatility</span><span>Max ${mult(g.maxWinX)}</span>${g.bonusBuyCost ? `<span>Bonus buy ${g.bonusBuyCost}×</span>` : ''}</div>
      <div class="hero-cta"><button class="btn gold" data-play="${esc(g.id)}">${svg('play')}Play now</button><button class="btn ghost" data-fun="${esc(g.id)}">Try for fun</button></div>
    </div>`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function renderGrid() {
  const q = state.q.trim().toLowerCase();
  const list = state.games.filter((g) => inCat(g, state.cat) && (!q || g.name.toLowerCase().includes(q) || g.tags.some((t) => t.includes(q))));
  $$('[data-cat]').forEach((b) => b.classList.toggle('on', b.dataset.cat === state.cat));
  $('[data-grid]').innerHTML = list.length ? list.map(card).join('') : `<div class="empty">No games match “${esc(state.q)}”.</div>`;
}

function renderWins() {
  const byId = new Map(state.games.map((g) => [g.id, g]));
  $('[data-wins]').innerHTML = state.wins.length
    ? state.wins
        .map((w) => {
          const g = byId.get(w.gameId);
          return `<button class="win" data-play="${esc(w.gameId)}" title="${esc(w.game)}">
            <span class="win-art">${g?.thumb ? `<img src="${esc(g.thumb)}" alt="">` : ''}</span>
            <span class="win-t"><b>${mult(w.payoutX)}</b><small>${esc(w.player)} · ${ago(w.at)}</small></span>
            <span class="win-amt">${money(w.win, w.currency)}</span></button>`;
        })
        .join('')
    : '<span class="muted">Big wins appear here as they land.</span>';
}

function renderTop() {
  $$('[data-mode]').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === state.mode);
    b.setAttribute('aria-checked', String(b.dataset.mode === state.mode));
  });
  $('[data-balance]').textContent = state.mode === 'fun' ? 'Fun mode' : money(state.balance, state.currency).replace(` ${state.currency}`, '');
  $('.wallet .cur').textContent = state.mode === 'fun' ? 'FUN' : state.currency;
}

async function refreshBalance() {
  try {
    state.balance = (await state.api.call<{ balance: number }>('lobby', 'balance', { playerId: state.player, currency: state.currency })).balance;
  } catch {
    /* keep last */
  }
  renderTop();
}

async function refreshWins() {
  try {
    state.wins = await state.api.call<Win[]>('lobby', 'wins');
    renderWins();
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------------ game overlay

async function launch(gameId: string, mode: 'real' | 'fun') {
  const g = state.games.find((x) => x.id === gameId);
  if (!g) return;
  let url: string;
  try {
    const s = await state.api.call<{ launchUrl: string }>('lobby', 'launch', { gameId, playerId: state.player, currency: state.currency, mode, lobbyUrl: location.href });
    url = s.launchUrl;
  } catch (e) {
    toast(errMsg(e), 'err');
    return;
  }
  const ov = document.createElement('div');
  ov.className = 'player';
  ov.innerHTML = `<div class="player-bar">
      <button class="pb" data-x aria-label="Back to lobby">${svg('close')}</button>
      <b>${esc(g.name)}</b><span class="muted">${mode === 'fun' ? 'Fun mode' : esc(state.currency)} · RTP ${pct(g.rtp ?? 0.96)}</span>
      <span class="grow"></span>
      <button class="pb" data-fs aria-label="Full screen">${svg('expand')}</button>
    </div>
    <iframe src="${esc(url)}" title="${esc(g.name)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
  document.body.appendChild(ov);
  document.body.classList.add('playing');
  requestAnimationFrame(() => ov.classList.add('open'));
  const close = () => {
    ov.classList.remove('open');
    document.body.classList.remove('playing');
    setTimeout(() => ov.remove(), 250);
    window.removeEventListener('message', onMsg);
    void refreshBalance();
    void refreshWins();
  };
  const onMsg = (e: MessageEvent) => {
    if (e.data?.type === 'slotmaker:close') close();
    if (e.data?.type === 'slotmaker:balance' && mode === 'real') {
      state.balance = Math.round(e.data.balance * 1_000_000);
      renderTop();
    }
  };
  window.addEventListener('message', onMsg);
  ov.querySelector('[data-x]')!.addEventListener('click', close);
  ov.querySelector('[data-fs]')!.addEventListener('click', () => void ov.requestFullscreen?.().catch(() => undefined));
}

function info(gameId: string) {
  const g = state.games.find((x) => x.id === gameId);
  if (!g) return;
  const rows: [string, string][] = [
    ['RTP', pct(g.rtp ?? 0.96)],
    ['Volatility', cap(g.volatility)],
    ['Max win', mult(g.maxWinX)],
    ['Grid', g.grid],
    ['Hit rate', g.hitRate ? `1 in ${(1 / g.hitRate).toFixed(1)}` : '—'],
    ['Feature', g.featureOdds ? `1 in ${Math.round(g.featureOdds)} spins` : '—'],
    ['Bonus buy', g.bonusBuyCost ? `${g.bonusBuyCost}× bet` : 'No'],
    ['Released', new Date(g.releasedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })],
  ];
  const { panel, close } = modal(`
    <div class="info-head">${g.thumb ? `<img src="${esc(g.thumb)}" alt="">` : `<div class="info-gen">${cardArt(g)}</div>`}
      <div><span class="kicker">${esc(g.studio)}</span><h2>${esc(g.name)}</h2><p>${esc(g.description)}</p></div></div>
    <dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <div class="hero-cta"><button class="btn gold" data-go="real">${svg('play')}Play now</button><button class="btn ghost" data-go="fun">Try for fun</button></div>`);
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go]');
    if (!b) return;
    close();
    void launch(g.id, b.dataset.go as 'real' | 'fun');
  });
}

function fairInfo() {
  modal(`<span class="kicker">How it works</span><h2>Provably fair slots</h2>
    <p>Every outcome is decided before you spin and can be checked after. The server commits to a secret seed by showing you its hash. Each round uses that seed, your own client seed and the round number to pick a result from the game's published outcome table.</p>
    <ol class="steps"><li>Open a game's menu → <b>Fairness</b> to see the seed hash and set your client seed.</li><li>Play as normal.</li><li>Tap <b>Reveal seed</b>: the old seed is shown and every round is re-checked in your browser.</li></ol>
    <p class="muted">Same method as crypto casino originals (HMAC-SHA256), applied to full video slots.</p>`);
}

function currencyPicker() {
  const { panel, close } = modal(`<span class="kicker">Wallet</span><h2>Currency</h2>
    <div class="cur-list">${state.currencies.map((c) => `<button data-c="${c}" class="${c === state.currency ? 'on' : ''}"><b>${c}</b><span>${c === 'USDT' ? 'Tether' : c === 'USDC' ? 'USD Coin' : c}</span></button>`).join('')}</div>
    <p class="muted">Play money for the demo. Real operators connect their own wallet.</p>`);
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
    if (!b) return;
    state.currency = b.dataset.c!;
    store.set('currency', state.currency);
    close();
    void refreshBalance();
  });
}

// ------------------------------------------------------------------ boot

async function boot() {
  state.api = await connect('');
  const d = await state.api.call<{ studio: string; currencies: string[]; games: LobbyGame[] }>('lobby', 'games');
  state.studio = d.studio;
  state.games = d.games.sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || b.releasedAt.localeCompare(a.releasedAt));
  state.currencies = d.currencies;
  if (!state.currencies.includes(state.currency)) state.currency = state.currencies[0]!;
  shell();
  renderHero();
  renderGrid();
  renderTop();
  void refreshBalance();
  void refreshWins();
  setInterval(() => void refreshWins(), 20_000);

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const play = t.closest<HTMLElement>('[data-play]');
    if (play) return void launch(play.dataset.play!, state.mode);
    const fun = t.closest<HTMLElement>('[data-fun]');
    if (fun) return void launch(fun.dataset.fun!, 'fun');
    const inf = t.closest<HTMLElement>('[data-info]');
    if (inf) return info(inf.dataset.info!);
    const cat = t.closest<HTMLElement>('[data-cat]');
    if (cat) {
      state.cat = cat.dataset.cat!;
      return renderGrid();
    }
    const mode = t.closest<HTMLElement>('[data-mode]');
    if (mode) {
      state.mode = mode.dataset.mode as 'real' | 'fun';
      store.set('mode', state.mode);
      return renderTop();
    }
    if (t.closest('[data-wallet]')) return currencyPicker();
    if (t.closest('[data-fair]')) return fairInfo();
    // whole card opens the game on touch
    const c = t.closest<HTMLElement>('.card');
    if (c && matchMedia('(hover: none)').matches) return void launch(c.dataset.game!, state.mode);
  });
  document.addEventListener('keydown', (e) => {
    const c = (e.target as HTMLElement).closest?.('.card') as HTMLElement | null;
    if (c && e.key === 'Enter') void launch(c.dataset.game!, state.mode);
  });
  $('[data-q]').addEventListener('input', (e) => {
    state.q = (e.target as HTMLInputElement).value;
    renderGrid();
  });
}

boot().catch((e) => {
  $('#app').innerHTML = `<div class="boot">Could not load the lobby: ${esc(errMsg(e))}</div>`;
});
