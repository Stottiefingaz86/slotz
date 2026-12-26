import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
// the lobby's own typeface, for previews of what players see
import '@fontsource-variable/montserrat';
import './admin.css';
import { connect, siteMode, type PlatformClient } from '../../../packages/platform/src/client.js';
import { mountHumanCheck, passkeysSupported } from './acctsec.js';
import { DEFAULT_PAGES, PRIVATE_VIEWS, ROUTES, pathOf, renderText, slugify, type Guide, type Seo, type SeoPage } from '../../../packages/platform/src/seo.js';
import type { Agg, BiReport, SafeUser, Summary } from '../../../packages/platform/src/platform.js';
import type { PlayerEvent, AuditEntry, DailyStat, FreeRoundGrant, GameEntry, Operator, Player, PromoCode, Recon, ReconTotals, Role, Round, Settings, Tx } from '../../../packages/platform/src/types.js';
import { BOOKLESS_MECHANICS } from '../../../packages/platform/src/types.js';
import { moneyLabel } from '../../../packages/platform/src/moneyNames.js';
import { CHANNELS, channelName } from '../../../packages/platform/src/channels.js';
import { withSportsBlocks } from '../../../packages/platform/src/content.js';
import { GLOSSARY, HELP, runTour } from './help.js';
import { recordStage, type RoundRec } from './replay.js';
import { SEG_FIELDS, STAGES, ruleText, type Stage, type SegField, type SegOp, type SegRule } from '../../../packages/platform/src/segments.js';
import { barChart, C, lineChart } from './charts.js';
import { rtpVerdict } from '../../../packages/platform/src/platform.js';
import { $, $$, ago, dateTime, download, errMsg, esc, modal, mult, num, onThisSite, pct, shortDay, toast, usd, withBusy } from './ui.js';
import { iconSvg, ROW_ICON_GROUPS } from './iconset.js';
import { developersPage, mediaPage, type Ctx } from './devmedia.js';
import { brandingPage } from './branding.js';
import { applyBrand, type Brand } from '../../../packages/platform/src/brand.js';
import { EVENT_TYPES } from '../../../packages/platform/src/crm.js';
import { startMonitoring } from '../../../packages/shell/src/monitor.js';
startMonitoring('backoffice');

/** the white-label name in force */
let brandName = 'Raw Casino';

const M = 1_000_000;
const DAY = 86_400_000;
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString().slice(0, 10);

let api: PlatformClient;
let me: SafeUser;
let games: GameEntry[] = [];
/** dollars only: every amount shows in US dollars at the reporting rates in settings, whatever coin it was played in */
let FX: Record<string, number> = {};
let fxLoaded = false;
const money = (micros: number, currency = 'USD') => {
  const v = (micros * (FX[currency] ?? 1)) / 1_000_000;
  return `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
let operators: Operator[] = [];

/** one casino for now: operator pickers, operator tables and partner casinos are hidden, and figures are Raw Casino's only */
const ONE_OP = true;
const filters = { range: '30', from: daysAgo(29), to: today(), operatorId: ONE_OP ? 'house' : '', gameId: '' };
const RANGES: [string, string][] = [
  ['1', 'Today'],
  ['7', '7 days'],
  ['30', '30 days'],
  ['90', '90 days'],
];

const PERMS: Record<Role, string[]> = {
  owner: ['operators:write', 'games:write', 'players:write', 'wallet:adjust', 'admins:write', 'settings:write', 'rgs:write', 'marketing:write'],
  admin: ['operators:write', 'games:write', 'players:write', 'wallet:adjust', 'settings:write', 'rgs:write', 'marketing:write'],
  finance: ['wallet:adjust', 'rgs:write'],
  marketing: ['marketing:write'],
  risk: ['players:write'],
  support: ['players:write'],
  viewer: [],
};
const can = (p: string) => PERMS[me.role].includes(p);

const ss = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k, v);
    } catch {
      /* storage blocked */
    }
  },
};

const call = <T = any>(method: string, args: Record<string, unknown> = {}) => api.call<T>('admin', method, args);
const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
const opName = (id: string) => operators.find((o) => o.id === id)?.name ?? id;
const rtpOf = (a: Pick<Agg, 'stake' | 'win'>) => (a.stake ? a.win / a.stake : 0);
const theoOf = (a: Pick<Agg, 'stake' | 'expected'>) => (a.stake ? a.expected / a.stake : 0);
const statusPill = (s: string) => `<span class="pill s-${esc(s)}">${esc(s === 'debited' ? 'in progress' : s === 'rolledBack' ? 'refunded' : s)}</span>`;

const ICON: Record<string, string> = {
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  dashboard: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8M9 9.5h.01M15 9.5h.01"/>',
  device: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  games: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M8 10v4M6 12h4M15 11h.01M17.5 13h.01"/>',
  operators: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>',
  players: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  rounds: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6"/><path d="M4 4v4.6h4.6M12 8v4l3 2"/>',
  reports: '<path d="M5 20V10M10 20V4M15 20v-7M20 20v-11"/>',
  audit: '<path d="M7 4h10l3 3v13H4V4z"/><path d="M8 11h8M8 15h6"/>',
  team: '<circle cx="9" cy="9" r="3.5"/><path d="M2.5 19c1-3 3.5-4.5 6.5-4.5S14.5 16 15.5 19"/><path d="M16 5.5a3 3 0 010 6M18 14.5c2 .7 3.2 2.2 3.8 4.5"/>',
  logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  lobby: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.6 3.5 5.4 3.5 8.5s-1.1 5.9-3.5 8.5c-2.4-2.6-3.5-5.4-3.5-8.5s1.1-5.9 3.5-8.5z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  par: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 17v-3M12 17v-6M15 17v-4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  rgs: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
  recon: '<path d="M12 4v16M5 8h14M7 8l-3 7a3 3 0 006 0zM17 8l-3 7a3 3 0 006 0z"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5.5-5.5L5 20"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  palette: '<path d="M12 3a9 9 0 100 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.2-2.2H17a4 4 0 004-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  ticket: '<path d="M4.5 5.5h15a2 2 0 0 1 2 2v2.2a2.3 2.3 0 0 0 0 4.6v2.2a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-2.2a2.3 2.3 0 0 0 0-4.6V7.5a2 2 0 0 1 2-2z"/><path d="M15.5 6v2M15.5 11v2M15.5 16v2"/>',
  rain: '<path d="M4 12a8 8 0 0116 0z"/><path d="M12 12v6a2 2 0 01-4 0M7 21l-1 1M17 17l-1 2M20 13l-1 2"/>',
  pulse: '<circle cx="12" cy="12" r="2.2"/><path d="M7.5 7.5a6.4 6.4 0 000 9M16.5 7.5a6.4 6.4 0 010 9M4.6 4.6a10.5 10.5 0 000 14.8M19.4 4.6a10.5 10.5 0 010 14.8"/>',
  gift: '<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M3.5 13h17M12 9v11M12 9c-1.5-3-5-4-5.5-2S9 9 12 9zM12 9c1.5-3 5-4 5.5-2S15 9 12 9z"/>',
  trash: '<path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13M10.5 11v5.5M13.5 11v5.5"/>',
};
// Content: a pen nib (design and copy); Marketing: a megaphone
ICON.pen = '<path d="M12 21 6.6 12.3 9.2 5.6h5.6l2.6 6.7Z"/><path d="M12 21v-6.5"/><circle cx="12" cy="12.6" r="1.9"/><path d="M8.8 2.9h6.4"/>';
// Sports: a ball with its seams
ICON.sports = '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17"/><path d="M6 6a8.5 8.5 0 0 1 0 12M18 6a8.5 8.5 0 0 0 0 12"/>';
ICON.megaphone = '<path d="M4 10.2v3.6c0 .6.5 1.1 1.1 1.1H8l7 4V5.1l-7 4H5.1c-.6 0-1.1.5-1.1 1.1Z"/><path d="m8.3 15 1.2 4.9h2.1l-1-4.2"/><path d="M18.4 9.3a3.8 3.8 0 0 1 0 5.4"/>';
ICON.phone = '<rect x="7" y="2.5" width="10" height="19" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 18.5h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
ICON.monitor = '<rect x="2.5" y="4" width="19" height="12.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 20h7M12 16.5V20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
const ic = (k: string) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] ?? ''}</svg>`;

/**
 * The back office in areas, by what each team comes to do. A rail on the left switches area;
 * the menu beside it shows only that area's pages.
 */
type Area = { id: string; label: string; icon: string; blurb: string; pages: [string, string, string][]; hidden?: boolean };
/**
 * Areas: monitoring, business, players, money, content, marketing, games (performance and PAR sheets) and system.
 * Site setup (lobby content, SEO, branding, media, game setup) is done from Claude, so those pages are off
 * the menu; their links still open them.
 */
const AREAS: Area[] = [
  { id: 'home', label: 'Overview', icon: 'dashboard', blurb: 'Revenue, players and games', pages: [['dashboard', 'Snapshot', 'dashboard'], ['alerts', 'Alerts', 'bell'], ['live', 'Live now', 'pulse'], ['reports', 'Daily reports', 'reports']] },
  { id: 'bi', label: 'Insights', icon: 'reports', blurb: 'The whole business in depth: revenue, hold, player experience, devices and countries', pages: [['performance', 'Performance', 'reports'], ['breakdown', 'Breakdown', 'par'], ['cx', 'Player experience', 'smile'], ['retention', 'Retention', 'players'], ['audience', 'Audience', 'device'], ['visitors', 'Visitors', 'players'], ['bigeo', 'Countries', 'globe']] },
  { id: 'players', label: 'Player 360', icon: 'players', blurb: 'Find a player and everything about them: account, money, bets, security', pages: [['players', 'Players', 'players'], ['risk', 'Risk & safety', 'shield'], ['rounds', 'Bets', 'rounds'], ['events', 'Activity', 'pulse'], ['chatsafety', 'Chat safety', 'shield']] },
  { id: 'money', label: 'Money', icon: 'recon', blurb: 'Profit, what you owe players, withdrawals, deposits and bonus cost', pages: [['finance', 'Profit & loss', 'chart'], ['cashrequests', 'Cash requests', 'gift'], ['withdrawals', 'Withdrawals', 'upload'], ['deposits', 'Deposits', 'download'], ['bonuscost', 'Bonus cost', 'gift']] },
  { id: 'cms', label: 'Content', icon: 'pen', blurb: 'What players see: pages, carousels, banners, footer and SEO', pages: [['hero', 'Home page', 'image'], ['content', 'Casino page', 'lobby'], ['footer', 'Footer', 'copy'], ['seo', 'SEO & guides', 'globe'], ['media', 'Media', 'image'], ['branding', 'Branding', 'palette']] },
  { id: 'marketing', label: 'Marketing', icon: 'megaphone', blurb: 'Rewards, VIP, affiliates, race and free spins', pages: [['traffic', 'Traffic & links', 'globe'], ['churn', 'Churn & win-back', 'reports'], ['campaigns', 'Campaigns', 'bolt'], ['promocodes', 'Promo codes', 'gift'], ['emails', 'Emails', 'mail'], ['emailresults', 'Email results', 'reports'], ['missions', 'Missions', 'trophy'], ['boosts', 'Boosts', 'bolt'], ['segments', 'Segments', 'players'], ['promos', 'Promotions & VIP', 'gift'], ['tournaments', 'Tournaments', 'trophy'], ['affiliates', 'Affiliates', 'operators'], ['raf', 'Refer-A-Friend', 'players'], ['freespins', 'Free spins', 'bolt'], ['packs', 'Booster packs', 'copy'], ['rain', 'Chat rain', 'rain'], ['raffle', 'Weekly Raffle', 'ticket'], ['news', 'What\'s new', 'bolt']] },
  { id: 'sports', label: 'Sports', icon: 'sports', blurb: 'Raw Sports: how the book is doing, who’s waiting, and the OpticOdds feed', pages: [['sportsperf', 'Performance', 'chart'], ['sportsticker', 'Bet ticker', 'bolt'], ['sportslimits', 'Player limits', 'shield'], ['sportsrules', 'Settings', 'sliders'], ['sportswait', 'Waitlist', 'players'], ['sportsfeed', 'Odds feed', 'pulse']] },
  { id: 'games', label: 'Games', icon: 'games', blurb: 'How each game is doing and its PAR sheet: RTP, hit rate and volatility', pages: [['gameperf', 'Games', 'games'], ['launches', 'Launches', 'bolt'], ['par', 'PAR sheets', 'par']] },
  { id: 'system', label: 'System', icon: 'team', blurb: 'Site health, team and the audit trail', pages: [['sitestatus', 'Site status', 'globe'], ['health', 'Site health', 'pulse'], ['security', 'Security', 'shield'], ['rgs', 'Game server jobs', 'rgs'], ['team', 'Team & settings', 'team'], ['audit', 'Audit log', 'audit'], ['help', 'Help centre', 'audit']] },
  // off the menu (set up from Claude); still open from a link
  { id: 'setup', label: 'Setup', icon: 'palette', blurb: 'Casino setup', hidden: true, pages: [['games', 'Games', 'games']] },
  { id: 'partners', label: 'Partners', icon: 'operators', blurb: 'Casinos running our games', hidden: true, pages: [['operators', 'Operators', 'operators'], ['recon', 'Reconciliation', 'recon'], ['developers', 'API & SDKs', 'code']] },
];
const areaOf = (page: string) => AREAS.find((a) => a.pages.some(([id]) => id === page)) ?? AREAS[0]!;
/** each area reopens on the page last used in it */
const areaLast: Record<string, string> = {};
/** groups opened by hand stay open; the current page's group is always open */
const navOpen = new Set<string>();
/**
 * One sidebar: each area is a group heading with its pages under it. The group you're in is open;
 * click any heading to open or close it.
 */
/** every country (ISO codes), named in English by the browser, for the country pickers */
const ISO2 = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const flagOf = (c: string) => String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0)));
/** a country picker: type to find a country, click to add it; each one shows as a chip with × to take it out */
function countryPicker(name: string, selected: string[], disabled = false) {
  return `<div class="cp" data-cp="${esc(name)}"><input type="hidden" name="${esc(name)}" value="${esc(selected.join(','))}">
    <div class="cp-chips">${selected.map((c) => `<span class="cp-chip" data-c="${esc(c)}">${flagOf(c)} ${esc(countryName(c))}${disabled ? '' : '<button type="button" aria-label="Remove">×</button>'}</span>`).join('')}${disabled ? '' : '<input class="cp-in" placeholder="Choose countries…" autocomplete="off">'}</div>
    <div class="cp-menu" hidden></div></div>`;
}
/** wire up every country picker inside `root` (call after the html is on the page) */
function bindCountryPickers(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('[data-cp]').forEach((box) => {
    const hidden = box.querySelector<HTMLInputElement>('input[type=hidden]')!;
    const inp = box.querySelector<HTMLInputElement>('.cp-in');
    const menu = box.querySelector<HTMLElement>('.cp-menu')!;
    const get = () => hidden.value.split(',').filter(Boolean);
    const draw = () => {
      const sel = get();
      box.querySelector('.cp-chips')!.querySelectorAll('.cp-chip').forEach((x) => x.remove());
      inp?.insertAdjacentHTML('beforebegin', sel.map((c) => `<span class="cp-chip" data-c="${esc(c)}">${flagOf(c)} ${esc(countryName(c))}<button type="button" aria-label="Remove">×</button></span>`).join(''));
    };
    const list = (q: string) => {
      const sel = new Set(get());
      const hits = ISO2.filter((c) => !sel.has(c) && (!q || c.toLowerCase() === q.toLowerCase() || countryName(c).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => countryName(a).localeCompare(countryName(b)));
      menu.innerHTML = hits.map((c) => `<button type="button" data-add="${c}">${flagOf(c)} ${esc(countryName(c))} <span class="muted">${c}</span></button>`).join('') || '<span class="muted small cp-none">No country found</span>';
      menu.hidden = false;
      // opens upward when there isn't room below, so it never hangs off the page
      const r = box.getBoundingClientRect();
      menu.classList.toggle('up', innerHeight - r.bottom < 300 && r.top > 300);
    };
    // a drop-down of every country as soon as the box is clicked; typing narrows it
    inp?.addEventListener('input', () => list(inp.value.trim()));
    inp?.addEventListener('focus', () => list(inp.value.trim()));
    inp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        menu.querySelector<HTMLElement>('[data-add]')?.click();
      } else if (e.key === 'Backspace' && !inp.value) {
        hidden.value = get().slice(0, -1).join(',');
        draw();
      }
    });
    box.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const add = t.closest<HTMLElement>('[data-add]');
      if (add) {
        hidden.value = [...get(), add.dataset.add!].join(',');
        inp!.value = '';
        menu.hidden = true;
        draw();
        inp!.focus();
        hidden.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      const chip = t.closest<HTMLElement>('.cp-chip');
      if (chip && t.closest('button')) {
        hidden.value = get().filter((c) => c !== chip.dataset.c).join(',');
        draw();
        hidden.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      inp?.focus();
    });
    inp?.addEventListener('blur', () => setTimeout(() => (menu.hidden = true), 150));
  });
}

/**
 * Search everything from anywhere (⌘K): players by ID, username or email; a round, deposit or withdrawal by its ID;
 * and any page of the back office by name. Arrow keys move, Enter opens.
 */
let gsOpen = false;
function globalSearch() {
  if (gsOpen) return;
  gsOpen = true;
  const { panel, close } = modal(`<div class="gs">
      <div class="gs-bar">${ic('search')}<input class="gs-in" data-gsin placeholder="Search players, rounds or pages" autocomplete="off" spellcheck="false" aria-label="Search"><kbd class="gs-esc">Esc</kbd></div>
      <div class="gs-res" data-gsres></div>
      <div class="gs-foot"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span class="gs-hint">Player ID, username, email, rnd_ or wd_ IDs</span></div>
    </div>`);
  panel.classList.add('gs-panel');
  panel.parentElement?.classList.add('gs-wrap');
  const inp = panel.querySelector<HTMLInputElement>('[data-gsin]')!;
  const res = panel.querySelector<HTMLElement>('[data-gsres]')!;
  // before typing: the pages people open most
  const JUMP = ['dashboard', 'performance', 'players', 'withdrawals', 'alerts', 'live'];
  const jump = () => JUMP.map((id) => AREAS.flatMap((a) => a.pages.map((pg) => ({ pg, a }))).find((x) => x.pg[0] === id)).filter(Boolean).map((x) => ({ label: x!.pg[1], sub: x!.a.label, href: `#/${x!.pg[0]}`, icon: x!.pg[2] }));
  let items: { label: string; sub: string; href: string; icon?: string }[] = jump();
  let sel = 0;
  let seq = 0;
  const kindIcon = (it: (typeof items)[number]) => (it.icon && ICON[it.icon] ? it.icon : null) ?? (/^Player/.test(it.sub) ? 'players' : /^Round/.test(it.sub) ? 'rounds' : /Withdrawal|Deposit/.test(it.sub) ? 'recon' : 'chev');
  const draw = () => {
    const head = inp.value.trim() ? '' : '<p class="gs-group">Jump to</p>';
    res.innerHTML = items.length
      ? head + items.map((it, i) => `<a href="${esc(it.href)}" class="gs-it${i === sel ? ' on' : ''}" data-i="${i}"><i class="gs-ic">${ic(kindIcon(it))}</i><b>${esc(it.label)}</b><span>${esc(it.sub)}</span></a>`).join('')
      : `<p class="gs-none">Nothing matches “${esc(inp.value.trim())}”. Try a player ID, email or round ID.</p>`;
  };
  draw();
  const go = (i: number) => {
    const it = items[i];
    if (!it) return;
    close();
    location.hash = it.href;
  };
  const run = async () => {
    const q = inp.value.trim();
    const mine = ++seq;
    if (!q) {
      items = jump();
      sel = 0;
      draw();
      return;
    }
    const pages = AREAS.flatMap((a) => a.pages.map(([id, label, icon]) => ({ label, sub: a.label, href: `#/${id}`, icon }))).filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).slice(0, 5);
    const out: typeof items = [...pages];
    if (q.length >= 2) {
      if (/^rnd_/.test(q)) out.unshift({ label: q, sub: 'Round', href: `#/rounds/${encodeURIComponent(q)}` });
      if (/^(pay|wd)_/.test(q)) out.unshift({ label: q, sub: q.startsWith('wd_') ? 'Withdrawal' : 'Deposit', href: q.startsWith('wd_') ? '#/withdrawals?status=all' : '#/deposits' });
      const r = await call<{ rows: Player[] }>('players', { q, accountsOnly: true, limit: 8 }).catch(() => ({ rows: [] as Player[] }));
      if (mine !== seq) return;
      out.unshift(...r.rows.map((p) => ({ label: p.name ?? p.externalId, sub: `Player · ${p.email ?? p.externalId}`, href: `#/players/${encodeURIComponent(p.id)}` })));
    }
    items = out.slice(0, 12);
    sel = 0;
    draw();
  };
  let t: ReturnType<typeof setTimeout> | undefined;
  inp.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => void run(), 160);
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') (sel = Math.min(items.length - 1, sel + 1)), draw(), e.preventDefault();
    else if (e.key === 'ArrowUp') (sel = Math.max(0, sel - 1)), draw(), e.preventDefault();
    else if (e.key === 'Enter') go(sel);
  });
  res.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!a) return;
    e.preventDefault();
    go(Number(a.dataset.i));
  });
  new MutationObserver((_, o) => {
    if (panel.isConnected) return;
    o.disconnect();
    gsOpen = false;
  }).observe(document.body, { childList: true, subtree: true });
  setTimeout(() => inp.focus(), 30);
}

/** staff change their own sign-in email and password; the current password (and 2FA code) proves it's them */
function myLoginDialog() {
  const { panel, close } = modal(`<form class="sx" data-myl autocomplete="off">
      <div class="lo sx-head"><span class="lo-ic">${ic('shield')}</span><h2>Your sign-in</h2><p>Change the email and password you use for the back office. Your other devices are signed out afterwards.</p></div>
      <section class="sx-group sx-stack"><h4>Change</h4>
        <label>Email<input name="email" type="email" value="${esc(me.email)}" autocomplete="username"></label>
        <label>New password <small>leave empty to keep it</small><input name="password" type="password" autocomplete="new-password" minlength="10"></label>
      </section>
      <section class="sx-group sx-stack"><h4>Confirm it’s you</h4>
        <label>Current password<input name="current" type="password" required autocomplete="current-password"></label>
        ${me.tfa ? '<label>Code from your authenticator app<input name="code" inputmode="numeric" maxlength="6" required></label>' : ''}
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save</button></div>
    </form>`);
  panel.classList.add('sx-panel');
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-myl]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const u = await call<SafeUser>('updateMyLogin', { current: f.get('current'), email: f.get('email'), password: f.get('password') || undefined, code: f.get('code') || undefined });
      me = { ...me, ...u };
      close();
      toast('Sign-in updated. Use the new details next time.', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

type ChurnRep = {
  total: number;
  stages: Record<Stage, { players: number; depositors: number; monthlyUsd: number; ngrUsd: number }>;
  quiet: { label: string; players: number; depositors: number }[];
  slipping: { id: string; name: string; email: string; stage: Stage; quiet: number; gap: number | null; vipLevel: number; depositsUsd: number; ngrUsd: number; monthlyUsd: number; lastDepositAt: number | null; topGame: string | null; gotWinback: boolean }[];
  slippingCount: number;
  favouriteGames: { id: string; players: number }[];
  stickyGames: { id: string; name: string; volatility: string; players: number; returnRate: number | null }[];
  stageSegments: Record<Stage, string | null>;
  winbacks: { id: string; name: string; status: string; players: number }[];
};
/** Marketing → Churn & win-back: who is slipping away, what they're worth, and a ready-made campaign for each stage */
async function churnPage(filter: Stage | 'all' = 'all') {
  title('Churn & win-back');
  if (!games.length) games = await call<GameEntry[]>('games');
  const r = await call<ChurnRep>('churnReport');
  const w = can('marketing:write');
  // win-back spins go on the game that brings players back most, never a high-volatility one
  const stick = r.stickyGames[0];
  const fav = stick?.id ?? '';
  const favWhy = stick ? `${stick.name}${stick.returnRate != null && stick.players >= 5 ? `, where ${pct(stick.returnRate)} of players come back another day` : ''} (${stick.volatility.toLowerCase()} volatility)` : 'a low-volatility game';
  // the play we'd run for each stage; every one opens as a campaign you can change before it starts
  const plays: Partial<Record<Stage, { title: string; why: string; pre: Partial<Cmp> }>> = {
    atRisk: { title: '20 free spins, sent now', why: `Catch them before the habit breaks: a small, instant reason to come back, on ${favWhy}.`, pre: { name: 'Churning: 20 free spins', kind: 'now', reward: { type: 'spins', gameIds: fav ? [fav] : [], count: 20, betUsd: 0.5, days: 7 } } },
    lapsed: { title: '$10 cash after 30 quiet days', why: 'Goes to each player the day they reach 30 days quiet, so it keeps working without you.', pre: { name: 'Lapsed: $10 win-back', kind: 'inactive', inactiveDays: 30, reward: { type: 'cash', usd: 10 } } },
    dormant: { title: '50 free spins after 90 quiet days', why: `A last, bigger nudge. Spins cost less than cash. On ${favWhy}.`, pre: { name: 'Dormant: 50 free spins', kind: 'inactive', inactiveDays: 90, reward: { type: 'spins', gameIds: fav ? [fav] : [], count: 50, betUsd: 0.2, days: 14 } } },
    noDeposit: { title: '$10 cash on their first deposit', why: 'They signed up but never paid in. A cash reward waiting on the first deposit gives them a reason to.', pre: { name: 'First deposit: $10 cash', kind: 'deposit', depositNo: 1, minUsd: 20, reward: { type: 'cash', usd: 10 } } },
    new: { title: '25 free spins on their second deposit', why: `The second deposit is where most new players are lost. Free spins on ${stick?.name ?? 'a low-volatility game'} make it the obvious next step.`, pre: { name: 'Second deposit: 25 free spins', kind: 'deposit', depositNo: 2, minUsd: 20, reward: { type: 'spins', gameIds: fav ? [fav] : [], count: 25, betUsd: 0.4, days: 7 } } },
  };
  const order: Stage[] = ['new', 'active', 'atRisk', 'lapsed', 'dormant', 'noDeposit'];
  const risk = r.stages.atRisk.monthlyUsd + r.stages.lapsed.monthlyUsd;
  const share = (n: number) => (r.total ? pct(n / r.total) : '—');
  const rows = r.slipping.filter((x) => filter === 'all' || x.stage === filter);
  page(`
    <div class="page-h"><p class="muted">Every player with an account, sorted by where they are with us. “Churning” is judged against each player’s own pace: a daily player who’s been quiet for 4 days is churning, a weekly player isn’t. Each stage has a campaign ready to go.</p></div>
    <section class="ch-stages">${order
      .map((k) => {
        const st = r.stages[k];
        return `<button class="ch-st st-${k} ${filter === k ? 'on' : ''}" data-chf="${k}" ${['atRisk', 'lapsed', 'dormant'].includes(k) ? '' : 'data-nofilter'}><span class="ch-k">${esc(STAGES[k].label)}</span><b>${num(st.players)}</b><span class="ch-s">${share(st.players)} of players${st.depositors && k !== 'noDeposit' ? ` · ${num(st.depositors)} depositors` : ''}</span><span class="ch-v">${st.monthlyUsd ? `${usd(st.monthlyUsd, true)} a month` : '&nbsp;'}</span></button>`;
      })
      .join('')}</section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Days since they last played</h2><span class="muted small">Players with an account</span></div><div class="chart" data-chq></div></div>
      <div class="card ch-risk"><div class="card-h"><h2>Revenue at risk</h2><span class="muted small">What churning and lapsed players were worth to us</span></div>
        <div class="ch-big"><b>${usd(risk, true)}</b><span>a month, from ${num(r.stages.atRisk.depositors + r.stages.lapsed.depositors)} depositors who’ve gone quiet</span></div>
        <div class="ch-split">${(['atRisk', 'lapsed', 'dormant'] as Stage[]).map((k) => `<div><span>${esc(STAGES[k].label)}</span><b>${usd(r.stages[k].monthlyUsd, true)}</b><small>${esc(STAGES[k].blurb)}</small></div>`).join('')}</div>
        ${r.winbacks.length ? `<div class="ch-wb"><span class="muted small">Win-back campaigns</span>${r.winbacks.map((c) => `<a class="ch-wbi" href="#/campaigns"><b>${esc(c.name)}</b><span>${c.status === 'active' ? 'Running' : c.status === 'paused' ? 'Paused' : 'Ended'} · ${num(c.players)} players</span></a>`).join('')}</div>` : '<p class="muted small">No win-back campaigns yet. Start one below.</p>'}
      </div>
    </section>
    <div class="card"><div class="card-h"><h2>Campaigns for each stage</h2><span class="muted small">Opens as a campaign you can change before it starts</span></div>
      <div class="ch-plays">${(['atRisk', 'lapsed', 'dormant', 'noDeposit', 'new'] as Stage[])
        .map((k) => {
          const pl = plays[k]!;
          return `<div class="ch-play"><span class="ch-tag st-${k}">${esc(STAGES[k].label)} · ${num(r.stages[k].players)}</span><b>${esc(pl.title)}</b><p>${esc(pl.why)}</p>${w ? `<button class="btn ghost sm" data-play="${k}">Set up</button>` : ''}</div>`;
        })
        .join('')}</div></div>
    <div class="card"><div class="card-h"><h2>Games that bring players back</h2><span class="muted small">Used for win-back spins. High-volatility games are left out: they can empty a returning player’s balance fast</span></div>
      ${r.stickyGames.length ? `<table class="tbl"><thead><tr><th>Game</th><th>Volatility</th><th class="r">Players, 30 days</th><th class="r">Came back another day</th></tr></thead><tbody>${r.stickyGames.map((g, i) => `<tr><td><b>${esc(g.name)}</b>${i === 0 ? ' <span class="pill good">Used for win-backs</span>' : ''}</td><td>${esc(g.volatility)}</td><td class="r num">${num(g.players)}</td><td class="r num">${g.returnRate == null ? '—' : `${pct(g.returnRate)}${g.players < 5 ? ' <span class="muted small">(few players)</span>' : ''}`}</td></tr>`).join('')}</tbody></table>` : '<p class="muted cx-empty">No low or medium-volatility games are on yet.</p>'}
    </div>
    <div class="card"><div class="card-h"><h2>Most valuable players slipping away</h2><div class="seg ch-f">${(['all', 'atRisk', 'lapsed', 'dormant'] as const).map((k) => `<button data-chf="${k}" class="${filter === k ? 'on' : ''}">${k === 'all' ? `All ${num(r.slippingCount)}` : `${esc(STAGES[k].label)} ${num(r.stages[k].depositors)}`}</button>`).join('')}</div></div>
      ${rows.length ? `<table class="tbl"><thead><tr><th>Player</th><th>Stage</th><th class="r">Quiet</th><th class="r">Usually back every</th><th>VIP</th><th class="r">Deposited</th><th class="r">Worth a month</th><th>Plays most</th><th></th></tr></thead><tbody>${rows
        .slice(0, 50)
        .map((x) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.id)}">${esc(x.name)}</a><div class="muted small">${esc(x.email)}</div></td><td><span class="ch-tag st-${x.stage}">${esc(STAGES[x.stage].label)}</span>${x.gotWinback ? '<div class="muted small">Got a win-back</div>' : ''}</td><td class="r num">${num(x.quiet)} days</td><td class="r num">${x.gap == null ? '—' : x.gap <= 1.2 ? 'day' : `${x.gap} days`}</td><td>${esc(lvName(x.vipLevel))}</td><td class="r num">${usd(x.depositsUsd, true)}</td><td class="r num"><b>${usd(x.monthlyUsd, true)}</b></td><td class="small">${x.topGame ? esc(gameName(x.topGame)) : '—'}</td><td class="r">${can('players:write') ? `<button class="btn ghost sm" data-chgift="${esc(x.id)}" data-n="${esc(x.name)}">Gift</button>` : ''}</td></tr>`)
        .join('')}</tbody></table>${rows.length > 50 ? `<p class="muted small">Showing the 50 most valuable of ${num(rows.length)}. Make a segment from the stage to reach them all.</p>` : ''}`
        : '<p class="muted ch-none">No depositors are slipping away right now.</p>'}
    </div>`);
  barChart($('[data-chq]'), r.quiet.map((q) => ({ label: q.label, value: q.players, sub: `${num(q.depositors)} have deposited` })), { fmt: (v) => num(v), axisFmt: (v) => (Number.isInteger(v) ? num(v) : ''), name: 'Players', height: 220 });
  $$('[data-chf]').forEach((b) => b.addEventListener('click', () => {
    if (b.hasAttribute('data-nofilter')) return;
    void churnPage(b.dataset.chf as Stage | 'all');
  }));
  $$('[data-chgift]').forEach((b) => b.addEventListener('click', () => void giftDialog(b.dataset.chgift!, b.dataset.n ?? '', () => void churnPage(filter))));
  $$('[data-play]').forEach((b) => b.addEventListener('click', async () => {
    const k = b.dataset.play as Stage;
    try {
      const seg = await call<{ id: string }>('stageSegment', { stage: k });
      const segs = await call<{ total: number; segments: SegRow[] }>('segments');
      campaignDialog(null, segs, { ...plays[k]!.pre, segmentId: seg.id }, () => (location.hash = '#/campaigns'));
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
}

// ------------------------------------------------------------------ Marketing → Missions & levels
type MGoal = { type: 'wager'; usd: number; gameId?: string; kind?: string } | { type: 'rounds'; count: number; gameId?: string; kind?: string } | { type: 'winX'; x: number; gameId?: string; kind?: string } | { type: 'wins'; count: number; minX: number; gameId: string } | { type: 'games'; count: number } | { type: 'pack'; count: number } | { type: 'week'; count: number } | { type: 'mobile' } | { type: 'sbets'; count: number; pick?: 'any' | 'underdog' | 'parlay' | 'live' } | { type: 'ssports'; count: number };
type MReward = { type: 'cash'; usd: number } | { type: 'spins'; gameId: string; count: number; betUsd: number };
type MDef = { day: number; title: string; gameId?: string; goal: MGoal; reward: MReward; source?: 'auto' | 'planned' | 'scaled' | 'set' };
type MScale = { target: number; count: number; reward: number };
type MMonth = { month: string; today: string; tiers: { id: string; name: string }[]; days: { date: string; day: number; inMonth: boolean; past: boolean; today: boolean; tiers: Record<string, MDef> }[]; boosts: { id: string; name: string; kind: 'levelUp' | 'progress' | 'rakeback'; x: number; from: number; to: number; minTier: number; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number }[]; scale: Record<string, MScale>; games: { id: string; name: string; kind: string; spins: boolean }[] };
type Boost = { id: string; name: string; kind: 'levelUp' | 'progress' | 'rakeback'; x: number; from: number; to: number; minTier: number; state: 'upcoming' | 'live' | 'ended'; by: string };
const TIER_LABELS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Black', 'Obsidian'];
const DOW_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
let msMonth: string | undefined;
let msView = 'bronze';
/** the same tidy rounding the server uses, so a scaled preview matches what players get */
const niceN = (n: number) => {
  if (n < 1) return Math.max(0.1, Math.round(n * 10) / 10);
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.max(1, Math.round(n / p) * p);
};
const goalWords = (g: MGoal, games: MMonth['games']) => {
  const on = (x: { gameId?: string; kind?: string }) => (x.gameId ? ` on ${games.find((y) => y.id === x.gameId)?.name ?? x.gameId}` : x.kind ? ` on ${x.kind === 'originals' ? 'Originals' : x.kind === 'scratch' ? 'scratch cards' : 'any slot'}` : ' on any game');
  switch (g.type) {
    case 'wager': return `Wager $${g.usd.toLocaleString('en-US')}${on(g)}`;
    case 'rounds': return `Play ${g.count} rounds${on(g)}`;
    case 'winX': return `Land a ${g.x}× win${on(g)}`;
    case 'wins': return `Win ${g.count} times at ${g.minX}× or more on ${games.find((y) => y.id === g.gameId)?.name ?? g.gameId}`;
    case 'games': return `Play ${g.count} different games`;
    case 'pack': return g.count === 1 ? 'Open a booster pack' : `Open ${g.count} booster packs`;
    case 'week': return `Weekly chest: finish ${g.count} of this week’s missions`;
    case 'mobile': return 'Add your mobile number';
    case 'sbets': return g.pick === 'underdog' ? (g.count === 1 ? 'Back an underdog at +120 or longer' : `Back ${g.count} underdogs at +120 or longer`) : g.pick === 'parlay' ? (g.count === 1 ? 'Place a 3-leg parlay' : `Place ${g.count} parlays of 3 legs or more`) : g.pick === 'live' ? `Place ${g.count} live ${g.count === 1 ? 'bet' : 'bets'}` : `Place ${g.count} sports ${g.count === 1 ? 'bet' : 'bets'}`;
    case 'ssports': return `Bet on ${g.count} different sports`;
  }
};
const rewardWords = (r: MReward, games: MMonth['games']) => (r.type === 'cash' ? `$${r.usd.toLocaleString('en-US')} cash` : `${r.count} free spins at $${r.betUsd}${r.gameId === 'any' ? '' : ` on ${games.find((g) => g.id === r.gameId)?.name ?? r.gameId}`}`);
const scaleDef = (m: MDef, sc: MScale, games: MMonth['games']): MDef => {
  const g = m.goal;
  const cnt = (n: number) => Math.max(1, Math.round(n * sc.count));
  const goal = (g.type === 'wager' ? { ...g, usd: niceN(g.usd * sc.target) } : g.type === 'rounds' || g.type === 'wins' ? { ...g, count: cnt(g.count) } : g.type === 'sbets' && (!g.pick || g.pick === 'any' || g.pick === 'live') ? { ...g, count: cnt(g.count) } : g) as MGoal;
  const r = m.reward;
  const reward = (r.type === 'cash' ? { type: 'cash', usd: niceN(r.usd * sc.reward) } : { ...r, betUsd: Math.max(0.1, niceN(r.betUsd * sc.reward)) }) as MReward;
  return { ...m, goal, reward, title: goalWords(goal, games) };
};

async function missionsPage() {
  title('Missions');
  if (!games.length) games = await call<GameEntry[]>('games').catch(() => []);
  const c = await call<MMonth>('missionMonth', msMonth ? { month: msMonth } : {});
  msMonth = c.month;
  const w = can('marketing:write');
  const [yy, mm] = c.month.split('-').map(Number) as [number, number];
  const monthName = new Date(Date.UTC(yy, mm - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shift = (d: number) => {
    const t = new Date(Date.UTC(yy, mm - 1 + d, 1));
    return t.toISOString().slice(0, 7);
  };
  const thisMonth = c.today.slice(0, 7);
  // a boost shows on each day one of its windows touches (repeating ones on every day or week they run)
  const boostOn = (date: string) => c.boosts.filter((b) => {
    const t0 = Date.parse(`${date}T00:00:00Z`), t1 = t0 + 86_400_000;
    if (!b.repeat || b.repeat === 'none') return b.from < t1 && b.to >= t0;
    const P = b.repeat === 'daily' ? 86_400_000 : b.repeat === 'biweekly' ? 14 * 86_400_000 : 7 * 86_400_000;
    if (t1 <= b.from || (b.until !== undefined && t0 > b.until + (b.to - b.from))) return false;
    const k = Math.max(0, Math.floor((t0 - b.from) / P));
    return [k, k + 1].some((i) => b.from + i * P < t1 && b.to + i * P >= t0);
  });
  const SRC: Record<string, string> = { planned: 'Planned', scaled: 'From Bronze', set: 'Set by hand', auto: 'Automatic' };
  page(`
    <div class="page-h"><p class="muted">Plan a day once, at Bronze: every other tier gets the same mission scaled up by its multipliers (a bigger wager target, a bigger reward), and you can set any tier by hand. Days you don’t plan are automatic. Sunday is the weekly chest.</p><div class="row-btns">${w ? '<button class="btn ghost sm" data-msscale>Tier scaling</button>' : ''}</div></div>
    <div class="ms-bar"><div class="ms-week"><button class="btn ghost sm" data-msm="-1" aria-label="Previous month">‹</button><b>${monthName}</b><button class="btn ghost sm" data-msm="1" aria-label="Next month">›</button>${c.month !== thisMonth ? '<button class="btn ghost sm" data-msm="0">This month</button>' : ''}</div>
      <div class="ms-view"><span class="muted small">Show as</span><div class="seg">${c.tiers.map((t) => `<button data-msview="${t.id}" class="${msView === t.id ? 'on' : ''}">${esc(t.name)}</button>`).join('')}</div></div></div>
    <div class="mc-cal">
      ${DOW_LONG.map((d) => `<span class="mc-dow">${d.slice(0, 3)}</span>`).join('')}
      ${c.days.map((d) => {
        const m = d.tiers[msView] ?? d.tiers.bronze!;
        const bs = boostOn(d.date);
        const can2 = w && !d.past;
        return `<button class="mc-cell ${d.inMonth ? '' : 'out'} ${d.past ? 'past' : ''} ${d.today ? 'today' : ''} src-${m.source}" data-mcd="${d.date}" ${can2 ? '' : 'disabled'}>
          <span class="mc-top"><b>${Number(d.date.slice(8))}</b>${m.source !== 'auto' ? `<span class="mc-src">${SRC[m.source ?? 'auto']}</span>` : ''}</span>
          <span class="mc-t">${esc(m.title)}</span>
          <span class="mc-rw">${esc(rewardWords(m.reward, c.games))}</span>
          ${bs.map((b) => `<span class="mc-boost">${b.kind === 'levelUp' ? 'Level-up' : b.kind === 'rakeback' ? 'Rakeback' : 'VIP progress'} ×${b.x}</span>`).join('')}
        </button>`;
      }).join('')}
    </div>
    <p class="muted small ms-legend"><span class="lg planned"></span>Planned by you <span class="lg scaled"></span>Scaled from Bronze <span class="lg set"></span>Set by hand for this tier <span class="lg auto"></span>Automatic · Players see the missions for the tier they were at when they first opened the week. ${w ? 'Click a day to plan it.' : ''}</p>`);
  
  $$('[data-msm]').forEach((b) => b.addEventListener('click', () => {
    const d = Number(b.dataset.msm);
    msMonth = d === 0 ? thisMonth : shift(d);
    void missionsPage();
  }));
  $$('[data-msview]').forEach((b) => b.addEventListener('click', () => ((msView = b.dataset.msview!), void missionsPage())));
  $$('[data-mcd]').forEach((b) => b.addEventListener('click', () => missionDialog(c, c.days.find((x) => x.date === b.dataset.mcd)!)));
  $('[data-msscale]')?.addEventListener('click', () => scaleDialog(c));
}

/** a day: the Bronze mission, every tier's numbers (scaled, or set by hand), and the reward */
function missionDialog(c: MMonth, d: MMonth['days'][number]) {
  const chest = d.day === 6;
  const planned = d.tiers.bronze!.source === 'planned' || Object.values(d.tiers).some((x) => x.source === 'set');
  const b0 = d.tiers.bronze!;
  const g = b0.goal as Record<string, unknown>;
  const r = b0.reward as Record<string, unknown>;
  const slots = c.games.filter((x) => x.spins);
  const curGame = g.gameId ? String(g.gameId) : g.kind ? `kind:${g.kind}` : '';
  const gameOpts = `<option value="">Any game</option><optgroup label="Kinds">${[['kind:slots', 'Any slot'], ['kind:originals', 'Any Original'], ['kind:scratch', 'Any scratch card']].map(([k, l]) => `<option value="${k}" ${curGame === k ? 'selected' : ''}>${l}</option>`).join('')}</optgroup><optgroup label="Games">${c.games.map((x) => `<option value="${esc(x.id)}" ${curGame === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`;
  const types: [string, string][] = chest ? [['week', 'Finish some of the week’s missions']] : [['wager', 'Wager an amount'], ['rounds', 'Play a number of rounds'], ['winX', 'Land a big win (×)'], ['wins', 'Win a number of times'], ['games', 'Play different games'], ['pack', 'Open booster packs'], ['sbets', 'Place sports bets'], ['ssports', 'Bet on different sports'], ['mobile', 'Add a mobile number']];
  const n = (v: unknown, dflt: number) => (typeof v === 'number' ? v : dflt);
  const row = (name: string, t: string, small: string, unit: string, v: number, attrs = 'min="0" step="any"') => `<label class="sx-row" data-gf="${name}"><span class="sx-t"><b>${t}</b><small>${small}</small></span><span class="sx-in${unit === '$' ? ' pre' : ''}"><input name="${name}" type="number" ${attrs} value="${v}"><i>${unit}</i></span></label>`;
  // tiers already set by hand on this day
  const hand = new Set(Object.entries(d.tiers).filter(([, x]) => x.source === 'set').map(([k]) => k));
  const dateLong = new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const { panel, close } = modal(`<form class="sx" data-msf>
      <div class="lo sx-head"><span class="lo-ic">${ic('trophy')}</span><h2>${dateLong}</h2><p>${chest ? 'The weekly chest: opens when a player finishes enough of the week’s missions.' : 'Set it for Bronze. Every other tier is scaled from it; set any tier by hand below.'}</p></div>
      <section class="sx-group"><h4 class="ms-h">Bronze</h4>
        <label class="sx-row"><span class="sx-t"><b>What it asks for</b></span><span class="sx-sel ms-type"><select name="type">${types.map(([k, l]) => `<option value="${k}" ${b0.goal.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></span></label>
        ${row('usd', 'Amount', 'Real-money wagers that day', '$', n(g.usd, 20))}
        ${row('count', chest ? 'Missions to finish' : 'How many', chest ? 'Out of the six, Monday to Saturday' : '', '×', n(g.count, chest ? 4 : 20), 'min="1" step="1"')}
        ${row('x', 'Win size', 'A single win at least this many times the bet', '×', n(g.x, 20), 'min="2" step="any"')}
        ${row('minX', 'Each win at least', 'Times the bet', '×', n(g.minX, 2), 'min="1.01" step="any"')}
        <label class="sx-row" data-gf="pick"><span class="sx-t"><b>Which bets</b><small>Counted on the day they’re placed</small></span><span class="sx-sel ms-type"><select name="pick">${[['any', 'Any sports bet'], ['underdog', 'An underdog: a team at +120 or longer'], ['parlay', 'A parlay of 3 legs or more'], ['live', 'A live bet']].map(([k, l]) => `<option value="${k}" ${(g as { pick?: string }).pick === k ? 'selected' : ''}>${l}</option>`).join('')}</select></span></label>
        <label class="sx-row" data-gf="game"><span class="sx-t"><b>On</b><small>Any game, a kind, or one game</small></span><span class="sx-sel ms-type"><select name="game">${gameOpts}</select></span></label>
        <div class="ms-rwrow"><span class="sx-t"><b>Reward</b></span><div class="seg">${(['cash', 'spins'] as const).map((k) => `<button type="button" data-mrt="${k}" class="${b0.reward.type === k ? 'on' : ''}">${k === 'cash' ? 'Cash' : 'Free spins'}</button>`).join('')}</div></div>
        <div data-mrp="cash">${row('rusd', 'Cash', 'Paid when they claim it', '$', n(r.usd, 5), 'min="0.5" step="any"').replace('data-gf="rusd"', '')}</div>
        <div data-mrp="spins">${row('rcount', 'Free spins', 'The same number at every tier', '×', n(r.count, 10), 'min="1" max="500" step="1"').replace('data-gf="rcount"', '')}${row('rbet', 'Value of each', 'Scaled up for higher tiers', '$', n(r.betUsd, 0.2), 'min="0.1" step="any"').replace('data-gf="rbet"', '')}
          <label class="sx-row"><span class="sx-t"><b>On</b></span><span class="sx-sel ms-type"><select name="rgame"><option value="any">Any slot (the player picks)</option>${slots.map((x) => `<option value="${esc(x.id)}" ${r.gameId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></span></label></div>
        <label class="sx-row"><span class="sx-t"><b>Title</b><small data-msauto></small></span><span class="ms-title"><input name="title" maxlength="80" value="${esc(b0.source === 'auto' ? '' : b0.title)}" placeholder="Written from the goal"></span></label>
      </section>
      <section class="sx-group sx-stack"><h4 class="ms-h">Every tier <span class="muted small">scaled from Bronze by <a class="lnk" href="#" data-msscale2>Tier scaling</a>; tick a tier to set its numbers by hand</span></h4><div data-mstiers></div></section>
      <div class="lo-btns ${planned ? 'three' : ''}">${planned ? '<button type="button" class="lo-cancel" data-msreset>Back to automatic</button>' : ''}<button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save ${DOW_LONG[d.day]}</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'ms-panel');
  const f = panel.querySelector<HTMLFormElement>('[data-msf]')!;
  let rt: 'cash' | 'spins' = b0.reward.type;
  const manual: Record<string, { target?: number; reward?: number }> = {};
  for (const t of hand) {
    const x = d.tiers[t]!;
    manual[t] = { target: (x.goal as { usd?: number; count?: number; x?: number }).usd ?? (x.goal as { count?: number }).count ?? (x.goal as { x?: number }).x, reward: x.reward.type === 'cash' ? x.reward.usd : x.reward.betUsd };
  }
  const readBase = (): MDef => {
    const fd = new FormData(f);
    const type = String(fd.get('type'));
    const gsel = String(fd.get('game') ?? '');
    const where = gsel.startsWith('kind:') ? { kind: gsel.slice(5) } : gsel ? { gameId: gsel } : {};
    const v = (k: string) => Number(fd.get(k));
    const goal = (type === 'wager' ? { type, usd: v('usd'), ...where } : type === 'rounds' ? { type, count: v('count'), ...where } : type === 'winX' ? { type, x: v('x'), ...where } : type === 'wins' ? { type, count: v('count'), minX: v('minX'), gameId: gsel.startsWith('kind:') ? '' : gsel } : type === 'games' || type === 'pack' || type === 'week' || type === 'ssports' ? { type, count: v('count') } : type === 'sbets' ? { type, count: v('count'), pick: String(fd.get('pick') ?? 'any') } : { type: 'mobile' }) as MGoal;
    const reward = (rt === 'cash' ? { type: 'cash', usd: v('rusd') } : { type: 'spins', gameId: String(fd.get('rgame')), count: v('rcount'), betUsd: v('rbet') }) as MReward;
    const titleIn = String(fd.get('title') ?? '').trim();
    return { day: d.day, goal, reward, title: titleIn || goalWords(goal, c.games), gameId: !gsel.startsWith('kind:') && gsel ? gsel : undefined };
  };
  // a tier's mission: scaled from Bronze, with any numbers set by hand
  const tierDef = (tier: string, base: MDef): MDef => {
    if (tier === 'bronze') return base;
    const sc = scaleDef(base, c.scale[tier] ?? { target: 1, count: 1, reward: 1 }, c.games);
    const m = manual[tier];
    if (!m) return sc;
    const goal = { ...sc.goal } as Record<string, unknown>;
    if (m.target !== undefined) {
      if (goal.type === 'wager') goal.usd = m.target;
      else if (goal.type === 'winX') goal.x = m.target;
      else if ('count' in goal) goal.count = m.target;
    }
    const reward = { ...sc.reward } as Record<string, unknown>;
    if (m.reward !== undefined) reward[sc.reward.type === 'cash' ? 'usd' : 'betUsd'] = m.reward;
    return { ...sc, goal: goal as MGoal, reward: reward as MReward, title: goalWords(goal as MGoal, c.games) };
  };
  const drawTiers = () => {
    const base = readBase();
    const unitOf = (g: MGoal) => (g.type === 'wager' ? '$' : g.type === 'winX' ? '×' : 'count' in g ? '#' : '');
    panel.querySelector<HTMLElement>('[data-mstiers]')!.innerHTML = `<table class="tbl ms-tt"><thead><tr><th>Tier</th><th>Asks</th><th>Reward</th><th class="r">By hand</th></tr></thead><tbody>${c.tiers.map((t) => {
      const m = tierDef(t.id, base);
      const on = !!manual[t.id];
      const tv = (m.goal as { usd?: number }).usd ?? (m.goal as { x?: number }).x ?? (m.goal as { count?: number }).count;
      const rv = m.reward.type === 'cash' ? m.reward.usd : m.reward.betUsd;
      const unit = unitOf(m.goal);
      return `<tr data-trow="${t.id}"><td><b>${esc(t.name)}</b></td>
        <td>${on && unit ? `<span class="sx-in ${unit === '$' ? 'pre' : ''} ms-mini"><input data-mt type="number" min="0" step="any" value="${tv}"><i>${unit === '#' ? '×' : unit}</i></span>` : `<span class="small">${esc(m.title)}</span>`}</td>
        <td>${on ? `<span class="sx-in pre ms-mini"><input data-mr type="number" min="0.1" step="any" value="${rv}"><i>$</i></span>${m.reward.type === 'spins' ? ' <span class="muted small">a spin</span>' : ''}` : `<span class="small">${esc(rewardWords(m.reward, c.games))}</span>`}</td>
        <td class="r">${t.id === 'bronze' ? '<span class="muted small">set above</span>' : `<label class="ms-hand"><input type="checkbox" data-mh ${on ? 'checked' : ''}></label>`}</td></tr>`;
    }).join('')}</tbody></table>`;
  };
  const sync = () => {
    const type = String(new FormData(f).get('type'));
    const show: Record<string, string[]> = { wager: ['usd', 'game'], rounds: ['count', 'game'], winX: ['x', 'game'], wins: ['count', 'minX', 'game'], games: ['count'], pack: ['count'], week: ['count'], mobile: [], sbets: ['count', 'pick'], ssports: ['count'] };
    panel.querySelectorAll<HTMLElement>('[data-gf]').forEach((el) => (el.hidden = !show[type]!.includes(el.dataset.gf!)));
    panel.querySelectorAll<HTMLElement>('[data-mrp]').forEach((el) => (el.hidden = el.dataset.mrp !== rt));
    panel.querySelectorAll('[data-mrt]').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.mrt === rt));
    panel.querySelector<HTMLElement>('[data-msauto]')!.textContent = `Leave blank for: ${goalWords(readBase().goal, c.games)}`;
    drawTiers();
  };
  f.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const tr = el.closest<HTMLElement>('[data-trow]');
    if (tr) {
      const t = tr.dataset.trow!;
      if (el.hasAttribute('data-mt')) manual[t] = { ...manual[t], target: Number(el.value) };
      if (el.hasAttribute('data-mr')) manual[t] = { ...manual[t], reward: Number(el.value) };
      return;
    }
    sync();
  });
  f.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.hasAttribute('data-mh')) {
      const t = el.closest<HTMLElement>('[data-trow]')!.dataset.trow!;
      if (el.checked) {
        const m = tierDef(t, readBase());
        manual[t] = { target: (m.goal as { usd?: number }).usd ?? (m.goal as { x?: number }).x ?? (m.goal as { count?: number }).count, reward: m.reward.type === 'cash' ? m.reward.usd : m.reward.betUsd };
      } else delete manual[t];
      return drawTiers();
    }
    if (!el.closest('[data-trow]')) sync();
  });
  panel.querySelectorAll<HTMLElement>('[data-mrt]').forEach((b) => b.addEventListener('click', () => ((rt = b.dataset.mrt as typeof rt), sync())));
  panel.querySelector('[data-msscale2]')?.addEventListener('click', (e) => (e.preventDefault(), close(), scaleDialog(c)));
  sync();
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  const save = async (base: MDef | null) => {
    try {
      const overrides = base ? Object.fromEntries(Object.keys(manual).map((t) => [t, tierDef(t, base)])) : undefined;
      const r2 = await call<MMonth>('saveMissionDate', { date: d.date, base, overrides });
      close();
      toast(base ? `${DOW_LONG[d.day]} ${Number(d.date.slice(8))} planned for every tier` : `${DOW_LONG[d.day]} ${Number(d.date.slice(8))} is automatic again`, 'ok');
      msMonth = r2.month;
      void missionsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  };
  panel.querySelector('[data-msreset]')?.addEventListener('click', () => void save(null));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const base = readBase();
    if (!String(new FormData(f).get('title') ?? '').trim()) base.title = '';
    void save(base);
  });
}

/** how each tier scales from Bronze: wager targets, rounds and wins, rewards */
function scaleDialog(c: MMonth) {
  const ex = (t: string) => {
    const sc = c.scale[t]!;
    return `$20 bet → $${niceN(20 * sc.target).toLocaleString('en-US')} · 20 rounds → ${Math.max(1, Math.round(20 * sc.count))} · $5 reward → $${niceN(5 * sc.reward).toLocaleString('en-US')}`;
  };
  const { panel, close } = modal(`<form class="sx" data-scf>
      <div class="lo sx-head"><span class="lo-ic">${ic('trophy')}</span><h2>Tier scaling</h2><p>How much bigger each tier’s missions are than Bronze’s. A day planned at Bronze uses these for every other tier.</p></div>
      <section class="sx-group sx-stack sc-box">
        <div class="sc-row sc-head"><span>Tier</span><span>Wager target</span><span>Rounds &amp; wins</span><span>Reward</span></div>
        ${c.tiers.map((t) => `<div class="sc-row"><span class="sc-t"><b>${esc(t.name)}</b><small class="muted" data-scex="${t.id}">${t.id === 'bronze' ? 'The base: everything scales from Bronze' : ex(t.id)}</small></span>${(['target', 'count', 'reward'] as const).map((k) => (t.id === 'bronze' ? '<span class="sc-one">×1</span>' : `<label class="sc-in"><input name="${t.id}.${k}" type="number" min="0.1" max="1000" step="any" value="${c.scale[t.id]![k]}" aria-label="${esc(t.name)} ${k === 'target' ? 'wager target' : k === 'count' ? 'rounds and wins' : 'reward'}"><i>×</i></label>`)).join('')}</div>`).join('')}
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save scaling</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'sc-panel');
  const f = panel.querySelector<HTMLFormElement>('[data-scf]')!;
  const read = () => {
    const fd = new FormData(f);
    const out: Record<string, MScale> = {};
    for (const t of c.tiers) if (t.id !== 'bronze') out[t.id] = { target: Number(fd.get(`${t.id}.target`)), count: Number(fd.get(`${t.id}.count`)), reward: Number(fd.get(`${t.id}.reward`)) };
    return out;
  };
  f.addEventListener('input', () => {
    const sc = read();
    for (const [t, v] of Object.entries(sc)) {
      c.scale[t] = v;
      const el = panel.querySelector<HTMLElement>(`[data-scex="${t}"]`);
      if (el) el.textContent = ex(t);
    }
  });
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await call('saveMissionScale', { scale: read() });
      close();
      toast('Tier scaling saved: planned days use it now', 'ok');
      void missionsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

/** Marketing → Boosts: short windows of bigger rakeback or faster VIP progress (a page of its own, not part of Missions) */
/** saved segments, for a boost's "For" (loaded with the Boosts page) */
let boostSegList: SegRow[] = [];
// ------------------------------------------------------------------ Marketing → Emails
type EmailRow = { id: string; group: string; name: string; when: string; cat: string; locked: boolean; optional: boolean; on: boolean; edited: boolean; defaults: Record<'subject' | 'preheader' | 'heading' | 'body' | 'cta', string>; override: Partial<Record<'subject' | 'preheader' | 'heading' | 'body' | 'cta', string>> & { on?: boolean }; vars: string[]; hasCta: boolean; sent7d: number };
const EM_FIELDS: ['subject' | 'preheader' | 'heading' | 'body' | 'cta', string, string][] = [
  ['subject', 'Subject', 'What players see in their inbox'],
  ['preheader', 'Preview text', 'The grey line after the subject'],
  ['heading', 'Heading', 'Big text at the top of the email'],
  ['body', 'Message', 'A blank line starts a new paragraph. **bold** for bold. Lines starting “- ” make a list; an emoji at the start becomes its icon'],
  ['cta', 'Button', 'The purple button'],
];
let emDevice: 'desktop' | 'phone' = 'desktop';
// ---------------------------------------------------------------- Marketing → Traffic & links
type TrafRow = { key: string; label: string; clicks: number; visitors: number; signups: number; ftds: number; depositsUsd: number; ngrUsd: number; spendUsd: number; cpaUsd: number | null; returnX: number | null };
type LinkRow = TrafRow & { id: string; name: string; channel: string; channelLabel: string; dest: string; createdAt: number; archived: boolean; totalClicks: number; lastClickAt: number | null };
type SpendRow = { id: string; at: number; channel: string; linkId?: string; amountUsd: number; note: string; by: string };
let trafDays = 30;
let trafArchived = false;
const shortLink = (id: string) => `${location.origin}/go/${id}`;
const rate = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(a / b < 0.1 ? 1 : 0)}%` : '—');
const money0 = (v: number) => (v ? usd(v * M, true) : '<span class="muted">—</span>');
const signedUsd = (v: number) => (v ? `<span class="${v < 0 ? 'neg' : 'pos'}">${v < 0 ? '−' : ''}${usd(Math.abs(v) * M, true)}</span>` : '<span class="muted">—</span>');
const daysSeg = (cur: number, attr: string) => `<div class="seg">${[7, 30, 90].map((d) => `<button type="button" ${attr}="${d}" class="${d === cur ? 'on' : ''}">${d} days</button>`).join('')}</div>`;

async function trafficPage() {
  title('Traffic & links');
  const r = await call<{ days: number; channels: TrafRow[]; links: LinkRow[]; spend: SpendRow[]; totals: { clicks: number; visitors: number; signups: number; ftds: number; depositsUsd: number; ngrUsd: number; spendUsd: number } }>('trafficReport', { days: trafDays });
  const w = can('marketing:write');
  const t = r.totals;
  const links = r.links.filter((l) => trafArchived || !l.archived);
  const nArch = r.links.filter((l) => l.archived).length;
  const cells = (x: TrafRow) => `<td class="r num">${x.visitors ? num(x.visitors) : '<span class="muted">—</span>'}</td><td class="r num">${x.signups ? `${num(x.signups)} <small class="muted">${rate(x.signups, x.visitors)}</small>` : '<span class="muted">—</span>'}</td><td class="r num">${x.ftds ? num(x.ftds) : '<span class="muted">—</span>'}</td><td class="r num">${money0(x.depositsUsd)}</td><td class="r num">${signedUsd(x.ngrUsd)}</td><td class="r num">${money0(x.spendUsd)}</td><td class="r num">${x.cpaUsd != null ? usd(x.cpaUsd * M, true) : '<span class="muted">—</span>'}</td><td class="r num">${x.returnX != null ? `<span class="${x.returnX >= 1 ? 'pos' : 'neg'}">${x.returnX.toFixed(2)}×</span>` : '<span class="muted">—</span>'}</td>`;
  const head = `<th class="r">Visitors</th><th class="r">Sign-ups</th><th class="r">First deposits</th><th class="r">Deposits</th><th class="r">Casino profit</th><th class="r">Spend</th><th class="r" title="Spend ÷ first deposits">Cost per depositor</th><th class="r" title="Casino profit ÷ spend: 1× is break-even">Return</th>`;
  page(`
    <div class="page-h"><p class="muted">Where players come from and what they’re worth. Make a tracked link for each post, bio or ad: its clicks, sign-ups, first deposits and money show here. Visits without a link are placed by the site that sent them.</p></div>
    <div class="toolbar">${daysSeg(trafDays, 'data-tdays')}${w ? '<button class="btn ghost sm" data-spend-add style="margin-left:auto">Add spend</button><button class="btn gold sm" data-link-new>New link</button>' : ''}</div>
    <section class="kpis four">
      <div class="kpi"><span>Visitors</span><b>${num(t.visitors)}</b><span class="delta muted">${num(t.clicks)} link clicks</span></div>
      <div class="kpi"><span>Sign-ups</span><b>${num(t.signups)}</b><span class="delta muted">${rate(t.signups, t.visitors)} of visitors</span></div>
      <div class="kpi"><span>First deposits</span><b>${num(t.ftds)}</b><span class="delta muted">${t.spendUsd && t.ftds ? `${usd((t.spendUsd / t.ftds) * M, true)} each in spend` : `${rate(t.ftds, t.signups)} of sign-ups`}</span></div>
      <div class="kpi"><span>Casino profit</span><b class="${t.ngrUsd < 0 ? 'neg' : ''}">${usd(t.ngrUsd * M, true)}</b><span class="delta muted">${t.spendUsd ? `on ${usd(t.spendUsd * M, true)} spend` : `from ${usd(t.depositsUsd * M, true)} deposited`}</span></div>
    </section>
    <div class="card"><div class="card-h"><h2>Channels</h2><span class="muted small">Last ${r.days} days</span></div>
      ${r.channels.length ? `<table class="tbl tr-tbl"><thead><tr><th>Channel</th><th class="r">Link clicks</th>${head}</tr></thead><tbody>${r.channels.map((c) => `<tr><td><b>${esc(c.label)}</b></td><td class="r num">${c.clicks ? num(c.clicks) : '<span class="muted">—</span>'}</td>${cells(c)}</tr>`).join('')}</tbody></table>` : '<div class="empty small">No visitors in this period yet.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Tracked links</h2><span class="muted small">${links.length ? 'Copy a link into your post: every click is counted' : ''}</span>${nArch ? `<button type="button" class="btn ghost xs" data-arch-tog>${trafArchived ? 'Hide archived' : `Show archived (${nArch})`}</button>` : ''}</div>
      ${links.length ? `<table class="tbl tr-tbl" data-paged="25"><thead><tr><th>Link</th><th class="r">Clicks</th>${head}<th></th></tr></thead><tbody>${links.map((l) => `<tr class="${l.archived ? 'muted' : ''}"><td><div class="tl-link"><b>${esc(l.name)}</b><span class="muted small">${esc(l.channelLabel)} · <span class="mono">${esc(shortLink(l.id).replace(/^https?:\/\//, ''))}</span> → ${esc(l.dest)}</span></div></td><td class="r num" title="${num(l.totalClicks)} since it was made">${l.clicks ? num(l.clicks) : '<span class="muted">0</span>'}</td>${cells(l)}<td class="r nowrap"><button type="button" class="btn ghost xs" data-link-copy="${esc(l.id)}">Copy</button>${w ? `<button type="button" class="btn ghost xs" data-link-arch="${esc(l.id)}" data-v="${l.archived ? '0' : '1'}">${l.archived ? 'Restore' : 'Archive'}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : `<div class="empty small">No tracked links yet. ${w ? 'Make one for your next post with <b>New link</b>.' : ''}</div>`}
    </div>
    <div class="card"><div class="card-h"><h2>Spend</h2><span class="muted small">${r.spend.length ? `${usd(r.spend.reduce((a, e) => a + e.amountUsd, 0) * M)} in the last ${r.days} days` : ''}</span></div>
      ${r.spend.length ? `<table class="tbl" data-paged="25"><thead><tr><th>Day</th><th>Channel</th><th>Link</th><th>Note</th><th class="r">Amount</th><th>By</th><th></th></tr></thead><tbody>${r.spend.map((e) => `<tr><td class="nowrap muted">${new Date(e.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${esc(channelName(e.channel))}</td><td>${e.linkId ? esc(r.links.find((l) => l.id === e.linkId)?.name ?? e.linkId) : '<span class="muted">—</span>'}</td><td class="small">${esc(e.note)}</td><td class="r num">${usd(e.amountUsd * M)}</td><td class="small muted">${esc(e.by)}</td><td class="r">${w ? `<button type="button" class="btn ghost xs danger-t" data-spend-del="${esc(e.id)}">Delete</button>` : ''}</td></tr>`).join('')}</tbody></table>` : `<div class="empty small">No spend logged. Add what you pay for ads, promoted posts or influencers to see the cost per depositor and the return.</div>`}
    </div>
    <p class="muted small">Deposits and casino profit are the totals so far of players who first arrived in this period. Link previews (X, Telegram, Discord) aren’t counted as clicks.</p>`);
  $('[data-page]').querySelectorAll<HTMLElement>('[data-tdays]').forEach((b) => b.addEventListener('click', () => {
    trafDays = Number(b.dataset.tdays);
    void trafficPage();
  }));
  $('[data-arch-tog]')?.addEventListener('click', () => {
    trafArchived = !trafArchived;
    void trafficPage();
  });
  $('[data-page]').querySelectorAll<HTMLElement>('[data-link-copy]').forEach((b) => b.addEventListener('click', () => void navigator.clipboard?.writeText(shortLink(b.dataset.linkCopy!)).then(() => toast('Link copied', 'ok'))));
  $('[data-page]').querySelectorAll<HTMLElement>('[data-link-arch]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await call('archiveLink', { id: b.dataset.linkArch, archived: b.dataset.v === '1' });
      void trafficPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $('[data-page]').querySelectorAll<HTMLElement>('[data-spend-del]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await call('deleteSpend', { id: b.dataset.spendDel });
      toast('Spend deleted', 'ok');
      void trafficPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  const chanOpts = (sel = '') => CHANNELS.map(([id, n]) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(n)}</option>`).join('');
  $('[data-link-new]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Tracked link</span><h2>New link</h2>
      <form class="form" data-ln autocomplete="off">
        <label>Name <small>only you see it</small><input name="name" required maxlength="60" placeholder="e.g. Xmas giveaway tweet"></label>
        <label>Where it’s posted<select name="channel">${chanOpts('x')}</select></label>
        <label>Page it opens <small>a page of the site, or paste its address</small><input name="dest" value="/" list="ln-pages" maxlength="160"><datalist id="ln-pages">${ROUTES.map((x) => `<option value="/${esc(x.path)}">${esc(x.label)}</option>`).join('')}</datalist></label>
        <label>Custom code <small>optional: rawcasino.io/go/your-code</small><input name="code" maxlength="24" placeholder="made for you if left empty" pattern="[A-Za-z0-9-]{3,24}"></label>
        <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Make link</button></div>
      </form>`);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-ln]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        const l = await call<{ id: string; name: string }>('saveLink', { link: { name: f.get('name'), channel: f.get('channel'), dest: f.get('dest'), code: f.get('code') || undefined } });
        close();
        const url = shortLink(l.id);
        const done = modal(`<span class="kicker">Link ready</span><h2>${esc(l.name)}</h2><p class="muted small">Put this in your post. Clicks, sign-ups and deposits from it show on this page.</p>
          <div class="ln-done"><span class="mono">${esc(url)}</span><button type="button" class="btn gold sm" data-copy>Copy</button></div>`);
        done.panel.querySelector('[data-copy]')!.addEventListener('click', () => void navigator.clipboard?.writeText(url).then(() => toast('Link copied', 'ok')));
        void trafficPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  $('[data-spend-add]')?.addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    const { panel, close } = modal(`<span class="kicker">Marketing spend</span><h2>Add spend</h2>
      <form class="form" data-sp autocomplete="off">
        <label>Amount (USD)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="e.g. 250"></label>
        <label>Channel<select name="channel">${chanOpts('x')}</select></label>
        <label>Link <small>optional: the post it paid for</small><select name="link"><option value="">None</option>${r.links.filter((l) => !l.archived).map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></label>
        <label>Day<input name="day" type="date" value="${today}" max="${today}"></label>
        <label>Note <small>optional</small><input name="note" maxlength="140" placeholder="e.g. Promoted tweet, 3 days"></label>
        <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Add spend</button></div>
      </form>`);
    const form = panel.querySelector<HTMLFormElement>('[data-sp]')!;
    // picking a link sets its channel
    form.querySelector<HTMLSelectElement>('[name="link"]')!.addEventListener('change', (e) => {
      const l = r.links.find((x) => x.id === (e.target as HTMLSelectElement).value);
      if (l) form.querySelector<HTMLSelectElement>('[name="channel"]')!.value = l.channel;
    });
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      try {
        await call('addSpend', { spend: { amountUsd: Number(f.get('amount')), channel: f.get('channel'), linkId: f.get('link') || undefined, at: new Date(`${f.get('day')}T12:00:00`).getTime(), note: f.get('note') } });
        close();
        toast('Spend added', 'ok');
        void trafficPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

// ---------------------------------------------------------------- Marketing → Refer-A-Friend
async function rafPage() {
  title('Refer-A-Friend');
  type Ref = { id: string; name: string; friends: number; deposited: number; depositsUsd: number; ngrUsd: number; wageredUsd: number; commissionUsd: number; paidUsd: number; invites: number; lastJoinAt: number };
  type Friend = { id: string; name: string; referrer: string; referrerName: string; joinedAt: number; depositsUsd: number; deposited: boolean; ngrUsd: number; lastSeenAt: number | null };
  const r = await call<{ rate: number; totals: { referrers: number; friends: number; deposited: number; depositsUsd: number; ngrUsd: number; commissionUsd: number; paidUsd: number; invites: number; invitesOpened: number; visits30: number }; referrers: Ref[]; friends: Friend[] }>('referralReport');
  const t = r.totals;
  const who = (id: string, name: string) => `<a href="#/players/${encodeURIComponent(id)}"><b>${esc(name)}</b></a>`;
  page(`
    <div class="page-h"><p class="muted">Players bringing friends: who refers, how many friends join and deposit, what those friends are worth, and the commission paid for them (${(r.rate * 100).toFixed(2)}% of the friends’ real-money bets).</p></div>
    <section class="kpis four">
      <div class="kpi"><span>Friends joined</span><b>${num(t.friends)}</b><span class="delta muted">from ${num(t.referrers)} referrer${t.referrers === 1 ? '' : 's'}</span></div>
      <div class="kpi"><span>Friends who deposited</span><b>${num(t.deposited)}</b><span class="delta muted">${rate(t.deposited, t.friends)} of friends · ${usd(t.depositsUsd * M, true)}</span></div>
      <div class="kpi"><span>Casino profit from friends</span><b class="${t.ngrUsd < 0 ? 'neg' : ''}">${usd(t.ngrUsd * M, true)}</b><span class="delta muted">after their bonuses</span></div>
      <div class="kpi"><span>Commission</span><b>${usd(t.commissionUsd * M, true)}</b><span class="delta muted">${usd(t.paidUsd * M, true)} claimed so far</span></div>
    </section>
    <p class="muted small raf-sub">${num(t.invites)} invite emails sent from the Refer page (${num(t.invitesOpened)} opened) · ${num(t.visits30)} visits through friends’ links in the last 30 days</p>
    <div class="card"><div class="card-h"><h2>Referrers</h2><span class="muted small">Most valuable first</span></div>
      ${r.referrers.length ? `<table class="tbl" data-paged="25"><thead><tr><th>Player</th><th class="r">Friends</th><th class="r">Deposited</th><th class="r">Friends’ deposits</th><th class="r">Casino profit</th><th class="r">Commission</th><th class="r">Claimed</th><th class="r">Invites</th><th>Last friend</th></tr></thead><tbody>${r.referrers.map((x) => `<tr><td>${who(x.id, x.name)}</td><td class="r num">${num(x.friends)}</td><td class="r num">${x.deposited ? num(x.deposited) : '<span class="muted">0</span>'}</td><td class="r num">${money0(x.depositsUsd)}</td><td class="r num">${signedUsd(x.ngrUsd)}</td><td class="r num">${money0(x.commissionUsd)}</td><td class="r num">${money0(x.paidUsd)}</td><td class="r num">${x.invites ? num(x.invites) : '<span class="muted">—</span>'}</td><td class="nowrap muted">${x.lastJoinAt ? ago(x.lastJoinAt) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nobody has referred a friend yet.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Latest friends</h2></div>
      ${r.friends.length ? `<table class="tbl" data-paged="25"><thead><tr><th>Friend</th><th>Referred by</th><th>Joined</th><th class="r">Deposits</th><th class="r">Casino profit</th><th>Last seen</th></tr></thead><tbody>${r.friends.map((f) => `<tr><td>${who(f.id, f.name)}</td><td>${who(f.referrer, f.referrerName)}</td><td class="nowrap muted">${dateTime(f.joinedAt)}</td><td class="r num">${f.deposited ? usd(f.depositsUsd * M, true) : '<span class="muted">Not yet</span>'}</td><td class="r num">${signedUsd(f.ngrUsd)}</td><td class="nowrap muted">${f.lastSeenAt ? ago(f.lastSeenAt) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No referred friends yet.</div>'}
    </div>`);
}

// ---------------------------------------------------------------- Insights → Visitors
/** every browser seen: where they are, what they did, how far they got; sign-up attempts and why they failed */
let vsDays = 7;
let vsShow = 'all';
let vsQ = '';
async function visitorsPage() {
  title('Visitors');
  type Row = { id: string; firstAt: number; lastAt: number; visits: number; country: string | null; device: string | null; source: string; campaign: string | null; referrer: string | null; landing: string | null;
    pages: { page: string; n: number }[]; pageViews: number; lastPage: string | null; demoGames: string[]; demo: boolean; registerOpen: boolean;
    tries: number; failed: number; lastFail: { at: number; email?: string; why?: string } | null; triedEmails: string[]; signedUp: boolean; player: { id: string; name: string; verified: boolean } | null; deposited: boolean };
  const r = await call<{ days: number; totals: { visitors: number; newVisitors: number; countries: number; tried: number; failed: number; signedUp: number; unconfirmed: number }; rows: Row[] }>('visitorsList', { days: vsDays, show: vsShow, q: vsQ });
  const t = r.totals;
  const PAGE: Record<string, string> = { start: 'Home', home: 'Casino', promos: 'Promotions', sports: 'Sports', vip: 'VIP', raffle: 'Raffle', refer: 'Refer', tournaments: 'Tournaments', packs: 'Packs', originals: 'Originals', slots: 'Slots', scratch: 'Scratch' };
  const pg = (k: string) => PAGE[k] ?? k.replace(/^guide-/, 'Guide: ').replace(/-/g, ' ');
  const gname = (id: string) => games.find((g) => g.id === id)?.name ?? id;
  const src = (x: Row) => esc(x.source === 'direct' ? 'Direct' : x.source.replace(/^affiliate:/, 'Affiliate: ').replace(/^campaign:/, 'Campaign: ').replace(/^refer-a-friend$/, 'Refer-A-Friend')) + (x.campaign ? ` <span class="muted">· ${esc(x.campaign)}</span>` : '');
  const journey = (x: Row) => {
    const c: string[] = [];
    if (x.demo) c.push(`<span class="vs-c">Demo${x.demoGames.length ? `: ${esc(x.demoGames.slice(-2).map(gname).join(', '))}` : ''}</span>`);
    if (x.registerOpen && !x.tries) c.push('<span class="vs-c">Opened sign-up</span>');
    if (x.failed) c.push(`<span class="vs-c bad" title="${esc(x.lastFail?.why ?? '')}">${x.failed} failed sign-up${x.failed === 1 ? '' : 's'}${x.lastFail?.why ? `: ${esc(x.lastFail.why)}` : ''}</span>`);
    if (x.player) c.push(x.player.verified ? '<span class="vs-c ok">Signed up</span>' : '<span class="vs-c warn">Didn’t confirm their email</span>');
    if (x.deposited) c.push('<span class="vs-c ok">Deposited</span>');
    return c.join('') || '<span class="muted">Browsing</span>';
  };
  const SHOW: [string, string][] = [['all', 'Everyone'], ['browsing', 'Just browsing'], ['tried', 'Tried to sign up'], ['failed', 'Sign-up failed'], ['signed', 'Signed up']];
  page(`
    <div class="page-h"><p class="muted">Every browser that visited, signed out or in: where they are, how they found us, what they looked at, and how far they got. Sign-up attempts are kept with the email tried and why it failed, so support can help.</p></div>
    <div class="toolbar"><div class="seg">${[1, 7, 30].map((d) => `<button type="button" data-vsd="${d}" class="${d === vsDays ? 'on' : ''}">${d === 1 ? 'Today' : `${d} days`}</button>`).join('')}</div>
      <div class="seg">${SHOW.map(([k, l]) => `<button type="button" data-vss="${k}" class="${k === vsShow ? 'on' : ''}">${l}</button>`).join('')}</div>
      <input class="in vs-q" data-vsq placeholder="Country, source, player or email" value="${esc(vsQ)}"></div>
    <section class="kpis four">
      <div class="kpi"><span>Visitors</span><b>${num(t.visitors)}</b><span class="delta muted">${num(t.newVisitors)} new · ${num(t.countries)} countr${t.countries === 1 ? 'y' : 'ies'}</span></div>
      <div class="kpi"><span>Tried to sign up</span><b>${num(t.tried)}</b><span class="delta muted">${rate(t.tried, t.visitors)} of visitors</span></div>
      <div class="kpi"><span>Sign-up failed</span><b class="${t.failed ? 'neg' : ''}">${num(t.failed)}</b><span class="delta muted">and never got in</span></div>
      <div class="kpi"><span>Signed up</span><b>${num(t.signedUp)}</b><span class="delta muted">${t.unconfirmed ? `${num(t.unconfirmed)} didn’t confirm their email` : 'all confirmed'}</span></div>
    </section>
    <div class="card"><div class="card-h"><h2>Visitors</h2><span class="muted small">Latest first${r.rows.length >= 500 ? ' · the latest 500' : ''}</span></div>
      ${r.rows.length ? `<table class="tbl" data-paged="25"><thead><tr><th>Last seen</th><th>Where</th><th>Came from</th><th class="r">Visits</th><th>Looked at</th><th>How far they got</th><th>Player</th></tr></thead><tbody>${r.rows.map((x) => `<tr>
        <td class="nowrap muted" title="First seen ${esc(dateTime(x.firstAt))}">${ago(x.lastAt)}</td>
        <td class="nowrap">${x.country ? `${flagOf(x.country)} ${esc(countryName(x.country))}` : '<span class="muted">Unknown</span>'}${x.device ? ` <span class="muted">· ${esc(x.device)}</span>` : ''}</td>
        <td>${src(x)}${x.referrer ? `<div class="muted small vs-ref">${esc(x.referrer)}</div>` : ''}</td>
        <td class="r num">${num(x.visits)}</td>
        <td>${x.pages.length ? x.pages.slice(0, 4).map((p) => `<span class="vs-p">${esc(pg(p.page))}${p.n > 1 ? ` <b>${p.n}</b>` : ''}</span>`).join('') : '<span class="muted">—</span>'}</td>
        <td>${journey(x)}${x.triedEmails.length && !x.player ? `<div class="muted small">Tried: ${esc(x.triedEmails.join(', '))}</div>` : ''}</td>
        <td>${x.player ? `<a href="#/players/${encodeURIComponent(x.player.id)}"><b>${esc(x.player.name)}</b></a>` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No visitors match.</div>'}
    </div>`);
  $$('[data-vsd]').forEach((b) => b.addEventListener('click', () => ((vsDays = Number(b.dataset.vsd)), void visitorsPage())));
  $$('[data-vss]').forEach((b) => b.addEventListener('click', () => ((vsShow = b.dataset.vss!), void visitorsPage())));
  let qt = 0;
  document.querySelector<HTMLInputElement>('[data-vsq]')?.addEventListener('input', (e) => {
    clearTimeout(qt);
    qt = window.setTimeout(() => ((vsQ = (e.target as HTMLInputElement).value), void visitorsPage().then(() => { const i = document.querySelector<HTMLInputElement>('[data-vsq]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); })), 400);
  });
}

// ---------------------------------------------------------------- Sports → Performance
/** the sportsbook's numbers: handle, payouts, GGR and hold; open bets and liability; by sport, league and market;
 *  the biggest games, wins and open bets. Test accounts are left out unless asked for (in the demo, they're all there is) */
let spDays = 30;
let spTests = true;
const secRowSp = (k: string, v: string, act: string) => `<div class="p3-srow"><div><b>${esc(k)}</b><span class="muted small">${esc(v)}</span></div>${act}</div>`;
// ---------------------------------------------------------------- Sportsbook limits (Player 360 card, editor, Sports → Player limits)
type SpLimits = { status: 'limited' | 'blocked'; factor?: number; minStakeUsd?: number; maxStakeUsd?: number; maxPayoutUsd?: number; noLive?: boolean; noParlays?: boolean; reason: string; by: string; at: number };
type SpEffective = { blocked: boolean; limited: boolean; minStakeUsd: number; maxStakeUsd: number; maxPayoutUsd: number; live: boolean; parlays: boolean };
type SpRules = { ticker: { bigUsd: number; newUsd: number; steamPlayers: number; steamUsd: number; exposureUsd: number; sharpBets: number; sharpRoi: number }; open: boolean; maxPayoutUsd: number; minStakeUsd: number; maxStakeUsd: number; stakesSet: boolean; casinoMin: number; casinoMax: number; offerBoost: number; offerSecs: number; offerMaxStakeUsd: number; offerLongAt: number; offerBoostLong: number; offerMaxStakeLongUsd: number; offerNoBoostOver: number; offerDailyMax: number };
const usd0 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** one line saying what a limit profile does, e.g. "10% of normal stakes · largest $100 · no live" */
function spLimitLine(l: SpLimits | undefined) {
  if (!l) return 'Normal';
  if (l.status === 'blocked') return 'Blocked from sports betting';
  return [l.factor && l.factor < 1 ? `${Math.round(l.factor * 1000) / 10}% of normal stakes` : '', l.maxStakeUsd ? `largest ${usd0(l.maxStakeUsd)}` : '', l.minStakeUsd ? `smallest ${usd0(l.minStakeUsd)}` : '', l.maxPayoutUsd ? `pays at most ${usd0(l.maxPayoutUsd)}` : '', l.noLive ? 'no live' : '', l.noParlays ? 'no parlays' : ''].filter(Boolean).join(' · ') || 'Limited (no rules set)';
}
function spLimitSummary(l: SpLimits | undefined, e: SpEffective, r: SpRules) {
  const row = (t: string, v: string, sub = '') => `<div class="p3-srow"><div><b>${t}</b>${sub ? `<span class="muted small">${sub}</span>` : ''}</div><span class="num">${v}</span></div>`;
  return [
    row('Profile', l ? (l.status === 'blocked' ? '<span class="neg">Blocked</span>' : '<span class="warn-t">Limited</span>') : 'Normal', l ? `${esc(l.reason)} · ${esc(l.by)}, ${dateTime(l.at)}` : 'House limits apply, like every player.'),
    e.blocked ? '' : row('Stake per bet', `${usd0(e.minStakeUsd)} – ${usd0(e.maxStakeUsd)}`, l?.status === 'limited' ? `House: ${usd0(r.minStakeUsd)} – ${usd0(r.maxStakeUsd)}` : ''),
    e.blocked ? '' : row('Most one bet can pay', usd0(e.maxPayoutUsd), l?.maxPayoutUsd ? `House: ${usd0(r.maxPayoutUsd)}` : ''),
    e.blocked ? '' : row('Live betting · parlays', `${e.live ? 'Yes' : '<span class="neg">No</span>'} · ${e.parlays ? 'Yes' : '<span class="neg">No</span>'}`),
  ].join('');
}
/** limit, block or clear one player on the sportsbook; shows what they'll be able to stake as you type */
async function sportsLimitsDialog(id: string, name: string, cur: SpLimits | undefined, done: () => void) {
  const rules = await call<SpRules>('sportsRules');
  const v = (n?: number) => (n === undefined ? '' : String(n));
  const { panel, close } = modal(`<span class="kicker">Sportsbook</span><h2>Limits for ${esc(name)}</h2>
    <p class="muted small">House stakes are ${usd0(rules.minStakeUsd)} to ${usd0(rules.maxStakeUsd)} a bet, paying at most ${usd0(rules.maxPayoutUsd)}. Limits only ever make these tighter. The player isn’t told they’re limited: the bet slip shows their largest stake, and a bet over it is refused.</p>
    <form class="form" data-spf>
      <label>Profile<select name="status">
        <option value="normal"${!cur ? ' selected' : ''}>Normal: house limits</option>
        <option value="limited"${cur?.status === 'limited' ? ' selected' : ''}>Limited: smaller stakes or fewer bet types</option>
        <option value="blocked"${cur?.status === 'blocked' ? ' selected' : ''}>Blocked: no sports betting</option></select></label>
      <div data-spl-only class="form-grid2">
        <label>Stake factor <small>% of the house largest stake</small><input name="factor" type="number" min="1" max="100" step="1" placeholder="100" value="${cur?.factor ? Math.round(cur.factor * 100) : ''}"></label>
        <label>Largest stake <small>$, a bet</small><input name="maxStakeUsd" type="number" min="0.01" step="0.01" placeholder="${usd0(rules.maxStakeUsd)}" value="${v(cur?.maxStakeUsd)}"></label>
        <label>Smallest stake <small>$, a bet</small><input name="minStakeUsd" type="number" min="0.01" step="0.01" placeholder="${usd0(rules.minStakeUsd)}" value="${v(cur?.minStakeUsd)}"></label>
        <label>Most one bet can pay <small>$</small><input name="maxPayoutUsd" type="number" min="1" step="1" placeholder="${usd0(rules.maxPayoutUsd)}" value="${v(cur?.maxPayoutUsd)}"></label>
        <label class="chk"><input type="checkbox" name="noLive"${cur?.noLive ? ' checked' : ''}> No live betting</label>
        <label class="chk"><input type="checkbox" name="noParlays"${cur?.noParlays ? ' checked' : ''}> No parlays</label>
      </div>
      <label data-spr>Reason <small>for the team, not shown to the player</small><input name="reason" maxlength="300" placeholder="e.g. sharp: beats the closing line; arbing; bonus abuse" value="${esc(cur?.reason ?? '')}"></label>
      <p class="muted small" data-spprev></p>
      <div class="lo-btns" style="margin-top:6px"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Save</button></div>
    </form>`);
  const form = panel.querySelector<HTMLFormElement>('[data-spf]')!;
  const sync = () => {
    const f = new FormData(form);
    const st = String(f.get('status'));
    panel.querySelector<HTMLElement>('[data-spl-only]')!.hidden = st !== 'limited';
    panel.querySelector<HTMLElement>('[data-spr]')!.hidden = st === 'normal';
    const n = (k: string) => (String(f.get(k) ?? '') === '' ? undefined : Number(f.get(k)));
    let max = rules.maxStakeUsd * Math.min(1, (n('factor') ?? 100) / 100);
    if (n('maxStakeUsd')) max = Math.min(max, n('maxStakeUsd')!);
    const min = Math.max(rules.minStakeUsd, n('minStakeUsd') ?? 0);
    const pay = Math.min(rules.maxPayoutUsd, n('maxPayoutUsd') ?? Infinity);
    panel.querySelector<HTMLElement>('[data-spprev]')!.innerHTML = st === 'blocked' ? 'They won’t be able to place any sports bet. Open bets stay and settle as normal.' : st === 'normal' ? 'House limits, like every player.' : `They’ll be able to stake <b>${usd0(Math.min(min, max))} to ${usd0(Math.floor(max * 100) / 100)}</b> a bet, paying at most <b>${usd0(pay)}</b>${f.get('noLive') ? ', not on live games' : ''}${f.get('noParlays') ? ', singles only' : ''}.`;
  };
  form.addEventListener('input', sync);
  form.addEventListener('change', sync);
  sync();
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const st = String(f.get('status'));
    const num = (k: string) => (String(f.get(k) ?? '') === '' ? undefined : Number(f.get(k)));
    const limits = st === 'normal' ? null : { status: st, reason: String(f.get('reason') ?? ''), ...(st === 'limited' ? { factor: num('factor') !== undefined ? num('factor')! / 100 : undefined, maxStakeUsd: num('maxStakeUsd'), minStakeUsd: num('minStakeUsd'), maxPayoutUsd: num('maxPayoutUsd'), noLive: !!f.get('noLive'), noParlays: !!f.get('noParlays') } : {}) };
    try {
      await call('setSportsLimits', { id, limits });
      close();
      toast(st === 'normal' ? 'Back to house limits' : st === 'blocked' ? 'Blocked from sports betting' : 'Limits saved', 'ok');
      done();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}
// ---------------------------------------------------------------- Sports → Player limits
async function sportsLimitsPage() {
  title('Player limits');
  type Row = { id: string; externalId: string; name: string; email?: string; limits: SpLimits; effective: SpEffective; bets: number; handle: number; playerNet: number };
  const [rows, rules] = await Promise.all([call<Row[]>('sportsLimitedPlayers'), call<SpRules>('sportsRules')]);
  const canW = can('players:write');
  const sg = (n: number) => `<span class="${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}">${n < 0 ? '−' : n > 0 ? '+' : ''}${usd0(Math.abs(Math.round(n * 100) / 100))}</span>`;
  page(`
    <div class="page-h"><p class="muted">Players with tighter sportsbook limits than the house, or blocked from sports betting. Limit someone from their Player 360 (Security tab), or search for them below. House stakes are ${usd0(rules.minStakeUsd)} to ${usd0(rules.maxStakeUsd)} a bet, paying at most ${usd0(rules.maxPayoutUsd)} (set in Sports → Performance).</p></div>
    ${canW ? `<div class="toolbar"><form class="spl-find" data-splf><input name="q" placeholder="Player email, name or ID" required><button class="btn gold sm">Limit a player</button></form></div>` : ''}
    <div class="card"><div class="card-h"><h2>Limited and blocked</h2><span class="muted small">${rows.length} player${rows.length === 1 ? '' : 's'}</span></div>
    ${rows.length ? `<table class="tbl"><thead><tr><th>Player</th><th>Profile</th><th>Limits</th><th>Can stake</th><th>Why</th><th>Set</th><th class="num">Bets</th><th class="num">Handle</th><th class="num">Their net</th>${canW ? '<th></th>' : ''}</tr></thead><tbody>${rows.map((r) => `<tr>
      <td><a href="#/players/${encodeURIComponent(r.id)}">${esc(r.name)}</a>${r.email ? `<div class="muted small">${esc(r.email)}</div>` : ''}</td>
      <td>${r.limits.status === 'blocked' ? '<span class="pill bad">Blocked</span>' : '<span class="pill warn">Limited</span>'}</td>
      <td class="small">${esc(spLimitLine(r.limits))}</td>
      <td class="nowrap num">${r.effective.blocked ? '—' : `${usd0(r.effective.minStakeUsd)} – ${usd0(r.effective.maxStakeUsd)}`}</td>
      <td class="small">${esc(r.limits.reason)}</td>
      <td class="small nowrap">${esc(r.limits.by)}<div class="muted">${dateTime(r.limits.at)}</div></td>
      <td class="num">${num(r.bets)}</td><td class="num">${usd0(Math.round(r.handle * 100) / 100)}</td><td class="num">${sg(r.playerNet)}</td>
      ${canW ? `<td class="r"><button class="btn ghost xs" data-spl-edit="${esc(r.id)}">Change</button></td>` : ''}</tr>`).join('')}</tbody></table>` : '<div class="empty small">No one is limited. Everyone bets within the house limits.</div>'}</div>`);
  $$('[data-spl-edit]').forEach((b) => b.addEventListener('click', () => {
    const r = rows.find((x) => x.id === b.dataset.splEdit)!;
    void sportsLimitsDialog(r.id, r.name, r.limits, () => void sportsLimitsPage());
  }));
  document.querySelector<HTMLFormElement>('[data-splf]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = String(new FormData(e.target as HTMLFormElement).get('q') ?? '').trim();
    try {
      const list = (await call<{ rows: { id: string; name?: string; externalId: string }[] }>('players', { q, accountsOnly: true, limit: 5 })).rows;
      if (!list.length) return toast('No player found', 'err');
      const pl = list[0]!;
      void sportsLimitsDialog(pl.id, pl.name ?? pl.externalId, undefined, () => void sportsLimitsPage());
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}
async function sportsPerfPage() {
  title('Sports performance');
  type Row = { key: string; name: string; bets: number; handle: number; paid: number; ggr: number; hold: number; open: number; liability: number };
  type Bet = { id: string; player: string; playerId: string; at: number; status: string; legs: number; title: string; match: string; stake: number; paid: number; toWin: number; dec: number };
  type S = { totals: Record<string, number>; bySport: Row[]; byLeague: Row[]; byMarket: Row[]; games: Row[]; biggestWins: Bet[]; openBets: Bet[]; latest: Bet[] };
  const r = await call<S>('sportsStats', { days: spDays, tests: spTests });
  const t = r.totals;
  const d = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const sg = (n: number) => `<b class="${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}">${n < 0 ? '−' : ''}${d(Math.abs(n))}</b>`;
  const rows = (xs: Row[], what: string) => xs.length
    ? `<table class="tbl"><thead><tr><th>${what}</th><th class="num">Bets</th><th class="num">Handle</th><th class="num">Paid</th><th class="num">GGR</th><th class="num">Hold</th><th class="num">Open</th><th class="num">Liability</th></tr></thead><tbody>${xs.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td class="num">${num(x.bets)}</td><td class="num">${d(x.handle)}</td><td class="num">${d(x.paid)}</td><td class="num">${sg(x.ggr)}</td><td class="num">${x.handle ? `${x.hold}%` : '<span class="muted">—</span>'}</td><td class="num">${num(x.open)}</td><td class="num">${x.liability ? d(x.liability) : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table>`
    : '<div class="empty small">No sports bets in this period.</div>';
  const STATUS: Record<string, string> = { open: 'Open', won: 'Won', lost: 'Lost', push: 'Push', cashout: 'Cashed out', void: 'Void' };
  const bets = (xs: Bet[], open = false) => xs.length
    ? `<table class="tbl" data-paged="10"><thead><tr><th>Player</th><th>Bet</th><th>Placed</th><th class="num">Stake</th><th class="num">${open ? 'Could pay' : 'Paid'}</th><th>Status</th></tr></thead><tbody>${xs.map((b) => `<tr><td><a href="#/players/${encodeURIComponent(b.playerId)}"><b>${esc(b.player)}</b></a></td><td><b>${esc(b.title)}</b><div class="muted small">${esc(b.match)}</div></td><td class="nowrap muted">${dateTime(b.at)}</td><td class="num">${d(b.stake)}</td><td class="num">${d(open ? b.toWin : b.paid)}</td><td><span class="tag">${STATUS[b.status] ?? esc(b.status)}</span></td></tr>`).join('')}</tbody></table>`
    : '<div class="empty small">Nothing here yet.</div>';
  page(`
    <div class="page-h"><p class="muted">How the sportsbook is doing. <b>Handle</b> is what was staked; <b>GGR</b> is settled stakes less what was paid back; <b>hold</b> is GGR as a share of settled stakes. <b>Liability</b> is what open bets would pay if they all won. Sports bets also count toward rakeback, the Daily Race, raffle tickets, VIP progress and missions, like casino bets.</p></div>
    <div class="toolbar"><div class="seg">${[[1, 'Today'], [7, '7 days'], [30, '30 days'], [365, '12 months']].map(([k, l]) => `<button type="button" data-spd="${k}" class="${k === spDays ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="chk"><input type="checkbox" data-spt ${spTests ? 'checked' : ''}> Include test accounts</label></div>
    <section class="kpis four">
      <div class="kpi"><span>Handle</span><b>${d(t.handle!)}</b><span class="delta muted">${num(t.bets!)} bets · ${num(t.players!)} players</span></div>
      <div class="kpi"><span>GGR</span>${sg(t.ggr!)}<span class="delta muted">paid back ${d(t.payouts!)}</span></div>
      <div class="kpi"><span>Hold</span><b>${t.settledHandle ? `${t.hold}%` : '—'}</b><span class="delta muted">on ${d(t.settledHandle!)} settled</span></div>
      <div class="kpi"><span>Liability</span><b>${d(t.liability!)}</b><span class="delta muted">${num(t.open!)} open bets · ${d(t.openStake!)} staked</span></div>
    </section>
    <section class="kpis four">
      <div class="kpi"><span>Average stake</span><b>${d(t.avgStake!)}</b><span class="delta muted">&nbsp;</span></div>
      <div class="kpi"><span>Won / lost</span><b>${num(t.won!)} / ${num(t.lost!)}</b><span class="delta muted">settled bets</span></div>
      <div class="kpi"><span>Cash outs</span><b>${num(t.cashouts!)}</b><span class="delta muted">${d(t.cashoutPaid!)} paid</span></div>
      <div class="kpi"><span>Parlays · live</span><b>${t.parlayShare}% · ${t.liveShare}%</b><span class="delta muted">share of bets</span></div>
    </section>
    <div class="card"><div class="card-h"><h2>Biggest games</h2><span class="muted small">By handle and open liability</span></div>${rows(r.games, 'Game')}</div>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>By sport</h2></div>${rows(r.bySport, 'Sport')}</div>
      <div class="card"><div class="card-h"><h2>By market</h2></div>${rows(r.byMarket, 'Market')}</div>
    </section>
    <div class="card"><div class="card-h"><h2>By league</h2></div>${rows(r.byLeague, 'League')}</div>
    <div class="card"><div class="card-h"><h2>Open bets</h2><span class="muted small">Biggest liability first</span></div>${bets(r.openBets, true)}</div>
    <div class="card"><div class="card-h"><h2>Biggest wins</h2><span class="muted small">Winnings, cash outs included</span></div>${bets(r.biggestWins)}</div>
    <div class="card"><div class="card-h"><h2>Latest bets</h2></div>${bets(r.latest)}</div>`);
  $$('[data-spd]').forEach((b) => b.addEventListener('click', () => ((spDays = Number(b.dataset.spd)), void sportsPerfPage())));
  document.querySelector<HTMLInputElement>('[data-spt]')?.addEventListener('change', (e) => ((spTests = (e.target as HTMLInputElement).checked), void sportsPerfPage()));
}

// ---------------------------------------------------------------- Sports → Bet ticker
/** live sports bets for traders: every bet as it lands, flags (big, new account, sharp, steam, beat the move), alerts and liability */
type TkFlag = { code: string; text: string; level: 'info' | 'watch' | 'alert' };
type TkLeg = { fid: string; match: string; label: string; market: string; sport: string; dec: number; live: boolean };
type TkBet = { seq: number; id: string; at: number; playerId: string; player: string; stakeUsd: number; liabUsd: number; dec: number; legs: TkLeg[]; status: string; paidUsd?: number; flags: TkFlag[] };
type TkView = {
  seq: number; bets: TkBet[]; more: number;
  rate: { betsPerMin: number; usdPerMin: number; perMin: { n: number; usd: number }[] };
  open: { bets: number; liability: number; stake: number };
  games: { fid: string; match: string; sport: string; start: number; liab: number; stake: number; bets: number; over: boolean }[];
  picks: { key: string; match: string; label: string; market: string; singles: number; parlays: number; stake: number; bets: number }[];
  alerts: { key: string; at: number; count: number; level: 'info' | 'watch' | 'alert'; code: string; title: string; detail: string; playerId?: string; fid?: string }[];
  rules: { exposureUsd: number };
};
let tkTimer: ReturnType<typeof setInterval> | undefined;
const tk = { minUsd: 0, flagged: false, sport: '', player: '', paused: false };
const TK_SPORTS: [string, string][] = [['', 'All sports'], ['football', 'Football'], ['basketball', 'Basketball'], ['soccer', 'Soccer'], ['hockey', 'Ice hockey'], ['baseball', 'Baseball'], ['mma', 'MMA'], ['tennis', 'Tennis'], ['cricket', 'Cricket'], ['esports', 'Esports']];
async function sportsTickerPage() {
  title('Bet ticker');
  if (tkTimer) clearInterval(tkTimer);
  const m$ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
  const c$ = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const ago = (t: number) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h`; };
  const RES: Record<string, string> = { won: 'Won', lost: 'Lost', push: 'Push', cashout: 'Cashed out', void: 'Void' };
  const flagPills = (fs: TkFlag[]) => fs.map((f) => `<span class="tk-f k-${f.level}" title="${esc(f.text)}">${esc(f.text)}</span>`).join('');
  const betRow = (b: TkBet) => {
    const one = b.legs.length === 1 ? b.legs[0]! : null;
    const what = one ? `<b>${esc(one.label)}</b><span class="muted small">${esc(one.market)} · ${esc(one.match)}</span>` : `<b>${b.legs.length}-leg parlay</b><span class="muted small" title="${esc(b.legs.map((l) => `${l.label} (${l.match})`).join('\n'))}">${esc(b.legs.slice(0, 3).map((l) => l.label).join(', '))}${b.legs.length > 3 ? '…' : ''}</span>`;
    const res = b.status !== 'open' ? `<span class="tk-res r-${esc(b.status)}">${RES[b.status] ?? esc(b.status)}${b.paidUsd ? ` ${c$(b.paidUsd)}` : ''}</span>` : '';
    const lvl = b.flags.some((f) => f.level === 'alert') ? ' lvl-alert' : b.flags.some((f) => f.level === 'watch') ? ' lvl-watch' : '';
    return `<tr class="tk-row${lvl}${b.status !== 'open' ? ' done' : ''}" data-seq="${b.seq}"><td class="num muted" data-at="${b.at}">${ago(b.at)}</td>
      <td><a href="#/players/${encodeURIComponent(b.playerId)}">${esc(b.player)}</a></td><td class="tk-what">${what}${b.legs.some((l) => l.live) ? '<span class="tk-live">Live</span>' : ''}</td>
      <td class="num">${b.dec.toFixed(2)}</td><td class="num"><b>${c$(b.stakeUsd)}</b></td><td class="num">${c$(b.liabUsd)}</td><td><div class="tk-flags">${res}${flagPills(b.flags.filter((f) => f.code !== 'live'))}</div></td></tr>`;
  };
  const kpis = (v: TkView) => {
    const mx = Math.max(1, ...v.rate.perMin.map((x) => x.n));
    const spark = `<span class="tk-spark" aria-hidden="true">${v.rate.perMin.map((x) => `<i style="height:${Math.round((x.n / mx) * 100)}%"></i>`).join('')}</span>`;
    const hot = v.alerts.filter((a) => a.level !== 'info' && Date.now() - a.at < 3600_000);
    return `<div class="kpi"><span>Bets a minute</span><b>${v.rate.betsPerMin.toLocaleString('en-US', { maximumFractionDigits: 1 })}</b>${spark}</div>
      <div class="kpi"><span>Staked a minute</span><b>${m$(v.rate.usdPerMin)}</b><span class="delta muted">average of the last 5 minutes</span></div>
      <div class="kpi"><span>Open liability</span><b>${m$(v.open.liability)}</b><span class="delta muted">${num(v.open.bets)} open bets · ${m$(v.open.stake)} staked</span></div>
      <div class="kpi"><span>Alerts in the last hour</span><b class="${hot.some((a) => a.level === 'alert') ? 'neg' : ''}">${num(hot.length)}</b><span class="delta muted">${num(hot.filter((a) => a.level === 'alert').length)} need a look</span></div>`;
  };
  const side = (v: TkView) => {
    const al = v.alerts.length ? v.alerts.slice(0, 15).map((a) => `<li class="tk-al k-${a.level}"><i></i><div><b>${esc(a.title)}</b>${a.count > 1 ? ` <span class="muted small">×${num(a.count)}</span>` : ''}<p class="muted small">${esc(a.detail)}</p></div><span class="muted small">${ago(a.at)}</span>${a.playerId ? `<a class="tk-go" href="#/players/${encodeURIComponent(a.playerId)}">Player</a>` : ''}</li>`).join('') : '<li class="empty small">Nothing unusual yet.</li>';
    const top = Math.max(1, ...v.games.map((g) => g.liab));
    const games = v.games.length ? v.games.map((g) => `<li class="${g.over ? 'over' : ''}"><div class="tk-g"><b>${esc(g.match)}</b><span class="muted small">${num(g.bets)} open bets</span></div><span class="num"><b>${m$(g.liab)}</b></span><span class="tk-bar"><i style="width:${Math.round((g.liab / top) * 100)}%"></i></span></li>`).join('') : '<li class="empty small">No open bets.</li>';
    const picks = v.picks.length ? `<table class="tbl tk-picks"><thead><tr><th>Pick</th><th class="num">Singles</th><th class="num">In parlays</th></tr></thead><tbody>${v.picks.map((p) => `<tr><td><b>${esc(p.label)}</b><span class="muted small">${esc(p.market)} · ${esc(p.match)}</span></td><td class="num">${m$(p.singles)}</td><td class="num muted">${m$(p.parlays)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No open bets.</div>';
    return `<div class="card"><div class="card-h"><h2>Alerts</h2><span class="muted small">Newest first</span></div><ul class="tk-alerts">${al}</ul></div>
      <div class="card"><div class="card-h"><h2>Liability by game</h2><span class="muted small">If the worst result lands · alert from ${m$(v.rules.exposureUsd)}</span></div><ul class="tk-games">${games}</ul></div>
      <div class="card"><div class="card-h"><h2>Exposure by pick</h2><span class="muted small">What the book pays if it wins</span></div>${picks}</div>`;
  };
  page(`
    <div class="page-h"><p class="muted">Every sports bet as it lands, with anything a trader should know: big bets, new accounts, players at their limit, sharps (winning records, or beating the market move), steam on one side and games where liability is building. Thresholds are in <a href="#/sportsrules">Settings</a>.</p></div>
    <section class="kpis four" data-tk-kpis><div class="kpi"><span>Loading…</span><b>—</b></div></section>
    <div class="toolbar tk-bar-t">
      <div class="seg">${[[0, 'All'], [100, '$100+'], [500, '$500+'], [1000, '$1,000+']].map(([k, l]) => `<button type="button" data-tk-min="${k}" class="${k === tk.minUsd ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="chk"><input type="checkbox" data-tk-flag ${tk.flagged ? 'checked' : ''}> Flagged only</label>
      <select data-tk-sport>${TK_SPORTS.map(([k, l]) => `<option value="${k}" ${k === tk.sport ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input type="search" placeholder="Player" data-tk-player value="${esc(tk.player)}" class="tk-search">
      <span class="tk-sp"></span>
      <span class="tk-state muted small" data-tk-state></span>
      <button type="button" class="btn ghost sm" data-tk-pause>${tk.paused ? 'Resume' : 'Pause'}</button>
    </div>
    <div class="tk-grid">
      <div class="card tk-main"><div class="card-h"><h2>Live bets</h2><span class="muted small" data-tk-more></span></div>
        <table class="tbl tk-tbl"><thead><tr><th>When</th><th>Player</th><th>Bet</th><th class="num">Price</th><th class="num">Stake</th><th class="num">To win</th><th>Flags</th></tr></thead><tbody data-tk-rows><tr><td colspan="7" class="empty small">Waiting for bets…</td></tr></tbody></table></div>
      <div class="tk-side" data-tk-side></div>
    </div>`);
  const rowsEl = $('[data-tk-rows]');
  let since = 0, busy = false, first = true;
  const MAX = 150;
  const reset = () => ((since = 0), (first = true), (rowsEl.innerHTML = '<tr><td colspan="7" class="empty small">Waiting for bets…</td></tr>'), void tick());
  const tick = async () => {
    if (!rowsEl.isConnected) return void (clearInterval(tkTimer), (tkTimer = undefined));
    if (document.hidden || busy) return;
    busy = true;
    try {
      const v = await call<TkView>('sportsTicker', { since: tk.paused ? Number.MAX_SAFE_INTEGER : since, limit: first ? 80 : 120, minUsd: tk.minUsd, flagged: tk.flagged, sport: tk.sport, player: tk.player });
      if (!rowsEl.isConnected) return;
      setHtml($('[data-tk-kpis]'), kpis(v));
      setHtml($('[data-tk-side]'), side(v));
      if (tk.paused) {
        $('[data-tk-state]').textContent = 'Paused';
      } else {
        const fresh = v.bets.filter((b) => b.seq > since);
        if (fresh.length) {
          if (rowsEl.querySelector('.empty')) rowsEl.innerHTML = '';
          rowsEl.insertAdjacentHTML('afterbegin', fresh.map(betRow).join(''));
          if (!first) rowsEl.querySelectorAll<HTMLElement>(`tr.tk-row`).forEach((tr, i) => i < fresh.length && tr.classList.add('fresh'));
          while (rowsEl.children.length > MAX) rowsEl.lastElementChild!.remove();
        }
        since = Math.max(since, v.seq);
        first = false;
        $('[data-tk-more]').textContent = v.more ? `${num(v.more)} more came in than fit; showing the newest. Filter by stake or flags to see what matters` : 'Newest first · every 2 s';
        $('[data-tk-state]').innerHTML = '<span class="tk-dot"></span> Live';
      }
      rowsEl.querySelectorAll<HTMLElement>('[data-at]').forEach((td) => (td.textContent = ago(Number(td.dataset.at))));
    } catch (e) {
      $('[data-tk-state]').textContent = `Couldn't update: ${errMsg(e)}`;
    } finally {
      busy = false;
    }
  };
  $$('[data-tk-min]').forEach((b) => b.addEventListener('click', () => { tk.minUsd = Number(b.dataset.tkMin); $$('[data-tk-min]').forEach((x) => x.classList.toggle('on', x === b)); reset(); }));
  document.querySelector<HTMLInputElement>('[data-tk-flag]')!.addEventListener('change', (e) => { tk.flagged = (e.target as HTMLInputElement).checked; reset(); });
  document.querySelector<HTMLSelectElement>('[data-tk-sport]')!.addEventListener('change', (e) => { tk.sport = (e.target as HTMLSelectElement).value; reset(); });
  let qT: ReturnType<typeof setTimeout> | undefined;
  document.querySelector<HTMLInputElement>('[data-tk-player]')!.addEventListener('input', (e) => { clearTimeout(qT); qT = setTimeout(() => { tk.player = (e.target as HTMLInputElement).value.trim(); reset(); }, 300); });
  document.querySelector('[data-tk-pause]')!.addEventListener('click', (e) => {
    tk.paused = !tk.paused;
    (e.currentTarget as HTMLElement).textContent = tk.paused ? 'Resume' : 'Pause';
    if (!tk.paused) reset();
    else void tick();
  });
  void tick();
  tkTimer = setInterval(() => void tick(), 2000);
}

// ---------------------------------------------------------------- Sports → Settings
/** the sportsbook's rules: who can bet, stake and payout limits, and the Bet Stacks boost rules */
async function sportsRulesPage() {
  title('Sports settings');
  const rules = await call<SpRules>('sportsRules');
  const canSet = can('settings:write');
  const betting = `<div class="card"><div class="card-h"><h2>Betting</h2><span class="muted small">Takes effect at once, no deploy</span></div>
      ${secRowSp('Who can bet', rules.open ? 'Everyone signed in, with their real balance.' : 'Test accounts only. Everyone else can browse and is told betting opens soon.', canSet ? `<button class="btn ${rules.open ? 'ghost' : 'gold'} sm" data-sp-open>${rules.open ? 'Close to test accounts only' : 'Open to everyone'}</button>` : '')}
      ${secRowSp('Most one bet can pay', `$${rules.maxPayoutUsd.toLocaleString('en-US')} in winnings and stake together. A bet that could pay more is refused with the stake that fits.`, canSet ? `<span style="display:flex;gap:8px;align-items:center;flex:none"><input type="number" min="100" step="100" value="${rules.maxPayoutUsd}" data-sp-max aria-label="Most one bet can pay, USD" style="width:130px"><button class="btn ghost sm" data-sp-maxsave>Save</button></span>` : '')}
      ${secRowSp('Stake per bet', `${usd0(rules.minStakeUsd)} to ${usd0(rules.maxStakeUsd)} for every player${rules.stakesSet ? '' : ', the same as the casino’s per-bet limits until you set it here'}. Limited players get less: see Player limits.`, canSet ? `<span style="display:flex;gap:8px;align-items:center;flex:none"><input type="number" min="0.01" step="0.01" value="${rules.minStakeUsd}" data-sp-minst aria-label="Smallest stake, USD" style="width:90px"><span class="muted">to</span><input type="number" min="1" step="1" value="${rules.maxStakeUsd}" data-sp-maxst aria-label="Largest stake, USD" style="width:110px"><button class="btn ghost sm" data-sp-stsave>Save</button></span>` : '')}</div>`;
  // Bet Stacks boosts: what each boost adds, the stake caps, and the limits that keep the cost in check
  const pct = (x: number) => Math.round(x * 1000) / 10;
  const fld = (name: string, label: string, val: number, unit: string, hint: string, step = '1') => `<label class="bsb-f"><span>${label}</span><span class="bsb-in"><input name="${name}" type="number" min="0" step="${step}" value="${val}" ${canSet ? '' : 'disabled'}><small>${unit}</small></span><em>${hint}</em></label>`;
  const stacksCard = `<div class="card"><div class="card-h"><h2>Bet Stacks boosts</h2><span class="muted small">Takes effect at once, no deploy</span></div>
      <p class="muted small">Each pick in a stack is offered at a boosted price for a few seconds. A boost adds to the winnings part of the price (+15%: 2.00 becomes 2.15), so on boosted picks the edge is the player’s. These rules keep that cost small and predictable.</p>
      <form class="bsb" data-bsb>
        ${fld('offerBoost', 'Boost', pct(rules.offerBoost), '%', 'Added to the winnings on most picks')}
        ${fld('offerMaxStakeUsd', 'Most staked on a boosted pick', rules.offerMaxStakeUsd, '$', 'Stake chips stop here')}
        ${fld('offerLongAt', 'Long shots start over', rules.offerLongAt, 'odds', 'Decimal odds (3.00 = +200)', '0.05')}
        ${fld('offerBoostLong', 'Long shot boost', pct(rules.offerBoostLong), '%', 'Smaller: long shots cost the most')}
        ${fld('offerMaxStakeLongUsd', 'Most staked on a boosted long shot', rules.offerMaxStakeLongUsd, '$', '')}
        ${fld('offerNoBoostOver', 'No boost over', rules.offerNoBoostOver, 'odds', 'Decimal odds (10.00 = +900): shown at the normal price', '0.5')}
        ${fld('offerSecs', 'Time to take a boost', rules.offerSecs, 'seconds', '')}
        ${fld('offerDailyMax', 'Boosted bets a player can place a day', rules.offerDailyMax, 'bets', '0 = no limit. After that, picks show at the normal price')}
        ${canSet ? '<div class="bsb-go"><button class="btn gold sm" type="submit">Save boost rules</button></div>' : ''}
      </form></div>`;
  const tr = rules.ticker;
  const tickerCard = `<div class="card"><div class="card-h"><h2>Bet ticker alerts</h2><span class="muted small">When the <a href="#/sportsticker">Bet ticker</a> flags a bet, a player, a pick or a game</span></div>
      <form class="bsb" data-tka>
        ${fld('bigUsd', 'Big bet from', tr.bigUsd, '$', 'Five times this is an alert')}
        ${fld('newUsd', 'New account bet from', tr.newUsd, '$', 'Accounts under 48 hours old')}
        ${fld('steamPlayers', 'Steam: players on one pick', tr.steamPlayers, 'players', 'Within 10 minutes')}
        ${fld('steamUsd', 'Steam: money on one pick', tr.steamUsd, '$', 'Within 10 minutes')}
        ${fld('exposureUsd', 'Game liability alert from', tr.exposureUsd, '$', 'What the book pays if the worst result lands')}
        ${fld('sharpBets', 'Sharp: settled bets at least', tr.sharpBets, 'bets', '')}
        ${fld('sharpRoi', 'Sharp: return over stake', pct(tr.sharpRoi), '%', 'Over those bets. Players who beat the market move 6 times in 10 are called sharp too', '0.5')}
        ${canSet ? '<div class="bsb-go"><button class="btn gold sm" type="submit">Save alert rules</button></div>' : ''}
      </form></div>`;
  page(`
    <div class="page-h"><p class="muted">The sportsbook’s rules. Changes take effect at once, for the next bet. Limits for one player are in <a href="#/sportslimits">Player limits</a>.</p></div>
    ${betting}
    ${tickerCard}
    ${stacksCard}`);
  document.querySelector('[data-sp-open]')?.addEventListener('click', async () => {
    if (rules.open && !confirm('Close Sports betting to test accounts only? Open bets stay and settle as normal.')) return;
    if (!rules.open && !confirm('Open Sports betting to every player, with their real balance?')) return;
    await call('setSportsRules', { patch: { open: !rules.open } });
    toast(rules.open ? 'Sports betting is now for test accounts only' : 'Sports betting is open to everyone', 'ok');
    void sportsRulesPage();
  });
  document.querySelector<HTMLFormElement>('[data-tka]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget as HTMLFormElement);
    const g = (k: string) => Number(f.get(k));
    try {
      await call('setSportsRules', { patch: { ticker: { bigUsd: g('bigUsd'), newUsd: g('newUsd'), steamPlayers: g('steamPlayers'), steamUsd: g('steamUsd'), exposureUsd: g('exposureUsd'), sharpBets: g('sharpBets'), sharpRoi: g('sharpRoi') / 100 } } });
      toast('Alert rules saved', 'ok');
      void sportsRulesPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  document.querySelector<HTMLFormElement>('[data-bsb]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget as HTMLFormElement);
    const g = (k: string) => Number(f.get(k));
    const patch = { offerBoost: g('offerBoost') / 100, offerBoostLong: g('offerBoostLong') / 100, offerMaxStakeUsd: g('offerMaxStakeUsd'), offerMaxStakeLongUsd: g('offerMaxStakeLongUsd'), offerLongAt: g('offerLongAt'), offerNoBoostOver: g('offerNoBoostOver'), offerSecs: g('offerSecs'), offerDailyMax: g('offerDailyMax') };
    if (patch.offerNoBoostOver <= patch.offerLongAt) return toast('“No boost over” has to be higher than where long shots start', 'err');
    try {
      await call('setSportsRules', { patch });
      toast('Boost rules saved', 'ok');
      void sportsRulesPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  document.querySelector('[data-sp-stsave]')?.addEventListener('click', async () => {
    const mn = Number(document.querySelector<HTMLInputElement>('[data-sp-minst]')!.value), mx = Number(document.querySelector<HTMLInputElement>('[data-sp-maxst]')!.value);
    try {
      await call('setSportsRules', { patch: { minStakeUsd: mn, maxStakeUsd: mx } });
      toast('Saved', 'ok');
      void sportsRulesPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  document.querySelector('[data-sp-maxsave]')?.addEventListener('click', async () => {
    const v = Number(document.querySelector<HTMLInputElement>('[data-sp-max]')!.value);
    try {
      await call('setSportsRules', { patch: { maxPayoutUsd: v } });
      toast('Saved', 'ok');
      void sportsRulesPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

// ---------------------------------------------------------------- Sports → Odds feed
/** OpticOdds: is the key set on the server (never shown), and a real test call: its leagues and the fixtures with odds */
const SF_SPORTS: [string, string, string][] = [['football', 'Football', 'NFL'], ['basketball', 'Basketball', 'NBA'], ['baseball', 'Baseball', 'MLB'], ['hockey', 'Hockey', 'NHL'], ['soccer', 'Soccer', 'England - Premier League']];
let sfSport = 'football';
async function sportsFeedPage() {
  title('Odds feed');
  type Stream = { kind: string; sport: string; flowing: boolean; events: number; lastAt?: number; error?: string };
  type Lg = { id: string; name: string; sport: string; country: string; optic: string; found: boolean; active: number | null; onBoard: number; live: number; err?: string; at: number };
  const [f, rules] = await Promise.all([call<{ configured: boolean; streams?: Stream[]; leagueReport?: Lg[] }>('sportsFeed'), call<{ open: boolean }>('sportsRules')]);
  const streams = f.streams ?? [];
  const lgs = f.leagueReport ?? [];
  // why a league shows no games: OpticOdds refused it, sent none (off-season or a break), or sent games we couldn't price
  const lgWhy = (l: Lg) => l.err ? `<span class="neg">OpticOdds refused: ${esc(l.err)}</span>` : l.active === null ? '<span class="muted">Not asked yet</span>' : l.active === 0 ? '<span class="muted">No games from OpticOdds (break, off-season, or not in our plan)</span>' : l.onBoard === 0 ? '<span class="warn-t">Games sent, none priced: no price from our price source</span>' : l.onBoard < l.active ? `<span class="muted">${l.active - l.onBoard} not priced or beyond 7 days</span>` : '<span class="pos">OK</span>';
  const leaguesCard = lgs.length ? `<div class="card"><div class="card-h"><h2>Leagues</h2><span class="muted small">What OpticOdds sent for each league we carry, and what made the board</span></div>
    <table class="tbl"><thead><tr><th>League</th><th>Sport</th><th class="num">From OpticOdds</th><th class="num">On the board</th><th class="num">Live</th><th>Status</th></tr></thead><tbody>${lgs.map((l) => `<tr><td>${esc(l.name)}<div class="muted small">${esc(l.country)} · <code>${esc(l.optic)}</code>${l.found ? '' : ''}</div></td><td>${esc(l.sport)}</td><td class="num">${l.active ?? '—'}</td><td class="num">${l.onBoard}</td><td class="num">${l.live}</td><td class="small">${lgWhy(l)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const streamsCard = `<div class="card"><div class="card-h"><h2>Live streams</h2><span class="muted small">Prices and scores pushed by OpticOdds for games in play. Opened when a sport has a game live or about to start; without them, live games are checked every 10 seconds</span></div>${streams.length
    ? `<table class="tbl"><thead><tr><th>Sport</th><th>Stream</th><th>State</th><th class="num">Updates</th><th>Last heard</th></tr></thead><tbody>${streams.map((x) => `<tr><td>${esc(x.sport[0]!.toUpperCase() + x.sport.slice(1))}</td><td>${x.kind === 'odds' ? 'Live odds' : 'Live scores'}</td><td>${x.flowing ? '<b class="pos">Flowing</b>' : x.error ? `<b class="neg">Down</b> <span class="muted small">${esc(x.error)}</span>` : '<span class="muted">Closed</span>'}</td><td class="num">${num(x.events)}</td><td>${x.lastAt ? ago(x.lastAt) : '—'}</td></tr>`).join('')}</tbody></table>`
    : '<div class="empty small">No stream open: nothing is live or about to start.</div>'}</div>`;
  page(`
    <div class="page-h"><p class="muted">Raw Sports runs on OpticOdds: fixtures, live odds, results and bet grading. The key lives on the server only (Render → Environment → <code>OPTICODDS_API_KEY</code>); it’s never shown here or kept in the code. Nothing reaches players until Sports is switched on.</p></div>
    <section class="kpis four">
      <div class="kpi"><span>OpticOdds key</span><b class="${f.configured ? 'pos' : 'neg'}">${f.configured ? 'Set' : 'Not set'}</b><span class="delta muted">${f.configured ? 'on the server' : 'add OPTICODDS_API_KEY on Render'}</span></div>
      <div class="kpi"><span>Sports page</span><b class="pos">Live</b><span class="delta muted">everyone can see it</span></div>
      <div class="kpi"><span>Betting</span><b>${rules.open ? 'Open' : 'Test accounts'}</b><span class="delta muted">set in Sports → Performance</span></div>
      <div class="kpi"><span>Feed</span><b data-sf-state>${f.configured ? 'Not tested' : '—'}</b><span class="delta muted" data-sf-ms>&nbsp;</span></div>
    </section>
    ${leaguesCard}
    ${streamsCard}
    <div class="card"><div class="card-h"><h2>Test the connection</h2><span class="muted small">A real call to OpticOdds: its leagues for the sport, and fixtures with odds</span></div>
      <div class="toolbar"><div class="seg">${SF_SPORTS.map(([k, l]) => `<button type="button" data-sfs="${k}" class="${k === sfSport ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="btn sm" data-sf-test ${f.configured ? '' : 'disabled title="Add the key on the server first"'}>Test now</button></div>
      <div data-sf-out>${f.configured ? '<div class="empty small">Pick a sport and press Test now.</div>' : '<div class="empty small">Add <code>OPTICODDS_API_KEY</code> in Render → raw-casino-server → Environment, then redeploy. This page will say “Set”.</div>'}</div>
    </div>`);
  $$('[data-sfs]').forEach((b) => b.addEventListener('click', () => {
    sfSport = b.dataset.sfs!;
    $$('[data-sfs]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  document.querySelector<HTMLButtonElement>('[data-sf-test]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const out = document.querySelector<HTMLElement>('[data-sf-out]')!;
    btn.disabled = true;
    out.innerHTML = '<div class="empty small">Asking OpticOdds…</div>';
    const league = SF_SPORTS.find((s) => s[0] === sfSport)?.[2];
    type Fx = { id: string; start: string; home: string; away: string; league: string; status: string; live: boolean; hasOdds: boolean };
    const r = await call<{ ok: true; ms: number; leagues: number; fixtures: Fx[]; more: number } | { ok: false; error: string }>('sportsFeedTest', { sport: sfSport, league }).catch((err) => ({ ok: false as const, error: String((err as Error).message ?? err) }));
    btn.disabled = false;
    const st = document.querySelector<HTMLElement>('[data-sf-state]')!;
    if (!r.ok) {
      st.textContent = 'Failed';
      st.className = 'neg';
      out.innerHTML = `<div class="empty small neg">${esc(r.error)}</div>`;
      return;
    }
    st.textContent = 'Working';
    st.className = 'pos';
    document.querySelector<HTMLElement>('[data-sf-ms]')!.textContent = `answered in ${r.ms} ms`;
    out.innerHTML = `<p class="muted small">${num(r.leagues)} leagues for this sport · ${num(r.fixtures.length + r.more)} upcoming fixtures with odds in ${esc(league ?? '')}</p>
      ${r.fixtures.length ? `<table class="tbl"><thead><tr><th>Starts</th><th>Game</th><th>League</th><th>Status</th><th>Odds</th><th>OpticOdds id</th></tr></thead><tbody>${r.fixtures.map((x) => `<tr><td class="nowrap">${x.start ? esc(dateTime(Date.parse(x.start))) : '—'}</td><td><b>${esc(x.away)}</b> at <b>${esc(x.home)}</b></td><td>${esc(x.league)}</td><td>${x.live ? '<span class="tag">Live</span>' : esc(x.status)}</td><td>${x.hasOdds ? 'Yes' : '<span class="muted">Not yet</span>'}</td><td class="muted small"><code>${esc(x.id)}</code></td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No upcoming fixtures with odds right now.</div>'}`;
  });
}

// ---------------------------------------------------------------- Sports → Waitlist
/** Raw Sports is coming soon: the players who tapped Notify me, sign-ups per day, and a CSV to email them at launch */
async function sportsWaitPage() {
  title('Sports waitlist');
  type W = { total: number; today: number; week: number; byDay: { day: string; n: number }[]; players: { id: string; name: string; email: string; at: number; test: boolean }[] };
  const r = await call<W>('sportsWaitlist');
  const max = Math.max(1, ...r.byDay.map((d) => d.n));
  const bars = r.byDay.map((d) => `<i title="${esc(d.day)}: ${d.n}" style="height:${Math.max(3, (d.n / max) * 100)}%"${d.n ? '' : ' class="z"'}></i>`).join('');
  page(`
    <div class="page-h"><p class="muted">Raw Sports is coming soon. These players tapped <b>Notify me</b> on the Sports page; email them the day it opens. Signed-in players only, so every one has an email.</p>${r.players.length ? '<button class="btn ghost sm" data-sw-csv>Export CSV</button>' : ''}</div>
    <section class="kpis four">
      <div class="kpi"><span>Waiting</span><b>${num(r.total)}</b><span class="delta muted">players</span></div>
      <div class="kpi"><span>Joined today</span><b>${num(r.today)}</b><span class="delta muted">&nbsp;</span></div>
      <div class="kpi"><span>Last 7 days</span><b>${num(r.week)}</b><span class="delta muted">&nbsp;</span></div>
      <div class="kpi"><span>Shown on the page</span><b>${r.total >= 25 ? 'Yes' : 'Not yet'}</b><span class="delta muted">the count shows from 25 waiting</span></div>
    </section>
    <div class="card"><div class="card-h"><h2>Sign-ups per day</h2><span class="muted small">Last 30 days</span></div><div class="sw-bars">${bars}</div></div>
    <div class="card"><div class="card-h"><h2>Players waiting</h2><span class="muted small">Newest first</span></div>
      ${r.players.length ? `<table class="tbl" data-paged="25"><thead><tr><th>Player</th><th>Email</th><th>Joined the waitlist</th></tr></thead><tbody>${r.players.map((x) => `<tr><td><a href="#/players/${encodeURIComponent(x.id)}"><b>${esc(x.name)}</b></a>${x.test ? ' <span class="tag">Test</span>' : ''}</td><td>${esc(x.email)}</td><td class="nowrap muted">${dateTime(x.at)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nobody has asked to hear about Sports yet.</div>'}
    </div>`);
  document.querySelector('[data-sw-csv]')?.addEventListener('click', () => {
    const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
    download('sports-waitlist.csv', ['username,email,joined', ...r.players.map((x) => [q(x.name), q(x.email), new Date(x.at).toISOString()].join(','))].join('\n'), 'text/csv');
  });
}

// ---------------------------------------------------------------- Marketing → Email results
let emDays = 30;
async function emailResultsPage() {
  title('Email results');
  type Tpl = { template: string; name: string; sent: number; opened: number; clicked: number; deposited: number; played: number; depositsUsd: number; ngrUsd: number; openRate: number; clickRate: number };
  type Send = { id: string; at: number; playerId: string; player: string; template: string; name: string; openAt: number | null; opens: number; clickAt: number | null; clicks: number; after: { deposits: number; depositsUsd: number; rounds: number; stakeUsd: number; ngrUsd: number; games: string[]; rewards: number } | null };
  const r = await call<{ days: number; totals: { sent: number; opened: number; clicked: number; deposited: number; played: number; depositsUsd: number; ngrUsd: number; unsubs: number }; templates: Tpl[]; sends: Send[] }>('emailResults', { days: emDays });
  const t = r.totals;
  const afterText = (s: Send) => {
    if (!s.openAt) return '<span class="muted">Not opened</span>';
    const a = s.after;
    if (!a || (!a.deposits && !a.rounds && !a.rewards)) return '<span class="muted">Nothing yet</span>';
    const bits = [];
    if (a.deposits) bits.push(`<b class="pos">Deposited ${usd(a.depositsUsd * M)}</b>${a.deposits > 1 ? ` (${a.deposits}×)` : ''}`);
    if (a.rounds) bits.push(`${num(a.rounds)} round${a.rounds === 1 ? '' : 's'}${a.games.length ? ` on ${esc(a.games.join(', '))}` : ''}`);
    if (a.rewards) bits.push(`claimed ${a.rewards} reward${a.rewards === 1 ? '' : 's'}`);
    return bits.join(' · ');
  };
  page(`
    <div class="page-h"><p class="muted">What every email did: who got it, who opened and clicked, and what they did in the 7 days after opening. The button in each email is counted on its way to the site; opens come from an invisible image.</p><a class="btn ghost sm" href="#/emails">Edit emails</a></div>
    <div class="toolbar">${daysSeg(emDays, 'data-edays')}</div>
    <section class="kpis four">
      <div class="kpi"><span>Sent</span><b>${num(t.sent)}</b><span class="delta muted">${t.unsubs ? `${num(t.unsubs)} unsubscribed` : 'no unsubscribes'}</span></div>
      <div class="kpi"><span>Opened</span><b>${rate(t.opened, t.sent)}</b><span class="delta muted">${num(t.opened)} players</span></div>
      <div class="kpi"><span>Clicked</span><b>${rate(t.clicked, t.sent)}</b><span class="delta muted">${num(t.clicked)} players</span></div>
      <div class="kpi"><span>Deposited after opening</span><b>${usd(t.depositsUsd * M, true)}</b><span class="delta muted">${num(t.deposited)} player${t.deposited === 1 ? '' : 's'} · casino profit ${usd(t.ngrUsd * M, true)}</span></div>
    </section>
    <div class="card"><div class="card-h"><h2>By email</h2><span class="muted small">Last ${r.days} days, most money first</span></div>
      ${r.templates.length ? `<table class="tbl"><thead><tr><th>Email</th><th class="r">Sent</th><th class="r">Opened</th><th class="r">Clicked</th><th class="r">Deposited after</th><th class="r">Played after</th><th class="r">Deposits</th><th class="r">Casino profit</th></tr></thead><tbody>${r.templates.map((x) => `<tr><td><a href="#/emails/${esc(x.template)}"><b>${esc(x.name)}</b></a></td><td class="r num">${num(x.sent)}</td><td class="r num">${num(x.opened)} <small class="muted">${rate(x.opened, x.sent)}</small></td><td class="r num">${num(x.clicked)} <small class="muted">${rate(x.clicked, x.sent)}</small></td><td class="r num">${x.deposited ? num(x.deposited) : '<span class="muted">0</span>'}</td><td class="r num">${x.played ? num(x.played) : '<span class="muted">0</span>'}</td><td class="r num">${money0(x.depositsUsd)}</td><td class="r num">${signedUsd(x.ngrUsd)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No emails sent in this period. Results start from this update: earlier emails weren’t tracked.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Every send</h2><span class="muted small">Latest first</span></div>
      ${r.sends.length ? `<table class="tbl" data-paged="25"><thead><tr><th>Sent</th><th>Player</th><th>Email</th><th>Opened</th><th>Clicked</th><th>After opening</th></tr></thead><tbody>${r.sends.map((s) => `<tr><td class="nowrap muted">${dateTime(s.at)}</td><td><a href="#/players/${encodeURIComponent(s.playerId)}"><b>${esc(s.player)}</b></a></td><td>${esc(s.name)}</td><td class="nowrap ${s.openAt ? '' : 'muted'}">${s.openAt ? `${ago(s.openAt)}${s.opens > 1 ? ` <small class="muted">${s.opens}×</small>` : ''}` : 'No'}</td><td class="nowrap ${s.clickAt ? '' : 'muted'}">${s.clickAt ? ago(s.clickAt) : 'No'}</td><td class="small">${afterText(s)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nothing sent yet.</div>'}
    </div>
    <p class="muted small">Opens are a guide, not exact: Apple Mail loads images for privacy (which counts as an open) and some inboxes block them. Clicks are exact.</p>`);
  $('[data-page]').querySelectorAll<HTMLElement>('[data-edays]').forEach((b) => b.addEventListener('click', () => {
    emDays = Number(b.dataset.edays);
    void emailResultsPage();
  }));
}

async function emailsPage(sel?: string) {
  title('Emails');
  const r = await call<{ connected: boolean; from: string; emails: EmailRow[] }>('emailTemplates');
  const w = can('marketing:write');
  const cur = r.emails.find((e) => e.id === sel) ?? r.emails[0]!;
  const groups = [...new Set(r.emails.map((e) => e.group))];
  const status = r.connected
    ? `<div class="em-status ok">${ic('mail')}<span>Sending as <b>${esc(r.from || 'your email account')}</b>. Every notification players get in the lobby also goes out as an email.</span></div>`
    : `<div class="em-status warn">${ic('mail')}<span><b>Email isn’t connected yet</b>, so nothing goes out. In Render → Environment add <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code> and <code>MAIL_FROM</code> (a Gmail app password works), or <code>RESEND_API_KEY</code> with a verified domain.</span></div>`;
  const rowHtml = (e: EmailRow) => `<a class="em-row ${e.id === cur.id ? 'on' : ''} ${e.on ? '' : 'off'}" href="#/emails/${esc(e.id)}"><span class="em-row-t"><b>${esc(e.name)}</b>${e.edited ? '<span class="pill">Edited</span>' : ''}<small>${esc(e.when)}</small></span><span class="em-row-r">${e.sent7d ? `<span class="muted small num">${e.sent7d.toLocaleString('en-US')} this week</span>` : ''}${e.on ? '' : '<span class="pill">Off</span>'}</span></a>`;
  page(`
    <div class="page-h"><p class="muted">Every email players get, in the Raw Casino look. Pick one to see it, change the words, or send yourself a test. Codes always go; players choose rewards, supercharge, tournament and tips emails in their Settings.</p><a class="btn ghost sm" href="#/emailresults">See results</a></div>
    ${status}
    <div class="em-grid">
      <nav class="em-list card">${groups.map((g) => `<h4>${esc(g)}</h4>${r.emails.filter((e) => e.group === g).map(rowHtml).join('')}`).join('')}</nav>
      <section class="em-main">
        <div class="card em-head"><div><h2>${esc(cur.name)}</h2><p class="muted small">${esc(cur.when)}${cur.sent7d ? ` · ${cur.sent7d.toLocaleString('en-US')} sent in the last 7 days` : ''}</p></div>
          <div class="row-btns">${cur.locked ? '<span class="pill">Always sent</span>' : `<label class="em-on"><span>${cur.on ? 'On' : 'Off'}</span><span class="sw"><input type="checkbox" data-em-on ${cur.on ? 'checked' : ''} ${w ? '' : 'disabled'}><i></i></span></label>`}</div></div>
        <div class="em-work">
          <form class="card em-form" data-em-form>
            ${EM_FIELDS.filter(([k]) => k !== 'cta' || cur.hasCta).map(([k, label, hint]) => `<label class="em-f"><span>${label}<small>${esc(hint)}</small></span>${k === 'body' ? `<textarea name="${k}" rows="9" ${w ? '' : 'disabled'}>${esc(cur.override[k] ?? cur.defaults[k])}</textarea>` : `<input name="${k}" value="${esc(cur.override[k] ?? cur.defaults[k])}" ${w ? '' : 'disabled'}>`}</label>`).join('')}
            ${cur.vars.length ? `<div class="em-vars"><span class="muted small">Filled in for each player:</span>${cur.vars.map((v) => `<button type="button" class="em-var" data-em-var="${esc(v)}">{{${esc(v)}}}</button>`).join('')}</div>` : ''}
            ${w ? `<div class="em-actions"><button class="btn gold sm" type="submit">Save</button><button class="btn ghost sm" type="button" data-em-test>Send me a test</button>${cur.edited ? '<button class="btn ghost sm" type="button" data-em-reset>Use our words</button>' : ''}</div>` : ''}
          </form>
          <div class="card em-prev"><div class="em-prev-h"><div class="em-inbox"><b data-em-subj></b><span data-em-pre></span></div><div class="seg" data-em-dev><button type="button" data-d="desktop" class="${emDevice === 'desktop' ? 'on' : ''}">Desktop</button><button type="button" data-d="phone" class="${emDevice === 'phone' ? 'on' : ''}">Phone</button></div></div>
            <div class="em-frame ${emDevice}"><iframe title="Email preview" sandbox="allow-same-origin" data-em-frame></iframe></div></div>
        </div>
      </section>
    </div>`);
  const form = $<HTMLFormElement>('[data-em-form]')!;
  const frame = $<HTMLIFrameElement>('[data-em-frame]')!;
  const values = () => Object.fromEntries(EM_FIELDS.map(([k]) => [k, String((form.elements.namedItem(k) as HTMLInputElement | null)?.value ?? '')]));
  let seq = 0;
  const preview = async () => {
    const n = ++seq;
    const out = await call<{ subject: string; preheader: string; html: string; text: string }>('emailPreview', { id: cur.id, override: values(), site: location.origin }).catch((er) => ({ subject: errMsg(er), preheader: '', html: '', text: '' }));
    if (n !== seq) return;
    $('[data-em-subj]')!.textContent = out.subject;
    $('[data-em-pre]')!.textContent = out.preheader ? ` – ${out.preheader}` : '';
    frame.srcdoc = out.html;
  };
  frame.addEventListener('load', () => {
    const d = frame.contentDocument;
    if (d) frame.style.height = `${Math.max(480, d.documentElement.scrollHeight)}px`;
  });
  let t = 0;
  form.addEventListener('input', () => {
    clearTimeout(t);
    t = window.setTimeout(() => void preview(), 250);
  });
  void preview();
  let lastField: HTMLInputElement | HTMLTextAreaElement | null = form.querySelector('textarea');
  form.addEventListener('focusin', (ev) => {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) lastField = ev.target;
  });
  $$('[data-em-var]').forEach((b) => b.addEventListener('click', () => {
    if (!lastField || lastField.disabled) return;
    const v = `{{${b.dataset.emVar}}}`;
    const a = lastField.selectionStart ?? lastField.value.length, z = lastField.selectionEnd ?? a;
    lastField.value = lastField.value.slice(0, a) + v + lastField.value.slice(z);
    lastField.focus();
    lastField.setSelectionRange(a + v.length, a + v.length);
    form.dispatchEvent(new Event('input'));
  }));
  $$<HTMLButtonElement>('[data-em-dev] button').forEach((b) => b.addEventListener('click', () => {
    emDevice = b.dataset.d as 'desktop' | 'phone';
    $$('[data-em-dev] button').forEach((x) => x.classList.toggle('on', x === b));
    const box = $('.em-frame')!;
    box.classList.toggle('phone', emDevice === 'phone');
    box.classList.toggle('desktop', emDevice === 'desktop');
    void preview();
  }));
  const save = async (override: Record<string, unknown>, msg: string) => {
    await call('saveEmail', { id: cur.id, override }).then(() => toast(msg, 'ok')).catch((er) => toast(errMsg(er), 'err'));
    void emailsPage(cur.id);
  };
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    void save({ ...values(), on: cur.on }, 'Saved: new emails use these words');
  });
  $('[data-em-on]')?.addEventListener('change', (ev) => void save({ ...cur.override, on: (ev.target as HTMLInputElement).checked }, (ev.target as HTMLInputElement).checked ? `${cur.name}: on` : `${cur.name}: off, players won’t get it`));
  $('[data-em-reset]')?.addEventListener('click', async () => {
    if (!(await confirmDialog('Go back to our wording for this email?', 'Use our words'))) return;
    void save({ on: cur.on }, 'Back to our wording');
  });
  $('[data-em-test]')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    b.disabled = true;
    await call<{ to: string }>('testEmail', { id: cur.id, override: values() }).then((x) => toast(`Test sent to ${x.to}`, 'ok')).catch((er) => toast(errMsg(er), 'err'));
    b.disabled = false;
  });
}

/** Games → Launches: every new game, when it went live and how players were told (bell, check-in, email) */
type LaunchRow = { gameId: string; name: string; thumb: string | null; status: string; at: number; quiet?: boolean; toldAt?: number; emailedAt?: number; emailed?: number; emailSkipped?: number; emailNoMailer?: boolean };
async function launchesPage() {
  title('Launches');
  const v = await call<{ prefs: { notify: boolean; email: boolean }; mailer: boolean; rows: LaunchRow[]; unseen: { gameId: string; name: string }[] }>('launches');
  const w = can('marketing:write');
  const when = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const told = (r: LaunchRow) => (r.toldAt ? `<span class="pill ok">Told ${esc(ago(r.toldAt))}</span>` : r.quiet ? '<span class="muted small">Out before launches were tracked</span>' : '<span class="pill">Not yet</span>');
  const mail = (r: LaunchRow) =>
    r.emailedAt ? (r.emailNoMailer ? '<span class="muted small">Email wasn’t connected</span>' : `<b>${num(r.emailed ?? 0)}</b> <span class="muted small">sent${r.emailSkipped ? ` · ${num(r.emailSkipped)} skipped (no confirmed email or news emails off)` : ''}</span>`) : '<span class="muted small">Not sent</span>';
  const acts = (r: LaunchRow) => {
    if (!w || r.status !== 'live') return '';
    const b: string[] = [];
    if (!r.toldAt) b.push(`<button class="btn ghost sm" data-ltell="${esc(r.gameId)}">Tell players</button>`);
    if (!r.emailedAt && v.mailer) b.push(`<button class="btn ghost sm" data-lmail="${esc(r.gameId)}" data-n="${esc(r.name)}">Email players</button>`);
    return `<span class="row-btns">${b.join('')}</span>`;
  };
  const recent = v.rows.filter((r) => !r.quiet), older = v.rows.filter((r) => r.quiet);
  const table = (list: LaunchRow[]) => `<table class="tbl"><thead><tr><th>Game</th><th>Live since</th><th>Bell and check-in</th><th>Email</th><th></th></tr></thead><tbody>${list
    .map((r) => `<tr><td><span class="ln-g">${r.thumb ? `<img src="../${esc(r.thumb)}" alt="">` : ''}<b>${esc(r.name)}</b></span></td><td class="muted">${esc(when(r.at))}</td><td>${told(r)}</td><td>${mail(r)}</td><td class="r">${acts(r)}</td></tr>`)
    .join('')}</tbody></table>`;
  page(`
    <div class="page-h"><p class="muted">When a new game goes live on the site, players hear about it once: a note in their bell (with a pop-up for anyone on the site), “New game” in their welcome-back check-in, and an email to everyone who takes Tips and news emails. It happens by itself within a minute of the game going live.</p></div>
    <section class="cols2">
      <div class="card" data-lprefs>
        <div class="card-h"><h2>When a game launches</h2></div>
        <label class="ln-pref"><span><b>Tell players on the site</b><small>A bell note, a pop-up for anyone online, and “New game” in the check-in</small></span><span class="sw"><input type="checkbox" data-lp="notify" ${v.prefs.notify ? 'checked' : ''} ${w ? '' : 'disabled'}><i></i></span></label>
        <label class="ln-pref"><span><b>Email players</b><small>${v.mailer ? 'The “New game is live” email (Marketing → Emails), to players with a confirmed email who take Tips and news emails' : 'This server has no email key (a test or local preview never sends real emails). On rawcasino.io it sends'}</small></span><span class="sw"><input type="checkbox" data-lp="email" ${v.prefs.email ? 'checked' : ''} ${w ? '' : 'disabled'}><i></i></span></label>
      </div>
      <div class="card"><div class="card-h"><h2>New games</h2></div>${recent.length ? table(recent) : '<p class="muted">No launches yet. The next game that goes live shows here.</p>'}
        ${v.unseen.length ? `<p class="muted small">Just went live, picked up within a minute: ${v.unseen.map((u) => esc(u.name)).join(', ')}</p>` : ''}</div>
    </section>
    ${older.length ? `<div class="card"><div class="card-h"><h2>Earlier games</h2><span class="muted small">Out before launches were tracked. Tell players about one to announce it now</span></div>${table(older)}</div>` : ''}`);
  $$<HTMLInputElement>('[data-lp]').forEach((i) => i.addEventListener('change', async () => {
    try {
      await call('saveLaunchPrefs', { [i.dataset.lp!]: i.checked });
      toast('Saved', 'ok');
    } catch (er) {
      i.checked = !i.checked;
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-ltell]').forEach((b) => b.addEventListener('click', async () => {
    const r = v.rows.find((x) => x.gameId === b.dataset.ltell)!;
    if (!(await confirmDialog(`Tell players about ${r.name}?`, 'Tell players'))) return;
    try {
      await call('announceLaunch', { gameId: r.gameId });
      toast(`Players are being told about ${r.name}`, 'ok');
      void launchesPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-lmail]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog(`Email every player who takes news emails about ${b.dataset.n}?`, 'Send email'))) return;
    b.setAttribute('disabled', '');
    try {
      const r = await call<{ emailed: number }>('announceLaunch', { gameId: b.dataset.lmail, email: true });
      toast(`${num(r.emailed)} emails sent`, 'ok');
      void launchesPage();
    } catch (er) {
      b.removeAttribute('disabled');
      toast(errMsg(er), 'err');
    }
  }));
}
async function boostsPage() {
  title('Boosts');
  boostSegList = (await call<{ total: number; segments: SegRow[] }>('segments').catch(() => ({ total: 0, segments: [] as SegRow[] }))).segments;
  if (!games.length) games = await call<GameEntry[]>('games').catch(() => []);
  const list = await call<(Boost & { games?: string[]; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number; segmentId?: string })[]>('levelBoosts');
  const w = can('marketing:write');
  const hm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dm = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const when = (b: (typeof list)[number]) => {
    const until = b.until ? ` until ${new Date(b.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : '';
    if (b.repeat === 'daily') return `Every day ${hm(b.from)}–${hm(b.to)} from ${dm(b.from)}${until}`;
    if (b.repeat === 'weekly') return `Every ${new Date(b.from).toLocaleDateString('en-GB', { weekday: 'long' })} ${hm(b.from)}–${hm(b.to)} from ${dm(b.from)}${until}`;
    if (b.repeat === 'biweekly') return `Every other ${new Date(b.from).toLocaleDateString('en-GB', { weekday: 'long' })} ${hm(b.from)}–${hm(b.to)} from ${dm(b.from)}${until}`;
    return `${dm(b.from)}, ${hm(b.from)} – ${dm(b.to)}, ${hm(b.to)}`;
  };
  const what = (b: (typeof list)[number]) => (b.kind === 'progress' ? `VIP progress ×${b.x}${b.games?.length ? ` on ${b.games.map(gameName).join(', ')}` : ' on every game'}` : b.kind === 'rakeback' ? `Rakeback ×${b.x}` : `Level-up bonus ×${b.x}`);
  page(`
    <div class="page-h"><p class="muted">Short windows that make playing worth more. <b>VIP progress</b>: wagers count ×N towards the next VIP level (on every game, or only the games you pick), e.g. ×10 progress for an evening. <b>Rakeback</b>: bets placed during the window earn ×N rakeback, e.g. double rakeback for an hour every Saturday. They can repeat every day, every week or every two weeks. Players see a live boost in the lobby: a banner on Home and Casino, a badge by their balance, a notification, and the boosted rate in Rewards. Only one boost of each kind can be on at a time (one rakeback boost, say): a boost that overlaps another of its kind can't be saved.</p><div class="row-btns">${w ? '<button class="btn gold sm" data-lbnew>New boost</button>' : ''}</div></div>
    ${list.length ? `<div class="card"><table class="tbl"><thead><tr><th>Boost</th><th>When (your time)</th><th>For</th><th></th></tr></thead><tbody>${list.map((b) => `<tr class="${b.state === 'ended' ? 'muted' : ''}"><td><b>${esc(b.name)}</b> <span class="pill ${b.state === 'live' ? 'good' : ''}">${b.state === 'live' ? 'Live now' : b.state === 'upcoming' ? 'Upcoming' : 'Ended'}</span><div class="muted small">${esc(what(b))}</div></td><td class="small">${esc(when(b))}</td><td class="small">${b.segmentId ? esc(boostSegList.find((x) => x.id === b.segmentId)?.name ?? 'A deleted segment') : b.minTier ? `${TIER_LABELS[b.minTier]} and up` : 'Everyone'}</td><td class="r nowrap">${b.state !== 'upcoming' || b.repeat && b.repeat !== 'none' && Date.now() > b.to ? `<a class="btn ghost sm" href="#/boosts/${esc(b.id)}">Report</a> ` : ''}${w && b.state !== 'ended' ? `<button class="btn ghost sm" data-lbedit="${esc(b.id)}">Edit</button> <button class="btn ghost sm" data-lbdel="${esc(b.id)}">Delete</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="card empty-state"><h2>No boosts yet</h2><p class="muted">For example: ×10 VIP progress on every game this Friday evening, or double rakeback for one hour every Saturday.</p>${w ? '<button class="btn gold sm" data-lbnew>New boost</button>' : ''}</div>`}`);
  $$('[data-lbnew]').forEach((b) => b.addEventListener('click', () => boostDialog(null)));
  $$('[data-lbedit]').forEach((b) => b.addEventListener('click', () => boostDialog(list.find((x) => x.id === b.dataset.lbedit) ?? null)));
  $$('[data-lbdel]').forEach((b) => b.addEventListener('click', async () => {
    const x = list.find((y) => y.id === b.dataset.lbdel)!;
    if (!(await confirmDialog(`Delete “${x.name}”?`, 'Delete'))) return;
    await call('deleteLevelBoost', { id: x.id }).catch((er) => toast(errMsg(er), 'err'));
    void boostsPage();
  }));
}
function boostDialog(b: (Boost & { games?: string[]; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number; segmentId?: string }) | null) {
  const H = 3_600_000;
  const from = b?.from ?? (() => {
    const d = new Date();
    d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
    d.setHours(20, 0, 0, 0);
    return d.getTime();
  })();
  const to = b?.to ?? from + H;
  const kind0 = b?.kind ?? 'rakeback';
  const live = games.filter((g) => g.status === 'live');
  const { panel, close } = modal(`<form class="sx" data-lbf>
      <div class="lo sx-head"><span class="lo-ic">${ic('bolt')}</span><h2>${b ? 'Edit boost' : 'New boost'}</h2><p>Players see the name in the lobby while it runs.</p></div>
      <section class="sx-group sx-stack"><label>Name<input name="name" maxlength="60" value="${esc(b?.name ?? 'Saturday Rakeback Hour')}"></label></section>
      <section class="sx-group">
        <label class="sx-row"><span class="sx-t"><b>What it boosts</b></span><span class="sx-sel ms-type"><select name="kind" data-lbk><option value="rakeback" ${kind0 === 'rakeback' ? 'selected' : ''}>Rakeback</option><option value="progress" ${kind0 === 'progress' ? 'selected' : ''}>VIP progress</option>${kind0 === 'levelUp' ? '<option value="levelUp" selected>Level-up bonus</option>' : ''}</select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Boost</b><small data-lbxh>×1.1 to ×5</small></span><span class="sx-in"><input name="x" type="number" min="1.1" max="20" step="0.1" value="${b?.x ?? 2}"><i>×</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>For</b><small data-lbforn></small></span><span class="sx-sel ms-type"><select name="for">${(() => {
          const cur = b?.segmentId ? `s:${b.segmentId}` : `t:${b?.minTier ?? 0}`;
          const opt = (v: string, l: string) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
          const groups = new Map<string, SegRow[]>();
          for (const sg of boostSegList) groups.set(sg.group ?? 'Your segments', [...(groups.get(sg.group ?? 'Your segments') ?? []), sg]);
          return opt('t:0', 'Everyone')
            + `<optgroup label="VIP level">${TIER_LABELS.slice(1).map((n, i) => opt(`t:${i + 1}`, `${n} and up`)).join('')}</optgroup>`
            + [...groups].map(([g, list]) => `<optgroup label="${esc(g)}">${list.map((sg) => opt(`s:${sg.id}`, `${sg.name} (${sg.count.toLocaleString('en-US')})`)).join('')}</optgroup>`).join('');
        })()}</select></span></label>
      </section>
      <section class="sx-group sx-stack" data-lbgames><h4>Games <span class="muted small">leave all unticked for every game</span></h4><div class="gf-games">${live.map((g) => `<label class="gf-g"><input type="checkbox" name="g" value="${esc(g.id)}" ${b?.games?.includes(g.id) ? 'checked' : ''}><img src="../art/${esc(g.id)}/tile.png" alt="" data-fb="../art/${esc(g.id)}/thumb.jpg"><span>${esc(g.name)}</span></label>`).join('')}</div></section>
      <section class="sx-group sx-stack"><div class="sx-two"><label>Starts (your time)<input name="from" type="datetime-local" value="${localInput(from)}"></label><label>Ends<input name="to" type="datetime-local" value="${localInput(to)}"></label></div>
        <div class="sx-two"><label>Repeats<select name="repeat" data-lbrep><option value="none" ${!b?.repeat || b.repeat === 'none' ? 'selected' : ''}>Doesn’t repeat</option><option value="daily" ${b?.repeat === 'daily' ? 'selected' : ''}>Every day, same hours</option><option value="weekly" ${b?.repeat === 'weekly' ? 'selected' : ''}>Every week, same day and hours</option><option value="biweekly" ${b?.repeat === 'biweekly' ? 'selected' : ''}>Every two weeks, same day and hours</option></select></label><label data-lbuntil>Until (optional)<input name="until" type="date" value="${b?.until ? localInput(b.until).slice(0, 10) : ''}"></label></div>
        <span class="muted small" data-lbsum></span></section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${b ? 'Save' : 'Create boost'}</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'ms-panel');
  const f = panel.querySelector<HTMLFormElement>('[data-lbf]')!;
  const sync = () => {
    const fd = new FormData(f);
    const k = String(fd.get('kind'));
    panel.querySelector<HTMLElement>('[data-lbgames]')!.hidden = k !== 'progress';
    panel.querySelector<HTMLElement>('[data-lbxh]')!.textContent = k === 'progress' ? '×1.1 to ×20' : '×1.1 to ×5';
    const rep = String(fd.get('repeat'));
    const fv = String(fd.get('for'));
    const sg = fv.startsWith('s:') ? boostSegList.find((x) => x.id === fv.slice(2)) : null;
    panel.querySelector<HTMLElement>('[data-lbforn]')!.textContent = sg ? `${sg.count.toLocaleString('en-US')} players in this segment now` : fv === 't:0' ? 'Every player' : 'Players at this VIP level or above';
    panel.querySelector<HTMLElement>('[data-lbuntil]')!.hidden = rep === 'none';
    const s0 = new Date(String(fd.get('from'))).getTime(), e0 = new Date(String(fd.get('to'))).getTime();
    const x = Number(fd.get('x'));
    const hrs = (e0 - s0) / H;
    const what = k === 'progress' ? `wagers count ×${x} towards the next VIP level` : k === 'rakeback' ? `bets earn ×${x} rakeback` : `the level-up bonus pays ×${x}`;
    panel.querySelector<HTMLElement>('[data-lbsum]')!.textContent = Number.isFinite(hrs) && hrs > 0 ? `For ${hrs < 1 ? `${Math.round(hrs * 60)} minutes` : hrs === 1 ? "an hour" : `${Math.round(hrs * 10) / 10} hours`}${rep === 'daily' ? ' every day' : rep === 'weekly' ? ` every ${new Date(s0).toLocaleDateString('en-GB', { weekday: 'long' })}` : rep === 'biweekly' ? ` every other ${new Date(s0).toLocaleDateString('en-GB', { weekday: 'long' })}` : ''}, ${what}.` : 'Set a start, and an end after it.';
  };
  f.addEventListener('input', sync);
  f.addEventListener('change', sync);
  sync();
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const rep = String(fd.get('repeat'));
    const ud = String(fd.get('until') ?? '');
    try {
      await call('saveLevelBoost', { boost: { id: b?.id, name: fd.get('name'), kind: fd.get('kind'), x: Number(fd.get('x')), minTier: String(fd.get('for')).startsWith('t:') ? Number(String(fd.get('for')).slice(2)) : 0, segmentId: String(fd.get('for')).startsWith('s:') ? String(fd.get('for')).slice(2) : undefined, from: new Date(String(fd.get('from'))).getTime(), to: new Date(String(fd.get('to'))).getTime(), repeat: rep, until: rep !== 'none' && ud ? new Date(`${ud}T23:59:59`).getTime() : undefined, games: fd.getAll('g').map(String) } });
      close();
      toast(b ? 'Boost saved' : 'Boost created', 'ok');
      void boostsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

// ------------------------------------------------------------------ Marketing → Boosts → a boost's report
type BoostM = { rounds: number; turnoverUsd: number; ggrUsd: number; players: number; boostedPlayers: number; boostedTurnoverUsd: number; costUsd: number; extraProgressUsd: number; avgBetUsd: number; perPlayerUsd: number; deposits: number; depositUsd: number; depositors: number; sampled: boolean };
type BoostRep = {
  boost: { id: string; name: string; kind: 'rakeback' | 'progress' | 'levelUp'; x: number; minTier: number; segmentId: string | null; games: string[] };
  runs: { startsAt: number; endsAt: number }[]; run: { startsAt: number; endsAt: number } | null; live: boolean; next: { startsAt: number; endsAt: number } | null;
  cur: BoostM | null; base: (BoostM & { startsAt: number; endsAt: number }) | null;
  timeline: { at: number[]; cur: number[]; base: number[] } | null;
  topGames: { gameId: string; name: string; rounds: number; turnoverUsd: number; ggrUsd: number; players: number; beforeUsd: number }[];
  topPlayers: { playerId: string; name: string; rounds: number; turnoverUsd: number; ggrUsd: number; beforeUsd: number; inBoost: boolean }[];
  emailed: number | null; eligible: number;
};
/** what one window of a boost did, against the same time a week before: from real rounds and deposits */
async function boostReportPage(id: string, startsAt?: number) {
  const r = await call<BoostRep>('boostReport', { id, ...(startsAt ? { startsAt } : {}) });
  const b = r.boost;
  // dollars (the shared usd() takes micro-units)
  const dol = (v: number, compact = false) => usd(Math.round(v * 1_000_000), compact);
  title(`${b.name}: report`);
  const hm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dm = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const what = b.kind === 'rakeback' ? `Rakeback ×${b.x}` : b.kind === 'progress' ? `VIP progress ×${b.x}${b.games.length ? ` on ${b.games.map(gameName).join(', ')}` : ''}` : `Level-up bonus ×${b.x}`;
  const forWho = b.segmentId ? 'a segment' : b.minTier ? `${TIER_LABELS[b.minTier]} and up` : 'Everyone';
  if (!r.run || !r.cur || !r.base) {
    page(`<div class="page-h"><p class="muted">${esc(what)} · for ${esc(forWho)}</p></div><div class="card empty-state"><h2>It hasn’t run yet</h2><p class="muted">${r.next ? `The first window is ${dm(r.next.startsAt)}, ${hm(r.next.startsAt)}–${hm(r.next.endsAt)}. The report fills in as it runs.` : 'There’s no window coming up.'}</p></div>`);
    return;
  }
  const c = r.cur, z = r.base;
  const net = c.ggrUsd - z.ggrUsd - c.costUsd;
  const pills = r.runs.length > 1 ? `<div class="seg">${r.runs.slice(-8).map((w) => `<button data-brun="${w.startsAt}" class="${w.startsAt === r.run!.startsAt ? 'on' : ''}">${dm(w.startsAt)}</button>`).join('')}</div>` : '';
  page(`
    <div class="page-h"><p class="muted">${esc(what)} · for ${esc(forWho)} (${num(r.eligible)} players today) · ${dm(r.run.startsAt)}, ${hm(r.run.startsAt)}–${hm(r.run.endsAt)} ${r.live ? '<span class="pill good">Live now: figures so far</span>' : '<span class="pill">Finished</span>'}<br>Compared with the same time a week before (${dm(z.startsAt)}, ${hm(z.startsAt)}–${hm(z.endsAt)}).</p><div class="row-btns">${pills}<a class="btn ghost sm" href="#/boosts">All boosts</a></div></div>
    <div class="kpis bi-kpis">
      ${biKpi('Turnover', dol(c.turnoverUsd, true), delta(c.turnoverUsd, z.turnoverUsd), 'Real-money bets placed in the window')}
      ${biKpi('GGR', dol(c.ggrUsd, true), delta(c.ggrUsd, z.ggrUsd), 'Bets minus wins in the window')}
      ${biKpi('Players', num(c.players), delta(c.players, z.players), 'Players who placed a real-money bet in the window')}
      ${biKpi('Got the boost', num(c.boostedPlayers), `<span class="delta muted">${c.players ? pct(c.boostedPlayers / c.players) : '—'} of players</span>`, 'Players it applied to who played in the window')}
      ${biKpi('Avg bet', dol(c.avgBetUsd), delta(c.avgBetUsd, z.avgBetUsd), 'Turnover ÷ rounds')}
      ${biKpi('Per player', dol(c.perPlayerUsd, true), delta(c.perPlayerUsd, z.perPlayerUsd), 'Turnover ÷ players')}
      ${biKpi('Deposits', dol(c.depositUsd, true), delta(c.depositUsd, z.depositUsd), `${num(c.deposits)} deposits from ${num(c.depositors)} players in the window`)}
      ${b.kind === 'progress' ? biKpi('Extra VIP progress', dol(c.extraProgressUsd, true), '<span class="delta muted">wager credited on top</span>', 'What the multiplier added to VIP progress') : biKpi('Boost cost', dol(c.costUsd, true), `<span class="delta muted">${c.turnoverUsd ? pct(c.costUsd / c.turnoverUsd) : '—'} of turnover</span>`, 'The extra rakeback the boost adds (it is paid when players claim)')}
      ${biKpi('Net effect', `${net >= 0 ? '+' : '−'}${dol(Math.abs(net), true)}`, `<span class="delta ${net >= 0 ? 'good' : 'bad'}">GGR change minus the boost cost</span>`, 'GGR this window − GGR the week before − what the boost cost')}
      ${biKpi('Emailed', r.emailed == null ? '—' : num(r.emailed), `<span class="delta muted">${r.emailed == null ? 'no emails for this window' : 'when it started'}</span>`, 'Players emailed when the window started')}
    </div>
    <div class="card"><div class="card-h"><h2>Turnover through the window</h2><span class="muted small">This window against the same time a week before</span></div><div class="chart" data-btl></div></div>
    <div class="grid2">
      <div class="card"><div class="card-h"><h2>Games</h2></div>${r.topGames.length ? `<table class="tbl"><thead><tr><th>Game</th><th class="r">Turnover</th><th class="r">Week before</th><th class="r">GGR</th><th class="r">Players</th></tr></thead><tbody>${r.topGames.map((g) => `<tr><td>${esc(g.name)}</td><td class="r num"><b>${dol(g.turnoverUsd, true)}</b></td><td class="r num muted">${dol(g.beforeUsd, true)}</td><td class="r num">${dol(g.ggrUsd, true)}</td><td class="r num">${num(g.players)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No real-money play in this window yet.</p>'}</div>
      <div class="card"><div class="card-h"><h2>Players</h2></div>${r.topPlayers.length ? `<table class="tbl"><thead><tr><th>Player</th><th class="r">Turnover</th><th class="r">Week before</th><th class="r">GGR</th></tr></thead><tbody>${r.topPlayers.map((x) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.playerId)}">${esc(x.name)}</a>${x.inBoost ? '' : ' <span class="muted small">not in the boost</span>'}</td><td class="r num"><b>${dol(x.turnoverUsd, true)}</b></td><td class="r num muted">${dol(x.beforeUsd, true)}</td><td class="r num">${dol(x.ggrUsd, true)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No real-money play in this window yet.</p>'}</div>
    </div>
    <p class="muted small">From real-money rounds and completed deposits in the window (free spins, demo play and staff test accounts are left out). Who the boost applies to is checked against today’s VIP levels and segment members.${c.sampled ? ' This window had over two million rounds: the figures are from the first two million.' : ''}</p>`);
  if (r.timeline) lineChart($('[data-btl]'), r.timeline.at.map(hm), [{ name: 'This window', values: r.timeline.cur.map((v, i) => (r.timeline!.at[i]! > Date.now() ? null : Math.round(v * 100) / 100)), color: SERIES[0]! }, { name: 'Week before', values: r.timeline.base.map((v) => Math.round(v * 100) / 100), color: C.ref, dashed: true }], { fmt: (v) => dol(v, true), height: 240, name: 'Turnover' });
  $$('[data-brun]').forEach((x) => x.addEventListener('click', () => void boostReportPage(id, Number(x.dataset.brun))));
}

// ------------------------------------------------------------------ Insights → Audience
type AudTab = 'where' | 'devices' | 'games' | 'time' | 'visits';
type AudRep = {
  days: number; active: number;
  where: { located: number; countries: { country: string; players: number; depositors: number; depositUsd: number; ggrUsd: number; regions: { region: string; players: number }[] }[]; cities: { city: string; region: string; country: string; players: number; depositUsd: number }[] };
  games: { gameId: string; name: string; category: string; volatility: string; players: number; share: number; rounds: number; turnoverUsd: number; ggrUsd: number; avgBetUsd: number; returnRate: number | null; minutes: number; minutesPerPlayer: number | null }[];
  categories: { category: string; players: number; share: number; rounds: number; turnoverUsd: number; minutes: number }[];
  time: { players: number; hours: number; minutesPerPlayerDay: number | null; areas: { label: string; minutes: number; share: number }[] };
  visits: { count: number; avgMinutes: number | null; perPlayer: number | null; frequency: { label: string; players: number }[]; gapDays: number | null; exits: { label: string; visits: number }[] };
  source: { rounds: number; sampled: boolean };
};
const AUD_TABS: [AudTab, string][] = [['where', 'Where they are'], ['devices', 'Devices'], ['games', 'What they play'], ['time', 'Time on site'], ['visits', 'Comings & goings']];
const audTabs = (tab: AudTab) => `<div class="seg">${AUD_TABS.map(([k, l]) => `<button data-audtab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const audTabsBind = () => $$('[data-audtab]').forEach((b) => b.addEventListener('click', () => (location.hash = `#/audience/${b.dataset.audtab}`)));
const barRows = (rows: { label: string; value: number; sub?: string }[], fmt: (v: number) => string) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return rows.length ? `<div class="cx-bars">${rows.map((r) => `<div><span title="${esc(r.label)}">${r.label}</span><i style="width:${(r.value / max) * 100}%"></i><b>${fmt(r.value)}${r.sub ? ` <small class="muted">${r.sub}</small>` : ''}</b></div>`).join('')}</div>` : '<p class="muted cx-empty">Nothing yet in this period.</p>';
};
const mins = (m: number | null) => (m == null ? '—' : m >= 120 ? `${Math.round((m / 60) * 10) / 10} h` : `${Math.round(m * 10) / 10} min`);

async function audiencePage(tab: AudTab = 'where') {
  title('Audience');
  if (tab === 'devices') return biDevicesPage(audTabs(tab));
  if (!games.length) games = await call<GameEntry[]>('games').catch(() => []);
  const days = biDays === 0 ? 1 : biDays;
  const r = await call<AudRep>('audience', { days });
  const head = `${audTabs(tab)}<div class="page-h"><p class="muted">${
    tab === 'where' ? 'Where active players are: country, then region and town. Location comes from the network they connect through, the same way every site sees it; a VPN shows where the VPN is.'
    : tab === 'games' ? 'What players play, how much, for how long, and whether they come back to it. From every real-money round in the period.'
    : tab === 'time' ? 'Where players spend their time on the site. Counted from the lobby’s heartbeat while the page is open and in view (a tab left in the background stops counting after 3 minutes).'
    : 'How often players come back, how long visits last, and where visits end. A visit ends after 10 minutes away.'
  } ${biDays === 0 || days === 1 ? 'Today so far' : `Last ${days} days`}.</p>${biRangeBar()}</div>`;
  let body = '';
  if (tab === 'where') {
    const w = r.where;
    const top = w.countries.slice(0, 12);
    body = `<section class="kpis four">
        ${biKpi('Active players', num(r.active), '<span class="delta muted">played or visited</span>', 'In the period')}
        ${biKpi('Countries', num(w.countries.filter((c) => c.country !== '??').length), `<span class="delta muted">${w.countries[0] && w.countries[0].country !== '??' ? `most from ${esc(countryName(w.countries[0].country))}` : '—'}</span>`, 'Countries with active players')}
        ${biKpi('Towns known', num(w.located), `<span class="delta muted">${r.active ? pct(w.located / r.active) : '—'} of active players</span>`, 'Players whose town we have (from their visits since this started)')}
        ${biKpi('Top town', w.cities[0] ? esc(w.cities[0].city) : '—', `<span class="delta muted">${w.cities[0] ? `${num(w.cities[0].players)} players` : 'counting from today'}</span>`, 'The town with the most active players')}
      </section>
      <section class="cols2">
        <div class="card"><div class="card-h"><h2>Players by country</h2></div>${barRows(top.map((c) => ({ label: c.country === '??' ? 'Not known' : `${flagOf(c.country)} ${esc(countryName(c.country))}`, value: c.players, sub: c.depositUsd ? usd(Math.round(c.depositUsd * M), true) : '' })), num)}</div>
        <div class="card"><div class="card-h"><h2>Top towns and cities</h2><span class="muted small">With region</span></div>${w.cities.length ? barRows(w.cities.slice(0, 12).map((c) => ({ label: `${flagOf(c.country)} ${esc(c.city)}${c.region ? `, ${esc(c.region)}` : ''}`, value: c.players, sub: c.depositUsd ? usd(Math.round(c.depositUsd * M), true) : '' })), num) : '<p class="muted cx-empty">Towns are recorded from players’ visits from today on: they’ll fill in as players come back.</p>'}</div>
      </section>
      <div class="card"><div class="card-h"><h2>Every country</h2><span class="muted small">Regions are the biggest few inside each</span></div>
        <table class="tbl"><thead><tr><th>Country</th><th class="r">Active</th><th class="r">Depositors</th><th class="r">Deposited</th><th class="r">GGR</th><th>Regions</th></tr></thead><tbody>${w.countries.map((c) => `<tr><td>${c.country === '??' ? 'Not known' : `${flagOf(c.country)} ${esc(countryName(c.country))}`}</td><td class="r num">${num(c.players)}</td><td class="r num">${num(c.depositors)}</td><td class="r num">${usd(Math.round(c.depositUsd * M), true)}</td><td class="r num ${c.ggrUsd < 0 ? 'neg' : ''}">${usd(Math.round(c.ggrUsd * M), true)}</td><td class="small muted">${c.regions.map((g) => `${esc(g.region)} ${num(g.players)}`).join(' · ') || '—'}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No active players in this period.</td></tr>'}</tbody></table></div>`;
  } else if (tab === 'games') {
    body = `<section class="cols2 cx-wide">
        <div class="card"><div class="card-h"><h2>Kind of game</h2><span class="muted small">Share of players who played each</span></div>
          <table class="tbl"><thead><tr><th>Kind</th><th class="r">Players</th><th class="r">Share</th><th class="r">Rounds</th><th class="r">Turnover</th><th class="r">Time</th></tr></thead><tbody>${r.categories.map((c) => `<tr><td>${esc(c.category)}</td><td class="r num">${num(c.players)}</td><td class="r num">${pct(c.share)}</td><td class="r num">${num(c.rounds)}</td><td class="r num">${usd(Math.round(c.turnoverUsd * M), true)}</td><td class="r num">${mins(c.minutes)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No real-money play in this period.</td></tr>'}</tbody></table></div>
        <div class="card"><div class="card-h"><h2>Most played</h2><span class="muted small">Players per game</span></div>${barRows(r.games.slice(0, 10).map((g) => ({ label: esc(g.name), value: g.players, sub: pct(g.share) })), num)}</div>
      </section>
      <div class="card"><div class="card-h"><h2>Every game</h2><span class="muted small">Came back: played it on two or more days</span></div>
        <div class="bd-scroll"><table class="tbl bd"><thead><tr><th>Game</th><th>Kind</th><th class="r">Players</th><th class="r">Share</th><th class="r">Rounds</th><th class="r">Turnover</th><th class="r">Average bet</th><th class="r">GGR</th><th class="r">Came back</th><th class="r">Time</th><th class="r">Time each</th></tr></thead><tbody>${r.games.map((g) => `<tr><td><b>${esc(g.name)}</b><div class="muted small">${esc(g.volatility)} volatility</div></td><td class="small">${esc(g.category)}</td><td class="r num">${num(g.players)}</td><td class="r num">${pct(g.share)}</td><td class="r num">${num(g.rounds)}</td><td class="r num">${usd(Math.round(g.turnoverUsd * M), true)}</td><td class="r num">$${g.avgBetUsd.toFixed(2)}</td><td class="r num ${g.ggrUsd < 0 ? 'neg' : ''}">${usd(Math.round(g.ggrUsd * M), true)}</td><td class="r num">${bPct(g.returnRate)}</td><td class="r num">${mins(g.minutes || null)}</td><td class="r num">${mins(g.minutesPerPlayer)}</td></tr>`).join('') || '<tr><td colspan="11" class="muted">No real-money play in this period.</td></tr>'}</tbody></table></div></div>`;
  } else if (tab === 'time') {
    const t = r.time;
    body = `<section class="kpis four">
        ${biKpi('Time on site', t.hours ? `${num(t.hours)} h` : '—', `<span class="delta muted">from ${num(t.players)} players</span>`, 'Total time with the site open and in view')}
        ${biKpi('A day, each', mins(t.minutesPerPlayerDay), '<span class="delta muted">per player, on days they came</span>', 'Average minutes per player per active day')}
        ${biKpi('In games', t.areas.find((a) => a.label === 'In games') ? pct(t.areas.find((a) => a.label === 'In games')!.share) : '—', '<span class="delta muted">of all time</span>', 'Share of time spent playing')}
        ${biKpi('Visit length', mins(r.visits.avgMinutes), `<span class="delta muted">${num(r.visits.count)} visits ended</span>`, 'Average length of a visit')}
      </section>
      <section class="cols2">
        <div class="card"><div class="card-h"><h2>Where the time goes</h2></div>${barRows(t.areas.map((a) => ({ label: esc(a.label), value: a.minutes, sub: pct(a.share) })), (v) => mins(v))}</div>
        <div class="card"><div class="card-h"><h2>Time in each game</h2></div>${barRows(r.games.filter((g) => g.minutes).sort((a, z) => z.minutes - a.minutes).slice(0, 10).map((g) => ({ label: esc(g.name), value: g.minutes, sub: g.minutesPerPlayer ? `${mins(g.minutesPerPlayer)} each` : '' })), (v) => mins(v))}</div>
      </section>
      ${t.hours ? '' : '<p class="muted small">Time is counted from today on: these fill in as players use the site.</p>'}`;
  } else {
    const v = r.visits;
    body = `<section class="kpis four">
        ${biKpi('Visits each', v.perPlayer == null ? '—' : String(v.perPlayer), '<span class="delta muted">per active player</span>', 'Visits per active player in the period')}
        ${biKpi('Usually back after', v.gapDays == null ? '—' : v.gapDays <= 1 ? 'a day' : `${v.gapDays} days`, '<span class="delta muted">typical gap between active days</span>', 'The median gap between the days a player is active')}
        ${biKpi('Visit length', mins(v.avgMinutes), `<span class="delta muted">${num(v.count)} visits</span>`, 'Average length of a visit')}
        ${biKpi('Came back 4+ days', r.active ? pct(v.frequency.slice(2).reduce((a, x) => a + x.players, 0) / Math.max(1, v.frequency.reduce((a, x) => a + x.players, 0))) : '—', '<span class="delta muted">of active players</span>', 'Active on 4 or more days in the period')}
      </section>
      <section class="cols2">
        <div class="card"><div class="card-h"><h2>How often they come back</h2><span class="muted small">Days active in the period</span></div>${barRows(v.frequency.map((f) => ({ label: f.label, value: f.players })), num)}</div>
        <div class="card"><div class="card-h"><h2>Where visits end</h2><span class="muted small">The page or game they were on when they left</span></div>${v.exits.length ? barRows(v.exits.map((e) => ({ label: esc(e.label), value: e.visits })), num) : '<p class="muted cx-empty">Counted from today on: visits are recorded when they end.</p>'}</div>
      </section>
      <p class="muted small">For who is slipping away and what they’re worth, see <a class="lnk" href="#/churn">Churn &amp; win-back</a>; for week-by-week return rates, <a class="lnk" href="#/retention">Retention</a>.</p>`;
  }
  page(`${head}${body}${r.source.sampled ? '<p class="muted small">This period has more rounds than one read takes: play figures cover the most recent million.</p>' : ''}`);
  audTabsBind();
  biBindRange(() => void audiencePage(tab));
}

// ------------------------------------------------------------------ Insights → Breakdown
type BdRow = { key: string; players: number; newPlayers: number; playing: number; depositors: number; firstDeposits: number; conversion: number | null; deposits: number; depositUsd: number; avgDepositUsd: number | null; depositsPerDepositor: number | null; depositPerDepositorUsd: number | null; withdrawUsd: number; netDepositUsd: number; rounds: number; turnoverUsd: number; avgBetUsd: number | null; medianBetUsd: number | null; maxBetUsd: number | null; roundsPerPlayer: number | null; turnoverPerPlayerUsd: number | null; gamesPerPlayer: number | null; topGame: string | null; ggrUsd: number; holdPct: number | null; ggrPerPlayerUsd: number | null; ggrPerDepositorUsd: number | null; mood: number | null; moodMessages: number; nps: number | null; npsAnswers: number };
type BdRep = { days: number; by: string; from: number; to: number; rows: BdRow[]; total: BdRow; source: { rounds: number; payments: number; sampled: boolean; chatMessages: number; surveyAnswers: number } };
let bdBy = 'vip';
let bdView = 'money';
const BD_BY: [string, string][] = [['vip', 'VIP level'], ['device', 'Device'], ['country', 'Country'], ['source', 'Came from'], ['stage', 'Stage']];
const $2 = (v: number | null) => (v == null ? '—' : `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const $0 = (v: number | null) => (v == null ? '—' : usd(Math.round(v * M), true));
/** each view: its columns (label, value, the number behind the bar if it gets one, what it means) */
const BD_COLS: Record<string, { label: string; cols: [string, (r: BdRow) => string, ((r: BdRow) => number) | null, string][] }> = {
  money: { label: 'Players & deposits', cols: [
    ['Active', (r) => num(r.players), (r) => r.players, 'Played or visited in the period'],
    ['New', (r) => num(r.newPlayers), null, 'Signed up in the period'],
    ['Depositors', (r) => num(r.depositors), null, 'Made a deposit in the period'],
    ['Converted', (r) => bPct(r.conversion), null, 'Depositors ÷ active players'],
    ['First deposits', (r) => num(r.firstDeposits), null, 'Made their first ever deposit in the period'],
    ['Deposits', (r) => num(r.deposits), null, 'Completed deposits'],
    ['Deposited', (r) => $0(r.depositUsd), (r) => r.depositUsd, 'Total completed deposits'],
    ['Average deposit', (r) => $2(r.avgDepositUsd), null, 'Deposited ÷ number of deposits'],
    ['Per depositor', (r) => (r.depositsPerDepositor == null ? '—' : `${r.depositsPerDepositor} · ${$0(r.depositPerDepositorUsd)}`), null, 'Deposits each, and dollars each'],
    ['Withdrawn', (r) => $0(r.withdrawUsd), null, 'Completed withdrawals'],
    ['Net deposits', (r) => $0(r.netDepositUsd), null, 'Deposited − withdrawn'],
  ] },
  play: { label: 'Play', cols: [
    ['Playing', (r) => num(r.playing), null, 'Played a real-money round in the period'],
    ['Rounds', (r) => num(r.rounds), (r) => r.rounds, 'Real-money rounds'],
    ['Turnover', (r) => $0(r.turnoverUsd), null, 'Total staked'],
    ['Average bet', (r) => $2(r.avgBetUsd), (r) => r.avgBetUsd ?? 0, 'Turnover ÷ rounds'],
    ['Typical bet', (r) => $2(r.medianBetUsd), null, 'The median bet: half are smaller, half bigger (not pulled up by a few big bets)'],
    ['Biggest bet', (r) => $2(r.maxBetUsd), null, 'The largest single bet'],
    ['Rounds each', (r) => (r.roundsPerPlayer == null ? '—' : num(r.roundsPerPlayer)), null, 'Rounds per player who played'],
    ['Turnover each', (r) => $0(r.turnoverPerPlayerUsd), null, 'Turnover per player who played'],
    ['Games each', (r) => (r.gamesPerPlayer == null ? '—' : String(r.gamesPerPlayer)), null, 'Different games per player who played'],
    ['Most played', (r) => (r.topGame ? esc(gameName(r.topGame)) : '—'), null, 'The game with the most rounds'],
  ] },
  revenue: { label: 'Revenue', cols: [
    ['Turnover', (r) => $0(r.turnoverUsd), null, 'Total staked'],
    ['GGR', (r) => `<span class="${r.ggrUsd < 0 ? 'neg' : ''}">${$0(r.ggrUsd)}</span>`, (r) => Math.max(0, r.ggrUsd), 'Staked − won (before bonuses)'],
    ['Hold', (r) => bPct(r.holdPct), null, 'GGR ÷ turnover'],
    ['GGR per player', (r) => $2(r.ggrPerPlayerUsd), null, 'GGR ÷ active players (ARPU)'],
    ['GGR per depositor', (r) => $2(r.ggrPerDepositorUsd), null, 'GGR ÷ depositors (ARPPU)'],
    ['Net deposits', (r) => $0(r.netDepositUsd), null, 'Deposited − withdrawn'],
  ] },
  cx: { label: 'Happiness', cols: [
    ['Active', (r) => num(r.players), null, 'Played or visited in the period'],
    ['Chat mood', (r) => (r.mood == null ? '—' : `<span class="cx-score ${moodCls(r.mood)}">${r.mood}</span>`), (r) => r.mood ?? 0, '0 angry · 50 neutral · 100 delighted'],
    ['Messages', (r) => num(r.moodMessages), null, 'Chat messages sent'],
    ['NPS', (r) => (r.nps == null ? '—' : `<span class="cx-score ${npsCls(r.nps)}">${r.nps > 0 ? '+' : ''}${r.nps}</span>`), null, '−100 to +100, from survey answers'],
    ['NPS answers', (r) => num(r.npsAnswers), null, 'Players who answered an NPS question'],
  ] },
};
async function breakdownPage() {
  title('Breakdown');
  if (!games.length) games = await call<GameEntry[]>('games').catch(() => []);
  const days = biDays === 0 ? 1 : biDays;
  const r = await call<BdRep>('breakdown', { days, by: bdBy });
  const view = BD_COLS[bdView]!;
  const label = (k: string) => (bdBy === 'vip' ? lvName(Number(k)) : bdBy === 'stage' ? STAGES[k as Stage]?.label ?? k : bdBy === 'country' ? (k === '??' ? 'Not known' : `${flagOf(k)} ${esc(countryName(k))}`) : esc(k));
  const barCol = view.cols.findIndex((c) => c[2]);
  const max = barCol >= 0 ? Math.max(1, ...r.rows.map((x) => view.cols[barCol]![2]!(x))) : 1;
  page(`
    <div class="page-h"><p class="muted">Every number split the way you choose, ${biDays === 0 || days === 1 ? 'today so far' : `over the last ${days} days`}. Worked out from the records themselves, not estimates: each real-money round and each completed deposit and withdrawal. Test accounts are left out.</p><div class="row-btns">${biRangeBar()}<button class="btn ghost sm" data-bdcsv>${ic('download')}Download CSV</button></div></div>
    <div class="bd-bar"><div class="seg">${BD_BY.map(([k, l]) => `<button data-bdby="${k}" class="${bdBy === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="seg">${Object.entries(BD_COLS).map(([k, v]) => `<button data-bdv="${k}" class="${bdView === k ? 'on' : ''}">${v.label}</button>`).join('')}</div></div>
    <div class="card bd-card">${r.rows.length ? `<div class="bd-scroll"><table class="tbl bd"><thead><tr><th>${esc(BD_BY.find((x) => x[0] === bdBy)![1])}</th>${view.cols.map((c) => `<th class="r" title="${esc(c[3])}">${c[0]}</th>`).join('')}</tr></thead><tbody>
      ${r.rows.map((x) => `<tr><td><b>${label(x.key)}</b></td>${view.cols.map((c, i) => `<td class="r num">${i === barCol ? `<span class="bd-bar-c"><i style="width:${(c[2]!(x) / max) * 100}%"></i></span>` : ''}${c[1](x)}</td>`).join('')}</tr>`).join('')}
      </tbody><tfoot><tr><td><b>All players</b></td>${view.cols.map((c) => `<td class="r num"><b>${c[1](r.total)}</b></td>`).join('')}</tr></tfoot></table></div>` : '<p class="muted cx-empty">No active players in this period yet.</p>'}</div>
    <div class="bd-src"><b>Where these numbers come from</b><span>${num(r.source.rounds)} real-money rounds · ${num(r.source.payments)} completed payments · ${num(r.source.chatMessages)} chat messages · ${num(r.source.surveyAnswers)} survey answers, between ${dateTime(r.from)} and ${dateTime(r.to)}.${r.source.sampled ? ' <b class="warn">This period has more rounds than one read takes, so play figures cover the most recent million rounds.</b>' : ''} Each figure is added up from these records each time you open the page (refreshed every minute), so it always matches the ledger.</span></div>`);
  $$('[data-bdby]').forEach((b) => b.addEventListener('click', () => ((bdBy = b.dataset.bdby!), void breakdownPage())));
  $$('[data-bdv]').forEach((b) => b.addEventListener('click', () => ((bdView = b.dataset.bdv!), void breakdownPage())));
  $('[data-bdcsv]')?.addEventListener('click', () => {
    const cols = Object.keys(r.total).filter((k) => k !== 'key') as (keyof BdRow)[];
    const lines = [[BD_BY.find((x) => x[0] === bdBy)![1], ...cols].join(','), ...[...r.rows, r.total].map((x) => [x.key === 'Total' ? 'All players' : bdBy === 'vip' ? lvName(Number(x.key)) : x.key, ...cols.map((c) => (x[c] == null ? '' : String(x[c])))].map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(','))];
    download(`breakdown-${bdBy}-${days}d.csv`, lines.join('\n'), 'text/csv');
  });
  biBindRange(() => void breakdownPage());
}

// ------------------------------------------------------------------ Insights → Player experience
type CxRep = {
  days: number; happiness: number | null; nps: number | null; npsN: number; npsSplit: { promoters: number; passives: number; detractors: number };
  csat: number | null; csatN: number; responses: number; basis: { answers: number; messages: number; enough: boolean }; npsMoe: number | null;
  drivers: { key: string; label: string; n: number; avg: number | null; satisfied: number | null; promoters: number | null; detractors: number | null; gap: number | null }[];
  chat: { messages: number; players: number; avg: number | null; pos: number; neu: number; neg: number };
  series: { day: string; mood: number | null; messages: number; negative: number; nps: number | null }[];
  topics: { key: string; label: string; mentions: number; avg: number | null; negShare: number }[];
  recentNegative: CxMsg[]; recentPositive: CxMsg[];
  unhappy: { playerId: string; name: string; avg: number; messages: number; lastAt: number; vipLevel: number; depositsUsd: number }[];
  byVip: { level: number; players: number; chat: number | null; chatN: number; nps: number | null; npsN: number; csat: number | null }[];
  behaviour: { active: number; sessions: number; roundsPerPlayer: number; roundsPerSession: number; gamesTried: number; multiGame: number | null; avgBetUsd: number; avgDepositUsd: number; deposits: number; playedShare: number | null; depositedShare: number | null; freeShare: number; favourites: { gameId: string; players: number }[]; heat: number[][] };
  liveSurveys: number;
};
type CxMsg = { at: number; playerId: string; name: string; text: string; score: number; topics: string[] };
type SvQ = { id: string; type: 'nps' | 'rating' | 'choice' | 'multi' | 'text'; text: string; choices?: string[]; required: boolean; topic?: string; showIf?: { q: string; is: string } };
const qid = () => `q_${Math.random().toString(36).slice(2, 9)}`;
const SV_TOPICS: [string, string][] = [['', 'General'], ['games', 'Games'], ['payments', 'Deposits & withdrawals'], ['bonuses', 'Bonuses & rewards'], ['support', 'Support'], ['site', 'Site speed & working'], ['trust', 'Trust & fairness']];
type SvRow = { id: string; title: string; intro?: string; questions: SvQ[]; segmentId?: string; rewardUsd?: number; rewardSpins?: { gameId: string; count: number; betUsd: number; days: number }; status: 'draft' | 'live' | 'closed'; createdAt: number; by: string; sentAt?: number; closedAt?: number; target: number; segmentName: string; answers: number };

/** a 0-100 score in words, so the number means something at a glance */
const moodWord = (v: number | null) => (v == null ? 'No data yet' : v >= 75 ? 'Very happy' : v >= 60 ? 'Happy' : v >= 45 ? 'Mixed' : v >= 30 ? 'Unhappy' : 'Very unhappy');
const moodCls = (v: number | null) => (v == null ? '' : v >= 60 ? 'good' : v >= 45 ? 'mid' : 'bad');
/** chat mood (-1 to 1) as a 0-100 score */
const mood100 = (v: number | null) => (v == null ? null : Math.round((v + 1) * 50));
const npsCls = (v: number | null) => (v == null ? '' : v >= 30 ? 'good' : v >= 0 ? 'mid' : 'bad');
const dot = (score: number) => `<i class="cx-dot ${score >= 0.15 ? 'good' : score <= -0.15 ? 'bad' : ''}"></i>`;
const SV_TYPES: Record<SvQ['type'], string> = { nps: 'Would they recommend us (0–10)', rating: 'Rating (1–5 stars)', choice: 'One choice', multi: 'Several choices', text: 'Written answer' };

function cxTabClick(e: MouseEvent) {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cxtab]');
  if (!b) return;
  location.hash = `#/cx${b.dataset.cxtab === 'overview' ? '' : '/' + b.dataset.cxtab}`;
}
async function cxPage(tab: 'overview' | 'mood' | 'surveys' = 'overview') {
  title('Player experience');
  const days = biDays === 0 ? 1 : biDays;
  const tabs = (live: number) => `<div class="seg cx-tabs">${([['overview', 'Overview'], ['mood', 'Chat mood'], ['surveys', `Surveys${live ? ` · ${live} live` : ''}`]] as const).map(([k, l]) => `<button data-cxtab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  document.addEventListener('click', cxTabClick);
  if (tab === 'surveys') return surveysTab(tabs);
  const [r, bi] = await Promise.all([call<CxRep>('cxReport', { days }), tab === 'overview' ? call<BiReport>('biReport', { days, live: biDays === 0 }) : Promise.resolve(null)]);
  const head = `<div class="page-h"><p class="muted">${tab === 'mood' ? 'What players say in chat and how they feel saying it. Every message gets a mood from −1 (angry) to +1 (delighted) as it’s sent, and a topic when it’s about payments, games, bonuses, support or the site working.' : 'Are players happy, and what do they do? Happiness combines survey scores (NPS and satisfaction) with the mood of what players say in chat. Surveys you send update it as answers come in.'}</p>${biRangeBar()}</div>${tabs(r.liveSurveys)}`;
  if (tab === 'mood') {
    const m = r.chat;
    const tot = Math.max(1, m.messages);
    page(`${head}
      <section class="kpis five">
        ${biKpi('Chat mood', m.avg == null ? '—' : `${mood100(m.avg)}`, `<span class="delta ${moodCls(mood100(m.avg))}">${moodWord(mood100(m.avg))}</span>`, '0 is angry, 50 neutral, 100 delighted')}
        ${biKpi('Messages', num(m.messages), `<span class="delta muted">from ${num(m.players)} players</span>`, 'Chat messages sent in the period')}
        ${biKpi('Positive', m.messages ? pct(m.pos / tot) : '—', `<span class="delta muted">${num(m.pos)} messages</span>`, 'Messages that read happy')}
        ${biKpi('Neutral', m.messages ? pct(m.neu / tot) : '—', `<span class="delta muted">${num(m.neu)} messages</span>`, 'Small talk, questions, greetings')}
        ${biKpi('Negative', m.messages ? pct(m.neg / tot) : '—', `<span class="delta ${m.neg / tot > 0.2 ? 'bad' : 'muted'}">${num(m.neg)} messages</span>`, 'Messages that read unhappy or angry')}
      </section>
      ${m.messages ? `<div class="cx-split"><i class="good" style="width:${(m.pos / tot) * 100}%"></i><i style="width:${(m.neu / tot) * 100}%"></i><i class="bad" style="width:${(m.neg / tot) * 100}%"></i></div>` : ''}
      <section class="cols2">
        <div class="card"><div class="card-h"><h2>Mood by day</h2><span class="muted small">0 angry · 50 neutral · 100 delighted</span></div><div class="chart" data-cx-mood></div></div>
        <div class="card"><div class="card-h"><h2>What they talk about</h2><span class="muted small">A message can be about more than one thing</span></div>
          ${r.topics.some((t) => t.mentions) ? `<table class="tbl"><thead><tr><th>Topic</th><th class="r">Mentions</th><th class="r">Mood</th><th>Negative</th></tr></thead><tbody>${r.topics.map((t) => `<tr><td>${esc(t.label)}</td><td class="r num">${num(t.mentions)}</td><td class="r num"><span class="cx-score ${moodCls(mood100(t.avg))}">${t.avg == null ? '—' : mood100(t.avg)}</span></td><td><span class="cx-neg"><i style="width:${t.negShare * 100}%"></i></span> <span class="muted small">${t.mentions ? pct(t.negShare) : '—'}</span></td></tr>`).join('')}</tbody></table>` : '<p class="muted cx-empty">No messages about these yet.</p>'}
        </div>
      </section>
      <div class="card"><div class="card-h"><h2>Unhappy players</h2><span class="muted small">Three messages or more, mostly negative. Worth a message or a gift.</span></div>
        ${r.unhappy.length ? `<table class="tbl"><thead><tr><th>Player</th><th class="r">Mood</th><th class="r">Messages</th><th>VIP</th><th class="r">Deposited</th><th class="r">Last said</th><th></th></tr></thead><tbody>${r.unhappy.map((u) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(u.playerId)}">${esc(u.name)}</a></td><td class="r num"><span class="cx-score bad">${mood100(u.avg)}</span></td><td class="r num">${num(u.messages)}</td><td>${esc(lvName(u.vipLevel))}</td><td class="r num">${usd(u.depositsUsd, true)}</td><td class="r muted small">${ago(u.lastAt)}</td><td class="r">${can('players:write') ? `<button class="btn ghost sm" data-cxgift="${esc(u.playerId)}" data-n="${esc(u.name)}">Gift</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted cx-empty">No one is consistently unhappy in chat right now.</p>'}
      </div>
      <section class="cols2">
        <div class="card"><div class="card-h"><h2>Latest unhappy messages</h2></div>${cxMsgs(r.recentNegative, 'No unhappy messages in this period.')}</div>
        <div class="card"><div class="card-h"><h2>Latest happy messages</h2></div>${cxMsgs(r.recentPositive, 'No happy messages in this period yet.')}</div>
      </section>`);
    lineChart($('[data-cx-mood]'), r.series.map((x) => shortDay(x.day)), [{ name: 'Mood', values: r.series.map((x) => mood100(x.mood)), color: SERIES[1]! }], { fmt: (v) => num(v), height: 220, name: 'Mood' });
    $$('[data-cxgift]').forEach((b) => b.addEventListener('click', () => void giftDialog(b.dataset.cxgift!, b.dataset.n ?? '', () => void cxPage('mood'))));
    biBindRange(() => void cxPage('mood'));
    return;
  }
  // overview: happiness, the scores behind it, by VIP level, and how players play
  const b = r.behaviour;
  const hmax = Math.max(1, ...b.heat.flat());
  const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const favMax = Math.max(1, ...b.favourites.map((f) => f.players));
  const ns = r.npsSplit, nn = Math.max(1, r.npsN);
  page(`${head}
    <section class="cx-top">
      <div class="card cx-happy"><span class="cx-lbl">Happiness</span><div class="cx-ring ${r.basis.enough ? moodCls(r.happiness) : 'mid'}" style="--v:${r.happiness ?? 0}"><b>${r.happiness ?? '—'}</b><small>of 100</small></div><span class="cx-word ${r.basis.enough ? moodCls(r.happiness) : ''}">${r.happiness != null && !r.basis.enough ? 'Early read' : moodWord(r.happiness)}</span><p class="muted small">${r.happiness == null ? 'Send a survey or open chat to start measuring.' : `From ${num(r.basis.answers)} survey answer${r.basis.answers === 1 ? '' : 's'} and ${num(r.basis.messages)} chat message${r.basis.messages === 1 ? '' : 's'}.${r.basis.enough ? '' : ' Too few to be reliable yet: aim for 30+ answers.'}`}</p></div>
      <div class="cx-scores">
        ${biKpi('NPS', r.nps == null ? '—' : `${r.nps > 0 ? '+' : ''}${r.nps}${r.npsMoe != null && r.npsN >= 10 ? `<small class="cx-moe">±${r.npsMoe}</small>` : ''}`, r.npsN ? `<span class="cx-np"><i class="good" style="width:${(ns.promoters / nn) * 100}%"></i><i style="width:${(ns.passives / nn) * 100}%"></i><i class="bad" style="width:${(ns.detractors / nn) * 100}%"></i></span><span class="delta muted">${num(ns.promoters)} would recommend · ${num(ns.detractors)} wouldn’t · ${num(r.npsN)} answer${r.npsN === 1 ? '' : 's'}${r.npsN < 30 ? ' (early read)' : ''}</span>` : '<span class="delta muted">Add an NPS question to a survey</span>', 'Net Promoter Score, −100 to +100: the share who’d recommend you (9–10) minus those who wouldn’t (0–6). Above +30 is good.')}
        ${biKpi('Satisfied', r.csat == null ? '—' : pct(r.csat), `<span class="delta muted">${r.csatN ? `rated 4 or 5 of ${num(r.csatN)} ratings` : 'Add a rating question to a survey'}</span>`, 'CSAT: the share of 1–5 ratings that are 4 or 5')}
        ${biKpi('Chat mood', r.chat.avg == null ? '—' : `${mood100(r.chat.avg)}`, `<span class="delta ${moodCls(mood100(r.chat.avg))}">${r.chat.messages ? `${moodWord(mood100(r.chat.avg))} · ${num(r.chat.messages)} messages` : 'No chat yet'}</span>`, 'The mood of what players say in chat, 0 to 100')}
        ${biKpi('Survey answers', num(r.responses), `<span class="delta muted">${r.liveSurveys ? `${r.liveSurveys} survey${r.liveSurveys === 1 ? '' : 's'} live` : '<a class="lnk" href="#/cx/surveys">Send a survey →</a>'}</span>`, 'Surveys finished in the period')}
      </div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Happiness by day</h2><span class="muted small">Chat mood and NPS, both on 0–100</span></div><div class="chart" data-cx-day></div></div>
      <div class="card"><div class="card-h"><h2>By VIP level</h2><span class="muted small">Are your best players your happiest?</span></div>
        <table class="tbl"><thead><tr><th>Level</th><th class="r">Active</th><th class="r">Chat mood</th><th class="r">NPS</th><th class="r">Satisfied</th></tr></thead><tbody>${r.byVip.map((v) => `<tr><td>${esc(lvName(v.level))}</td><td class="r num">${num(v.players)}</td><td class="r num">${v.chat == null ? '—' : `<span class="cx-score ${moodCls(mood100(v.chat))}">${mood100(v.chat)}</span>`}</td><td class="r num">${v.nps == null ? '—' : `<span class="cx-score ${npsCls(v.nps)}">${v.nps > 0 ? '+' : ''}${v.nps}</span>`}</td><td class="r num">${v.csat == null ? '—' : pct(v.csat)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No active players in this period.</td></tr>'}</tbody></table></div>
    </section>
    <div class="card"><div class="card-h"><h2>What drives the score</h2><span class="muted small">Ratings (1–5) for each part of the casino, and how players who’d recommend you rate it against those who wouldn’t</span></div>
      ${r.drivers.length ? (() => {
        const fix = r.drivers.filter((d) => d.gap != null).sort((a, z) => (z.gap ?? 0) - (a.gap ?? 0))[0] ?? r.drivers[0]!;
        return `<p class="cx-fix">Fix first: <b>${esc(fix.label)}</b>. ${fix.gap != null ? `Players who wouldn’t recommend you rate it ${fix.detractors}/5, against ${fix.promoters}/5 from those who would: the biggest gap, so it moves the score most.` : `It has the lowest rating, ${fix.avg}/5.`}</p>
        <table class="tbl"><thead><tr><th>Area</th><th class="r">Rating</th><th class="r">Satisfied</th><th class="r">Would recommend (9–10)</th><th class="r">Wouldn’t (0–6)</th><th class="r">Gap</th><th class="r">Ratings</th></tr></thead><tbody>${r.drivers.map((d) => `<tr><td>${esc(d.label)}</td><td class="r num"><span class="cx-stars"><i style="width:${((d.avg ?? 0) / 5) * 100}%"></i></span> <b>${d.avg ?? '—'}</b></td><td class="r num">${bPct(d.satisfied)}</td><td class="r num">${d.promoters ?? '—'}</td><td class="r num">${d.detractors ?? '—'}</td><td class="r num">${d.gap == null ? '—' : `<b class="${d.gap >= 1 ? 'cx-score bad' : ''}">${d.gap.toFixed(1)}</b>`}</td><td class="r num muted">${num(d.n)}</td></tr>`).join('')}</tbody></table>`;
      })() : '<p class="muted cx-empty">Send the <b>Experience check</b> survey (or tag rating questions with an area) to see which parts of the casino make players recommend you, and which hold the score back.</p>'}
    </div>
    <h3 class="cx-h">How they play</h3>
    <section class="kpis four">
      ${biKpi('Visits per player', b.sessions ? String(b.sessions) : '—', `<span class="delta muted">${num(b.active)} active players</span>`, 'Sign-ins per active player, all time')}
      ${biKpi('Rounds per visit', b.roundsPerSession ? num(b.roundsPerSession) : '—', '<span class="delta muted">real money</span>', 'Real-money rounds per sign-in')}
      ${biKpi('Rounds per player', b.roundsPerPlayer ? num(b.roundsPerPlayer) : '—', '<span class="delta muted">players who played</span>', 'Real-money rounds per player who played in the period')}
      ${biKpi('Games tried', b.gamesTried ? String(b.gamesTried) : '—', `<span class="delta muted">${b.multiGame == null ? '—' : pct(b.multiGame)} play 2 or more</span>`, 'Different games each player played in the period')}
      ${biKpi('Average bet', b.avgBetUsd ? `$${b.avgBetUsd.toFixed(2)}` : '—', '<span class="delta muted"><a class="lnk" href="#/breakdown">By VIP level →</a></span>', 'Turnover ÷ real-money rounds')}
      ${biKpi('Average deposit', b.avgDepositUsd ? `$${b.avgDepositUsd.toFixed(2)}` : '—', `<span class="delta muted">${num(b.deposits)} deposits</span>`, 'Completed deposits in the period ÷ how many there were')}
      ${biKpi('Have played', bPct(b.playedShare), '<span class="delta muted">of active players</span>', 'Active players who played a real-money round in the period')}
      ${biKpi('Have deposited', bPct(b.depositedShare), '<span class="delta muted">of active players, ever</span>', 'Active players who have ever made a deposit')}
    </section>
    <section class="cols2 cx-wide">
      <div class="card"><div class="card-h"><h2>When they play</h2><span class="muted small">Real-money rounds by day and hour (UTC)</span></div>
        <div class="cx-heat"><span></span>${Array.from({ length: 24 }, (_, h) => `<span class="cx-hh">${h % 3 === 0 ? String(h).padStart(2, '0') : ''}</span>`).join('')}${b.heat.map((row, d) => `<span class="cx-hd">${DOW[d]}</span>${row.map((v, h) => `<i title="${DOW[d]} ${String(h).padStart(2, '0')}:00 · ${num(v)} rounds" style="--a:${v ? 0.08 + (v / hmax) * 0.92 : 0}"></i>`).join('')}`).join('')}</div>
      </div>
      <div class="card"><div class="card-h"><h2>Favourite games</h2><span class="muted small">The game each player plays most</span></div>
        ${b.favourites.length ? `<div class="cx-bars">${b.favourites.map((f) => `<div><span>${esc(gameName(f.gameId))}</span><i style="width:${(f.players / favMax) * 100}%"></i><b>${num(f.players)}</b></div>`).join('')}</div>` : '<p class="muted cx-empty">No real-money play yet.</p>'}
      </div>
    </section>
    ${bi ? `<section class="cols2">
      <div class="card"><div class="card-h"><h2>Where they came from</h2></div>${biTable(bi.splits.source, 'Source', esc)}</div>
      <div class="card"><div class="card-h"><h2>VIP levels</h2><span class="muted small">Where the value sits</span></div>${biTable(bi.splits.vip, 'Level', (lv) => lvName(Number(lv)))}</div>
    </section>` : ''}`);
  if (!games.length) games = await call<GameEntry[]>('games').catch(() => []);
  lineChart($('[data-cx-day]'), r.series.map((x) => shortDay(x.day)), [{ name: 'Chat mood', values: r.series.map((x) => mood100(x.mood)), color: SERIES[1]! }, { name: 'NPS (0–100)', values: r.series.map((x) => (x.nps == null ? null : Math.round((x.nps + 100) / 2))), color: SERIES[2]! }], { fmt: (v) => num(v), height: 220, name: 'Happiness' });
  biBindRange(() => void cxPage('overview'));
}
function cxMsgs(list: CxMsg[], empty: string) {
  return list.length ? `<div class="cx-msgs">${list.map((m) => `<div class="cx-msg">${dot(m.score)}<div><p>${esc(m.text)}</p><span class="muted small"><a class="lnk" href="#/players/${encodeURIComponent(m.playerId)}">${esc(m.name)}</a> · ${ago(m.at)}${m.topics.length ? ` · ${m.topics.join(', ')}` : ''}</span></div></div>`).join('')}</div>` : `<p class="muted cx-empty">${empty}</p>`;
}

async function surveysTab(tabs: (live: number) => string) {
  if (!games.length) games = await call<GameEntry[]>('games').catch(() => []);
  const r = await call<{ total: number; surveys: SvRow[] }>('surveys');
  const w = can('marketing:write');
  const live = r.surveys.filter((x) => x.status === 'live').length;
  const st = (x: SvRow) => `<span class="pill ${x.status === 'live' ? 'good' : ''}">${x.status === 'live' ? 'Live' : x.status === 'draft' ? 'Draft' : 'Closed'}</span>`;
  page(`<div class="page-h"><p class="muted">Ask players what they think. A live survey shows in the lobby to the players in its segment, one question at a time, until they answer it. “Not now” brings it back three days later. Answers update the happiness scores as they arrive.</p>${w ? '<button class="btn gold sm" data-sv-new>New survey</button>' : ''}</div>${tabs(live)}
    ${r.surveys.length ? `<div class="card"><table class="tbl"><thead><tr><th>Survey</th><th>Who</th><th class="r">Questions</th><th class="r">Answers</th><th class="r">Answered</th><th></th></tr></thead><tbody>${r.surveys
      .map((x) => `<tr><td><b>${esc(x.title)}</b> ${st(x)}<div class="muted small">${x.sentAt ? `Sent ${dateTime(x.sentAt)}` : `Made ${ago(x.createdAt)} by ${esc(x.by)}`}${x.rewardUsd ? ` · $${x.rewardUsd} thank-you` : ''}${x.rewardSpins ? ` · ${x.rewardSpins.count} free spins thank-you` : ''}</div></td><td class="small">${esc(x.segmentName)}<div class="muted small">${num(x.target)} players</div></td><td class="r num">${x.questions.length}</td><td class="r num"><b>${num(x.answers)}</b></td><td class="r num">${x.target && x.status !== 'draft' ? pct(Math.min(1, x.answers / x.target)) : '—'}</td>
        <td class="r nowrap">${w ? (x.status === 'draft' ? `<button class="btn gold sm" data-sv-send="${esc(x.id)}">Send</button> <button class="btn ghost sm" data-sv-edit="${esc(x.id)}">Edit</button> <button class="btn ghost sm" data-sv-del="${esc(x.id)}">Delete</button>` : x.status === 'live' ? `<button class="btn ghost sm" data-sv-st="${esc(x.id)}" data-v="closed">Close</button> ` : `<button class="btn ghost sm" data-sv-st="${esc(x.id)}" data-v="live">Reopen</button> `) : ''}${x.status !== 'draft' ? `<button class="btn ghost sm" data-sv-copy="${esc(x.id)}">Copy</button> <button class="btn ghost sm" data-sv-res="${esc(x.id)}">Results</button>` : ''}</td></tr>`)
      .join('')}</tbody></table></div>`
      : `<div class="card empty-state"><h2>No surveys yet</h2><p class="muted">Start from a template: an NPS check-in, game feedback, why lapsed players left, or how a new player’s first week went.</p>${w ? '<button class="btn gold sm" data-sv-new>New survey</button>' : ''}</div>`}`);
  const segs = await call<{ total: number; segments: SegRow[] }>('segments');
  $$('[data-sv-new]').forEach((b) => b.addEventListener('click', () => surveyDialog(null, segs)));
  $$('[data-sv-edit]').forEach((b) => b.addEventListener('click', () => surveyDialog(r.surveys.find((x) => x.id === b.dataset.svEdit) ?? null, segs)));
  $$('[data-sv-copy]').forEach((b) => b.addEventListener('click', () => {
    const x = r.surveys.find((y) => y.id === b.dataset.svCopy)!;
    surveyDialog({ ...x, id: '', title: `${x.title} (copy)`, status: 'draft' }, segs);
  }));
  $$('[data-sv-send]').forEach((b) => b.addEventListener('click', async () => {
    const x = r.surveys.find((y) => y.id === b.dataset.svSend)!;
    if (!(await confirmDialog(`Send “${x.title}” to ${num(x.target)} player${x.target === 1 ? '' : 's'} (${x.segmentName})? It shows in their lobby from their next visit.${x.rewardUsd ? ` Each gets $${x.rewardUsd} for finishing: up to $${(x.rewardUsd * x.target).toLocaleString('en-US')} if they all answer.` : ''}${x.rewardSpins ? ` Each gets ${x.rewardSpins.count} free spins at $${x.rewardSpins.betUsd} on ${gameName(x.rewardSpins.gameId)} for finishing.` : ''} Once sent, its questions can’t be changed, and your alert channels are told it went out.`, 'Send survey'))) return;
    try {
      await call('surveyStatus', { id: x.id, status: 'live' });
      toast('Survey sent', 'ok');
      void cxPage('surveys');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-sv-st]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await call('surveyStatus', { id: b.dataset.svSt, status: b.dataset.v });
      toast(b.dataset.v === 'live' ? 'Survey reopened' : 'Survey closed', 'ok');
      void cxPage('surveys');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-sv-del]').forEach((b) => b.addEventListener('click', async () => {
    const x = r.surveys.find((y) => y.id === b.dataset.svDel)!;
    if (!(await confirmDialog(`Delete the draft “${x.title}”?`, 'Delete'))) return;
    try {
      await call('deleteSurvey', { id: x.id });
      toast('Draft deleted', 'ok');
      void cxPage('surveys');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-sv-res]').forEach((b) => b.addEventListener('click', () => void surveyResults(b.dataset.svRes!)));
}

/** ready-made surveys to start from */
const SV_TEMPLATES: { key: string; label: string; blurb: string; title: string; intro: string; questions: (Omit<SvQ, 'id'> & { id?: string })[] }[] = [
  { key: 'deep', label: 'Deep dive', blurb: 'Trust, fairness, bad experiences, what makes a good casino, what they’d change', title: 'Help us build a better casino', intro: 'About three minutes. Tell us honestly: the good and the bad. Every answer is read by the team.', questions: [
    { id: 'nps', type: 'nps', text: 'How likely are you to recommend Raw Casino to a friend?', required: true },
    { id: 'why', type: 'text', text: 'What’s the main reason for your score?', required: false },
    { id: 'trust', type: 'rating', text: 'How much do you trust us with your money?', required: true, topic: 'trust' },
    { id: 'fair', type: 'choice', text: 'Do you believe our games are fair?', choices: ['Yes', 'Not sure', 'No'], required: true },
    { id: 'fairwhy', type: 'text', text: 'What makes you unsure? What would help you trust them?', required: false, showIf: { q: 'fair', is: 'Not sure' } },
    { id: 'fairno', type: 'text', text: 'What makes you feel they aren’t fair?', required: false, showIf: { q: 'fair', is: 'No' } },
    { id: 'good', type: 'multi', text: 'What makes a casino good, for you? Pick up to three that matter most', choices: ['Fast withdrawals', 'Fair games I can check', 'Big bonuses', 'Lots of games', 'Helpful support', 'Licence and security', 'VIP treatment', 'A friendly community', 'Low wagering on bonuses'], required: true },
    { id: 'rg', type: 'rating', text: 'How do you rate our games?', required: true, topic: 'games' },
    { id: 'rp', type: 'rating', text: 'How do you rate deposits and withdrawals?', required: true, topic: 'payments' },
    { id: 'rb', type: 'rating', text: 'How do you rate our bonuses and rewards?', required: true, topic: 'bonuses' },
    { id: 'rs', type: 'rating', text: 'How do you rate our support?', required: false, topic: 'support' },
    { id: 'bad', type: 'choice', text: 'Have you had a bad experience with us?', choices: ['Yes', 'No'], required: true },
    { id: 'badwhat', type: 'text', text: 'We’re sorry. What happened?', required: false, showIf: { q: 'bad', is: 'Yes' } },
    { id: 'badfix', type: 'choice', text: 'Was it put right?', choices: ['Yes', 'Partly', 'No', 'I didn’t tell anyone'], required: false, showIf: { q: 'bad', is: 'Yes' } },
    { id: 'cmp', type: 'choice', text: 'How do we compare with other casinos you play at?', choices: ['Much better', 'A bit better', 'About the same', 'A bit worse', 'Much worse', 'I only play here'], required: true },
    { id: 'change', type: 'text', text: 'If you could change one thing about Raw Casino, what would it be?', required: false },
  ] },
  { key: 'xp', label: 'Experience check', blurb: 'NPS plus a rating for each part of the casino: shows what drives the score', title: 'How are we doing?', intro: 'Eight quick questions. It takes about two minutes, and every answer is read.', questions: [
    { type: 'nps', text: 'How likely are you to recommend Raw Casino to a friend?', required: true },
    { type: 'text', text: 'What’s the main reason for your score?', required: false },
    { type: 'rating', text: 'How do you rate our games?', required: true, topic: 'games' },
    { type: 'rating', text: 'How do you rate deposits and withdrawals: speed and ease?', required: true, topic: 'payments' },
    { type: 'rating', text: 'How do you rate our bonuses and rewards?', required: true, topic: 'bonuses' },
    { type: 'rating', text: 'How do you rate the site: speed, and how it works on your device?', required: true, topic: 'site' },
    { type: 'choice', text: 'What should we fix first?', choices: ['Faster withdrawals', 'Better bonuses', 'More games', 'Better support', 'The site on my phone', 'Nothing, it’s great'], required: true },
    { type: 'text', text: 'What would make it a 10 for you?', required: false },
  ] },
  { key: 'nps', label: 'NPS check-in', blurb: 'Short: would they recommend us, why, and what would make it a 10', title: 'How are we doing?', intro: 'Three quick questions. It takes a minute.', questions: [
    { type: 'nps', text: 'How likely are you to recommend Raw Casino to a friend?', required: true },
    { type: 'choice', text: 'What’s the main reason for your score?', choices: ['The games', 'Bonuses and rewards', 'Deposits and withdrawals', 'Support', 'The site and app', 'Something else'], required: true },
    { type: 'text', text: 'What would make it a 10 for you?', required: false },
  ] },
  { key: 'support', label: 'Support check', blurb: 'After a player talks to support', title: 'How did we do?', intro: 'Two questions about your chat with our team.', questions: [
    { type: 'rating', text: 'How happy are you with the help you got?', required: true, topic: 'support' },
    { type: 'choice', text: 'Was your problem solved?', choices: ['Yes', 'Partly', 'No'], required: true },
    { type: 'text', text: 'Anything we could have done better?', required: false },
  ] },
  { key: 'games', label: 'Game feedback', blurb: 'What they play, what they want more of', title: 'Tell us about our games', intro: 'Help us choose what to build next.', questions: [
    { type: 'rating', text: 'How would you rate our games overall?', required: true },
    { type: 'multi', text: 'What do you play most?', choices: ['Slots', 'Originals (Crash, Plinko, Dice…)', 'Table games', 'Scratch cards'], required: true },
    { type: 'choice', text: 'What would you like more of?', choices: ['New slots', 'More Originals', 'Bigger jackpots', 'Tournaments', 'Live games'], required: true },
    { type: 'text', text: 'Any game you wish we had?', required: false },
  ] },
  { key: 'lapsed', label: 'Why did you leave?', blurb: 'For lapsed and churning players', title: 'We miss you', intro: 'Tell us what we could do better. It takes a minute.', questions: [
    { type: 'choice', text: 'What’s the main reason you’ve played less lately?', choices: ['Lost too much', 'Bonuses aren’t good enough', 'Withdrawals were slow', 'Got bored of the games', 'Found another casino', 'Taking a break', 'Something else'], required: true },
    { type: 'rating', text: 'How was your time with us overall?', required: true },
    { type: 'text', text: 'What would bring you back?', required: false },
  ] },
  { key: 'new', label: 'First week', blurb: 'For new players, after sign-up', title: 'How was your first week?', intro: 'Three quick questions about getting started.', questions: [
    { type: 'rating', text: 'How easy was it to sign up and make your first deposit?', required: true },
    { type: 'choice', text: 'How did you hear about us?', choices: ['A friend', 'An affiliate or streamer', 'Social media', 'Search', 'Somewhere else'], required: true },
    { type: 'nps', text: 'How likely are you to recommend us to a friend?', required: true },
  ] },
  { key: 'vip', label: 'VIP experience', blurb: 'For Gold and up', title: 'Your VIP experience', intro: 'You’re one of our best players. How are we treating you?', questions: [
    { type: 'rating', text: 'How happy are you with your VIP rewards?', required: true },
    { type: 'multi', text: 'Which rewards matter most to you?', choices: ['Rakeback', 'Level-up bonuses', 'Free spins', 'Faster withdrawals', 'A personal host', 'Tournaments'], required: true },
    { type: 'text', text: 'What one thing would make it better?', required: false },
  ] },
];

function surveyDialog(sv: SvRow | null, segs: { total: number; segments: SegRow[] }) {
  const editing = !!sv?.id;
  let rwt: 'none' | 'cash' | 'spins' = sv?.rewardSpins ? 'spins' : sv?.rewardUsd ? 'cash' : 'none';
  const slotGames = games.filter((g) => g.status === 'live' && !['crash', 'chicken', 'blackjack', 'craps'].includes(g.mechanic));
  let qs: SvQ[] = sv ? structuredClone(sv.questions).map((q) => ({ ...q, id: q.id || qid() })) : [];
  const segOpts = (sel?: string) => `<option value="">Everyone with an account (${num(segs.total)})</option>${[...new Set(segs.segments.map((x) => x.group ?? 'Your segments'))].map((g) => `<optgroup label="${esc(g)}">${segs.segments.filter((x) => (x.group ?? 'Your segments') === g).map((x) => `<option value="${esc(x.id)}" ${sel === x.id ? 'selected' : ''}>${esc(x.name)} (${num(x.count)})</option>`).join('')}</optgroup>`).join('')}`;
  const { panel, close } = modal(`<form class="sx sv-b" data-svf>
      <div class="lo sx-head"><span class="lo-ic">${ic('smile')}</span><h2>${editing ? 'Edit survey' : 'New survey'}</h2><p>Players see one question at a time. Keep it short: three or four questions get the most answers.</p></div>
      ${editing || sv ? '' : `<div class="sv-tpl"><span class="muted small">Start from a template</span><div>${SV_TEMPLATES.map((t) => `<button type="button" data-tpl="${t.key}"><b>${esc(t.label)}</b><small>${esc(t.blurb)}</small></button>`).join('')}</div></div>`}
      <section class="sx-group sx-stack"><label>Title<input name="title" maxlength="80" value="${esc(sv?.title ?? '')}" placeholder="e.g. How are we doing?"></label><label>Intro (optional)<input name="intro" maxlength="240" value="${esc(sv?.intro ?? '')}" placeholder="e.g. Two quick questions. It takes 30 seconds."></label></section>
      <section class="sx-group"><label class="sx-row"><span class="sx-t"><b>Who</b><small>A segment (Marketing → Segments)</small></span><span class="sx-sel cmp-who"><select name="segmentId">${segOpts(sv?.segmentId)}</select></span></label>
      </section>
      <section class="sx-group sx-stack sv-rw"><h4>Thank-you reward <span class="muted small">for finishing it · confirmed accounts only · an owner or admin sends surveys that pay</span></h4>
        <div class="seg">${(['none', 'cash', 'spins'] as const).map((k) => `<button type="button" data-rwt="${k}" class="${rwt === k ? 'on' : ''}">${k === 'none' ? 'No reward' : k === 'cash' ? 'Cash' : 'Free spins'}</button>`).join('')}</div>
        <div data-rwp="cash" ${rwt === 'cash' ? '' : 'hidden'}><label class="sx-row"><span class="sx-t"><b>Cash</b><small>Up to $50, paid the moment they finish</small></span><span class="sx-in pre"><input name="rewardUsd" type="number" min="0" max="50" step="any" value="${sv?.rewardUsd ?? 5}"><i>$</i></span></label></div>
        <div data-rwp="spins" ${rwt === 'spins' ? '' : 'hidden'}>
          <label class="sx-row"><span class="sx-t"><b>Game</b><small>Slots only</small></span><span class="sx-sel"><select name="spinGame">${slotGames.map((g) => `<option value="${esc(g.id)}" ${sv?.rewardSpins?.gameId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></span></label>
          <label class="sx-row"><span class="sx-t"><b>How many</b><small>1 to 100</small></span><span class="sx-in"><input name="spinCount" type="number" min="1" max="100" step="1" value="${sv?.rewardSpins?.count ?? 10}"><i>×</i></span></label>
          <label class="sx-row"><span class="sx-t"><b>Value of each</b><small>The bet each spin plays at</small></span><span class="sx-in pre"><input name="spinBet" type="number" min="0.01" max="5" step="any" value="${sv?.rewardSpins?.betUsd ?? 0.2}"><i>$</i></span></label>
          <label class="sx-row"><span class="sx-t"><b>Expires after</b><small>Unused spins disappear</small></span><span class="sx-in"><input name="spinDays" type="number" min="1" max="30" step="1" value="${sv?.rewardSpins?.days ?? 7}"><i>days</i></span></label>
        </div></section>
      <div class="sv-qs" data-qs></div>
      <div class="sv-add"><span class="muted small">Add a question</span><div>${(Object.keys(SV_TYPES) as SvQ['type'][]).map((t) => `<button type="button" class="btn ghost sm" data-addq="${t}">${esc(SV_TYPES[t])}</button>`).join('')}</div></div>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${editing ? 'Save draft' : 'Save as draft'}</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'sv-panel');
  panel.querySelectorAll<HTMLElement>('[data-rwt]').forEach((b) => b.addEventListener('click', () => {
    rwt = b.dataset.rwt as typeof rwt;
    panel.querySelectorAll('[data-rwt]').forEach((x) => x.classList.toggle('on', x === b));
    panel.querySelectorAll<HTMLElement>('[data-rwp]').forEach((x) => (x.hidden = x.dataset.rwp !== rwt));
  }));
  const box = panel.querySelector<HTMLElement>('[data-qs]')!;
  const draw = () => {
    box.innerHTML = qs.length
      ? qs.map((q, i) => `<div class="sv-q" data-qi="${i}">
          <div class="sv-qh"><span class="sv-n">${i + 1}</span><span class="muted small">${esc(SV_TYPES[q.type])}${q.showIf ? ' · follow-up' : ''}</span><span class="sv-qa"><label class="sv-req"><input type="checkbox" data-qreq ${q.required ? 'checked' : ''}> Must answer</label><button type="button" data-qmv="-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button type="button" data-qmv="1" ${i < qs.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button type="button" data-qx aria-label="Remove">×</button></span></div>
          <input data-qt maxlength="200" value="${esc(q.text)}" placeholder="Write the question">
          ${(() => {
            // a follow-up: only ask this when an earlier one-choice question got a certain answer
            const prior = qs.slice(0, i).map((x, k) => ({ x, k })).filter(({ x }) => x.type === 'choice' && (x.choices ?? []).length);
            if (!prior.length) return '';
            const cur = q.showIf ? `${q.showIf.q}|${q.showIf.is}` : '';
            return `<label class="sv-about"><span class="muted small">Ask</span><span class="sx-sel sv-if"><select data-qif><option value="">Always</option>${prior.map(({ x, k }) => (x.choices ?? []).map((c) => `<option value="${esc(x.id)}|${esc(c)}" ${cur === `${x.id}|${c}` ? 'selected' : ''}>Only if ${k + 1} is “${esc(c)}”</option>`).join('')).join('')}</select></span></label>`;
          })()}
          ${q.type === 'rating' ? `<label class="sv-about"><span class="muted small">About</span><span class="sx-sel"><select data-qtopic>${SV_TOPICS.map(([k, l]) => `<option value="${k}" ${(q.topic ?? '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></span><span class="muted small">Tag it to see how this area moves the NPS score</span></label>` : ''}
          ${q.type === 'choice' || q.type === 'multi' ? `<textarea data-qc rows="${Math.max(3, (q.choices ?? []).length)}" placeholder="One answer per line">${esc((q.choices ?? []).join('\n'))}</textarea>` : `<div class="sv-prev">${q.type === 'nps' ? Array.from({ length: 11 }, (_, n) => `<i>${n}</i>`).join('') : q.type === 'rating' ? '<i>1</i><i>2</i><i>3</i><i>4</i><i>5</i>' : '<em>A text box for their answer</em>'}</div>`}
        </div>`).join('')
      : '<p class="muted small sv-none">No questions yet. Pick a template above or add one below.</p>';
  };
  const read = () => box.querySelectorAll<HTMLElement>('[data-qi]').forEach((el) => {
    const q = qs[Number(el.dataset.qi)]!;
    q.text = el.querySelector<HTMLInputElement>('[data-qt]')!.value;
    q.required = el.querySelector<HTMLInputElement>('[data-qreq]')!.checked;
    const c = el.querySelector<HTMLTextAreaElement>('[data-qc]');
    if (c) q.choices = c.value.split('\n').map((x) => x.trim()).filter(Boolean);
    const tp = el.querySelector<HTMLSelectElement>('[data-qtopic]');
    if (tp) q.topic = tp.value || undefined;
    const ifs = el.querySelector<HTMLSelectElement>('[data-qif]');
    if (ifs) {
      const [ref, ...is] = ifs.value.split('|');
      q.showIf = ref ? { q: ref, is: is.join('|') } : undefined;
    }
  });
  draw();
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const el = t.closest<HTMLElement>('[data-qi]');
    if (!el) return;
    const i = Number(el.dataset.qi);
    if (t.closest('[data-qx]')) return read(), qs.splice(i, 1), draw();
    const mv = t.closest<HTMLElement>('[data-qmv]');
    if (mv) {
      read();
      const j = i + Number(mv.dataset.qmv);
      [qs[i], qs[j]] = [qs[j]!, qs[i]!];
      draw();
    }
  });
  panel.querySelectorAll<HTMLElement>('[data-addq]').forEach((b) => b.addEventListener('click', () => {
    read();
    const type = b.dataset.addq as SvQ['type'];
    qs.push({ id: qid(), type, text: '', required: type !== 'text', ...(type === 'choice' || type === 'multi' ? { choices: [] } : {}) });
    draw();
    box.querySelector<HTMLInputElement>(`[data-qi="${qs.length - 1}"] [data-qt]`)?.focus();
  }));
  panel.querySelectorAll<HTMLElement>('[data-tpl]').forEach((b) => b.addEventListener('click', () => {
    const t = SV_TEMPLATES.find((x) => x.key === b.dataset.tpl)!;
    const f = panel.querySelector<HTMLFormElement>('[data-svf]')!;
    (f.elements.namedItem('title') as HTMLInputElement).value = t.title;
    (f.elements.namedItem('intro') as HTMLInputElement).value = t.intro;
    qs = t.questions.map((q) => ({ ...q, id: q.id ?? qid(), choices: q.choices ? [...q.choices] : undefined, showIf: q.showIf ? { ...q.showIf } : undefined }));
    panel.querySelectorAll('[data-tpl]').forEach((x) => x.classList.toggle('on', x === b));
    draw();
  }));
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-svf]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    read();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      await call('saveSurvey', { survey: { id: editing ? sv!.id : undefined, title: f.get('title'), intro: f.get('intro'), segmentId: f.get('segmentId') || undefined, rewardUsd: rwt === 'cash' ? Number(f.get('rewardUsd') || 0) : 0, rewardSpins: rwt === 'spins' ? { gameId: f.get('spinGame'), count: Number(f.get('spinCount')), betUsd: Number(f.get('spinBet')), days: Number(f.get('spinDays')) } : undefined, questions: qs } });
      close();
      toast('Survey saved as a draft. Press Send when it’s ready', 'ok');
      void cxPage('surveys');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

async function surveyResults(id: string) {
  type QR = SvQ & { n: number; nps?: number | null; promoters?: number; passives?: number; detractors?: number; dist?: number[]; avg?: number | null; csat?: number | null; counts?: { choice: string; n: number }[]; avgMood?: number | null; texts?: { at: number; playerId: string; name: string; text: string; score: number }[] };
  const r = await call<{ survey: SvRow; answers: number; target: number; rate: number | null; questions: QR[] }>('surveyResults', { id });
  const bars = (vals: number[], labels: string[], cls = '') => {
    const max = Math.max(1, ...vals);
    return `<div class="svr-cols ${cls}">${vals.map((v, i) => `<div><b>${num(v)}</b><i style="height:${(v / max) * 100}%"></i><span>${labels[i]}</span></div>`).join('')}</div>`;
  };
  const q = (x: QR, i: number) => {
    let body = '';
    if (!x.n) body = '<p class="muted small">No answers yet.</p>';
    else if (x.type === 'nps') {
      const n = Math.max(1, x.n);
      body = `<div class="svr-nps"><b class="${npsCls(x.nps ?? null)}">${(x.nps ?? 0) > 0 ? '+' : ''}${x.nps}</b><div><span class="cx-np big"><i class="good" style="width:${((x.promoters ?? 0) / n) * 100}%"></i><i style="width:${((x.passives ?? 0) / n) * 100}%"></i><i class="bad" style="width:${((x.detractors ?? 0) / n) * 100}%"></i></span><span class="muted small">${num(x.promoters ?? 0)} would recommend (9–10) · ${num(x.passives ?? 0)} neutral (7–8) · ${num(x.detractors ?? 0)} wouldn’t (0–6)</span></div></div>${bars(x.dist ?? [], Array.from({ length: 11 }, (_, k) => String(k)), 'nps')}`;
    } else if (x.type === 'rating') body = `<div class="svr-nps"><b>${x.avg?.toFixed(1)}</b><div><span class="muted small">average out of 5 · ${pct(x.csat ?? 0)} rated 4 or 5</span></div></div>${bars(x.dist ?? [], ['1', '2', '3', '4', '5'])}`;
    else if (x.type === 'choice' || x.type === 'multi') {
      const max = Math.max(1, ...(x.counts ?? []).map((c) => c.n));
      body = `<div class="cx-bars">${(x.counts ?? []).sort((a, z) => z.n - a.n).map((c) => `<div><span>${esc(c.choice)}</span><i style="width:${(c.n / max) * 100}%"></i><b>${num(c.n)} <small class="muted">${pct(c.n / Math.max(1, x.n))}</small></b></div>`).join('')}</div>${x.type === 'multi' ? '<p class="muted small">Players could pick more than one.</p>' : ''}`;
    } else body = `<p class="muted small">Mood of these answers: <span class="cx-score ${moodCls(mood100(x.avgMood ?? null))}">${mood100(x.avgMood ?? null) ?? '—'}</span></p><div class="cx-msgs">${(x.texts ?? []).map((t) => `<div class="cx-msg">${dot(t.score)}<div><p>${esc(t.text)}</p><span class="muted small"><a class="lnk" href="#/players/${encodeURIComponent(t.playerId)}">${esc(t.name ?? '')}</a> · ${ago(t.at)}</span></div></div>`).join('')}</div>`;
    const about = x.topic ? SV_TOPICS.find((t) => t[0] === x.topic)?.[1] : '';
    return `<section class="sx-group sx-stack svr-q"><h4>${i + 1}. ${esc(x.text)} <span class="muted small">${about ? `${esc(about)} · ` : ''}${num(x.n)} answer${x.n === 1 ? '' : 's'}</span></h4>${body}</section>`;
  };
  const { panel, close } = modal(`<div class="sx"><div class="lo sx-head"><span class="lo-ic">${ic('reports')}</span><h2>${esc(r.survey.title)}</h2><p>${num(r.answers)} answer${r.answers === 1 ? '' : 's'} from ${num(r.target)} players in ${esc(r.survey.segmentName ?? 'the segment')}${r.rate != null ? ` · ${pct(Math.min(1, r.rate))} answered` : ''}</p></div>
    ${r.questions.map(q).join('')}
    <div class="lo-btns one"><button class="lo-cancel" data-x>Close</button></div></div>`);
  panel.classList.add('sx-panel', 'sv-panel');
  panel.querySelector('[data-x]')!.addEventListener('click', close);
}

// ------------------------------------------------------------------ Marketing: segments and campaigns
type SegRow = { id: string; name: string; match: 'all' | 'any'; rules: SegRule[]; count: number; createdAt: number; by: string; group?: string; note?: string };
const OP_WORD: Record<SegOp, string> = { gte: 'at least', lte: 'at most', eq: 'exactly', in: 'is one of', notIn: 'is not one of', is: 'is', isNot: 'is not' };
const lvName = (i: number) => LEVEL_NAMES[i] ?? `Level ${i}`;

async function segmentsPage(show = 'all') {
  title('Segments');
  const r = await call<{ total: number; segments: SegRow[] }>('segments');
  const w = can('marketing:write');
  const ORDER = ['VIP levels', 'Lifecycle', 'Activity', 'Deposits', 'Value', 'Acquisition', 'Contact'];
  const groupOf = (sg: SegRow) => sg.group ?? 'Your segments';
  const groups = [...ORDER.filter((g) => r.segments.some((sg) => sg.group === g)), ...(r.segments.some((sg) => !sg.group) ? ['Your segments'] : [])];
  const rulesText = (sg: SegRow) => (sg.rules.length ? sg.rules.map((x) => esc(ruleText(x, lvName))).join(sg.match === 'any' ? ' <em class="muted">or</em> ' : ' <em class="muted">and</em> ') : 'Everyone with an account');
  const row = (sg: SegRow) => `<tr><td><b>${esc(sg.name)}</b><div class="muted small">${sg.note ? esc(sg.note) : `by ${esc(sg.by)} · ${ago(sg.createdAt)}`}</div></td><td class="small seg-rules">${rulesText(sg)}</td><td class="r num"><b>${num(sg.count)}</b></td><td class="r num seg-share"><span class="seg-bar"><i style="width:${r.total ? Math.max(sg.count ? 2 : 0, (sg.count / r.total) * 100) : 0}%"></i></span>${r.total ? pct(sg.count / r.total) : '—'}</td><td class="r nowrap">${w ? `<button class="btn ghost sm" data-seg-edit="${esc(sg.id)}">Edit</button> <button class="btn ghost sm" data-seg-del="${esc(sg.id)}">Delete</button>` : ''}</td></tr>`;
  const shown = groups.filter((g) => show === 'all' || g === show);
  page(`
    <div class="page-h"><p class="muted">Saved groups of players, built from rules. Campaigns and gifts are aimed at a segment, and its players change by themselves as players change. ${num(r.total)} players with an account.</p><div class="row-btns">${w ? '<button class="btn ghost sm" data-seg-seed title="Adds back any of the standard segments that were deleted">Restore standard segments</button> <button class="btn gold sm" data-seg-new>New segment</button>' : ''}</div></div>
    ${groups.length > 1 ? `<div class="seg seg-groups"><button data-sg="all" class="${show === 'all' ? 'on' : ''}">All ${num(r.segments.length)}</button>${groups.map((g) => `<button data-sg="${esc(g)}" class="${show === g ? 'on' : ''}">${esc(g)}</button>`).join('')}</div>` : ''}
    ${r.segments.length ? shown.map((g) => `<div class="card seg-card"><div class="card-h"><h2>${esc(g)}</h2><span class="muted small">${num(r.segments.filter((sg) => groupOf(sg) === g).length)} segments</span></div><table class="tbl"><thead><tr><th>Segment</th><th>Rules</th><th class="r">Players now</th><th class="r">Share</th><th></th></tr></thead><tbody>${r.segments.filter((sg) => groupOf(sg) === g).map(row).join('')}</tbody></table></div>`).join('')
      : `<div class="card empty-state"><h2>No segments yet</h2><p class="muted">Add the standard set (VIP levels, churning and lapsed players, value bands and more) or build your own.</p>${w ? '<button class="btn gold sm" data-seg-seed>Add standard segments</button>' : ''}</div>`}`);
  $$('[data-sg]').forEach((b) => b.addEventListener('click', () => void segmentsPage(b.dataset.sg!)));
  $$('[data-seg-seed]').forEach((b) => b.addEventListener('click', async () => {
    try {
      const res = await call<{ added: number }>('seedSegments');
      toast(res.added ? `Added ${res.added} segment${res.added === 1 ? '' : 's'}` : 'All the standard segments are already here', 'ok');
      void segmentsPage(show);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-seg-new]').forEach((b) => b.addEventListener('click', () => segmentDialog(null)));
  $$('[data-seg-edit]').forEach((b) => b.addEventListener('click', () => segmentDialog(r.segments.find((x) => x.id === b.dataset.segEdit) ?? null)));
  $$('[data-seg-del]').forEach((b) => b.addEventListener('click', async () => {
    const sg = r.segments.find((x) => x.id === b.dataset.segDel);
    if (!sg || !(await confirmDialog(`Delete the segment “${sg.name}”? Campaigns that used it stop finding players.`))) return;
    try {
      await call('deleteSegment', { id: sg.id });
      toast('Segment deleted', 'ok');
      void segmentsPage(show);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
}

/** the rule builder: what to check, how, and the value; the count of matching players updates as you type */
function segmentDialog(sg: SegRow | null) {
  let rules: SegRule[] = sg ? structuredClone(sg.rules) : [{ field: 'depositCount', op: 'gte', value: 1 }];
  let match: 'all' | 'any' = sg?.match ?? 'all';
  const valueInput = (r: SegRule, i: number) => {
    const f = SEG_FIELDS[r.field];
    if (f.kind === 'level') return `<select data-sv="${i}">${LEVEL_NAMES.map((n, k) => `<option value="${k}" ${Number(r.value) === k ? 'selected' : ''}>${k === 0 ? 'No level (Bronze)' : esc(n)}</option>`).join('')}</select>`;
    if (f.kind === 'countries') return countryPicker(`sv${i}`, Array.isArray(r.value) ? r.value : []);
    if (f.kind === 'bool') return `<select data-sv="${i}"><option value="true" ${r.value !== false ? 'selected' : ''}>Yes</option><option value="false" ${r.value === false ? 'selected' : ''}>No</option></select>`;
    if (f.kind === 'choice') return `<select data-sv="${i}">${(f.choices ?? []).map((c) => `<option value="${c}" ${r.value === c ? 'selected' : ''}>${r.field === 'stage' ? esc(STAGES[c as Stage].label) : c === 'affiliate' ? 'An affiliate' : c === 'referral' ? 'A friend’s referral' : 'Direct'}</option>`).join('')}</select>`;
    if (f.kind === 'text') return `<input data-sv="${i}" value="${esc(String(r.value ?? ''))}" placeholder="${r.field === 'tag' ? 'e.g. high-roller' : 'e.g. 9a8csgvf'}">`;
    const unit = f.kind === 'money' ? '$' : f.kind === 'days' ? 'days' : '';
    return `<span class="sx-in${unit === '$' ? ' pre' : ''}"><input data-sv="${i}" type="number" min="0" step="any" value="${esc(String(r.value ?? 0))}"><i>${unit}</i></span>`;
  };
  const { panel, close } = modal(`<form class="sx" data-segf>
      <div class="lo sx-head"><span class="lo-ic">${ic('players')}</span><h2>${sg ? `Edit ${esc(sg.name)}` : 'New segment'}</h2><p>Players who match these rules are in it. It updates by itself as players play, deposit and move up levels.</p></div>
      <section class="sx-group sx-stack"><label>Name<input name="name" maxlength="60" value="${esc(sg?.name ?? '')}" placeholder="e.g. VIP Gold and up, quiet for 14 days"></label></section>
      <section class="sx-group seg-b"><div class="seg-match">Players who match <select data-match><option value="all" ${match === 'all' ? 'selected' : ''}>all</option><option value="any" ${match === 'any' ? 'selected' : ''}>any</option></select> of these rules</div><div data-rules></div><button type="button" class="btn ghost sm" data-addrule>Add a rule</button></section>
      <div class="seg-count" data-count>Counting…</div>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${sg ? 'Save segment' : 'Create segment'}</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'seg-panel');
  const box = panel.querySelector<HTMLElement>('[data-rules]')!;
  const countEl = panel.querySelector<HTMLElement>('[data-count]')!;
  let seq = 0;
  let tmr: ReturnType<typeof setTimeout> | undefined;
  const readCountries = () => rules.forEach((r, i) => {
    if (SEG_FIELDS[r.field].kind === 'countries') r.value = (box.querySelector<HTMLInputElement>(`input[name="sv${i}"]`)?.value ?? '').split(',').filter(Boolean);
  });
  const recount = () => {
    clearTimeout(tmr);
    tmr = setTimeout(async () => {
      readCountries();
      const mine = ++seq;
      try {
        const res = await call<{ count: number; total: number; sample: { name: string; country: string | null; vipLevel: number }[] }>('segmentPreview', { match, rules });
        if (mine !== seq) return;
        countEl.innerHTML = `<b>${num(res.count)}</b> of ${num(res.total)} players match now${res.sample.length ? `<span class="muted small"> · e.g. ${res.sample.slice(0, 4).map((x) => esc(x.name)).join(', ')}</span>` : ''}`;
        countEl.classList.remove('bad');
      } catch (er) {
        if (mine !== seq) return;
        countEl.textContent = errMsg(er);
        countEl.classList.add('bad');
      }
    }, 300);
  };
  const draw = () => {
    box.innerHTML = rules.map((r, i) => `<div class="seg-rule" data-ri="${i}">
        <select data-sf="${i}">${(Object.entries(SEG_FIELDS) as [SegField, (typeof SEG_FIELDS)[SegField]][]).map(([k, f]) => `<option value="${k}" ${k === r.field ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</select>
        <select data-so="${i}">${SEG_FIELDS[r.field].ops.map((o) => `<option value="${o}" ${o === r.op ? 'selected' : ''}>${OP_WORD[o]}</option>`).join('')}</select>
        <div class="seg-v">${valueInput(r, i)}</div>
        <button type="button" class="seg-x" data-rx="${i}" aria-label="Remove rule">×</button></div>`).join('') || '<p class="muted small">No rules: everyone with an account.</p>';
    bindCountryPickers(box);
    box.querySelectorAll<HTMLInputElement>('.cp input[type=hidden]').forEach((h) => new MutationObserver(recount).observe(h, { attributes: true }));
    recount();
  };
  draw();
  box.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    const i = Number(t.dataset.sf ?? t.dataset.so ?? t.dataset.sv ?? -1);
    if (t.dataset.sf !== undefined) {
      const f = SEG_FIELDS[t.value as SegField];
      rules[i] = { field: t.value as SegField, op: f.ops[0]!, value: f.kind === 'countries' ? [] : f.kind === 'bool' ? true : f.kind === 'choice' ? f.choices![0]! : f.kind === 'text' ? '' : f.kind === 'level' ? 2 : 0 };
      return draw();
    }
    if (t.dataset.so !== undefined) rules[i]!.op = t.value as SegOp;
    if (t.dataset.sv !== undefined) {
      const k = SEG_FIELDS[rules[i]!.field].kind;
      rules[i]!.value = k === 'bool' ? t.value === 'true' : k === 'text' || k === 'choice' ? t.value : Number(t.value);
    }
    recount();
  });
  box.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.sv === undefined) return;
    const i = Number(t.dataset.sv);
    const k = SEG_FIELDS[rules[i]!.field].kind;
    rules[i]!.value = k === 'text' ? t.value : Number(t.value);
    recount();
  });
  box.addEventListener('click', (e) => {
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-rx]');
    if (!x) return;
    readCountries();
    rules.splice(Number(x.dataset.rx), 1);
    draw();
  });
  panel.querySelector('[data-addrule]')!.addEventListener('click', () => {
    readCountries();
    rules.push({ field: 'vipLevel', op: 'gte', value: 2 });
    draw();
  });
  panel.querySelector<HTMLSelectElement>('[data-match]')!.addEventListener('change', (e) => ((match = (e.target as HTMLSelectElement).value as 'all' | 'any'), recount()));
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-segf]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    readCountries();
    try {
      await call('saveSegment', { segment: { id: sg?.id, name: new FormData(e.target as HTMLFormElement).get('name'), match, rules } });
      close();
      toast(sg ? 'Segment saved' : 'Segment created', 'ok');
      void segmentsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

type Cmp = { id: string; name: string; kind: 'deposit' | 'inactive' | 'now'; segmentId?: string; depositNo?: number; minUsd?: number; inactiveDays?: number; reward: { type: 'cash'; usd?: number; pct?: number; capUsd?: number } | { type: 'spins'; gameIds: string[]; count: number; betUsd: number; days: number }; startsAt?: number; endsAt?: number; status: 'active' | 'paused' | 'ended'; createdAt: number; by: string; sentAt?: number; emailOff?: boolean; stats: { players: number; cashUsd: number; spins: number; emailed?: number } };
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const cmpWhen = (c: Cmp) => (c.kind === 'deposit' ? `On their ${ORD[c.depositNo ?? 1]} deposit${c.minUsd ? ` of $${num(c.minUsd)}+` : ''}` : c.kind === 'inactive' ? `After ${c.inactiveDays} days without playing` : c.sentAt ? `Sent ${dateTime(c.sentAt)}` : 'Sent once, when you press Send');
const cmpReward = (c: Cmp) => (c.reward.type === 'spins' ? `${c.reward.count} free ${c.reward.gameIds.every((id) => BOOKLESS_MECHANICS.includes(games.find((g) => g.id === id)?.mechanic ?? '')) ? 'bets' : 'spins'} at $${c.reward.betUsd} on ${c.reward.gameIds.map(gameName).join(', ')}` : c.reward.pct ? `${c.reward.pct}% match up to $${num(c.reward.capUsd ?? 0)}` : `$${num(c.reward.usd ?? 0)} cash`);

async function campaignsPage() {
  title('Campaigns');
  if (!games.length) games = await call<GameEntry[]>('games');
  const [list, segs] = await Promise.all([call<Cmp[]>('campaigns'), call<{ total: number; segments: SegRow[] }>('segments')]);
  const w = can('marketing:write');
  const segName = (id?: string) => (id ? segs.segments.find((x) => x.id === id)?.name ?? 'Deleted segment' : 'Everyone with an account');
  const statusPill2 = (c: Cmp) => `<span class="pill ${c.status === 'active' ? 'good' : ''}">${c.status === 'active' ? 'Running' : c.status === 'paused' ? (c.kind === 'now' && !c.sentAt ? 'Ready to send' : 'Paused') : 'Ended'}</span>`;
  page(`
    <div class="page-h"><p class="muted">Rewards aimed at a segment: a bonus on a player’s 1st, 2nd or 3rd deposit, a win-back for players who’ve gone quiet, or a one-off gift sent now. Each player gets a campaign once. Cash goes on their balance as a bonus; free spins appear in the game.</p>${w ? '<button class="btn gold sm" data-cmp-new>New campaign</button>' : ''}</div>
    ${list.length ? `<div class="card"><table class="tbl"><thead><tr><th>Campaign</th><th>When</th><th>Who</th><th>Reward</th><th class="r">Players</th><th class="r">Cost</th><th></th></tr></thead><tbody>${list
      .map((c) => `<tr class="${c.status === 'ended' ? 'muted' : ''}"><td><b>${esc(c.name)}</b> ${statusPill2(c)}</td><td class="small">${esc(cmpWhen(c))}</td><td class="small">${esc(segName(c.segmentId))}</td><td class="small">${esc(cmpReward(c))}</td><td class="r num">${num(c.stats.players)}</td><td class="r num">${c.stats.cashUsd ? `$${c.stats.cashUsd.toLocaleString('en-US')}` : c.stats.spins ? `${num(c.stats.spins)} spins` : '—'}</td>
        <td class="r nowrap">${w ? `${c.kind === 'now' && !c.sentAt ? `<button class="btn gold sm" data-cmp-send="${esc(c.id)}">Send</button> ` : c.status === 'active' ? `<button class="btn ghost sm" data-cmp-st="${esc(c.id)}" data-v="paused">Pause</button> ` : c.status === 'paused' && c.kind !== 'now' ? `<button class="btn ghost sm" data-cmp-st="${esc(c.id)}" data-v="active">Resume</button> ` : ''}${c.status !== 'ended' ? `<button class="btn ghost sm" data-cmp-edit="${esc(c.id)}">Edit</button> ` : ''}` : ''}<button class="btn ghost sm" data-cmp-res="${esc(c.id)}">Results</button></td></tr>`)
      .join('')}</tbody></table></div>`
      : `<div class="card empty-state"><h2>No campaigns yet</h2><p class="muted">For example: $20 cash on the second deposit, 20 free spins for players quiet for 14 days, or a Christmas gift to VIP Gold and up.</p>${w ? '<button class="btn gold sm" data-cmp-new>New campaign</button>' : ''}</div>`}
    ${segs.segments.length ? '' : '<p class="muted small">Tip: make a segment first (Marketing → Segments) to aim a campaign at a group of players.</p>'}`);
  $$('[data-cmp-new]').forEach((b) => b.addEventListener('click', () => campaignDialog(null, segs)));
  $$('[data-cmp-edit]').forEach((b) => b.addEventListener('click', () => campaignDialog(list.find((x) => x.id === b.dataset.cmpEdit) ?? null, segs)));
  $$('[data-cmp-st]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await call('campaignStatus', { id: b.dataset.cmpSt, status: b.dataset.v });
      toast(b.dataset.v === 'active' ? 'Campaign running' : 'Campaign paused', 'ok');
      void campaignsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-cmp-send]').forEach((b) => b.addEventListener('click', async () => {
    const c = list.find((x) => x.id === b.dataset.cmpSend)!;
    const n = c.segmentId ? segs.segments.find((x) => x.id === c.segmentId)?.count ?? 0 : segs.total;
    if (!(await confirmDialog(`Send “${c.name}” to ${num(n)} player${n === 1 ? '' : 's'} now? Each gets ${cmpReward(c)}. This can’t be undone.`))) return;
    try {
      const r = await call<{ given: number; of: number }>('sendCampaign', { id: c.id });
      toast(`Sent to ${num(r.given)} player${r.given === 1 ? '' : 's'}`, 'ok');
      void campaignsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
  $$('[data-cmp-res]').forEach((b) => b.addEventListener('click', async () => {
    const r = await call<{ campaign: Cmp; players: number; playedSince: number; depositedSince: number; lastDepositsUsd: number }>('campaignResults', { id: b.dataset.cmpRes });
    const c = r.campaign;
    const row = (k: string, v: string, d: string) => `<div class="sx-row"><span class="sx-t"><b>${k}</b><small>${d}</small></span><b class="num">${v}</b></div>`;
    const { panel, close } = modal(`<div class="sx"><div class="lo sx-head"><span class="lo-ic">${ic('reports')}</span><h2>${esc(c.name)}</h2><p>${esc(cmpWhen(c))} · ${esc(segName(c.segmentId))} · ${esc(cmpReward(c))}</p></div>
      <section class="sx-group">${row('Players who got it', num(r.players), 'Once each')}${row('Cash given', `$${c.stats.cashUsd.toLocaleString('en-US')}`, 'Counts as bonus cost')}${row('Free spins given', num(c.stats.spins), 'What they paid out shows in Bonus cost')}${row('Emailed', num(c.stats.emailed ?? 0), c.emailOff ? 'Email is off for this campaign' : 'Players who turned reward emails off are skipped')}</section>
      <section class="sx-group">${row('Played since', r.players ? `${num(r.playedSince)} (${pct(r.playedSince / r.players)})` : '—', 'Played a real-money round after getting it')}${row('Deposited since', r.players ? `${num(r.depositedSince)} (${pct(r.depositedSince / r.players)})` : '—', `Their latest deposits add up to $${r.lastDepositsUsd.toLocaleString('en-US')}`)}</section>
      <div class="lo-btns one"><button class="lo-cancel" data-x>Close</button></div></div>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
  }));
}

function campaignDialog(c: Cmp | null, segs: { total: number; segments: SegRow[] }, pre?: Partial<Cmp>, after?: () => void) {
  const d = (c ?? pre ?? null) as Cmp | null;
  const NO_FREE = ['crash', 'chicken', 'blackjack', 'craps'];
  const ok = games.filter((g) => g.status === 'live' && !NO_FREE.includes(g.mechanic));
  const r = d?.reward;
  const rt = r?.type === 'spins' ? 'spins' : 'cash';
  const sel = (r && r.type === 'spins' ? r.gameIds : [ok[0]?.id]).filter(Boolean) as string[];
  const nrow = (k: string, t: string, d: string, unit: string, v: number | string, attrs = 'min="0" step="any"') => `<label class="sx-row"><span class="sx-t"><b>${t}</b><small>${d}</small></span><span class="sx-in${unit === '$' ? ' pre' : ''}"><input name="${k}" type="number" ${attrs} value="${v}" inputmode="decimal"><i>${unit}</i></span></label>`;
  const day = (t?: number) => (t ? new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 10) : '');
  const { panel, close } = modal(`<form class="sx" data-cmpf>
      <div class="lo sx-head"><span class="lo-ic">${ic('bolt')}</span><h2>${c ? `Edit ${esc(c.name)}` : 'New campaign'}</h2><p>Each player gets it once. Cash goes on their balance as a bonus and counts in Bonus cost.</p></div>
      <section class="sx-group sx-stack"><label>Name<input name="name" maxlength="60" value="${esc(d?.name ?? '')}" placeholder="e.g. Second deposit: $20 cash"></label></section>
      <div class="seg cmp-kind">${([['deposit', 'On a deposit'], ['inactive', 'Win back quiet players'], ['now', 'Send now']] as const).map(([k, l]) => `<button type="button" data-ck="${k}" class="${(d?.kind ?? 'deposit') === k ? 'on' : ''}" ${c ? 'disabled' : ''}>${l}</button>`).join('')}</div>
      <section class="sx-group" data-kp="deposit">
        <label class="sx-row"><span class="sx-t"><b>Which deposit</b><small>First deposit, second, third…</small></span><span class="sx-sel"><select name="depositNo">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${(d?.depositNo ?? 2) === n ? 'selected' : ''}>${ORD[n]![0]!.toUpperCase() + ORD[n]!.slice(1)} deposit</option>`).join('')}</select></span></label>
        ${nrow('minUsd', 'Smallest deposit that counts', 'Smaller deposits don’t get it', '$', d?.minUsd ?? 20)}
      </section>
      <section class="sx-group" data-kp="inactive" hidden>${nrow('inactiveDays', 'Quiet for', 'No real-money play for this many days', 'days', d?.inactiveDays ?? 14, 'min="3" max="365" step="1"')}</section>
      <section class="sx-group"><label class="sx-row"><span class="sx-t"><b>Who</b><small>A saved segment (Marketing → Segments)</small></span><span class="sx-sel cmp-who"><select name="segmentId"><option value="">Everyone with an account (${num(segs.total)})</option>${[...new Set(segs.segments.map((sg) => sg.group ?? 'Your segments'))].map((g) => `<optgroup label="${esc(g)}">${segs.segments.filter((sg) => (sg.group ?? 'Your segments') === g).map((sg) => `<option value="${esc(sg.id)}" ${d?.segmentId === sg.id ? 'selected' : ''}>${esc(sg.name)} (${num(sg.count)})</option>`).join('')}</optgroup>`).join('')}</select></span></label></section>
      <div class="seg cmp-rt">${([['cash', 'Cash reward'], ['spins', 'Free spins']] as const).map(([k, l]) => `<button type="button" data-rt="${k}" class="${rt === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <section class="sx-group" data-rp="cash">${nrow('usd', 'Cash', 'Paid onto their balance', '$', r && r.type === 'cash' && r.usd ? r.usd : 10)}</section>
      <section class="sx-group sx-stack" data-rp="spins" hidden><h4>Games</h4><div class="gf-games">${ok.map((g) => `<label class="gf-g"><input type="checkbox" name="g" value="${esc(g.id)}" ${sel.includes(g.id) ? 'checked' : ''}><img src="../art/${esc(g.id)}/tile.png" alt="" data-fb="../art/${esc(g.id)}/thumb.jpg"><span>${esc(g.name)}</span></label>`).join('')}</div></section>
      <section class="sx-group" data-rp="spins" hidden>${nrow('count', 'How many', 'Spins or bets', '×', r && r.type === 'spins' ? r.count : 20, 'min="1" max="500" step="1"')}${nrow('betUsd', 'Value of each', 'The bet each one plays at', '$', r && r.type === 'spins' ? r.betUsd : 0.5)}${nrow('days', 'Expires after', 'Unused ones disappear', 'days', r && r.type === 'spins' ? r.days : 7, 'min="1" max="90" step="1"')}</section>
      <section class="sx-group"><label class="sx-row"><span class="sx-t"><b>Email them about it</b><small>Uses the Campaign gift email (Marketing → Emails). Players who turned reward emails off don’t get it</small></span><span class="sw"><input type="checkbox" name="email" ${d?.emailOff ? '' : 'checked'}><i></i></span></label></section>
      <section class="sx-group sx-stack" data-kp-dates><h4>When it runs (optional)</h4><div class="sx-two"><label>From<input type="date" name="from" value="${day(d?.startsAt)}"></label><label>Until<input type="date" name="until" value="${day(d?.endsAt)}"></label></div></section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${c ? 'Save' : 'Create campaign'}</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'cmp-panel');
  let kind: Cmp['kind'] = d?.kind ?? 'deposit';
  let rtype: 'cash' | 'spins' = rt;
  const sync = () => {
    panel.querySelectorAll<HTMLElement>('[data-kp]').forEach((x) => (x.hidden = x.dataset.kp !== kind));
    panel.querySelector<HTMLElement>('[data-kp-dates]')!.hidden = kind === 'now';
    panel.querySelectorAll('[data-rt]').forEach((x) => x.classList.toggle('on', (x as HTMLElement).dataset.rt === rtype));
    panel.querySelectorAll<HTMLElement>('[data-rp]').forEach((x) => (x.hidden = x.dataset.rp !== rtype));
  };
  sync();
  panel.querySelectorAll<HTMLElement>('[data-ck]').forEach((b) => b.addEventListener('click', () => {
    kind = b.dataset.ck as Cmp['kind'];
    panel.querySelectorAll('[data-ck]').forEach((x) => x.classList.toggle('on', x === b));
    sync();
  }));
  panel.querySelectorAll<HTMLElement>('[data-rt]').forEach((b) => b.addEventListener('click', () => ((rtype = b.dataset.rt as typeof rtype), sync())));
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-cmpf]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const n = (k: string) => Number(f.get(k) ?? 0);
    const reward = rtype === 'spins' ? { type: 'spins', gameIds: f.getAll('g').map(String), count: n('count'), betUsd: n('betUsd'), days: n('days') } : { type: 'cash', usd: n('usd') };
    const date = (k: string, end = false) => (f.get(k) ? new Date(`${f.get(k)}T${end ? '23:59:59' : '00:00:00'}`).getTime() : undefined);
    try {
      await call('saveCampaign', { campaign: { id: c?.id, name: f.get('name'), kind, segmentId: f.get('segmentId') || undefined, depositNo: n('depositNo'), minUsd: n('minUsd'), inactiveDays: n('inactiveDays'), reward, emailOff: !f.get('email'), startsAt: kind === 'now' ? undefined : date('from'), endsAt: kind === 'now' ? undefined : date('until', true) } });
      close();
      toast(c ? 'Campaign saved' : kind === 'now' ? 'Campaign ready: press Send when you want it to go out' : 'Campaign running', 'ok');
      void (after ? after() : campaignsPage());
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

/** Player 360 → Gift: cash on their balance, or free spins / free bets on games you pick */
async function giftDialog(id: string, name: string, after: () => void) {
  if (!games.length) games = await call<GameEntry[]>('games');
  const NO_FREE = ['crash', 'chicken', 'blackjack', 'craps'];
  const ok = games.filter((g) => g.status === 'live' && !NO_FREE.includes(g.mechanic));
  const spinWord = (g: GameEntry) => (g.tags.includes('originals') || g.mechanic === 'scratch' ? 'free bets' : 'free spins');
  const { panel, close } = modal(`<form class="sx" data-gf novalidate>
      <div class="lo sx-head"><span class="lo-ic">${ic('gift')}</span><h2>Gift ${esc(name)}</h2><p>It shows in their history and counts as bonus cost. Cash from $${num(500)} needs a second person to approve it.</p></div>
      <div class="seg gf-seg"><button type="button" class="on" data-gk="cash">Cash</button><button type="button" data-gk="spins">Free spins or bets</button></div>
      <section class="sx-group" data-gpane="cash">
        <label class="sx-row"><span class="sx-t"><b>Amount</b><small>Added to their balance as a bonus</small></span><span class="sx-in pre"><input name="amountUsd" type="number" min="0.01" step="any" value="10" inputmode="decimal"><i>$</i></span></label>
      </section>
      <section class="sx-group sx-stack" data-gpane="spins" hidden>
        <h4>Games</h4>
        <div class="gf-games">${ok.map((g, i) => `<label class="gf-g"><input type="checkbox" name="g" value="${esc(g.id)}" ${i === 0 ? 'checked' : ''}><img src="../art/${esc(g.id)}/tile.png" alt="" data-fb="../art/${esc(g.id)}/thumb.jpg"><span>${esc(g.name)}<small>${spinWord(g)}</small></span></label>`).join('')}</div>
      </section>
      <section class="sx-group" data-gpane="spins" hidden>
        <label class="sx-row"><span class="sx-t"><b>How many</b><small>Spins or bets</small></span><span class="sx-in"><input name="count" type="number" min="1" max="1000" step="1" value="20"><i>×</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Value of each</b><small>The bet each one plays at</small></span><span class="sx-in pre"><input name="betUsd" type="number" min="0.01" step="any" value="0.5" inputmode="decimal"><i>$</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Expires after</b><small>Unused ones disappear</small></span><span class="sx-in"><input name="expiresInDays" type="number" min="1" max="90" step="1" value="7"><i>days</i></span></label>
      </section>
      <section class="sx-group sx-stack"><label>Note <small>shows on the transaction and in the audit log</small><input name="note" required maxlength="120" placeholder="e.g. Sorry for the slow withdrawal"></label></section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go" data-gsend>Send gift</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'gf-panel');
  let kind: 'cash' | 'spins' = 'cash';
  panel.querySelectorAll<HTMLElement>('[data-gk]').forEach((b) => b.addEventListener('click', () => {
    kind = b.dataset.gk as typeof kind;
    panel.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('on', x === b));
    panel.querySelectorAll<HTMLElement>('[data-gpane]').forEach((x) => (x.hidden = x.dataset.gpane !== kind));
  }));
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-gf]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    if (!String(f.get('note') ?? '').trim()) return toast('Add a note: it shows on the transaction and in the audit log', 'warn');
    if (kind === 'spins' && !f.getAll('g').length) return toast('Pick at least one game', 'warn');
    const gift = kind === 'cash'
      ? { kind, amountUsd: Number(f.get('amountUsd')), note: f.get('note') }
      : { kind, gameIds: f.getAll('g').map(String), count: Number(f.get('count')), betUsd: Number(f.get('betUsd')), expiresInDays: Number(f.get('expiresInDays')), note: f.get('note') };
    try {
      const r = await call<{ done: boolean }>('giftPlayer', { id, gift });
      close();
      toast(kind === 'cash' ? (r.done ? 'Cash gift sent' : 'Cash gift waiting for a second approval (Alerts → Approvals)') : 'Free spins sent: they’ll see them next time they open one of those games', 'ok');
      after();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

type RgSet = Partial<Record<'deposit' | 'wager' | 'loss', Partial<Record<'day' | 'week' | 'month', number>>>>;
type RgStatus = { player: RgSet; staff: (RgSet & { reason?: string; by?: string; at?: number }) | null; pending: { set: RgSet; at: number } | null; effective: RgSet; used: Record<'deposit' | 'wager' | 'loss', Record<'day' | 'week' | 'month', number>> };
const RG_KINDS: ['deposit' | 'wager' | 'loss', string, string][] = [['deposit', 'Deposits', 'Money paid in'], ['wager', 'Wagering', 'Everything bet with real money'], ['loss', 'Losses', 'Bets minus wins']];
const RG_PERS: ['day' | 'week' | 'month', string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];
/** Player 360 → Play limits: staff set deposit, wager and loss limits; the lower of theirs and the player's applies */
async function limitsDialog(id: string, name: string, after: () => void) {
  const r = await call<RgStatus>('playerLimits', { id });
  const $d = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  const cell = (k: 'deposit' | 'wager' | 'loss', per: 'day' | 'week' | 'month') => {
    const mine = r.player[k]?.[per];
    const used = r.used[k][per];
    const eff = r.effective[k]?.[per];
    return `<label class="rg-cell"><span class="sx-in pre"><input name="${k}.${per}" type="number" min="0" step="10" placeholder="No limit" value="${r.staff?.[k]?.[per] ?? ''}" inputmode="decimal"><i>$</i></span><small>${eff ? `${$d(used)} of ${$d(eff)} used` : `${$d(used)} so far`}${mine ? ` · player’s own ${$d(mine)}` : ''}</small></label>`;
  };
  const { panel, close } = modal(`<form class="sx" data-rgf>
      <div class="lo sx-head"><span class="lo-ic">${ic('shield')}</span><h2>Play limits for ${esc(name)}</h2><p>Limits you set here can’t be raised by the player. Where they’ve set their own, the lower one applies. Bets and deposits past a limit are stopped with a plain message saying when it resets. Days start at midnight UTC, weeks on Monday.</p></div>
      ${r.pending ? `<div class="sx-note"><b>Player’s raise waiting:</b> applies ${dateTime(r.pending.at)} (24-hour cool-off).</div>` : ''}
      <section class="sx-group rg-grid"><div class="rg-h"><span></span>${RG_PERS.map(([, l]) => `<b>${l}</b>`).join('')}</div>
        ${RG_KINDS.map(([k, t, d]) => `<div class="rg-row"><span class="sx-t"><b>${t}</b><small>${d}</small></span>${RG_PERS.map(([per]) => cell(k, per)).join('')}</div>`).join('')}
      </section>
      <section class="sx-group sx-stack"><label>Reason <small>kept in the audit log</small><input name="reason" required maxlength="200" value="" placeholder="e.g. Affordability check, or the player asked support"></label></section>
      ${r.staff?.reason ? `<p class="muted small">Last set by ${esc(r.staff.by ?? 'staff')}${r.staff.at ? `, ${dateTime(r.staff.at)}` : ''}: ${esc(r.staff.reason)}</p>` : ''}
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save limits</button></div>
    </form>`);
  panel.classList.add('sx-panel', 'rg-panel');
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-rgf]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const limits: RgSet = {};
    for (const [k] of RG_KINDS) for (const [per] of RG_PERS) {
      const v = Number(f.get(`${k}.${per}`) || 0);
      if (v > 0) (limits[k] ??= {})[per] = v;
    }
    try {
      await call('setPlayerLimits', { id, limits, reason: f.get('reason') });
      close();
      toast(Object.keys(limits).length ? 'Play limits saved' : 'Staff limits removed', 'ok');
      after();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

/** how many alerts need a look, on the Alerts link and the Home group; checked every minute */
let alertTimer: ReturnType<typeof setInterval> | undefined;
let critSeen = -1;
async function refreshAlertCount() {
  try {
    const r = await call<{ counts: { critical: number; warning: number } }>('alerts', { limit: 1 });
    const n = r.counts.critical + r.counts.warning;
    // a new critical alert rings (the first check after signing in only counts them)
    if (critSeen >= 0 && r.counts.critical > critSeen) chime();
    critSeen = r.counts.critical;
    document.querySelectorAll<HTMLElement>('[data-alert-count]').forEach((el) => {
      el.hidden = !n;
      el.textContent = String(n);
      el.classList.toggle('crit', r.counts.critical > 0);
    });
    document.querySelector('[data-ng="home"]')?.classList.toggle('has-alerts', n > 0);
  } catch {
    /* next time */
  }
}
function watchAlerts() {
  watchCash();
  if (alertTimer) return;
  void refreshAlertCount();
  alertTimer = setInterval(() => void refreshAlertCount(), 60_000);
}
function renderAreaMenu(page: string) {
  const a = areaOf(page);
  const menu = $('[data-area-menu]');
  const shown = AREAS.filter((x) => !x.hidden || x.id === a.id);
  menu.innerHTML = shown
    .map((g) => {
      const open = g.id === a.id || navOpen.has(g.id);
      return `<div class="ng${open ? ' open' : ''}${g.id === a.id ? ' cur' : ''}"><button class="ng-h" data-ng="${g.id}" aria-expanded="${open}">${ic(g.icon)}<span>${g.label}</span><svg class="ng-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></button>
        <div class="ng-b">${g.pages.map(([id, label]) => `<a href="#/${id}" data-nav="${id}">${label}${id === 'alerts' ? '<b class="nav-count" data-alert-count hidden></b>' : ''}</a>`).join('')}</div></div>`;
    })
    .join('');
  void refreshAlertCount();
  watchAlerts();
  menu.querySelectorAll<HTMLElement>('[data-ng]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.ng!;
      const g = b.parentElement!;
      const open = !g.classList.contains('open');
      g.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
      if (open) navOpen.add(id);
      else navOpen.delete(id);
    }),
  );
}

// ------------------------------------------------------------------ login

/** an empty back office (a fresh Real Site): set up the owner account, once */
function setupView(err = '') {
  $('#app').innerHTML = `<div class="login">
    <form class="login-card" data-setup>
      <div class="brand"><img class="logo" src="../brand/raw-studio-logo3.png" alt="Raw Studio"><span class="tag">Back office</span></div>
      <h1>Set up your back office</h1>
      <p class="lede">This is the Beta: no demo staff, players or activity. Create the owner account; you can add your team after.</p>
      <label>Your name<input name="name" autocomplete="name" required></label>
      <label>Email<input name="email" type="email" autocomplete="username" required></label>
      <label>Password<input name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="8+ characters"></label>
      ${err ? `<div class="err">${esc(err)}</div>` : ''}
      <button class="btn gold" type="submit">Create owner account</button>
      <a class="login-back" href="../">← Back to the casino</a>
    </form></div>`;
  $('[data-setup]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const r = await api.call<{ token: string; user: SafeUser }>('admin', 'setupOwner', { name: f.get('name'), email: f.get('email'), password: f.get('password') });
      api.token = r.token;
      ss.set('sm.adm', r.token);
      me = r.user;
      await start();
    } catch (er) {
      setupView(errMsg(er));
    }
  });
}

function loginView(err = '', keep?: { email: string; password: string; tfa?: boolean }) {
  const demo = api.kind === 'browser' && siteMode() === 'demo';
  if (!err)
    void api
      .call<{ setup: boolean }>('admin', 'needsSetup')
      .then((r) => r.setup && setupView())
      .catch(() => undefined);
  $('#app').innerHTML = `<div class="login">
    <form class="login-card" data-login>
      <div class="brand"><img class="logo" src="../brand/raw-studio-logo3.png" alt="Raw Studio"><span class="tag">Back office</span></div>
      <h1>Sign in</h1>
      <p class="lede">Every wager matters.</p>
      <label>Email<input name="email" type="email" autocomplete="username" required value="${esc(keep?.email ?? (demo ? 'owner@slotzi.dev' : ''))}"></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required value="${esc(keep?.password ?? (demo ? 'demo' : ''))}"></label>
      ${keep?.tfa ? '<label>Code from your authenticator app<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required autofocus></label>' : ''}
      ${err ? `<div class="err">${esc(err)}</div>` : ''}
      <button class="btn gold" type="submit">Sign in</button>
      ${demo ? `<p class="demo muted">Demo accounts, password <code>demo</code>: <code>owner@</code> <code>finance@</code> <code>support@</code> <code>viewer@slotzi.dev</code>. Each role sees only what it can change.</p>` : ''}
      <div class="au-human" data-human hidden></div>
      ${passkeysSupported() && api.kind !== 'browser' ? `<button type="button" class="btn ghost" data-pk-login>Sign in with a passkey</button>` : ''}
      <a class="login-back" href="../">← Back to the casino</a>
    </form></div>`;
  void mountHumanCheck($('[data-human]'), '../');
  $('[data-pk-login]')?.addEventListener('click', async () => {
    try {
      const { startAuthentication } = await import('@simplewebauthn/browser');
      const optionsJSON = await api.call<Parameters<typeof startAuthentication>[0]['optionsJSON']>('admin', 'passkeyLoginOptions', {});
      const response = await startAuthentication({ optionsJSON });
      const r = await api.call<{ token: string; user: SafeUser }>('admin', 'passkeyLogin', { response });
      api.token = r.token;
      ss.set('sm.adm', r.token);
      me = r.user;
      await start();
    } catch (er) {
      loginView((er as Error)?.name === 'NotAllowedError' ? 'No passkey was used. Not added one yet? Sign in with your password, then add one on the Team page.' : errMsg(er));
    }
  });
  $('[data-login]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const r = await api.call<{ token: string; user: SafeUser; mustSetupMfa?: boolean }>('admin', 'login', { email: f.get('email'), password: f.get('password'), code: f.get('code') ?? undefined });
      api.token = r.token;
      ss.set('sm.adm', r.token);
      me = r.user;
      if (r.mustSetupMfa) return mfaSetupView();
      await start();
    } catch (er) {
      // two-factor on: the same form asks for the code
      if ((er as { code?: string }).code === 'TFA_REQUIRED') return loginView(f.get('code') ? errMsg(er) : '', { email: String(f.get('email')), password: String(f.get('password')), tfa: true });
      loginView(errMsg(er) === 'UNAUTHORIZED' ? 'Wrong email or password' : errMsg(er));
    }
  });
}

// ------------------------------------------------------------------ layout + router

function layout() {
  $('#app').innerHTML = `
  <aside class="nav">
    <div class="brand"><img class="logo" src="../brand/raw-studio-logo3.png" alt="Raw Studio"><span class="tag">Office</span></div>
    <div class="nav-cols">
      <nav data-area-menu aria-label="Back office"></nav>
    </div>
    <div class="nav-foot">
      <a href="../" class="open-site" target="_blank" rel="noopener" title="Opens the lobby in a new tab"><img src="../brand/raw-casino-logo.png" alt="">Open Raw Casino<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>
      <div class="me"><button class="me-btn" data-mylogin title="Your email and password"><span class="av">${esc(me.name.slice(0, 1))}</span><span><b>${esc(me.name)}</b><small>${esc(me.email)}</small></span></button><button data-logout aria-label="Sign out" title="Sign out">${ic('logout')}</button></div>
    </div>
  </aside>
  <div class="body">
    <header class="bar">
      <button class="menu-btn" data-menu aria-label="Menu">${ic('menu')}</button>
      <button class="back-btn" data-back hidden aria-label="Back"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span data-back-to>Back</span></button>
      <h1 data-title></h1>
      <button class="hp-btn" data-help title="Help with this page" aria-label="Help with this page">?</button>
      <button class="gs-btn" data-gs title="Search everything (⌘K)">${ic('search')}<span>Search players, rounds, pages</span><kbd>⌘K</kbd></button>
      ${api.kind !== 'browser' ? '<span class="demo-flag is-live" title="Connected to the live site: changes here reach players straight away"><i class="lf-dot" aria-hidden="true"></i>Live</span>' : siteMode() === 'real' ? '<span class="demo-flag" title="Real accounts, saved in this browser only until the server is set up">Saved in this browser</span>' : '<span class="demo-flag" title="Made-up players and bets for trying things out">Demo data</span>'}
    </header>
    <div class="filters" data-filters></div>
    <main class="page" data-page></main>
  </div>`;
  $('[data-gs]').addEventListener('click', () => globalSearch());
  $('[data-help]').addEventListener('click', () => openHelp());
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      globalSearch();
    }
  });
  $('[data-mylogin]')?.addEventListener('click', () => myLoginDialog());
  $('[data-logout]').addEventListener('click', async () => {
    await call('logout').catch(() => undefined);
    ss.set('sm.adm', null);
    api.token = undefined;
    loginView();
  });
  $('[data-menu]').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  // phones: the menu is a drawer, so tapping an area shows its pages there instead of leaving straight away
}

function filterBar(show: { ops?: boolean; games?: boolean }) {
  const host = $('[data-filters]');
  host.innerHTML = `
    <div class="seg">${RANGES.map(([k, l]) => `<button data-range="${k}" class="${filters.range === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${show.ops && !ONE_OP ? `<select data-f="operatorId" aria-label="Operator"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${filters.operatorId === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>` : ''}
    ${show.games ? `<select data-f="gameId" aria-label="Game"><option value="">All games</option>${games.map((g) => `<option value="${esc(g.id)}" ${filters.gameId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}
    <span class="range-label muted">${shortDay(filters.from)} – ${shortDay(filters.to)}</span>`;
  host.style.display = '';
  host.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-range]');
    if (!b) return;
    filters.range = b.dataset.range!;
    filters.from = daysAgo(Number(filters.range) - 1);
    filters.to = today();
    void route();
  };
  host.onchange = (e) => {
    const s = e.target as HTMLSelectElement;
    (filters as Record<string, string>)[s.dataset.f!] = s.value;
    void route();
  };
}

async function route() {
  const [path, query] = (location.hash.slice(2) || 'dashboard').split('?');
  const [page, id] = path!.split('/');
  const q = new URLSearchParams(query);
  document.body.classList.remove('nav-open');
  $$('.modal').forEach((m) => m.remove());
  areaLast[areaOf(page!).id] = path!;
  renderAreaMenu(page!);
  $$('[data-nav]').forEach((a) => {
    a.classList.toggle('on', a.dataset.nav === page);
    if (a.dataset.nav === page) a.scrollIntoView({ block: 'nearest' });
  });
  $('[data-filters]').style.display = 'none';
  if (!fxLoaded) {
    FX = (await call<Settings>('settings').catch(() => null))?.fxToUsd ?? {};
    fxLoaded = true;
  }
  const host = $('[data-page]');
  host.classList.add('loading');
  try {
    if (page === 'dashboard') await dashboard();
    else if (page === 'live') await livePage();
    else if (page === 'games') await gamesPage();
    else if (page === 'par') await parPage(id);
    else if (page === 'launches') await launchesPage();
    else if (page === 'operators') await (id ? operatorPage(id) : operatorsPage());
    else if (page === 'players') await (id ? playerPage(decodeURIComponent(id)) : playersPage(q));
    else if (page === 'rounds') await roundsPage(q);
    else if (page === 'events') await eventsPage(q);
    else if (page === 'reports') await reportsPage();
    else if (page === 'audit') await auditPage();
    else if (page === 'rgs') await rgsPage();
    else if (page === 'recon') await reconPage(q);
    else if (page === 'promos') await promosPage();
    else if (page === 'segments') await segmentsPage();
    else if (page === 'campaigns') await campaignsPage();
    else if (page === 'churn') await churnPage();
    else if (page === 'missions' && id === 'boosts') location.hash = '#/boosts';
    else if (page === 'missions') await missionsPage();
    else if (page === 'boosts' && id) await boostReportPage(id);
    else if (page === 'boosts') await boostsPage();
    else if (page === 'emails') await emailsPage(id);
    else if (page === 'emailresults') await emailResultsPage();
    else if (page === 'traffic') await trafficPage();
    else if (page === 'raf') await rafPage();
    else if (page === 'sportsperf') await sportsPerfPage();
    else if (page === 'sportslimits') await sportsLimitsPage();
    else if (page === 'sportsrules') await sportsRulesPage();
    else if (page === 'sportsticker') await sportsTickerPage();
    else if (page === 'sportswait') await sportsWaitPage();
    else if (page === 'sportsfeed') await sportsFeedPage();
    else if (page === 'visitors') await visitorsPage();
    else if (page === 'promocodes') await promoCodesPage();
    else if (page === 'rain') await rainPage();
    else if (page === 'raffle') await rafflePage();
    else if (page === 'news') await newsPage();
    else if (page === 'chatsafety') await chatSafetyPage();
    else if (page === 'content') await contentPage();
    else if (page === 'seo') await seoPage();
    else if (page === 'bonuscost') await bonusCostPage();
    else if (page === 'gameperf') await gamePerfPage();
    else if (page === 'health') await healthPage();
    else if (page === 'security') await securityPage();
    else if (page === 'sitestatus') await siteStatusPage();
    else if (page === 'affiliates') await affiliatesPage();
    else if (page === 'alerts') await alertsPage();
    else if (page === 'tournaments') await toursPage();
    else if (page === 'risk') await riskPage(q);
    else if (page === 'footer') await footerPage();
    else if (page === 'hero') await heroPage();
    else if (page === 'retention') await retentionPage();
    else if (page === 'deposits') await depositsPage(q);
    else if (page === 'withdrawals') await withdrawalsPage(q);
    else if (page === 'cashrequests') await cashRequestsPage(q);
    else if (page === 'finance') await financePage();
    else if (page === 'performance' || page === 'ceo') await ceoPage();
    else if (page === 'bidevices') location.hash = '#/audience/devices';
    else if (page === 'audience') await audiencePage((['where', 'devices', 'games', 'time', 'visits'].includes(id ?? '') ? id : 'where') as AudTab);
    else if (page === 'breakdown') await breakdownPage();
    else if (page === 'cx') await cxPage(id === 'mood' || id === 'surveys' ? id : 'overview');
    else if (page === 'bigeo') await biGeoPage();
    else if (page === 'freespins') await freeSpinsPage();
    else if (page === 'packs') await packsAdminPage();
    else if (page === 'developers') await developersPage(ctx, id);
    else if (page === 'media') await mediaPage(ctx);
    else if (page === 'branding') await brandingPage(ctx);
    else if (page === 'team') await teamPage();
    else if (page === 'help') await helpCentrePage();
    else await dashboard();
  } catch (e) {
    host.innerHTML = `<div class="card empty">Could not load: ${esc(errMsg(e))}</div>`;
  } finally {
    host.classList.remove('loading');
  }
  helpPage = page!;
  let next = '';
  try {
    next = sessionStorage.getItem('slotzi.tourNext') ?? '';
    sessionStorage.removeItem('slotzi.tourNext');
  } catch {
    /* no tour */
  }
  if (next === page && HELP[page!]?.tour) setTimeout(() => runTour(HELP[page!]!.tour!), 300);
  else firstVisitHint(page!);
}

const title = (t: string) => ($('[data-title]').textContent = t);

// ------------------------------------------------------------------ help: the ? button, tours and the Help centre
let helpPage = 'dashboard';
/** the ? button: what this page is for, how to use it, the tour and the Help centre */
function openHelp() {
  const h = HELP[helpPage];
  const { panel, close } = modal(`<span class="kicker">Help · ${esc(h?.area ?? '')}</span><h3>${esc(h?.title ?? 'This page')}</h3>
    <p>${esc(h?.what ?? 'No help for this page yet.')}</p>
    ${h?.how?.length ? `<ul class="hp-how">${h.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="row-btns">${h?.tour?.length ? '<button class="btn gold sm" data-tour-go>Take the tour</button>' : ''}<a class="btn ghost sm" href="#/help" data-hp-all>Help centre</a></div>`);
  panel.querySelector('[data-tour-go]')?.addEventListener('click', () => {
    close();
    setTimeout(() => runTour(h!.tour!), 150);
  });
  panel.querySelector('[data-hp-all]')?.addEventListener('click', () => close());
}
/** the first time someone opens a page with a tour, a small offer to take it (once per page, per browser) */
function firstVisitHint(page: string) {
  document.querySelector('.tour-hint')?.remove();
  const h = HELP[page];
  if (!h?.tour?.length) return;
  const key = 'slotzi.toured.' + page;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    return;
  }
  const el = document.createElement('div');
  el.className = 'tour-hint';
  el.innerHTML = `<span>New to <b>${esc(h.title)}</b>? A 30-second tour shows what's where.</span><button class="btn gold sm" data-th-go>Show me</button><button class="btn ghost sm" data-th-x>No thanks</button>`;
  document.body.append(el);
  el.querySelector('[data-th-go]')!.addEventListener('click', () => (el.remove(), runTour(h.tour!)));
  el.querySelector('[data-th-x]')!.addEventListener('click', () => el.remove());
  setTimeout(() => el.remove(), 15_000);
}
/** System → Help centre: every page explained, searchable, and the glossary */
async function helpCentrePage() {
  title('Help centre');
  const groups = [...new Set(Object.values(HELP).map((h) => h.area))];
  page(`
    <div class="page-h"><p class="muted">Every page of the back office explained, and the words and numbers you'll meet. On any page, the ? button at the top explains that page and can show you around it.</p></div>
    <input class="hp-q" data-hpq placeholder="Search help, e.g. withdrawal, GGR, VIP Match" autocomplete="off">
    <div data-hpbody></div>`);
  const draw = (q: string) => {
    const m = (t: string) => !q || t.toLowerCase().includes(q.toLowerCase());
    const pages = Object.entries(HELP).filter(([, h]) => m(h.title) || m(h.what) || (h.how ?? []).some(m));
    const gl = GLOSSARY.filter(([t, d]) => m(t) || m(d));
    $('[data-hpbody]').innerHTML = `${groups.map((g) => {
      const list = pages.filter(([, h]) => h.area === g);
      return list.length ? `<h2 class="hp-g">${esc(g)}</h2><div class="hp-grid">${list.map(([id, h]) => `<article class="hp-card"><b>${esc(h.title)}</b><p>${esc(h.what)}</p>${h.how?.length ? `<ul class="hp-how">${h.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<div class="row-btns"><a class="btn ghost sm" href="#/${id}">Open the page</a>${h.tour?.length ? `<button class="btn ghost sm" data-hp-tour="${id}">Take the tour</button>` : ''}</div></article>`).join('')}</div>` : '';
    }).join('')}
      ${gl.length ? `<h2 class="hp-g">Words and numbers</h2><dl class="hp-gl">${gl.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>` : ''}
      ${!pages.length && !gl.length ? '<div class="card"><div class="empty small">Nothing matches. Try another word.</div></div>' : ''}`;
    $$('[data-hp-tour]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.hpTour!;
        try {
          sessionStorage.setItem('slotzi.tourNext', id);
        } catch {
          /* the tour just won't start */
        }
        location.hash = `#/${id}`;
      }),
    );
  };
  draw('');
  $<HTMLInputElement>('[data-hpq]').addEventListener('input', (e) => draw((e.target as HTMLInputElement).value.trim()));
}
const page = (html: string) => ($('[data-page]').innerHTML = html);
/** what the Developers and Media pages need from here */
const ctx: Ctx = { get api() { return api; }, call, can, operators: () => operators, games: () => games, title, page, icon: ic };

// ------------------------------------------------------------------ dashboard

function delta(cur: number, prev: number, goodUp = true) {
  if (!prev) return '<span class="delta muted">no prior data</span>';
  const d = (cur - prev) / Math.abs(prev);
  const up = d >= 0;
  const good = up === goodUp;
  return `<span class="delta ${good ? 'good' : 'bad'}">${up ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(1)}%<small> vs prior</small></span>`;
}

async function dashboard() {
  title('Snapshot');
  filterBar({ ops: true, games: true });
  const [d, shared] = await Promise.all([
    call<{ summary: Summary; previous: Agg; games: GameEntry[]; recent: Round[]; bigWins: Round[]; issues: Round[]; settings: Settings }>('dashboard', { from: filters.from, to: filters.to, operatorId: filters.operatorId || undefined, gameId: filters.gameId || undefined }),
    call<{ device: string; lastAt: number; players: { id: string; name: string; email?: string; flagged: boolean }[] }[]>('sharedDevices').catch(() => []),
  ]);
  const t = d.summary.totals;
  const p = d.previous;
  const rtp = rtpOf(t);
  const theo = theoOf(t);
  page(`
    ${shared.length ? `<div class="card shared-dev"><div class="card-h"><h2>Accounts sharing a device</h2><span class="muted small">They sit out rains until you look (Promotions &amp; VIP → Rain)</span></div>
      ${shared.map((g) => `<div class="sd-row"><div class="sd-who">${g.players.map((x) => `<a class="lnk" href="#/player/${encodeURIComponent(x.id)}">${esc(x.name)}</a>${x.email ? ` <span class="muted small">${esc(x.email)}</span>` : ''}`).join('<span class="muted"> · </span>')}<div class="muted small">Device ${esc(g.device)}… · last seen ${esc(new Date(g.lastAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</div></div>${can('players:write') ? `<button class="btn ghost sm" data-dev-ok="${esc(g.players.map((x) => x.id).join(','))}">Looks fine</button>` : ''}</div>`).join('')}
    </div>` : ''}
    ${d.issues.length ? `<div class="alert"><b>${d.issues.length} win${d.issues.length > 1 ? 's' : ''} not paid yet</b><span>The player won, but the wallet didn't confirm the payment. The casino retries every 15 seconds by itself, so this usually clears on its own. If it stays, press Retry now or open them to check.</span><a href="#/rounds?status=debited" class="btn sm ghost">Review</a>${can('wallet:adjust') ? '<button class="btn sm gold" data-retry>Retry now</button>' : ''}</div>` : ''}
    <section class="live" data-live>
      <div class="live-h"><h2><i class="live-dot"></i>Live</h2><span class="muted small" data-live-at>Loading…</span></div>
      <div class="kpis" data-live-kpis>${'<div class="kpi"><span>&nbsp;</span><b>…</b></div>'.repeat(6)}</div>
      <section class="cols2 live-cols">
        <div class="card"><div class="card-h"><h2>On the site now <span class="pill" data-live-count>…</span></h2><span class="muted small">Seen in the last 2 minutes</span></div><div data-live-who><div class="empty small">Loading…</div></div></div>
        <div class="card"><div class="card-h"><h2>The last hour</h2><span class="legend"><i style="background:${C.pos}"></i>Casino ahead<i style="background:${C.neg}"></i>Players ahead</span></div><div class="chart" data-live-hour></div><div class="muted small" data-live-pending></div></div>
      </section>
    </section>
    <div class="range-h"><h2>Selected range</h2><span class="muted small">Use the filters above</span></div>
    <section class="kpis">
      <div class="kpi hero-kpi"><span>GGR</span><b>${usd(t.ggr, true)}</b>${delta(t.ggr, p.ggr)}<small class="muted">Stakes minus wins, USD-equivalent</small></div>
      <div class="kpi"><span>Turnover</span><b>${usd(t.stake, true)}</b>${delta(t.stake, p.stake)}</div>
      <div class="kpi"><span>Rounds</span><b>${num(t.rounds, true)}</b>${delta(t.rounds, p.rounds)}</div>
      <div class="kpi"><span>Active players</span><b>${num(t.players)}</b>${delta(t.players, p.players)}</div>
      <div class="kpi"><span>Realised RTP</span><b>${pct(rtp)}</b><span class="delta ${Math.abs(rtp - theo) < 0.02 ? 'muted' : rtp > theo ? 'bad' : 'good'}">theoretical ${pct(theo)}</span></div>
      <div class="kpi"><span>Big wins</span><b>${num(t.bigWins)}</b><span class="delta muted">≥ ${d.settings.bigWinX}× bet</span></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>GGR by day</h2><span class="legend"><i style="background:${C.pos}"></i>Operator profit<i style="background:${C.neg}"></i>Player profit</span></div><div class="chart" data-ggr></div></div>
      <div class="card"><div class="card-h"><h2>RTP by day</h2><span class="legend"><i class="ln" style="border-color:${C.pos}"></i>Realised<i class="ln dash" style="border-color:${C.ref}"></i>Theoretical</span></div><div class="chart" data-rtp></div></div>
    </section>
    <section class="${ONE_OP ? '' : 'cols2'}">
      <div class="card"><div class="card-h"><h2>By game</h2><a href="#/reports" class="muted small">Full report →</a></div>${aggTable(d.summary.byGame.map((g) => ({ ...g, name: gameName(g.gameId), href: `#/games` })), t.stake)}</div>
      ${ONE_OP ? '' : `<div class="card"><div class="card-h"><h2>By operator</h2><a href="#/operators" class="muted small">Operators →</a></div>${aggTable(d.summary.byOperator.map((o) => ({ ...o, name: opName(o.operatorId), href: `#/operators/${o.operatorId}` })), t.stake)}</div>`}
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Live rounds</h2><a href="#/rounds" class="muted small">All rounds →</a></div>${roundsTable(d.recent.slice(0, 10), true)}</div>
      <div class="card"><div class="card-h"><h2>Big wins</h2><span class="muted small">latest</span></div>${d.bigWins.length ? roundsTable(d.bigWins.slice(0, 10), true) : '<div class="empty small">No big wins in recent rounds.</div>'}</div>
    </section>`);
  const fx = (v: number) => usd(v, true);
  barChart($('[data-ggr]'), d.summary.byDay.map((x) => ({ label: shortDay(x.day), value: x.ggr, sub: `${num(x.rounds)} rounds · turnover ${usd(x.stake, true)}` })), { fmt: (v) => usd(v), axisFmt: fx, name: 'GGR' });
  lineChart(
    $('[data-rtp]'),
    d.summary.byDay.map((x) => shortDay(x.day)),
    [
      { name: 'Realised', values: d.summary.byDay.map((x) => (x.stake ? (x.win / x.stake) * 100 : null)), color: C.pos },
      { name: 'Theoretical', values: d.summary.byDay.map((x) => (x.stake ? (x.expected / x.stake) * 100 : null)), color: C.ref, dashed: true },
    ],
    { fmt: (v) => `${v.toFixed(1)}%`, name: 'RTP by day', pad: 2 },
  );
  startLive();
  document.querySelectorAll<HTMLElement>('[data-dev-ok]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await call('clearSharedDevice', { ids: b.dataset.devOk!.split(',') });
        toast('Cleared: they can join rains again', 'ok');
        void dashboard();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-retry]')?.addEventListener('click', async () => {
    const r = await call<{ paid: number; pending: number }>('retryPending');
    toast(r.paid ? `Paid ${r.paid} of ${r.pending}` : 'Wallet still not answering. Will keep retrying.', r.paid ? 'ok' : 'info');
    void route();
  });
  bindRoundClicks();
}

// ------------------------------------------------------------------ live: who's on the site, and the money today

type LiveWho = { id: string; name: string; email?: string; vipLevel: number; device: 'phone' | 'desktop' | null; view: string | null; gameId: string | null; since: number; lastAt: number; last: { type: string; label: string; at: number; data: Record<string, unknown> } | null; visit: { rounds: number; stakeUsd: number; winUsd: number } };
type LiveDay = { stake: number; win: number; ggr: number; bonuses: number; ngr: number; deposits: number; depositCount: number; players: number; rounds: number };
type LiveMoney = { at: number; today: LiveDay; yesterday: LiveDay; minutes: { at: number; stake: number; ggr: number; rounds: number }[]; pending: { count: number; usd: number } };

const $usd = (v: number, compact = true) => usd(Math.round(v * M), compact);
/** like delta(), but against the same point yesterday */
function vsYesterday(cur: number, prev: number, goodUp = true) {
  if (!prev) return '<span class="delta muted">none by now yesterday</span>';
  const d = (cur - prev) / Math.abs(prev);
  const up = d >= 0;
  return `<span class="delta ${up === goodUp ? 'good' : 'bad'}">${up ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(1)}%<small> vs yesterday</small></span>`;
}
function whereOf(w: LiveWho) {
  if (w.gameId) return `<b>Playing ${esc(gameName(w.gameId))}</b>`;
  if (!w.view) return '<span class="muted">On the site</span>';
  const v = w.view;
  const label = LINK_VIEWS.find(([k]) => k === v)?.[1] ?? (v.startsWith('guide') ? 'Guides' : v === 'bets' ? 'My bets' : v === 'txs' ? 'Transactions' : v === 'settings' ? 'Settings' : v === 'favs' ? 'Favourites' : v === 'recent' ? 'Recent' : v.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase()));
  return `Browsing <b>${esc(label)}</b>`;
}
function lastOf(w: LiveWho) {
  const e = w.last;
  if (!e) return '<span class="muted">Nothing yet</span>';
  const d = e.data ?? {};
  const g = typeof d.gameId === 'string' ? ` · ${esc(gameName(d.gameId))}` : '';
  const amt = typeof d.amountUsd === 'number' ? ` · ${$usd(d.amountUsd, false)}` : typeof d.stakeUsd === 'number' ? ` · ${$usd(d.stakeUsd, false)} bet${typeof d.winUsd === 'number' && d.winUsd > 0 ? `, won ${$usd(d.winUsd, false)}` : ''}` : '';
  return `${esc(e.label)}${g}${amt}<div class="muted small">${ago(e.at)}</div>`;
}
const forOf = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60_000));
  return m < 1 ? 'just arrived' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
function liveWhoTable(rows: LiveWho[], msg = false, filtered = false) {
  if (!rows.length) return `<div class="empty small">${filtered ? 'No one on the site matches.' : 'Nobody is on the site right now. Players show here while they have it open.'}</div>`;
  // one line per player, fixed columns: long text is cut with … and shown in full on hover, so rows never grow
  // the last thing they did, short: a bet reads "$5 bet, won $9.90" (the game is already under Where)
  const lastText = (w: LiveWho) => {
    const e = w.last;
    if (!e) return '';
    const d = e.data ?? {};
    if (e.type === 'round.settled' && typeof d.stakeUsd === 'number') return `${$usd(d.stakeUsd)} bet, ${typeof d.winUsd === 'number' && d.winUsd > 0 ? `won ${$usd(d.winUsd)}` : 'lost'}`;
    return lastOf(w).replace(/<div class="muted small">.*<\/div>$/, '').replace(/<[^>]+>/g, '');
  };
  return `<div class="tbl-wrap"><table class="tbl live-tbl"><colgroup><col class="c-who"><col class="c-where"><col class="c-for"><col class="c-last"><col class="c-visit">${msg ? '<col class="c-act">' : ''}</colgroup>
    <thead><tr><th>Player</th><th>Where</th><th>Here for</th><th>Last action</th><th class="r" title="Staked this visit, and how the player stands (▲ up, ▼ down)">This visit</th>${msg ? '<th></th>' : ''}</tr></thead><tbody>
    ${rows
      .map((w) => {
        const net = w.visit.winUsd - w.visit.stakeUsd;
        const where = whereOf(w).replace(/<[^>]+>/g, '');
        const lt = lastText(w);
        return `<tr><td><div class="lv-who"><span class="lv-dev" title="${w.device === 'phone' ? 'Phone' : 'Desktop'}">${ic(w.device === 'phone' ? 'phone' : 'monitor')}</span><a class="lnk lv-name" href="#/players/${encodeURIComponent(w.id)}" title="${esc(w.name)}">${esc(w.name)}</a>${w.email ? '' : '<span class="pill">Visitor</span>'}</div></td>
          <td><span class="lv-cut" title="${esc(where)}">${whereOf(w)}</span></td>
          <td class="nowrap muted">${forOf(w.since)}</td>
          <td><span class="lv-cut" title="${w.last ? `${esc(lt)}, ${ago(w.last.at)}` : ''}">${w.last ? esc(lt) : '<span class="muted">Nothing yet</span>'}</span></td>
          <td class="r num nowrap">${w.visit.rounds ? `<b>${$usd(w.visit.stakeUsd, false)}</b> <span class="small ${net > 0 ? 'neg' : net < 0 ? 'pos' : 'muted'}" title="Player ${net > 0 ? 'up' : net < 0 ? 'down' : 'even'} ${$usd(Math.abs(net), false)} this visit">${net > 0 ? '▲' : net < 0 ? '▼' : '='} ${$usd(Math.abs(net), false)}</span>` : '<span class="muted">No bets</span>'}</td>
          ${msg ? `<td class="r"><button class="lv-msg" data-ln-msg="${esc(w.id)}" data-name="${esc(w.name)}" data-email="${esc(w.email ?? '')}" title="Message ${esc(w.name)}" aria-label="Message ${esc(w.name)}">${ic('mail')}</button></td>` : ''}</tr>`;
      })
      .join('')}</tbody></table></div>`;
}
function liveKpis(m: LiveMoney) {
  const t = m.today;
  const y = m.yesterday;
  const rtp = t.stake ? t.win / t.stake : 0;
  return `<div class="kpi hero-kpi"><span>GGR today</span><b class="${t.ggr < 0 ? 'neg' : ''}">${$usd(t.ggr)}</b>${vsYesterday(t.ggr, y.ggr)}<small class="muted">Stakes minus wins</small></div>
    <div class="kpi"><span>Net revenue today</span><b class="${t.ngr < 0 ? 'neg' : ''}">${$usd(t.ngr)}</b>${vsYesterday(t.ngr, y.ngr)}<small class="muted">After ${$usd(t.bonuses)} bonuses</small></div>
    <div class="kpi"><span>Turnover today</span><b>${$usd(t.stake)}</b>${vsYesterday(t.stake, y.stake)}<small class="muted">${num(t.rounds, true)} rounds · RTP ${t.stake ? pct(rtp) : '–'}</small></div>
    <div class="kpi"><span>Deposits today</span><b>${$usd(t.deposits)}</b>${vsYesterday(t.deposits, y.deposits)}<small class="muted">${num(t.depositCount)} deposit${t.depositCount === 1 ? '' : 's'}</small></div>
    <div class="kpi"><span>Bonuses paid today</span><b>${$usd(t.bonuses)}</b>${vsYesterday(t.bonuses, y.bonuses, false)}<small class="muted">Rewards, rakeback, rain, missions</small></div>
    <div class="kpi"><span>Players today</span><b>${num(t.players)}</b>${vsYesterday(t.players, y.players)}<small class="muted">Played for real money</small></div>`;
}
/** replace an element's content only when it actually changed (no flicker on a live refresh) */
function setHtml(el: Element, html: string) {
  const h = el as HTMLElement;
  if (h.dataset.html === html) return;
  h.dataset.html = html;
  h.innerHTML = html;
}
/** Player 360: are they on the site right now, where, and how the visit is going; checked every 10 s */
let p3Timer: ReturnType<typeof setInterval> | undefined;
function startPlayerLive(id: string) {
  if (p3Timer) clearInterval(p3Timer);
  const tick = async () => {
    const host = document.querySelector<HTMLElement>('[data-p3-live]');
    if (!host) return void (clearInterval(p3Timer), (p3Timer = undefined));
    if (document.hidden) return;
    try {
      const who = await call<{ players: LiveWho[] }>('liveNow');
      if (!host.isConnected) return;
      const w = who.players.find((x) => x.id === id);
      if (!w) return setHtml(host, `<span class="p3-off"><i></i>Not on the site right now</span>`);
      const net = w.visit.winUsd - w.visit.stakeUsd;
      setHtml(host, `<span class="p3-on"><i class="live-dot"></i>On the site now</span><span>${whereOf(w)}</span><span class="muted">${w.device === 'phone' ? 'Phone' : w.device === 'desktop' ? 'Desktop' : ''} · here ${forOf(w.since)}</span>
        <span class="muted">Last: ${w.last ? `${esc(w.last.label)} ${ago(w.last.at)}` : '—'}</span>${w.visit.rounds ? `<span>This visit ${$usd(w.visit.stakeUsd, false)} staked · <b class="${net > 0 ? 'neg' : net < 0 ? 'pos' : ''}">player ${net > 0 ? 'up' : net < 0 ? 'down' : 'even'}${net ? ` ${$usd(Math.abs(net), false)}` : ''}</b></span>` : ''}`);
    } catch {
      /* next time */
    }
  };
  void tick();
  p3Timer = setInterval(() => void tick(), 10_000);
}
let liveTimer: ReturnType<typeof setInterval> | undefined;
function startLive() {
  if (liveTimer) clearInterval(liveTimer);
  let busy = false;
  const tick = async () => {
    const host = document.querySelector('[data-live]');
    if (!host) {
      clearInterval(liveTimer);
      liveTimer = undefined;
      return;
    }
    if (document.hidden || busy) return;
    busy = true;
    try {
      // the 10 biggest visits on the dashboard; Live now has everyone
      const [who, money] = await Promise.all([call<{ at: number; total: number; players: LiveWho[] }>('liveNow', { sort: 'stake', limit: 10 }), call<LiveMoney>('liveMoney')]);
      if (!host.isConnected) return;
      // only redraw what changed, so nothing flickers between updates
      setHtml($('[data-live-kpis]'), liveKpis(money));
      setHtml($('[data-live-who]'), liveWhoTable(who.players));
      $('[data-live-count]').textContent = num(who.total ?? who.players.length);
      $('[data-live-at]').textContent = `Today so far (UTC) · updated ${new Date(money.at).toLocaleTimeString('en-GB')} · every 5 s`;
      const hourKey = JSON.stringify(money.minutes.map((x) => [x.ggr, x.rounds]));
      const hourEl = $('[data-live-hour]');
      if (hourEl.dataset.key !== hourKey) {
        hourEl.dataset.key = hourKey;
        barChart(
        $('[data-live-hour]'),
        money.minutes.map((x) => ({ label: new Date(x.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), value: x.ggr, sub: `${num(x.rounds)} rounds · turnover ${$usd(x.stake, false)}` })),
        { fmt: (v) => $usd(v, false), axisFmt: (v) => $usd(v), name: 'GGR a minute', height: 170 },
        );
      }
      $('[data-live-pending]').innerHTML = money.pending.count ? `${num(money.pending.count)} deposit${money.pending.count === 1 ? '' : 's'} on the way (${$usd(money.pending.usd, false)}): they count once confirmed.` : '';
    } catch (e) {
      const at = document.querySelector('[data-live-at]');
      if (at) at.textContent = `Couldn't update: ${errMsg(e)}`;
    } finally {
      busy = false;
    }
  };
  void tick();
  liveTimer = setInterval(() => void tick(), 5000);
}

function aggTable(rows: (Agg & { name: string; href: string })[], totalStake: number) {
  if (!rows.length) return '<div class="empty small">No activity in this range.</div>';
  return `<table class="tbl"><thead><tr><th>Name</th><th class="r">Turnover</th><th class="r">GGR</th><th class="r">RTP</th><th class="r">Rounds</th></tr></thead><tbody>
    ${rows
      .map(
        (r) => `<tr><td><a href="${r.href}" class="lnk">${esc(r.name)}</a><div class="share"><i style="width:${totalStake ? Math.max(2, (r.stake / totalStake) * 100) : 0}%"></i></div></td>
        <td class="r num">${usd(r.stake, true)}</td><td class="r num ${r.ggr < 0 ? 'neg' : ''}">${usd(r.ggr, true)}</td><td class="r num">${pct(rtpOf(r))}</td><td class="r num">${num(r.rounds, true)}</td></tr>`,
      )
      .join('')}</tbody></table>`;
}

function roundsTable(rows: Round[], compact = false) {
  if (!rows.length) return '<div class="empty small">No rounds.</div>';
  return `<table class="tbl click"><thead><tr><th>Time</th>${compact ? '' : '<th>Round</th><th>Operator</th>'}<th>Game</th><th>Player</th><th class="r">Bet</th><th class="r">Win</th><th class="r">×</th>${compact ? '' : '<th>Status</th>'}</tr></thead><tbody>
    ${rows
      .map(
        (r) => `<tr data-round="${esc(r.id)}"><td class="muted nowrap">${compact ? ago(r.createdAt) : dateTime(r.createdAt)}</td>${compact ? '' : `<td class="mono">${esc(r.id.slice(0, 14))}…</td><td>${esc(opName(r.operatorId))}</td>`}
        <td>${esc(gameName(r.gameId))}${r.mode !== 'base' ? ' <span class="pill buy">buy</span>' : ''}</td><td class="mono small">${esc(r.playerId.split(':')[1] ?? r.playerId)}</td>
        <td class="r num">${money(r.stake, r.currency)}</td><td class="r num ${r.win > r.stake ? 'pos' : ''}">${money(r.win, r.currency)}</td><td class="r num">${mult(r.payoutX)}</td>${compact ? '' : `<td>${statusPill(r.status)}</td>`}</tr>`,
      )
      .join('')}</tbody></table>`;
}

const STATUS_NAMES: Record<'suspended' | 'excluded' | 'closed', string> = { suspended: 'Suspended', excluded: 'Self-excluded', closed: 'Closed' };

/** Player 360 → Bets: the filters, kept while you move between tabs on the same player */
const betF = { player: '', idLike: '', game: '', from: '', to: '', result: '', mode: '', off: 0 };
const localInput = (t: number) => {
  const d = new Date(t - new Date(t).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};
function bindBetFilters(playerId: string) {
  if (betF.player !== playerId) Object.assign(betF, { player: playerId, idLike: '', game: '', from: '', to: '', result: '', mode: '', off: 0 });
  const form = $<HTMLFormElement>('[data-bf]');
  const read = () => {
    const f = new FormData(form);
    for (const k of ['idLike', 'game', 'from', 'to', 'result', 'mode'] as const) betF[k] = String(f.get(k) ?? '').trim();
    betF.off = 0;
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    read();
    void loadBets();
  });
  form.querySelector('[data-bf-reset]')!.addEventListener('click', () => {
    Object.assign(betF, { idLike: '', game: '', from: '', to: '', result: '', mode: '', off: 0 });
    form.reset();
    form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select').forEach((i) => (i.value = ''));
    void loadBets();
  });
  form.querySelectorAll<HTMLElement>('[data-bf-quick]').forEach((b) =>
    b.addEventListener('click', () => {
      const span = { '1h': 3_600_000, '24h': 86_400_000, '7d': 7 * 86_400_000 }[b.dataset.bfQuick as '1h' | '24h' | '7d'];
      (form.elements.namedItem('from') as HTMLInputElement).value = localInput(Date.now() - span);
      (form.elements.namedItem('to') as HTMLInputElement).value = '';
      read();
      void loadBets();
    }),
  );
  void loadBets();
}
/** long tables a page at a time: any <table data-paged="25"> on screen gets Previous / Next under it */
function pageTable(t: HTMLTableElement) {
  if (t.dataset.pagedOn) return;
  t.dataset.pagedOn = '1';
  const per = Number(t.dataset.paged) || 25;
  const rows = [...(t.tBodies[0]?.rows ?? [])];
  if (rows.length <= per) return;
  const nav = document.createElement('div');
  nav.className = 'pager tpg';
  t.after(nav);
  let pg = 0;
  const pages = Math.ceil(rows.length / per);
  const show = () => {
    rows.forEach((r, i) => (r.hidden = i < pg * per || i >= (pg + 1) * per));
    nav.innerHTML = `<span class="muted small">${num(pg * per + 1)}–${num(Math.min(rows.length, (pg + 1) * per))} of ${num(rows.length)}</span><span class="tpg-b"><button type="button" class="btn ghost sm" data-tpg="-1" ${pg === 0 ? 'disabled' : ''}>Previous</button><span class="muted small">${pg + 1} / ${pages}</span><button type="button" class="btn ghost sm" data-tpg="1" ${pg >= pages - 1 ? 'disabled' : ''}>Next</button></span>`;
  };
  nav.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-tpg]');
    if (!b || b.disabled) return;
    pg = Math.min(pages - 1, Math.max(0, pg + Number(b.dataset.tpg)));
    show();
    const top = t.getBoundingClientRect().top;
    if (top < 0) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  show();
}
new MutationObserver(() => document.querySelectorAll<HTMLTableElement>('table[data-paged]:not([data-paged-on])').forEach(pageTable)).observe(document.documentElement, { childList: true, subtree: true });

/** 1st, 2nd, 3rd, 11th, 21st */
const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

// ---------------------------------------------------------------- Player 360 → Timeline
type TlRow = { id: string; at: number; group: string; label: string; detail: string; amount?: number; currency?: string; roundId?: string; by?: string; e?: PlayerEvent };
const TL_GROUPS: [string, string][] = [['', 'Everything'], ['Money', 'Money'], ['Play', 'Play'], ['Loyalty', 'Rewards'], ['Account', 'Account'], ['Messages', 'Messages'], ['Chat', 'Chat'], ['Staff', 'Staff'], ['Lobby', 'Browsing']];
const tlF = { player: '', q: '', from: '', to: '', group: '', rounds: false };
let tlRows: TlRow[] = [];
let tlNext: number | null = null;
function bindTimeline(id: string, name: string) {
  if (tlF.player !== id) Object.assign(tlF, { player: id, q: '', from: '', to: '', group: '', rounds: false });
  const form = $<HTMLFormElement>('[data-tlf]');
  const read = () => {
    const f = new FormData(form);
    tlF.q = String(f.get('q') ?? '').trim();
    tlF.from = String(f.get('from') ?? '');
    tlF.to = String(f.get('to') ?? '');
    tlF.rounds = f.get('rounds') === 'on';
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    read();
    void loadTimeline(id, false);
  });
  form.querySelector<HTMLInputElement>('[name="rounds"]')!.addEventListener('change', () => {
    read();
    void loadTimeline(id, false);
  });
  $('[data-page]').querySelectorAll<HTMLElement>('[data-tlg]').forEach((b) =>
    b.addEventListener('click', () => {
      tlF.group = b.dataset.tlg ?? '';
      $('[data-page]').querySelectorAll<HTMLElement>('[data-tlg]').forEach((x) => x.classList.toggle('on', x === b));
      read();
      void loadTimeline(id, false);
    }),
  );
  $('[data-tl-csv]').addEventListener('click', () => {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [['When', 'Group', 'What', 'Detail', 'Amount', 'Round', 'By'].join(',')].concat(
      tlRows.map((r) => [new Date(r.at).toISOString(), r.group, tlLabel(r), tlDetail(r), r.amount != null ? (r.amount / M).toFixed(2) : '', r.roundId ?? '', r.by ?? ''].map((x) => cell(String(x))).join(',')),
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `${slugify(name) || 'player'}-timeline.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  void loadTimeline(id, false);
}
const tlLabel = (r: TlRow) => (r.e ? eventTypes[r.e.type]?.label ?? r.e.type : r.group === 'Staff' || r.group === 'Account' ? actionName(r.label) : r.label);
const tlDetail = (r: TlRow) => (r.e ? eventDetail(r.e) : r.detail);
async function loadTimeline(id: string, more: boolean) {
  const box = $('[data-tl]');
  const ts = (v: string, end = false) => (v ? new Date(v).getTime() + (end ? 59_999 : 0) : undefined);
  if (!more) box.innerHTML = '<div class="empty small">Loading the timeline…</div>';
  let r: { rows: TlRow[]; next: number | null };
  try {
    const to = ts(tlF.to, true);
    r = await call('playerTimeline', { id, group: tlF.group || undefined, q: tlF.q || undefined, from: ts(tlF.from), before: more ? tlNext ?? undefined : to ? to + 1 : undefined, rounds: tlF.rounds, limit: 150 });
  } catch (er) {
    box.innerHTML = `<div class="empty small">${esc(errMsg(er))}</div>`;
    return;
  }
  if (!box.isConnected) return;
  tlRows = more ? tlRows.concat(r.rows) : r.rows;
  tlNext = r.next;
  const filtered = !!(tlF.q || tlF.from || tlF.to || tlF.group);
  // one row per thing that happened; a day line whenever the date changes, so "what happened on Tuesday night" is a scroll away
  let lastDay = '';
  const body = tlRows
    .map((x) => {
      const day = new Date(x.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const head = day !== lastDay ? `<tr class="tl-day"><td colspan="5">${esc(day)}</td></tr>` : '';
      lastDay = day;
      const amt = x.amount != null ? `<span class="${x.amount < 0 ? 'neg' : 'pos'}">${x.amount < 0 ? '−' : '+'}${money(Math.abs(x.amount), x.currency ?? 'USD')}</span>` : '';
      const round = x.roundId ? `<button type="button" class="btn ghost xs" data-round="${esc(x.roundId)}">Round</button>` : '';
      return `${head}<tr><td class="nowrap muted" title="${esc(dateTime(x.at))}">${new Date(x.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td><td><span class="ev-k g-${esc(x.group.toLowerCase())}">${esc(tlLabel(x))}</span></td><td class="small">${esc(tlDetail(x))}${x.by ? ` <span class="muted">· by ${esc(x.by)}</span>` : ''}</td><td class="r num">${amt}</td><td class="r">${round}</td></tr>`;
    })
    .join('');
  box.innerHTML = tlRows.length
    ? `<table class="tbl tl-tbl"><thead><tr><th>Time</th><th>What</th><th>Detail</th><th class="r">Amount</th><th></th></tr></thead><tbody>${body}</tbody></table>
      <div class="pager"><span class="muted small">${num(tlRows.length)} ${tlRows.length === 1 ? 'entry' : 'entries'}${filtered ? ' match' : ''}${tlF.rounds ? '' : '. Rounds are hidden: tick “Every round too”, or use the Bets tab'}</span>${tlNext ? '<button type="button" class="btn ghost sm" data-tl-more>Load older</button>' : ''}</div>`
    : `<div class="empty small">${filtered ? 'Nothing matches. Try fewer words, or clear the dates.' : 'Nothing recorded yet.'}</div>`;
  box.querySelector('[data-tl-more]')?.addEventListener('click', () => void loadTimeline(id, true));
  bindRoundClicks();
}

async function loadBets() {
  const box = $('[data-bets]');
  const size = 50;
  const ts = (v: string, end = false) => (v ? new Date(v).getTime() + (end ? 59_999 : 0) : undefined);
  const r = await call<{ total: number; rows: Round[] }>('rounds', {
    playerId: betF.player,
    gameId: betF.game || undefined,
    idLike: betF.idLike || undefined,
    result: betF.result || undefined,
    playMode: betF.mode || undefined,
    fromTs: ts(betF.from),
    toTs: ts(betF.to, true),
    offset: betF.off,
    limit: size,
  });
  if (!box.isConnected) return;
  const filtered = !!(betF.idLike || betF.game || betF.from || betF.to || betF.result || betF.mode);
  const nav = r.total > size
    ? `<div class="pager">${betF.off > 0 ? '<button class="btn ghost sm" data-bp="-1">← Newer</button>' : ''}<span class="muted small">${betF.off + 1}–${Math.min(r.total, betF.off + size)} of ${num(r.total)}</span>${betF.off + size < r.total ? '<button class="btn ghost sm" data-bp="1">Older →</button>' : ''}</div>`
    : '';
  box.innerHTML = `<div class="p3-bcount muted small">${num(r.total)} ${r.total === 1 ? 'bet' : 'bets'}${filtered ? ' match these filters' : ''}</div>${r.rows.length ? roundsTable(r.rows) : `<div class="empty small">${filtered ? 'No bets match these filters.' : 'No bets yet.'}</div>`}${nav}`;
  box.querySelectorAll<HTMLElement>('[data-bp]').forEach((b) =>
    b.addEventListener('click', () => {
      betF.off = Math.max(0, betF.off + Number(b.dataset.bp) * size);
      void loadBets();
    }),
  );
}

function bindRoundClicks() {
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-round]');
    if (tr && !(e.target as HTMLElement).closest('a')) void roundModal(tr.dataset.round!);
  };
}

// ------------------------------------------------------------------ round detail

async function roundModal(id: string) {
  const { round: r, txs } = await call<{ round: Round; txs: Tx[] }>('round', { id });
  const { panel } = modal(
    `<span class="kicker">Round</span><h2 class="mono">${esc(r.id)}</h2>
    <dl class="dl">
      ${[
        ['Game', `${esc(gameName(r.gameId))} · ${r.mode === 'base' ? 'Base' : r.mode === 'bonusBuy' ? 'Bonus buy' : `Buy · ${r.mode}`}`],
        ['Operator', esc(opName(r.operatorId))],
        ['Player', `<a class="lnk" href="#/players/${encodeURIComponent(r.playerId)}">${esc(r.playerId)}</a>`],
        ['Status', statusPill(r.status) + (r.error ? ` <span class="muted small">${esc(r.error)}</span>` : '')],
        ['Time', dateTime(r.createdAt)],
        ['Bet', money(r.bet, r.currency)],
        ['Stake', money(r.stake, r.currency)],
        ['Win', `${money(r.win, r.currency)} · ${mult(r.payoutX)}`],
        ['Book', `#${r.bookId} · RTP variant ${esc(r.rtpVariant)}`],
        ['Server seed hash', `<code>${esc(r.serverSeedHash)}</code>`],
        ['Client seed · nonce', `<code>${esc(r.clientSeed)}</code> · ${r.nonce}`],
        ['Ticket', `<code>${r.ticket}</code>`],
        ...(r.freeRound ? [['Free spin', `campaign <b>${esc(r.freeRound.campaignId)}</b> · <span class="mono small">${esc(r.freeRound.grantId)}</span>`]] : []),
        ...(r.resolution ? [['Finished by', `${esc(r.resolution.action)} · ${esc(r.resolution.by)} · ${dateTime(r.resolution.at)}${r.resolution.reason ? `<div class="muted small">${esc(r.resolution.reason)}</div>` : ''}`]] : []),
      ]
        .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
        .join('')}
    </dl>
    <h3>Wallet transactions</h3>
    <table class="tbl"><thead><tr><th>Tx</th><th>Type</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>
    ${txs.map((t) => `<tr><td class="mono small">${esc(t.id)}</td><td>${esc(t.type)}</td><td class="r num">${money(t.amount, t.currency)}</td><td>${statusPill(t.status)}${t.error ? ` <span class="muted small">${esc(t.error)}</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No transactions (fun mode)</td></tr>'}
    </tbody></table>
    <div class="row-btns"><button class="btn gold sm" data-replay>Replay round</button><button class="btn ghost sm" data-verify>Verify fairness</button>
      ${(r.status === 'open' || r.status === 'debited') && can('rgs:write') ? '<button class="btn ghost sm" data-res="complete">Complete</button><button class="btn danger sm" data-res="void">Void</button>' : ''}</div>
    <div data-vres></div>`,
    { wide: true },
  );
  panel.querySelectorAll<HTMLElement>('[data-res]').forEach((b) =>
    b.addEventListener('click', () => {
      $$('.modal').forEach((m) => m.remove());
      resolveDialog(r, b.dataset.res as 'complete' | 'void', () => void route());
    }),
  );
  panel.querySelector('[data-replay]')!.addEventListener('click', () => void replayModal(id));
  panel.querySelector('[data-verify]')!.addEventListener('click', async () => {
    const v = await call<{ ok: boolean; reason?: string; ticket?: number; bookId?: number; revealed: boolean; serverSeed?: string }>('verifyRound', { id });
    panel.querySelector('[data-vres]')!.innerHTML = v.ok
      ? `<div class="vres ok"><b>✓ Verified.</b> Recomputed ticket ${v.ticket} selects book #${v.bookId}, the one that was paid. ${v.revealed ? `Seed was revealed to the player: <code>${esc(v.serverSeed)}</code>` : 'Checked against the active server seed (not revealed to the player yet).'}</div>`
      : `<div class="vres bad"><b>✗ ${esc(v.reason ?? 'Mismatch')}</b></div>`;
  });
}

// ------------------------------------------------------------------ replay: the round as it played, and who played it

type RoundCtx = {
  round: Round;
  game?: { id: string; name: string; studio: string };
  player?: { id: string; externalId: string; name: string; email?: string; createdAt: number; lastSeenAt: number; blocked: boolean; test: boolean; tags: string[]; vipName: string; rounds: number; stakeUsd: number; wonUsd: number };
  where?: { from: 'session' | 'signin'; at: number; ip?: string; country?: string; city?: string; region?: string; tz?: string; lang?: string; screen?: string; kind?: string; model?: string; os?: string; browser?: string; label?: string; deviceId?: string; sharedWith: number };
  mode: string;
};
const countryName = (cc?: string) => {
  if (!cc) return '';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) ?? cc;
  } catch {
    return cc;
  }
};
async function replayModal(id: string) {
  const [ctx, rec] = await Promise.all([call<RoundCtx>('roundContext', { id }), call<RoundRec>('roundRecord', { id })]);
  const r = ctx.round, p = ctx.player, w = ctx.where;
  const row = (k: string, v: string | undefined | false) => (v ? `<div class="rp-kv"><span>${k}</span><b>${v}</b></div>` : '');
  const place = w ? [w.city, w.region && w.region !== w.city ? w.region : '', countryName(w.country)].filter(Boolean).join(', ') : '';
  const device = w ? [w.kind, w.model && w.model !== w.kind ? w.model : ''].filter(Boolean).join(' · ') || w.label : '';
  const stage = rec.kind === 'game'
    ? `<div class="rp-frame"><iframe src="${esc(onThisSite(rec.launchUrl!))}" title="Round replay" allow="autoplay; fullscreen"></iframe><span class="rp-badge"><i></i>Recorded round</span></div>
       <p class="rp-cap">The game plays this round back exactly as it landed, then stops. Spinning again inside it doesn’t bet: it plays the same round.</p>`
    : rec.ok ? recordStage(rec) : `<div class="vres bad"><b>Can't rebuild this round:</b> ${esc(rec.reason ?? 'the record doesn’t match')}</div>`;
  const { panel } = modal(
    `<span class="kicker">Replay</span><h2>${esc(ctx.game?.name ?? r.gameId)} <span class="muted mono small">${esc(r.id)}</span></h2>
    <div class="rp">
      <div class="rp-stage">${stage}
        <div class="rp-sum">${[['Bet', money(r.bet, r.currency)], ['Win', money(r.win, r.currency)], ['Multiplier', mult(r.payoutX)], ['Played', dateTime(r.createdAt)], ['Mode', r.playMode === 'real' ? 'Real money' : r.playMode === 'fun' ? 'Demo' : esc(r.playMode)]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
        <button class="btn ghost xs rp-again" data-rp-again>Play again</button>
      </div>
      <aside class="rp-side">
        <section><h3>Player</h3>
          ${p ? `<a class="rp-who" href="#/players/${encodeURIComponent(p.id)}"><i>${esc(p.name.slice(0, 1).toUpperCase())}</i><span><b>${esc(p.name)}</b><small>${esc(p.email ?? 'Visitor (no account)')}</small></span></a>
          <div class="rp-tags">${[`<span class="pill">${esc(p.vipName)}</span>`, p.blocked ? '<span class="pill bad">Blocked</span>' : '', p.test ? '<span class="pill">Test account</span>' : '', ...p.tags.slice(0, 4).map((t) => `<span class="pill ${t === 'shared-device' ? 'warn' : ''}">#${esc(t)}</span>`)].join('')}</div>
          ${row('Joined', `${new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`)}${row('Last seen', ago(p.lastSeenAt))}${row('Rounds played', num(p.rounds))}${row('Staked · won', `${$usd(p.stakeUsd, false)} · ${$usd(p.wonUsd, false)}`)}` : '<div class="empty small">Player not found.</div>'}
        </section>
        <section><h3>Where they played from</h3>
          ${w ? `${row('Location', esc(place) || '<span class="muted">Not known</span>')}
            ${row('IP address', w.ip ? `<span class="mono">${esc(w.ip)}</span> <button class="btn ghost xs" data-copy="${esc(w.ip)}">Copy</button>` : '<span class="muted">Not recorded</span>')}
            ${row('Device', esc(device || '—'))}${row('System', w.os && esc(w.os))}${row('Browser', w.browser && esc(w.browser))}
            ${row('Screen', w.screen && esc(w.screen))}${row('Language', w.lang && esc(w.lang))}${row('Time zone', w.tz && esc(w.tz))}
            ${w.sharedWith ? `<div class="rp-warn">This device has also signed in to ${w.sharedWith} other account${w.sharedWith === 1 ? '' : 's'}.</div>` : ''}
            <p class="muted small">${w.from === 'session' ? `Recorded when they opened the game, ${dateTime(w.at)}.` : `From their latest sign-in (${dateTime(w.at)}): this round's game session didn't record its own.`}${api.kind === 'browser' && !w.ip ? ' The browser demo can’t see IP addresses or locations; the live server records both.' : ''}</p>`
            : '<div class="empty small">Not recorded for this round.</div>'}
        </section>
      </aside>
    </div>`,
    { wide: true },
  );
  panel.classList.add('rp-modal');
  panel.querySelectorAll<HTMLElement>('[data-copy]').forEach((b) => b.addEventListener('click', () => void navigator.clipboard?.writeText(b.dataset.copy!).then(() => toast('Copied', 'ok'))));
  panel.querySelector('[data-rp-again]')?.addEventListener('click', () => {
    const fr = panel.querySelector<HTMLIFrameElement>('.rp-frame iframe');
    if (fr) return void (fr.src = fr.src);
    const st = panel.querySelector<HTMLElement>('.rp-rec');
    if (!st) return;
    const html = st.outerHTML;
    st.outerHTML = html;
  });
}

// ------------------------------------------------------------------ games

async function gamesPage() {
  title('Games');
  const s = await call<Summary>('summary', { from: daysAgo(29), to: today() });
  games = await call<GameEntry[]>('games');
  const by = new Map(s.byGame.map((g) => [g.gameId, g]));
  page(`<div class="game-list">${games
    .map((g) => {
      const a = by.get(g.id);
      return `<div class="card game-row">
        <div class="g-art">${g.thumb ? `<img src="../${esc(g.thumb)}" alt="">` : `<div class="g-gen">${esc(g.name)}</div>`}</div>
        <div class="g-main">
          <div class="g-title"><h2>${esc(g.name)}</h2>${statusPill(g.status)}</div>
          <p class="muted">${esc(g.description)}</p>
          <div class="facts">
            <span><small>RTP</small>${Object.entries(g.rtpVariants).map(([k, v]) => `${pct(v)}<em>${esc(k)}</em>`).join(' ')}</span>
            <span><small>Volatility</small>${esc(g.volatility)}</span><span><small>Max win</small>${mult(g.maxWinX)}</span>
            <span><small>Grid</small>${esc(g.grid)}</span><span><small>Bonus buy</small>${g.bonusBuyCost ? g.bonusBuyCost + '×' : '—'}</span><span><small>Released</small>${esc(g.releasedAt)}</span>
          </div>
        </div>
        <div class="g-stats">
          <div><small>Turnover 30d</small><b>${usd(a?.stake ?? 0, true)}</b></div>
          <div><small>GGR 30d</small><b class="${(a?.ggr ?? 0) < 0 ? 'neg' : ''}">${usd(a?.ggr ?? 0, true)}</b></div>
          <div><small>Realised RTP</small><b>${a ? pct(rtpOf(a)) : '—'}</b></div>
          <div><small>Rounds</small><b>${num(a?.rounds ?? 0, true)}</b></div>
        </div>
        <div class="g-acts">
          ${can('games:write') ? `<label class="g-status">Status<select data-gstatus="${esc(g.id)}">${['live', 'development', 'disabled'].map((x) => `<option ${x === g.status ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` : '<span class="g-status"></span>'}
          <a class="btn ghost sm" href="#/par/${esc(g.id)}">${ic('par')}PAR sheet</a>
          <a class="btn ghost sm" href="../${esc(g.url)}" target="_blank">Open demo</a>
        </div>
      </div>`;
    })
    .join('')}</div>
    <p class="muted small">Disabling a game stops new sessions and spins for every operator straight away. Per-operator switches are on each operator's page.</p>`);
  $$<HTMLSelectElement>('[data-gstatus]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      try {
        await call('updateGame', { id: sel.dataset.gstatus, patch: { status: sel.value } });
        toast(`${gameName(sel.dataset.gstatus!)} is now ${sel.value}`, 'ok');
        void gamesPage();
      } catch (e) {
        toast(errMsg(e), 'err');
      }
    }),
  );
}

// ------------------------------------------------------------------ PAR sheets
type Ex = { cost: number; rtp: number; hitRate: number; sd: number; maxX: number; maxOdds: number | string; buckets: { name: string; rounds: number; rtpShare: number }[] };
type Mc = { rounds: number; rtp: number; z: number; pass: boolean };
type ParGame = any; // the shape differs per kind; see tools/maths/par.ts
let parData: { generatedAt: string; games: ParGame[] } | null = null;
let workbooks: Record<string, string> | null = null;
/** the workbooks ship as base64 inside one JSON, so any static host can serve them */
async function downloadXlsx(id: string, name: string) {
  try {
    workbooks ??= await (await fetch('../par/workbooks.json', { cache: 'no-cache' })).json();
    const b64 = workbooks![id];
    if (!b64) return toast('No workbook for this game yet', 'info');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = `${brandName} PAR - ${name}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) {
    toast(errMsg(e), 'err');
  }
}
const volOf = (sd: number) => (sd < 1.5 ? 'Low' : sd < 4 ? 'Medium' : sd < 10 ? 'High' : 'Very high');
const odds = (p: number) => (p > 0 ? `1 in ${(1 / p).toLocaleString('en', { maximumFractionDigits: 1 / p >= 100 ? 0 : 1 })}` : '—');
const range = (xs: number[], f: (x: number) => string) => {
  const lo = Math.min(...xs), hi = Math.max(...xs);
  // equal once formatted (e.g. 99.00% and 99.00%): one value
  return Math.abs(hi - lo) < 1e-6 || f(lo) === f(hi) ? f(lo) : `${f(lo)}–${f(hi)}`;
};
const kindLabel: Record<string, string> = { slot: 'Video slot', scratch: 'Scratch card', original: 'Original', table: 'Table game' };

/** the headline numbers of one game, whatever its kind */
function parHead(g: ParGame) {
  if (g.kind === 'slot') {
    const b = g.modes.find((m: any) => m.mode === 'base');
    return { rtp: pct(g.totalRtp ?? b.exact.rtp), hit: odds(b.exact.hitRate), vol: volOf(b.exact.sd), max: mult(g.maxWinX), ok: g.modes.every((m: any) => m.mc.pass && !m.integrity.mismatched) };
  }
  if (g.kind === 'scratch') return { rtp: pct(g.exact.rtp), hit: odds(g.exact.hitRate), vol: volOf(g.exact.sd), max: mult(g.maxWinX), ok: g.mc.pass };
  if (g.kind === 'table') return { rtp: pct(g.reference.rtp), hit: pct(g.reference.won, 1) + ' won', vol: 'Low', max: mult(g.maxWinX), ok: g.engineMc.pass };
  if (g.id === 'crash') return { rtp: pct(1 - g.houseEdge), hit: pct(g.strategies.find((x: any) => x.target === 2).winChance, 1) + ' at 2×', vol: 'By target', max: mult(g.maxX), ok: g.mc.every((m: any) => m.pass) };
  if (g.id === 'chicken') {
    const all = g.difficulties.flatMap((d: any) => d.ladder);
    return { rtp: range(all.map((l: any) => l.rtp), (x) => pct(x)), hit: 'By lane', vol: 'By difficulty', max: mult(Math.max(...all.map((l: any) => l.x))), ok: g.difficulties.every((d: any) => d.mc.every((m: any) => m.pass)) };
  }
  return { rtp: range(g.configs.map((c: any) => c.exact.rtp), (x) => pct(x)), hit: range(g.configs.map((c: any) => c.exact.hitRate), (x) => pct(x, 0)), vol: g.id === 'dice' || g.id === 'coinflip' ? 'By chance' : g.id === 'roulette' || g.id === 'craps' ? 'By bet' : 'By layout', max: mult(Math.max(...g.configs.map((c: any) => c.exact.maxX))), ok: g.configs.every((c: any) => c.mc.pass) };
}

async function parPage(open?: string) {
  title('PAR sheets');
  if (!games.length) games = await call<GameEntry[]>('games');
  if (!parData) parData = await (await fetch('../par/par.json', { cache: 'no-cache' })).json();
  const d = parData!;
  const art = (id: string) => {
    const g = games.find((x) => x.id === id);
    return g?.thumb ? `<img src="../${esc(g.thumb)}" alt="">` : `<div class="g-gen"></div>`;
  };
  page(`<div class="par-intro"><p>Every game's maths: exact RTP from the tables the RGS pays from, the win distribution, and a Monte Carlo run through the real random functions to prove it. Open one to read it, or download the workbook.</p><span class="demo-flag">Run ${esc(new Date(d.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>
    <div class="par-grid">${d.games
      .map((g) => {
        const h = parHead(g);
        return `<div class="card par-card" data-par="${esc(g.id)}" tabindex="0" role="button" aria-label="Open the ${esc(g.name)} PAR sheet">
          <div class="par-top">${art(g.id)}<div><h2>${esc(g.name)}</h2><small>${esc(kindLabel[g.kind] ?? g.kind)}</small></div><div class="par-rtp"><small class="muted">RTP</small><b>${h.rtp}</b></div></div>
          <div class="par-stats"><div><small>Hit</small><b>${h.hit}</b></div><div><small>Volatility</small><b>${h.vol}</b></div><div><small>Max win</small><b>${h.max}</b></div></div>
          <div class="par-foot"><span class="ok${h.ok ? '' : ' bad'}">${h.ok ? 'Verified' : 'Check'}</span><button class="btn ghost sm" data-dl="${esc(g.id)}">${ic('download')}.xlsx</button></div>
        </div>`;
      })
      .join('')}</div>`);
  $$<HTMLElement>('[data-par]').forEach((c) => {
    const go = (e: Event) => {
      const dl = (e.target as HTMLElement).closest<HTMLElement>('[data-dl]');
      if (dl) return void downloadXlsx(dl.dataset.dl!, parData!.games.find((x) => x.id === dl.dataset.dl)?.name ?? dl.dataset.dl!);
      parModal(c.dataset.par!, art(c.dataset.par!));
    };
    c.addEventListener('click', go);
    c.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && go(e));
  });
  if (open) parModal(open, art(open));
}

function parModal(id: string, art: string) {
  const g = parData!.games.find((x) => x.id === id);
  if (!g) return toast('No PAR sheet for this game yet', 'info');
  const h = parHead(g);
  const mcRow = (m: Mc, f: (x: number) => string = (x) => pct(x, 3)) => `<td class="r num">${num(m.rounds)}</td><td class="r num">${f(m.rtp)}</td><td class="r num">${m.z.toFixed(2)}</td><td class="r">${m.pass ? '<span class="pass">PASS</span>' : '<span class="fail">CHECK</span>'}</td>`;
  const dist = (e: Ex) => `<div class="dist">${e.buckets
    .map((b) => `<div class="dist-row"><span>${esc(b.name)}</span><span class="bar2"><i style="width:${Math.max(0.5, Math.sqrt(b.rounds) * 100).toFixed(1)}%"></i></span><span class="r">${b.rounds >= 0.0001 ? pct(b.rounds, 2) : odds(b.rounds)}</span><span class="r">${pct(b.rtpShare, 1)} RTP</span></div>`)
    .join('')}</div><p class="note">Bar length is scaled by the square root of the share of rounds, so rare big wins stay visible.</p>`;
  const kpis = (rows: [string, string][]) => `<section class="kpis ${rows.length === 4 ? 'four' : rows.length === 5 ? 'five' : ''}">${rows.map(([k, v], i) => `<div class="kpi${i === 0 ? ' hero-kpi' : ''}"><span>${k}</span><b>${v}</b></div>`).join('')}</section>`;
  const tabs: [string, string][] = [];
  if (g.kind === 'slot') {
    const b = g.modes.find((m: any) => m.mode === 'base');
    tabs.push(['Overview', kpis([['RTP', h.rtp], ['Hit frequency', odds(b.exact.hitRate)], ['Volatility', `${volOf(b.exact.sd)}<small class="muted"> σ ${b.exact.sd.toFixed(1)}</small>`], ['Max win', mult(g.maxWinX)], ['Max win odds', `1 in ${num(Math.round(Number(b.exact.maxOdds)))}`]]) +
      (g.collector ? `<h3>Mine cart bonus</h3><table class="tbl"><tbody><tr><td>Base game RTP</td><td class="r num">${pct(b.exact.rtp, 3)}</td></tr><tr><td>Mine cart (${g.collector.capacity} nuggets → Mother Lode, EV ${g.collector.motherLodeEv.toFixed(2)}× bet)</td><td class="r num">${pct(g.collector.rtpShare, 3)}</td></tr><tr><td><b>Total RTP</b></td><td class="r num"><b>${pct(g.totalRtp, 3)}</b></td></tr></tbody></table>` : '') +
      `<h3>Base game win distribution</h3>${dist(b.exact)}`]);
    tabs.push(['Modes', `<table class="tbl"><thead><tr><th>Mode</th><th class="r">Cost</th><th class="r">RTP / EV</th><th class="r">Hit rate</th><th class="r">σ</th><th class="r">Max ×</th><th class="r">Books</th><th class="r">MC rounds</th><th class="r">MC</th><th class="r">z</th><th class="r"></th></tr></thead><tbody>${g.modes
      .map((m: any) => `<tr><td>${esc(m.mode)}${m.free ? ' <span class="pill">free</span>' : ''}</td><td class="r num">${m.free ? '—' : m.exact.cost + '×'}</td><td class="r num">${m.free ? m.exact.rtp.toFixed(2) + '×' : pct(m.exact.rtp, 3)}</td><td class="r num">${pct(m.exact.hitRate)}</td><td class="r num">${m.exact.sd.toFixed(2)}</td><td class="r num">${num(m.exact.maxX)}</td><td class="r num">${num(m.books)}</td>${mcRow(m.mc, m.free ? (x) => x.toFixed(2) + '×' : undefined)}</tr>`)
      .join('')}</tbody></table><p class="note">Exact figures come straight from each mode's lookup table (weight × payout per pre-generated round). MC passes within 3.29 standard errors (99.9%).</p>`]);
    for (const m of g.modes.filter((m: any) => m.mode !== 'base')) tabs.push([`Distribution: ${m.mode}`, dist(m.exact)]);
    tabs.push(['Features', `<table class="tbl"><thead><tr><th>Mode</th><th>Feature</th><th class="r">Frequency</th><th class="r">Hit</th></tr></thead><tbody>${g.modes
      .flatMap((m: any) => Object.entries(m.features as Record<string, number>).sort((a, c) => c[1] - a[1]).map(([k, p]) => `<tr><td>${esc(m.mode)}</td><td>${esc(k)}</td><td class="r num">${pct(p, 3)}</td><td class="r num">${odds(p)}</td></tr>`))
      .join('')}</tbody></table>`]);
    tabs.push(['Integrity', `<table class="tbl"><thead><tr><th>Mode</th><th class="r">Books read</th><th class="r">Mismatches</th><th class="r">Missing</th><th class="r">Over max</th><th class="r">Unbooked</th></tr></thead><tbody>${g.modes
      .map((m: any) => `<tr><td>${esc(m.mode)}</td>${['books', 'mismatched', 'missing', 'overMax', 'unbooked'].map((k) => `<td class="r num">${num(m.integrity[k])}</td>`).join('')}</tr>`)
      .join('')}</tbody></table><p class="note">Every pre-generated round is read back and must pay exactly what its lookup row says, never above the max win.</p>`]);
  } else if (g.kind === 'scratch') {
    tabs.push(['Overview', kpis([['RTP', pct(g.exact.rtp, 3)], ['Winning cards', odds(g.exact.hitRate)], ['Volatility', `${volOf(g.exact.sd)}<small class="muted"> σ ${g.exact.sd.toFixed(1)}</small>`], ['Max win', mult(g.maxWinX)], ['Series', num(g.seriesSize)]]) + `<h3>Win distribution</h3>${dist(g.exact)}`]);
    tabs.push(['Prize series', `<table class="tbl"><thead><tr><th>Prize</th><th class="r">Pays</th><th class="r">Cards</th><th class="r">Probability</th><th class="r">Odds</th><th class="r">RTP</th></tr></thead><tbody>${g.prizes
      .map((p: any) => `<tr><td>${esc(p.label)}</td><td class="r num">${mult(p.x)}</td><td class="r num">${num(p.count)}</td><td class="r num">${pct(p.count / g.seriesSize, 4)}</td><td class="r num">1 in ${num(Math.round(p.odds))}</td><td class="r num">${pct((p.x * p.count) / g.seriesSize, 3)}</td></tr>`)
      .join('')}<tr><td><b>Total</b></td><td></td><td class="r num"><b>${num(g.winners)}</b></td><td class="r num"><b>${pct(g.winners / g.seriesSize, 3)}</b></td><td></td><td class="r num"><b>${pct(g.exact.rtp, 3)}</b></td></tr></tbody></table><p class="note">A series of ${num(g.seriesSize)} cards is printed once each, so the RTP is exact by construction. ${num(g.losers)} cards lose.</p>`]);
    tabs.push(['Verification', `<table class="tbl"><thead><tr><th>Check</th><th class="r">Cards</th><th class="r">Simulated RTP</th><th class="r">z</th><th class="r"></th></tr></thead><tbody><tr><td>Monte Carlo through the ticket mapping</td>${mcRow(g.mc)}</tr></tbody></table>`]);
  } else if (g.kind === 'table') {
    const r = g.reference;
    tabs.push(['Overview', kpis([['RTP (basic strategy)', pct(r.rtp)], ['House edge', pct(1 - r.rtp)], ['Perfect Pairs', pct(g.perfectPairs.rtp)], ['21+3', pct(g.t21.rtp)], ['Max return', mult(g.maxWinX)]]) +
      `<h3>Main game</h3><table class="tbl"><tbody>${[['Hands won', r.won], ['Hands lost', r.lost], ['Pushes', r.pushed], ['Player blackjack', r.playerBj], ['Hands doubled', r.doubled], ['Splits', r.split], ['Player busts', r.playerBust], ['Dealer busts', r.dealerBust]].map(([k, v]) => `<tr><td>${k}</td><td class="r num">${pct(v as number)}</td></tr>`).join('')}<tr><td>Average total stake</td><td class="r num">${r.avgStake.toFixed(3)}× bet</td></tr><tr><td>Standard deviation per hand</td><td class="r num">${r.sd.toFixed(3)}</td></tr></tbody></table><p class="note">Main game simulated over ${num(r.hands)} hands with basic strategy; side bets counted exactly over every draw from a fresh 8-deck shoe.</p>`]);
    tabs.push(['Rules', `<table class="tbl"><tbody>${g.rules.map(([k, v]: [string, string]) => `<tr><td class="muted">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`]);
    const side = (t: string, s: any) => `<h3>${t}</h3><table class="tbl"><thead><tr><th>Hand</th><th class="r">Pays</th><th class="r">Probability</th><th class="r">RTP</th></tr></thead><tbody>${s.hands.map((x: any) => `<tr><td>${esc(x.hand)}</td><td class="r num">${x.pays}:1</td><td class="r num">${pct(x.p, 4)}</td><td class="r num">${pct(x.p * (x.pays + 1), 3)}</td></tr>`).join('')}<tr><td><b>Total</b></td><td></td><td class="r num">${pct(s.hands.reduce((a: number, x: any) => a + x.p, 0), 3)}</td><td class="r num"><b>${pct(s.rtp, 3)}</b></td></tr></tbody></table>`;
    tabs.push(['Side bets', side('Perfect Pairs', g.perfectPairs) + side('21+3', g.t21)]);
    tabs.push(['Verification', `<table class="tbl"><thead><tr><th>Check</th><th class="r">Hands</th><th class="r">RTP</th><th class="r">z</th><th class="r"></th></tr></thead><tbody><tr><td>RGS rules engine vs the ${num(r.hands)}-hand reference</td><td class="r num">${num(g.engineMc.hands)}</td><td class="r num">${pct(g.engineMc.rtp)} ± ${pct(g.engineMc.se * 1.96)}</td><td class="r num">${g.engineMc.z.toFixed(2)}</td><td class="r">${g.engineMc.pass ? '<span class="pass">PASS</span>' : '<span class="fail">CHECK</span>'}</td></tr></tbody></table>`]);
  } else if (g.id === 'crash') {
    tabs.push(['Overview', kpis([['RTP', pct(1 - g.houseEdge)], ['House edge', pct(g.houseEdge)], ['Instant bust', pct(g.instantBust, 3)], ['Max multiplier', mult(g.maxX)]]) + `<p class="note">Every cash-out target returns the same RTP: the chance of reaching m× is exactly (1 − edge) ÷ m.</p>`]);
    tabs.push(['Targets', `<table class="tbl"><thead><tr><th>Cash out at</th><th class="r">Win chance</th><th class="r">RTP</th><th class="r">MC rounds</th><th class="r">MC</th><th class="r">z</th><th class="r"></th></tr></thead><tbody>${g.strategies.map((t: any, i: number) => `<tr><td class="num">${mult(t.target)}</td><td class="r num">${pct(t.winChance, 4)}</td><td class="r num">${pct(t.rtp, 3)}</td>${mcRow(g.mc[i])}</tr>`).join('')}</tbody></table>`]);
  } else if (g.id === 'chicken') {
    tabs.push(['Overview', kpis([['RTP', h.rtp], ['Difficulties', String(g.difficulties.length)], ['Max multiplier', h.max]]) + `<table class="tbl"><thead><tr><th>Difficulty</th><th class="r">Cars</th><th class="r">Lanes</th><th class="r">RTP range</th></tr></thead><tbody>${g.difficulties.map((d: any) => `<tr><td>${esc(d.difficulty)}</td><td class="r num">${d.cars}</td><td class="r num">${d.lanes}</td><td class="r num">${range(d.ladder.map((l: any) => l.rtp), (x) => pct(x))}</td></tr>`).join('')}</tbody></table>`]);
    for (const d of g.difficulties)
      tabs.push([d.difficulty[0].toUpperCase() + d.difficulty.slice(1), `<table class="tbl"><thead><tr><th>Cash out after</th><th class="r">Multiplier</th><th class="r">Chance</th><th class="r">RTP</th><th class="r">MC</th><th class="r">z</th><th class="r"></th></tr></thead><tbody>${d.ladder.map((l: any, i: number) => `<tr><td class="num">Lane ${l.lane}</td><td class="r num">${mult(l.x)}</td><td class="r num">${pct(l.survive, 3)}</td><td class="r num">${pct(l.rtp, 3)}</td><td class="r num">${pct(d.mc[i].rtp, 3)}</td><td class="r num">${d.mc[i].z.toFixed(2)}</td><td class="r">${d.mc[i].pass ? '<span class="pass">PASS</span>' : '<span class="fail">CHECK</span>'}</td></tr>`).join('')}</tbody></table>`]);
  } else {
    const unit = g.id === 'plinko' ? 'Board' : g.id === 'dice' ? 'Chance' : g.id === 'coinflip' ? 'Choice' : g.id === 'roulette' || g.id === 'craps' ? 'Bet' : 'Layout';
    tabs.push(['Overview', kpis([['RTP', h.rtp], ['Hit rate', h.hit], [`${unit}s`, String(g.configs.length)], ['Max win', h.max]])]);
    tabs.push([`${unit}s`, `<table class="tbl"><thead><tr><th>${unit}</th><th class="r">RTP</th><th class="r">Hit rate</th><th class="r">σ</th><th class="r">Max ×</th><th class="r">MC rounds</th><th class="r">MC</th><th class="r">z</th><th class="r"></th></tr></thead><tbody>${g.configs.map((c: any) => `<tr><td>${esc(c.config)}</td><td class="r num">${pct(c.exact.rtp, 3)}</td><td class="r num">${pct(c.exact.hitRate)}</td><td class="r num">${c.exact.sd.toFixed(2)}</td><td class="r num">${mult(c.exact.maxX)}</td>${mcRow(c.mc)}</tr>`).join('')}</tbody></table>`]);
    tabs.push(['Paytables', `<table class="tbl"><tbody>${g.configs.map((c: any) => `<tr><td>${esc(c.config)}</td><td class="num">${c.table.map((x: number) => x.toLocaleString('en', { maximumFractionDigits: 2 })).join(' · ')}</td></tr>`).join('')}</tbody></table>`]);
  }
  const { panel } = modal(`<div class="par-head">${art}<div><span class="kicker">${esc(kindLabel[g.kind] ?? g.kind)} · PAR</span><h2>${esc(g.name)}</h2></div>
      <div class="row-btns"><button class="btn ghost sm" data-json>${ic('download')}JSON</button><button class="btn gold sm" data-xlsx>${ic('download')}Download .xlsx</button></div></div>
    <div class="par-tabs" role="tablist">${tabs.map(([t], i) => `<button role="tab" data-t="${i}" class="${i ? '' : 'on'}">${esc(t)}</button>`).join('')}</div>
    <div class="par-body" data-pb>${tabs[0]![1]}</div>`);
  panel.classList.add('par-panel');
  panel.querySelector('.par-tabs')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
    if (!b) return;
    panel.querySelectorAll('.par-tabs button').forEach((x) => x.classList.toggle('on', x === b));
    panel.querySelector('[data-pb]')!.innerHTML = tabs[Number(b.dataset.t)]![1];
  });
  panel.querySelector('[data-xlsx]')!.addEventListener('click', () => void downloadXlsx(g.id, g.name));
  panel.querySelector('[data-json]')!.addEventListener('click', () => download(`${g.id}-par.json`, JSON.stringify({ generatedAt: parData!.generatedAt, ...g }, null, 1), 'application/json'));
}

// ------------------------------------------------------------------ operators

async function operatorsPage() {
  title('Operators');
  operators = await call<Operator[]>('operators');
  const s = await call<Summary>('summary', { from: daysAgo(29), to: today() });
  const by = new Map(s.byOperator.map((o) => [o.operatorId, o]));
  page(`
    <div class="page-h"><p class="muted">Casinos integrated with the RGS. Each gets API credentials, a wallet connection, limits and its own game settings.</p>${can('operators:write') ? '<button class="btn gold sm" data-new-op>New operator</button>' : ''}</div>
    <div class="card"><table class="tbl click"><thead><tr><th>Operator</th><th>Wallet</th><th>Currencies</th><th>Status</th><th class="r">Turnover 30d</th><th class="r">GGR 30d</th><th class="r">Players 30d</th></tr></thead><tbody>
    ${operators
      .map((o) => {
        const a = by.get(o.id);
        return `<tr data-href="#/operators/${esc(o.id)}"><td><b>${esc(o.name)}</b><div class="mono small muted">${esc(o.id)}</div></td><td>${o.walletMode === 'seamless' ? 'Seamless' : 'Internal ledger'}</td><td>${o.currencies.map((c) => `<span class="pill">${esc(c)}</span>`).join(' ')}</td><td>${statusPill(o.status)}</td>
        <td class="r num">${usd(a?.stake ?? 0, true)}</td><td class="r num ${(a?.ggr ?? 0) < 0 ? 'neg' : ''}">${usd(a?.ggr ?? 0, true)}</td><td class="r num">${num(a?.players ?? 0)}</td></tr>`;
      })
      .join('')}</tbody></table></div>`);
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-href]');
    if (tr) location.hash = tr.dataset.href!;
  };
  $('[data-new-op]')?.addEventListener('click', newOperator);
}

function newOperator() {
  const { panel, close } = modal(`<span class="kicker">New operator</span><h2>Add a casino</h2>
    <form class="form" data-f>
      <label>Name<input name="name" required placeholder="Northstar Casino"></label>
      <label>Operator id<input name="id" required pattern="[a-z0-9-]{2,32}" placeholder="northstar"><small>Lowercase, used in API calls</small></label>
      <label>Wallet<select name="walletMode"><option value="seamless">Seamless (operator holds funds)</option><option value="internal">Internal ledger (we hold balances)</option></select></label>
      <label>Wallet URL<input name="walletUrl" placeholder="https://wallet.casino.example/slotzi"></label>
      <label>Currencies<input name="currencies" value="USDT, BTC"></label>
      <button class="btn gold" type="submit">Create</button>
    </form>`);
  panel.querySelector('[data-f]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const op = await call<Operator>('createOperator', {
        input: { id: String(f.get('id')), name: String(f.get('name')), walletMode: f.get('walletMode'), walletUrl: String(f.get('walletUrl') || '') || undefined, currencies: String(f.get('currencies')).split(',').map((c) => c.trim().toUpperCase()).filter(Boolean) },
      });
      close();
      secretModal(op, true);
      location.hash = `#/operators/${op.id}`;
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

function secretModal(op: Operator, created = false) {
  modal(`<span class="kicker">${created ? 'Operator created' : 'Secret rotated'}</span><h2>API credentials</h2>
    <p>Copy the secret now: it is shown once. The operator signs every request with it (HMAC-SHA256), and we sign our wallet calls to them with it.</p>
    <dl class="dl"><dt>Operator id</dt><dd><code>${esc(op.id)}</code></dd><dt>API key</dt><dd><code>${esc(op.apiKey)}</code></dd><dt>Secret</dt><dd><code class="secret">${esc(op.secret)}</code></dd></dl>`);
}

async function operatorPage(id: string) {
  const op = await call<Operator>('operator', { id });
  games = await call<GameEntry[]>('games');
  title(op.name);
  const w = can('operators:write');
  const dis = w ? '' : 'disabled';
  const s = await call<Summary>('summary', { from: daysAgo(29), to: today(), operatorId: id });
  page(`
    <a href="#/operators" class="back muted">← Operators</a>
    <section class="kpis four">
      <div class="kpi"><span>GGR 30d</span><b>${usd(s.totals.ggr, true)}</b></div>
      <div class="kpi"><span>Turnover 30d</span><b>${usd(s.totals.stake, true)}</b></div>
      <div class="kpi"><span>Realised RTP</span><b>${pct(rtpOf(s.totals))}</b></div>
      <div class="kpi"><span>Players 30d</span><b>${num(s.totals.players)}</b></div>
    </section>
    <section class="cols2">
      <form class="card form" data-opf>
        <div class="card-h"><h2>Settings</h2>${statusPill(op.status)}</div>
        <label>Name<input name="name" value="${esc(op.name)}" ${dis}></label>
        <label>Status<select name="status" ${dis}><option value="active" ${op.status === 'active' ? 'selected' : ''}>Active</option><option value="suspended" ${op.status === 'suspended' ? 'selected' : ''}>Suspended (no new spins)</option></select></label>
        <label>Wallet<select name="walletMode" ${dis}><option value="seamless" ${op.walletMode === 'seamless' ? 'selected' : ''}>Seamless</option><option value="internal" ${op.walletMode === 'internal' ? 'selected' : ''}>Internal ledger</option></select></label>
        <label>Wallet URL<input name="walletUrl" value="${esc(op.walletUrl ?? '')}" ${dis}></label>
        <label>Currencies<input name="currencies" value="${esc(op.currencies.join(', '))}" ${dis}></label>
        <label>IP allow-list<input name="ipAllow" value="${esc(op.ipAllow.join(', '))}" placeholder="any" ${dis}><small>Operator API calls from other addresses are refused</small></label>
        <div class="trio">
          <label>Min bet (USD)<input name="minBet" type="number" step="0.01" value="${op.limits.minBet / M}" ${dis}></label>
          <label>Max bet (USD)<input name="maxBet" type="number" step="0.01" value="${op.limits.maxBet / M}" ${dis}></label>
          <label>Max win ×<input name="maxWinX" type="number" step="1" value="${op.limits.maxWinX}" ${dis}><small>0 = game maximum</small></label>
          <label>Max win per round (USD)<input name="maxWin" type="number" step="1" value="${(op.limits.maxWin ?? 0) / M}" ${dis}><small>Largest payout of any one round, any game. 0 = no cap</small></label>
        </div>
        ${w ? '<button class="btn gold sm" type="submit">Save changes</button>' : ''}
      </form>
      <div class="stack">
        <div class="card">
          <div class="card-h"><h2>API credentials</h2>${w ? '<button class="btn ghost sm" data-rotate>Rotate secret</button>' : ''}</div>
          <dl class="dl"><dt>Operator id</dt><dd><code>${esc(op.id)}</code></dd><dt>API key</dt><dd><code>${esc(op.apiKey)}</code></dd><dt>Secret</dt><dd><code>${esc(op.secret.slice(0, 6))}…${esc(op.secret.slice(-4))}</code></dd></dl>
        </div>
        <div class="card">
          <div class="card-h"><h2>Integration</h2><span class="muted small">launch a game</span></div>
          <pre class="code">POST /v1/sessions
X-Operator-Id: ${esc(op.id)}
X-Timestamp: &lt;ms&gt;
X-Signature: hex(HMAC_SHA256(secret, ts + "." + body))

{ "playerId": "p-123", "gameId": "thunder-herd",
  "currency": "${esc(op.currencies[0] ?? 'USDT')}", "lobbyUrl": "https://…" }
→ { "launchUrl": "…/games/thunder-herd/?session=…" }</pre>
          <p class="muted small">Wallet: we POST <code>balance · debit · credit · rollback</code> to <code>${esc(op.walletUrl ?? 'the wallet URL')}</code>, signed the same way; the tx id is stable across retries.</p>
        </div>
        ${w ? `<form class="card form wc" data-wc>
          <div class="card-h"><h2>Wallet check</h2><span class="muted small">run before go-live</span></div>
          <p class="muted small">Runs our go-live tests against the operator's wallet with their secret: signatures, replay protection, idempotent bets, wins and rollbacks, insufficient funds, precision and speed. Moves 0.01 amounts on a test player and reverses them.</p>
          <label>Wallet URL<input name="wcUrl" value="${esc(op.walletUrl ?? '')}" placeholder="https://wallet.casino.example/slotzi"><small>Try <code>sandbox://reference</code> (correct) or <code>sandbox://naive</code> (common mistakes)</small></label>
          <div class="duo">
            <label>Test player<input name="wcPlayer" value="test-player-1"></label>
            <label>Currency<select name="wcCur">${op.currencies.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
          </div>
          <button class="btn gold sm" type="submit" data-wc-go>Run wallet check</button>
          <div class="wc-out" data-wc-out></div>
        </form>` : ''}
      </div>
    </section>
    <div class="card"><div class="card-h"><h2>Games for ${esc(op.name)}</h2><span class="muted small">changes apply to new spins immediately</span></div>
      <table class="tbl"><thead><tr><th>Game</th><th>Enabled</th><th>RTP variant</th><th>Bonus buy</th></tr></thead><tbody>
      ${games
        .map((g) => {
          const cfg = op.games[g.id] ?? { enabled: true, rtpVariant: Object.keys(g.rtpVariants)[0], bonusBuy: true };
          return `<tr><td><b>${esc(g.name)}</b> ${g.status !== 'live' ? statusPill(g.status) : ''}</td>
          <td><label class="sw"><input type="checkbox" data-og="${esc(g.id)}" data-k="enabled" ${cfg.enabled ? 'checked' : ''} ${dis}><i></i></label></td>
          <td><select data-og="${esc(g.id)}" data-k="rtpVariant" ${dis}>${Object.entries(g.rtpVariants).map(([k, v]) => `<option value="${esc(k)}" ${k === cfg.rtpVariant ? 'selected' : ''}>${pct(v)}</option>`).join('')}</select></td>
          <td>${g.bonusBuyCost ? `<label class="sw"><input type="checkbox" data-og="${esc(g.id)}" data-k="bonusBuy" ${cfg.bonusBuy ? 'checked' : ''} ${dis}><i></i></label>` : '<span class="muted">—</span>'}</td></tr>`;
        })
        .join('')}</tbody></table></div>`);
  $('[data-opf]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const list = (k: string) => String(f.get(k) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    try {
      await call('updateOperator', {
        id,
        patch: {
          name: f.get('name'),
          status: f.get('status'),
          walletMode: f.get('walletMode'),
          walletUrl: String(f.get('walletUrl') || '') || undefined,
          currencies: list('currencies').map((c) => c.toUpperCase()),
          ipAllow: list('ipAllow'),
          limits: { minBet: Math.round(Number(f.get('minBet')) * M), maxBet: Math.round(Number(f.get('maxBet')) * M), maxWinX: Number(f.get('maxWinX')), maxWin: Math.round(Number(f.get('maxWin') || 0) * M) },
        },
      });
      toast('Saved', 'ok');
      operators = await call<Operator[]>('operators');
      void operatorPage(id);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  document.querySelector('[data-wc]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const out = $('[data-wc-out]');
    const btn = $<HTMLButtonElement>('[data-wc-go]');
    btn.disabled = true;
    out.innerHTML = '<p class="muted small">Running…</p>';
    try {
      const r = await call<{ ok: boolean; passed: number; warned: number; failed: number; ms: number; results: { id: string; name: string; status: 'pass' | 'warn' | 'fail'; detail: string; ms?: number }[] }>('walletCheck', {
        id, walletUrl: String(f.get('wcUrl') || ''), playerId: String(f.get('wcPlayer') || ''), currency: String(f.get('wcCur') || ''),
      });
      out.innerHTML = `<div class="wc-sum ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? 'Ready' : 'Not ready'}</b><span>${r.passed} passed · ${r.warned} warnings · ${r.failed} failed</span></div>
        <ul class="wc-list">${r.results.map((x) => `<li class="${x.status}"><i>${x.status === 'pass' ? '✓' : x.status === 'warn' ? '!' : '✗'}</i><div><b>${esc(x.name)}</b><small>${esc(x.detail)}</small></div></li>`).join('')}</ul>`;
    } catch (er) {
      out.innerHTML = `<p class="small" style="color:var(--bad,#ff6b6b)">${esc(errMsg(er))}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
  $$<HTMLInputElement | HTMLSelectElement>('[data-og]').forEach((inp) =>
    inp.addEventListener('change', async () => {
      const v = inp instanceof HTMLInputElement && inp.type === 'checkbox' ? inp.checked : inp.value;
      try {
        await call('setOperatorGame', { id, gameId: inp.dataset.og, cfg: { [inp.dataset.k!]: v } });
        toast(`${gameName(inp.dataset.og!)}: ${inp.dataset.k} updated`, 'ok');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-rotate]')?.addEventListener('click', async () => {
    if (!confirm('Rotate the API secret? The operator must switch to the new secret; requests signed with the old one stop working.')) return;
    secretModal(await call<Operator>('rotateSecret', { id }));
  });
}

// ------------------------------------------------------------------ players

/** Players: the views staff ask for, each with what the account is worth and how it's going */
const PLAYER_VIEWS: [string, string, string][] = [
  ['recent', 'Recently active', 'Everyone, the most recently active first.'],
  ['newest', 'New sign-ups', 'The latest accounts first.'],
  ['oldest', 'Longest-standing', 'The oldest accounts first.'],
  ['valuable', 'Most valuable', 'What the casino has made from them after bonuses, highest first.'],
  ['winning', 'Winning players', 'Ahead of the casino overall, bonuses counted, biggest first. Worth a look for bonus abuse or advantage play.'],
  ['struggling', 'Heavy losses', 'Lost $50 or more over the last 7 days, or deposited 3+ times while losing. Biggest losses first. Check in on them: suggest play limits or a break. Never send them bonuses to keep them playing.'],
  ['churning', 'Churning', 'Deposited before, then quiet for 7 to 90 days. The biggest depositors first.'],
];
type BoardRow = Player & { tags?: string[]; stats: { depositsUsd: number; deposits: number; lastDepositAt: number | null; wageredUsd: number; rounds: number; playerNetUsd: number; ngrUsd: number; vip: string; lastSeenAt: number | null; quietDays: number | null; lost7Usd: number; deposits7: number; trend: number[]; trendFrom: number; country?: string } };
async function playersPage(q: URLSearchParams) {
  title('Players');
  const search = q.get('q') ?? '';
  const op = q.get('op') ?? '';
  const off = Number(q.get('o') ?? 0);
  const view = PLAYER_VIEWS.some(([k]) => k === q.get('v')) ? q.get('v')! : 'recent';
  // the Real Site lists accounts (registered and test); visitors who only tried games are behind a toggle
  const guests = q.get('g') === '1' || siteMode() !== 'real';
  const r = await call<{ total: number; counts: Record<string, number>; kpis: { accounts: number; active7: number; depositors: number; ngrUsd: number }; rows: BoardRow[]; now: number }>('playersBoard', { q: search || undefined, operatorId: op || (ONE_OP ? 'house' : undefined), accountsOnly: !guests || undefined, view, limit: 50, offset: off });
  const href = (o: { v?: string; o?: number; g?: boolean } = {}) => `#/players?v=${o.v ?? view}&q=${encodeURIComponent(search)}&op=${op}&g=${(o.g ?? guests) ? '1' : '0'}${o.o ? `&o=${o.o}` : ''}`;
  const signed = (v: number) => `<span class="${v < 0 ? 'neg' : v > 0 ? 'pos' : 'muted'}">${v < 0 ? '−' : v > 0 ? '+' : ''}${usd(Math.abs(v) * M, true)}</span>`;
  // what they bet, from when they joined (14 days at most) to now, in 14 slices: hover a bar for its amount and time
  const when = (t: number, span: number) => new Date(t).toLocaleString('en-GB', span > 2 * 86_400_000 ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const spark = (x: BoardRow) => {
    const v = x.stats.trend;
    if (!v.some((n) => n > 0)) return '<span class="plr-flat" title="No real-money play yet"></span>';
    const mx = Math.max(...v);
    const span = r.now - x.stats.trendFrom;
    const step = span / v.length;
    const bars = v
      .map((n, i) => {
        const h = n > 0 ? Math.max(2, (n / mx) * 22) : 1;
        return `<rect x="${i * 7}" y="${24 - h}" width="5" height="${h}" rx="1" class="${n > 0 ? '' : 'z'}"><title>${esc(when(x.stats.trendFrom + i * step, span))}: ${n > 0 ? `${usd(n * M)} bet` : 'no play'}</title></rect>`;
      })
      .join('');
    return `<svg class="plr-bars" viewBox="0 0 96 24" aria-label="Betting since ${esc(when(x.stats.trendFrom, span))}">${bars}</svg>`;
  };
  // the one figure a view is about, shown beside the rest
  const extra: [string, (x: BoardRow) => string][] =
    view === 'struggling' ? [['Lost, 7 days', (x) => `<b class="neg">${usd(x.stats.lost7Usd * M, true)}</b>`], ['Deposits, 7 days', (x) => (x.stats.deposits7 ? num(x.stats.deposits7) : '<span class="muted">—</span>')]]
    : view === 'churning' ? [['Quiet for', (x) => `<b>${x.stats.quietDays} days</b>`], ['Last deposit', (x) => (x.stats.lastDepositAt ? `<span class="muted">${ago(x.stats.lastDepositAt)}</span>` : '—')]]
    : [];
  const cur = PLAYER_VIEWS.find(([k]) => k === view)!;
  const tag = (t: string) => (t === 'shared-device' ? ' <span class="pill warn" title="Shares a browser with another account: sits out rain until checked in Player 360">Shared device</span>' : t === 'device-ok' ? '' : ` <span class="tag">#${esc(t)}</span>`);
  page(`
    <section class="kpis four">
      <div class="kpi"><span>${guests ? 'Players' : 'Accounts'}</span><b>${num(r.kpis.accounts)}</b><span class="delta muted">${num(r.kpis.depositors)} have deposited</span></div>
      <div class="kpi"><span>Active this week</span><b>${num(r.kpis.active7)}</b><span class="delta muted">seen in the last 7 days</span></div>
      <div class="kpi"><span>Heavy losses</span><b class="${r.counts.struggling ? 'warn' : ''}">${num(r.counts.struggling ?? 0)}</b><span class="delta muted">lost $50+ in the last 7 days</span></div>
      <div class="kpi"><span>Casino profit</span><b class="${r.kpis.ngrUsd < 0 ? 'neg' : 'pos'}">${usd(r.kpis.ngrUsd * M, true)}</b><span class="delta muted">all accounts, after bonuses</span></div>
    </section>
    <form class="toolbar" data-ps>
      <input name="q" type="search" placeholder="Search by username, email, player id or #tag" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" value="${esc(search)}" style="min-width:300px">
      ${ONE_OP ? '' : `<select name="op"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${o.id === op ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`}
      <button class="btn ghost sm">Search</button>
      ${siteMode() === 'real' ? `<a class="btn ghost sm" href="${href({ g: !guests, o: 0 })}">${guests ? 'Accounts only' : 'Include visitors'}</a>` : ''}
      ${can('players:write') ? '<button class="btn gold sm" type="button" data-newtest style="margin-left:auto">New test account</button>' : ''}
    </form>
    <div class="plr-head"><div class="seg plr-views">${PLAYER_VIEWS.map(([k, l]) => `<a href="${href({ v: k, o: 0 })}" class="${k === view ? 'on' : ''}">${l} <small>${num(r.counts[k] ?? 0)}</small></a>`).join('')}</div>
    <p class="muted small plr-why">${esc(cur[2])}</p></div>
    <div class="card"><table class="tbl click plr-tbl"><thead><tr><th>Player</th><th>Joined</th><th>Last seen</th>${extra.map(([h]) => `<th class="r">${h}</th>`).join('')}<th class="r">Deposits</th><th class="r">Deposited</th><th class="r">Wagered</th><th class="r" title="What the casino has made from them after bonuses. Red: the player is ahead">Casino profit</th><th>VIP</th><th title="What they bet, from when they joined (14 days at most). Hover a bar for its amount">Betting since joining</th></tr></thead><tbody>
    ${r.rows.length ? '' : `<tr><td colspan="${8 + extra.length}" class="muted">${search ? 'No players match that search.' : view === 'recent' ? 'No players yet. Players appear here when they register on the site, or make a test account.' : 'Nobody in this view right now.'}</td></tr>`}
    ${r.rows
      .map((p) => `<tr data-href="#/players/${encodeURIComponent(p.id)}">
        <td><div class="plr-who"><b>${esc(p.name ?? p.externalId ?? p.id.split(':').slice(1).join(':'))}</b>${p.blocked ? ' <span class="pill bad">Blocked</span>' : ''}${p.test ? ' <span class="pill">test</span>' : ''}${(p.tags ?? []).map(tag).join('')}<small class="muted">${esc([p.email ?? 'Visitor, no account', p.country ?? p.stats.country].filter(Boolean).join(' · '))}</small></div></td>
        <td class="nowrap muted">${new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
        <td class="nowrap muted">${p.stats.lastSeenAt ? ago(p.stats.lastSeenAt) : '—'}</td>
        ${extra.map(([, f]) => `<td class="r num plr-x">${f(p)}</td>`).join('')}
        <td class="r num">${p.stats.deposits ? num(p.stats.deposits) : '<span class="muted">—</span>'}</td>
        <td class="r num">${p.stats.depositsUsd ? usd(p.stats.depositsUsd * M, true) : '<span class="muted">—</span>'}</td>
        <td class="r num">${p.stats.wageredUsd ? usd(p.stats.wageredUsd * M, true) : '<span class="muted">—</span>'}</td>
        <td class="r num">${p.stats.wageredUsd || p.stats.ngrUsd ? signed(p.stats.ngrUsd) : '<span class="muted">—</span>'}</td>
        <td class="nowrap ${p.stats.wageredUsd ? '' : 'muted'}">${esc(p.stats.vip)}</td>
        <td>${spark(p)}</td></tr>`)
      .join('')}
    </tbody></table>
    ${pager(r.total, off, (o) => href({ o }))}</div>`);
  $('[data-ps]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    location.hash = `#/players?v=${view}&q=${encodeURIComponent(String(f.get('q')))}&op=${f.get('op') ?? ''}&g=${guests ? '1' : '0'}`;
  });
  $('[data-newtest]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Players</span><h2>New test account</h2>
      <p class="muted small">A real account on the site, marked as test. Sign in on the site with this email and password. The opening balance is test money and is logged.</p>
      <form class="form" data-nt>
        <label>Display name<input name="name" placeholder="tester-1"></label>
        <label>Email<input name="email" type="email" required></label>
        <label>Password<input name="password" required minlength="8" placeholder="8+ characters"></label>
        <label>Opening balance (USD)<input name="balance" type="number" min="0" step="1" value="1000"></label>
        <button class="btn gold">Create account</button></form>`);
    panel.querySelector('[data-nt]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        const r = await call<{ id: string }>('createTestPlayer', { name: f.get('name') || undefined, email: f.get('email'), password: f.get('password'), currency: 'USDT', balance: Math.round(Number(f.get('balance') || 0) * M) });
        close();
        toast('Test account created', 'ok');
        location.hash = `#/players/${encodeURIComponent(r.id)}`;
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-href]');
    if (tr) location.hash = tr.dataset.href!;
  };
}

function pager(total: number, off: number, href: (o: number) => string, size = 50) {
  if (total <= size) return '';
  return `<div class="pager">${off > 0 ? `<a class="btn ghost sm" href="${href(Math.max(0, off - size))}">← Newer</a>` : ''}<span class="muted small">${off + 1}–${Math.min(total, off + size)} of ${num(total)}</span>${off + size < total ? `<a class="btn ghost sm" href="${href(off + size)}">Older →</a>` : ''}</div>`;
}

type P360 = {
  player: Player & { notes?: { id: string; at: number; by: string; text: string }[]; tags?: string[]; blockedReason?: string; tfa?: boolean; verified?: boolean; firstDepositAt?: number };
  walletMode: string;
  balance: number | null;
  vip: { level: string; tier: string; index: number };
  money: { deposits: number; depositCount: number; firstDepositAt: number | null; lastDepositAt: number | null; bonuses: number; bonusBy: Record<string, number>; staffAdjust: number; freeSpinWins: number };
  play: { rounds: number; stake: number; won: number; ggr: number; ngr: number; best: number; lastPlayedAt: number | null; byGame: { gameId: string; rounds: number; stake: number; win: number }[] };
  security: { tfa: boolean; lockedUntil: number | null; verified: boolean };
  txs: P360Tx[];
  moneyTxs: P360Tx[];
  tours: { id: string; name: string; kind: string; state: string; startsAt: number | null; endsAt: number | null; joinedAt: number; paidUsd: number; rebuys: number; rank: number | null; prizeUsd: number | null; settledAt: number | null }[];
  rounds: Round[];
  grants: FreeRoundGrant[];
  audit: { id: string; at: number; actor: string; action: string; detail?: Record<string, unknown> }[];
  profile: ProfileView;
  events: PlayerEvent[];
  flags: { sharedDevice: boolean; rainPaused: boolean; sharedWith: { id: string; name: string; email: string | null; lastSeenAt: number }[] };
  pending: { id: string; method: string; coin?: string; network?: string; amountUsd: number; createdAt: number }[];
  refunded: string[];
};
type P360Tx = { id: string; type: string; amount: number; currency: string; balanceAfter?: number; status: string; createdAt: number; note?: string; roundId?: string; label?: string; detail?: string };
/** Player 360 → Wallet: money in and out only (the default), or every bet and win as well */
let walletAll = false;
type ProfileView = Awaited<ReturnType<import('../../../packages/platform/src/platform.js').Platform['profile']>>;
/** what an audit entry on a player means, in plain words */
const P_ACTIONS: Record<string, string> = {
  'player.register': 'Signed up', 'player.createTest': 'Test account created', 'player.testOn': 'Marked as a test account', 'player.testOff': 'No longer a test account', 'player.sportsTestOn': 'Sports test account on', 'player.sportsTestOff': 'Sports test account off', 'sports.bet': 'Sports bet', 'player.verify': 'Confirmed their email', 'wallet.testDeposit': 'Test deposit', 'wallet.deposit': 'Deposit',
  'wallet.adjust': 'Balance adjusted', 'player.break': 'Took a break', 'player.breakEnded': 'Break ended early', 'player.gift': 'Gift given', 'player.message': 'Message sent', 'player.block': 'Blocked', 'player.unblock': 'Unblocked', 'player.note': 'Note added', 'player.tags': 'Tags changed',
  'player.kyc': 'KYC changed', 'profile.rebuild': 'Profile rebuilt from history',
  'player.tfaOn': 'Turned on two-factor', 'player.tfaOff': 'Turned off two-factor', 'player.unlock': 'Sign-in lock lifted', 'player.resetTfa': 'Two-factor removed by staff',
  'player.signOut': 'Signed out everywhere by staff', 'freeRounds.grant': 'Free spins given', 'wallet.refund': 'Refunded by staff', 'player.deviceOk': 'Shared device checked: looks fine',
  'chat.mute': 'Muted in chat', 'chat.unmute': 'Unmuted in chat', 'chat.autoMute': 'Muted in chat automatically (spam)', 'chat.blocked': 'Chat message stopped',
  'player.rename': 'Changed their username', 'player.limits': 'Set play limits', 'player.staffLimits': 'Play limits set by staff', 'player.passwordChange': 'Changed their password', 'player.passwordReset': 'Reset their password',
  'player.resetRequested': 'Asked for a password reset', 'player.resetLink': 'Password reset link sent', 'player.passkeyAdd': 'Added a passkey', 'player.passkeyRemove': 'Removed a passkey', 'player.signOutDevice': 'Signed out a device',
  'player.signOutOthers': 'Signed out of other devices', 'player.terms': 'Accepted the terms', 'player.unsubscribe': 'Unsubscribed from emails', 'player.export': 'Downloaded their data', 'player.erase': 'Account erased', 'player.delete': 'Account deleted',
  'vip.setLevel': 'VIP level set by staff', 'wallet.withdrawRequest': 'Asked to withdraw', 'wallet.withdrawCancel': 'Cancelled a withdrawal', 'wallet.withdrawReject': 'Withdrawal rejected', 'cash.request': 'Asked for cash', 'cash.decline': 'Cash request declined',
  'chat.delete': 'Chat message removed', 'chat.report': 'Reported in chat', 'chat.allowed': 'Chat message allowed', 'round.void': 'Round voided', 'round.complete': 'Round completed by staff', 'raffle.free': 'Free raffle ticket',
};
/** an action with no plain name yet: "player.signOutOthers" → "Sign out others" */
const actionName = (a: string) => P_ACTIONS[a] ?? (a.split(/[.:]/).pop() ?? a).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const BONUS_NAMES: Record<string, string> = { 'tournament-prize': 'Tournament prizes', rakeback: 'Rakeback', 'daily-bonus': 'Daily Bonus', 'daily-reload': 'Daily Reload', 'weekly-bonus': 'Weekly Cash Drop', 'monthly-bonus': 'Monthly Cash Drop', 'level-up': 'Level-up', commission: 'Referral commission', race: 'Daily Race', rain: 'Chat rain', raffle: 'Weekly Raffle', mission: 'Missions', chest: 'Mission chest' };
const TX_NAMES: Record<string, string> = { bet: 'Bet', win: 'Win', rollback: 'Refund', deposit: 'Deposit', adjust: 'Credit / adjustment', pack: 'Booster pack', packSell: 'Pack sold back' };

/** a yes/no question in the back office's own dialog (never the browser's) */
function confirmDialog(text: string, yes = 'Confirm') {
  return new Promise<boolean>((resolve) => {
    let answered = false;
    const { panel, close } = modal(`<span class="kicker">Check</span><p>${esc(text)}</p><div class="row-btns"><button class="btn ghost sm" data-no>Cancel</button><button class="btn gold sm" data-yes>${esc(yes)}</button></div>`);
    const done = (v: boolean) => {
      if (answered) return;
      answered = true;
      close();
      resolve(v);
    };
    panel.querySelector('[data-yes]')!.addEventListener('click', () => done(true));
    panel.querySelector('[data-no]')!.addEventListener('click', () => done(false));
    // closing the dialog any other way counts as no
    new MutationObserver((_, o) => {
      if (!panel.isConnected) {
        o.disconnect();
        if (!answered) {
          answered = true;
          resolve(false);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
}

/** Player 360: the whole account on one page, with what support and finance can do about it */
async function playerPage(id: string, tab = 'overview') {
  // the old Activity tab is part of the Timeline now
  if (tab === 'activity') tab = 'timeline';
  const d = await call<P360>('player360', { id });
  const p = d.player;
  const cur = p.currency;
  // dollar coins show as $ (as players see them); anything else keeps its code
  const m = (x: number) => money(x, cur);
  title(p.name ?? p.externalId);
  const when = (t: number | null | undefined) => (t ? `${new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · ${ago(t)}` : '—');
  const pill = (t: string, cls = '') => `<span class="pill ${cls}">${esc(t)}</span>`;
  const pills = [
    p.email ? (d.security.verified ? pill('Email confirmed', 'ok') : pill('Email not confirmed', 'warn')) : pill('Visitor (no account)'),
    p.test ? pill('Test account') : '',
    p.blocked ? pill(`${STATUS_NAMES[p.blockKind ?? 'suspended']}${p.blockedUntil ? ` until ${new Date(p.blockedUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}`, 'bad') : pill('Active', 'ok'),
    d.security.lockedUntil ? pill(`Sign-in locked until ${new Date(d.security.lockedUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`, 'warn') : '',
    p.email ? (d.security.tfa ? pill('2FA on', 'ok') : pill('2FA off')) : '',
    pill(`VIP ${d.vip.level}`),
    p.kyc === 'required' ? pill('KYC required', 'warn') : p.kyc === 'verified' ? pill('KYC verified', 'ok') : '',
  ].join('');
  const tags = (p.tags ?? []).map((t) => `<span class="tag">#${esc(t)}</span>`).join('');
  // one quiet line of status: a coloured dot for anything that needs a look, plain words for the rest
  const dot = (t: string, cls = '') => `<span class="ps ${cls}"><i></i>${esc(t)}</span>`;
  const brkOn = (p.rgBreak?.until ?? 0) > Date.now();
  const spLim = (p as Player & { sportsLimits?: SpLimits }).sportsLimits;
  const statusLine = [
    brkOn ? dot(`On a break until ${new Date(p.rgBreak!.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, 'warn') : '',
    p.blocked ? dot(`${STATUS_NAMES[p.blockKind ?? 'suspended']}${p.blockedUntil ? ` until ${new Date(p.blockedUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}`, 'bad') : dot('Active', 'ok'),
    dot(`VIP ${d.vip.level}`),
    p.email ? (d.security.verified ? '' : dot('Email not confirmed', 'warn')) : '',
    p.email ? dot(d.security.tfa ? '2FA on' : '2FA off', d.security.tfa ? 'ok' : '') : '',
    d.security.lockedUntil ? dot('Sign-in locked', 'warn') : '',
    p.kyc === 'required' ? dot('ID check needed', 'warn') : p.kyc === 'verified' ? dot('ID checked', 'ok') : '',
    p.test ? dot('Test account') : (p as Player & { sportsTest?: boolean }).sportsTest ? dot('Sports test account') : '',
    spLim?.status === 'blocked' ? dot('Sports blocked', 'bad') : spLim?.status === 'limited' ? dot('Sports limited', 'warn') : '',
  ].filter(Boolean).join('');
  const canW = can('players:write');
  // the header keeps two buttons; everything else sits in the tab it belongs to (Wallet, Bonuses, Security, Support)
  const acts = [
    canW ? '<button class="btn ghost sm" data-msgp>Message</button>' : '',
    can('marketing:write') ? `<button class="btn ghost sm" data-gift>${ic('gift')}Gift</button>` : '',
    canW ? '<button class="btn ghost sm" data-viplv>VIP level</button>' : '',
    canW ? '<button class="btn ghost sm" data-rglim>Play limits</button>' : '',
    canW ? `<button class="btn sm ${p.blocked ? 'gold' : 'ghost'}" data-block>${p.blocked ? 'Reopen account' : 'Account status'}</button>` : '',
  ].join('');
  const TABS: [string, string][] = [['overview', 'Overview'], ['timeline', 'Timeline'], ['txs', 'Wallet'], ['bets', `Bets <small>${num(d.play.rounds)}</small>`], ['bonuses', `Bonuses${d.tours.length ? ` <small>${num(d.tours.length)}</small>` : ''}`], ['security', `Security${d.security.lockedUntil ? ' <small class="warn">locked</small>' : ''}`], ['notes', `Notes <small>${(p.notes ?? []).length}</small>`], ['support', 'Support &amp; chat'], ['history', 'History']];
  // what needs a look, in plain words, with the fix next to it
  const alerts: string[] = [];
  if (d.flags.sharedDevice) {
    const others = d.flags.sharedWith.map((o) => `<a href="#/players/${encodeURIComponent(o.id)}">${esc(o.name)}</a>`).join(', ') || 'another account';
    alerts.push(`<div class="p3-alert warn"><b>${d.flags.rainPaused ? 'Can’t join rain' : 'Shares a device'}</b><span>This browser is also used by ${others}. ${d.flags.rainPaused ? 'Rain allows one account per device (Promotions &amp; VIP → Rain), so this account sits out until someone checks it.' : 'Rain is open to every account right now (one account per device is off).'} A household or a tester is fine; several new accounts farming bonuses is not.</span>${canW ? `<button class="btn gold sm" data-devok>Looks fine</button>` : ''}</div>`);
  }
  if (p.blocked) alerts.push(`<div class="p3-alert bad"><b>${STATUS_NAMES[p.blockKind ?? 'suspended']}</b><span>${esc(p.blockedReason || 'No reason given.')} They can’t sign in or play${p.blockedUntil ? `; it reopens by itself on ${dateTime(p.blockedUntil)}` : ' until staff reopen it'}.</span></div>`);
  if (brkOn) alerts.push(`<div class="p3-alert warn"><b>On a break until ${dateTime(p.rgBreak!.until)}</b><span>They chose a ${p.rgBreak!.days === 1 ? '24-hour' : `${p.rgBreak!.days}-day`} break on ${dateTime(p.rgBreak!.at)}: no bets, deposits, tournaments or rain until then, and the site shows them a locked screen. They can end it early with a code we email them.${canW ? '' : ' Ask someone who can edit players to end it.'}</span>${canW ? '<button class="btn ghost xs" data-endbrk>End break</button>' : ''}</div>`);
  if (p.kyc === 'required') alerts.push(`<div class="p3-alert warn"><b>KYC required</b><span>Withdrawals wait until their documents are checked.</span></div>`);
  if (d.security.lockedUntil) alerts.push(`<div class="p3-alert warn"><b>Sign-in locked</b><span>Too many wrong passwords. It lifts by itself at ${new Date(d.security.lockedUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.</span></div>`);
  if ((p.chatMute?.until ?? 0) > Date.now()) alerts.push(`<div class="p3-alert"><b>Muted in chat</b><span>Until ${dateTime(p.chatMute!.until)}${p.chatMute!.reason ? `: ${esc(p.chatMute!.reason)}` : ''}.</span></div>`);
  if (p.email && !d.security.verified) alerts.push(`<div class="p3-alert"><b>Email not confirmed</b><span>They can play; some rewards and rain may need a confirmed email.</span></div>`);
  if (d.pending.length) alerts.push(`<div class="p3-alert"><b>${d.pending.length} deposit${d.pending.length === 1 ? '' : 's'} on the way</b><span>${usd(d.pending.reduce((a, x) => a + x.amountUsd, 0) * M)} waiting for confirmations. It lands in the balance once confirmed.</span></div>`);

  const pf = d.profile;
  const days = (n: number | null) => (n == null ? '—' : n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${num(n)} days ago`);
  const profileCard = `<section class="card p3-prof"><div class="card-h"><h2>Behaviour profile</h2><span class="muted small">what segments and the CRM see · USD</span>${canW ? '<button class="btn ghost xs" data-rebuild>Rebuild from history</button>' : ''}</div>
      <div class="p3-pgrid">
        <div><span>Last active</span><b>${days(pf.daysSinceActive)}</b></div>
        <div><span>Last deposit</span><b>${days(pf.daysSinceDeposit)}</b><small>${pf.deposits.lastUsd ? usd(pf.deposits.lastUsd * M) : ''}</small></div>
        <div><span>Deposits</span><b>${usd(pf.deposits.usd * M)}</b><small>${num(pf.deposits.count)} in total</small></div>
        <div><span>Average bet</span><b>${usd(pf.avgBetUsd * M)}</b><small>${num(pf.play.rounds - pf.play.freeRounds)} paid rounds</small></div>
        <div><span>Net revenue (NGR)</span><b class="${pf.ngrUsd < 0 ? 'neg' : 'pos'}">${usd(pf.ngrUsd * M)}</b><small>after ${usd(pf.bonusUsd * M)} bonuses</small></div>
        <div><span>VIP progress</span><b>${usd(pf.vipWagerUsd * M)}</b><small>Originals count extra</small></div>
        <div><span>Sign-ins</span><b>${num(pf.logins)}</b><small>${pf.lastLoginAt ? 'last ' + ago(pf.lastLoginAt) : 'none yet'}</small></div>
        <div><span>Games opened</span><b>${num(pf.gamesOpened)}</b><small>best win ${pf.play.bestX ? mult(pf.play.bestX) : '—'}</small></div>
      </div>
      <p class="p3-fav"><span class="muted small">Favourite games</span> ${pf.favouriteGames.length ? pf.favouriteGames.map((g) => `<span class="tag">${esc(gameName(g.gameId))} · ${usd(g.stakeUsd * M, true)}</span>`).join('') : '<span class="muted small">none yet</span>'}
        ${pf.source ? `<span class="muted small">· came from ${esc(pf.source)}</span>` : ''}${pf.referrer ? `<span class="muted small">· referred by ${esc(pf.referrer)}</span>` : ''}</p>
      ${(() => {
        // how happy they seem: chat mood, their latest NPS and rating (Insights → Player experience)
        const cx = (p as Player & { cx?: { chat?: { avg: number; n: number }; nps?: number; npsAt?: number; csat?: number; csatAt?: number } }).cx;
        if (!cx?.chat && cx?.nps == null && cx?.csat == null) return '<p class="p3-fav"><span class="muted small">Happiness</span> <span class="muted small">No chat or survey answers yet</span></p>';
        const m = cx.chat ? mood100(cx.chat.avg) : null;
        return `<p class="p3-fav"><span class="muted small">Happiness</span> ${cx.chat ? `<span class="tag">Chat mood <b class="cx-score ${moodCls(m)}">${m}</b> · ${num(cx.chat.n)} messages</span>` : ''}${cx.nps != null ? `<span class="tag">NPS answer <b class="cx-score ${cx.nps >= 9 ? 'good' : cx.nps <= 6 ? 'bad' : ''}">${cx.nps}</b>${cx.npsAt ? ` · ${ago(cx.npsAt)}` : ''}</span>` : ''}${cx.csat != null ? `<span class="tag">Rated us <b>${cx.csat}</b>/5${cx.csatAt ? ` · ${ago(cx.csatAt)}` : ''}</span>` : ''}</p>`;
      })()}
    </section>`;
  const overview = `${profileCard}<section class="cols2">
      <div class="card"><div class="card-h"><h2>Account</h2></div>
        <dl class="dl">${p.email ? `<dt>Email</dt><dd>${esc(p.email)}</dd>` : ''}<dt>Username</dt><dd>${esc(p.name ?? '—')}</dd><dt>Player id</dt><dd class="mono">${esc(p.id)}</dd><dt>Operator</dt><dd>${esc(opName(p.operatorId))}</dd><dt>Country</dt><dd>${esc(p.country ?? '—')}</dd>
        <dt>Joined</dt><dd>${when(p.createdAt)}</dd><dt>Last seen</dt><dd>${when(p.lastSeenAt)}</dd><dt>First deposit</dt><dd>${when(d.money.firstDepositAt)}</dd><dt>Last deposit</dt><dd>${when(d.money.lastDepositAt)}</dd><dt>Last played</dt><dd>${when(d.play.lastPlayedAt)}</dd><dt>Best win</dt><dd>${d.play.best ? mult(d.play.best) : '—'}</dd></dl>
      </div>
      <div class="card"><div class="card-h"><h2>Games played</h2><span class="muted small">real money</span></div>
        ${d.play.byGame.length ? `<table class="tbl"><thead><tr><th>Game</th><th class="r">Rounds</th><th class="r">Staked</th><th class="r">Won</th><th class="r">Casino net</th></tr></thead><tbody>${d.play.byGame.slice(0, 10).map((g) => `<tr><td>${esc(gameName(g.gameId))}</td><td class="r num">${num(g.rounds)}</td><td class="r num">${m(g.stake)}</td><td class="r num">${m(g.win)}</td><td class="r num ${g.stake - g.win < 0 ? 'neg' : ''}">${m(g.stake - g.win)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No real-money play yet.</div>'}
        ${(p.notes ?? []).length ? `<div class="p3-lastnote"><small class="muted">Latest note · ${esc(p.notes!.at(-1)!.by)} · ${ago(p.notes!.at(-1)!.at)}</small><p>${esc(p.notes!.at(-1)!.text)}</p></div>` : ''}
      </div>
    </section>`;
  // everything they did and everything that happened to the account, in one list: find what a complaint is about
  const timeline = `<form class="toolbar tl-bar" data-tlf>
      <input name="q" type="search" placeholder="Search: a game, a tournament, an amount, a round id…" value="${esc(tlF.q)}" autocomplete="off">
      <label class="p3-dt"><span>From</span><input type="datetime-local" name="from" value="${esc(tlF.from)}"></label>
      <label class="p3-dt"><span>To</span><input type="datetime-local" name="to" value="${esc(tlF.to)}"></label>
      <label class="tl-sw"><input type="checkbox" name="rounds" ${tlF.rounds ? 'checked' : ''}><span>Every round too</span></label>
      <button class="btn ghost sm">Search</button>
    </form>
    <div class="tl-row"><div class="seg tl-groups">${TL_GROUPS.map(([g, l]) => `<button type="button" data-tlg="${g}" class="${g === tlF.group ? 'on' : ''}">${l}</button>`).join('')}</div><button type="button" class="btn ghost sm" data-tl-csv>Download CSV</button></div>
    <div class="card" data-tl><div class="empty small">Loading the timeline…</div></div>`;
  // bets: filter by game, date and time, win or loss, or part of a round id, to find what a player is asking about
  const bets = `<form class="toolbar p3-bf" data-bf>
      <input name="idLike" placeholder="Round id (or part of it)" value="${esc(betF.idLike)}">
      <select name="game"><option value="">All games</option>${games.map((g) => `<option value="${esc(g.id)}" ${g.id === betF.game ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
      <label class="p3-dt"><span>From</span><input type="datetime-local" name="from" value="${esc(betF.from)}"></label>
      <label class="p3-dt"><span>To</span><input type="datetime-local" name="to" value="${esc(betF.to)}"></label>
      <select name="result"><option value="">Wins and losses</option><option value="win" ${betF.result === 'win' ? 'selected' : ''}>Wins only</option><option value="loss" ${betF.result === 'loss' ? 'selected' : ''}>Losses only</option></select>
      <select name="mode"><option value="">Real and fun</option><option value="real" ${betF.mode === 'real' ? 'selected' : ''}>Real money</option><option value="fun" ${betF.mode === 'fun' ? 'selected' : ''}>Fun play</option></select>
      <button class="btn ghost sm">Filter</button><button type="button" class="btn ghost sm" data-bf-reset>Reset</button>
      <span class="p3-quick">${[['1h', 'Last hour'], ['24h', '24 hours'], ['7d', '7 days']].map(([k, l]) => `<button type="button" class="chip" data-bf-quick="${k}">${l}</button>`).join('')}</span>
    </form>
    <div class="card" data-bets><div class="empty small">Loading bets…</div></div>`;
  const canMoney = can('wallet:adjust') && d.walletMode === 'internal';
  const refunded = new Set(d.refunded);
  const txName = (t: P360Tx) => t.label ?? TX_NAMES[t.type] ?? t.type;
  const txNote = (t: P360Tx) => t.detail ?? t.note ?? (t.roundId ? `round ${t.roundId}` : '');
  const wRows = walletAll ? d.txs : d.moneyTxs;
  const txs = `<section class="kpis four p3-wallet">
      <div class="kpi"><span>Balance</span><b>${d.balance == null ? '—' : m(d.balance)}</b><span class="delta muted">${d.walletMode === 'seamless' ? 'held by the operator' : 'cash, withdrawable'}</span></div>
      <div class="kpi"><span>On the way</span><b>${usd(d.pending.reduce((a, x) => a + x.amountUsd, 0) * M)}</b><span class="delta muted">${d.pending.length ? `${d.pending.length} deposit${d.pending.length === 1 ? '' : 's'} confirming` : 'nothing pending'}</span></div>
      <div class="kpi"><span>Deposited</span><b>${m(d.money.deposits)}</b><span class="delta muted">${num(d.money.depositCount)} deposit${d.money.depositCount === 1 ? '' : 's'}</span></div>
      <div class="kpi"><span>Given by staff</span><b>${m(d.money.staffAdjust)}</b><span class="delta muted">credits, refunds and corrections</span></div>
    </section>
    ${canMoney ? '<div class="p3-wacts"><button class="btn gold sm" data-adjust="give">Give cash</button><button class="btn ghost sm" data-adjust="take">Take cash back</button><span class="muted small">Refund a single bet or pack buy from its row below. Everything is logged with your name and the reason.</span></div>' : d.walletMode === 'seamless' ? '<p class="muted small">This player’s money is held by their casino’s wallet, so changes are made there.</p>' : ''}
    <div class="card"><div class="card-h"><h2>${walletAll ? 'Everything, bets and wins included' : 'Money in and out'}</h2><span class="muted small">${walletAll ? 'Latest 200 rows' : 'Deposits, withdrawals, prizes, entry fees, packs and staff changes. Bets and wins are in the Bets tab'}</span><button type="button" class="btn ghost xs" data-wall>${walletAll ? 'Money only' : 'Show bets and wins too'}</button></div>
    ${wRows.length ? `<table class="tbl" data-paged="25"><thead><tr><th>When</th><th>Type</th><th class="r">Amount</th><th class="r">Balance after</th><th>Note</th><th></th></tr></thead><tbody>${wRows.map((t) => {
    const out = t.type === 'bet' || t.type === 'pack' || (t.type === 'adjust' && t.amount < 0);
    const canRefund = canMoney && t.status === 'ok' && (t.type === 'bet' || t.type === 'pack');
    const act = refunded.has(t.id) ? '<span class="pill ok">Refunded</span>' : canRefund ? `<button class="btn ghost xs" data-refund="${esc(t.id)}" data-amt="${Math.abs(t.amount)}">Refund</button>` : t.status === 'ok' ? '' : pill(t.status, 'warn');
    return `<tr><td class="nowrap muted">${dateTime(t.createdAt)}</td><td>${esc(txName(t))}</td><td class="r num ${out ? 'neg' : 'pos'}">${out ? '−' : '+'}${m(Math.abs(t.amount))}</td><td class="r num muted">${t.balanceAfter != null ? m(t.balanceAfter) : '—'}</td><td class="small">${esc(txNote(t))}</td><td class="r">${act}</td></tr>`;
  }).join('')}</tbody></table><p class="muted small">Latest ${num(wRows.length)}. Older ones are in the Timeline.</p>` : '<div class="empty small">No money has moved yet.</div>'}</div>`;
  const chatLog = d.audit.filter((a) => a.action.startsWith('chat.'));
  const support = `<section class="cols2">
      <div class="card"><div class="card-h"><h2>Messages from the team</h2>${canW ? '<button class="btn ghost xs" data-msgp>New message</button>' : ''}</div><div data-p3-msgs><div class="empty small">Loading…</div></div></div>
      <div class="card"><div class="card-h"><h2>Support conversations</h2><span class="pill">Intercom · coming</span></div>
        <p class="muted small">Once Intercom is connected, this player’s support chats show here, newest first, with a link to open each one in Intercom. Until then, search Intercom for this player ID:</p>
        <div class="p3-pid"><code>${esc(p.externalId)}</code><button class="btn ghost xs" data-copy="${esc(p.externalId)}">Copy</button></div>
        <p class="muted small">The player sees the same ID in the site’s Live Support panel, so they can read it out.</p>
      </div>
      <div class="card"><div class="card-h"><h2>Community chat</h2>${canW ? `<button class="btn ghost xs" data-chatmute>${(p.chatMute?.until ?? 0) > Date.now() ? 'Unmute' : 'Mute'}</button>` : ''}</div>
        ${chatLog.length ? `<table class="tbl"><tbody>${chatLog.map((a) => `<tr><td class="nowrap muted">${dateTime(a.at)}</td><td>${esc(actionName(a.action))}</td><td class="small muted">${esc(a.detail && typeof a.detail.text === 'string' ? `“${a.detail.text}”` : a.detail && a.detail.reason ? String(a.detail.reason) : '')}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nothing on record: no mutes, stopped messages or strikes.</div>'}
        <p class="muted small">Chat messages themselves aren’t kept yet; mutes, stopped messages and reports are. The full message history arrives with the chat server.</p>
      </div>
    </section>`;
  const bonusRows = Object.entries(d.money.bonusBy).sort((a, b) => b[1] - a[1]);
  const bonuses = `<section class="cols2">
      <div class="card"><div class="card-h"><h2>Cash bonuses paid</h2><b>${m(d.money.bonuses)}</b></div>
        ${bonusRows.length ? `<table class="tbl"><tbody>${bonusRows.map(([k, v]) => `<tr><td>${esc(BONUS_NAMES[k] ?? k)}</td><td class="r num">${m(v)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No bonuses claimed yet.</div>'}
        ${d.money.staffAdjust ? `<p class="muted small">Staff adjustments (not bonuses): ${m(d.money.staffAdjust)}</p>` : ''}
      </div>
      <div class="card p3-tours"><div class="card-h"><h2>Tournaments</h2><span class="muted small">${d.tours.length ? `${num(d.tours.length)} entered · paid ${usd(d.tours.reduce((a, t) => a + t.paidUsd, 0) * M)} · won ${usd(d.tours.reduce((a, t) => a + (t.prizeUsd ?? 0), 0) * M)}` : ''}</span></div>
        ${d.tours.length ? `<table class="tbl"><thead><tr><th>Tournament</th><th>Played</th><th class="r">Paid</th><th class="r">Finished</th><th class="r">Prize</th><th>Status</th></tr></thead><tbody>${d.tours.map((t) => `<tr><td>${esc(t.name)}${t.rebuys ? ` <span class="muted small">${t.rebuys} rebuy${t.rebuys === 1 ? '' : 's'}</span>` : ''}</td><td class="nowrap muted">${t.startsAt ? dateTime(t.startsAt) : dateTime(t.joinedAt)}</td><td class="r num">${t.paidUsd ? usd(t.paidUsd * M) : 'Free'}</td><td class="r num">${t.rank ? ordinalOf(t.rank) : '—'}</td><td class="r num ${t.prizeUsd ? 'pos' : ''}">${t.prizeUsd ? usd(t.prizeUsd * M) : '—'}</td><td>${t.settledAt ? pill(t.prizeUsd ? 'Paid' : 'Finished', t.prizeUsd ? 'ok' : '') : t.state === 'finished' ? pill('Paying out', 'warn') : t.state === 'live' ? pill('Playing', 'ok') : pill('Starts soon')}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Hasn’t entered a tournament yet.</div>'}
      </div>
      <div class="card"><div class="card-h"><h2>Free spins</h2><span class="muted small">won ${m(d.money.freeSpinWins)}</span>${can('rgs:write') ? '<button class="btn ghost xs" data-give>Give free spins</button>' : ''}</div>
        ${d.grants.length ? `<table class="tbl"><thead><tr><th>Given</th><th>Campaign</th><th>Games</th><th class="r">Played</th><th class="r">Won</th><th>Status</th></tr></thead><tbody>${d.grants.map((g) => `<tr><td class="nowrap muted">${ago(g.createdAt)}</td><td>${esc(g.campaignId)}</td><td class="small">${g.gameIds.map((x) => esc(gameName(x))).join(', ')}</td><td class="r num">${g.used} / ${g.total}</td><td class="r num">${money(g.won, g.currency)}</td><td>${pill(g.status)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No free spins given.</div>'}
      </div>
    </section>`;
  const notes = `<div class="card">
      ${canW ? '<form class="form p3-note" data-note><textarea name="text" rows="3" maxlength="2000" placeholder="Add a note for the team: what happened, what you did, what to watch for" required></textarea><button class="btn gold sm">Add note</button></form>' : ''}
      ${(p.notes ?? []).length ? `<ul class="p3-notes">${[...(p.notes ?? [])].reverse().map((n) => `<li><small class="muted">${esc(n.by)} · ${dateTime(n.at)}</small><p>${esc(n.text)}</p></li>`).join('')}</ul>` : '<div class="empty small">No notes yet.</div>'}
    </div>`;
  // a money change the site made by itself (rakeback, rain, a prize) reads as what it was, by "Automatic"
  const AUTO = /^(rewards|rain|chat|tournament|raffle|race|missions?|system(:.*)?|vip|packs|commission|auto)$/;
  const history = `<div class="card">${d.audit.length ? `<table class="tbl" data-paged="25"><thead><tr><th>When</th><th>What</th><th>By</th><th class="r">Amount</th><th>Detail</th></tr></thead><tbody>${d.audit.map((a) => {
    const det = (a.detail ?? {}) as Record<string, unknown>;
    const money = a.action === 'wallet.adjust' && typeof det.amount === 'number';
    const what = money ? moneyLabel({ type: 'adjust', note: String(det.reason ?? ''), amount: Number(det.amount) }) : actionName(a.action);
    const by = a.actor.startsWith('player:') ? 'The player' : AUTO.test(a.actor) ? 'Automatic' : a.actor;
    const rest = Object.entries(det)
      .filter(([k, v]) => v !== undefined && typeof v !== 'object' && !(money && (k === 'amount' || k === 'currency' || (k === 'reason' && !/^(refund|delete)|^[A-Z]/.test(String(v))))))
      .map(([k, v]) => `${k}: ${k === 'amount' || k === 'amountUsd' ? (k === 'amountUsd' ? usd(Number(v) * M) : m(Number(v))) : v}`)
      .join(' · ');
    return `<tr><td class="nowrap muted">${dateTime(a.at)}</td><td>${esc(what)}</td><td class="small ${by === 'Automatic' ? 'muted' : ''}">${esc(by)}</td><td class="r num">${money ? `<span class="${Number(det.amount) < 0 ? 'neg' : 'pos'}">${Number(det.amount) < 0 ? '−' : '+'}${m(Math.abs(Number(det.amount)))}</span>` : ''}</td><td class="small muted">${esc(rest)}</td></tr>`;
  }).join('')}</tbody></table>` : '<div class="empty small">Nothing recorded yet.</div>'}</div>`;
  const secRow = (t: string, sub: string, btn: string) => `<div class="p3-srow"><div><b>${t}</b><span class="muted small">${sub}</span></div>${btn}</div>`;
  const security = `<section class="cols2">
      <div class="card"><div class="card-h"><h2>Sign-in</h2></div>
        ${secRow('Sign-in lock', d.security.lockedUntil ? `Locked after too many wrong passwords or 2FA codes. Lifts by itself at ${new Date(d.security.lockedUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.` : 'Not locked. 8 wrong passwords or codes lock the account for 15 minutes.', canW && d.security.lockedUntil ? '<button class="btn gold sm" data-sup="unlock">Unlock now</button>' : '<span class="pill ok">Open</span>')}
        ${secRow('Password reset', p.resetUntil && p.resetUntil > Date.now() ? `A reset link is open until ${dateTime(p.resetUntil)}.` : 'Make a one-time link (24 hours) for a player who can’t sign in, and send it to them yourself.', canW && p.email ? '<button class="btn ghost sm" data-reset>Make reset link</button>' : '')}
        ${secRow('Two-factor (2FA)', d.security.tfa ? 'On: an authenticator code is asked at sign-in.' : 'Off.', canW && d.security.tfa ? '<button class="btn ghost sm" data-sup="resetTfa">Remove 2FA</button>' : '')}
        ${secRow('Devices', 'Sign them out on every device, e.g. if they think someone else has their password.', canW && p.email ? '<button class="btn ghost sm" data-sup="signOut">Sign out everywhere</button>' : '')}
      </div>
      <div class="card"><div class="card-h"><h2>Account</h2></div>
        ${secRow('Status', p.blocked ? `${STATUS_NAMES[p.blockKind ?? 'suspended']}: ${esc(p.blockedReason ?? '')}${p.blockedUntil ? ` · reopens ${dateTime(p.blockedUntil)}` : ''}` : 'Active: can sign in, deposit and play.', canW ? `<button class="btn ${p.blocked ? 'gold' : 'ghost'} sm" data-block>${p.blocked ? 'Reopen' : 'Change'}</button>` : '')}
        ${secRow('Identity (KYC)', p.kyc === 'verified' ? 'Verified.' : p.kyc === 'required' ? 'Required: withdrawals wait for documents.' : 'Not asked for.', canW && p.email ? '<button class="btn ghost sm" data-kyc>Change</button>' : '')}
        ${secRow('Terms of Service', p.terms ? `Accepted version ${p.terms.version} on ${dateTime(p.terms.at)}.` : 'No record (signed up before terms were tracked).', '')}
        ${secRow('Their data (GDPR)', p.erasedAt ? `Personal data erased on ${dateTime(p.erasedAt)}.` : 'Download everything we hold about them, or erase their personal details if they ask. Money and play records are kept, without their name.', canW && !p.erasedAt ? `<span class="row-btns"><button class="btn ghost sm" data-gdpr-x>Download</button>${can('admins:write') ? '<button class="btn ghost sm" data-gdpr-del>Erase</button>' : ''}</span>` : '')}
        ${can('admins:write') && !p.deletedAt ? secRow('Delete player', 'Remove them from the back office, e.g. a test account. Their details are erased; money and play records stay, without a name. Their balance must be $0.', '<button class="btn ghost sm danger-t" data-pdel>Delete</button>') : ''}
        ${secRow('Email', p.email ? `${esc(p.email)} · ${d.security.verified ? 'confirmed' : 'not confirmed'}` : 'Visitor without an account.', '')}
        ${secRow('Mobile number', (p as Player & { phone?: string; phoneAt?: number }).phone ? `${esc((p as Player & { phone?: string }).phone!)}${(p as Player & { phoneAt?: number }).phoneAt ? ` · added ${ago((p as Player & { phoneAt?: number }).phoneAt!)}` : ''}` : 'Not added yet. Players are asked for it in their account (with a gift, if one is set in Promotions).', '')}
        ${p.email ? secRow('Test account', p.test ? 'On: a staff test account. Left out of reports, leaderboards and marketing emails; can bet its real balance on Sports.' : 'Off: a real player.', canW ? `<button class="btn ${p.test ? 'ghost' : 'gold'} sm" data-playertest>${p.test ? 'Turn off' : 'Turn on'}</button>` : '') : ''}
        ${p.email ? secRow('Sports test account', p.test ? 'On: a staff test account, so it can bet its real balance on Sports.' : (p as Player & { sportsTest?: boolean }).sportsTest ? 'On: can bet their real balance on Sports before betting opens to everyone. Sports bets count toward races, raffle, VIP and missions like casino bets.' : 'Off: can browse Sports but can’t place bets yet. Turn on to let them bet their real balance.', canW && !p.test ? `<button class="btn ${(p as Player & { sportsTest?: boolean }).sportsTest ? 'ghost' : 'gold'} sm" data-sportstest>${(p as Player & { sportsTest?: boolean }).sportsTest ? 'Turn off' : 'Turn on'}</button>` : '') : ''}
        ${secRow('Community chat', (p.chatMute?.until ?? 0) > Date.now() ? `Muted until ${dateTime(p.chatMute!.until)}.` : 'Can post.', canW ? `<button class="btn ghost sm" data-chatmute>${(p.chatMute?.until ?? 0) > Date.now() ? 'Unmute' : 'Mute'}</button>` : '')}
      </div>
    </section>`;
  const sportsCard = p.email ? `<div class="card" data-splim-card><div class="card-h"><h2>Sportsbook limits</h2>${canW ? `<button class="btn ${spLim ? 'ghost' : 'gold'} sm" data-splim>${spLim ? 'Change' : 'Limit this player'}</button>` : ''}</div><div data-splim-body><div class="muted small" style="padding:4px 0 8px">Loading…</div></div></div>` : '';
  const body: Record<string, string> = { overview, timeline, bets, txs, bonuses, security: security + sportsCard, notes, support, history };

  page(`
    <a href="#/players" class="back muted">← Players</a>
    <header class="ph">
      <span class="ph-av">${esc((p.name ?? p.externalId).slice(0, 1).toUpperCase())}</span>
      <div class="ph-main">
        <div class="ph-top"><h1>${esc(p.name ?? p.externalId)}</h1><span class="ph-status">${statusLine}</span></div>
        <div class="ph-meta">${p.email ? `<span>${esc(p.email)}</span>` : '<span>Visitor, no account</span>'}<button class="ph-id" data-copy="${esc(p.externalId)}" title="Copy player ID">${esc(p.externalId)}<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button><span>Joined ${ago(p.createdAt)}</span><span>Seen ${ago(p.lastSeenAt)}</span></div>
        ${(p.tags ?? []).length || canW ? `<div class="ph-tags">${tags}${canW ? `<button class="ph-tagbtn" data-tags>${(p.tags ?? []).length ? 'Edit tags' : '+ Add tag'}</button>` : ''}</div>` : ''}
        <div class="ph-acts">${acts}</div>
      </div>
    </header>
    <div class="p3-live" data-p3-live></div>
    ${alerts.length ? `<div class="p3-alerts">${alerts.join('')}</div>` : ''}
    <section class="kpis six">
      <div class="kpi"><span>Balance</span><b>${d.balance == null ? '—' : m(d.balance)}</b><span class="delta muted">${d.walletMode === 'seamless' ? 'held by operator' : 'cash'}</span></div>
      <div class="kpi"><span>Deposits</span><b>${m(d.money.deposits)}</b><span class="delta muted">${num(d.money.depositCount)} deposit${d.money.depositCount === 1 ? '' : 's'}</span></div>
      <div class="kpi"><span>Wagered</span><b>${m(d.play.stake)}</b><span class="delta muted">${num(d.play.rounds)} rounds</span></div>
      <div class="kpi"><span>Casino win (GGR)</span><b class="${d.play.ggr < 0 ? 'neg' : 'pos'}">${m(d.play.ggr)}</b><span class="delta muted">stakes less wins</span></div>
      <div class="kpi"><span>Bonuses paid</span><b>${m(d.money.bonuses)}</b><span class="delta muted">cash</span></div>
      <div class="kpi"><span>After bonuses (NGR)</span><b class="${d.play.ngr < 0 ? 'neg' : 'pos'}">${m(d.play.ngr)}</b></div>
    </section>
    <div class="p3-tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div data-p3-body>${body[tab] ?? overview}</div>`);
  if (tab === 'bets') {
    bindRoundClicks();
    bindBetFilters(id);
  }
  if (tab === 'timeline') bindTimeline(id, d.player.name ?? d.player.externalId);
  $('[data-wall]')?.addEventListener('click', () => {
    walletAll = !walletAll;
    void playerPage(id, 'txs');
  });
  const pg = $('[data-page]');
  pg.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => void playerPage(id, b.dataset.tab!)));
  $('[data-note]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      await call('addPlayerNote', { id, text: f.get('text') });
      toast('Note added', 'ok');
      void playerPage(id, 'notes');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-tags]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Player</span><h2>Tags</h2><p class="muted small">Short labels the team can search for in Players, e.g. vip-watch, bonus-abuse, high-roller. Separate them with commas.</p>
      <form class="form" data-tg><input name="tags" value="${esc((p.tags ?? []).join(', '))}" placeholder="high-roller, vip-watch"><button class="btn gold sm">Save tags</button></form>`);
    panel.querySelector('[data-tg]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = String(new FormData(e.target as HTMLFormElement).get('tags') ?? '');
      try {
        await call('setPlayerTags', { id, tags: raw.split(',') });
        close();
        toast('Tags saved', 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  $('[data-rebuild]')?.addEventListener('click', async () => {
    try {
      await call('rebuildProfile', { id });
      toast('Profile rebuilt from history', 'ok');
      void playerPage(id, tab);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-kyc]')?.addEventListener('click', () => {
    const opt = (v: string, l: string, sub: string) => `<label class="kyc-opt"><input type="radio" name="status" value="${v}" ${(p.kyc ?? 'none') === v ? 'checked' : ''}><span><b>${l}</b><small>${sub}</small></span></label>`;
    const { panel, close } = modal(`<span class="kicker">Player</span><h2>KYC for ${esc(p.name ?? p.externalId)}</h2>
      <p class="muted small">Deposits are never held. Ask for documents only when something calls for it; while KYC is required, withdrawals wait (once the cashier is connected).</p>
      <form class="form" data-kf>${opt('none', 'Not needed', 'The default: nothing held')}${opt('required', 'Required', 'Withdrawals wait until documents are checked')}${opt('verified', 'Verified', 'Documents checked')}
        <label>Note <small>for the team, optional</small><input name="note" maxlength="200" value="${esc(p.kycNote ?? '')}" placeholder="e.g. withdrawal over $2,000, ticket #123"></label>
        <button class="btn gold sm">Save</button></form>`);
    panel.querySelector('[data-kf]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        await call('setPlayerKyc', { id, status: f.get('status'), note: f.get('note') });
        close();
        toast('KYC saved', 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  pg.querySelectorAll<HTMLElement>('[data-sup]').forEach((b) =>
    b.addEventListener('click', async () => {
      const a = b.dataset.sup!;
      const ask: Record<string, string> = { unlock: 'Lift the sign-in lock? They can try their password again straight away.', resetTfa: 'Remove two-factor from this account? Only do this after checking it is really them (lost phone). They will be signed out everywhere.', signOut: 'Sign this player out on every device?' };
      if (!(await confirmDialog(ask[a]!))) return;
      try {
        await call('playerSupport', { id, action: a });
        toast({ unlock: 'Sign-in lock lifted', resetTfa: 'Two-factor removed', signOut: 'Signed out everywhere' }[a] ?? 'Done', 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $$('[data-msgp]').forEach((b) => b.addEventListener('click', async () => {
    const online = await call<{ players: { id: string }[] }>('liveNow').then((r) => r.players.some((x) => x.id === id)).catch(() => false);
    void messagePlayer(id, p.name ?? p.externalId, p.email, online, () => void playerPage(id, 'support'));
  }));
  const msgBox = document.querySelector<HTMLElement>('[data-p3-msgs]');
  if (msgBox) void call<{ at: number; title: string; body: string; channels: string[]; by: string; email?: { status: string } }[]>('playerMessages', { id }).then((rows) => {
    msgBox.innerHTML = rows.length ? `<ul class="p3-notes">${rows.map((r) => `<li><small class="muted">${esc(r.by)} · ${dateTime(r.at)} · ${r.channels.map((c) => (c === 'site' ? 'On the site' : `Email${r.email?.status === 'queued' ? ' (queued)' : r.email?.status === 'failed' ? ' (didn’t send)' : r.email?.status === 'no-email' ? ' (no address)' : ''}`)).join(' + ')}</small><p><b>${esc(r.title)}</b><br>${esc(r.body)}</p></li>`).join('')}</ul>` : '<div class="empty small">No messages sent yet.</div>';
  }).catch(() => (msgBox.innerHTML = '<div class="empty small">Couldn’t load messages.</div>'));
  $('[data-playertest]')?.addEventListener('click', async () => {
    try {
      await call('setPlayerTest', { id, on: !p.test });
      toast(!p.test ? 'Marked as a test account' : 'Back to a real player', 'ok');
      void playerPage(id, tab);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  // sportsbook limits: what they may stake now, and the editor
  const spBody = $('[data-splim-body]');
  if (spBody) {
    void Promise.all([call<SpEffective>('sportsPlayerLimits', { id }), call<SpRules>('sportsRules')]).then(([eff, rules]) => {
      spBody.innerHTML = spLimitSummary(spLim, eff, rules);
    }).catch(() => (spBody.innerHTML = '<div class="empty small">Couldn’t load the limits.</div>'));
  }
  $('[data-splim]')?.addEventListener('click', () => void sportsLimitsDialog(id, p.name ?? p.externalId, spLim, () => void playerPage(id, tab)));
  $('[data-sportstest]')?.addEventListener('click', async () => {
    const on = !(p as Player & { sportsTest?: boolean }).sportsTest;
    try {
      await call('setSportsTest', { id, on });
      toast(on ? 'Can now bet real balance in the Sports demo' : 'Sports demo betting turned off', 'ok');
      void playerPage(id, tab);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $$('[data-chatmute]').forEach((cb) => cb.addEventListener('click', async () => {
    if ((p.chatMute?.until ?? 0) > Date.now()) {
      try {
        await call('chatMute', { id, minutes: 0 });
        toast('Unmuted in chat', 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
      return;
    }
    const { panel, close } = modal(`<span class="kicker">Chat</span><h2>Mute ${esc(p.name ?? p.externalId)} in chat?</h2><p class="muted small">They can still play; they just can't post in chat until it ends. They see the reason when they try.</p>
      <form class="form" data-mu><label>For<select name="minutes"><option value="10">10 minutes</option><option value="60" selected>1 hour</option><option value="1440">24 hours</option><option value="10080">7 days</option><option value="525600">Permanently (1 year)</option></select></label>
      <label>Reason <small>shown to the player</small><input name="reason" required maxlength="120" placeholder="e.g. spamming links"></label><button class="btn danger sm">Mute</button></form>`);
    panel.querySelector('[data-mu]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        await call('chatMute', { id, minutes: Number(f.get('minutes')), reason: f.get('reason') });
        close();
        toast('Muted in chat', 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  // account status: active, suspended, self-excluded (both can end by themselves) or closed; a reason is always kept
  // VIP Match: place a player at a level they earned somewhere else; their own wagering can still take them higher
  $('[data-rglim]')?.addEventListener('click', () => void limitsDialog(p.id, p.name ?? p.externalId, () => route()));
  // end a break the player took (they called: taken by mistake). Logged with the reason in History
  $('[data-endbrk]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Responsible gambling</span><h2>End ${esc(p.name ?? p.externalId)}’s break?</h2>
      <p class="muted">They chose this break themselves, until ${dateTime(p.rgBreak!.until)}. Only end it if they’ve asked you to. Games, deposits and rewards open for them straight away.</p>
      <form class="form" data-ebf><label>Why (kept in their History)<input name="reason" maxlength="300" placeholder="e.g. Called support: took it by mistake" required></label>
      <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">End break</button></div></form>`);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-ebf]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const reason = String(new FormData(e.currentTarget as HTMLFormElement).get('reason') ?? '').trim();
      try {
        await call('endBreak', { id: p.id, reason });
        close();
        toast('Break ended: they can play again', 'ok');
        void route();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  $('[data-gift]')?.addEventListener('click', () => void giftDialog(p.id, p.name ?? p.externalId, () => route()));
  $('[data-viplv]')?.addEventListener('click', async () => {
    type Keep = { level: number; levelName: string; wagerUsd: number; days: number; fallback: number; fallbackName: string; wageredUsd: number; dueAt: number; kept: number } | null;
    const keep = await call<Keep>('vipKeepStatus', { id: p.id }).catch(() => null);
    const name = esc(p.name ?? p.externalId);
    const cur = keep?.level ?? d.vip.index;
    const opts = (sel: number, from = 0, label0 = 'What they’ve wagered') => LEVEL_NAMES.map((n, i) => (i < from ? '' : `<option value="${i}" ${i === sel ? 'selected' : ''}>${i === 0 ? label0 : esc(n)}</option>`)).join('');
    const status = keep
      ? `<div class="sx-note"><b>Keeping ${esc(keep.levelName)}:</b> ${$usd(keep.wageredUsd, false)} of ${$usd(keep.wagerUsd, false)} wagered, checked ${dateTime(keep.dueAt)}. Missed, they move to ${esc(keep.fallbackName)}.${keep.kept ? ` Kept ${keep.kept} time${keep.kept === 1 ? '' : 's'} so far.` : ''}</div>`
      : '';
    const { panel, close } = modal(`<form class="sx" data-vl>
        <div class="lo sx-head"><span class="lo-ic">${ic('trophy')}</span><h2>Set ${name}’s VIP level</h2><p>For VIP Match: start a player at the level they reached somewhere else. They still move up as they play. Level-up bonuses below it aren’t paid. Now: <b>${esc(d.vip.level)}</b>.</p></div>
        ${status}
        <section class="sx-group"><h4>Level</h4>
          <label class="sx-row"><span class="sx-t"><b>Place them at</b><small>Pick “What they’ve wagered” to undo a placement</small></span><span class="sx-sel"><select name="level" data-vl-level>${opts(cur)}</select></span></label>
        </section>
        <section class="sx-group" data-vl-keep><h4>To keep this level</h4>
          <label class="sx-row"><span class="sx-t"><b>Wager at least</b><small>0 means they keep it with no target</small></span><span class="sx-in pre"><input name="wagerUsd" type="number" min="0" step="100" value="${keep?.wagerUsd ?? 0}" inputmode="decimal"><i>$</i></span></label>
          <label class="sx-row"><span class="sx-t"><b>Every</b><small>Checked by itself at the end of each period</small></span><span class="sx-sel"><select name="days">${[7, 14, 30].map((x) => `<option value="${x}" ${x === (keep?.days ?? 7) ? 'selected' : ''}>${x} days</option>`).join('')}</select></span></label>
          <label class="sx-row"><span class="sx-t"><b>If they miss it, move to</b><small>Where you feel they belong</small></span><span class="sx-sel"><select name="fallback" data-vl-fb></select></span></label>
        </section>
        <section class="sx-group sx-stack"><label>Reason <small>kept in the audit log</small><input name="reason" maxlength="200" required placeholder="e.g. VIP Match: Black at another casino, proof checked"></label></section>
        <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Set level</button></div>
      </form>`);
    panel.classList.add('sx-panel');
    const lv = panel.querySelector<HTMLSelectElement>('[data-vl-level]')!;
    const fb = panel.querySelector<HTMLSelectElement>('[data-vl-fb]')!;
    const keepBox = panel.querySelector<HTMLElement>('[data-vl-keep]')!;
    const syncFb = () => {
      const L = Number(lv.value);
      keepBox.hidden = L === 0;
      const want = keep && Number(lv.value) === keep.level ? keep.fallback : Math.max(0, L - 1);
      fb.innerHTML = LEVEL_NAMES.slice(0, L).map((n, i) => `<option value="${i}" ${i === want ? 'selected' : ''}>${i === 0 ? 'What they’ve wagered' : esc(n)}</option>`).join('');
    };
    syncFb();
    lv.addEventListener('change', syncFb);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-vl]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        const r = await call<{ name?: string; keep: unknown }>('setVipLevel', { id: p.id, level: Number(f.get('level')), reason: f.get('reason'), keep: { wagerUsd: Number(f.get('wagerUsd') ?? 0), days: Number(f.get('days') ?? 7), fallback: Number(f.get('fallback') ?? 0) } });
        close();
        toast(`VIP level set: ${r.name ?? 'by wager'}${r.keep ? ', with a target to keep it' : ''}`, 'ok');
        route();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  $$('[data-block]').forEach((bb) => bb.addEventListener('click', async () => {
    if (p.blocked) {
      if (!(await confirmDialog(`Reopen ${p.name ?? p.externalId}’s account? They can sign in and play again straight away.`))) return;
      try {
        await call('setPlayerBlocked', { id, blocked: false, reason: 'reopened by staff' });
        toast('Account reopened', 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
      return;
    }
    const { panel, close } = modal(`<span class="kicker">Account status</span><h2>${esc(p.name ?? p.externalId)}</h2>
      <form class="form st-form" data-bl>
        <div class="st-opts">${(['suspended', 'excluded', 'closed'] as const).map((k, i) => `<label class="st-opt"><input type="radio" name="kind" value="${k}" ${i === 0 ? 'checked' : ''}><b>${STATUS_NAMES[k]}</b><span class="muted small">${{ suspended: 'Staff pause, e.g. while checking something. Signed out everywhere; balance kept.', excluded: 'The player asked to stop gambling. No sign-in or play until the end date.', closed: 'Closed for good. Only staff can reopen it.' }[k]}</span></label>`).join('')}</div>
        <label data-for>For <select name="for"><option value="1">24 hours</option><option value="7">7 days</option><option value="30" selected>30 days</option><option value="182">6 months</option><option value="365">1 year</option><option value="0">Until staff reopen it</option></select></label>
        <label>Reason <small>kept in the audit log</small><input name="reason" required maxlength="200" placeholder="e.g. self-exclusion request in ticket #123"></label>
        <div class="st-btns">${can('admins:write') && !p.deletedAt ? '<button type="button" class="btn ghost sm danger-t st-del" data-st-del>Delete player</button>' : ''}<button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn danger sm">Set status</button></div>
      </form>`);
    const form = panel.querySelector<HTMLFormElement>('[data-bl]')!;
    panel.querySelector('[data-st-del]')?.addEventListener('click', () => {
      close();
      openDelete();
    });
    const sync = () => (form.querySelector<HTMLElement>('[data-for]')!.style.display = (new FormData(form).get('kind') === 'closed' ? 'none' : ''));
    form.addEventListener('change', sync);
    sync();
    form.querySelector('[data-x]')!.addEventListener('click', close);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const kind = String(f.get('kind'));
      const days = Number(f.get('for'));
      try {
        await call('setPlayerBlocked', { id, blocked: true, kind, reason: f.get('reason'), until: kind !== 'closed' && days ? Date.now() + days * 86_400_000 : undefined });
        close();
        toast(`Account ${STATUS_NAMES[kind as 'closed'].toLowerCase()}`, 'ok');
        void playerPage(id, tab);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  // GDPR: everything we hold, as a file; or their personal details removed (owner only)
  $('[data-gdpr-x]')?.addEventListener('click', async () => {
    try {
      const r = await call<unknown>('exportPlayer', { id });
      download(`player-${(p.externalId ?? id).replace(/[^\w-]/g, '')}-data.json`, JSON.stringify(r, null, 2));
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-gdpr-del]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Their data (GDPR)</span><h3>Erase ${esc(p.name ?? p.externalId)}'s personal details?</h3>
      <p class="muted small">Their email, name, devices and notes are removed and the account is closed. Bets, payments and the audit log stay (the law requires them) but no longer say who it was. This can't be undone. Their balance must be $0 first.</p>
      <form class="form" data-er><label>Reason<input name="reason" required maxlength="200" placeholder="e.g. Player asked by email on 19 Dec"></label>
      <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn sm danger">Erase personal details</button></div></form>`);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-er]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await call('erasePlayer', { id, reason: new FormData(e.target as HTMLFormElement).get('reason') });
        close();
        toast('Personal details erased', 'ok');
        route();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  function openDelete() {
    const who = p.name ?? p.externalId ?? id;
    const bal = d.balance ?? 0;
    const owes = bal > 0;
    const balNote = !owes
      ? ''
      : p.test
        ? `<label class="pd-take"><input type="checkbox" name="take" checked><span>Take back the ${esc(money(bal, p.currency))} test balance first</span></label>`
        : `<p class="pd-warn">They have <b>${esc(money(bal, p.currency))}</b> in their balance. Pay it out, or take it back in Wallet with a reason, before deleting.</p>`;
    const { panel, close } = modal(`<form class="sx" data-pd autocomplete="off">
        <div class="lo"><span class="lo-ic danger">${ic('trash')}</span><h2>Delete ${esc(who)}?</h2><p>They disappear from Players and search, can't sign in again, and their email, name, devices and notes are erased. Bets, payments and the audit log stay, as the money records must, without their name. This can't be undone.</p></div>
        ${balNote}
        ${owes && !p.test ? '' : '<section class="sx-group sx-stack"><h4>Why</h4><label>Reason<input name="reason" required maxlength="200" placeholder="e.g. Test account"></label></section>'}
        <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button>${owes && !p.test ? '<button type="button" class="lo-go" data-pd-wallet>Open Wallet</button>' : '<button class="lo-go danger">Delete player</button>'}</div>
      </form>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector('[data-pd-wallet]')?.addEventListener('click', () => {
      close();
      void playerPage(id, 'txs');
    });
    panel.querySelector<HTMLFormElement>('[data-pd]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        await call('deletePlayer', { id, reason: f.get('reason'), takeBackTest: f.get('take') === 'on' });
        close();
        toast(`${who} deleted`, 'ok');
        location.hash = '#/players';
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }
  $('[data-pdel]')?.addEventListener('click', openDelete);
  // a one-time reset link for a player who can't sign in: support sends it themselves (no email service yet)
  $('[data-reset]')?.addEventListener('click', async () => {
    try {
      const r = await call<{ token: string; expiresAt: number }>('playerResetLink', { id });
      const url = `${location.origin}/?reset=${r.token}`;
      const { panel, close } = modal(`<span class="kicker">Password reset</span><h2>Link for ${esc(p.name ?? p.externalId)}</h2>
        <p class="muted small">Send this to the player through a channel you trust (the email on the account${p.email ? `, ${esc(p.email)}` : ''}). It works once, until ${dateTime(r.expiresAt)}, and signs them out everywhere when used. Making a new link cancels this one.</p>
        <div class="p3-pid"><code>${esc(url)}</code><button class="btn ghost xs" data-copy="${esc(url)}">Copy</button></div>
        <div class="st-btns"><button class="btn gold sm" data-x>Done</button></div>`);
      panel.querySelector('[data-x]')!.addEventListener('click', () => {
        close();
        void playerPage(id, 'security');
      });
      panel.querySelector<HTMLElement>('[data-copy]')!.addEventListener('click', () => void navigator.clipboard?.writeText(url).then(() => toast('Link copied', 'ok')));
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-give]')?.addEventListener('click', () => grantDialog(() => void playerPage(id, 'bonuses'), { operatorId: p.operatorId, playerId: p.externalId }));
  // give cash or take it back: one dialog, a reason from a short list plus the detail, all logged
  $$('[data-adjust]').forEach((ab) => ab.addEventListener('click', () => {
    let dir: 'give' | 'take' = ab.dataset.adjust === 'take' ? 'take' : 'give';
    const REASONS = ['Goodwill', 'Compensation for a fault', 'Refund', 'Correction', 'Promotion prize', 'Other'];
    const { panel, close } = modal(`<span class="kicker">Wallet · ${esc(p.name ?? p.externalId)}</span><h2>Give or take cash</h2>
      <p class="muted small">Balance now ${d.balance == null ? '—' : m(d.balance)}. It changes straight away and shows on their transactions as a staff line.</p>
      <form class="form" data-adj>
        <div class="seg p3-dir" role="radiogroup"><button type="button" data-dir="give">Give cash</button><button type="button" data-dir="take">Take cash back</button></div>
        <label>Amount (${esc(cur)})<input name="amount" type="number" min="0.01" step="0.01" required placeholder="25.00"></label>
        <label>Reason<select name="why">${REASONS.map((r) => `<option>${r}</option>`).join('')}</select></label>
        <label>Details <small>for the team: ticket, round or what happened</small><input name="reason" required maxlength="160" placeholder="Ticket #123, game froze mid-spin"></label>
        <button class="btn gold" data-adj-go>Give cash</button></form>`);
    const sync = () => {
      panel.querySelectorAll<HTMLElement>('[data-dir]').forEach((x) => x.classList.toggle('on', x.dataset.dir === dir));
      panel.querySelector('[data-adj-go]')!.textContent = dir === 'give' ? 'Give cash' : 'Take cash back';
      panel.querySelector('[data-adj-go]')!.className = `btn ${dir === 'give' ? 'gold' : 'danger'}`;
    };
    sync();
    panel.querySelectorAll<HTMLElement>('[data-dir]').forEach((x) => x.addEventListener('click', () => ((dir = x.dataset.dir as typeof dir), sync())));
    panel.querySelector('[data-adj]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      const amt = Math.round(Math.abs(Number(f.get('amount'))) * M);
      if (!amt) return toast('Enter an amount', 'err');
      if (dir === 'take' && d.balance != null && amt > d.balance) return toast(`They only have ${m(d.balance)}`, 'err');
      try {
        const res = await call<{ done: boolean }>('adjustBalance', { id, currency: cur, amount: dir === 'give' ? amt : -amt, reason: `${f.get('why')}: ${f.get('reason')}` });
        close();
        if (!res.done) toast('This amount needs a second person: it’s waiting in Alerts for someone else to approve', 'info', { ms: 6000 });
        else toast(dir === 'give' ? `${m(amt)} given and logged` : `${m(amt)} taken back and logged`, 'ok');
        void playerPage(id, 'txs');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  // refund one bet or pack buy, once
  $$('[data-refund]').forEach((rb) => rb.addEventListener('click', () => {
    const txId = rb.dataset.refund!;
    const amt = Number(rb.dataset.amt);
    const { panel, close } = modal(`<span class="kicker">Wallet · refund</span><h2>Refund ${m(amt)}?</h2><p class="muted small">It goes back to their balance now, as its own line. A transaction can only be refunded once.</p>
      <form class="form" data-rf><label>Why <small>shown to the team and in the audit log</small><input name="reason" required maxlength="160" placeholder="Game froze, ticket #123"></label><button class="btn gold">Refund ${m(amt)}</button></form>`);
    panel.querySelector('[data-rf]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await call('refundTx', { id, txId, reason: new FormData(e.target as HTMLFormElement).get('reason') });
        close();
        toast(`${m(amt)} refunded and logged`, 'ok');
        void playerPage(id, 'txs');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  $('[data-devok]')?.addEventListener('click', async () => {
    try {
      await call('clearSharedDevice', { ids: [id] });
      toast('Checked: they can join rain again', 'ok');
      void playerPage(id, tab);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $$('[data-copy]').forEach((cb) => cb.addEventListener('click', () => {
    void navigator.clipboard?.writeText(cb.dataset.copy!).then(() => toast('Player ID copied', 'ok'));
  }));
  startPlayerLive(id);
}

// ------------------------------------------------------------------ rounds

async function roundsPage(q: URLSearchParams) {
  title('Bets');
  const args = { id: q.get('id') || undefined, player: q.get('player') || undefined, operatorId: q.get('op') || (ONE_OP ? 'house' : undefined), gameId: q.get('game') || undefined, status: q.get('status') || undefined, minX: q.get('minx') ? Number(q.get('minx')) : undefined, offset: Number(q.get('o') ?? 0), limit: 50 };
  const r = await call<{ total: number; rows: Round[] }>('rounds', args);
  const qs = (o: number) => `#/rounds?id=${q.get('id') ?? ''}&player=${encodeURIComponent(q.get('player') ?? '')}&op=${q.get('op') ?? ''}&game=${q.get('game') ?? ''}&status=${q.get('status') ?? ''}&minx=${q.get('minx') ?? ''}&o=${o}`;
  page(`
    <form class="toolbar" data-rs>
      <input name="id" placeholder="Round id" value="${esc(q.get('id') ?? '')}">
      <input name="player" placeholder="Player id, username or email" autocomplete="off" data-1p-ignore data-lpignore="true" value="${esc(q.get('player') ?? '')}">
      ${ONE_OP ? '' : `<select name="op"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${o.id === q.get('op') ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`}
      <select name="game"><option value="">All games</option>${games.map((g) => `<option value="${esc(g.id)}" ${g.id === q.get('game') ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
      <select name="status"><option value="">Any status</option>${['closed', 'open', 'debited', 'voided', 'rolledBack', 'failed'].map((s) => `<option value="${s}" ${s === q.get('status') ? 'selected' : ''}>${s === 'debited' ? 'in progress' : s === 'rolledBack' ? 'refunded' : s}</option>`).join('')}</select>
      <input name="minx" type="number" min="0" step="1" placeholder="Min ×" value="${esc(q.get('minx') ?? '')}" style="width:90px">
      <button class="btn ghost sm">Filter</button><span class="muted small">${num(r.total)} rounds</span>
    </form>
    <div class="card">${roundsTable(r.rows)}${pager(r.total, args.offset, qs)}</div>`);
  $('[data-rs]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    location.hash = `#/rounds?id=${encodeURIComponent(String(f.get('id')).trim())}&player=${encodeURIComponent(String(f.get('player') ?? '').trim())}&op=${f.get('op')}&game=${f.get('game')}&status=${f.get('status')}&minx=${f.get('minx')}`;
  });
  bindRoundClicks();
}

// ------------------------------------------------------------------ reports

async function reportsPage() {
  title('Reports');
  filterBar({ ops: true, games: true });
  const rows = await call<DailyStat[]>('dailyRows', { from: filters.from, to: filters.to, operatorId: filters.operatorId || undefined, gameId: filters.gameId || undefined });
  const set = await call<Settings>('settings');
  const fx = (c: string) => set.fxToUsd[c] ?? 1;
  rows.sort((a, b) => b.day.localeCompare(a.day) || a.operatorId.localeCompare(b.operatorId));
  const tot = rows.reduce((t, r) => ({ rounds: t.rounds + r.rounds, stake: t.stake + r.stake * fx(r.currency), win: t.win + r.win * fx(r.currency) }), { rounds: 0, stake: 0, win: 0 });
  page(`
    <div class="page-h"><p class="muted">Daily rows per operator × game × currency. Amounts in each row's own currency; totals in USD-equivalent at the reporting rates in settings.</p><button class="btn ghost sm" data-csv>Export CSV</button></div>
    <section class="kpis four"><div class="kpi"><span>Turnover</span><b>${usd(tot.stake, true)}</b></div><div class="kpi"><span>Wins</span><b>${usd(tot.win, true)}</b></div><div class="kpi"><span>GGR</span><b>${usd(tot.stake - tot.win, true)}</b></div><div class="kpi"><span>RTP</span><b>${pct(tot.stake ? tot.win / tot.stake : 0)}</b></div></section>
    <div class="card"><table class="tbl"><thead><tr><th>Day</th><th>Operator</th><th>Game</th><th class="r">Rounds</th><th class="r">Turnover</th><th class="r">Wins</th><th class="r">GGR</th><th class="r">RTP</th></tr></thead><tbody>
    ${rows
      .slice(0, 400)
      .map((r) => `<tr><td class="nowrap">${shortDay(r.day)}</td><td>${esc(opName(r.operatorId))}</td><td>${esc(gameName(r.gameId))}</td><td class="r num">${num(r.rounds)}</td><td class="r num">${money(r.stake, r.currency)}</td><td class="r num">${money(r.win, r.currency)}</td><td class="r num ${r.stake - r.win < 0 ? 'neg' : ''}">${money(r.stake - r.win, r.currency)}</td><td class="r num">${pct(r.stake ? r.win / r.stake : 0)}</td></tr>`)
      .join('') || '<tr><td colspan="8" class="muted">No activity in this range.</td></tr>'}
    </tbody></table>${rows.length > 400 ? '<p class="muted small">Showing 400 rows; the CSV has all of them.</p>' : ''}</div>`);
  $('[data-csv]').addEventListener('click', () => {
    const head = 'day,operator,game,currency,rounds,turnover,wins,ggr,rtp,ggr_usd,players,features,bonus_buys,big_wins';
    const lines = rows.map((r) => [r.day, r.operatorId, r.gameId, r.currency, r.rounds, r.stake / M, r.win / M, (r.stake - r.win) / M, r.stake ? (r.win / r.stake).toFixed(6) : '', (((r.stake - r.win) * fx(r.currency)) / M).toFixed(2), r.players.length, r.features, r.bonusBuys, r.bigWins].join(','));
    download(`ggr-${filters.from}-to-${filters.to}.csv`, [head, ...lines].join('\n'));
  });
}

// ------------------------------------------------------------------ audit

// ------------------------------------------------------------------ Player events (the CRM event stream)

const EVENT_GROUPS = ['Account', 'Money', 'Play', 'Loyalty', 'Social', 'Lobby'];
const eventTypes: Record<string, { group: string; label: string }> = EVENT_TYPES;
const USD_KEYS = new Set(['amountUsd', 'stakeUsd', 'winUsd', 'costUsd', 'betUsd', 'wonUsd', 'prizeUsd', 'entryUsd']);
/** one event's data in a line staff can read */
function eventDetail(e: PlayerEvent) {
  const d = e.data ?? {};
  const bits: string[] = [];
  for (const [k, v] of Object.entries(d)) {
    if (v === undefined || v === null || k === 'roundId' || k === 'grantId' || k === 'tourId' || k === 'of') continue;
    if (k === 'tour') {
      bits.push(String(v));
      continue;
    }
    if (k === 'rank') {
      bits.push(`${ordinalOf(Number(v))}${d.of ? ` of ${d.of}` : ''}`);
      continue;
    }
    if (k === 'view') {
      bits.push(`${String(v).replace(/[-_]/g, ' ')} page`);
      continue;
    }
    if (k === 'credits') {
      bits.push(`${num(Number(v))} credits`);
      continue;
    }
    if (k === 'entryUsd' && !v) {
      bits.push('free entry');
      continue;
    }
    if (USD_KEYS.has(k)) {
      if ((k === 'stakeUsd' || k === 'prizeUsd') && !v) continue;
      bits.push(`${{ amountUsd: '', stakeUsd: 'bet ', winUsd: 'won ', costUsd: 'cost ', betUsd: 'per spin ', wonUsd: 'won ', prizeUsd: 'won ', entryUsd: 'entry ' }[k] ?? ''}${usd(Number(v) * M)}`);
    } else if (k === 'gameId') bits.push(gameName(String(v)));
    else if (k === 'gameIds' && Array.isArray(v)) bits.push(v.map((x) => gameName(String(x))).join(', '));
    else if (k === 'payoutX') Number(v) > 0 && bits.push(mult(Number(v)));
    else if (k === 'free') bits.push('free spin');
    else if (k === 'first') v && bits.push('first deposit');
    else if (typeof v !== 'object') bits.push(`${k === 'rewardId' ? '' : k + ' '}${v}`);
  }
  return bits.join(' · ');
}
function eventsTable(rows: (PlayerEvent & { name?: string })[], withPlayer: boolean) {
  if (!rows.length) return '<div class="empty small">No events yet.</div>';
  return `<table class="tbl ev-tbl"><thead><tr><th>When</th>${withPlayer ? '<th>Player</th>' : ''}<th>Event</th><th>Detail</th></tr></thead><tbody>${rows.map((e) => {
    const t = eventTypes[e.type];
    return `<tr><td class="nowrap muted" data-at="${e.at}" title="${esc(dateTime(e.at))}">${ago(e.at)}</td>${withPlayer ? `<td><a href="#/players/${encodeURIComponent(e.playerId)}">${esc(e.name ?? e.playerId)}</a></td>` : ''}<td><span class="ev-k g-${esc((t?.group ?? 'other').toLowerCase())}">${esc(t?.label ?? e.type)}</span></td><td class="small">${esc(eventDetail(e))}</td></tr>`;
  }).join('')}</tbody></table>`;
}
async function eventsPage(q: URLSearchParams) {
  title('Activity');
  const group = q.get('group') ?? '';
  const type = q.get('type') ?? '';
  const [list, counts] = await Promise.all([
    call<{ rows: (PlayerEvent & { name?: string })[]; types: typeof eventTypes }>('events', { group: group || undefined, type: type || undefined, limit: 150 }),
    call<{ total: number; players: number; counts: Record<string, number>; hourly: { hour: number; groups: Record<string, number>; players: number }[] }>('eventCounts', { hours: 24 }),
  ]);
  const by = (g: string) => Object.entries(counts.counts).filter(([k]) => eventTypes[k]?.group === g).reduce((a, [, n]) => a + n, 0);
  const top = Object.entries(counts.counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  page(`<div class="page-h"><p class="muted">Everything players do, as it happens: sign-ups, deposits, games, rounds, rewards and clicks. Segments, bonus triggers and the CRM (Optimove) read from this stream. Kept for 90 days; each player’s profile keeps its totals for good.</p><button class="btn ghost sm" data-ev-live>Live: on</button></div>
    <section class="kpis six">
      <div class="kpi"><span>Events, last 24 h</span><b>${num(counts.total)}</b><span class="delta muted">${num(counts.players)} players</span></div>
      ${EVENT_GROUPS.slice(0, 5).map((g) => `<div class="kpi"><span>${g}</span><b>${num(by(g))}</b><span class="delta muted">${esc(top.filter(([k]) => eventTypes[k]?.group === g).slice(0, 2).map(([k, n]) => `${eventTypes[k]!.label.toLowerCase()} ${num(n)}`).join(' · ') || '—')}</span></div>`).join('')}
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Activity by hour</h2><span class="legend">${['Play', 'Money', 'Account', 'Loyalty'].map((g, i) => `<i style="background:${SERIES[i]}"></i>${g}`).join('')}</span></div><div class="chart" data-ev-chart></div></div>
      <div class="card"><div class="card-h"><h2>Active players by hour</h2><span class="muted small">Last 24 hours</span></div><div class="chart" data-ev-players></div></div>
    </section>
    <div class="ev-filters">
      <div class="seg">${['', ...EVENT_GROUPS].map((g) => `<button data-ev-group="${g}" class="${g === group && !type ? 'on' : ''}">${g || 'All'}</button>`).join('')}</div>
      <select data-ev-type><option value="">Every kind</option>${Object.entries(eventTypes).filter(([, t]) => !group || t.group === group).map(([k, t]) => `<option value="${esc(k)}" ${k === type ? 'selected' : ''}>${esc(t.group)} · ${esc(t.label)}</option>`).join('')}</select>
    </div>
    <div class="card" data-ev-body>${eventsTable(list.rows, true)}</div>`);
  const hl = counts.hourly.map((h) => `${String(new Date(h.hour).getHours()).padStart(2, '0')}:00`);
  const evc = document.querySelector<HTMLElement>('[data-ev-chart]');
  if (evc) lineChart(evc, hl, ['Play', 'Money', 'Account', 'Loyalty'].map((g, i) => ({ name: g, values: counts.hourly.map((h) => h.groups[g] ?? 0), color: SERIES[i]! })), { fmt: (v) => num(v), name: 'evh' });
  const evp = document.querySelector<HTMLElement>('[data-ev-players]');
  if (evp) barChart(evp, counts.hourly.map((h, i) => ({ label: hl[i]!, value: h.players })), { fmt: (v) => num(v), axisFmt: (v) => (Number.isInteger(v) ? num(v) : ''), name: 'evp', height: 200 });
  const go = (g: string, t: string) => {
    const u = new URLSearchParams();
    if (g) u.set('group', g);
    if (t) u.set('type', t);
    location.hash = `#/events${u.toString() ? '?' + u : ''}`;
  };
  $$('[data-ev-group]').forEach((b) => b.addEventListener('click', () => go(b.dataset.evGroup!, '')));
  $<HTMLSelectElement>('[data-ev-type]').addEventListener('change', (e) => go(group, (e.target as HTMLSelectElement).value));
  // live: new events appear every few seconds while the page is open
  let live = true;
  const btn = $('[data-ev-live]');
  btn.addEventListener('click', () => {
    live = !live;
    btn.textContent = `Live: ${live ? 'on' : 'off'}`;
  });
  // one live timer for the page: a new filter replaces it, so an old one can't draw the wrong list over this one.
  // The table is only rebuilt when new events arrive; otherwise just the "3m ago" times move on.
  if (evTimer) clearInterval(evTimer);
  const sig = (rows: PlayerEvent[]) => `${rows.length}|${rows[0]?.id ?? ''}`;
  let last = sig(list.rows);
  const myHash = location.hash;
  evTimer = setInterval(async () => {
    const body = document.querySelector<HTMLElement>('[data-ev-body]');
    if (!body || location.hash !== myHash) return void (clearInterval(evTimer), (evTimer = undefined));
    if (!live || document.hidden) return;
    try {
      const r = await call<{ rows: (PlayerEvent & { name?: string })[] }>('events', { group: group || undefined, type: type || undefined, limit: 150 });
      if (location.hash !== myHash) return;
      if (sig(r.rows) !== last) {
        last = sig(r.rows);
        body.innerHTML = eventsTable(r.rows, true);
      } else body.querySelectorAll<HTMLElement>('td[data-at]').forEach((td) => (td.textContent = ago(Number(td.dataset.at))));
    } catch {
      /* next tick */
    }
  }, 5000);
}
let evTimer: ReturnType<typeof setInterval> | undefined;

/**
 * Message a player: on the site (their bell, and a pop-up if they're on), by email, or both. Intercom joins here once
 * it's connected. Opens from Player 360 and from Live now.
 */
async function messagePlayer(id: string, name: string, email: string | undefined, online: boolean, after?: () => void) {
  const games = await call<{ id: string; name: string; status: string }[]>('games').then((l) => l.filter((g) => g.status === 'live')).catch(() => []);
  const { panel, close } = modal(`<span class="kicker">Message</span><h2>Message ${esc(name)}</h2>
    <p class="muted small">${online ? '<b class="pos">On the site now:</b> an on-site message pops up for them straight away.' : 'Not on the site right now: an on-site message waits in their notifications (the bell) for their next visit.'}</p>
    <form class="form msg-form" data-msg>
      <div class="msg-ch">
        <label class="msg-opt"><input type="checkbox" name="site" checked><span><b>On the site</b><small>Notification in their bell, and a pop-up if they're on</small></span></label>
        <label class="msg-opt${email ? '' : ' off'}"><input type="checkbox" name="email" ${email ? '' : 'disabled'}><span><b>Email</b><small>${email ? `To ${esc(email)} · sends once the email provider is connected` : 'No email on this account'}</small></span></label>
        <label class="msg-opt off"><input type="checkbox" disabled><span><b>Intercom chat</b><small>Opens a conversation once Intercom is connected</small></span></label>
      </div>
      <label>Title<input name="title" required maxlength="80" placeholder="e.g. A little something for you"></label>
      <label>Message<textarea name="body" required maxlength="400" rows="4" placeholder="What you want to tell them"></textarea></label>
      <label>Button <small>optional</small><select name="link"><option value="">No button</option>
        <optgroup label="Lobby">${LINK_VIEWS.map(([k, l]) => `<option value="view:${esc(k)}">${esc(l)}</option>`).join('')}</optgroup>
        <optgroup label="Games">${games.map((g) => `<option value="game:${esc(g.id)}">${esc(g.name)}</option>`).join('')}</optgroup></select></label>
      <div class="row-btns"><button type="button" class="btn ghost sm" data-msg-x>Cancel</button><button class="btn gold sm">Send</button></div>
    </form>`);
  panel.querySelector('[data-msg-x]')!.addEventListener('click', close);
  panel.querySelector('[data-msg]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const channels = [f.get('site') ? 'site' : '', f.get('email') ? 'email' : ''].filter(Boolean);
    try {
      const r = await call<{ email?: { status: string } }>('sendMessage', { id, title: f.get('title'), body: f.get('body'), link: f.get('link') || undefined, channels });
      close();
      toast(channels.includes('site') ? (online ? 'Sent: it pops up for them now' : 'Sent: it waits in their notifications') : r.email?.status === 'queued' ? 'Email queued: it sends once the provider is connected' : r.email?.status === 'failed' ? 'Saved, but the email didn’t send: see the alert in Home' : 'Sent', 'ok');
      after?.();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

/**
 * Live now: everyone on the site this minute. Who they are, where they are (which page or game), on what, for how long,
 * how their visit is going, and what's happening across the site as it happens. Updates every 5 s, only redrawing what
 * changed; a filter keeps its place between updates.
 */
let liveNowTimer: ReturnType<typeof setInterval> | undefined;
type LiveRes = { at: number; total: number; offset: number; limit: number; counts: { all: number; playing: number; browsing: number; accounts: number; visitors: number; phone: number; desktop: number; stakeUsd: number; houseUsd: number }; games: [string, number][]; pages: [string, number][]; players: LiveWho[] };
async function livePage() {
  title('Live now');
  // the list is worked out on the server (filter, search, sort, one page at a time), so it holds at a million players
  const st = { filter: 'all', q: '', sort: 'stake', offset: 0 };
  const PAGE = 50;
  const SEGS: [string, string, keyof LiveRes['counts']][] = [['all', 'Everyone', 'all'], ['playing', 'Playing', 'playing'], ['browsing', 'Browsing', 'browsing'], ['accounts', 'Accounts', 'accounts'], ['phone', 'Phone', 'phone'], ['desktop', 'Desktop', 'desktop']];
  const SORTS: [string, string][] = [['stake', 'Most staked this visit'], ['house', 'House up most'], ['player', 'Player up most'], ['time', 'Here longest'], ['recent', 'Most recent'], ['vip', 'Highest VIP level'], ['name', 'Name']];
  page(`<div class="page-h"><p class="muted">Everyone on the site right now, where they are and how their visit is going, and the site's activity as it happens. Updates every 5 seconds.</p></div>
    <section class="kpis six" data-ln-kpis></section>
    <div class="ln-grid">
      <section class="card ln-who">
        <div class="ln-h"><h3><i class="live-dot"></i>On the site <b data-ln-count>–</b></h3>
          <label class="ln-search">${ic('search')}<input class="ln-find" data-ln-find type="search" placeholder="Find a player by name" autocomplete="off"></label>
          <label class="ln-sort"><span class="muted small">Sort</span><select data-ln-sort>${SORTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label></div>
        <div class="seg ln-seg" data-ln-seg>${SEGS.map(([k, l]) => `<button data-ln-f="${k}" class="${k === 'all' ? 'on' : ''}">${l}<em data-ln-n="${k}"></em></button>`).join('')}</div>
        <div data-ln-table><div class="empty small">Loading…</div></div>
        <div class="ln-pager" data-ln-pager></div>
      </section>
      <aside class="ln-side">
        <section class="card"><h3>Being played now</h3><div data-ln-games></div></section>
        <section class="card"><h3>Where they are</h3><div data-ln-pages></div></section>
        <section class="card ln-feed"><h3>As it happens</h3><div data-ln-feed></div></section>
      </aside>
    </div>`);
  const bars = (list: [string, number][], total: number) =>
    list.length ? `<div class="ln-bars">${list.map(([k, n]) => `<div class="ln-bar"><span>${esc(k)}</span><b>${num(n)}</b><i style="width:${Math.max(4, (n / Math.max(1, total)) * 100)}%"></i></div>`).join('')}</div>` : '<div class="empty small">Nobody right now</div>';
  const pageName = (v: string) => whereOf({ view: v, gameId: null } as LiveWho).replace(/<[^>]+>/g, '').replace(/^Browsing /, '');
  if (liveNowTimer) clearInterval(liveNowTimer);
  let busy = false, again = false, seq = 0;
  const tick = async (moneyToo = true) => {
    if (!document.querySelector('[data-ln-table]')) return void (clearInterval(liveNowTimer), (liveNowTimer = undefined));
    if (document.hidden) return;
    if (busy) return void (again = true);
    busy = true;
    const my = ++seq;
    try {
      const [who, money, ev] = await Promise.all([
        call<LiveRes>('liveNow', { filter: st.filter, q: st.q || undefined, sort: st.sort, offset: st.offset, limit: PAGE }),
        moneyToo ? call<LiveMoney>('liveMoney') : Promise.resolve(null),
        moneyToo ? call<{ rows: (PlayerEvent & { name?: string })[] }>('events', { limit: 30 }) : Promise.resolve(null),
      ]);
      if (my !== seq) return;
      const c = who.counts;
      if (money) setHtml($('[data-ln-kpis]'), `
        <div class="kpi hero-kpi"><span>On the site now</span><b>${num(c.all)}</b><small class="muted">${num(c.accounts)} signed in · ${num(c.visitors)} visitors</small></div>
        <div class="kpi"><span>Playing a game</span><b>${num(c.playing)}</b><small class="muted">${num(c.browsing)} browsing</small></div>
        <div class="kpi"><span>On phones</span><b>${num(c.phone)}</b><small class="muted">${num(c.desktop)} on desktop</small></div>
        <div class="kpi"><span>Staked this visit</span><b>${$usd(c.stakeUsd)}</b><small class="muted">by the players on now</small></div>
        <div class="kpi"><span>House this visit</span><b class="${c.houseUsd < 0 ? 'neg' : ''}">${$usd(c.houseUsd)}</b><small class="muted">their stakes minus wins</small></div>
        <div class="kpi"><span>Net revenue today</span><b class="${money.today.ngr < 0 ? 'neg' : ''}">${$usd(money.today.ngr)}</b>${vsYesterday(money.today.ngr, money.yesterday.ngr)}</div>`);
      $('[data-ln-count]').textContent = num(c.all);
      for (const [k, , n] of SEGS) {
        const el = document.querySelector(`[data-ln-n="${k}"]`);
        if (el) el.textContent = num(c[n]);
      }
      setHtml($('[data-ln-table]'), liveWhoTable(who.players, can('players:write'), !!st.q || st.filter !== 'all'));
      const from = who.total ? who.offset + 1 : 0, to = who.offset + who.players.length;
      setHtml($('[data-ln-pager]'), who.total > PAGE
        ? `<span class="muted small">${num(from)}–${num(to)} of ${num(who.total)}</span><div class="row-btns"><button class="btn ghost sm" data-ln-pg="-1" ${who.offset <= 0 ? 'disabled' : ''}>Previous</button><button class="btn ghost sm" data-ln-pg="1" ${to >= who.total ? 'disabled' : ''}>Next</button></div>`
        : who.total ? `<span class="muted small">${num(who.total)} ${who.total === 1 ? 'player' : 'players'}</span>` : '');
      setHtml($('[data-ln-games]'), bars(who.games.map(([g, n]) => [gameName(g), n]), c.playing));
      setHtml($('[data-ln-pages]'), bars(who.pages.map(([v, n]) => [pageName(v), n]), c.browsing));
      if (ev) setHtml($('[data-ln-feed]'), ev.rows.length ? `<ul class="ln-ev">${ev.rows.slice(0, 30).map((e) => `<li><span class="muted nowrap">${ago(e.at)}</span><a class="lnk" href="#/players/${encodeURIComponent(e.playerId)}">${esc(e.name ?? e.playerId)}</a><span>${esc(eventTypes[e.type]?.label ?? e.type)}</span></li>`).join('')}</ul>` : '<div class="empty small">Quiet for now.</div>');
    } catch (e) {
      setHtml($('[data-ln-table]'), `<div class="empty small">Couldn't update: ${esc(errMsg(e))}</div>`);
    } finally {
      busy = false;
      if (again) {
        again = false;
        void tick(false);
      }
    }
  };
  const refetch = () => void tick(false);
  $$('[data-ln-f]').forEach((b) => b.addEventListener('click', () => {
    st.filter = b.dataset.lnF!;
    st.offset = 0;
    $$('[data-ln-f]').forEach((x) => x.classList.toggle('on', x === b));
    refetch();
  }));
  $<HTMLSelectElement>('[data-ln-sort]').addEventListener('change', (e) => {
    st.sort = (e.target as HTMLSelectElement).value;
    st.offset = 0;
    refetch();
  });
  let findT = 0;
  $<HTMLInputElement>('[data-ln-find]').addEventListener('input', (e) => {
    clearTimeout(findT);
    findT = window.setTimeout(() => {
      st.q = (e.target as HTMLInputElement).value.trim();
      st.offset = 0;
      refetch();
    }, 250);
  });
  $('[data-ln-pager]').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ln-pg]');
    if (!b || b.disabled) return;
    st.offset = Math.max(0, st.offset + Number(b.dataset.lnPg) * PAGE);
    refetch();
    $('[data-ln-table]').scrollIntoView({ block: 'nearest' });
  });
  $('[data-ln-table]').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ln-msg]');
    if (b) void messagePlayer(b.dataset.lnMsg!, b.dataset.name!, b.dataset.email || undefined, true);
  });
  await tick();
  liveNowTimer = setInterval(() => void tick(), 5000);
}

async function auditPage() {
  title('Audit log');
  const rows = await call<AuditEntry[]>('audit', { limit: 300 });
  page(`<div class="page-h"><p class="muted">Every change made in the back office, by an operator’s API or by the system, newest first. Each entry is chained to the one before it by its hash, so an edited or deleted entry is caught.</p><button class="btn ghost sm" data-vchain>Verify chain</button></div>
    <div data-vres></div>
    <div class="card"><table class="tbl"><thead><tr><th>#</th><th>Time</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th><th>Hash</th></tr></thead><tbody>
    ${rows.map((a) => `<tr><td class="mono small muted">${a.seq ?? ''}</td><td class="nowrap muted">${dateTime(a.at)}</td><td>${esc(a.actor)}</td><td><span class="pill">${esc(a.action)}</span></td><td class="mono small">${esc(a.target)}</td><td class="mono small detail">${a.detail ? esc(JSON.stringify(a.detail)) : ''}</td><td class="mono small muted">${a.hash ? esc(a.hash.slice(0, 8)) : ''}</td></tr>`).join('')}
    </tbody></table></div>`);
  $('[data-vchain]').addEventListener('click', async () => {
    const v = await call<{ ok: boolean; checked: number; brokenAt?: { seq: number; id: string; problem: string } }>('verifyChain', { chain: 'audit' });
    $('[data-vres]').innerHTML = v.ok
      ? `<div class="vres ok"><b>✓ Intact.</b> All ${num(v.checked)} entries recomputed; every hash links to the one before.</div>`
      : `<div class="vres bad"><b>✗ Broken at entry #${v.brokenAt?.seq}</b> (${esc(v.brokenAt?.problem ?? '')}). Entries from there on can’t be trusted; check database access.</div>`;
  });
}


// ------------------------------------------------------------------ RGS health

type Health = Awaited<ReturnType<import('../../../packages/platform/src/platform.js').Platform['rgsHealth']>>;
const JOB_INFO: Record<string, [string, string, string]> = {
  retry: ['Payment retry', 'Every 15 s', 'Sends again any win or refund the operator’s wallet hasn’t confirmed, backing off up to the longest gap.'],
  recovery: ['Round recovery', 'Every 30 s', 'Finishes rounds left mid-way: repairs interrupted slot settlements, settles crash bets, completes or voids abandoned hands.'],
  reconcile: ['Reconciliation', 'Hourly', 'Balances each operator’s day against the ledger and flags anything that doesn’t add up.'],
  verify: ['Chain check', 'Every 6 h', 'Recomputes every hash in the audit trail and money ledger to prove no entry was edited or removed.'],
  webhooks: ['Webhooks', 'Every 5 s', 'Sends queued events to each operator’s webhook (and the CRM), retrying with back-off.'],
  payments: ['Deposits', 'Every 3 s', 'Counts confirmations on deposits on their way and credits the ones the network or bank has confirmed.'],
  rain: ['Chat rain and raffle', 'Every 2 s', 'Draws each rain when its timer ends (random winners share the pot), and the Weekly Raffle on time, with a note to ticket holders 5 minutes before. Paid to balances.'],
  events: ['Event tidy-up', 'Every 6 h', 'Keeps the player event stream to 90 days. Player profiles keep their totals for good.'],
};

function jobSummary(name: string, r: any): string {
  if (!r) return '';
  if (r.error) return `<span class="neg">${esc(r.error)}</span>`;
  if (name === 'retry') return `${num(r.paid ?? 0)} paid · ${num(r.pending ?? 0)} pending`;
  if (name === 'recovery') return `${num(r.checked ?? 0)} checked · ${num((r.completed ?? 0) + (r.repaired ?? 0))} finished · ${num(r.voided ?? 0)} voided · ${num(r.waiting ?? 0)} waiting${r.stuck?.length ? ` · <span class="neg">${r.stuck.length} stuck</span>` : ''}`;
  if (name === 'reconcile') return Array.isArray(r) ? `${num(r.length)} operator-days · ${num(r.filter((x: { status: string }) => x.status === 'issues' || x.status === 'mismatch').length)} need a look` : '';
  if (name === 'payments') return `${num(r.completed ?? 0)} credited · ${num(r.pending ?? 0)} on their way`;
  if (name === 'rain') return `${num(r.drawn ?? 0)} drawn`;
  if (name === 'events') return `${num(r.removed ?? 0)} old events removed`;
  if (name === 'verify') return `audit ${r.audit?.ok ? '✓' : '✗'} ${num(r.audit?.checked ?? 0)} · ledger ${r.ledger?.ok ? '✓' : '✗'} ${num(r.ledger?.checked ?? 0)}`;
  return '';
}

const short = (h: string) => (h ? h.slice(0, 10) + '…' + h.slice(-6) : '—');
const age = (t: number | null) => (t ? ago(t) : '—');

function resolveDialog(r: Round, action: 'complete' | 'void', done: () => void) {
  const text =
    action === 'complete'
      ? 'Plays the round out the safest way for the player: blackjack declines insurance and stands, chicken cashes out the lanes crossed, crash settles at its crash point, and slots pay the win already drawn.'
      : 'Refunds every stake the round took and closes it with no win. Use it when a round can’t be finished fairly.';
  const { panel, close } = modal(`<span class="kicker">Round ${esc(r.id)}</span><h2>${action === 'complete' ? 'Complete this round' : 'Void this round'}</h2>
    <p class="muted">${text}</p>
    <dl class="dl"><dt>Game</dt><dd>${esc(gameName(r.gameId))}</dd><dt>Player</dt><dd class="mono small">${esc(r.playerId)}</dd><dt>Stake</dt><dd>${money(r.stake, r.currency)}</dd><dt>Started</dt><dd>${dateTime(r.createdAt)} · ${ago(r.createdAt)}</dd></dl>
    <form class="form" data-rv><label>Reason <small>kept in the audit trail</small><input name="reason" required minlength="3" placeholder="e.g. player disconnected, ticket #4821"></label>
    <button class="btn ${action === 'complete' ? 'gold' : 'danger'} sm">${action === 'complete' ? 'Complete round' : 'Void and refund'}</button></form>`);
  panel.querySelector('[data-rv]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reason = String(new FormData(e.target as HTMLFormElement).get('reason') ?? '');
    try {
      const out = await call<{ round: Round }>('resolveRound', { id: r.id, action, reason });
      close();
      toast(out.round.status === 'voided' ? 'Round voided, stake refunded' : out.round.error === 'WIN_PENDING' ? 'Round completed, win queued for the wallet' : 'Round completed', 'ok');
      done();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

async function rgsPage() {
  title('RGS health');
  const h = await call<Health>('rgsHealth');
  const pol = h.policy;
  const live = api.kind === 'server';
  const oldest = h.unfinished.oldestAt ? ago(h.unfinished.oldestAt) : 'none';
  page(`
    <div class="page-h"><p class="muted">The round server’s own checks: rounds still open, payments waiting on wallets, background jobs and tamper-proof logs. Storage: <b class="mono">${esc(h.store)}</b>${live ? '' : ' · in this demo the jobs run when you press Run'}</p>
      ${can('rgs:write') ? '<button class="btn ghost sm" data-refresh>Refresh</button>' : ''}</div>
    <section class="kpis four">
      <div class="kpi"><span>Unfinished rounds</span><b>${num(h.unfinished.total)}</b><small class="muted">oldest ${oldest}</small></div>
      <div class="kpi"><span>Payments pending</span><b class="${h.pending.total ? 'warn' : ''}">${num(h.pending.total)}</b><small class="${h.pending.review ? 'neg' : 'muted'}">${h.pending.review ? `${num(h.pending.review)} flagged for review` : 'none flagged'}</small></div>
      <div class="kpi"><span>Declined bets · 24 h</span><b>${num(h.failed24h)}</b><small class="muted">wallet said no: funds, limits</small></div>
      <div class="kpi"><span>Free-spin grants live</span><b>${num(h.freeRounds.active)}</b><small class="muted"><a class="lnk" href="#/freespins">manage</a></small></div>
    </section>

    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Background jobs</h2></div>
        <div class="jobs">${h.jobs
          .map((j) => {
            const [name, every, what] = JOB_INFO[j.name] ?? [j.name, '', ''];
            return `<div class="job"><div class="job-h"><b>${esc(name)}</b><span class="muted small mono">${every}</span>${j.ok === null ? '<span class="pill">not run</span>' : j.ok ? '<span class="pill s-ok">ok</span>' : '<span class="pill s-failed">error</span>'}
              ${can('rgs:write') ? `<button class="btn ghost sm" data-job="${esc(j.name)}">Run now</button>` : ''}</div>
              <p class="muted small">${what}</p>
              <div class="job-f small"><span class="muted">${j.at ? `Last run ${age(j.at)}${j.ms !== null ? ` · ${j.ms} ms` : ''}${j.by && j.by !== 'system' ? ` · by ${esc(j.by)}` : ''}` : 'Not run yet'}</span><span>${jobSummary(j.name, j.result)}</span></div></div>`;
          })
          .join('')}</div></div>
      <div class="card"><div class="card-h"><h2>Tamper-proof logs</h2>${can('rgs:write') ? '<button class="btn ghost sm" data-job="verify">Verify both</button>' : ''}</div>
        <p class="muted small">Every audit entry and every money movement carries the hash of the one before it. Editing or deleting any entry breaks the chain from that point, and the check says exactly where.${h.store === 'postgres' ? ' On Postgres the tables also refuse updates and deletes.' : ''}</p>
        ${h.chains
          .map((c) => {
            const v = c.verify;
            const state = !v ? '<span class="pill">not verified</span>' : v.ok ? '<span class="pill s-ok">intact</span>' : `<span class="pill s-failed">broken at #${v.brokenAt?.seq}</span>`;
            return `<div class="chain"><div class="chain-h"><b>${c.chain === 'audit' ? 'Audit trail' : 'Money ledger'}</b>${state}</div>
              <dl class="dl"><dt>Entries</dt><dd class="mono">${num(c.seq)}</dd><dt>Head hash</dt><dd><code>${esc(short(c.hash))}</code></dd><dt>Last verified</dt><dd>${v ? `${age(v.at)} · ${num(v.checked)} entries${v.ok ? '' : ` · <span class="neg">${esc(v.brokenAt?.problem ?? '')} at ${esc(v.brokenAt?.id ?? '')}</span>`}` : 'never'}</dd></dl></div>`;
          })
          .join('')}
      </div>
    </section>

    <div class="card"><div class="card-h"><h2>Unfinished rounds</h2><span class="muted small">Finished automatically after ${pol.autoCompleteAfterMin >= 60 ? `${+(pol.autoCompleteAfterMin / 60).toFixed(1)} h` : `${pol.autoCompleteAfterMin} min`} (multi-step games) or ${pol.repairAfterSec} s (single-spin games)</span></div>
      ${h.unfinished.rows.length ? `<table class="tbl"><thead><tr><th>Started</th><th>Round</th><th>Game</th><th>Operator</th><th>Player</th><th class="r">Stake</th><th>State</th><th></th></tr></thead><tbody>
      ${h.unfinished.rows
        .map(
          (r) => `<tr><td class="nowrap muted">${ago(r.createdAt)}</td><td class="mono small"><a class="lnk" data-round-open="${esc(r.id)}" href="javascript:void 0">${esc(r.id.slice(0, 14))}…</a></td><td>${esc(gameName(r.gameId))}</td><td>${esc(opName(r.operatorId))}</td>
          <td class="mono small">${esc(r.playerId.split(':')[1] ?? r.playerId)}</td><td class="r num">${money(r.stake, r.currency)}</td><td>${statusPill(r.status)}${r.error ? ` <span class="muted small">${esc(r.error === 'WIN_PENDING' ? 'win queued' : r.error)}</span>` : ''}${r.playMode !== 'real' ? ' <span class="pill">fun</span>' : ''}</td>
          <td class="r nowrap">${can('rgs:write') ? `<button class="btn ghost sm" data-res="complete" data-id="${esc(r.id)}">Complete</button> <button class="btn danger sm" data-res="void" data-id="${esc(r.id)}">Void</button>` : ''}</td></tr>`,
        )
        .join('')}</tbody></table>` : '<div class="empty small">Nothing open. Every round has settled.</div>'}
    </div>

    <div class="card"><div class="card-h"><h2>Payments waiting on a wallet</h2>${can('rgs:write') && h.pending.total ? '<button class="btn ghost sm" data-job="retry">Retry all now</button>' : ''}</div>
      ${h.pending.rows.length ? `<table class="tbl"><thead><tr><th>Since</th><th>Transaction</th><th>Type</th><th>Operator</th><th class="r">Amount</th><th class="r">Attempts</th><th>Next try</th><th>Last error</th></tr></thead><tbody>
      ${h.pending.rows
        .map(
          (t) => `<tr><td class="nowrap muted">${ago(t.createdAt)}</td><td class="mono small">${esc(t.id)}</td><td>${esc(t.type)}${t.promo ? ' <span class="pill buy">free spin</span>' : ''}</td><td>${esc(opName(t.operatorId))}</td><td class="r num">${money(t.amount, t.currency)}</td>
          <td class="r num">${num(t.attempts ?? 0)}${t.review ? ' <span class="pill s-failed">review</span>' : ''}</td><td class="muted nowrap">${t.nextAttemptAt ? (t.nextAttemptAt < h.now ? 'due' : 'in ' + ago(2 * h.now - t.nextAttemptAt).replace(' ago', '')) : '—'}</td><td class="muted small detail">${esc(t.error ?? '')}</td></tr>`,
        )
        .join('')}</tbody></table>` : '<div class="empty small">No payments waiting. Every win and refund was confirmed by its wallet.</div>'}
    </div>

    <form class="card form policy" data-pol><div class="card-h"><h2>Unfinished-round policy</h2></div>
      <div class="pol-grid">
        <label>Finish abandoned hands after <small>blackjack, chicken (minutes)</small><input name="autoCompleteAfterMin" type="number" min="5" max="10080" value="${pol.autoCompleteAfterMin}" ${can('settings:write') ? '' : 'disabled'}></label>
        <label>…by <small>what happens to them</small><select name="unfinishedAction" ${can('settings:write') ? '' : 'disabled'}><option value="complete" ${pol.unfinishedAction === 'complete' ? 'selected' : ''}>Completing them (safest play)</option><option value="void" ${pol.unfinishedAction === 'void' ? 'selected' : ''}>Voiding them (refund stakes)</option></select></label>
        <label>Repair interrupted spins after <small>slots, scratch, plinko, wheel (seconds)</small><input name="repairAfterSec" type="number" min="30" max="3600" value="${pol.repairAfterSec}" ${can('settings:write') ? '' : 'disabled'}></label>
        <label>Flag a payment for review after <small>delivery attempts (it keeps retrying)</small><input name="reviewAfterAttempts" type="number" min="2" max="200" value="${pol.reviewAfterAttempts}" ${can('settings:write') ? '' : 'disabled'}></label>
        <label>Longest gap between attempts <small>seconds</small><input name="maxRetryGapSec" type="number" min="30" max="86400" value="${pol.maxRetryGapSec}" ${can('settings:write') ? '' : 'disabled'}></label>
      </div>
      <small class="muted">Some regulators require a set behaviour (e.g. complete within 24 h). Every automatic or manual resolution is written to the audit trail with its reason.</small>
      ${can('settings:write') ? '<button class="btn gold sm">Save policy</button>' : ''}
    </form>`);
  const host = $('[data-page]');
  host.onclick = async (e) => {
    const t = e.target as HTMLElement;
    const job = t.closest<HTMLElement>('[data-job]');
    if (job) {
      job.setAttribute('disabled', '');
      job.textContent = 'Running…';
      try {
        const r = await call<{ ok: boolean }>('runJob', { name: job.dataset.job });
        toast(`${JOB_INFO[job.dataset.job!]?.[0] ?? 'Job'} ${r.ok ? 'done' : 'failed'}`, r.ok ? 'ok' : 'err');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
      return void rgsPage();
    }
    const res = t.closest<HTMLElement>('[data-res]');
    if (res) {
      const r = h.unfinished.rows.find((x) => x.id === res.dataset.id);
      if (r) resolveDialog(r, res.dataset.res as 'complete' | 'void', () => void rgsPage());
      return;
    }
    const open = t.closest<HTMLElement>('[data-round-open]');
    if (open) return void roundModal(open.dataset.roundOpen!);
    if (t.closest('[data-refresh]')) return void rgsPage();
  };
  $('[data-pol]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const rgs = {
      autoCompleteAfterMin: Number(f.get('autoCompleteAfterMin')),
      unfinishedAction: f.get('unfinishedAction') === 'void' ? 'void' : 'complete',
      repairAfterSec: Number(f.get('repairAfterSec')),
      reviewAfterAttempts: Number(f.get('reviewAfterAttempts')),
      maxRetryGapSec: Number(f.get('maxRetryGapSec')),
    };
    try {
      await call('updateSettings', { patch: { rgs } });
      toast('Policy saved', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

// ------------------------------------------------------------------ reconciliation

const reconPill = (s: string) => `<span class="pill r-${esc(s)}">${esc(s)}</span>`;

function totalsRows(totals: Record<string, ReconTotals>) {
  const rows = Object.entries(totals);
  if (!rows.length) return '<div class="empty small">No money moved on this day.</div>';
  return `<table class="tbl"><thead><tr><th>Currency</th><th class="r">Bets</th><th class="r">Staked</th><th class="r">Wins</th><th class="r">Paid</th><th class="r">Refunds</th><th class="r">Net to operator</th></tr></thead><tbody>
    ${rows.map(([c, t]) => `<tr><td>${esc(c)}</td><td class="r num">${num(t.bets)}</td><td class="r num">${money(t.bet, c)}</td><td class="r num">${num(t.wins)}</td><td class="r num">${money(t.win, c)}</td><td class="r num">${money(t.rollback, c)}</td><td class="r num ${t.net < 0 ? 'neg' : ''}">${money(t.net, c)}</td></tr>`).join('')}</tbody></table>`;
}

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const head = lines[0]!.toLowerCase().split(',').map((x) => x.trim());
  const hasHead = head.includes('txid') || head.includes('tx_id');
  const cols = hasHead ? head : ['txid', 'type', 'amount', 'currency'];
  const at = (k: string[]) => cols.findIndex((c) => k.includes(c));
  const [iId, iType, iAmt, iCur] = [at(['txid', 'tx_id', 'id']), at(['type']), at(['amount']), at(['currency', 'cur'])];
  return lines.slice(hasHead ? 1 : 0).map((l) => {
    const v = l.split(',').map((x) => x.trim().replace(/^"|"$/g, ''));
    return { txId: v[iId] ?? '', type: iType >= 0 ? v[iType] : undefined, amount: Math.round(Number(v[iAmt]) * M), currency: iCur >= 0 ? v[iCur] : undefined };
  });
}

async function reconModal(id: string, refresh: () => void) {
  const r = await call<Recon>('recon', { id });
  const { panel, close } = modal(
    `<span class="kicker">Reconciliation</span><h2>${esc(opName(r.operatorId))} · ${shortDay(r.day)} ${reconPill(r.status)}</h2>
    <p class="muted small">Run ${ago(r.runAt)} by ${esc(r.runBy)}. ${num(r.txs)} transactions · ${num(r.pending)} pending · ${num(r.failed)} declined · ${num(r.unfinished)} unfinished rounds.</p>
    <h3>Our ledger</h3>${totalsRows(r.totals)}
    ${r.roundIssues.length ? `<h3>Rounds that don’t add up</h3><table class="tbl"><tbody>${r.roundIssues.map((x) => `<tr><td class="mono small">${esc(x.roundId)}</td><td class="neg small">${esc(x.problem)}</td></tr>`).join('')}</tbody></table>` : ''}
    <h3>Operator’s report</h3>
    ${r.operatorReport ? `<p class="muted small">${num(r.operatorReport.rows)} transactions received ${ago(r.operatorReport.receivedAt)} from ${esc(r.operatorReport.by)}.</p>${totalsRows(r.operatorReport.totals)}
      ${r.diffs?.length ? `<h3>Differences (${num(r.diffs.length)})</h3><table class="tbl"><thead><tr><th>Transaction</th><th>Problem</th><th class="r">Ours</th><th class="r">Theirs</th></tr></thead><tbody>${r.diffs.slice(0, 200).map((d) => `<tr><td class="mono small">${esc(d.txId)}</td><td>${esc({ missingAtOperator: 'Missing at operator', missingAtUs: 'Not in our ledger', amountMismatch: 'Amount differs', typeMismatch: 'Type differs' }[d.problem])}</td><td class="r num">${d.ours !== undefined ? num(d.ours / M) : '—'}</td><td class="r num">${d.theirs !== undefined ? num(d.theirs / M) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="vres ok"><b>✓ Matched.</b> Every transaction agrees, line by line.</div>'}`
      : '<p class="muted small">Not received yet. Operators can send it signed to <code>POST /v1/reconciliation</code>, or upload their CSV here.</p>'}
    ${can('rgs:write') ? `<form class="form" data-up><label>Upload the operator’s CSV <small>columns: txId, type, amount (in currency units, e.g. 12.50), currency</small><input type="file" accept=".csv,text/csv" name="file"></label>
      <div class="row-btns"><button class="btn gold sm">Match</button><button type="button" class="btn ghost sm" data-ours>Download our transactions</button><button type="button" class="btn ghost sm" data-rerun>Run again</button></div></form>` : ''}`,
    { wide: true },
  );
  panel.querySelector('[data-up]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = (panel.querySelector('input[type=file]') as HTMLInputElement).files?.[0];
    if (!file) return toast('Choose a CSV first', 'err');
    try {
      const rows = parseCsv(await file.text());
      const out = await call<Recon & { diffCount: number }>('importRecon', { operatorId: r.operatorId, day: r.day, rows });
      toast(out.diffCount ? `${out.diffCount} differences found` : 'Matched line by line', out.diffCount ? 'err' : 'ok');
      close();
      refresh();
      void reconModal(id, refresh);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  panel.querySelector('[data-ours]')?.addEventListener('click', async () => {
    const all: { txId: string; type: string; amount: number; currency: string; status: string; roundId?: string; createdAt: number }[] = [];
    for (let off = 0; ; ) {
      const page = await call<{ transactions: typeof all; next: number | null }>('reconTxs', { operatorId: r.operatorId, day: r.day, offset: off });
      all.push(...page.transactions);
      if (page.next === null) break;
      off = page.next;
    }
    download(`slotzi-${r.operatorId}-${r.day}.csv`, ['txId,type,amount,currency,status,roundId,createdAt', ...all.map((t) => [t.txId, t.type, t.amount / M, t.currency, t.status, t.roundId ?? '', new Date(t.createdAt).toISOString()].join(','))].join('\n'));
  });
  panel.querySelector('[data-rerun]')?.addEventListener('click', async () => {
    await call('runRecon', { operatorId: r.operatorId, day: r.day });
    close();
    refresh();
    void reconModal(id, refresh);
  });
}

async function reconPage(q: URLSearchParams) {
  title('Reconciliation');
  const op = q.get('op') ?? '';
  const rows = await call<Recon[]>('recons', { operatorId: op || (ONE_OP ? 'house' : undefined), limit: 120 });
  const cur = (r: Recon) => Object.entries(r.totals)[0];
  page(`
    <div class="page-h"><p class="muted">Each operator’s day, balanced against the money ledger. The job runs hourly; operators can push their own report to match it line by line.</p></div>
    <form class="toolbar" data-rf>
      ${ONE_OP ? '' : `<select name="op"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${o.id === op ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`}
      ${can('rgs:write') ? `<input name="day" type="date" value="${today()}" max="${today()}"><button class="btn gold sm" data-run>Run for this day</button>` : '<button class="btn ghost sm">Filter</button>'}
    </form>
    <div class="card">${rows.length ? `<table class="tbl click"><thead><tr><th>Day</th><th>Operator</th><th>Status</th><th class="r">Bets</th><th class="r">Staked</th><th class="r">Paid</th><th class="r">Net</th><th class="r">Pending</th><th class="r">Unfinished</th><th class="r">Issues</th><th>Operator report</th></tr></thead><tbody>
      ${rows
        .map((r) => {
          const c = cur(r);
          return `<tr data-recon="${esc(r.id)}"><td class="nowrap">${shortDay(r.day)}</td><td>${esc(opName(r.operatorId))}</td><td>${reconPill(r.status)}</td><td class="r num">${num(c?.[1].bets ?? 0)}</td><td class="r num">${c ? money(c[1].bet, c[0]) : '—'}</td><td class="r num">${c ? money(c[1].win, c[0]) : '—'}</td><td class="r num">${c ? money(c[1].net, c[0]) : '—'}</td>
            <td class="r num ${r.pending ? 'warn' : ''}">${num(r.pending)}</td><td class="r num ${r.unfinished ? 'warn' : ''}">${num(r.unfinished)}</td><td class="r num ${r.roundIssues.length ? 'neg' : ''}">${num(r.roundIssues.length)}</td><td class="muted small">${r.operatorReport ? `${num(r.operatorReport.rows)} rows · ${num(r.diffs?.length ?? 0)} diffs` : '—'}</td></tr>`;
        })
        .join('')}</tbody></table>` : `<div class="empty small">No reconciliations yet.${can('rgs:write') ? ' Run one above.' : ''}</div>`}</div>`);
  const form = $('[data-rf]');
  form.addEventListener('change', (e) => {
    if ((e.target as HTMLElement).getAttribute('name') === 'op') location.hash = `#/recon?op=${(e.target as HTMLSelectElement).value}`;
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form as HTMLFormElement);
    const ops = f.get('op') ? [String(f.get('op'))] : operators.map((o) => o.id);
    try {
      for (const id of ops) await call('runRecon', { operatorId: id, day: f.get('day') });
      toast(`Reconciled ${ops.length} operator${ops.length > 1 ? 's' : ''}`, 'ok');
      void reconPage(q);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-recon]');
    if (tr) void reconModal(tr.dataset.recon!, () => void reconPage(q));
  };
}

// ------------------------------------------------------------------ free spins

function grantDialog(done: () => void, pre?: { operatorId: string; playerId: string }) {
  const slots = games.filter((g) => !['crash', 'plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'chicken', 'scratch', 'blackjack'].includes(g.mechanic) && g.status !== 'disabled');
  const in7 = new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10);
  const { panel, close } = modal(`<span class="kicker">Free spins</span><h2>Give free spins</h2>
    <p class="muted small">The player sees them the next time they open one of the games. Spins cost them nothing; wins go to their balance tagged with the campaign, so the casino can apply its own bonus rules.</p>
    <form class="form" data-gr>
      <div class="pol-grid">
        <label>Operator<select name="operatorId">${operators.map((o) => `<option value="${esc(o.id)}" ${o.id === pre?.operatorId ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
        <label>Player id <small>the casino’s own id for the player</small><input name="playerId" required placeholder="e.g. 88123" value="${esc(pre?.playerId ?? '')}"></label>
        <label>Campaign <small>groups grants in reports</small><input name="campaignId" required pattern="[\\w.\\-]{1,64}" placeholder="welcome-dec"></label>
        <label>Spins<input name="count" type="number" min="1" max="1000" value="10" required></label>
        <label>Bet per spin <small>USD</small><input name="bet" type="number" min="0.1" step="0.1" value="1" required></label>
        <label>Expires<input name="expires" type="date" value="${in7}" min="${today()}" required></label>
      </div>
      <fieldset><legend>Games</legend><div class="chk">${slots.map((g, i) => `<label><input type="checkbox" name="games" value="${esc(g.id)}" ${i === 0 ? 'checked' : ''}> ${esc(g.name)}</label>`).join('')}</div></fieldset>
      <button class="btn gold sm">Give spins</button>
    </form>`, { wide: true });
  panel.querySelector('[data-gr]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const gameIds = f.getAll('games').map(String);
    if (!gameIds.length) return toast('Pick at least one game', 'err');
    const opId = String(f.get('operatorId'));
    const op = operators.find((o) => o.id === opId);
    try {
      await call('grantFreeRounds', {
        operatorId: opId,
        input: { playerId: String(f.get('playerId')).trim(), campaignId: String(f.get('campaignId')).trim(), gameIds, currency: op?.currencies[0] ?? 'USDT', bet: Math.round(Number(f.get('bet')) * M), count: Number(f.get('count')), expiresAt: Date.parse(String(f.get('expires')) + 'T23:59:59Z') },
      });
      close();
      toast('Free spins given', 'ok');
      done();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

type PackRow = {
  pack: { id: string; name: string; label: string; price: number; status: 'live' | 'hidden'; sellBack: number; art: string; color: string };
  rtp: number; top: number; opened: number; sales: number; prizeValue: number; redeemed: number; sold: number; soldBack: number; unclaimed: number;
  prizes: { id: string; gameId: string; kind: string; mode: string; count: number; bet: number; weight: number; value: number; worth: number; chance: number; tier: number }[];
};

async function packsAdminPage() {
  title('Booster packs');
  const rows = await call<PackRow[]>('packs');
  const tot = rows.reduce((t, r) => ({ opened: t.opened + r.opened, sales: t.sales + r.sales, value: t.value + r.prizeValue, sold: t.sold + r.soldBack }), { opened: 0, sales: 0, value: 0, sold: 0 });
  const tier = ['', 'Legendary', 'Epic', 'Rare', 'Common'];
  page(`
    <div class="page-h"><p class="muted">Packs players buy in the lobby (or casinos sell through the API). Each holds one prize, free spins or a bonus round, picked provably fair; redeeming it opens the game with the bonus on. Prices are in USD; RTP is the average prize value over the price. Use Edit pack to change the price, the prizes and how often each comes up.</p></div>
    <section class="kpis four">
      <div class="kpi"><span>Packs opened</span><b>${num(tot.opened)}</b></div>
      <div class="kpi"><span>Sales</span><b>${usd(tot.sales, true)}</b></div>
      <div class="kpi"><span>Prize value given</span><b>${usd(tot.value, true)}</b><small class="muted">${tot.sales ? pct(tot.value / tot.sales) : '—'} of sales</small></div>
      <div class="kpi"><span>Sold back</span><b>${usd(tot.sold, true)}</b></div>
    </section>
    ${rows
      .map(
        (r) => `<div class="card pack-card"><div class="card-h"><h2><img class="pack-thumb" src="../${esc(r.pack.art)}" alt="">${esc(r.pack.name)} <span class="muted small">${esc(r.pack.label.toLowerCase())}</span></h2>
          <div class="row-btns">${r.pack.status === 'live' ? '<span class="pill s-ok">on sale</span>' : '<span class="pill">hidden</span>'}
          ${can('games:write') ? `<button class="btn gold sm" data-pack-edit="${esc(r.pack.id)}">Edit pack</button>` : ''}</div></div>
          <div class="pack-facts small"><span>Price <b>${usd(r.pack.price)}</b></span><span>RTP <b>${pct(r.rtp)}</b></span><span>Top prize <b>${usd(r.top)}</b></span><span>Sell back <b>${Math.round(r.pack.sellBack * 100)}%</b></span><span>Opened <b>${num(r.opened)}</b></span><span>Sales <b>${usd(r.sales)}</b></span><span>Redeemed <b>${num(r.redeemed)}</b></span><span>Sold back <b>${num(r.sold)}</b></span><span>Waiting <b>${num(r.unclaimed)}</b></span></div>
          <table class="tbl"><thead><tr><th>Tier</th><th>Prize</th><th>Game</th><th class="r">Bet</th><th class="r">Worth</th><th class="r">Avg win</th><th class="r">Weight</th><th class="r">Chance</th></tr></thead><tbody>
          ${[...r.prizes].sort((a, b) => b.worth - a.worth).map((x) => `<tr><td>${tier[x.tier]}</td><td>${x.kind === 'spins' ? `${x.count} free spins` : esc(x.mode)}</td><td>${esc(gameName(x.gameId))}</td><td class="r num">${usd(x.bet)}</td><td class="r num">${usd(x.worth)}</td><td class="r num">${usd(x.value)}</td><td class="r num">${num(x.weight)}</td><td class="r num">${pct(x.chance)}</td></tr>`).join('')}
          </tbody></table></div>`,
      )
      .join('')}`);
  // edit a pack: its name, price, sell-back and status, and every prize's spins, bet and weight, with the RTP
  // worked out as you type (a prize's average win scales with its spins × bet)
  $$<HTMLButtonElement>('[data-pack-edit]').forEach((b) =>
    b.addEventListener('click', () => {
      const r = rows.find((x) => x.pack.id === b.dataset.packEdit)!;
      const P = [...r.prizes].sort((a, b) => b.worth - a.worth);
      const m = modal(`<span class="kicker">Booster pack</span><h2>${esc(r.pack.name)}</h2>
        <form class="form pk-form" data-pack-form>
          <div class="pgrid">
            <label>Name<input name="name" maxlength="40" value="${esc(r.pack.name)}" required></label>
            <label>Price (USD)<input name="price" type="number" min="0.1" step="0.01" value="${(r.pack.price / 1e6).toFixed(2)}" required></label>
            <label>Sell back (% of a prize’s average win)<input name="sellBack" type="number" min="0" max="100" step="1" value="${Math.round(r.pack.sellBack * 100)}"></label>
            <label>Status<select name="status"><option value="live" ${r.pack.status === 'live' ? 'selected' : ''}>On sale</option><option value="hidden" ${r.pack.status === 'hidden' ? 'selected' : ''}>Hidden</option></select></label>
          </div>
          <h3 class="pk-h">Prizes <small class="muted">weight = how often it comes up; 0 takes it out</small></h3>
          <table class="tbl pk-tbl"><thead><tr><th>Prize</th><th>Game</th><th class="r">Spins</th><th class="r">Bet (USD)</th><th class="r">Weight</th><th class="r">Chance</th><th class="r">Avg win</th></tr></thead><tbody>
          ${P.map((x, i) => `<tr data-i="${i}"><td>${x.kind === 'spins' ? 'Free spins' : esc(x.mode)}</td><td>${esc(gameName(x.gameId))}</td>
            <td class="r">${x.kind === 'spins' ? `<input class="pk-n" name="count" type="number" min="1" step="1" value="${x.count}">` : '1'}</td>
            <td class="r"><input class="pk-n" name="bet" type="number" min="0.01" step="0.01" value="${(x.bet / 1e6).toFixed(2)}"></td>
            <td class="r"><input class="pk-n" name="weight" type="number" min="0" step="1" value="${x.weight}"></td>
            <td class="r num" data-ch></td><td class="r num" data-av></td></tr>`).join('')}
          </tbody></table>
          <div class="pk-sum"><span>RTP <b data-rtp></b></span><span>Top prize <b data-top></b></span><span class="muted small" data-warn></span></div>
          <div class="st-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Save pack</button></div>
        </form>`, { wide: true });
      m.panel.classList.add('pk-panel');
      const form = m.panel.querySelector<HTMLFormElement>('[data-pack-form]')!;
      const read = () => {
        const price = Number((form.elements.namedItem('price') as HTMLInputElement).value) || 0;
        const rowsEl = [...form.querySelectorAll<HTMLTableRowElement>('tr[data-i]')];
        const vals = rowsEl.map((tr) => {
          const x = P[Number(tr.dataset.i)]!;
          const g = (n: string) => Number(tr.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value ?? NaN);
          const count = x.kind === 'spins' ? Math.max(1, Math.round(g('count'))) : 1;
          const bet = Math.round(g('bet') * 1e6);
          const weight = Math.max(0, Math.round(g('weight')));
          const scale = x.bet * x.count ? (bet * count) / (x.bet * x.count) : 1;
          return { tr, x, count, bet, weight, value: x.value * scale, worth: x.worth * scale };
        });
        return { price, vals };
      };
      const recalc = () => {
        const { price, vals } = read();
        const W = vals.reduce((a, v) => a + v.weight, 0);
        const ev = W ? vals.reduce((a, v) => a + (v.weight / W) * v.value, 0) : 0;
        for (const v of vals) {
          v.tr.querySelector('[data-ch]')!.textContent = W && v.weight ? pct(v.weight / W) : '—';
          v.tr.querySelector('[data-av]')!.textContent = usd(Math.round(v.value));
        }
        const rtp = price ? ev / (price * 1e6) : 0;
        form.querySelector('[data-rtp]')!.textContent = pct(rtp);
        form.querySelector('[data-top]')!.textContent = usd(Math.round(Math.max(0, ...vals.filter((v) => v.weight).map((v) => v.worth))));
        form.querySelector('[data-warn]')!.textContent = !W ? 'Give at least one prize a weight.' : rtp > 1 ? 'Over 100%: the pack pays out more than it costs on average.' : rtp < 0.85 ? 'Under 85%: players may find it poor value.' : '';
      };
      form.addEventListener('input', recalc);
      recalc();
      form.querySelector('[data-x]')!.addEventListener('click', m.close);
      form.addEventListener('submit', async (e: SubmitEvent) => {
        e.preventDefault();
        const f = new FormData(form);
        const { vals } = read();
        try {
          await call('updatePack', {
            id: r.pack.id,
            patch: {
              name: String(f.get('name') ?? '').trim(),
              price: Math.round(Number(f.get('price')) * 1e6),
              sellBack: Number(f.get('sellBack')) / 100,
              status: f.get('status'),
              prizes: vals.map((v) => ({ id: v.x.id, gameId: v.x.gameId, kind: v.x.kind, mode: v.x.mode, count: v.count, bet: v.bet, weight: v.weight })),
            },
          });
          m.close();
          toast('Pack saved', 'ok');
          void packsAdminPage();
        } catch (er) {
          toast(errMsg(er), 'err');
        }
      });
    }),
  );
}

type CBanner = { id: string; on: boolean; kind: 'game'; gameId: string; badge?: string } | { id: string; on: boolean; kind: 'custom'; title: string; sub: string; image: string; cta: string; link: string; badge?: string };
type CRow = { id: string; on: boolean; title: string; icon: string; source: string; style?: string; games?: string[] };
type CFooter = { blurb: string; cols: { title: string; links: { label: string; to: string }[] }[]; note: string };
type CHero = { kicker: string; title: string; text: string; cta: string; image: string };
type HomeSec = { kind: 'block'; id: string; on: boolean } | { kind: 'row'; row: CRow };
type LobbyContent = { homeBanners: CBanner[] | null; casinoBanners: CBanner[] | null; casinoRows: CRow[]; footer?: CFooter | null; hero?: CHero | null; feed?: { on: boolean }; homeSections?: HomeSec[] | null };
const ROW_SRC: [string, string][] = [['originals', 'Originals (automatic)'], ['slots', 'Slots (automatic)'], ['scratch', 'Scratch cards (automatic)'], ['trending', 'Trending: most played now'], ['new', 'New releases (last 30 days)'], ['bonus-buy', 'Bonus Buy games'], ['top10', 'Most played now'], ['wagered', 'Most wagered (last 7 days)'], ['ggr', 'Biggest earners: GGR (last 7 days)'], ['packs', 'Booster Packs shop'], ['manual', 'Picked by hand']];
/** how a carousel looks in the lobby. New looks get added here and in the lobby's casinoRow */
const ROW_STYLES: [string, string, string][] = [['standard', 'Standard', 'Eight tiles across'], ['top10', 'Top 10', 'Big foil rank numbers beside the first ten'], ['big', 'Big tiles', 'Five larger tiles across']];
/** a carousel icon's name in the picker (older carousels may carry a name not in the list: shown as it is) */
const rowIconLabel = (k: string) => ROW_ICON_GROUPS.flatMap(([, xs]) => xs).find(([v]) => v === k)?.[1] ?? (k === 'spark' ? 'New' : k);
/** pick a carousel icon from a grid that shows each one, as the lobby draws it */
function pickRowIcon(cur: string, done: (k: string) => void) {
  const { panel, close } = modal(`<span class="kicker">Carousel icon</span><h3>Pick an icon</h3>
    <div class="ip">${ROW_ICON_GROUPS.map(([g, xs]) => `<p class="ip-g">${esc(g)}</p><div class="ip-grid">${xs.map(([k, l]) => `<button type="button" class="ip-i${k === cur ? ' on' : ''}" data-ip="${esc(k)}" title="${esc(l)}">${iconSvg(k, 'ip-ic', '../')}<span>${esc(l)}</span></button>`).join('')}</div>`).join('')}</div>`, { wide: true });
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ip]');
    if (!b) return;
    close();
    done(b.dataset.ip!);
  });
}
/** add games to a hand-picked carousel: tiles with a search; tap several, then add them in one go */
function pickGames(all: GameEntry[], have: string[], done: (ids: string[]) => void) {
  const picked: string[] = [];
  const left = all.filter((g) => !have.includes(g.id));
  const { panel, close } = modal(`<span class="kicker">Hand-picked carousel</span><h3>Add games</h3>
    <input type="search" class="gp-q" placeholder="Search games" data-gp-q autofocus>
    <div class="gp-grid" data-gp-grid>${left.map((g) => `<button type="button" class="gp-t" data-gp="${esc(g.id)}" data-name="${esc(g.name.toLowerCase())}" aria-pressed="false"><img src="../art/${esc(g.id)}/tile.png" alt="" onerror="this.onerror=null;this.src='../art/${esc(g.id)}/thumb.jpg'"><span>${esc(g.name)}</span><i class="gp-ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>`).join('') || '<p class="muted">Every game is already in this carousel.</p>'}</div>
    <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button type="button" class="btn gold sm" data-go disabled>Add games</button></div>`, { wide: true });
  const go = panel.querySelector<HTMLButtonElement>('[data-go]')!;
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLInputElement>('[data-gp-q]')!.addEventListener('input', (e) => {
    const q = (e.target as HTMLInputElement).value.trim().toLowerCase();
    panel.querySelectorAll<HTMLElement>('[data-gp]').forEach((t) => (t.hidden = !!q && !t.dataset.name!.includes(q)));
  });
  panel.querySelector('[data-gp-grid]')!.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-gp]');
    if (!t) return;
    const id = t.dataset.gp!, at = picked.indexOf(id);
    if (at >= 0) picked.splice(at, 1);
    else picked.push(id);
    t.setAttribute('aria-pressed', String(at < 0));
    go.disabled = !picked.length;
    go.textContent = picked.length ? `Add ${picked.length} game${picked.length === 1 ? '' : 's'}` : 'Add games';
  });
  go.addEventListener('click', () => {
    close();
    done(picked);
  });
}
const BADGE_OPTS: [string, string][] = [['', 'No badge'], ['game-of-the-week', 'Game of the Week'], ['hot', 'Hot'], ['popular', 'Popular'], ['new', 'New Release']];
const LINK_VIEWS: [string, string][] = [['start', 'Home'], ['betstacks', 'Bet Stacks'], ['sports', 'Sports'], ['home', 'Casino'], ['theme-table', 'Table Games'], ['originals', 'Originals'], ['slots', 'Slots'], ['scratch', 'Scratch Cards'], ['new', 'New Releases'], ['bonus-buy', 'Bonus Buy'], ['promos', 'Promotions'], ['races', 'Daily Race'], ['tournaments', 'Tournaments'], ['challenges', 'Challenges'], ['vip', 'VIP Club'], ['packs', 'Booster Packs'], ['raffle', 'Weekly Raffle'], ['refer', 'Refer-A-Friend']];
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Game tiles you drag into a new order (Casino and Home carousels): the dragged game leaves an empty landing slot that
 * travels through the strip as you move, the other tiles slide aside, Top 10 numbers renumber as you go, long strips
 * scroll at the edges. Tiles are `[data-g]` (their index in the list shown) inside a `[data-strip]`. `done` gets the
 * new order as those indexes, or null when nothing changed or it was let go outside the strip (redraw to restore).
 * Register before any other drag listeners on `root`: it stops them seeing tile drags.
 */
function sortableTiles(root: HTMLElement, done: (strip: HTMLElement, order: number[] | null) => void) {
  let s: { strip: HTMLElement; el: HTMLElement; done: boolean; busyTill: number; inside: boolean } | null = null;
  const slide = (strip: HTMLElement, change: () => void) => {
    const tiles = [...strip.querySelectorAll<HTMLElement>('[data-g]')];
    const was = new Map(tiles.map((t) => [t, t.getBoundingClientRect().left]));
    change();
    for (const t of tiles) {
      const dx = (was.get(t) ?? 0) - t.getBoundingClientRect().left;
      if (Math.abs(dx) > 0.5) t.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    strip.querySelectorAll<HTMLElement>('[data-g] .cv-rank').forEach((r, n) => (r.textContent = String(n + 1)));
  };
  // some browsers skip the drop once the dragged tile has moved, so letting go over the strip counts as a drop too
  const finish = (x: NonNullable<typeof s>, keep: boolean) => {
    if (x.done) return;
    x.done = true;
    x.el.classList.remove('slot');
    x.strip.classList.remove('sorting');
    const order = [...x.strip.querySelectorAll<HTMLElement>('[data-g]')].map((t) => Number(t.dataset.g));
    if (!keep || order.every((v, n) => v === n)) return done(x.strip, null);
    x.el.querySelector('.cv-art')?.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' });
    done(x.strip, order);
  };
  root.addEventListener('dragstart', (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>('[data-g]');
    const strip = chip?.closest<HTMLElement>('[data-strip]');
    if (!chip || !strip || !root.contains(strip)) return;
    e.stopImmediatePropagation();
    const de = e as DragEvent;
    s = { strip, el: chip, done: false, busyTill: 0, inside: true };
    de.dataTransfer?.setData('text/plain', 'x');
    if (de.dataTransfer) de.dataTransfer.effectAllowed = 'move';
    // the picture under the cursor is the tile's art; the slot appears a frame later, once the browser has taken it
    const art = chip.querySelector<HTMLElement>('.cv-art');
    if (art && de.dataTransfer) { const r = art.getBoundingClientRect(); de.dataTransfer.setDragImage(art, de.clientX - r.left, de.clientY - r.top); }
    requestAnimationFrame(() => { if (s?.el === chip && !s.done) { chip.classList.add('slot'); strip.classList.add('sorting'); } });
  });
  document.addEventListener('dragover', (e) => { if (s) s.inside = s.strip.contains(e.target as Node); });
  root.addEventListener('dragover', (e) => {
    if (!s) return;
    e.stopImmediatePropagation();
    if (!s.strip.contains(e.target as Node)) return;
    e.preventDefault();
    const de = e as DragEvent;
    if (de.dataTransfer) de.dataTransfer.dropEffect = 'move';
    const sr = s.strip.getBoundingClientRect();
    if (de.clientX < sr.left + 56) s.strip.scrollLeft -= 12;
    else if (de.clientX > sr.right - 56) s.strip.scrollLeft += 12;
    const over = (e.target as HTMLElement).closest<HTMLElement>('[data-g]');
    if (!over || over === s.el || !s.strip.contains(over) || performance.now() < s.busyTill) return;
    const r = over.getBoundingClientRect();
    const after = de.clientX > r.left + r.width / 2;
    const tiles = [...s.strip.querySelectorAll<HTMLElement>('[data-g]')];
    const from = tiles.indexOf(s.el), to = tiles.indexOf(over);
    // only move once the pointer is past the middle of the tile in the direction of travel
    if ((to > from && !after) || (to < from && after)) return;
    s.busyTill = performance.now() + 140;
    const el = s.el;
    slide(s.strip, () => over.insertAdjacentElement(after ? 'afterend' : 'beforebegin', el));
  });
  root.addEventListener('drop', (e) => {
    if (!s) return;
    e.stopImmediatePropagation();
    if (!s.strip.contains(e.target as Node)) return;
    e.preventDefault();
    finish(s, true);
  });
  root.addEventListener('dragend', (e) => {
    if (!s) return;
    e.stopImmediatePropagation();
    const x = s;
    s = null;
    finish(x, x.inside);
  });
}

/** Lobby content: the banners on Home and Casino, and the Casino carousels (which, in what order, with which games) */
async function contentPage() {
  title('Lobby layout');
  if (!games.length) games = await call<GameEntry[]>('games');
  const ct = await call<LobbyContent>('content');
  const packList = await call<{ id: string; name: string; art: string; status: string }[]>('packs').catch(() => []);
  const media = await fetch('../media/index.json').then((r) => r.json()).catch(() => ({ games: {} })) as { games: Record<string, { path: string; label: string; w: number; h: number }[]> };
  const wide = Object.entries(media.games ?? {}).flatMap(([gid, list]) => list.filter((m) => m.w / m.h >= 1.6).map((m) => ({ path: m.path, label: `${gameName(gid)} · ${m.label}` })));
  const w = can('marketing:write');
  const dis = w ? '' : 'disabled';
  const live = games.filter((g) => g.status !== 'development');
  const opt = (v: string, l: string, sel: string) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`;
  const gameOpts = (sel: string) => live.map((g) => opt(g.id, g.name, sel)).join('');
  // the lobby's automatic order, as a starting point: spotlight games first, newest next, scratch cards last
  const SPOT_RANK: Record<string, number> = { 'game-of-the-week': 0, hot: 1, popular: 2 };
  const autoBanners = () => games
    .filter((g) => g.status === 'live' && g.promo)
    .sort((a, b) => (a.tags.includes('scratch') ? 1 : 0) - (b.tags.includes('scratch') ? 1 : 0) || (SPOT_RANK[a.spotlight ?? ''] ?? 3) - (SPOT_RANK[b.spotlight ?? ''] ?? 3) || Date.parse(b.releasedAt) - Date.parse(a.releasedAt))
    .map((g): CBanner => ({ id: uid('b'), on: true, kind: 'game', gameId: g.id, badge: g.spotlight ?? '' }));
  const tools = (i: number, n: number, del = true) => w ? `<span class="ct-tools"><button type="button" class="btn ghost xs" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button><button type="button" class="btn ghost xs" data-down="${i}" ${i === n - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>${del ? `<button type="button" class="btn ghost xs" data-del="${i}" aria-label="Remove">Remove</button>` : ''}</span>` : '';
  const onBox = (i: number, on: boolean) => `<label class="tgl"><input type="checkbox" data-on="${i}" ${on ? 'checked' : ''} ${dis}><span>${on ? 'Shown' : 'Hidden'}</span></label>`;

  const grip = w ? '<span class="ct-grip" title="Drag to reorder" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></span>' : '';
  // the games a carousel will show, worked out the way the lobby does, so the preview matches
  const NEW_MS = 30 * 86_400_000;
  const isScratch = (g: GameEntry) => g.tags.includes('scratch');
  const onSite = live.filter((g) => g.status === 'live');
  // Most wagered / Biggest earners: the same 7-day order the lobby gets
  const rowRanks = await call<{ wagered: string[]; ggr: string[] }>('gameRanks').catch(() => ({ wagered: [] as string[], ggr: [] as string[] }));
  const rowGames = (r: CRow): GameEntry[] => {
    const byNew = (a: GameEntry, b: GameEntry) => Number(isScratch(a)) - Number(isScratch(b)) || Date.parse(b.releasedAt) - Date.parse(a.releasedAt);
    switch (r.source) {
      case 'manual': return (r.games ?? []).map((id) => games.find((g) => g.id === id)).filter((g): g is GameEntry => !!g);
      // everything on the site is ours: Raw Originals shows every game, house games first and scratch cards last
      case 'originals': return [...onSite.filter((g) => g.tags.includes('originals')), ...onSite.filter((g) => !g.tags.includes('originals') && !isScratch(g)), ...onSite.filter(isScratch)];
      case 'scratch': return onSite.filter(isScratch);
      case 'slots': return onSite.filter((g) => !g.tags.includes('originals') && !isScratch(g));
      case 'new': return onSite.filter((g) => Date.now() - Date.parse(g.releasedAt) < NEW_MS).sort(byNew);
      case 'bonus-buy': return onSite.filter((g) => !!(g as GameEntry & { bonusBuyCost?: number }).bonusBuyCost);
      case 'trending': case 'top10': return [...onSite].sort(byNew).slice(0, r.source === 'top10' ? 10 : 20);
      case 'wagered': case 'ggr': {
        const ids = rowRanks[r.source];
        const ranked = ids.map((id) => onSite.find((g) => g.id === id)).filter((g): g is GameEntry => !!g);
        return [...ranked, ...[...onSite].sort(byNew).filter((g) => !ranked.includes(g))].slice(0, 20);
      }
      default: return [];
    }
  };
  const styleOf = (r: CRow) => r.style ?? (r.source === 'top10' ? 'top10' : 'standard');
  const LIVE_SRC: Record<string, string> = { wagered: 'Ranked by real money wagered over the last 7 days. Players see the order, never the amounts.', ggr: 'Ranked by what each game made the casino (GGR) over the last 7 days. Players see the order, never the amounts.', trending: 'Order changes with what players are playing right now.', top10: 'Ranked by what players are playing right now.', new: 'Games released in the last 30 days.' };
  const preview = (r: CRow, i: number) => {
    const st = styleOf(r);
    if (r.source === 'packs') return `<div class="cv-strip cv-${st}">${packList.filter((p) => p.status === 'live').map((p) => `<div class="cv-t"><span class="cv-art cv-pack" title="${esc(p.name)}"><img src="../${esc(p.art)}" alt="${esc(p.name)}"><em>${esc(p.name)}</em></span></div>`).join('') || '<span class="muted small">No packs on sale.</span>'}</div><p class="muted small cv-note">Automatic: every pack on sale in the Booster Packs shop, in its shop order (Marketing → Booster packs).</p>`;
    const list = rowGames(r).slice(0, st === 'top10' ? 10 : 20);
    const manual = r.source === 'manual' && w;
    const tileHtml = (g: GameEntry, k: number) => `<div class="cv-t${w ? ' cv-drag' : ''}" ${w ? `data-g="${k}" draggable="true"` : ''}>${st === 'top10' ? `<b class="cv-rank">${k + 1}</b>` : ''}<span class="cv-art" title="${esc(g.name)}"><img src="../art/${esc(g.id)}/tile.png" alt="${esc(g.name)}" data-fb="../art/${esc(g.id)}/thumb.jpg" draggable="false">${manual ? `<button type="button" class="cv-x" data-gdel="${k}" aria-label="Take ${esc(g.name)} out">×</button>` : ''}</span></div>`;
    const add = manual ? `<button type="button" class="cv-t cv-add" data-gpick><span class="cv-art"><span class="cv-plus">+</span><em>Add games</em></span></button>` : '';
    return `<div class="cv-strip cv-${st}" data-strip="${i}">${list.map(tileHtml).join('')}${add}${!list.length && !manual ? '<span class="muted small">No games match right now, so the lobby hides this carousel.</span>' : ''}</div>
      <p class="muted small cv-note">${r.source === 'manual' ? (w ? 'Drag tiles to change the order. Exactly these games, in this order.' : 'Exactly these games, in this order.') : `Automatic: keeps itself up to date. ${LIVE_SRC[r.source] ?? ''}${w ? ' Drag a tile to set your own order: the carousel then keeps exactly these games.' : ''}`}${st === 'top10' ? ' Only the first ten are shown.' : ''}</p>`;
  };
  const rowsHtml = () => ct.casinoRows.map((r, i) => `<div class="ct-item cv${r.on ? '' : ' off'}" data-i="${i}" ${w ? 'draggable="true"' : ''}>
      <div class="ct-head">${grip}<b class="ct-n">${i + 1}</b><input class="cv-title" data-f="title" value="${esc(r.title)}" maxlength="40" aria-label="Carousel title" ${dis}>${onBox(i, r.on)}${tools(i, ct.casinoRows.length, ct.casinoRows.length > 1)}</div>
      <div class="cv-opts">
        <div class="cv-style" role="radiogroup" aria-label="Style">${ROW_STYLES.map(([v, l, hint]) => `<button type="button" role="radio" aria-checked="${styleOf(r) === v}" data-style="${v}" title="${esc(hint)}" ${dis}><i class="cv-ico cv-ico-${v}" aria-hidden="true"></i>${esc(l)}</button>`).join('')}</div>
        <label>Games<select data-f="source" ${dis}>${ROW_SRC.map(([v, l]) => opt(v, l, r.source)).join('')}</select></label>
        <label>Icon<button type="button" class="cv-ipick" data-ipick ${dis}>${iconSvg(r.icon, 'cv-ipick-ic', '../')}<span>${esc(rowIconLabel(r.icon))}</span><svg class="cv-ipick-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></label>
      </div>
      ${preview(r, i)}
    </div>`).join('');

  // the activity feed sits under the carousels on every lobby page: live bets, big wins and the race board
  const feedOn = ct.feed?.on !== false;
  const feedHtml = () => `<div class="ct-item cv cv-feed${feedOn ? '' : ' off'}"><div class="ct-head"><b class="ct-n">${ct.casinoRows.length + 1}</b><b class="cv-title cv-fixed">Activity feed</b><label class="tgl"><input type="checkbox" data-feed-on ${feedOn ? 'checked' : ''} ${dis}><span>${feedOn ? 'Shown' : 'Hidden'}</span></label></div>
      <div class="cv-feedmock"><div class="cvf-tabs"><span class="on">All bets</span><span>High rollers</span><span>Race leaderboard</span></div>${['Power Monger', 'Plinko', 'Roulette'].map((g, i) => `<div class="cvf-row"><span>${g}</span><span class="muted">player${i + 1}</span><span class="muted">$${[2, 10, 5][i]}.00</span><span class="${i === 1 ? 'pos' : 'muted'}">${['0.00×', '3.20×', '0.00×'][i]}</span></div>`).join('')}</div>
      <p class="muted small cv-note">Always last, under the carousels on every lobby page: everyone's bets as they happen, the big wins and the Daily Race leaderboard. It can’t be moved, only shown or hidden.</p></div>`;
  const bannersHtml = (key: 'homeBanners' | 'casinoBanners') => {
    const list = ct[key];
    if (!list) return `<div class="ct-auto"><p class="muted small">Automatic: every live game with promo art, spotlight games first, newest next, scratch cards last.</p>${w ? `<button type="button" class="btn ghost sm" data-custom="${key}">Choose and order them myself</button>` : ''}</div>`;
    return list.map((b, i) => `<div class="ct-item${b.on ? '' : ' off'}" data-i="${i}" ${w ? 'draggable="true"' : ''}>
      <div class="ct-head">${grip}<b class="ct-n">${i + 1}</b>${onBox(i, b.on)}<select data-f="kind" ${dis}>${opt('game', 'Game banner', b.kind)}${opt('custom', 'Our own banner', b.kind)}</select>${tools(i, list.length)}</div>
      ${b.kind === 'game' ? `<div class="pgrid"><label>Game<select data-f="gameId" ${dis}>${gameOpts(b.gameId)}</select></label><label>Badge<select data-f="badge" ${dis}>${BADGE_OPTS.map(([v, l]) => opt(v, l, b.badge ?? '')).join('')}</select></label></div>`
      : `<div class="ct-own"><img class="ct-prev" src="${esc(b.image.startsWith('https://') ? b.image : `../${b.image.replace(/^\//, '')}`)}" alt="" data-hide-broken>
        <div class="pgrid">
          <label>Title<input data-f="title" value="${esc(b.title)}" maxlength="60" ${dis}></label>
          <label>Text<input data-f="sub" value="${esc(b.sub)}" maxlength="120" ${dis}></label>
          <label>Button<input data-f="cta" value="${esc(b.cta)}" maxlength="24" ${dis}></label>
          <label>Badge<select data-f="badge" ${dis}>${BADGE_OPTS.map(([v, l]) => opt(v, l, b.badge ?? '')).join('')}</select></label>
          <label>Image<select data-f="image" ${dis}>${wide.map((m) => opt(m.path, m.label, b.image)).join('')}${wide.some((m) => m.path === b.image) ? '' : opt(b.image, b.image, b.image)}</select></label>
          <label>Leads to<select data-f="link" ${dis}><optgroup label="A page">${LINK_VIEWS.map(([v, l]) => opt(`view:${v}`, l, b.link)).join('')}</optgroup><optgroup label="A game">${live.map((g) => opt(`game:${g.id}`, g.name, b.link)).join('')}</optgroup>${b.link.startsWith('https://') ? opt(b.link, b.link, b.link) : ''}</select></label>
        </div></div>`}
    </div>`).join('') + (w ? `<div class="ct-add"><button type="button" class="btn ghost sm" data-addb="game">+ Game banner</button><button type="button" class="btn ghost sm" data-addb="custom">+ Our own banner</button><button type="button" class="btn ghost sm" data-auto="${key}">Back to automatic</button></div>` : '');
  };

  const section = (k: keyof LobbyContent, h: string, p: string) => `<form class="card form ct" data-ct="${k}"><div class="card-h"><h2>${h}</h2>${w ? '<button class="btn gold sm" type="submit">Save</button>' : ''}</div><p class="muted small">${p}</p><div class="ct-list" data-list>${k === 'casinoRows' ? rowsHtml() : bannersHtml(k as 'homeBanners' | 'casinoBanners')}</div>${k === 'casinoRows' && w ? '<div class="ct-add"><button type="button" class="btn ghost sm" data-addrow>+ New carousel</button></div>' : ''}${k === 'casinoRows' ? feedHtml() : ''}</form>`;
  page(`<div class="page-h"><p class="muted">What players see in the lobby: the banners at the top of Home and Casino, and the carousels on the Casino page. Save a section and it's live straight away.</p></div>
    ${section('casinoRows', 'Casino carousels', 'Top to bottom, as they appear on the Casino page. Automatic carousels keep themselves up to date; hand-picked ones show exactly the games you choose, in your order.')}
    <section class="cols2">
      ${section('casinoBanners', 'Casino banners', 'The banner strip at the top of the Casino page (and the game lists).')}
      ${section('homeBanners', 'Home banners', 'The banner strip on Home, under the Raw Casino video.')}
    </section>`);

  const pg = $('[data-page]');
  const redraw = (k: keyof LobbyContent) => {
    const f = pg.querySelector<HTMLElement>(`[data-ct="${k}"] [data-list]`)!;
    f.innerHTML = k === 'casinoRows' ? rowsHtml() : bannersHtml(k as 'homeBanners' | 'casinoBanners');
  };
  const listOf = (k: keyof LobbyContent) => (k === 'casinoRows' ? ct.casinoRows : ct[k]) as (CRow | CBanner)[] | null;
  pg.querySelectorAll<HTMLFormElement>('[data-ct]').forEach((form) => {
    const k = form.dataset.ct as keyof LobbyContent;
    form.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const item = t.closest<HTMLElement>('[data-i]');
      const i = Number(item?.dataset.i);
      const list = listOf(k);
      const move = (from: number, to: number, arr: unknown[]) => { const [x] = arr.splice(from, 1); arr.splice(to, 0, x); };
      if (t.closest('[data-custom]')) { (ct as Record<string, unknown>)[k] = autoBanners(); return redraw(k); }
      if (t.closest('[data-auto]')) { (ct as Record<string, unknown>)[k] = null; return redraw(k); }
      if (t.closest('[data-addrow]')) { ct.casinoRows.push({ id: uid('row'), on: true, title: 'New carousel', icon: 'spark', source: 'manual', games: [] }); return redraw(k); }
      const addb = t.closest<HTMLElement>('[data-addb]');
      if (addb && list) {
        const g = live[0]?.id ?? '';
        (list as CBanner[]).push(addb.dataset.addb === 'game' ? { id: uid('b'), on: true, kind: 'game', gameId: g, badge: '' } : { id: uid('b'), on: true, kind: 'custom', title: 'Your headline', sub: '', image: wide[0]?.path ?? 'media/hero/raw-sting.jpg', cta: 'See more', link: 'view:promos' });
        return redraw(k);
      }
      if (!list || !item) return;
      if (t.closest('[data-up]')) { move(i, i - 1, list); return redraw(k); }
      if (t.closest('[data-down]')) { move(i, i + 1, list); return redraw(k); }
      if (t.closest('[data-del]')) { list.splice(i, 1); return redraw(k); }
      const r = list[i] as CRow;
      const sb = t.closest<HTMLElement>('[data-style]');
      if (sb) { r.style = sb.dataset.style; return redraw(k); }
      const gk = (a: string) => Number(t.closest<HTMLElement>(`[${a}]`)?.getAttribute(a));
      if (t.closest('[data-gup]')) { move(gk('data-gup'), gk('data-gup') - 1, r.games!); return redraw(k); }
      if (t.closest('[data-gdown]')) { move(gk('data-gdown'), gk('data-gdown') + 1, r.games!); return redraw(k); }
      if (t.closest('[data-gdel]')) { r.games!.splice(gk('data-gdel'), 1); return redraw(k); }
      if (t.closest('[data-gpick]')) return pickGames(live, r.games ?? [], (ids) => { r.games = [...(r.games ?? []), ...ids]; redraw(k); });
      if (t.closest('[data-ipick]')) return pickRowIcon(r.icon, (ic) => { r.icon = ic; redraw(k); });
    });
    // games within a carousel: dragged into a new order, live (an automatic carousel becomes a hand-picked one)
    sortableTiles(form, (strip, order) => {
      const list = listOf(k);
      if (!order || !list) return redraw(k);
      const row = list[Number(strip.dataset.strip)] as CRow | undefined;
      if (!row) return redraw(k);
      const shown = rowGames(row).slice(0, styleOf(row) === 'top10' ? 10 : 20).map((g) => g.id);
      const ids = order.map((n) => shown[n]).filter((x): x is string => !!x);
      if (row.source !== 'manual') {
        row.source = 'manual';
        toast('This carousel now keeps your order. Add or remove games on it by hand.', 'info');
        row.games = ids;
      } else row.games = [...ids, ...(row.games ?? []).filter((id) => !ids.includes(id))];
      setTimeout(() => redraw(k), 170);
    });
    // drag and drop: whole carousels or banners by their grip
    let drag: { i: number; g: number | null } | null = null;
    form.addEventListener('dragstart', (e) => {
      const t = e.target as HTMLElement;
      const chip = t.closest<HTMLElement>('[data-g]');
      const item = t.closest<HTMLElement>('[data-i]');
      if (!item) return;
      const de = e as DragEvent;
      if (chip) return;
      if (!t.closest('.ct-item')) return;
      drag = { i: Number(item.dataset.i), g: null };
      item.classList.add('dragging');
      de.dataTransfer?.setData('text/plain', 'x');
    });
    form.addEventListener('dragend', () => {
      form.querySelectorAll('.dragging, .drop-before, .drop-after').forEach((x) => x.classList.remove('dragging', 'drop-before', 'drop-after'));
      drag = null;
    });
    const target = (e: DragEvent) => {
      const t = e.target as HTMLElement;
      if (!drag) return null;
      const el = t.closest<HTMLElement>('.ct-item');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { el, after: e.clientY > r.top + r.height / 2 };
    };
    form.addEventListener('dragover', (e) => {
      const tg = target(e as DragEvent);
      if (!tg) return;
      e.preventDefault();
      form.querySelectorAll('.drop-before, .drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
      tg.el.classList.add(tg.after ? 'drop-after' : 'drop-before');
    });
    form.addEventListener('drop', (e) => {
      const list = listOf(k);
      const tg = target(e as DragEvent);
      if (!tg || !drag || !list) return;
      e.preventDefault();
      const [x] = list.splice(drag.i, 1);
      const to = Number(tg.el.dataset.i) + (tg.after ? 1 : 0);
      if (x) list.splice(drag.i < to ? to - 1 : to, 0, x);
      drag = null;
      redraw(k);
    });
    form.addEventListener('change', (e) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement;
      if (t.matches('[data-feed-on]')) {
        ct.feed = { on: (t as HTMLInputElement).checked };
        void call('updateContent', { patch: { feed: ct.feed } }).then(() => (toast(ct.feed!.on ? 'Activity feed shown' : 'Activity feed hidden', 'ok'), void contentPage()), (er) => toast(errMsg(er), 'err'));
        return;
      }
      const item = t.closest<HTMLElement>('[data-i]');
      const list = listOf(k);
      if (!item || !list) return;
      const it = list[Number(item.dataset.i)] as Record<string, unknown>;
      if (t.matches('[data-on]')) { it.on = (t as HTMLInputElement).checked; return redraw(k); }
      const f = t.dataset.f;
      if (!f) return;
      if (f === 'kind') {
        const idx = Number(item.dataset.i);
        list[idx] = t.value === 'game' ? { id: String(it.id), on: !!it.on, kind: 'game', gameId: live[0]?.id ?? '', badge: '' } : { id: String(it.id), on: !!it.on, kind: 'custom', title: 'Your headline', sub: '', image: wide[0]?.path ?? '', cta: 'See more', link: 'view:promos' };
        return redraw(k);
      }
      it[f] = t.value;
      if (f === 'source') { if (t.value === 'manual' && !Array.isArray(it.games)) it.games = []; return redraw(k); }
      if (f === 'image') redraw(k);
    });
    form.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      const item = t.closest<HTMLElement>('[data-i]');
      const list = listOf(k);
      if (item && list && t.dataset.f && t.tagName === 'INPUT') (list[Number(item.dataset.i)] as Record<string, unknown>)[t.dataset.f] = t.value;
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const clean = (b: CBanner) => (b.badge ? b : (({ badge: _b, ...rest }) => rest)(b as CBanner & { badge?: string }));
        const val = k === 'casinoRows' ? ct.casinoRows.map((r) => (r.source === 'manual' ? r : (({ games: _g, ...rest }) => rest)(r))) : ct[k] ? (ct[k] as CBanner[]).map(clean) : null;
        await call('updateContent', { patch: { [k]: val } });
        toast('Saved. The lobby shows it straight away', 'ok');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

type Promos = {
  welcome: { enabled: boolean; gameId: string; count: number; betUsd: number; minUsd: number; days: number };
  rewards: { dailyBonus: number; dailyReload: number; weeklyPct: number; weeklyCap: number; monthlyPct: number; monthlyCap: number };
  tiers: Record<string, { rakeback: number; levelUp: number; min?: number }>;
  race: { poolUsd: number; paid: number };
  raffle: { enabled: boolean; prizeUsd: number; winners: number; perTicketUsd: number; freeTicket: boolean; drawDow: number; drawHour: number; drawMinute?: number; maxTickets: number };
  rain: { enabled?: boolean; everyMin: number; poolUsd: number; seats: number; windowSec: number; activeOnly: boolean; verifiedOnly: boolean; oneAccountPerDevice: boolean };
  rainPot: { enabled: boolean; everyMin: number; atMin: number; windowMin: number; entryUsd: number; seedUsd: number; winPct: number; maxWinners: number };
  refRate: number;
  originalsX: number;
  phone: { enabled: boolean; amountUsd: number };
};
const LEVEL_NAMES = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Black', 'Obsidian'];
const TIER_NAMES: [string, string][] = [['bronze', 'Bronze'], ['silver', 'Silver'], ['gold', 'Gold'], ['platinum', 'Platinum'], ['diamond', 'Diamond'], ['black', 'Black'], ['obsidian', 'Obsidian']];

/** Promotions & VIP: every bonus figure the casino pays, editable one card at a time. All bonuses pay cash. Changes are audited. */
async function promosPage() {
  title('Promotions & VIP');
  if (!games.length) games = await call<GameEntry[]>('games');
  const sms = await call<{ connected: boolean }>('smsStatus').catch(() => ({ connected: false }));
  const [pr, log] = await Promise.all([call<Promos>('promos'), call<{ rows: { at: number; actor: string; action: string; detail?: Record<string, unknown> }[] } | { at: number; actor: string; action: string }[]>('audit', { action: 'promos.update', limit: 8 }).catch(() => [])]);
  const recent = (Array.isArray(log) ? log : (log as { rows: { at: number; actor: string; action: string; detail?: Record<string, unknown> }[] }).rows ?? []).filter((r) => r.action === 'promos.update').slice(0, 8);
  const w = can('marketing:write');
  const dis = w ? '' : 'disabled';
  const n = (name: string, v: number, step = '0.01', extra = '') => `<input name="${name}" type="number" step="${step}" value="${v}" ${dis} ${extra}>`;
  const pctIn = (name: string, v: number) => `<input name="${name}" type="number" step="0.01" min="0" max="5" value="${+(v * 100).toFixed(3)}" ${dis}>`;
  const save = (k: string) => (w ? `<button class="btn gold sm" type="submit" data-save="${k}">Save</button>` : '');
  // a welcome offer works on slots (free spins) and on Originals that settle in one bet (free bets)
  const FREE_BET = ['plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'scratch'];
  const ORIGINAL = ['crash', 'plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'chicken', 'scratch', 'blackjack'];
  const offerOk = (g: GameEntry) => !ORIGINAL.includes(g.mechanic) || FREE_BET.includes(g.mechanic);
  const isBets = (id: string) => ORIGINAL.includes(games.find((g) => g.id === id)?.mechanic ?? '');
  const live = games.filter((g) => (g.status === 'live' || g.id === pr.welcome.gameId) && offerOk(g));
  const wb = isBets(pr.welcome.gameId);
  page(`
    <div class="page-h"><p class="muted">What the casino pays players, and when. Every bonus pays cash into the balance. Changes take effect straight away and are recorded in the audit log.</p></div>
    <section class="cols2">
      <form class="card form" data-pf="welcome">
        <div class="card-h"><h2>Welcome offer</h2><label class="tgl"><input type="checkbox" name="enabled" ${pr.welcome.enabled ? 'checked' : ''} ${dis}><span>${pr.welcome.enabled ? 'On' : 'Off'}</span></label></div>
        <p class="muted small">Given with a player's first deposit: free spins on a slot, or free bets on an Original (Roulette, Plinko, Dice, Wheel, scratch cards). A free bet covers one bet of exactly its value. Crash, Blackjack, Craps and Chicken can't take free bets yet.</p>
        <label>Game<select name="gameId" data-wgame ${dis}><optgroup label="Slots: free spins">${live.filter((g) => !isBets(g.id)).map((g) => `<option value="${esc(g.id)}" ${g.id === pr.welcome.gameId ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</optgroup><optgroup label="Originals: free bets">${live.filter((g) => isBets(g.id)).map((g) => `<option value="${esc(g.id)}" ${g.id === pr.welcome.gameId ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</optgroup></select></label>
        <div class="pgrid">
          <label><span data-wword>${wb ? 'Free bets' : 'Free spins'}</span>${n('count', pr.welcome.count, '1')}</label>
          <label><span data-wval>${wb ? 'Value of each bet' : 'Value of each spin'}</span> (USD)${n('betUsd', pr.welcome.betUsd)}</label>
          <label>Minimum first deposit (USD)${n('minUsd', pr.welcome.minUsd, '1')}</label>
          <label>Expire after (days)${n('days', pr.welcome.days, '1')}</label>
        </div>
        <p class="muted small" data-cost="welcome"></p>
        ${save('welcome')}
      </form>
      <form class="card form" data-pf="rewards">
        <div class="card-h"><h2>Rewards</h2></div>
        <p class="muted small">Everything in the players' Rewards drawer, and where each is set:</p>
        <ul class="rw-map">
          <li><b>Rakeback</b><span>a share of every bet, by VIP tier: set in <a class="lnk" href="#" data-goto="tiers">VIP levels</a></span></li>
          <li><b>Level-up bonus</b><span>paid at every VIP level: also in <a class="lnk" href="#" data-goto="tiers">VIP levels</a></span></li>
          <li><b>Weekly and Monthly Cash Drop</b><span>a share of what the player wagered, set here</span></li>
          <li><b>Daily Race</b><span>set in <a class="lnk" href="#" data-goto="race">Daily Race</a></span></li>
          <li><b>Refer-a-Friend commission</b><span>set in Refer a friend, below</span></li>
          <li><b>Daily Spin the Wheel</b><span>coming later</span></li>
        </ul>
        <p class="muted small">Each pays a share of what the player wagered that week or month, up to a cap, like rakeback. There’s no daily cash. Set a share to 0 to switch it off.</p>
        <div class="pgrid">
          <label>Weekly Cash Drop (% of the week's wager)<span class="inl">${pctIn('weeklyPct', pr.rewards.weeklyPct)}<em>%</em></span></label>
          <label>Weekly cap (USD)${n('weeklyCap', pr.rewards.weeklyCap, '1')}</label>
        </div>
        <div class="pgrid">
          <label>Monthly Cash Drop (% of the month's wager)<span class="inl">${pctIn('monthlyPct', pr.rewards.monthlyPct)}<em>%</em></span></label>
          <label>Monthly cap (USD)${n('monthlyCap', pr.rewards.monthlyCap, '1')}</label>
        </div>
        <p class="muted small" data-cost="rewards"></p>
        ${save('rewards')}
      </form>
    </section>
    <form class="card form" data-pf="tiers">
      <div class="card-h"><h2>VIP levels</h2><span class="muted small">How much a player has to wager in total to reach each tier, its rakeback and its level-up bonus. To place a player at a level by hand (VIP Match), open them in Player 360 → VIP level.</span></div>
      <table class="tbl"><thead><tr><th>Tier</th><th class="r">Lifetime wager to reach (USD)</th><th class="r">Rakeback (% of every bet)</th><th class="r">Level-up bonus (USD per level)</th></tr></thead><tbody>
        ${TIER_NAMES.map(([id, name]) => `<tr><td><b>${esc(name)}</b></td><td class="r">${id === 'bronze' ? '<span class="muted small">everyone starts here</span><input type="hidden" name="bronze.min" value="0">' : `<span class="inl"><em>$</em>${n(`${id}.min`, pr.tiers[id]?.min ?? 0, '1000', 'min="0"')}</span>`}</td><td class="r"><span class="inl">${pctIn(`${id}.rakeback`, pr.tiers[id]?.rakeback ?? 0)}<em>%</em></span></td><td class="r">${id === 'none' ? '<span class="muted small">no levels</span>' : `<span class="inl"><em>$</em>${n(`${id}.levelUp`, pr.tiers[id]?.levelUp ?? 0, '1')}</span>`}</td></tr>`).join('')}
      </tbody></table>
      ${save('tiers')}
    </form>
    <section class="cols2">
      <form class="card form" data-pf="race">
        <div class="card-h"><h2>Daily Race</h2></div>
        <p class="muted small">The top places by amount wagered in a UTC day share the pool, more for higher places. The race's name follows its pool.</p>
        <div class="pgrid">
          <label>Prize pool (USD)${n('poolUsd', pr.race.poolUsd, '100')}</label>
          <label>Paid places${n('paid', pr.race.paid, '1')}</label>
        </div>
        <p class="muted small" data-cost="race"></p>
        ${save('race')}
      </form>
      <form class="card form" data-pf="phone">
        <div class="card-h"><h2>Mobile number gift</h2><label class="tgl"><input type="checkbox" name="enabled" ${pr.phone.enabled ? 'checked' : ''} ${dis}><span>${pr.phone.enabled ? 'On' : 'Off'}</span></label></div>
        <p class="muted small">Players without a mobile number are asked for it in their account. With this on, adding one pays this much cash, once per account (a later change doesn’t pay again). A number can only be on one account.</p>
        ${sms.connected ? `<div class="em-status ok">${ic('shield')}<span>Text messages are on (Twilio): each number is confirmed with a code before it's saved, and the gift is paid once it is. Players can also turn on sign-in codes by text.</span></div>` : `<div class="em-status warn">${ic('shield')}<span><b>Text messages aren’t connected</b>, so numbers are saved without a code. In Render → Environment add <code>TWILIO_ACCOUNT_SID</code>, <code>TWILIO_AUTH_TOKEN</code> and <code>TWILIO_VERIFY_SID</code> (a Twilio Verify service) to confirm numbers and offer sign-in codes by text.</span></div>`}
        <div class="pgrid"><label>Gift (USD)${n('amountUsd', pr.phone.amountUsd, '0.5', 'min="0" max="100"')}</label></div>
        ${save('phone')}
      </form>
      <form class="card form" data-pf="rain">
        <div class="card-h"><h2>Chat rain</h2><span class="row-btns"><a class="lnk small" href="#/rain">Draws</a><label class="tgl"><input type="checkbox" name="enabled" ${pr.rain.enabled !== false ? 'checked' : ''} ${dis}><span>${pr.rain.enabled !== false ? 'On' : 'Off'}</span></label></span></div>
        <p class="muted small">Free. Players join while it's open; when the timer ends, up to this many are picked at random and share the pool equally.</p>
        <div class="pgrid">
          <label>Every (minutes)${n('everyMin', pr.rain.everyMin, '1')}</label>
          <label>Open to join (seconds)${n('windowSec', pr.rain.windowSec, '1')}</label>
          <label>Pool (USD)${n('poolUsd', pr.rain.poolUsd)}</label>
          <label>Winners (most)${n('seats', pr.rain.seats, '1')}</label>
        </div>
        <div class="chk"><label><input type="checkbox" name="activeOnly" ${pr.rain.activeOnly ? 'checked' : ''} ${dis}> Bet with real money in the last 24 hours</label><label><input type="checkbox" name="verifiedOnly" ${pr.rain.verifiedOnly ? 'checked' : ''} ${dis}> Confirmed email</label><label title="Accounts tagged shared-device sit out rains until you remove the tag in Player 360"><input type="checkbox" name="oneAccountPerDevice" ${pr.rain.oneAccountPerDevice ? 'checked' : ''} ${dis}> One account per device (others sit out until checked)</label></div>
        <p class="muted small" data-cost="rain"></p>
        ${save('rain')}
      </form>
    </section>
    <section class="cols2">
      <form class="card form" data-pf="rainPot">
        <div class="card-h"><h2>Rain Pot</h2><label class="tgl"><input type="checkbox" name="enabled" ${pr.rainPot.enabled ? 'checked' : ''} ${dis}><span>${pr.rainPot.enabled ? 'On' : 'Off'}</span></label></div>
        <p class="muted small">The bigger rain, paid to enter. The casino seeds the pot, every entry adds to it, and a share of entrants win it in equal parts when the timer ends. Same eligibility as the free rain.</p>
        <div class="pgrid">
          <label>Every (minutes)${n('everyMin', pr.rainPot.everyMin, '1')}</label>
          <label>Opens at (minutes past)${n('atMin', pr.rainPot.atMin ?? 30, '1')}</label>
          <label>Open to enter (minutes)${n('windowMin', pr.rainPot.windowMin, '1')}</label>
          <label>Entry (USD)${n('entryUsd', pr.rainPot.entryUsd)}</label>
          <label>Casino seed (USD)${n('seedUsd', pr.rainPot.seedUsd, '1')}</label>
          <label>Entrants who win<span class="inl">${n('winPct', +(pr.rainPot.winPct * 100).toFixed(2), '1')}<em>%</em></span></label>
          <label>Winners (most)${n('maxWinners', pr.rainPot.maxWinners, '1')}</label>
        </div>
        <p class="muted small" data-cost="rainPot"></p>
        ${save('rainPot')}
      </form>
      <form class="card form" data-pf="refRate">
        <div class="card-h"><h2>Refer-A-Friend</h2></div>
        <label>Commission (% of what a referred friend wagers)<span class="inl">${pctIn('refRate', pr.refRate)}<em>%</em></span><small>0.30% is 10% of a 3% house edge</small></label>
        ${save('refRate')}
      </form>
    </section>
    <section class="cols2">
      <form class="card form" data-pf="originalsX">
        <div class="card-h"><h2>VIP progress</h2></div>
        <label>Originals count towards VIP ×<span class="inl">${n('originalsX', pr.originalsX, '0.5')}<em>×</em></span><small>Crash, Plinko, Wheel, Chicken and Blackjack wagers count this many times</small></label>
        ${save('originalsX')}
      </form>
    </section>
    <div class="card"><div class="card-h"><h2>Recent changes</h2><a class="lnk small" href="#/audit">Audit log</a></div>
      ${recent.length ? `<table class="tbl"><tbody>${recent.map((r) => `<tr><td class="nowrap muted">${ago(r.at)}</td><td>${esc(r.actor)}</td><td class="small">${esc(Object.keys((r as { detail?: object }).detail ?? {}).join(', ') || 'promotions')}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No changes yet: these are the launch figures.</div>'}
    </div>`);
  const pg = $('[data-page]');
  // each section folds into one row: its name, what it's set to now, and a chevron; open one to change it
  {
    const money0 = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    const t = pr.tiers;
    const SUM: Record<string, string> = {
      welcome: pr.welcome.enabled ? `${pr.welcome.count} ${wb ? 'free bets' : 'free spins'} on ${gameName(pr.welcome.gameId)} at ${money0(pr.welcome.betUsd)} · first deposit ${money0(pr.welcome.minUsd)}+` : 'Off',
      rewards: `Weekly cash drop ${+(pr.rewards.weeklyPct * 100).toFixed(3)}% · monthly ${+(pr.rewards.monthlyPct * 100).toFixed(3)}%`,
      tiers: `Silver from ${money0(t.silver?.min ?? 0)} · Obsidian from ${money0(t.obsidian?.min ?? 0)} · rakeback ${+((t.bronze?.rakeback ?? 0) * 100).toFixed(2)}% → ${+((t.obsidian?.rakeback ?? 0) * 100).toFixed(2)}% · level-up ${money0(t.bronze?.levelUp ?? 0)} → ${money0(t.obsidian?.levelUp ?? 0)}`,
      race: `${money0(pr.race.poolUsd)} a day · top ${pr.race.paid} paid`,
      rain: `${money0(pr.rain.poolUsd)} every ${pr.rain.everyMin} min · ${pr.rain.seats} seats`,
      rainPot: pr.rainPot.enabled ? `Every ${pr.rainPot.everyMin} min · ${money0(pr.rainPot.entryUsd)} entry · ${money0(pr.rainPot.seedUsd)} seed` : 'Off',
      refRate: `${+(pr.refRate * 100).toFixed(2)}% of friends' wagers`,
      originalsX: `Originals count ${pr.originalsX}× towards VIP`,
    };
    pg.querySelectorAll<HTMLElement>('section.cols2').forEach((sec) => sec.classList.add('acc-list'));
    pg.querySelectorAll<HTMLFormElement>('form.card[data-pf]').forEach((f) => {
      const key = f.dataset.pf!;
      const head = f.querySelector<HTMLElement>(':scope > .card-h');
      if (!head) return;
      f.classList.add('acc');
      const sum = document.createElement('span');
      sum.className = 'acc-sum';
      sum.textContent = SUM[key] ?? '';
      const chev = document.createElement('span');
      chev.className = 'acc-chev';
      chev.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
      head.querySelector('h2')?.after(sum);
      head.append(chev);
      const body = document.createElement('div');
      body.className = 'acc-body';
      while (head.nextSibling) body.append(head.nextSibling);
      f.append(body);
      head.setAttribute('role', 'button');
      head.tabIndex = 0;
      const flip = (e: Event) => {
        if ((e.target as HTMLElement).closest('label, input, select, button:not(.acc-head)')) return;
        f.classList.toggle('open');
      };
      head.addEventListener('click', flip);
      head.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), f.classList.toggle('open')));
    });
  }
  // links in the Rewards list open the section that sets them
  pg.querySelectorAll<HTMLElement>('[data-goto]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const f = pg.querySelector<HTMLElement>(`[data-pf="${a.dataset.goto}"]`);
      if (!f) return;
      f.classList.add('open');
      f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }),
  );
  // picking an Original turns the offer into free bets, a slot into free spins
  pg.querySelector<HTMLSelectElement>('[data-wgame]')?.addEventListener('change', (e) => {
    const b = isBets((e.target as HTMLSelectElement).value);
    pg.querySelector('[data-wword]')!.textContent = b ? 'Free bets' : 'Free spins';
    pg.querySelector('[data-wval]')!.textContent = b ? 'Value of each bet' : 'Value of each spin';
  });
  // what a change costs, roughly, so the number in the box means something
  const costs = () => {
    const f = (k: string) => pg.querySelector<HTMLFormElement>(`[data-pf="${k}"]`)!;
    const v = (k: string, name: string) => Number((f(k).elements.namedItem(name) as HTMLInputElement)?.value || 0);
    const set = (k: string, t: string) => { const el = pg.querySelector(`[data-cost="${k}"]`); if (el) el.textContent = t; };
    set('welcome', `Up to $${(v('welcome', 'count') * v('welcome', 'betUsd')).toFixed(2)} of ${isBets((f('welcome').elements.namedItem('gameId') as HTMLSelectElement).value) ? 'free bets' : 'spins'} per new depositor.`);
    set('rewards', `Someone wagering $10,000 a week gets $${Math.min(v('rewards', 'weeklyCap'), (10_000 * v('rewards', 'weeklyPct')) / 100).toFixed(2)} weekly and $${Math.min(v('rewards', 'monthlyCap'), (43_000 * v('rewards', 'monthlyPct')) / 100).toFixed(2)} monthly.`);
    set('race', `1st place wins about $${(() => { const p = v('race', 'paid'); let h = 0; for (let i = 1; i <= p; i++) h += 1 / i; return h ? Math.floor(v('race', 'poolUsd') / h) : 0; })().toLocaleString('en-US')} a day; $${(v('race', 'poolUsd') * 30).toLocaleString('en-US')} a month in total.`);
    set('rain', `$${((v('rain', 'poolUsd') * 1440) / Math.max(5, v('rain', 'everyMin'))).toFixed(0)} a day. With every seat filled each winner gets $${(v('rain', 'poolUsd') / Math.max(1, v('rain', 'seats'))).toFixed(2)}.`);
    {
      const n100 = 100, seed = v('rainPot', 'seedUsd'), entry = v('rainPot', 'entryUsd'), pct = v('rainPot', 'winPct') / 100;
      const wins = Math.max(1, Math.min(v('rainPot', 'maxWinners'), Math.round(n100 * pct)));
      const pot = seed + entry * n100;
      set('rainPot', `With ${n100} entrants: a $${pot.toLocaleString('en-US')} pot, ${wins} winners get $${(pot / wins).toFixed(2)} each. The casino pays $${(seed * (1440 / Math.max(15, v('rainPot', 'everyMin')))).toLocaleString('en-US')} a day in seeds.`);
    }
  };
  costs();
  pg.addEventListener('input', costs);
  pg.querySelectorAll<HTMLInputElement>('.tgl input').forEach((i) => i.addEventListener('change', () => (i.nextElementSibling!.textContent = i.checked ? 'On' : 'Off')));
  pg.querySelectorAll<HTMLFormElement>('[data-pf]').forEach((form) =>
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const k = form.dataset.pf as keyof Promos;
      const fd = new FormData(form);
      const num = (name: string) => Number(fd.get(name));
      let patch: Partial<Promos>;
      if (k === 'welcome') patch = { welcome: { enabled: (form.elements.namedItem('enabled') as HTMLInputElement).checked, gameId: String(fd.get('gameId')), count: num('count'), betUsd: num('betUsd'), minUsd: num('minUsd'), days: num('days') } };
      else if (k === 'rewards') patch = { rewards: { dailyBonus: 0, dailyReload: 0, weeklyPct: num('weeklyPct') / 100, weeklyCap: num('weeklyCap'), monthlyPct: num('monthlyPct') / 100, monthlyCap: num('monthlyCap') } };
      else if (k === 'tiers') patch = { tiers: Object.fromEntries(TIER_NAMES.map(([id]) => [id, { rakeback: num(`${id}.rakeback`) / 100, levelUp: id === 'none' ? 0 : num(`${id}.levelUp`), min: num(`${id}.min`) }])) };
      else if (k === 'race') patch = { race: { poolUsd: num('poolUsd'), paid: num('paid') } };
      else if (k === 'rain') patch = { rain: { enabled: (form.elements.namedItem('enabled') as HTMLInputElement).checked, everyMin: num('everyMin'), windowSec: num('windowSec'), poolUsd: num('poolUsd'), seats: num('seats'), activeOnly: fd.get('activeOnly') === 'on', verifiedOnly: fd.get('verifiedOnly') === 'on', oneAccountPerDevice: fd.get('oneAccountPerDevice') === 'on' } };
      else if (k === 'rainPot') patch = { rainPot: { enabled: (form.elements.namedItem('enabled') as HTMLInputElement).checked, everyMin: num('everyMin'), atMin: num('atMin'), windowMin: num('windowMin'), entryUsd: num('entryUsd'), seedUsd: num('seedUsd'), winPct: num('winPct') / 100, maxWinners: num('maxWinners') } };
      else if (k === 'refRate') patch = { refRate: num('refRate') / 100 };
      else if (k === 'phone') patch = { phone: { enabled: (form.elements.namedItem('enabled') as HTMLInputElement).checked, amountUsd: num('amountUsd') } };
      else patch = { originalsX: num('originalsX') };
      try {
        await call('updatePromos', { patch });
        toast('Saved. Players see it straight away', 'ok');
        void promosPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
}

type RainRow = { id: string; kind: 'house' | 'pot' | 'admin'; seedUsd: number; entryUsd: number; seats: number; winShare?: number; opensAt: number; closesAt: number; status: 'open' | 'drawn'; entrants: { name: string }[]; serverSeedHash: string; serverSeed?: string; winners?: { name: string; amountUsd: number }[]; eachUsd?: number; potUsd: number; drawnAt?: number; createdBy?: string };
const RAIN_KIND: Record<string, string> = { house: 'Free rain', pot: 'Rain Pot', admin: 'Staff rain' };
/** SEO & guides: each page's search title, description and copy above the footer, the guide pages, and social links */
async function seoPage() {
  title('SEO & guides');
  const [seo, games] = await Promise.all([call<Seo>('seo'), call<{ id: string; name: string; studio: string; status: string }[]>('games').then((l) => l.filter((g) => g.status === 'live')).catch(() => [] as { id: string; name: string; studio: string; status: string }[])]);
  const w = can('marketing:write');
  const dis = w ? '' : 'disabled';
  const brand = brandName;
  const fill = (x: string) => x.replace(/\{brand\}/g, brand);
  const pages: { key: string; label: string; path: string }[] = [
    ...ROUTES.filter((r) => !PRIVATE_VIEWS.has(r.view)).map((r) => ({ key: r.view, label: r.label, path: r.path })),
    ...games.map((g) => ({ key: `game-${g.id}`, label: g.name, path: `casino/games/${slugify(g.name) || g.id}` })),
  ];
  const isSet = (k: string) => Object.values(seo.pages[k] ?? {}).some((v) => typeof v === 'string' && v.trim());
  const SOC: [Seo['socials'][number]['id'], string][] = [['x', 'X'], ['instagram', 'Instagram'], ['telegram', 'Telegram'], ['discord', 'Discord'], ['youtube', 'YouTube'], ['tiktok', 'TikTok']];
  const socUrl = (id: string) => seo.socials.find((x) => x.id === id)?.url ?? '';
  const site = seo.siteUrl || location.origin;
  page(`
    <div class="page-h"><p class="muted">How each page shows up in Google (its title and description), and the short text at the bottom of each page. Guides are help articles of their own (terms, privacy, how VIP works). Open a page to edit it with a Google preview and a live preview of the page.</p></div>
    <form class="card form" data-seo-site>
      <div class="card-h"><h2>Site and social links</h2></div>
      <div class="pgrid">
        <label>Public address <small>for canonical links and the sitemap</small><input name="siteUrl" placeholder="https://rawcasino.com" value="${esc(seo.siteUrl)}" ${dis}></label>
        ${SOC.map(([id, n]) => `<label>${n}<input name="soc-${id}" placeholder="https://" value="${esc(socUrl(id))}" ${dis}></label>`).join('')}
      </div>
      <p class="muted small">Sitemap: <a class="lnk" href="${esc(site)}/sitemap.xml" target="_blank" rel="noopener">${esc(site)}/sitemap.xml</a> · robots: <a class="lnk" href="${esc(site)}/robots.txt" target="_blank" rel="noopener">${esc(site)}/robots.txt</a>. Socials without a link show greyed out in the footer.</p>
      ${w ? '<button class="btn gold sm" type="submit">Save</button>' : ''}
    </form>
    <div class="card"><div class="card-h"><h2>Pages</h2><input class="seo-find" data-seo-find placeholder="Find a page…"></div>
      <div class="tbl-wrap"><table class="tbl" data-seo-tbl><thead><tr><th>Page</th><th>Address</th><th>In Google</th><th></th></tr></thead><tbody>
        ${pages.map((p, i) => (i === 0 ? '<tr class="seo-grp"><td colspan="4">Lobby pages</td></tr>' : p.key.startsWith('game-') && !pages[i - 1]!.key.startsWith('game-') ? '<tr class="seo-grp"><td colspan="4">Game pages</td></tr>' : '') + (() => { const d = DEFAULT_PAGES[p.key]; const t = seo.pages[p.key]?.title || d?.title || (p.key.startsWith('game-') ? `${p.label} | Play online at {brand}` : `${p.label} | {brand}`); return `<tr data-seo-row="${esc(p.label.toLowerCase())} ${esc(p.path)}"><td><b>${esc(p.label)}</b>${isSet(p.key) ? ' <span class="pill s-open">edited</span>' : ''}</td><td class="mono small">/${esc(p.path)}</td><td class="small seo-tt">${esc(fill(t))}</td><td class="r">${w ? `<button class="btn ghost sm" data-seo-edit="${esc(p.key)}">Edit</button>` : ''}</td></tr>`; })()).join('')}
      </tbody></table></div>
    </div>
    <div class="card"><div class="card-h"><h2>Guides</h2>${w ? '<button class="btn gold sm" data-guide-new>New guide</button>' : ''}</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Guide</th><th>Address</th><th>Updated</th><th>Status</th><th></th></tr></thead><tbody>
        ${seo.guides.map((g, i) => `<tr><td><b>${esc(fill(g.title))}</b><div class="muted small">${esc(fill(g.description))}</div></td><td class="mono small">/guides/${esc(g.slug)}</td><td class="nowrap small">${esc(new Date(g.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}</td><td>${g.published ? '<span class="pill s-open">live</span>' : '<span class="pill">draft</span>'}</td><td class="r nowrap">${w ? `<button class="btn ghost sm" data-guide-edit="${i}">Edit</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>
    </div>`);
  const pg = $('[data-page]');
  pg.querySelector<HTMLInputElement>('[data-seo-find]')?.addEventListener('input', (e) => {
    const q = (e.target as HTMLInputElement).value.trim().toLowerCase();
    pg.querySelectorAll<HTMLElement>('[data-seo-row]').forEach((r) => (r.hidden = !!q && !r.dataset.seoRow!.includes(q)));
    pg.querySelectorAll<HTMLElement>('.seo-grp').forEach((r) => (r.hidden = !!q));
  });
  const save = async (patch: Partial<Seo>, msg: string) => {
    try {
      await call('updateSeo', { patch });
      toast(msg, 'ok');
      void seoPage();
      return true;
    } catch (er) {
      toast(errMsg(er), 'err');
      return false;
    }
  };
  pg.querySelector<HTMLFormElement>('[data-seo-site]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    void save({ siteUrl: String(f.get('siteUrl') ?? '').trim().replace(/\/+$/, ''), socials: SOC.map(([id]) => ({ id, url: String(f.get(`soc-${id}`) ?? '').trim() })).filter((x) => x.url) }, 'Site and social links saved');
  });
  const counter = (form: HTMLElement) =>
    form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-count]').forEach((i) => {
      const out = form.querySelector<HTMLElement>(`[data-count-of="${i.name}"]`)!;
      const upd = () => (out.textContent = `${i.value.length}/${i.dataset.count}`);
      i.addEventListener('input', upd);
      upd();
    });
  pg.querySelectorAll<HTMLElement>('[data-seo-edit]').forEach((b) =>
    b.addEventListener('click', () => {
      const key = b.dataset.seoEdit!;
      const p = pages.find((x) => x.key === key)!;
      const d: Partial<SeoPage> = DEFAULT_PAGES[key] ?? {};
      const cur = { ...d, ...Object.fromEntries(Object.entries(seo.pages[key] ?? {}).filter(([, v]) => v)) } as Partial<SeoPage>;
      const { panel, close } = modal(`<span class="kicker">SEO · ${esc(p.label)}</span><h2>${esc(p.label)}</h2>
        <form class="form seo-ed" data-seo-f>
          <section class="seo-sec"><h3>How it looks in Google</h3>
            <div class="serp" data-serp><span class="serp-url">${esc(site.replace(/^https?:\/\//, ''))} › ${esc(p.path.split('/').join(' › ') || 'home')}</span><b class="serp-t" data-serp-t></b><span class="serp-d" data-serp-d></span></div>
            <label>Title <small class="seo-c" data-count-of="title"></small><input name="title" maxlength="90" data-count="60" value="${esc(cur.title ?? '')}" placeholder="${esc(p.label)} | {brand}"></label>
            <label>Description <small class="seo-c" data-count-of="description"></small><textarea name="description" rows="3" maxlength="200" data-count="155">${esc(cur.description ?? '')}</textarea></label>
            <p class="muted small">Google shows about 60 characters of the title and 155 of the description. {brand} becomes the casino’s name.</p>
          </section>
          <section class="seo-sec"><h3>Text on the page</h3>
            <p class="muted small">A short block at the bottom of the page, above the footer, for players and search engines. Players see the first lines and a “See more” button.</p>
            <label>Heading<input name="heading" maxlength="120" value="${esc(cur.heading ?? '')}"></label>
            <div class="seo-tools" role="toolbar" aria-label="Formatting"><button type="button" data-md="##">Heading</button><button type="button" data-md="**">Bold</button><button type="button" data-md="link">Link</button><button type="button" data-md="-">List</button></div>
            <textarea name="body" rows="12" maxlength="20000" aria-label="Text">${esc(cur.body ?? '')}</textarea>
          </section>
          <section class="seo-sec seo-look"><h3>Preview</h3><div class="seo-page"><h2 data-seo-h></h2><div class="seo-prev" data-seo-prev></div></div></section>
          <div class="row-btns">${isSet(key) ? '<button type="button" class="btn ghost sm" data-seo-reset>Back to the original text</button>' : ''}<span class="grow"></span><button class="btn gold sm">Save</button></div>
        </form>`, { wide: true });
      const f = panel.querySelector<HTMLFormElement>('[data-seo-f]')!;
      counter(f);
      const val = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).value;
      const prev = () => {
        f.querySelector<HTMLElement>('[data-seo-prev]')!.innerHTML = renderText(fill(val('body')));
        f.querySelector<HTMLElement>('[data-seo-h]')!.textContent = fill(val('heading'));
        const t = fill(val('title') || `${p.label} | {brand}`);
        f.querySelector<HTMLElement>('[data-serp-t]')!.textContent = t.length > 60 ? t.slice(0, 59) + '…' : t;
        const dsc = fill(val('description'));
        f.querySelector<HTMLElement>('[data-serp-d]')!.textContent = dsc.length > 155 ? dsc.slice(0, 154) + '…' : dsc || 'Add a description: Google may make one up otherwise.';
        f.querySelectorAll<HTMLElement>('.seo-c').forEach((c) => {
          const [n, max] = (c.textContent ?? '0/0').split('/').map(Number);
          c.classList.toggle('over', n! > max!);
        });
      };
      // formatting buttons write the markdown for you, around what's selected
      f.querySelectorAll<HTMLElement>('[data-md]').forEach((b) =>
        b.addEventListener('click', () => {
          const ta = f.elements.namedItem('body') as HTMLTextAreaElement;
          const [a, z] = [ta.selectionStart, ta.selectionEnd];
          const sel = ta.value.slice(a, z) || (b.dataset.md === 'link' ? 'link text' : 'text');
          const md = b.dataset.md!;
          const out = md === '**' ? `**${sel}**` : md === 'link' ? `[${sel}](/casino/slots)` : md === '##' ? `\n## ${sel}\n` : `\n- ${sel}`;
          ta.setRangeText(out, a, z, 'end');
          ta.focus();
          prev();
        }),
      );
      f.addEventListener('input', prev);
      prev();
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(f)) as Record<string, string>;
        // only what differs from the launch copy is kept, so later default updates still flow through
        const over: Partial<SeoPage> = {};
        for (const k of ['title', 'description', 'heading', 'body'] as const) if (v[k]!.trim() && v[k] !== (d[k] ?? '')) over[k] = v[k];
        if (await save({ pages: { ...seo.pages, [key]: over } }, 'Page saved')) close();
      });
      panel.querySelector('[data-seo-reset]')?.addEventListener('click', async () => {
        const next = { ...seo.pages };
        delete next[key];
        if (await save({ pages: next }, 'Back to the launch copy')) close();
      });
    }),
  );
  const guideEditor = (i: number | null) => {
    const g: Guide = i === null ? { slug: '', title: '', description: '', body: '', updatedAt: Date.now(), published: false } : seo.guides[i]!;
    const { panel, close } = modal(`<span class="kicker">Guide</span><h2>${i === null ? 'New guide' : esc(fill(g.title))}</h2>
      <form class="form" data-g-f>
        <label>Title<input name="title" required maxlength="120" value="${esc(g.title)}"></label>
        <label>Address <small>/guides/…</small><input name="slug" required maxlength="60" pattern="[a-z0-9][a-z0-9-]*" value="${esc(g.slug)}" placeholder="how-to-deposit"></label>
        <label>Search description <small data-count-of="description"></small><textarea name="description" rows="2" maxlength="200" data-count="155">${esc(g.description)}</textarea></label>
        <label>Text<textarea name="body" rows="14" maxlength="50000">${esc(g.body)}</textarea></label>
        <div class="seo-prev" data-seo-prev></div>
        <label class="chk-row"><input type="checkbox" name="published" ${g.published ? 'checked' : ''}> Live on the site</label>
        <div class="row-btns"><button class="btn gold sm">Save guide</button>${i !== null ? '<button type="button" class="btn danger sm" data-g-del>Delete</button>' : ''}</div>
      </form>`);
    const f = panel.querySelector<HTMLFormElement>('[data-g-f]')!;
    counter(f);
    const slugIn = f.elements.namedItem('slug') as HTMLInputElement;
    (f.elements.namedItem('title') as HTMLInputElement).addEventListener('input', (e) => {
      if (i === null && !slugIn.dataset.touched) slugIn.value = slugify((e.target as HTMLInputElement).value);
    });
    slugIn.addEventListener('input', () => (slugIn.dataset.touched = '1'));
    const prev = () => (f.querySelector<HTMLElement>('[data-seo-prev]')!.innerHTML = renderText(fill((f.elements.namedItem('body') as HTMLTextAreaElement).value)));
    f.addEventListener('input', prev);
    prev();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = new FormData(f);
      const next: Guide = { slug: String(v.get('slug')).trim(), title: String(v.get('title')).trim(), description: String(v.get('description')).trim(), body: String(v.get('body')), published: v.has('published'), updatedAt: Date.now() };
      const list = [...seo.guides];
      if (i === null) list.push(next);
      else list[i] = next;
      if (await save({ guides: list }, 'Guide saved')) close();
    });
    panel.querySelector('[data-g-del]')?.addEventListener('click', async () => {
      if (!(await confirmDialog(`Delete the guide “${fill(g.title)}”? Links to /guides/${g.slug} will show “That guide has moved”.`, 'Delete'))) return;
      if (await save({ guides: seo.guides.filter((_, j) => j !== i) }, 'Guide deleted')) close();
    });
  };
  pg.querySelector('[data-guide-new]')?.addEventListener('click', () => guideEditor(null));
  pg.querySelectorAll<HTMLElement>('[data-guide-edit]').forEach((b) => b.addEventListener('click', () => guideEditor(Number(b.dataset.guideEdit))));
  void pathOf;
}

type ChatLog = { id?: string; at: number; actor: string; target: string; action: string; detail?: Record<string, unknown> };
/** Chat safety: the spam limits, staff word lists, and what the filters and players flagged this week */
async function chatSafetyPage() {
  title('Chat safety');
  const [d, pr] = await Promise.all([call<{ reports: ChatLog[]; blocked: ChatLog[]; mutes: ChatLog[]; counts: { reports: number; blocked: number; mutes: number } }>('chatSafety', { days: 7 }), call<{ chat: { enabled: boolean; minGapSec: number; burst: number; burstSec: number; maxLen: number; needVerified: boolean; needWager: boolean; blocked: string[]; masked: string[]; allowed?: string[] } }>('promos')]);
  const ch = pr.chat;
  const w = can('settings:write');
  const dis = w ? '' : 'disabled';
  const when = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const who = (pid: string) => `<a class="lnk" href="#/player/${encodeURIComponent(pid)}">${esc(pid.split(':').slice(1).join(':') || pid)}</a>`;
  const WHY: Record<string, string> = { spam: 'Spam', scam: 'Scam or links', abuse: 'Abuse or hate', other: 'Other' };
  const MUTE: Record<string, string> = { 'chat.autoMute': 'Auto-muted', 'chat.mute': 'Muted by staff', 'chat.unmute': 'Unmuted' };
  page(`
    <div class="page-h"><p class="muted">Every message is checked before anyone sees it: links, contact details, wallet addresses and scam lines are blocked; hate, slurs and threats are blocked; swearing is bleeped. Players who flood or break the rules twice in a day are muted, for longer each time (1 min, 5 min, 1 hour, 24 hours). Messages are plain text, so nothing in chat can run code.</p></div>
    <section class="kpis kpis4">
      <div class="kpi"><span>Reports (7 days)</span><b>${d.counts.reports}</b></div>
      <div class="kpi"><span>Messages blocked</span><b>${d.counts.blocked}</b></div>
      <div class="kpi"><span>Mutes</span><b>${d.counts.mutes}</b></div>
      <div class="kpi"><span>Chat</span><b>${ch.enabled ? 'Open' : 'Closed'}</b></div>
    </section>
    <form class="card form" data-chat-set>
      <div class="card-h"><h2>Rules</h2></div>
      <div class="chk">
        <label><input type="checkbox" name="enabled" ${ch.enabled ? 'checked' : ''} ${dis}> Chat open</label>
        <label><input type="checkbox" name="needVerified" ${ch.needVerified ? 'checked' : ''} ${dis}> Confirmed email to chat</label>
        <label><input type="checkbox" name="needWager" ${ch.needWager ? 'checked' : ''} ${dis}> A real-money bet to chat</label>
      </div>
      <div class="pgrid">
        <label>Seconds between messages<input name="minGapSec" type="number" min="0" max="60" step="1" value="${ch.minGapSec}" ${dis}></label>
        <label>Most messages in a burst<input name="burst" type="number" min="2" max="50" step="1" value="${ch.burst}" ${dis}></label>
        <label>Burst window (seconds)<input name="burstSec" type="number" min="5" max="300" step="1" value="${ch.burstSec}" ${dis}></label>
        <label>Longest message (characters)<input name="maxLen" type="number" min="20" max="500" step="1" value="${ch.maxLen}" ${dis}></label>
      </div>
      <div class="pgrid">
        <label>Also blocked <small>one per line; on top of the built-in hate and scam lists</small><textarea name="blocked" rows="5" ${dis} placeholder="rival-casino">${esc(ch.blocked.join('\n'))}</textarea></label>
        <label>Also bleeped <small>one per line; shown as f***</small><textarea name="masked" rows="5" ${dis}>${esc(ch.masked.join('\n'))}</textarea></label>
        <label>Always allowed <small>one message per line; goes through even if a filter would stop it</small><textarea name="allowed" rows="5" ${dis}>${esc((ch.allowed ?? []).join('\n'))}</textarea></label>
      </div>
      ${w ? '<button class="btn gold sm" type="submit">Save rules</button>' : ''}
    </form>
    <div class="card"><div class="card-h"><h2>Reports</h2><span class="muted small">From players, newest first</span></div>
      ${d.reports.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Reported</th><th>Why</th><th>Message</th><th>By</th></tr></thead><tbody>
        ${d.reports.map((r) => `<tr><td class="nowrap">${when(r.at)}</td><td>${esc(r.target)}</td><td>${WHY[String(r.detail?.why)] ?? esc(String(r.detail?.why ?? ''))}</td><td>${esc(String(r.detail?.text ?? '')) || '<span class="muted">—</span>'}</td><td>${who(r.actor)}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty small">No reports this week.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Blocked messages</h2><span class="muted small">Not shown in chat. If one was fine, allow it: the player's strike is taken back.</span></div>
      ${d.blocked.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Player</th><th>Message</th><th></th></tr></thead><tbody>
        ${d.blocked.map((r) => `<tr><td class="nowrap">${when(r.at)}</td><td>${who(r.target)}</td><td>${esc(String(r.detail?.text ?? ''))}</td><td class="nowrap right">${w ? `<button class="btn ghost sm" data-allow="${esc(r.id ?? '')}">It's fine</button> <button class="btn ghost sm" data-allow-always="${esc(r.id ?? '')}">Always allow</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty small">Nothing blocked this week.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Mutes</h2></div>
      ${d.mutes.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Player</th><th>What</th><th>Until</th><th>Reason</th><th>By</th></tr></thead><tbody>
        ${d.mutes.map((r) => `<tr><td class="nowrap">${when(r.at)}</td><td>${who(r.target)}</td><td>${MUTE[r.action] ?? r.action}</td><td class="nowrap">${r.detail?.until ? when(Number(r.detail.until)) : r.detail?.minutes ? when(r.at + Number(r.detail.minutes) * 60_000) : '—'}</td><td>${esc(String(r.detail?.reason ?? ''))}</td><td>${esc(r.actor)}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty small">No mutes this week.</div>'}
    </div>`);
  $('[data-page]').querySelector<HTMLFormElement>('[data-chat-set]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const lines = (k: string) => String(f.get(k) ?? '').split(/\n|,/).map((x) => x.trim()).filter(Boolean);
    try {
      await call('updatePromos', { patch: { chat: { enabled: f.has('enabled'), needVerified: f.has('needVerified'), needWager: f.has('needWager'), minGapSec: Number(f.get('minGapSec')), burst: Number(f.get('burst')), burstSec: Number(f.get('burstSec')), maxLen: Number(f.get('maxLen')), blocked: lines('blocked'), masked: lines('masked'), allowed: String(f.get('allowed') ?? '').split('\n').map((x) => x.trim()).filter(Boolean) } } });
      toast('Chat rules saved', 'ok');
      void chatSafetyPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $$('[data-allow],[data-allow-always]').forEach((b) =>
    b.addEventListener('click', async () => {
      const always = b.hasAttribute('data-allow-always');
      try {
        await call('chatAllow', { id: b.dataset.allow ?? b.dataset.allowAlways, always });
        toast(always ? 'Allowed: that message always goes through now' : 'Allowed: the strike is taken back', 'ok');
        void chatSafetyPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
}

/** Chat rain: every draw (who joined, who won, the fair seed) and a button to start one now */
async function rainPage() {
  title('Chat rain');
  type Slot = { open: boolean; opensAt: number; closesAt: number; next: number; entrants: number };
  const [rows, pr, now] = await Promise.all([call<RainRow[]>('rains', { limit: 100 }), call<Promos>('promos'), call<{ house?: Slot; pot?: Slot }>('rainNow').catch(() => ({}) as { house?: Slot; pot?: Slot })]);
  const w = can('marketing:write');
  const houseOn = pr.rain.enabled !== false, potOn = pr.rainPot.enabled;
  // what players see in the chat right now: the two rains on a timer, each with its schedule and a switch
  const hm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const running = (kind: 'house' | 'pot', on: boolean, title: string, what: string) => {
    const o = now[kind];
    const isOpen = !!o?.open && o.closesAt > Date.now();
    return `<div class="card rn-card"><div class="card-h"><h2>${title}</h2>${w ? `<label class="rn-sw"><span class="sw"><input type="checkbox" data-rain-on="${kind}" ${on ? 'checked' : ''}><i></i></span><span>${on ? 'On' : 'Off'}</span></label>` : `<span class="pill ${on ? 's-open' : ''}">${on ? 'On' : 'Off'}</span>`}</div>
      <p class="muted small">${what}</p>
      <p class="rn-now">${!on ? 'Off: players don’t see it.' : !o ? '' : isOpen ? `<span class="pill s-open">open now</span> ${o.entrants} joined, closes ${hm(o.closesAt)}` : `Next one opens at <b>${hm(o.next)}</b>`}</p></div>`;
  };
  const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const drawn = rows.filter((r) => r.status === 'drawn');
  const paid = drawn.reduce((a, r) => a + (r.winners?.length ?? 0) * (r.eachUsd ?? 0), 0);
  const entries = rows.filter((r) => r.kind === 'pot').reduce((a, r) => a + r.entrants.length * r.entryUsd, 0);
  page(`
    <div class="page-h"><p class="muted">Two rains run in the chat on their own timers: the free <b>Chat Rain</b> and the paid <b>Rain Pot</b>. Players join while one is open; when the timer ends, winners are picked at random and share the pot. Each draw is provably fair. Change amounts and timing on <a class="lnk" href="#/promos">Promotions &amp; VIP</a>.</p></div>
    <div class="rn-grid">
      ${running('house', houseOn, 'Chat Rain', `Free to join. <b>$${pr.rain.poolUsd}</b> every <b>${pr.rain.everyMin} minutes</b>, open for ${pr.rain.windowSec} seconds, up to <b>${pr.rain.seats}</b> winners share it.${potOn ? ' Skipped while the Rain Pot is on, and 5 minutes either side, so they never bunch up.' : ''}`)}
      ${running('pot', potOn, 'Rain Pot', `<b>$${pr.rainPot.entryUsd}</b> to enter. We seed <b>$${pr.rainPot.seedUsd}</b> every <b>${pr.rainPot.everyMin} minutes</b>, opening at <b>:${String(pr.rainPot.atMin ?? 0).padStart(2, '0')}</b>, and every entry adds to it; open for ${pr.rainPot.windowMin} minutes, 1 in ${Math.round(1 / pr.rainPot.winPct)} entrants win.`)}
    </div>
    <section class="kpis kpis4">
      <div class="kpi"><span>Draws</span><b>${drawn.length}</b></div>
      <div class="kpi"><span>Paid to winners</span><b>${usd(Math.round(paid * 100) / 100)}</b></div>
      <div class="kpi"><span>Rain Pot entries</span><b>${usd(entries)}</b></div>
      <div class="kpi"><span>Open now</span><b>${rows.filter((r) => r.status === 'open').length}</b></div>
    </section>
    ${w ? `<form class="card form" data-start-rain>
      <div class="card-h"><h2>Start a rain now</h2></div>
      <p class="muted small">Free to join for players who meet the rain rules. It shows in chat straight away and is drawn when its timer ends.</p>
      <div class="pgrid">
        <label>Pool (USD)<input name="poolUsd" type="number" step="1" min="1" value="100"></label>
        <label>Winners (most)<input name="seats" type="number" step="1" min="1" value="20"></label>
        <label>Open to join (seconds)<input name="windowSec" type="number" step="5" min="15" value="60"></label>
      </div>
      <button class="btn gold sm" type="submit">Start rain</button>
    </form>` : ''}
    <div class="card"><div class="card-h"><h2>Rains</h2><span class="muted small">Newest first</span></div>
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Opened</th><th>Type</th><th class="r">Pot</th><th class="r">Entry</th><th class="r">Joined</th><th class="r">Winners</th><th class="r">Each</th><th>Status</th><th>Fair seed</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td class="nowrap">${new Date(r.opensAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
          <td>${RAIN_KIND[r.kind] ?? r.kind}${r.createdBy ? `<div class="muted small">${esc(r.createdBy)}</div>` : ''}</td>
          <td class="r">${usd(r.potUsd)}</td><td class="r">${r.entryUsd ? usd(r.entryUsd) : '<span class="muted">free</span>'}</td>
          <td class="r">${r.entrants.length}</td><td class="r" title="${esc((r.winners ?? []).map((x) => x.name).join(', '))}">${r.status === 'drawn' ? r.winners?.length ?? 0 : '—'}</td>
          <td class="r">${r.status === 'drawn' && r.eachUsd ? usd(r.eachUsd) : '—'}</td>
          <td>${r.status === 'open' ? (r.closesAt > Date.now() ? '<span class="pill s-open">open</span>' : '<span class="pill">drawing</span>') : '<span class="pill s-closed">drawn</span>'}</td>
          <td class="mono small" title="Hash ${esc(r.serverSeedHash)}">${r.serverSeed ? esc(r.serverSeed.slice(0, 12)) + '…' : esc(r.serverSeedHash.slice(0, 12)) + '… (hash)'}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty small">No rains yet. One is made the first time a player sees it open in chat.</div>'}
    </div>`);
  $$('[data-rain-on]').forEach((cb) =>
    cb.addEventListener('change', async () => {
      const kind = (cb as HTMLInputElement).dataset.rainOn as 'house' | 'pot';
      const on = (cb as HTMLInputElement).checked;
      try {
        await call('updatePromos', { patch: kind === 'house' ? { rain: { ...pr.rain, enabled: on } } : { rainPot: { ...pr.rainPot, enabled: on } } });
        toast(`${kind === 'house' ? 'Chat Rain' : 'Rain Pot'} is ${on ? 'on' : 'off'}`, 'ok');
        void rainPage();
      } catch (er) {
        (cb as HTMLInputElement).checked = !on;
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-page]').querySelector<HTMLFormElement>('[data-start-rain]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    try {
      await call('startRain', { input: { poolUsd: Number(fd.get('poolUsd')), seats: Number(fd.get('seats')), windowSec: Number(fd.get('windowSec')) } });
      toast('Rain started. Players see it in chat now', 'ok');
      void rainPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

type RaffleRow = { soonAt?: number; soonHolders?: number; soonSent?: number; id: string; no: number; day: string; opensAt: number; drawAt: number; status: 'open' | 'drawn'; prizeUsd: number; winners: number; perTicketUsd: number; sold: number; players?: number; serverSeedHash: string; serverSeed?: string; results?: { ticket: number; playerId: string; name: string; amountUsd: number; paid: boolean }[]; drawnAt?: number };
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Marketing → Weekly Raffle: on or off, the settings, this week's draw and who holds the most tickets, and past draws */
/** the raffle's draw slot is kept as a UTC weekday and hour; staff see and pick it in their own time zone */
const slotLocal = (dowUtc: number, hourUtc: number, minUtc = 0) => {
  const d = new Date();
  d.setUTCHours(hourUtc, minUtc, 0, 0);
  d.setUTCDate(d.getUTCDate() + ((dowUtc - d.getUTCDay() + 7) % 7));
  return { dow: d.getDay(), hour: d.getHours(), minute: d.getMinutes() };
};
const slotUtc = (dowLocal: number, hourLocal: number, minLocal = 0) => {
  const d = new Date();
  d.setHours(hourLocal, minLocal, 0, 0);
  d.setDate(d.getDate() + ((dowLocal - d.getDay() + 7) % 7));
  return { dow: d.getUTCDay(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
};
const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
const MY_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'your time';
async function rafflePage() {
  title('Weekly Raffle');
  const [rows, pr, now] = await Promise.all([
    call<RaffleRow[]>('raffles', { limit: 30 }),
    call<Promos>('promos'),
    call<{ testTools?: boolean; draw: RaffleRow; players: number; free: number; top: { playerId: string; name: string; tickets: number; free: boolean }[] }>('raffleNow'),
  ]);
  const w = can('marketing:write');
  const rf = pr.raffle;
  const d = now.draw;
  const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const at = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const drawn = rows.filter((r) => r.status === 'drawn');
  const paid = drawn.reduce((a, r) => a + (r.results ?? []).filter((x) => x.paid).reduce((b, x) => b + x.amountUsd, 0), 0);
  const each = rf.winners ? Math.floor((rf.prizeUsd / rf.winners) * 100) / 100 : 0;
  // the hour-before reminder: when it goes, or what went (a bell note to every holder; the email where they take emails)
  const hm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const leftMs = d.drawAt - Date.now();
  const remind = d.status !== 'open' ? '' : d.soonAt
    ? `Reminder sent ${hm(d.soonAt)}${d.soonHolders != null ? ` to ${d.soonHolders} ticket holder${d.soonHolders === 1 ? '' : 's'}, ${d.soonSent ?? 0} by email` : ''}`
    : leftMs > 60 * 60_000 ? `Reminder email goes out at ${hm(d.drawAt - 60 * 60_000)}`
    : leftMs > 10 * 60_000 ? 'Reminder going out now'
    : 'Too close to the draw for a reminder email';
  page(`
    <div class="page-h"><p class="muted">Every player gets a free ticket a week${rf.freeTicket ? '' : ' (off)'} and one more for every <b>${usd(rf.perTicketUsd)}</b> they wager. <b>${rf.winners}</b> tickets are drawn every <b>${DOW[slotLocal(rf.drawDow, rf.drawHour, rf.drawMinute ?? 0).dow]}</b> at <b>${hhmm(slotLocal(rf.drawDow, rf.drawHour, rf.drawMinute ?? 0).hour, slotLocal(rf.drawDow, rf.drawHour, rf.drawMinute ?? 0).minute)}</b> (${esc(MY_ZONE)} time) and win <b>${usd(each)}</b> each, paid to their balance. An hour before, ticket holders get an email. Five minutes before, players get a note and a toast to watch it live; winners and ticket holders get a notification and an email after. Provably fair.</p>
      <div class="row-btns">${w ? `<label class="rn-sw"><span class="sw"><input type="checkbox" data-rf-on ${rf.enabled ? 'checked' : ''}><i></i></span><span>${rf.enabled ? 'On' : 'Off'}</span></label><button class="btn sm" data-rf-set>Settings</button>` : `<span class="pill ${rf.enabled ? 's-open' : ''}">${rf.enabled ? 'On' : 'Off'}</span>`}</div></div>
    <section class="kpis kpis4">
      <div class="kpi"><span>Draw #${d.no}</span><b>${at(d.drawAt)}</b><small class="muted">${remind}</small></div>
      <div class="kpi"><span>Tickets this week</span><b>${d.sold.toLocaleString('en-US')}</b></div>
      <div class="kpi"><span>Players in</span><b>${now.players.toLocaleString('en-US')}</b><small class="muted">${now.free} claimed the free ticket</small></div>
      <div class="kpi"><span>Paid to winners</span><b>${usd(Math.round(paid * 100) / 100)}</b><small class="muted">${drawn.length} draw${drawn.length === 1 ? '' : 's'}</small></div>
    </section>
    ${now.testTools && w && d.status === 'open' ? `<div class="card rf-test"><div class="card-h"><h2>Test the draw</h2><span class="muted small">Local test server only</span></div>
      <p class="muted small">Players get the 5-minute toast, then watch the golden tickets come out live. Winners are paid and emailed as normal.</p>
      <div class="row-btns"><button class="btn sm" data-rf-test="5">Draw in 5 minutes</button><button class="btn sm ghost" data-rf-test="0">Draw now</button></div></div>` : ''}
    <div class="card"><div class="card-h"><h2>Most tickets this week</h2><span class="muted small">Draw #${d.no}, ${usd(d.prizeUsd)} across ${d.winners} tickets</span></div>
      ${now.top.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Player</th><th class="r">Tickets</th><th>Free ticket</th></tr></thead><tbody>
        ${now.top.map((x) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.playerId)}">${esc(x.name)}</a></td><td class="r">${x.tickets}</td><td>${x.free ? 'Claimed' : '<span class="muted">No</span>'}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty small">No tickets yet this week.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Draws</h2><span class="muted small">Newest first</span></div>
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Draw</th><th>When</th><th class="r">Tickets</th><th class="r">Players</th><th class="r">Prize</th><th>Winning tickets</th><th>Status</th><th>Fair seed</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>#${r.no}</td><td class="nowrap">${at(r.drawAt)}</td><td class="r">${r.sold.toLocaleString('en-US')}</td><td class="r">${r.players ?? '—'}</td><td class="r">${usd(r.prizeUsd)}</td>
          <td class="small">${r.results?.length ? r.results.map((x) => `<span title="Ticket Nº ${String(x.ticket).padStart(6, '0')}${x.paid ? '' : ' (not paid)'}">${esc(x.name)}</span>`).join(', ') : '—'}</td>
          <td>${r.status === 'open' ? (r.drawAt > Date.now() ? '<span class="pill s-open">open</span>' : '<span class="pill">drawing</span>') : '<span class="pill s-closed">drawn</span>'}</td>
          <td class="mono small" title="Hash ${esc(r.serverSeedHash)}">${r.serverSeed ? esc(r.serverSeed.slice(0, 12)) + '…' : esc(r.serverSeedHash.slice(0, 12)) + '… (hash)'}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty small">No draws yet. This week’s is made the first time a player opens the raffle.</div>'}
    </div>`);
  $$('[data-rf-test]').forEach((b) =>
    b.addEventListener('click', async () => {
      const minutes = Number((b as HTMLElement).dataset.rfTest);
      try {
        const r = await call<{ drawAt: number }>('raffleTestDraw', { minutes });
        toast(minutes ? `Draw #${d.no} at ${new Date(r.drawAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : `Draw #${d.no} is drawn`, 'ok');
        void rafflePage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-rf-on]')?.addEventListener('change', async (e) => {
    const on = (e.target as HTMLInputElement).checked;
    try {
      await call('updatePromos', { patch: { raffle: { ...rf, enabled: on } } });
      toast(`Weekly Raffle is ${on ? 'on' : 'off'}`, 'ok');
      void rafflePage();
    } catch (er) {
      (e.target as HTMLInputElement).checked = !on;
      toast(errMsg(er), 'err');
    }
  });
  $('[data-rf-set]')?.addEventListener('click', () => {
    const loc = slotLocal(rf.drawDow, rf.drawHour, rf.drawMinute ?? 0);
    const { panel, close } = modal(`<form class="sx" data-rfs>
      <div class="lo sx-head"><span class="lo-ic">${ic('ticket')}</span><h2>Weekly Raffle</h2><p>Everything here changes this week’s draw straight away, including the draw day and time.</p></div>
      <section class="sx-group">
        <label class="sx-row"><span class="sx-t"><b>Prize pool</b><small>Shared equally by the winning tickets</small></span><span class="sx-in pre"><input name="prizeUsd" type="number" min="0" step="1" value="${rf.prizeUsd}"><i>$</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Winning tickets</b><small>How many tickets are drawn</small></span><span class="sx-in"><input name="winners" type="number" min="1" max="1000" step="1" value="${rf.winners}"></span></label>
        <label class="sx-row"><span class="sx-t"><b>A ticket for every</b><small>Real-money wager in the week</small></span><span class="sx-in pre"><input name="perTicketUsd" type="number" min="1" step="1" value="${rf.perTicketUsd}"><i>$</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Most tickets a player</b><small>From wagering, per week (0: no limit)</small></span><span class="sx-in"><input name="maxTickets" type="number" min="0" step="1" value="${rf.maxTickets}"></span></label>
        <label class="sx-row"><span class="sx-t"><b>Free ticket every week</b><small>Players with a confirmed email claim it</small></span><span class="sw"><input type="checkbox" name="freeTicket" ${rf.freeTicket ? 'checked' : ''}><i></i></span></label>
      </section>
      <section class="sx-group">
        <label class="sx-row"><span class="sx-t"><b>Draw day</b></span><span class="sx-sel"><select name="drawDow">${DOW.map((n, i) => `<option value="${i}" ${loc.dow === i ? 'selected' : ''}>${n}</option>`).join('')}</select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Draw time</b><small>To the minute, in your time (${esc(MY_ZONE)}). Now ${hhmm(rf.drawHour, rf.drawMinute ?? 0)} UTC</small></span><span class="sx-in"><input name="drawTime" type="time" step="60" required value="${hhmm(loc.hour, loc.minute)}"></span></label>
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save</button></div></form>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-rfs]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.currentTarget as HTMLFormElement;
      const n = (k: string) => Number((f.elements.namedItem(k) as HTMLInputElement).value);
      const [hh, mm] = (f.elements.namedItem('drawTime') as HTMLInputElement).value.split(':').map(Number);
      if (!Number.isInteger(hh) || !Number.isInteger(mm)) return void toast('Pick a draw time, like 20:30', 'err');
      const utc = slotUtc(n('drawDow'), hh!, mm!);
      try {
        await call('updatePromos', { patch: { raffle: { ...rf, prizeUsd: n('prizeUsd'), winners: n('winners'), perTicketUsd: n('perTicketUsd'), maxTickets: n('maxTickets'), freeTicket: (f.elements.namedItem('freeTicket') as HTMLInputElement).checked, drawDow: utc.dow, drawHour: utc.hour, drawMinute: utc.minute } } });
        close();
        // say what the draw is now, in this browser's time, so a changed day or time is plain to see
        const now2 = await call<{ draw: RaffleRow }>('raffleNow').catch(() => null);
        toast(now2 ? `Draw #${now2.draw.no} is on ${at(now2.draw.drawAt)} (${MY_ZONE} time).` : 'Saved', 'ok', now2 ? { title: 'Saved' } : undefined);
        void rafflePage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

type NewsItem = { id: string; on: boolean; title: string; body: string; image: string; cta: string; link: string; audience: 'all' | 'players' | 'visitors'; at: number };
/** What's new: announcements players see once as a pop-up (new features, new releases) */
async function newsPage() {
  title('What’s new');
  if (!games.length) games = await call<GameEntry[]>('games');
  const [ct, media, feats] = await Promise.all([
    call<{ news?: NewsItem[] }>('content'),
    fetch('../media/index.json').then((r) => r.json()).catch(() => ({ games: {} })) as Promise<{ games: Record<string, { path: string; label: string; w: number; h: number }[]> }>,
    call<{ id: string; title: string; toldAt?: number; emailedAt?: number; emailed?: number; skipped?: number }[]>('featuresView').catch(() => []),
  ]);
  const w = can('marketing:write');
  const news = [...(ct.news ?? [])].sort((a, b) => b.at - a.at);
  // new features: the pop-up ships with the site; the bell note and the email go out from here, once each
  const featCards = feats.map((f) => `<div class="card wn-feat" data-feat="${esc(f.id)}"><div class="wn-meta"><b>${esc(f.title)}</b>
      <p>${f.toldAt ? `In the bell since ${esc(new Date(f.toldAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}` : 'Not told in the bell yet'} · ${f.emailedAt ? `emailed to ${(f.emailed ?? 0).toLocaleString('en-US')} (${(f.skipped ?? 0).toLocaleString('en-US')} don’t take news emails)` : 'not emailed yet'}</p>
      <p class="muted small">The What’s new pop-up for it ships with the site. The bell note goes to every player who had an account when you send it; the email to verified players who take Tips and news emails.</p></div>
      ${w ? `<div class="row-btns">${f.toldAt ? '' : '<button class="btn sm ghost" data-feat-go="bell">Tell players in the bell</button>'}${f.emailedAt ? '' : '<button class="btn sm gold" data-feat-go="email">Bell and email</button>'}</div>` : ''}</div>`).join('');
  const AUD: Record<NewsItem['audience'], string> = { all: 'Everyone', players: 'Signed-in players', visitors: 'Visitors (not signed in)' };
  const ARTS: [string, string][] = [
    ['art/banners/raffle.jpg?v=4', 'Banner: Weekly Raffle'], ['art/banners/missions.jpg', 'Banner: Missions'], ['art/banners/rewards.jpg', 'Banner: Rewards'], ['art/banners/rewards-hot.jpg', 'Banner: Rewards (hot)'], ['art/banners/race.jpg', 'Banner: Race'],
    ['art/banners/tournaments.jpg', 'Banner: Tournaments'], ['art/banners/packs.jpg', 'Banner: Booster Packs'], ['art/banners/vip-match.jpg', 'Banner: VIP'], ['art/banners/welcome.jpg', 'Banner: Welcome'],
    ...Object.entries(media.games ?? {}).flatMap(([gid, l]) => l.filter((m) => m.w / m.h >= 1.6).map((m): [string, string] => [m.path, `${gameName(gid)}: ${m.label}`])),
  ];
  const live = games.filter((g) => g.status === 'live');
  const src = (img: string) => (img.startsWith('https://') ? img : `../${img.replace(/^\//, '')}`);
  const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const fresh = (n: NewsItem) => Date.now() - n.at < 30 * 86_400_000;
  const save = async (next: NewsItem[], msg: string) => {
    try {
      await call('updateContent', { patch: { news: next } });
      toast(msg, 'ok');
      void newsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  };
  page(`
    <div class="page-h"><p class="muted">A pop-up for new features and releases. Each player sees an announcement once: the newest one for them, from the last 30 days, never over a game or another pop-up.</p>
      <div class="row-btns">${w ? '<button class="btn gold sm" data-wn-new>New announcement</button>' : ''}</div></div>
    ${featCards ? `<h3 class="sec-h">New features</h3>${featCards}<h3 class="sec-h">Announcements</h3>` : ''}
    ${news.length ? `<div class="wn-list">${news.map((n) => `<div class="card wn-item${n.on ? '' : ' off'}" data-id="${esc(n.id)}">
        <img class="wn-thumb" src="${esc(src(n.image))}" alt="" data-hide-broken>
        <div class="wn-meta"><b>${esc(n.title)}</b><p>${esc(n.body)}</p>
          <div class="wn-tags"><span class="pill ${n.on && fresh(n) ? 's-open' : ''}">${!n.on ? 'Off' : fresh(n) ? 'Showing' : 'Older than 30 days'}</span><span class="muted small">${esc(AUD[n.audience])}</span><span class="muted small">Published ${day(n.at)}</span><span class="muted small">Button: ${esc(n.cta)}</span></div></div>
        <div class="row-btns">${w ? `<label class="rn-sw"><span class="sw"><input type="checkbox" data-wn-on ${n.on ? 'checked' : ''}><i></i></span></label>` : ''}<a class="btn sm ghost" href="../?news=${encodeURIComponent(n.id)}" target="_blank" rel="noopener">Preview</a>${w ? '<button class="btn sm" data-wn-edit>Edit</button><button class="btn sm ghost" data-wn-del>Delete</button>' : ''}</div>
      </div>`).join('')}</div>` : `<div class="card"><div class="empty">No announcements yet. Add one for your next launch, like the Weekly Raffle.</div></div>`}`);
  $$<HTMLButtonElement>('[data-feat-go]').forEach((b) => b.addEventListener('click', async () => {
    const id = (b.closest('[data-feat]') as HTMLElement).dataset.feat!;
    const email = b.dataset.featGo === 'email';
    if (!confirm(email ? 'Send the bell note and the email to players now? Each goes out once and can’t be taken back.' : 'Put the note in every player’s bell now? It can’t be taken back.')) return;
    b.disabled = true;
    try {
      const r = await call<{ told: boolean; emailed: number; mailer: boolean }>('announceFeature', { id, email });
      toast(email ? (r.mailer ? `Emailed ${r.emailed.toLocaleString('en-US')} players` : 'In the bell. Email isn’t set up on this server, so none went') : 'In every player’s bell', 'ok');
      void newsPage();
    } catch (er) {
      b.disabled = false;
      toast(errMsg(er), 'err');
    }
  }));
  const idOf = (el: Element) => (el.closest('[data-id]') as HTMLElement).dataset.id!;
  $$('[data-wn-on]').forEach((el) => el.addEventListener('change', () => {
    const id = idOf(el);
    void save(news.map((n) => (n.id === id ? { ...n, on: (el as HTMLInputElement).checked } : n)), (el as HTMLInputElement).checked ? 'Announcement on' : 'Announcement off');
  }));
  $$('[data-wn-del]').forEach((el) => el.addEventListener('click', () => {
    const id = idOf(el);
    if (confirm('Delete this announcement? Players who haven’t seen it won’t get it.')) void save(news.filter((n) => n.id !== id), 'Deleted');
  }));
  const edit = (n?: NewsItem) => {
    const v: NewsItem = n ?? { id: uid('news'), on: true, title: '', body: '', image: 'art/banners/raffle.jpg?v=4', cta: 'Take a look', link: 'view:promos', audience: 'all', at: Date.now() };
    const opt = (val: string, l: string, sel: string) => `<option value="${esc(val)}" ${val === sel ? 'selected' : ''}>${esc(l)}</option>`;
    const { panel, close } = modal(`<form class="sx" data-wns>
      <div class="lo sx-head"><span class="lo-ic">${ic('bolt')}</span><h2>${n ? 'Edit announcement' : 'New announcement'}</h2><p>Shown once to each player as a pop-up with this art, headline and button.</p></div>
      <div class="wnp"><span class="wnp-cap">What players will see</span>
        <div class="wnp-card" aria-hidden="true">
          <div class="wnp-art"><img data-wn-img src="${esc(src(v.image))}" alt=""><span class="wnp-tag" style="background-image:linear-gradient(115deg,rgba(240,255,250,.9),rgba(232,244,255,.9)),url('../packs/holo.jpg')">${ic('bolt')}New</span><i class="wnp-x">✕</i></div>
          <div class="wnp-body"><h3 data-wnp="title"></h3><p data-wnp="body"></p>
            <div class="wnp-btns"><span class="wnp-later">Later</span><span class="wnp-go" data-wnp="cta"></span></div>
          </div>
        </div>
      </div>
      <section class="sx-group">
        <label class="sx-row sx-col"><span class="sx-t"><b>Headline</b></span><input name="title" maxlength="60" required value="${esc(v.title)}" placeholder="Weekly Raffle is here"></label>
        <label class="sx-row sx-col"><span class="sx-t"><b>Text</b><small>A sentence or two, up to 240 characters</small></span><textarea name="body" maxlength="240" rows="3" required placeholder="A free ticket every week, and more as you play. Winning tickets are drawn live every Sunday.">${esc(v.body)}</textarea></label>
        <label class="sx-row"><span class="sx-t"><b>Button</b></span><span class="sx-in"><input name="cta" maxlength="24" required value="${esc(v.cta)}"></span></label>
        <label class="sx-row"><span class="sx-t"><b>Leads to</b></span><span class="sx-sel"><select name="link"><optgroup label="A page">${LINK_VIEWS.map(([k, l]) => opt(`view:${k}`, l, v.link)).join('')}</optgroup><optgroup label="A game">${live.map((g) => opt(`game:${g.id}`, g.name, v.link)).join('')}</optgroup></select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Art</b></span><span class="sx-sel"><select name="image" data-wn-pick>${ARTS.map(([pth, l]) => opt(pth, l, v.image)).join('')}${ARTS.some(([pth]) => pth === v.image) ? '' : opt(v.image, v.image, v.image)}</select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Who sees it</b></span><span class="sx-sel"><select name="audience">${(Object.keys(AUD) as NewsItem['audience'][]).map((k) => opt(k, AUD[k], v.audience)).join('')}</select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Show it</b><small>Off keeps it here without showing it</small></span><span class="sw"><input type="checkbox" name="on" ${v.on ? 'checked' : ''}><i></i></span></label>
        ${n ? '<label class="sx-row"><span class="sx-t"><b>Show it again to everyone</b><small>Players who closed it see it once more</small></span><span class="sw"><input type="checkbox" name="again"><i></i></span></label>' : ''}
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${n ? 'Save' : 'Publish'}</button></div></form>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    // the preview follows the form as you type; an empty field shows what goes there
    const HOLD: Record<string, string> = { title: 'Your headline', body: 'A sentence or two about what’s new.', cta: 'Button' };
    const form = panel.querySelector<HTMLFormElement>('[data-wns]')!;
    const paint = () => {
      for (const k of ['title', 'body', 'cta']) {
        const val = (form.elements.namedItem(k) as HTMLInputElement).value.trim();
        const el = panel.querySelector<HTMLElement>(`[data-wnp="${k}"]`)!;
        el.textContent = val || HOLD[k]!;
        el.classList.toggle('empty', !val);
      }
    };
    form.addEventListener('input', paint);
    paint();
    panel.querySelector<HTMLSelectElement>('[data-wn-pick]')!.addEventListener('change', (e) => {
      panel.querySelector<HTMLImageElement>('[data-wn-img]')!.src = src((e.target as HTMLSelectElement).value);
    });
    panel.querySelector<HTMLFormElement>('[data-wns]')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.currentTarget as HTMLFormElement;
      const val = (k: string) => (f.elements.namedItem(k) as HTMLInputElement).value.trim();
      const chk = (k: string) => !!(f.elements.namedItem(k) as HTMLInputElement | null)?.checked;
      // showing it again: a new id, so every player's "seen" no longer covers it
      const again = chk('again');
      const next: NewsItem = { ...v, id: again ? uid('news') : v.id, at: again ? Date.now() : v.at, title: val('title'), body: val('body'), cta: val('cta'), link: val('link'), image: val('image'), audience: val('audience') as NewsItem['audience'], on: chk('on') };
      close();
      void save(n ? news.map((x) => (x.id === v.id ? next : x)) : [next, ...news], n ? 'Saved' : 'Published');
    });
  };
  $('[data-wn-new]')?.addEventListener('click', () => edit());
  $$('[data-wn-edit]').forEach((el) => el.addEventListener('click', () => edit(news.find((n) => n.id === idOf(el)))));
}

type BonusReport = {
  totalUsd: number; cashUsd: number; spinsUsd: number; packSpinWinsUsd: number; ggrUsd: number; stakeUsd: number;
  byType: { type: string; usd: number; claims: number; players: number }[];
  spins: { granted: number; played: number; wonUsd: number; valueUsd: number };
  campaigns: { id: string; grants: number; spins: number; used: number; valueUsd: number; wonUsd: number; players: number }[];
  days: { day: string; cash: number; spins: number; ggr: number }[];
  top: { id: string; name: string; usd: number }[];
};
let bonusRange = 30;
/** What bonuses are costing: every cash bonus claimed and every free spin's win, against what the casino won */
// ------------------------------------------------------------------ dashboard: games, retention; money: deposits

const SERIES = ['#9b7bff', '#3ee08f', '#5cc8ff', '#ffb35c', '#ff5c7a', '#c9d3dc'];

/** Dashboard → Games: how each game is doing over the range, Mixpanel style */
const VIP_NAMES = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Black', 'Obsidian'];
/** Games → who can play: on or off, closed for maintenance, countries, VIP levels and the biggest bet, per game */
async function gameAccessHtml() {
  const [all, ops] = await Promise.all([games.length ? Promise.resolve(games) : call<GameEntry[]>('games'), call<Operator[]>('operators')]);
  games = all;
  const op = ops.find((o) => o.id === 'house') ?? ops[0];
  if (!op) return '';
  type Cfg = { enabled?: boolean; maintenance?: boolean; blockedCountries?: string[]; minVipLevel?: number; maxVipLevel?: number; maxBetUsd?: number };
  const cfg = (id: string) => ((op.games as Record<string, Cfg>)[id] ?? {}) as Cfg;
  const rows = all.filter((g) => g.status !== 'development').sort((a, b) => a.name.localeCompare(b.name));
  const who = (c: Cfg) => {
    const bits: string[] = [];
    if (c.minVipLevel) bits.push(`${VIP_NAMES[c.minVipLevel]} and up`);
    if (c.maxVipLevel !== undefined && c.maxVipLevel !== null) bits.push(`up to ${VIP_NAMES[c.maxVipLevel]}`);
    return bits.join(', ') || 'Everyone';
  };
  // every game's RTP: Originals are set here; slots and scratch cards pick between their maths versions when they have
  // more than one; table games keep their standard rules. Demo play always uses the real-money maths.
  const ADJ = ['dice', 'plinko', 'wheel', 'crash', 'chicken', 'coinflip'];
  const TABLE = ['roulette', 'blackjack', 'craps'];
  const RTPS = [0.99, 0.98, 0.97, 0.96, 0.95, 0.94];
  const live = all.filter((g) => g.status !== 'development').sort((a, b) => a.name.localeCompare(b.name));
  const group = (g: GameEntry) => (ADJ.includes(g.mechanic) ? 'orig' : TABLE.includes(g.mechanic) ? 'table' : g.mechanic === 'scratch' ? 'scratch' : 'slot');
  const GROUPS: [string, string, string][] = [
    ['orig', 'Originals', 'Set here: lower keeps more of every bet'],
    ['table', 'Table games', 'Standard rules, so a fixed RTP'],
    ['slot', 'Slots', 'Each version is its own maths'],
    ['scratch', 'Scratch cards', 'Each version is its own maths'],
  ];
  const gcfg = (id: string) => ((op.games as Record<string, { originalRtp?: number; demoRtp?: number; rtpVariant?: string }>)[id] ?? {});
  const variants = (g: GameEntry) => Object.entries(g.rtpVariants ?? {}).sort((x, y) => y[1] - x[1]);
  const rtpOf = (g: GameEntry) => {
    if (group(g) === 'orig') return gcfg(g.id).originalRtp ?? 0.99;
    const vs = variants(g);
    return (g.rtpVariants ?? {})[gcfg(g.id).rtpVariant ?? ''] ?? vs[0]?.[1] ?? 0;
  };
  const pct2 = (v: number) => { const p = Math.round(v * 10_000) / 100; return `${p.toFixed(Number.isInteger(p) ? 0 : 2)}%`; };
  const canSet = can('operators:write');
  const pills = (g: GameEntry, v: number) => {
    if (group(g) === 'orig')
      return `<div class="ortp-seg" role="radiogroup" aria-label="${esc(g.name)} RTP">${RTPS.map((r) => `<button type="button" role="radio" aria-checked="${Math.abs(r - v) < 1e-9}" class="${Math.abs(r - v) < 1e-9 ? 'on' : ''}" data-ortp-g="${esc(g.id)}" data-ortp-v="${r}" ${canSet ? '' : 'disabled'}>${Math.round(r * 100)}%</button>`).join('')}</div>`;
    const vs = variants(g);
    if (group(g) !== 'table' && vs.length > 1)
      return `<div class="ortp-seg" role="radiogroup" aria-label="${esc(g.name)} RTP">${vs.map(([k, r]) => `<button type="button" role="radio" aria-checked="${Math.abs(r - v) < 1e-9}" class="${Math.abs(r - v) < 1e-9 ? 'on' : ''}" data-ortp-g="${esc(g.id)}" data-ortp-k="${esc(k)}" data-ortp-v="${r}" ${canSet ? '' : 'disabled'}>${pct2(r)}</button>`).join('')}</div>`;
    return `<span class="ortp-fix">${pct2(v)}</span><span class="muted small ortp-why">${group(g) === 'table' ? 'Standard rules' : 'One version'}</span>`;
  };
  // demo play: same maths as real money, unless an Original (not Crash, whose round is shared) gets its own demo RTP
  const demoCell = (g: GameEntry) => {
    if (group(g) === 'orig' && g.mechanic !== 'crash') {
      const d = gcfg(g.id).demoRtp;
      return `<select class="ortp-demo-sel${d ? ' set' : ''}" data-ortp-demo="${esc(g.id)}" aria-label="${esc(g.name)} demo RTP" ${canSet ? '' : 'disabled'}><option value="">Same as real</option>${RTPS.map((r) => `<option value="${r}" ${d !== undefined && Math.abs(d - r) < 1e-9 ? 'selected' : ''}>${Math.round(r * 100)}%</option>`).join('')}</select>`;
    }
    const why = g.mechanic === 'crash' ? 'Demo and real-money players share the same round' : 'Demo play uses the same maths as real money';
    return `<span class="ortp-demo" title="${why}">Same as real</span>`;
  };
  const rtpCard = live.length ? `<div class="card" data-ortp data-op="${esc(op.id)}"><div class="card-h"><h2>Game RTP</h2><span class="muted small">What each game pays back, for real money and in demo play. A change applies from the next bet</span></div>
    <table class="tbl ortp"><thead><tr><th>Game</th><th>Real money pays back</th><th>Demo</th><th class="r">House edge</th><th class="r">Casino keeps on $10,000 wagered</th></tr></thead>
    ${GROUPS.map(([k, name, note]) => { const gs = live.filter((g) => group(g) === k); return gs.length ? `<tbody><tr class="ortp-grp"><td colspan="5"><b>${name}</b><span class="muted small">${note}</span></td></tr>
      ${gs.map((g) => { const v = rtpOf(g); return `<tr><td><b>${esc(g.name)}</b>${g.status === 'disabled' ? ' <span class="pill">Off</span>' : ''}</td><td>${pills(g, v)}</td>
        <td>${demoCell(g)}</td>
        <td class="r num">${pct2(1 - v)}</td><td class="r num">${usd((1 - v) * 10_000 * M)}</td></tr>`; }).join('')}</tbody>` : ''; }).join('')}
    </table>
    <p class="muted small ortp-note">Originals at 99% match Stake, Rainbet and most crypto casinos; players compare multipliers (Dice at 50% pays 1.98× at 99%, 1.94× at 97%). Slots and scratch cards play from pre-played results made for one RTP, so a lower version (say 94%) is a new set of results from the slot maker; once added, it appears here as a choice. Demo play uses the real-money maths unless you give an Original its own demo RTP; players in demo then see both figures ("Demo pays 99% · real money 96%"). Crash can't differ: everyone plays the same round.</p></div>` : '';
  return `${rtpCard}<div class="card" data-ga data-op="${esc(op.id)}"><div class="card-h"><h2>Who can play each game</h2><span class="muted small">Switch a game off, close it for maintenance, hide it in some countries or keep it for some VIP levels</span></div>
    <table class="tbl"><thead><tr><th>Game</th><th>Status</th><th>VIP levels</th><th>Not offered in</th><th class="r">Biggest bet</th><th></th></tr></thead><tbody>
    ${rows.map((g) => { const c = cfg(g.id); const st = c.enabled === false ? '<span class="pill">Off</span>' : c.maintenance ? '<span class="pill warn">Maintenance</span>' : '<span class="pill ok">On</span>'; return `<tr><td>${esc(g.name)}</td><td>${st}</td><td>${esc(who(c))}</td><td>${c.blockedCountries?.length ? c.blockedCountries.map((x) => `<span title="${esc(countryName(x))}">${flagOf(x)} ${esc(x)}</span>`).join(' ') : '<span class="muted">Nowhere</span>'}</td><td class="r num">${c.maxBetUsd ? usd(c.maxBetUsd * M) : '<span class="muted">Site limit</span>'}</td><td class="r">${can('operators:write') ? `<button class="btn ghost sm" data-ga-edit="${esc(g.id)}">Change</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>`;
}
function bindGameAccess(after: () => void) {
  // demo RTP for an Original: confirm, then saved for the next demo bet
  document.querySelector<HTMLElement>('[data-ortp]')?.addEventListener('change', (e) => {
    const sel = (e.target as HTMLElement).closest<HTMLSelectElement>('[data-ortp-demo]');
    if (!sel) return;
    const g = games.find((x) => x.id === sel.dataset.ortpDemo)!;
    const opId = (sel.closest('[data-ortp]') as HTMLElement).dataset.op!;
    const v = sel.value ? Number(sel.value) : null;
    const pc = v ? Math.round(v * 100) : 0;
    const { panel, close } = modal(`<span class="kicker">${esc(g.name)} · demo</span><h3>${v ? `Demo pays ${pc}% on ${esc(g.name)}?` : `Demo pays the same as real money on ${esc(g.name)}?`}</h3>
      <p class="muted">${v ? `From the next demo bet, ${esc(g.name)} in demo returns ${pc}% of what's wagered. Real money doesn't change. Players in demo see both figures at the top of the game, so they know what real money pays.` : `From the next demo bet, ${esc(g.name)} in demo uses the real-money maths again.`}</p>
      <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button type="button" class="btn gold sm" data-go>${v ? `Set demo to ${pc}%` : 'Same as real'}</button></div>`);
    let saved = false;
    const revert = () => { if (!saved) after(); };
    panel.querySelector('[data-x]')!.addEventListener('click', () => { close(); revert(); });
    panel.querySelector('[data-go]')!.addEventListener('click', async () => {
      try {
        await call('setOperatorGame', { id: opId, gameId: g.id, cfg: { demoRtp: v } });
        saved = true;
        close();
        toast(v ? `${g.name} demo now pays ${pc}%` : `${g.name} demo pays the same as real money`, 'ok');
        after();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  // Originals RTP: pick a level, confirm, saved for the next bet
  document.querySelector<HTMLElement>('[data-ortp]')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ortp-v]');
    if (!b || b.classList.contains('on') || b.disabled) return;
    const g = games.find((x) => x.id === b.dataset.ortpG)!;
    const v = Number(b.dataset.ortpV);
    const variant = b.dataset.ortpK;
    const opId = (b.closest('[data-ortp]') as HTMLElement).dataset.op!;
    const pc = Math.round(v * 100);
    const { panel, close } = modal(`<span class="kicker">${esc(g.name)}</span><h3>Pay back ${pc}% on ${esc(g.name)}?</h3>
      <p class="muted">From the next bet, ${esc(g.name)} returns ${pc}% of what's wagered and the casino keeps ${100 - pc}%: about ${usd((1 - v) * 10_000 * M)} on every $10,000, in real money and in demo play. ${variant ? 'The game switches to that version of its maths.' : 'Multipliers in the game, its rules and the fairness check all change to match.'} Rounds already played keep the RTP they were played at.</p>
      <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button type="button" class="btn gold sm" data-go>Set ${pc}%</button></div>`);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector('[data-go]')!.addEventListener('click', async () => {
      try {
        await call('setOperatorGame', { id: opId, gameId: g.id, cfg: variant ? { rtpVariant: variant } : { originalRtp: v } });
        close();
        toast(`${g.name} now pays back ${pc}%`, 'ok');
        after();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  const box = document.querySelector<HTMLElement>('[data-ga]');
  if (!box) return;
  box.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ga-edit]');
    if (!b) return;
    const ops = await call<Operator[]>('operators');
    const op = ops.find((o) => o.id === box.dataset.op)!;
    const g = games.find((x) => x.id === b.dataset.gaEdit)!;
    const c = ((op.games as unknown as Record<string, Record<string, unknown>>)[g.id] ?? {}) as { enabled?: boolean; maintenance?: boolean; blockedCountries?: string[]; minVipLevel?: number; maxVipLevel?: number; maxBetUsd?: number };
    const st = c.enabled === false ? 'off' : c.maintenance ? 'maint' : 'on';
    const lvOpts = (sel: number | undefined, none: string) => `<option value="">${none}</option>${VIP_NAMES.map((n, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${n}</option>`).join('')}`;
    const { panel, close } = modal(`<span class="kicker">${esc(g.name)}</span><h3>Who can play ${esc(g.name)}</h3>
      <form class="form" data-gaf>
        <label>Status<select name="st"><option value="on" ${st === 'on' ? 'selected' : ''}>On</option><option value="maint" ${st === 'maint' ? 'selected' : ''}>Closed for maintenance (shows "Back soon")</option><option value="off" ${st === 'off' ? 'selected' : ''}>Off (hidden)</option></select></label>
        <div class="pgrid">
          <label>Only from VIP level<select name="min">${lvOpts(c.minVipLevel || undefined, 'Everyone')}</select></label>
          <label>Only up to VIP level<select name="max">${lvOpts(c.maxVipLevel, 'No limit')}</select></label>
        </div>
        <label>Not offered in <small>players there don’t see it and can’t open it</small></label>${countryPicker('countries', c.blockedCountries ?? [])}
        <label>Biggest bet in this game ($) <small>empty uses the site limit</small><input name="maxBet" type="number" min="0" step="1" value="${c.maxBetUsd ?? ''}"></label>
        <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Save</button></div>
      </form>`);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    bindCountryPickers(panel);
    panel.querySelector<HTMLFormElement>('[data-gaf]')!.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target as HTMLFormElement);
      const s2 = String(f.get('st'));
      const opt = (k: string) => (f.get(k) === '' ? null : Number(f.get(k)));
      try {
        await call('setOperatorGame', { id: op.id, gameId: g.id, cfg: { enabled: s2 !== 'off', maintenance: s2 === 'maint', minVipLevel: opt('min') ?? 0, maxVipLevel: opt('max'), maxBetUsd: opt('maxBet') || null, blockedCountries: String(f.get('countries') ?? '').split(',').filter(Boolean) } });
        close();
        toast(`${g.name} saved`, 'ok');
        after();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

async function gamePerfPage() {
  title('Games');
  filterBar({ ops: true });
  const [rows, set, sds] = await Promise.all([call<DailyStat[]>('dailyRows', { from: filters.from, to: filters.to, operatorId: filters.operatorId || undefined }), call<Settings>('settings'), call<Record<string, number>>('gameSds').catch(() => ({}) as Record<string, number>)]);
  const fx = (c: string) => set.fxToUsd[c] ?? 1;
  const days: string[] = [];
  for (let t = Date.parse(filters.from); t <= Date.parse(filters.to); t += DAY) days.push(new Date(t).toISOString().slice(0, 10));
  type G = { id: string; stake: number; win: number; expected: number; rounds: number; players: Set<string>; byDay: Map<string, { stake: number; ggr: number }> };
  const by = new Map<string, G>();
  for (const r of rows) {
    const g = by.get(r.gameId) ?? { id: r.gameId, stake: 0, win: 0, expected: 0, rounds: 0, players: new Set<string>(), byDay: new Map() };
    by.set(r.gameId, g);
    const st = r.stake * fx(r.currency), w = r.win * fx(r.currency);
    g.stake += st;
    g.win += w;
    g.expected += (r.expected ?? 0) * fx(r.currency);
    g.rounds += r.rounds;
    for (const p of r.players) g.players.add(p);
    const d = g.byDay.get(r.day) ?? { stake: 0, ggr: 0 };
    d.stake += st;
    d.ggr += st - w;
    g.byDay.set(r.day, d);
  }
  const list = [...by.values()].sort((a, b) => b.stake - a.stake);
  // RTP against the game's maths: is the difference luck, worth watching, or worth checking?
  const rtpCell = (g: G) => {
    const v = rtpVerdict(g.stake, g.win, g.expected, g.rounds, sds[g.id] ?? 6);
    if (!v) return '—';
    // too little play to judge: luck alone could move the RTP more than 10 points either way
    const early = v.status === 'normal' && v.high - v.expected > 10;
    const status = early ? 'early' : v.status;
    const words = { normal: 'Normal', watch: 'Watch', check: 'Check', early: 'Too early' }[status];
    const why = early ? `Only ${num(g.rounds)} round${g.rounds === 1 ? '' : 's'}: at this many, luck alone can land anywhere from ${Math.max(0, v.low).toFixed(0)}% to ${v.high.toFixed(0)}%. The maths pay ${v.expected.toFixed(1)}%; give it more play before reading anything into it.` : v.status === 'normal' ? `Within luck for ${num(g.rounds)} rounds: the maths pay ${v.expected.toFixed(1)}%, and anything from ${Math.max(0, v.low).toFixed(0)}% to ${v.high.toFixed(0)}% is normal at this many rounds.` : `The maths pay ${v.expected.toFixed(1)}%. Luck would be this far over about 1 time in ${num(v.odds)} at ${num(g.rounds)} rounds.${v.status === 'check' ? ' Check the game.' : ''}`;
    return `${pct(g.win / g.stake)}<span class="rtp-tag k-${status}" title="${esc(why)}">${words}</span><div class="muted small">maths ${v.expected.toFixed(1)}%</div>`;
  };
  const tot = list.reduce((t, g) => ({ stake: t.stake + g.stake, ggr: t.ggr + g.stake - g.win, rounds: t.rounds + g.rounds }), { stake: 0, ggr: 0, rounds: 0 });
  const allPlayers = new Set(list.flatMap((g) => [...g.players]));
  const top = list.slice(0, 5);
  const spark = (g: G) => {
    const v = days.map((d) => g.byDay.get(d)?.stake ?? 0);
    const mx = Math.max(1, ...v);
    const pts = v.map((x, i) => `${((i / Math.max(1, v.length - 1)) * 100).toFixed(1)},${(22 - (x / mx) * 20).toFixed(1)}`).join(' ');
    return `<svg class="gp-spark" viewBox="0 0 100 24" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`;
  };
  page(`
    <section class="kpis four">
      <div class="kpi"><span>Turnover</span><b>${usd(tot.stake, true)}</b><span class="delta muted">${num(tot.rounds)} rounds</span></div>
      <div class="kpi"><span>GGR</span><b class="${tot.ggr < 0 ? 'neg' : 'pos'}">${usd(tot.ggr, true)}</b><span class="delta muted">stakes less wins</span></div>
      <div class="kpi"><span>Players</span><b>${num(allPlayers.size)}</b><span class="delta muted">played at least once</span></div>
      <div class="kpi"><span>Top game</span><b class="gp-top">${list[0] ? esc(gameName(list[0].id)) : '—'}</b><span class="delta muted">${list[0] && tot.stake ? `${pct(list[0].stake / tot.stake)} of turnover` : ''}</span></div>
    </section>
    <div class="card"><div class="card-h"><h2>Turnover by day, top games</h2><span class="legend">${top.map((g, i) => `<i style="background:${SERIES[i]}"></i>${esc(gameName(g.id))}`).join('')}</span></div><div class="chart" data-gp-chart></div></div>
    <div class="card"><div class="card-h"><h2>Every game</h2><span class="muted small">${shortDay(filters.from)} – ${shortDay(filters.to)}</span></div>
      ${list.length ? `<table class="tbl gp-tbl"><thead><tr><th>Game</th><th class="r">Players</th><th class="r">Rounds</th><th class="r">Turnover</th><th class="r">GGR</th><th class="r">RTP</th><th>Share of turnover</th><th>Trend</th><th></th></tr></thead><tbody>
      ${list.map((g) => `<tr><td>${esc(gameName(g.id))}</td><td class="r num">${num(g.players.size)}</td><td class="r num">${num(g.rounds)}</td><td class="r num">${usd(g.stake, true)}</td><td class="r num ${g.stake - g.win < 0 ? 'neg' : ''}">${usd(g.stake - g.win, true)}</td><td class="r num">${rtpCell(g)}</td><td><span class="gp-share"><i style="width:${tot.stake ? ((g.stake / tot.stake) * 100).toFixed(1) : 0}%"></i></span><small class="muted">${tot.stake ? pct(g.stake / tot.stake) : ''}</small></td><td>${spark(g)}</td><td class="r"><a class="btn ghost sm" href="#/par/${encodeURIComponent(g.id)}">PAR sheet</a></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty small">No play in this range.</div>'}</div>`);
  $('[data-page]').insertAdjacentHTML('beforeend', await gameAccessHtml());
  bindGameAccess(() => void gamePerfPage());
  const host = $('[data-gp-chart]');
  if (top.length) lineChart(host, days.map(shortDay), top.map((g, i) => ({ name: gameName(g.id), color: SERIES[i]!, values: days.map((d) => g.byDay.get(d)?.stake ?? 0) })), { fmt: (v) => usd(v, true), name: 'Turnover' });
  else host.innerHTML = '<div class="empty small">No play in this range.</div>';
}

/** Player 360 → Risk & safety: everything that needs a look, each list linking to the player */
async function riskPage(q: URLSearchParams) {
  title('Risk & safety');
  const tab = q.get('t') ?? 'review';
  const days = Number(q.get('d') ?? 7);
  const big = Number(q.get('b') ?? 500);
  type W = { id: string; name: string; email: string | null; lastSeenAt: number | null; blocked: boolean };
  const r = await call<{
    shared: { device: string; lastAt: number | null; count: number; players: W[] }[];
    bigWins: { id: string; at: number; gameId: string; player: W; stakeUsd: number; winUsd: number; x: number }[];
    kyc: W[];
    status: (W & { kind: 'suspended' | 'excluded' | 'closed'; reason: string; until: number | null })[];
    locked: (W & { until: number })[];
  }>('riskOverview', { days, bigWinUsd: big });
  const link = (w: W) => `<a href="#/players/${encodeURIComponent(w.id)}">${esc(w.name)}</a>${w.blocked ? ' <span class="pill bad">shut</span>' : ''}`;
  const D = (v: number) => usd(Math.round(v * M));
  const TABS: [string, string, number][] = [['review', 'Big wins', r.bigWins.length], ['shared', 'Shared devices', r.shared.length], ['kyc', 'KYC waiting', r.kyc.length], ['status', 'Closed & excluded', r.status.length], ['locked', 'Locked out', r.locked.length]];
  const body: Record<string, string> = {
    review: `<div class="card rk-card"><form class="rk-bar" data-rk><b>Big wins</b><label class="p3-dt"><span>Wins of at least</span><select name="b">${[100, 500, 1000, 5000].map((v) => `<option value="${v}" ${v === big ? 'selected' : ''}>$${num(v)}</option>`).join('')}</select></label>
        <label class="p3-dt"><span>in the last</span><select name="d">${[1, 7, 30].map((v) => `<option value="${v}" ${v === days ? 'selected' : ''}>${v === 1 ? '24 hours' : `${v} days`}</option>`).join('')}</select></label></form>
      <div>${r.bigWins.length ? `<table class="tbl click"><thead><tr><th>When</th><th>Player</th><th>Game</th><th class="r">Bet</th><th class="r">Won</th><th class="r">×</th><th>Round</th></tr></thead><tbody>${r.bigWins.map((b) => `<tr><td class="muted nowrap">${dateTime(b.at)}</td><td>${link(b.player)}</td><td>${esc(gameName(b.gameId))}</td><td class="r num">${D(b.stakeUsd)}</td><td class="r num pos">${D(b.winUsd)}</td><td class="r num">${mult(b.x)}</td><td class="mono small"><a href="#/rounds?id=${encodeURIComponent(b.id)}">${esc(b.id.slice(0, 14))}…</a></td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No wins that big in this period.</div>'}</div></div>`,
    shared: `<p class="muted small rk-note">Several accounts signing in from the same browser: often family or friends, sometimes one person with extra accounts for bonuses. Rain allows one account per device.</p>
      <div class="card">${r.shared.length ? `<table class="tbl"><thead><tr><th>Browser</th><th class="r">Accounts</th><th>Players</th><th>Last seen</th></tr></thead><tbody>${r.shared.map((d) => `<tr><td class="mono small">${esc(d.device)}…</td><td class="r num">${d.count}</td><td>${d.players.map(link).join(', ')}${d.count > d.players.length ? ` and ${d.count - d.players.length} more` : ''}</td><td class="muted nowrap">${d.lastAt ? ago(d.lastAt) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No shared browsers.</div>'}</div>`,
    kyc: `<p class="muted small rk-note">Players marked “KYC required”: withdrawals wait until their documents are checked. Open a player and use Security → Identity to mark them verified.</p>
      <div class="card">${r.kyc.length ? `<table class="tbl"><thead><tr><th>Player</th><th>Email</th><th>Last seen</th></tr></thead><tbody>${r.kyc.map((w) => `<tr><td>${link(w)}</td><td>${esc(w.email ?? '—')}</td><td class="muted">${w.lastSeenAt ? ago(w.lastSeenAt) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nobody is waiting on KYC.</div>'}</div>`,
    status: `<p class="muted small rk-note">Accounts that can't sign in or play. Suspensions and self-exclusions with an end date reopen by themselves.</p>
      <div class="card">${r.status.length ? `<table class="tbl"><thead><tr><th>Player</th><th>Status</th><th>Reason</th><th>Reopens</th></tr></thead><tbody>${r.status.map((w) => `<tr><td>${link({ ...w, blocked: false })}</td><td><span class="pill ${w.kind === 'closed' ? 'bad' : 'warn'}">${STATUS_NAMES[w.kind]}</span></td><td class="small">${esc(w.reason)}</td><td class="muted nowrap">${w.until ? dateTime(w.until) : 'when staff reopen it'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No accounts are shut.</div>'}</div>`,
    locked: `<p class="muted small rk-note">Locked after 8 wrong passwords or 2FA codes; each lock lifts by itself after 15 minutes. Open a player to unlock them now or make a password reset link.</p>
      <div class="card">${r.locked.length ? `<table class="tbl"><thead><tr><th>Player</th><th>Email</th><th>Lifts at</th></tr></thead><tbody>${r.locked.map((w) => `<tr><td>${link(w)}</td><td>${esc(w.email ?? '—')}</td><td class="muted">${new Date(w.until).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nobody is locked out right now.</div>'}</div>`,
  };
  page(`
    <div class="page-h"><p class="muted">What needs a look: big wins, accounts sharing a browser, KYC waiting, and accounts that are shut or locked. Every name opens the player.</p></div>
    <div class="p3-tabs" role="tablist">${TABS.map(([k, l, n]) => `<button role="tab" data-rt="${k}" class="${k === tab ? 'on' : ''}">${l} <small>${n}</small></button>`).join('')}</div>
    <div>${body[tab] ?? body.review}</div>`);
  const go = (t: string, d = days, b = big) => (location.hash = `#/risk?t=${t}&d=${d}&b=${b}`);
  $$('[data-rt]').forEach((b) => b.addEventListener('click', () => go(b.dataset.rt!)));
  document.querySelector<HTMLFormElement>('[data-rk]')?.addEventListener('change', (e) => {
    const f = new FormData(e.currentTarget as HTMLFormElement);
    go('review', Number(f.get('d')), Number(f.get('b')));
  });
}

const FOOTER_DEFAULT: CFooter = {
  blurb: 'Slots, Originals and scratch cards made by Raw Studio, with rakeback on every bet and cash rewards with no wagering.',
  cols: [
    { title: 'Casino', links: [{ label: 'Casino Lobby', to: 'casino' }, { label: 'Slots', to: 'casino/slots' }, { label: 'Originals', to: 'casino/originals' }, { label: 'Scratch Cards', to: 'casino/scratch-cards' }, { label: 'New Releases', to: 'casino/new-releases' }] },
    { title: 'Promotions', links: [{ label: 'All Promotions', to: 'promotions' }, { label: 'VIP Club', to: 'vip-club' }, { label: 'Booster Packs', to: 'booster-packs' }, { label: 'Tournaments', to: 'promotions/tournaments' }, { label: 'Refer a Friend', to: 'refer-a-friend' }] },
    { title: 'Support', links: [{ label: 'Live Support', to: 'support' }, { label: 'Provably Fair', to: 'guides/provably-fair' }, { label: 'Responsible Gambling', to: 'guides/responsible-gambling' }, { label: 'Help & Guides', to: 'guides' }] },
    { title: 'About', links: [{ label: 'How VIP Works', to: 'guides/vip-club' }, { label: 'What is RTP?', to: 'guides/what-is-rtp' }, { label: 'Terms of Service', to: 'guides/terms' }, { label: 'Privacy Policy', to: 'guides/privacy' }] },
  ],
  note: 'Play responsibly. Every round can be checked from its seeds.',
};
/** every picture we have, for pickers: each game's art (from the media index) and the promotion banners */
async function mediaLibrary() {
  const idx = await fetch('../media/index.json').then((r) => r.json()).catch(() => ({ games: {} })) as { games: Record<string, { path: string; label: string; w: number; h: number }[]> };
  const BANNERS = ['welcome', 'vip-match', 'rewards', 'missions', 'packs', 'race', 'tournaments'].map((b) => ({ path: `art/banners/${b}.jpg`, label: `Banner · ${b.replace('-', ' ')}`, w: 1600, h: 900, group: 'Promotion banners' }));
  const gamesArt = Object.entries(idx.games ?? {}).flatMap(([gid, list]) => list.map((m) => ({ ...m, label: `${gameName(gid)} · ${m.label}`, group: gameName(gid) })));
  return [...BANNERS, ...gamesArt];
}
/** pick a picture from the library (or paste an https address); resolves with its path */
async function pickImage(current: string, wideOnly = true): Promise<string | null> {
  const lib = (await mediaLibrary()).filter((m) => !wideOnly || m.w / m.h >= 1.3);
  return new Promise((resolve) => {
    let done = false;
    const { panel, close } = modal(`<span class="kicker">Media library</span><h3>Choose a picture</h3>
      <p class="muted small">Every game's art and the promotion banners. New art appears here as games are added. Or use a picture hosted elsewhere (https).</p>
      <div class="ml-grid">${lib.map((m) => `<button type="button" class="ml-item${m.path === current ? ' on' : ''}" data-pick="${esc(m.path)}" title="${esc(m.label)}"><img src="../${esc(m.path)}" alt="" loading="lazy"><span>${esc(m.label)}</span></button>`).join('')}</div>
      <div class="ml-url"><input placeholder="https://… (a picture hosted elsewhere)" data-mlurl value="${/^https:/.test(current) ? esc(current) : ''}"><button type="button" class="btn ghost sm" data-mluse>Use address</button></div>`, { wide: true });
    const finish = (v: string | null) => {
      done = true;
      close();
      resolve(v);
    };
    panel.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => b.addEventListener('click', () => finish(b.dataset.pick!)));
    panel.querySelector('[data-mluse]')!.addEventListener('click', () => {
      const v = panel.querySelector<HTMLInputElement>('[data-mlurl]')!.value.trim();
      if (!/^https:\/\/\S+$/.test(v)) return toast('Enter an address starting with https://', 'err');
      finish(v);
    });
    new MutationObserver((_, o) => {
      if (panel.isConnected) return;
      o.disconnect();
      if (!done) resolve(null);
    }).observe(document.body, { childList: true, subtree: true });
  });
}
/** Content → Home hero, edited as it looks: the words in place, the picture from the media library */
async function heroPage() {
  title('Home page');
  const ct = await call<LobbyContent>('content');
  const DEF: CHero = { kicker: '', title: 'Every wager\nmatters.', text: 'Our own Originals, rakeback on every bet and a {race} race every day. Play free, or sign up and play for real.', cta: 'Register', image: '' };
  const h: CHero = { ...DEF, ...(ct.hero ?? {}) };
  const w = can('marketing:write');
  const ro = w ? '' : 'readonly';
  const src = (p: string) => (p ? (/^https:/.test(p) ? p : `../${p.replace(/^\//, '')}`) : '../art/thunder-wheel/promo.jpg');
  page(`
    <div class="page-h"><p class="muted">The first thing visitors see on Home, before they sign in. Click the words to change them, and the picture to choose another from the media library. Press Enter in the headline for a new line. <b>{race}</b> in the text shows the Daily Race pool.</p>
      ${w ? `<div class="row-btns"><span class="muted small" data-hstate>Saved</span><button class="btn ghost sm" data-hreset>Back to the default</button><button class="btn gold sm" data-hsave disabled>Save hero</button></div>` : ''}</div>
    <div class="he-site">
      <button type="button" class="he-art" data-hpick ${w ? '' : 'disabled'}><img src="${esc(src(h.image))}" alt="" data-himg><span>${w ? 'Change picture' : ''}</span></button>
      <i class="he-fade" aria-hidden="true"></i>
      <div class="he-c">
        <input class="fe-txt he-k" data-hf="kicker" value="${esc(h.kicker)}" placeholder="RAW CASINO" maxlength="40" ${ro} aria-label="Small line">
        <textarea class="fe-txt he-h" data-hf="title" rows="2" maxlength="80" ${ro} aria-label="Headline">${esc(h.title)}</textarea>
        <textarea class="fe-txt he-p" data-hf="text" rows="3" maxlength="240" ${ro} aria-label="Text">${esc(h.text)}</textarea>
        <input class="fe-txt he-cta" data-hf="cta" value="${esc(h.cta)}" maxlength="24" ${ro} aria-label="Button">
      </div>
    </div>`);
  const mark = () => {
    $('[data-hsave]')?.removeAttribute('disabled');
    const st = document.querySelector('[data-hstate]');
    if (st) st.textContent = 'Unsaved changes';
  };
  $$<HTMLInputElement>('[data-hf]').forEach((el) => el.addEventListener('input', () => ((h[el.dataset.hf as keyof CHero] = el.value), mark())));
  $('[data-hpick]').addEventListener('click', async () => {
    const v = await pickImage(h.image);
    if (v === null) return;
    h.image = v;
    $<HTMLImageElement>('[data-himg]').src = src(v);
    mark();
  });
  $('[data-hsave]')?.addEventListener('click', async () => {
    try {
      await call('updateContent', { patch: { hero: h } });
      $('[data-hsave]')?.setAttribute('disabled', '');
      document.querySelector('[data-hstate]')!.textContent = 'Saved: it’s live';
      toast('Hero saved: it’s live', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-hreset]')?.addEventListener('click', async () => {
    if (!(await confirmDialog('Go back to the default hero?', 'Reset'))) return;
    await call('updateContent', { patch: { hero: null } });
    toast('Hero reset', 'ok');
    void heroPage();
  });
  // ------------------------------------------------------------------ everything under the hero, in order
  const BLOCKS: Record<string, [string, string]> = {
    categories: ['Casino and Promotions buttons', 'The two big buttons into the Casino and Promotions, with how many are playing'],
    continue: ['Continue playing', 'The games this player played last; only for signed-in players who have played'],
    themes: ['Themes', 'Games grouped by theme, each opening its own page'],
    vip: ['VIP Club', 'The VIP tiers and the player’s progress'],
    rewards: ['Rewards we give you', 'Rakeback, Daily Race, tournaments and more, each opening its page'],
    sportsEvents: ['Trending Events', 'The sports games people are watching: each side’s chance, the chart and the prices'],
    sportsParlays: ['Popular Parlays', 'Ready-made sports parlays, added to the betslip in one tap'],
  };
  const DEF_SECS: HomeSec[] = [
    { kind: 'block', id: 'categories', on: true }, { kind: 'block', id: 'continue', on: true },
    { kind: 'row', row: { id: 'home-trending', on: true, title: 'Trending Games', icon: 'spark', source: 'trending' } },
    { kind: 'block', id: 'sportsEvents', on: true },
    { kind: 'row', row: { id: 'home-originals', on: true, title: 'Raw Originals', icon: 'originals', source: 'originals' } },
    { kind: 'block', id: 'sportsParlays', on: true },
    { kind: 'block', id: 'themes', on: true }, { kind: 'block', id: 'vip', on: true }, { kind: 'block', id: 'rewards', on: true },
  ];
  const secs: HomeSec[] = JSON.parse(JSON.stringify(withSportsBlocks((ct.homeSections ?? DEF_SECS) as never)));
  if (!games.length) games = await call<GameEntry[]>('games');
  const liveG = games.filter((g) => g.status === 'live');
  const SRC = ROW_SRC.filter(([v]) => v !== 'packs');
  /** the games a Home carousel shows, in order (as the lobby picks them) */
  const shownOf = (r: CRow) => {
    const list = r.source === 'manual' ? (r.games ?? []).map((id) => games.find((g) => g.id === id)).filter((g): g is GameEntry => !!g) : r.source === 'originals' ? [...liveG.filter((g) => g.tags.includes('originals')), ...liveG.filter((g) => !g.tags.includes('originals') && !g.tags.includes('scratch')), ...liveG.filter((g) => g.tags.includes('scratch'))] : r.source === 'scratch' ? liveG.filter((g) => g.tags.includes('scratch')) : r.source === 'slots' ? liveG.filter((g) => !g.tags.includes('originals') && !g.tags.includes('scratch')) : liveG;
    return list.slice(0, (r.style ?? (r.source === 'top10' ? 'top10' : 'standard')) === 'top10' ? 10 : 20);
  };
  /** its games as tiles: drag to reorder (an automatic one then becomes hand-picked), × to take one out */
  const thumbs = (r: CRow, i: number) => {
    const top = (r.style ?? (r.source === 'top10' ? 'top10' : 'standard')) === 'top10';
    const manual = r.source === 'manual' && w;
    return `<div class="cv-strip hs-strip" data-strip="${i}">${shownOf(r).map((g, k) => `<div class="cv-t${w ? ' cv-drag' : ''}" ${w ? `data-g="${k}" draggable="true"` : ''}>${top ? `<b class="cv-rank">${k + 1}</b>` : ''}<span class="cv-art" title="${esc(g.name)}"><img src="../art/${esc(g.id)}/thumb.jpg" alt="${esc(g.name)}" draggable="false">${manual ? `<button type="button" class="cv-x" data-hs-gdel="${i}:${k}" aria-label="Take ${esc(g.name)} out">×</button>` : ''}</span></div>`).join('')}</div>`;
  };
  const secHtml = () =>
    secs.map((x, i) => `<div class="hs ${x.kind === 'block' ? (x.on ? '' : 'off') : x.row.on ? '' : 'off'}" data-hs="${i}" ${w ? 'draggable="true"' : ''}>
      <span class="ct-grip" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></span>
      ${x.kind === 'block'
        ? `<div class="hs-t"><b>${esc(BLOCKS[x.id]?.[0] ?? x.id)}</b><span class="muted small">${esc(BLOCKS[x.id]?.[1] ?? '')}</span></div>`
        : `<div class="hs-t"><input class="hs-title" data-hs-title="${i}" value="${esc(x.row.title)}" maxlength="40" ${ro}><span class="hs-meta"><select data-hs-src="${i}" ${w ? '' : 'disabled'}>${SRC.map(([v, l]) => `<option value="${v}" ${v === x.row.source ? 'selected' : ''}>${l}</option>`).join('')}</select><select data-hs-style="${i}" ${w ? '' : 'disabled'}>${ROW_STYLES.map(([v, l]) => `<option value="${v}" ${(x.row.style ?? (x.row.source === 'top10' ? 'top10' : 'standard')) === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button type="button" class="cv-ipick hs-ipick" data-hs-icon="${i}" title="Carousel icon" ${w ? '' : 'disabled'}>${iconSvg(x.row.icon, 'cv-ipick-ic', '../')}<span>${esc(rowIconLabel(x.row.icon))}</span></button>${x.row.source === 'manual' && w ? `<button type="button" class="btn ghost sm" data-hs-pick="${i}">+ Add games</button>` : ''}</span>
            ${thumbs(x.row, i)}${x.row.source === 'manual' && !(x.row.games ?? []).length ? '<span class="muted small">Add games with “+ Add games”</span>' : w ? '<span class="muted small hs-hint">Drag games to change their order.</span>' : ''}</div>`}
      <div class="hs-acts"><label class="tgl"><input type="checkbox" data-hs-on="${i}" ${(x.kind === 'block' ? x.on : x.row.on) ? 'checked' : ''} ${w ? '' : 'disabled'}><span>${(x.kind === 'block' ? x.on : x.row.on) ? 'Shown' : 'Hidden'}</span></label>${w ? `<button class="btn ghost xs" data-hs-up="${i}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn ghost xs" data-hs-down="${i}" ${i < secs.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button>${x.kind === 'row' ? `<button class="btn ghost xs" data-hs-del="${i}">Remove</button>` : ''}` : ''}</div>
    </div>`).join('');
  $('[data-page]').insertAdjacentHTML('beforeend', `<div class="card hs-card"><div class="card-h"><h2>Under the hero, top to bottom</h2>${w ? '<span class="row-btns"><span class="muted small" data-hs-state>Saved</span><button class="btn ghost sm" data-hs-addrow>+ Carousel</button><button class="btn gold sm" data-hs-save disabled>Save order</button></span>' : ''}</div>
    <p class="muted small">Drag sections or use the arrows to change the order. Carousels work like the Casino page ones: pick where the games come from and the style. Signed-in players also see their own summary at the very top.</p>
    <div class="hs-list" data-hs-list>${secHtml()}</div></div>`);
  const box = $('[data-hs-list]');
  const redraw = () => {
    box.innerHTML = secHtml();
    $('[data-hs-save]')?.removeAttribute('disabled');
    const st = document.querySelector('[data-hs-state]');
    if (st) st.textContent = 'Unsaved changes';
  };
  const mv = (from: number, to: number) => {
    const [x] = secs.splice(from, 1);
    secs.splice(to, 0, x!);
    redraw();
  };
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const n = (a: string) => Number(t.closest<HTMLElement>(`[${a}]`)?.getAttribute(a));
    if (t.closest('[data-hs-up]')) mv(n('data-hs-up'), n('data-hs-up') - 1);
    else if (t.closest('[data-hs-down]')) mv(n('data-hs-down'), n('data-hs-down') + 1);
    else if (t.closest('[data-hs-del]')) (secs.splice(n('data-hs-del'), 1), redraw());
    else if (t.closest('[data-hs-icon]')) {
      const x = secs[n('data-hs-icon')];
      if (x?.kind === 'row') pickRowIcon(x.row.icon, (ic) => ((x.row.icon = ic), redraw()));
    } else if (t.closest('[data-hs-pick]')) {
      const x = secs[n('data-hs-pick')];
      if (x?.kind === 'row') pickGames(liveG, x.row.games ?? [], (ids) => ((x.row.games = [...(x.row.games ?? []), ...ids]), redraw()));
    } else if (t.closest('[data-hs-gdel]')) {
      const [si, gk] = (t.closest<HTMLElement>('[data-hs-gdel]')!.dataset.hsGdel ?? '').split(':').map(Number);
      const x = secs[si!];
      if (x?.kind === 'row') { const id = shownOf(x.row)[gk!]?.id; x.row.games = (x.row.games ?? []).filter((g) => g !== id); redraw(); }
    }
  });
  box.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    const i = Number(t.dataset.hsOn ?? t.dataset.hsSrc ?? t.dataset.hsStyle ?? t.dataset.hsAdd);
    const x = secs[i];
    if (!x) return;
    if (t.dataset.hsOn !== undefined) x.kind === 'block' ? (x.on = t.checked) : (x.row.on = t.checked);
    else if (x.kind === 'row' && t.dataset.hsSrc !== undefined) (x.row.source = t.value), t.value === 'manual' && !x.row.games && (x.row.games = []);
    else if (x.kind === 'row' && t.dataset.hsStyle !== undefined) x.row.style = t.value;
    else if (x.kind === 'row' && t.dataset.hsAdd !== undefined && t.value) x.row.games = [...(x.row.games ?? []), t.value];
    redraw();
  });
  box.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const x = secs[Number(t.dataset.hsTitle)];
    if (x?.kind === 'row') {
      x.row.title = t.value;
      $('[data-hs-save]')?.removeAttribute('disabled');
    }
  });
  // games within a carousel, in a new order (an automatic one becomes hand-picked, starting from what it shows now)
  sortableTiles(box, (strip, order) => {
    const x = secs[Number(strip.dataset.strip)];
    if (!order || x?.kind !== 'row') return redraw();
    const shown = shownOf(x.row).map((g) => g.id);
    const ids = order.map((n) => shown[n]).filter((v): v is string => !!v);
    if (x.row.source !== 'manual') {
      x.row.source = 'manual';
      toast('This carousel now keeps your order. Add or remove games on it by hand.', 'info');
      x.row.games = ids;
    } else x.row.games = [...ids, ...(x.row.games ?? []).filter((id) => !ids.includes(id))];
    setTimeout(redraw, 170);
  });
  let drag = -1;
  box.addEventListener('dragstart', (e) => (drag = Number((e.target as HTMLElement).closest<HTMLElement>('[data-hs]')?.dataset.hs ?? -1)));
  box.addEventListener('dragover', (e) => {
    if (drag < 0) return;
    e.preventDefault();
  });
  box.addEventListener('drop', (e) => {
    const to = Number((e.target as HTMLElement).closest<HTMLElement>('[data-hs]')?.dataset.hs ?? -1);
    if (drag >= 0 && to >= 0 && to !== drag) mv(drag, to);
    drag = -1;
  });
  document.querySelector('[data-hs-addrow]')?.addEventListener('click', () => {
    secs.push({ kind: 'row', row: { id: `home-${Math.random().toString(36).slice(2, 8)}`, on: true, title: 'New carousel', icon: 'spark', source: 'new', style: 'standard' } });
    redraw();
  });
  document.querySelector('[data-hs-save]')?.addEventListener('click', async () => {
    try {
      await call('updateContent', { patch: { homeSections: secs.map((x) => (x.kind === 'row' && x.row.source !== 'manual' ? { kind: 'row', row: (({ games: _g, ...rest }) => rest)(x.row) } : x)) } });
      $('[data-hs-save]')?.setAttribute('disabled', '');
      document.querySelector('[data-hs-state]')!.textContent = 'Saved: it’s live';
      toast('Home saved: it’s live', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

/**
 * Content → Footer, edited as it looks on the site: click any words to change them, click a link to pick where it goes
 * (a page from a list, Live Support or another website), drag links to reorder or move them between columns.
 */
async function footerPage() {
  title('Footer');
  const [ct, seo] = await Promise.all([call<LobbyContent>('content'), call<Seo>('seo').catch(() => null)]);
  const f: CFooter = JSON.parse(JSON.stringify(ct.footer ?? FOOTER_DEFAULT));
  const w = can('marketing:write');
  const ro = w ? '' : 'readonly';
  const guides = (seo?.guides ?? []).map((g) => ({ path: `guides/${g.slug}`, label: g.title.replace('{brand}', 'Raw Casino') }));
  // every place a link can go, in words
  const DEST: { group: string; items: { to: string; label: string }[] }[] = [
    { group: 'Pages', items: ROUTES.filter((r) => r.path && !PRIVATE_VIEWS.has(r.view)).map((r) => ({ to: r.path, label: r.label })) },
    { group: 'Help & guides', items: guides.map((g) => ({ to: g.path, label: g.label })) },
    { group: 'Other', items: [{ to: 'support', label: 'Live Support (opens the chat)' }] },
  ];
  const destLabel = (to: string) => (/^https:\/\//.test(to) ? to.replace(/^https:\/\//, '') : DEST.flatMap((d) => d.items).find((d) => d.to === to)?.label ?? to);
  let dirty = false;
  const mark = () => {
    dirty = true;
    $('[data-fsave]')?.removeAttribute('disabled');
    $('[data-fstate]')!.textContent = 'Unsaved changes';
  };
  const draw = () => {
    $('[data-fcols]').innerHTML = f.cols.map((c, ci) => `<div class="fe-col" data-ci="${ci}">
        <div class="fe-colh"><input class="fe-txt fe-h4" data-ct="${ci}" value="${esc(c.title)}" maxlength="30" aria-label="Column heading" ${ro}>${w ? `<button type="button" class="fe-del" data-cdel="${ci}" title="Remove this column" aria-label="Remove column">×</button>` : ''}</div>
        ${c.links.map((l, li) => `<div class="fe-link" data-li="${li}" ${w ? 'draggable="true"' : ''}><button type="button" class="fe-a" data-edit="${li}" title="Goes to: ${esc(destLabel(l.to))}">${esc(l.label)}</button>${w ? `<button type="button" class="fe-del" data-ldel="${li}" aria-label="Remove ${esc(l.label)}">×</button>` : ''}</div>`).join('')}
        ${w && c.links.length < 8 ? `<button type="button" class="fe-add" data-ladd>+ Add link</button>` : ''}
      </div>`).join('') + (w && f.cols.length < 5 ? '<button type="button" class="fe-addcol" data-cadd>+ Add column</button>' : '');
  };
  page(`
    <div class="page-h"><p class="muted">This is the footer as players see it at the bottom of every page. Click any words to change them. Click a link to choose where it goes. Drag links to reorder them.</p>
      ${w ? `<div class="row-btns"><span class="muted small" data-fstate>Saved</span><button class="btn ghost sm" data-freset>Reset to default</button><button class="btn gold sm" data-fsave disabled>Save footer</button></div>` : ''}</div>
    <div class="fe-site">
      <div class="fe-top">
        <div class="fe-brand"><img src="../brand/raw-casino-logo.png" alt="" data-hide-broken><textarea class="fe-txt fe-blurb" data-fblurb rows="3" maxlength="220" aria-label="About line" ${ro}>${esc(f.blurb)}</textarea></div>
        <nav class="fe-cols" data-fcols></nav>
      </div>
      <div class="fe-bar"><span class="fe-age">18+</span><input class="fe-txt fe-note" data-fnote value="${esc(f.note)}" maxlength="160" aria-label="Small print" ${ro}><span class="fe-copy">© ${new Date().getFullYear()} Raw Casino</span></div>
    </div>`);
  draw();
  const box = $('[data-fcols]');
  $('[data-fblurb]').addEventListener('input', (e) => ((f.blurb = (e.target as HTMLTextAreaElement).value), mark()));
  $('[data-fnote]').addEventListener('input', (e) => ((f.note = (e.target as HTMLInputElement).value), mark()));
  box.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.ct === undefined) return;
    f.cols[Number(t.dataset.ct)]!.title = t.value;
    mark();
  });
  /** the small pop-up for one link: its words and where it goes */
  const editLink = (ci: number, li: number, isNew = false) => {
    const l = f.cols[ci]!.links[li]!;
    const ext = /^https:\/\//.test(l.to);
    const { panel, close } = modal(`<span class="kicker">${isNew ? 'New link' : 'Link'}</span><h3>${isNew ? 'Add a link' : 'Edit link'}</h3>
      <form class="form fe-form" data-lf>
        <label>Text<input name="label" value="${esc(l.label)}" maxlength="40" required ${ro}></label>
        <label>Goes to<select name="dest" ${w ? '' : 'disabled'}>${DEST.map((d) => `<optgroup label="${esc(d.group)}">${d.items.map((it) => `<option value="${esc(it.to)}" ${!ext && it.to === l.to ? 'selected' : ''}>${esc(it.label)}</option>`).join('')}</optgroup>`).join('')}<option value="__web" ${ext ? 'selected' : ''}>Another website…</option></select></label>
        <label class="fe-web" ${ext ? '' : 'hidden'}>Website address<input name="url" value="${ext ? esc(l.to) : ''}" placeholder="https://" ${ro}></label>
        ${w ? `<div class="row-btns"><button type="button" class="btn ghost sm" data-lx>Cancel</button><button class="btn gold sm">${isNew ? 'Add link' : 'Done'}</button></div>` : ''}
      </form>`);
    const form = panel.querySelector<HTMLFormElement>('[data-lf]')!;
    const web = panel.querySelector<HTMLElement>('.fe-web')!;
    form.dest.addEventListener('change', () => (web.hidden = form.dest.value !== '__web'));
    let done = false;
    panel.querySelector('[data-lx]')?.addEventListener('click', () => {
      if (isNew) f.cols[ci]!.links.splice(li, 1), draw();
      done = true;
      close();
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const to = form.dest.value === '__web' ? String(form.url.value).trim() : form.dest.value;
      if (form.dest.value === '__web' && !/^https:\/\/[^\s]+\.[^\s]+/.test(to)) return toast('Enter a full website address starting with https://', 'err');
      Object.assign(l, { label: String(form.label.value).trim() || l.label, to });
      done = true;
      close();
      draw();
      mark();
    });
    // closed any other way while adding: the empty link goes
    new MutationObserver((_, o) => {
      if (panel.isConnected) return;
      o.disconnect();
      if (isNew && !done) (f.cols[ci]!.links.splice(li, 1), draw());
    }).observe(document.body, { childList: true, subtree: true });
  };
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const ci = Number(t.closest<HTMLElement>('[data-ci]')?.dataset.ci);
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) return editLink(ci, Number(ed.dataset.edit));
    if (!w) return;
    if (t.closest('[data-cadd]')) f.cols.push({ title: 'New column', links: [] });
    else if (t.closest('[data-cdel]')) f.cols.splice(ci, 1);
    else if (t.closest('[data-ladd]')) {
      f.cols[ci]!.links.push({ label: '', to: 'casino' });
      draw();
      return editLink(ci, f.cols[ci]!.links.length - 1, true);
    } else if (t.closest('[data-ldel]')) f.cols[ci]!.links.splice(Number(t.closest<HTMLElement>('[data-ldel]')!.dataset.ldel), 1);
    else return;
    draw();
    mark();
  });
  let drag: { ci: number; li: number } | null = null;
  box.addEventListener('dragstart', (e) => {
    const l = (e.target as HTMLElement).closest<HTMLElement>('[data-li]');
    if (!l) return;
    drag = { ci: Number(l.closest<HTMLElement>('[data-ci]')!.dataset.ci), li: Number(l.dataset.li) };
    l.classList.add('dragging');
    (e as DragEvent).dataTransfer?.setData('text/plain', 'x');
  });
  box.addEventListener('dragover', (e) => {
    if (!drag) return;
    const col = (e.target as HTMLElement).closest<HTMLElement>('[data-ci]');
    if (!col) return;
    e.preventDefault();
    box.querySelectorAll('.drop-before').forEach((x) => x.classList.remove('drop-before'));
    (e.target as HTMLElement).closest('[data-li]')?.classList.add('drop-before');
  });
  box.addEventListener('drop', (e) => {
    if (!drag) return;
    e.preventDefault();
    const col = (e.target as HTMLElement).closest<HTMLElement>('[data-ci]');
    if (!col) return;
    const to = Number(col.dataset.ci);
    const at = (e.target as HTMLElement).closest<HTMLElement>('[data-li]');
    const [link] = f.cols[drag.ci]!.links.splice(drag.li, 1);
    let idx = at ? Number(at.dataset.li) : f.cols[to]!.links.length;
    if (drag.ci === to && at && drag.li < idx) idx--;
    f.cols[to]!.links.splice(idx, 0, link!);
    drag = null;
    draw();
    mark();
  });
  box.addEventListener('dragend', () => (drag = null));
  $('[data-freset]')?.addEventListener('click', async () => {
    if (!(await confirmDialog('Go back to the default footer? Your columns and links here are replaced.', 'Reset'))) return;
    await call('updateContent', { patch: { footer: null } });
    toast('Footer reset', 'ok');
    void footerPage();
  });
  $('[data-fsave]')?.addEventListener('click', async () => {
    try {
      await call('updateContent', { patch: { footer: f } });
      dirty = false;
      $('[data-fsave]')?.setAttribute('disabled', '');
      $('[data-fstate]')!.textContent = 'Saved: it’s live';
      toast('Footer saved: it’s live', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  void dirty;
}

let healthHours = 24;
/** System → Site health: hour by hour, so peaks and dips show; the server's speed and errors next to it */
async function healthPage() {
  title('Site health');
  type Row = { hour: number; players: number; bets: number; stakeUsd: number; ggrUsd: number; logins: number; signups: number; deposits: number; depositUsd: number; games: number };
  type Srv = { startedAt: number; uptimeSec: number; memoryMb: number; rows: { hour: number; requests: number; errors: number; p50: number | null; p95: number | null }[]; errorsBy?: { route: string; status: number; n: number; last: number }[] };
  const h = await call<{ hours: number; onlineNow: number | null; rows: Row[]; server: Srv | null; store: string }>('siteHealth', { hours: healthHours });
  const lab = (t: number) => {
    const d = new Date(t);
    return h.hours > 48 ? `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${String(d.getHours()).padStart(2, '0')}h` : `${String(d.getHours()).padStart(2, '0')}:00`;
  };
  const labels = h.rows.map((r) => lab(r.hour));
  const peak = h.rows.reduce((a, r) => (r.players > a.players ? r : a), h.rows[0]!);
  const last = h.rows.at(-1)!;
  const sum = (k: keyof Row) => h.rows.reduce((a, r) => a + (r[k] as number), 0);
  const srv = h.server;
  const srvErr = srv ? srv.rows.reduce((a, r) => a + r.errors, 0) : 0;
  const srvReq = srv ? srv.rows.reduce((a, r) => a + r.requests, 0) : 0;
  const p95now = srv ? [...srv.rows].reverse().find((r) => r.p95 != null)?.p95 ?? null : null;
  const up = (sec: number) => (sec > 86400 ? `${Math.floor(sec / 86400)}d ${Math.floor((sec % 86400) / 3600)}h` : sec > 3600 ? `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m` : `${Math.floor(sec / 60)}m`);
  const card = (t: string, key: string, legend = '') => `<div class="card"><div class="card-h"><h2>${t}</h2>${legend}</div><div class="chart" data-hc="${key}"></div></div>`;
  const lg = (items: [string, string][]) => `<span class="legend">${items.map(([n, c]) => `<i style="background:${c}"></i>${n}`).join('')}</span>`;
  page(`
    <div class="page-h"><p class="muted">Hour by hour, so you can see the peaks. Real-money play only. Times are your local time.</p>
      <div class="seg">${[24, 48, 168].map((n) => `<button data-hh="${n}" class="${n === healthHours ? 'on' : ''}">${n === 168 ? '7 days' : `${n} hours`}</button>`).join('')}</div></div>
    <section class="kpis four">
      <div class="kpi"><span>Online now</span><b>${h.onlineNow == null ? '—' : num(h.onlineNow)}</b><span class="delta muted">${num(last.players)} played this hour</span></div>
      <div class="kpi"><span>Busiest hour</span><b>${peak && peak.players ? lab(peak.hour) : '—'}</b><span class="delta muted">${peak ? `${num(peak.players)} players · ${num(peak.bets)} bets` : ''}</span></div>
      <div class="kpi"><span>Bets</span><b>${num(sum('bets'))}</b><span class="delta muted">${usd(Math.round(sum('stakeUsd') * M), true)} wagered</span></div>
      <div class="kpi"><span>Server</span><b class="${srv && srvErr ? 'neg' : ''}">${srv ? (srvReq ? pct(1 - srvErr / srvReq) : '100%') : '—'}</b><span class="delta muted">${srv ? `ok responses · up ${up(srv.uptimeSec)}${p95now != null ? ` · ${p95now} ms p95` : ''}` : 'shows when the casino server runs'}</span></div>
    </section>
    <section class="cols2">
      ${card('Players', 'pl', lg([['Players who bet or signed in', SERIES[0]!]]))}
      ${card('Bets', 'bt', lg([['Bets', SERIES[2]!]]))}
      ${card('Sign-ins and sign-ups', 'ls', lg([['Sign-ins', SERIES[1]!], ['Sign-ups', SERIES[3]!]]))}
      ${card('Deposits', 'dep', lg([['Deposited', SERIES[1]!]]))}
      ${card('Casino win (GGR)', 'ggr', lg([['GGR', SERIES[0]!]]))}
      ${card('Wagered', 'stk', lg([['Wagered', SERIES[2]!]]))}
    </section>
    ${srv ? `<section class="cols2">${card('Server requests and errors', 'req', lg([['Requests', SERIES[2]!], ['Errors', SERIES[4]!]]))}${card('Response time', 'lat', lg([['Typical (p50)', SERIES[1]!], ['Slowest 5% (p95)', SERIES[3]!]]))}</section>
      ${srv.errorsBy?.length ? `<div class="card"><div class="card-h"><h2>What failed</h2><span class="muted small">Server errors by kind of request, in this window</span></div><table class="tbl"><thead><tr><th>Request</th><th>Status</th><th class="r">Times</th><th class="r">Last</th></tr></thead><tbody>${srv.errorsBy.map((x) => `<tr><td class="mono">${esc(x.route)}</td><td>${x.status === 500 ? '500 server error' : x.status === 502 ? '502 bad gateway' : x.status === 503 ? '503 unavailable' : x.status === 504 ? '504 timed out' : x.status}</td><td class="r num">${num(x.n)}</td><td class="r muted">${ago(x.last)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <p class="muted small">Server: up ${up(srv.uptimeSec)} (since ${dateTime(srv.startedAt)}), ${num(srv.memoryMb)} MB memory, ${esc(h.store)} database. Traffic numbers restart with the server. Errors go to Sentry once it's connected.</p>`
      : `<div class="card"><div class="empty small">Server speed, errors and uptime appear here once the casino server is running (Render). This preview runs in your browser.</div></div>`}`);
  const draw = (key: string, series: { name: string; values: (number | null)[]; color: string }[], fmt: (v: number) => string) => {
    const host = document.querySelector<HTMLElement>(`[data-hc="${key}"]`);
    if (host) lineChart(host, labels, series, { fmt, name: key });
  };
  draw('pl', [{ name: 'Players', values: h.rows.map((r) => r.players), color: SERIES[0]! }], (v) => num(v));
  draw('bt', [{ name: 'Bets', values: h.rows.map((r) => r.bets), color: SERIES[2]! }], (v) => num(v));
  draw('stk', [{ name: 'Wagered', values: h.rows.map((r) => r.stakeUsd * M), color: SERIES[2]! }], (v) => usd(v, true));
  draw('ls', [{ name: 'Sign-ins', values: h.rows.map((r) => r.logins), color: SERIES[1]! }, { name: 'Sign-ups', values: h.rows.map((r) => r.signups), color: SERIES[3]! }], (v) => num(v));
  draw('dep', [{ name: 'Deposited', values: h.rows.map((r) => r.depositUsd * M), color: SERIES[1]! }], (v) => usd(v, true));
  draw('ggr', [{ name: 'GGR', values: h.rows.map((r) => r.ggrUsd * M), color: SERIES[0]! }], (v) => usd(v, true));
  if (srv) {
    draw('req', [{ name: 'Requests', values: srv.rows.map((r) => r.requests), color: SERIES[2]! }, { name: 'Errors', values: srv.rows.map((r) => r.errors), color: SERIES[4]! }], (v) => num(v));
    draw('lat', [{ name: 'p50', values: srv.rows.map((r) => r.p50), color: SERIES[1]! }, { name: 'p95', values: srv.rows.map((r) => r.p95), color: SERIES[3]! }], (v) => `${Math.round(v)} ms`);
  }
  $$('[data-hh]').forEach((b) =>
    b.addEventListener('click', () => {
      healthHours = Number(b.dataset.hh);
      void healthPage();
    }),
  );
}

type TourT = { key: string; name: string; kind: 'cash' | 'freeroll'; games: string[]; entryUsd: number; guaranteeUsd: number; credits: number; every: number; length: number; regOpen: number; offset: number; art: string; field: [number, number]; rebuys: number; startAt?: number; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly' | 'hours'; until?: number; announce?: boolean };
const whenLocal = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Marketing → Tournaments: the repeating schedule. Each one runs by itself on its timetable; nothing to start by hand */
async function toursPage() {
  title('Tournaments');
  if (!games.length) games = await call<GameEntry[]>('games');
  const r = await call<{ tours: TourT[] | null; defaults: TourT[] }>('tourTemplates');
  let list: TourT[] = JSON.parse(JSON.stringify(r.tours ?? r.defaults));
  const w = can('marketing:write');
  const H = 3_600_000;
  const hrs = (ms: number) => (ms % H ? `${Math.round((ms / H) * 10) / 10} h` : `${ms / H} h`);
  const live = games.filter((g) => g.status === 'live');
  const utc = (ms: number) => `${String(Math.floor(ms / H) % 24).padStart(2, '0')}:${String(Math.round((ms % H) / 60_000)).padStart(2, '0')} UTC`;
  const starts = (t: TourT) => {
    const out: string[] = [];
    for (let k = t.offset; k < 24 * H && out.length < 8; k += t.every) out.push(utc(k));
    return t.every >= 24 * H ? `${utc(t.offset)}${t.every > 24 * H ? `, every ${t.every / (24 * H)} days` : ' every day'}` : out.join(', ') + (24 * H / t.every > 8 ? '…' : '');
  };
  // a dated tournament in words: "Sat 20 Dec, 20:00 – 22:00 · every day until 31 Jan"
  const datedText = (t: TourT) => {
    const s0 = t.startAt!;
    const end = new Date(s0 + t.length).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const rep = t.repeat === 'daily' ? 'every day' : t.repeat === 'weekly' ? `every ${new Date(s0).toLocaleDateString('en-GB', { weekday: 'long' })}` : t.repeat === 'biweekly' ? `every other ${new Date(s0).toLocaleDateString('en-GB', { weekday: 'long' })}` : t.repeat === 'hours' ? `every ${t.every / H} hours` : 'once';
    const until = t.until ? ` until ${new Date(t.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : t.repeat && t.repeat !== 'none' ? ', no end date' : '';
    return `${s0 > Date.now() ? 'From' : 'Since'} ${whenLocal(s0)}–${end} · ${rep}${until}`;
  };
  const draw = () => {
    $('[data-tl]').innerHTML = list.length ? list.map((t, i) => `<div class="tr-row">
        <img src="../art/${esc(t.art)}/thumb.jpg" alt="" data-hide-broken>
        <div class="tr-t"><b>${esc(t.name)}</b> ${t.kind === 'freeroll' ? '<span class="pill ok">Free to enter</span>' : `<span class="pill">$${t.entryUsd} entry</span>`}
          <span class="muted small">${t.games.map(gameName).join(', ')} · ${hrs(t.length)} long · $${t.guaranteeUsd.toLocaleString('en-US')} guaranteed</span>
          <span class="muted small">${t.startAt !== undefined ? esc(datedText(t)) : `Starts ${esc(starts(t))}`}</span></div>
        ${w ? `<div class="row-btns"><button class="btn ghost sm" data-te="${i}">Edit</button><button class="btn ghost sm" data-td="${i}">Remove</button></div>` : ''}</div>`).join('') : '<div class="empty small">No tournaments. Add one and it starts running on its timetable.</div>';
  };
  page(`
    <div class="page-h"><p class="muted">Tournaments run by themselves: set when one starts and ends, and whether it repeats (every day, every week or every few hours) until a date you choose. Each opens for sign-up before it starts, and pays the top 10 when it ends. Banners and the lobby show only what's really on. Changes apply to the next tournaments, never to one already running.</p>
      ${w ? `<div class="row-btns"><span class="muted small" data-tstate>${r.tours ? 'Your schedule' : 'The launch schedule'}</span><button class="btn gold sm" data-tadd>Add tournament</button></div>` : ''}</div>
    <div class="card"><div class="tr-list" data-tl></div></div>`);
  draw();
  const mark = () => {
    $('[data-tsave]')?.removeAttribute('disabled');
    document.querySelector('[data-tstate]')!.textContent = 'Unsaved changes';
  };
  const edit = (i: number) => {
    const t: TourT = i >= 0 ? list[i]! : { key: `t-${Date.now().toString(36)}`, name: 'New tournament', kind: 'cash', games: [live[0]?.id ?? ''], entryUsd: 5, guaranteeUsd: 100, credits: 1000, every: 6 * H, length: 2 * H, regOpen: 2 * H, offset: 0, art: live[0]?.id ?? '', field: [0, 0], rebuys: 2 };
    // the start to show: its own date, or (for the launch timetable) its next run from now
    const nextRun = () => {
      const k = Math.ceil((Date.now() - t.offset) / t.every);
      return t.offset + k * t.every;
    };
    const st = t.startAt ?? (i >= 0 ? nextRun() : Math.ceil(Date.now() / H) * H + H);
    const rep: NonNullable<TourT['repeat']> = t.repeat ?? (i < 0 ? 'daily' : t.every === 24 * H ? 'daily' : t.every === 7 * 24 * H ? 'weekly' : t.every === 14 * 24 * H ? 'biweekly' : 'hours');
    const { panel, close } = modal(`<span class="kicker">Tournament</span><h3>${i >= 0 ? `Edit ${esc(t.name)}` : 'Add a tournament'}</h3>
      <form class="form" data-tf>
        <div class="pgrid">
          <label>Name<input name="name" value="${esc(t.name)}" maxlength="40" required></label>
          <label>Type<select name="kind"><option value="cash" ${t.kind === 'cash' ? 'selected' : ''}>Cash: players pay to enter</option><option value="freeroll" ${t.kind === 'freeroll' ? 'selected' : ''}>Freeroll: free to enter</option></select></label>
          <label>Entry ($)<input name="entryUsd" type="number" min="0.1" step="0.1" value="${t.entryUsd || 1}"></label>
          <label>Guaranteed prize pool ($)<input name="guaranteeUsd" type="number" min="0" step="5" value="${t.guaranteeUsd}"></label>
          <label>Starting credits<input name="credits" type="number" min="100" step="100" value="${t.credits}"></label>
          <label>Rebuys allowed<input name="rebuys" type="number" min="0" max="10" step="1" value="${t.rebuys}"></label>
          <label>Starts (your time)<input name="startAt" type="datetime-local" value="${localInput(st)}" required></label>
          <label>Ends<input name="endAt" type="datetime-local" value="${localInput(st + t.length)}" required></label>
          <label>Repeats<select name="repeat" data-trep>${([['none', 'Doesn’t repeat'], ['daily', 'Every day'], ['weekly', 'Every week'], ['biweekly', 'Every two weeks'], ['hours', 'Every few hours']] as const).map(([k, l]) => `<option value="${k}" ${rep === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label data-tevery ${rep === 'hours' ? '' : 'hidden'}>Every (hours)<input name="every" type="number" min="0.5" max="168" step="0.5" value="${rep === 'hours' ? t.every / H : 6}"></label>
          <label data-tuntil ${rep === 'none' ? 'hidden' : ''}>Keep repeating until (optional)<input name="until" type="date" value="${t.until ? localInput(t.until).slice(0, 10) : ''}"></label>
          <label>Sign-up opens before the start (hours)<input name="regOpen" type="number" min="0" step="0.25" value="${t.regOpen / H}"></label>
        </div>
        <p class="muted small" data-tnext></p>
        <label class="switch"><input type="checkbox" name="announce" ${(t.announce ?? (rep !== 'hours' && t.every >= 12 * H)) ? 'checked' : ''}> Tell every player before it starts <span class="muted small">(an email about 30 minutes before, and a notice on the site; best for evening or weekly events, not ones every few hours)</span></label>
        <label>Games played in it</label>
        <div class="tr-games">${live.map((g) => `<label class="tr-g"><input type="checkbox" name="games" value="${esc(g.id)}" ${t.games.includes(g.id) ? 'checked' : ''}><img src="../art/${esc(g.id)}/thumb.jpg" alt=""><span>${esc(g.name)}</span></label>`).join('')}</div>
        <p class="muted small">The first game picked fronts its card and banner. Cash pools grow past the guarantee with entries (90% of entry fees). The top 10 share the pool. Players who join get a reminder 10 minutes before either way.</p>
        <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Done</button></div>
      </form>`, { wide: true });
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    const tf = panel.querySelector<HTMLFormElement>('[data-tf]')!;
    // the next few runs, so the timetable can be checked at a glance
    const preview = () => {
      const f = new FormData(tf);
      const s0 = new Date(String(f.get('startAt'))).getTime();
      const e0 = new Date(String(f.get('endAt'))).getTime();
      const r = String(f.get('repeat'));
      panel.querySelector<HTMLElement>('[data-tevery]')!.hidden = r !== 'hours';
      panel.querySelector<HTMLElement>('[data-tuntil]')!.hidden = r === 'none';
      const box = panel.querySelector<HTMLElement>('[data-tnext]')!;
      if (!Number.isFinite(s0) || !Number.isFinite(e0) || e0 <= s0) return void (box.textContent = 'Set a start, and an end after it.');
      const gap = r === 'daily' ? 24 * H : r === 'weekly' ? 7 * 24 * H : r === 'biweekly' ? 14 * 24 * H : r === 'hours' ? Number(f.get('every')) * H : 0;
      const ud = String(f.get('until') ?? '');
      const until = ud ? new Date(`${ud}T23:59:59`).getTime() : Infinity;
      const runs: number[] = [];
      for (let t0 = s0; runs.length < 4 && t0 <= until; t0 += gap || Infinity) if (t0 + (e0 - s0) > Date.now()) runs.push(t0);
      box.textContent = runs.length ? `Next: ${runs.map(whenLocal).join(' · ')}${gap && runs.length === 4 ? ' …' : ''}` : 'No runs left: every date is in the past.';
    };
    tf.addEventListener('input', preview);
    tf.addEventListener('change', preview);
    preview();
    tf.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      const gs = f.getAll('games').map(String);
      if (!gs.length) return toast('Pick at least one game', 'err');
      const n = (k: string) => Number(f.get(k));
      const startAt = new Date(String(f.get('startAt'))).getTime();
      const endAt = new Date(String(f.get('endAt'))).getTime();
      if (!Number.isFinite(startAt) || !Number.isFinite(endAt)) return toast('Set when it starts and ends', 'err');
      if (endAt <= startAt) return toast('It has to end after it starts', 'err');
      const repeat = String(f.get('repeat')) as NonNullable<TourT['repeat']>;
      const every = repeat === 'daily' ? 24 * H : repeat === 'weekly' ? 7 * 24 * H : repeat === 'biweekly' ? 14 * 24 * H : repeat === 'hours' ? n('every') * H : 100 * 365 * 24 * H;
      if (repeat !== 'none' && endAt - startAt > every) return toast(`A run can’t last longer than the gap between runs (${every / H} hours)`, 'err');
      const untilDay = String(f.get('until') ?? '');
      const until = repeat !== 'none' && untilDay ? new Date(`${untilDay}T23:59:59`).getTime() : undefined;
      const next: TourT = { ...t, announce: f.get('announce') === 'on', name: String(f.get('name')), kind: f.get('kind') === 'freeroll' ? 'freeroll' : 'cash', entryUsd: n('entryUsd'), guaranteeUsd: n('guaranteeUsd'), credits: n('credits'), rebuys: n('rebuys'), startAt, repeat, until, every, length: endAt - startAt, regOpen: n('regOpen') * H, offset: startAt, games: gs, art: gs[0]! };
      if (until === undefined) delete next.until;
      // saved straight away (no second Save step): it's live for players as soon as this answers
      const cand = [...list];
      if (i >= 0) cand[i] = next;
      else cand.push(next);
      void persist(cand, i >= 0 ? `${next.name} saved` : `${next.name} added: players see it now`).then((ok) => ok && close());
    });
  };
  /** save the whole schedule; true when the server took it */
  const persist = async (cand: TourT[], msg: string) => {
    try {
      list = await call<TourT[]>('saveTours', { tours: cand });
      const st = document.querySelector('[data-tstate]');
      if (st) st.textContent = 'Your schedule';
      toast(msg, 'ok');
      draw();
      return true;
    } catch (er) {
      toast(errMsg(er), 'err');
      return false;
    }
  };
  $('[data-tl]').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const ed = t.closest<HTMLElement>('[data-te]');
    if (ed) return edit(Number(ed.dataset.te));
    const del = t.closest<HTMLElement>('[data-td]');
    if (del) {
      const x = list[Number(del.dataset.td)];
      void (async () => {
        if (!x || !(await confirmDialog(`Delete ${x.name}? Its upcoming runs are cancelled.`, 'Delete'))) return;
        await persist(list.filter((_, k) => k !== Number(del.dataset.td)), `${x.name} deleted`);
      })();
    }
  });
  document.querySelector('[data-tadd]')?.addEventListener('click', () => edit(-1));
  document.querySelector('[data-tsave]')?.addEventListener('click', async () => {
    try {
      list = await call<TourT[]>('saveTours', { tours: list });
      document.querySelector('[data-tsave]')?.setAttribute('disabled', '');
      document.querySelector('[data-tstate]')!.textContent = 'Saved: next tournaments use it';
      toast('Schedule saved', 'ok');
      draw();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

type AlertRow = { id: string; rule: string; level: 'critical' | 'warning' | 'info'; area: string; title: string; detail: string; link: string; at: number; firstAt: number; count: number };
type Channel = { id: string; kind: 'slack' | 'mattermost' | 'email'; name: string; target: string; on: boolean; levels: string[]; areas?: string[]; summary?: boolean };
let alertArea = '';
let alertOff = 0;
const RULE_NAMES: Record<string, string> = { bigwin: 'big wins', rgloss: 'big daily losses', bigdep: 'large deposits', rgdep: 'fast repeat deposits', struct: 'deposits just under a limit', aml: 'withdrawals with little play', staffnew: 'new staff sign-ins', ipblock: 'blocked networks' };
/** Home → Alerts: open alerts a page at a time, most serious first; where they're sent; the morning summary */
async function alertsPage() {
  title('Alerts');
  const PAGE = 30;
  const [r, sum, chans] = await Promise.all([
    call<{ rules: Record<string, number>; alerts: AlertRow[]; counts: { critical: number; warning: number; info: number }; areas: Record<string, number>; total: number }>('alerts', { area: alertArea || undefined, offset: alertOff, limit: PAGE }),
    call<{ day: string; ggr: number; ggrLastWeek: number; ngr: number; profit: number; wagered: number; bonus: number; deposits: number; withdrawals: number; signups: number; ftds: number; topGames: { gameId: string; ggr: number }[]; settings: { on: boolean; to: string[]; hourUtc: number } }>('dailySummary'),
    can('settings:write') ? call<Channel[]>('alertChannels').catch(() => [] as Channel[]) : Promise.resolve([] as Channel[]),
  ]);
  const apr = await call<{ id: string; playerId: string; amount: number; usd: number; reason: string; by: string; at: number }[]>('approvals').catch(() => []);
  const AREAS_ = ['Money', 'Players', 'Games', 'Security', 'System', 'Marketing'];
  const LV: Record<string, string> = { critical: 'Act now', warning: 'Look today', info: 'For your information' };
  const $u = (v: number) => usd(Math.round(v * M), true);
  const chg = sum.ggrLastWeek ? (sum.ggr - sum.ggrLastWeek) / Math.abs(sum.ggrLastWeek) : 0;
  const shown = r.counts.critical + r.counts.warning + r.counts.info;
  // the same kind of alert many times on this page: offer to clear them all at once
  const kinds = new Map<string, number>();
  for (const a of r.alerts) if (RULE_NAMES[a.rule]) kinds.set(a.rule, (kinds.get(a.rule) ?? 0) + 1);
  const chanLine = (c: Channel) => `<div class="ch-row"><span class="ch-k ch-${c.kind}">${c.kind === 'email' ? 'Email' : c.kind === 'slack' ? 'Slack' : 'Mattermost'}</span><div><b>${esc(c.name)}</b><span class="muted small">${c.levels.map((l) => LV[l]).join(', ')}${c.areas?.length ? ` · ${c.areas.join(', ')}` : ' · every area'}${c.summary ? ' · morning summary' : ''}${c.on ? '' : ' · paused'}</span></div><div class="row-btns"><button class="btn ghost sm" data-ch-test="${esc(c.id)}">Send a test</button><button class="btn ghost sm" data-ch-edit="${esc(c.id)}">Edit</button></div></div>`;
  page(`
    <div class="page-h"><p class="muted">What needs a look, raised as it happens: money, players' safety (anti-money-laundering and responsible gambling), the games' maths, sign-in attacks and the server. The same thing for the same player is raised once a day and counted after that, so the list stays readable however busy the casino gets.</p>
      ${can('settings:write') ? '<button class="btn ghost sm" data-al-rules>Alert rules</button>' : ''}</div>
    <section class="kpis three">
      <div class="kpi"><span>Act now</span><b class="${r.counts.critical ? 'neg' : ''}">${num(r.counts.critical)}</b><span class="delta muted">critical</span></div>
      <div class="kpi"><span>Look today</span><b>${num(r.counts.warning)}</b><span class="delta muted">warnings</span></div>
      <div class="kpi"><span>For your information</span><b>${num(r.counts.info)}</b><span class="delta muted">open</span></div>
    </section>
    ${apr.length ? `<div class="card"><div class="card-h"><h2>Waiting for a second person</h2><span class="muted small">Balance changes from the set amount need someone other than the person who asked</span></div>
      <table class="tbl"><tbody>${apr.map((a) => `<tr><td><b>${a.amount > 0 ? 'Add' : 'Take'} ${usd(Math.abs(Math.round(a.usd * M)))}</b><div class="muted small">“${esc(a.reason)}”</div></td><td><a class="lnk" href="#/players/${encodeURIComponent(a.playerId)}">${esc(a.playerId.split(':')[1] ?? a.playerId)}</a></td><td class="muted">Asked by ${esc(a.by)} · ${ago(a.at)}</td><td class="r nowrap">${can('wallet:adjust') ? `<button class="btn ghost sm" data-apr-no="${esc(a.id)}">Turn down</button> <button class="btn gold sm" data-apr-ok="${esc(a.id)}" ${a.by === me.email ? 'disabled title="Someone else has to approve your own request"' : ''}>Approve</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="p3-tabs" role="tablist">${['', ...AREAS_].map((a) => `<button role="tab" data-al-area="${a}" class="${a === alertArea ? 'on' : ''}">${a || 'All'} <small>${num(a ? r.areas[a] ?? 0 : Object.values(r.areas).reduce((x, y) => x + y, 0))}</small></button>`).join('')}</div>
    ${[...kinds].filter(([, n]) => n >= 3).map(([k, n]) => `<div class="al-bulk"><span>${n}+ ${esc(RULE_NAMES[k]!)} open.</span><button class="btn ghost sm" data-al-rule="${esc(k)}">Mark all ${esc(RULE_NAMES[k]!)} done</button></div>`).join('')}
    <div class="al-list">${r.alerts.length ? r.alerts.map((a) => `<div class="al al-${a.level}"><i class="al-dot" aria-hidden="true"></i>
        <div class="al-t"><span class="al-meta">${LV[a.level]} · ${esc(a.area)} · ${ago(a.at)}${a.count > 1 ? ` · ${num(a.count)} times since ${ago(a.firstAt)}` : ''}</span><b>${esc(a.title)}</b><p>${esc(a.detail)}</p></div>
        <div class="al-acts"><a class="btn ghost sm" href="${esc(a.link)}">Open</a>${can('players:write') ? `<button class="btn ghost sm" data-al-done="${esc(a.id)}">Done</button>` : ''}</div></div>`).join('') : `<div class="card"><div class="empty small">Nothing needs a look${alertArea ? ` in ${esc(alertArea)}` : ''}. New alerts appear here, and as a number next to Alerts in the menu.</div></div>`}</div>
    ${shown > PAGE ? `<div class="al-pager"><button class="btn ghost sm" data-al-pg="-1" ${alertOff ? '' : 'disabled'}>Newer</button><span class="muted small">${num(alertOff + 1)}–${num(Math.min(shown, alertOff + PAGE))} of ${num(shown)}</span><button class="btn ghost sm" data-al-pg="1" ${alertOff + PAGE < shown ? '' : 'disabled'}>Older</button></div>` : ''}
    ${can('settings:write') ? `<div class="card"><div class="card-h"><h2>Send alerts to</h2><button class="btn ghost sm" data-ch-add>Add a channel</button></div>
      <p class="muted small">Every new alert is emailed to the owner account, whatever is set here (up to 20 an hour, then one note that more are waiting). Add Slack or Mattermost channels and email groups below: each gets the alerts you choose, by how serious and by area. Only new alerts are sent, not every repeat.</p>
      ${chans.length ? `<div class="ch-list">${chans.map(chanLine).join('')}</div>` : '<div class="empty small">No channels yet. Add your team’s Slack or Mattermost channel, or an email group.</div>'}</div>` : ''}
    <div class="card"><div class="card-h"><h2>Morning summary</h2><span class="muted small">Yesterday, ${esc(new Date(sum.day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }))} (UTC)</span></div>
      <div class="ms-grid">
        <div><span>GGR</span><b>${$u(sum.ggr)}</b><small class="${chg < 0 ? 'neg' : 'pos'}">${sum.ggrLastWeek ? `${chg >= 0 ? '+' : ''}${Math.round(chg * 100)}% on last week` : 'No week-earlier figure yet'}</small></div>
        <div><span>Profit</span><b class="${sum.profit < 0 ? 'neg' : ''}">${$u(sum.profit)}</b><small>after ${$u(sum.bonus)} bonuses</small></div>
        <div><span>Wagered</span><b>${$u(sum.wagered)}</b><small>&nbsp;</small></div>
        <div><span>Deposits</span><b>${$u(sum.deposits)}</b><small>${$u(sum.withdrawals)} withdrawn</small></div>
        <div><span>New players</span><b>${num(sum.signups)}</b><small>${num(sum.ftds)} first deposits</small></div>
        <div><span>Top game</span><b>${sum.topGames[0] ? esc(gameName(sum.topGames[0].gameId)) : '—'}</b><small>${sum.topGames[0] ? `${$u(sum.topGames[0].ggr)} GGR` : '&nbsp;'}</small></div>
      </div>
      <form class="ms-set" data-ms>
        <label class="tgl"><input type="checkbox" name="on" ${sum.settings.on ? 'checked' : ''} ${can('settings:write') ? '' : 'disabled'}><span>Send it each morning at</span></label>
        <select name="hour" ${can('settings:write') ? '' : 'disabled'}>${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === sum.settings.hourUtc ? 'selected' : ''}>${String(h).padStart(2, '0')}:00 UTC</option>`).join('')}</select>
        <input name="to" value="${esc(sum.settings.to.join(', '))}" placeholder="Also email: you@rawcasino.com" ${can('settings:write') ? '' : 'disabled'}>
        ${can('settings:write') ? '<button class="btn ghost sm">Save</button>' : ''}
      </form>
      <p class="muted small">It goes to these emails and to every channel above with “morning summary” ticked. Sending needs the casino server on Render (and an email provider for email).</p>
    </div>`);
  const reload = () => void alertsPage();
  $$('[data-al-area]').forEach((b) => b.addEventListener('click', () => ((alertArea = b.dataset.alArea!), (alertOff = 0), reload())));
  $$('[data-al-pg]').forEach((b) => b.addEventListener('click', () => ((alertOff = Math.max(0, alertOff + Number(b.dataset.alPg) * PAGE)), reload())));
  $$('[data-al-done]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await call('alertDone', { key: b.dataset.alDone });
        b.closest('.al')?.remove();
        void refreshAlertCount();
        toast('Marked done', 'ok');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $$('[data-al-rule]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!(await confirmDialog(`Mark every open alert about ${RULE_NAMES[b.dataset.alRule!]} done?`, 'Mark all done'))) return;
      const res = await call<{ done: number }>('alertDoneRule', { rule: b.dataset.alRule });
      toast(`${num(res.done)} marked done`, 'ok');
      void refreshAlertCount();
      reload();
    }),
  );
  $$('[data-apr-ok],[data-apr-no]').forEach((b) =>
    b.addEventListener('click', async () => {
      const ok = b.hasAttribute('data-apr-ok');
      try {
        await call('decideApproval', { id: b.dataset.aprOk ?? b.dataset.aprNo, approve: ok });
        toast(ok ? 'Approved: the balance has changed' : 'Turned down', 'ok');
        reload();
        void refreshAlertCount();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-ms]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      await call('updateSummary', { patch: { on: f.has('on'), to: String(f.get('to') ?? '').split(/[,\s]+/).filter(Boolean), hourUtc: Number(f.get('hour')) } });
      toast('Morning summary saved', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  const editChan = (c?: Channel) => {
    const LVL: [string, string][] = [['critical', 'Act now'], ['warning', 'Look today'], ['info', 'For your information']];
    const { panel, close } = modal(`<span class="kicker">Alerts</span><h3>${c ? `Edit ${esc(c.name)}` : 'Add a channel'}</h3>
      <form class="form" data-chf>
        <div class="pgrid">
          <label>Where<select name="kind">${[['slack', 'Slack channel'], ['mattermost', 'Mattermost channel'], ['email', 'Email group']].map(([v, l]) => `<option value="${v}" ${(c?.kind ?? 'slack') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label>Name<input name="name" value="${esc(c?.name ?? '')}" maxlength="40" required placeholder="#casino-alerts"></label>
        </div>
        <label><span data-ch-lbl>${c?.kind === 'email' ? 'Email addresses' : 'Incoming webhook address'}</span> <small data-ch-hint>${c?.kind === 'email' ? 'separated by commas' : 'In Slack: Apps → Incoming Webhooks → Add to a channel. In Mattermost: Integrations → Incoming Webhooks. It’s a secret, so it’s never shown again.'}</small><input name="target" value="${c ? esc(c.target) : ''}" placeholder="${c?.kind === 'email' ? 'ops@rawcasino.com, you@…' : 'https://hooks.slack.com/services/…'}" ${c ? '' : 'required'}></label>
        <label>Which alerts</label>
        <div class="chk">${LVL.map(([v, l]) => `<label><input type="checkbox" name="levels" value="${v}" ${(c?.levels ?? ['critical', 'warning']).includes(v) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
        <label>Only these areas <small>none ticked: every area</small></label>
        <div class="chk">${AREAS_.map((a) => `<label><input type="checkbox" name="areas" value="${a}" ${(c?.areas ?? []).includes(a) ? 'checked' : ''}> ${a}</label>`).join('')}</div>
        <div class="chk"><label><input type="checkbox" name="summary" ${c?.summary ? 'checked' : ''}> Also send the morning summary here</label><label><input type="checkbox" name="on" ${c?.on !== false ? 'checked' : ''}> On</label></div>
        <div class="row-btns">${c ? '<button type="button" class="btn ghost sm" data-ch-del>Remove</button>' : ''}<span class="grow"></span><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Save</button></div>
      </form>`, { wide: true });
    const f = panel.querySelector<HTMLFormElement>('[data-chf]')!;
    f.kind.addEventListener('change', () => {
      const em = f.kind.value === 'email';
      panel.querySelector('[data-ch-lbl]')!.textContent = em ? 'Email addresses' : 'Incoming webhook address';
      panel.querySelector('[data-ch-hint]')!.textContent = em ? 'separated by commas' : 'In Slack: Apps → Incoming Webhooks → Add to a channel. In Mattermost: Integrations → Incoming Webhooks.';
    });
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector('[data-ch-del]')?.addEventListener('click', async () => {
      await call('deleteAlertChannel', { id: c!.id });
      close();
      toast('Channel removed', 'ok');
      reload();
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(f);
      try {
        await call('saveAlertChannel', { channel: { id: c?.id, kind: d.get('kind'), name: d.get('name'), target: d.get('target'), levels: d.getAll('levels'), areas: d.getAll('areas'), summary: d.has('summary'), on: d.has('on') } });
        close();
        toast('Channel saved', 'ok');
        reload();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  };
  document.querySelector('[data-ch-add]')?.addEventListener('click', () => editChan());
  $$('[data-ch-edit]').forEach((b) => b.addEventListener('click', () => editChan(chans.find((x) => x.id === b.dataset.chEdit))));
  $$('[data-ch-test]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await call('testAlertChannel', { id: b.dataset.chTest });
        toast('Test sent: check the channel', 'ok');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  document.querySelector('[data-al-rules]')?.addEventListener('click', () => {
    const R = r.rules;
    // grouped settings rows: what it watches on the left, the number with its unit on the right
    const G: [string, [string, string, string, string][]][] = [
      ['Money', [['bigWinUsd', 'Big win', 'One win of at least', '$'], ['bigDepositUsd', 'Big deposit', 'One deposit of at least', '$'], ['gameLossUsd', 'Game losing money', 'The casino down on one game today by', '$']]],
      ['Players', [['playerLossUsd', 'Player losing fast', 'One player down in a day by', '$'], ['depositsPerHour', 'Rapid deposits', 'Deposits by one player in an hour', '×']]],
      ['Games and revenue', [['ggrDropPct', 'Revenue drop', 'GGR down on the same time last week by', '%'], ['rtpDriftPts', 'Game paying too much', 'Paying back above its maths over 7 days by', 'pts']]],
      ['Operations', [['withdrawalWaitH', 'Slow withdrawals', 'A withdrawal waiting longer than', 'h'], ['failedSignins', 'Sign-in attack', 'Failed sign-ins in an hour', '×']]],
    ];
    const { panel, close } = modal(
      `<form class="sx" data-ar>
        <div class="lo sx-head"><span class="lo-ic">${ic('bell')}</span><h2>When to alert</h2><p>An alert is raised when any of these is reached. Set one to 0 to turn it off.</p></div>
        ${G.map(([g, rows]) => `<section class="sx-group"><h4>${g}</h4>${rows.map(([k, t, d, unit]) => `<label class="sx-row"><span class="sx-t"><b>${t}</b><small>${d}</small></span><span class="sx-in${unit === '$' ? ' pre' : ''}"><input name="${k}" type="number" min="0" step="any" value="${R[k]}" inputmode="decimal"><i>${unit}</i></span></label>`).join('')}</section>`).join('')}
        <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save</button></div>
      </form>`,
    );
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-ar]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await call('alertRules', { patch: Object.fromEntries([...new FormData(e.target as HTMLFormElement).entries()].map(([k, v]) => [k, Number(v)])) });
        close();
        toast('Alert rules saved', 'ok');
        reload();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

let affRange = 30;
type Aff = { code: string; name: string; email?: string; deal: 'revshare' | 'cpa' | 'hybrid'; revsharePct: number; cpaUsd: number; cpaMinUsd: number; active: boolean; clicks: number; createdAt: number; note?: string; contact?: string; company?: string; website?: string; country?: string; regNo?: string; taxId?: string; address?: string; media?: { label: string; url: string }[]; payout?: { method: string; currency: string; details: string }; portal?: { status: 'invited' | 'active'; invitedAt?: number; lastLoginAt?: number } };
/** Marketing → Affiliates: partners who send players, their deals, and what each one brings in and is owed */
async function affiliatesPage() {
  title('Affiliates');
  const to = Date.now();
  const from = to - affRange * DAY;
  const [list, rep, seo] = await Promise.all([call<Aff[]>('affiliates'), call<{ rows: { code: string; name: string; deal: string; active: boolean; clicks: number; signups: number; ftds: number; cpaFtds: number; depositsUsd: number; ggrUsd: number; bonusUsd: number; ngrUsd: number; commissionUsd: number; players: number }[]; sources: { affiliate: number; referral: number; direct: number } }>('affiliateReport', { fromTs: from, toTs: to }), call<{ siteUrl?: string }>('seo').catch(() => ({ siteUrl: '' }))]);
  const site = (seo.siteUrl || location.origin.replace(/\/admin.*$/, '')).replace(/\/$/, '');
  const w = can('marketing:write');
  const $u = (v: number) => usd(Math.round(v * M), true);
  const T = rep.rows.reduce((t, r) => ({ signups: t.signups + r.signups, ftds: t.ftds + r.ftds, ngr: t.ngr + r.ngrUsd, com: t.com + r.commissionUsd }), { signups: 0, ftds: 0, ngr: 0, com: 0 });
  const src = rep.sources;
  const srcTot = Math.max(1, src.affiliate + src.referral + src.direct);
  const dealTxt = (a: Aff) => (a.deal === 'revshare' ? `${a.revsharePct}% revenue share` : a.deal === 'cpa' ? `$${a.cpaUsd} per first deposit of $${a.cpaMinUsd}+` : `${a.revsharePct}% + $${a.cpaUsd} CPA`);
  page(`
    <div class="page-h"><p class="muted">Partners who send you players. Each gets a link; anyone who signs up through it is theirs for good. Commission is worked out from what their players make the casino after bonuses (NGR), or a fixed amount per first deposit, or both. A losing period isn't charged back to them.</p>
      <div class="row-btns"><div class="seg">${[[7, '7 days'], [30, '30 days'], [90, '90 days']].map(([d, l]) => `<button data-afr="${d}" class="${affRange === d ? 'on' : ''}">${l}</button>`).join('')}</div>${w ? '<button class="btn gold sm" data-aff-new>Add affiliate</button>' : ''}</div></div>
    <section class="kpis four">
      <div class="kpi"><span>Sign-ups from affiliates</span><b>${num(T.signups)}</b><span class="delta muted">${pct(src.affiliate / srcTot)} of all new players</span></div>
      <div class="kpi"><span>First deposits</span><b>${num(T.ftds)}</b><span class="delta muted">${T.signups ? pct(T.ftds / T.signups) : '—'} of their sign-ups</span></div>
      <div class="kpi"><span>NGR from their players</span><b class="${T.ngr < 0 ? 'neg' : ''}">${$u(T.ngr)}</b><span class="delta muted">after bonuses</span></div>
      <div class="kpi"><span>Commission owed</span><b>${$u(T.com)}</b><span class="delta muted">last ${affRange} days</span></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Where new players came from</h2><span class="muted small">Last ${affRange} days</span></div>
        <div class="af-src">${([['Affiliates', src.affiliate, SERIES[0]], ['Friends’ referrals', src.referral, SERIES[1]], ['Direct', src.direct, SERIES[2]]] as [string, number, string][]).map(([l, n, c]) => `<div class="af-row"><span>${l}</span><div class="af-bar"><i style="width:${(n / srcTot) * 100}%;background:${c}"></i></div><b>${num(n)}</b></div>`).join('')}</div></div>
      <div class="card"><div class="card-h"><h2>Commission by affiliate</h2></div><div class="chart" data-af-chart></div></div>
    </section>
    <div class="card">${list.length ? `<table class="tbl"><thead><tr><th>Affiliate</th><th>Deal</th><th class="r">Clicks</th><th class="r">Sign-ups</th><th class="r">First deposits</th><th class="r">Deposits</th><th class="r">NGR</th><th class="r">Commission</th><th></th></tr></thead><tbody>
      ${rep.rows.map((r) => { const a = list.find((x) => x.code === r.code)!; return `<tr class="${a.active ? '' : 'muted'}"><td><b>${esc(a.name)}</b>${a.active ? '' : ' <span class="pill">Paused</span>'}<div class="muted small">ID <span class="mono">${esc(a.code)}</span> · ${a.portal?.status === 'active' ? `partner area: last in ${a.portal.lastLoginAt ? ago(a.portal.lastLoginAt) : '—'}` : a.portal?.status === 'invited' ? 'invited, not signed in yet' : 'not invited yet'}</div></td><td class="small">${esc(dealTxt(a))}</td><td class="r num">${num(a.clicks)}</td><td class="r num">${num(r.signups)}</td><td class="r num">${num(r.ftds)}</td><td class="r num">${$u(r.depositsUsd)}</td><td class="r num ${r.ngrUsd < 0 ? 'neg' : ''}">${$u(r.ngrUsd)}</td><td class="r num"><b>${$u(r.commissionUsd)}</b></td><td class="r nowrap"><button class="btn ghost sm" data-aff-copy="${esc(`${site}/?a=${a.code}`)}">Copy link</button>${w ? ` <button class="btn ghost sm" data-aff-invite="${esc(a.code)}">${a.portal ? 'Re-invite' : 'Invite'}</button> <button class="btn ghost sm" data-aff-edit="${esc(a.code)}">Edit</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table><p class="muted small">Clicks count once per browser. Sign-ups and first deposits are in the period; their players' NGR is everything they played in it.</p>` : `<div class="empty small">No affiliates yet. Add one to get their link.</div>`}</div>`);
  const host = document.querySelector<HTMLElement>('[data-af-chart]');
  if (host && !rep.rows.length) host.innerHTML = '<div class="empty small">Commission shows here once you add affiliates.</div>';
  else if (host) barChart(host, rep.rows.slice(0, 10).map((r) => ({ label: r.name, value: r.commissionUsd * M, sub: `${num(r.ftds)} first deposits · NGR ${$u(r.ngrUsd)}` })), { fmt: (v) => usd(v, true), name: 'Commission', height: 200 });
  $$('[data-afr]').forEach((b) => b.addEventListener('click', () => ((affRange = Number(b.dataset.afr)), void affiliatesPage())));
  $$('[data-aff-copy]').forEach((b) => b.addEventListener('click', () => void navigator.clipboard?.writeText(b.dataset.affCopy!).then(() => toast('Link copied', 'ok'))));
  const edit = (a?: Aff) => {
    const nrow = (k: string, t: string, d: string, unit: string, v: number, attrs: string) => `<label class="sx-row"><span class="sx-t"><b>${t}</b><small>${d}</small></span><span class="sx-in${unit === '$' ? ' pre' : ''}"><input name="${k}" type="number" ${attrs} value="${v}" inputmode="decimal"><i>${unit}</i></span></label>`;
    const media = a?.media?.length ? a.media : [{ label: '', url: '' }];
    const mrow = (m: { label: string; url: string }) => `<div class="af-m"><input name="mlabel" placeholder="Twitch, YouTube, X, site…" maxlength="40" value="${esc(m.label)}"><input name="murl" placeholder="https://…" value="${esc(m.url)}"><button type="button" class="af-mx" data-af-mx aria-label="Remove">×</button></div>`;
    const { panel, close } = modal(`<form class="sx" data-aff-f>
        <div class="lo sx-head"><span class="lo-ic">${ic('players')}</span><h2>${a ? esc(a.name) : 'Add an affiliate'}</h2><p>${a ? `Affiliate ID <b class="mono">${esc(a.code)}</b>: it goes in every link of theirs.` : 'They get a generated affiliate ID for their links, and an invite to the partner area where they see their players, earnings and banners.'}</p></div>
        <section class="sx-group sx-stack"><h4>Who they are</h4>
          <div class="sx-two"><label>Name or brand<input name="name" value="${esc(a?.name ?? '')}" maxlength="60" required placeholder="e.g. Slot Streamer"></label><label>Contact person<input name="contact" value="${esc(a?.contact ?? '')}" maxlength="80"></label></div>
          <label>Email <small>they sign in to the partner area with it</small><input name="email" type="email" required value="${esc(a?.email ?? '')}"></label>
        </section>
        <section class="sx-group sx-stack"><h4>Business details</h4>
          <div class="sx-two"><label>Company<input name="company" value="${esc(a?.company ?? '')}" maxlength="120"></label><label>Website<input name="website" value="${esc(a?.website ?? '')}" placeholder="https://"></label></div>
          <div class="sx-two"><label>Registration number<input name="regNo" value="${esc(a?.regNo ?? '')}" maxlength="60"></label><label>VAT / tax ID<input name="taxId" value="${esc(a?.taxId ?? '')}" maxlength="60"></label></div>
          <div class="sx-two"><label>Country<select name="country"><option value="">—</option>${ISO2.map((c) => `<option value="${c}" ${a?.country === c ? 'selected' : ''}>${flagOf(c)} ${esc(countryName(c))}</option>`).sort((x, y) => x.replace(/<[^>]+>/g, '').slice(3).localeCompare(y.replace(/<[^>]+>/g, '').slice(3))).join('')}</select></label><label>Address<input name="address" value="${esc(a?.address ?? '')}" maxlength="300"></label></div>
        </section>
        <section class="sx-group sx-stack"><h4>Where they promote us</h4>
          <div class="af-ms" data-af-ms>${media.map(mrow).join('')}</div>
          <button type="button" class="btn ghost sm af-madd" data-af-madd>Add a link</button>
        </section>
        <section class="sx-group"><h4>Deal</h4>
          <label class="sx-row"><span class="sx-t"><b>Type</b><small>How they earn</small></span><span class="sx-sel"><select name="deal" data-af-deal>${[['revshare', 'Revenue share'], ['cpa', 'CPA'], ['hybrid', 'Both']].map(([v, l]) => `<option value="${v}" ${(a?.deal ?? 'revshare') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></span></label>
          <div data-af-rev>${nrow('revsharePct', 'Revenue share', 'Of the NGR their players make; a losing month isn’t charged back', '%', a?.revsharePct ?? 25, 'min="0" max="60" step="0.5"')}</div>
          <div data-af-cpa>${nrow('cpaUsd', 'CPA', 'Paid for each first deposit', '$', a?.cpaUsd ?? 0, 'min="0" step="5"')}${nrow('cpaMinUsd', 'Counts from a first deposit of', 'Smaller first deposits don’t earn CPA', '$', a?.cpaMinUsd ?? 20, 'min="0" step="5"')}</div>
          <label class="sx-row"><span class="sx-t"><b>Status</b><small>Paused links stop counting</small></span><span class="sx-sel"><select name="active"><option value="1" ${a?.active !== false ? 'selected' : ''}>Active</option><option value="0" ${a?.active === false ? 'selected' : ''}>Paused</option></select></span></label>
        </section>
        ${a?.payout ? `<div class="sx-note"><b>Payout details (set by them):</b> ${esc(a.payout.method === 'bank' ? 'Bank' : 'Crypto')} · ${esc(a.payout.currency)} · <span class="mono">${esc(a.payout.details)}</span></div>` : ''}
        <section class="sx-group sx-stack"><h4>Notes</h4><label>Only staff see these<textarea name="note" rows="2" maxlength="300">${esc(a?.note ?? '')}</textarea></label></section>
        <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${a ? 'Save' : 'Add affiliate'}</button></div>
      </form>`);
    panel.classList.add('sx-panel', 'af-panel');
    const box = panel.querySelector<HTMLElement>('[data-af-ms]')!;
    panel.querySelector('[data-af-madd]')!.addEventListener('click', () => box.querySelectorAll('.af-m').length < 12 && box.insertAdjacentHTML('beforeend', mrow({ label: '', url: '' })));
    box.addEventListener('click', (e) => {
      const x = (e.target as HTMLElement).closest('[data-af-mx]');
      if (x) box.querySelectorAll('.af-m').length > 1 ? x.parentElement!.remove() : x.parentElement!.querySelectorAll('input').forEach((i) => (i.value = ''));
    });
    const deal = panel.querySelector<HTMLSelectElement>('[data-af-deal]')!;
    const syncDeal = () => {
      panel.querySelector<HTMLElement>('[data-af-rev]')!.hidden = deal.value === 'cpa';
      panel.querySelector<HTMLElement>('[data-af-cpa]')!.hidden = deal.value === 'revshare';
    };
    syncDeal();
    deal.addEventListener('change', syncDeal);
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-aff-f]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target as HTMLFormElement);
      const labels = fd.getAll('mlabel').map(String), urls = fd.getAll('murl').map(String);
      const f = Object.fromEntries([...fd.entries()].filter(([k]) => k !== 'mlabel' && k !== 'murl')) as Record<string, string>;
      try {
        const saved = await call<Aff>('saveAffiliate', { affiliate: { ...f, code: a?.code, active: f.active === '1', revsharePct: Number(f.revsharePct ?? a?.revsharePct ?? 25), cpaUsd: Number(f.cpaUsd ?? a?.cpaUsd ?? 0), cpaMinUsd: Number(f.cpaMinUsd ?? a?.cpaMinUsd ?? 20), media: urls.map((u, i) => ({ label: labels[i] ?? '', url: u })).filter((m) => m.url.trim()) } });
        close();
        toast(a ? 'Affiliate saved' : `Affiliate added: ID ${saved.code}`, 'ok');
        if (!a) void invite(saved.code);
        else void affiliatesPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  };
  /** an invite to the partner area: emailed when email is set up; the link is shown to copy either way */
  const invite = async (code: string) => {
    try {
      const r = await call<{ path: string; mailed: boolean; expiresAt: number }>('affiliateInvite', { code });
      const link = new URL(`../${r.path}`, location.href).href;
      const { panel, close } = modal(`<div class="lo"><span class="lo-ic">${ic('players')}</span><h2>Partner area invite</h2><p>${r.mailed ? 'We emailed them this link.' : 'Send them this link.'} It lets them set a password and works for 7 days, once.</p>
        <div class="af-link"><code>${esc(link)}</code></div>
        <div class="lo-btns"><button class="lo-cancel" data-x>Done</button><button class="lo-go" data-copy>Copy link</button></div></div>`);
      panel.classList.add('sx-panel');
      panel.querySelector('[data-x]')!.addEventListener('click', () => (close(), void affiliatesPage()));
      panel.querySelector('[data-copy]')!.addEventListener('click', () => void navigator.clipboard?.writeText(link).then(() => toast('Invite link copied', 'ok')));
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  };
  $$('[data-aff-invite]').forEach((b) => b.addEventListener('click', () => void invite(b.dataset.affInvite!)));
  $('[data-aff-new]')?.addEventListener('click', () => edit());
  $$('[data-aff-edit]').forEach((b) => b.addEventListener('click', () => edit(list.find((x) => x.code === b.dataset.affEdit))));
}

/** System → Site status: close the casino for maintenance, or post a notice across the top of every page */
async function siteStatusPage() {
  title('Site status');
  type Site = { blockedCountries?: string[]; termsVersion?: number; maintenance?: { on: boolean; title: string; message: string; from?: number; backAt?: number }; notice?: { on: boolean; text: string; tone: string; startsAt?: number; endsAt?: number; link?: string } };
  const r = await call<{ site: Site; status: { maintenance: unknown; notice: unknown } }>('siteSettings');
  const m = r.site.maintenance ?? { on: false, title: 'We’ll be right back', message: 'The casino is closed for a short while for maintenance. Your balance and bets are safe.' };
  const n = r.site.notice ?? { on: false, text: '', tone: 'warning' };
  const w = can('settings:write');
  const dis = w ? '' : 'disabled';
  // datetime-local wants local time without a zone
  const dt = (t?: number) => (t ? new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');
  const parse = (v: FormDataEntryValue | null) => (v ? new Date(String(v)).getTime() : undefined);
  const live = !!r.status.maintenance;
  page(`
    <div class="page-h"><p class="muted">Close the casino for maintenance, or show everyone a notice at the top of every page, like planned downtime. Changes reach players within a minute.</p></div>
    <div class="ss-state ${live ? 'down' : 'up'}"><i></i><div><b>${live ? 'The casino is closed for maintenance' : 'The casino is open'}</b><span>${live ? 'Players see the maintenance page. They can’t sign in, play, deposit or withdraw. The back office still works.' : r.status.notice ? 'A notice is showing at the top of every page.' : 'No notice is showing.'}</span></div></div>
    <section class="cols2">
      <form class="card form" data-ssm>
        <div class="card-h"><h2>Maintenance</h2></div>
        <p class="muted small">Closes the whole casino and shows this page instead. Balances aren't touched; anyone mid-game finishes their round when it reopens.</p>
        <label>Title<input name="title" value="${esc(m.title)}" maxlength="80" ${dis}></label>
        <label>Message<textarea name="message" rows="3" maxlength="400" ${dis}>${esc(m.message)}</textarea></label>
        <div class="pgrid">
          <label>Start <small>leave empty to close now</small><input type="datetime-local" name="from" value="${dt(m.from)}" ${dis}></label>
          <label>Back around <small>shown to players</small><input type="datetime-local" name="backAt" value="${dt(m.backAt)}" ${dis}></label>
        </div>
        ${w ? `<div class="row-btns">${m.on ? '<button type="button" class="btn gold sm" data-ssm-off>Open the casino again</button><button class="btn ghost sm">Save changes</button>' : '<button class="btn sm danger" data-ssm-on>Close for maintenance</button>'}</div>` : ''}
      </form>
      <form class="card form" data-ssn>
        <div class="card-h"><h2>Notice</h2><label class="tgl"><input type="checkbox" name="on" ${n.on ? 'checked' : ''} ${dis}><span>${n.on ? 'Showing' : 'Off'}</span></label></div>
        <p class="muted small">A strip across the top of every page. Players can hide it.</p>
        <div class="ss-prev t-${esc(n.tone)}" data-ssprev>${esc(n.text || 'Your notice shows here')}</div>
        <label>Text<input name="text" value="${esc(n.text)}" maxlength="200" placeholder="e.g. Scheduled maintenance on Tuesday 02:00–03:00 UTC" ${dis}></label>
        <div class="pgrid">
          <label>Colour<select name="tone" ${dis}>${[['warning', 'Amber: a warning'], ['info', 'Grey: information'], ['success', 'Green: good news']].map(([v, l]) => `<option value="${v}" ${n.tone === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label>Link <small>optional</small><input name="link" value="${esc(n.link ?? '')}" placeholder="/promotions or https://…" ${dis}></label>
          <label>Show from <small>empty: now</small><input type="datetime-local" name="startsAt" value="${dt(n.startsAt)}" ${dis}></label>
          <label>Until <small>empty: until switched off</small><input type="datetime-local" name="endsAt" value="${dt(n.endsAt)}" ${dis}></label>
        </div>
        ${w ? '<div class="row-btns"><button class="btn gold sm">Save notice</button></div>' : ''}
      </form>
    </section>
    <section class="cols2">
      <form class="card form" data-ssc>
        <div class="card-h"><h2>Countries you don't serve</h2></div>
        <p class="muted small">Visitors from these countries see a page saying the casino isn't available there, and can't sign up, sign in or play. For one game only, use Games → Who can play.</p>
        ${countryPicker('countries', r.site.blockedCountries ?? [], !w)}
        ${w ? '<div class="row-btns"><button class="btn gold sm">Save countries</button></div>' : ''}
      </form>
      <form class="card form" data-sst>
        <div class="card-h"><h2>Terms of Service</h2></div>
        <p class="muted small">Players accept the terms when they sign up. After you change them (Content → SEO &amp; guides → Terms), raise the version: every player is asked to accept the new terms on their next visit. Player 360 shows which version each player accepted.</p>
        <p>Current version: <b>${r.site.termsVersion ?? 1}</b></p>
        ${w ? `<div class="row-btns"><button class="btn ghost sm" data-terms-up>Ask everyone to accept again (version ${(r.site.termsVersion ?? 1) + 1})</button></div>` : ''}
      </form>
    </section>`);
  const fm = $<HTMLFormElement>('[data-ssm]');
  const fn = $<HTMLFormElement>('[data-ssn]');
  const saveM = async (on: boolean) => {
    const f = new FormData(fm);
    if (on && !(await confirmDialog(parse(f.get('from')) ? 'Schedule maintenance? The casino closes at the start time.' : 'Close the casino now? Players see the maintenance page straight away.', on ? 'Close it' : 'Save'))) return;
    try {
      await call('updateSite', { patch: { maintenance: { on, title: f.get('title'), message: f.get('message'), from: parse(f.get('from')), backAt: parse(f.get('backAt')) } } });
      toast(on ? 'Maintenance is set' : 'The casino is open again', 'ok');
      void siteStatusPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  };
  fm.addEventListener('submit', (e) => (e.preventDefault(), void saveM((e.submitter as HTMLElement | null)?.hasAttribute('data-ssm-on') ? true : !!m.on)));
  fm.querySelector('[data-ssm-off]')?.addEventListener('click', () => void saveM(false));
  bindCountryPickers($('[data-ssc]'));
  $('[data-ssc]').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await call('updateSite', { patch: { blockedCountries: String(new FormData(e.target as HTMLFormElement).get('countries') ?? '').split(',').filter(Boolean) } });
      toast('Countries saved', 'ok');
      void siteStatusPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-terms-up]')?.addEventListener('click', async (e) => {
    e.preventDefault();
    if (!(await confirmDialog('Every signed-in player will be asked to accept the terms again. Go ahead?', 'Ask everyone'))) return;
    await call('updateSite', { patch: { termsVersion: (r.site.termsVersion ?? 1) + 1 } });
    toast('Players will be asked on their next visit', 'ok');
    void siteStatusPage();
  });
  const prev = $('[data-ssprev]');
  fn.addEventListener('input', () => {
    const f = new FormData(fn);
    prev.textContent = String(f.get('text') || 'Your notice shows here');
    prev.className = `ss-prev t-${f.get('tone')}`;
  });
  fn.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(fn);
    try {
      await call('updateSite', { patch: { notice: { on: f.has('on'), text: f.get('text'), tone: f.get('tone'), link: f.get('link'), startsAt: parse(f.get('startsAt')), endsAt: parse(f.get('endsAt')) } } });
      toast(f.has('on') ? 'Notice saved: players see it within a minute' : 'Notice saved (off)', 'ok');
      void siteStatusPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

/** System → Security: who can get into the back office, from where, and who's been trying to get in */
async function securityPage() {
  title('Security');
  type Sec = {
    myIp: string; myIpRaw: string; settings: { staffIps: string[]; idleMin: number }; botCheck: boolean; staffMfaRequired: boolean;
    staff: { id: string; name: string; email: string; role: string; disabled: boolean; tfa: boolean; passkeys: number; lastLoginAt: number | null }[];
    sessions: { key: string; mine: boolean; who: string; ip: string; device: string; createdAt: number | null; lastAt: number | null; limited: boolean }[];
    signIns: { at: number; action: string; who: string; detail?: Record<string, unknown> }[];
    blocks: { at: number; ip: string; detail?: Record<string, unknown> }[];
    fails: { hour: number; fails: number }[];
    blocked: { key: string; ip: string; until: number; fails: number; accounts: number }[];
  };
  const d = await call<Sec>('securityOverview');
  const active = d.staff.filter((x) => !x.disabled);
  const no2fa = active.filter((x) => !x.tfa && !x.passkeys);
  const fails24 = d.fails.reduce((a, r) => a + r.fails, 0);
  const allow = d.settings.staffIps;
  const check = (ok: boolean, t: string, sub: string, fix = '') =>
    `<li class="sc-row"><span class="pill ${ok ? 'ok' : 'warn'}">${ok ? 'On' : 'Off'}</span><div><b>${t}</b><span class="muted small">${sub}</span></div>${fix}</li>`;
  const factor = (x: Sec['staff'][number]) => (x.passkeys ? `Passkey${x.passkeys > 1 ? ` ×${x.passkeys}` : ''}${x.tfa ? ' + app' : ''}` : x.tfa ? 'Authenticator app' : '');
  page(`
    <div class="page-h"><p class="muted">Who can sign in to the back office, from where, and who's been trying. Players get the same lockouts and attack blocking.</p></div>
    <section class="kpis four">
      <div class="kpi"><span>Staff with 2-step</span><b class="${no2fa.length ? 'neg' : ''}">${active.length - no2fa.length} of ${active.length}</b><span class="delta muted">${no2fa.length ? `${no2fa.length} can only set it up until they do` : 'everyone is protected'}</span></div>
      <div class="kpi"><span>Signed in now</span><b>${num(d.sessions.length)}</b><span class="delta muted">staff sessions open</span></div>
      <div class="kpi"><span>Failed sign-ins</span><b class="${fails24 > 50 ? 'neg' : ''}">${num(fails24)}</b><span class="delta muted">last 24 hours, players and staff</span></div>
      <div class="kpi"><span>Networks blocked</span><b class="${d.blocked.length ? 'neg' : ''}">${num(d.blocked.length)}</b><span class="delta muted">${d.blocks.length} blocks in 14 days</span></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Protection</h2></div>
        <ul class="sc-list">
          ${check(d.staffMfaRequired, '2-step sign-in required for staff', 'Authenticator app or passkey. Without one, staff can only set it up.')}
          ${check(true, 'Account lockout', '8 wrong passwords locks the account for 15 minutes.')}
          ${check(true, 'Attack blocking', 'A network with 20 wrong tries in 10 minutes, or tries on 6 different accounts, is blocked for an hour.')}
          ${check(d.botCheck, 'Robot check on sign-in and sign-up', d.botCheck ? 'Cloudflare Turnstile.' : 'Add a free Cloudflare Turnstile key to the server settings on Render (TURNSTILE_SECRET and TURNSTILE_SITE_KEY).')}
          ${check(true, 'Leaked password check', 'New passwords found in known data breaches are refused.')}
          ${check(allow.length > 0, 'Staff sign-in from your networks only', allow.length ? `${allow.length} address${allow.length > 1 ? 'es' : ''} allowed.` : 'Anyone with a staff password and 2-step can sign in from anywhere.', '<button class="btn ghost sm" data-ips>Edit</button>')}
          ${check(true, `Idle sign-out after ${d.settings.idleMin} minutes`, 'Staff are signed out when they stop using the back office.', `<select class="sel sm" data-idle>${[15, 30, 60, 120].map((m) => `<option value="${m}" ${m === d.settings.idleMin ? 'selected' : ''}>${m} min</option>`).join('')}</select>`)}
        </ul></div>
      <div class="card"><div class="card-h"><h2>Failed sign-ins</h2><span class="muted small">Last 24 hours</span></div><div class="chart" data-fails></div>
        ${d.blocked.length ? `<table class="tbl"><thead><tr><th>Blocked network</th><th>Tries</th><th>Accounts</th><th>Until</th><th></th></tr></thead><tbody>${d.blocked.map((b) => `<tr><td class="mono">${esc(b.ip)}</td><td>${num(b.fails)}</td><td>${num(b.accounts)}</td><td>${dateTime(b.until)}</td><td><button class="btn ghost sm" data-unblock="${esc(b.key)}">Unblock</button></td></tr>`).join('')}</tbody></table>` : `<p class="muted small sc-note">No network is blocked right now.</p>`}
      </div>
    </section>
    <div class="card"><div class="card-h"><h2>Staff</h2><span class="muted small">Change roles or remove staff in Team & settings</span></div>
      <table class="tbl"><thead><tr><th>Name</th><th>Role</th><th>2-step</th><th>Last sign-in</th></tr></thead><tbody>
      ${d.staff.map((x) => `<tr class="${x.disabled ? 'muted' : ''}"><td>${esc(x.name || x.email)}<div class="muted small">${esc(x.email)}</div></td><td>${esc(x.role)}</td><td>${x.disabled ? '<span class="pill">Removed</span>' : factor(x) ? `<span class="pill ok">${esc(factor(x))}</span>` : '<span class="pill bad">Not set up</span>'}</td><td class="muted">${x.lastLoginAt ? dateTime(x.lastLoginAt) : 'Never'}</td></tr>`).join('')}
      </tbody></table></div>
    <div class="card"><div class="card-h"><h2>Signed in now</h2>${d.sessions.filter((x) => !x.mine).length ? '<button class="btn ghost sm" data-revoke="all">Sign out everyone else</button>' : ''}</div>
      <table class="tbl"><thead><tr><th>Who</th><th>Browser</th><th>Network</th><th>Signed in</th><th>Last active</th><th></th></tr></thead><tbody>
      ${d.sessions.map((x) => `<tr><td>${esc(x.who)}${x.mine ? ' <span class="pill">You</span>' : ''}${x.limited ? ' <span class="pill warn">Setting up 2-step</span>' : ''}</td><td>${esc(x.device || '—')}</td><td class="mono">${esc(x.ip || '—')}</td><td class="muted">${x.createdAt ? dateTime(x.createdAt) : '—'}</td><td class="muted">${x.lastAt ? ago(x.lastAt) : '—'}</td><td>${x.mine ? '' : `<button class="btn ghost sm" data-revoke="${esc(x.key)}">Sign out</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="empty small">Nobody is signed in.</td></tr>'}
      </tbody></table></div>
    <div class="card"><div class="card-h"><h2>Staff sign-ins</h2><span class="muted small">Last 14 days</span></div>
      <table class="tbl"><thead><tr><th>When</th><th>Who</th><th>What happened</th><th>Where</th></tr></thead><tbody>
      ${d.signIns.map((a) => {
        const what = a.action === 'admin.newSignIn' ? '<span class="pill warn">New browser or network</span>' : a.action === 'security.staffIpRefused' ? '<span class="pill bad">Refused: network not allowed</span>' : 'Signed in';
        const det = a.detail ?? {};
        return `<tr><td class="muted nowrap">${dateTime(a.at)}</td><td>${esc(a.who)}</td><td>${what}</td><td class="muted">${esc([det.device, det.ip].filter(Boolean).join(', '))}</td></tr>`;
      }).join('') || '<tr><td colspan="4" class="empty small">No staff sign-ins yet.</td></tr>'}
      </tbody></table></div>`);
  const host = document.querySelector<HTMLElement>('[data-fails]');
  if (host) barChart(host, d.fails.map((r) => ({ label: `${String(new Date(r.hour).getHours()).padStart(2, '0')}:00`, value: r.fails })), { fmt: (v) => num(v), axisFmt: (v) => (Number.isInteger(v) ? num(v) : ''), name: 'fails', height: 160 });
  $$('[data-revoke]').forEach((b) =>
    b.addEventListener('click', async () => {
      const all = b.dataset.revoke === 'all';
      if (!(await confirmDialog(all ? 'Sign out every other staff session now?' : 'Sign out this session now?', 'Sign out'))) return;
      try {
        const r = await call<{ revoked: number }>('revokeStaffSession', { key: b.dataset.revoke });
        toast(`${r.revoked} session${r.revoked === 1 ? '' : 's'} signed out`, 'ok');
        void securityPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $$('[data-unblock]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await call('unblockIp', { key: b.dataset.unblock });
        toast('Network unblocked', 'ok');
        void securityPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-idle]')?.addEventListener('change', async (e) => {
    try {
      await call('updateSecurity', { idleMin: Number((e.target as HTMLSelectElement).value) });
      toast('Idle sign-out saved', 'ok');
      void securityPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-ips]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Staff sign-in</span><h3>Allowed networks</h3>
      <p class="muted small">One IP address per line, or a prefix ending in * for a whole office range. Leave empty to allow anywhere. Your address now is <b class="mono">${esc(d.myIpRaw || 'unknown')}</b>, and it must be on the list.</p>
      <textarea class="inp mono" rows="6" data-iplist placeholder="203.0.113.10&#10;198.51.100.*">${esc(allow.join('\n'))}</textarea>
      <div class="row-btns">${d.myIpRaw ? '<button class="btn ghost sm" data-addme>Add my address</button>' : ''}<span class="grow"></span><button class="btn ghost sm" data-no>Cancel</button><button class="btn gold sm" data-save>Save</button></div>`);
    const ta = panel.querySelector<HTMLTextAreaElement>('[data-iplist]')!;
    panel.querySelector('[data-addme]')?.addEventListener('click', () => {
      if (!ta.value.split('\n').map((x) => x.trim()).includes(d.myIpRaw)) ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + d.myIpRaw;
    });
    panel.querySelector('[data-no]')!.addEventListener('click', close);
    panel.querySelector('[data-save]')!.addEventListener('click', async () => {
      try {
        await call('updateSecurity', { staffIps: ta.value.split('\n').map((x) => x.trim()).filter(Boolean) });
        close();
        toast('Allowed networks saved', 'ok');
        void securityPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

let retWeeks = 8;
/** Dashboard → Retention: weekly cohorts and day 1 / 7 / 30 return */
async function retentionPage() {
  title('Retention');
  const r = await call<{ weeks: number; cohorts: { start: string; size: number; back: number[] }[]; d1: number | null; d7: number | null; d30: number | null; base: { d1: number; d7: number; d30: number } }>('retention', { weeks: retWeeks });
  const cell = (n: number, size: number) => {
    if (!size) return '<td class="r muted">—</td>';
    const v = n / size;
    return `<td class="r num rt-c" style="--a:${Math.min(1, v * 1.6).toFixed(2)}">${pct(v)}</td>`;
  };
  const kpi = (k: 'd1' | 'd7' | 'd30', label: string, sub: string) => `<div class="kpi"><span>${label}</span><b>${r[k] == null ? '—' : pct(r[k]!)}</b><span class="delta muted">${sub} · ${num(r.base[k])} players</span></div>`;
  page(`
    <div class="page-h"><p class="muted">Players grouped by the week they joined. Each cell is the share of that group who placed a bet in that week after joining (week 0 is the week they joined).</p>
      <div class="seg">${[8, 12, 16].map((w) => `<button data-rw="${w}" class="${w === retWeeks ? 'on' : ''}">${w} weeks</button>`).join('')}</div></div>
    <section class="kpis three">${kpi('d1', 'Day 1 return', 'bet the day after joining')}${kpi('d7', 'Day 7 return', 'bet a week later')}${kpi('d30', 'Day 30 return', 'bet a month later')}</section>
    <div class="card"><div class="card-h"><h2>Weekly cohorts</h2></div>
      <div class="rt-wrap"><table class="tbl rt-tbl"><thead><tr><th>Joined (week of)</th><th class="r">Players</th>${Array.from({ length: r.weeks }, (_, i) => `<th class="r">Week ${i}</th>`).join('')}</tr></thead><tbody>
      ${[...r.cohorts].reverse().map((c) => `<tr><td class="nowrap">${shortDay(c.start)}</td><td class="r num">${num(c.size)}</td>${Array.from({ length: r.weeks }, (_, w) => (w < c.back.length ? cell(c.back[w]!, c.size) : '<td></td>')).join('')}</tr>`).join('')}
      </tbody></table></div></div>`);
  $$('[data-rw]').forEach((b) =>
    b.addEventListener('click', () => {
      retWeeks = Number(b.dataset.rw);
      void retentionPage();
    }),
  );
}

/** Money → Deposits: every deposit, with what's still waiting for confirmations */
async function depositsPage(q: URLSearchParams) {
  title('Deposits');
  filterBar({});
  const status = q.get('status') ?? '';
  const off = Number(q.get('o') ?? 0);
  type Pay = { id: string; playerId: string; method: string; coin?: string; network?: string; amount: number; currency: string; amountUsd: number; status: string; confirmations: number; needed: number; createdAt: number; test?: boolean };
  const r = await call<{ total: number; completedUsd: number; pending: number; rows: Pay[] }>('deposits', { status: status || undefined, fromTs: Date.parse(filters.from), toTs: Date.parse(filters.to) + DAY - 1, offset: off, limit: 50 });
  const qs = (o: number) => `#/deposits?status=${status}&o=${o}`;
  const pill = (s: string) => `<span class="pill ${s === 'completed' ? 'ok' : s === 'pending' ? 'warn' : 'bad'}">${s}</span>`;
  page(`
    <section class="kpis three">
      <div class="kpi"><span>Deposited</span><b>${usd(Math.round(r.completedUsd * M), true)}</b><span class="delta muted">completed, in this range</span></div>
      <div class="kpi"><span>Deposits</span><b>${num(r.total)}</b><span class="delta muted">${status ? `${status} only` : 'all statuses'}</span></div>
      <div class="kpi"><span>Waiting</span><b>${num(r.pending)}</b><span class="delta muted">confirmations still coming in</span></div>
    </section>
    <form class="toolbar" data-dp>
      <select name="status"><option value="">All statuses</option>${['completed', 'pending', 'failed'].map((s) => `<option value="${s}" ${s === status ? 'selected' : ''}>${s[0]!.toUpperCase() + s.slice(1)}</option>`).join('')}</select>
      <button class="btn ghost sm">Filter</button>
    </form>
    <div class="card">${r.rows.length ? `<table class="tbl click"><thead><tr><th>Time</th><th>Player</th><th class="r">Amount</th><th>Method</th><th class="r">Confirmations</th><th>Status</th></tr></thead><tbody>
      ${r.rows.map((p) => `<tr data-href="#/players/${encodeURIComponent(p.playerId)}"><td class="muted nowrap">${dateTime(p.createdAt)}</td><td class="mono small">${esc(p.playerId.split(':')[1] ?? p.playerId)}${p.test ? ' <span class="pill">test</span>' : ''}</td><td class="r num">${usd(Math.round(p.amountUsd * M))}</td><td>${esc(p.method === 'card' ? 'Card' : [p.coin, p.network].filter(Boolean).join(' · ') || 'Crypto')}</td><td class="r num">${num(p.confirmations)} / ${num(p.needed)}</td><td>${pill(p.status)}</td></tr>`).join('')}
    </tbody></table>${pager(r.total, off, qs)}` : '<div class="empty small">No deposits in this range.</div>'}</div>`);
  $('[data-dp]').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/deposits?status=${new FormData(e.target as HTMLFormElement).get('status')}`;
  });
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-href]');
    if (tr) location.hash = tr.dataset.href!;
  };
}

type MoneyRules = { adjustApprovalUsd?: number; twoApprovalUsd: number; minWithdrawUsd: number; cardFeePct: number; cryptoFeePct: number; bonusBudgetMonthUsd: number };
type Wd = { id: string; playerId: string; amountUsd: number; coin?: string; network?: string; address?: string; status: string; createdAt: number; completedAt?: number; approvals?: { by: string; at: number }[]; needsTwo?: boolean; flags?: string[]; rejectReason?: string; decidedBy?: string; txHash?: string; player: { id: string; name: string; email: string | null; kyc: string | null } | null };
/** Money → Withdrawals: the queue to approve or reject, what to check first, and what's been decided */
// ------------------------------------------------------------------ Money → Cash requests (no cashier yet)
type CashReq = { id: string; playerId: string; amountUsd: number; status: 'pending' | 'given' | 'declined'; createdAt: number; decidedAt?: number; by?: string; givenUsd?: number; reason?: string; player?: { name: string; email: string } };
type CashCfg = { on: boolean; mode: 'manual' | 'auto'; amountUsd: number; everyHours: number; withdrawalsOff?: boolean };
// ------------------------------------------------------------------ Marketing → Promo codes
/** codes players type in the wallet's Redeem tab: what each unlocks, for whom, how many times, and when */
async function promoCodesPage() {
  title('Promo codes');
  const r = await call<{ codes: PromoCode[]; segments: { id: string; name: string }[] }>('promoCodes');
  if (!games.length) games = await call<GameEntry[]>('games');
  const live = games.filter((g) => g.status === 'live');
  const w = can('marketing:write');
  const gname = (id: string) => games.find((g) => g.id === id)?.name ?? id;
  const unlocks = (c: PromoCode) => (c.reward.kind === 'cash' ? `<b>$${c.reward.usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b> cash` : `<b>${c.reward.count} free spins</b> on ${esc(gname(c.reward.gameId))}<div class="muted small">$${c.reward.betUsd.toFixed(2)} each · use within ${c.reward.days} day${c.reward.days === 1 ? '' : 's'}</div>`);
  const state = (c: PromoCode) => {
    const now = Date.now();
    if (!c.on) return '<span class="pill">Off</span>';
    if (c.startsAt && now < c.startsAt) return `<span class="pill">Starts ${dateTime(c.startsAt)}</span>`;
    if (c.endsAt && now >= c.endsAt) return '<span class="pill bad">Ended</span>';
    if (c.maxUses && c.uses >= c.maxUses) return '<span class="pill warn">Used up</span>';
    return '<span class="pill ok">Live</span>';
  };
  const who = (c: PromoCode) => [c.newDays ? `New players (joined in the last ${c.newDays} day${c.newDays === 1 ? '' : 's'})` : '', c.segmentId ? `Segment: ${esc(r.segments.find((x) => x.id === c.segmentId)?.name ?? 'deleted segment')}` : ''].filter(Boolean).join('<br>') || 'Anyone with a confirmed account';
  page(`
    <div class="page-h"><p class="muted">Players type a code in the wallet’s <b>Redeem</b> tab and get what it unlocks straight away: cash in their balance or free spins on a game. Each player can use a code once. Codes aren’t case-sensitive.</p>
      ${w ? '<div class="row-btns"><button class="btn gold sm" data-pcnew>New promo code</button></div>' : ''}</div>
    <div class="card">${r.codes.length ? `<table class="tbl"><thead><tr><th>Code</th><th>Unlocks</th><th>Who can use it</th><th class="r">Used</th><th>When</th><th>Status</th><th></th></tr></thead><tbody>
      ${r.codes.map((c) => `<tr>
        <td><code class="pc-code">${esc(c.code)}</code>${c.note ? `<div class="muted small">${esc(c.note)}</div>` : ''}</td>
        <td>${unlocks(c)}</td>
        <td class="small">${who(c)}</td>
        <td class="r num"><b>${num(c.uses)}</b>${c.maxUses ? ` <span class="muted">of ${num(c.maxUses)}</span>` : ''}${c.cashUsd ? `<div class="muted small">$${c.cashUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} given</div>` : ''}</td>
        <td class="small muted nowrap">${c.startsAt ? `From ${dateTime(c.startsAt)}<br>` : ''}${c.endsAt ? `Until ${dateTime(c.endsAt)}` : c.startsAt ? '' : 'No end date'}</td>
        <td>${state(c)}</td>
        <td class="r nowrap">${w ? `<button class="btn ghost sm" data-pcedit="${esc(c.id)}">Edit</button> <button class="btn ghost sm" data-pcdel="${esc(c.id)}">Delete</button>` : ''}</td>
      </tr>`).join('')}</tbody></table>` : `<div class="empty small">No promo codes yet.${w ? ' Make one with <b>New promo code</b>: pick what it unlocks, and share the code anywhere.' : ''}</div>`}</div>`);
  const local = (t?: number) => (t ? new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');
  const edit = (c?: PromoCode) => {
    const rw = c?.reward;
    const spins = rw?.kind === 'spins' ? rw : null;
    const { panel, close } = modal(`<form class="sx" data-pcf novalidate>
      <div class="lo sx-head"><span class="lo-ic">${ic('gift')}</span><h2>${c ? `Edit ${esc(c.code)}` : 'New promo code'}</h2><p>Players type it in the wallet’s Redeem tab.</p></div>
      <section class="sx-group">
        <label class="sx-row"><span class="sx-t"><b>Code</b><small>3 to 24 letters or numbers</small></span><span class="pc-codein"><input name="code" value="${esc(c?.code ?? '')}" maxlength="24" placeholder="XMAS25" autocomplete="off" spellcheck="false" required><button type="button" class="btn ghost xs" data-pcgen>Make one</button></span></label>
        <label class="sx-row"><span class="sx-t"><b>Unlocks</b><small>What the player gets</small></span><span class="sx-sel"><select name="kind"><option value="cash" ${!spins ? 'selected' : ''}>Cash</option><option value="spins" ${spins ? 'selected' : ''}>Free spins</option></select></span></label>
        <label class="sx-row" data-pccash ${spins ? 'hidden' : ''}><span class="sx-t"><b>Cash</b><small>Goes straight into their balance</small></span><span class="sx-in pre"><input name="usd" type="number" min="0.5" max="5000" step="any" value="${rw?.kind === 'cash' ? rw.usd : 10}"><i>$</i></span></label>
        <div data-pcspins ${spins ? '' : 'hidden'}>
          <label class="sx-row"><span class="sx-t"><b>Game</b></span><span class="sx-sel"><select name="gameId">${live.map((g) => `<option value="${esc(g.id)}" ${spins?.gameId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></span></label>
          <label class="sx-row"><span class="sx-t"><b>Free spins</b></span><span class="sx-in"><input name="count" type="number" min="1" max="500" step="1" value="${spins?.count ?? 20}"><i>×</i></span></label>
          <label class="sx-row"><span class="sx-t"><b>Bet per spin</b></span><span class="sx-in pre"><input name="betUsd" type="number" min="0.1" max="100" step="any" value="${spins?.betUsd ?? 0.2}"><i>$</i></span></label>
          <label class="sx-row"><span class="sx-t"><b>Use within</b></span><span class="sx-in"><input name="days" type="number" min="1" max="90" step="1" value="${spins?.days ?? 7}"><i>days</i></span></label>
        </div>
      </section>
      <section class="sx-group">
        <label class="sx-row"><span class="sx-t"><b>How many players</b><small>In all; each player once (blank: no limit)</small></span><span class="sx-in"><input name="maxUses" type="number" min="0" step="1" value="${c?.maxUses || ''}" placeholder="Any"></span></label>
        <label class="sx-row"><span class="sx-t"><b>New players only</b><small>Accounts made in the last N days (blank: anyone)</small></span><span class="sx-in"><input name="newDays" type="number" min="0" max="365" step="1" value="${c?.newDays || ''}" placeholder="Any"><i>days</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Segment</b><small>Only players in it (optional)</small></span><span class="sx-sel"><select name="segmentId"><option value="">Everyone</option>${r.segments.map((x) => `<option value="${esc(x.id)}" ${c?.segmentId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Starts</b><small>Blank: now</small></span><input class="pc-date" name="startsAt" type="datetime-local" value="${local(c?.startsAt)}"></label>
        <label class="sx-row"><span class="sx-t"><b>Ends</b><small>Blank: no end date</small></span><input class="pc-date" name="endsAt" type="datetime-local" value="${local(c?.endsAt)}"></label>
        <label class="sx-row"><span class="sx-t"><b>Note</b><small>For the team, e.g. where it’s shared</small></span><input class="pc-note" name="note" maxlength="200" value="${esc(c?.note ?? '')}" placeholder="Twitter giveaway"></label>
        <label class="sx-row"><span class="sx-t"><b>On</b><small>Off: players get “isn’t a valid code”</small></span><span class="sw"><input type="checkbox" name="on" ${c?.on === false ? '' : 'checked'}><i></i></span></label>
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">${c ? 'Save' : 'Create code'}</button></div></form>`);
    panel.classList.add('sx-panel');
    const f = panel.querySelector<HTMLFormElement>('[data-pcf]')!;
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    f.kind.addEventListener('change', () => {
      panel.querySelector<HTMLElement>('[data-pccash]')!.hidden = f.kind.value !== 'cash';
      panel.querySelector<HTMLElement>('[data-pcspins]')!.hidden = f.kind.value !== 'spins';
    });
    panel.querySelector('[data-pcgen]')!.addEventListener('click', () => {
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      f.code.value = 'RAW' + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => A[b % A.length]).join('');
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).value;
      const when = (n: string) => (v(n) ? new Date(v(n)).getTime() : undefined);
      const reward = f.kind.value === 'spins' ? { kind: 'spins', gameId: v('gameId'), count: Number(v('count')), betUsd: Number(v('betUsd')), days: Number(v('days')) } : { kind: 'cash', usd: Number(v('usd')) };
      try {
        const saved = await call<PromoCode>('savePromoCode', { code: { id: c?.id, code: v('code'), reward, maxUses: Number(v('maxUses') || 0), newDays: Number(v('newDays') || 0), segmentId: v('segmentId') || undefined, startsAt: when('startsAt'), endsAt: when('endsAt'), note: v('note'), on: (f.elements.namedItem('on') as HTMLInputElement).checked } });
        close();
        toast(c ? `${saved.code} saved` : `${saved.code} is ready: players can redeem it now`, 'ok');
        void promoCodesPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  };
  $('[data-pcnew]')?.addEventListener('click', () => edit());
  $$('[data-pcedit]').forEach((b) => b.addEventListener('click', () => edit(r.codes.find((x) => x.id === b.dataset.pcedit))));
  $$('[data-pcdel]').forEach((b) => b.addEventListener('click', async () => {
    const c = r.codes.find((x) => x.id === b.dataset.pcdel);
    if (!c || !(await confirmDialog(`Delete ${c.code}? Players who already used it keep what they got.`, 'Delete'))) return;
    try {
      await call('deletePromoCode', { id: c.id });
      toast(`${c.code} deleted`, 'ok');
      void promoCodesPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  }));
}

async function cashRequestsPage(q: URLSearchParams) {
  title('Cash requests');
  const status = q.get('status') ?? 'pending';
  const r = await call<{ settings: CashCfg; pending: number; givenUsd: number; rows: CashReq[] }>('cashRequests', { status: status === 'all' ? undefined : status });
  const w = can('wallet:adjust');
  const cfg = r.settings;
  const TABS: [string, string, number | null][] = [['pending', 'Waiting', r.pending], ['given', 'Given', null], ['declined', 'Turned down', null], ['all', 'All', null]];
  const pill = (x: CashReq) => (x.status === 'given' ? `<span class="pill ok">Given ${usd(Math.round((x.givenUsd ?? x.amountUsd) * M))}</span>` : x.status === 'declined' ? '<span class="pill bad">Turned down</span>' : '<span class="pill warn">Waiting</span>');
  page(`
    <div class="page-h"><p class="muted">Until a cashier is connected, players can’t deposit. Instead, the Deposit tab lets them ask for cash. Each request rings here and shows as an alert, and you give it (any amount) or turn it down. It goes in like a deposit, so their welcome offer and deposit campaigns work. They get an email either way.</p>
      <div class="row-btns"><button class="btn ghost sm" data-crsound>${alertSoundOn() ? 'Sound on' : 'Sound off'}</button>${can('settings:write') ? '<button class="btn ghost sm" data-crset>Settings</button>' : ''}</div></div>
    <section class="kpis four">
      <div class="kpi"><span>Waiting</span><b class="${r.pending ? 'neg' : ''}">${num(r.pending)}</b><span class="delta muted">${r.pending ? 'give or turn down' : 'all done'}</span></div>
      <div class="kpi"><span>How it works</span><b>${cfg.on ? (cfg.mode === 'auto' ? 'Automatic' : 'You approve') : 'Off'}</b><span class="delta muted">${cfg.on ? (cfg.mode === 'auto' ? `${usd(cfg.amountUsd * M, true)} goes straight in` : `players ask for ${usd(cfg.amountUsd * M, true)}`) : 'players can’t ask'}</span></div>
      <div class="kpi"><span>A player can ask</span><b>${cfg.everyHours ? `Every ${cfg.everyHours % 24 === 0 ? `${cfg.everyHours / 24} day${cfg.everyHours === 24 ? '' : 's'}` : `${cfg.everyHours} h`}` : 'Any time'}</b><span class="delta muted">after their last one</span></div>
      <div class="kpi"><span>Given so far</span><b>${usd(Math.round(r.givenUsd * M), true)}</b><span class="delta muted">test money, all players</span></div>
    </section>
    <div class="p3-tabs" role="tablist">${TABS.map(([k, l, n]) => `<button role="tab" data-crtab="${k}" class="${k === status ? 'on' : ''}">${l}${n ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>
    <div class="card">${r.rows.length ? `<table class="tbl"><thead><tr><th>Asked</th><th>Player</th><th class="r">Asked for</th><th>Status</th><th></th></tr></thead><tbody>
      ${r.rows.map((x) => `<tr>
        <td class="muted nowrap">${dateTime(x.createdAt)}<div class="small">${ago(x.createdAt)}</div></td>
        <td><a class="lnk" href="#/players/${encodeURIComponent(x.playerId)}">${esc(x.player?.name ?? x.playerId)}</a><div class="muted small">${esc(x.player?.email ?? '')}</div></td>
        <td class="r num"><b>${usd(Math.round(x.amountUsd * M))}</b></td>
        <td>${pill(x)}${x.reason ? `<div class="muted small">${esc(x.reason)}</div>` : ''}${x.by ? `<div class="muted small">${x.by === 'auto' ? 'Given automatically' : `By ${esc(x.by.split('@')[0]!)}`}${x.decidedAt ? `, ${ago(x.decidedAt)}` : ''}</div>` : ''}</td>
        <td class="r nowrap">${w && x.status === 'pending' ? `<button class="btn ghost sm" data-crno="${esc(x.id)}">Turn down</button> <button class="btn gold sm" data-crgive="${esc(x.id)}" data-amt="${x.amountUsd}">Give cash</button>` : ''}</td>
      </tr>`).join('')}</tbody></table>` : `<div class="empty small">${status === 'pending' ? 'Nothing waiting. New requests ring and show up here.' : 'None here yet.'}</div>`}</div>`);
  $$('[data-crtab]').forEach((b) => b.addEventListener('click', () => (location.hash = `#/cashrequests?status=${b.dataset.crtab}`)));
  $('[data-crsound]')?.addEventListener('click', (ev) => {
    const on = !alertSoundOn();
    try { localStorage.setItem('slotzi.alertSound', on ? '1' : '0'); } catch { /* private mode */ }
    (ev.currentTarget as HTMLElement).textContent = on ? 'Sound on' : 'Sound off';
    if (on) chime();
  });
  $$<HTMLButtonElement>('[data-crgive]').forEach((b) => b.addEventListener('click', () => {
    const { panel, close } = modal(`<form class="sx" data-crg>
      <div class="lo sx-head"><span class="lo-ic">${ic('gift')}</span><h2>Give cash</h2><p>It goes into their balance like a deposit. They get an email.</p></div>
      <section class="sx-group"><label class="sx-row"><span class="sx-t"><b>Amount</b><small>$1 to $10,000</small></span><span class="sx-in pre"><input name="amt" type="number" min="1" max="10000" step="any" value="${Number(b.dataset.amt)}" inputmode="decimal"><i>$</i></span></label></section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Give cash</button></div></form>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-crg]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amountUsd = Number((e.currentTarget as HTMLFormElement).amt.value);
      try {
        await call('giveCash', { id: b.dataset.crgive, amountUsd });
        close();
        toast(`${usd(Math.round(amountUsd * M))} given`, 'ok');
        void refreshCashCount(false);
        void cashRequestsPage(q);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  $$<HTMLButtonElement>('[data-crno]').forEach((b) => b.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Turn down</span><h3>Why not this time?</h3>
      <p class="muted small">They see this reason in their email and wallet.</p>
      <form class="form" data-crn><select name="pre"><option value="">Pick a reason…</option>${['You asked very recently. Try again tomorrow.', 'Please confirm your email first.', 'Your account is under review.'].map((x) => `<option>${x}</option>`).join('')}</select>
      <textarea name="reason" rows="3" maxlength="200" placeholder="Or write your own"></textarea>
      <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Turn down</button></div></form>`);
    const f = panel.querySelector<HTMLFormElement>('[data-crn]')!;
    f.pre.addEventListener('change', () => (f.reason.value = f.pre.value));
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await call('declineCash', { id: b.dataset.crno, reason: f.reason.value });
        close();
        toast('Turned down', 'ok');
        void refreshCashCount(false);
        void cashRequestsPage(q);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  $('[data-crset]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<form class="sx" data-crs>
      <div class="lo sx-head"><span class="lo-ic">${ic('gift')}</span><h2>Cash requests</h2><p>While there’s no cashier, this is how players get money to play with.</p></div>
      <section class="sx-group">
        <label class="sx-row"><span class="sx-t"><b>Players can ask</b><small>Off hides it from the Deposit tab</small></span><span class="sw"><input type="checkbox" name="on" ${cfg.on ? 'checked' : ''}><i></i></span></label>
        <label class="sx-row"><span class="sx-t"><b>How it’s given</b><small>Automatic needs no one in the back office</small></span><span class="sx-sel"><select name="mode"><option value="manual" ${cfg.mode === 'manual' ? 'selected' : ''}>I approve each one</option><option value="auto" ${cfg.mode === 'auto' ? 'selected' : ''}>Give it automatically</option></select></span></label>
        <label class="sx-row"><span class="sx-t"><b>Amount</b><small>What they ask for (you can give a different amount)</small></span><span class="sx-in pre"><input name="amountUsd" type="number" min="1" max="10000" step="any" value="${cfg.amountUsd}"><i>$</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Ask again after</b><small>Hours since their last request (0: any time)</small></span><span class="sx-in"><input name="everyHours" type="number" min="0" max="2160" step="1" value="${cfg.everyHours}"><i>h</i></span></label>
        <label class="sx-row"><span class="sx-t"><b>Withdrawals open</b><small>Keep off until a cashier is connected: players see why, and none can be asked for</small></span><span class="sw"><input type="checkbox" name="wdOpen" ${cfg.withdrawalsOff ? '' : 'checked'}><i></i></span></label>
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save</button></div></form>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector<HTMLFormElement>('[data-crs]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.currentTarget as HTMLFormElement;
      try {
        await call('saveCashRequestSettings', { settings: { on: f.on.checked, mode: f.mode.value, amountUsd: Number(f.amountUsd.value), everyHours: Number(f.everyHours.value), withdrawalsOff: !f.wdOpen.checked } });
        close();
        toast('Saved', 'ok');
        void cashRequestsPage(q);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

/** a short two-note chime (no sound file), for a new cash request or a new critical alert */
let audioCtx: AudioContext | undefined;
const alertSoundOn = () => {
  try {
    return localStorage.getItem('slotzi.alertSound') !== '0';
  } catch {
    return true;
  }
};
function chime() {
  if (!alertSoundOn()) return;
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const t0 = audioCtx.currentTime;
    for (const [f, at] of [[880, 0], [1318.5, 0.14]] as const) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.55);
      o.connect(g).connect(audioCtx.destination);
      o.start(t0 + at);
      o.stop(t0 + at + 0.6);
    }
  } catch {
    /* no audio here */
  }
}
/** waiting cash requests on the nav link; a chime and a toast when a new one comes in (checked every 15 seconds) */
let cashSeen = -1;
let cashTimer: ReturnType<typeof setInterval> | undefined;
async function refreshCashCount(ring = true) {
  try {
    const r = await call<{ pending: number }>('cashRequestCount');
    const link = document.querySelector<HTMLElement>('[data-nav="cashrequests"]');
    if (link) {
      let b = link.querySelector<HTMLElement>('[data-cash-count]');
      if (!b) {
        b = document.createElement('b');
        b.className = 'nav-count crit';
        b.dataset.cashCount = '';
        link.append(b);
      }
      b.hidden = !r.pending;
      b.textContent = String(r.pending);
    }
    if (ring && cashSeen >= 0 && r.pending > cashSeen) {
      chime();
      toast(`${r.pending - cashSeen === 1 ? 'A player' : `${r.pending - cashSeen} players`} asked for cash`, 'info', { title: 'Cash request', action: { label: 'Open', run: () => (location.hash = '#/cashrequests') } } as never);
      if (location.hash.startsWith('#/cashrequests')) void cashRequestsPage(new URLSearchParams(location.hash.split('?')[1] ?? ''));
    }
    cashSeen = r.pending;
  } catch {
    /* next time */
  }
}
function watchCash() {
  if (cashTimer) return;
  void refreshCashCount();
  cashTimer = setInterval(() => void refreshCashCount(), 15_000);
}

async function withdrawalsPage(q: URLSearchParams) {
  title('Withdrawals');
  const status = q.get('status') ?? 'pending';
  const off = Number(q.get('o') ?? 0);
  const r = await call<{ rules: MoneyRules; summary: { pending: number; pendingUsd: number; second: number; flagged: number; sentToday: number; sentTodayUsd: number }; total: number; rows: Wd[] }>('withdrawals', { status: status === 'all' ? undefined : status, offset: off, limit: 50 });
  const w = can('wallet:adjust');
  const S = r.summary;
  const TABS: [string, string, number | null][] = [['pending', 'To review', S.pending], ['second', 'Needs a second approval', S.second], ['completed', 'Sent', null], ['rejected', 'Rejected', null], ['cancelled', 'Cancelled by player', null], ['all', 'All', null]];
  const stPill = (x: Wd) => x.status === 'completed' ? '<span class="pill ok">Sent</span>' : x.status === 'rejected' ? '<span class="pill bad">Rejected</span>' : x.status === 'cancelled' ? '<span class="pill">Cancelled</span>' : x.approvals?.length ? '<span class="pill warn">1 of 2 approvals</span>' : '<span class="pill warn">To review</span>';
  const short = (a = '') => (a.length > 16 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a);
  page(`
    <div class="page-h"><p class="muted">Money leaves the player's balance when they ask, and waits here. Approve to send it, or reject with a reason and it goes back to their balance. From ${usd(r.rules.twoApprovalUsd * M, true)} it needs two different people to approve.</p>
      ${can('settings:write') ? '<button class="btn ghost sm" data-wrules>Withdrawal rules</button>' : ''}</div>
    <section class="kpis four">
      <div class="kpi"><span>Waiting</span><b class="${S.pending ? 'neg' : ''}">${num(S.pending)}</b><span class="delta muted">${usd(Math.round(S.pendingUsd * M), true)} to send</span></div>
      <div class="kpi"><span>With something to check</span><b>${num(S.flagged)}</b><span class="delta muted">see the notes on each one</span></div>
      <div class="kpi"><span>Needs a second approval</span><b>${num(S.second)}</b><span class="delta muted">from ${usd(r.rules.twoApprovalUsd * M, true)}</span></div>
      <div class="kpi"><span>Sent today</span><b>${num(S.sentToday)}</b><span class="delta muted">${usd(Math.round(S.sentTodayUsd * M), true)}</span></div>
    </section>
    <div class="p3-tabs" role="tablist">${TABS.map(([k, l, n]) => `<button role="tab" data-wtab="${k}" class="${k === status ? 'on' : ''}">${l}${n ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>
    <div class="card">${r.rows.length ? `<table class="tbl wd-tbl"><thead><tr><th>Asked</th><th>Player</th><th class="r">Amount</th><th>To</th><th>Check first</th><th>Status</th><th></th></tr></thead><tbody>
      ${r.rows.map((x) => `<tr>
        <td class="muted nowrap">${dateTime(x.createdAt)}<div class="small">${ago(x.createdAt)}</div></td>
        <td>${x.player ? `<a class="lnk" href="#/players/${encodeURIComponent(x.player.id)}">${esc(x.player.name)}</a><div class="muted small">${esc(x.player.email ?? '')}</div>` : esc(x.playerId)}</td>
        <td class="r num"><b>${usd(Math.round(x.amountUsd * M))}</b></td>
        <td><span class="small">${esc([x.coin, x.network].filter(Boolean).join(' on '))}</span><div class="mono small muted" title="${esc(x.address ?? '')}">${esc(short(x.address))}</div></td>
        <td>${x.flags?.length ? x.flags.map((f) => `<span class="pill warn wd-flag">${esc(f)}</span>`).join(' ') : '<span class="muted small">Nothing unusual</span>'}</td>
        <td>${stPill(x)}${x.rejectReason ? `<div class="muted small">${esc(x.rejectReason)}</div>` : ''}${x.approvals?.length ? `<div class="muted small">Approved by ${x.approvals.map((a) => esc(a.by.split('@')[0]!)).join(', ')}</div>` : ''}</td>
        <td class="r nowrap">${w && x.status === 'pending' ? `<button class="btn ghost sm" data-wrej="${esc(x.id)}">Reject</button> <button class="btn gold sm" data-wok="${esc(x.id)}" data-amt="${x.amountUsd}" data-two="${x.needsTwo && !x.approvals?.length ? 1 : ''}">${x.needsTwo && !x.approvals?.length ? 'Approve (1 of 2)' : 'Approve and send'}</button>` : ''}</td>
      </tr>`).join('')}
    </tbody></table>${pager(r.total, off, (o) => `#/withdrawals?status=${status}&o=${o}`)}` : `<div class="empty small">${status === 'pending' ? 'Nothing waiting. New withdrawals show up here.' : 'None here yet.'}</div>`}</div>
    <p class="muted small">No payout provider is connected yet: “Approve and send” records it as sent. Once the cashier is connected it pays out to the address shown.</p>`);
  $$('[data-wtab]').forEach((b) => b.addEventListener('click', () => (location.hash = `#/withdrawals?status=${b.dataset.wtab}`)));
  $$('[data-wok]').forEach((b) =>
    b.addEventListener('click', async () => {
      const amt = usd(Math.round(Number(b.dataset.amt) * M));
      if (!(await confirmDialog(b.dataset.two ? `Approve ${amt}? A second person then has to approve it before it's sent.` : `Send ${amt} to this player?`, b.dataset.two ? 'Approve' : 'Send'))) return;
      try {
        const res = await call<{ status: string }>('approveWithdrawal', { id: b.dataset.wok });
        toast(res.status === 'completed' ? 'Sent' : 'Approved: it needs one more person', 'ok');
        void withdrawalsPage(q);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $$('[data-wrej]').forEach((b) =>
    b.addEventListener('click', () => {
      const { panel, close } = modal(`<span class="kicker">Reject withdrawal</span><h3>Why are you rejecting it?</h3>
        <p class="muted small">The money goes back to their balance. They see this reason.</p>
        <form class="form" data-rj><select name="pre"><option value="">Pick a reason…</option>${['We need to check your ID first', 'The address is for a different network', 'Please play through your deposit first', 'Your account is under review'].map((x) => `<option>${x}</option>`).join('')}</select>
        <textarea name="reason" rows="3" maxlength="200" placeholder="Or write your own"></textarea>
        <div class="row-btns"><button type="button" class="btn ghost sm" data-x>Cancel</button><button class="btn gold sm">Reject and refund</button></div></form>`);
      const f = panel.querySelector<HTMLFormElement>('[data-rj]')!;
      f.pre.addEventListener('change', () => (f.reason.value = f.pre.value));
      panel.querySelector('[data-x]')!.addEventListener('click', close);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await call('rejectWithdrawal', { id: b.dataset.wrej, reason: f.reason.value });
          close();
          toast('Rejected: the money is back in their balance', 'ok');
          void withdrawalsPage(q);
        } catch (er) {
          toast(errMsg(er), 'err');
        }
      });
    }),
  );
  $('[data-wrules]')?.addEventListener('click', () => moneyRulesDialog(r.rules, () => void withdrawalsPage(q)));
}
function moneyRulesDialog(m: MoneyRules, after: () => void) {
  const row = (k: string, t: string, d: string, unit: string, v: number, attrs = 'min="0" step="any"') => `<label class="sx-row"><span class="sx-t"><b>${t}</b><small>${d}</small></span><span class="sx-in${unit === '$' ? ' pre' : ''}"><input name="${k}" type="number" ${attrs} value="${v}" inputmode="decimal"><i>${unit}</i></span></label>`;
  const { panel, close } = modal(`<form class="sx" data-mr>
      <div class="lo sx-head"><span class="lo-ic">${ic('recon')}</span><h2>Money rules</h2><p>Bonus budget, payment fees and when a second person has to approve.</p></div>
      <section class="sx-group"><h4>Bonuses</h4>${row('bonusBudgetMonthUsd', 'Monthly bonus budget', 'Rakeback, rewards, races, rain and free spins. 0 means no budget', '$', m.bonusBudgetMonthUsd, 'min="0" step="100"')}</section>
      <section class="sx-group"><h4>Approvals</h4>${row('twoApprovalUsd', 'Two approvals for withdrawals', 'From this amount, two different staff approve', '$', m.twoApprovalUsd, 'min="0" step="50"')}${row('adjustApprovalUsd', 'Two approvals for balance changes', 'Staff changing a balance by this much or more', '$', m.adjustApprovalUsd ?? 500, 'min="0" step="50"')}${row('minWithdrawUsd', 'Smallest withdrawal', 'Players can’t withdraw less', '$', m.minWithdrawUsd, 'min="1" step="1"')}</section>
      <section class="sx-group"><h4>Payment fees</h4>${row('cardFeePct', 'Card', 'What the card processor charges', '%', m.cardFeePct, 'min="0" max="15" step="0.1"')}${row('cryptoFeePct', 'Crypto', 'What the crypto processor charges', '%', m.cryptoFeePct, 'min="0" max="10" step="0.1"')}</section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Save</button></div>
    </form>`);
  panel.classList.add('sx-panel');
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector<HTMLFormElement>('[data-mr]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      await call('moneyRules', { patch: Object.fromEntries([...f.entries()].map(([k, v]) => [k, Number(v)])) });
      close();
      toast('Money rules saved', 'ok');
      after();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

let plRange = 30;
/** Money → Profit & loss: GGR down to real profit, day by day; what the casino owes players right now; the bonus budget */
async function financePage() {
  title('Profit & loss');
  const to = Date.now();
  const from = new Date(new Date(to - (plRange - 1) * DAY).toISOString().slice(0, 10)).getTime();
  type PL = { rules: MoneyRules; rows: { day: string; stake: number; win: number; ggr: number; bonus: number; ngr: number; fees: number; profit: number; deposits: number; withdrawals: number }[]; total: Record<string, number>; games: { gameId: string; stake: number; ggr: number; rounds: number }[]; budget: { monthUsd: number; spentUsd: number } };
  type Owe = { balancesUsd: number; holders: number; pendingWithdrawalsUsd: number; pendingWithdrawals: number; unclaimedPrizesUsd: number; totalUsd: number; top: { id: string; name: string; usd: number }[] };
  const [pl, owe] = await Promise.all([call<PL>('profitLoss', { fromTs: from, toTs: to }), call<Owe>('liability')]);
  const T = pl.total;
  const $ = (v: number) => usd(Math.round(v * M), true);
  const line = (label: string, v: number, sub: string, cls = '') => `<tr class="${cls}"><td>${label}<div class="muted small">${sub}</div></td><td class="r num ${v < 0 ? 'neg' : ''}">${$(v)}</td></tr>`;
  const b = pl.budget;
  const used = b.monthUsd ? b.spentUsd / b.monthUsd : 0;
  page(`
    <div class="page-h"><p class="muted">What the casino actually made: players' bets minus their wins (GGR), minus bonuses (NGR), minus payment fees. Real money only. Our own games cost nothing per bet.</p>
      <div class="row-btns"><div class="seg">${[[7, '7 days'], [30, '30 days'], [90, '90 days']].map(([d, l]) => `<button data-pl="${d}" class="${plRange === d ? 'on' : ''}">${l}</button>`).join('')}</div>${can('settings:write') ? '<button class="btn ghost sm" data-mrules>Fees and budget</button>' : ''}<button class="btn ghost sm" data-plcsv>Download CSV</button></div></div>
    <section class="kpis four">
      <div class="kpi"><span>Profit</span><b class="${T.profit! < 0 ? 'neg' : ''}">${$(T.profit!)}</b><span class="delta muted">after bonuses and fees</span></div>
      <div class="kpi"><span>GGR</span><b>${$(T.ggr!)}</b><span class="delta muted">${T.stake ? pct(T.ggr! / T.stake!) : '—'} of ${$(T.stake!)} wagered</span></div>
      <div class="kpi"><span>You owe players now</span><b>${$(owe.totalUsd)}</b><span class="delta muted">if everyone cashed out today</span></div>
      <div class="kpi kpi-act"><span>Bonus budget this month</span><b class="${used > 1 ? 'neg' : ''}">${b.monthUsd ? pct(used) : 'No budget'}</b><span class="delta muted">${$(b.spentUsd)}${b.monthUsd ? ` of ${$(b.monthUsd)}` : ' spent'}</span>${can('settings:write') ? `<button class="btn ${b.monthUsd ? 'ghost' : 'gold'} xs" data-mrules>${b.monthUsd ? 'Change' : 'Set a budget'}</button>` : ''}</div>
    </section>
    <div class="card"><div class="card-h"><h2>Profit day by day</h2><span class="legend"><i style="background:${SERIES[0]}"></i>GGR<i style="background:${SERIES[1]}"></i>Profit<i style="background:${SERIES[3]}"></i>Bonuses</span></div><div class="chart" data-plc></div></div>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>From bets to profit</h2><span class="muted small">Last ${plRange} days</span></div>
        <table class="tbl pl-tbl"><tbody>
          ${line('Wagered', T.stake!, 'Every real-money bet')}
          ${line('Paid out', -T.win!, 'What players won back')}
          ${line('GGR', T.ggr!, 'Gross gaming revenue', 'pl-sum')}
          ${line('Bonuses', -T.bonus!, 'Rakeback, rewards, races, rain and free spin wins')}
          ${line('NGR', T.ngr!, 'Net gaming revenue', 'pl-sum')}
          ${line('Payment fees', -T.fees!, `Card ${pl.rules.cardFeePct}%, crypto ${pl.rules.cryptoFeePct}%`)}
          ${line('Profit', T.profit!, 'What the casino keeps', 'pl-total')}
        </tbody></table>
        <p class="muted small">Cash in: ${$(T.deposits!)} deposited, ${$(T.withdrawals!)} withdrawn.</p></div>
      <div class="card"><div class="card-h"><h2>What you owe players</h2><span class="muted small">Right now</span></div>
        <table class="tbl pl-tbl"><tbody>
          ${line('Player balances', owe.balancesUsd, `${num(owe.holders)} players with money in their balance`)}
          ${line('Withdrawals waiting', owe.pendingWithdrawalsUsd, `${num(owe.pendingWithdrawals)} to approve`)}
          ${line('Prizes not collected', owe.unclaimedPrizesUsd, 'Booster Pack prizes won but not yet redeemed')}
          ${line('Total', owe.totalUsd, 'Keep at least this much in the bank and wallets', 'pl-total')}
        </tbody></table>
        ${owe.top.length ? `<h3 class="pl-h3">Biggest balances</h3><table class="tbl"><tbody>${owe.top.map((x) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.id)}">${esc(x.name)}</a></td><td class="r num">${$(x.usd)}</td></tr>`).join('')}</tbody></table>` : ''}</div>
    </section>
    <div class="card"><div class="card-h"><h2>By game</h2><span class="muted small">GGR, last ${plRange} days</span></div>
      ${pl.games.length ? `<table class="tbl"><thead><tr><th>Game</th><th class="r">Rounds</th><th class="r">Wagered</th><th class="r">GGR</th><th class="r">Hold</th></tr></thead><tbody>${pl.games.map((g) => `<tr><td>${esc(gameName(g.gameId))}</td><td class="r num">${num(g.rounds)}</td><td class="r num">${$(g.stake)}</td><td class="r num ${g.ggr < 0 ? 'neg' : ''}">${$(g.ggr)}</td><td class="r num muted">${g.stake ? pct(g.ggr / g.stake) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No real-money play in this range.</div>'}</div>`);
  const host = document.querySelector<HTMLElement>('[data-plc]');
  if (host) lineChart(host, pl.rows.map((d) => shortDay(d.day)), [{ name: 'GGR', values: pl.rows.map((d) => d.ggr * M), color: SERIES[0]! }, { name: 'Profit', values: pl.rows.map((d) => d.profit * M), color: SERIES[1]! }, { name: 'Bonuses', values: pl.rows.map((d) => d.bonus * M), color: SERIES[3]! }], { fmt: (v) => usd(v, true), name: 'pl' });
  $$('[data-pl]').forEach((x) => x.addEventListener('click', () => ((plRange = Number(x.dataset.pl)), void financePage())));
  $$('[data-mrules]').forEach((x) => x.addEventListener('click', () => moneyRulesDialog(pl.rules, () => void financePage())));
  document.querySelector('[data-plcsv]')?.addEventListener('click', () => {
    const head = 'day,wagered,paid_out,ggr,bonuses,ngr,fees,profit,deposits,withdrawals';
    download(`profit-and-loss-${plRange}d.csv`, [head, ...pl.rows.map((d) => [d.day, d.stake, d.win, d.ggr, d.bonus, d.ngr, d.fees, d.profit, d.deposits, d.withdrawals].join(','))].join('\n'));
  });
}

// ------------------------------------------------------------------ Business (BI)
let biDays = 30;
const BI_RANGES: [number, string][] = [[0, 'Live'], [1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']];
/** Live: today so far, redrawn every 30 seconds while the page is open */
let biLiveTimer: ReturnType<typeof setInterval> | undefined;
function biLive(again: () => void) {
  if (biLiveTimer) clearInterval(biLiveTimer);
  biLiveTimer = undefined;
  if (biDays !== 0) return;
  const here = location.hash;
  biLiveTimer = setInterval(() => (location.hash === here && biDays === 0 ? again() : (clearInterval(biLiveTimer), (biLiveTimer = undefined))), 30_000);
}
const biRangeBar = () => `<div class="seg">${BI_RANGES.map(([d, l]) => `<button data-bid="${d}" class="${biDays === d ? 'on' : ''}${d === 0 ? ' seg-live' : ''}">${d === 0 ? '<i></i>' : ''}${l}</button>`).join('')}</div>`;
const biBindRange = (again: () => void) => {
  $$('[data-bid]').forEach((x) => x.addEventListener('click', () => ((biDays = Number(x.dataset.bid)), again())));
  biLive(again);
};
const b$ = (v: number) => usd(Math.round(v * M), true);
const bPct = (v: number | null | undefined) => (v == null ? '—' : pct(v));
/** change against the period before; `goodUp` says which way is good */
function biDelta(c: number | null, p: number | null, goodUp = true, points = false) {
  if (c == null || p == null) return `<span class="delta muted">no earlier data</span>`;
  if (points) {
    const d = (c - p) * 100;
    if (Math.abs(d) < 0.05) return `<span class="delta muted">same as before</span>`;
    return `<span class="delta ${d > 0 === goodUp ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(1)} pts<small> vs before</small></span>`;
  }
  if (!p) return `<span class="delta muted">${c ? 'new' : 'none before'}</span>`;
  const d = (c - p) / Math.abs(p);
  return `<span class="delta ${d > 0 === goodUp ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(1)}%<small> vs before</small></span>`;
}
/** stats that open a deep dive (trend, splits, spread, top players) when clicked */
const DD_BY_LABEL: Record<string, string> = { NGR: 'ngr', 'Average deposit': 'avgDeposit', 'Average bet': 'avgBet', GGR: 'ggr', Turnover: 'turnover', 'Net deposits': 'netDeposits', 'Active players': 'active', 'Players a day': 'active', 'New sign-ups': 'newPlayers', 'First deposits': 'firstDeposits', 'Sign-up to deposit': 'conversion', 'Rounds per player': 'rounds', 'Games tried': 'games', 'Have deposited': 'depositors', Deposits: 'deposits', 'Have played': 'active' };
const biKpi = (label: string, value: string, delta: string, hint: string, dd = DD_BY_LABEL[label]) =>
  dd ? `<div class="kpi kpi-dd" title="${esc(hint)} · click for the detail" data-dd="${dd}" role="button" tabindex="0"><span>${label}<i class="dd-ic" aria-hidden="true">↗</i></span><b>${value}</b>${delta}</div>` : `<div class="kpi" title="${esc(hint)}"><span>${label}</span><b>${value}</b>${delta}</div>`;
type DeepDive = { metric: string; label: string; fmt: 'usd' | 'usd2' | 'num' | 'pct'; days: number; value: number | null; series: { day: string; value: number | null }[]; splits: Record<string, { key: string; value: number | null; players: number }[]>; dist: { label: string; count: number }[] | null; top: { playerId: string; name: string; value: number; depositUsd: number; turnoverUsd: number; rounds: number; vipLevel: number }[]; bottom: { playerId: string; name: string; value: number }[] };
/** a stat opened up in a pop-up: trend by day, splits, the spread behind it, and the players who make it */
async function deepDive(metric: string, plain = false) {
  // NGR and GGR open "why it moved" first; its button leads here for the trend and splits
  if (!plain && (metric === 'ngr' || metric === 'ggr')) return whyDive(metric);
  const days = biDays === 0 ? 1 : biDays;
  const { panel, close } = modal(`<div class="dd"><p class="muted">Loading…</p></div>`, { wide: true });
  panel.classList.add('dd-panel');
  let r: DeepDive;
  try {
    r = await call<DeepDive>('deepDive', { metric, days });
  } catch (er) {
    close();
    return toast(errMsg(er), 'err');
  }
  const f = (v: number | null) => (v == null ? '—' : r.fmt === 'usd' ? usd(Math.round(v * M), true) : r.fmt === 'usd2' ? `$${v.toFixed(2)}` : r.fmt === 'pct' ? pct(v) : Number.isInteger(v) ? num(v) : String(Math.round(v * 10) / 10));
  const splitName = (by: string, k: string) => (by === 'vip' ? lvName(Number(k)) : by === 'country' ? (k === '??' ? 'Not known' : `${flagOf(k)} ${esc(countryName(k))}`) : esc(k));
  const split = (by: string, label: string) => {
    const rows = (r.splits[by] ?? []).filter((x) => x.value != null);
    const max = Math.max(1e-9, ...rows.map((x) => Math.abs(x.value ?? 0)));
    return `<div class="dd-split"><h4>${label}</h4>${rows.length ? `<div class="cx-bars">${rows.map((x) => `<div><span>${splitName(by, x.key)}</span><i style="width:${(Math.abs(x.value ?? 0) / max) * 100}%"></i><b>${f(x.value)} <small class="muted">${num(x.players)}</small></b></div>`).join('')}</div>` : '<p class="muted small">No data yet.</p>'}</div>`;
  };
  panel.querySelector('.dd')!.innerHTML = `
    <div class="dd-head"><span class="muted small">${days === 1 ? 'Today so far' : `Last ${days} days`}</span><h2>${esc(r.label)}</h2><b class="dd-big">${f(r.value)}</b></div>
    <div class="card dd-card"><div class="card-h"><h3>By day</h3></div><div class="chart" data-ddc></div></div>
    <div class="dd-grid">${split('vip', 'By VIP level')}${split('device', 'By device')}${split('country', 'By country')}${split('source', 'By where they came from')}</div>
    ${r.dist ? `<div class="card dd-card"><div class="card-h"><h3>${r.metric === 'avgDeposit' ? 'Deposit sizes' : r.metric === 'avgBet' ? 'Bet sizes' : r.metric === 'rounds' ? 'Rounds per player' : 'Games per player'}</h3><span class="muted small">How many fall in each band</span></div><div class="chart" data-ddd></div></div>` : ''}
    <div class="card dd-card"><div class="card-h"><h3>${r.metric === 'ggr' ? 'Players bringing in the most' : 'The players behind it'}</h3></div>${r.top.length ? `<table class="tbl"><thead><tr><th>Player</th><th>VIP</th><th class="r">${esc(r.label)}</th><th class="r">Deposited</th><th class="r">Turnover</th><th class="r">Rounds</th></tr></thead><tbody>${r.top.map((x) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.playerId)}" data-ddclose>${esc(x.name)}</a></td><td>${esc(lvName(x.vipLevel))}</td><td class="r num"><b>${f(x.value)}</b></td><td class="r num">${usd(Math.round(x.depositUsd * M), true)}</td><td class="r num">${usd(Math.round(x.turnoverUsd * M), true)}</td><td class="r num">${num(x.rounds)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted cx-empty">No players in this period yet.</p>'}
      ${r.bottom.length ? `<h4 class="dd-sub">Biggest winners (cost the casino)</h4><table class="tbl"><tbody>${r.bottom.map((x) => `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.playerId)}" data-ddclose>${esc(x.name)}</a></td><td class="r num neg">${f(x.value)}</td></tr>`).join('')}</tbody></table>` : ''}</div>
    <div class="lo-btns"><a class="lo-cancel dd-link" href="#/breakdown" data-ddclose>Open in Breakdown</a><button class="lo-go" data-x>Close</button></div>`;
  lineChart(panel.querySelector<HTMLElement>('[data-ddc]')!, r.series.map((x) => shortDay(x.day)), [{ name: r.label, values: r.series.map((x) => x.value), color: SERIES[0]! }], { fmt: (v) => f(v), height: 200, name: r.label });
  if (r.dist) barChart(panel.querySelector<HTMLElement>('[data-ddd]')!, r.dist.map((x) => ({ label: x.label, value: x.count })), { fmt: (v) => num(v), axisFmt: (v) => (Number.isInteger(v) ? num(v) : ''), name: 'Count', height: 180 });
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelectorAll('[data-ddclose]').forEach((a) => a.addEventListener('click', () => close()));
}
// ------------------------------------------------------------------ why NGR and GGR moved
type Why = {
  days: number; from: number; to: number;
  cur: WhySide; prev: WhySide;
  bonusTypes: { type: string; cur: number; prev: number; claims: number; players: number }[];
  games: { gameId: string; stake: number; ggr: number; expGgr: number; prevStake: number; prevGgr: number; rounds: number; players: number }[];
  bonusPlayers: { id: string; name: string; bonus: number; ggr: number }[];
  players: number; top10Share: number | null;
  daily: { day: string; ggr: number; bonus: number }[];
};
type WhySide = { stake: number; win: number; expected: number; ggr: number; expGgr: number; rounds: number; bonus: number; ngr: number };
/** a healthy bonus bill is under about 30% of GGR; over 35% is too much (the Bonus cost page uses the same line) */
const BONUS_OK = 0.3, BONUS_HIGH = 0.35;
const sgn$ = (v: number) => `${v >= 0 ? '+' : '−'}${b$(Math.abs(v))}`;
const bonusName = (t: string) => (t === 'free-spins' ? 'Free spins' : BONUS_NAMES[t] ?? t.replace(/[-_]/g, ' ').replace(/^./, (x) => x.toUpperCase()));
/** a walk from last period's number to this one, step by step: each step's bar runs from where the total was to where it went */
function bridge(steps: { label: string; v: number; kind: 'start' | 'step' | 'end'; note?: string }[]) {
  let run = 0;
  const pts = steps.map((x) => {
    const a = x.kind === 'step' ? run : 0;
    const b = x.kind === 'step' ? run + x.v : x.v;
    run = x.kind === 'step' ? b : x.v;
    return { ...x, a, b };
  });
  const lo = Math.min(0, ...pts.flatMap((x) => [x.a, x.b])), hi = Math.max(0, ...pts.flatMap((x) => [x.a, x.b])), span = hi - lo || 1;
  const X = (v: number) => ((v - lo) / span) * 100;
  return `<div class="wb">${pts.map((x) => {
    const l = Math.min(X(x.a), X(x.b)), w = Math.max(0.6, Math.abs(X(x.b) - X(x.a)));
    const cls = x.kind !== 'step' ? 'tot' : x.v >= 0 ? 'up' : 'down';
    return `<div class="wb-r ${cls}"><span class="wb-l">${esc(x.label)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span><span class="wb-t"><i class="wb-0" style="left:${X(0)}%"></i><i class="wb-b" style="left:${l}%;width:${w}%"></i></span><b class="wb-v">${x.kind === 'step' ? sgn$(x.v) : b$(x.v)}</b></div>`;
  }).join('')}</div>`;
}
const finding = (tone: 'bad' | 'warn' | 'good' | 'info', html: string) => `<li class="wf ${tone}"><i aria-hidden="true"></i><span>${html}</span></li>`;
async function whyDive(metric: 'ngr' | 'ggr') {
  const days = biDays === 0 ? 1 : biDays;
  const { panel, close } = modal(`<div class="dd"><p class="muted">Loading…</p></div>`, { wide: true });
  panel.classList.add('dd-panel');
  let r: Why;
  try {
    r = await call<Why>('revenueWhy', { days });
  } catch (er) {
    close();
    return toast(errMsg(er), 'err');
  }
  const c = r.cur, p = r.prev;
  const span = days === 1 ? 'Today so far, against yesterday' : `Last ${days} days, against the ${days} days before`;
  const hold = (x: WhySide) => (x.stake ? x.ggr / x.stake : null), expHold = (x: WhySide) => (x.stake ? x.expGgr / x.stake : null);
  const luck = c.ggr - c.expGgr, luckPrev = p.ggr - p.expGgr;
  const findings: string[] = [];
  let body = '';
  if (metric === 'ngr') {
    const share = c.ggr > 0 ? c.bonus / c.ggr : null;
    // what moved NGR, biggest first: GGR, then each bonus type (a cost going up takes NGR down)
    const moves = [{ label: 'GGR', v: c.ggr - p.ggr }, ...r.bonusTypes.map((t) => ({ label: bonusName(t.type), v: -(t.cur - t.prev) }))].filter((x) => Math.abs(x.v) >= 0.5).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    if (c.ggr <= 0) findings.push(finding('bad', `<b>GGR was ${b$(c.ggr)}</b>: players won more than they bet, so every bonus (${b$(c.bonus)}) pushed NGR further below zero.`));
    else if (share != null && share > BONUS_HIGH) findings.push(finding('bad', `<b>Bonuses cost ${pct(share)} of GGR.</b> A healthy level is under ${pct(BONUS_OK)}, so bonus cost is the main reason NGR is ${c.ngr < 0 ? 'negative' : 'low'}.`));
    else if (share != null && share > BONUS_OK) findings.push(finding('warn', `<b>Bonuses cost ${pct(share)} of GGR</b>, a little over the healthy ${pct(BONUS_OK)}. Worth watching.`));
    else if (share != null) findings.push(finding('good', `<b>Bonuses cost ${pct(share)} of GGR</b>, inside the healthy ${pct(BONUS_OK)}. Bonus cost isn't the problem.`));
    const top = r.bonusTypes[0];
    if (top && c.bonus > 0 && top.cur / c.bonus >= 0.4) findings.push(finding(top.cur / c.bonus >= 0.6 ? 'warn' : 'info', `<b>${esc(bonusName(top.type))} is ${pct(top.cur / c.bonus)} of all bonus cost</b> (${b$(top.cur)}${top.players ? ` to ${num(top.players)} player${top.players === 1 ? '' : 's'}` : ''}). Tuning it moves NGR most.`));
    const up = [...r.bonusTypes].sort((a, b) => b.cur - b.prev - (a.cur - a.prev))[0];
    if (up && up.cur - up.prev >= Math.max(10, c.bonus * 0.15)) findings.push(finding('warn', `<b>${esc(bonusName(up.type))} cost ${b$(up.cur - up.prev)} more</b> than the period before (${b$(up.prev)} → ${b$(up.cur)}).`));
    if (Math.abs(c.ggr - p.ggr) >= Math.max(10, Math.abs(c.ngr - p.ngr) * 0.3)) findings.push(finding(c.ggr >= p.ggr ? 'good' : 'warn', `<b>GGR ${c.ggr >= p.ggr ? 'rose' : 'fell'} ${b$(Math.abs(c.ggr - p.ggr))}.</b> ${Math.abs(luck - luckPrev) > Math.abs(c.ggr - p.ggr) * 0.5 ? `Mostly luck: players won ${luck < 0 ? `${b$(-luck)} more` : `${b$(luck)} less`} than the games' maths expects this period. It evens out over time.` : `Mostly turnover: ${b$(c.stake)} bet against ${b$(p.stake)} before.`} See GGR for the detail.`));
    const hunters = r.bonusPlayers.filter((x) => x.bonus > Math.max(0, x.ggr));
    if (hunters.length) findings.push(finding(hunters.length >= 3 ? 'bad' : 'warn', `<b>${hunters.length} of the ${r.bonusPlayers.length} biggest bonus receivers got more in bonuses than they lost to the casino</b> (${b$(hunters.reduce((a, x) => a + x.bonus - Math.max(0, x.ggr), 0))} more in all). Check how they use bonuses.`));
    body = `
      <div class="card dd-card"><div class="card-h"><h3>From last period's NGR to this one</h3><span class="muted small">What added to NGR and what took from it, biggest first</span></div>
        ${bridge([{ label: 'NGR before', v: p.ngr, kind: 'start' }, ...moves.map((m) => ({ label: m.label === 'GGR' ? 'GGR change' : m.label, v: m.v, kind: 'step' as const, note: m.label === 'GGR' ? '' : m.v < 0 ? 'cost more' : 'cost less' })), { label: 'NGR now', v: c.ngr, kind: 'end' }])}</div>
      <div class="card dd-card"><div class="card-h"><h3>Bonus cost by type</h3><span class="muted small">Total ${b$(c.bonus)}${c.ggr > 0 ? ` · ${pct(c.bonus / c.ggr)} of GGR` : ''}</span></div>
        ${r.bonusTypes.length ? `<table class="tbl"><thead><tr><th>Bonus</th><th class="r">This period</th><th class="r">Before</th><th class="r">Change</th><th class="r">Of GGR</th><th class="r">Players</th><th class="r">Per player</th></tr></thead><tbody>${r.bonusTypes.map((t) => {
          const d = t.cur - t.prev;
          return `<tr><td><b>${esc(bonusName(t.type))}</b></td><td class="r num">${b$(t.cur)}</td><td class="r num muted">${b$(t.prev)}</td><td class="r num ${d > 0.5 ? 'neg' : d < -0.5 ? 'pos' : 'muted'}">${Math.abs(d) < 0.5 ? '—' : sgn$(d)}</td><td class="r num ${c.ggr > 0 && t.cur / c.ggr > 0.15 ? 'neg' : ''}">${c.ggr > 0 ? pct(t.cur / c.ggr) : '—'}</td><td class="r num">${num(t.players)}</td><td class="r num">${t.players ? b$(t.cur / t.players) : '—'}</td></tr>`;
        }).join('')}</tbody></table>` : '<div class="empty small">No bonuses in either period.</div>'}</div>
      <div class="card dd-card"><div class="card-h"><h3>GGR against bonus cost, day by day</h3></div><div class="chart" data-why-c></div></div>
      <div class="card dd-card"><div class="card-h"><h3>Who received the most</h3><span class="muted small">Against the GGR they brought in</span></div>
        ${r.bonusPlayers.length ? `<table class="tbl"><thead><tr><th>Player</th><th class="r">Bonus</th><th class="r">Their GGR</th><th class="r">Net to the casino</th></tr></thead><tbody>${r.bonusPlayers.map((x) => {
          const net = x.ggr - x.bonus;
          return `<tr><td><a class="lnk" href="#/players/${encodeURIComponent(x.id)}" data-ddclose>${esc(x.name)}</a>${net < 0 ? ' <span class="pill bad">costs more than they bring</span>' : ''}</td><td class="r num">${b$(x.bonus)}</td><td class="r num">${b$(x.ggr)}</td><td class="r num ${net < 0 ? 'neg' : 'pos'}">${sgn$(net)}</td></tr>`;
        }).join('')}</tbody></table>` : '<div class="empty small">No bonuses paid in this period.</div>'}</div>`;
  } else {
    const dStake = c.stake - p.stake;
    const turnoverFx = (expHold(p) ?? 0) * dStake;
    const mathsFx = c.stake * ((expHold(c) ?? 0) - (expHold(p) ?? 0));
    const luckFx = luck - luckPrev;
    if (c.expGgr && Math.abs(luck) >= Math.max(10, Math.abs(c.expGgr) * 0.1)) findings.push(finding(luck < 0 ? 'warn' : 'info', luck < 0 ? `<b>Players won ${b$(-luck)} more than the games' maths expects.</b> GGR would have been ${b$(c.expGgr)}. That's luck (variance), not a broken game, and it evens out over time.` : `<b>The casino won ${b$(luck)} more than the maths expects.</b> GGR at the expected rate would be ${b$(c.expGgr)}, so don't plan on this level.`));
    if (p.stake && Math.abs(dStake / p.stake) >= 0.1) findings.push(finding(dStake > 0 ? 'good' : 'warn', `<b>Turnover ${dStake > 0 ? 'rose' : 'fell'} ${pct(Math.abs(dStake / p.stake))}</b> (${b$(p.stake)} → ${b$(c.stake)}): about ${sgn$(turnoverFx)} of GGR at the expected margin.`));
    const h = hold(c), eh = expHold(c);
    if (h != null && eh != null) findings.push(finding(h >= eh ? 'good' : 'info', `<b>Hold was ${pct(h)}</b> of everything bet, against ${pct(eh)} the games' maths expects.`));
    const losers = r.games.filter((g) => g.ggr < -1).sort((a, b) => a.ggr - b.ggr);
    if (losers.length) findings.push(finding('warn', `<b>${losers.length === 1 ? `${esc(gameName(losers[0]!.gameId))} paid out more than it took` : `${losers.length} games paid out more than they took`}</b> (${losers.slice(0, 3).map((g) => `${esc(gameName(g.gameId))} ${b$(g.ggr)}`).join(', ')}). ${losers.every((g) => g.expGgr > 0) ? 'Their maths still expects a profit, so it is luck so far.' : ''}`));
    if (r.top10Share != null && r.top10Share >= 0.5) findings.push(finding('info', `<b>The top 10 players made ${pct(r.top10Share)} of GGR</b> (of ${num(r.players)} who played). A few big players swing it either way.`));
    const gamesSorted = [...r.games].sort((a, b) => Math.abs(b.ggr - b.prevGgr) - Math.abs(a.ggr - a.prevGgr));
    body = `
      <div class="card dd-card"><div class="card-h"><h3>From last period's GGR to this one</h3><span class="muted small">How much came from betting more or less, the games' maths, and luck</span></div>
        ${bridge([{ label: 'GGR before', v: p.ggr, kind: 'start' }, { label: 'Turnover', v: turnoverFx, kind: 'step', note: `${b$(p.stake)} → ${b$(c.stake)} bet` }, { label: "Games' maths", v: mathsFx, kind: 'step', note: `expected margin ${bPct(expHold(p))} → ${bPct(expHold(c))}` }, { label: 'Luck', v: luckFx, kind: 'step', note: 'wins against what the maths expects' }, { label: 'GGR now', v: c.ggr, kind: 'end' }])}</div>
      <div class="card dd-card"><div class="card-h"><h3>By game</h3><span class="muted small">Biggest change first</span></div>
        ${gamesSorted.length ? `<table class="tbl"><thead><tr><th>Game</th><th class="r">Turnover</th><th class="r">GGR</th><th class="r">Expected</th><th class="r">Luck</th><th class="r">Before</th><th class="r">Change</th></tr></thead><tbody>${gamesSorted.slice(0, 30).map((g) => {
          const lk = g.ggr - g.expGgr, d = g.ggr - g.prevGgr;
          return `<tr><td><b>${esc(gameName(g.gameId))}</b><div class="muted small">${num(g.players)} players · ${num(g.rounds)} rounds</div></td><td class="r num">${b$(g.stake)}</td><td class="r num ${g.ggr < 0 ? 'neg' : ''}">${b$(g.ggr)}</td><td class="r num muted">${b$(g.expGgr)}</td><td class="r num ${lk < -1 ? 'neg' : lk > 1 ? 'pos' : 'muted'}">${Math.abs(lk) < 1 ? '—' : sgn$(lk)}</td><td class="r num muted">${b$(g.prevGgr)}</td><td class="r num ${d < -1 ? 'neg' : d > 1 ? 'pos' : 'muted'}">${Math.abs(d) < 1 ? '—' : sgn$(d)}</td></tr>`;
        }).join('')}</tbody></table>` : '<div class="empty small">No real-money play in either period.</div>'}</div>
      <div class="card dd-card"><div class="card-h"><h3>GGR day by day</h3></div><div class="chart" data-why-c></div></div>`;
  }
  const now = metric === 'ngr' ? c.ngr : c.ggr, before = metric === 'ngr' ? p.ngr : p.ggr;
  panel.querySelector('.dd')!.innerHTML = `
    <div class="dd-head"><span class="muted small">${span}</span><h2>${metric === 'ngr' ? 'Why NGR moved' : 'What drove GGR'}</h2><b class="dd-big ${now < 0 ? 'neg' : ''}">${b$(now)}</b>${biDelta(now, before)}</div>
    <div class="card dd-card wf-card"><div class="card-h"><h3>What we found</h3></div>${findings.length ? `<ul class="wfl">${findings.join('')}</ul>` : '<p class="muted small">Nothing stands out: this period looks like the one before.</p>'}</div>
    ${body}
    <div class="lo-btns">${metric === 'ngr' ? '<a class="lo-cancel dd-link" href="#/bonuscost" data-ddclose>Open Bonus cost</a>' : '<button class="lo-cancel" data-why-dd>Trend and splits</button>'}<button class="lo-go" data-x>Close</button></div>`;
  const host = panel.querySelector<HTMLElement>('[data-why-c]');
  if (host) {
    const labels = r.daily.map((x) => shortDay(x.day));
    lineChart(host, labels, metric === 'ngr'
      ? [{ name: 'GGR', values: r.daily.map((x) => x.ggr), color: SERIES[2]! }, { name: 'Bonus cost', values: r.daily.map((x) => x.bonus), color: SERIES[4]! }, { name: 'NGR', values: r.daily.map((x) => x.ggr - x.bonus), color: SERIES[1]!, dashed: true }]
      : [{ name: 'GGR', values: r.daily.map((x) => x.ggr), color: SERIES[2]! }], { fmt: (v) => b$(v), height: 200, name: metric === 'ngr' ? 'GGR and bonus' : 'GGR' });
  }
  panel.querySelector('[data-x]')!.addEventListener('click', close);
  panel.querySelector('[data-why-dd]')?.addEventListener('click', () => (close(), void deepDive('ggr', true)));
  panel.querySelectorAll('[data-ddclose]').forEach((a) => a.addEventListener('click', () => close()));
}
// any stat card with data-dd opens its deep dive
document.addEventListener('click', (e) => {
  const k = (e.target as HTMLElement).closest<HTMLElement>('[data-dd]');
  if (k) void deepDive(k.dataset.dd!);
});
document.addEventListener('keydown', (e) => {
  const k = (e.target as HTMLElement).closest?.<HTMLElement>('[data-dd]');
  if (k && (e.key === 'Enter' || e.key === ' ')) (e.preventDefault(), void deepDive(k.dataset.dd!));
});
const biPeriod = (r: BiReport) => (biDays === 0 ? `Live: today so far, updated ${new Date(r.at).toLocaleTimeString('en-GB')} and every 30 seconds` : r.days === 1 ? 'Today so far, against yesterday' : `Last ${r.days} days, against the ${r.days} days before`);

/** minutes as a short duration: 45 min, 3.2 h, 2.5 days */
const dur = (m: number | null) => (m == null ? '—' : m < 90 ? `${Math.max(1, Math.round(m))} min` : m < 48 * 60 ? `${(m / 60).toFixed(1)} h` : `${(m / 1440).toFixed(1)} days`);

async function ceoPage() {
  title('Performance');
  const [r, ev] = await Promise.all([
    call<BiReport>('biReport', { days: biDays === 0 ? 1 : biDays, live: biDays === 0 }),
    call<{ total: number; players: number; counts: Record<string, number>; hourly: { hour: number; groups: Record<string, number>; players: number }[] }>('eventCounts', { hours: 24 }).catch(() => null),
  ]);
  const c = r.cur, p = r.prev;
  const kindRows = r.splits.kind;
  const phone = kindRows.find((x) => x.key === 'Phone')?.players ?? 0;
  const known = kindRows.filter((x) => x.key !== 'Not known yet').reduce((a, x) => a + x.players, 0);
  const health = (label: string, value: string, note: string, warn = false) => `<tr><td>${label}<div class="muted small">${note}</div></td><td class="r num ${warn ? 'neg' : ''}">${value}</td></tr>`;
  page(`
    <div class="page-h"><p class="muted">${biPeriod(r)}. Real money in our own casino. Figures refresh every five minutes.</p>
      <div class="row-btns">${biRangeBar()}<button class="btn ghost sm" data-bicsv>${ic('download')}Download CSV</button></div></div>
    <section class="kpis five">
      ${biKpi('NGR', b$(c.ngr), biDelta(c.ngr, p.ngr), 'Net gaming revenue: GGR minus every bonus')}
      ${biKpi('GGR', b$(c.ggr), biDelta(c.ggr, p.ggr), 'Gross gaming revenue: real-money bets minus wins')}
      ${biKpi('Hold', bPct(c.hold), biDelta(c.hold, p.hold, true, true), 'GGR as a share of everything wagered')}
      ${biKpi('Turnover', b$(c.stake), biDelta(c.stake, p.stake), 'Everything wagered with real money')}
      ${biKpi('Net deposits', b$(c.netDeposits), biDelta(c.netDeposits, p.netDeposits), 'Deposits minus withdrawals paid')}
    </section>
    <section class="kpis five">
      ${biKpi('Active players', num(c.actives), biDelta(c.actives, p.actives), 'Played with real money in the period')}
      ${biKpi('Players a day', num(c.dau), biDelta(c.dau, p.dau), 'Average real-money players per day')}
      ${biKpi('New sign-ups', num(c.signups), biDelta(c.signups, p.signups), 'Accounts registered in the period')}
      ${biKpi('First deposits', num(c.ftds), biDelta(c.ftds, p.ftds), 'Players who deposited for the first time (FTDs)')}
      ${biKpi('Sign-up to deposit', bPct(r.conversion), '<span class="delta muted">new players who deposited</span>', 'Of this period’s sign-ups, how many have deposited')}
    </section>
    ${biFunnel(r)}
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Revenue by day</h2><span class="legend"><i style="background:${SERIES[0]}"></i>GGR<i style="background:${SERIES[1]}"></i>NGR</span></div><div class="chart" data-bi-rev></div></div>
      <div class="card"><div class="card-h"><h2>Hold by day</h2><span class="legend"><i style="background:${SERIES[2]}"></i>Hold<i style="background:${SERIES[5]}"></i>Expected</span></div><div class="chart" data-bi-hold></div></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Players and deposits by day</h2><span class="legend"><i style="background:${SERIES[0]}"></i>Players<i style="background:${SERIES[3]}"></i>Deposits</span></div><div class="chart" data-bi-dau></div></div>
      <div class="card"><div class="card-h"><h2>Unit economics</h2><span class="muted small">${r.days === 1 ? 'Today' : `Last ${r.days} days`}</span></div>
        <table class="tbl pl-tbl"><tbody>
          ${health('Revenue per active player', b$(c.arpu), 'GGR ÷ active players (ARPU)')}
          ${health('Revenue per paying player', b$(c.arppu), 'GGR ÷ players who deposited (ARPPU)')}
          ${health('Value of a depositor', b$(r.ltv), `Average net revenue from each of ${num(r.depositorsEver)} depositors, all time (LTV)`)}
          ${health('Average deposit', b$(c.avgDeposit), `${num(c.depositsN)} deposits from ${num(c.depositors)} players`)}
          ${health('Average bet', b$(c.avgBet), `${num(c.rounds)} real-money rounds`)}
          ${health('Bonus cost', bPct(c.bonusShare), `${b$(c.bonus)} of GGR given back as bonuses`, (c.bonusShare ?? 0) > 0.35)}
        </tbody></table></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Health checks</h2><span class="muted small">What to keep an eye on</span></div>
        <table class="tbl pl-tbl"><tbody>
          ${health('Realised RTP', bPct(c.rtp), `Games are set to pay back ${bPct(c.theo)}. A gap over 2 points over a long period is worth a look.`, c.rtp != null && c.theo != null && c.rtp - c.theo > 0.02)}
          ${health('Players who come back', `${bPct(r.retention.d1)} · ${bPct(r.retention.d7)} · ${bPct(r.retention.d30)}`, 'After 1, 7 and 30 days (last 8 weeks of sign-ups)')}
          ${health('Stickiness', bPct(c.stickiness), 'Players a day ÷ active players in the period (DAU/MAU)')}
          ${health('Top 10 players’ share', bPct(r.concentration.top10), `Of all-time net revenue, across ${num(r.concentration.payers)} players who lost overall. Above 50% means a few players carry the casino.`, r.concentration.top10 > 0.5)}
          ${health('You owe players', b$(r.owe.totalUsd), `Balances ${b$(r.owe.balancesUsd)}, withdrawals waiting ${b$(r.owe.pendingWithdrawalsUsd)}`)}
          ${health('Paid by card', bPct(c.cardShare), 'Share of deposits by card; the rest is crypto')}
          ${health('On a phone', known ? pct(phone / known) : '—', 'Of active players whose device we know')}
        </tbody></table></div>
      <div class="card"><div class="card-h"><h2>Where players came from</h2><a class="lnk small" href="#/bidevices">Players & devices →</a></div>
        ${biTable(r.splits.source, 'Source', (k) => esc(k))}</div>
    </section>
    ${ev ? `<section class="cols2">
      <div class="card"><div class="card-h"><h2>Activity, last 24 hours</h2><span class="legend">${['Play', 'Money', 'Account', 'Loyalty'].map((g, i) => `<i style="background:${SERIES[i]}"></i>${g}`).join('')}</span></div><div class="chart" data-bi-ev></div><p class="muted small">${num(ev.total)} things players did, by ${num(ev.players)} players. <a class="lnk" href="#/events">Open Activity →</a></p></div>
      <div class="card"><div class="card-h"><h2>Players on the site by hour</h2><span class="muted small">Last 24 hours</span></div><div class="chart" data-bi-evp></div></div>
    </section>` : ''}
    <div class="card"><div class="card-h"><h2>Games</h2><span class="muted small">Real money, ${r.days === 1 ? 'today' : `last ${r.days} days`}</span></div>
      ${r.games.length ? `<table class="tbl"><thead><tr><th>Game</th><th class="r">Players</th><th class="r">Rounds</th><th class="r">Turnover</th><th class="r">GGR</th><th class="r">Hold</th><th class="r">Share of GGR</th></tr></thead><tbody>${r.games.map((g) => `<tr><td>${esc(gameName(g.gameId))}</td><td class="r num">${num(g.players)}</td><td class="r num">${num(g.rounds)}</td><td class="r num">${b$(g.stake)}</td><td class="r num ${g.ggr < 0 ? 'neg' : ''}">${b$(g.ggr)}</td><td class="r num">${bPct(g.hold)}</td><td class="r num">${bPct(g.share)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted empty">No real-money play in this period yet.</p>'}</div>
    ${!ONE_OP && r.partners.length ? `<div class="card"><div class="card-h"><h2>Our games on partner casinos</h2><span class="muted small">Their players' play; their revenue, not ours</span></div><table class="tbl"><thead><tr><th>Partner</th><th class="r">Turnover</th><th class="r">Their GGR</th></tr></thead><tbody>${r.partners.map((x) => `<tr><td>${esc(x.operatorId)}</td><td class="r num">${b$(x.stake)}</td><td class="r num">${b$(x.ggr)}</td></tr>`).join('')}</tbody></table></div>` : ''}`);
  const labels = r.series.map((d) => shortDay(d.day));
  const h1 = document.querySelector<HTMLElement>('[data-bi-rev]');
  if (h1) lineChart(h1, labels, [{ name: 'GGR', values: r.series.map((d) => d.ggr * M), color: SERIES[0]! }, { name: 'NGR', values: r.series.map((d) => d.ngr * M), color: SERIES[1]! }], { fmt: (v) => usd(v, true), name: 'Revenue by day' });
  const h2 = document.querySelector<HTMLElement>('[data-bi-hold]');
  if (h2) lineChart(h2, labels, [{ name: 'Hold', values: r.series.map((d) => (d.hold == null ? null : d.hold * 100)), color: SERIES[2]! }, { name: 'Expected', values: r.series.map(() => (c.theo == null ? null : (1 - c.theo) * 100)), color: SERIES[5]!, dashed: true }], { fmt: (v) => `${v.toFixed(1)}%`, name: 'Hold by day' });
  const h3 = document.querySelector<HTMLElement>('[data-bi-dau]');
  if (h3) barChart(h3, r.series.map((d) => ({ label: shortDay(d.day), value: d.dau, sub: `deposits ${b$(d.deposits)}` })), { fmt: (v) => num(v), name: 'Players by day' });
  if (ev) {
    const hl = ev.hourly.map((h) => `${String(new Date(h.hour).getHours()).padStart(2, '0')}:00`);
    const e1 = document.querySelector<HTMLElement>('[data-bi-ev]');
    if (e1) lineChart(e1, hl, ['Play', 'Money', 'Account', 'Loyalty'].map((g, i) => ({ name: g, values: ev.hourly.map((h) => h.groups[g] ?? 0), color: SERIES[i]! })), { fmt: (v) => num(v), name: 'Activity by hour' });
    const e2 = document.querySelector<HTMLElement>('[data-bi-evp]');
    if (e2) barChart(e2, ev.hourly.map((h, i) => ({ label: hl[i]!, value: h.players })), { fmt: (v) => num(v), axisFmt: (v) => (Number.isInteger(v) ? num(v) : ''), name: 'Players by hour' });
  }
  biBindRange(() => void ceoPage());
  document.querySelector('[data-bicsv]')?.addEventListener('click', () => {
    const head = 'day,turnover,ggr,ngr,hold,players,deposits';
    download(`business-${r.days}d.csv`, [head, ...r.series.map((d) => [d.day, d.stake, d.ggr, d.ngr, d.hold == null ? '' : (d.hold * 100).toFixed(2), d.dau, d.deposits].join(','))].join('\n'));
  });
}

/** landing to playing: each step with how many got there, the share of everyone who landed, and the drop from the step before */
function biFunnel(r: BiReport) {
  const f = r.funnel, t = r.timing;
  const steps: [string, number, string][] = [
    ['Landed on the site', f.landed, `${num(f.returning)} came back more than once`],
    ['Played a demo game', f.demo, 'Signed out, play money'],
    ['Opened sign-up', f.registerOpen, ''],
    ['Signed up', f.signedUp, ''],
    ['First deposit', f.deposited, ''],
    ['Played for real', f.playedReal, ''],
  ];
  const max = Math.max(1, f.landed);
  // each step against the one before: how many made it, and how many dropped off there
  const rows = steps
    .map(([label, n, note], i) => {
      const prev = i ? steps[i - 1]![1] : 0;
      const lost = i && prev ? Math.max(0, prev - n) : 0;
      const sub = i && prev ? `<em>${pct(n / prev)} of the step before${lost ? ` · <span class="fn-drop">${num(lost)} dropped off (${pct(lost / prev)})</span>` : ''}</em>` : note ? `<em>${esc(note)}</em>` : '';
      return `<div class="fn-row"><span class="fn-l"><b>${label}</b>${sub}</span><span class="fn-bar"><i style="width:${Math.max(n ? 1.5 : 0, (n / max) * 100)}%"></i></span><span class="fn-n"><b>${num(n)}</b><small>${f.landed ? pct(n / f.landed) : '—'}</small></span></div>`;
    })
    .join('');
  // the biggest drop between two steps: where the most players are lost
  let worst = { at: '', lost: 0, share: 0 };
  steps.forEach(([label, n], i) => {
    const prev = i ? steps[i - 1]![1] : 0;
    if (i && prev && prev - n > worst.lost) worst = { at: `${steps[i - 1]![0]} → ${label}`, lost: prev - n, share: (prev - n) / prev };
  });
  const tm = (label: string, k: 'landToSignup' | 'signupToFtd' | 'ftdToPlay' | 'signupToPlay', hint: string) => `<div class="kpi" title="${esc(hint)}"><span>${label}</span><b>${dur(t[k])}</b><span class="delta muted">${t.n[k] ? `typical (median) of ${num(t.n[k])} · average ${dur(t.avg?.[k] ?? null)}` : 'no one yet'}</span></div>`;
  return `<section class="cols2 bi-fn">
      <div class="card"><div class="card-h"><h2>From landing to playing</h2><span class="muted small">Everyone who first landed ${r.days === 1 ? 'today' : `in the last ${r.days} days`}, signed in or not</span></div>${rows}
        ${worst.lost ? `<p class="fn-worst">Biggest drop-off: <b>${esc(worst.at)}</b>, ${num(worst.lost)} players (${pct(worst.share)}).</p>` : ''}</div>
      <div class="card"><div class="card-h"><h2>Where visitors came from</h2><a class="lnk small" href="#/bigeo">Countries →</a></div>${visitTable(r.visits.source, 'Source', esc)}</div>
    </section>
    <section class="kpis five">
      <div class="kpi" title="Visitors who came once and left without playing a demo, opening sign-up or signing up"><span>Bounce rate</span><b>${f.landed ? pct(f.bounced / f.landed) : '—'}</b><span class="delta muted">${f.landed ? `${num(f.bounced)} of ${num(f.landed)} left without doing anything` : 'no visitors yet'}</span></div>
      ${tm('Landing to sign-up', 'landToSignup', 'From first landing on the site to creating an account')}
      ${tm('Sign-up to first deposit', 'signupToFtd', 'From creating an account to the first deposit')}
      ${tm('First deposit to first game', 'ftdToPlay', 'From the first deposit to the first real-money round')}
      ${tm('Sign-up to first real game', 'signupToPlay', 'From creating an account to the first real-money round')}
    </section>`;
}
/** visitors by source, country or device: how many landed, signed up and deposited */
function visitTable(rows: BiReport['visits']['source'], head: string, label: (k: string) => string, limit = 12) {
  if (!rows.length) return '<p class="muted empty">No visitors in this period yet. Visits are counted from today on.</p>';
  return `<table class="tbl bi-tbl"><thead><tr><th>${head}</th><th class="r">Visitors</th><th class="r">Signed up</th><th class="r">Deposited</th><th class="r">Converted</th></tr></thead><tbody>${rows
    .slice(0, limit)
    .map((x) => `<tr><td>${label(x.key)}</td><td class="r num">${num(x.visitors)}</td><td class="r num">${num(x.signups)}</td><td class="r num">${num(x.ftds)}</td><td class="r num">${x.visitors ? pct(x.ftds / x.visitors) : '—'}</td></tr>`)
    .join('')}</tbody></table>`;
}

/** one split as a table: players, share, new, depositors, deposits in the period, lifetime value */
function biTable(rows: BiReport['splits']['kind'], head: string, label: (k: string) => string, limit = 50) {
  if (!rows.length) return '<p class="muted empty">No active players in this period yet.</p>';
  const total = rows.reduce((a, x) => a + x.players, 0);
  return `<table class="tbl bi-tbl"><thead><tr><th>${head}</th><th class="r">Players</th><th class="bi-share-h">Share</th><th class="r">New</th><th class="r">Deposited</th><th class="r">Deposits</th><th class="r" title="Net revenue from these players, all time">Value</th></tr></thead><tbody>${rows
    .slice(0, limit)
    .map((x) => `<tr><td>${label(x.key)}</td><td class="r num">${num(x.players)}</td><td class="bi-share"><i style="width:${Math.round((x.players / total) * 100)}%"></i><span>${pct(x.players / total)}</span></td><td class="r num">${num(x.newPlayers)}</td><td class="r num">${num(x.depositors)}</td><td class="r num">${b$(x.depositsUsd)}</td><td class="r num ${x.valueUsd < 0 ? 'neg' : ''}">${b$(x.valueUsd)}</td></tr>`)
    .join('')}</tbody></table>`;
}

async function biDevicesPage(tabs = '') {
  title('Audience');
  const r = await call<BiReport>('biReport', { days: biDays === 0 ? 1 : biDays, live: biDays === 0 });
  const k = r.splits.kind;
  const known = k.filter((x) => x.key !== 'Not known yet').reduce((a, x) => a + x.players, 0);
  const share = (key: string) => (known ? pct((k.find((x) => x.key === key)?.players ?? 0) / known) : '—');
  page(`
    ${tabs}<div class="page-h"><p class="muted">What players use: phone, computer or tablet, the system and the browser. Active players only: anyone who played or visited in the period (${biPeriod(r).toLowerCase()}). “Value” is each group’s net revenue, all time.</p>${biRangeBar()}</div>
    <section class="kpis four">
      ${biKpi('Active players', num(r.active), `<span class="delta muted">of ${num(r.players)} accounts</span>`, 'Played or visited in the period')}
      ${biKpi('On a phone', share('Phone'), '<span class="delta muted">of players we know the device for</span>', 'From the device they last signed in on')}
      ${biKpi('On a computer', share('Desktop'), '<span class="delta muted">desktop and laptop</span>', 'From the device they last signed in on')}
      ${biKpi('On a tablet', share('Tablet'), '<span class="delta muted">iPad and similar</span>', 'From the device they last signed in on')}
    </section>
    <div class="card"><div class="card-h"><h2>Device</h2></div>${biTable(k, 'Device', esc)}</div>
    <div class="card"><div class="card-h"><h2>Visitors by device</h2><span class="muted small">Everyone who landed, signed in or not</span></div>${visitTable(r.visits.device, 'Device', esc)}</div>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Operating system</h2></div>${biTable(r.splits.os, 'System', esc)}</div>
      <div class="card"><div class="card-h"><h2>Browser</h2></div>${biTable(r.splits.browser, 'Browser', esc)}</div>
    </section>
    <p class="muted small">The device comes from each player’s most recent sign-in, or from the lobby while they have it open. Players who haven’t signed in since this started show as “Not known yet”.</p>`);
  biBindRange(() => void biDevicesPage(tabs));
  audTabsBind();
}

async function biGeoPage() {
  title('Countries');
  const r = await call<BiReport>('biReport', { days: biDays === 0 ? 1 : biDays, live: biDays === 0 });
  const rows = r.splits.country;
  const total = rows.reduce((a, x) => a + x.players, 0);
  const dep = rows.reduce((a, x) => a + x.depositsUsd, 0);
  const cname = (c: string) => (c === '??' ? 'Not known' : `${flagOf(c)} ${esc(countryName(c))}`);
  const top = [...rows].sort((a, b) => b.depositsUsd - a.depositsUsd)[0];
  page(`
    <div class="page-h"><p class="muted">Where active players are, from their sign-up and the address they connect from. ${biPeriod(r)}. “Value” is net revenue from those players, all time.</p>${biRangeBar()}</div>
    <section class="kpis four">
      ${biKpi('Countries', num(rows.filter((x) => x.key !== '??').length), '<span class="delta muted">with active players</span>', '')}
      ${biKpi('Biggest market', rows[0] ? cname(rows[0].key) : '—', `<span class="delta muted">${rows[0] ? `${pct(rows[0].players / total)} of players` : ''}</span>`, 'By active players')}
      ${biKpi('Most deposits', top && top.depositsUsd ? cname(top.key) : '—', `<span class="delta muted">${top && dep ? `${pct(top.depositsUsd / dep)} of deposits` : 'no deposits yet'}</span>`, 'By money deposited in the period')}
      ${biKpi('Deposits', b$(dep), `<span class="delta muted">${num(rows.reduce((a, x) => a + x.depositors, 0))} players deposited</span>`, '')}
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Top 12 by players</h2></div><div class="chart" data-bi-geo></div></div>
      <div class="card"><div class="card-h"><h2>Visitors by country</h2><span class="muted small">Everyone who landed, signed in or not</span></div>${visitTable(r.visits.country, 'Country', cname)}</div>
    </section>
    <div class="card"><div class="card-h"><h2>Every country</h2><button class="btn ghost sm" data-bigeocsv>${ic('download')}Download CSV</button></div>${biTable(rows, 'Country', cname, 300)}</div>`);
  const h = document.querySelector<HTMLElement>('[data-bi-geo]');
  if (h) barChart(h, rows.slice(0, 12).map((x) => ({ label: x.key === '??' ? '?' : x.key, value: x.players, sub: `${x.key === '??' ? 'Not known' : countryName(x.key)} · ${num(x.depositors)} deposited · ${b$(x.depositsUsd)}` })), { fmt: (v) => num(v), name: 'Players by country' });
  biBindRange(() => void biGeoPage());
  document.querySelector('[data-bigeocsv]')?.addEventListener('click', () => download(`countries-${r.days}d.csv`, ['country,players,new,depositors,deposits_usd,value_usd', ...rows.map((x) => [x.key, x.players, x.newPlayers, x.depositors, x.depositsUsd, x.valueUsd].join(','))].join('\n')));
}

async function bonusCostPage() {
  title('Bonus cost');
  const to = Date.now();
  const from = bonusRange === 1 ? new Date(new Date().toISOString().slice(0, 10)).getTime() : to - bonusRange * 86_400_000;
  const r = await call<BonusReport>('bonusReport', { from, to });
  const share = r.ggrUsd > 0 ? r.totalUsd / r.ggrUsd : 0;
  const CAMP: Record<string, string> = { welcome: 'Welcome offer', mission: 'Daily missions', missions: 'Daily missions', chest: 'Mission chest' };
  page(`<div class="page-h"><p class="muted">What bonuses cost the casino: cash bonuses as players claimed them, and free spins at what they paid out. Measured against GGR (what the casino won on real-money play) in the same period.</p>
      <div class="seg" data-bc-range>${[[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']].map(([d, l]) => `<button class="${bonusRange === d ? 'on' : ''}" data-bc="${d}">${l}</button>`).join('')}</div></div>
    <section class="kpis five">
      <div class="kpi"><span>Bonus cost</span><b>${$usd(r.totalUsd, false)}</b><small class="muted">cash and free spin wins</small></div>
      <div class="kpi"><span>Share of GGR</span><b class="${share > 0.35 ? 'neg' : ''}">${r.ggrUsd > 0 ? pct(share) : '—'}</b><small class="muted">GGR ${$usd(r.ggrUsd, false)}</small></div>
      <div class="kpi"><span>Cash bonuses claimed</span><b>${$usd(r.cashUsd, false)}</b><small class="muted">${num(r.byType.reduce((a, x) => a + x.claims, 0))} claims</small></div>
      <div class="kpi"><span>Free spins paid out</span><b>${$usd(r.spinsUsd, false)}</b><small class="muted">${num(r.spins.played)} of ${num(r.spins.granted)} spins played</small></div>
      <div class="kpi"><span>NGR</span><b>${$usd(r.ggrUsd - r.totalUsd, false)}</b><small class="muted">GGR after bonuses</small></div>
    </section>
    <div class="card"><div class="card-h"><h2>Day by day</h2><span class="muted small">Hover a day for cash, free spins and GGR</span></div><div data-bc-chart class="chart"></div></div>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Cash bonuses by type</h2><b>${$usd(r.cashUsd, false)}</b></div>
        ${r.byType.length ? `<table class="tbl"><thead><tr><th>Bonus</th><th class="r">Players</th><th class="r">Claims</th><th class="r">Average</th><th class="r">Cost</th><th class="r">Share</th></tr></thead><tbody>${r.byType.map((x) => `<tr><td><b>${esc(BONUS_NAMES[x.type] ?? x.type)}</b></td><td class="r num">${num(x.players)}</td><td class="r num">${num(x.claims)}</td><td class="r num">${$usd(x.usd / Math.max(1, x.claims), false)}</td><td class="r num">${$usd(x.usd, false)}</td><td class="r num muted">${r.cashUsd ? pct(x.usd / r.cashUsd) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No cash bonuses claimed in this period.</div>'}
        <p class="muted small">Rakeback and rewards count when the player claims them. Tips between players cost the casino nothing and aren’t here.</p>
      </div>
      <div class="card"><div class="card-h"><h2>Free spins by campaign</h2><b>${$usd(r.spinsUsd, false)}</b></div>
        ${r.campaigns.length ? `<table class="tbl"><thead><tr><th>Campaign</th><th class="r">Players</th><th class="r">Spins</th><th class="r">Played</th><th class="r">Face value</th><th class="r">Paid out</th></tr></thead><tbody>${r.campaigns.map((c) => `<tr><td><b>${esc(CAMP[c.id] ?? c.id)}</b></td><td class="r num">${num(c.players)}</td><td class="r num">${num(c.spins)}</td><td class="r num">${c.spins ? pct(c.used / c.spins) : '—'}</td><td class="r num muted">${$usd(c.valueUsd, false)}</td><td class="r num">${$usd(c.wonUsd, false)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No free spins given in this period.</div>'}
        <p class="muted small">A free spin costs what it pays out, not its face value. Spins from Booster Packs were bought by the player, so they aren’t a bonus${r.packSpinWinsUsd ? ` (they paid out ${$usd(r.packSpinWinsUsd, false)})` : ''}.</p>
      </div>
    </section>
    <div class="card"><div class="card-h"><h2>Players who received the most</h2></div>
      ${r.top.length ? `<table class="tbl"><tbody>${r.top.map((x, i) => `<tr><td class="muted num">${i + 1}</td><td><a class="lnk" href="#/players/${encodeURIComponent(x.id)}">${esc(x.name)}</a></td><td class="r num">${$usd(x.usd, false)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nobody yet.</div>'}
    </div>`);
  $$('[data-bc]').forEach((b) => b.addEventListener('click', () => {
    bonusRange = Number(b.dataset.bc);
    void bonusCostPage();
  }));
  const host = $('[data-bc-chart]');
  if (host) barChart(host, r.days.map((d) => ({ label: shortDay(d.day), value: d.cash + d.spins, sub: `cash ${$usd(d.cash, false)} · free spins ${$usd(d.spins, false)} · GGR ${$usd(d.ggr, false)}` })), { fmt: (v) => $usd(v, false), name: 'Bonus cost' });
}

async function freeSpinsPage() {
  title('Free spins');
  const [camps, grants] = await Promise.all([call<any[]>('freeRoundCampaigns', {}), call<FreeRoundGrant[]>('freeRounds', { limit: 200 })]);
  const tot = camps.reduce((t, c) => ({ spins: t.spins + c.spins, used: t.used + c.used, won: t.won + c.won, active: t.active + c.active }), { spins: 0, used: 0, won: 0, active: 0 });
  page(`
    <div class="page-h"><p class="muted">Promotional spins given to players by operators (through the API) or from here. Each spin is played at the granted bet and paid like any win, tagged with its campaign.</p>${can('rgs:write') ? '<button class="btn gold sm" data-give>Give free spins</button>' : ''}</div>
    <section class="kpis four">
      <div class="kpi"><span>Live grants</span><b>${num(tot.active)}</b></div>
      <div class="kpi"><span>Spins given</span><b>${num(tot.spins)}</b></div>
      <div class="kpi"><span>Spins played</span><b>${num(tot.used)}</b><small class="muted">${tot.spins ? pct(tot.used / tot.spins) : '—'} taken up</small></div>
      <div class="kpi"><span>Paid out</span><b>${usd(tot.won, true)}</b></div>
    </section>
    <div class="card"><div class="card-h"><h2>Campaigns</h2></div>
      ${camps.length ? `<table class="tbl"><thead><tr><th>Campaign</th><th>Operator</th><th>Games</th><th class="r">Players</th><th class="r">Spins</th><th class="r">Played</th><th class="r">Paid out</th><th class="r">Live</th><th>Last grant</th></tr></thead><tbody>
      ${camps.map((c) => `<tr><td><b>${esc(c.campaignId)}</b></td><td>${esc(opName(c.operatorId))}</td><td class="small">${c.games.map((g: string) => esc(gameName(g))).join(', ')}</td><td class="r num">${num(c.players)}</td><td class="r num">${num(c.spins)}</td><td class="r num">${num(c.used)}</td><td class="r num">${money(c.won, c.currency)}</td><td class="r num">${num(c.active)}</td><td class="muted nowrap">${ago(c.lastAt)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No campaigns yet.</div>'}
    </div>
    <div class="card"><div class="card-h"><h2>Latest grants</h2></div>
      ${grants.length ? `<table class="tbl"><thead><tr><th>Given</th><th>Player</th><th>Campaign</th><th>Games</th><th class="r">Bet</th><th class="r">Played</th><th class="r">Won</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody>
      ${grants.map((g) => `<tr><td class="nowrap muted">${ago(g.createdAt)}</td><td class="mono small">${esc(g.playerId)}</td><td>${esc(g.campaignId)}</td><td class="small">${g.gameIds.map((x) => esc(gameName(x))).join(', ')}</td><td class="r num">${money(g.bet, g.currency)}</td><td class="r num">${g.used} / ${g.total}</td><td class="r num">${money(g.won, g.currency)}</td><td class="nowrap muted">${shortDay(new Date(g.expiresAt).toISOString().slice(0, 10))}</td><td><span class="pill fr-${esc(g.status)}">${esc(g.status)}</span></td>
        <td class="r">${can('rgs:write') && g.status === 'active' ? `<button class="btn ghost sm" data-cancel="${esc(g.id)}">Cancel</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No free spins given yet.</div>'}
    </div>`);
  $('[data-give]')?.addEventListener('click', () => grantDialog(() => void freeSpinsPage()));
  $('[data-page]').onclick = async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cancel]');
    if (!b) return;
    try {
      await call('cancelFreeRounds', { id: b.dataset.cancel });
      toast('Grant cancelled', 'ok');
      void freeSpinsPage();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  };
}

// ------------------------------------------------------------------ team & settings

async function teamPage() {
  title('Team & settings');
  const [admins, set] = await Promise.all([call<SafeUser[]>('admins'), call<Settings>('settings')]);
  const roles: Role[] = ['owner', 'admin', 'finance', 'marketing', 'risk', 'support', 'viewer'];
  page(`
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Team</h2>${can('admins:write') ? '<button class="btn gold sm" data-add>Add member</button>' : ''}</div>
        <table class="tbl"><thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th></th></tr></thead><tbody>
        ${admins
          .map(
            (u) => `<tr><td><b>${esc(u.name)}</b><div class="muted small">${esc(u.email)}</div></td>
            <td>${can('admins:write') && u.id !== me.id ? `<select data-role="${esc(u.id)}">${roles.map((r) => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select>` : `<span class="pill">${esc(u.role)}</span>`}</td>
            <td class="muted">${u.lastLoginAt ? ago(u.lastLoginAt) : 'never'}</td>
            <td>${u.id === me.id ? '<button class="btn ghost sm" data-my-login>Change email or password</button>' : can('admins:write') ? `<span class="row-btns"><button class="btn ghost sm" data-dis="${esc(u.id)}" data-v="${u.disabled ? '0' : '1'}">${u.disabled ? 'Enable' : 'Disable'}</button>${u.role !== 'owner' ? `<button class="btn ghost sm icon-only" data-rm="${esc(u.id)}" aria-label="Remove ${esc(u.name)}" title="Remove">${ic('trash')}</button>` : ''}</span>` : ''}</td></tr>`,
          )
          .join('')}</tbody></table>
        <div class="roles muted small"><b>owner</b> everything · <b>admin</b> everything except team · <b>finance</b> reports and balance adjustments · <b>marketing</b> promotions, affiliates and content · <b>risk</b> players and safety · <b>support</b> players and rounds · <b>viewer</b> read only</div>
      </div>
      <div class="stack">
      <div class="card form" data-tfa-card>
        <div class="card-h"><h2>Your sign-in</h2>${me.tfa ? '<span class="pill ok">2-step on</span>' : '<span class="pill">2-step off</span>'}</div>
        <p class="muted small">${me.tfa ? 'Signing in to the back office asks for a code from your authenticator app.' : 'Add a code from an authenticator app (Google Authenticator, 1Password, Authy) to every sign-in. Strongly recommended: the back office moves money.'}</p>
        <div data-tfa-body>${me.tfa ? '<label>Code from the app<input data-tfa-code inputmode="numeric" maxlength="7"></label><button class="btn ghost sm" data-tfa-off>Turn off</button>' : '<button class="btn gold sm" data-tfa-begin>Turn on 2-step sign-in</button>'}</div>
      </div>
      ${api.kind !== 'browser' ? `<div class="card form" data-pk-card>
        <div class="card-h"><h2>Your passkeys</h2></div>
        <p class="muted small">Sign in with Face ID, a fingerprint or your device PIN: nothing to phish or steal. Add one on each computer you use.</p>
        <div data-pk-list class="small muted">Loading…</div>
        ${passkeysSupported() ? '<button class="btn gold sm" data-pk-add>Add a passkey</button>' : ''}
      </div>` : ''}
      <form class="card form" data-set>
        <div class="card-h"><h2>Platform settings</h2></div>
        <p class="muted small">Name, logo and colours: <a href="#/branding" class="lnk">Branding</a></p>
        <label>Big win threshold (× bet)<input name="bigWinX" type="number" min="1" value="${set.bigWinX}" ${can('settings:write') ? '' : 'disabled'}></label>
        <fieldset><legend>Reporting rates to USD</legend><div class="fx">${Object.entries(set.fxToUsd).map(([c, v]) => `<label>${esc(c)}<input name="fx_${esc(c)}" type="number" step="any" value="${v}" ${can('settings:write') ? '' : 'disabled'}></label>`).join('')}</div>
        <small class="muted">Fixed rates used to total multi-currency reports. Bet limits per operator are also in USD at these rates.</small></fieldset>
        ${can('settings:write') ? '<button class="btn gold sm">Save settings</button>' : ''}
      </form>
      </div>
    </section>`);
  const pkCard = $('[data-page]').querySelector<HTMLElement>('[data-pk-card]');
  if (pkCard) {
    const list = pkCard.querySelector<HTMLElement>('[data-pk-list]')!;
    const load = async () => {
      const keys = await call<{ id: string; name: string; createdAt: number; lastUsedAt?: number }[]>('passkeys').catch(() => []);
      list.innerHTML = keys.length
        ? `<table class="tbl"><tbody>${keys.map((k) => `<tr><td><b>${esc(k.name)}</b><div class="muted small">Added ${new Date(k.createdAt).toLocaleDateString('en-GB')}${k.lastUsedAt ? ` · used ${ago(k.lastUsedAt)}` : ''}</div></td><td class="r"><button class="btn ghost sm" data-pk-rm="${esc(k.id)}">Remove</button></td></tr>`).join('')}</tbody></table>`
        : 'No passkeys yet.';
    };
    void load();
    pkCard.addEventListener('click', async (e) => {
      const t = e.target as HTMLElement;
      try {
        if (t.closest('[data-pk-add]')) {
          const { startRegistration } = await import('@simplewebauthn/browser');
          const optionsJSON = await call<Parameters<typeof startRegistration>[0]['optionsJSON']>('passkeyOptions');
          await call('passkeyAdd', { response: await startRegistration({ optionsJSON }) });
          toast('Passkey added', 'ok');
        }
        const rm = t.closest<HTMLElement>('[data-pk-rm]');
        if (rm) {
          await call('passkeyRemove', { id: rm.dataset.pkRm });
          toast('Passkey removed', 'ok');
        }
      } catch (er) {
        if ((er as Error)?.name !== 'NotAllowedError') toast(errMsg(er), 'err');
      }
      await load();
    });
  }
  const tfaBody = $('[data-tfa-body]');
  tfaBody.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    try {
      if (t.closest('[data-tfa-begin]')) {
        const r = await call<{ secret: string; otpauth: string }>('tfa', { action: 'begin' });
        const qr = await import('qrcode').then((Q) => Q.toDataURL(r.otpauth, { margin: 1, width: 296, color: { dark: '#12161a', light: '#ffffff' } }));
        tfaBody.innerHTML = `<div class="tfa-setup"><img src="${qr}" width="148" height="148" alt="QR code for your authenticator app"><div><p class="small">Scan it with your authenticator app, or type this key:</p><code class="tfa-key">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</code>
          <label>Code from the app<input data-tfa-code inputmode="numeric" maxlength="7" autocomplete="one-time-code"></label><button class="btn gold sm" data-tfa-confirm>Confirm</button></div></div>`;
        return;
      }
      const code = ($('[data-tfa-code]') as HTMLInputElement | null)?.value.replace(/\D/g, '') ?? '';
      if (t.closest('[data-tfa-confirm]')) {
        await call('tfa', { action: 'confirm', code });
        me = { ...me, tfa: true };
        toast('2-step sign-in is on', 'ok');
        return void teamPage();
      }
      if (t.closest('[data-tfa-off]')) {
        await call('tfa', { action: 'off', code });
        me = { ...me, tfa: false };
        toast('2-step sign-in is off', 'ok');
        return void teamPage();
      }
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-my-login]')?.addEventListener('click', () => myLoginDialog());
  $('[data-add]')?.addEventListener('click', () => {
    const ROLE_INFO: Record<Role, string> = { owner: 'Everything, including the team and money settings', admin: 'Runs the casino day to day', finance: 'Money, withdrawals and reports', marketing: 'Campaigns, boosts, content and segments', risk: 'Risk, alerts and player safety', support: 'Players and their accounts', viewer: 'Can look, can’t change anything' };
    const cap = (r: string) => r[0]!.toUpperCase() + r.slice(1);
    // a strong temporary password: four random words and a number (easy to read out, hard to guess)
    const WORDS = 'amber cobalt falcon granite harbor lantern meadow orbit pepper quartz river saffron timber velvet willow zephyr canyon ember glacier juniper marble nectar onyx prairie raven summit thistle urchin violet walnut'.split(' ');
    const genPw = () => {
      const r = crypto.getRandomValues(new Uint32Array(5));
      return `${[0, 1, 2, 3].map((k) => WORDS[r[k]! % WORDS.length]).join('-')}-${10 + (r[4]! % 90)}`;
    };
    const { panel, close } = modal(`<form class="sx" data-nu>
      <div class="lo sx-head"><span class="lo-ic">${ic('players')}</span><h2>Add a team member</h2><p>They sign in to the back office with this email and a temporary password you give them.</p></div>
      <section class="sx-group sx-stack">
        <label>Name<input name="name" required maxlength="60" autocomplete="off"></label>
        <label>Email<input name="email" type="email" required autocomplete="off"></label>
        <label>Role<select name="role">${roles.map((r) => `<option value="${r}" ${r === 'viewer' ? 'selected' : ''}>${cap(r)}</option>`).join('')}</select><small data-roleinfo>${ROLE_INFO.viewer}</small></label>
      </section>
      <section class="sx-group sx-stack">
        <label>Temporary password<span class="pw-row"><input name="password" required minlength="10" autocomplete="new-password" spellcheck="false"><button type="button" class="btn ghost sm" data-pwgen>Generate</button><button type="button" class="btn ghost sm" data-pwcopy>Copy</button></span>
          <small>At least 10 characters with a letter and a number. Not a common word with numbers added (like Test1234!!) and not their email name. Four random words work well.</small></label>
        <p class="sx-err" data-nuerr hidden></p>
      </section>
      <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button class="lo-go">Add member</button></div>
    </form>`);
    panel.classList.add('sx-panel');
    const f = panel.querySelector<HTMLFormElement>('[data-nu]')!;
    const pw = f.querySelector<HTMLInputElement>('input[name=password]')!;
    const err = panel.querySelector<HTMLElement>('[data-nuerr]')!;
    pw.value = genPw();
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector('[data-pwgen]')!.addEventListener('click', () => { pw.value = genPw(); err.hidden = true; });
    panel.querySelector('[data-pwcopy]')!.addEventListener('click', () => void navigator.clipboard?.writeText(pw.value).then(() => toast('Password copied', 'ok')));
    f.querySelector<HTMLSelectElement>('select[name=role]')!.addEventListener('change', (e) => (panel.querySelector<HTMLElement>('[data-roleinfo]')!.textContent = ROLE_INFO[(e.target as HTMLSelectElement).value as Role]));
    f.addEventListener('input', () => (err.hidden = true));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(f);
      try {
        await call('createAdmin', { input: { name: d.get('name'), email: d.get('email'), role: d.get('role'), password: d.get('password') } });
        close();
        toast(`${String(d.get('name'))} added. Send them the email and temporary password, and ask them to change it in Team & settings → Your sign-in.`, 'ok');
        void teamPage();
      } catch (er) {
        // the reason, in the form, written as a sentence
        const m = errMsg(er);
        err.textContent = m.charAt(0).toUpperCase() + m.slice(1) + (/password/i.test(m) ? '. Press Generate for a strong one.' : '.');
        err.hidden = false;
      }
    });
  });
  $$<HTMLSelectElement>('[data-role]').forEach((s) => s.addEventListener('change', async () => {
    await call('updateAdmin', { id: s.dataset.role, patch: { role: s.value } }).then(() => toast('Role updated', 'ok'), (e) => toast(errMsg(e), 'err'));
  }));
  $$('[data-dis]').forEach((b) => b.addEventListener('click', async () => {
    await call('updateAdmin', { id: b.dataset.dis, patch: { disabled: b.dataset.v === '1' } });
    void teamPage();
  }));
  // remove a member for good, in the Log out pop-up's style
  $$('[data-rm]').forEach((b) => b.addEventListener('click', () => {
    const u = admins.find((x) => x.id === b.dataset.rm);
    if (!u) return;
    const { panel, close } = modal(`<div class="sx">
        <div class="lo"><span class="lo-ic danger">${ic('trash')}</span><h2>Remove ${esc(u.name)}?</h2><p>${esc(u.email)} loses access to the back office straight away: their account, sign-ins and passkeys are deleted. The audit log keeps what they did. To let them back in, add them again.</p></div>
        <div class="lo-btns"><button type="button" class="lo-cancel" data-x>Cancel</button><button type="button" class="lo-go danger" data-go>Remove</button></div>
      </div>`);
    panel.classList.add('sx-panel');
    panel.querySelector('[data-x]')!.addEventListener('click', close);
    panel.querySelector('[data-go]')!.addEventListener('click', async () => {
      try {
        await call('removeAdmin', { id: u.id });
        close();
        toast(`${u.name} removed`, 'ok');
        void teamPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }));
  $('[data-set]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const fxToUsd: Record<string, number> = {};
    for (const [k, v] of f.entries()) if (k.startsWith('fx_')) fxToUsd[k.slice(3)] = Number(v);
    try {
      await call('updateSettings', { patch: { bigWinX: Number(f.get('bigWinX')), fxToUsd } });
      toast('Settings saved', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

// ------------------------------------------------------------------ boot

/**
 * Staff need a second factor: a session that signed in without one sees only this until a passkey or 2-step is set up.
 */
function mfaSetupView(err = '') {
  $('#app').innerHTML = `<div class="login"><div class="login-card">
      <div class="brand"><img class="logo" src="../brand/raw-studio-logo3.png" alt="Raw Studio"><span class="tag">Back office</span></div>
      <h1>Secure your sign-in</h1>
      <p class="lede">The back office moves money, so every staff account needs a second step. Pick one; it takes a minute.</p>
      ${passkeysSupported() ? '<button class="btn gold" data-mfa-pk>Add a passkey (Face ID, fingerprint or PIN)</button>' : ''}
      <button class="btn ghost" data-mfa-tfa>Use an authenticator app</button>
      <div data-mfa-body></div>
      ${err ? `<div class="err">${esc(err)}</div>` : ''}
      <button class="lnk small" data-mfa-out>Sign out</button>
    </div></div>`;
  const body = $('[data-mfa-body]');
  $('[data-mfa-out]').addEventListener('click', () => {
    void call('logout').catch(() => undefined);
    api.token = undefined;
    ss.set('sm.adm', null);
    loginView();
  });
  $('[data-mfa-pk]')?.addEventListener('click', async () => {
    try {
      const { startRegistration } = await import('@simplewebauthn/browser');
      const optionsJSON = await call<Parameters<typeof startRegistration>[0]['optionsJSON']>('passkeyOptions');
      const response = await startRegistration({ optionsJSON });
      await call('passkeyAdd', { response });
      toast('Passkey added. Use it to sign in from now on.', 'ok');
      await start();
    } catch (er) {
      mfaSetupView((er as Error)?.name === 'NotAllowedError' ? 'The passkey wasn’t created (cancelled or timed out).' : errMsg(er));
    }
  });
  $('[data-mfa-tfa]').addEventListener('click', async () => {
    try {
      const r = await call<{ secret: string; otpauth: string }>('tfa', { action: 'begin' });
      const qr = await import('qrcode').then((Q) => Q.toDataURL(r.otpauth, { margin: 1, width: 296, color: { dark: '#12161a', light: '#ffffff' } }));
      body.innerHTML = `<div class="tfa-setup"><img src="${qr}" width="148" height="148" alt="QR code for your authenticator app"><div><p class="small">Scan it with your authenticator app, or type this key:</p><code class="tfa-key">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</code>
        <label>Code from the app<input data-mfa-code inputmode="numeric" maxlength="7" autocomplete="one-time-code"></label><button class="btn gold sm" data-mfa-confirm>Confirm</button></div></div>`;
      $('[data-mfa-confirm]').addEventListener('click', async () => {
        try {
          await call('tfa', { action: 'confirm', code: ($('[data-mfa-code]') as HTMLInputElement).value.replace(/\D/g, '') });
          me = { ...me, tfa: true };
          toast('2-step sign-in is on', 'ok');
          await start();
        } catch (er) {
          toast(errMsg(er), 'err');
        }
      });
    } catch (er) {
      mfaSetupView(errMsg(er));
    }
  });
}

async function start() {
  [games, operators] = await Promise.all([call<GameEntry[]>('games'), call<Operator[]>('operators')]);
  layout();
  // where you've been in the back office, so a page you drilled into has a way back
  const trail: string[] = [location.hash || '#/dashboard'];
  const pageName = (h: string) => {
    const id = h.replace(/^#\//, '').split(/[/?]/)[0] ?? '';
    if (id === 'players' && h.split('/').length > 2) return 'player';
    for (const a of AREAS) for (const [k, l] of a.pages) if (k === id) return l;
    return 'previous page';
  };
  const syncBack = () => {
    const b = document.querySelector<HTMLElement>('[data-back]');
    if (!b) return;
    b.hidden = trail.length < 2;
    const to = b.querySelector('[data-back-to]');
    if (to && trail.length > 1) to.textContent = pageName(trail[trail.length - 2]!);
  };
  document.querySelector('[data-back]')?.addEventListener('click', () => history.back());
  window.onhashchange = () => {
    const h = location.hash || '#/dashboard';
    if (trail.length > 1 && trail[trail.length - 2] === h) trail.pop();
    else if (trail[trail.length - 1] !== h) trail.push(h);
    if (trail.length > 50) trail.splice(0, trail.length - 50);
    syncBack();
    void route();
  };
  syncBack();
  await route();
}

async function boot() {
  api = withBusy(await connect('../'));
  // the white-label brand, before anyone signs in (the login page shows it too)
  try {
    const b = await api.call<Brand>('lobby', 'brand');
    brandName = b.name;
    applyBrand(b, '../');
  } catch {
    /* keep the cached or default brand */
  }
  const tok = ss.get('sm.adm');
  if (tok) {
    api.token = tok;
    try {
      me = await call<SafeUser>('me');
      if ((me as SafeUser & { limited?: boolean }).limited) return mfaSetupView();
      return await start();
    } catch {
      api.token = undefined;
    }
  }
  loginView();
}

boot().catch((e) => ($('#app').innerHTML = `<div class="boot">Could not start: ${esc(errMsg(e))}</div>`));
