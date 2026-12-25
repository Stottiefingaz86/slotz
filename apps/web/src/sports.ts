/**
 * Raw Sports: the sportsbook. Sports Home, sport and league boards, live and starting-soon lists, a game page with
 * its chance chart, the side menu and the betslip. Prices come from the server's feed (a simulation until OpticOdds
 * is connected) and refresh in place while a sports page is open.
 */
import { flagSvg } from './flags';
import { BOOST_AT, BOOST_MIN, SGP_CUT, boostFor, cashValueOf, decOf, groupDec, groupsOf, legsDec } from '../../../packages/platform/src/sportsPricing.js';
import { LEAGUES, SPORTS, SimFeed, settlePick, type FeedBoost, type FeedDetail, type FeedFixture, type FeedFuture, type FeedHistory, type FeedMarket, type FeedOutcome, type FeedPlayer } from '../../../packages/platform/src/sportsSim.js';

/** a server without the sportsbook (an older local preview): the same simulation runs here in the page */
let local: SimFeed | null = null;
/** preview only: ?sbshift=10 runs the simulated games 10 hours ahead (to see tonight's games live) */
const SHIFT = (() => {
  try {
    const q = new URLSearchParams(location.search).get('sbshift');
    if (q !== null) sessionStorage.setItem('sb.shift', q);
    return (Number(sessionStorage.getItem('sb.shift')) || 0) * 3_600_000;
  } catch {
    return 0;
  }
})();
const simNow = () => Date.now() + SHIFT;
function localBoard(): Board {
  local ??= new SimFeed(simNow, { showcase: true });
  const fixtures = local.fixtures();
  const count = (pred: (f: FeedFixture) => boolean) => ({ games: fixtures.filter((f) => pred(f) && f.status !== 'final').length, live: fixtures.filter((f) => pred(f) && f.status === 'live').length });
  return {
    now: Date.now(),
    source: 'sim',
    sports: SPORTS.map((x) => ({ ...x, ...count((f) => f.sport === x.id) })),
    leagues: LEAGUES.map((l) => ({ id: l.id, sport: l.sport, name: l.name, short: l.short, country: l.country, ...count((f) => f.league === l.id) })),
    fixtures,
    futures: local.futures(),
    boosts: local.boosts(),
  };
}

type Sport = { id: string; name: string; icon: string; games: number; live: number };
type League = { id: string; sport: string; name: string; short: string; country: string; games: number; live: number };
type Board = { now: number; source: 'sim' | 'optic'; warming?: boolean; sports: Sport[]; leagues: League[]; fixtures: FeedFixture[]; futures?: FeedFuture[]; boosts?: FeedBoost[] };

export interface SportsCtx {
  call: <T>(method: string, args?: Record<string, unknown>) => Promise<T>;
  svg: (k: string, cls?: string) => string;
  esc: (v: unknown) => string;
  /** open a sports page (sports, sports/live, sports/football/nfl, sports/event/<id>…) */
  go: (view: string) => void;
  renderNav: () => void;
  signedIn: () => boolean;
  signIn: () => void;
  toast: (msg: string, kind?: 'ok' | 'info' | 'warn', opts?: { title?: string; ms?: number; action?: { label: string; run: () => void } }) => void;
  /** the site's pop-up (the Log out one): a panel and a way to close it */
  modal?: (html: string, opts?: { sheet?: boolean; onClose?: () => void }) => { panel: HTMLElement; close: () => void };
  /** the live site's PIN-gated demo: run on the simulated feed with a play balance, never the server */
  demo?: () => boolean;
  /** leave the demo: back to the Coming soon page */
  exitDemo?: () => void;
  /** the player's wallet currency, and a nudge to re-read the balance after a bet moves money */
  currency?: () => string;
  balanceChanged?: (o?: { hold?: boolean }) => void;
  /** the boost banners' storm (lightning over an element), from the lobby */
  storm?: (el: HTMLElement) => void;
  /** a casino game's name and tile, for Bet Stacks' casino cards */
  gameArt?: (id: string) => { name: string; src?: string; maxWinX?: number; rtp?: number; playing?: number } | undefined;
  /** is a Sports page the one on screen (the page area is shared with the casino) */
  showing?: () => boolean;
  /** the betslip's receipt is gone (closed, cleared or a new pick): rakeback held back for it can fly now */
  releaseRakeback?: () => void;
  /** open the account's My Bets on its Sports filter */
  openBets?: () => void;
  /** the site's confetti, bursting from an element */
  confetti?: (from: HTMLElement) => void;
  /** redraw the page that's showing (after a cash out on My Bets) */
  rerender?: () => void;
  /** the board arrived or changed (the casino Home's sports rows fill in) */
  boardChanged?: () => void;
  /** post a placed bet to the site chat */
  shareBet?: (b: { title: string; odds: string; legs: string[]; stake: string; win: string; mark: string; tail?: string }) => void;
  /** share a real (server) bet: the server builds and keeps the card */
  shareRealBet?: (id: string) => void;
}
let c: SportsCtx;
let board: Board | null = null;
let loading: Promise<void> | null = null;
let view = 'sports';
let root: HTMLElement | null = null;
let timer = 0;
const events = new Map<string, { fixture: FeedFixture; history: FeedHistory[]; detail?: FeedDetail | null; at: number }>();
/** games the server doesn't know */
const missing = new Set<string>();

// ------------------------------------------------------------------ things kept on this device
const LS = 'smr.sb.';
const keep = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(LS + k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(LS + k, JSON.stringify(v));
    } catch {
      /* private mode */
    }
  },
};
/** what a player hearted for My Sports: leagues (their id), whole sports (sp:<sport>) and single games (ev:<game id>) */
let starred = new Set<string>(keep.get<string[]>('stars', []));
/** sports opened in the side menu */
const openSports = new Set<string>(keep.get<string[]>('open', []));

// ------------------------------------------------------------------ little helpers
/** Live: a dot broadcasting (our own drawing; the play triangle read as a video) */
const LIVE_SVG = '<svg class="ic sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M8.1 8.1a5.5 5.5 0 0 0 0 7.8M15.9 8.1a5.5 5.5 0 0 1 0 7.8M5.2 5.2a9.6 9.6 0 0 0 0 13.6M18.8 5.2a9.6 9.6 0 0 1 0 13.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const BACK = () => `<button type="button" class="sb-back" data-sb-back aria-label="Back">${c.svg('chevl')}</button>`;
/** the breadcrumb's list for one level: every sport, this sport's leagues, or this league's other games (live first) */
function bcMenu(kind: string, fid: string) {
  const f = fixtureNow(fid) ?? fixtures().find((x) => x.id === fid);
  if (!f) return '';
  const all = fixtures().filter((x) => x.status !== 'final');
  const item = (view: string, inner: string, on: boolean) => `<button type="button" role="menuitem" class="bc-mi${on ? ' on' : ''}" data-view="${view}">${inner}</button>`;
  if (kind === 'sport') {
    const sports = [...new Set(all.map((x) => x.sport))];
    return sports.map((sp) => item(`sports/${sp}`, `${c.svg(SPORT_ICON[sp] ?? 'sports')}<span>${c.esc(SPORT_NAME[sp] ?? sp)}</span>`, sp === f.sport)).join('');
  }
  if (kind === 'league') {
    const lgs = (board?.leagues ?? []).filter((l) => l.sport === f.sport && all.some((x) => x.league === l.id));
    return lgs.map((l) => item(`sports/${l.sport}/${l.id}`, `${leagueMark(l)}<span>${c.esc(l.name)}</span><small>${all.filter((x) => x.league === l.id).length}</small>`, l.id === f.league)).join('');
  }
  const games = all.filter((x) => x.league === f.league).sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || a.start - b.start).slice(0, 20);
  return games.map((x) => item(`sports/event/${x.id}`, `<span>${c.esc(title(x, false))}</span><small>${x.status === 'live' ? `<i class="sb-ldot"></i>${c.esc(x.clock ?? 'Live')}` : c.esc(when(x.start))}</small>`, x.id === f.id)).join('');
}
function closeBc() {
  document.querySelector('[data-bc-menu]')?.remove();
  document.querySelectorAll('[data-bc-dd][aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
function openBc(btn: HTMLElement) {
  const was = btn.getAttribute('aria-expanded') === 'true';
  closeBc();
  if (was) return;
  const bar = btn.closest<HTMLElement>('[data-bc-bar]');
  const html = bar ? bcMenu(btn.dataset.bcDd!, bar.dataset.bcFid!) : '';
  if (!html) return;
  const m = document.createElement('div');
  m.className = 'bc-menu';
  m.dataset.bcMenu = '';
  m.setAttribute('role', 'menu');
  m.innerHTML = html;
  document.body.appendChild(m);
  btn.setAttribute('aria-expanded', 'true');
  // under its chevron, kept on screen
  const r = btn.closest('.bc-seg')!.getBoundingClientRect();
  const w = m.offsetWidth;
  m.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left))}px`;
  m.style.top = `${r.bottom + 8}px`;
  m.querySelector<HTMLElement>('.bc-mi.on')?.scrollIntoView({ block: 'nearest' });
}
const UPDOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9.5 12 5.5l4 4M8 14.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** a bin: clears the slip (asks first) */
const TRASH = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6M4.5 6.5h15M6.5 6.5l.8 12.2a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-12.2M10 10.5v6M14 10.5v6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const GEAR_SVG = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 2.9a1.8 1.8 0 0 1 3.4 0l.3 1a1.8 1.8 0 0 0 2.6 1l.9-.5a1.8 1.8 0 0 1 2.4 2.4l-.5.9a1.8 1.8 0 0 0 1 2.6l1 .3a1.8 1.8 0 0 1 0 3.4l-1 .3a1.8 1.8 0 0 0-1 2.6l.5.9a1.8 1.8 0 0 1-2.4 2.4l-.9-.5a1.8 1.8 0 0 0-2.6 1l-.3 1a1.8 1.8 0 0 1-3.4 0l-.3-1a1.8 1.8 0 0 0-2.6-1l-.9.5a1.8 1.8 0 0 1-2.4-2.4l.5-.9a1.8 1.8 0 0 0-1-2.6l-1-.3a1.8 1.8 0 0 1 0-3.4l1-.3a1.8 1.8 0 0 0 1-2.6l-.5-.9a1.8 1.8 0 0 1 2.4-2.4l.9.5a1.8 1.8 0 0 0 2.6-1ZM15.2 12a3.2 3.2 0 1 0-6.4 0 3.2 3.2 0 0 0 6.4 0Z" fill="currentColor" fill-rule="evenodd"/></svg>';
/** the parlay mark: two linked tickets */
/** the parlay mark: two linked diamonds, the front one adds a leg, in the rakeback-boost foil */
let pkN = 0;
const PARLAY_SVG = '<svg class="pk-ic" viewBox="1.5 1.5 29 29" fill="none" aria-hidden="true"><defs><linearGradient id="sbpk" x1="0" y1="0" x2="1" y2="1" spreadMethod="reflect"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#ffb8e6"/><stop offset=".5" stop-color="#b9a4ff"/><stop offset=".75" stop-color="#9fe2ff"/><stop offset="1" stop-color="#ffffff"/><animateTransform attributeName="gradientTransform" type="translate" values="0 0;.6 .6;0 0" dur="3s" repeatCount="indefinite"/></linearGradient></defs><g stroke="url(#sbpk)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 9.5 12.7 9.2A2.4 2.4 0 0 0 9.3 9.2L4.2 14.3A2.4 2.4 0 0 0 4.2 17.7L9.3 22.8A2.4 2.4 0 0 0 12.7 22.8L13 22.5"/><path d="M19.3 9.2A2.4 2.4 0 0 1 22.7 9.2L27.8 14.3A2.4 2.4 0 0 1 27.8 17.7L22.7 22.8A2.4 2.4 0 0 1 19.3 22.8L14.2 17.7A2.4 2.4 0 0 1 14.2 14.3Z"/><path d="M21 12.75v6.5M17.75 16h6.5"/></g></svg>';
/** the parlay mark with its own gradient id (see parlayIcon) */
const pkSvg = () => PARLAY_SVG.replace(/sbpk/g, `sbpk${++pkN}`);
/** Sports Home: a dashboard (the site's Home keeps the house) */
const DASH_SVG = '<svg class="ic sol" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="10" rx="2.2" fill="currentColor"/><rect x="13" y="3" width="8" height="6" rx="2.2" fill="currentColor"/><rect x="13" y="11" width="8" height="10" rx="2.2" fill="currentColor"/><rect x="3" y="15" width="8" height="6" rx="2.2" fill="currentColor"/></svg>';
const icon = (k: string, cls?: string) => (k === 'live' ? LIVE_SVG : k === 'dash' ? DASH_SVG : c.svg(k, cls));
const SPORT_ICON: Record<string, string> = { football: 'football', basketball: 'sports', hockey: 'hockey', soccer: 'soccer', baseball: 'baseball', mma: 'mma', cricket: 'cricket', esports: 'esports' };
const SPORT_NAME: Record<string, string> = { football: 'Football', basketball: 'Basketball', hockey: 'Ice Hockey', soccer: 'Soccer', baseball: 'Baseball', mma: 'MMA', cricket: 'Cricket', esports: 'Esports' };
const usStyle = (f: FeedFixture) => f.sport !== 'soccer';
/** how prices read: American (+150), decimal (2.50) or the chance it implies (40%); the player picks, kept on this device */
type OddsFmt = 'american' | 'decimal' | 'percent';
let oddsFmt: OddsFmt = (() => {
  try {
    const v = JSON.parse(localStorage.getItem('smr.sb.fmt') ?? '"american"');
    return v === 'decimal' || v === 'percent' ? v : 'american';
  } catch {
    return 'american';
  }
})();
const american = (p: number) => (p > 0 ? `+${p}` : String(p));
const fmtDec = (d: number, am: () => string) => (oddsFmt === 'decimal' ? d.toFixed(2) : oddsFmt === 'percent' ? `${Math.max(1, Math.min(99, Math.round(100 / d)))}%` : am());
const odds = (p: number) => fmtDec(p > 0 ? 1 + p / 100 : 1 + 100 / -p, () => american(p));
/** the switch: three small options */
function oddsSwitch() {
  const o = (k: OddsFmt, label: string, hint: string) => `<button type="button" class="${oddsFmt === k ? 'on' : ''}" data-sb-fmt="${k}" title="${hint}">${label}</button>`;
  return `<div class="sb-fmt" role="group" aria-label="Odds format">${o('american', 'American', 'American odds, like +150')}${o('decimal', 'Decimal', 'Decimal odds, like 2.50')}${o('percent', '%', 'Chance to win, like 40%')}</div>`;
}
const pctOf = (x: number) => (x > 0 && x < 0.005 ? '<1%' : x < 1 && x > 0.995 ? '>99%' : `${Math.round(x * 100)}%`);
const lineText = (mid: string, o: FeedOutcome) => {
  if (o.line === undefined) return '';
  if (mid === 'total') return `${o.id.endsWith(':o') ? 'O' : 'U'} ${o.line}`;
  return o.line > 0 ? `+${o.line}` : String(o.line);
};
const dayKey = (t: number) => new Date(t).toDateString();
function when(t: number) {
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (dayKey(t) === now.toDateString()) return `Today ${time}`;
  if (dayKey(t) === new Date(now.getTime() + 86_400_000).toDateString()) return `Tomorrow ${time}`;
  if (t - now.getTime() < 6 * 86_400_000) return `${d.toLocaleDateString([], { weekday: 'short' })} ${time}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}
function dayTitle(t: number) {
  const now = new Date();
  if (dayKey(t) === now.toDateString()) return 'Today';
  if (dayKey(t) === new Date(now.getTime() + 86_400_000).toDateString()) return 'Tomorrow';
  return new Date(t).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}
const lightInk = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};
/** a team badge: the live feed's logo when there is one, otherwise the team's colour and its letters */
function badge(t: FeedFixture['home'], size = '') {
  if (t.logo) return `<img class="sb-bd sb-bdi ${size}" src="${c.esc(t.logo)}" alt="" loading="lazy" data-abbr="${c.esc(t.abbr)}" data-tc="${c.esc(t.color)}">`;
  return `<span class="sb-bd ${size}" style="--tc:${c.esc(t.color)}" data-ink="${lightInk(t.color) ? 'd' : 'l'}" aria-hidden="true">${c.esc(t.abbr)}</span>`;
}
/** a player in an outright: a plain shirt in his team's colour with his number (our own shape, never a team's kit) */
function shirt(o: FeedFuture['outcomes'][number], size = '') {
  const col = o.team.color || '#3a3f4a';
  const num = o.player?.num ?? '';
  const ink = lightInk(col) ? '#14161a' : '#fff';
  return `<span class="sb-shirt ${size}" style="--tc:${c.esc(col)}" aria-hidden="true"><svg viewBox="0 0 32 32"><path class="b" d="M11 3.5 6.2 5.6 2 11.2l4.6 3.6 1.9-1.9V28.5h15V12.9l1.9 1.9 4.6-3.6-4.2-5.6L21 3.5c-.6 2.2-2.6 3.6-5 3.6s-4.4-1.4-5-3.6Z"/><path class="n" d="M11 3.5c.6 2.2 2.6 3.6 5 3.6s4.4-1.4 5-3.6"/>${num ? `<text x="16" y="21.6" fill="${ink}" font-size="${num.length > 1 ? 9.5 : 11}">${c.esc(num)}</text>` : ''}</svg></span>`;
}
/** an outright row's mark: a player's shirt, or a team's badge */
const futMark = (o: FeedFuture['outcomes'][number], size = '') => (o.player ? shirt(o, size) : o.pair ? `<span class="sb-rb sb-fpair">${badge(o.team, size)}${badge(o.pair, size)}</span>` : o.plain ? foilMark(o.label, size) : badge(o.team, size));
/** a pick that isn't a team (a division, a conference…): grey with foil initials ("NFC West" → NW) */
function foilMark(name: string, size = '') {
  const w = name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
  const ini = (w.length > 1 ? w.slice(0, 3).map((x) => x[0]).join('') : (w[0] ?? '?').slice(0, 3)).toUpperCase();
  return `<span class="sb-bd sb-bdfoil ${size}" aria-hidden="true"><b style="${foilAt(7)}">${c.esc(ini)}</b></span>`;
}
/** the name an outright row shows: the player (his team underneath on the full list), or the team */
const futName = (o: FeedFuture['outcomes'][number]) => (o.player ? o.label : o.pair ? `${o.team.short} over ${o.pair.short}` : o.team.name);
const futNoun = (fu: FeedFuture) => (fu.outcomes.some((o) => o.player) ? 'players' : fu.outcomes.some((o) => o.pair || o.plain) ? 'picks' : 'teams');
const leagueOf = (id: string) => board?.leagues.find((l) => l.id === id);
const sportOf = (id: string) => board?.sports.find((s) => s.id === id);
const fixtures = () => board?.fixtures ?? [];
const futuresOf = (sport?: string, league?: string) => (board?.futures ?? []).filter((f) => (!sport || f.sport === sport) && (!league || f.league === league));
const futureById = (id: string) => (board?.futures ?? []).find((f) => f.id === id);
const open = (f: FeedFixture) => f.status !== 'final';

// ------------------------------------------------------------------ the betslip
export type Pick = { key: string; fid: string; mid: string; side: string; line?: number; price: number; was?: number; label: string; market: string; match: string; sport: string; start: number; suspended?: boolean; /** the book won't take it any more: why (the slip marks it to remove) */ gone?: 'gone' | 'final' | 'offer' | 'paused'; /** a Bet Stacks boost: the offer that holds the boosted price, and the price it boosted */ offer?: string; boostWas?: number };
/** betslip settings, kept on this device: how price changes are taken, and the quick stake amounts */
type OddsMode = 'never' | 'higher' | 'any';
let sbSet = keep.get<{ odds: OddsMode; quick: number[] }>('set', { odds: 'higher', quick: [5, 10, 25, 50] });
const saveSet = () => keep.set('set', sbSet);
let slip: Pick[] = keep.get<Pick[]>('slip', []);
/** the bets just placed: the slip shows their ticket until it's closed or a new pick goes in */
let receipt: { bets: Bet[]; reuse: Pick[] } | null = null;
function clearReceipt() {
  receipt = null;
  c.releaseRakeback?.();
}
let stakes: Record<string, string> = {};
const pickKey = (fid: string, oid: string) => `${fid}|${oid}`;
export const slipCountBadge = () => `<em class="bs-n" data-bs-n${slip.length ? '' : ' hidden'}>${slip.length}</em>`;
const inSlip = (k: string) => slip.some((p) => p.key === k);
function saveSlip() {
  keep.set('slip', slip);
  document.querySelectorAll<HTMLElement>('[data-bs-n]').forEach((n) => {
    n.textContent = String(slip.length);
    n.hidden = !slip.length;
  });
  document.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => b.classList.toggle('on', inSlip(b.dataset.pick!)));
  // a parlay's Add button (Sports, or the casino Home) shows whether its legs are in the slip
  document.querySelectorAll<HTMLElement>('[data-sb-parlay]').forEach((b) => {
    const keys = b.dataset.sbParlay!.split(',');
    const all = keys.every(inSlip);
    if (all === b.classList.contains('on')) return;
    b.classList.toggle('on', all);
    b.innerHTML = all ? `${c.svg('check')}Added` : `Add ${keys.length} legs`;
  });
  syncBar();
}
/** a market by id: the board's main ones or the game page's extras */
function marketOf(fid: string, mid: string): FeedMarket | undefined {
  const f = events.get(fid)?.fixture ?? fixtures().find((x) => x.id === fid);
  return f?.markets.find((x) => x.id === mid) ?? events.get(fid)?.detail?.groups.flatMap((g) => g.markets).find((x) => x.id === mid);
}
function togglePick(f: FeedFixture, m: FeedMarket, o: FeedOutcome) {
  const key = pickKey(f.id, o.id);
  if (inSlip(key)) slip = slip.filter((p) => p.key !== key);
  else {
    if (m.suspended) return c.toast('That market is paused for a moment. Try again in a few seconds', 'info');
    // one pick per market per game: a new side replaces the old one
    clearReceipt();
    slip = [...slip.filter((p) => !(p.fid === f.id && p.mid === m.id)), { key, fid: f.id, mid: m.id, side: o.id.split(':')[1]!, line: o.line, price: o.price, label: o.label, market: m.name, match: `${f.away.short} @ ${f.home.short}`.replace(/^(.*) @ (.*)$/, f.sport === 'soccer' ? `${f.home.short} v ${f.away.short}` : '$1 @ $2'), sport: f.sport, start: f.start }];
    freshKey = key;
    bump();
    offSportsOpen();
  }
  saveSlip();
  paintSlip();
}
/** a pick made outside Sports (the casino Home): the slip opens, since there's no Sports page around it to show it */
function offSportsOpen() {
  if (c.showing && !c.showing()) queueMicrotask(openSlip);
}
function toggleFuture(fu: FeedFuture, o: FeedFuture['outcomes'][number]) {
  const key = pickKey(fu.id, o.id);
  if (inSlip(key)) slip = slip.filter((p) => p.key !== key);
  else {
    // one pick per futures market: a new team replaces the old one (only one of them can win)
    const was = slip.find((p) => p.fid === fu.id);
    if (was) c.toast(`Replaced ${was.label} with ${futName(o)}`, 'info');
    slip = [...slip.filter((p) => p.fid !== fu.id), { key, fid: fu.id, mid: 'future', side: o.id.split(':')[1]!, price: o.price, label: futName(o), market: fu.name, match: fu.leagueName, sport: fu.sport, start: 0 }];
    freshKey = key;
    bump();
  }
  saveSlip();
  paintSlip();
}
/** new prices from the feed: a pick that moved keeps its old price to show what changed */
function repriceSlip() {
  let changed = false;
  for (const p of slip) {
    const f = fixtures().find((x) => x.id === p.fid) ?? events.get(p.fid)?.fixture;
    if (!f) continue;
    const m = marketOf(p.fid, p.mid);
    const o = m?.outcomes.find((x) => x.id === `${p.mid}:${p.side}`);
    const susp = !m || m.suspended || f.status === 'final';
    if (susp !== !!p.suspended) {
      p.suspended = susp;
      changed = true;
    }
    if (o && !p.offer && (o.price !== p.price || o.line !== p.line)) {
      const lineMoved = o.line !== p.line;
      p.was = p.was ?? p.price;
      p.price = o.price;
      p.line = o.line;
      // the player's setting: take any change, or only better prices, without asking
      if (!lineMoved && (sbSet.odds === 'any' || (sbSet.odds === 'higher' && dec(p.price) >= dec(p.was)))) delete p.was;
      changed = true;
    }
  }
  if (changed) {
    keep.set('slip', slip);
    paintSlip();
  }
}
const dec = decOf;
const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

let bs: HTMLElement | null = null;
function slipRoot() {
  if (bs) return bs;
  bs = document.createElement('div');
  bs.className = 'bs-root';
  bs.hidden = true;
  bs.innerHTML = `<button type="button" class="bs-back" data-bs-close aria-label="Close betslip"></button>
    <aside class="bs-sheet" role="dialog" aria-modal="true" aria-label="Betslip">
      <div class="bs-grip" data-bs-grip aria-hidden="true"><span></span></div>
      <header class="bs-h2"><span class="bs-tt" data-bs-title></span><button type="button" class="bs-ib bs-trash" data-bs-clear aria-label="Remove all picks">${TRASH}<span>Remove all?</span></button><button type="button" class="bs-ib" data-bs-close aria-label="Minimise betslip">${c.svg('down')}</button></header>
      <div class="bs-body" data-bs-body></div>
    </aside>`;
  document.body.appendChild(bs);
  bs.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    // a pick on a bet opens its game: the slip steps aside (the page's own handler goes there)
    if (t.closest('li.lk[data-view]') && matchMedia('(max-width: 1100px)').matches) closeSlip();
    if (t.closest('[data-bs-close]')) return closeSlip();
    const ra = t.closest<HTMLElement>('[data-bs-ra]');
    if (ra && receipt) {
      const a = ra.dataset.bsRa;
      if (a === 'bets') {
        clearReceipt();
        closeSlip();
        return c.openBets ? c.openBets() : c.go('sports/my-bets');
      }
      if (a === 'reuse') {
        slip = receipt.reuse;
        clearReceipt();
        saveSlip();
        return paintSlip();
      }
      if (a === 'more') {
        // the Bet Stacks button: the same stack as everywhere else, with its hour between stacks
        clearReceipt();
        closeSlip();
        void openBetStack();
        return;
      }
      if (a === 'share') {
        const b = receipt.bets.reduce((x, y) => (y.legs.length > x.legs.length ? y : x));
        const ln = (l: Pick) => (l.line === undefined ? '' : /total|^at|tt|h1t/.test(l.mid) ? ` ${l.line}` : ` ${l.line > 0 ? '+' : ''}${l.line}`);
        // a real bet: shared through the server, so the whole room sees it and it stays
        if (c.shareRealBet && b.id.startsWith('sb_')) {
          closeSlip();
          c.shareRealBet(b.id);
        } else if (c.shareBet) {
          closeSlip();
          c.shareBet({ title: b.legs.length > 1 ? `${b.legs.length}-leg parlay` : b.legs[0]!.label + ln(b.legs[0]!), odds: asOdds(b.dec), legs: b.legs.map((l) => `${l.label}${ln(l)} · ${l.match}`), stake: usd(b.stake), win: usd(b.stake * b.dec - b.stake), mark: pkSvg(), tail: JSON.stringify(b.legs.map((l) => ({ ...l, was: undefined, suspended: undefined }))) });
        }
        return;
      }
    }
    const x = t.closest<HTMLElement>('[data-bs-x]');
    if (x) {
      slip = slip.filter((p) => p.key !== x.dataset.bsX);
      saveSlip();
      if (!slip.length) return closeSlip();
      return paintSlip();
    }
    const clr = t.closest<HTMLElement>('[data-bs-clear]');
    if (clr && !clr.classList.contains('ask')) {
      // the first tap asks; a second within a few seconds clears
      clr.classList.add('ask');
      clr.setAttribute('aria-label', 'Tap again to remove all picks');
      setTimeout(() => clr.classList.remove('ask'), 3000);
      return;
    }
    if (clr) {
      clr.classList.remove('ask');
      slip = [];
      stakes = {};
      saveSlip();
      return closeSlip();
    }
    if (t.closest('[data-bs-fb]')) return openPrizes();
    if (t.closest('[data-bs-fboff]')) {
      fbPick = null;
      return paintSlip();
    }
    if (t.closest('[data-bs-singles]')) {
      singlesOpen = !singlesOpen;
      t.closest('.bs-sg')?.classList.toggle('open', singlesOpen);
      return;
    }
    if (t.closest('[data-bs-accept]')) {
      for (const p of slip) delete p.was;
      keep.set('slip', slip);
      return paintSlip();
    }
    const mxb = t.closest<HTMLElement>('[data-bs-max]');
    if (mxb) {
      e.preventDefault();
      const key = mxb.dataset.bsMax!, v = String(Math.max(0, Number(mxb.dataset.max)));
      stakes[key] = v;
      const inp = bs!.querySelector<HTMLInputElement>(`[data-bs-stake="${CSS.escape(key)}"]`);
      if (inp) inp.value = v;
      return paintTotals();
    }
    const q = t.closest<HTMLElement>('[data-bs-quick]');
    if (q) {
      stakes[q.dataset.for!] = q.dataset.bsQuick!;
      const inp = bs!.querySelector<HTMLInputElement>(`[data-bs-stake="${CSS.escape(q.dataset.for!)}"]`);
      if (inp) inp.value = q.dataset.bsQuick!;
      return paintTotals();
    }
    if (t.closest('[data-bs-place]')) {
      if (!signedInSb()) return c.signIn();
      // free bets and boosts go live with Sports Packs; until then the slip shows them but won't place one
      if (fbPick) return c.toast('Free bets and boosts go live with Sports Packs. Take it off to place a normal bet', 'info', { title: 'Coming soon' });
      if (c.demo?.()) {
        const btn = t.closest<HTMLElement>('[data-bs-place]')!;
        void (async () => {
          if (realOk !== true) await checkReal(); // ask again: the account may have been marked as a test account since
          if (!realMode()) return c.toast('Real-money sports bets open soon. Your picks stay in your slip', 'info', { title: 'Betting opens soon' });
          await placeReal(btn);
        })();
        return;
      }
      if (!preview()) return c.toast('Placing bets arrives in the next sports update. Your picks are saved', 'info');
      const placed = placeSlip();
      if (placed) {
        receipt = { bets: placed, reuse: slip.map((p) => ({ ...p })) };
        slip = [];
        stakes = {};
        saveSlip();
        paintSlip();
      }
      return;
    }
    const ev = t.closest<HTMLElement>('[data-bs-ev]');
    if (ev) {
      closeSlip();
      c.go(`sports/event/${ev.dataset.bsEv}`);
    }
  });
  bs.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.matches('[data-bs-stake]')) return;
    stakes[t.dataset.bsStake!] = t.value.replace(/[^\d.]/g, '');
    paintTotals();
  });
  const sheet = bs.querySelector<HTMLElement>('.bs-sheet')!;
  const grip = bs.querySelector<HTMLElement>('[data-bs-grip]')!;
  let y0 = 0, dy = 0;
  grip.addEventListener('touchstart', (e) => {
    y0 = e.touches[0]!.clientY;
    dy = 0;
    sheet.style.transition = 'none';
  }, { passive: true });
  grip.addEventListener('touchmove', (e) => {
    dy = Math.max(0, e.touches[0]!.clientY - y0);
    sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  grip.addEventListener('touchend', () => {
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (dy > 90) closeSlip();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && bs && !bs.hidden) closeSlip();
  });
  return bs;
}
export function openSlip() {
  const r = slipRoot();
  r.hidden = false;
  paintSlip();
  document.body.classList.add('bs-open');
  requestAnimationFrame(() => r.classList.add('in'));
}
export function closeSlip() {
  if (!bs) return;
  if (receipt) setTimeout(clearReceipt, 300);
  else c.releaseRakeback?.();
  bs.classList.remove('in');
  document.body.classList.remove('bs-open');
  setTimeout(() => bs && !bs.classList.contains('in') && (bs.hidden = true), 260);
}
/** a parlay needs two or more picks from different games */
/** why these picks can't share one parlay, in plain words */
function clashNote() {
  const by = new Map<string, Pick[]>();
  for (const p of slip) by.set(p.fid, [...(by.get(p.fid) ?? []), p]);
  const g = [...by.values()].find((x) => x.length > 1);
  if (!g) return 'These picks go as singles.';
  const names = g.map((p) => p.label);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  if (futureById(g[0]!.fid)) return `${list} are both in ${g[0]!.market}. Only one of them can win, so they can't go in the same parlay. Each goes as a single bet.`;
  return `${list} can't go in one parlay. Each goes as a single bet.`;
}
/** Parlay Boost: three or more legs at -200 or longer lift the winnings, up to half as much again at twelve */
const boostLegs = () => slip.filter((p) => p.price >= BOOST_MIN).length;
/** the slip's same game parlays as OpticOdds prices them (asked of the server, which prices the bet the same way) */
let sgpF: Record<string, { n: number; f: number }> = {};
let sgpFor = '';
let sgpTimer = 0;
function askSgp() {
  if (!c.demo?.()) return;
  const groups = groupsOf(slip).filter((g) => g.length > 1);
  const key = groups.map((g) => g.map((p) => p.key).sort().join(',')).join('|');
  if (key === sgpFor) return;
  sgpFor = key;
  clearTimeout(sgpTimer);
  if (!groups.length) return void (sgpF = {});
  sgpTimer = window.setTimeout(() => {
    void c
      .call<{ sgp: Record<string, { n: number; f: number }> }>('sportsSgp', { legs: groups.flat().map((p) => ({ fid: p.fid, mid: p.mid, side: p.side })) })
      .then((r) => {
        if (sgpFor !== key) return;
        sgpF = r.sgp ?? {};
        paintSlip();
      })
      .catch(() => undefined);
  }, 350);
}
const rawParlay = () => legsDec(slip, sgpF);
function parlayDec() {
  const d = rawParlay();
  return parlayOk() ? 1 + (d - 1) * boostFor(boostLegs()) : d;
}
function boostMeter() {
  if (!slip.length || (slip.length > 1 && !parlayOk())) return '';
  const n = boostLegs(), b = boostFor(n);
  const next = BOOST_AT.find(([k]) => k > n);
  const head = b > 1
    ? `<b>×${b.toFixed(2)}</b> on your winnings${next ? `<small>${next[0] - n} more for ×${next[1].toFixed(2)}</small>` : '<small>Top boost</small>'}`
    : `<span><b>${3 - n}</b> more leg${3 - n === 1 ? '' : 's'} to <b>×1.05</b></span>`;
  const segs = Array.from({ length: 12 }, (_, i) => `<i class="${i < n ? 'on' : ''}${i + 1 === n ? ' last' : ''}"></i>`).join('');
  const marks = [[3, 1.05], [5, 1.15], [7, 1.25], [12, 1.5]].map(([k, v]) => `<em style="--at:${k}"${n >= k! ? ' class="hit"' : ''}>×${v!.toFixed(2)}</em>`).join('');
  return `<div class="bs-boost${b > 1 ? ' live' : ''}"><div class="bs-bh"><span class="bs-bt">${pkSvg()}Parlay Boost</span><span class="bs-bv">${head}</span></div><div class="bs-bm">${segs}</div><div class="bs-bk">${marks}</div>${slip.length - n > 0 ? `<p class="bs-bnote">Legs shorter than ${BOOST_MIN} don't count toward the boost</p>` : ''}</div>`;
}
/** a parlay needs two or more picks; picks from one game make a same game parlay inside it. Only futures can't share:
 * two teams to win the same league can't both win */
const parlayOk = () => slip.length >= 2 && !groupsOf(slip).some((g) => g.length > 1 && (!!futureById(g[0]!.fid) || g[0]!.mid === 'boost'));
const stakeOf = (k: string) => Math.max(0, Number(stakes[k] ?? '') || 0);
const asOdds = (d: number) => fmtDec(d, () => american(d >= 2 ? Math.round(((d - 1) * 100) / 5) * 5 : -Math.round(100 / (d - 1) / 5) * 5));
/** a price in the player's odds format (shared bets in chat) */
export const oddsText = (d: number) => asOdds(d);
let singlesOpen = false;
// ------------------------------------------------------------------ free bets and boosts (from Sports Packs)
/** a prize won from a sports pack, waiting to be used */
interface MyPrize { id: string; kind: 'freebet' | 'parlay' | 'odds'; amount: number; scope: string; sport?: string; league?: string; cap?: number; tier: number; art: string; days: number; sell: number }
/** until the server sells Sports Packs, the preview shows a sample of what a player would hold */
const SAMPLE_PRIZES: MyPrize[] = [
  { id: 'p1', kind: 'freebet', amount: 15, scope: 'Any sport', tier: 2, art: 'freebet', days: 6, sell: 6 },
  { id: 'p2', kind: 'parlay', amount: 50, scope: '3+ legs', cap: 50, tier: 3, art: 'parlay', days: 5, sell: 3.2 },
  { id: 'p3', kind: 'freebet', amount: 5, scope: 'Soccer', sport: 'soccer', tier: 3, art: 'soccer', days: 2, sell: 2 },
  { id: 'p4', kind: 'freebet', amount: 10, scope: 'NFL', sport: 'football', league: 'nfl', tier: 3, art: 'nfl', days: 7, sell: 4 },
];
/** the sample prizes and the slip's Free bets & boosts row show on a local preview only, until Sports Packs go on sale */
const packsPreview = () => c.demo?.() === false;
const myPrizes = () => (packsPreview() ? SAMPLE_PRIZES : []);
let fbPick: string | null = null;
const TIER_NAME = ['', 'Legendary', 'Epic', 'Rare', 'Common'];
/** why a prize can't go on this slip ('' when it can) */
function prizeMisfit(x: MyPrize): string {
  if (!slip.length) return 'Add a pick first';
  if (x.kind === 'parlay') return parlayOk() && slip.length >= 3 ? '' : 'Needs a parlay of 3+ legs';
  if (x.kind === 'odds' && slip.length !== 1) return 'One pick only';
  if (x.sport && slip.some((p) => p.sport !== x.sport)) return `${x.scope} picks only`;
  if (x.league && slip.some((p) => (fixtureNow(p.fid)?.league ?? '') !== x.league)) return `${x.scope} picks only`;
  return '';
}
const prizeBig = (x: MyPrize) => (x.kind === 'freebet' ? `$${x.amount}` : `+${x.amount}%`);
const prizeKindName = (x: MyPrize) => (x.kind === 'freebet' ? 'Free bet' : x.kind === 'parlay' ? 'Parlay boost' : 'Odds boost');
/** a prize as a Your prizes row (as in Rewards): its art, what it is, and Use / Sell */
function prizeRowHtml(x: MyPrize) {
  const why = prizeMisfit(x);
  const on = fbPick === x.id;
  const what = x.kind === 'freebet' ? `$${x.amount} free bet` : `+${x.amount}% ${x.kind === 'parlay' ? 'parlay' : 'odds'} boost`;
  const sub = `${x.scope} · ${x.kind === 'freebet' ? 'pays the profit' : `up to $${x.cap} extra`} · ${x.days} day${x.days === 1 ? '' : 's'} left`;
  return `<div class="rw-row rw-prize t${x.tier}${why ? ' fb-off' : ''}">
    <span class="fb-ic">${foilIcon(x.kind)}</span>
    <div class="rw-t"><b>${c.esc(what)}</b><small><i class="rw-tier">${TIER_NAME[x.tier]}</i> ${c.esc(sub)}</small>${why ? `<small class="fb-why">${c.esc(why)}</small>` : ''}</div>
    <div class="rw-pz-acts"><button class="btn-claim" data-fb-use="${c.esc(x.id)}"${why ? ' disabled' : ''}>${on ? 'Using' : 'Use'}</button><button class="rw-sell" data-fb-sell="${c.esc(x.id)}">Sell ${usd(x.sell)}</button></div>
  </div>`;
}
/** Your prizes from Sports Packs, in the site's pop-up: use one on this slip, or sell it back */
function openPrizes() {
  const list = myPrizes();
  const m = c.modal?.(`<div class="lo fbm"><span class="lo-ic fb-lo">${foilIcon('freebet')}</span><h2>Your prizes</h2><p>Free bets and boosts from Sports Packs. Use one on this bet, or sell it back for cash.</p>
    <div class="rw-list rw-prizes fb-list">${list.length ? list.map(prizeRowHtml).join('') : '<p class="fb-none">No prizes yet. Open a Sports Pack to win free bets and boosts.</p>'}</div>
    <div class="lo-btns"><button class="lo-cancel" data-fb-close>Close</button><button class="lo-go" data-view="packs" data-pk-sports data-fb-close>Sports Packs</button></div></div>`, { sheet: true });
  if (!m) return;
  m.panel.classList.add('lo-panel', 'fbm-panel');
  m.panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const use = t.closest<HTMLElement>('[data-fb-use]');
    if (use) {
      fbPick = fbPick === use.dataset.fbUse ? null : use.dataset.fbUse!;
      m.close();
      return paintSlip();
    }
    if (t.closest('[data-fb-sell]')) return c.toast('Selling prizes back opens with Sports Packs', 'info', { title: 'Coming soon' });
    if (t.closest('[data-fb-close]')) m.close();
  });
}
/** the slip's Free bets & boosts: one row that opens Your prizes; with one on, it says which (and takes it off) */
function prizeBar() {
  if (!packsPreview()) return '';
  const list = myPrizes();
  const pick = list.find((x) => x.id === fbPick);
  const ready = list.filter((x) => !prizeMisfit(x)).length;
  return `<div class="bs-fb${pick ? ' using' : ''}">
    <button type="button" class="bs-fbh" data-bs-fb><span class="fb-ic sm">${foilIcon(pick?.kind ?? 'freebet')}</span><b>${pick ? `${prizeBig(pick)} ${prizeKindName(pick).toLowerCase()}` : 'Free bets & boosts'}</b><span class="bs-fbn">${pick ? 'Change' : list.length ? `${ready} ready` : 'None yet'}</span>${c.svg('chev')}</button>
    ${pick ? `<button type="button" class="bs-fbx" data-bs-fboff aria-label="Take it off">${c.svg('close')}</button>` : ''}
  </div>`;
}
/** foil icons for the prizes, in the Rewards boosts' holographic foil: a ticket (free bet), the parlay mark, a bolt */
let foilN = 0;
function foilIcon(kind: MyPrize['kind']) {
  const k = `fbf${++foilN}`;
  const grad = `<defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1" spreadMethod="reflect"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#ffb8e6"/><stop offset=".5" stop-color="#b9a4ff"/><stop offset=".75" stop-color="#9fe2ff"/><stop offset="1" stop-color="#ffffff"/><animateTransform attributeName="gradientTransform" type="translate" values="0 0;.6 .6;0 0" dur="3s" repeatCount="indefinite"/></linearGradient></defs>`;
  if (kind === 'parlay') return pkSvg().replace('class="pk-ic"', 'class="ic fb-foil"');
  // the free bet: a silver ticket like the confirmation ticket (side notches, a perforation, a star) with a light sweeping across
  if (kind === 'freebet') {
    const T = 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.4a2.6 2.6 0 0 0 0 5.2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.4a2.6 2.6 0 0 0 0-5.2V7Z';
    return `<svg class="ic fb-foil fb-tix" viewBox="0 0 24 24" aria-hidden="true"><defs>
      <linearGradient id="${k}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f8fb"/><stop offset=".45" stop-color="#d9dee6"/><stop offset=".7" stop-color="#e9e3f4"/><stop offset="1" stop-color="#c3cad4"/></linearGradient>
      <linearGradient id="${k}w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="${k}c"><path d="${T}"/></clipPath></defs>
      <path d="${T}" fill="url(#${k}s)"/>
      <g clip-path="url(#${k}c)"><rect x="-14" y="0" width="7" height="24" fill="url(#${k}w)" transform="skewX(-18)" opacity=".85"><animate attributeName="x" values="-14;-14;30" keyTimes="0;.55;1" dur="3.2s" repeatCount="indefinite"/></rect></g>
      <path d="M15.5 6.6v10.8" stroke="rgba(18,22,26,.32)" stroke-width="1.1" stroke-dasharray="1.4 1.4" stroke-linecap="round"/>
      <path d="M9.40 8.60L10.31 10.95L12.82 11.09L10.87 12.68L11.52 15.11L9.40 13.75L7.28 15.11L7.93 12.68L5.98 11.09L8.49 10.95Z" fill="rgba(18,22,26,.62)" stroke="rgba(18,22,26,.62)" stroke-width=".5" stroke-linejoin="round"/></svg>`;
  }
  const path = 'M13 2L4 14h7l-1 8 9-12h-7z';
  return `<svg class="ic fb-foil" viewBox="0 0 24 24" aria-hidden="true">${grad}<path d="${path}" fill="url(#${k})" fill-rule="evenodd" stroke="rgba(60,10,40,.45)" stroke-width=".6" stroke-linejoin="round"/></svg>`;
}
const TICKET_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V6Zm6 1v2h2V7h-2Zm0 4v2h2v-2h-2Zm0 4v2h2v-2h-2Z"/></svg>';
/** the pick just added: it slides into the list */
let freshKey = '';
/* The V5 slip in our style: what you've picked as a timeline, the stake and what it pays pinned at the bottom, one
   big Place bet. Two or more picks from different games make a parlay; singles sit behind a disclosure. */
function paintSlip(focus?: string) {
  if (slip.length) loadMyLim();
  askSgp();
  syncBar();
  if (!bs || bs.hidden) return;
  const body = bs.querySelector<HTMLElement>('[data-bs-body]')!;
  const head = bs.querySelector<HTMLElement>('[data-bs-title]')!;
  bs.classList.toggle('is-receipt', !!receipt);
  if (receipt) return paintReceipt(head, body);
  const parlay = parlayOk();
  const pd = parlayDec();
  const sgpOnly = parlay && groupsOf(slip).length === 1;
  head.innerHTML = `<small>${sgpOnly ? 'Same game parlay' : parlay ? 'Your parlay' : slip.length > 1 ? 'Your picks' : 'Your bet'}</small><b>${slip.length === 0 ? 'Pick a price' : parlay ? `${slip.length} legs · ${asOdds(pd)}` : slip.length === 1 ? '1 pick' : `${slip.length} picks`}</b>`;
  bs.querySelector<HTMLElement>('[data-bs-clear]')!.hidden = !slip.length;
  if (!slip.length) {
    body.innerHTML = `<div class="bs-empty2"><span class="bs-mark">${pkSvg()}</span><b>No picks yet</b><span>Tap any price to add it. Two or more games make a parlay, and every leg multiplies the payout.</span></div>`;
    return;
  }
  const moved = slip.filter((p) => p.was !== undefined && p.was !== p.price).length;
  const legOf = (p: Pick) => {
      const f = fixtures().find((x) => x.id === p.fid) ?? events.get(p.fid)?.fixture;
      const live = f?.status === 'live' ? `<em class="bs-lv">${c.esc(f.clock ?? 'Live')} ${f.score ? `${f.score.home}-${f.score.away}` : ''}</em> · ` : '';
      const ln = p.line === undefined ? '' : p.mid === 'total' ? ` ${p.line}` : ` ${p.line > 0 ? '+' : ''}${p.line}`;
      const drift = p.was !== undefined && p.was !== p.price;
      const GONE: Record<string, string> = { gone: p.start ? 'Game no longer available' : 'Market closed', final: 'Game finished', offer: 'Price no longer offered', paused: 'Paused: try again shortly' };
      return `<li class="bs-l${p.key === freshKey ? ' new' : ''}${p.suspended ? ' off' : ''}${p.gone && p.gone !== 'paused' ? ' gone' : ''}"><span class="bs-dot" aria-hidden="true">${c.svg('check')}</span>
        <button type="button" class="bs-lb" data-bs-ev="${c.esc(p.fid)}"><b>${c.esc(p.label)}${c.esc(ln)}</b><span>${live}${c.esc(p.market)} · ${c.esc(p.match)}</span>${p.gone ? `<span class="bs-warn${p.gone !== 'paused' ? ' bad' : ''}">${c.esc(GONE[p.gone]!)}</span>` : p.suspended ? '<span class="bs-warn">Paused while the price updates</span>' : ''}</button>
        ${p.offer ? `<span class="bs-lo boosted"><b class="bs-foil">${odds(p.price)}</b><small><s>${odds(p.boostWas ?? p.price)}</s> Boosted</small></span>` : `<span class="bs-lo${drift ? ' drift' : ''}"><b>${odds(p.price)}</b><small>${drift ? `<s>${odds(p.was!)}</s>` : `${dec(p.price).toFixed(2)}x`}</small></span>`}
        <button type="button" class="bs-x" data-bs-x="${c.esc(p.key)}" aria-label="Remove ${c.esc(p.label)}">${c.svg('close')}</button></li>`;
  };
  const sgpOn = !groupsOf(slip).some((g) => g.length > 1 && (!!futureById(g[0]!.fid) || g[0]!.mid === 'boost'));
  const legs = groupsOf(slip)
    .map((g) => (g.length > 1 && sgpOn
      ? `<li class="bs-sgp"><div class="bs-sgph"><span class="bs-sgpt" style="${foilAt(12)}">SGP</span><b>${c.esc(g[0]!.match)}</b><em>${asOdds(groupDec(g, sgpF))}</em></div><ol>${g.map(legOf).join('')}</ol></li>`
      : g.map(legOf).join('')))
    .join('');
  freshKey = '';
  const hint = slip.length === 1 ? `<div class="bs-hint2"><span class="bs-mark sm">${pkSvg()}</span><span>Add a pick from another game to make a parlay</span></div>` : !parlay ? `<div class="bs-hint2"><span>${c.esc(clashNote())}</span></div>` : '';
  const singles = slip.length > 1
    ? `<div class="bs-sg${singlesOpen || !parlay ? ' open' : ''}"><button type="button" class="bs-sgh" data-bs-singles aria-expanded="${singlesOpen || !parlay}"><b>Singles</b><span data-bs-sgsum>${slip.length} bets</span>${parlay ? c.svg('down') : ''}</button><div class="bs-sgb">${slip
        .map((p) => `<div class="bs-sgr"><span><b>${c.esc(p.label)}</b><small>${odds(p.price)}</small></span><label class="bs-mini-stk"><span>$</span><input inputmode="decimal" placeholder="0.00" data-bs-stake="${c.esc(p.key)}" value="${c.esc(stakes[p.key] ?? '')}"></label></div>`)
        .join('')}</div></div>`
    : '';
  const stakeBox = (key: string, d: number, note: string) => `<div class="bs-sbx" data-bs-box="${c.esc(key)}">
      <label class="bs-sin${stakeOf(key) ? '' : ' idle'}"><span class="bs-cur">$</span><input inputmode="decimal" placeholder="0.00" aria-label="Stake" data-bs-stake="${c.esc(key)}" value="${c.esc(stakes[key] ?? '')}"><span class="bs-sl">${stakeOf(key) ? 'Stake' : 'Enter stake'}</span>${myLim && realMode() && !myLim.blocked && Number.isFinite(maxFor(d)) ? `<button type="button" class="bs-maxb" data-bs-max="${c.esc(key)}" data-max="${maxFor(d)}" title="The most you can stake on this bet: ${usd(maxFor(d))}">Max $${shortNum(maxFor(d))}</button>` : ''}</label>
      <div class="bs-qr">${sbSet.quick.map((v) => `<button type="button" class="${stakeOf(key) === v ? 'on' : ''}" data-bs-quick="${v}" data-for="${c.esc(key)}">$${v}</button>`).join('')}<span class="bs-tw" title="${c.esc(note)}"><small>To win</small><b data-bs-win="${c.esc(key)}">${usd(stakeOf(key) * (d - 1))}</b></span></div></div>`;
  let dock = '';
  if (parlay) dock = `<div class="bs-dk"><div class="bs-dl"><span class="bs-mark sm">${pkSvg()}</span><b>${groupsOf(slip).length === 1 ? `${slip.length}-leg same game parlay` : `${slip.length}-leg parlay`}</b><span>· ${pd.toFixed(2)}x · ${Math.max(1, Math.round(100 / pd))}% chance</span><em>${asOdds(pd)}</em></div>${stakeBox('parlay', pd, `If all ${slip.length} legs win`)}</div>`;
  else if (slip.length === 1) {
    const p = slip[0]!;
    dock = `<div class="bs-dk"><div class="bs-dl"><b>Single</b><span>· ${dec(p.price).toFixed(2)}x · ${Math.max(1, Math.round(100 / dec(p.price)))}% chance</span><em>${odds(p.price)}</em></div>${stakeBox(p.key, dec(p.price), 'If it wins')}</div>`;
  }
  if (fbPick && prizeMisfit(myPrizes().find((x) => x.id === fbPick) ?? ({} as MyPrize))) fbPick = null;
  body.innerHTML = `<div class="bs-scroll"><ol class="bs-legs2">${legs}</ol>${boostMeter()}${hint}${singles}</div>
    <div class="bs-dock">${prizeBar()}${dock}<div class="bs-fbs" data-bs-fbs hidden></div>
      ${moved ? `<div class="bs-alert">${c.svg('info')}<span>Odds changed on ${moved} pick${moved > 1 ? 's' : ''}</span></div>` : ''}
      <button type="button" class="bs-place" data-bs-${moved ? 'accept' : 'place'}><span data-bs-plabel>${moved ? 'Accept new odds' : signedInSb() ? 'Place bet' : 'Sign in to bet'}</span><small data-bs-psub></small></button>
    </div>`;
  paintTotals();
  if (focus) body.querySelector<HTMLInputElement>(`[data-bs-stake="${CSS.escape(focus)}"]`)?.focus();
}
function paintTotals() {
  if (!bs) return;
  let stake = 0, pay = 0;
  const parlay = parlayOk();
  if (parlay) {
    const d = parlayDec();
    stake += stakeOf('parlay');
    pay += stakeOf('parlay') * d;
  }
  let singles = 0;
  for (const p of slip) {
    if (p.suspended) continue;
    const s2 = stakeOf(p.key);
    if (slip.length > 1 || !parlay) {
      singles += s2;
      stake += s2;
      pay += s2 * dec(p.price);
    }
    const w = bs.querySelector<HTMLElement>(`[data-bs-win="${CSS.escape(p.key)}"]`);
    if (w) w.textContent = usd(s2 * (dec(p.price) - 1));
    bs.querySelector(`[data-bs-box="${CSS.escape(p.key)}"] .bs-sin`)?.classList.toggle('idle', !s2);
  }
  const pw = bs.querySelector<HTMLElement>('[data-bs-win="parlay"]');
  if (pw) pw.textContent = usd(stakeOf('parlay') * (parlayDec() - 1));
  bs.querySelector('[data-bs-box="parlay"] .bs-sin')?.classList.toggle('idle', !stakeOf('parlay'));
  bs.querySelectorAll<HTMLElement>('.bs-sin').forEach((l) => {
    const sl = l.querySelector('.bs-sl');
    // over this player's largest stake: the box says so before they try to place it
    const mx = l.querySelector<HTMLElement>('[data-bs-max]');
    const key = l.querySelector<HTMLInputElement>('[data-bs-stake]')?.dataset.bsStake;
    const over = !!(mx && key && stakeOf(key) > Number(mx.dataset.max) + 1e-9);
    l.classList.toggle('over', over);
    if (sl) sl.textContent = over ? `Max ${usd(Number(mx!.dataset.max))}` : l.classList.contains('idle') ? 'Enter stake' : 'Stake';
  });
  bs.querySelectorAll<HTMLButtonElement>('[data-bs-quick]').forEach((b) => b.classList.toggle('on', stakeOf(b.dataset.for!) === Number(b.dataset.bsQuick)));
  const sg = bs.querySelector('[data-bs-sgsum]');
  if (sg) sg.textContent = singles ? `${usd(singles)} staked` : `${slip.length} bets`;
  const sub = bs.querySelector('[data-bs-psub]');
  if (sub) sub.textContent = stake ? `${usd(stake)} · to win ${usd(pay - stake)}` : '';
  const place = bs.querySelector<HTMLButtonElement>('[data-bs-place]');
  if (place) place.disabled = signedInSb() && stake <= 0;
  // a free bet or boost on: what it does to this slip
  const pick = myPrizes().find((x) => x.id === fbPick);
  const fbs = bs.querySelector<HTMLElement>('[data-bs-fbs]');
  // a free bet is the stake: no stake box while it's on
  bs.querySelectorAll<HTMLElement>('.bs-sbx').forEach((x) => (x.hidden = pick?.kind === 'freebet'));
  if (fbs) {
    fbs.hidden = !pick;
    if (pick) {
      const d = parlay ? parlayDec() : slip.length === 1 ? dec(slip[0]!.price) : parlayDec();
      if (pick.kind === 'freebet') {
        // the stake box, locked to the free bet: same box, same To win
        fbs.className = 'bs-fbs fb';
        fbs.innerHTML = `<div class="bs-sin"><span class="bs-cur">$</span><b class="fb-amt">${pick.amount.toFixed(2)}</b><span class="bs-sl">Free bet</span></div>
          <div class="bs-qr"><span class="fb-po">Pays the profit only</span><span class="bs-tw"><small>To win</small><b>${usd(pick.amount * (d - 1))}</b></span></div>`;
        if (place) place.disabled = false;
        const pl = bs.querySelector('[data-bs-plabel]');
        if (pl && signedInSb()) pl.textContent = 'Place free bet';
        if (sub) sub.textContent = '';
      } else {
        // a boost: one quiet line under the stake
        const s2 = parlay ? stakeOf('parlay') : stake;
        const profit = s2 * (d - 1);
        const extra = Math.min(profit * (pick.amount / 100), pick.cap ?? Infinity);
        fbs.className = 'bs-fbs bst';
        fbs.innerHTML = `<span>+${pick.amount}% boost</span>${s2 ? `<b>+${usd(extra)}</b>` : '<small>on your winnings</small>'}`;
      }
    }
  }
}
/** the Selections bar (desktop) and the dock's slip button: how many picks and, for a parlay, its price */
function syncBar() {
  const bar = document.querySelector<HTMLElement>('.bs-bar');
  if (c.showing && !c.showing()) {
    const show = !!slip.length && !!document.querySelector('[data-sb-mix]');
    document.querySelectorAll<HTMLElement>('.bs-bar, .mnav .mp-slip').forEach((x) => (x.hidden = !show));
  }
  if (bar) {
    const parlay = parlayOk();
    const d = parlayDec();
    bar.classList.toggle('empty', !slip.length);
    bar.innerHTML = `<em class="bs-bn">${slip.length}</em><span>${slip.length === 1 ? 'Selection' : 'Selections'}</span>${slip.length ? `<b>${parlay ? asOdds(d) : slip.length === 1 ? odds(slip[0]!.price) : ''}</b>` : ''}`;
  }
}
/** a new pick: the bar takes it with a small pop (the slip stays shut until it's opened) */
function bump() {
  const from = pickFrom;
  pickFrom = null;
  if (from) requestAnimationFrame(() => flyToSlip(from));
  else bumpNow();
}
function bumpNow() {
  for (const el of document.querySelectorAll<HTMLElement>('.bs-bar, .mnav .mp-slip, .bs-l.new')) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }
}
/** the price button a pick was made from, so the pick can be seen flying into the slip */
let pickFrom: { r: DOMRect; text: string } | null = null;
// on screen and drawn (offsetParent can't tell: it's null for anything fixed, like the Selections bar)
const shown = (el: Element | null): el is HTMLElement => {
  if (!el || (el as HTMLElement).hidden) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
};
/** the pick, as a little price chip, arcs from its button into the slip (the new line when the slip is open, the
 *  Betslip button when it isn't) with a short trail behind it; the slip bumps as it lands. Transform and opacity only */
function flyToSlip(from: { r: DOMRect; text: string }) {
  const done = () => bumpNow();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const fresh = document.querySelector('.bs-l.new');
  const to = [fresh, ...document.querySelectorAll('.bs-bar, .mnav .mp-slip, [data-bs-open]')].find(shown);
  if (!to) return done();
  const r1 = to.getBoundingClientRect();
  const x0 = from.r.left + from.r.width / 2, y0 = from.r.top + from.r.height / 2;
  const x1 = fresh && to === fresh ? r1.left + 40 : r1.left + r1.width / 2, y1 = r1.top + r1.height / 2;
  const dx = x1 - x0, dy = y1 - y0;
  if (Math.hypot(dx, dy) < 30) return done();
  // the arc's top: above the higher of the two ends, more for a longer trip
  const lift = Math.min(140, 40 + Math.hypot(dx, dy) * 0.18);
  const mx = dx / 2, my = Math.min(0, dy) - lift;
  const ms = Math.min(720, 420 + Math.hypot(dx, dy) * 0.25);
  const path = (s0: number, s1: number, o0: number, o1: number): Keyframe[] => [
    { transform: `translate(0px, 0px) scale(${s0})`, opacity: o0 },
    { transform: `translate(${mx}px, ${my}px) scale(${(s0 + s1) / 2})`, opacity: o0, offset: 0.45 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s1})`, opacity: o1 },
  ];
  const layer = document.createElement('div');
  layer.className = 'sb-fly';
  layer.style.left = `${x0}px`;
  layer.style.top = `${y0}px`;
  // the trail first, so the chip flies over it
  const dots = [0.5, 0.4, 0.3, 0.22, 0.15].map((o, i) => {
    const d = document.createElement('i');
    d.className = 'sb-fly-dot';
    layer.appendChild(d);
    return d.animate(path(1 - i * 0.12, 0.4, o, 0), { duration: ms, delay: 26 * (i + 1), easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'both' });
  });
  // the chip: the price as a pill that rounds into a small circle on the way, its text fading as it does
  const chip = document.createElement('b');
  chip.className = 'sb-fly-chip';
  const label = document.createElement('span');
  label.textContent = from.text;
  chip.appendChild(label);
  layer.appendChild(chip);
  document.body.appendChild(layer);
  const W = Math.max(28, chip.offsetWidth), H = 28;
  const ease = 'cubic-bezier(.45, 0, .3, 1)';
  const a = chip.animate([
    { transform: 'translate(0px, 0px) scale(1)', width: `${W}px`, offset: 0 },
    { width: `${W}px`, offset: 0.2 },
    { transform: `translate(${mx}px, ${my}px) scale(.85)`, width: `${H}px`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.5)`, width: `${H}px`, offset: 1 },
  ], { duration: ms, easing: ease, fill: 'forwards' });
  label.animate([{ opacity: 1 }, { opacity: 1, offset: 0.15 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }], { duration: ms, easing: 'linear', fill: 'forwards' });
  a.onfinish = () => {
    // it lands as a soft ripple where it touched the slip, and the slip gives a small nod
    const ring = document.createElement('i');
    ring.className = 'sb-fly-ring';
    ring.style.transform = `translate(${dx}px, ${dy}px)`;
    layer.appendChild(ring);
    chip.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    ring.animate([{ transform: `translate(${dx}px, ${dy}px) scale(.4)`, opacity: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(1.6)`, opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' });
    done();
    setTimeout(() => layer.remove(), 460);
  };
  a.oncancel = () => layer.remove();
}
// ------------------------------------------------------------------ the side menu
function menuSport(current: string) {
  const parts = current.split('/');
  if (parts[0] !== 'sports' || !board) return undefined;
  if (SPORT_NAME[parts[1] ?? '']) return parts[1];
  if (parts[1] === 'event') return (events.get(parts.slice(2).join('/'))?.fixture ?? fixtures().find((f) => f.id === parts.slice(2).join('/')))?.sport;
  return undefined;
}
/** the side menu's heading: always the site's own "Sports" (a sport opens in place, not as another level) */
export function navHead(_current: string): { title: string; view: string } | null {
  return null;
}
export function navRows(current: string) {
  // inside a sport (its page, a league, one of its games): the menu becomes that sport's, like Stake's

  const s = board?.sports ?? [];
  const row = (v: string, ic: string, label: string, extra = '') => `<button class="sn-row${current === v ? ' on' : ''}" data-tip="${c.esc(label)}" data-view="${v}">${icon(ic)}<span class="sn-t">${c.esc(label)}</span>${extra}</button>`;
  const list = s.length ? s : Object.keys(SPORT_NAME).map((id) => ({ id, name: SPORT_NAME[id]!, games: 0, live: 0 }));
  // Top Sports: straight to each sport's page; A–Z: every sport, folded away until it's opened
  const TOP = ['football', 'basketball', 'soccer', 'hockey', 'baseball', 'mma'];
  const sportRow = (sp: { id: string; name: string; games: number; live: number }) =>
    `<button class="sn-row${current === `sports/${sp.id}` || current.startsWith(`sports/${sp.id}/`) ? ' on' : ''}" data-tip="${c.esc(sp.name)}" data-view="sports/${sp.id}">${icon(SPORT_ICON[sp.id]!)}<span class="sn-t">${c.esc(sp.name)}</span></button>`;
  const sports = TOP.map((id) => list.find((x) => x.id === id)).filter((x): x is (typeof list)[number] => !!x).map(sportRow).join('');
  const azOpen = openSports.has('az');
  const az = `<button class="sn-row sb-exp${azOpen ? ' open' : ''}" data-sb-exp="az" aria-expanded="${azOpen}" data-tip="A–Z">${icon('stack')}<span class="sn-t">All sports A–Z</span>${c.svg('chev', 'ic sn-chev')}</button>${
    `<div class="sb-fold${azOpen ? ' open' : ''}" data-sb-fold="az"><div class="sn-sub">${[...list].sort((x, y) => x.name.localeCompare(y.name)).map(sportRow).join('')}</div></div>`
  }`;
  return `<div class="sn-label"><span>My Sports</span></div>
    ${row('sports', 'dash', 'Sports Home')}
    ${row('sports/mine', 'heart', 'Favourites')}
    ${row('sports/live', 'live', 'Live Events')}
    ${row('sports/soon', 'clock', 'Starting Soon')}
    ${row('sports/my-bets', 'bets', 'My Bets')}
    <button class="sn-row" data-sb-settings data-tip="Settings">${GEAR_SVG}<span class="sn-t">Settings</span></button>
    <div class="sn-label"><span>Top Sports</span></div>${sports}
    <div class="sn-label"><span>Rewards</span></div>
    <button class="sn-row" data-sb-stack data-tip="Bet Stacks">${betStacksIcon()}<span class="sn-t">Bet Stacks</span></button>
    <button class="sn-row" data-view="packs" data-pk-sports data-tip="Booster Packs">${c.svg('buy')}<span class="sn-t">Booster Packs</span></button>
    <div class="sn-label"><span>A–Z</span></div>${az}`;
}

/** under the open sport's row: Outrights and its leagues, indented */
function sportSub(sport: string, current: string) {
  const lgs = (board?.leagues ?? []).filter((l) => l.sport === sport).sort((a, b) => b.live - a.live || b.games - a.games);
  const futs = futuresOf(sport).length;
  return `<div class="sb-nsub">${futs ? `<button class="sn-row${current === `sports/${sport}` && sportView === 'futures' ? ' on' : ''}" data-sb-v="futures" data-sb-go="sports/${sport}" data-tip="Outrights"><span class="sb-nsi">${c.svg('trophy')}</span><span class="sn-t">Outrights</span></button>` : ''}${lgs.map((l) => `<button class="sn-row${current === `sports/${sport}/${l.id}` ? ' on' : ''}" data-view="sports/${sport}/${l.id}" data-tip="${c.esc(l.name)}">${leagueMark(l)}<span class="sn-t">${c.esc(l.name)}</span></button>`).join('')}</div>`;
}
/** one sport's menu: back to all sports, its live and upcoming games, outrights, then every league with its flag */
function sportMenu(sport: string, current: string) {
  const lgs = (board?.leagues ?? []).filter((l) => l.sport === sport).sort((a, b) => b.live - a.live || b.games - a.games);
  const futs = futuresOf(sport).length;
  const onSport = current === `sports/${sport}`;
  const PLAY_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19ZM10 8.3v7.4l6-3.7Z"/></svg>';
  const TROPHY = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3v2.5A4.5 4.5 0 0 1 16.2 12 5 5 0 0 1 13 14.8V18h3v3H8v-3h3v-3.2A5 5 0 0 1 7.8 12 4.5 4.5 0 0 1 4 7.5V5h3Zm0 4H6v.5a2.5 2.5 0 0 0 1 2Zm10 0v2.5a2.5 2.5 0 0 0 1-2V7Z" fill="currentColor"/></svg>';
  return `<button class="sn-row${onSport && sportView !== 'futures' ? ' on' : ''}" data-sb-v="games" data-sb-go="sports/${sport}" data-tip="Live & Upcoming">${PLAY_IC}<span class="sn-t">Live &amp; Upcoming</span></button>
    ${futs ? `<button class="sn-row${onSport && sportView === 'futures' ? ' on' : ''}" data-sb-v="futures" data-sb-go="sports/${sport}" data-tip="Outrights">${TROPHY}<span class="sn-t">Outrights</span></button>` : ''}
    ${lgs.map((l) => `<button class="sn-row sb-navlg${current === `sports/${sport}/${l.id}` ? ' on' : ''}" data-view="sports/${sport}/${l.id}" data-tip="${c.esc(l.name)}">${leagueMark(l)}<span class="sn-t">${c.esc(l.name)}</span></button>`).join('')}
    <button class="sn-row" data-view="sports/all" data-tip="View all">${DASH_SVG}<span class="sn-t">View all</span></button>`;
}

// ------------------------------------------------------------------ a game on the board
function chip(f: FeedFixture, m: FeedMarket | undefined, o: FeedOutcome | undefined, top = '') {
  if (!m || !o) return '<span class="sb-c off" aria-hidden="true"><b>—</b></span>';
  const k = pickKey(f.id, o.id);
  const t = top || lineText(m.id, o);
  return `<button type="button" class="sb-c${inSlip(k) ? ' on' : ''}${m.suspended ? ' susp' : ''}" data-pick="${c.esc(k)}" aria-label="${c.esc(`${o.label} ${t} ${odds(o.price)}`)}">${t ? `<small>${c.esc(t)}</small>` : ''}<b>${m.suspended ? c.svg('lock') : odds(o.price)}</b></button>`;
}
/** the part of the game it's in, in words: 2nd quarter, 1st half, Halftime… */
function phaseOf(f: FeedFixture) {
  const ck = f.clock ?? '';
  const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
  let m = /^Q(\d)/.exec(ck);
  if (m) return `${ord(+m[1]!)} quarter`;
  m = /^P(\d)/.exec(ck);
  if (m) return `${ord(+m[1]!)} period`;
  m = /^H(\d)/.exec(ck);
  if (m) return `${ord(+m[1]!)} half`;
  if (f.sport === 'soccer') {
    if (ck === 'HT') return 'Half-time';
    const min = parseInt(ck, 10);
    return min <= 45 && !ck.startsWith('45+') ? '1st half' : '2nd half';
  }
  if (/Halftime|Int|End|break/i.test(ck)) return 'Break';
  return '';
}
/** the score in one line, away first for US sports: 0 – 3 */
function scoreLine(f: FeedFixture) {
  if (!f.score) return '';
  const [a, b] = usStyle(f) ? [f.away, f.home] : [f.home, f.away];
  const [x, y] = usStyle(f) ? [f.score.away, f.score.home] : [f.score.home, f.score.away];
  return `<span class="sb-scl"><em>${c.esc(a.abbr)}</em><b>${x}</b><i>–</i><b>${y}</b><em>${c.esc(b.abbr)}</em></span>`;
}
function statusLine(f: FeedFixture) {
  if (f.status === 'live') {
    const ph = phaseOf(f);
    return `<span class="sb-livetag"><i></i>Live</span><span class="sb-live">${c.esc(f.clock ?? '')}</span>${ph ? `<span class="sb-phase">${c.esc(ph)}</span>` : ''}`;
  }
  if (f.status === 'final') return `<span class="sb-fin">${c.esc(f.clock ?? 'Final')}</span>`;
  return `<span>${c.esc(when(f.start))}</span>`;
}
function teamRow(f: FeedFixture, side: 'home' | 'away') {
  const t = f[side];
  const ch = f.sport === 'soccer' ? (side === 'home' ? f.chance[0] : f.chance[2]) : side === 'home' ? f.chance[0] : f.chance[1];
  const lost = f.status === 'final' && f.score && f.score[side] < f.score[side === 'home' ? 'away' : 'home'];
  // name with a thin chance bar under it in the team's colour; the score (live) in its own box at the end
  const bar = f.status === 'final' ? '' : `<span class="sb-cb"><i style="width:${Math.max(2, Math.round((ch ?? 0) * 100))}%;--tc:${c.esc(t.color)}"></i></span><em class="sb-cp">${pctOf(ch ?? 0)}</em>`;
  return `<div class="sb-tm${lost ? ' lost' : ''}">${badge(t)}<span class="sb-tw"><span class="sb-tn"><span class="nm-l">${c.esc(t.name)}</span><span class="nm-s">${c.esc(t.short)}</span></span><span class="sb-cbr">${bar}</span></span>${f.score ? `<b class="sb-sc">${f.score[side]}</b>` : ''}</div>`;
}
/** what a game offers, as small marks: a live stream, same game parlays, Parlay Boost, cash out */
const STREAM_LEAGUES = new Set(['nba', 'nfl', 'nhl', 'epl', 'laliga', 'seriea', 'bundesliga', 'cs2', 'fn']);
const IC_STREAM = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2.5" fill="currentColor"/><path d="M10 8v5l4.5-2.5Z" fill="var(--card, #1b2025)"/><path d="M8 20.5h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const IC_SGP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 7.5 12 12 3 7.5Z" fill="currentColor"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const IC_BOOST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 7.5 12 12 3 7.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m3 12 9 4.5 9-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 13.5V22M8.5 18.5 12 22l3.5-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="rotate(180 12 17.75)"/></svg>';
const IC_CASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9A8.5 8.5 0 1 1 3.6 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M2.5 5.5 4.5 9.4 8.4 7.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.6 9.3c-.4-.8-1.4-1.3-2.6-1.3-1.5 0-2.6.8-2.6 1.9 0 2.6 5.4 1.3 5.4 4 0 1.1-1.2 1.9-2.8 1.9-1.3 0-2.4-.6-2.8-1.4M12 6.5V8m0 8v1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
function featIcons(f: FeedFixture) {
  if (f.status === 'final') return '';
  const marks: string[] = [];
  if (STREAM_LEAGUES.has(f.league)) marks.push(`<i class="fi st" data-tt="${f.status === 'live' ? 'Live stream on now' : 'Live stream when it starts'}">${IC_STREAM}</i>`);
  if (!marks.length) return '';
  return `<span class="sb-fis">${marks.join('')}</span>`;
}
function gameCard(f: FeedFixture, showLeague = true) {
  const mk = (id: string) => f.markets.find((m) => m.id === id);
  const lg = leagueOf(f.league);
  const us = usStyle(f);
  const head = `<header class="sb-g2h">${showLeague && lg ? `<button type="button" class="sb-lg sb-lglink" data-view="sports/${f.sport}/${lg.id}">${lgMark(lg, f.sport)}${c.esc(lg.short)}</button>` : ''}<span class="sb-g2s">${statusLine(f)}</span>${featIcons(f)}<button type="button" class="sb-sgp" data-view="sports/event/${c.esc(f.id)}">More markets${c.svg('chev', 'ic')}</button></header>`;
  const SHORT: Record<string, string> = { 'Puck line': 'Puck line', 'Run line': 'Run line', 'Map handicap': 'Handicap', 'Total runs': 'Total', 'Total maps': 'Maps', 'Fight winner': 'Winner', 'Match winner': 'Winner', Moneyline: 'Moneyline', Spread: 'Spread', Total: 'Total' };
  const canBuy = (m: FeedMarket) => (m.id === 'spread' || m.id === 'total') && f.status !== 'final' && f.sport !== 'esports' && f.sport !== 'mma' && !(f.sport === 'cricket' && m.id === 'spread');
  // phones get the short heading (ML, Total); spread and total headings are one button for their other lines, the whole width of the column
  const TINY: Record<string, string> = { Moneyline: 'ML', 'Total points': 'Total', 'Total goals': 'Goals', 'Total runs': 'Total', 'Puck line': 'Puck', 'Run line': 'Runs', Handicap: 'Hcp', Winner: 'Win' };
  const ch = (m: FeedMarket | undefined, label?: string) => {
    if (!m) return '<span></span>';
    const full = label ?? SHORT[m.name] ?? m.name;
    const txt = `<span class="hd-l">${c.esc(full)}</span><span class="hd-s">${c.esc(TINY[full] ?? full)}</span>`;
    return canBuy(m)
      ? `<button type="button" class="sb-g2c sb-buy2" data-sb-alt="${c.esc(f.id)}|${m.id}" aria-label="More ${c.esc(m.name.toLowerCase())} lines" data-tip="Buy points">${txt}${UPDOWN}</button>`
      : `<span class="sb-g2c">${txt}</span>`;
  };
  const cell = (m: FeedMarket | undefined, o: FeedOutcome | undefined, col: string, extra = '') => `<div class="sb-g2x" data-col="${col}"${extra}>${chip(f, m, o)}</div>`;
  const team = (side: 'home' | 'away') => {
    const t = f[side];
    const lost = f.status === 'final' && f.score && f.score[side] < f.score[side === 'home' ? 'away' : 'home'];
    return `<button type="button" class="sb-g2t${lost ? ' lost' : ''}" data-view="sports/event/${c.esc(f.id)}">${badge(t)}<span class="sb-tn"><span class="nm-l">${c.esc(t.name)}</span><span class="nm-s">${c.esc(t.short)}</span></span>${f.score ? `<b class="sb-sc">${f.score[side]}</b>` : ''}</button>`;
  };
  let grid = '';
  if (!f.markets.length) grid = `<div class="sb-g2g none">${us ? team('away') + team('home') : team('home') + team('away')}</div>`;
  else if (us) {
    const sp = mk('spread'), ml = mk('ml'), to = mk('total');
    grid = `<div class="sb-g2g"><span></span>${ch(sp)}${ch(ml)}${ch(to)}
      ${team('away')}${cell(sp, sp?.outcomes[1], 'spread')}${cell(ml, ml?.outcomes[1], 'ml')}${cell(to, to?.outcomes[0], 'total')}
      ${team('home')}${cell(sp, sp?.outcomes[0], 'spread')}${cell(ml, ml?.outcomes[0], 'ml')}${cell(to, to?.outcomes[1], 'total')}</div>`;
  } else {
    // soccer: each side's win price on its row, the draw between them, goals over and under
    const r = mk('1x2'), to = mk('total');
    grid = `<div class="sb-g2g"><span></span>${ch(r, 'Win')}${ch(r, 'Draw')}${ch(to, 'Goals')}
      ${team('home')}${cell(r, r?.outcomes[0], 'win')}${cell(r, r?.outcomes[1], 'draw', ' style="grid-row: span 2"')}${cell(to, to?.outcomes[0], 'total')}
      ${team('away')}${cell(r, r?.outcomes[2], 'win')}${cell(to, to?.outcomes[1], 'total')}</div>`;
  }
  // who's likely to win, as one split bar under the prices
  const parts = us ? [[f.away, f.chance[1] ?? 0], [f.home, f.chance[0] ?? 0]] as const : [[f.home, f.chance[0] ?? 0], [null, f.chance[1] ?? 0], [f.away, f.chance[2] ?? 0]] as const;
  const cols = lineColors(f);
  const colOf = (t: FeedFixture['home'] | null) => (t === null ? '#5b6672' : t === f.home ? cols[0] : cols.at(-1));
  const foot = f.status === 'final' ? '' : `<footer class="sb-g2f"><div class="sb-g2bar">${parts.map(([t, p]) => `<i style="flex:${Math.max(0.02, p)};background:${colOf(t)}"></i>`).join('')}</div><div class="sb-g2l">${parts.map(([t, p], k) => `<span${k === 1 && parts.length === 3 ? ' class="mid"' : ''}><i style="background:${colOf(t)}"></i>${pctOf(p)} ${c.esc(t ? t.abbr : 'Draw')}</span>`).join('')}</div></footer>`;
  return `<article class="sb-g sb-g2 sb-lit${f.status === 'live' ? ' is-live' : ''}${us ? '' : ' is-3'}" data-sb-fx="${c.esc(f.id)}">${head}${grid}${foot}</article>`;
}


// ------------------------------------------------------------------ trending, boosts, parlays, the rail's tiles
/** a trending game: league and status, the matchup, each side's chance on the chart, its prices underneath */
function trendCard(f: FeedFixture) {
  const ev = events.get(f.id);
  if (!ev) void loadEvent(f.id);
  const x = ev?.fixture ?? f;
  const lg = leagueOf(x.league);
  const win = x.markets.find((m) => m.id === 'ml' || m.id === '1x2');
  const sides: [FeedFixture['home'] | null, number][] = x.sport === 'soccer' ? [[x.home, 0], [null, 1], [x.away, 2]] : [[x.away, 1], [x.home, 0]];
  const legend = sides.map(([t, i]) => `<li>${swatch(x, i, x.chance)}<span>${t ? c.esc(t.name) : 'Draw'}</span><b>${pctOf(x.chance[i] ?? 0)}</b></li>`).join('');
  const prices = win
    ? sides
        .map(([t, i]) => {
          const o = win.outcomes[i];
          if (!o) return '';
          const k = pickKey(x.id, o.id);
          return `<button type="button" class="sb-tp${inSlip(k) ? ' on' : ''}${win.suspended ? ' susp' : ''}" data-pick="${c.esc(k)}"><span>${t ? c.esc(t.abbr) : 'Draw'}</span><b>${win.suspended ? c.svg('lock') : odds(o.price)}</b></button>`;
        })
        .join('')
    : '';
  return `<article class="sb-tc sb-lit${x.status === 'live' ? ' is-live' : ''}" data-sb-feat="${c.esc(x.id)}" data-sb-tc>
    <header>${lg ? `<button type="button" class="sb-tcl sb-lglink" data-view="sports/${x.sport}/${lg.id}">${lgMark(lg, x.sport)}${c.esc(lg.short)}</button>` : `<span class="sb-tcl">${c.svg(SPORT_ICON[x.sport]!)}</span>`}<span class="sb-tst">${statusLine(x)}</span></header>${x.status === 'live' ? `<div class="sb-tlive">${scoreLine(x)}</div>` : ''}
    <h3><button type="button" data-view="sports/event/${c.esc(x.id)}">${c.esc(x.sport === 'soccer' ? `${x.home.name} vs ${x.away.name}` : `${x.away.name} @ ${x.home.name}`)}</button></h3>
    <ul class="sb-tl">${legend}</ul>
    <div class="sb-chart sb-tch" data-sb-chart="${c.esc(x.id)}">${ev ? chartSvg(x, ev.history) : ''}</div>
    <div class="sb-tps n${sides.length}">${prices}</div>
  </article>`;
}
function trendingRow(sport?: string, league?: string) {
  const list = featuredList(sport, league).slice(0, 3);
  if (!list.length) return '';
  return `<section class="sb-shelf"><header class="sb-bh"><span class="sb-bt"><b>Trending</b></span></header><div class="sb-trow">${list.map(trendCard).join('')}</div></section>`;
}
const boostsOf = (sport?: string, league?: string) => (board?.boosts ?? []).filter((b) => (!sport || b.sport === sport) && (!league || b.league === league) && b.start > simNow());
const ROCKET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 3.2c2.7-.7 5.2-.5 6.2-.4.1 1 .3 3.5-.4 6.2-.6 2.2-2 4.3-4.1 6.2l.3 3.2c0 .4-.1.8-.4 1l-2.3 1.8c-.5.4-1.2.1-1.3-.5l-.5-2.6-3.3-3.3-2.6-.5c-.6-.1-.9-.8-.5-1.3l1.8-2.3c.2-.3.6-.5 1-.4l3.2.3c1.9-2.1 4-3.5 6.2-4.1ZM16 9.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2ZM5.3 15.6c.6-.2 1.3 0 1.8.5l.8.8c.5.5.7 1.2.5 1.8-.4 1.3-1.9 2.3-4.6 2.6.3-2.7 1.3-4.2 2.6-4.6Z" fill="currentColor"/></svg>';
/** an odds boost: the pick, the old price struck through and the boosted one */
function boostCard(b: FeedBoost) {
  const k = `${b.id}|${b.oid}`;
  const lg = leagueOf(b.league);
  return `<article class="sb-bst sb-lit"><div class="sb-bmeta"><span class="sb-tag">${ROCKET}Boost</span><small>${c.esc(lg?.short ?? '')} · ${c.esc(when(b.start))}</small></div>
    <b class="sb-btitle">${c.esc(b.pick)}</b><small class="sb-bsub">${c.esc(b.title)}</small>
    <button type="button" class="sb-bbtn${inSlip(k) ? ' on' : ''}" data-pick="${c.esc(k)}"><s>${odds(b.was)}</s>${c.svg('chev', 'ic')}<b>${odds(b.price)}</b></button></article>`;
}
/** ready-made parlays from the board. Each has a kind (what it backs), the sports and leagues it covers and when it
 *  starts, so the Parlays page can filter and sort them: favourites, underdogs, close calls, a league's best,
 *  goals and points, and same game parlays (SGP bundles) priced the way the slip prices them */
type PKind = 'fav' | 'dog' | 'close' | 'total' | 'sgp';
type PLeg = { f: FeedFixture; o: FeedOutcome; mid: string; t?: string };
type Parlay = { id: string; name: string; kind: PKind; sport: string; leagues: string[]; start: number; dec: number; legs: PLeg[] };
const P_KINDS: [PKind | 'all', string][] = [['all', 'All parlays'], ['fav', 'Favourites'], ['dog', 'Underdogs'], ['sgp', 'Same Game'], ['total', 'Goals & points'], ['close', 'Close calls']];
type PSort = 'top' | 'pays' | 'safe' | 'soon';
const P_SORTS: [PSort, string][] = [['top', 'Most popular'], ['pays', 'Biggest payout'], ['safe', 'Shortest odds'], ['soon', 'Starting soonest']];
let parView = keep.get<{ kind: PKind | 'all'; sport: string; league: string; sort: PSort }>('parView', { kind: 'all', sport: 'all', league: 'all', sort: 'top' });
function sgpLegs(f: FeedFixture): { name: string; legs: PLeg[] }[] {
  if (f.status === 'final' || f.sport === 'mma' || f.sport === 'esports') return [];
  const m = (id: string) => f.markets.find((x) => x.id === id && !x.suspended);
  const soc = f.sport === 'soccer';
  const win = soc ? m('1x2') : m('ml'), sp = m('spread'), to = m('total'), bt = m('btts');
  if (!win || !to) return [];
  const fav = soc ? ((f.chance[0] ?? 0) >= (f.chance[2] ?? 0) ? 0 : 2) : (f.chance[0] ?? 0) >= (f.chance[1] ?? 0) ? 0 : 1;
  const dog = soc ? (fav === 0 ? 2 : 0) : 1 - fav;
  const favT = fav === 0 ? f.home : f.away, dogT = dog === 0 ? f.home : f.away;
  const favSp = sp?.outcomes.find((o) => o.id.endsWith(fav === 0 ? ':h' : ':a'));
  const L = (mk: FeedMarket | undefined, o: FeedOutcome | undefined, t: string): PLeg | null => (mk && o ? { f, o, mid: mk.id, t } : null);
  const ideas: { name: string; legs: (PLeg | null)[] }[] = soc
    ? [
        { name: `${favT.short} win, goals`, legs: [L(win, win.outcomes[fav], `${favT.short} to win`), L(to, to.outcomes[0], `Over ${to.outcomes[0]!.line} goals`)] },
        { name: 'Goals at both ends', legs: [L(to, to.outcomes[0], `Over ${to.outcomes[0]!.line} goals`), L(bt, bt?.outcomes[0], 'Both teams score')] },
        { name: `${dogT.short} upset`, legs: [L(win, win.outcomes[dog], `${dogT.short} to win`), L(bt, bt?.outcomes[0], 'Both teams score')] },
      ]
    : [
        { name: `${favT.short} roll`, legs: [L(win, win.outcomes[fav], `${favT.short} win`), L(sp, favSp, `${favT.short} ${favSp && favSp.line! > 0 ? '+' : ''}${favSp?.line}`), L(to, to.outcomes[0], `Over ${to.outcomes[0]!.line}`)] },
        { name: 'Grind it out', legs: [L(win, win.outcomes[fav], `${favT.short} win`), L(to, to.outcomes[1], `Under ${to.outcomes[1]!.line}`)] },
        { name: `${dogT.short} shock`, legs: [L(win, win.outcomes[dog], `${dogT.short} win`), L(to, to.outcomes[0], `Over ${to.outcomes[0]!.line}`)] },
      ];
  return ideas.map((i) => ({ ...i, legs: i.legs.filter((x): x is PLeg => !!x) })).filter((i) => i.legs.length >= 2);
}
function parlaysOf(sport?: string, league?: string): Parlay[] {
  const winOf = (f: FeedFixture) => f.markets.find((m) => m.id === 'ml' || m.id === '1x2');
  // games with a winner price to pick, starting in the next two days
  const fs = fixtures().filter((f) => f.status === 'upcoming' && (!sport || f.sport === sport) && (!league || f.league === league) && f.start - simNow() < 48 * 3_600_000 && (winOf(f)?.outcomes.filter((o) => !o.id.endsWith(':d')).length ?? 0) >= 2);
  const sides = (f: FeedFixture) => [...(winOf(f)?.outcomes ?? [])].filter((o) => !o.id.endsWith(':d'));
  const fav = (f: FeedFixture) => sides(f).sort((a, b) => b.chance - a.chance)[0];
  const dog = (f: FeedFixture) => sides(f).sort((a, b) => a.chance - b.chance)[0];
  const legs = (pick: (f: FeedFixture) => FeedOutcome | undefined, list: FeedFixture[]) => list.map((f) => ({ f, o: pick(f)!, mid: winOf(f)?.id ?? 'ml' })).filter((l) => l.o);
  const out: Parlay[] = [];
  const seen = new Set<string>();
  const add = (id: string, name: string, kind: PKind, ls: PLeg[], sgp = false) => {
    if (ls.length < 2) return;
    const sig = ls.map((l) => pickKey(l.f.id, l.o.id)).sort().join(',');
    if (seen.has(sig)) return;
    seen.add(sig);
    const d = ls.reduce((a, l) => a * dec(l.o.price), 1) * (sgp ? SGP_CUT ** (ls.length - 1) : 1);
    const sp = [...new Set(ls.map((l) => l.f.sport))];
    out.push({ id, name, kind, sport: sp.length === 1 ? sp[0]! : 'mixed', leagues: [...new Set(ls.map((l) => l.f.league))], start: Math.min(...ls.map((l) => l.f.start)), dec: d, legs: ls });
  };
  const byFav = [...fs].sort((a, b) => (fav(b)?.chance ?? 0) - (fav(a)?.chance ?? 0));
  const close = [...fs].sort((a, b) => Math.abs((fav(a)?.chance ?? 1) - 0.5) - Math.abs((fav(b)?.chance ?? 1) - 0.5));
  const dogs = fs.filter((f) => { const o = dog(f); return !!o && o.price >= 120 && o.price <= 260; });
  const longs = fs.filter((f) => { const o = dog(f); return !!o && o.price > 260 && o.price <= 600; });
  // across everything
  add('favs', 'Favourites to win', 'fav', legs(fav, byFav.slice(0, 3)));
  add('banker', 'Banker four', 'fav', legs(fav, byFav.slice(3, 7)));
  add('close', 'Coin-flip trio', 'close', legs(fav, close.slice(0, 3)));
  add('close4', 'Too close to call', 'close', legs(dog, close.slice(3, 7)));
  add('dogs', 'Underdogs bite', 'dog', legs(dog, dogs.slice(0, 3)));
  add('dogs2', 'Upset double', 'dog', legs(dog, dogs.slice(3, 5)));
  add('long', 'Longshot treble', 'dog', legs(dog, longs.slice(0, 3)));
  // each league's best: its favourites, and its underdogs when there are enough
  const lgs = [...new Set(fs.map((f) => f.league))];
  for (const id of lgs) {
    const here = fs.filter((f) => f.league === id);
    if (here.length < 2) continue;
    const name = leagueOf(id)?.short ?? leagueOf(id)?.name ?? id;
    const hf = [...here].sort((a, b) => (fav(b)?.chance ?? 0) - (fav(a)?.chance ?? 0));
    add(`lg-${id}-fav`, `${name} favourites`, 'fav', legs(fav, hf.slice(0, here.length >= 3 ? 3 : 2)));
    const hd = here.filter((f) => { const o = dog(f); return !!o && o.price >= 120 && o.price <= 400; });
    add(`lg-${id}-dog`, `${name} underdogs`, 'dog', legs(dog, hd.slice(0, 3)));
  }
  // goals and points: the overs across one sport's games
  for (const sp of [...new Set(fs.map((f) => f.sport))]) {
    const over = fs.filter((f) => f.sport === sp).map((f) => { const to = f.markets.find((m) => m.id === 'total' && !m.suspended); const o = to?.outcomes.find((x) => x.id.endsWith(':o')); return to && o ? { f, o, mid: to.id, t: `Over ${o.line} · ${f.home.short} v ${f.away.short}` } : null; }).filter((x): x is PLeg & { t: string } => !!x);
    const under = fs.filter((f) => f.sport === sp).map((f) => { const to = f.markets.find((m) => m.id === 'total' && !m.suspended); const o = to?.outcomes.find((x) => x.id.endsWith(':u')); return to && o ? { f, o, mid: to.id, t: `Under ${o.line} · ${f.home.short} v ${f.away.short}` } : null; }).filter((x): x is PLeg & { t: string } => !!x);
    const nm = SPORT_NAME[sp] ?? sp;
    add(`over-${sp}`, sp === 'soccer' ? 'Goals galore' : sp === 'hockey' ? 'Hockey goal fest' : `${nm} points party`, 'total', over.slice(0, 3));
    add(`under-${sp}`, sp === 'soccer' ? 'Tight games' : `${nm}: defence wins`, 'total', under.slice(0, 3));
  }
  // SGP bundles: a same game parlay for each of the next games (the biggest first)
  for (const f of [...fs].sort((a, b) => a.start - b.start).slice(0, 12)) {
    const ideas = sgpLegs(f);
    ideas.slice(0, 2).forEach((i, k) => add(`sgp-${f.id}-${k}`, i.name, 'sgp', i.legs, true));
  }
  return out;
}
const PAR_LEG_ICON = (l: PLeg) => (l.o.id.endsWith(':h') ? badge(l.f.home, 'sm') : l.o.id.endsWith(':a') ? badge(l.f.away, 'sm') : `<i class="sb-par-ic">${c.svg(SPORT_ICON[l.f.sport] ?? 'sports')}</i>`);
function parlayCard(p: Parlay) {
  const allIn = p.legs.every((l) => inSlip(pickKey(l.f.id, l.o.id)));
  const sgp = p.kind === 'sgp';
  const rows = p.legs.map((l) => `<li>${PAR_LEG_ICON(l)}<span><b>${c.esc(l.t ?? l.o.label)}</b><small>${c.esc(sgp ? l.f.markets.find((m) => m.id === l.mid)?.name ?? '' : title(l.f, false))}</small></span><em>${odds(l.o.price)}</em></li>`).join('');
  const tag = sgp ? `<span class="sb-tag"><span class="bs-sgpt" style="${foilAt(12)}">SGP</span>${c.esc(title(p.legs[0]!.f, false))}</span>` : `<span class="sb-tag">${pkSvg()}${p.legs.length}-leg parlay</span>`;
  return `<article class="sb-par2 sb-lit${sgp ? ' sgp' : ''}"><div class="sb-bmeta">${tag}<small>${asOdds(p.dec)}</small></div><b class="sb-btitle">${c.esc(p.name)}</b><ol>${rows}</ol>
    <footer><span class="sb-pays">$10 pays <b>${usd(10 * p.dec)}</b></span><button type="button" class="sb-padd${allIn ? ' on' : ''}" data-sb-parlay="${c.esc(p.legs.map((l) => pickKey(l.f.id, l.o.id)).join(','))}">${allIn ? `${c.svg('check')}Added` : `Add ${p.legs.length} legs`}</button></footer></article>`;
}
/** the Parlays page (all sports, or one sport's tab): the same quiet bar as My Bets, Filter and Sort */
function parlaysPage(sport?: string, league?: string, head?: string) {
  const all = parlaysOf(sport, league);
  if (!all.length) return `${head ? `<header class="sb-ph"><h1>${c.esc(head)}</h1></header>` : ''}${empty('No parlays right now', 'Parlays appear once a few games are scheduled.')}`;
  const sp = sport ? 'all' : parView.sport, lg = league ? 'all' : parView.league;
  const sorts: Record<PSort, (a: Parlay, b: Parlay) => number> = { top: () => 0, pays: (a, b) => b.dec - a.dec, safe: (a, b) => a.dec - b.dec, soon: (a, b) => a.start - b.start };
  const list = all
    .filter((p) => parView.kind === 'all' || p.kind === parView.kind)
    .filter((p) => sp === 'all' || p.sport === sp || p.legs.some((l) => l.f.sport === sp))
    .filter((p) => lg === 'all' || p.leagues.includes(lg))
    .sort(sorts[parView.sort] ?? sorts.top);
  const on = (parView.kind !== 'all' ? 1 : 0) + (sp !== 'all' ? 1 : 0) + (lg !== 'all' ? 1 : 0) + (parView.sort !== 'top' ? 1 : 0);
  const what = [parView.kind !== 'all' ? P_KINDS.find((x) => x[0] === parView.kind)![1] : '', sp !== 'all' ? SPORT_NAME[sp] ?? sp : '', lg !== 'all' ? leagueOf(lg)?.short ?? lg : '', parView.sort !== 'top' ? P_SORTS.find((x) => x[0] === parView.sort)![1] : ''].filter(Boolean).join(', ');
  // just the Filter icon (its badge counts what's set): beside the page title, or on its own line in a sport's tab
  const btn = `<button type="button" class="sb-bfb ico${on ? ' set' : ''}" data-sb-pfpop="${c.esc(sport ?? '')}|${c.esc(league ?? '')}" aria-haspopup="dialog" aria-label="Filter and sort${what ? `: ${c.esc(what)}` : ''}" title="Filter and sort${what ? `: ${c.esc(what)}` : ''}">${FILTER_SVG}${on ? `<i>${on}</i>` : ''}</button>`;
  const bar = head ? `<header class="sb-ph"><h1>${c.esc(head)}</h1><span class="sb-phr">${btn}</span></header>` : `<div class="sb-bf sb-bfe">${btn}</div>`;
  return `${bar}${list.length ? `<div class="sb-grid3">${list.map(parlayCard).join('')}</div>` : `<div class="rt-empty"><b>No parlays match these filters</b><p>Try another type, sport or league.</p><button type="button" class="sb-btn" data-sb-pfclear>Show all parlays</button></div>`}`;
}
let pDraft = { kind: 'all' as PKind | 'all', sport: 'all', league: 'all', sort: 'top' as PSort };
let pClose: (() => void) | null = null;
function parFilterHtml(sport: string, league: string) {
  const all = parlaysOf(sport || undefined, league || undefined);
  const chip = (k: string, v: string, label: string, ic = '') => `<button type="button" class="fb-chip${(pDraft as Record<string, string>)[k] === v ? ' on' : ''}" data-sb-pfd="${k}:${c.esc(v)}">${ic}${c.esc(label)}</button>`;
  const sports = [...new Set(all.flatMap((p) => p.legs.map((l) => l.f.sport)))];
  const leagues = [...new Set(all.flatMap((p) => p.leagues))].filter((id) => pDraft.sport === 'all' || leagueOf(id)?.sport === pDraft.sport);
  return `<div class="lo sb-fpop"><h2>Filter and sort</h2>
    <div class="fb-sec"><small>Sort by</small><div class="fb-chips">${P_SORTS.map(([k, l]) => chip('sort', k, l)).join('')}</div></div>
    <div class="fb-sec"><small>Type</small><div class="fb-chips">${P_KINDS.filter(([k]) => k === 'all' || all.some((p) => p.kind === k)).map(([k, l]) => chip('kind', k, l)).join('')}</div></div>
    ${sport ? '' : `<div class="fb-sec"><small>Sport</small><div class="fb-chips" data-pf-sports>${chip('sport', 'all', 'All sports')}${sports.map((x) => chip('sport', x, SPORT_NAME[x] ?? x, c.svg(SPORT_ICON[x] ?? 'sports'))).join('')}</div></div>`}
    ${league || leagues.length < 2 ? '' : `<div class="fb-sec"><small>League</small><div class="fb-chips">${chip('league', 'all', 'All leagues')}${leagues.map((id) => { const lg = leagueOf(id); return chip('league', id, lg?.short ?? lg?.name ?? id); }).join('')}</div></div>`}
    <div class="lo-btns"><button type="button" class="lo-cancel" data-sb-pfclear>Clear</button><button type="button" class="lo-go" data-sb-pfgo>Show parlays</button></div></div>`;
}
let pFor = '';
function openParFilter(at: string) {
  if (!c.modal) return;
  pFor = at;
  pDraft = { kind: parView.kind, sport: parView.sport, league: parView.league, sort: parView.sort };
  const [sp, lg] = at.split('|') as [string, string];
  const { panel, close } = c.modal(parFilterHtml(sp, lg), { onClose: () => (pClose = null) });
  panel.classList.add('lo-panel', 'fb-panel');
  pClose = close;
}
/** the rail's tiles: odds boosts, parlays, what's live */
function railTiles(sport?: string, league?: string) {
  const live = fixtures().filter((f) => f.status === 'live' && (!sport || f.sport === sport)).length;
  const nb = boostsOf(sport, league).length;
  const here = sport ? `sports/${sport}${league ? `/${league}` : ''}` : '';
  const tile = (k: string, title2: string, sub: string, art: string, go: string) => `<button type="button" class="sb-rtile sb-lit" ${go}><span class="sb-rtt"><small>${k}</small><b>${title2}</b>${sub ? `<em>${sub}</em>` : ''}</span><span class="sb-rta">${art}</span>${c.svg('chev', 'ic sb-rtc')}</button>`;
  return `${nb ? tile('Odds boosts', 'Boosted prices on today’s big games', `${nb} boost${nb > 1 ? 's' : ''} today`, `<span class="sb-rocket">${ROCKET}</span>`, `data-sb-v="boosts" data-sb-go="${here || 'sports/boosts'}"`) : ''}
    ${tile('Parlays', 'Build a parlay in two taps', '', `<span class="bs-mark">${pkSvg()}</span>`, `data-sb-v="parlays" data-sb-go="${here || 'sports/parlays'}"`)}
    ${tile(live ? '<i class="sb-ldot"></i>Live hub' : 'Live hub', live ? `${live} game${live > 1 ? 's' : ''} live now` : 'Nothing live right now', live ? 'Prices move with every wager' : 'See what starts next', `<span class="sb-lv2">${LIVE_SVG}</span>`, `data-view="${live ? 'sports/live' : 'sports/soon'}"`)}`;
}


// ------------------------------------------------------------------ buy points: every alternate line in a small panel
let altFor = '';
function altPanel(fid: string, kind: 'spread' | 'total') {
  const f = events.get(fid)?.fixture ?? fixtures().find((x) => x.id === fid);
  const d = events.get(fid)?.detail;
  if (!f) return '';
  const main = f.markets.find((m) => m.id === kind);
  const alts = (d?.groups ?? []).flatMap((g) => g.markets).filter((m) => m.kind === (kind === 'spread' ? 'alt_spread' : 'alt_total'));
  const us = usStyle(f);
  const cols = kind === 'spread' ? (us ? [1, 0] : [0, 1]) : [0, 1];
  // a ladder: the first column's line from smallest to largest
  const all = [...(main ? [main] : []), ...alts].sort((a, b) => (a.outcomes[cols[0]!]!.line ?? 0) - (b.outcomes[cols[0]!]!.line ?? 0));
  const heads = kind === 'spread' ? cols.map((i) => (i === 0 ? f.home : f.away)) : null;
  const cell = (m: FeedMarket, o: FeedOutcome | undefined) => {
    if (!o) return '<span></span>';
    const k = pickKey(f.id, o.id);
    return `<button type="button" class="sb-ac${inSlip(k) ? ' on' : ''}${m === main ? ' main' : ''}" data-pick="${c.esc(k)}"${m.suspended ? ' disabled' : ''}><small>${kind === 'spread' ? `${o.line! > 0 ? '+' : ''}${o.line}` : `${o.id.endsWith(':o') ? 'O' : 'U'} ${o.line}`}</small><b>${odds(o.price)}</b></button>`;
  };
  return `<div class="sb-alt" data-sb-altpop role="dialog" aria-label="${kind === 'spread' ? 'Spreads' : 'Totals'}"><header><b>${kind === 'spread' ? (f.sport === 'hockey' ? 'Puck lines' : f.sport === 'baseball' ? 'Run lines' : 'Spreads') : 'Totals'}</b><button type="button" class="bs-ib" data-sb-altx aria-label="Close">${c.svg('close')}</button></header>
    ${heads ? `<div class="sb-ah">${heads.map((t) => `<span>${badge(t, 'xs')}${c.esc(t.abbr)}</span>`).join('')}</div>` : '<div class="sb-ah"><span>Over</span><span>Under</span></div>'}
    <div class="sb-ag">${all.length ? all.map((m) => cols.map((i) => cell(m, m.outcomes[i])).join('')).join('') : '<p>Loading lines…</p>'}</div></div>`;
}
function openAlt(btn: HTMLElement) {
  closeAlt();
  const [fid, kind] = btn.dataset.sbAlt!.split('|') as [string, 'spread' | 'total'];
  altFor = btn.dataset.sbAlt!;
  const show = () => {
    document.querySelector('[data-sb-altpop]')?.remove();
    const wrap = document.createElement('div');
    wrap.innerHTML = altPanel(fid, kind);
    const pop = wrap.firstElementChild as HTMLElement;
    document.body.appendChild(pop);
    // the button may have been redrawn while the lines loaded: anchor to the one on screen now
    const live = document.querySelector<HTMLElement>(`[data-sb-alt="${CSS.escape(altFor)}"]`) ?? btn;
    const cells = [...(live.closest('article')?.querySelectorAll<HTMLElement>(`[data-col="${CSS.escape(kind)}"]`) ?? [])];
    const anchor = live.closest('.sb-cg')?.querySelector<HTMLElement>('.sb-cs') ?? cells[0] ?? live;
    const r0 = anchor.getBoundingClientRect();
    const rl = cells.length > 1 ? cells.at(-1)!.getBoundingClientRect() : r0;
    const r = { left: r0.left, top: r0.top, height: rl.bottom - r0.top };
    const w = pop.offsetWidth, h = pop.offsetHeight;
    // over the prices it came from: its columns start where the card's prices start, the current line on the card's row
    const ag = pop.querySelector<HTMLElement>('.sb-ag');
    const main = pop.querySelector<HTMLElement>('.sb-ac.main');
    if (ag && main) ag.scrollTop = main.offsetTop - ag.offsetTop - ag.clientHeight / 2 + main.offsetHeight / 2;
    const pr = pop.getBoundingClientRect(), mr = main?.getBoundingClientRect();
    const rowMid = mr ? mr.top - pr.top + mr.height / 2 : h / 2;
    pop.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, r.left - 12))}px`;
    pop.style.top = `${Math.max(12, Math.min(window.innerHeight - h - 12, r.top + r.height / 2 - rowMid))}px`;
  };
  show();
  if (!events.get(fid)?.detail) void loadEvent(fid).then(() => altFor === btn.dataset.sbAlt && show());
}
function closeAlt() {
  altFor = '';
  document.querySelector('[data-sb-altpop]')?.remove();
}


// ------------------------------------------------------------------ the match tracker (live games)
/** each sport's playing surface, drawn quietly in the card's own greys */
/** where a looping foil is in its cycle now (seconds), so redraws carry on from the same spot instead of restarting */
const foilAt = (cycle: number) => `--ad:-${((Date.now() / 1000) % cycle).toFixed(2)}s`;
/** the court and field lines: fine, quiet, with a slow holographic foil running through them */
const FOIL_DEFS = '<defs><linearGradient id="sbFoil" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="180" spreadMethod="reflect"><stop offset="0" stop-color="#ffffff" stop-opacity=".07"/><stop offset=".3" stop-color="#c7b8ff" stop-opacity=".16"/><stop offset=".5" stop-color="#a6e8ff" stop-opacity=".14"/><stop offset=".7" stop-color="#ffe4a8" stop-opacity=".12"/><stop offset="1" stop-color="#ffffff" stop-opacity=".07"/><animateTransform attributeName="gradientTransform" type="translate" values="-300 -180;300 180;-300 -180" dur="14s" repeatCount="indefinite"/></linearGradient></defs>';
function surface(sport: string) {
  return FOIL_DEFS + surfaceLines(sport);
}
function surfaceLines(sport: string) {
  const L = 'stroke="url(#sbFoil)" stroke-width="1.1" fill="none"';
  switch (sport) {
    case 'soccer':
      return `<rect x="4" y="4" width="292" height="172" rx="6" ${L}/><line x1="150" y1="4" x2="150" y2="176" ${L}/><circle cx="150" cy="90" r="24" ${L}/><rect x="4" y="46" width="42" height="88" ${L}/><rect x="254" y="46" width="42" height="88" ${L}/><rect x="4" y="70" width="14" height="40" ${L}/><rect x="282" y="70" width="14" height="40" ${L}/>`;
    case 'basketball': {
      // to scale (94 × 50 ft): the paint, free-throw circles, three-point lines with their corners, the rims
      const side = (m: (x: number) => number) =>
        `<rect x="${Math.min(m(4), m(63))}" y="62.5" width="59" height="55" ${L}/><circle cx="${m(63)}" cy="90" r="19" ${L}/><path d="M${m(4)} 14.3 H${m(47.5)} A73.8 81.7 0 0 ${m(0) === 0 ? 1 : 0} ${m(47.5)} 165.7 H${m(4)}" ${L}/><line x1="${m(16.4)}" y1="81" x2="${m(16.4)}" y2="99" ${L}/><circle cx="${m(20.3)}" cy="90" r="4.6" ${L}/>`;
      return `<rect x="4" y="4" width="292" height="172" rx="4" ${L}/><line x1="150" y1="4" x2="150" y2="176" ${L}/><circle cx="150" cy="90" r="19" ${L}/>${side((x) => x)}${side((x) => 300 - x)}`;
    }
    case 'hockey':
      return `<rect x="4" y="4" width="292" height="172" rx="40" ${L}/><line x1="150" y1="4" x2="150" y2="176" stroke="rgba(239,93,94,0.2)" stroke-width="1.6"/><line x1="105" y1="4" x2="105" y2="176" stroke="rgba(110,170,255,0.16)" stroke-width="1.6"/><line x1="195" y1="4" x2="195" y2="176" stroke="rgba(110,170,255,0.16)" stroke-width="1.6"/><circle cx="150" cy="90" r="18" ${L}/><path d="M26 74 a16 16 0 0 1 0 32" ${L}/><path d="M274 74 a16 16 0 0 0 0 32" ${L}/>`;
    case 'football':
      return `<rect x="4" y="4" width="292" height="172" rx="4" ${L}/>${Array.from({ length: 11 }, (_, i) => `<line x1="${30 + i * 24}" y1="4" x2="${30 + i * 24}" y2="176" stroke="url(#sbFoil)" stroke-width="1.2"/>`).join('')}<rect x="4" y="4" width="26" height="172" fill="rgba(255,255,255,0.03)"/><rect x="270" y="4" width="26" height="172" fill="rgba(255,255,255,0.03)"/>${
        // yard numbers top and bottom, and the hash marks down the middle, all as quiet as the lines
        [10, 20, 30, 40, 50, 40, 30, 20, 10].map((n, i) => `<text x="${54 + i * 24}" y="30" text-anchor="middle" fill="rgba(255,255,255,0.16)" font-size="9" font-weight="700">${n}</text><text x="${54 + i * 24}" y="158" text-anchor="middle" fill="rgba(255,255,255,0.16)" font-size="9" font-weight="700" transform="rotate(180 ${54 + i * 24} 155)">${n}</text>`).join('')
      }${Array.from({ length: 49 }, (_, i) => { const x = 30 + (i + 1) * 4.8; return i % 5 === 4 ? '' : `<line x1="${x}" y1="66" x2="${x}" y2="69" stroke="rgba(255,255,255,0.08)"/><line x1="${x}" y1="111" x2="${x}" y2="114" stroke="rgba(255,255,255,0.08)"/>`; }).join('')}`;
    case 'baseball':
      return `<path d="M150 170 L60 80 A127 127 0 0 1 240 80 Z" ${L}/><path d="M150 150 L115 115 L150 80 L185 115 Z" ${L}/><circle cx="150" cy="115" r="6" ${L}/>`;
    case 'cricket':
      return `<ellipse cx="150" cy="90" rx="142" ry="84" ${L}/><ellipse cx="150" cy="90" rx="70" ry="44" stroke="url(#sbFoil)" stroke-width="1.2" fill="none"/><rect x="143" y="62" width="14" height="56" rx="2" ${L}/>`;
    default:
      return '';
  }
}
/** where play is: a point that drifts toward the end the team in possession attacks */
const trackState = new Map<string, { x: number; y: number; side: 'home' | 'away'; until: number }>();
function trackStep(fid: string, sport: string) {
  const now = simNow();
  let st = trackState.get(fid);
  if (!st || now > st.until) {
    const side: 'home' | 'away' = st ? (st.side === 'home' ? 'away' : 'home') : Math.random() < 0.5 ? 'home' : 'away';
    st = { x: st?.x ?? 150, y: st?.y ?? 90, side, until: now + (sport === 'basketball' ? 9_000 : 14_000) + Math.random() * 8_000 };
  }
  // home attacks to the right, away to the left
  const goal = st.side === 'home' ? 250 : 50;
  st.x = Math.max(16, Math.min(284, st.x + (goal - st.x) * 0.25 + (Math.random() - 0.5) * 40));
  st.y = Math.max(16, Math.min(164, st.y + (Math.random() - 0.5) * 50));
  trackState.set(fid, st);
  return st;
}
/** the live feed's tracker: who has the ball and the last play, the score by period, the team stats side by side */
function liveTracker(f: FeedFixture, lv: NonNullable<FeedDetail['live']>) {
  const [l, r] = usStyle(f) ? [f.away, f.home] : [f.home, f.away];
  const lk = l === f.home ? 'home' : 'away';
  const has = lv.possession ? (lv.possession === 'home' ? f.home : f.away) : null;
  const per = lv.periods.length
    ? `<table class="sb-trk-pt"><thead><tr><th></th>${lv.periods.map((p) => `<th>${c.esc(p.label)}</th>`).join('')}<th>T</th></tr></thead><tbody>${[l, r].map((t) => { const k = t === f.home ? 'home' : 'away'; return `<tr><td>${badge(t, 'xs')}${c.esc(t.abbr)}</td>${lv.periods.map((p) => `<td>${p[k]}</td>`).join('')}<td><b>${f.score ? f.score[k] : lv.periods.reduce((a, p) => a + p[k], 0)}</b></td></tr>`; }).join('')}</tbody></table>`
    : '';
  const stats = lv.stats.length
    ? `<div class="sb-trk-st"><div class="sb-trk-sth"><span><i style="--tc:${c.esc(l.color)}"></i>${c.esc(l.abbr)}</span><span>${c.esc(r.abbr)}<i style="--tc:${c.esc(r.color)}"></i></span></div>${lv.stats.map(([k, h, a]) => { const [x, y] = lk === 'home' ? [h, a] : [a, h]; const t = x + y || 1; return `<div class="sb-trk-row"><div><b>${x}</b><small>${c.esc(k)}</small><b>${y}</b></div><div class="sb-trk-bars"><i style="width:${(x / t) * 100}%"></i><i style="width:${(y / t) * 100}%"></i></div></div>`; }).join('')}</div>`
    : '';
  // the clean grey tracker (as the demo one): the attacking half washed in the team's colour, a ball in it with the
  // team's ring, and one line under it: the team, the situation, the last play
  const duel = f.sport === 'esports' || f.sport === 'mma';
  const x = lv.possession === 'home' ? 70 : 30;
  const field = duel ? '' : `<div class="sb-trk-f sb-trk-lv" style="${foilAt(14)};--hc:${c.esc(f.home.color)};--ac:${c.esc(f.away.color)}${has ? `;--pc:${c.esc(has.color)}` : ""}"><svg viewBox="0 0 300 180" aria-hidden="true">${surface(f.sport)}</svg><span class="sb-trk-end l">${badge(f.home, 'xs')}<b>${c.esc(f.home.abbr)}</b></span><span class="sb-trk-end r">${badge(f.away, 'xs')}<b>${c.esc(f.away.abbr)}</b></span>${has ? `<i class="sb-trk-zone ${lv.possession}"></i><i class="sb-trk-ball" style="left:${x}%;top:50%;--tc:${c.esc(has.color)};${foilAt(2.4)}"></i>` : ''}</div>`;
  const words = [lv.situation, lv.lastPlay].filter(Boolean).join(' · ') || (has ? 'In possession' : '');
  const play = has || words ? `<div class="sb-trk-cap2 lv">${has ? `<i style="--tc:${c.esc(has.color)}"></i><b>${c.esc(has.abbr)}</b>` : ''}<span>${c.esc(words)}</span></div>` : '';
  return `<section class="sb-rc sb-trk" data-sb-trkl="${c.esc(f.id)}"><h3><span>Match tracker</span><span class="sb-live"><i></i>${c.esc(f.clock ?? 'Live')}</span></h3>${field}${play}${per}${stats}</section>`;
}
/** the tracker's place before live plays come in: the pitch, faded, and Coming soon */
function trackerSoon(f: FeedFixture) {
  const duel = f.sport === 'esports' || f.sport === 'mma';
  return `<section class="sb-rc sb-trk sb-trk-soon"><h3><span>Match tracker</span></h3><div class="sb-trk-f" data-sport="${c.esc(f.sport)}"${duel ? '' : ` style="--hc:${c.esc(f.home.color)};--ac:${c.esc(f.away.color)}"`}>${duel ? '' : `<svg viewBox="0 0 300 180" aria-hidden="true">${surface(f.sport)}</svg>`}<span class="sb-trk-cs">Coming soon</span></div><p class="sb-trk-sn">Live plays, stats and a stream for every game.</p></section>`;
}
function trackerCard(f: FeedFixture, d: FeedDetail | null | undefined) {
  // the live feed: its real in-play data (no made-up ball); nothing yet, the placeholder
  if (board?.source === 'optic') return f.status === 'live' && d?.live ? liveTracker(f, d.live) : trackerSoon(f);
  if (f.status !== 'live') return trackerSoon(f);
  const duel = f.sport === 'esports' || f.sport === 'mma';
  const st = duel ? null : trackStep(f.id, f.sport);
  const team = st ? (st.side === 'home' ? f.home : f.away) : null;
  const plays = PLAYS[f.sport] ?? ['In play'];
  const what = plays[Math.floor(Math.random() * plays.length)]!;
  const field = trkMode === 'stream'
    ? `<div class="sb-stream"><button type="button" class="sb-fs" data-sb-fs aria-label="Full screen">${FS_SVG}</button><span>${PLAY}</span><b>Live stream</b><small>Streams start with the live data feed</small></div>`
    : duel
      ? duelTracker(f, d).field
      : `<div class="sb-trk-f" data-sport="${c.esc(f.sport)}" style="--hc:${c.esc(f.home.color)};--ac:${c.esc(f.away.color)}"><svg viewBox="0 0 300 180" aria-hidden="true">${surface(f.sport)}</svg><i class="sb-trk-zone ${st!.side}"></i><i class="sb-trk-ball" style="left:${(st!.x / 300) * 100}%;top:${(st!.y / 180) * 100}%;--tc:${c.esc(team!.color)}"></i></div>`;
  const cap = !duel && trkMode === 'tracker' ? `<div class="sb-trk-cap2" data-trk-cap><i style="--tc:${c.esc(team!.color)}"></i><b>${c.esc(team!.abbr)}</b><span>${c.esc(what)}</span></div>` : '';
  const stats = duel ? duelTracker(f, d).stats : liveStats(f);
  const statsHtml = stats.length
    ? `<div class="sb-trk-st"><div class="sb-trk-sth"><span><i style="--tc:${c.esc(f.home.color)}"></i>${c.esc(f.home.abbr)}</span><span>${c.esc(f.away.abbr)}<i style="--tc:${c.esc(f.away.color)}"></i></span></div>${stats.map(([k, a, b]) => { const t = a + b || 1; return `<div class="sb-trk-row"><div><b>${a}</b><small>${c.esc(k)}</small><b>${b}</b></div><div class="sb-trk-bars"><i style="width:${(a / t) * 100}%"></i><i style="width:${(b / t) * 100}%"></i></div></div>`; }).join('')}</div>`
    : '';
  const tl = d?.timeline.length && f.sport !== 'esports'
    ? `<ul class="sb-trk-tl">${d.timeline.slice(0, 4).map((e) => { const t = e.side === 'home' ? f.home : f.away; return `<li><small>${c.esc(e.at)}</small>${badge(t, 'xs')}<span>${c.esc(t.short)}${f.sport === 'soccer' || f.sport === 'hockey' ? ' goal' : f.sport === 'football' ? (e.pts === 7 ? ' touchdown' : ' field goal') : f.sport === 'esports' ? ' wins the map' : f.sport === 'baseball' ? ' score' : ` +${e.pts}`}</span><b>${c.esc(e.score)}</b></li>`; }).join('')}</ul>`
    : '';
  return `<section class="sb-rc sb-trk" data-sb-trk="${c.esc(f.id)}"><h3><span>Match tracker</span><span class="sb-live"><i></i>${c.esc(f.clock ?? '')}</span><span class="sb-trkb"><button type="button" class="${trkMode === 'stream' ? 'on' : ''}" data-sb-trkm="stream" aria-label="Live stream">${PLAY}</button><button type="button" class="${trkMode === 'tracker' ? 'on' : ''}" data-sb-trkm="tracker" aria-label="Match tracker">${TRACK_SVG}</button></span></h3>${field}${cap}${statsHtml}${tl}</section>`;
}
const TRACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 5v14" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
/** move every tracker on screen a step */
function trackTick() {
  document.querySelectorAll<HTMLElement>('[data-sb-trk]').forEach((el) => {
    const id = el.dataset.sbTrk!;
    const f = events.get(id)?.fixture;
    if (!f || f.status !== 'live') return;
    const st = trackStep(id, f.sport);
    const ball = el.querySelector<HTMLElement>('.sb-trk-ball');
    if (!ball) return;
    const team = st.side === 'home' ? f.home : f.away;
    ball.style.left = `${(st.x / 300) * 100}%`;
    ball.style.top = `${(st.y / 180) * 100}%`;
    ball.style.setProperty('--tc', team.color);
    const zone = el.querySelector<HTMLElement>('.sb-trk-zone')!;
    zone.className = `sb-trk-zone ${st.side}`;
    const cap = el.querySelector<HTMLElement>('[data-trk-cap]');
    if (cap && (Math.random() < 0.3 || cap.dataset.side !== st.side)) {
      const plays = PLAYS[f.sport] ?? ['In play'];
      cap.dataset.side = st.side;
      cap.innerHTML = `<i style="--tc:${c.esc(team.color)}"></i><b>${c.esc(team.abbr)}</b><span>${c.esc(plays[Math.floor(Math.random() * plays.length)]!)}</span>`;
    }
  });
}


// ------------------------------------------------------------------ the game page's top: scoreboard, chance chart with live bets, tracker and stream
/** the scoreboard: both sides big, the score (or start time) in the middle, the clock under it */
function scoreboard(f: FeedFixture) {
  const lg = leagueOf(f.league);
  const [l, r] = usStyle(f) ? [f.away, f.home] : [f.home, f.away];
  const [ls, rs] = f.score ? (usStyle(f) ? [f.score.away, f.score.home] : [f.score.home, f.score.away]) : [null, null];
  const mid = f.status === 'upcoming' || !f.score
    ? `<b class="sb-sbv">${usStyle(f) && f.sport !== 'mma' && f.sport !== 'esports' ? '@' : 'vs'}</b><span class="sb-sbt2">${c.esc(when(f.start))}</span>`
    : `<b class="sb-sbs" style="${foilAt(14)}">${ls ?? ''}<i>-</i>${rs ?? ''}</b><span class="sb-sbt2${f.status === 'live' ? ' live' : ''}">${f.status === 'live' ? `${PLAY}${c.esc(f.clock ?? '')}${phaseOf(f) ? ` · ${c.esc(phaseOf(f))}` : ''}` : c.esc(f.clock ?? 'Final')}</span>`;
  const side = (t: FeedFixture['home']) => `<div class="sb-sbside">${badge(t, 'xl')}<b>${c.esc(t.name)}</b></div>`;
  return `<section class="sb-sbd${f.status === 'live' ? ' is-live' : ''}" data-sb-sbd style="--lc:${c.esc(l.color)};--rc:${c.esc(r.color)}"><header>${lg ? `<button type="button" class="sb-tcl sb-lglink" data-view="sports/${f.sport}/${lg.id}">${lgMark(lg, f.sport)}${c.esc(lg.name)}</button>` : `<span class="sb-tcl">${c.svg(SPORT_ICON[f.sport]!)}</span>`}${f.status === 'live' ? '<span class="sb-livepill"><i></i>Live</span>' : f.status === 'final' ? '<span class="sb-finpill">Final</span>' : ''}${heart('ev:' + f.id, title(f, false))}</header>
    <div class="sb-sbg">${side(l)}<div class="sb-sbm">${mid}</div>${side(r)}</div></section>`;
}
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5Z" fill="currentColor"/></svg>';
/** chart ranges */
let evRange: '1H' | '6H' | '1D' | 'ALL' = 'ALL';
const RANGE_MS: Record<string, number> = { '1H': 3_600_000, '6H': 6 * 3_600_000, '1D': 86_400_000, ALL: Infinity };
function rangeOf(h: FeedHistory[]) {
  const span = RANGE_MS[evRange]!;
  if (!Number.isFinite(span) || !h.length) return h;
  const end = h.at(-1)!.t;
  const cut = h.filter((p) => p.t >= end - span);
  return cut.length >= 2 ? cut : h.slice(-2);
}
/** the chance chart card: each side's chance big with how far it moved, the chart, bets rising up it, ranges */
function chanceCard(f: FeedFixture, history: FeedHistory[] | undefined) {
  if (f.status === 'final') return '';
  const h = history ? rangeOf(history) : [];
  const first = h[0]?.p ?? f.chance;
  const sides = f.sport === 'soccer' ? [[f.home.abbr, 0], ['Draw', 1], [f.away.abbr, 2]] as const : usStyle(f) ? [[f.away.abbr, 1], [f.home.abbr, 0]] as const : [[f.home.abbr, 0], [f.away.abbr, 1]] as const;
  const leg = sides
    .map(([n, i]) => {
      const now = f.chance[i] ?? 0, mv = Math.round((now - (first[i] ?? now)) * 1000) / 10;
      return `<div class="sb-l2">${swatch(f, i, f.chance)}<small>${c.esc(n)}</small><b>${pctOf(now)}</b>${Math.abs(mv) >= 0.1 ? `<em class="${mv > 0 ? 'up' : 'down'}">${mv > 0 ? '↗' : '↘'} ${Math.abs(mv).toFixed(1)}</em>` : ''}</div>`;
    })
    .join('');
  return `<section class="sb-cc2${chartShut ? ' shut' : ''}" data-sb-cc="${c.esc(f.id)}"><div class="sb-leg2">${leg}<button type="button" class="sb-cct" data-sb-cct aria-label="${chartShut ? 'Show the chart' : 'Hide the chart'}">${c.svg('chev', 'ic')}</button></div>
    <div class="fold"><div class="fold-in"><div class="sb-chart sb-bigch" data-sb-chart="${c.esc(f.id)}">${history ? chartSvg(f, h) : ''}</div><div class="sb-bets" data-sb-bets aria-hidden="true"></div>
    <footer><span class="sb-ccn">${f.status === 'live' ? 'Prices move with every wager' : 'Prices before the start'}</span><nav class="sb-rng">${(['1H', '6H', '1D', 'ALL'] as const).map((r) => `<button type="button" class="${r === evRange ? 'on' : ''}" data-sb-rng="${r}">${r}</button>`).join('')}</nav></footer></div></div></section>`;
}
/** bets rising up the chart: each a "+ $25" in its side's line, drifting up and fading (the board's sim until our own bets flow) */
const f2 = (f: FeedFixture, i: number) => (i === 0 ? f.home.color : f.sport === 'soccer' && i === 1 ? '#8b949e' : f.away.color);
const BET_SIZES = [5, 10, 10, 20, 25, 25, 50, 50, 100, 150, 250, 500];
/** bets placed on this device in the preview, so the chart shows them like the server's */
const localBets: { id: string; fid: string; at: number; i: number; usd: number }[] = [];
const shownBets = new Set<string>();
function noteLocalBets(list: Bet[]) {
  for (const b of list)
    for (const l of b.legs) {
      if (!/^[had]$/.test(l.side)) continue;
      const f = fixtureNow(l.fid);
      const i = l.side === 'h' ? 0 : l.side === 'd' ? 1 : (f?.chance.length ?? 2) === 3 ? 2 : 1;
      localBets.push({ id: `${b.id}:${l.fid}`, fid: l.fid, at: Date.now(), i, usd: Math.max(1, Math.round(b.stake)) });
    }
}
function betTick() {
  const box = document.querySelector<HTMLElement>('[data-sb-bets]');
  if (!box || document.hidden) return;
  const cc = box.closest<HTMLElement>('[data-sb-cc]')!;
  const ev = events.get(cc.dataset.sbCc!);
  const cw = cc.querySelector<HTMLElement>('.sb-cw');
  if (!ev || !cw || ev.fixture.status === 'final') return;
  // only real bets float up: each one once, the moment it's seen (the server's list, or a bet placed here in the preview)
  const p = ev.fixture.chance;
  const real = [...((ev as { bets?: { id: string; at: number; i: number; usd: number }[] }).bets ?? []), ...localBets.filter((x) => x.fid === ev.fixture.id)];
  const next = real.find((x) => !shownBets.has(x.id) && Date.now() - x.at < 5 * 60_000);
  for (const x of real) if (Date.now() - x.at >= 5 * 60_000) shownBets.add(x.id);
  if (!next) return;
  shownBets.add(next.id);
  const i = next.i;
  const lo = Number(cw.dataset.lo), hi = Number(cw.dataset.hi);
  const cr = cw.getBoundingClientRect(), br = box.getBoundingClientRect();
  const y = cr.top - br.top + ((hi - (p[i] ?? 0.5)) / (hi - lo)) * cr.height;
  const x = cr.right - br.left - 40 - Math.random() * cr.width * 0.18;
  const b = document.createElement('span');
  b.className = 'sb-bet';
  b.innerHTML = `<i style="--tc:${c.esc((f2(ev.fixture, i)))}"></i>+$${next.usd.toLocaleString('en-US')}`;
  b.style.top = `${y}px`;
  b.style.left = `${x}px`;
  box.appendChild(b);
  setTimeout(() => b.remove(), 2600);
}
/** live stats for the tracker: possession and the rest, growing with the game and leaning to the side on top */
function liveStats(f: FeedFixture): [string, number, number][] {
  const r = (k: string) => (hashStr(`${f.id}:${k}`) % 1000) / 1000;
  const part = f.clock && /(\d+)'/.test(f.clock) ? Math.min(1, parseInt(f.clock, 10) / 90) : f.status === 'live' ? 0.5 : 1;
  const edge = (f.chance[0] ?? 0.5) - (f.sport === 'soccer' ? (f.chance[2] ?? 0.5) : (f.chance[1] ?? 0.5));
  const n = (base: number, k: string, lean = 1) => [Math.round(base * part * (1 + edge * lean) * (0.7 + r(k) * 0.6)), Math.round(base * part * (1 - edge * lean) * (0.7 + r(`${k}b`) * 0.6))] as [number, number];
  const pos = Math.round(50 + edge * 18 + (r('pos') - 0.5) * 8);
  switch (f.sport) {
    case 'soccer':
      return [['Possession %', pos, 100 - pos], ['Shots', ...n(13, 'sh')], ['Corners', ...n(5, 'co')], ['Fouls', ...n(11, 'fo', -0.5)]];
    case 'basketball':
      return [['Field goal %', 40 + Math.round(r('fg') * 14 + edge * 6), 40 + Math.round(r('fg2') * 14 - edge * 6)], ['Rebounds', ...n(44, 'rb')], ['Assists', ...n(25, 'as')], ['Turnovers', ...n(13, 'to', -0.5)]];
    case 'football':
      return [['Total yards', ...n(340, 'yd')], ['First downs', ...n(20, 'fd')], ['Turnovers', ...n(1.5, 'to', -1)], ['Possession %', pos, 100 - pos]];
    case 'hockey':
      return [['Shots on goal', ...n(31, 'sog')], ['Faceoffs won', ...n(30, 'fo')], ['Hits', ...n(22, 'hi')], ['Power plays', ...n(3, 'pp')]];
    case 'baseball':
      return [['Hits', ...n(9, 'h')], ['Strikeouts', ...n(8, 'k', -0.5)], ['Walks', ...n(3, 'bb')], ['Errors', ...n(1, 'e', -1)]];
    default:
      return [];
  }
}
function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** what's happening, in a word, for the caption under the tracker */
const PLAYS: Record<string, string[]> = {
  soccer: ['Attack', 'Dangerous attack', 'Corner', 'Free kick', 'Shot saved', 'Throw-in', 'Goal kick', 'In possession'],
  basketball: ['On the attack', 'Fast break', 'Free throws', 'Timeout', 'Rebound', 'In possession'],
  football: ['1st & 10', '2nd & 6', '3rd & 3', 'Run play', 'Pass complete', 'Punt'],
  hockey: ['Attacking zone', 'Faceoff', 'Power play', 'Shot on goal', 'In possession'],
  baseball: ['At bat', 'Ball 2', 'Strike 1', 'Runner on 1st', 'Pitching change'],
  cricket: ['Batting', 'Four!', 'Dot ball', 'Single', 'Over complete'],
};
/** ready-made same game parlays for one game: the favourite with goals or points, the upset, the close game */
function sgpIdeas(f: FeedFixture) {
  type Leg = { m: { id: string }; o: FeedOutcome; t: string };
  const ideas = sgpLegs(f).map((i) => ({ name: i.name, legs: i.legs.map((l): Leg | null => ({ m: { id: l.mid }, o: l.o, t: l.t ?? l.o.label })) }));
  if (!ideas.length) return '';
  const cards = ideas
    .map((i) => ({ ...i, legs: i.legs.filter((x): x is Leg => !!x) }))
    .filter((i) => i.legs.length >= 2)
    .map((i) => {
      const keys = i.legs.map((l) => pickKey(f.id, l.o.id));
      const d = i.legs.reduce((a, l) => a * dec(l.o.price), 1) * SGP_CUT ** (i.legs.length - 1);
      const on = keys.every(inSlip);
      return `<article class="sb-sgpc"><header><span class="bs-sgpt" style="${foilAt(12)}">SGP</span><b>${c.esc(i.name)}</b><em>${asOdds(d)}</em></header><ul>${i.legs.map((l) => `<li><i></i>${c.esc(l.t)}</li>`).join('')}</ul><button type="button" class="sb-padd${on ? ' on' : ''}" data-sb-parlay="${c.esc(keys.join(','))}">${on ? `${c.svg('check')}Added` : `Add ${i.legs.length} legs`}</button></article>`;
    })
    .join('');
  return cards ? `<section class="sb-sgps"><h3>Same game parlays <small>Pick two or more from this game and they price together</small></h3><div class="sb-sgpg">${cards}</div></section>` : '';
}
let trkMode: 'tracker' | 'stream' = 'tracker';
/** esports: the map being played round by round; MMA: the round and its clock */
const CS_MAPS = ['Mirage', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Dust2', 'Train'];
function duelTracker(f: FeedFixture, d: FeedDetail | null | undefined) {
  const prog = f.progress ?? 0.5;
  const flip = usStyle(f);
  const [L, R] = flip ? [f.away, f.home] : [f.home, f.away];
  if (f.sport === 'mma') {
    const rd = Math.min(3, Math.floor(prog * 3) + 1);
    const left = Math.max(0, 300 - Math.floor(((prog * 3) % 1) * 300));
    const r = (k: string) => (hashStr(`${f.id}:${k}`) % 1000) / 1000;
    const edge = (f.chance[0] ?? 0.5) - 0.5;
    const n = (base: number, k: string) => [Math.round(base * prog * (1 + edge) * (0.7 + r(k) * 0.6)), Math.round(base * prog * (1 - edge) * (0.7 + r(`${k}b`) * 0.6))];
    const st: [string, number, number][] = [['Significant strikes', ...n(110, 'ss')] as [string, number, number], ['Takedowns', ...n(4, 'td')] as [string, number, number], ['Knockdowns', ...n(1.2, 'kd')] as [string, number, number]];
    return { field: `<div class="sb-dt"><div class="sb-dt-top">${badge(L, 'lg')}<div class="sb-dt-mid"><small>Round</small><b>${rd}<i>/3</i></b><span>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span></div>${badge(R, 'lg')}</div><div class="sb-dt-rds">${[1, 2, 3].map((k) => `<i class="${k < rd ? 'done' : k === rd ? 'on' : ''}"><em style="width:${k < rd ? 100 : k === rd ? ((300 - left) / 300) * 100 : 0}%"></em></i>`).join('')}</div></div>`, stats: st };
  }
  // CS2: maps are first to 13 rounds; who wins each round is drawn from the map's winner and the price
  const sc = f.score ?? { home: 0, away: 0 };
  const mapNo = sc.home + sc.away + 1;
  const pool = [...CS_MAPS].sort((a, b) => hashStr(`${f.id}:${a}`) - hashStr(`${f.id}:${b}`));
  const frac = Math.min(0.999, (prog * 3) % 1 || 0.02);
  const p = f.chance[0] ?? 0.5;
  const rounds: (0 | 1)[] = [];
  let h = 0, a = 0, k = 0;
  while (h < 13 && a < 13 && k < 30) {
    const side = ((hashStr(`${f.id}:m${mapNo}:r${k}`) % 1000) / 1000 < 0.35 + p * 0.3 ? 0 : 1) as 0 | 1;
    rounds.push(side);
    side ? a++ : h++;
    k++;
  }
  const played = rounds.slice(0, Math.max(1, Math.floor(frac * rounds.length)));
  const rh = played.filter((x) => x === 0).length, ra = played.length - rh;
  const maps = [1, 2, 3].map((n) => {
    const done = d?.timeline.slice().reverse()[n - 1];
    const state = n < mapNo && done ? `<b>${c.esc((done.side === 'home' ? f.home : f.away).abbr)}</b>` : n === mapNo ? '<em>Live</em>' : '<small>—</small>';
    return `<li class="${n === mapNo ? 'on' : ''}"><span>Map ${n}</span><small>${c.esc(pool[n - 1]!)}</small>${state}</li>`;
  }).join('');
  const strip = Array.from({ length: 24 }, (_, i) => {
    const w = played[i];
    return `<i${w === undefined ? '' : ` style="--tc:${c.esc((w === 0 ? f.home : f.away).color)}"`}${i === 12 ? ' class="half"' : ''}></i>`;
  }).join('');
  return {
    field: `<div class="sb-dt"><div class="sb-dt-top">${badge(L, 'lg')}<div class="sb-dt-mid"><small>${c.esc(pool[mapNo - 1]!)} · Round ${played.length + 1}</small><b>${flip ? ra : rh}<i>-</i>${flip ? rh : ra}</b><span>${rh > ra ? c.esc(f.home.abbr) : ra > rh ? c.esc(f.away.abbr) : 'Level'}${rh !== ra ? ' ahead' : ''}</span></div>${badge(R, 'lg')}</div><div class="sb-dt-strip">${strip}</div><ul class="sb-dt-maps">${maps}</ul></div>`,
    stats: [] as [string, number, number][],
  };
}


// ------------------------------------------------------------------ pages
const PILLS: [string, string, string][] = [
  ['sports', 'Sports Home', 'dash'],
  ['sports/mine', 'Favourites', 'heart'],
  ['sports/live', 'Live Betting', 'live'],
  ['sports/trending', 'Trending', 'fire'],
  ['sports/my-bets', 'My Bets', 'bets'],
];
function top(current: string) {
  const live = fixtures().filter((f) => f.status === 'live').length;
  return `<div class="sb-top">
    <nav class="sb-pills" aria-label="Sports">${PILLS.map(([v, label, ic]) => `<button type="button" class="${v === current ? 'on' : ''}" data-view="${v}">${icon(ic)}<span>${label}</span>${v === 'sports/live' && live ? `<em>${live}</em>` : ''}</button>`).join('')}</nav>
  </div>`;
}
const COUNTRY_FLAG: Record<string, string> = { Portugal: 'pt', Netherlands: 'nl', Europe: 'eu', England: 'gb', Spain: 'es', Italy: 'it', Germany: 'de', France: 'fr', USA: 'us', Mexico: 'mx', Australia: 'au', Brazil: 'br', Argentina: 'ar', Japan: 'jp', Turkey: 'tr' };
/** a league's mark on game cards: its country's flag (Europe's for UEFA), the sport for US leagues and anything without one */
const lgMark = (l: League, sport: string) => {
  const f = l.country !== 'USA' ? flagSvg(COUNTRY_FLAG[l.country] ?? '') : '';
  return f ? `<span class="sb-flag">${f}</span>` : c.svg(SPORT_ICON[sport]!);
};
const leagueMark = (l: League) => {
  const f = flagSvg(COUNTRY_FLAG[l.country] ?? '');
  return f ? `<span class="sb-flag">${f}</span>` : `<span class="sb-flag sp">${c.svg(SPORT_ICON[l.sport]!)}</span>`;
};
/** a sport's leagues: All, the biggest few as chips, and every league in a searchable menu grouped by country
 *  (soccer will have hundreds once the live feed is in) */
function leagueTiles(sport?: string, current?: string) {
  const ls = (board?.leagues ?? []).filter((l) => !sport || l.sport === sport);
  if (ls.length < 2) return '';
  const top = [...ls].sort((x, y) => y.games - x.games).slice(0, 4);
  const cur = ls.find((l) => l.id === current);
  if (cur && !top.includes(cur)) top.splice(3, 1, cur);
  // flags only help when the leagues come from different countries
  const flags = new Set(ls.map((l) => l.country)).size > 1;
  const chip = (l: League) => `<button type="button" class="sb-tile${current === l.id ? ' on' : ''}" data-view="sports/${l.sport}/${l.id}">${flags ? leagueMark(l) : `<span class="sb-flag sp">${c.svg(SPORT_ICON[l.sport]!)}</span>`}${c.esc(l.short.length <= 12 ? l.short : l.name)}${l.live ? '<i class="sb-dot" aria-label="Live now"></i>' : ''}</button>`;
  const byCountry = new Map<string, League[]>();
  for (const l of [...ls].sort((x, y) => x.country.localeCompare(y.country) || y.games - x.games)) byCountry.set(l.country, [...(byCountry.get(l.country) ?? []), l]);
  const menu = `<div class="sb-lpop" data-sb-lpop hidden><div class="sb-lsr"><label>${c.svg('search')}<input data-sb-lq placeholder="Search leagues or countries" autocomplete="off"></label><button type="button" class="sb-ib" data-sb-lclose aria-label="Close">${c.svg('close')}</button></div><div class="sb-lls">${[...byCountry.entries()]
    .map(([country, list]) => `<section data-country="${c.esc(country.toLowerCase())}"><h4>${c.esc(country)}</h4>${list.map((l) => `<button type="button" class="sb-lr${current === l.id ? ' on' : ''}${!l.games && !boardWaiting() ? ' none' : ''}" data-view="sports/${l.sport}/${l.id}" data-name="${c.esc(l.name.toLowerCase())}">${leagueMark(l)}<span>${c.esc(l.name)}</span>${l.live ? `<em>${l.live} live</em>` : ''}<small>${boardWaiting() ? '…' : l.games || 'No games'}</small></button>`).join('')}</section>`)
    .join('')}<p class="sb-lnone" hidden>No leagues match.</p></div></div>`;
  return `<div class="sb-tiles">${sport ? `<button type="button" class="sb-tile${!current ? ' on' : ''}" data-view="sports/${sport}">All</button>` : ''}${top.map(chip).join('')}
    ${ls.length <= top.length ? '' : `<span class="sb-lwrap"><button type="button" class="sb-tile sb-lall" data-sb-lmenu aria-haspopup="dialog">All leagues<small>${ls.length}</small>${c.svg('down', 'ic')}</button>${menu}</span>`}</div>`;
}
function leagueBoard(l: League, list: FeedFixture[], limit = 4) {
  if (!list.length) return '';
  const star = starred.has(l.id);
  return `<section class="sb-board">
    <header class="sb-bh"><button type="button" class="sb-bt" data-view="sports/${l.sport}/${l.id}">${c.svg(SPORT_ICON[l.sport]!)}<b>${c.esc(l.name)}</b><span>${c.esc(l.country)}</span></button>
      <button type="button" class="sb-star${star ? ' on' : ''}" data-sb-star="${l.id}" aria-label="${star ? 'Remove from Favourites' : 'Add to Favourites'}" aria-pressed="${star}">${c.svg('heart')}</button>
      ${list.length > limit ? `<button type="button" class="sb-all" data-view="sports/${l.sport}/${l.id}">See all ${list.length}</button>` : ''}</header>
    <div class="sb-list">${list.slice(0, limit).map((f) => gameCard(f, false)).join('')}</div>
  </section>`;
}
function byDay(list: FeedFixture[]) {
  return byDayGroups(list).join('');
}
function byDayGroups(list: FeedFixture[]) {
  const groups = new Map<string, FeedFixture[]>();
  for (const f of list) {
    const k = f.status === 'live' ? 'live' : dayKey(f.start);
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  return [...groups.entries()]
    .map(([k, fs]) => `<section class="sb-day"><h3>${k === 'live' ? '<span class="sb-live"><i></i>Live now</span>' : c.esc(dayTitle(fs[0]!.start))}</h3><div class="sb-list">${fs.map((f) => gameCard(f)).join('')}</div></section>`);
}
function empty(title: string, text: string, cta = '', icon = 'sports') {
  return `<div class="sb-empty">${c.svg(icon)}<b>${c.esc(title)}</b><span>${c.esc(text)}</span>${cta}</div>`;
}
/** the games worth a headline: live first, then the closest calls in the biggest leagues starting soon */
const LEAGUE_PRI: Record<string, number> = { nfl: 0.3, nba: 0.2, epl: 0.18, nhl: 0.1, laliga: 0.12, seriea: 0.08, bundesliga: 0.08 };
function featuredList(sport?: string, league?: string) {
  const fs = fixtures().filter((f) => open(f) && (!sport || f.sport === sport) && (!league || f.league === league));
  const score = (f: FeedFixture) => (f.status === 'live' ? 1 : 0) + (LEAGUE_PRI[f.league] ?? 0) + (0.5 - Math.abs((f.chance[0] ?? 0.5) - (f.sport === 'soccer' ? (f.chance[2] ?? 0.5) : 1 - (f.chance[0] ?? 0.5))) / 2) - (f.status === 'upcoming' ? Math.max(0, f.start - simNow()) / (48 * 3_600_000) : 0);
  return fs.filter((f) => f.status === 'live' || f.start - simNow() < 48 * 3_600_000).sort((a, b) => score(b) - score(a)).slice(0, 5);
}
let heroAt = 0;
let heroScope: [string | undefined, string | undefined] = [undefined, undefined];
const title = (f: FeedFixture, long = true) => (f.sport === 'soccer' || f.sport === 'mma' || f.sport === 'esports' ? `${long ? f.home.name : f.home.short} v ${long ? f.away.name : f.away.short}` : `${long ? f.away.name : f.away.short} @ ${long ? f.home.name : f.home.short}`);
/** Sports Home's headline: the game, each side's chance and price, the chance chart, and arrows to the next game */
function heroCard(sport?: string, league?: string) {
  heroScope = [sport, league];
  const list = featuredList(sport, league);
  if (!list.length) return '';
  heroAt = ((heroAt % list.length) + list.length) % list.length;
  const base = list[heroAt]!;
  const ev = events.get(base.id);
  if (!ev) void loadEvent(base.id);
  const nav = list.length > 1
    ? `<div class="sb-hnav"><button type="button" data-sb-hero="-1" aria-label="Previous game">${c.svg('chevl')}</button><span>${list.map((_, i) => `<i class="${i === heroAt ? 'on' : ''}"></i>`).join('')}</span><button type="button" data-sb-hero="1" aria-label="Next game">${c.svg('chev')}</button></div>`
    : '';
  return matchCard(ev?.fixture ?? base, ev?.history, nav, true);
}
/** a game with each side's chance, its price and the chance chart: Sports Home's headline and the top of a game's page */
function matchCard(f: FeedFixture, history: FeedHistory[] | undefined, nav: string, link: boolean) {
  const lg = leagueOf(f.league);
  const win = f.markets.find((m) => m.id === 'ml' || m.id === '1x2');
  const sides: { t: FeedFixture['home'] | null; i: number; o?: FeedOutcome }[] =
    f.sport === 'soccer'
      ? [{ t: f.home, i: 0, o: win?.outcomes[0] }, { t: null, i: 1, o: win?.outcomes[1] }, { t: f.away, i: 2, o: win?.outcomes[2] }]
      : [{ t: f.away, i: 1, o: win?.outcomes[1] }, { t: f.home, i: 0, o: win?.outcomes[0] }];
  const rows = sides
    .map(({ t, i, o }) => {
      const k = o ? pickKey(f.id, o.id) : '';
      const sc = f.score && t ? `<b class="sb-hs">${f.score[t === f.home ? 'home' : 'away']}</b>` : '';
      const won = f.status === 'final' && f.chance[i] === 1;
      return `<div class="sb-hr">${f.status === 'final' ? '' : swatch(f, i, f.chance)}${t ? badge(t) : '<span class="sb-bd sb-dbd" aria-hidden="true"></span>'}<span class="sb-hn"><span class="nm-l">${t ? c.esc(t.name) : 'Draw'}</span><span class="nm-s">${t ? c.esc(t.short) : 'Draw'}</span></span>${sc}${f.status === 'final' ? (won ? '<span class="sb-won">Won</span>' : '') : `<span class="sb-hp">${pctOf(f.chance[i] ?? 0)}</span>`}${
        o && win ? `<button type="button" class="sb-hb${inSlip(k) ? ' on' : ''}${win.suspended ? ' susp' : ''}" data-pick="${c.esc(k)}">${win.suspended ? c.svg('lock') : odds(o.price)}</button>` : ''
      }</div>`;
    })
    .join('');
  const head = link ? `<button type="button" data-view="sports/event/${c.esc(f.id)}">${c.esc(title(f))}</button>` : c.esc(title(f));
  return `<article class="sb-hero sb-lit${f.status === 'live' ? ' is-live' : ''}${link ? '' : ' sb-hero-ev'}" data-sb-feat="${c.esc(f.id)}"${link ? ' data-sb-hero-card' : ' data-sb-ev-card'}>
    <div class="sb-hl">
      <div class="sb-hm">${statusLine(f)}${lg ? `<button type="button" class="sb-lg sb-lglink" data-view="sports/${f.sport}/${lg.id}">${c.esc(lg.name)}</button>` : ''}</div>
      <h2 class="sb-ht">${head}</h2>
      <div class="sb-hrs">${rows}</div>
      ${link || nav ? `<div class="sb-hf">${link ? `<button type="button" class="sb-more" data-view="sports/event/${c.esc(f.id)}">All markets${c.svg('chev', 'ic')}</button>` : ''}${nav}</div>` : ''}
    </div>
    ${f.status === 'final' ? '' : `<div class="sb-chart sb-hch" data-sb-chart="${c.esc(f.id)}">${history ? chartSvg(f, history) : ''}</div>`}
  </article>`;
}
/** an outright: the favourites with their chance and price, the rest a tap away */
function futureCard(fu: FeedFuture, limit = 4) {
  const lg = leagueOf(fu.league);
  const rows = fu.outcomes
    .slice(0, limit)
    .map((o) => {
      const k = pickKey(fu.id, o.id);
      const mv = Math.round(o.move * 1000) / 10;
      return `<div class="sb-fr">${futMark(o, 'sm')}<span class="sb-fn">${c.esc(o.player || o.pair ? futName(o) : o.team.short)}</span>${Math.abs(mv) >= 0.1 ? `<span class="sb-fm ${mv > 0 ? 'up' : 'down'}">${mv > 0 ? '▲' : '▼'} ${Math.abs(mv).toFixed(1)}</span>` : ''}${oddsFmt === 'percent' ? '' : `<span class="sb-fp">${o.chance < 0.01 ? '<1%' : pctOf(o.chance)}</span>`}<button type="button" class="sb-c sb-fc${inSlip(k) ? ' on' : ''}" data-pick="${c.esc(k)}"><b>${odds(o.price)}</b></button></div>`;
    })
    .join('');
  return `<article class="sb-fut sb-lit" data-sb-fut="${c.esc(fu.id)}"><header>${lg ? `<button type="button" class="sb-fh sb-lglink" data-view="sports/${fu.sport}/${lg.id}">${lgMark(lg, fu.sport)}${c.esc(lg.short)}</button>` : `<span class="sb-fh">${c.svg(SPORT_ICON[fu.sport]!)}</span>`}<b>${c.esc(fu.name)}</b></header><div class="sb-frs">${rows}</div>${fu.outcomes.length > limit ? `<button type="button" class="sb-fall" data-sb-fut-all="${c.esc(fu.id)}">All ${fu.outcomes.length} ${futNoun(fu)}${c.svg('chev', 'ic')}</button>` : ''}</article>`;
}
/** a whole outright on the Futures tab: every team in a wide grid, the favourites first, the rest behind Show all */
const futOpen = new Set<string>();
function futureFull(fu: FeedFuture) {
  const all = futOpen.has(fu.id);
  const list = all ? fu.outcomes : fu.outcomes.slice(0, 12);
  const lg = leagueOf(fu.league);
  const max = fu.outcomes[0]?.chance || 1;
  const rows = list
    .map((o, i) => {
      const k = pickKey(fu.id, o.id);
      const mv = Math.round(o.move * 1000) / 10;
      return `<div class="sb-ffr"><span class="sb-ffn">${i + 1}</span>${futMark(o, 'sm')}<span class="sb-fft"><b${o.player && !/^#3a3f4a$/i.test(o.team.color) ? ` title="${c.esc(o.team.name)}"` : ''}>${c.esc(futName(o))}</b><span class="sb-ffb"><i style="width:${Math.max(2, (o.chance / max) * 100)}%"></i></span></span><span class="sb-ffp">${oddsFmt === 'percent' ? '' : o.chance < 0.01 ? '<1%' : pctOf(o.chance)}${Math.abs(mv) >= 0.1 ? `<small class="${mv > 0 ? 'up' : 'down'}">${mv > 0 ? '▲' : '▼'}${Math.abs(mv).toFixed(1)}</small>` : ''}</span><button type="button" class="sb-c sb-fc${inSlip(k) ? ' on' : ''}" data-pick="${c.esc(k)}"><b>${odds(o.price)}</b></button></div>`;
    })
    .join('');
  // folds like the event page's market cards: tap the header to close or open it (remembered as you browse)
  const shut = !(mkOpen.get(`fut:${fu.id}`) ?? true);
  return `<article class="sb-ffull${shut ? ' shut' : ''}" data-fold="fut:${c.esc(fu.id)}"><header>${lg ? `<button type="button" class="sb-tcl sb-lglink" data-view="sports/${fu.sport}/${lg.id}">${lgMark(lg, fu.sport)}${c.esc(lg.name)}</button>` : `<span class="sb-tcl">${c.svg(SPORT_ICON[fu.sport]!)}</span>`}<h3>${c.esc(fu.name)}</h3><small>${fu.outcomes.length} ${futNoun(fu)}</small></header><div class="fold"><div class="fold-in"><div class="sb-ffg">${rows}</div>${fu.outcomes.length > 12 ? `<button type="button" class="sb-fall" data-sb-fut-more="${c.esc(fu.id)}">${all ? 'Show fewer' : `Show all ${fu.outcomes.length}`}${c.svg(all ? 'chevl' : 'chev', 'ic')}</button>` : ''}</div></div></article>`;
}
/** a small game card for the shelves: who's playing, the score or start, each side's chance and price */
function miniCard(f: FeedFixture) {
  const win = f.markets.find((m) => m.id === 'ml' || m.id === '1x2');
  const lg = leagueOf(f.league);
  const sides: [FeedFixture['home'], number, FeedOutcome | undefined][] = f.sport === 'soccer' ? [[f.home, 0, win?.outcomes[0]], [f.away, 2, win?.outcomes[2]]] : [[f.away, 1, win?.outcomes[1]], [f.home, 0, win?.outcomes[0]]];
  const rows = sides
    .map(([t, i, o]) => {
      const k = o ? pickKey(f.id, o.id) : '';
      return `<div class="sb-mr">${badge(t, 'sm')}<span class="sb-mn">${c.esc(t.short)}</span>${f.score ? `<b class="sb-ms2">${f.score[t === f.home ? 'home' : 'away']}</b>` : `<span class="sb-mp">${pctOf(f.chance[i] ?? 0)}</span>`}${o && win ? `<button type="button" class="sb-c sb-mc${inSlip(k) ? ' on' : ''}${win.suspended ? ' susp' : ''}" data-pick="${c.esc(k)}"><b>${win.suspended ? c.svg('lock') : odds(o.price)}</b></button>` : ''}</div>`;
    })
    .join('');
  const draw = f.sport === 'soccer' && win?.outcomes[1] ? `<button type="button" class="sb-draw2${inSlip(pickKey(f.id, win.outcomes[1].id)) ? ' on' : ''}" data-pick="${c.esc(pickKey(f.id, win.outcomes[1].id))}">Draw <b>${odds(win.outcomes[1].price)}</b></button>` : '';
  return `<article class="sb-mini sb-lit${f.status === 'live' ? ' is-live' : ''}" data-sb-fx="${c.esc(f.id)}" data-mini><div class="sb-mm" data-view="sports/event/${c.esc(f.id)}" role="link" tabindex="0">${statusLine(f)}${lg ? `<button type="button" class="sb-lg sb-lglink" data-view="sports/${f.sport}/${lg.id}">${c.esc(lg.short)}</button>` : ''}${c.svg('chev', 'ic')}</div>${rows}${draw}</article>`;
}
function shelf(icon: string, name: string, list: FeedFixture[], all: string) {
  if (!list.length) return '';
  return `<section class="sb-shelf"><header class="sb-bh"><button type="button" class="sb-bt" data-view="${all}">${icon}<b>${c.esc(name)}</b>${c.svg('chev', 'ic sb-bchev')}</button><div class="sb-arrows"><button type="button" data-sb-shelf="-1" aria-label="Scroll left">${c.svg('chevl')}</button><button type="button" data-sb-shelf="1" aria-label="Scroll right">${c.svg('chev')}</button></div></header><div class="sb-track">${list.map(miniCard).join('')}</div></section>`;
}
/** the sports themselves, as a rail of big icons (Live first) */
function sportRail(current: string) {
  const live = fixtures().filter((f) => f.status === 'live').length;
  const items = [
    { v: 'sports/live', icon: 'live', label: 'Live', n: live },
    { v: 'sports/my-bets', icon: 'bets', label: 'My Bets', n: 0 },
    ...(board?.sports ?? []).map((s) => ({ v: `sports/${s.id}`, icon: SPORT_ICON[s.id]!, label: s.name, n: 0 })),
  ];
  return `<div class="sb-srw"><button type="button" class="sb-sra l" data-sb-rs="-1" aria-label="Scroll left">${c.svg('chevl')}</button><nav class="sb-srail" aria-label="Sports">${items
    .map((it) => `<button type="button" class="sb-si${current === it.v || current.startsWith(`${it.v}/`) ? ' on' : ''}" data-view="${it.v}"><span class="sb-sic">${icon(it.icon)}${it.n ? `<em>${it.n}</em>` : ''}</span><span>${c.esc(it.label)}</span></button>`)
    .join('')}</nav><button type="button" class="sb-sra r" data-sb-rs="1" aria-label="Scroll right">${c.svg('chev')}</button></div>`;
}
/** the sports rail sticks under the site header once the page scrolls to it, and tightens to a single slim row */
let stuckQueued = false;
function railStuck() {
  // the sports rail, and a game page's market tabs: both stick under the header, and let go back at the top
  document.querySelectorAll<HTMLElement>('.sb-srw, .sb-evw').forEach((w) => {
    const top = parseFloat(getComputedStyle(w).top) || 0;
    const stuck = w.getBoundingClientRect().top <= top + 0.5 && window.scrollY > 0;
    if (stuck !== w.classList.contains('stuck')) {
      w.classList.toggle('stuck', stuck);
      requestAnimationFrame(railEnds);
    }
  });
}
/** which ends of the sports rail have more to show */
function railEnds() {
  document.querySelectorAll<HTMLElement>('.sb-srw').forEach((w) => {
    const r = w.querySelector<HTMLElement>('.sb-srail')!;
    w.classList.toggle('can-l', r.scrollLeft > 4);
    w.classList.toggle('can-r', r.scrollLeft < r.scrollWidth - r.clientWidth - 4);
  });
}
/** the chance chart, drawn the prediction-market way: the leader a solid line, the rest dashed and dotted, a dot where
 *  each line ends and its % beside it on a faint guide. Lines in SVG (stretched to the box); dots and labels in HTML so
 *  they stay round and sharp at any width */
const DASH = ['', '', ''];
/** each side's line in its team colour, lifted so dark colours read on our dark cards, and kept apart from the other side's */
function hexRgb(h: string) {
  const m = h.replace('#', '');
  const v = m.length === 3 ? m.split('').map((x) => x + x).join('') : m;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
}
const mixW = (rgb: number[], k: number) => rgb.map((x) => Math.round(x + (255 - x) * k));
const lum = (rgb: number[]) => (0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!) / 255;
function lineColors(f: FeedFixture): string[] {
  const base = f.sport === 'soccer' ? [f.home.color, '#8b949e', f.away.color] : [f.home.color, f.away.color];
  const out = base.map((h) => {
    let rgb = hexRgb(h);
    let k = 0;
    while (lum(rgb) < 0.42 && k < 0.7) rgb = mixW(hexRgb(h), (k += 0.1));
    return rgb;
  });
  // two sides too alike: the away side goes much lighter
  const a = out[0]!, b = out.at(-1)!;
  if (Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) < 90) out[out.length - 1] = mixW(b, 0.6);
  return out.map((c2) => `rgb(${c2.join(',')})`);
}

/** a smooth path through points (monotone in x, so no overshoot loops) */
function curve(pts: number[][]) {
  let d = `M${pts[0]![0]!.toFixed(1)} ${pts[0]![1]!.toFixed(1)}`;
  for (let j = 1; j < pts.length; j++) {
    const [x0, y0] = pts[j - 1]!, [x1, y1] = pts[j]!;
    const mx = (x0! + x1!) / 2;
    d += `C${mx.toFixed(1)} ${y0!.toFixed(1)} ${mx.toFixed(1)} ${y1!.toFixed(1)} ${x1!.toFixed(1)} ${y1!.toFixed(1)}`;
  }
  return d;
}
function chartSvg(f: FeedFixture, h: FeedHistory[]) {
  // once a game is on, the day before it is noise: show the run-in and the game
  if (f.status !== 'upcoming') {
    const cut = h.filter((p) => p.t >= f.start - 2 * 3_600_000);
    if (cut.length >= 2) h = cut;
  }
  if (h.length < 2) return '';
  // a calm line: each point eased toward its neighbours (the last stays exact), so play-by-play jitter doesn't read as noise
  if (h.length > 6) {
    const k = Math.max(2, Math.round(h.length / 40));
    h = h.map((pt, j) => {
      if (j === h.length - 1) return pt;
      const lo2 = Math.max(0, j - k), hi2 = Math.min(h.length - 2, j + k);
      const win = h.slice(lo2, hi2 + 1);
      return { t: pt.t, p: pt.p.map((_, i) => win.reduce((a, q) => a + (q.p[i] ?? 0), 0) / win.length) };
    });
  }
  const W = 1000, H = 300;
  const t0 = h[0]!.t, t1 = Math.max(h.at(-1)!.t, t0 + 1);
  const x = (t: number) => ((t - t0) / (t1 - t0)) * W;
  // zoomed to where the lines are (a 20-point window at least), so a move reads as a move
  const all = h.flatMap((pt) => pt.p);
  let lo = Math.max(0, Math.min(...all) - 0.06), hi = Math.min(1, Math.max(...all) + 0.06);
  if (hi - lo < 0.3) {
    const mid = (hi + lo) / 2;
    lo = Math.max(0, mid - 0.15);
    hi = Math.min(1, lo + 0.3);
  }
  const yr = (p: number) => (hi - p) / (hi - lo);
  const y = (p: number) => yr(p) * H;
  const n = h[0]!.p.length;
  const last = h.at(-1)!.p;
  // the leader is solid; the others follow by how likely they are now
  const order = [...Array(n).keys()].sort((a, b) => (last[b] ?? 0) - (last[a] ?? 0));
  const style = (i: number) => DASH[Math.min(DASH.length - 1, order.indexOf(i))]!;
  const cols = lineColors(f);
  const lines = [...Array(n).keys()]
    .map((i) => {
      const d = curve(h.map((pt) => [x(pt.t), y(pt.p[i] ?? 0)]));
      const lead = order[0] === i;
      return `<path d="${d}" fill="none" stroke="${cols[i]}" stroke-width="${lead ? 2.5 : 2}"${style(i) ? ` stroke-dasharray="${style(i)}"` : ''} stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    })
    .join('');
  const guides = [...Array(n).keys()].map((i) => `<line x1="0" x2="${W}" y1="${y(last[i] ?? 0)}" y2="${y(last[i] ?? 0)}" class="sb-gl"/>`).join('');
  const kick = f.start > t0 && f.start < t1 ? `<line x1="${x(f.start)}" x2="${x(f.start)}" y1="0" y2="${H}" class="sb-ko"/>` : '';
  // labels that would sit on top of each other are nudged apart
  const ys = [...Array(n).keys()].map((i) => ({ i, top: yr(last[i] ?? 0) * 100 })).sort((a, b) => a.top - b.top);
  for (let k = 1; k < ys.length; k++) if (ys[k]!.top - ys[k - 1]!.top < 9) ys[k]!.top = ys[k - 1]!.top + 9;
  // kept inside the chart: if the stack runs off the bottom, it moves back up
  if (ys.length && ys.at(-1)!.top > 98) {
    ys.at(-1)!.top = 98;
    for (let k = ys.length - 2; k >= 0; k--) if (ys[k + 1]!.top - ys[k]!.top < 9) ys[k]!.top = ys[k + 1]!.top - 9;
  }
  const marks = ys
    .map(({ i, top }) => `<i class="sb-cd${order[0] === i ? ' lead' : ''}" style="top:${(yr(last[i] ?? 0) * 100).toFixed(2)}%;background:${cols[i]}"></i><span class="sb-cv" style="top:${top.toFixed(2)}%">${pctOf(last[i] ?? 0)}</span>`)
    .join('');
  const fillD = (() => {
    const i = order[0]!;
    return `${curve(h.map((pt) => [x(pt.t), y(pt.p[i] ?? 0)]))}L${x(h.at(-1)!.t)} ${H}L0 ${H}Z`;
  })();
  const ticks = [0.1, 0.25, 0.5, 0.75, 0.9].filter((v) => v > lo + 0.02 && v < hi - 0.02);
  const grid = ticks.map((v) => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="sb-gr"/>`).join('');
  const axis = ticks.map((v) => `<span class="sb-ax" style="top:${(yr(v) * 100).toFixed(2)}%">${Math.round(v * 100)}%</span>`).join('');
  const fill = `<defs><linearGradient id="sbf-${c.esc(f.id)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cols[order[0]!]}" stop-opacity=".12"/><stop offset="1" stop-color="${cols[order[0]!]}" stop-opacity="0"/></linearGradient></defs><path d="${fillD}" fill="url(#sbf-${c.esc(f.id)})" class="sb-fill"/>`;
  return `<div class="sb-cw" data-chart-of="${c.esc(f.id)}" data-lo="${lo}" data-hi="${hi}" data-t0="${t0}" data-t1="${t1}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Chance to win over time">${fill}${grid}${guides}${kick}${lines}</svg>${axis}${marks}<div class="sb-hov" hidden><i class="sb-hline"></i><span class="sb-ht2"></span></div></div>`;
}
/** hover the chart: a line follows the pointer, each side's dot and chance at that moment, and the time */
function chartHover(cw: HTMLElement, clientX: number) {
  const ev = events.get(cw.dataset.chartOf!);
  if (!ev || ev.history.length < 2) return;
  const r = cw.getBoundingClientRect();
  const fx = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  const t0 = Number(cw.dataset.t0), t1 = Number(cw.dataset.t1), lo = Number(cw.dataset.lo), hi = Number(cw.dataset.hi);
  const t = t0 + fx * (t1 - t0);
  const h = ev.history;
  let i = h.findIndex((p) => p.t >= t);
  if (i < 0) i = h.length - 1;
  const pt = h[i]!;
  const f = ev.fixture;
  const names = f.sport === 'soccer' ? [f.home.short, 'Draw', f.away.short] : [f.home.short, f.away.short];
  const hov = cw.querySelector<HTMLElement>('.sb-hov')!;
  hov.hidden = false;
  const x = ((pt.t - t0) / (t1 - t0)) * 100;
  hov.style.left = `${x}%`;
  hov.querySelectorAll('.sb-hd').forEach((d) => d.remove());
  pt.p.forEach((p, k) => {
    const d = document.createElement('i');
    d.className = 'sb-hd';
    d.style.background = lineColors(f)[k] ?? '';
    d.style.top = `${((hi - p) / (hi - lo)) * 100}%`;
    hov.appendChild(d);
    void k;
  });
  const when2 = new Date(pt.t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  hov.querySelector('.sb-ht2')!.innerHTML = `<small>${c.esc(when2)}</small>${pt.p.map((p, k) => `<span>${c.esc(names[k] ?? '')} <b>${pctOf(p)}</b></span>`).join('')}`;
  hov.classList.toggle('flip', x > 60);
}
/** the legend's swatch: the same line style the chart draws for that side */
function swatch(f: FeedFixture, i: number, chance: number[]) {
  const order = [...chance.keys()].sort((a, b) => (chance[b] ?? 0) - (chance[a] ?? 0));
  const k = order.indexOf(i);
  void k;
  return `<i class="sb-sw2" style="background:${lineColors(f)[i]}" aria-hidden="true"></i>`;
}
function spark(ps: number[] | undefined) {
  if (!ps || ps.length < 2) return '';
  const lo = Math.min(...ps), hi = Math.max(...ps), span = Math.max(0.02, hi - lo);
  const d = ps.map((p, i) => `${i ? 'L' : 'M'}${((i / (ps.length - 1)) * 56).toFixed(1)} ${(20 - ((p - lo) / span) * 16).toFixed(1)}`).join('');
  return `<svg class="sb-spk" viewBox="0 -2 56 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function until(t: number) {
  const m = Math.max(0, Math.round((t - simNow()) / 60_000));
  return m < 60 ? `in ${m}m` : m < 24 * 60 ? `in ${Math.floor(m / 60)}h ${m % 60}m` : when(t);
}
function rail(sport?: string, league?: string) {
  const fs = fixtures().filter((f) => f.status === 'upcoming' && (!sport || f.sport === sport) && (!league || f.league === league));
  const movers = fs
    .filter((f) => f.move !== undefined && f.spark)
    .sort((a, b) => Math.abs(b.move!) - Math.abs(a.move!))
    .slice(0, 5);
  const soon = fs.slice(0, 5);
  const item = (f: FeedFixture, right: string, sub: string) => `<button type="button" class="sb-ri" data-view="sports/event/${c.esc(f.id)}"><span class="sb-rb">${badge(f.away, 'sm')}${badge(f.home, 'sm')}</span><span class="sb-rt"><b>${c.esc(title(f, false))}</b><small>${sub}</small></span>${right}</button>`;
  const mv = (f: FeedFixture) => {
    // who the move favours, by how much, and the line it took
    const m = f.move!;
    const t = m >= 0 ? f.home : f.away;
    const ps = m >= 0 ? f.spark : f.spark?.map((p) => 1 - p);
    return `<span class="sb-mv">${spark(ps)}<span><small>${c.esc(t.abbr)}</small> +${Math.abs(Math.round(m * 100))}%</span></span>`;
  };
  return `<aside class="sb-rail">
    ${movers.length ? `<section class="sb-rc"><h3>${c.svg('trending')}Top movers</h3>${movers.map((f) => item(f, mv(f), `${c.esc(leagueOf(f.league)?.short ?? '')} · ${c.esc(when(f.start))}`)).join('')}</section>` : ''}
    ${soon.length ? `<section class="sb-rc"><h3>${c.svg('clock')}Starting soon</h3>${soon.map((f) => item(f, `<span class="sb-rp">${c.esc(until(f.start))}</span>`, `${c.esc(leagueOf(f.league)?.short ?? '')}`)).join('')}</section>` : ''}
  </aside>`;
}
function home() {
  const fs = fixtures().filter(open);
  const live = fs.filter((f) => f.status === 'live');
  const soon = fs.filter((f) => f.status === 'upcoming').slice(0, 12);
  // your leagues come first, then the rest
  const boards = [...(board?.leagues ?? [])]
    .sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)))
    .map((l) => leagueBoard(l, fs.filter((x) => x.league === l.id && x.status === 'upcoming'), 3))
    .join('');
  const bst = boostsOf().slice(0, 6), pls = parlaysOf().slice(0, 3);
  return `${trendingRow()}
    ${live.length ? shelf('<span class="sb-live"><i></i></span>', 'Live now', live, 'sports/live') : shelf(c.svg('clock'), 'Starting soon', soon, 'sports/soon')}
    ${bst.length ? `<section class="sb-shelf"><header class="sb-bh"><button type="button" class="sb-bt" data-view="sports/boosts"><b>Odds boosts</b>${c.svg('chev', 'ic sb-bchev')}</button></header><div class="sb-grid3">${bst.slice(0, 3).map(boostCard).join('')}</div></section>` : ''}
    ${pls.length ? `<section class="sb-shelf"><header class="sb-bh"><button type="button" class="sb-bt" data-view="sports/parlays"><b>Popular parlays</b>${c.svg('chev', 'ic sb-bchev')}</button></header><div class="sb-grid3">${pls.map(parlayCard).join('')}</div></section>` : ''}
    ${futuresOf().length ? `<section class="sb-shelf"><header class="sb-bh"><span class="sb-bt"><b>Futures</b></span></header><div class="sb-grid2">${futuresOf().filter((f) => ['nfl', 'nba', 'epl', 'nhl'].includes(f.league)).map((fu) => futureCard(fu)).join('')}</div></section>` : ''}
    ${boards}`;
}
/** which market view a sport page shows (Games, Live, Spreads, Totals or Futures) and how games are sorted */
let sportView = 'games';
type SortKey = 'time' | 'close' | 'movers';
let sportSort: SortKey = 'time' as SortKey;
let sportViewFor = '';
const SORTS: [SortKey, string][] = [['time', 'Start time'], ['close', 'Closest calls'], ['movers', 'Biggest movers']];
let gDraft = 'time' as SortKey;
let gClose: (() => void) | null = null;
const gFilterHtml = () => `<div class="lo sb-fpop"><h2>Filter and sort</h2>
    <div class="fb-sec"><small>Sort games by</small><div class="fb-chips">${SORTS.map(([k, l]) => `<button type="button" class="fb-chip${gDraft === k ? ' on' : ''}" data-sb-gfd="${k}">${c.esc(l)}</button>`).join('')}</div></div>
    <div class="lo-btns"><button type="button" class="lo-cancel" data-sb-gfclear>Clear</button><button type="button" class="lo-go" data-sb-gfgo>Show games</button></div></div>`;
function sorted(list: FeedFixture[]) {
  if (sportSort === 'close') return [...list].sort((a, b) => Math.abs(a.chance[0]! - 0.5) - Math.abs(b.chance[0]! - 0.5));
  if (sportSort === 'movers') return [...list].sort((a, b) => Math.abs(b.move ?? 0) - Math.abs(a.move ?? 0));
  return list;
}
/** a game shown by one market (the Spreads and Totals views): the two sides with their line and price */
function lineCard(f: FeedFixture, mid: 'spread' | 'total' | 'btts') {
  const m = f.markets.find((x) => x.id === mid);
  if (!m) return '';
  const lg = leagueOf(f.league);
  const rows = m.outcomes
    .map((o) => {
      const k = pickKey(f.id, o.id);
      const side = o.id.endsWith(':h') ? f.home : o.id.endsWith(':a') ? f.away : null;
      return `<div class="sb-fr">${side ? badge(side, 'sm') : ''}<span class="sb-fn">${c.esc(side ? side.short : o.label)} ${o.line !== undefined ? `<small>${c.esc(mid === 'total' ? String(o.line) : lineText(mid, o))}</small>` : ''}</span><span class="sb-fp">${pctOf(o.chance)}</span><button type="button" class="sb-c sb-fc${inSlip(k) ? ' on' : ''}${m.suspended ? ' susp' : ''}" data-pick="${c.esc(k)}"><b>${m.suspended ? c.svg('lock') : odds(o.price)}</b></button></div>`;
    })
    .join('');
  return `<article class="sb-fut sb-lit" data-sb-fx="${c.esc(f.id)}" data-line="${mid}"><div class="sb-mm" data-view="sports/event/${c.esc(f.id)}" role="link" tabindex="0">${statusLine(f)}${lg ? `<button type="button" class="sb-lg sb-lglink" data-view="sports/${f.sport}/${lg.id}">${c.esc(lg.short)}</button>` : ''}${c.svg('chev', 'ic')}</div><b class="sb-lct">${c.esc(title(f, false))}</b><div class="sb-frs">${rows}</div></article>`;
}
function sportPage(sport: string, league?: string) {
  const sp = sportOf(sport);
  const lg = league ? leagueOf(league) : undefined;
  if (!sp || (league && !lg)) return empty('Nothing here', 'That sport or league isn’t on the board.', '<button type="button" class="sb-btn" data-view="sports">Sports Home</button>');
  const key = `${sport}/${league ?? ''}`;
  if (sportViewFor !== key) {
    sportViewFor = key;
    sportView = 'games';
  }
  const list = sorted(fixtures().filter((f) => f.sport === sport && (!league || f.league === league) && open(f)));
  const live = list.filter((f) => f.status === 'live');
  const futs = futuresOf(sport, league);
  const soccer = sport === 'soccer';
  const views: [string, string, number][] = [
    ['games', 'Games', list.length],
    ['live', 'Live', live.length],
    [soccer ? 'goals' : 'spreads', soccer ? 'Goals' : sport === 'hockey' ? 'Puck line' : 'Spreads', 0],
    [soccer ? 'btts' : 'totals', soccer ? 'Both teams score' : 'Totals', 0],
    ['futures', 'Futures', futs.length],
    ['parlays', 'Parlays', 0],
    ['boosts', 'Odds boosts', boostsOf(sport, league).length],
  ];
  const title2 = lg ? lg.name : sp.name;
  const star = lg ? heart(lg.id, lg.name) : heart('sp:' + sport, sp.name);
  // the same Filter button as everywhere else (My Bets, Parlays): it opens the Filter and sort pop-up
  const sortMenu = `<button type="button" class="sb-bfb ico${sportSort !== 'time' ? ' set' : ''}" data-sb-gfpop aria-haspopup="dialog" aria-label="Filter and sort: ${c.esc(SORTS.find((x) => x[0] === sportSort)![1])}" title="Filter and sort">${FILTER_SVG}${sportSort !== 'time' ? '<i>1</i>' : ''}</button>`;
  const head = `<header class="sb-ph"><h1>${c.esc(title2)}${sportView !== 'games' ? `<span> · ${c.esc(views.find((v) => v[0] === sportView)?.[1] ?? '')}</span>` : ''}</h1>${star}</header>
    <nav class="sb-views" aria-label="Markets">${views.map(([k, l, n]) => `<button type="button" class="${k === sportView ? 'on' : ''}" data-sb-v="${k}">${k === 'live' && n ? '<i class="sb-ldot"></i>' : ''}${l}${(k === 'futures' || k === 'boosts') && n ? `<small>${n}</small>` : ''}</button>`).join('')}${sportView === 'games' || sportView === 'spreads' || sportView === 'totals' || sportView === 'goals' || sportView === 'btts' ? sortMenu : ''}</nav>
    ${leagueTiles(sport, league)}`;
  const grid = (cards: string[]) => (cards.filter(Boolean).length ? `<div class="sb-grid2">${cards.join('')}</div>` : empty('Nothing here right now', 'Check back once more games are scheduled.'));
  let body = '';
  if (sportView === 'live') body = live.length ? byDay(live) : empty('Nothing live right now', 'Games appear here the moment they start.');
  else if (sportView === 'spreads' || sportView === 'goals') body = grid(list.map((f) => lineCard(f, soccer ? 'total' : 'spread')));
  else if (sportView === 'totals' || sportView === 'btts') body = grid(list.map((f) => lineCard(f, soccer ? 'btts' : 'total')));
  else if (sportView === 'parlays') body = parlaysPage(sport, league);
  else if (sportView === 'boosts') body = boostsOf(sport, league).length ? `<div class="sb-grid3">${boostsOf(sport, league).map(boostCard).join('')}</div>` : empty('No boosts right now', 'New boosts land every day.');
  else if (sportView === 'futures') body = futs.length ? `<div class="sb-fulls">${futs.map(futureFull).join('')}</div>` : empty('No futures yet', 'Season winners appear here.');
  else {
    // games: the headline game, the first day, the futures, then the rest of the week
    const groups = byDayGroups(list);
    const hero = trendingRow(sport, league);
    body = list.length
      ? `${hero}${groups[0] ?? ''}${futs.length ? `<section class="sb-shelf"><header class="sb-bh"><button type="button" class="sb-bt" data-sb-v="futures"><b>Futures</b>${c.svg('chev', 'ic sb-bchev')}</button></header><div class="sb-grid2">${futs.slice(0, 4).map((fu) => futureCard(fu)).join('')}</div></section>` : ''}${groups.slice(1).join('')}`
      : boardWaiting() ? `<div class="sk-list">${sk('sk-game', 4)}</div>` : empty('No games right now', 'New games are added as soon as they’re scheduled.', '', SPORT_ICON[sport]);
  }
  return head + body;
}
/** Live and Starting Soon: one chip per sport that has games here, with how many, to narrow the list */
let listSport = 'all';
function sportChips(list: FeedFixture[]) {
  const by = new Map<string, number>();
  for (const f of list) by.set(f.sport, (by.get(f.sport) ?? 0) + 1);
  if (by.size < 2) return '';
  const order = (board?.sports ?? []).map((x) => x.id).filter((id) => by.has(id));
  const chip = (id: string, label: string, n: number, ic?: string) => `<button type="button" class="sb-tile${listSport === id ? ' on' : ''}" data-sb-ls="${id}">${ic ? `<span class="sb-flag sp">${c.svg(ic)}</span>` : ''}${c.esc(label)}<small>${n}</small></button>`;
  return `<div class="sb-tiles sb-lsr">${chip('all', 'All', list.length)}${order.map((id) => chip(id, SPORT_NAME[id] ?? id, by.get(id)!, SPORT_ICON[id])).join('')}</div>`;
}
const bySport = (list: FeedFixture[]) => (listSport === 'all' || !list.some((f) => f.sport === listSport) ? list : list.filter((f) => f.sport === listSport));
function listPage(kind: 'live' | 'soon' | 'mine' | 'trending') {
  const fs = fixtures().filter(open);
  if (kind === 'live') {
    const all = fs.filter((f) => f.status === 'live');
    const live = bySport(all);
    return `<header class="sb-ph"><h1>Live Betting</h1></header>${sportChips(all)}${live.length ? groupByLeague(live) : empty('Nothing live right now', 'Games appear here the moment they kick off.', '<button type="button" class="sb-btn" data-view="sports/soon">See what’s starting soon</button>')}`;
  }
  if (kind === 'soon') {
    const all = fs.filter((f) => f.status === 'upcoming' && f.start - simNow() < 6 * 3_600_000);
    const soon = bySport(all);
    return `<header class="sb-ph">${c.svg('clock')}<h1>Starting Soon</h1></header>${sportChips(all)}${soon.length ? byDay(soon) : empty('Nothing in the next few hours', 'Check back later or browse a sport.', '<button type="button" class="sb-btn" data-view="sports">Sports Home</button>')}`;
  }
  if (kind === 'trending') {
    const t = fs.filter((f) => f.move !== undefined).sort((a, b) => Math.abs(b.move!) - Math.abs(a.move!)).slice(0, 12);
    return `<header class="sb-ph">${c.svg('fire')}<h1>Trending</h1><p>The games whose prices moved most.</p></header>${t.length ? `<div class="sb-list">${t.map((f) => gameCard(f)).join('')}</div>` : empty('Nothing moving yet', 'Prices are steady right now.')}`;
  }
  return mySportsPage(fs);
}
function starName(id: string) {
  if (id.startsWith('sp:')) return SPORT_NAME[id.slice(3)] ?? 'Sport';
  if (id.startsWith('ev:')) {
    const f = fixtureNow(id.slice(3));
    return f ? title(f, false) : 'Game';
  }
  return leagueOf(id)?.name ?? 'League';
}
const heart = (id: string, label: string) => `<button type="button" class="sb-star${starred.has(id) ? ' on' : ''}" data-sb-star="${c.esc(id)}" aria-label="${starred.has(id) ? `Remove ${c.esc(label)} from Favourites` : `Add ${c.esc(label)} to Favourites`}" aria-pressed="${starred.has(id)}">${c.svg('heart')}</button>`;
let myFilter: 'all' | 'games' | 'leagues' | 'sports' = 'all';
/** My Sports: what's hearted, filtered by kind: games, leagues, sports */
function mySportsPage(fs: FeedFixture[]) {
  const games = [...starred].filter((x) => x.startsWith('ev:')).map((x) => fs.find((f) => f.id === x.slice(3))).filter((f): f is FeedFixture => !!f && f.status !== 'final');
  const leagues = (board?.leagues ?? []).filter((l) => starred.has(l.id));
  const sports = (board?.sports ?? []).filter((x) => starred.has('sp:' + x.id));
  const tabs: [typeof myFilter, string, number][] = [['all', 'All', games.length + leagues.length + sports.length], ['games', 'Games', games.length], ['leagues', 'Leagues', leagues.length], ['sports', 'Sports', sports.length]];
  const nav = `<nav class="sb-views sb-myv" aria-label="Favourites">${tabs.map(([k, l, n]) => `<button type="button" class="${k === myFilter ? 'on' : ''}" data-sb-my="${k}">${l}${n ? `<small>${n}</small>` : ''}</button>`).join('')}</nav>`;
  const gamesHtml = games.length ? `<section class="sb-mys"><h2 class="sb-myh">${c.svg('heart')}Games</h2><div class="sb-list">${games.sort((a, b) => a.start - b.start).map((f) => gameCard(f)).join('')}</div></section>` : '';
  const leaguesHtml = leagues.map((l) => leagueBoard(l, fs.filter((f) => f.league === l.id), 6)).join('');
  const sportsHtml = sports
    .map((sp) => {
      const lgs = (board?.leagues ?? []).filter((l) => l.sport === sp.id && l.games > 0 && !starred.has(l.id)).sort((a, b) => b.live - a.live || b.games - a.games).slice(0, 3);
      const inner = lgs.map((l) => leagueBoard(l, fs.filter((f) => f.league === l.id), 3)).join('');
      return `<section class="sb-mys"><header class="sb-myh2"><button type="button" class="sb-bt" data-view="sports/${sp.id}">${c.svg(SPORT_ICON[sp.id]!)}<b>${c.esc(sp.name)}</b>${c.svg('chev', 'ic sb-bchev')}</button>${heart('sp:' + sp.id, sp.name)}</header>${inner || empty('Nothing scheduled', `No ${c.esc(sp.name)} games right now.`)}</section>`;
    })
    .join('');
  const none = (what: string, how: string) => empty(what, how);
  let body = '';
  if (myFilter === 'games') body = gamesHtml || none('No games hearted', 'Tap the heart on a game page to follow it here.');
  else if (myFilter === 'leagues') body = leaguesHtml || `${none('No leagues hearted', 'Tap the heart on any league and its games collect here.')}${leagueTiles()}`;
  else if (myFilter === 'sports') body = sportsHtml || none('No sports hearted', 'Tap the heart on a sport’s page to follow all of it here.');
  else body = gamesHtml + leaguesHtml + sportsHtml || `${none('Pick your favourites', 'Heart a game, a league or a whole sport and it collects here.')}${leagueTiles()}`;
  return `<header class="sb-ph">${c.svg('heart')}<h1>Favourites</h1></header>${nav}${body}`;
}
function groupByLeague(list: FeedFixture[]) {
  return (board?.leagues ?? []).map((l) => leagueBoard(l, list.filter((f) => f.league === l.id), 20)).join('');
}
function allPage() {
  const lgOf = (sid: string) => (board?.leagues ?? []).filter((l) => l.sport === sid).sort((x, y) => y.live - x.live || y.games - x.games);
  return `<header class="sb-ph">${c.svg('stack')}<h1>All Sports</h1></header><div class="sb-allg2">${(board?.sports ?? [])
    .map(
      (s) => `<section class="sb-as2"><button type="button" class="sb-as2h" data-view="sports/${s.id}"><span class="sb-as2i">${icon(SPORT_ICON[s.id]!)}</span><span class="sb-as2t"><b>${c.esc(s.name)}</b><small>${s.live ? `<em><i></i>${s.live} live</em> · ` : ''}${s.games} games</small></span>${c.svg('chev', 'ic')}</button>
      <div class="sb-as2l">${lgOf(s.id).map((l) => `<button type="button" class="sb-as2r" data-view="sports/${s.id}/${l.id}">${leagueMark(l)}<span>${c.esc(l.name)}</span>${l.live ? '<i class="lv" aria-label="Live now"></i>' : ''}<em>${l.games}</em></button>`).join('')}</div></section>`,
    )
    .join('')}</div>`;
}
function myBets() {
  if (c.openBets) {
    queueMicrotask(() => c.openBets!());
    return '';
  }
  const pv = myBetsPage();
  if (pv) return pv;
  return `<header class="sb-ph">${c.svg('bets')}<h1>My Bets</h1></header>${empty('No sports bets yet', 'Bets you place on games show here, open and settled.', '<button type="button" class="sb-btn" data-view="sports">Find a game</button>')}`;
}

// ------------------------------------------------------------------ preview wallet: bets placed and settled here, on this device
/** the local preview can't reach the back office, so bets there run against a play balance kept on this device */
type Bet = { id: string; at: number; legs: Pick[]; stake: number; dec: number; boost?: number; sgp?: Record<string, { n: number; f: number }>; status: 'open' | 'won' | 'lost' | 'push' | 'cashout'; settledAt?: number; paid: number; results: Record<string, string> };
const preview = () => !!local;
/**
 * Real mode: the live site's demo, signed in to a sports test account. Bets go to the server and move the real
 * balance; My Bets comes from the server. Anyone else in the demo can browse, and is told betting opens soon.
 */
let realOk: boolean | null = null;
let realFor = '';
async function checkReal() {
  if (!c.demo?.() || !c.signedIn()) return (realOk = false);
  try {
    realOk = (await c.call<{ real: boolean }>('sportsAccess', {})).real;
  } catch {
    realOk = false;
  }
  return realOk;
}
const realMode = () => !!c.demo?.() && c.signedIn() && realOk === true;
let realLoadedAt = 0;
/** fetch the player's server bets; say so when one has settled since the last look, and move the balance */
async function loadRealBets(quiet = false) {
  if (!realMode()) return;
  try {
    const list = await c.call<Bet[]>('sportsMyBets', {});
    const before = new Map(bets.map((b) => [b.id, b.status]));
    let moved = false;
    for (const b of list) {
      const was = before.get(b.id);
      if (!quiet && was === 'open' && b.status !== 'open') {
        moved = true;
        if (b.status === 'lost') c.toast(`${betName(b)} lost. Stake ${usd(b.stake)}`, 'info', { title: 'Bet settled', action: viewBet });
        else if (b.status === 'won') c.toast(`${betName(b)} won ${usd(b.paid - b.stake)}. ${usd(b.paid)} paid to your balance`, 'ok', { title: 'Bet won', action: viewBet });
        else if (b.status === 'push') c.toast(`${betName(b)} pushed: ${usd(b.stake)} back to your balance`, 'ok', { title: 'Bet settled', action: viewBet });
      }
    }
    bets = list;
    realLoadedAt = Date.now();
    if (moved) c.balanceChanged?.();
    if (document.querySelector('.sb-btab')) c.rerender?.();
  } catch {
    /* try again on the next tick */
  }
}
/**
 * this player's sportsbook limits (the house's, narrowed by any set on their account in the back office): the slip
 * shows their largest stake and checks a stake before sending it. Real-money betting only
 */
type MyLim = { minStake: number; maxStake: number; maxPayout: number; live: boolean; parlays: boolean; blocked: boolean };
let myLim: MyLim | null = null;
let myLimAt = 0;
let myLimBusy = false;
function loadMyLim() {
  if (myLimBusy || !realMode() || Date.now() - myLimAt < 60_000) return;
  myLimBusy = true;
  void c.call<MyLim>('sportsMyLimits', { currency: c.currency?.() ?? 'USDT' })
    .then((l) => {
      const was = JSON.stringify(myLim);
      myLim = l;
      myLimAt = Date.now();
      if (JSON.stringify(l) !== was) paintSlip();
    })
    .catch(() => (myLimAt = Date.now() - 45_000))
    .finally(() => (myLimBusy = false));
}
/** the most this player can stake on a bet at this price: their largest stake, or less if the payout cap bites */
const maxFor = (d: number) => (myLim ? Math.floor(Math.min(myLim.maxStake, myLim.maxPayout / Math.max(1.01, d)) * 100) / 100 : Infinity);
/** what's wrong with this slip for this player, before anything is sent (null = fine) */
function limitProblem(reqs: { legs: Pick[]; stake: number }[]) {
  if (!myLim) return null;
  if (myLim.blocked) return 'Sports betting isn’t available on your account. Contact support if you think this is wrong';
  for (const r of reqs) {
    if (r.legs.length > 1 && !myLim.parlays) return 'Parlays aren’t available on your account. Bet your picks as singles';
    if (!myLim.live && r.legs.some((l) => fixtureNow(l.fid)?.status === 'live')) return 'Live betting isn’t available on your account. Bet before the game starts';
    if (r.stake < myLim.minStake) return `The smallest stake is ${usd(myLim.minStake)}`;
    const d = r.legs.length > 1 ? parlayDec() : dec(r.legs[0]!.price);
    if (r.stake > maxFor(d) + 1e-9) return `The most you can stake on this bet is ${usd(maxFor(d))}`;
  }
  return null;
}
/** place the slip on the server: the parlay (if staked) and each staked single; prices re-checked there */
async function placeReal(btn: HTMLElement) {
  type Req = { legs: Pick[]; stake: number };
  const reqs: Req[] = [];
  if (parlayOk() && stakeOf('parlay') > 0) reqs.push({ legs: slip, stake: stakeOf('parlay') });
  for (const p of slip) if ((slip.length === 1 || !parlayOk() || stakeOf(p.key) > 0) && stakeOf(p.key) > 0) reqs.push({ legs: [p], stake: stakeOf(p.key) });
  if (!reqs.length) return;
  if (slip.some((p) => p.suspended)) return c.toast('A price is paused for a moment. Try again in a few seconds', 'info');
  const why = limitProblem(reqs);
  if (why) return c.toast(why, 'info');
  for (const p of slip) delete p.gone;
  btn.setAttribute('disabled', '');
  const placed: Bet[] = [];
  try {
    for (const r of reqs) {
      const out = await c.call<{ placed: true; bet: Bet } | { placed: false; changed: { fid: string; mid: string; side: string; price: number }[]; gone?: { fid: string; mid: string; side: string; why: NonNullable<Pick['gone']> }[] }>('sportsPlace', {
        currency: c.currency?.() ?? 'USDT', stake: r.stake, accept: sbSet.odds, legs: r.legs.map((l) => ({ fid: l.fid, mid: l.mid, side: l.side, price: l.price, ...(l.offer ? { offer: l.offer } : {}) })),
      });
      if (!out.placed && out.gone?.length) {
        // picks the book won't take: marked in the slip, so the player sees which to remove
        for (const g of out.gone) {
          const p = slip.find((x) => x.fid === g.fid && x.mid === g.mid && x.side === g.side);
          if (p) p.gone = g.why;
        }
        keep.set('slip', slip);
        const n = out.gone.length, paused = out.gone.every((g) => g.why === 'paused');
        c.toast(paused ? `${n === 1 ? 'A price is' : `${n} prices are`} paused for a moment. Try again in a few seconds` : `${n === 1 ? 'One pick' : `${n} picks`} can’t be placed. ${n === 1 ? 'It’s' : 'They’re'} marked in your slip: remove ${n === 1 ? 'it' : 'them'} to place the rest`, 'info', { title: placed.length ? 'Some bets were placed' : 'Check your slip' });
        break;
      }
      if (!out.placed) {
        // prices moved and the player's setting doesn't take them: show the new ones in the slip to accept
        for (const ch of out.changed) {
          const p = slip.find((x) => x.fid === ch.fid && x.mid === ch.mid && x.side === ch.side);
          if (p) {
            p.was ??= p.price;
            p.price = ch.price;
          }
        }
        keep.set('slip', slip);
        c.toast(placed.length ? 'Some bets were placed. Prices moved on the rest: check them and place again' : 'Prices moved: check them and place again', 'info');
        break;
      }
      placed.push(out.bet);
    }
  } catch (e) {
    c.toast(e instanceof Error ? e.message : 'That bet wasn’t placed', 'info');
  } finally {
    btn.removeAttribute('disabled');
  }
  if (placed.length) {
    noteLocalBets(placed);
    bets = [...placed, ...bets];
    receipt = { bets: placed, reuse: slip.map((p) => ({ ...p })) };
    const done = new Set(placed.flatMap((b) => b.legs.map((l) => l.key)));
    slip = slip.filter((p) => !done.has(p.key));
    stakes = {};
    saveSlip();
    // the stake comes off first; the rakeback it earned flies once the slip's receipt is closed
    c.balanceChanged?.({ hold: true });
  }
  paintSlip();
}
const signedInSb = () => preview() || c.signedIn();
let pbal = keep.get<number>('pbal', 1000);
let bets: Bet[] = keep.get<Bet[]>('bets', []);
const saveWallet = () => {
  keep.set('pbal', Math.round(pbal * 100) / 100);
  keep.set('bets', bets.slice(0, 200));
  paintBal();
};
function paintBal() {
  if (!preview()) return;
  document.querySelectorAll<HTMLElement>('[data-sb-pbal]').forEach((el) => (el.textContent = usd(pbal)));
  const signin = document.querySelector<HTMLElement>('.hdr [data-signin]');
  if (signin && !document.querySelector('.sb-pbal')) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'sb-pbal';
    pill.dataset.sbMybets = '';
    pill.title = 'Preview balance: bets here stay on this device';
    pill.innerHTML = `<small>${c.demo?.() ? 'Demo' : 'Preview'}</small><b data-sb-pbal>${usd(pbal)}</b>`;
    signin.parentElement?.insertBefore(pill, signin);
  }
}
/** place what's in the slip: a parlay (one bet) or singles (one per staked pick) */
function placeSlip(): Bet[] | null {
  // the practice balance is the local demo's; the live site only ever places on the server
  if (c.demo?.()) return null;
  const out: Bet[] = [];
  const mk = (legs: Pick[], stake: number): Bet => ({ id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), legs: legs.map((l) => ({ ...l })), stake, dec: legsDec(legs), status: 'open', paid: 0, results: {} });
  if (parlayOk() && stakeOf('parlay') > 0) {
    const pb = mk(slip, stakeOf('parlay'));
    pb.boost = boostFor(boostLegs());
    pb.dec = 1 + (pb.dec - 1) * pb.boost;
    out.push(pb);
  }
  for (const p of slip) if ((slip.length === 1 || !parlayOk() || stakeOf(p.key) > 0) && stakeOf(p.key) > 0) out.push(mk([p], stakeOf(p.key)));
  const total = out.reduce((a, b) => a + b.stake, 0);
  if (!total) return null;
  if (slip.some((p) => p.suspended)) {
    c.toast('A price is paused for a moment. Try again in a few seconds', 'info');
    return null;
  }
  if (total > pbal + 1e-9) {
    c.toast(`Not enough balance: that's ${usd(total)} and you have ${usd(pbal)}`, 'info');
    return null;
  }
  pbal -= total;
  bets = [...out, ...bets];
  saveWallet();
  noteLocalBets(out);
  return out;
}
/** settle open bets whose games have finished */
/** a bet in a line: the pick for a single, "3-leg parlay" otherwise */
const betName = (b: Bet) => (b.legs.length === 1 ? `${b.legs[0]!.label}${b.legs[0]!.market ? ` (${b.legs[0]!.market})` : ''}` : `${b.legs.length}-leg parlay`);
const viewBet = { label: 'View bet', run: () => (c.openBets ? c.openBets() : c.go('sports/my-bets')) };
/** a game you have a bet on starts within 15 minutes: say so once, with a way into the game */
const SOON_MS = 15 * 60_000;
const soonSaid = new Set<string>(keep.get<string[]>('soon', []));
function startingSoon() {
  if (!local && !realMode()) return;
  const now = local ? simNow() : Date.now();
  for (const b of bets) {
    if (b.status !== 'open') continue;
    for (const l of b.legs) {
      if (soonSaid.has(l.fid)) continue;
      const f = local ? local.fixture(l.fid) : fixtureNow(l.fid);
      if (!f || f.status !== 'upcoming' || f.start - now > SOON_MS || f.start < now) continue;
      soonSaid.add(l.fid);
      keep.set('soon', [...soonSaid].slice(-200));
      const mins = Math.max(1, Math.round((f.start - now) / 60_000));
      c.toast(`${f.away.name} ${f.sport === 'soccer' ? 'v' : '@'} ${f.home.name} starts in ${mins} min. You have a bet on it`, 'info', { title: 'Your game is about to start', action: { label: 'Watch', run: () => c.go(`sports/event/${f.id}`) } });
    }
  }
}
function settleBets() {
  // the demo: (re)check who's signed in, and load their real bets when they may bet
  if (c.demo?.()) {
    const who = c.signedIn() ? 'in' : 'out';
    if (who !== realFor) {
      realFor = who;
      realOk = null;
      bets = [];
      void checkReal().then((ok) => {
        if (ok) void loadRealBets(true);
      });
    }
  }
  startingSoon();
  if (realMode()) {
    if (Date.now() - realLoadedAt > 4500) void loadRealBets();
    return;
  }
  if (!local || !bets.some((b) => b.status === 'open')) return;
  let changed = false;
  for (const b of bets) {
    if (b.status !== 'open') continue;
    for (const l of b.legs) {
      if (b.results[l.key]) continue;
      const f = local.fixture(l.fid);
      if (!f || f.status !== 'final') continue;
      const r = settlePick(f, l.mid, l.side, l.line);
      if (r) {
        b.results[l.key] = r;
        changed = true;
      }
    }
    const rs = b.legs.map((l) => b.results[l.key]);
    if (rs.includes('lost')) {
      b.status = 'lost';
      b.settledAt = Date.now();
      c.toast(`${betName(b)} lost. Stake ${usd(b.stake)}`, 'info', { title: 'Bet settled', action: viewBet });
    }
    else if (rs.every(Boolean)) {
      const d0 = legsDec(b.legs.filter((l) => b.results[l.key] !== 'push'), b.sgp);
      const d = 1 + (d0 - 1) * (b.boost ?? 1);
      b.status = rs.every((r) => r === 'push') ? 'push' : 'won';
      b.paid = Math.round(b.stake * d * 100) / 100;
      b.settledAt = Date.now();
      pbal += b.paid;
      const win = b.paid - b.stake;
      c.toast(b.status === 'push' ? `${betName(b)} pushed: ${usd(b.stake)} back to your balance` : `${betName(b)} won ${usd(win)}. ${usd(b.paid)} paid to your balance`, 'ok', { title: b.status === 'push' ? 'Bet settled' : 'Bet won', action: viewBet });
    } else continue;
    changed = true;
  }
  if (changed) {
    saveWallet();
    if (view === 'sports/my-bets' && root?.isConnected) paint(false);
    if (document.querySelector('.sb-btab')) c.rerender?.();
  }
}
/** the receipt: a tick, what was placed, each bet as a ticket, then Share, My Bets, Bet Stacks, Reuse */
/** the receipt's pieces, shared by the slip's receipt and Bet Stacks */
const at = (t: number) => `${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
const teamOf = (l: Pick) => {
  const f = fixtures().find((x) => x.id === l.fid) ?? events.get(l.fid)?.fixture;
  if (!f) return null;
  if (l.side === 'h' || l.side === 'home' || l.side === '1') return f.home;
  if (l.side === 'a' || l.side === 'away' || l.side === '2') return f.away;
  return null;
};
const bars = (id: string) => Array.from({ length: 34 }, (_, i) => { const w = (hashStr(`${id}${i}`) % 3) + 1; return `<i style="width:${w}px"></i>`; }).join('');
/** a placed bet as the slip receipt shows it (also used by Bet Stacks) */
export const receiptTicket = (b: Bet) => {
  const single = b.legs.length === 1 ? b.legs[0]! : null;
  const ln = (l: Pick) => (l.line === undefined ? '' : /total|^at|tt|h1t/.test(l.mid) ? ` ${l.line}` : ` ${l.line > 0 ? '+' : ''}${l.line}`);
  const leg = (l: Pick) => {
    const t = teamOf(l);
    return `<li>${t ? badge(t, 'sm') : `<i class="tk4-ic">${c.svg(SPORT_ICON[l.sport] ?? 'sports')}</i>`}<div><b>${c.esc(l.label + ln(l))}</b><small>${c.esc(l.market)} · ${c.esc(l.match)}</small></div><em>${odds(l.price)}</em></li>`;
  };
  const win = b.stake * b.dec - b.stake;
  return `<div class="tk4 sb-lit"><div class="tk4-stub"><i class="tk4-sh" aria-hidden="true"></i><span><small>${single ? 'Single' : groupsOf(b.legs).length === 1 ? 'Same game parlay' : `${b.legs.length}-leg parlay`}</small><b>${asOdds(b.dec)}</b></span>${b.boost && b.boost > 1 ? `<em>${pkSvg()}Boost ×${b.boost.toFixed(2)}</em>` : ''}</div>
    <div class="tk4-body"><ol class="tk4-legs">${b.legs.map(leg).join('')}</ol>
      <div class="tk4-sum"><span><small>Stake</small><b>${usd(b.stake)}</b></span><span class="w"><small>To win</small><b>${usd(win)}</b></span></div>
      <div class="tk4-meta"><span>Bet ID ${betNo(b)}</span><span>${at(b.at)}</span></div></div></div>`;
};

function paintReceipt(head: HTMLElement, body: HTMLElement) {
  const r = receipt!;
  const stake = r.bets.reduce((a, b) => a + b.stake, 0), win = r.bets.reduce((a, b) => a + b.stake * b.dec - b.stake, 0);
  head.innerHTML = `<span class="bs-ok">${c.svg('check')}</span><span class="bs-okt"><b>${r.bets.length === 1 ? 'Bet placed' : 'Bets placed'}</b><small>${r.bets.length} bet${r.bets.length === 1 ? '' : 's'} · ${usd(stake)} to win ${usd(win)}</small></span>`;
  bs!.querySelector<HTMLElement>('[data-bs-clear]')!.hidden = true;
  const act = (k: string, label: string, ic: string) => `<button type="button" data-bs-ra="${k}"><span>${ic}</span>${label}</button>`;
  body.innerHTML = `<div class="bs-scroll"><div class="tk4s">${r.bets.map(receiptTicket).join('')}</div></div>
    <div class="bs-racts">${act('share', 'Chat', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')}${act('bets', 'My Bets', c.svg('bets'))}${act('more', 'Bet Stacks', betStacksIcon('ic', true))}${act('reuse', 'Reuse', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')}</div>`;
  requestAnimationFrame(() => holeTickets(body));
}
/** Settings: odds format, price changes, quick stakes */
function settingsPanel() {
  const opt = (k: OddsMode, t: string) => `<button type="button" class="sb-ro2${sbSet.odds === k ? ' on' : ''}" data-sb-oddsmode="${k}"><span>${t}</span><i></i></button>`;
  return `<div class="lo sb-setlo" data-sb-setpop><span class="lo-ic">${GEAR_SVG}</span><h2>Bet settings</h2><p>How prices show, and what happens when they move.</p>
    <div class="sb-sg"><small>Odds format</small>${oddsSwitch()}</div>
    <div class="sb-sg"><small>When odds change in your slip</small><div class="sb-ro2s">${opt('never', 'Always ask me')}${opt('higher', 'Accept higher odds')}${opt('any', 'Accept any change')}</div></div>
    <div class="sb-sg"><small>Quick stakes</small><div class="sb-qs">${sbSet.quick.map((v, i) => `<label><span>$</span><input inputmode="decimal" value="${v}" data-sb-quick="${i}" aria-label="Quick stake ${i + 1}"></label>`).join('')}</div></div>

    <div class="lo-btns one"><button class="lo-go" data-sb-setx>Done</button></div></div>`;
}
let setClose: (() => void) | null = null;
function openSettings() {
  if (c.modal) {
    const { panel, close } = c.modal(settingsPanel(), { sheet: true, onClose: () => (setClose = null) });
    panel.classList.add('lo-panel');
    setClose = close;
    return;
  }
}
function closeSettings() {
  setClose?.();
  setClose = null;
}
// ------------------------------------------------------------------ My Bets (the account page's Sports filter)
const fixtureNow = (fid: string) => {
  try {
    // the live site never falls back to the simulated games: it loads the real board and redraws My Bets
    if (!board && c.demo?.()) {
      if (!loading) void loadBoard().then(() => board && c.rerender?.());
    } else if (!board && !local) local = new SimFeed(simNow, { showcase: true });
  } catch {
    /* no feed */
  }
  return events.get(fid)?.fixture ?? fixtures().find((x) => x.id === fid) ?? local?.fixture(fid) ?? null;
};
/** what the book pays to settle an open bet now: each leg still to play at its price's chance, a little held back */
function cashValue(b: Bet): number | null {
  if (b.status !== 'open') return null;
  const now: number[] = [];
  for (const l of b.legs) {
    const r = b.results[l.key];
    if (r === 'lost') return null;
    if (r === 'won' || r === 'push') continue;
    const f = fixtureNow(l.fid);
    const m = f?.markets.find((x) => x.id === l.mid);
    const o = m?.outcomes.find((x) => x.id === `${l.mid}:${l.side}`);
    if (!f || !m || !o || m.suspended || f.status === 'final') return null;
    now.push(o.price);
  }
  return cashValueOf(b.stake, b.dec, now);
}
/** a bet's number: eight digits, the same everywhere it shows */
const betNo = (b: { id: string }) => String(10_000_000 + (hashStr(b.id) % 90_000_000));
export const SPORTS_BET_TABS: [string, string][] = [['all', 'All bets'], ['open', 'Pending'], ['live', 'Live'], ['won', 'Won'], ['lost', 'Lost'], ['cashout', 'Cashed out']];
/** My Bets' own filters (kept on this device): what kind of bet, which sport, and the order */
type BetKind = 'all' | 'single' | 'parlay' | 'sgp' | 'future';
type BetSort = 'new' | 'old' | 'stake' | 'win' | 'odds';
let betView = keep.get<{ kind: BetKind; sport: string; sort: BetSort }>('betView', { kind: 'all', sport: 'all', sort: 'new' });
const BET_KINDS: [BetKind, string][] = [['all', 'All types'], ['single', 'Singles'], ['parlay', 'Parlays'], ['sgp', 'Same Game'], ['future', 'Futures']];
const BET_SORTS: [BetSort, string][] = [['new', 'Newest first'], ['old', 'Oldest first'], ['stake', 'Biggest stake'], ['win', 'Biggest return'], ['odds', 'Longest odds']];
const isLiveBet = (b: Bet) => b.status === 'open' && b.legs.some((l) => fixtureNow(l.fid)?.status === 'live');
const betKindOf = (b: Bet): Exclude<BetKind, 'all'> => (b.legs.some((l) => futureById(l.fid)) && b.legs.length === 1 ? 'future' : b.legs.length === 1 ? 'single' : groupsOf(b.legs).length === 1 ? 'sgp' : 'parlay');
/** what a bet returns: still to win while it's open, what it paid once settled */
const betReturn = (b: Bet) => (b.status === 'open' ? b.stake * b.dec : b.paid);
const FILTER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m4 0h3M4 17h3m4 0h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const betSports = () => [...new Set(bets.flatMap((b) => b.legs.map((l) => l.sport)))].filter(Boolean).sort((a, b) => (SPORT_NAME[a] ?? a).localeCompare(SPORT_NAME[b] ?? b));
/** the Net card's trend: profit and loss running across the bets, oldest first (green while up, red while down);
 *  the dashed line is break-even. Casino's My Bets uses it too */
export function pnlSpark(deltas: number[]) {
  if (deltas.length < 2) return '';
  let run = 0;
  const pts = [0, ...deltas.map((d) => (run += d))];
  const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = hi - lo || 1;
  const X = (i: number) => (i / (pts.length - 1)) * 100, Y = (v: number) => 30 - ((v - lo) / span) * 28;
  const line = pts.map((v, i) => `${X(i).toFixed(2)},${Y(v).toFixed(2)}`).join(' ');
  const up = run >= 0;
  const col = up ? '#1fbf75' : '#ef5d5e';
  const id = `pnl${Math.round(Math.random() * 1e6)}`;
  return `<svg class="pnl-sp" viewBox="0 0 100 32" preserveAspectRatio="none" aria-label="Profit and loss trend: ${up ? 'up' : 'down'}" role="img"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".22"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><line x1="0" x2="100" y1="${Y(0).toFixed(2)}" y2="${Y(0).toFixed(2)}" stroke="rgba(255,255,255,.14)" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/><polygon points="0,${Y(0).toFixed(2)} ${line} 100,${Y(0).toFixed(2)}" fill="url(#${id})"/><polyline points="${line}" fill="none" stroke="${col}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
/** the Filter button (an icon, with how many filters are on): sort and filters are in its pop-up */
export function betFilterBtn() {
  const on = (betView.kind !== 'all' ? 1 : 0) + (betView.sport !== 'all' ? 1 : 0) + (betView.sort !== 'new' ? 1 : 0);
  return `<button type="button" class="sb-bfb ico${on ? ' set' : ''}" data-sb-bfpop aria-haspopup="dialog" aria-label="Filter and sort" title="Filter and sort">${FILTER_SVG}${on ? `<i>${on}</i>` : ''}</button>`;
}
/** My Bets' one quiet row on a computer: what's showing, then Filter (on phones Filter sits at the end of the tabs) */
function betBar(shown: number) {
  const what = [betView.kind !== 'all' ? BET_KINDS.find((x) => x[0] === betView.kind)![1] : '', betView.sport !== 'all' ? SPORT_NAME[betView.sport] ?? betView.sport : '', betView.sort !== 'new' ? BET_SORTS.find((x) => x[0] === betView.sort)![1] : ''].filter(Boolean).join(', ');
  return `<div class="sb-bf sb-bbar"><span class="sb-bfs"><b>${shown} bet${shown === 1 ? '' : 's'}</b>${what ? `<small>${c.esc(what)}</small>` : ''}</span><div class="sb-bfr">${betFilterBtn()}</div></div>`;
}
/** the Filter pop-up: bet type and sport, picked like chips; Show applies, Clear resets */
let filterDraft = { kind: 'all' as BetKind, sport: 'all', sort: 'new' as BetSort };
let filterClose: (() => void) | null = null;
function filterHtml() {
  const chip = (k: string, v: string, label: string, ic = '') => `<button type="button" class="fb-chip${(filterDraft as Record<string, string>)[k] === v ? ' on' : ''}" data-sb-fd="${k}:${c.esc(v)}">${ic}${c.esc(label)}</button>`;
  return `<div class="lo sb-fpop"><h2>Filter and sort</h2>
    <div class="fb-sec"><small>Sort by</small><div class="fb-chips">${BET_SORTS.map(([k, l]) => chip('sort', k, l)).join('')}</div></div>
    <div class="fb-sec"><small>Bet type</small><div class="fb-chips">${BET_KINDS.map(([k, l]) => chip('kind', k, l)).join('')}</div></div>
    <div class="fb-sec"><small>Sport</small><div class="fb-chips">${chip('sport', 'all', 'All sports')}${betSports().map((x) => chip('sport', x, SPORT_NAME[x] ?? x, c.svg(SPORT_ICON[x] ?? 'sports'))).join('')}</div></div>
    <div class="lo-btns"><button type="button" class="lo-cancel" data-sb-fclear>Clear</button><button type="button" class="lo-go" data-sb-fgo>Show bets</button></div></div>`;
}
function openFilter() {
  if (!c.modal) return;
  filterDraft = { kind: betView.kind, sport: betView.sport, sort: betView.sort };
  const { panel, close } = c.modal(filterHtml(), { onClose: () => (filterClose = null) });
  panel.classList.add('lo-panel', 'fb-panel');
  filterClose = close;
}
let cashAsk = '';
/** stats and the list of sports bets, in the account page's style */
/** a pick's mark: the team's badge (or the sport) while it's open, a tick or a cross once it's settled */
function legMark(l: { fid: string; label: string; side?: string }, r?: string) {
  if (r === 'won') return { html: c.svg('check'), cls: '' };
  if (r === 'lost') return { html: c.svg('close'), cls: '' };
  if (r === 'push') return { html: '', cls: '' };
  const f = fixtureNow(l.fid);
  // the side it backs (moneyline, spread), else the team its name starts with or sits inside ("Orleans" in "New Orleans")
  const t = !f ? undefined
    : l.side === 'h' ? f.home : l.side === 'a' ? f.away
    : [f.home, f.away].find((x) => [x.name, x.short, x.abbr].some((n) => n && (l.label === n || l.label.startsWith(`${n} `)))) ??
      [f.home, f.away].find((x) => { const w = l.label.split(/ [+-]?\d/)[0]!.trim(); return w.length >= 4 && x.name.includes(w); });
  return t ? { html: badge(t, 'sm'), cls: ' tm' } : f ? { html: c.svg(SPORT_ICON[f.sport] ?? 'sports'), cls: ' sp' } : { html: '', cls: '' };
}
const BET_PER = 20;
let betPage = 0, betPageFor = '';
export function sportsBetsBody(filter: string) {
  settleBets();
  const byStatus = (b: Bet) => (filter === 'open' ? b.status === 'open' : filter === 'live' ? isLiveBet(b) : filter === 'won' ? b.status === 'won' : filter === 'lost' ? b.status === 'lost' : filter === 'cashout' ? b.status === 'cashout' : true);
  const sortBy: Record<BetSort, (a: Bet, b: Bet) => number> = { new: (a, b) => b.at - a.at, old: (a, b) => a.at - b.at, stake: (a, b) => b.stake - a.stake || b.at - a.at, win: (a, b) => betReturn(b) - betReturn(a) || b.at - a.at, odds: (a, b) => b.dec - a.dec || b.at - a.at };
  const list = bets
    .filter(byStatus)
    .filter((b) => betView.kind === 'all' || (betView.kind === 'future' ? b.legs.some((l) => futureById(l.fid)) : betKindOf(b) === betView.kind))
    .filter((b) => betView.sport === 'all' || b.legs.some((l) => l.sport === betView.sport))
    .sort(sortBy[betView.sort] ?? sortBy.new);
  const narrowed = betView.kind !== 'all' || betView.sport !== 'all';
  const staked = list.reduce((a, b) => a + b.stake, 0);
  const back = list.reduce((a, b) => a + (b.status === 'open' ? 0 : b.paid), 0);
  const settledStake = list.filter((b) => b.status !== 'open').reduce((a, b) => a + b.stake, 0);
  const net = back - settledStake;
  const stats = `<div class="rp-stats ac-stats sb-bstats"><div><small>Bets</small><b>${list.length}</b></div><div><small>Wagered</small><b>${usd(staked)}</b></div><div><small>Won</small><b>${usd(back)}</b></div><div class="pnl"><small>Net</small><b class="${net >= 0 ? 'up' : 'down'}">${net >= 0 ? '+' : '−'}${usd(Math.abs(net))}</b>${pnlSpark(list.filter((b) => b.status !== 'open').sort((a, b) => (a.settledAt ?? a.at) - (b.settledAt ?? b.at)).map((b) => b.paid - b.stake))}</div></div>`;
  const bar = bets.length ? betBar(list.length) : '';
  if (!list.length && narrowed && bets.length) return `${stats}${bar}<div class="rt-empty"><span class="rp-k big">${c.svg('bets')}</span><b>No bets match these filters</b><p>Try another type or sport, or show everything.</p><button type="button" class="sb-btn" data-sb-bf="clear:1">Show all bets</button></div>`;
  if (!list.length) return `${stats}${bar}<div class="rt-empty"><span class="rp-k big">${c.svg('bets')}</span><b>${filter === 'open' ? 'No pending bets' : filter === 'live' ? 'Nothing live right now' : 'No sports bets here yet'}</b><p>Pick a price on any game, enter a stake and place it. Your bets show here with live scores.</p><button type="button" class="sb-btn" data-view="sports">Find a game</button></div>`;
  // 20 a page, the casino tab's pager; a new tab, filter or sort starts again at page one
  const sig = `${filter}|${betView.kind}|${betView.sport}|${betView.sort}`;
  if (sig !== betPageFor) (betPageFor = sig), (betPage = 0);
  const pages = Math.max(1, Math.ceil(list.length / BET_PER));
  betPage = Math.min(betPage, pages - 1);
  const from = betPage * BET_PER, shown = list.slice(from, from + BET_PER);
  const pager = pages < 2 ? '' : `<nav class="ac-pager" aria-label="Pages"><span class="ac-pg-of">${from + 1}–${from + shown.length} of ${list.length.toLocaleString('en-US')} bets</span><div class="ac-pg-b"><button class="ac-pg prev" data-sb-bpg="${betPage - 1}" ${betPage <= 0 ? 'disabled' : ''} aria-label="Previous page">${c.svg('chev')}<span>Previous</span></button><span class="ac-pg-n">${betPage + 1} / ${pages}</span><button class="ac-pg" data-sb-bpg="${betPage + 1}" ${betPage >= pages - 1 ? 'disabled' : ''} aria-label="Next page"><span>Next</span>${c.svg('chev')}</button></div></nav>`;
  return `${stats}${bar}<div class="sb-btab"><div class="sb-btr sb-bth"><span>Date</span><span>Description</span><span>Type</span><span class="n">Odds</span><span class="n">Stake</span><span class="n">To win</span><span>Status</span><span></span></div>${shown.map(betRow).join('')}</div>${pager}${preview() ? '<p class="sb-pnote">Local preview: sports bets use a play balance on this device. <button type="button" class="sb-lnk" data-sb-reset>Reset to $1,000</button></p>' : ''}`;
}
function statusPill(b: Bet) {
  const live = b.status === 'open' && b.legs.some((l) => fixtureNow(l.fid)?.status === 'live');
  return b.status === 'open' ? (live ? '<span class="sb-pill live"><i></i>Live</span>' : '<span class="sb-pill open">Pending</span>') : `<span class="sb-pill ${b.status}">${b.status === 'won' ? 'Won' : b.status === 'lost' ? 'Lost' : b.status === 'cashout' ? 'Cashed out' : 'Push'}</span>`;
}
/** one bet as a table row; open it for the picks (same game ones grouped), live scores, the bet's details and cash out */
function betRow(b: Bet) {
  const groups = groupsOf(b.legs);
  const parlay = b.legs.length > 1;
  const sgps = groups.filter((g) => g.length > 1).length;
  const title = !parlay ? b.legs[0]!.label + lnOf(b.legs[0]!) : groups.length === 1 ? `${b.legs.length}-Leg Same Game Parlay` : `${b.legs.length}-Leg Parlay`;
  const sub = !parlay ? `${b.legs[0]!.market} · ${b.legs[0]!.match}` : `${groups.length} game${groups.length === 1 ? '' : 's'}${sgps && groups.length > 1 ? ` · includes ${sgps} SGP` : ''}`;
  const type = !parlay ? 'Single' : groups.length === 1 ? 'SGP' : 'Parlay';
  const win = b.stake * b.dec - b.stake;
  const open = false;
  const d = new Date(b.at);
  const date = `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
  const meta = `${date} · ${type} · ${asOdds(b.dec)} · ${usd(b.stake)} to win ${usd(b.status === 'open' ? win : b.status === 'lost' ? 0 : b.paid)}`;
  const head = `<div class="sb-btr${open ? ' open' : ''}" data-sb-brow="${c.esc(b.id)}" data-meta="${c.esc(meta)}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Open ticket: ${c.esc(title)}"><span class="dt">${date}</span><span class="ds"><b>${c.esc(title)}</b><small>${c.esc(sub)}</small></span><span class="ty">${type}</span><span class="n">${asOdds(b.dec)}</span><span class="n">${usd(b.stake)}</span><span class="n">${usd(b.status === 'open' ? win : b.status === 'lost' ? 0 : b.paid)}</span><span>${statusPill(b)}</span><span class="ch">${c.svg('chev', 'ic')}</span></div>`;
  if (!open) return `<div class="sb-btw">${head}</div>`;
  // one line per pick: result, pick and market, where the game is (live clock and score, final, or start), price, a link
  const legHtml = (l: Pick) => {
    const r = b.results[l.key];
    const f = fixtureNow(l.fid);
    const score = f?.score && f.status !== 'upcoming'
      ? f.sport === 'soccer' ? `${f.home.abbr} ${f.score.home}-${f.score.away} ${f.away.abbr}` : `${f.away.abbr} ${f.score.away}-${f.score.home} ${f.home.abbr}`
      : '';
    const state = f?.status === 'live'
      ? `<span class="lg2-st live"><i></i>${c.esc(f.clock ?? 'Live')}${score ? `<b>${c.esc(score)}</b>` : ''}</span>`
      : f?.status === 'final' ? `<span class="lg2-st">Final${score ? `<b>${c.esc(score)}</b>` : ''}</span>`
      : `<span class="lg2-st">${l.start ? c.esc(when(l.start)) : ''}</span>`;
    const mk = legMark(l, r);
    const go = f && !futureById(l.fid) ? `<button type="button" class="lg2-go" data-view="sports/event/${c.esc(l.fid)}" aria-label="${f.status === 'live' ? 'Watch live' : 'View event'}" data-tip="${f.status === 'live' ? 'Watch live' : 'View event'}">${c.svg('chev', 'ic')}</button>` : '<span></span>';
    return `<li class="lg2 ${r ?? (f?.status === 'live' ? 'live' : '')}"><i class="lg-r${mk.cls}">${mk.html}</i><div class="lg2-b"><b>${c.esc(l.label + lnOf(l))}</b><small>${c.esc(l.market)} · ${c.esc(l.match)}</small></div>${state}<em class="lg2-o">${odds(l.price)}</em>${go}</li>`;
  };
  const legs = groups.map((g) => (g.length > 1 && groups.length > 1 ? `<li class="lg2-sgp"><div class="lg2-sgh"><span>Same Game Parlay</span><small>${c.esc(g[0]!.match)}</small><em>${asOdds(groupDec(g, b.sgp))}</em></div><ol>${g.map(legHtml).join('')}</ol></li>` : g.map(legHtml).join(''))).join('');
  const cv = cashValue(b);
  const ask = cashAsk === b.id;
  const at = (t: number) => `${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const cash = b.status === 'open' ? (cv !== null ? `<button type="button" class="sb-cash${ask ? ' ask' : ''}" data-sb-cash="${c.esc(b.id)}">${ask ? `Confirm cash out ${usd(cv)}` : `Cash out <b>${usd(cv)}</b>`}</button>` : '<span class="sb-cash off">Cash out paused</span>') : '';
  const cell = (k: string, v: string, cls = '') => `<div class="${cls}"><small>${k}</small><b>${v}</b></div>`;
  const details = `<div class="sb-btd3">${cell('Bet ID', betNo(b))}${cell('Accepted', at(b.at))}${cell('Graded', b.status === 'open' ? 'Pending' : b.settledAt ? at(b.settledAt) : '—')}${cell('Risk', usd(b.stake))}${cell(b.status === 'open' ? 'To win' : 'Returned', usd(b.status === 'open' ? win : b.paid), 'w')}${b.boost && b.boost > 1 ? cell('Parlay Boost', `×${b.boost.toFixed(2)}`) : ''}${cash ? `<div class="cs">${cash}</div>` : ''}</div>`;
  return `<div class="sb-btw open">${head}<div class="sb-btx4">${betCard3(b)}</div></div>`;
}
const lnOf = (l: Pick) => (l.line === undefined ? '' : /total|^at|tt|h1t/.test(l.mid) ? ` ${l.line}` : ` ${l.line > 0 ? '+' : ''}${l.line}`);
/** a bet's picks, each with its result mark, live or final scoreboard, price and start (the ticket and the card share it) */
function betLegs(b: Bet) {
  const ln = lnOf;
  return b.legs
    .map((l) => {
      const r = b.results[l.key];
      const f = fixtureNow(l.fid);
      const [x, y] = f?.score ? (f.sport === 'soccer' ? [f.score.home, f.score.away] : [f.score.away, f.score.home]) : [null, null];
      // live or finished: a proper little scoreboard, the score is the headline
      const [ta, tb] = f ? (f.sport === 'soccer' ? [f.home, f.away] : [f.away, f.home]) : [null, null];
      // live or finished: a scoreboard under the pick, both teams with their badge, the score big on the right
      const pickedSide = (t: FeedFixture['home']) => l.label.startsWith(t.short) || l.label.startsWith(t.name);
      const sbTeam = (t: FeedFixture['home']) => `<span class="lg-s3t${pickedSide(t) ? ' me' : ''}">${badge(t)}${c.esc(t.abbr)}</span>`;
      const board = f && x !== null && (f.status === 'live' || f.status === 'final')
        ? `<div class="lg-s3${f.status === 'live' ? ' live' : ''}">${sbTeam(ta!)}<b><em${x < y! ? ' class="lo"' : ''}>${x}</em><i>–</i><em${y! < x ? ' class="lo"' : ''}>${y}</em></b>${sbTeam(tb!)}</div>`
        : '';
      const clockTag = board ? `<span class="lg-sbc${f!.status === 'live' ? ' live' : ''}">${f!.status === 'live' ? '<i></i>' : ''}${c.esc(f!.clock ?? (f!.status === 'live' ? 'Live' : 'Final'))}</span>` : '';
      const where = board ? '' : l.start ? `<span class="lg-st">${c.esc(when(l.start))}</span>` : '';
      const mk = r === 'push' ? { html: '–', cls: '' } : legMark(l, r);
      // the pick opens its game (not a future: those have no game page)
      const link = f && !futureById(l.fid) ? ` data-view="sports/event/${c.esc(l.fid)}" title="Open the game"` : '';
      return `<li class="${r ?? (f?.status === 'live' ? 'live' : '')}${link ? ' lk' : ''}"${link}><i class="lg-r${mk.cls}">${mk.html}</i><div class="lg-b"><b>${c.esc(l.label + ln(l))}</b><small>${c.esc(l.market)}${board ? clockTag : ` · ${c.esc(l.match)}`}</small>${board}</div><div class="lg-e"><em>${odds(l.price)}</em>${where}</div></li>`;
    })
    .join('');
}
function betCard3(b: Bet) {
  const parlay = b.legs.length > 1;
  const sgp = parlay && new Set(b.legs.map((l) => l.fid)).size === 1;
  const anyLive = b.legs.some((l) => fixtureNow(l.fid)?.status === 'live');
  const st = b.status === 'open' ? (anyLive ? '<span class="sb-bs live"><i></i>Live</span>' : '<span class="sb-bs open">Open</span>') : `<span class="sb-bs ${b.status}">${b.status === 'won' ? 'Won' : b.status === 'lost' ? 'Lost' : b.status === 'cashout' ? 'Cashed out' : 'Push'}</span>`;
  const legs = betLegs(b);
  const win = b.stake * b.dec - b.stake;
  const cv = cashValue(b);
  const ask = cashAsk === b.id;
  const cash = b.status === 'open'
    ? cv !== null
      ? `<button type="button" class="sb-cash${ask ? ' ask' : ''}" data-sb-cash="${c.esc(b.id)}">${ask ? `Confirm cash out ${usd(cv)}` : `Cash out <b>${usd(cv)}</b>`}</button>`
      : '<span class="sb-cash off">Cash out paused</span>'
    : '';
  const right = b.status === 'open' ? `<span><small>To win</small><b class="win">${usd(win)}</b></span>` : b.status === 'lost' ? '<span><small>Returned</small><b>$0.00</b></span>' : `<span><small>${b.status === 'cashout' ? 'Cashed out' : 'Paid'}</small><b class="win">${usd(b.paid)}</b></span>`;
  const at = `${new Date(b.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${new Date(b.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  return `<article class="sb-b3 ${b.status}"><header>${parlay ? pkSvg() : ''}<b>${parlay ? (sgp ? `${b.legs.length}-leg same game parlay` : `${b.legs.length}-leg parlay`) : 'Single'}</b><span class="od">${asOdds(b.dec)}</span>${b.boost && b.boost > 1 ? `<span class="sb-bboost">Boost ×${b.boost.toFixed(2)}</span>` : ''}${st}</header>
    <ul class="sb-b3l">${legs}</ul>
    <footer><span><small>Stake</small><b>${usd(b.stake)}</b></span>${right}${cash}</footer>
    <div class="sb-b3m"><span>Bet ID ${betNo(b)}</span><span>${at}</span></div></article>`;
}
// ------------------------------------------------------------------ a bet as a wallet pass (My Bets: tap a row)
/** one pick on the ticket, on one line: its mark, the pick, the market with the score or start, the price */
function passLeg(b: Bet, l: Pick) {
  const r = b.results[l.key];
  const f = fixtureNow(l.fid);
  const [ta, tb] = f ? (f.sport === 'soccer' ? [f.home, f.away] : [f.away, f.home]) : [null, null];
  const [x, y] = f?.score ? (f.sport === 'soccer' ? [f.score.home, f.score.away] : [f.score.away, f.score.home]) : [null, null];
  const score = f && x !== null && (f.status === 'live' || f.status === 'final') ? `${ta!.abbr} ${x}–${y} ${tb!.abbr}` : '';
  const state = f?.status === 'live' ? `<span class="wl-live"><i></i>${c.esc(f.clock ?? 'Live')}</span>` : f?.status === 'final' ? '<span>Final</span>' : l.start ? `<span>${c.esc(when(l.start))}</span>` : '';
  const mk = r === 'push' ? { html: '–', cls: '' } : legMark(l, r);
  const link = f && !futureById(l.fid) ? ` data-view="sports/event/${c.esc(l.fid)}"` : '';
  return `<li class="wl ${r ?? (f?.status === 'live' ? 'live' : '')}"${link}><i class="lg-r${mk.cls}">${mk.html}</i><div><b>${c.esc(l.label + lnOf(l))}</b><small>${score ? `<span class="sc">${c.esc(score)}</span>${state}` : `<span>${c.esc(l.market)}</span>${state}`}</small></div><em>${odds(l.price)}</em></li>`;
}
function betPass(b: Bet) {
  const kind = betKindOf(b);
  const n = b.legs.length;
  const title = kind === 'future' ? 'Future' : kind === 'single' ? 'Single' : kind === 'sgp' ? `${n}-Leg Same Game Parlay` : `${n}-Leg Parlay`;
  const live = isLiveBet(b);
  const st = `<em class="wp-st ${live ? 'live' : b.status}">${live ? '<i></i>Live' : b.status === 'open' ? 'Pending' : b.status === 'won' ? 'Won' : b.status === 'lost' ? 'Lost' : b.status === 'cashout' ? 'Cashed out' : 'Push'}</em>`;
  const win = b.stake * b.dec - b.stake;
  const cv = cashValue(b);
  const ask = cashAsk === b.id;
  const cash = b.status === 'open'
    ? cv !== null
      ? `<button type="button" class="sb-cash wp-cash${ask ? ' ask' : ''}" data-sb-cash="${c.esc(b.id)}">${ask ? `Confirm cash out ${usd(cv)}` : `Cash out <b>${usd(cv)}</b>`}</button>`
      : '<span class="sb-cash wp-cash off">Cash out paused</span>'
    : '';
  const back = b.status === 'open' ? ['To win', usd(win)] : b.status === 'lost' ? ['Returned', usd(0)] : [b.status === 'cashout' ? 'Cashed out' : 'Paid', usd(b.paid)];
  const at = (t: number) => `${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  // the banners' foil: nothing at rest, the topographic lines and a soft light following the pointer on hover
  return `<div class="wp sb-lit ${b.status}${live ? ' live' : ''}">
    <div class="wp-top"><i class="tk4-sh" aria-hidden="true"></i><span class="wp-h"><span class="wp-k"><small>${c.esc(title)}</small>${st}</span><b>${asOdds(b.dec)}</b>${b.boost && b.boost > 1 ? `<span class="wp-boost">${parlayIcon()}<span>Parlay Boost</span><em>+${Math.round((b.boost - 1) * 100)}%</em></span>` : ''}</span><span class="wp-tools"><button type="button" class="wp-x" data-wp-share aria-label="Share to chat" title="Share to chat">${c.svg('share')}</button><button type="button" class="wp-x" data-wp-close aria-label="Close">${c.svg('close')}</button></span></div>
    <ul class="wp-legs">${b.legs.map((l) => passLeg(b, l)).join('')}</ul>
    <div class="wp-tear" data-wp-tear aria-hidden="true"></div>
    <div class="wp-sum"><span><small>Stake</small><b>${usd(b.stake)}</b></span><span class="w${b.status === 'lost' ? ' z' : ''}"><small>${back[0]}</small><b>${back[1]}</b></span></div>
    ${cash}
    <div class="wp-id"><span>Bet ID ${betNo(b)}</span><span>${at(b.at)}</span></div>
  </div>`;
}
let pass: { id: string; panel: HTMLElement; close: () => void } | null = null;
function passHtml(b: Bet) {
  return `<div class="wpm-b" data-wp-body>${betPass(b)}</div>`;
}
/** the ticket's two bites, cut out where the perforation is (it moves as picks are added or the score line grows) */
function placeNotch(root: ParentNode) {
  const wp = root.querySelector<HTMLElement>('.wp');
  const tear = wp?.querySelector<HTMLElement>('[data-wp-tear]');
  if (wp && tear) wp.style.setProperty('--ty', `${tear.offsetTop}px`);
}
/** redraw the open ticket (live scores, cash out value) without moving it */
function paintPass() {
  if (!pass) return;
  if (!pass.panel.isConnected) return void (pass = null);
  const b = bets.find((x) => x.id === pass!.id);
  const body = pass.panel.querySelector<HTMLElement>('[data-wp-body]');
  if (!b || !body) return;
  const html = betPass(b);
  if (body.innerHTML.trim() !== html.trim()) {
    body.innerHTML = html;
    placeNotch(body);
  }
}
// ------------------------------------------------------------------ Bet Stacks: a swipe deck of related bets
/** a casino card in a stack: free bets on an original (id: the server's offer), or just the game when they've had them */
type StackCasino = { id?: string; gameId: string; name: string; count?: number; bet?: number; currency?: string; claimed?: boolean; got?: boolean };
type Swipe = { fid: string; mid: string; oid: string; why: string; casino?: StackCasino };
/** bets related to the ones just placed: the same game's other markets, the same league's next games, the teams' next games */
function relatedPicks(src: { fid: string; mid: string }[]): Swipe[] {
  const out: Swipe[] = [];
  const taken = new Set(slip.map((p) => p.key));
  const used = new Set(src.map((p) => `${p.fid}|${p.mid}`));
  const fav = (m: FeedMarket) => [...m.outcomes].sort((a, b) => dec(a.price) - dec(b.price))[0];
  const add = (f: FeedFixture, m: FeedMarket, why: string) => {
    if (m.suspended || f.status === 'final' || used.has(`${f.id}|${m.id}`)) return false;
    const o = fav(m);
    if (!o || taken.has(pickKey(f.id, o.id))) return false;
    used.add(`${f.id}|${m.id}`);
    out.push({ fid: f.id, mid: m.id, oid: o.id, why });
    return true;
  };
  const games = [...new Set(src.map((p) => p.fid))].map((id) => events.get(id)?.fixture ?? fixtureNow(id)).filter((f): f is FeedFixture => !!f && f.status !== 'final');
  const all = fixtures().filter((f) => f.status !== 'final');
  const main = (f: FeedFixture) => f.markets.find((m) => m.id === 'ml' || m.id === '1x2');
  // the same game: its other main markets first (spread, total, both teams to score), then a few more
  for (const f of games) {
    let n = 0;
    for (const id of ['spread', 'total', 'btts', 'ml', '1x2']) {
      const m = f.markets.find((x) => x.id === id);
      if (m && add(f, m, 'Same game')) n++;
    }
    for (const m of f.markets) if (n < 4 && add(f, m, 'Same game')) n++;
  }
  // the teams' next games
  for (const f of games) {
    const teams = new Set([f.home.name, f.away.name]);
    for (const x of all.filter((x) => x.id !== f.id && (teams.has(x.home.name) || teams.has(x.away.name))).sort((a, b) => a.start - b.start).slice(0, 2)) {
      const m = main(x);
      if (m) add(x, m, `${teams.has(x.home.name) ? x.home.short || x.home.name : x.away.short || x.away.name} next`);
    }
  }
  // the same league's next games
  for (const f of games) {
    const lg = leagueOf(f.league);
    for (const x of all.filter((x) => x.league === f.league && x.id !== f.id).sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || a.start - b.start).slice(0, 5)) {
      const m = main(x);
      if (m) add(x, m, `More ${lg?.short ?? 'like this'}`);
    }
  }
  return out.slice(0, 14);
}
const SW_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const SW_BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 5 13.2h5.6L9.8 22l9.2-12.4h-5.8z" fill="currentColor"/></svg>';
/** one Bet Stacks card: the My Bets ticket (foil on hover, the perforation with its two bites), with a header in the
 *  style of the boost banners: the fire sticker, the storm, the price big and italic */
/** a boosted pick's stake cap (the server's; it can lower it) */
const BOOST_CAP = 50;
/** the stakes a ticket offers: the player's quick stakes up to its cap, else round amounts under the cap */
const stakeChips = (cap: number) => {
  // $5 is always the lowest chip; the other three are the biggest the cap allows (the player's quick stakes first)
  const ladder = [10, 25, 50, 100, 250, 500, 1000];
  const q = sbSet.quick.filter((v) => v > 5 && v <= cap);
  const rest = (q.length >= 3 ? q : ladder.filter((v) => v <= cap)).slice(-3);
  return cap >= 5 ? [5, ...rest] : [1, 2, 5].filter((v) => v <= cap);
};
/** the stake a ticket uses: the player's last one, or the biggest it allows */
const stakeFor = (cap: number) => {
  const ch = stakeChips(cap);
  return ch.includes(swStake) ? swStake : ch[0]!;
};
const chipsHtml = (cap: number) => stakeChips(cap).map((v) => `<button type="button" class="${v === stakeFor(cap) ? 'on' : ''}" data-sw-st="${v}">$${v}</button>`).join('');
/** big numbers short: 10k, 2.5k, 1M, 1.04M (whole under a thousand; two decimals only for odd hundredths) */
const shortNum = (n: number) => {
  const f = (v: number, u: string) => `${Number(v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0))}${u}`;
  return n >= 1e6 ? f(n / 1e6, 'M') : n >= 1e3 ? f(n / 1e3, 'k') : Number.isInteger(n) ? String(n) : n.toFixed(2);
};
/** receipt tickets: their bites sit on the perforation under the header, whatever its height */
const holeTickets = (root: ParentNode) => {
  for (const t of root.querySelectorAll<HTMLElement>('.tk4')) {
    const s = t.querySelector<HTMLElement>('.tk4-stub');
    if (s && s.offsetHeight) t.style.setProperty('--ty', `${s.offsetHeight}px`);
  }
};
/** a stack's boost, by the house rules' defaults (the server makes the real one from the back office settings; it
 *  decides): +15% on the winnings and up to $50, long shots over 3.00 +10% and up to $25, none over 10.00 */
const boostRule = (p: number) => {
  const d = dec(p);
  return d > 10 ? null : d > 3 ? { boost: 0.1, cap: 25 } : { boost: 0.15, cap: 50 };
};
const boostedPrice = (p: number) => {
  const r = boostRule(p);
  const d = 1 + (dec(p) - 1) * (1 + (r?.boost ?? 0));
  return d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1));
};
function swipeCard(w: Swipe, i: number, n: number) {
  if (w.casino) return casinoCard(w.casino, i, n);
  const f = events.get(w.fid)?.fixture ?? fixtureNow(w.fid);
  const m = f?.markets.find((x) => x.id === w.mid);
  const o = m?.outcomes.find((x) => x.id === w.oid);
  if (!f || !m || !o) return '';
  const lg = leagueOf(f.league);
  const ln = o.line === undefined || /^(ml|1x2|btts)$/.test(m.id) || o.label.includes(String(o.line)) ? '' : ` ${/total/.test(m.id) ? '' : o.line > 0 ? '+' : ''}${o.line}`;
  // the team picked, by its badge; a pick on both (a total, a draw, both to score) shows both
  const side = o.id.split(':')[1];
  const mark = side === 'home' || side === 'away' ? `<span class="sw-tb">${badge(f[side])}</span>` : `<span class="sw-tb two">${badge(f.away)}${badge(f.home)}</span>`;
  const state = f.status === 'live' ? `<span class="wl-live"><i></i>${c.esc(f.clock ?? 'Live')}</span>` : `<span>${c.esc(when(f.start))}</span>`;
  const bp = boostedPrice(o.price);
  const rule = boostRule(o.price);
  const cap0 = rule?.cap ?? BOOST_CAP;
  const st0 = stakeFor(cap0);
  return `<article class="sw-card wp sb-lit boosted" data-sw="${i}" data-cap="${cap0}" style="--i:${i}">
    <div class="wp-top sw-hero" data-sw-hero><i class="tk4-sh" aria-hidden="true"></i>
      <span class="wp-h"><span class="wp-k"><small>Bet Stacks · ${i + 1} of ${n}</small></span>
        <span class="sw-big" data-sw-price><s>${odds(o.price)}</s><b class="bs-foil">${odds(bp)}</b></span>
        <span class="ob-sticker sw-stk" data-sw-boost>${SW_BOLT}<span>Odds boost <em data-sw-pct>+${Math.round((rule?.boost ?? 0.15) * 100)}%</em></span></span></span><span class="wp-tools"><button type="button" class="wp-x" data-sw-close aria-label="Close">${SW_X}</button></span>
      </div>
    <ul class="wp-legs"><li class="wl">${mark}<div><b>${c.esc(o.label + ln)}</b><small><span>${c.esc(m.name)}</span>${state}</small><small><span>${c.esc(title(f))}</span></small></div><em data-sw-legp><b class="bs-foil">${odds(bp)}</b></em></li></ul>
    <div class="wp-tear" data-sw-tear aria-hidden="true"></div>
    <div class="wp-sum"><span class="sw-tm" data-sw-tm><small>Boost ends in</small><b data-sw-left>12s</b></span><span class="w"><small data-sw-paysl>$${st0} pays</small><b data-sw-pays>${usd(st0 * dec(bp))}</b></span></div>
    <i class="sw-bar" data-sw-barw><i data-sw-bar></i></i>
    <div class="sw-bet" data-sw-betrow>
      <div class="sw-stake" data-sw-chips>${chipsHtml(cap0)}</div>
      <div class="sw-btns"><button type="button" class="sw-no" data-sw-no>${SW_X}Skip</button><button type="button" class="sw-yes" data-sw-bet>Place $${st0} bet</button></div>
    </div>
    <div class="sw-done" data-sw-done hidden><div class="sw-rh"><span class="bs-ok">${c.svg('check')}</span><span class="bs-okt"><b>Bet placed</b><small data-sw-donel></small></span></div><div class="tk4s" data-sw-rtk></div><button type="button" class="sw-yes" data-sw-nextpick>Next pick</button></div>
    <div class="wp-id"><span>Swipe to skip</span><span data-sw-cap>Max stake $${cap0}</span></div>
    <i class="sw-stamp skip" aria-hidden="true">Skip</i><i class="sw-stamp add" aria-hidden="true">Placed</i>
  </article>`;
}
/** Bet Stacks' stake: the last one picked (one of the quick stakes), kept on this device */
/** the stake picked on the ticket in front: every new ticket starts at the lowest chip ($5), so its numbers never jump */
let swStake = 0;
/** a casino card: the same ticket, its header the game's art like a banner; free bets to claim, or just the game */
function casinoCard(k: StackCasino, i: number, n: number) {
  const art = c.gameArt?.(k.gameId);
  const name = art?.name ?? k.name;
  const offer = !!(k.id && k.count && !k.claimed && !k.got);
  const each = k.bet ? `$${(k.bet / 1e6).toFixed(2)}` : '';
  const worth = k.bet && k.count ? `$${((k.bet * k.count) / 1e6).toFixed(2)}` : '';
  const big = offer || k.got ? `${k.count} Free Bets` : name;
  const leg = k.got ? `Yours for 7 days · ${each} each` : offer ? `${k.count} free bets · ${each} each · 7 days to play` : k.claimed ? 'Today’s free bets are claimed. More tomorrow' : 'From our Originals: provably fair';
  const btn = offer
    ? `<button type="button" class="sw-yes" data-sw-claim><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>Claim free bets</button>`
    : `<button type="button" class="sw-yes" data-play="${c.esc(k.gameId)}" data-sw-play>Play ${c.esc(name)}</button>`;
  return `<article class="sw-card sw-cas wp sb-lit${k.got ? ' got' : ''}" data-sw="${i}" style="--i:${i}">
    <div class="wp-top sw-hero" data-sw-hero>${art?.src ? `<img class="sw-art" src="${c.esc(art.src)}" alt="" draggable="false">` : ''}<i class="sw-shade" aria-hidden="true"></i><i class="tk4-sh" aria-hidden="true"></i>
      <span class="wp-h"><span class="wp-k"><small>Bet Stacks · ${i + 1} of ${n}</small></span>
        <span class="sw-big"><b class="${offer || k.got ? 'bs-foil' : ''}">${c.esc(big)}</b></span>
        <span class="ob-sticker sw-stk">${SW_BOLT}<span>${k.got ? 'Claimed' : offer ? 'Casino · On us' : 'Casino'}</span></span></span><span class="wp-tools"><button type="button" class="wp-x" data-sw-close aria-label="Close">${SW_X}</button></span>
      </div>
    <ul class="wp-legs"><li class="wl"><span class="sw-gt">${art?.src ? `<img src="${c.esc(art.src)}" alt="" draggable="false">` : ''}</span><div><b>${c.esc(name)}</b><small><span>${c.esc(leg)}</span></small></div>${worth && k.got ? `<em>${worth}</em>` : ''}</li></ul>
    <div class="wp-tear" data-sw-tear aria-hidden="true"></div>
    ${!offer && art ? `<div class="sw-facts">${art.maxWinX ? `<span><small>Max win</small><b>${shortNum(Math.round(art.maxWinX))}×</b></span>` : ''}${art.playing ? `<span><small>Playing now</small><b>${shortNum(art.playing)}</b></span>` : ''}<span><small>Fair</small><b>Provably</b></span></div>` : ''}
    ${offer ? `<div class="wp-sum"><span class="sw-tm" data-sw-tm><small>Offer ends in</small><b data-sw-left>12s</b></span><span class="w"><small>Worth</small><b>${worth}</b></span></div><i class="sw-bar" data-sw-barw><i data-sw-bar></i></i>` : ''}
    <div class="sw-btns"><button type="button" class="sw-no" data-sw-no>${SW_X}Skip</button>${btn}</div>
    <div class="wp-id"><span>Swipe to skip</span><span>${offer ? 'One claim a day' : ''}</span></div>
    <i class="sw-stamp skip" aria-hidden="true">Skip</i>
  </article>`;
}
/** Bet Stacks from the menu: picks from what they bet on, with casino cards (free bets on an original) mixed in */
/** an hour between stacks, from finishing one */
const STACK_WAIT = 3_600_000;
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const stackWait = (nextAt: number) => {
  const mins = Math.max(1, Math.ceil((nextAt - Date.now()) / 60_000));
  c.toast(`Your next stack is ready at ${clock(nextAt)}, in ${mins} min. Each one is new picks.`, 'info', { title: 'Next stack soon' });
};
/** when the next stack is ready (0: ready now) */
export const stackReadyAt = () => {
  const t = Number(localStorage.getItem('smr.sb.stackDone') ?? 0) + STACK_WAIT;
  return t > Date.now() ? t : 0;
};
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** while a stack is cooling down, everything that opens Bet Stacks (banners, the menu row, the promo card) counts down
 *  to the next one; back to normal when it's ready */
let stackTick = 0;
export function stackClock() {
  const ready = stackReadyAt();
  for (const el of document.querySelectorAll<HTMLElement>('[data-sb-stack]')) {
    el.classList.toggle('sb-cooling', !!ready);
    if (el.classList.contains('sn-row')) {
      let b = el.querySelector<HTMLElement>('.sb-cd');
      if (ready && !b) (b = document.createElement('em')), (b.className = 'sb-cd'), el.append(b);
      if (b) ready ? (b.textContent = mmss(ready - Date.now())) : b.remove();
      continue;
    }
    // the button's words: "Next stack in 41:20", then back to what they said
    const leaf = [...el.querySelectorAll<HTMLElement>('*')].find((x) => !x.children.length && /^(Open Bet Stacks|Next stack in [\d:]+)$/.test(x.textContent?.trim() ?? ''));
    if (leaf) leaf.textContent = ready ? `Next stack in ${mmss(ready - Date.now())}` : 'Open Bet Stacks';
  }
  clearTimeout(stackTick);
  if (ready) stackTick = window.setTimeout(stackClock, 1000);
}
/** the server answered that it has no Bet Stacks: the stack runs as the preview (nothing real is placed or given) */
let stackPreview = false;
/** they've opened Bet Stacks on this device (the launch news stops once they have) */
export const stackOpened = () => !!localStorage.getItem('smr.sb.stackOpened');
export async function openBetStack() {
  localStorage.setItem('smr.sb.stackOpened', String(Date.now()));
  // finished one on this device within the hour: wait (whatever the server says)
  const ready = stackReadyAt();
  if (ready) return stackWait(ready);
  let picks: Swipe[] = [];
  let casino: StackCasino[] = [];
  let casinoFirst = false;
  if (realMode()) {
    try {
      const r = await c.call<{ picks: Swipe[]; casino: StackCasino[]; casinoFirst?: boolean; nextAt?: number }>('betStack', { stars: [...starred], seen: seenEv });
      if (r.nextAt) {
        localStorage.setItem('smr.sb.stackDone', String(r.nextAt - STACK_WAIT));
        stackClock();
        return stackWait(r.nextAt);
      }
      picks = r.picks;
      casino = r.casino;
      casinoFirst = !!r.casinoFirst;
      stackPreview = false;
    } catch (e) {
      // a server without Bet Stacks yet (an older build): the preview stack, so it can still be tried
      if (!/betStack|unknown|not found|no such/i.test(e instanceof Error ? e.message : '')) return c.toast(e instanceof Error ? e.message : 'Bet Stacks didn’t load. Try again', 'warn');
      stackPreview = true;
      c.toast('This server doesn’t have Bet Stacks yet, so this is the preview: nothing you place or claim here is real.', 'info', { title: 'Preview' });
    }
  }
  if (!realMode() || stackPreview) {
    // the preview keeps the same rules on this device: an hour after finishing, and never the same game twice
    const doneAt = Number(localStorage.getItem('smr.sb.stackDone') ?? 0);
    if (doneAt && Date.now() < doneAt + STACK_WAIT) return stackWait(doneAt + STACK_WAIT);
    const shown = new Set<string>(JSON.parse(localStorage.getItem('smr.sb.stackShown') ?? '[]') as string[]);
    picks = localStack().filter((x) => !shown.has(x.fid));
    localStorage.setItem('smr.sb.stackShown', JSON.stringify([...shown, ...picks.slice(0, 10).map((x) => x.fid)].slice(-2000)));
    // the preview: two of the originals, with an offer unless they've had one on that game here
    const had = new Set<string>(JSON.parse(localStorage.getItem('smr.sb.stackHad') ?? '[]') as string[]);
    casino = ['coinflip', 'roulette', 'blackjack'].sort(() => Math.random() - 0.5).slice(0, 2).map((g) => ({ gameId: g, name: c.gameArt?.(g)?.name ?? g, ...(had.has(g) ? {} : { id: 'local', count: 10, bet: 200_000, currency: 'USD' }) }));
  }
  const deck: Swipe[] = picks.slice(0, 10).map((p) => ({ ...p }));
  // casino cards: third and seventh (or last when the stack is short)
  // casino cards third and seventh; first for someone who mostly plays the casino
  casino.forEach((k, j) => deck.splice(Math.min(deck.length, j ? 6 : casinoFirst ? 0 : 2), 0, { fid: '', mid: '', oid: '', why: 'Casino', casino: k }));
  if (!deck.length) return c.toast('Nothing in your stack right now. Try again when more games are on', 'info');
  openSwipe([], deck);
}
/** the preview's stack: the teams, leagues and sports of the bets on this device, else the big games */
function localStack(): Swipe[] {
  const team = new Map<string, number>(), league = new Map<string, number>(), sport = new Map<string, number>();
  for (const b of bets.slice(0, 200)) for (const l of b.legs ?? []) {
    const f = events.get(l.fid)?.fixture ?? fixtureNow(l.fid);
    sport.set(l.sport, (sport.get(l.sport) ?? 0) + 1);
    if (f) league.set(f.league, (league.get(f.league) ?? 0) + 1);
    const names = f ? (l.side === 'home' || l.side === 'h' ? [f.home.name] : l.side === 'away' || l.side === 'a' ? [f.away.name] : [f.home.name, f.away.name]) : String(l.match ?? '').split(/\s+(?:@|v|vs\.?)\s+/);
    for (const n of names) team.set(n, (team.get(n) ?? 0) + 1);
  }
  const taken = new Set(slip.map((p) => p.key));
  const out: Swipe[] = [];
  const all = fixtures().filter((f) => f.status !== 'final' && f.markets.some((m) => (m.id === 'ml' || m.id === '1x2') && !m.suspended));
  const BIG = new Set(['nfl', 'nba', 'epl', 'laliga', 'seriea', 'bundesliga', 'ucl', 'nhl', 'mlb', 'ligue1', 'euroleague']);
  const scored = all.map((f) => {
    const t = Math.max(team.get(f.home.name) ?? 0, team.get(f.away.name) ?? 0);
    const opened = seenEv.indexOf(f.id);
    const star = starred.has(`ev:${f.id}`) ? 4 : starred.has(f.league) ? 2.5 : starred.has(`sp:${f.sport}`) ? 1.2 : 0;
    return { f, t, s: (opened >= 0 ? 9 - Math.min(6, opened) * .8 : 0) + t * 6 + star * 3 + (league.get(f.league) ?? 0) * 2 + (sport.get(f.sport) ?? 0) + (f.status === 'live' ? 1.5 : 0) + (BIG.has(f.league) ? 1 : 0) + f.markets.length / 20 };
  }).sort((a, b) => b.s - a.s || a.f.start - b.f.start);
  const perLeague = new Map<string, number>(), perSport = new Map<string, number>();
  for (const { f, t } of scored) {
    if (out.length >= 10) break;
    if ((perLeague.get(f.league) ?? 0) >= 3 || (perSport.get(f.sport) ?? 0) >= 6) continue;
    perLeague.set(f.league, (perLeague.get(f.league) ?? 0) + 1);
    perSport.set(f.sport, (perSport.get(f.sport) ?? 0) + 1);
    const m = f.markets.find((x) => (x.id === 'ml' || x.id === '1x2') && !x.suspended)!;
    const backed = t ? ((team.get(f.home.name) ?? 0) >= (team.get(f.away.name) ?? 0) ? 'h' : 'a') : '';
    const o = (backed && m.outcomes.find((x) => x.id.endsWith(':' + backed))) || [...m.outcomes].sort((a, b) => dec(a.price) - dec(b.price))[0]!;
    if (taken.has(pickKey(f.id, o.id))) continue;
    out.push({ fid: f.id, mid: m.id, oid: o.id, why: t ? 'Your team' : 'Popular' });
  }
  return out;
}
/** the deck: drag (or tap) right to add to the slip, left to skip; arrow keys too */
function openSwipe(src: { fid: string; mid: string }[], given?: Swipe[]) {
  swStake = 0;
  const deck = given ?? relatedPicks(src);
  if (!deck.length || !c.modal) return false;
  let at = 0, added = 0;
  // each card's boost: asked for when it comes to the top, 20 seconds to take it, one chance
  type Off = { id: string; price: number; was: number; boost: number; expiresAt: number; secs: number; maxStake?: number };
  const offs = new Map<number, Off | null>();
  let raf = 0;
  const local = !realMode() || stackPreview;
  /** the live site never places a bet or claims anything on this device: only a signed-in account the server takes
   *  bets from can (the practice balance is for the local demo) */
  const blocked = !!c.demo?.() && local;
  const stopHere = () => {
    if (!c.signedIn()) {
      close();
      c.signIn();
      return;
    }
    c.toast(stackPreview ? 'Bet Stacks bets aren’t available on this server yet. Nothing was placed' : 'Real-money sports bets open soon. Nothing was placed', 'info', { title: 'Betting opens soon' });
  };
  const { panel, close } = c.modal(`<div class="sw-deck" data-sw-deck>${deck.map((w, i) => swipeCard(w, i, deck.length)).join('')}
      <article class="sw-card sw-end wp sb-lit" data-sw-end><div class="wp-top sw-hero"><i class="tk4-sh" aria-hidden="true"></i><span class="wp-h"><span class="wp-k"><small>Bet Stacks</small></span><span class="sw-big"><b>All done</b></span></span><span class="wp-tools"><button type="button" class="wp-x" data-sw-close aria-label="Close">${SW_X}</button></span></div>
        <div class="sw-endc"><b>That’s every pick for now</b><span data-sw-sum></span></div>
        <div class="wp-tear" aria-hidden="true"></div>
        <div class="sw-btns"><button type="button" class="sw-no" data-sw-close>Close</button><button type="button" class="sw-yes" data-sw-mybets>My Bets</button></div><div class="wp-id"><span></span><span></span></div></article>
      <button type="button" class="sw-arr r" data-sw-next aria-label="Next pick">${c.svg('chev', 'ic')}</button></div>`, { onClose: () => (document.removeEventListener('keydown', key), cancelAnimationFrame(raf)) });
  // the ticket pop-up's frame: no panel of its own, just the card
  panel.classList.add('wpm-panel', 'sw-panel');
  const cards = () => [...panel.querySelectorAll<HTMLElement>('.sw-card')];
  const top = () => cards().find((x) => Number(x.dataset.sw) === at && !x.dataset.gone);
  // tickets stack: the deck is as tall as the top ticket plus the edges of the two behind; each ticket's bites sit on its perforation
  let deckH = 0;
  const sizeDeck = () => {
    const d = panel.querySelector<HTMLElement>('[data-sw-deck]');
    for (const k of cards()) {
      const t = k.querySelector<HTMLElement>('.wp-tear');
      // no perforation showing (a placed ticket): no bites, rather than bites cut into the top corners
      k.style.setProperty('--ty', t && t.offsetParent ? `${t.offsetTop}px` : '-40px');
    }
    const t = top() ?? panel.querySelector<HTMLElement>('[data-sw-end]');
    d?.classList.toggle('done', at >= deck.length);
    if (!d || !t) return;
    // places: 0 on top, then the two behind; the ones behind take exactly the top ticket's height, so only their
    // edges show under it, whatever's on them
    const live = cards().filter((k) => !k.dataset.gone);
    live.forEach((k) => {
      const i = k.dataset.sw === undefined ? deck.length : Number(k.dataset.sw);
      const pos = i - at;
      k.dataset.pos = pos < 0 || pos > 4 ? 'far' : String(pos);
    });
    // every ticket the height of the tallest in the whole stack, measured once and never smaller: nothing resizes as
    // the stack moves on, so the ticket in front never shifts (that was the jump going to the next one)
    if (!deckH || live.some((k) => !k.style.height)) {
      for (const k of live) if (!k.style.height) k.style.height = '';
      deckH = Math.max(deckH, ...live.map((k) => k.scrollHeight));
    }
    // a ticket that needs more room (a long receipt) grows them all once; they never shrink back
    deckH = Math.max(deckH, t.scrollHeight);
    for (const k of live) if (k.style.height !== `${deckH}px`) k.style.height = `${deckH}px`;
    const hh = `${deckH + 30}px`;
    if (d.style.height !== hh) d.style.height = hh;
  };
  let doneSent = false;
  const count = () => {
    sizeDeck();
    const sum = panel.querySelector<HTMLElement>('[data-sw-sum]')!;
    sum.textContent = added ? `${added} ${added === 1 ? 'bet' : 'bets'} placed: they’re in My Bets` : 'No bets placed this time';
    // the end of the stack: the next one is ready in an hour
    if (at >= deck.length && !doneSent) {
      doneSent = true;
      const next = Date.now() + STACK_WAIT;
      sum.textContent += `. Your next stack is ready at ${clock(next)}.`;
      // this device remembers too (so a slow or older server can't lose it); the server's word counts across devices
      localStorage.setItem('smr.sb.stackDone', String(Date.now()));
      if (!local) void c.call('betStackDone', {}).catch(() => undefined);
      stackClock();
    }
    // the next ticket's boost (and its lightning) starts once the last one has landed, not during the throw
    const i = at;
    setTimeout(() => i === at && void offerFor(i), 380);
  };
  // the top card's boost: from the server (real money), or worked out here on the preview's play balance
  const offerFor = async (i: number) => {
    if (i >= deck.length || offs.has(i)) return;
    offs.set(i, null);
    const w = deck[i]!;
    if (w.casino) {
      // a casino offer: the same 20 seconds, one chance; once it's gone it's gone
      const k = w.casino;
      if (!k.id || k.claimed || k.got) return;
      const off: Off = { id: k.id, price: 0, was: 0, boost: 0, expiresAt: Date.now() + 12_000, secs: 12 };
      offs.set(i, off);
      const el = top();
      if (!el) return;
      el.querySelector<HTMLElement>('[data-sw-tm]')!.hidden = false;
      el.querySelector<HTMLElement>('[data-sw-barw]')!.hidden = false;
      sizeDeck();
      return countdown(i, el, off);
    }
    const f = events.get(w.fid)?.fixture ?? fixtureNow(w.fid);
    const o = f?.markets.find((x) => x.id === w.mid)?.outcomes.find((x) => x.id === w.oid);
    if (!f || !o) return;
    let off: Off | null = null;
    if (local) {
      const r = boostRule(o.price);
      off = r ? { id: 'local', price: boostedPrice(o.price), was: o.price, boost: r.boost, expiresAt: Date.now() + 12_000, secs: 12, maxStake: r.cap } : null;
    } else {
      try {
        off = (await c.call<{ offer: Off | null }>('sportsOffer', { fid: w.fid, mid: w.mid, side: w.oid.split(':')[1], currency: c.currency?.() ?? 'USDT' })).offer;
        // the server's clock: count down from now on this page, the same 20 seconds
        if (off) off.expiresAt = Date.now() + off.secs * 1000 - 400;
      } catch {
        off = null;
      }
    }
    if (i !== at) return;
    const el = top();
    if (!el) return;
    if (!off) {
      // no boost for this one (signed out, limited, a market paused): the plain price, no timer
      el.classList.remove('boosted');
      for (const sel of ['[data-sw-boost]', '[data-sw-tm]', '[data-sw-barw]']) el.querySelector<HTMLElement>(sel)!.hidden = true;
      el.querySelector<HTMLElement>('[data-sw-price]')!.innerHTML = `<b>${odds(o.price)}</b>`;
      el.querySelector<HTMLElement>('[data-sw-legp]')!.textContent = odds(o.price);
      el.querySelector<HTMLElement>('[data-sw-cap]')!.textContent = '';
      el.dataset.cap = String(BOOST_CAP); // no boost: the same chips (a bigger stake goes through the slip)
      offs.set(i, null);
      paintStake(el);
      sizeDeck();
      return;
    }
    offs.set(i, off);
    el.querySelector<HTMLElement>('[data-sw-boost]')!.hidden = false;
    el.querySelector<HTMLElement>('[data-sw-tm]')!.hidden = false;
    el.querySelector<HTMLElement>('[data-sw-barw]')!.hidden = false;
    el.querySelector<HTMLElement>('[data-sw-pct]')!.textContent = `+${Math.round(off.boost * 100)}%`;
    el.querySelector<HTMLElement>('[data-sw-price]')!.innerHTML = `<s>${odds(off.was)}</s><b class="bs-foil">${odds(off.price)}</b>`;
    el.querySelector<HTMLElement>('[data-sw-legp]')!.innerHTML = `<b class="bs-foil">${odds(off.price)}</b>`;
    paintStake(el);
    if (off.maxStake) {
      el.dataset.cap = String(off.maxStake);
      el.querySelector<HTMLElement>('[data-sw-cap]')!.textContent = `Max stake ${usd(off.maxStake).replace(/\.00$/, '')}`;
    }
    el.classList.add('boosted');
    sizeDeck();
    countdown(i, el, off);
  };
  // the timer on the top ticket: the bar runs down, the seconds shake through the last five, and at nothing the
  // ticket goes (the offer with it)
  const countdown = (i: number, el: HTMLElement, off: Off) => {
    cancelAnimationFrame(raf);
    let lastS = -1;
    const frame = () => {
      const left = off!.expiresAt - Date.now();
      const bar = el.querySelector<HTMLElement>('[data-sw-bar]'), txt = el.querySelector<HTMLElement>('[data-sw-left]');
      if (!bar || !txt || !el.isConnected || i !== at) return;
      bar.style.transform = `scaleX(${Math.max(0, left / (off!.secs * 1000))})`;
      const sec = Math.ceil(left / 1000);
      txt.textContent = left > 0 ? `${sec}s` : 'Gone';
      el.classList.toggle('hurry', left < 5000);
      // a shake on each of the last five seconds
      if (left > 0 && left < 5000 && sec !== lastS) {
        txt.classList.remove('shake');
        void txt.offsetWidth;
        txt.classList.add('shake');
      }
      lastS = sec;
      // one chance: when the time's up the boost goes with the card
      if (left <= 0) {
        el.classList.add('expired');
        setTimeout(() => i === at && decide(false), 650);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };
  // decide the top card: fly it off that way, and add it if it went right
  // yes adds the pick (only the Add button does); dir is the way the ticket flies off (a swipe either way skips)
  // while the top ticket is dragged or thrown, the ones behind show whole (at rest only their bottom edges show, so the
  // top ticket's bites are real holes onto the page)
  let movingT = 0;
  const moving = (on: boolean, after = 0) => {
    clearTimeout(movingT);
    const d = panel.querySelector<HTMLElement>('[data-sw-deck]');
    if (on || !after) d?.classList.toggle('moving', on);
    else movingT = window.setTimeout(() => d?.classList.remove('moving'), after);
  };
  const decide = (yes: boolean, dir = yes ? 1 : -1, placedIt = false) => {
    const el = top();
    if (!el) return;
    cancelAnimationFrame(raf);
    el.dataset.gone = '1';
    if (yes || placedIt) el.style.setProperty('--add', '1');
    // its lightning stops as it's thrown (a canvas redrawn under a moving card costs every frame)
    el.querySelectorAll('canvas').forEach((cv) => cv.remove());
    const gone = deck[at]?.casino;
    if (!yes && gone?.id && gone.id !== 'local' && !gone.got) void c.call('betStackPass', { id: gone.id }).catch(() => undefined);
    // off the side of the screen, carrying on from where a drag left it; it fades only near the end, so it reads as
    // thrown rather than vanishing
    const cs = getComputedStyle(el).transform;
    const from = cs && cs !== 'none' ? new DOMMatrixReadOnly(cs).m41 : 0;
    const to = dir * (innerWidth / 2 + el.offsetWidth);
    const ms = Math.round(Math.max(260, Math.min(460, 460 * (1 - Math.abs(from) / Math.abs(to)))));
    el.style.transition = `transform ${ms}ms cubic-bezier(.3,.6,.4,1), opacity ${Math.round(ms * 0.5)}ms linear ${Math.round(ms * 0.5)}ms`;
    el.style.transform = `translateX(${to}px) rotate(${dir * 16}deg)`;
    el.style.opacity = '0';
    if (yes) {
      const w = deck[at]!;
      const f = events.get(w.fid)?.fixture ?? fixtureNow(w.fid);
      const m = f?.markets.find((x) => x.id === w.mid);
      const o = m?.outcomes.find((x) => x.id === w.oid);
      const off = offs.get(at);
      if (f && m && o && !inSlip(pickKey(f.id, o.id))) {
        const pr = el.querySelector('[data-sw-price]')!.getBoundingClientRect();
        void pr;
        const put = (boost?: Off) => {
          // into the slip without the flying price (the slip is behind the deck's veil): the ticket's Added stamp says it
          pickFrom = null;
          togglePick(f, m, o);
          const sp = slip.find((x) => x.key === pickKey(f.id, o.id));
          if (sp && boost) {
            sp.offer = boost.id;
            sp.boostWas = boost.was;
            sp.price = boost.price;
            saveSlip();
            paintSlip();
          }
        };
        if (off && off.expiresAt > Date.now()) {
          if (off.id === 'local') put(off);
          else void c.call('sportsOfferAccept', { id: off.id }).then(() => put(off), (e: unknown) => (c.toast(e instanceof Error ? e.message : 'That boost has gone', 'info'), put()));
        } else put();
        added++;
      }
    }
    at++;
    swStake = 0;
    moving(true);
    moving(false, 480);
    setTimeout(() => el.remove(), 480);
    count();
  };
  // the top ticket's price now: its boost while the timer runs, else the board's
  const priceNow = () => {
    const w = deck[at];
    const f = w && (events.get(w.fid)?.fixture ?? fixtureNow(w.fid));
    const o = f?.markets.find((x) => x.id === w!.mid)?.outcomes.find((x) => x.id === w!.oid);
    const off = offs.get(at);
    const boosted = off && off.expiresAt > Date.now() && off.price ? off : null;
    return { f, m: f?.markets.find((x) => x.id === w!.mid), o, boosted, price: boosted?.price ?? o?.price ?? 0 };
  };
  const capOf = (el: HTMLElement) => Number(el.dataset.cap) || Infinity;
  const paintStake = (el: HTMLElement) => {
    const { price } = priceNow();
    const cap = capOf(el), st = stakeFor(cap);
    const chips = el.querySelector<HTMLElement>('[data-sw-chips]');
    if (chips) chips.innerHTML = chipsHtml(cap);
    const pays = el.querySelector<HTMLElement>('[data-sw-pays]'), lbl = el.querySelector<HTMLElement>('[data-sw-paysl]'), btn = el.querySelector<HTMLElement>('[data-sw-bet]');
    if (pays && price) pays.textContent = usd(st * dec(price));
    if (lbl) lbl.textContent = `$${st} pays`;
    if (btn) btn.textContent = blocked ? (c.signedIn() ? 'Betting opens soon' : 'Sign in to bet') : `Place $${st} bet`;
  };
  const setStake = (v: number) => {
    if (!(v > 0)) return;
    swStake = v;
    const el = top();
    if (el) paintStake(el);
  };
  // place the top ticket's pick as a single, right here (no slip): at its boosted price while the timer runs
  const placeTop = async () => {
    const el = top();
    const { f, m, o, boosted, price } = priceNow();
    if (!el || !f || !m || !o) return;
    if (blocked) return stopHere();
    if (m.suspended) return c.toast('That market is paused for a moment. Try again in a few seconds', 'info');
    const stake = stakeFor(capOf(el));
    const pick: Pick = { key: pickKey(f.id, o.id), fid: f.id, mid: m.id, side: o.id.split(':')[1]!, line: o.line, price, label: o.label, market: m.name, match: `${f.away.short} @ ${f.home.short}`.replace(/^(.*) @ (.*)$/, f.sport === 'soccer' ? `${f.home.short} v ${f.away.short}` : '$1 @ $2'), sport: f.sport, start: f.start, ...(boosted ? { boostWas: boosted.was } : {}) };
    const btn = el.querySelector<HTMLButtonElement>('[data-sw-bet]');
    if (btn) btn.disabled = true;
    try {
      let bet: Bet;
      if (!local) {
        const why = limitProblem([{ legs: [pick], stake }]);
        if (why) return void c.toast(why, 'info');
        if (boosted && boosted.id !== 'local') await c.call('sportsOfferAccept', { id: boosted.id });
        const out = await c.call<{ placed: true; bet: Bet } | { placed: false; changed: { price: number }[] }>('sportsPlace', {
          currency: c.currency?.() ?? 'USDT', stake, accept: sbSet.odds,
          legs: [{ fid: pick.fid, mid: pick.mid, side: pick.side, price: pick.price, ...(boosted && boosted.id !== 'local' ? { offer: boosted.id } : {}) }],
        });
        if (!out.placed) return void c.toast(`The price moved${out.changed[0] ? ` to ${odds(out.changed[0].price)}` : ''}. Check it and place again`, 'info');
        bet = out.bet;
        c.balanceChanged?.();
      } else {
        if (stake > pbal + 1e-9) return void c.toast(`Not enough balance: that's ${usd(stake)} and you have ${usd(pbal)}`, 'info');
        bet = { id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), legs: [{ ...pick }], stake, dec: dec(price), status: 'open', paid: 0, results: {} };
        pbal -= stake;
      }
      bets = [bet, ...bets];
      if (local) saveWallet();
      noteLocalBets([bet]);
      added++;
      // the ticket says it's placed; Next moves on
      cancelAnimationFrame(raf);
      el.classList.add('placed');
      el.style.setProperty('--ty', '-40px');
      el.querySelector<HTMLElement>('[data-sw-betrow]')!.hidden = true;
      el.querySelector<HTMLElement>('[data-sw-barw]')!.hidden = true;
      el.querySelector<HTMLElement>('[data-sw-tm]')!.hidden = true;
      // the slip's own receipt: the tick, what was placed, the bet as its ticket
      el.querySelector<HTMLElement>('[data-sw-donel]')!.textContent = `1 bet · ${usd(bet.stake)} to win ${usd(bet.stake * bet.dec - bet.stake)}`;
      el.querySelector<HTMLElement>('[data-sw-rtk]')!.innerHTML = receiptTicket(bet);
      requestAnimationFrame(() => holeTickets(el));
      el.querySelector<HTMLElement>('[data-sw-done]')!.hidden = false;
      sizeDeck();
    } catch (e) {
      c.toast(e instanceof Error ? e.message : 'That bet wasn’t placed', 'info');
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  const claim = async () => {
    const el = top();
    const k = deck[at]?.casino;
    if (!el || !k?.id) return;
    if (blocked) return stopHere();
    if ((offs.get(at)?.expiresAt ?? 0) < Date.now()) return c.toast('That offer has gone', 'info');
    cancelAnimationFrame(raf);
    const btn = el.querySelector<HTMLButtonElement>('[data-sw-claim]');
    if (btn) btn.disabled = true;
    try {
      if (k.id === 'local') {
        const had = new Set<string>(JSON.parse(localStorage.getItem('smr.sb.stackHad') ?? '[]') as string[]);
        had.add(k.gameId);
        localStorage.setItem('smr.sb.stackHad', JSON.stringify([...had]));
      } else await c.call('betStackClaim', { id: k.id });
      k.got = true;
      const i = at;
      el.insertAdjacentHTML('afterend', casinoCard(k, i, deck.length));
      el.remove();
      sizeDeck();
      const nm = c.gameArt?.(k.gameId)?.name ?? k.name;
      // a preview (no live sportsbook on this server) can't give real free bets: say so rather than pretend
      if (k.id === 'local') c.toast(`This is a preview, so nothing was added. On the live site, ${k.count} free bets on ${nm} go into Rewards.`, 'info', { title: 'Preview' });
      else c.toast(`${k.count} free bets on ${nm} are in Rewards for 7 days`, 'ok', { title: 'Free bets added' });
    } catch (e) {
      if (btn) btn.disabled = false;
      c.toast(e instanceof Error ? e.message : 'That offer has gone', 'warn');
    }
  };
  // dragging the top card: it follows the finger, tilts, and shows Skip (a swipe either way skips; only Add adds)
  let drag: { id: number; x: number; el: HTMLElement } | null = null;
  panel.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.sw-card');
    if (!el || el !== top() || (e.target as HTMLElement).closest('button')) return;
    drag = { id: e.pointerId, x: e.clientX, el };
    moving(true);
    el.setPointerCapture(e.pointerId);
    el.style.transition = 'none';
  });
  panel.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    drag.el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    drag.el.style.setProperty('--skip', String(Math.max(0, Math.min(1, Math.abs(dx) / 110))));
  });
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, el = drag.el;
    drag = null;
    if (Math.abs(dx) > 110) return decide(false, dx > 0 ? 1 : -1);
    el.style.transition = 'transform 220ms cubic-bezier(.2,.7,.3,1)';
    el.style.transform = '';
    el.style.setProperty('--skip', '0');
    moving(false, 240);
  };
  panel.addEventListener('pointerup', up);
  panel.addEventListener('pointercancel', up);
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-sw-close]')) return close();
    // a casino card: claim its free bets (the card stays, its button turns to Play); Play opens the game
    if (t.closest('[data-sw-play]')) return close();
    const st = t.closest<HTMLElement>('[data-sw-st]');
    if (st) return setStake(Number(st.dataset.swSt));
    if (t.closest('[data-sw-bet]')) return void placeTop();
    if (t.closest('[data-sw-nextpick]')) return decide(false, 1, true);
    if (t.closest('[data-sw-mybets]')) {
      close();
      return c.openBets ? c.openBets() : c.go('sports/my-bets');
    }
    if (t.closest('[data-sw-claim]')) return void claim();
    if (t.closest('[data-sw-next]')) decide(false, -1);
    else if (t.closest('[data-sw-yes]')) decide(true);
    else if (t.closest('[data-sw-no]')) decide(false);
    else if (t.closest('[data-sw-slip]')) {
      close();
      openSlip();
    }
  });
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') decide(false, -1);
  };
  document.addEventListener('keydown', key);
  // the casino cards' art, decoded now rather than mid-swipe
  for (const w of deck) {
    const src = w.casino && c.gameArt?.(w.casino.gameId)?.src;
    if (src) {
      const im = new Image();
      im.src = src;
      void im.decode?.().catch(() => undefined);
    }
  }
  count();
  requestAnimationFrame(sizeDeck);
  void document.fonts?.ready.then(sizeDeck);
  return true;
}
function openPass(id: string) {
  const b = bets.find((x) => x.id === id);
  if (!b || !c.modal) return;
  // a pop-up in the middle of the screen on every size (not a bottom sheet): the ticket is the whole card
  const { panel, close } = c.modal(passHtml(b), { onClose: () => (pass = null) });
  panel.classList.add('wpm-panel');
  pass = { id, panel, close };
  placeNotch(panel);
  requestAnimationFrame(() => placeNotch(panel));
}
async function cashOutReal(b: Bet, v: number, from?: HTMLElement) {
  try {
    const r = await c.call<{ cashed: true; bet: Bet } | { cashed: false; value: number }>('sportsCashout', { betId: b.id, value: v });
    if (!r.cashed) return c.toast(`The cash out value moved to ${usd(r.value)}. Tap again to take it`, 'info');
    bets = bets.map((x) => (x.id === b.id ? r.bet : x));
    if (from) c.confetti?.(from);
    c.toast(`Cashed out ${usd(r.bet.paid)}`, 'ok');
    c.balanceChanged?.();
    c.rerender?.();
  } catch (e) {
    c.toast(e instanceof Error ? e.message : 'Cash out didn’t go through', 'info');
  }
}
function cashOut(id: string, from?: HTMLElement) {
  const b = bets.find((x) => x.id === id);
  if (!b) return;
  const v = cashValue(b);
  if (v === null) return c.toast('Cash out is paused while a price updates', 'info');
  if (realMode()) return void cashOutReal(b, v, from);
  b.status = 'cashout';
  b.paid = v;
  b.settledAt = Date.now();
  const was = pbal;
  pbal += v;
  saveWallet();
  if (from) c.confetti?.(from);
  rollBal(was, pbal);
  c.toast(`Cashed out ${usd(v)}`, 'ok');
}
/** the balance counts up to its new figure, and glows while it does */
function rollBal(from: number, to: number) {
  const els = [...document.querySelectorAll<HTMLElement>('[data-sb-pbal]')];
  if (!els.length) return;
  document.querySelector('.sb-pbal')?.classList.add('up');
  const t0 = performance.now(), dur = 1100;
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
    els.forEach((el) => (el.textContent = usd(from + (to - from) * e)));
    if (k < 1) requestAnimationFrame(step);
    else setTimeout(() => document.querySelector('.sb-pbal')?.classList.remove('up'), 600);
  };
  requestAnimationFrame(step);
}
let betsTab: 'open' | 'settled' = 'open';
function betCard(b: Bet) {
  const parlay = b.legs.length > 1;
  const pill = b.status === 'open' ? '<span class="sb-bs open">Open</span>' : `<span class="sb-bs ${b.status}">${b.status === 'won' ? 'Won' : b.status === 'lost' ? 'Lost' : 'Push'}</span>`;
  const legs = b.legs
    .map((l) => {
      const r = b.results[l.key];
      const f = local?.fixture(l.fid);
      const st = f?.status === 'live' ? `<em class="lv">${c.esc(f.clock ?? 'Live')}${f.score ? ` · ${f.score.away}-${f.score.home}` : ''}</em>` : f?.status === 'final' && f.score ? `<em>Final · ${f.score.away}-${f.score.home}</em>` : `<em>${c.esc(when(l.start))}</em>`;
      return `<li class="${r ?? ''}"><i class="sb-lgd">${r === 'won' ? '✓' : r === 'lost' ? '✕' : ''}</i><div><b>${c.esc(l.label)}${l.line === undefined ? '' : /total|^at|tt|h1t/.test(l.mid) ? ` ${l.line}` : ` ${l.line > 0 ? '+' : ''}${l.line}`}</b><small>${c.esc(l.market)} · ${c.esc(l.match)}</small>${st}</div><span>${odds(l.price)}</span></li>`;
    })
    .join('');
  const right = b.status === 'open' ? `<span><small>To win</small><b>${usd(b.stake * b.dec - b.stake)}</b></span>` : b.status === 'lost' ? `<span><small>Returned</small><b>$0.00</b></span>` : `<span class="won"><small>Paid</small><b>${usd(b.paid)}</b></span>`;
  return `<article class="sb-bet2 ${b.status}"><header><b>${parlay ? `${b.legs.length}-leg parlay` : 'Single'}</b><span>${asOdds(b.dec)}</span>${b.boost && b.boost > 1 ? `<span class="sb-bboost">${pkSvg()}×${b.boost.toFixed(2)}</span>` : ''}${pill}</header><ul>${legs}</ul><footer><span><small>Stake</small><b>${usd(b.stake)}</b></span>${right}</footer></article>`;
}
function myBetsPage() {
  if (!preview()) return null;
  const open = bets.filter((b) => b.status === 'open'), done = bets.filter((b) => b.status !== 'open');
  const list = betsTab === 'open' ? open : done;
  const won = done.reduce((a, b) => a + b.paid - b.stake, 0);
  return `<header class="sb-ph">${c.svg('bets')}<h1>My Bets</h1></header>
    <section class="sb-wal"><div><small>Preview balance</small><b data-sb-pbal>${usd(pbal)}</b></div><div><small>Open bets</small><b>${open.length}</b></div><div><small>Settled</small><b>${done.length}</b></div><div><small>Net</small><b class="${won >= 0 ? 'up' : 'down'}">${won >= 0 ? '+' : '−'}${usd(Math.abs(won))}</b></div><button type="button" class="sb-btn ghost" data-sb-reset>Reset to $1,000</button></section>
    <nav class="sb-views2"><button type="button" class="${betsTab === 'open' ? 'on' : ''}" data-sb-btab="open">Open <small>${open.length}</small></button><button type="button" class="${betsTab === 'settled' ? 'on' : ''}" data-sb-btab="settled">Settled <small>${done.length}</small></button></nav>
    ${list.length ? `<div class="sb-bets2">${list.map(betCard).join('')}</div>` : empty(betsTab === 'open' ? 'No open bets' : 'Nothing settled yet', betsTab === 'open' ? 'Pick a price, enter a stake and place it. Open bets settle here when the game ends.' : 'Bets move here when their games finish.', '<button type="button" class="sb-btn" data-view="sports/live">See live games</button>')}
    <p class="sb-pnote">Local preview: these bets use a play balance on this device and never reach the back office.</p>`;
}

/** the game page's side cards fold up when they stack under the page (narrow windows); the tracker starts open */
// the match tracker starts open beside the markets on a wide screen; on a phone it starts shut (tap to open)
const accOpen = new Set<string>(typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches ? [] : ['trk']);
const accify = (html: string, key: string) => html.replace('<section class="sb-rc', `<section data-acc="${key}" class="${accOpen.has(key) ? 'acc-open ' : ''}sb-rc`);
let evGroup = 'all';
/** live prices that just moved: the button flashes and an arrow bobs (green up when the price lengthens, red down) */
const lastPx = new Map<string, number>();
const pxMoved = new Map<string, { d: 1 | -1; at: number }>();
const PX_MS = 3200;
function priceOfKey(k: string) {
  const i = k.indexOf('|');
  if (i < 0) return null;
  const fid = k.slice(0, i), oid = k.slice(i + 1);
  const f = events.get(fid)?.fixture ?? fixtures().find((x) => x.id === fid);
  if (!f) return null;
  for (const m of f.markets) {
    if (m.suspended) continue;
    const o = m.outcomes.find((x) => x.id === oid);
    if (o) return o.price;
  }
  return null;
}
function markMoves() {
  const now = Date.now();
  document.querySelectorAll<HTMLElement>('[data-pick]').forEach((el) => {
    const k = el.dataset.pick!;
    const px = priceOfKey(k);
    if (px === null) return;
    const was = lastPx.get(k);
    lastPx.set(k, px);
    if (was !== undefined && was !== px) pxMoved.set(k, { d: px > was ? 1 : -1, at: now });
    const m = pxMoved.get(k);
    const on = !!m && now - m.at < PX_MS;
    el.classList.toggle('px-up', on && m!.d > 0);
    el.classList.toggle('px-dn', on && m!.d < 0);
    const ar = el.querySelector('.px-ar');
    if (on && !ar) el.insertAdjacentHTML('beforeend', `<i class="px-ar" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="${m!.d > 0 ? 'M6 2.5 10 8H2z' : 'M6 9.5 2 4h8z'}"/></svg></i>`);
    else if (!on && ar) ar.remove();
  });
}
const FS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const FS_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
/** the game page's chance chart can be folded away; it stays folded on this device until opened again */
// phones keep their own setting, shut to start: the chart and the tracker are a lot of scrolling before the first bet
const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches;
const CHART_KEY = PHONE ? 'chartShutPhone' : 'chartShut';
let chartShut = keep.get<boolean>(CHART_KEY, PHONE);
/** market tabs: show fades where there's more, turn the mouse wheel sideways, let a mouse drag them */
function tabEdges(n: HTMLElement) {
  n.classList.toggle('more-l', n.scrollLeft > 2);
  n.classList.toggle('more-r', n.scrollLeft + n.clientWidth < n.scrollWidth - 2);
  n.parentElement?.classList.toggle('can-l', n.scrollLeft > 2);
  n.parentElement?.classList.toggle('can-r', n.scrollLeft + n.clientWidth < n.scrollWidth - 2);
}
let tabsWired = false;
/** a line strip: which arrows it needs (more lines to either side), and the chosen line centred the first time */
function stepEdges(n: HTMLElement) {
  const w = n.parentElement;
  if (!w) return;
  w.classList.toggle('can-l', n.scrollLeft > 2);
  w.classList.toggle('can-r', n.scrollLeft < n.scrollWidth - n.clientWidth - 2);
}
function wireSteps() {
  document.querySelectorAll<HTMLElement>('.mk-stepw > .mk-step').forEach((n) => {
    if (!n.dataset.seen) {
      n.dataset.seen = '1';
      const on = n.querySelector<HTMLElement>('button.on');
      // only when it's out of view (a refresh redraws the strip; a strip the player scrolled stays put otherwise)
      if (on && (on.offsetLeft < n.scrollLeft || on.offsetLeft + on.offsetWidth > n.scrollLeft + n.clientWidth)) n.scrollLeft = Math.max(0, on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2);
    }
    stepEdges(n);
  });
}
function wireTabs() {
  wireSteps();
  document.querySelectorAll<HTMLElement>('.sb-evv').forEach((n) => {
    tabEdges(n);
    const on = n.querySelector<HTMLElement>('button.on');
    if (on && !n.dataset.seen) { n.dataset.seen = '1'; n.style.scrollBehavior = 'auto'; n.scrollLeft = Math.max(0, on.offsetLeft - 40); n.style.scrollBehavior = ''; tabEdges(n); }
  });
  if (tabsWired) return;
  tabsWired = true;
  document.addEventListener('scroll', (e) => { const n = e.target as HTMLElement; if (n.classList?.contains('sb-evv')) tabEdges(n); else if (n.classList?.contains('mk-step')) stepEdges(n); }, true);
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.<HTMLElement>('[data-mk-sa]');
    const n = a?.parentElement?.querySelector<HTMLElement>('.mk-step');
    if (a && n) n.scrollBy({ left: Number(a.dataset.mkSa) * Math.max(120, n.clientWidth * 0.7), behavior: 'smooth' });
  });
  document.addEventListener('wheel', (e) => {
    const n = (e.target as HTMLElement).closest?.<HTMLElement>('.sb-evv');
    if (!n || n.scrollWidth <= n.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    n.scrollLeft += e.deltaY;
  }, { passive: false });
  let drag: { n: HTMLElement; x: number; l: number; moved: boolean } | null = null;
  document.addEventListener('pointerdown', (e) => {
    const n = (e.target as HTMLElement).closest?.<HTMLElement>('.sb-evv');
    if (!n || e.pointerType !== 'mouse' || n.scrollWidth <= n.clientWidth) return;
    drag = { n, x: e.clientX, l: n.scrollLeft, moved: false };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    drag.n.classList.add('drag');
    drag.n.scrollLeft = drag.l - dx;
  });
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    setTimeout(() => d.n.classList.remove('drag'), 0);
  });
}
let evGroupFor = '';
// ------------------------------------------------------------------ the game page's markets, like the demo: a row per choice with its chance and price
const ladSel = new Map<string, number>();
const listOpen = new Set<string>();
/** on a price button a team is its abbreviation: "GB +3.5", never "Green Bay Packers +3.5" */
function abbrLabel(f: FeedFixture, label: string) {
  for (const t of [f.home, f.away]) for (const n of [t.name, t.short]) if (n && (label === n || label.startsWith(`${n} `))) return `${t.abbr}${label.slice(n.length)}`;
  return label;
}
function priceBtn(f: FeedFixture, m: FeedMarket, o: FeedOutcome, label0: string) {
  const label = label0 ? abbrLabel(f, label0) : label0;
  const k = pickKey(f.id, o.id);
  return `<button type="button" class="mk-p${inSlip(k) ? ' on' : ''}" data-pick="${c.esc(k)}"${m.suspended ? ' disabled' : ''}>${label ? `<span>${c.esc(label)}</span>` : ''}<b>${m.suspended ? c.svg('lock') : odds(o.price)}</b></button>`;
}
const pctBig = (x: number) => `<span class="mk-c">${x < 0.01 ? '<1%' : pctOf(x)}</span>`;
function teamIn(f: FeedFixture, label: string) {
  return label === f.home.short || label === f.home.name ? f.home : label === f.away.short || label === f.away.name ? f.away : null;
}
/** a card someone opened or shut by hand (true: open); the rest follow their default */
const mkOpen = new Map<string, boolean>();
/** every card on the game page folds: tap its title; the body slides shut. With hundreds of markets, a tab opens its
 *  first two cards and keeps the rest shut until tapped */
function foldable(html: string, key: string, open0 = true) {
  const shut = !(mkOpen.get(key) ?? open0);
  return html
    .replace(/^<section class="([^"]*)"/, `<section data-fold="${c.esc(key)}" class="$1${shut ? ' shut' : ''}"`)
    .replace('</header>', '</header><div class="fold"><div class="fold-in">')
    .replace(/<\/section>$/, '</div></div></section>');
}
/** how many market cards a tab shows (a ladder of lines is one card) */
const blocksIn = (ms: FeedMarket[]) => new Set(ms.map((m) => (m.ladder ? `L|${m.ladder}|${m.name}` : `M|${m.id}`))).size;
const OPEN_FIRST = 2;
function marketsHtml(f: FeedFixture, ms: FeedMarket[], ctr = { n: 0 }) {
  const done = new Set<string>();
  const out: string[] = [];
  for (const m of ms) {
    if (m.ladder) {
      const key = `${m.ladder}|${m.name}`;
      if (done.has(key)) continue;
      done.add(key);
      out.push(foldable(ladderBlock(f, ms.filter((x) => x.ladder === m.ladder && x.name === m.name), key), `mk:${f.id}:${key}`, ctr.n++ < OPEN_FIRST));
    } else out.push(foldable(marketBlock2(f, m), `mk:${f.id}:${m.name}`, ctr.n++ < OPEN_FIRST));
  }
  return out.join('');
}
// ------------------------------------------------------------------ Player props: search, team, player, one row per stat
/** which players are open, and the search (kept across refreshes) */
/** players opened or shut by hand (true: open); otherwise only the first is open */
const ppOpen = new Map<string, boolean>();
let ppQ = '';
/** the All tab's search: every market, pick and player in the game, filtered as you type */
let mkQ = '';
function filterMarkets(root0: ParentNode) {
  const box = root0.querySelector<HTMLElement>('[data-sb-markets]') ?? (root0 as HTMLElement);
  if (!box.querySelector('[data-sb-mq]')) return;
  const q = mkQ.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const words = q.split(/\s+/).filter(Boolean);
  const hit = (el: Element) => { const t = (el.textContent ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return words.every((w) => t.includes(w)); };
  // a market card matches on its name or any pick in it; a player matches on their name or their lines
  box.querySelectorAll<HTMLElement>('section[data-fold]').forEach((sec) => {
    if (sec.querySelector('[data-pp-name]')) return;
    const on = !words.length || hit(sec);
    sec.hidden = !on;
    // a match inside a shut card opens it, so what matched can be seen
    if (on && words.length) sec.classList.remove('shut');
  });
  box.querySelectorAll<HTMLElement>('[data-pp-name]').forEach((pl) => (pl.hidden = !!words.length && !hit(pl)));
  box.querySelectorAll<HTMLElement>('[data-pp-team]').forEach((t) => (t.hidden = !!words.length && !t.querySelector('[data-pp-name]:not([hidden])')));
  // a heading goes when everything under it has
  box.querySelectorAll<HTMLElement>('h3.mk-gh').forEach((h) => {
    let n = h.nextElementSibling, any = false;
    while (n && !n.matches('h3.mk-gh')) {
      if (!(n as HTMLElement).hidden && n.matches('section, .pp, [data-pp-team]')) any = any || !(n.matches('.pp') && !n.querySelector('[data-pp-name]:not([hidden]), section[data-fold]:not([hidden])'));
      n = n.nextElementSibling;
    }
    h.hidden = !!words.length && !any;
  });
  const none = box.querySelector<HTMLElement>('[data-mk-none]');
  if (none) {
    none.hidden = !words.length || !!box.querySelector('h3.mk-gh:not([hidden])');
    const qt = none.querySelector('[data-mk-qt]');
    if (qt) qt.textContent = mkQ;
  }
}
const ppHit = (name: string) => !ppQ.trim() || name.toLowerCase().includes(ppQ.trim().toLowerCase());
/** a prop's player; an older server only names them in the market ("Name · ABB points") */
function playerIn(f: FeedFixture, m: FeedMarket): FeedPlayer | null {
  if (m.player?.name) return m.player;
  const x = /^(.+?) · ([A-Z0-9]{2,4}) (.+)$/.exec(m.name);
  if (!x || !m.ladder) return null;
  return { name: x[1]!, ...(x[2] === f.home.abbr ? { side: 'home' as const } : x[2] === f.away.abbr ? { side: 'away' as const } : {}) };
}
const statName = (m: FeedMarket) => m.stat ?? (m.unit ? m.unit[0]!.toUpperCase() + m.unit.slice(1) : m.name);
const surname = (n: string) => n.split(' ').slice(1).join(' ') || n;
/** the stat in their last five games, oldest first; the latest in a box */
function lastFive(vals: number[] | undefined) {
  if (!vals?.length) return '';
  return `<small class="pp-l5"><span>Last ${vals.length}:</span>${vals.map((v, i) => (i === vals.length - 1 ? `<i class="now">${v}</i>` : `<i>${v}</i><u aria-hidden="true"></u>`)).join('')}</small>`;
}
/**
 * One stat, one row: its name and last five, the line (a picker when there are more), Over and Under. Every line the
 * books offer sits in the one picker: Over/Under pairs, and lines with only an Over (the 10+, 15+ kind), where Under
 * shows as not offered.
 */
function propRow(f: FeedFixture, p: FeedPlayer, key: string, list: FeedMarket[]) {
  type Line = { line: number; m: FeedMarket; a: FeedOutcome; b: FeedOutcome | null };
  const byLine = new Map<number, Line>();
  for (const m of list)
    if (m.outcomes.length === 2 && m.outcomes[0]!.line !== undefined) byLine.set(m.outcomes[0]!.line!, { line: m.outcomes[0]!.line!, m, a: m.outcomes[0]!, b: m.outcomes[1]! });
  for (const m of list)
    if (!(m.outcomes.length === 2 && m.outcomes[0]!.line !== undefined))
      for (const o of m.outcomes) if (o.line !== undefined && !byLine.has(o.line)) byLine.set(o.line, { line: o.line, m, a: o, b: null });
  const lines = [...byLine.values()].sort((x, y) => x.line - y.line);
  if (!lines.length) return marketsHtml(f, list);
  const fk = `${f.id}|pp|${key}`;
  let cur = ladSel.get(fk);
  if (cur === undefined || !byLine.has(cur)) {
    // start on the main line: a full pair nearest even money
    const pairs = lines.filter((x) => x.b);
    cur = (pairs.length ? pairs : lines).reduce((best, x) => (Math.abs(x.a.chance - 0.5) < Math.abs(best.a.chance - 0.5) ? x : best)).line;
  }
  const L = byLine.get(cur)!;
  const stat = statName(L.m);
  const pick = lines.length > 1
    ? `<label class="pp-ln" title="Pick a line"><b>${cur}</b>${c.svg('down', 'ic')}<select data-sb-ppl="${c.esc(fk)}" aria-label="${c.esc(`${p.name} ${stat} line`)}">${lines.map((x) => `<option value="${x.line}"${x.line === cur ? ' selected' : ''}>${x.line}${x.b ? '' : ' (Over only)'}</option>`).join('')}</select></label>`
    : `<span class="pp-ln one"><b>${cur}</b></span>`;
  const under = L.b ? priceBtn(f, L.m, L.b, 'Under') : '<span class="mk-p pp-na"><span>Under</span><b>Not offered</b></span>';
  return `<div class="pp-r${L.m.suspended ? ' susp' : ''}"><div class="pp-s"><b>${c.esc(stat)}</b>${lastFive(L.m.player?.last ?? list.find((m) => m.player?.last)?.player?.last)}</div>${pick}<div class="mk-ps">${priceBtn(f, L.m, L.a, 'Over')}${under}</div></div>`;
}
function playerBlock(f: FeedFixture, k: string, p: FeedPlayer, ms: FeedMarket[], open0 = false) {
  const key = `${f.id}|${k}`;
  const open = ppOpen.get(key) ?? open0;
  const byStat = new Map<string, FeedMarket[]>();
  for (const m of ms) {
    const sk = statName(m);
    byStat.set(sk, [...(byStat.get(sk) ?? []), m]);
  }
  const rows = [...byStat.entries()].map(([sk, list]) => propRow(f, p, sk, list)).join('');
  return `<section class="mk pp-pl${open ? '' : ' shut'}" data-fold="${c.esc(`ppl:${key}`)}" data-pp-name="${c.esc(p.name.toLowerCase())}"${ppHit(p.name) ? '' : ' hidden'}><header role="button" tabindex="0" aria-expanded="${open}"><b>${c.esc(p.name)}</b>${p.pos ? `<em class="pp-pos">${c.esc(p.pos)}</em>` : ''}${p.injury ? `<em class="pp-inj${/^out\b|\bil$|suspen/i.test(p.injury.status) ? ' out' : ''}" title="${c.esc(`On the injury report${p.injury.type ? `: ${p.injury.type}` : ''}`)}">${c.esc(p.injury.status)}${p.injury.type ? ` · ${c.esc(p.injury.type)}` : ''}</em>` : ''}<small>${byStat.size} ${byStat.size === 1 ? 'market' : 'markets'}</small></header><div class="fold"><div class="fold-in">${rows}</div></div></section>`;
}
/** hundreds of props, managed: find a player, players under their team, each one shut until opened */
function propsHtml(f: FeedFixture, ms: FeedMarket[], ctr = { n: 0 }) {
  const players = new Map<string, { p: FeedPlayer; ms: FeedMarket[] }>();
  const rest: FeedMarket[] = [];
  for (const m of ms) {
    const p = playerIn(f, m);
    if (!p) {
      rest.push(m);
      continue;
    }
    const k = p.id ?? p.name;
    const e = players.get(k) ?? { p, ms: [] };
    if (!e.p.side && p.side) e.p = p;
    e.ms.push(m);
    players.set(k, e);
  }
  if (players.size < 2) return marketsHtml(f, ms, ctr);
  const all = [...players.entries()].sort((a, b) => surname(a[1].p.name).localeCompare(surname(b[1].p.name)));
  const sides = usStyle(f) ? (['away', 'home'] as const) : (['home', 'away'] as const);
  const teams = [
    ...sides.map((sd) => ({ key: sd, team: sd === 'home' ? f.home : f.away, list: all.filter(([, e]) => e.p.side === sd) })),
    { key: 'other', team: null, list: all.filter(([, e]) => !e.p.side) },
  ].filter((t) => t.list.length);
  // every player starts shut but the first (when the tab hasn't opened its two cards already)
  const firstKey = ctr.n < OPEN_FIRST && teams[0]?.list[0] ? teams[0].list[0][0] : null;
  ctr.n = Math.max(ctr.n, OPEN_FIRST);
  const body = teams
    .map((t) => {
      const n = t.list.filter(([, e]) => ppHit(e.p.name)).length;
      const head = t.team ? `${badge(t.team, 'sm')}<b>${c.esc(t.team.name)}</b>` : `<b>${teams.length > 1 ? 'More players' : 'Players'}</b>`;
      return foldable(`<section class="pp-tm" data-pp-team${n ? '' : ' hidden'}><header>${head}<small data-pp-n>${n} ${n === 1 ? 'player' : 'players'}</small></header><div class="pp-pls">${t.list.map(([k, e]) => playerBlock(f, k, e.p, e.ms, k === firstKey)).join('')}</div></section>`, `pp:${f.id}:${t.key}`);
    })
    .join('');
  const none = !all.some(([, e]) => ppHit(e.p.name));
  return `<div class="pp"><label class="pp-q">${c.svg('search')}<input data-sb-pq type="search" placeholder="Search for a player" value="${c.esc(ppQ)}" autocomplete="off" spellcheck="false" aria-label="Search for a player"></label><p class="pp-none" data-pp-none${none ? '' : ' hidden'}>No player matches “<span data-pp-qt>${c.esc(ppQ)}</span>”. Check the spelling, or clear the search.</p>${body}${rest.length ? `<h3 class="mk-gh">Scorers and more</h3>${marketsHtml(f, rest, ctr)}` : ''}</div>`;
}
/** the search filters in place: typing never redraws the page */
function filterProps(root0: ParentNode) {
  root0.querySelectorAll<HTMLElement>('[data-pp-team]').forEach((sec) => {
    let n = 0;
    sec.querySelectorAll<HTMLElement>('[data-pp-name]').forEach((pl) => {
      const on = ppHit(pl.dataset.ppName!);
      pl.hidden = !on;
      if (on) n++;
    });
    sec.hidden = !n;
    const sm = sec.querySelector('[data-pp-n]');
    if (sm) sm.textContent = `${n} ${n === 1 ? 'player' : 'players'}`;
  });
  const none = root0.querySelector<HTMLElement>('[data-pp-none]');
  if (none) {
    none.hidden = !!root0.querySelector('[data-pp-name]:not([hidden])');
    const qt = none.querySelector('[data-pp-qt]');
    if (qt) qt.textContent = ppQ;
  }
}
const groupHtml = (f: FeedFixture, x: { id: string; markets: FeedMarket[] }, ctr = { n: 0 }) => (x.id === 'props' ? propsHtml(f, x.markets, ctr) : marketsHtml(f, x.markets, ctr));
/** one market with a line stepper: "Over 9.5 corners", its chance, Over and Under; the stepper moves the line */
function ladderBlock(f: FeedFixture, ms0: FeedMarket[], key: string) {
  // only full pairs can sit on a ladder; a lone price shows as its own market
  const ms = ms0.filter((m) => m.outcomes.length >= 2);
  if (!ms.length) return ms0.map((m) => marketBlock2(f, m)).join('');
  const lines = ms.map((m) => m.outcomes[0]!.line ?? 0);
  const fk = `${f.id}|${key}`;
  let cur = ladSel.get(fk);
  if (cur === undefined || !lines.includes(cur)) {
    // start on the line nearest an even money
    cur = ms.reduce((best, m) => (Math.abs(m.outcomes[0]!.chance - 0.5) < Math.abs(ms.find((x) => x.outcomes[0]!.line === best)!.outcomes[0]!.chance - 0.5) ? m.outcomes[0]!.line ?? 0 : best), lines[0]!);
  }
  const m = ms.find((x) => x.outcomes[0]!.line === cur)!;
  const [a, b] = m.outcomes as [FeedOutcome, FeedOutcome];
  const unit = (m as FeedMarket & { unit?: string }).unit ?? '';
  const spread = m.kind === 'alt_spread';
  const title = spread ? `${a.label} ${cur! > 0 ? '+' : ''}${cur}` : `Over ${cur}${unit && unit.split(' ').length === 1 && !m.name.toLowerCase().includes(unit) ? ` ${unit}` : ''}`; // the card's title already names the market
  // the lines in a strip; arrows either side on desktop when there are more than fit, the chosen one kept in view
  const steps = lines.length > 1 ? `<div class="mk-stepw"><button type="button" class="mk-sa l" data-mk-sa="-1" aria-label="Lower lines" tabindex="-1">${c.svg('chevl')}</button><div class="mk-step" role="group" aria-label="Line">${lines.map((ln) => `<button type="button" class="${ln === cur ? 'on' : ''}" data-sb-lad="${c.esc(fk)}" data-ln="${ln}">${spread && ln > 0 ? '+' : ''}${ln}</button>`).join('')}</div><button type="button" class="mk-sa r" data-mk-sa="1" aria-label="Higher lines" tabindex="-1">${c.svg('chev')}</button></div>` : '';
  return `<section class="mk${m.suspended ? ' susp' : ''}"><header><b>${c.esc(spread ? 'Spread' : m.name)}</b><small>Chance</small></header>
    <div class="mk-r lad"><div class="mk-l"><b>${c.esc(title)}</b></div>${steps}${pctBig(a.chance)}<div class="mk-ps">${priceBtn(f, m, a, spread ? a.label : 'Over')}${priceBtn(f, m, b, spread ? `${b.label} ${-cur! > 0 ? '+' : ''}${-cur!}` : 'Under')}</div></div></section>`;
}
function marketBlock2(f: FeedFixture, m: FeedMarket) {
  const n = m.outcomes.length;
  const head = `<header><b>${c.esc(m.name)}</b>${m.suspended ? '<span class="sb-paused">Paused</span>' : '<small>Chance</small>'}</header>`;
  const ouLike = n === 2 && (/^(Over|Yes)$/.test(m.outcomes[0]!.label) && /^(Under|No)$/.test(m.outcomes[1]!.label));
  if (ouLike) {
    const [a, b] = m.outcomes as [FeedOutcome, FeedOutcome];
    const ln = a.line !== undefined && a.label === 'Over' ? ` ${a.line}` : '';
    return `<section class="mk${m.suspended ? ' susp' : ''}">${head}<div class="mk-r"><div class="mk-l"><b>${c.esc(a.label === 'Over' ? `Over${ln}` : m.name)}</b></div>${pctBig(a.chance)}<div class="mk-ps">${priceBtn(f, m, a, a.label === 'Over' ? 'Over' : 'Yes')}${priceBtn(f, m, b, b.label === 'Under' ? 'Under' : 'No')}</div></div></section>`;
  }
  const list = m.shape === 'list' || n > 4;
  const shown = list && !listOpen.has(`${f.id}|${m.id}`) ? m.outcomes.slice(0, 6) : m.outcomes;
  const rows = shown
    .map((o) => {
      const t = teamIn(f, o.label);
      const [nm, sub] = o.label.includes(' · ') ? o.label.split(' · ') as [string, string] : [o.label, ''];
      const ln = lineText(m.id, o);
      const mark = t ? badge(t, 'sm') : o.label === 'Draw' || o.label === 'Tie' ? '<i class="mk-x">X</i>' : '';
      return `<div class="mk-r">${mark ? `<span class="mk-m">${mark}</span>` : ''}<div class="mk-l"><b>${c.esc(nm)}${ln && !t ? '' : ln ? ` <small>${c.esc(ln)}</small>` : ''}</b>${sub ? `<small>${c.esc(sub)}</small>` : ''}</div>${pctBig(o.chance)}<div class="mk-ps one">${priceBtn(f, m, o, '')}</div></div>`;
    })
    .join('');
  const more = list && m.outcomes.length > 6 ? `<button type="button" class="mk-more" data-sb-mlist="${c.esc(`${f.id}|${m.id}`)}">${listOpen.has(`${f.id}|${m.id}`) ? 'Show fewer' : `Show ${m.outcomes.length - 6} more`}${c.svg(listOpen.has(`${f.id}|${m.id}`) ? 'up' : 'down', 'ic')}</button>` : '';
  return `<section class="mk${m.suspended ? ' susp' : ''}">${head}${rows}${more}</section>`;
}
function marketBlock(f: FeedFixture, m: FeedMarket) {
  const n = m.outcomes.length;
  return `<section class="sb-m${m.suspended ? ' susp' : ''}"><header><b>${c.esc(m.name)}</b>${m.suspended ? '<span class="sb-paused">Paused</span>' : ''}</header><div class="sb-mo n${n > 3 ? 'x' : n}">${m.outcomes
    .map((o) => {
      const k = pickKey(f.id, o.id);
      const ln = m.id === 'total' || m.kind === 'alt_total' || m.kind?.startsWith('tt_') || m.kind === 'h1_total' ? (o.line !== undefined && !/^(Yes|No)$/.test(o.label) ? String(o.line) : '') : lineText(m.id, o);
      return `<button type="button" class="sb-o${inSlip(k) ? ' on' : ''}" data-pick="${c.esc(k)}"${m.suspended ? ' disabled' : ''}><span class="sb-ol">${c.esc(o.label)}${ln ? ` <small>${c.esc(ln)}</small>` : ''}</span><span class="sb-oc">${o.chance < 0.01 ? '<1%' : pctOf(o.chance)}</span><b>${m.suspended ? c.svg('lock') : odds(o.price)}</b></button>`;
    })
    .join('')}</div></section>`;
}
/** placeholders in the page's own shapes while it loads: a shimmer, never a blank */
const sk = (cls: string, n = 1) => Array.from({ length: n }, () => `<div class="skb ${cls}"></div>`).join('');
const marketsSkel = (n = 3) => Array.from({ length: n }, () => `<section class="mk sk-mk"><header>${sk('sk-t')}</header>${sk('sk-row', 2)}</section>`).join('');
const eventSkel = () => `<div class="sk-ev"><div class="sk-crumb">${sk('sk-t')}</div><div class="sb-ev"><div class="sb-evm">${sk('sk-sbd')}${sk('sk-chart')}<div class="sk-tabs">${sk('sk-tab', 5)}</div>${marketsSkel(3)}</div><aside class="sb-rail">${sk('sk-side', 2)}</aside></div></div>`;
const boardSkel = () => `<div class="sk-board"><div class="sk-rail">${sk('sk-chip', 7)}</div><div class="sk-cards">${sk('sk-card', 3)}</div>${sk('sk-h')}<div class="sk-list">${sk('sk-game', 3)}</div></div>`;
/** games this player opened, newest first (Bet Stacks starts with them) */
let seenEv = keep.get<string[]>('seenEv', []);
function noteSeen(id: string) {
  if (seenEv[0] === id) return;
  seenEv = [id, ...seenEv.filter((x) => x !== id)].slice(0, 30);
  keep.set('seenEv', seenEv);
}
function eventPage(id: string) {
  noteSeen(id);
  const ev = events.get(id);
  const base = ev?.fixture ?? fixtures().find((f) => f.id === id);
  if (!ev && !missing.has(id)) void loadEvent(id);
  if (!base) return !missing.has(id) ? eventSkel() : empty('Game not found', 'It may have finished a while ago.', '<button type="button" class="sb-btn" data-view="sports">Sports Home</button>');
  const f = base;
  if (evGroupFor !== id) {
    evGroupFor = id;
    evGroup = 'all';
    ppQ = '';
    mkQ = '';
  }
  const lg = leagueOf(f.league);
  const d = ev?.detail;
  const groups0 = d?.groups ?? [{ id: 'popular', name: 'Popular', markets: f.markets }];
  // All first: every market on one page, under each group's name
  const groups = groups0.length > 1 ? [{ id: 'all', name: 'All', markets: groups0.flatMap((x) => x.markets) }, ...groups0] : groups0;
  const g = groups.find((x) => x.id === evGroup) ?? groups[0]!;
  const markets = f.status === 'final'
    ? empty('This game is over', f.score ? `Final score: ${f.home.short} ${f.score.home}, ${f.away.short} ${f.score.away}.` : 'Bets on it have been settled.')
    : (() => {
        const ctr = { n: 0 }; // the first two cards of the tab open, across its groups
        return g.id === 'all'
          ? `<label class="pp-q mk-q">${c.svg('search')}<input data-sb-mq type="search" placeholder="Search markets: corners, first half, a player…" value="${c.esc(mkQ)}" autocomplete="off" spellcheck="false" aria-label="Search markets"></label><p class="pp-none" data-mk-none hidden>No market matches “<span data-mk-qt></span>”. Try another word, or clear the search.</p>` + groups0.map((x) => `<h3 class="mk-gh">${c.esc(x.name)}</h3>${groupHtml(f, x, ctr)}`).join('')
          : groupHtml(f, g, ctr);
      })() +
      (!ev || d?.loading ? `<p class="sk-note"><i class="sk-spin"></i>Loading more markets</p>${marketsSkel(2)}` : '') +
      // in play, the books often offer only the main lines; say so, so a short list doesn't look broken
      // no prices at all: the books have pulled them for now (a stoppage, a review, a big moment); say that, not "main lines"
      (ev && !d?.loading && !groups0.some((x) => x.markets.length) ? `<p class="mk-few">${f.status === 'live' ? 'Betting on this game is paused right now. Prices come back as soon as the books post them again.' : 'No prices for this game yet. They open as soon as the books post them.'}</p>` :
      ev && !d?.loading && groups0.length === 1 ? `<p class="mk-few">${f.status === 'live' ? 'In play, only the main lines are offered for this game right now. More open as the books post them.' : 'Only the main lines are offered for this game so far. Props and more open as the books post them.'}</p>` : '');
  const pills = groups.length > 1 && f.status !== 'final' ? `<div class="sb-evw"><button type="button" class="sb-sra l" data-sb-ts="-1" aria-label="Scroll left">${c.svg('chevl')}</button><nav class="sb-views sb-evv" aria-label="Markets">${groups.map((x) => `<button type="button" class="${x.id === g.id ? 'on' : ''}" data-sb-evg="${x.id}">${c.esc(x.name)}<small>${blocksIn(x.markets)}</small></button>`).join('')}</nav><button type="button" class="sb-sra r" data-sb-ts="1" aria-label="Scroll right">${c.svg('chev')}</button></div>` : '';
  const us = usStyle(f);
  const [l, r] = us ? [f.away, f.home] : [f.home, f.away];
  // who wins: one bar split by each side's chance (and the draw)
  const segs = f.sport === 'soccer' ? [[f.home, f.chance[0]!], [null, f.chance[1]!], [f.away, f.chance[2]!]] as const : us ? [[f.away, f.chance[1]!], [f.home, f.chance[0]!]] as const : [[f.home, f.chance[0]!], [f.away, f.chance[1]!]] as const;
  const who = f.status === 'final' ? '' : `<section class="sb-rc"><h3>${f.status === 'live' ? 'Win probability' : 'Who wins?'}</h3><div class="sb-wbar">${segs.map(([t, p]) => `<i style="width:${Math.round(p * 100)}%;--tc:${t ? c.esc(t.color) : '#59636d'}"></i>`).join('')}</div><div class="sb-wlab n${segs.length}">${segs.map(([t, p]) => `<span>${t ? badge(t, 'xs') : ''}<em>${t ? c.esc(t.abbr) : 'Draw'}</em><b>${pctOf(p)}</b></span>`).join('')}</div></section>`;
  const FORM: Record<string, string> = { W: 'w', D: 'd', L: 'l' };
  const form = d && (d.form.home.length || d.form.away.length) ? `<section class="sb-rc"><h3>Form<small>Last 5</small></h3>${[[l, l === f.home ? d.form.home : d.form.away], [r, r === f.home ? d.form.home : d.form.away]].map(([t, fm]) => `<div class="sb-form">${badge(t as FeedFixture['home'], 'sm')}<span>${c.esc((t as FeedFixture['home']).name)}</span><span class="sb-fch">${(fm as string[]).map((x) => `<i class="${FORM[x]}">${x}</i>`).join('')}</span></div>`).join('')}</section>` : '';
  let h2h = '';
  if (d?.h2h.length) {
    const won = (name: string) => d.h2h.filter((m) => (m.home === name ? m.hs > m.as : m.away === name ? m.as > m.hs : false)).length;
    const ties = d.h2h.filter((m) => m.hs === m.as).length;
    const tiles = [[`${l.abbr} wins`, won(l.name)], ...(f.sport === 'soccer' ? [['Draws', ties]] : []), [`${r.abbr} wins`, won(r.name)]] as [string, number][];
    h2h = `<section class="sb-rc"><h3>Head to head</h3><div class="sb-h2t n${tiles.length}">${tiles.map(([k, n]) => `<span><b>${n}</b><small>${c.esc(k)}</small></span>`).join('')}</div><ul class="sb-h2l">${d.h2h.map((m) => `<li><small>${new Date(m.at).toLocaleDateString([], { month: 'short', year: 'numeric' })}</small><span class="r">${c.esc(m.home)}</span><b>${m.hs}-${m.as}</b><span>${c.esc(m.away)}</span></li>`).join('')}</ul></section>`;
  }
  const stats = d?.stats.length ? `<section class="sb-rc"><h3>Season stats</h3>${d.stats.map((x) => { const tot = x.hv + x.av || 1; const lv = l === f.home ? x.hv : x.av, rv = l === f.home ? x.av : x.hv; return `<div class="sb-st"><div><b>${l === f.home ? c.esc(x.home) : c.esc(x.away)}</b><small>${c.esc(x.label)}</small><b>${l === f.home ? c.esc(x.away) : c.esc(x.home)}</b></div><div class="sb-stb"><i style="width:${(lv / tot) * 100}%;--tc:${c.esc(l.color)}"></i><i style="width:${(rv / tot) * 100}%;--tc:${c.esc(r.color)}"></i></div></div>`; }).join('')}</section>` : '';
  const more = fixtures().filter((x) => x.league === f.league && x.id !== f.id && open(x)).slice(0, 4);
  const moreHtml = more.length ? `<section class="sb-rc"><h3>More ${c.esc(lg?.short ?? '')} games</h3>${more.map((x) => `<button type="button" class="sb-ri" data-view="sports/event/${c.esc(x.id)}"><span class="sb-rb">${badge(x.away, 'sm')}${badge(x.home, 'sm')}</span><span class="sb-rt"><b>${c.esc(title(x, false))}</b><small>${c.esc(x.status === 'live' ? (x.clock ?? 'Live') : when(x.start))}</small></span></button>`).join('')}</section>` : '';
  // the breadcrumb: Sport › League › this game, one bar; each part's chevron lists where else you could go at that level
  const seg = (label: string, view: string, dd: string, ddLabel: string, on = false) => `<span class="bc-seg${on ? ' on' : ''}">${on ? `<span class="bc-l">${c.esc(label)}</span>` : `<button type="button" class="bc-l" data-view="${view}">${c.esc(label)}</button>`}<button type="button" class="bc-dd" data-bc-dd="${dd}" aria-haspopup="menu" aria-expanded="false" aria-label="${c.esc(ddLabel)}">${c.svg('down', 'ic')}</button></span>`;
  const [ta, tb] = f.sport === 'soccer' || f.sport === 'mma' || f.sport === 'esports' ? [f.home, f.away] : [f.away, f.home];
  return `<nav class="sb-crumbs" aria-label="Breadcrumb"><!--bc-back--><div class="bc-bar" data-bc-bar data-bc-fid="${c.esc(f.id)}"><div class="bc-scr" data-bc-scr>${seg(SPORT_NAME[f.sport] ?? f.sport, `sports/${f.sport}`, 'sport', 'Other sports')}<i class="bc-sep" aria-hidden="true"></i>${lg ? `${seg(lg.name, `sports/${f.sport}/${lg.id}`, 'league', `Other ${SPORT_NAME[f.sport] ?? ''} leagues`)}<i class="bc-sep" aria-hidden="true"></i>` : ''}${seg(`${ta.abbr} - ${tb.abbr}`, '', 'game', `Other ${lg?.short ?? ''} games`, true)}</div></div></nav>
    <div class="sb-ev">
      <div class="sb-evm">
        ${scoreboard(f)}
        ${chanceCard(f, ev?.history)}
        ${pills}
        <div class="sb-ms" data-sb-markets>${markets}</div>
        ${sgpIdeas(f)}
      </div>
      <aside class="sb-rail" data-sb-evrail>${accify(trackerCard(f, d), 'trk')}${accify(who, 'who')}${accify(form, 'form')}${accify(h2h, 'h2h')}${accify(stats, 'stats')}${accify(moreHtml, 'more')}</aside>
    </div>`;
}

// ------------------------------------------------------------------ loading and refreshing
let boardRetry = 0;
let emptyTries = 0;
async function loadBoard() {
  if (loading) return loading;
  // the live site never falls back to the made-up games: a failed or still-filling board is asked again in 3 seconds
  const live = !!c.demo?.();
  loading = (local || SHIFT ? Promise.resolve(localBoard()) : c.call<Board>('sportsBoard', {}).catch((e) => (live ? Promise.reject(e) : localBoard())))
    .then((b) => {
      const had = board?.fixtures.length ?? 0;
      board = b;
      // an empty board is asked again a few times (the server may be restarting), then believed
      if (b.fixtures.length) emptyTries = 0;
      if (b.warming || (live && !b.fixtures.length && emptyTries++ < 5)) retryBoard();
      // games arrived (after a restart, or a slow first answer): draw the page again, not just its prices
      else if (!had && b.fixtures.length && root?.isConnected) queueMicrotask(() => paint(false));
      for (const f of b.fixtures) {
        const e = events.get(f.id);
        if (e) e.fixture = f;
      }
      repriceSlip();
      if (!had && b.fixtures.length) queueMicrotask(() => c.boardChanged?.());
    })
    .catch(() => {
      if (live) retryBoard();
    })
    .finally(() => (loading = null));
  return loading;
}
function retryBoard() {
  if (boardRetry) return;
  boardRetry = window.setTimeout(() => {
    boardRetry = 0;
    void loadBoard().then(() => root?.isConnected && paint(false));
  }, 3_000);
}
/** the board is still coming (a slow answer, or the server filling up after a restart): show its shape, not "no games" */
const boardWaiting = () => !board || !!board.warming || (!!c.demo?.() && !board.fixtures.length && !!boardRetry);
async function loadEvent(id: string) {
  // never finish inside the render that asked (the page's own simulation answers at once)
  await Promise.resolve();
  if (loadingEv.has(id)) return;
  loadingEv.add(id);
  const had = events.has(id);
  try {
    if (SHIFT) local ??= new SimFeed(simNow, { showcase: true });
    const r = local
      ? (() => {
          const fx = local.fixture(id);
          if (!fx) throw new Error('not found');
          return { fixture: fx, history: local.history(id), detail: local.detail(id) };
        })()
      : await c.call<{ fixture: FeedFixture; history: FeedHistory[]; detail?: FeedDetail | null }>('sportsEvent', { id });
    if (r.detail === undefined) {
      local ??= new SimFeed(simNow, { showcase: true });
      r.detail = local.detail(id);
    }
    events.set(id, { ...r, at: Date.now() });
    repriceSlip();
  } catch (err) {
    console.error("sb event", err);
    missing.add(id);
  }
  loadingEv.delete(id);
  if (!had && root && root.isConnected) paint(false);
  else patchCharts();
  // more markets on the way: ask again shortly (the page's own timer is slower)
  if (events.get(id)?.detail?.loading && view === `sports/event/${id}`) setTimeout(() => {
    if (view === `sports/event/${id}`) void loadEvent(id).then(() => root?.isConnected && paint(true));
  }, 3000);
}
const loadingEv = new Set<string>();
function patchCharts() {
  document.querySelectorAll<HTMLElement>('[data-sb-chart]').forEach((el) => {
    const ev = events.get(el.dataset.sbChart!);
    if (ev) el.innerHTML = chartSvg(ev.fixture, el.classList.contains('sb-bigch') ? rangeOf(ev.history) : ev.history);
  });
}

function pageHtml(v: string) {
  const parts = v.split('/');
  const sub = parts[1] ?? '';
  let main = '';
  let pill = '';
  let withRail = false;
  if (!sub) {
    pill = 'sports';
    main = home();
    withRail = true;
  } else if (sub === 'live' || sub === 'soon' || sub === 'mine' || sub === 'trending') {
    pill = sub === 'soon' ? '' : `sports/${sub}`;
    main = listPage(sub);
    withRail = true;
  } else if (sub === 'all') main = allPage();
  else if (sub === 'boosts') {
    main = `<header class="sb-ph"><h1>Odds boosts</h1></header>${boostsOf().length ? `<div class="sb-grid3">${boostsOf().map(boostCard).join('')}</div>` : empty('No boosts right now', 'New boosts land every day.')}`;
    withRail = true;
  } else if (sub === 'parlays') {
    main = parlaysPage(undefined, undefined, 'Popular parlays');
    withRail = true;
  }
  else if (sub === 'my-bets') {
    pill = 'sports/my-bets';
    main = myBets();
  } else if (sub === 'event') return `<section class="sb">${top('')}${eventPage(parts.slice(2).join('/')).replace('<!--bc-back-->', BACK())}</section>`;
  else {
    main = sportPage(sub, parts[2]);
    withRail = true;
  }
  const showRail = !sub || sub === 'live' || !!sportOf(sub);
  // every page but Sports Home gets a back button by its title
  if (sub) main = main.replace('<header class="sb-ph">', `<header class="sb-ph">${BACK()}`);
  // the right rail runs from the top of the page; the sports rail sits at the top of the main column
  const lead = showRail ? sportRail(v) : '';
  return `<section class="sb">${top(pill)}${withRail ? `<div class="sb-grid"><div class="sb-main">${lead}${main}</div>${sportOf(sub) ? rail(sub, parts[2]) : rail()}</div>` : lead + main}</section>`;
}
/**
 * a click is lost if the page is redrawn between pressing and releasing (the browser drops it), so while a mouse
 * button or finger is down any redraw waits, and the latest one runs the moment it's let go
 */
let pressing = false;
let heldPaint: boolean | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => (pressing = true), true);
  const release = () => {
    if (!pressing) return;
    pressing = false;
    // after the click has been handled
    setTimeout(() => {
      if (heldPaint === null || pressing) return;
      const r = heldPaint;
      heldPaint = null;
      paint(r);
    }, 0);
  };
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);
}
/** draw the page; a refresh redraws only the games whose prices or scores changed */
function paint(refresh: boolean) {
  if (pressing) {
    // a full redraw beats a refresh
    heldPaint = heldPaint === false ? false : refresh;
    return;
  }
  queueMicrotask(paintBal);
  // the page area is shared: once the player has left Sports, a late answer or timer never draws Sports into it
  if (!root || !root.isConnected || (c.showing && !c.showing())) return stop();
  if (!board) {
    root.innerHTML = `<section class="sb">${top(view === 'sports' ? 'sports' : '')}${view.startsWith('sports/event/') ? eventSkel() : boardSkel()}</section>`;
    return;
  }
  if (!refresh) {
    root.innerHTML = pageHtml(view);
    if (mkQ) filterMarkets(root);
    closeBc();
    // a long breadcrumb (phones) starts scrolled to its end, so the game itself is in view
    const bcb = root.querySelector<HTMLElement>('[data-bc-scr]');
    if (bcb) {
      // start at the end (the game), and again once the font has loaded or the bar changes size: widths shift
      const fade = () => (bcb.classList.toggle('fade', bcb.scrollLeft > 2), bcb.classList.toggle('more', bcb.scrollLeft < bcb.scrollWidth - bcb.clientWidth - 2));
      const toEnd = () => {
        if (!bcb.isConnected) return;
        bcb.scrollLeft = bcb.scrollWidth;
        fade();
      };
      bcb.onscroll = fade;
      toEnd();
      requestAnimationFrame(toEnd);
      document.fonts?.ready.then(toEnd);
      new ResizeObserver(() => requestAnimationFrame(fade)).observe(bcb);
    }
    requestAnimationFrame(() => (railEnds(), railStuck()));
    requestAnimationFrame(wireTabs);
    requestAnimationFrame(markMoves);
    return;
  }
  // in place: each game card, the live count, the charts, the event page's markets
  requestAnimationFrame(wireTabs);
  requestAnimationFrame(markMoves);
  const byId = new Map(fixtures().map((f) => [f.id, f]));
  root.querySelectorAll<HTMLElement>('[data-sb-fx]').forEach((el) => {
    const f = events.get(el.dataset.sbFx!)?.fixture ?? byId.get(el.dataset.sbFx!);
    if (!f) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = el.hasAttribute('data-mini') ? miniCard(f) : el.dataset.line ? lineCard(f, el.dataset.line as 'spread' | 'total' | 'btts') : gameCard(f, !!el.querySelector('.sb-lg'));
    const next = tmp.firstElementChild!;
    if (next.innerHTML !== el.innerHTML) el.replaceWith(next);
  });
  if (view.startsWith('sports/event/')) {
    const id = view.slice('sports/event/'.length);
    const ev = events.get(id);
    if (ev) {
      const tmp = document.createElement('div');
      tmp.innerHTML = eventPage(id);
      const swap = (sel: string) => {
        const a = root!.querySelector(sel), b = tmp.querySelector(sel);
        if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML;
      };
      swap('[data-sb-sbd]');
      swap('[data-sb-cc] .sb-leg2');
      // the market tabs changed (the full list arrived): redraw the page so the new tabs show
      const ta = root!.querySelector('.sb-evv')?.textContent ?? '', tb = tmp.querySelector('.sb-evv')?.textContent ?? '';
      if (ta !== tb) {
        paint(false);
        return;
      }
      // the player and market searches keep their focus and caret through a refresh
      const act = document.activeElement instanceof HTMLInputElement && document.activeElement.matches('[data-sb-pq], [data-sb-mq]') ? document.activeElement : null;
      const pq = act ? act.selectionStart : null;
      const which = act?.matches('[data-sb-mq]') ? '[data-sb-mq]' : '[data-sb-pq]';
      swap('[data-sb-markets]');
      filterMarkets(root!);
      if (pq !== null) {
        const inp = root!.querySelector<HTMLInputElement>(which);
        if (inp && document.activeElement !== inp) {
          inp.focus({ preventScroll: true });
          inp.setSelectionRange(pq, pq);
        }
      }
      // the rail rebuilds, but a running tracker keeps its place (it moves on its own)
      const trk = root!.querySelector('[data-sb-trk]');
      swap('[data-sb-evrail]');
      const fresh = root!.querySelector('[data-sb-trk]');
      if (trk && fresh) {
        trk.querySelector('h3')!.innerHTML = fresh.querySelector('h3')!.innerHTML;
        const tl = fresh.querySelector('.sb-trk-tl');
        trk.querySelector('.sb-trk-tl')?.remove();
        if (tl) trk.appendChild(tl);
        const st2 = fresh.querySelector('.sb-trk-st');
        if (st2) trk.querySelector('.sb-trk-st')?.replaceWith(st2.cloneNode(true));
        const dt = fresh.querySelector('.sb-dt');
        if (dt) trk.querySelector('.sb-dt')?.replaceWith(dt.cloneNode(true));
        const duel = fresh.querySelector('.sb-trk-duel');
        if (duel) trk.querySelector('.sb-trk-duel')!.innerHTML = duel.innerHTML;
        fresh.replaceWith(trk);
      }
    }
  }
  root.querySelectorAll<HTMLElement>('[data-sb-tc]').forEach((el) => {
    const f = events.get(el.dataset.sbFeat!)?.fixture ?? byId.get(el.dataset.sbFeat!);
    if (!f) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = trendCard(f);
    const next = tmp.firstElementChild!;
    for (const sel of ['header', '.sb-tl', '.sb-tps']) {
      const a = el.querySelector(sel), b = next.querySelector(sel);
      if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML;
    }
  });
  const hero = root.querySelector('[data-sb-hero-card]');
  if (hero) {
    const tmp = document.createElement('div');
    tmp.innerHTML = heroCard(...heroScope);
    const next = tmp.firstElementChild;
    if (next && next.innerHTML !== hero.innerHTML) hero.replaceWith(next);
  }
  patchCharts();
  const live = fixtures().filter((f) => f.status === 'live').length;
  const pill = root.querySelector('.sb-pills [data-view="sports/live"]');
  if (pill) {
    const em = pill.querySelector('em');
    if (live && !em) pill.insertAdjacentHTML('beforeend', `<em>${live}</em>`);
    else if (em) live ? (em.textContent = String(live)) : em.remove();
  }
}
function tick() {
  if (!root || !root.isConnected) return stop();
  if (document.hidden) return;
  void loadBoard().then(() => paint(true));
  if (view.startsWith('sports/event/')) void loadEvent(view.slice('sports/event/'.length));
  else root.querySelectorAll<HTMLElement>('[data-sb-feat]').forEach((el) => void loadEvent(el.dataset.sbFeat!));
}
function stop() {
  clearInterval(timer);
  timer = 0;
}

/** show a sports page in `el`; it keeps itself up to date while it's on screen */
const trail: string[] = [];
export function render(v: string, el: HTMLElement) {
  if (trail.at(-1) !== v) trail.push(v);
  if (trail.length > 30) trail.shift();
  view = v;
  // Sports Home opens with the casino's banner carousel (the page above keeps it hidden elsewhere)
  document.body.classList.toggle('sb-home', v === 'sports');
  root = el;
  paint(false);
  if (!board) void loadBoard().then(() => {
    paint(false);
    c.renderNav();
  });
  if (!timer) timer = window.setInterval(tick, 10_000);
  // a live game's page follows the live stream: its prices and score every 3 seconds
  if (!liveTimer)
    liveTimer = window.setInterval(() => {
      if (!root || !root.isConnected || document.hidden || !view.startsWith('sports/event/') || (c.showing && !c.showing())) return;
      const id = view.slice('sports/event/'.length);
      if (events.get(id)?.fixture.status !== 'live') return;
      void loadEvent(id).then(() => root?.isConnected && paint(true));
    }, 3_000);
}
let liveTimer = 0;

export function initSports(ctx: SportsCtx) {
  c = ctx;
  // a stack cooling down when the page opens: the countdowns start straight away
  setTimeout(stackClock, 1200);
  // a team logo that won't load falls back to the drawn badge (abbreviation on the team colour)
  document.addEventListener('error', (e) => {
    const img = e.target as HTMLElement;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('sb-bdi')) return;
    // on a picture wall (theme card, Bet Stacks banner) only real logos: borrow one that loaded, else leave a gap
    const wall = img.closest('.lp-th-wall');
    if (wall) {
      const ok = [...wall.querySelectorAll<HTMLImageElement>('img.sb-bdi')].filter((x) => x !== img && x.complete && x.naturalWidth > 0);
      if (ok.length) img.src = ok[Math.floor(Math.random() * ok.length)]!.src;
      else img.style.visibility = 'hidden';
      return;
    }
    const sp = document.createElement('span');
    sp.className = img.className.replace('sb-bdi', '').trim();
    sp.style.setProperty('--tc', img.dataset.tc ?? '#3a434c');
    sp.setAttribute('aria-hidden', 'true');
    sp.textContent = img.dataset.abbr ?? '';
    img.replaceWith(sp);
  }, true);
  settleBets();
  // the menu's sport counts and live badge come from the board
  void loadBoard().then(() => c.renderNav());
  // fade the right column's edges only where there's more to scroll to
  const railFade = (r: HTMLElement) => {
    r.classList.toggle('can-up', r.scrollTop > 2);
    r.classList.toggle('can-down', r.scrollTop < r.scrollHeight - r.clientHeight - 2);
  };
  document.addEventListener('scroll', (e) => {
    const r = e.target instanceof HTMLElement && e.target.classList.contains('sb-rail') ? e.target : null;
    if (r) railFade(r);
  }, true);
  // live pages change the page several times a second (clocks, prices): measure once a frame at most, not on every change
  let fadeQueued = false;
  new MutationObserver(() => {
    if (fadeQueued) return;
    fadeQueued = true;
    requestAnimationFrame(() => ((fadeQueued = false), document.querySelectorAll<HTMLElement>('.sb-rail').forEach(railFade)));
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches?.('[data-sb-mq]')) {
      mkQ = t.value;
      return filterMarkets(t.closest('[data-sb-markets]') ?? document);
    }
    if (!t.matches?.('[data-sb-pq]')) return;
    ppQ = t.value;
    filterProps(t.closest('[data-sb-markets]') ?? document);
  });
  document.addEventListener('change', (e) => {
    const sel = e.target as HTMLSelectElement;
    if (sel.matches?.('[data-sb-ppl]')) {
      ladSel.set(sel.dataset.sbPpl!, Number(sel.value));
      if (root?.isConnected) paint(false);
      return;
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.matches('[data-sb-quick]')) return;
    const v = Math.round(Number(t.value.replace(/[^\d.]/g, '')) || 0);
    if (v > 0) sbSet.quick[Number(t.dataset.sbQuick)] = v;
    t.value = String(sbSet.quick[Number(t.dataset.sbQuick)]);
    saveSet();
  });
  // the whole game card opens the game (its prices and buttons still do their own thing)
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (e.defaultPrevented || t.closest('button, a, input, [data-pick], [data-view]')) return;
    const card = t.closest<HTMLElement>('.sb-tc[data-sb-feat], .sb-mini[data-sb-fx], .sb-g[data-sb-fx]');
    if (!card) return;
    c.go(`sports/event/${card.dataset.sbFeat ?? card.dataset.sbFx}`);
  });
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const ab = t.closest<HTMLElement>('[data-sb-alt]');
    if (ab) {
      e.preventDefault();
      e.stopPropagation();
      if (altFor === ab.dataset.sbAlt) closeAlt();
      else openAlt(ab);
      return;
    }
    if (t.closest('[data-sb-altx]') || (altFor && !t.closest('[data-sb-altpop]'))) closeAlt();
    const pk = t.closest<HTMLElement>('[data-pick]');
    if (pk) {
      e.preventDefault();
      pickFrom = inSlip(pk.dataset.pick!) ? null : { r: pk.getBoundingClientRect(), text: (pk.querySelector('b')?.textContent || pk.textContent || '').trim().slice(-6) };
      const [fid, oid] = pk.dataset.pick!.split('|') as [string, string];
      const bo = (board?.boosts ?? []).find((b) => b.id === fid);
      if (bo) {
        const key = `${bo.id}|${bo.oid}`;
        if (inSlip(key)) slip = slip.filter((p) => p.key !== key);
        else {
          slip = [...slip.filter((p) => p.fid !== bo.fid), { key, fid: bo.id, mid: 'boost', side: bo.oid.split(':')[1]!, price: bo.price, label: bo.pick, market: 'Odds boost', match: bo.title, sport: bo.sport, start: bo.start }];
          freshKey = key;
          bump();
        }
        saveSlip();
        paintSlip();
        return;
      }
      const fu = futureById(fid);
      if (fu) {
        const o = fu.outcomes.find((x) => x.id === oid);
        if (o) toggleFuture(fu, o);
        return;
      }
      const f = events.get(fid)?.fixture ?? fixtures().find((x) => x.id === fid);
      const m = marketOf(fid, oid.split(':')[0]!);
      const o = m?.outcomes.find((x) => x.id === oid);
      if (f && m && o) togglePick(f, m, o);
      if (pk.closest('[data-sb-altpop]')) pk.classList.toggle('on', inSlip(pk.dataset.pick!));
      return;
    }
    const ex = t.closest<HTMLElement>('[data-sb-exp]');
    if (ex) {
      e.preventDefault();
      e.stopPropagation();
      const id = ex.dataset.sbExp!;
      openSports.has(id) ? openSports.delete(id) : openSports.add(id);
      keep.set('open', [...openSports]);
      // fold in place: no redraw, so the menu doesn't jump
      const on = openSports.has(id);
      ex.classList.toggle('open', on);
      ex.setAttribute('aria-expanded', String(on));
      const fold = ex.parentElement?.querySelector<HTMLElement>(`[data-sb-fold="${CSS.escape(id)}"]`);
      if (fold) fold.classList.toggle('open', on);
      else c.renderNav();
      return;
    }
    const sv = t.closest<HTMLElement>('[data-sb-v]');
    if (sv) {
      e.preventDefault();
      const go = sv.dataset.sbGo;
      if (go === 'sports/boosts' || go === 'sports/parlays') return c.go(go);
      if (go && go !== view) {
        const [, sp2, lg2] = go.split('/');
        sportViewFor = `${sp2}/${lg2 ?? ''}`;
        sportView = sv.dataset.sbV!;
        c.go(go);
        return c.renderNav();
      }
      sportView = sv.dataset.sbV!;
      if (root?.isConnected) paint(false);
      c.renderNav();
      return;
    }
    const pa = t.closest<HTMLElement>('[data-sb-parlay]');
    if (pa) {
      e.preventDefault();
      const keys = pa.dataset.sbParlay!.split(',');
      pickFrom = keys.every(inSlip) ? null : { r: pa.getBoundingClientRect(), text: `${keys.length} legs` };
      if (keys.every(inSlip)) slip = slip.filter((p) => !keys.includes(p.key));
      else
        for (const k of keys) {
          if (inSlip(k)) continue;
          const [fid, oid] = k.split('|') as [string, string];
          const f = fixtures().find((x) => x.id === fid);
          const m = f?.markets.find((x) => x.id === oid.split(':')[0]);
          const o = m?.outcomes.find((x) => x.id === oid);
          if (f && m && o) {
            slip = [...slip.filter((p) => !(p.fid === f.id && p.mid === m.id)), { key: k, fid, mid: m.id, side: oid.split(':')[1]!, line: o.line, price: o.price, label: o.label, market: m.name, match: title(f, false), sport: f.sport, start: f.start }];
            freshKey = k;
          }
        }
      saveSlip();
      paintSlip();
      if (pickFrom) bump();
      if (keys.every(inSlip)) offSportsOpen();
      if (root?.isConnected) paint(false);
      return;
    }
    // a sport or league page's Filter and sort pop-up: the games' order, as chips
    if (t.closest('[data-sb-gfpop]') && c.modal) {
      e.preventDefault();
      gDraft = sportSort;
      const m = c.modal(gFilterHtml(), { onClose: () => (gClose = null) });
      m.panel.classList.add('lo-panel', 'fb-panel');
      gClose = m.close;
      return;
    }
    const gfd = t.closest<HTMLElement>('[data-sb-gfd]');
    if (gfd) {
      gDraft = gfd.dataset.sbGfd as SortKey;
      gfd.closest('.fb-chips')?.querySelectorAll('.fb-chip').forEach((x) => x.classList.toggle('on', x === gfd));
      return;
    }
    if (t.closest('[data-sb-gfclear]')) gDraft = 'time' as SortKey;
    if (t.closest('[data-sb-gfgo], [data-sb-gfclear]')) {
      sportSort = gDraft;
      gClose?.();
      if (root?.isConnected) paint(false);
      return;
    }
    const sm = document.querySelector<HTMLElement>('[data-sb-sortm]');
    const so = t.closest<HTMLElement>('[data-sb-sort]');
    if (so) {
      e.preventDefault();
      sportSort = so.dataset.sbSort as SortKey;
      if (root?.isConnected) paint(false);
      return;
    }
    if (sm && !sm.hidden) sm.hidden = true;
    const fm = t.closest<HTMLElement>('[data-sb-fut-more]');
    if (fm) {
      e.preventDefault();
      const id = fm.dataset.sbFutMore!;
      futOpen.has(id) ? futOpen.delete(id) : futOpen.add(id);
      if (root?.isConnected) paint(false);
      return;
    }
    const fa = t.closest<HTMLElement>('[data-sb-fut-all]');
    if (fa) {
      e.preventDefault();
      const fu = futureById(fa.dataset.sbFutAll!);
      if (fu) {
        sportViewFor = `${fu.sport}/${fu.league}`;
        sportView = 'futures';
        c.go(`sports/${fu.sport}/${fu.league}`);
      }
      return;
    }
    if (t.closest('[data-sb-back]')) {
      e.preventDefault();
      trail.pop();
      const prev = trail.pop() ?? 'sports';
      c.go(prev);
      return;
    }
    const lm = t.closest<HTMLElement>('[data-sb-lmenu]');
    const pop = document.querySelector<HTMLElement>('[data-sb-lpop]');
    if (lm && pop) {
      e.preventDefault();
      pop.hidden = !pop.hidden;
      lm.classList.toggle('open', !pop.hidden);
      // the search box is ready to type in with a keyboard and mouse; on a phone the keyboard waits for a tap in it
      // (popping it up at once pushed the page around)
      if (!pop.hidden && matchMedia('(hover: hover) and (pointer: fine)').matches) pop.querySelector<HTMLInputElement>('[data-sb-lq]')?.focus();
      document.body.classList.toggle('sb-lsheet', !pop.hidden && matchMedia('(max-width: 767px)').matches);
      return;
    }
    if (pop && !pop.hidden && (t.closest('[data-sb-lclose]') || !t.closest('[data-sb-lpop]'))) {
      pop.hidden = true;
      document.body.classList.remove('sb-lsheet');
      document.querySelector('[data-sb-lmenu]')?.classList.remove('open');
      if (t.closest('[data-sb-lclose]')) return;
    }
    if (t.closest('[data-sb-settings]')) {
      e.preventDefault();
      e.stopPropagation();
      return openSettings();
    }
    if (t.closest('[data-sb-setx]')) return closeSettings();
    if (t.closest('[data-sb-exitdemo]')) {
      closeSettings();
      return c.exitDemo?.();
    }
    const om = t.closest<HTMLElement>('[data-sb-oddsmode]');
    if (om) {
      sbSet.odds = om.dataset.sbOddsmode as OddsMode;
      saveSet();
      document.querySelectorAll('[data-sb-oddsmode]').forEach((l) => l.classList.toggle('on', l === om));
      return;
    }
    const fs = t.closest<HTMLElement>('[data-sb-fs]');
    if (fs) {
      // the stream full screen (the browser's own; Esc or the button again leaves it). iPhone Safari has no element full screen: fill the window instead
      const box = fs.closest<HTMLElement>('.sb-stream')!;
      const on = document.fullscreenElement === box || box.classList.contains('fs');
      if (on) {
        if (document.fullscreenElement) void document.exitFullscreen();
        box.classList.remove('fs');
      } else if (box.requestFullscreen) void box.requestFullscreen().catch(() => box.classList.add('fs'));
      else box.classList.add('fs');
      return;
    }
    const cct = t.closest<HTMLElement>('[data-sb-cct]');
    if (cct) {
      chartShut = !chartShut;
      keep.set(CHART_KEY, chartShut);
      const sec = cct.closest<HTMLElement>('.sb-cc2')!;
      sec.classList.toggle('shut', chartShut);
      cct.setAttribute('aria-label', chartShut ? 'Show the chart' : 'Hide the chart');
      return;
    }
    const fh = t.closest<HTMLElement>('[data-fold] > header');
    if (fh && !t.closest('button')) {
      const sec = fh.parentElement!;
      const k = sec.dataset.fold!;
      if (k.startsWith('ppl:')) {
        const open = sec.classList.contains('shut');
        ppOpen.set(k.slice(4), open);
        sec.classList.toggle('shut', !open);
        fh.setAttribute('aria-expanded', String(open));
        return;
      }
      const open = sec.classList.contains('shut');
      mkOpen.set(k, open);
      sec.classList.toggle('shut', !open);
      return;
    }
    const ah = t.closest<HTMLElement>('[data-acc] > h3');
    if (ah && !t.closest('button') && getComputedStyle(ah).cursor === 'pointer') {
      const sec = ah.parentElement!;
      const k = sec.dataset.acc!;
      accOpen.has(k) ? accOpen.delete(k) : accOpen.add(k);
      sec.classList.toggle('acc-open', accOpen.has(k));
      return;
    }
    const ls = t.closest<HTMLElement>('[data-sb-ls]');
    if (ls) {
      listSport = ls.dataset.sbLs!;
      if (root?.isConnected) paint(false);
      return;
    }
    const ld = t.closest<HTMLElement>('[data-sb-lad]');
    if (ld) {
      ladSel.set(ld.dataset.sbLad!, Number(ld.dataset.ln));
      if (root?.isConnected) paint(false);
      return;
    }
    const ml = t.closest<HTMLElement>('[data-sb-mlist]');
    if (ml) {
      const k = ml.dataset.sbMlist!;
      listOpen.has(k) ? listOpen.delete(k) : listOpen.add(k);
      if (root?.isConnected) paint(false);
      return;
    }
    const fmt2 = t.closest<HTMLElement>("[data-sb-fmt]");
    if (fmt2) {
      oddsFmt = fmt2.dataset.sbFmt as OddsFmt;
      keep.set('fmt', oddsFmt);
      c.renderNav();
      document.querySelectorAll('[data-sb-fmt]').forEach((b) => b.classList.toggle('on', b === fmt2));
      if (root?.isConnected) paint(false);
      if (document.querySelector('.bs-open, [data-bs-open-state]')) paintSlip();
      return;
    }
    const tl = t.closest<HTMLElement>('[data-sb-tail]');
    if (tl) {
      e.preventDefault();
      try {
        const legs = JSON.parse(tl.dataset.sbTail!) as Pick[];
        // today's prices: each leg takes its market's current price and line where the game is still on
        const live = legs.filter((l) => {
          const f = fixtureNow(l.fid);
          if (f && f.status === 'final') return false;
          const m = f?.markets.find((x) => x.id === l.mid);
          const o = m?.outcomes.find((x) => x.id === `${l.mid}:${l.side}`);
          if (o) {
            l.price = o.price;
            l.line = o.line;
          }
          return true;
        });
        if (!live.length) return c.toast('Those games have finished', 'info');
        clearReceipt();
        slip = [...slip.filter((p) => !live.some((l) => l.key === p.key || (l.fid === p.fid && l.mid === p.mid))), ...live];
        saveSlip();
        openSlip();
        bump();
        c.toast(live.length === legs.length ? 'Bet added to your slip' : `${live.length} of ${legs.length} picks added: the rest have finished`, 'ok');
      } catch {
        /* a broken card */
      }
      return;
    }
    if (t.closest('[data-sb-mybets]')) {
      e.preventDefault();
      return c.openBets ? c.openBets() : c.go('sports/my-bets');
    }
    const br = t.closest<HTMLElement>('[data-sb-brow]');
    if (br && !t.closest('button')) return openPass(br.dataset.sbBrow!);
    // My Bets bar: a drop-down opens (one at a time), a choice filters or sorts, a tap elsewhere shuts it
    const bfb = t.closest<HTMLElement>('[data-sb-bfb]');
    document.querySelectorAll<HTMLElement>('[data-sb-bfm]').forEach((m) => {
      if (bfb && m.dataset.sbBfm === bfb.dataset.sbBfb) m.hidden = !m.hidden;
      else if (!t.closest('[data-sb-bfm]')) m.hidden = true;
    });
    if (bfb) return;
    const bf = t.closest<HTMLElement>('[data-sb-bf]');
    if (bf) {
      const [k, v] = bf.dataset.sbBf!.split(':') as [string, string];
      if (k === 'psort') {
        parView = { ...parView, sort: v as PSort };
        keep.set('parView', parView);
        if (root?.isConnected) paint(false);
        return;
      }
      if (k === 'clear') betView = { ...betView, kind: 'all', sport: 'all' };
      else betView = { ...betView, [k]: v };
      keep.set('betView', betView);
      return c.rerender?.();
    }
    if (t.closest('[data-wp-close]')) return pass?.close();
    // a pick on the ticket opens its game
    const wl = t.closest<HTMLElement>('.wl[data-view]');
    if (wl && pass) {
      pass.close();
      return c.go(wl.dataset.view!);
    }
    if (t.closest('[data-sb-bfpop]')) return openFilter();
    const bpg = t.closest<HTMLButtonElement>('[data-sb-bpg]');
    if (bpg && !bpg.disabled) {
      betPage = Math.max(0, Number(bpg.dataset.sbBpg) || 0);
      c.rerender?.();
      // back to the top of the list, not the top of the page
      requestAnimationFrame(() => document.querySelector('.sb-btab')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      return;
    }
    const bcd = t.closest<HTMLElement>('[data-bc-dd]');
    if (bcd) {
      e.preventDefault();
      return openBc(bcd);
    }
    if (!t.closest('[data-bc-menu]') || t.closest('.bc-mi')) closeBc();
    const pfp = t.closest<HTMLElement>('[data-sb-pfpop]');
    if (pfp) return openParFilter(pfp.dataset.sbPfpop ?? '|');
    const pfd = t.closest<HTMLElement>('[data-sb-pfd]');
    if (pfd) {
      const [k, v] = pfd.dataset.sbPfd!.split(':') as ['kind' | 'sport' | 'league' | 'sort', string];
      pDraft = { ...pDraft, [k]: v } as typeof pDraft;
      if (k === 'sport') pDraft.league = 'all';
      // the leagues follow the sport picked: redraw the pop-up's insides
      if (k === 'sport' && pClose) {
        const box = pfd.closest('.sb-fpop');
        const [sp, lg] = pFor.split('|') as [string, string];
        if (box) box.outerHTML = parFilterHtml(sp, lg);
        return;
      }
      pfd.closest('.fb-chips')?.querySelectorAll('.fb-chip').forEach((x) => x.classList.toggle('on', x === pfd));
      return;
    }
    if (t.closest('[data-sb-pfclear]')) pDraft = { kind: 'all', sport: 'all', league: 'all', sort: 'top' };
    if (t.closest('[data-sb-pfgo], [data-sb-pfclear]')) {
      parView = { ...parView, ...pDraft };
      keep.set('parView', parView);
      pClose?.();
      if (root?.isConnected) paint(false);
      return c.rerender?.();
    }
    const fd = t.closest<HTMLElement>('[data-sb-fd]');
    if (fd) {
      const [k, v] = fd.dataset.sbFd!.split(':') as ['kind' | 'sport' | 'sort', string];
      filterDraft = { ...filterDraft, [k]: v } as typeof filterDraft;
      fd.closest('.fb-chips')?.querySelectorAll('.fb-chip').forEach((x) => x.classList.toggle('on', x === fd));
      return;
    }
    if (t.closest('[data-sb-fclear]')) filterDraft = { kind: 'all', sport: 'all', sort: 'new' };
    if (t.closest('[data-sb-fgo], [data-sb-fclear]')) {
      betView = { ...betView, kind: filterDraft.kind, sport: filterDraft.sport, sort: filterDraft.sort };
      keep.set('betView', betView);
      filterClose?.();
      return c.rerender?.();
    }
    if (t.closest('[data-wp-share]') && pass) {
      const b = bets.find((x) => x.id === pass!.id);
      if (!b) return;
      pass.close();
      if (c.shareRealBet && b.id.startsWith('sb_')) return c.shareRealBet(b.id);
      if (!c.shareBet) return;
      return c.shareBet({ title: b.legs.length > 1 ? `${b.legs.length}-leg parlay` : b.legs[0]!.label + lnOf(b.legs[0]!), odds: asOdds(b.dec), legs: b.legs.map((l) => `${l.label}${lnOf(l)} · ${l.match}`), stake: usd(b.stake), win: usd(b.stake * b.dec - b.stake), mark: pkSvg(), tail: JSON.stringify(b.legs.map((l) => ({ ...l, was: undefined, suspended: undefined }))) });
    }
    const ch = t.closest<HTMLElement>('[data-sb-cash]');
    if (ch) {
      e.preventDefault();
      const id = ch.dataset.sbCash!;
      if (cashAsk !== id) {
        cashAsk = id;
        setTimeout(() => {
          if (cashAsk === id) {
            cashAsk = '';
            c.rerender?.();
            paintPass();
          }
        }, 4000);
      } else {
        cashAsk = '';
        cashOut(id, ch);
      }
      c.rerender?.();
      paintPass();
      return;
    }
    const bt = t.closest<HTMLElement>('[data-sb-btab]');
    if (bt) {
      betsTab = bt.dataset.sbBtab as typeof betsTab;
      if (root?.isConnected) paint(false);
      return;
    }
    if (t.closest('[data-sb-reset]')) {
      pbal = 1000;
      bets = [];
      saveWallet();
      if (root?.isConnected) paint(false);
      c.rerender?.();
      return;
    }
    const rg = t.closest<HTMLElement>('[data-sb-rng]');
    if (rg) {
      e.preventDefault();
      evRange = rg.dataset.sbRng as typeof evRange;
      if (root?.isConnected) paint(false);
      return;
    }
    const tm = t.closest<HTMLElement>('[data-sb-trkm]');
    if (tm) {
      e.preventDefault();
      trkMode = tm.dataset.sbTrkm as typeof trkMode;
      if (root?.isConnected) paint(false);
      return;
    }
    const eg = t.closest<HTMLElement>('[data-sb-evg]');
    if (eg) {
      e.preventDefault();
      // a tab picked while the tabs are stuck: the new markets start right under them, not wherever the page was
      const wasStuck = eg.closest<HTMLElement>('.sb-evw')?.classList.contains('stuck');
      evGroup = eg.dataset.sbEvg!;
      if (root?.isConnected) paint(false);
      const w = wasStuck ? document.querySelector<HTMLElement>('.sb-evw') : null;
      if (w) {
        const top = parseFloat(getComputedStyle(w).top) || 0;
        w.style.position = 'static';
        const y = w.getBoundingClientRect().top + window.scrollY - top;
        w.style.position = '';
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        railStuck();
      }
      return;
    }
    const hb = t.closest<HTMLElement>('[data-sb-hero]');
    if (hb) {
      e.preventDefault();
      heroAt += Number(hb.dataset.sbHero);
      const card = root?.querySelector('[data-sb-hero-card]');
      if (card) card.outerHTML = heroCard(...heroScope);
      return;
    }
    const ts = t.closest<HTMLElement>('[data-sb-ts]');
    if (ts) {
      e.preventDefault();
      const n = ts.parentElement!.querySelector<HTMLElement>('.sb-evv')!;
      n.scrollBy({ left: Number(ts.dataset.sbTs) * n.clientWidth * 0.6, behavior: 'smooth' });
      return;
    }
    const rs = t.closest<HTMLElement>('[data-sb-rs]');
    if (rs) {
      e.preventDefault();
      const r = rs.parentElement!.querySelector<HTMLElement>('.sb-srail')!;
      r.scrollBy({ left: Number(rs.dataset.sbRs) * r.clientWidth * 0.7, behavior: 'smooth' });
      return;
    }
    const sh = t.closest<HTMLElement>('[data-sb-shelf]');
    if (sh) {
      e.preventDefault();
      const tr = sh.closest('.sb-shelf')?.querySelector<HTMLElement>('.sb-track');
      tr?.scrollBy({ left: Number(sh.dataset.sbShelf) * tr.clientWidth * 0.9, behavior: 'smooth' });
      return;
    }
    const myv = t.closest<HTMLElement>('[data-sb-my]');
    if (myv) {
      myFilter = myv.dataset.sbMy as typeof myFilter;
      if (root?.isConnected) paint(false);
      return;
    }
    const st = t.closest<HTMLElement>('[data-sb-star]');
    if (st) {
      e.preventDefault();
      const id = st.dataset.sbStar!;
      starred.has(id) ? starred.delete(id) : starred.add(id);
      keep.set('stars', [...starred]);
      starred = new Set(starred);
      c.toast(starred.has(id) ? `${starName(id)} added to Favourites` : 'Removed from Favourites', 'ok');
      // every heart for it turns red (or back) at once, wherever it is: a page header isn't always redrawn
      for (const b of document.querySelectorAll<HTMLElement>('[data-sb-star]')) {
        if (b.dataset.sbStar !== id) continue;
        b.classList.toggle('on', starred.has(id));
        b.setAttribute('aria-pressed', String(starred.has(id)));
      }
      c.renderNav();
      if (root?.isConnected) paint(false);
    }
  }, true);
  document.addEventListener('input', (e) => {
    const q = e.target as HTMLInputElement;
    if (!q.matches('[data-sb-lq]')) return;
    const v = q.value.trim().toLowerCase();
    const pop = q.closest('[data-sb-lpop]')!;
    let any = false;
    pop.querySelectorAll<HTMLElement>('section').forEach((sec) => {
      const countryHit = sec.dataset.country!.includes(v);
      let shown = 0;
      sec.querySelectorAll<HTMLElement>('.sb-lr').forEach((r) => {
        const hit = !v || countryHit || r.dataset.name!.includes(v);
        r.hidden = !hit;
        if (hit) shown++;
      });
      sec.hidden = !shown;
      if (shown) any = true;
    });
    pop.querySelector<HTMLElement>('.sb-lnone')!.hidden = any;
  });
  document.addEventListener('keydown', (e) => {
    const pop = document.querySelector<HTMLElement>('[data-sb-lpop]');
    if (e.key === 'Escape' && pop && !pop.hidden) pop.hidden = true;
    if (e.key === 'Escape') (closeAlt(), closeBc());
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (!t.matches('[data-sb-sort]')) return;
    sportSort = t.value as SortKey;
    if (root?.isConnected) paint(false);
  });
  document.addEventListener('pointermove', (e) => {
    const cw = (e.target as HTMLElement).closest?.<HTMLElement>('.sb-cw');
    document.querySelectorAll<HTMLElement>('.sb-hov:not([hidden])').forEach((h) => {
      if (!cw || !cw.contains(h)) h.hidden = true;
    });
    if (cw) chartHover(cw, e.clientX);
  }, { passive: true });
  document.addEventListener('scroll', (e) => {
    // at most once a frame: scroll fires far more often than the screen draws, and each check measures the page
    if ((e.target as HTMLElement).classList?.contains('sb-srail')) railEnds();
    else if (!stuckQueued) {
      stuckQueued = true;
      requestAnimationFrame(() => ((stuckQueued = false), railStuck()));
    }
  }, { capture: true, passive: true });
  window.addEventListener('resize', railEnds);
  setInterval(trackTick, 1600);
  setInterval(betTick, 700);
  setInterval(() => {
    settleBets();
    // My Bets open: live scores and cash out values move with the games. Only the bets that changed are redrawn, in
    // place (rebuilding the page moved phones back to the top); a bet that settled into another tab redraws the page
    if (document.querySelector('.sb-btab') && !document.activeElement?.closest('.sb-btab')) {
      let gone = false;
      document.querySelectorAll<HTMLElement>('.sb-btab [data-sb-brow]').forEach((row) => {
        const b = bets.find((x) => x.id === row.dataset.sbBrow);
        const wrap = row.closest<HTMLElement>('.sb-btw');
        if (!b || !wrap) return void (gone = true);
        const html = betRow(b);
        if (wrap.outerHTML !== html) wrap.outerHTML = html;
      });
      if (gone) c.rerender?.();
    }
    paintPass();
  }, 5000);
  // Bet Stacks, from either menu (the sportsbook's or the casino's)
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest?.('[data-sb-stack]')) void openBetStack();
  });
    // cards catch the light where the pointer is (the site's contour hover)
  document.addEventListener('pointermove', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('.sb-lit');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
  saveSlip();
}
export const slipSize = () => slip.length;

// ------------------------------------------------------------------ the casino Home's sports
/** what the casino Home shows of Sports: the trending games (with their charts), popular parlays, and three games for
 *  the Sports theme card. Empty until the board is in (ctx.boardChanged fires when it arrives) */
// ------------------------------------------------------------------ global search: the sports side
/** lower case, accents off (Atlético finds Atletico), so a search matches however it's typed */
const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** what the board holds for a search: live games, the week's matches, teams, leagues and futures (season winners
 *  and the players in them). Each row opens its page; a match's prices can be picked from the results. Empty
 *  sections are left out. Matches "lakers", "arsenal chelsea", "chiefs v bills", "nfl", "super bowl", "mahomes" */
export function sportsSearch(q: string, home = false): { html: string; liveHtml?: string; trendHtml?: string; count: number; loading: boolean } {
  if (!board) {
    void loadBoard();
    return { html: '', count: 0, loading: true };
  }
  const words = fold(q).split(/\s+|\bvs?\b\.?|@/).map((w) => w.trim()).filter((w) => w.length >= 2);
  if (!words.length && !home) return { html: '', count: 0, loading: false };
  const teamText = (t: FeedFixture['home']) => fold(`${t.name} ${t.short} ${t.abbr}`);
  const hitTeam = (t: FeedFixture['home']) => words.every((w) => teamText(t).includes(w));
  const lgText = (id: string) => { const l = leagueOf(id); return fold(`${l?.name ?? ''} ${l?.short ?? ''} ${l?.country ?? ''} ${SPORT_NAME[l?.sport ?? ''] ?? ''}`); };
  // a match: every word found in one of its teams, its league or its sport
  const hitMatch = (f: FeedFixture) => words.every((w) => teamText(f.home).includes(w) || teamText(f.away).includes(w) || lgText(f.league).includes(w));
  const all = fixtures().filter((f) => f.status !== 'final');
  const games = all.filter(hitMatch).sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || a.start - b.start);
  const live = games.filter((f) => f.status === 'live').slice(0, 6);
  const later = games.filter((f) => f.status !== 'live').slice(0, 8);
  // teams with a game this week, each with its next one
  const teams = new Map<string, { t: FeedFixture['home']; f: FeedFixture }>();
  for (const f of [...all].sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || a.start - b.start))
    for (const t of [f.home, f.away]) if (hitTeam(t) && !teams.has(`${f.sport}|${t.name}`)) teams.set(`${f.sport}|${t.name}`, { t, f });
  const leagues = (board.leagues ?? []).filter((l) => words.every((w) => lgText(l.id).includes(w))).slice(0, 6);
  // futures by their name, their league, or a player or team in them
  const futs: { fu: FeedFuture; who?: string }[] = [];
  for (const fu of board.futures ?? []) {
    const name = fold(`${fu.name} ${fu.leagueName}`);
    if (words.every((w) => name.includes(w) || lgText(fu.league).includes(w))) futs.push({ fu });
    else {
      const o = fu.outcomes.find((x) => words.every((w) => fold(`${x.label} ${x.team?.name ?? ''}`).includes(w)));
      if (o) futs.push({ fu, who: o.label });
    }
  }
  const price = (f: FeedFixture) => {
    const m = f.markets.find((x) => x.id === 'ml' || x.id === '1x2');
    if (!m) return '';
    const sides: [string, FeedOutcome | undefined][] = f.sport === 'soccer' ? [[f.home.abbr, m.outcomes[0]], ['Draw', m.outcomes[1]], [f.away.abbr, m.outcomes[2]]] : [[f.away.abbr, m.outcomes[1]], [f.home.abbr, m.outcomes[0]]];
    return `<span class="sx-px">${sides.filter(([, o]) => o).map(([l, o]) => { const k = pickKey(f.id, o!.id); return `<button type="button" class="sb-tp${inSlip(k) ? ' on' : ''}${m.suspended ? ' susp' : ''}" data-pick="${c.esc(k)}" aria-label="${c.esc(l)} ${m.suspended ? 'suspended' : odds(o!.price)}"><b>${m.suspended ? c.svg('lock') : odds(o!.price)}</b></button>`; }).join('')}</span>`;
  };
  const match = (f: FeedFixture) => {
    const lg = leagueOf(f.league);
    const sub = f.status === 'live' ? `<span class="sx-live"><i></i>${c.esc(f.clock ?? 'Live')}</span>${f.score ? ` · ${c.esc(f.sport === 'soccer' ? `${f.score.home}–${f.score.away}` : `${f.score.away}–${f.score.home}`)}` : ''}` : c.esc(when(f.start));
    return `<div class="sx-r sx-m"><button type="button" class="sx-ra" data-view="sports/event/${c.esc(f.id)}"><span class="sx-ic sx-pair">${badge(f.sport === 'soccer' ? f.home : f.away, 'sm')}${badge(f.sport === 'soccer' ? f.away : f.home, 'sm')}</span><span class="sx-t"><b title="${c.esc(title(f))}">${c.esc(title(f, false))}</b><small>${c.esc(lg?.short ?? SPORT_NAME[f.sport] ?? '')} · ${sub}</small></span></button>${price(f)}</div>`;
  };
  const sec = (label: string, rows: string[]) => (rows.length ? `<section class="sx-sec"><div class="sx-h">${label}</div><div class="sx-list">${rows.join('')}</div></section>` : '');
  const teamRows = [...teams.values()].slice(0, 6).map(({ t, f }) => `<div class="sx-r"><button type="button" class="sx-ra" data-view="sports/event/${c.esc(f.id)}"><span class="sx-ic">${badge(t, 'sm')}</span><span class="sx-t"><b>${c.esc(t.name)}</b><small>${f.status === 'live' ? '<span class="sx-live"><i></i>Playing now</span>' : `Next: ${c.esc(title(f, false))} · ${c.esc(when(f.start))}`}</small></span>${c.svg('chev', 'ic sx-go')}</button></div>`);
  const lgRows = leagues.map((l) => `<div class="sx-r"><button type="button" class="sx-ra" data-view="sports/${l.sport}/${l.id}"><span class="sx-ic">${leagueMark(l)}</span><span class="sx-t"><b>${c.esc(l.name)}</b><small>${c.esc(SPORT_NAME[l.sport] ?? '')}${l.country ? ` · ${c.esc(l.country)}` : ''} · ${all.filter((f) => f.league === l.id).length} games</small></span>${c.svg('chev', 'ic sx-go')}</button></div>`);
  const futRows = futs.slice(0, 5).map(({ fu, who }) => `<div class="sx-r"><button type="button" class="sx-ra" data-sb-v="futures" data-sb-go="sports/${fu.sport}"><span class="sx-ic sx-trophy">${c.svg('trophy')}</span><span class="sx-t"><b>${c.esc(who ?? fu.name)}</b><small>${who ? `${c.esc(fu.name)} · ` : ''}${c.esc(fu.leagueName)}</small></span>${c.svg('chev', 'ic sx-go')}</button></div>`);
  // the sports themselves ("foot" finds Football, and Soccer too: football to most of the world)
  const ALIAS: Record<string, string> = { soccer: 'football futbol fútbol', football: 'american football gridiron', hockey: 'ice hockey', mma: 'ufc fighting', esports: 'gaming cs2 counter strike', basketball: 'hoops' };
  const sportRows = [...new Set(all.map((f) => f.sport))].filter((sp) => words.every((w) => fold(`${SPORT_NAME[sp] ?? sp} ${ALIAS[sp] ?? ''}`).includes(w))).map((sp) => {
    const n = all.filter((f) => f.sport === sp), nl = n.filter((f) => f.status === 'live').length;
    return `<div class="sx-r"><button type="button" class="sx-ra" data-view="sports/${sp}"><span class="sx-ic sx-sp">${c.svg(SPORT_ICON[sp] ?? 'sports')}</span><span class="sx-t"><b>${c.esc(SPORT_NAME[sp] ?? sp)}</b><small>${nl ? `<span class="sx-live"><i></i>${nl} live</span> · ` : ''}${n.length} games this week</small></span>${c.svg('chev', 'ic sx-go')}</button></div>`;
  });
  // the empty search: what's live now and the trending games, with their prices
  if (home) {
    const inPlay = all.filter((f) => f.status === 'live').sort((a, b) => a.start - b.start).slice(0, 6);
    // trending: the featured games not already shown as live, topped up with what starts next
    const feat = featuredList().filter((f) => !inPlay.includes(f) && f.status !== 'final');
    const next = all.filter((f) => f.status === 'upcoming' && !feat.includes(f)).sort((a, b) => a.start - b.start);
    const trend = [...feat, ...next].slice(0, 6);
    // the two parts apart too, so the search can put the player's games between them
    const liveHtml = sec('<span class="sx-ldot"></span>Live now', inPlay.map(match)), trendHtml = sec('Trending events', trend.map(match));
    return { html: liveHtml + trendHtml, liveHtml, trendHtml, count: inPlay.length + trend.length, loading: false };
  }
  const html = sec('Sports', sportRows) + sec('Live now', live.map(match)) + sec('Teams', teamRows) + sec('Matches', later.map(match)) + sec('Leagues', lgRows) + sec('Futures', futRows);
  return { html, count: sportRows.length + live.length + later.length + teamRows.length + lgRows.length + futRows.length, loading: false };
}
export function homeMix(kind: 'events' | 'parlays'): string {
  if (!board) return '';
  if (kind === 'events') return featuredList().slice(0, 5).map(trendCard).join('');
  const all = parlaysOf();
  const firsts = (['fav', 'sgp', 'dog', 'total', 'close'] as PKind[]).map((k) => all.find((p) => p.kind === k)).filter((p): p is Parlay => !!p);
  return [...firsts, ...all.filter((p) => !firsts.includes(p))].slice(0, 8).map(parlayCard).join('');
}
/** the Sports theme card's picture: three games as little cards, each side's badge */
/** the Sports theme card's wall and the Bet Stacks banner: real team logos from the live feed, leagues mixed */
const BIG_LEAGUES = new Set(['nfl', 'nba', 'epl', 'laliga', 'seriea', 'bundesliga', 'ucl', 'nhl', 'mlb', 'ligue1', 'euroleague']);
export function themeBadges(): string[] {
  // only teams the live feed has a logo for (OpticOdds), taking turns across leagues so the wall is mixed
  const by = new Map<string, FeedFixture['home'][]>();
  const seen = new Set<string>();
  for (const f of board?.fixtures ?? []) for (const t of [f.home, f.away]) {
    if (!t.logo || seen.has(t.logo)) continue;
    seen.add(t.logo);
    by.set(f.league, [...(by.get(f.league) ?? []), t]);
  }
  // the big leagues lead
  const order = [...by.keys()].sort((a, b) => Number(BIG_LEAGUES.has(b)) - Number(BIG_LEAGUES.has(a)) || (by.get(b)!.length - by.get(a)!.length));
  const out: string[] = [];
  for (let i = 0; out.length < 32; i++) {
    let any = false;
    for (const l of order) {
      const t = by.get(l)![i];
      if (t && out.length < 32) (out.push(badge(t, 'xl')), (any = true));
    }
    if (!any) break;
  }
  return out;
}
export function homeFan(): string {
  if (!board) return '';
  // the games in play; with none, the biggest movers (whose prices moved most); then whatever's next
  const live = featuredList().filter((f) => f.status === 'live');
  const movers = fixtures().filter((f) => f.status === 'upcoming' && f.move !== undefined && Math.abs(f.move) >= 0.005).sort((a, b) => Math.abs(b.move!) - Math.abs(a.move!));
  // fewer than three live: the biggest movers fill the rest, then whatever's next
  const list = [...new Map([...live, ...movers, ...featuredList()].map((f) => [f.id, f])).values()].slice(0, 3);
  const mid = (f: FeedFixture) => {
    if (f.status === 'live') return '<em>LIVE</em>';
    if (f.move === undefined || Math.abs(f.move) < 0.005) return 'v';
    // who the move favours, and by how much
    const t = f.move >= 0 ? f.home : f.away;
    return `<b class="up">${c.esc(t.abbr)} ▲${Math.abs(Math.round(f.move * 100))}%</b>`;
  };
  // logos load at once (a lazy image in a card turned on its side, in a row that scrolls sideways, may never load)
  const mark = (t: FeedFixture['home']) => badge(t).replace(' loading="lazy"', '');
  return list.map((f, i) => `<span class="lp-sc" style="--i:${i - Math.min(2, list.length - 1) / 2}">${mark(f.away)}<i>${mid(f)}</i>${mark(f.home)}</span>`).join('');
}
/** games on the board: in play now, and all of them */
/** the parlay mark (foil), for a heading outside Sports */
/** each copy gets its own gradient id: a shared one paints from the first copy, and when that copy is hidden
 *  (the slip, behind a pop-up) every other copy draws with no colour at all */
export const parlayIcon = () => pkSvg().replace('class="pk-ic"', 'class="ic row-ic pk-ic"');
/** the Bet Stacks logo: a ticket on top of two more, their edges showing below. Plain (the colour of the text) in the
 *  menus; in the holographic foil (each its own gradient id) on the banner and the receipt */
const STACK_D = ['M5 3.5h14A2 2 0 0 1 21 5.5v1.6a1.9 1.9 0 0 0 0 3.8v1.6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.6a1.9 1.9 0 0 0 0-3.8V5.5a2 2 0 0 1 2-2Z', 'M5.2 16.4h13.6a.9.9 0 0 1 0 1.8H5.2a.9.9 0 0 1 0-1.8Z', 'M6.6 19.8h10.8a.9.9 0 0 1 0 1.8H6.6a.9.9 0 0 1 0-1.8Z'];
let bsN = 0;
export const betStacksIcon = (cls = 'ic', foil = false) => {
  const id = `bsg${++bsN}`;
  const fill = foil ? `url(#${id})` : 'currentColor';
  return `<svg class="${cls} bs-logo" viewBox="0 0 24 24" aria-hidden="true">${foil ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd1ee"/><stop offset=".45" stop-color="#c9b6ff"/><stop offset=".8" stop-color="#a6e8ff"/><stop offset="1" stop-color="#e9fbff"/></linearGradient></defs>` : ''}<path fill="${fill}" d="${STACK_D[0]}"/><path fill="${fill}" opacity=".6" d="${STACK_D[1]}"/><path fill="${fill}" opacity=".35" d="${STACK_D[2]}"/></svg>`;
};
export const boardCounts = () => ({ live: fixtures().filter((f) => f.status === 'live').length, all: fixtures().filter(open).length, movers: fixtures().some((f) => f.status === 'upcoming' && f.move !== undefined && Math.abs(f.move) >= 0.005) });
/** the charts of the games the casino Home shows */
export function homeCharts() {
  document.querySelectorAll<HTMLElement>('[data-sb-mix] [data-sb-chart]').forEach((el) => void loadEvent(el.dataset.sbChart!).then(patchCharts));
  patchCharts();
}
