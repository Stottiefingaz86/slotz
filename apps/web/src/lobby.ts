import '@fontsource-variable/montserrat';
import './lobby.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import type { GameEntry } from '../../../packages/platform/src/types.js';
import { $, $$, ago, errMsg, esc, modal, money, mult, pct, toast } from './ui.js';

type LobbyGame = GameEntry & { rtp?: number };
type Win = { id: string; game: string; gameId: string; player: string; payoutX: number; win: number; currency: string; at: number };

/** views reachable from the sidebar, the tabs and "View all" */
const VIEWS = [
  { id: 'home', label: 'Lobby', icon: 'home' },
  { id: 'all', label: 'All Slots', icon: 'seven' },
  { id: 'new', label: 'New Releases', icon: 'spark' },
  { id: 'bonus-buy', label: 'Bonus Buy', icon: 'bolt' },
  { id: 'hold-and-win', label: 'Hold & Win', icon: 'coin' },
  { id: 'jackpots', label: 'Jackpots', icon: 'crown' },
  { id: 'wheel', label: 'Wheel Games', icon: 'wheel' },
  { id: 'tumble', label: 'Tumbles', icon: 'stack' },
] as const;

const ICON: Record<string, string> = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  seven: '<path d="M6 5h12l-7 15M9 12h6"/>',
  spark: '<path d="M12 3l2 5.5L19.5 10 14 12l-2 6-2-6-5.5-2L10 8.5z"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  stack: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
  wheel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5V10M12 14v6.5M3.5 12H10M14 12h6.5M6 6l4.5 4.5M13.5 13.5L18 18M18 6l-4.5 4.5M10.5 13.5L6 18"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  office: '<path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  chevl: '<path d="M15 6l-6 6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  wallet: '<path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 7l11-3v3M16 13.5h.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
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
  view: 'home' as string,
  q: '',
  player: store.get('player', ''),
  currency: store.get('currency', 'USDT'),
  mode: store.get('mode', 'real') as 'real' | 'fun',
  balance: 0,
  wins: [] as Win[],
  favs: new Set<string>(JSON.parse(store.get('favs', '[]')) as string[]),
  recent: JSON.parse(store.get('recent', '[]')) as string[],
};
if (!state.player) {
  state.player = 'guest-' + Math.random().toString(36).slice(2, 8);
  store.set('player', state.player);
}

const isNew = (g: GameEntry) => Date.now() - Date.parse(g.releasedAt) < 30 * 86_400_000;
const byId = (id: string) => state.games.find((g) => g.id === id);
const inView = (g: LobbyGame, v: string) =>
  v === 'all' || v === 'home'
    ? true
    : v === 'new'
      ? isNew(g)
      : v === 'bonus-buy'
        ? !!g.bonusBuyCost
        : v === 'wheel'
          ? g.mechanic === 'wheelRespin'
          : v === 'favourites'
            ? state.favs.has(g.id)
            : v === 'recent'
              ? state.recent.includes(g.id)
              : g.tags.includes(v);
const viewLabel = (v: string) => (v === 'favourites' ? 'Favourites' : v === 'recent' ? 'Recently Played' : VIEWS.find((x) => x.id === v)?.label ?? 'Games');
const viewIcon = (v: string) => (v === 'favourites' ? 'heart' : v === 'recent' ? 'clock' : VIEWS.find((x) => x.id === v)?.icon ?? 'seven');

// ------------------------------------------------------------------ pieces

function tile(g: LobbyGame) {
  const tag = g.status === 'development' ? '<span class="tag dev">IN DEV</span>' : isNew(g) ? '<span class="tag new">NEW</span>' : '';
  const art = g.thumb
    ? `<img src="${esc(g.thumb)}" alt="" loading="lazy" decoding="async">`
    : `<div class="gen"><b>${esc(g.name)}</b></div>`;
  return `<article class="tile" data-game="${esc(g.id)}" tabindex="0" aria-label="${esc(g.name)}">
    <div class="tile-art">${art}</div>${tag}
    <button class="fav${state.favs.has(g.id) ? ' on' : ''}" data-fav="${esc(g.id)}" aria-label="Favourite ${esc(g.name)}">${svg('heart')}</button>
    <div class="tile-hover">
      <button class="tile-play" data-play="${esc(g.id)}" aria-label="Play ${esc(g.name)}">${svg('play')}</button>
      <button class="tile-fun" data-fun="${esc(g.id)}">Fun play</button>
      <button class="tile-info" data-info="${esc(g.id)}">${svg('info')}<span>Details</span></button>
    </div>
  </article>`;
}

/** honest placeholders: titles in production show as locked tiles */
const soon = (i: number) =>
  `<div class="tile soon" aria-hidden="true"><div class="tile-art"><div class="soon-art s${i % 4}"></div></div><div class="soon-lock">${svg('lock')}<span>In production</span></div></div>`;

function row(id: string, title: string, icon: string, list: string, viewAll?: string) {
  return `<section class="row" data-row="${id}">
    <div class="row-h">
      <h2>${svg(icon, 'ic row-ic')}${esc(title)}</h2>
      ${viewAll ? `<button class="view-all" data-view="${viewAll}">View All</button>` : ''}
      <div class="row-nav"><button data-scroll="-1" aria-label="Scroll left">${svg('chevl')}</button><button data-scroll="1" aria-label="Scroll right">${svg('chev')}</button></div>
    </div>
    <div class="track">${list}</div>
  </section>`;
}

function shell() {
  const initials = state.player.replace(/^guest-/, '').slice(0, 2).toUpperCase();
  $('#app').innerHTML = `
  <header class="hdr">
    <button class="burger" data-side aria-label="Menu">${svg('menu')}</button>
    <div class="seg" role="radiogroup" aria-label="Play mode"><button data-mode="real" role="radio">Casino</button><button data-mode="fun" role="radio">Fun Play</button></div>
    <a class="brand" href="./" aria-label="${esc(state.studio)} lobby"><span class="mark">${svg('bolt', 'ic mk')}</span><span class="word">${esc(state.studio.toLowerCase())}</span></a>
    <div class="hdr-r">
      <button class="wallet" data-wallet aria-label="Wallet"><span class="coin" data-coin></span><b data-balance>—</b><span class="cur" data-cur></span><span class="wbtn">${svg('wallet')}<span>Wallet</span></span></button>
      <span class="avatar" title="${esc(state.player)}">${esc(initials)}</span>
    </div>
  </header>
  <aside class="side" data-sidebar>
    <div class="side-promos" data-side-promo></div>
    <nav class="side-nav">
      <button data-view="home">${svg('home')}<span>Home</span></button>
      <button data-view="favourites">${svg('heart')}<span>Favourites</span></button>
      <button data-view="recent">${svg('clock')}<span>Recently Played</span></button>
      <button data-view="new">${svg('spark')}<span>New Releases</span></button>
    </nav>
    <div class="grp open">
      <button class="grp-h" data-grp>${svg('seven')}<span>Casino</span>${svg('down', 'ic grp-chev')}</button>
      <div class="grp-b">${VIEWS.filter((v) => v.id !== 'home' && v.id !== 'new').map((v) => `<button data-view="${v.id}">${svg(v.icon)}<span>${v.label}</span></button>`).join('')}</div>
    </div>
    <div class="grp open">
      <button class="grp-h" data-grp>${svg('shield')}<span>Platform</span>${svg('down', 'ic grp-chev')}</button>
      <div class="grp-b"><button data-fair>${svg('shield')}<span>Provably Fair</span></button><a href="admin/">${svg('office')}<span>Back Office</span></a></div>
    </div>
  </aside>
  <div class="scrim" data-side></div>
  <main class="main">
    <section class="promos" data-promos></section>
    <section class="live">
      <div class="live-tag"><i></i>Live Wins</div>
      <div class="live-track" data-wins></div>
    </section>
    <div class="filter">
      <label class="search">${svg('search')}<input type="search" placeholder="Search your game" data-q aria-label="Search games"></label>
    </div>
    <nav class="tabs" aria-label="Categories">${VIEWS.map((v) => `<button data-view="${v.id}">${svg(v.icon)}<span>${v.label}</span></button>`).join('')}</nav>
    <div data-content></div>
    <footer class="foot">
      <div class="foot-brand"><span class="mark">${svg('bolt', 'ic mk')}</span><b>${esc(state.studio.toLowerCase())}</b></div>
      <div class="foot-cols">
        <div><h4>Casino</h4><button data-view="all">All Slots</button><button data-view="new">New Releases</button><button data-view="bonus-buy">Bonus Buy</button></div>
        <div><h4>Platform</h4><button data-fair>Provably Fair</button><a href="admin/">Back Office</a></div>
      </div>
      <p class="foot-note"><span class="age">18+</span> Play responsibly. Every round can be checked from its seeds. Demo platform: balances are play money. ${state.api.kind === 'browser' ? 'Running in your browser.' : 'Connected to the RGS server.'}</p>
    </footer>
  </main>
  <nav class="bnav">
    <button data-side>${svg('menu')}<span>Menu</span></button>
    <button data-view="home">${svg('seven')}<span>Casino</span></button>
    <button data-search>${svg('search')}<span>Search</span></button>
    <button data-wallet>${svg('wallet')}<span>Wallet</span></button>
  </nav>`;
}

function renderPromos() {
  const feat = state.games.filter((g) => g.status === 'live' && g.banner).slice(0, 2);
  const cards = feat.map(
    (g, i) => `<article class="promo p${i}" data-game="${esc(g.id)}">
      <div class="promo-copy">
        <span class="promo-k">${isNew(g) ? 'New Release' : 'Featured'}</span>
        <h3>${esc(g.name)}</h3>
        <p>${g.mechanic === 'wheelRespin' ? `Charge the wheel for up to ${mult(g.maxWinX)}` : g.tags.includes('jackpots') ? `Hold & Win with four jackpots` : `Up to ${mult(g.maxWinX)}`}</p>
        <button class="btn-p" data-play="${esc(g.id)}">Play Now</button>
      </div>
      <img class="promo-art" src="${esc(g.banner!)}" alt="">
    </article>`,
  );
  cards.push(`<article class="promo p2">
      <div class="promo-copy">
        <span class="promo-k">Verify Every Spin</span>
        <h3>Provably Fair Slots</h3>
        <p>Seed hashes up front, results you can check after</p>
        <button class="btn-p" data-fair>How It Works</button>
      </div>
      <div class="promo-shield">${svg('shield', 'ic big')}</div>
    </article>`);
  $('[data-promos]').innerHTML = cards.join('');
  const g = feat[0];
  $('[data-side-promo]').innerHTML = g
    ? `<button class="sp" data-play="${esc(g.id)}"><img src="${esc(g.thumb ?? '')}" alt=""><span><small>${isNew(g) ? 'NEW RELEASE' : 'FEATURED'}</small><b>${esc(g.name)}</b></span></button>
       <div class="sp-stats"><div><small>GAMES</small><b>${state.games.filter((x) => x.status === 'live').length}</b></div><div><small>MAX WIN</small><b>${mult(Math.max(...state.games.map((x) => x.maxWinX)))}</b></div><div><small>RTP</small><b>${pct(0.96, 0)}</b></div></div>`
    : '';
}

function renderContent() {
  const q = state.q.trim().toLowerCase();
  $$('[data-view]').forEach((b) => b.classList.toggle('on', !q && b.dataset.view === state.view));
  const live = state.games.filter((g) => g.status !== 'development');
  if (!q && state.view === 'home') {
    const recent = state.recent.map(byId).filter(Boolean) as LobbyGame[];
    $('[data-content]').innerHTML = [
      row('originals', `${state.studio} Originals`, 'bolt', live.map(tile).join(''), 'all'),
      recent.length ? row('recent', 'Continue Playing', 'clock', recent.map(tile).join(''), 'recent') : '',
      row('new', 'New Releases', 'spark', [...live].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt)).map(tile).join(''), 'new'),
      row('buy', 'Bonus Buy', 'bolt', live.filter((g) => g.bonusBuyCost).map(tile).join(''), 'bonus-buy'),
      row('soon', 'Coming Soon', 'lock', [0, 1, 2, 3, 4].map(soon).join('')),
      row('lab', 'In the Lab', 'stack', state.games.filter((g) => g.status === 'development').map(tile).join('')),
    ].join('');
    updateArrows();
    return;
  }
  const list = state.games.filter((g) => (q ? g.name.toLowerCase().includes(q) || g.tags.some((t) => t.includes(q)) : inView(g, state.view)));
  const head = q ? `Results for “${esc(state.q)}”` : esc(viewLabel(state.view));
  const empty = state.view === 'favourites' && !q ? 'Tap the heart on a game to keep it here.' : state.view === 'recent' && !q ? 'Games you play show up here.' : 'No games match.';
  $('[data-content]').innerHTML = `<section class="all">
    <div class="row-h"><h2>${svg(q ? 'search' : viewIcon(state.view), 'ic row-ic')}${head}<small>${list.length}</small></h2><button class="view-all" data-view="home">Back to Lobby</button></div>
    ${list.length ? `<div class="grid">${list.map(tile).join('')}</div>` : `<div class="empty">${empty}</div>`}
  </section>`;
}

function updateArrows() {
  $$('.row').forEach((r) => {
    const t = $('.track', r);
    const over = t.scrollWidth > t.clientWidth + 4;
    r.classList.toggle('scrolls', over);
  });
}

/** compact amount: up to 5 significant digits, no trailing zeros */
function short(micros: number) {
  const v = micros / 1_000_000;
  if (v >= 1000) return v.toLocaleString('en', { maximumFractionDigits: 0 });
  if (v >= 1) return v.toLocaleString('en', { maximumFractionDigits: 2 });
  return String(Number(v.toPrecision(3)));
}

function mask(p: string) {
  const s = p.replace(/^guest-/, '');
  return s.length <= 3 ? s : s.slice(0, 3) + '***';
}

function renderWins() {
  const el = $('[data-wins]');
  el.innerHTML = state.wins.length
    ? state.wins
        .slice(0, 24)
        .map((w) => {
          const g = byId(w.gameId);
          return `<button class="lw" data-play="${esc(w.gameId)}" title="${esc(w.game)} · ${mult(w.payoutX)} · ${ago(w.at)}">
            <span class="lw-art">${g?.thumb ? `<img src="${esc(g.thumb)}" alt="">` : `<span class="gen"><b>${esc(w.game)}</b></span>`}</span>
            <span class="lw-u">${svg('crown', 'ic lw-ic')}${esc(mask(w.player))}</span>
            <span class="lw-amt">${short(w.win)} <small>${esc(w.currency)}</small></span></button>`;
        })
        .join('')
    : '<span class="lw-empty">Big wins appear here as they land.</span>';
}

const COIN: Record<string, string> = { USDT: '#26a17b', USDC: '#2775ca', BTC: '#f7931a', ETH: '#627eea', SOL: '#14f195', LTC: '#345d9d', TRX: '#ef0027' };

function renderTop() {
  $$('[data-mode]').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === state.mode);
    b.setAttribute('aria-checked', String(b.dataset.mode === state.mode));
  });
  const fun = state.mode === 'fun';
  $('[data-balance]').textContent = fun ? 'Fun Play' : money(state.balance, state.currency).replace(` ${state.currency}`, '');
  $('[data-cur]').textContent = fun ? '' : state.currency;
  const coin = $('[data-coin]');
  coin.textContent = fun ? 'F' : state.currency.slice(0, 1);
  coin.style.background = fun ? '#7c5cff' : COIN[state.currency] ?? '#4f9cff';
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
  const g = byId(gameId);
  if (!g) return;
  let url: string;
  try {
    const s = await state.api.call<{ launchUrl: string }>('lobby', 'launch', { gameId, playerId: state.player, currency: state.currency, mode, lobbyUrl: location.href });
    url = s.launchUrl;
  } catch (e) {
    toast(errMsg(e), 'err');
    return;
  }
  state.recent = [gameId, ...state.recent.filter((x) => x !== gameId)].slice(0, 12);
  store.set('recent', JSON.stringify(state.recent));
  const ov = document.createElement('div');
  ov.className = 'player';
  ov.innerHTML = `<div class="player-bar">
      <button class="pb" data-x aria-label="Back to lobby">${svg('close')}</button>
      <b>${esc(g.name)}</b><span class="muted">${mode === 'fun' ? 'Fun Play' : esc(state.currency)} · RTP ${pct(g.rtp ?? 0.96)}</span>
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
    renderContent();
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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function info(gameId: string) {
  const g = byId(gameId);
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
    <div class="info-head">${g.thumb ? `<img src="${esc(g.thumb)}" alt="">` : ''}
      <div><span class="kicker">${esc(g.studio)}</span><h2>${esc(g.name)}</h2><p>${esc(g.description)}</p></div></div>
    <dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <div class="info-cta"><button class="btn-p lg" data-go="real">${svg('play')}Play Now</button><button class="btn-s lg" data-go="fun">Fun Play</button></div>`);
  panel.classList.add('lobby-modal');
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go]');
    if (!b) return;
    close();
    void launch(g.id, b.dataset.go as 'real' | 'fun');
  });
}

function fairInfo() {
  const { panel } = modal(`<span class="kicker">How it works</span><h2>Provably fair slots</h2>
    <p>Every outcome is decided before you spin and can be checked after. The server commits to a secret seed by showing you its hash. Each round uses that seed, your own client seed and the round number to pick a result from the game's published outcome table.</p>
    <ol class="steps"><li>Open a game's menu → <b>Fairness</b> to see the seed hash and set your client seed.</li><li>Play as normal.</li><li>Tap <b>Reveal seed</b>: the old seed is shown and every round is re-checked in your browser.</li></ol>
    <p class="muted">Same method as crypto casino originals (HMAC-SHA256), applied to full video slots.</p>`);
  panel.classList.add('lobby-modal');
}

function currencyPicker() {
  const { panel, close } = modal(`<span class="kicker">Wallet</span><h2>Currency</h2>
    <div class="cur-list">${state.currencies.map((c) => `<button data-c="${c}" class="${c === state.currency ? 'on' : ''}"><span class="coin" style="background:${COIN[c] ?? '#4f9cff'}">${c.slice(0, 1)}</span><b>${c}</b><span>${c === 'USDT' ? 'Tether' : c === 'USDC' ? 'USD Coin' : c}</span></button>`).join('')}</div>
    <p class="muted">Play money for the demo. Real operators connect their own wallet.</p>`);
  panel.classList.add('lobby-modal');
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
    if (!b) return;
    state.currency = b.dataset.c!;
    store.set('currency', state.currency);
    state.mode = 'real';
    store.set('mode', 'real');
    close();
    void refreshBalance();
  });
}

const setSide = (open: boolean) => document.body.classList.toggle('side-open', open);

// ------------------------------------------------------------------ boot

async function boot() {
  state.api = await connect('');
  const d = await state.api.call<{ studio: string; currencies: string[]; games: LobbyGame[] }>('lobby', 'games');
  state.studio = d.studio;
  state.games = d.games.sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || b.releasedAt.localeCompare(a.releasedAt));
  state.currencies = d.currencies;
  if (!state.currencies.includes(state.currency)) state.currency = state.currencies[0]!;
  shell();
  renderPromos();
  renderContent();
  renderTop();
  void refreshBalance();
  void refreshWins();
  setInterval(() => void refreshWins(), 20_000);
  window.addEventListener('resize', updateArrows);

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const fav = t.closest<HTMLElement>('[data-fav]');
    if (fav) {
      const id = fav.dataset.fav!;
      if (state.favs.has(id)) state.favs.delete(id);
      else state.favs.add(id);
      store.set('favs', JSON.stringify([...state.favs]));
      $$(`[data-fav="${id}"]`).forEach((b) => b.classList.toggle('on', state.favs.has(id)));
      if (state.view === 'favourites') renderContent();
      return;
    }
    const play = t.closest<HTMLElement>('[data-play]');
    if (play) return void launch(play.dataset.play!, state.mode);
    const fun = t.closest<HTMLElement>('[data-fun]');
    if (fun) return void launch(fun.dataset.fun!, 'fun');
    const inf = t.closest<HTMLElement>('[data-info]');
    if (inf) return info(inf.dataset.info!);
    const sc = t.closest<HTMLElement>('[data-scroll]');
    if (sc) {
      const tr = $('.track', sc.closest('.row')!);
      tr.scrollBy({ left: Number(sc.dataset.scroll) * tr.clientWidth * 0.8, behavior: 'smooth' });
      return;
    }
    const view = t.closest<HTMLElement>('[data-view]');
    if (view) {
      state.view = view.dataset.view!;
      state.q = '';
      const qi = $<HTMLInputElement>('[data-q]');
      qi.value = '';
      setSide(false);
      renderContent();
      if (view.closest('.side, .bnav, .foot')) $('.filter').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const grp = t.closest<HTMLElement>('[data-grp]');
    if (grp) return void grp.parentElement!.classList.toggle('open');
    const mode = t.closest<HTMLElement>('[data-mode]');
    if (mode) {
      state.mode = mode.dataset.mode as 'real' | 'fun';
      store.set('mode', state.mode);
      return renderTop();
    }
    if (t.closest('[data-side]')) return setSide(!document.body.classList.contains('side-open'));
    if (t.closest('[data-search]')) {
      $('.filter').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return $<HTMLInputElement>('[data-q]').focus({ preventScroll: true });
    }
    if (t.closest('[data-wallet]')) return currencyPicker();
    if (t.closest('[data-fair]')) return fairInfo();
    // on touch the whole tile opens the game
    const c = t.closest<HTMLElement>('.tile[data-game]');
    if (c && matchMedia('(hover: none)').matches) return void launch(c.dataset.game!, state.mode);
  });
  document.addEventListener('keydown', (e) => {
    const c = (e.target as HTMLElement).closest?.('.tile[data-game]') as HTMLElement | null;
    if (c && e.key === 'Enter') void launch(c.dataset.game!, state.mode);
  });
  $('[data-q]').addEventListener('input', (e) => {
    state.q = (e.target as HTMLInputElement).value;
    renderContent();
  });
}

boot().catch((e) => {
  $('#app').innerHTML = `<div class="boot">Could not load the lobby: ${esc(errMsg(e))}</div>`;
});
