import { flagSvg } from './flags';
import { skel } from './skel.js';
import { startI18n } from './i18n.js';
import { LITE, startLite } from './lite.js';
import { closePanel, flag, initPanel, onlineBadge, openPanel, panelOpen, shareBet, shareLevel, shareRealBet, shareWin } from './panel.js';
import { SPORTS_BET_TABS, themeBadges, betStacksIcon, openBetStack, stackReadyAt, stackOpened, oddsText, betFilterBtn, boardCounts, pnlSpark, sportsSearch, homeCharts, homeFan, homeMix, parlayIcon, slipSize, navHead as sportsNavHead, sportsBetsBody, initSports, navRows as sportsNavRows, openSlip, render as renderSportsbook, slipCountBadge } from './sports.js';
/** every Sports address: sports, sports/live, sports/football/nfl, sports/event/<id> */
const isSports = (v: string) => v === 'sports' || v.startsWith('sports/');
/**
 * Sports is open to everyone. On the live site the board comes from the server (the OpticOdds feed) and real-balance
 * bets are for test accounts only (the server decides); anyone else is told betting opens soon. A local preview
 * (localhost) runs on the page's own simulated feed with a play balance.
 */
// ?asLive=1 on a local preview shows Sports as the live site has it (closed, with Demo), to try the PIN; ?asLive=0 undoes it
const SB_AS_LIVE = (() => {
  try {
    const q = new URLSearchParams(location.search).get('asLive');
    if (q !== null) sessionStorage.setItem('sb.asLive', q);
    return sessionStorage.getItem('sb.asLive') === '1';
  } catch {
    return false;
  }
})();
const SB_LOCAL = typeof location !== 'undefined' && !SB_AS_LIVE && (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.hostname.endsWith('.example'));
const SB_PIN_HASH = 'cc35467b';
/** FNV-1a: keeps the PIN out of the page as plain text (any page, https or not) */
const pinHash = (v: string) => {
  let h = 0x811c9dc5;
  for (const ch of 'raw-sports-demo:' + v) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16);
};
const sbDemo = () => {
  try {
    return localStorage.getItem('smr.sb.demo') === '1';
  } catch {
    return false;
  }
};
const sbOpen = () => true;
import { initSecurity, loadSecurity, mountHumanCheck, passkeyError, passkeySignIn, passkeysSupported, secInfo, securityCards, securityClick } from './acctsec.js';
import { initFeed } from './feedui.js';
import { current as raceNow, homeCard as raceHome, initRace, load as loadRace, navCard as raceNav, open as openRace, page as racePage } from './raceui.js';
import { card as tourCard, gameBlock as tourBlock, homeCard as tourHome, initTours, tours, load as loadTours, page as tourPage, strip as tourStrip } from './tours.js';
import { checkCode, newSecret, otpauth } from './totp.js';
import { drawTag as raffleTag, initRaffle, load as loadRaffle, openDraw as openRaffleDraw, page as rafflePage, nudge as raffleNudge } from './raffle.js';
import { sfx } from '../../../packages/shell/src/sfx.js';
import fireConfetti from 'canvas-confetti';
import { BRAND_KEY, GAME_BRAND_KEY, applyBrand, type Brand } from '../../../packages/platform/src/brand.js';
import '@fontsource-variable/montserrat';
// the display face for boost multipliers (×2, ×10): only loaded where it's used
import '@fontsource-variable/unbounded/wght.css';
// the Sports page's headline: a condensed, slanted sports face
import '@fontsource/barlow-condensed/latin-800-italic.css';
import './lobby.css';
import './sports.css';
import './replay.css';
import { recordStage, type RoundRec } from './replay.js';
import { connect, isLiveSite, playerToken, setPlayerToken, setSiteMode, siteMode, type PlatformClient } from '../../../packages/platform/src/client.js';
import { gotwOf, type GameEntry } from '../../../packages/platform/src/types.js';
import { raceName } from '../../../packages/platform/src/promos.js';
import { DEFAULT_CONTENT, DEFAULT_FOOTER, DEFAULT_HERO, DEFAULT_HOME, withSportsBlocks, type Banner, type Content, type Row as ContentRow } from '../../../packages/platform/src/content.js';
import { DEFAULT_SEO, PRIVATE_VIEWS, ROUTES, gameSeo, mergeSeo, pageSeo, pathOf, renderText, routeOf, slugify, type Guide, type Seo, type SeoPage } from '../../../packages/platform/src/seo.js';
/** the lobby content the back office set (banners, Casino carousels); the launch layout until it loads */
let content: Content = DEFAULT_CONTENT;
/** the Daily Race's pool and paid places as the back office set them (launch figures until the race has loaded) */
const racePool = () => raceNow()?.poolUsd ?? 25_000;
const racePaid = () => raceNow()?.paid ?? 100;
const raceShort = () => raceName(racePool()).replace(' Race', '');
const raceFull = () => `$${racePool().toLocaleString('en-US')}`;
import { PH, PH_VIEWBOX } from './icons.gen';
import { SOLAR } from './icons.solar';
import { checkInAfterSignIn, checkInOnLoad, initCheckIn, openCheckIn } from './checkin.js';
import { openWallet, setCashInfo, setWalletPayments, type CashInfo as WalletCashInfo, type WalletCtx } from './wallet.js';
import type { Payment } from '../../../packages/platform/src/types.js';
import { bindShop, initPacks, loadPacks, loadPrizes, packCard, packClick, packsPage, prizeRow, shop, unclaimed, setPackKind } from './packs.js';
import { coin as coinSvg } from '../../../packages/shell/src/icons.js';
import { $, $$, GRIP, closePopups, dragToClose, errMsg, esc, modal, money, mult, onThisSite, pct, setToastOverflow, toast, withBusy } from './ui.js';
// more than two notifications at once fold into one card; its View opens Notifications
setToastOverflow(() => void headerPop('notes'));
import { LOYALTY_UI, cardHtml, initLoyalty, levelLine, loadLoyalty, openMissions, vip, vipPage, missionsReady, noteHtml, badge, todayMission, vipBanner, vipKey } from './loyalty.js';
import { startMonitoring } from '../../../packages/shell/src/monitor.js';
startMonitoring('lobby');

type LobbyGame = GameEntry & { rtp?: number };

/** views reachable from the sidebar, the tabs and "View all" */
const VIEWS = [
  { id: 'home', label: 'Casino Lobby', icon: 'lobby' },
  { id: 'slots', label: 'Slots', icon: 'reels' },
  { id: 'originals', label: 'Originals', icon: 'originals' },
  { id: 'scratch', label: 'Scratch Cards', icon: 'scratch' },
  { id: 'new', label: 'New Releases', icon: 'new' },
  { id: 'bonus-buy', label: 'Bonus Buy', icon: 'buy' },
  { id: 'tourneys', label: 'Tournaments', icon: 'trophy' },
  { id: 'wheel', label: 'Wheel Games', icon: 'wheel' },
  { id: 'theme-table', label: 'Table Games', icon: 'cards' },
] as const;
/** the Casino sub nav: the categories, with the player's Favourites straight after Originals */
const CASINO_TABS = VIEWS.flatMap((v) => (v.id === 'originals' ? [v, { id: 'favourites', label: 'Favourites', icon: 'heart' }] : [v]));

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
  wrench: '<path d="M14.5 5.5a4 4 0 0 0 4.9 4.9l1.1-1.1-2.3-2.3 1.1-1.1-2.3-2.3-1.1 1.1A4 4 0 0 0 14.5 5.5Z"/><path d="M14.7 9.3 4.5 19.5a1.4 1.4 0 0 0 2 2L16.7 11.3"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  office: '<path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  chevl: '<path d="M15 6l-6 6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  wallet: '<path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 7l11-3v3M16 13.5h.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  vol: '<path d="M11 5 6.5 8.5H3v7h3.5L11 19z"/><path d="M15.5 9a4.5 4.5 0 010 6M18.5 6a8.5 8.5 0 010 12"/>',
  mute: '<path d="M11 5 6.5 8.5H3v7h3.5L11 19z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
  'a-phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 7.5v6M9.5 11 12 13.5l2.5-2.5M10.5 18h3"/>',
  'a-share': '<path d="M12 3.5v11M8.5 7 12 3.5 15.5 7"/><path d="M8 10.5H6.5a1.5 1.5 0 00-1.5 1.5v7a1.5 1.5 0 001.5 1.5h11a1.5 1.5 0 001.5-1.5v-7a1.5 1.5 0 00-1.5-1.5H16"/>',
  'a-add': '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  'a-dots': '<circle cx="12" cy="5.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="18.5" r="1.2" fill="currentColor"/>',
  'a-hdots': '<circle cx="5.5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18.5" cy="12" r="1.2" fill="currentColor"/>',
  'a-star': '<path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4-3.9-3.8 5.4-.8z"/>',
  'a-find': '<rect x="5" y="3.5" width="14" height="17" rx="2"/><circle cx="12" cy="11" r="2.6"/><path d="M14 13l2 2"/>',
  'a-tab': '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M12 9.5v5M9.5 12h5"/>',
  'a-hist': '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 1.5"/>',
};
const ALIAS: Record<string, string> = { seven: 'slots', spark: 'new', coin: 'holdwin', crown: 'jackpot', stack: 'tumble', clock: 'recent', shield: 'fair' };
/** filled library icons (Phosphor) first, the old line icons only as a fallback */
/** our own filled icons, drawn for the side nav (checked before the libraries) */
const CUSTOM: Record<string, string> = {
  android: '<path fill="currentColor" d="M7 10h10v7a1 1 0 01-1 1h-1v2.5a1.25 1.25 0 01-2.5 0V18h-1v2.5a1.25 1.25 0 01-2.5 0V18H8a1 1 0 01-1-1zM5.25 10a1.25 1.25 0 011.25 1.25v4.5a1.25 1.25 0 01-2.5 0v-4.5A1.25 1.25 0 015.25 10zm13.5 0A1.25 1.25 0 0120 11.25v4.5a1.25 1.25 0 01-2.5 0v-4.5A1.25 1.25 0 0118.75 10zM7.1 9a5 5 0 012.4-3.6L8.6 3.8a.4.4 0 01.7-.4l.95 1.6a5.1 5.1 0 013.5 0l.95-1.6a.4.4 0 01.7.4l-.9 1.6A5 5 0 0116.9 9zm2.65-2a.6.6 0 100 1.2.6.6 0 000-1.2zm4.5 0a.6.6 0 100 1.2.6.6 0 000-1.2z"/>',
  google: '<path fill="currentColor" d="M21.6 12.2c0-.7-.06-1.36-.18-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.96-4.33 2.96-7.32ZM12 22c2.7 0 4.97-.9 6.63-2.43l-3.24-2.5c-.9.6-2.05.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.05v2.58A10 10 0 0 0 12 22Zm-5.6-8.09a6 6 0 0 1 0-3.82V7.5H3.05a10 10 0 0 0 0 9ZM12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.88A9.6 9.6 0 0 0 12 2 10 10 0 0 0 3.05 7.5L6.4 10.1C7.19 7.74 9.4 5.98 12 5.98Z"/>',
  apple: '<path fill="currentColor" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5a4.3 4.3 0 0 0-3.4-1.8c-1.4-.15-2.8.84-3.5.84-.74 0-1.84-.82-3-.8a4.5 4.5 0 0 0-3.8 2.3c-1.63 2.83-.42 7 1.17 9.3.78 1.12 1.7 2.38 2.9 2.34 1.17-.05 1.6-.75 3-.75s1.8.75 3.03.73c1.25-.02 2.04-1.14 2.8-2.27a9.8 9.8 0 0 0 1.27-2.6 4 4 0 0 1-2.47-3.79ZM14.1 5.8a4 4 0 0 0 .93-2.9 4.1 4.1 0 0 0-2.66 1.37 3.8 3.8 0 0 0-.96 2.8 3.4 3.4 0 0 0 2.7-1.27Z"/>',
  gem: '<path fill="currentColor" d="M7.2 3.5h9.6a1.5 1.5 0 0 1 1.2.6l3.3 4.4a1.5 1.5 0 0 1-.07 1.9l-8.1 9.4a1.5 1.5 0 0 1-2.27 0l-8.1-9.4a1.5 1.5 0 0 1-.07-1.9L6 4.1a1.5 1.5 0 0 1 1.2-.6Zm.6 2L5.6 8.5h3.1l1.1-3H7.8Zm4.2 0-1.1 3h2.2l-1.1-3Zm2.2 0 1.1 3h3.1l-2.2-3h-2Zm4.6 5h-3.2l-2.5 6.6 5.7-6.6Zm-5.3 0h-2.98L12 17.8l1.5-7.3Zm-5.1 0H5.2l5.7 6.6-2.5-6.6Z"/>',
  pause: '<rect fill="currentColor" x="6.5" y="5" width="4" height="14" rx="1.5"/><rect fill="currentColor" x="13.5" y="5" width="4" height="14" rx="1.5"/>',
  theatre: '<path fill="currentColor" fill-rule="evenodd" d="M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5Zm0 2a.5.5 0 0 0-.5.5v9c0 .28.22.5.5.5h15a.5.5 0 0 0 .5-.5v-9a.5.5 0 0 0-.5-.5h-15Zm2.2 3.3L5 12l1.7 1.7a.75.75 0 1 0 1.06-1.06L7.12 12l.64-.64A.75.75 0 1 0 6.7 10.3Zm10.6 0a.75.75 0 0 0 0 1.06l.64.64-.64.64a.75.75 0 1 0 1.06 1.06L19 12l-1.7-1.7a.75.75 0 0 0-1.06 0Z"/>',
  bars: '<path fill="currentColor" d="M5 12.5a1.5 1.5 0 0 1 1.5-1.5h1A1.5 1.5 0 0 1 9 12.5v6A1.5 1.5 0 0 1 7.5 20h-1A1.5 1.5 0 0 1 5 18.5v-6Zm5-8A1.5 1.5 0 0 1 11.5 3h1A1.5 1.5 0 0 1 14 4.5v14a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-14Zm5 4A1.5 1.5 0 0 1 16.5 7h1A1.5 1.5 0 0 1 19 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-10Z"/>',
  popout: '<path fill="currentColor" d="M6.5 4A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V14a1 1 0 1 0-2 0v3.5a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11c0-.28.22-.5.5-.5H10a1 1 0 1 0 0-2H6.5Zm7.5 0a1 1 0 1 0 0 2h2.6l-5.3 5.3a1 1 0 0 0 1.4 1.4L18 7.4V10a1 1 0 1 0 2 0V5a1 1 0 0 0-1-1h-5Z"/>',
  users: '<path fill="currentColor" d="M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm7.5 1.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM9 13.5c3.6 0 6.5 1.9 6.5 4.3v.7c0 .83-.67 1.5-1.5 1.5H4c-.83 0-1.5-.67-1.5-1.5v-.7c0-2.4 2.9-4.3 6.5-4.3Zm8.3.3c2.5.3 4.2 1.7 4.2 3.5v.8c0 .5-.4.9-.9.9h-3.6c.03-.16.05-.33.05-.5v-.7c0-1.5-.68-2.9-1.8-4h2.05Z"/>',
  credits: '<path fill="currentColor" fill-rule="evenodd" d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 3.2a.9.9 0 0 0-.9.9v.4c-1.6.3-2.7 1.4-2.7 2.8 0 1.7 1.4 2.4 3.1 2.8 1.3.3 1.7.6 1.7 1.1 0 .5-.5 1-1.4 1-1 0-1.6-.4-1.9-1a.9.9 0 1 0-1.6.8c.5 1 1.5 1.7 2.8 1.9v.4a.9.9 0 1 0 1.8 0v-.4c1.6-.3 2.9-1.3 2.9-2.9 0-1.8-1.5-2.4-3.1-2.8-1.3-.3-1.7-.6-1.7-1.1 0-.4.4-.9 1.3-.9.7 0 1.2.3 1.5.8a.9.9 0 1 0 1.6-.9 3.5 3.5 0 0 0-2.5-1.6v-.4a.9.9 0 0 0-.9-.9Z"/>',
  copy: '<path fill="currentColor" d="M9 3.5h8.5A2.5 2.5 0 0 1 20 6v8.5a2.5 2.5 0 0 1-2.5 2.5H17V9.5A3 3 0 0 0 14 6.5H6.5V6A2.5 2.5 0 0 1 9 3.5Z"/><rect fill="currentColor" x="4" y="8" width="11.5" height="12.5" rx="2.5"/>',
  panel: '<path fill="currentColor" fill-rule="evenodd" d="M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5Zm8 2v13h4a.5.5 0 0 0 .5-.5V6a.5.5 0 0 0-.5-.5h-4Z"/>',
  chat: '<path fill="currentColor" d="M5.5 3.5h13a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5h-6.3l-4.4 3.3c-.66.5-1.6.03-1.6-.8v-2.5H5.5A2.5 2.5 0 0 1 3 15V6a2.5 2.5 0 0 1 2.5-2.5Zm2 6.3a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm4.5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm4.5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z"/>',
  share: '<path fill="currentColor" d="M12.7 3.3a1 1 0 0 0-1.4 0l-4 4a1 1 0 0 0 1.4 1.4L11 6.4V15a1 1 0 1 0 2 0V6.4l2.3 2.3a1 1 0 0 0 1.4-1.4l-4-4ZM5 13a1 1 0 0 1 1 1v4a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5v-4a1 1 0 1 1 2 0v4a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18v-4a1 1 0 0 1 1-1Z"/>',
  eye: '<path fill="currentColor" fill-rule="evenodd" d="M12 5c4.6 0 8.2 3.4 9.6 6.2.25.5.25 1.1 0 1.6C20.2 15.6 16.6 19 12 19s-8.2-3.4-9.6-6.2a1.8 1.8 0 0 1 0-1.6C3.8 8.4 7.4 5 12 5Zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/>',
  check: '<path fill="currentColor" d="M19.7 6.3a1 1 0 0 1 0 1.4l-9.5 9.5a1 1 0 0 1-1.4 0l-4.5-4.5a1 1 0 1 1 1.4-1.4l3.8 3.8 8.8-8.8a1 1 0 0 1 1.4 0Z"/>',
  settings: '<path fill="currentColor" fill-rule="evenodd" d="M10.6 2.6h2.8l.5 2.3c.6.2 1.2.5 1.7.9l2.2-.8 1.4 2.4-1.7 1.6c.1.6.1 1.3 0 1.9l1.7 1.6-1.4 2.4-2.2-.8c-.5.4-1.1.7-1.7.9l-.5 2.3h-2.8l-.5-2.3c-.6-.2-1.2-.5-1.7-.9l-2.2.8-1.4-2.4 1.7-1.6a5.6 5.6 0 0 1 0-1.9L4.8 7.4l1.4-2.4 2.2.8c.5-.4 1.1-.7 1.7-.9l.5-2.3ZM12 14.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" transform="translate(0 1)"/>',
  logout: '<path fill="currentColor" d="M5.4 3.6h6.2a1 1 0 1 1 0 2H5.6v12.8h6a1 1 0 1 1 0 2H5.4a1.8 1.8 0 0 1-1.8-1.8V5.4c0-1 .8-1.8 1.8-1.8Z"/><path fill="currentColor" d="M15.3 7.3a1 1 0 0 1 1.4 0l4 4a1 1 0 0 1 0 1.4l-4 4a1 1 0 0 1-1.4-1.4l2.3-2.3H9.5a1 1 0 1 1 0-2h8.1l-2.3-2.3a1 1 0 0 1 0-1.4Z"/>',
  // a gift: lid and box split by the ribbon, a two-loop bow (the box a shade softer than the lid)
  gift: '<path fill="currentColor" d="M12 7.3c-.55-2.5-2.2-4.5-4.25-4.5a2.25 2.25 0 0 0 0 4.5H12Zm0 0c.55-2.5 2.2-4.5 4.25-4.5a2.25 2.25 0 0 1 0 4.5H12Z"/><path fill="currentColor" d="M4.2 7.9h6.5v4.3H3.6a1.1 1.1 0 0 1-1.1-1.1V9.6a1.7 1.7 0 0 1 1.7-1.7ZM13.3 7.9h6.5a1.7 1.7 0 0 1 1.7 1.7v1.5a1.1 1.1 0 0 1-1.1 1.1h-7.1V7.9Z"/><path fill="currentColor" opacity=".78" d="M3.9 13.6h6.8v7.6H5.9a2 2 0 0 1-2-2v-5.6ZM13.3 13.6h6.8v5.6a2 2 0 0 1-2 2h-4.8v-7.6Z"/>',
  // a target with an arrow in the bull
  target: '<path fill="currentColor" fill-rule="evenodd" d="M12 3.2a8.8 8.8 0 1 0 8.73 7.7 1 1 0 0 0-1.98.25A6.8 6.8 0 1 1 12.85 5.25a1 1 0 0 0 .25-1.98A8.9 8.9 0 0 0 12 3.2Zm0 4.4a4.4 4.4 0 1 0 4.36 3.8 1 1 0 0 0-1.98.27A2.4 2.4 0 1 1 12.53 9.66a1 1 0 0 0 .27-1.98A4.4 4.4 0 0 0 12 7.6Z"/><path fill="currentColor" d="M18.2 2.6a.8.8 0 0 1 .8.8v1.6h1.6a.8.8 0 0 1 .57 1.37l-2 2a.8.8 0 0 1-.57.23h-1.47l-4.26 4.27a1 1 0 0 1-1.42-1.42l4.27-4.26V5.73c0-.21.08-.42.23-.57l2-2a.8.8 0 0 1 .25-.56Z"/>',
  // My Bets: a betting slip with lines and a tick
  bets: '<path fill="currentColor" fill-rule="evenodd" d="M6.4 2.8h11.2A2.4 2.4 0 0 1 20 5.2v15.1c0 .66-.74 1.04-1.27.66l-1.53-1.1-1.6 1.15a.8.8 0 0 1-.94 0L13 19.86l-1.6 1.15a.8.8 0 0 1-.94 0l-1.6-1.15-1.66 1.15a.8.8 0 0 1-.93 0L4.73 20.9A.8.8 0 0 1 4 20.25V5.2a2.4 2.4 0 0 1 2.4-2.4Zm1.6 5a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2H8Zm0 4a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2H8Z"/>',
  // Transactions: two arrows, in and out
  txs: '<path fill="currentColor" d="M16.3 3.3a1 1 0 0 1 1.4 0l3.5 3.5a1 1 0 0 1 0 1.4l-3.5 3.5a1 1 0 0 1-1.4-1.4l1.8-1.8H5a1 1 0 1 1 0-2h13.1l-1.8-1.8a1 1 0 0 1 0-1.4ZM7.7 12.3a1 1 0 0 1 0 1.4l-1.8 1.8H19a1 1 0 1 1 0 2H5.9l1.8 1.8a1 1 0 0 1-1.4 1.4l-3.5-3.5a1 1 0 0 1 0-1.4l3.5-3.5a1 1 0 0 1 1.4 0Z"/>',
  // resume: a bar and a play triangle
  resume: '<rect fill="currentColor" x="4" y="5" width="3.6" height="14" rx="1.8"/><path fill="currentColor" d="M10.2 6.6c0-1.25 1.37-2.02 2.44-1.36l8.04 4.95a1.6 1.6 0 0 1 0 2.73l-8.04 4.95c-1.07.66-2.44-.11-2.44-1.36V6.6Z"/>',
  // two cherries on one stalk, a leaf at the top
  slots: '<path fill="currentColor" d="M13.9 2.6c2.4-.5 4.7.3 6.1 1.9-1.9.9-4.1 1-6.1.3-.27.9-.5 1.85-.66 2.85 1.6 1.7 2.8 3.9 3.3 6.2a1 1 0 1 1-1.95.43c-.33-1.5-1-2.95-1.92-4.2-.12 1.3-.13 2.6-.04 3.9a1 1 0 1 1-2 .14c-.17-2.4.05-4.85.66-7.2-1.6.55-3.05 1.55-4.1 2.95a1 1 0 0 1-1.6-1.2C7.2 6 9.2 4.6 11.5 4.05c.65-.67 1.45-1.17 2.4-1.45Z"/><circle fill="currentColor" cx="7" cy="16.6" r="4.2"/><circle fill="currentColor" cx="16.6" cy="17.4" r="4"/><circle fill="var(--hl, rgba(255,255,255,.35))" cx="5.6" cy="15.2" r="1.1"/><circle fill="var(--hl, rgba(255,255,255,.35))" cx="15.3" cy="16.1" r="1"/>',
  // promotions: a scalloped badge with a percent sign cut through it
  promos: '<path fill="currentColor" fill-rule="evenodd" d="M10.6 2.9a2 2 0 0 1 2.8 0l1.2 1.1c.35.3.8.48 1.27.48l1.63.04a2 2 0 0 1 1.97 1.97l.04 1.63c0 .47.18.92.48 1.27l1.1 1.2a2 2 0 0 1 0 2.8l-1.1 1.2c-.3.35-.48.8-.48 1.27l-.04 1.63a2 2 0 0 1-1.97 1.97l-1.63.04c-.47 0-.92.18-1.27.48l-1.2 1.1a2 2 0 0 1-2.8 0l-1.2-1.1a1.98 1.98 0 0 0-1.27-.48l-1.63-.04a2 2 0 0 1-1.97-1.97l-.04-1.63c0-.47-.18-.92-.48-1.27l-1.1-1.2a2 2 0 0 1 0-2.8l1.1-1.2c.3-.35.48-.8.48-1.27l.04-1.63a2 2 0 0 1 1.97-1.97l1.63-.04c.47 0 .92-.18 1.27-.48l1.2-1.1ZM9.4 8.1a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm5.2 5.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm.4-4.4a.9.9 0 0 0-1.27 0l-5 5a.9.9 0 1 0 1.27 1.27l5-5a.9.9 0 0 0 0-1.27Z"/>',
  races: '<path fill="currentColor" d="M5 2.8c.55 0 1 .45 1 1v.5h11.6c.83 0 1.3.94.8 1.6L16.3 8.6l2.1 2.7c.5.66.03 1.6-.8 1.6H6v7.3a1 1 0 1 1-2 0V3.8c0-.55.45-1 1-1Z"/>',
  // a card standing in front of another, a heart cut through it
  casino: '<path fill="currentColor" opacity=".45" d="M4.6 5.2h3.2v13.6H4.6a1.8 1.8 0 0 1-1.8-1.8V7a1.8 1.8 0 0 1 1.8-1.8Z"/><path fill="currentColor" fill-rule="evenodd" d="M10.4 3h8.2a2.4 2.4 0 0 1 2.4 2.4v13.2a2.4 2.4 0 0 1-2.4 2.4h-8.2A2.4 2.4 0 0 1 8 18.6V5.4A2.4 2.4 0 0 1 10.4 3Zm4.1 13.9c.33 0 .64-.12.88-.33 2.2-1.87 3.72-3.27 3.72-5.04a2.5 2.5 0 0 0-2.5-2.5c-.88 0-1.66.44-2.1 1.1a2.55 2.55 0 0 0-2.1-1.1 2.5 2.5 0 0 0-2.5 2.5c0 1.77 1.52 3.17 3.72 5.04.24.21.55.33.88.33Z"/>',
  refer: '<circle fill="currentColor" cx="9" cy="7.6" r="3.6"/><path fill="currentColor" d="M2.4 18.6c0-3.4 2.95-6.1 6.6-6.1s6.6 2.7 6.6 6.1c0 .6-.45 1-1 1H3.4c-.55 0-1-.4-1-1Z"/><path fill="currentColor" d="M18.4 5.6c.55 0 1 .45 1 1v1.9h1.9a1 1 0 1 1 0 2h-1.9v1.9a1 1 0 1 1-2 0v-1.9h-1.9a1 1 0 1 1 0-2h1.9V6.6c0-.55.45-1 1-1Z"/>',
  // two playing cards, the front one with a spade cut out (Table Games)
  cards: '<path fill="currentColor" opacity=".55" d="M3.6 7.3 8.9 5.2l-.2 12.1-3.1 1.2a1.5 1.5 0 0 1-1.9-.9L2.7 9.2a1.5 1.5 0 0 1 .9-1.9Z"/><path fill="currentColor" fill-rule="evenodd" d="M11.5 2.5h7A2.5 2.5 0 0 1 21 5v14a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 9 19V5a2.5 2.5 0 0 1 2.5-2.5Zm3.5 5.6c-.9 1.3-3 2.6-3 4.4 0 1.1.9 1.9 1.9 1.9.3 0 .5-.1.7-.2l-.5 1.8h1.8l-.5-1.8c.2.1.4.2.7.2 1 0 1.9-.8 1.9-1.9 0-1.8-2.1-3.1-3-4.4Z"/>',
  // a raffle ticket: notched either side, a star cut through it, a perforated stub
  ticket: '<path fill="currentColor" fill-rule="evenodd" d="M4.5 5h15A2.5 2.5 0 0 1 22 7.5v2.2a2.3 2.3 0 0 0 0 4.6v2.2a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-2.2a2.3 2.3 0 0 0 0-4.6V7.5A2.5 2.5 0 0 1 4.5 5Zm4.8 4 .82 2.17 2.32.11-1.81 1.45.61 2.24-1.94-1.27-1.94 1.27.61-2.24-1.81-1.45 2.32-.11L9.3 9Zm6.2-1.5h1.2v2h-1.2v-2Zm0 3.5h1.2v2h-1.2v-2Zm0 3.5h1.2v2h-1.2v-2Z"/>',
  // the menu: a side panel (the drawer it opens)
  burger: '<path fill="currentColor" fill-rule="evenodd" d="M7.5 4h9A4.5 4.5 0 0 1 21 8.5v7a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 15.5v-7A4.5 4.5 0 0 1 7.5 4Zm7 3.4h1.6c.6 0 1 .45 1 1v7.2c0 .55-.4 1-1 1h-1.6c-.55 0-1-.45-1-1V8.4c0-.55.45-1 1-1Z"/>',
  // a megaphone with sound waves (Refer-A-Friend art)
  megaphone: '<path fill="currentColor" d="M15.6 4.1c.86-.5 1.9.12 1.9 1.1v13.6c0 .98-1.04 1.6-1.9 1.1L9.9 16.6H8.8l.9 3.3c.2.76-.37 1.5-1.15 1.5H7.3c-.55 0-1.03-.37-1.16-.9L5.2 16.5a3.2 3.2 0 0 1-2.7-3.16v-2.7A3.2 3.2 0 0 1 5.7 7.45h4.2Z"/><path fill="currentColor" d="M19.5 9.1a1 1 0 0 1 1.4.2 4.5 4.5 0 0 1 0 5.4 1 1 0 1 1-1.6-1.2 2.5 2.5 0 0 0 0-3 1 1 0 0 1 .2-1.4Z"/><path fill="currentColor" d="M21.3 6.3a1 1 0 0 1 1.4.1 8.6 8.6 0 0 1 0 11.2 1 1 0 0 1-1.5-1.3 6.6 6.6 0 0 0 0-8.6 1 1 0 0 1 .1-1.4Z"/>',
  // Slots: a lucky 777 (our own drawing; Casino wears the cherries)
  reels: '<defs><mask id="r7a" maskUnits="userSpaceOnUse"><rect width="24" height="24" fill="#fff"/><path d="M7.80,4.60L16.00,4.60L16.40,6.00L15.80,8.30L12.70,19.60L9.00,19.60L12.00,8.60L7.20,8.60Z" fill="#000" stroke="#000" stroke-width="1.7" stroke-linejoin="round"/></mask><mask id="r7b" maskUnits="userSpaceOnUse"><rect width="24" height="24" fill="#fff"/><path d="M14.80,3.80L23.00,3.80L23.40,5.20L22.80,7.50L19.70,18.80L16.00,18.80L19.00,7.80L14.20,7.80Z" fill="#000" stroke="#000" stroke-width="1.7" stroke-linejoin="round"/></mask></defs><path fill="currentColor" mask="url(#r7a)" d="M0.80,5.40L9.00,5.40L9.40,6.80L8.80,9.10L5.70,20.40L2.00,20.40L5.00,9.40L0.20,9.40Z"/><path fill="currentColor" mask="url(#r7b)" d="M7.80,4.60L16.00,4.60L16.40,6.00L15.80,8.30L12.70,19.60L9.00,19.60L12.00,8.60L7.20,8.60Z"/><path fill="currentColor" d="M14.80,3.80L23.00,3.80L23.40,5.20L22.80,7.50L19.70,18.80L16.00,18.80L19.00,7.80L14.20,7.80Z"/>',
  support: '<path fill="currentColor" d="M12 2.8a8.2 8.2 0 0 0-8.2 8.2v4.6A2.6 2.6 0 0 0 6.4 18.2h1a1.2 1.2 0 0 0 1.2-1.2v-4.6a1.2 1.2 0 0 0-1.2-1.2H5.9V11a6.1 6.1 0 0 1 12.2 0v.2h-1.5a1.2 1.2 0 0 0-1.2 1.2V17a1.2 1.2 0 0 0 1.2 1.2h1.5v.1c0 .65-.53 1.2-1.2 1.2h-3.2a1.4 1.4 0 1 0 0 2.1h3.2a3.3 3.3 0 0 0 3.3-3.3V11A8.2 8.2 0 0 0 12 2.8Z"/>',
};
const svg = (k: string, cls = 'ic'): string => {
  // the Casino Lobby wears the old slots icon; Slots has its own cherries
  if (k === 'lobby' || k === 'casino') return lib('slots', cls);
  // Originals wear the Raw Studio mark (the RS lock-up), not a generic icon
  if (k === 'originals') return `<img class="${cls} ic-raw" src="brand/raw-studio-rs2.png" alt="" aria-hidden="true" draggable="false">`;
  // Bet Stacks wears its own foil logo (the one on the bet receipt)
  if (k === 'betstacks') return betStacksIcon(cls);
  if (CUSTOM[k]) return `<svg class="${cls} sol" viewBox="0 0 24 24" aria-hidden="true">${CUSTOM[k]}</svg>`;
  return lib(k, cls);
};
const lib = (k: string, cls: string) => {
  const sol = SOLAR[ALIAS[k] ?? k] ?? SOLAR[k];
  if (sol) return `<svg class="${cls} sol" viewBox="0 0 24 24" aria-hidden="true">${sol}</svg>`;
  const ph = PH[ALIAS[k] ?? k];
  return ph ? `<svg class="${cls} ph" viewBox="${PH_VIEWBOX}" aria-hidden="true">${ph}</svg>` : `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] ?? ''}</svg>`;
};

/** Real Site (My Account switch): its own accounts and activity, nothing simulated; the demo keeps its seeded world */
const REAL = siteMode() === 'real';
// each site keeps its own local data (identity, favourites, recents…)
const SP = REAL ? 'smr.' : 'sm.';
const store = {
  get: (k: string, d: string) => {
    try {
      return localStorage.getItem(SP + k) ?? d;
    } catch {
      return d;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(SP + k, v);
    } catch {
      /* private mode */
    }
  },
};

const state = {
  api: undefined as unknown as PlatformClient,
  // the brand the page head already applied (cached, or the build's default), so the first paint is right
  studio: (window as { __brand?: { name?: string } }).__brand?.name ?? 'Raw Casino',
  /** the white-label logo (resolved URL), kept in step with the brand */
  logo: (window as { __brand?: { logo?: string } }).__brand?.logo ?? './brand/raw-casino-logo.png',
  /** the lockup / mark: the header shows this, the full logo is for loading screens and the footer */
  mark: (window as { __brand?: { mark?: string } }).__brand?.mark ?? './brand/raw-casino-rc.png',
  games: [] as LobbyGame[],
  currencies: ['USDT'],
  /** 'start' is the Home page (the studio's banner on top); 'home' is the Casino Lobby */
  view: 'start' as string,
  q: '',
  player: store.get('player', ''),
  currency: store.get('currency', 'USDT'),
  mode: 'real' as 'real' | 'fun', // Casino/Fun toggle removed from the header; demo play still available per game
  balance: 0,
  nav: 'root' as 'root' | 'casino' | 'promos' | 'sports',
  rail: store.get('rail', '0') === '1',
  favs: new Set<string>(JSON.parse(store.get('favs', '[]')) as string[]),
  recent: JSON.parse(store.get('recent', '[]')) as string[],
};
if (!state.player) {
  state.player = 'guest-' + Math.random().toString(36).slice(2, 8);
  store.set('player', state.player);
}

/** a game is NEW for its first 7 days after release */
const NEW_DAYS = 7;
/** a "New releases" carousel: the last 30 days, the same as the back office's preview and its label */
const NEW_ROW_DAYS = 30;
const isRecent = (g: { releasedAt?: string; status?: string }) => g.status !== 'disabled' && Date.now() - (Date.parse(String(g.releasedAt ?? '')) || 0) < NEW_ROW_DAYS * 86_400_000;
const gotwId = (at = Date.now()): string => gotwOf(state.games as never, at);
const isNew = (g: { releasedAt?: string; status?: string }) => g.status !== 'disabled' && Date.now() - (Date.parse(String(g.releasedAt ?? '')) || 0) < NEW_DAYS * 86_400_000;
const byId = (id: string) => state.games.find((g) => g.id === id);

// ------------------------------------------------------------------ addresses (every page is a link)
/** where the lobby lives (the page sets <base> from the address it was opened at) */
const BASE = new URL(document.baseURI).pathname;
const urlOf = (path: string) => BASE + path;
/** the address after the lobby's own, e.g. casino/slots */
const relPath = () => {
  let p = location.pathname;
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  return p.replace(/(^|\/)index\.html$/, '').replace(/\/+$/, '');
};
const onGamePath = () => /^casino\/games\//.test(relPath());
const gameSlug = (id: string) => slugify(byId(id)?.name ?? id) || id;
const gameBySlug = (slug: string) => state.games.find((g) => gameSlug(g.id) === slug || g.id === slug);
let fromPop = false;
/** pages opened inside the casino this visit, so a page's Back can return to where you came from */
let inAppSteps = 0;
let routed = false;
/** the address follows the page: a new entry for each page you open, so Back and links work */
function syncUrl() {
  if (fromPop || onGamePath()) return;
  const url = urlOf(pathOf(state.view));
  if (location.pathname !== url || location.search) {
    if (routed) {
      history.pushState(null, '', url);
      inAppSteps++;
    }
    else history.replaceState(null, '', url);
  }
  routed = true;
}
let seo: Seo = DEFAULT_SEO;
const guides = () => seo.guides.filter((g) => g.published);
const guideOf = (view: string) => (view.startsWith('guide-') ? guides().find((g) => g.slug === view.slice(6)) : undefined);
const brandName = () => state.studio || 'Raw Casino';
const fillBrand = (s: string) => s.replace(/\{brand\}/g, brandName());
/** the copy for what's on screen: an open game, a guide, or the page */
function currentSeo(): SeoPage | null {
  const r = routeOf(relPath());
  const g = r && 'game' in r ? gameBySlug(r.game) : undefined;
  if (g) {
    const over = pageSeo(seo, `game-${g.id}`, brandName());
    const auto: SeoPage = gameSeo(g, rtpText(g).replace(/(\.\d*?)0+%$/, '$1%').replace(/\.%$/, '%'), brandName());
    return over ? { ...auto, ...Object.fromEntries(Object.entries(over).filter(([, v]) => v)) } : auto;
  }
  const gd = guideOf(state.view);
  if (gd) return { title: `${fillBrand(gd.title)} | ${brandName()}`, description: fillBrand(gd.description), heading: '', body: '' };
  const key = state.view.startsWith('theme-') ? state.view : state.view;
  const p = pageSeo(seo, key, brandName());
  if (p) return p;
  const label = viewLabel(state.view);
  return { title: `${label} | ${brandName()}`, description: `${label} at ${brandName()}.`, heading: '', body: '' };
}
const setMeta = (sel: string, make: () => HTMLElement, attr: string, val: string) => {
  let el = document.head.querySelector<HTMLElement>(sel);
  if (!el) {
    el = make();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, val);
};
/** the tab title, the search description, the canonical address and the share card, for the page on screen */
function applyMeta() {
  const m = currentSeo();
  if (!m) return;
  document.title = m.title;
  const abs = (seo.siteUrl || location.origin) + location.pathname;
  const meta = (name: string, prop = false) => () => {
    const e = document.createElement('meta');
    e.setAttribute(prop ? 'property' : 'name', name);
    return e;
  };
  setMeta('meta[name="description"]', meta('description'), 'content', m.description);
  setMeta('meta[property="og:title"]', meta('og:title', true), 'content', m.title);
  setMeta('meta[property="og:description"]', meta('og:description', true), 'content', m.description);
  setMeta('meta[property="og:url"]', meta('og:url', true), 'content', abs);
  setMeta('meta[name="robots"]', meta('robots'), 'content', PRIVATE_VIEWS.has(state.view) && !onGamePath() ? 'noindex, follow' : 'index, follow');
  setMeta('link[rel="canonical"]', () => {
    const l = document.createElement('link');
    l.rel = 'canonical';
    return l;
  }, 'href', abs);
}
/** the copy above the footer (Stake's block): a few lines, then See more */
function renderSeo() {
  const el = document.querySelector<HTMLElement>('[data-seo]');
  if (!el) return;
  // the copy follows the address one level up when a page has none of its own: a game (casino/games/…) shows the
  // Casino page's copy, as games don't have their own (their tab title and search description stay per game)
  const m = onGamePath() ? pageSeo(seo, 'home', brandName()) : currentSeo();
  const isGuide = !!guideOf(state.view) || state.view === 'guides';
  if (!m || !m.body || isGuide || state.q.trim()) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.innerHTML = `<div class="seo-in"><div class="seo-txt" data-seo-txt>${m.heading ? `<h2>${esc(m.heading)}</h2>` : ''}${renderText(m.body, { base: BASE })}</div>
    <button class="seo-more" data-seo-more aria-expanded="false"><span>See more</span>${svg('chev')}</button></div>`;
  requestAnimationFrame(() => {
    const t = el.querySelector<HTMLElement>('[data-seo-txt]');
    if (t && t.scrollHeight <= t.clientHeight + 4) el.querySelector<HTMLElement>('[data-seo-more]')!.hidden = true;
  });
}
const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
/** a guide: back, title, last updated, share, then the article */
function guidePage(g: Guide) {
  const url = encodeURIComponent((seo.siteUrl || location.origin) + urlOf(`guides/${g.slug}`));
  const title = fillBrand(g.title);
  const t = encodeURIComponent(title);
  return `<article class="guide">
    <button class="guide-back" data-guide-back>${svg('chevl')}<span>Back</span></button>
    <header class="guide-h"><h1>${esc(title)}</h1>
      <div class="guide-meta"><span>Last updated ${esc(fmtDate(g.updatedAt))}</span>
        <span class="guide-share"><a href="https://x.com/intent/post?text=${t}&url=${url}" target="_blank" rel="noopener" aria-label="Share on X">${socialSvg('x')}</a><a href="https://t.me/share/url?url=${url}&text=${t}" target="_blank" rel="noopener" aria-label="Share on Telegram">${socialSvg('telegram')}</a><a href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener" aria-label="Share on Facebook">${socialSvg('facebook')}</a><button data-copy-link aria-label="Copy link">${svg('copy')}</button></span></div>
    </header>
    <div class="guide-body">${renderText(fillBrand(g.body), { base: BASE })}</div>
  </article>`;
}
function guidesPage() {
  const list = guides();
  return `<section class="guides"><div class="row-h"><h2>${svg('book', 'ic row-ic')}Guides<small>${list.length}</small></h2></div>
    <div class="guide-grid">${list.map((g) => `<a class="guide-card" href="${esc(urlOf(`guides/${g.slug}`))}" data-href="guides/${esc(g.slug)}"><b>${esc(fillBrand(g.title))}</b><span>${esc(fillBrand(g.description))}</span><em>Updated ${esc(fmtDate(g.updatedAt))}</em></a>`).join('')}</div></section>`;
}
const SOCIAL_PATHS: Record<string, string> = {
  x: '<path d="M4 4l16 16M20 4L4 20" stroke-width="2.2"/>',
  telegram: '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r="0.6" fill="currentColor"/>',
  discord: '<path d="M7 7.5c3-1.4 7-1.4 10 0l1.6 8.5c-1.4 1.2-3 1.9-4.6 2.2l-.8-1.6m-3.4 1.6c-1.6-.3-3.2-1-4.6-2.2z"/><circle cx="9.6" cy="12.6" r="1.1" fill="currentColor"/><circle cx="14.4" cy="12.6" r="1.1" fill="currentColor"/>',
  youtube: '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.5 9.5l4 2.5-4 2.5z" fill="currentColor"/>',
  tiktok: '<path d="M13 4v10.5a3 3 0 11-3-3M13 4c.5 2.4 2.2 4 4.5 4.2"/>',
  facebook: '<path d="M14 21v-8h3l.5-3.5H14V7.8c0-1 .3-1.8 1.8-1.8H18V3.1c-.4 0-1.6-.1-3-.1-3 0-4.6 1.7-4.6 4.8v1.7H7.5V13h2.9v8"/>',
};
const socialSvg = (k: string) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SOCIAL_PATHS[k] ?? ''}</svg>`;
const SOCIAL_NAMES: Record<string, string> = { x: 'X', instagram: 'Instagram', telegram: 'Telegram', discord: 'Discord', youtube: 'YouTube', tiktok: 'TikTok' };
/** the footer: brand, columns of links, language, socials, and the small print */
function footerHtml() {
  const a = (path: string, label: string) => `<a href="${esc(urlOf(path))}" data-href="${esc(path)}">${esc(label)}</a>`;
  const b = (attr: string, label: string) => `<button ${attr}>${esc(label)}</button>`;
  const socials = (seo.socials.length ? seo.socials : (['x', 'instagram', 'telegram', 'discord', 'youtube'] as const).map((id) => ({ id, url: '' })))
    .map((x) => (x.url ? `<a class="ft-soc" href="${esc(x.url)}" target="_blank" rel="noopener me" aria-label="${SOCIAL_NAMES[x.id]}">${socialSvg(x.id)}</a>` : `<span class="ft-soc off" title="${SOCIAL_NAMES[x.id]}: coming soon" aria-label="${SOCIAL_NAMES[x.id]}">${socialSvg(x.id)}</span>`))
    .join('');
  const lang = prefs.lang || 'en';
  const cur = LANGS.find(([k]) => k === lang) ?? LANGS[0]!;
  // the footer is managed in the back office (Content → Footer); unset, the launch footer
  const ft = content.footer ?? DEFAULT_FOOTER;
  return `<div class="ft-top">
      <div class="ft-brand"><img class="logo" data-brand-logo src="${esc(state.logo)}" alt="${esc(state.studio)}">
        <p>${esc(ft.blurb)}</p>
        <div class="ft-socs">${socials}</div></div>
      <nav class="ft-cols" aria-label="Footer">
        ${ft.cols.map((c) => `<div><h4>${esc(c.title)}</h4>${c.links.map((l) => (l.to === 'support' ? b('data-support', l.label) : /^https:\/\//.test(l.to) ? `<a href="${esc(l.to)}" target="_blank" rel="noopener">${esc(l.label)}</a>` : a(l.to, l.label))).join('')}</div>`).join('')}
      </nav>
    </div>
    <div class="ft-bar">
      <label class="ft-lang">${flag(cur[2])}<select data-ft-lang aria-label="Language">${LANGS.map(([k, n]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <p class="foot-note"><span class="age">18+</span> ${esc(ft.note)}${REAL ? '' : ' Demo: balances are play money.'}</p>
      <span class="ft-copy">© ${new Date().getFullYear()} ${esc(state.studio)}</span>
    </div>`;
}
function renderFooter() {
  const f = document.querySelector<HTMLElement>('[data-foot]');
  if (!f) return;
  f.innerHTML = footerHtml();
  f.querySelector<HTMLSelectElement>('[data-ft-lang]')?.addEventListener('change', (e) => {
    prefs.lang = (e.currentTarget as HTMLSelectElement).value;
    store.set('lang', prefs.lang);
    // the whole casino switches language: simplest and safest is to load it again in the new one
    location.reload();
  });
}
/** every game is exactly one kind: an Original (crash, plinko…), a scratch card, or a slot */
type Kind = 'slots' | 'originals' | 'scratch';
/** our own games (everything from the house studios) are Originals: they count double towards VIP */
const ORIGINAL_STUDIOS = ['Raw Studio', 'Raw Originals', 'Slotzi', 'Slotzi Originals'];
const isOriginal = (g: LobbyGame) => (g as LobbyGame & { original?: boolean }).original ?? ORIGINAL_STUDIOS.includes(g.studio);
const VIP2 = '<span class="vip2" tabindex="0" aria-describedby="vip2-tip">2× VIP<span class="vip2-tip" role="tooltip"><i class="vip2-ic" aria-hidden="true"></i><span><b>Double VIP progress</b>Every wager on our Originals counts twice towards your next VIP level.</span></span></span>';
const scratchLast = (g: { tags: string[] }) => (g.tags.includes('scratch') ? 1 : 0);
const kindOf = (g: LobbyGame): Kind => (g.tags.includes('originals') ? 'originals' : g.tags.includes('scratch') ? 'scratch' : 'slots');
/** the Originals (Crash, Plinko …): the games tagged originals, not every game from our studios */
const isOriginalGame = (g: LobbyGame) => kindOf(g) === 'originals';
/** everything in the lobby is ours, so Raw Originals shows every game: the house games first, then the slots, scratch cards last */
const allOriginals = (list: LobbyGame[]) => [...list.filter(isOriginalGame), ...list.filter((g) => kindOf(g) === 'slots'), ...list.filter((g) => kindOf(g) === 'scratch')];
/**
 * Trending: Game of the Week leads, then what most people are playing right now, then Hot and Popular,
 * then the newest; kinds take turns (slot, Original, slot …) so it never mirrors another row. Scratch cards last.
 */
/** a game's spotlight: set on the game, or by the badge staff gave its banner (Lobby content) */
function spotOf(g: LobbyGame): string {
  if (isNew(g)) return 'new';
  if (g.id === gotwId()) return 'game-of-the-week';
  if (g.spotlight && g.spotlight !== 'game-of-the-week') return g.spotlight;
  const b = [...(content.homeBanners ?? []), ...(content.casinoBanners ?? [])].find((x) => x.on && x.kind === 'game' && x.gameId === g.id && x.badge);
  return b?.badge ?? '';
}
function trendingOrder(list: LobbyGame[]) {
  const boost = (g: LobbyGame) => ({ 'game-of-the-week': 3, hot: 2, popular: 1 })[spotOf(g)] ?? 0;
  const gotw = (g: LobbyGame) => (spotOf(g) === 'game-of-the-week' ? 1 : 0);
  const sorted = [...list].sort((a, b) => gotw(b) - gotw(a) || (playing[b.id] ?? 0) - (playing[a.id] ?? 0) || boost(b) - boost(a) || (Date.parse(String(b.releasedAt ?? '')) || 0) - (Date.parse(String(a.releasedAt ?? '')) || 0));
  const lead = sorted.filter((g) => gotw(g) || (playing[g.id] ?? 0) > 0);
  const rest = sorted.filter((g) => !lead.includes(g) && !g.tags.includes('scratch'));
  const lanes = [rest.filter((g) => kindOf(g) === 'slots'), rest.filter((g) => kindOf(g) === 'originals')];
  const mixed: LobbyGame[] = [];
  for (let i = 0; mixed.length < rest.length; i++) for (const l of lanes) if (l[i]) mixed.push(l[i]!);
  return [...lead.filter((g) => !g.tags.includes('scratch')), ...mixed, ...sorted.filter((g) => g.tags.includes('scratch'))];
}
function inView(g: LobbyGame, v: string) {
  switch (v) {
    case 'all':
    case 'home':
    case 'start':
      return true;
    case 'originals':
      return true;
    case 'trending':
      return true;
    case 'slots':
    case 'scratch':
      return kindOf(g) === v;
    case 'new':
      return isRecent(g);
    case 'bonus-buy':
      return !!g.bonusBuyCost;
    case 'wheel':
      // slots with a wheel feature and the Wheel original
      return g.mechanic === 'wheelRespin' || g.mechanic === 'wheel';
    case 'favourites':
      return state.favs.has(g.id);
    case v.startsWith('theme-') ? v : '\u0000':
      return !!THEMES.find((t) => `theme-${t.key}` === v)?.has(g);
    case 'recent':
      return state.recent.includes(g.id);
    default:
      return g.tags.includes(v);
  }
}
const PAGE_LABEL: Record<string, string> = { sports: 'Sports', trending: 'Trending Games', tournaments: 'Tournaments', promos: 'Promotions', races: 'Races', challenges: 'Challenges', raffle: 'Weekly Raffle', vip: 'VIP Club', refer: 'Refer-A-Friend', settings: 'Settings', packs: 'Booster Packs' };
const viewLabel = (v: string): string => PAGE_LABEL[v] ?? (v.startsWith('theme-') ? (THEMES.find((t) => `theme-${t.key}` === v)?.name ?? 'Games') : v === 'start' ? 'Home' : v === 'packs' ? 'Booster Packs' : v === 'favourites' ? 'Favourites' : v === 'recent' ? 'Continue Playing' : v === 'bets' ? 'My Bets' : v === 'txs' ? 'Transactions' : VIEWS.find((x) => x.id === v)?.label ?? 'Games');
const viewIcon = (v: string) => (v === 'favourites' ? 'heart' : v === 'recent' ? 'resume' : v === 'trending' ? 'spark' : VIEWS.find((x) => x.id === v)?.icon ?? 'seven');

// ------------------------------------------------------------------ pieces

/** games whose tile art carries the Raw Studio logo, in the order of art/tile-logos.png (a mask of each logo's letters,
 *  so the logo can be lit as foil exactly where it's printed) */
/** tiles whose Raw Studio lockup sits exactly where another tile's does share its holo mask */
const LOGO_SAME: Record<string, string> = { craps: 'roulette', coinflip: 'chicken' };
const TILE_LOGOS = ['blackjack', 'chicken', 'crash', 'plinko', 'wheel', 'thunder-wheel', 'lantern-lode', 'emerald-fortune', 'gold-bullion', 'tycoon-street', 'dice', 'roulette'];
function tile(g: LobbyGame) {
  const src = g.tile ?? g.thumb;
  const art = src ? `<img class="art" src="${esc(src)}" alt="" loading="lazy" decoding="async">` : `<div class="art gen"><b>${esc(g.name)}</b></div>`;
  const li = TILE_LOGOS.indexOf(LOGO_SAME[g.id] ?? g.id);
  return `<article class="tile" data-game="${esc(g.id)}" tabindex="0" aria-label="${esc(g.name)}">
    ${art}<i class="t-holo" aria-hidden="true"></i><i class="t-glare" aria-hidden="true"></i>${li >= 0 ? `<i class="t-logo" style="--li:${li}" aria-hidden="true"></i>` : ''}${isNew(g) ? `<span class="t-new">${svg('new')}New</span>` : ''}${(g as LobbyGame & { maintenance?: boolean }).maintenance ? '<span class="t-maint">Back soon</span>' : ''}
    <div class="tile-acts">
      <button class="fav${state.favs.has(g.id) ? ' on' : ''}" data-fav="${esc(g.id)}" aria-label="Favourite ${esc(g.name)}">${svg('heart')}</button>
    </div>
    <button class="tile-mini" data-mini="${esc(g.id)}" aria-label="Play ${esc(g.name)} in mini player" title="Mini player">${svg('ext')}</button>
    ${playingLine(g.id)}
  </article>`;
}

/** a carousel's heading opens its full page (with its own address) when it has one */
const ROW_VIEW: Record<string, string> = { originals: 'originals', slots: 'slots', scratch: 'scratch', trending: 'trending', 'sx-trend': 'trending', new: 'new', 'bonus-buy': 'bonus-buy', packs: 'packs', recent: 'recent' };
function row(id: string, title: string, icon: string, list: string, chip = '', source = id) {
  const view = ROW_VIEW[source];
  const head = `${svg(icon, 'ic row-ic')}${esc(title)}${svg('chev', 'ic row-chev')}`;
  return `<section class="row" data-row="${id}">
    <div class="row-h">
      <h2>${view ? `<a class="row-link" href="${esc(urlOf(pathOf(view)))}" data-href="${esc(pathOf(view))}" aria-label="See all ${esc(title)}">${head}</a>` : head}</h2>${chip}
      <div class="row-nav"><button data-scroll="-1" aria-label="Scroll left">${svg('chevl')}</button><button data-scroll="1" aria-label="Scroll right">${svg('chev')}</button></div>
    </div>
    <div class="track">${list}</div>
  </section>`;
}

/** a Top 10 rank drawn as foil: silver, the booster packs' holo over it, a light sweep across. Drawn (not typed) so every
 *  browser shows the whole number, and the 10 squeezes into one digit's width like Netflix's */
function rankSvg(n: number) {
  const id = `t10r${n}`;
  const holo = new URL('packs/holo.jpg', document.baseURI).href;
  const txt = (fill: string, extra = '') =>
    `<text x="82" y="97" text-anchor="end" font-size="96" font-weight="900" font-style="italic" fill="${fill}"${n === 10 ? ' textLength="66" lengthAdjust="spacingAndGlyphs"' : ''}${extra}>${n}</text>`;
  return `<svg class="t10-n" viewBox="0 0 86 100" aria-hidden="true" data-n="${n}">
    <defs>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#d3d9df"/><stop offset=".55" stop-color="#8f99a4"/><stop offset=".78" stop-color="#e9ecef"/><stop offset="1" stop-color="#a7b0b9"/></linearGradient>
      <pattern id="${id}h" patternUnits="userSpaceOnUse" width="240" height="240"><image href="${holo}" width="240" height="240" preserveAspectRatio="xMidYMid slice"/><animateTransform attributeName="patternTransform" type="translate" values="0 0;-120 -80;0 0" dur="${9 + n * 0.7}s" repeatCount="indefinite"/></pattern>
      <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0.35" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.85"/><stop offset="0.65" stop-color="#fff" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" values="-1.2 0;1.2 0;1.2 0" keyTimes="0;0.45;1" dur="${5.5 + (n % 3)}s" begin="${n * 0.35}s" repeatCount="indefinite"/></linearGradient>
    </defs>
    ${txt(`url(#${id}s)`)}
    ${txt(`url(#${id}h)`, ` class="t10-holo"`)}
    ${txt(`url(#${id}g)`, ` class="t10-sheen"`)}
  </svg>`;
}

/** Top 10, like Netflix's: a big silver-foil rank beside each tile. Ranked by who's playing now; scratch cards still come last */
function top10Row(live: LobbyGame[], title = 'Top 10', icon = 'trophy', picked?: LobbyGame[]) {
  const games = (picked ?? live
    .filter((g) => g.status === 'live')
    .sort((a, b) => scratchLast(a) - scratchLast(b) || (playing[b.id] ?? 0) - (playing[a.id] ?? 0) || b.releasedAt.localeCompare(a.releasedAt)))
    .slice(0, 10);
  if (games.length < 3) return '';
  const items = games.map((g, i) => `<div class="t10${i === 0 ? ' t10-1' : ''}">${rankSvg(i + 1)}${tile(g)}</div>`).join('');
  return `<section class="row t10-row" data-row="top10">
    <div class="row-h">
      <h2>${svg(icon, 'ic row-ic')}${esc(title)}</h2>
      <div class="row-nav"><button data-scroll="-1" aria-label="Scroll left">${svg('chevl')}</button><button data-scroll="1" aria-label="Scroll right">${svg('chev')}</button></div>
    </div>
    <div class="track t10-track">${items}</div>
  </section>`;
}

/** one Casino carousel from the back office's list: where its games come from, its title and icon */
function casinoRow(r: ContentRow, live: LobbyGame[]) {
  const title = r.source === 'originals' && r.title === 'Originals' ? 'Raw Originals' : r.title;
  const by = (f: (g: LobbyGame) => boolean) => live.filter(f);
  let games: LobbyGame[];
  switch (r.source) {
    case 'top10':
      if (!r.style || r.style === 'top10') return top10Row(live, title, r.icon);
      games = live.filter((g) => g.status === 'live').sort((a, b) => scratchLast(a) - scratchLast(b) || (playing[b.id] ?? 0) - (playing[a.id] ?? 0)).slice(0, 10);
      break;
    case 'packs':
      return shop.length ? row(r.id, title, r.icon, shop.map(packCard).join(''), '', r.source) : '';
    case 'originals':
      games = allOriginals(live);
      break;
    case 'slots':
    case 'scratch':
      games = by((g) => kindOf(g) === r.source);
      break;
    case 'trending':
      games = trendingOrder(live).slice(0, 20);
      break;
    // ranked by real money over the last 7 days (the order only); games with no play yet follow, trending first
    case 'wagered':
    case 'ggr': {
      const order = ranks[r.source];
      const ranked = order.map((id) => live.find((g) => g.id === id)).filter((g): g is LobbyGame => !!g);
      games = [...ranked, ...trendingOrder(live).filter((g) => !ranked.includes(g))].slice(0, 20);
      break;
    }
    case 'new':
      games = by(isRecent).sort((a, b) => (Date.parse(String(b.releasedAt ?? '')) || 0) - (Date.parse(String(a.releasedAt ?? '')) || 0));
      break;
    case 'bonus-buy':
      games = by((g) => !!g.bonusBuyCost);
      break;
    default:
      games = (r.games ?? []).map((id) => live.find((g) => g.id === id)).filter((g): g is LobbyGame => !!g);
  }
  // the look the back office picked: Top 10 ranks any list; big tiles are the same carousel, larger
  if (r.style === 'top10') return top10Row(live, title, r.icon, games);
  const html = games.length ? row(r.id, title, r.icon, games.map(tile).join(''), r.source === 'originals' ? VIP2 : '', r.source) : '';
  return r.style === 'big' ? html.replace('<section class="row"', '<section class="row row-big"') : html;
}

function shell() {
  const initials = state.player.replace(/^guest-/, '').slice(0, 2).toUpperCase();
  // A (one card) is the default; B and C stay reachable with ?nav=b|c while the look settles
  const navStyle = new URLSearchParams(location.search).get('nav') ?? 'a';
  if (/^[abc]$/.test(navStyle)) document.body.classList.add(`nav-${navStyle}`);
  $('#app').innerHTML = `
  <header class="hdr">
    <a class="brand" href="./" aria-label="${esc(state.studio)} lobby"><img class="logo" data-brand-logo src="${esc(state.logo)}" alt="${esc(state.studio)}"></a>
    <div class="hdr-c">
      <div class="wbar" data-wbar>
        <button class="wb-coin" data-wdrop aria-label="Choose currency" aria-haspopup="listbox" aria-expanded="false"><span data-coin></span></button>
        <button class="wb-amt" data-wdrop aria-label="Balance"><b data-balance>—</b></button>
        <button class="wb-wal" data-wallet aria-label="Wallet">${svg('wallet')}</button>
        <div class="wdrop" data-wdrop-pop hidden>
          <label class="wd-search">${svg('search')}<input data-wsearch placeholder="Search Currencies" autocomplete="off" spellcheck="false"></label>
          <div class="wd-list" data-wlist role="listbox"></div>
          <button class="wd-set" data-wset>Wallet Settings</button>
        </div>
      </div>
    </div>
    <div class="hdr-r">
      <button class="bst-chip" data-boost-chip hidden></button>
      <button class="hbtn" data-search aria-label="Search">${svg('search')}</button>
      <div class="hgroup">
        <button class="hg-btn gift" data-rewards aria-label="Rewards">${svg('gift')}<i class="cnt" data-rw-dot hidden></i></button>
        <button class="hg-btn" data-notes aria-label="Notifications">${svg('bell')}</button>
        <button class="hg-acct" data-account aria-label="Account"><span class="avatar">${svg('user')}</span>${svg('chev', 'ic hg-chev')}</button>
        <button class="hg-btn" data-xp-menu aria-label="Chat, For You and Betslip" aria-haspopup="menu">${svg('panel')}</button>
      </div>
      <div class="hg-auth"><button class="ha-in" data-signin="in">Sign in</button><button class="ha-reg" data-signin="up">Register</button><button class="hbtn ha-xp" data-xp-menu aria-label="Chat, For You and Betslip" aria-haspopup="menu">${svg('panel')}</button></div>
    </div>
    <div class="rw-pop" data-rw-pop hidden></div>
    <div class="hpop" data-hpop hidden></div>
    <div class="xpm" data-xpm hidden role="menu"><button data-xp-open="chat" role="menuitem">${svg('chat')}<span>Chat</span>${onlineBadge()}</button><button data-xp-open="foryou" role="menuitem">${svg('fire')}<span>For You</span></button><button data-bs-open role="menuitem">${svg('bets')}<span>Betslip</span>${slipCountBadge()}</button></div>
  </header>
  <aside class="side" data-sidebar>
    <div class="sn-top">
      <button class="sn-btn sn-toggle" data-nav-toggle aria-label="Collapse menu" data-tip="Collapse">${svg('menu')}</button>
      <button class="sn-btn sn-close" data-side aria-label="Close menu">${svg('close')}</button>
      <img class="sn-logo" data-brand-logo src="${esc(state.logo)}" alt="${esc(state.studio)}">
      <div class="sn-cluster">
        <button class="sn-btn" data-nav-root aria-label="Home" data-tip="Home">${svg('home')}<span class="sn-bl">Home</span></button>
        <button class="sn-btn" data-nav-casino aria-label="Casino" data-tip="Casino">${svg('slots')}<span class="sn-bl">Casino</span></button>
        <button class="sn-btn" data-view="sports" aria-label="Sports" data-tip="Go to Sports">${svg('sports')}<span class="sn-bl">Sports</span></button>
      </div>
    </div>
    <button class="sn-search" data-search aria-label="Search ${esc(state.studio)}">${svg('search')}<span>Search ${esc(state.studio)}</span></button>
    <div class="sn-panel" data-nav-panel></div>
  </aside>
  <div class="scrim" data-side></div>
  <main class="main">
    <section class="hero" data-hero></section>
    <section class="gbn" data-promos></section>
    <div class="filter">
      <label class="search">${svg('search')}<input type="search" placeholder="Search Games, Sports, Teams, Promotions" data-q aria-label="Search games, sports, teams and promotions"><kbd>Cmd + K</kbd></label>
    </div>
    <nav class="tabs" aria-label="Categories">${CASINO_TABS.map((v) => `<button data-view="${v.id}">${svg(v.icon)}<span>${v.label}</span></button>`).join('')}</nav>
    <nav class="tabs ptabs" aria-label="Promotions">${PROMO_TABS.map((v) => ('soon' in v ? `<span class="pt-soon" aria-disabled="true">${svg(v.icon)}<span>${v.label}</span><i class="soon-tag">Soon</i></span>` : `<button ${v.view === 'refer' ? 'data-refer data-view-tab="refer"' : `data-view="${v.view}"`}>${svg(v.icon)}<span>${v.label}</span></button>`)).join('')}</nav>
    <div data-content></div>
    <section data-feed></section>
    <section class="seo" data-seo hidden></section>
    <footer class="foot" data-foot></footer>
  </main>
  <button class="bs-bar" data-bs-open hidden>${svg('bets')}<span>Betslip</span>${slipCountBadge()}</button>
  <nav class="mnav" aria-label="Quick menu">
    <div class="mpill mp-seg" data-mseg><i class="mp-ind" aria-hidden="true"></i><button data-nav-root aria-label="Home">${svg('home')}</button><button data-nav-casino aria-label="Casino">${svg('slots')}</button><button data-nav-sports aria-label="Sports">${svg('sports')}</button></div>
    <div class="mpill"><button class="mp-slip" data-bs-open aria-label="Betslip" hidden>${svg('bets')}${slipCountBadge()}</button><button data-rewards aria-label="Rewards">${svg('gift')}</button><button class="mp-chat" data-xp-open="chat" aria-label="Chat">${svg('chat')}</button><button data-side aria-label="Menu">${svg('burger')}</button></div>
  </nav>`;
}

type NavRow = { label: string; icon: string; view?: string; act?: string; href?: string; chev?: boolean; ext?: boolean; /** not open yet: a Soon tag, can't be tapped */ soon?: boolean; /** a small tag after the name (Sports: Soon), still tappable */ tag?: string } | { section: string } | { last: true };
const NAV: Record<'root' | 'casino' | 'promos', { title: string; rows: NavRow[] }> = {
  root: {
    title: 'Home',
    rows: [
      { label: 'Casino', icon: 'slots', act: 'nav-casino', chev: true },
      sbOpen() ? { label: 'Sports', icon: 'sports', view: 'sports', chev: true } : { label: 'Sports', icon: 'sports', view: 'sports', tag: 'Soon' },
      { label: 'Promotions', icon: 'promos', act: 'nav-promos', chev: true },
      { section: 'Rewards' },
      { label: 'Bet Stacks', icon: 'betstacks', act: 'sb-stack' },
      { label: 'Rewards', icon: 'gift', act: 'rewards' },
      { label: 'Booster Packs', icon: 'buy', view: 'packs' },
      { label: 'Weekly Raffle', icon: 'ticket', view: 'raffle' },
      { section: `Inside ${state.studio}` },
      { label: 'Refer-A-Friend', icon: 'refer', act: 'refer' },
      { label: 'Chat', icon: 'chat', act: 'xp-open="chat"' },
      { label: 'Live Support', icon: 'support', act: 'support' },
      { label: 'For You', icon: 'fire', act: 'xp-foryou' },
      { label: 'Add to home screen', icon: 'a-phone', act: 'get-app' },
    ],
  },
  promos: {
    title: 'Promotions',
    rows: [
      { section: 'Promotions' },
      { label: 'All Promotions', icon: 'promos', view: 'promos' },
      { label: 'Races', icon: 'races', view: 'races' },
      { label: 'Tournaments', icon: 'trophy', view: 'tournaments' },
      { label: 'Weekly Raffle', icon: 'ticket', view: 'raffle' },
      { label: 'Refer-A-Friend', icon: 'refer', act: 'refer' },
    ],
  },
  casino: {
    title: 'Casino',
    rows: [
      { section: 'My Casino' },
      { last: true },
      { label: 'Casino Lobby', icon: 'lobby', view: 'home' },
      { label: 'Favourites', icon: 'heart', view: 'favourites' },
      { label: 'Continue Playing', icon: 'resume', view: 'recent' },
      { label: 'Booster Packs', icon: 'buy', view: 'packs' },
      { section: 'Games' },
      ...VIEWS.filter((v) => v.id !== 'home').map((v) => ({ label: v.label, icon: v.icon, view: v.id })),
    ],
  },
};

let navShown = '';
let navHtml = '';
function renderNav() {
  const n = state.nav === 'sports' ? { title: 'Sports', rows: [] as NavRow[] } : NAV[state.nav];
  const rows = state.nav === 'sports' ? sportsNavRows(state.view) : n.rows
    .map((r) => {
      if ('section' in r) return `<div class="sn-label"><span>${esc(r.section)}</span></div>`;
      // the VIP Club waits for its art (?missions previews it)
      if ('last' in r) return lastRow();
      const inner = `${svg(r.icon)}<span class="sn-t">${esc(r.label)}</span>${r.tag ? `<span class="soon-tag">${esc(r.tag)}</span>` : ''}${r.act === 'xp-open="chat"' ? onlineBadge() : ''}${r.chev ? svg('chev', 'ic sn-chev') : r.ext ? svg('ext', 'ic sn-chev') : ''}`;
      if (r.soon) return `<span class="sn-row is-soon" aria-disabled="true">${svg(r.icon)}<span class="sn-t">${esc(r.label)}</span><span class="soon-tag">Soon</span></span>`;
      const attrs = `class="sn-row" data-tip="${esc(r.label)}"`;
      if (r.href) return `<a ${attrs} href="${esc(r.href)}">${inner}</a>`;
      const act = r.view ? `data-view="${r.view}"` : r.act === 'fair' ? 'data-fair' : `data-${r.act}`;
      return `<button ${attrs} ${act}>${inner}</button>`;
    })
    .join('');
  const sh = state.nav === 'sports' ? sportsNavHead(state.view) : null;
  const head = state.nav === 'root' ? '' : sh ? `<button class="sn-head" data-view="${esc(sh.view)}" data-tip="All sports">${svg('chevl')}<span class="sn-t">${esc(sh.title)}</span></button>` : `<button class="sn-head" data-nav-back data-tip="Back">${svg('chevl')}<span class="sn-t">${n.title}</span></button>`;
  // Missions and VIP sit together at the foot of the panel; Provably Fair and the back office live in the footer
  // the sports menu keeps its foot to missions and the race: no VIP level card there
  const vipRow = LOYALTY_UI ? levelLine('nav') || `<button class="sn-row" data-view="vip" data-tip="VIP Club">${svg('trophy')}<span class="sn-t">VIP Club</span></button>` : '';
  const panel = $('[data-nav-panel]');
  // moving between Home and Casino: the old menu slides out as the new one slides in
  const dir = navShown && navShown !== state.nav ? (state.nav === 'root' ? -1 : 1) : 0;
  let ghost: HTMLElement | null = null;
  if (dir && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    ghost = document.createElement('div');
    ghost.className = 'sn-ghost';
    ghost.innerHTML = panel.innerHTML;
    ghost.querySelector('.sn-list')?.scrollTo(0, panel.querySelector('.sn-list')?.scrollTop ?? 0);
  }
  const html = `${head}<div class="sn-list${head ? '' : ' root'}">${rows}<div class="sn-foot">${cardHtml()}${raceNav()}${vipRow}</div></div>`;
  // nothing changed: leave the panel alone (keeps a running slide and the scroll position)
  if (!dir && html === navHtml && panel.querySelector('.sn-list')) return navChrome();
  navHtml = html;
  panel.innerHTML = html;
  navShown = state.nav;
  if (ghost) {
    panel.appendChild(ghost);
    const ease = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
    ghost.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-dir * 28}%)`, opacity: 0 }], { duration: 260, easing: ease, fill: 'forwards' }).finished.then(() => ghost!.remove());
    for (const el of panel.querySelectorAll<HTMLElement>(':scope > :not(.sn-ghost)'))
      el.animate([{ transform: `translateX(${dir * 28}%)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 320, easing: ease });
  }
  navChrome();
}
/** soft dark fade at whichever end of a scrolling list still has more to show */
function scrollFade(el: Element | null | undefined) {
  if (!(el instanceof HTMLElement)) return;
  const max = el.scrollHeight - el.clientHeight;
  el.classList.toggle('fade-t', el.scrollTop > 2);
  el.classList.toggle('fade-b', max > 2 && el.scrollTop < max - 2);
}
const navFade = () => requestAnimationFrame(() => scrollFade(document.querySelector('[data-nav-panel] > .sn-list')));
// the nav list fades at its ends while it scrolls
document.addEventListener('scroll', (e) => {
  const t = e.target;
  if (t instanceof Element && t.matches('.sn-list')) scrollFade(t);
}, { passive: true, capture: true });
window.addEventListener('resize', navFade);
/** which menu a page belongs to: Casino pages → Casino, promotions → Promotions, anything else → Home */
function navFor(view: string): 'root' | 'casino' | 'promos' | 'sports' {
  if (isSports(view)) return sbOpen() ? 'sports' : 'root';
  return view === 'home' || view.startsWith('theme-') || VIEWS.some((v) => v.id === view) ? 'casino' : PROMO_VIEWS.has(view) ? 'promos' : 'root';
}
/** the parts of the nav that change without rebuilding the panel: which menu is lit, rail or full, the active row */
function navChrome() {
  navFade();
  $('[data-nav-root]').classList.toggle('on', state.nav === 'root' && !isSports(state.view));
  $('[data-nav-casino]').classList.toggle('on', state.nav === 'casino');
  // Promotions left the top row (it's in the menu below): Home, Casino and Sports up there
  document.querySelector('.sn-cluster [data-nav-promos]')?.classList.toggle('on', state.nav === 'promos');
  document.body.classList.toggle('rail', state.rail);
  const t = $('[data-nav-toggle]');
  t.dataset.tip = state.rail ? 'Expand' : 'Collapse';
  t.innerHTML = svg(state.rail ? 'menu-open' : 'menu');
  t.setAttribute('aria-label', state.rail ? 'Expand menu' : 'Collapse menu');
  $$('.sn-row[data-view]').forEach((b) => b.classList.toggle('on', !state.q && b.dataset.view === state.view));
}

/** the player's own preferences, kept on this device */
const prefs = {
  nick: store.get('nick', ''),
  email: store.get('email', ''),
  lang: store.get('lang', 'en'),
  sound: store.get('sound', '1') !== '0',
  motion: store.get('motion', '1') !== '0',
  hideBal: store.get('hideBal', '0') === '1',
  remind: Number(store.get('remind', '0')),
  since: Number(store.get('since', '0')) || (store.set('since', String(Date.now())), Date.now()),
};
const LANGS: [string, string, string][] = [['en', 'English', 'gb'], ['es', 'Español', 'es']];
function applyPrefs() {
  sfx.setOn(prefs.sound);
  document.body.classList.toggle('calm', !prefs.motion);
  document.body.classList.toggle('hide-bal', prefs.hideBal);
  armReminder();
}
/** a gentle nudge after a stretch of play, if the player asked for one */
let remindTimer = 0;
function armReminder() {
  clearInterval(remindTimer);
  if (!prefs.remind) return;
  const start = Date.now();
  remindTimer = window.setInterval(() => {
    const mins = Math.round((Date.now() - start) / 60_000);
    toast(`You've been playing for ${mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60 ? `${mins % 60}m` : ''}`.trim() : `${mins} minutes`}. Fancy a break?`, 'info', { title: 'Time check' });
  }, prefs.remind * 60_000);
}

/** a heads-up when the balance runs low (once, until it's topped up again) */
let lowShown = false;
let balLoaded = false;
/** whose balance was last loaded: straight after signing in, the one on screen is still the last account's (or none) */
let balFor = '';
function lowBalance() {
  // not mid sign-up or on the way to a deposit: the onboarding is already taking them there
  if (!balLoaded || balFor !== state.player || !signedIn() || state.mode === 'fun' || document.querySelector('.ob-panel, .wl-panel')) return;
  const low = state.balance < 1_000_000;
  if (low && !lowShown) {
    lowShown = true;
    toast('Top up to keep playing.', 'warn', { title: 'Balance is low', action: { label: 'Deposit', run: () => document.querySelector<HTMLElement>('[data-wallet]')?.click() } });
  }
  if (!low) lowShown = false;
}

/** signed out: demo play only; the header offers Sign in / Register */
// the demo starts signed in to its play-money account; the Real Site starts signed out until you register or sign in
const signedIn = () => store.get('signedIn', REAL ? '0' : '1') !== '0';
/** switch between the demo and the Real Site: everything reloads against the other database */
function switchSite(to: 'demo' | 'real') {
  if ((to === 'real') === REAL) return;
  setSiteMode(to);
  location.href = urlOf('');
}
function applyAuth() {
  document.querySelectorAll('.tst').forEach((t) => t.remove()); // old news once you sign in or out
  document.body.classList.toggle('signed-out', !signedIn());
  state.mode = signedIn() ? 'real' : 'fun';
}
function logout() {
  const { panel, close } = modal(
    `<div class="lo"><span class="lo-ic">${svg('logout')}</span><h2>Log out?</h2><p>You can keep playing our games in demo mode. Your balance, rewards and VIP progress will be here when you sign back in.</p>
     <div class="lo-btns"><button class="lo-cancel" data-lo-no>Stay signed in</button><button class="lo-go" data-lo-yes>Log out</button></div></div>`,
    { sheet: true },
  );
  panel.classList.add('lo-panel');
  panel.querySelector('[data-lo-no]')!.addEventListener('click', close);
  panel.querySelector('[data-lo-yes]')!.addEventListener('click', () => {
    if (REAL) void state.api.call('lobby', 'logout', { playerId: state.player }).catch(() => undefined);
    setPlayerToken(null);
    store.set('signedIn', '0');
    if (REAL) {
      state.player = 'guest-' + Math.random().toString(36).slice(2, 8);
      store.set('player', state.player);
      store.set('nick', '');
      playerChanged();
    }
    close();
    $('[data-hpop]').hidden = true;
    syncHeaderPop();
    applyAuth();
    state.view = 'start';
    renderContent();
    renderTop();
    toast(REAL ? 'Your balance and tickets are safe in your account. See you soon.' : 'Demo play is still on. Sign in any time.', 'ok', { title: 'Signed out' });
  });
}
/**
 * Forgot password: the email, then the 6-digit code sent to it with a new password. Same look as the Log out pop-up.
 * The site answers the same for any email, so it never says whether someone has an account.
 */
function forgotPassword(email0 = '') {
  const { panel, close } = modal(
    `<div class="lo fp">
      <span class="lo-ic">${svg('shield')}</span><h2>Reset your password</h2>
      <p data-fp-msg>Enter the email you signed up with and we’ll send you a 6-digit code.</p>
      <form class="fp-form" data-fp1>
        <input type="email" name="email" required placeholder="Email" autocomplete="email" value="${esc(email0)}">
        <p class="au-err" data-fp-err hidden></p>
        <div class="lo-btns"><button type="button" class="lo-cancel" data-fp-back>Back to sign in</button><button class="lo-go">Send code</button></div>
      </form>
      <form class="fp-form" data-fp2 hidden>
        <input name="code" required inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code">
        <input type="password" name="next" required minlength="10" autocomplete="new-password" placeholder="New password">
        <input type="password" name="again" required minlength="10" autocomplete="new-password" placeholder="New password again">
        <p class="au-err" data-fp-err2 hidden></p>
        <button type="button" class="au-forgot fp-resend" data-fp-resend>Send a new code</button>
        <div class="lo-btns"><button type="button" class="lo-cancel" data-fp-back>Back to sign in</button><button class="lo-go">Save password</button></div>
      </form>
    </div>`,
    { sheet: true },
  );
  panel.classList.add('lo-panel');
  const f1 = panel.querySelector<HTMLFormElement>('[data-fp1]')!;
  const f2 = panel.querySelector<HTMLFormElement>('[data-fp2]')!;
  const msg = panel.querySelector<HTMLElement>('[data-fp-msg]')!;
  const err = (form: HTMLFormElement, text: string) => {
    const el = form.querySelector<HTMLElement>('.au-err')!;
    el.textContent = text;
    el.hidden = !text;
  };
  let email = email0;
  const send = async () => {
    const r = await state.api.call<{ ok: boolean; testCode?: string }>('lobby', 'requestPasswordReset', { email });
    msg.innerHTML = `If <b>${esc(email)}</b> has an account, a code is on its way. It works for 15 minutes.${r.testCode ? ` <span class="fp-test">Test site: your code is <b>${esc(r.testCode)}</b></span>` : ''}`;
  };
  panel.querySelectorAll('[data-fp-back]').forEach((b) => b.addEventListener('click', () => (close(), signIn('in'))));
  f1.addEventListener('submit', async (e) => {
    e.preventDefault();
    email = String(new FormData(f1).get('email') ?? '').trim();
    err(f1, '');
    try {
      await send();
      f1.hidden = true;
      f2.hidden = false;
      f2.querySelector<HTMLInputElement>('[name=code]')?.focus();
    } catch (er) {
      err(f1, errMsg(er));
    }
  });
  panel.querySelector('[data-fp-resend]')!.addEventListener('click', () => void send().then(() => toast('New code sent', 'ok')).catch((er) => err(f2, errMsg(er))));
  f2.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(f2);
    const next = String(f.get('next') ?? '');
    if (next !== String(f.get('again') ?? '')) return err(f2, 'The two passwords don’t match.');
    err(f2, '');
    try {
      await state.api.call('lobby', 'resetWithCode', { email, code: String(f.get('code') ?? ''), next });
      prefs.email = email;
      close();
      toast('Password saved. Sign in with your new password.', 'ok');
      signIn('in');
    } catch (er) {
      err(f2, errMsg(er));
    }
  });
}
function signIn(mode: 'in' | 'up') {
  const W3 = '<path fill="currentColor" d="M4 7.5A3.5 3.5 0 0 1 7.5 4h9A3.5 3.5 0 0 1 20 7.5V8h-3.5a4 4 0 1 0 0 8H20v.5a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5v-9Zm12.5 2.5a2 2 0 1 0 0 4H21a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-4.5Z"/>';
  const G = '<path fill="#EA4335" d="M12 10.2v3.9h5.5a4.7 4.7 0 0 1-2 3.1l3.3 2.5c1.9-1.8 3-4.4 3-7.5 0-.7-.1-1.4-.2-2H12Z"/><path fill="#34A853" d="M6.5 14.3l-.7.6-2.6 2A10 10 0 0 0 12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1Z"/><path fill="#4A90E2" d="M3.2 7.1A10 10 0 0 0 2 12c0 1.8.4 3.4 1.2 4.9l3.3-2.6a6 6 0 0 1 0-4.6L3.2 7.1Z"/><path fill="#FBBC05" d="M12 6c1.5 0 2.8.5 3.8 1.4l2.9-2.9A10 10 0 0 0 3.2 7.1l3.3 2.6C7.2 7.6 9.4 6 12 6Z"/>';
  const A = '<path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8-.7 0-1.8-.8-3-.8-1.6 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.6ZM14.1 5.6c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.2Z"/>';
  const { panel, close } = modal(
    `<div class="au" data-au="${mode}">
      <img class="au-logo" data-brand-logo src="${esc(state.logo)}" alt="${esc(state.studio)}">
      <div class="au-tabs"><button data-au-t="in" class="${mode === 'in' ? 'on' : ''}">Sign in</button><button data-au-t="up" class="${mode === 'up' ? 'on' : ''}">Register</button></div>
      ${REAL ? '' : `<div class="au-soc">
        <button class="au-b" data-au-go><svg viewBox="0 0 24 24" aria-hidden="true">${G}</svg>Continue with Google</button>
        <button class="au-b" data-au-go><svg viewBox="0 0 24 24" aria-hidden="true">${A}</svg>Continue with Apple</button>
        <button class="au-b" data-au-go><svg viewBox="0 0 24 24" aria-hidden="true">${W3}</svg>Connect a wallet</button>
      </div>
      <div class="au-or"><span>or with email</span></div>`}
      <form class="au-form" data-au-form>
        <input type="email" required placeholder="Email" autocomplete="email" value="${esc(prefs.email)}">
        <input type="password" required placeholder="Password" autocomplete="current-password">
        ${REAL ? `<button type="button" class="au-forgot" data-au-forgot ${mode === 'up' ? 'hidden' : ''}>Forgot password?</button>` : ''}
        ${REAL ? '<input class="au-tfa" name="tfa" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="6-digit code from your authenticator app" hidden><p class="au-err" data-au-err hidden></p>' : ''}
        <input class="au-ref" name="ref" placeholder="Referral code (optional)" autocomplete="off" value="${esc(store.get('refIn', ''))}" ${mode === 'up' ? '' : 'hidden'}>
        ${REAL ? '<div class="au-human" data-human hidden></div>' : ''}
        <button class="au-go">${mode === 'in' ? 'Sign in' : 'Create account'}</button>
      </form>
      ${REAL && passkeysSupported() ? `<button type="button" class="au-pk" data-au-pk>${svg('shield')}Sign in with a passkey</button>` : ''}
      ${REAL ? '' : '<p class="au-note">Demo: any of these signs you back in to your play-money account.</p>'}
    </div>`,
    { sheet: true },
  );
  panel.classList.add('au-panel');
  if (REAL) void mountHumanCheck(panel.querySelector('[data-human]'));
  const done = () => {
    store.set('signedIn', '1');
    close();
    applyAuth();
    renderContent();
    renderTop();
    void refreshBalance();
    // the check-in pop-up says welcome back, with where they stand; the toast only where there's no account to show
    if (REAL) checkInAfterSignIn();
    else toast(`Welcome back${prefs.nick ? `, ${prefs.nick}` : ''}!`, 'user', { title: 'Welcome' });
  };
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-au-forgot]')) {
      const em = panel.querySelector<HTMLInputElement>('.au-form input[type=email]')?.value ?? '';
      close();
      return forgotPassword(em);
    }
    const tab = t.closest<HTMLElement>('[data-au-t]');
    if (tab?.dataset.auT === 'up') {
      close();
      return onboard();
    }
    if (tab) {
      const m = tab.dataset.auT as 'in' | 'up';
      panel.querySelectorAll('[data-au-t]').forEach((b) => b.classList.toggle('on', b === tab));
      panel.querySelector('.au-go')!.textContent = m === 'in' ? 'Sign in' : 'Create account';
      panel.querySelector<HTMLInputElement>('.au-ref')!.hidden = m !== 'up';
      return;
    }
    if (t.closest('[data-au-go]')) done();
    // a passkey: no password at all (Face ID, fingerprint or the device PIN)
    if (t.closest('[data-au-pk]')) {
      const err = panel.querySelector<HTMLElement>('[data-au-err]');
      void passkeySignIn()
        .then((r) => {
          state.player = r.playerId;
          playerChanged();
          store.set('player', r.playerId);
          prefs.nick = r.name;
          store.set('nick', r.name);
          done();
        })
        .catch((er) => {
          if (!err) return;
          err.hidden = false;
          err.textContent = (er as Error)?.name ? passkeyError(er, errMsg(er)) : errMsg(er);
        });
    }
  });
  panel.querySelector('[data-au-form]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const em = (panel.querySelector('input[type=email]') as HTMLInputElement).value.trim();
    const code = (panel.querySelector('.au-ref') as HTMLInputElement).value.trim();
    if (REAL) {
      // a real account: register or sign in against the platform, then this browser plays as that account
      const up = panel.querySelector('[data-au-t="up"]')!.classList.contains('on');
      const pw = (panel.querySelector('input[autocomplete="current-password"], input[type=password]') as HTMLInputElement).value;
      const err = panel.querySelector<HTMLElement>('[data-au-err]')!;
      const go = panel.querySelector<HTMLButtonElement>('.au-go')!;
      go.disabled = true;
      try {
        const tfaIn = panel.querySelector<HTMLInputElement>('.au-tfa')!;
        const r = await state.api.call<{ playerId: string; name: string; verified?: boolean; testCode?: string; pwBreached?: boolean }>('lobby', up ? 'register' : 'login', { email: em, password: pw, currency: state.currency, ...(tfaIn.hidden ? {} : { code: tfaIn.value.replace(/\D/g, '') }) });
        state.player = r.playerId;
        playerChanged();
        if (r.verified === false) {
          store.set('player', r.playerId);
          prefs.nick = r.name;
          store.set('nick', r.name);
          close();
          store.set('signedIn', '1');
          applyAuth();
          renderContent();
          renderTop();
          void refreshBalance();
          return onboard({ playerId: r.playerId, email: em, testCode: r.testCode, verifyOnly: true });
        }
        store.set('player', r.playerId);
        prefs.email = em;
        store.set('email', em);
        prefs.nick = r.name;
        store.set('nick', r.name);
        if (up && code) await state.api.call('lobby', 'useReferral', { playerId: state.player, currency: state.currency, code }).catch(() => undefined);
        done();
        // the password was found in a breach elsewhere: ask them to change it now
        if (r.pwBreached)
          toast('This password has appeared in a data breach on another site, so attackers may try it here. Change it now.', 'warn', {
            title: 'Change your password', ms: 15000,
            action: { label: 'Change it', run: () => { stSec = 'security'; state.view = 'settings'; renderContent(); } },
          });
      } catch (er) {
        go.disabled = false;
        err.hidden = false;
        // two-factor on: the same form asks for the code from the authenticator app
        if ((er as { code?: string }).code === 'TFA_REQUIRED') {
          const tfaIn = panel.querySelector<HTMLInputElement>('.au-tfa')!;
          const first = tfaIn.hidden;
          tfaIn.hidden = false;
          tfaIn.required = true;
          tfaIn.focus();
          // a code by text: the server says where it went; the app's code otherwise
          const byText = /texted/i.test(errMsg(er));
          if (byText) tfaIn.placeholder = '6-digit code from the text';
          err.textContent = byText || !first ? errMsg(er) : 'Two-factor is on for this account: enter the code from your authenticator app.';
          return;
        }
        err.textContent = errMsg(er) === 'UNAUTHORIZED' ? 'Wrong email or password' : errMsg(er);
      }
      return;
    }
    if (code && !(panel.querySelector('.au-ref') as HTMLInputElement).hidden)
      void state.api.call<{ linked: boolean }>('lobby', 'useReferral', { playerId: state.player, currency: state.currency, code }).then((r) => r.linked && toast('Your friend earns on your play, and you’re both set.', 'ok', { title: 'Referral code applied' })).catch(() => undefined);
    if (em && !prefs.email) {
      prefs.email = em;
      store.set('email', em);
    }
    done();
  });
}

/**
 * Sign-up, built to get a new player playing fast:
 *   1 email + password (and 18+), 2 username + the 6-digit email code, 3 welcome, then deposit, then pick a game.
 * On the Real Site every step is checked by the platform; the demo walks the same screens with play money.
 */
type Welcome = { gameId: string; gameName: string; count: number; betUsd: number; minUsd: number; kind?: 'spins' | 'bets'; deposited?: boolean; next?: { title: string; sub: string; gameId: string | null; depositNo: number } | null };
let welcome: Welcome = { gameId: 'thunder-wheel', gameName: 'Power Monger', count: 50, betUsd: 0.2, minUsd: 20 };
/** a slot gives free spins, an Original (Roulette, Plinko …) free bets */
const wWord = (w: { kind?: string }) => (w.kind === 'bets' ? 'free bets' : 'free spins');
const wOne = (w: { kind?: string }) => (w.kind === 'bets' ? 'a bet' : 'a spin');
/** the welcome offer, art-led: the left of sign-up (a banner on phones) */
/** the welcome offer, printed on pack foil: the game's art, the crimped seal across the top, foil, holo and glare under the pointer */
const FOIL = '<i class="ob-crimp" aria-hidden="true"></i><i class="ob-seal" aria-hidden="true"></i><div class="pk-foil"></div><div class="pk-holo"></div><div class="pk-gloss"></div>';
const offerArt = (w: Welcome) => {
  const g = byId(w.gameId);
  return `<aside class="ob-art ob-foil">${g?.promo ? `<img src="${esc(g.promo)}" alt="">` : ''}<i class="ob-art-fade" aria-hidden="true"></i>${FOIL}${state.logo ? `<span class="ob-logo" style="--lg:url('${esc(new URL(state.logo, document.baseURI).href)}')" aria-hidden="true"><img src="${esc(state.logo)}" alt="" draggable="false"><i class="ob-logo-silver"></i><i class="ob-logo-holo"></i></span>` : ''}
    <div class="ob-art-c"><span class="ob-sticker">Welcome offer</span>
      <b class="ob-big">${w.count}<small>${wWord(w)}</small></b>
      <p>on <b>${esc(w.gameName)}</b> with your first deposit of $${w.minUsd} or more</p>
      <ul class="ob-mini"><li>$${w.betUsd.toFixed(2)} ${wOne(w)}</li><li>Wins go to your balance</li></ul></div></aside>`;
};
/** the light on the foil follows the pointer, as on the packs */
function foilLight(el: HTMLElement | null) {
  if (!el) return;
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  });
  el.addEventListener('pointerleave', () => {
    el.style.setProperty('--mx', '30%');
    el.style.setProperty('--my', '20%');
  });
}
function onboard(resume?: { playerId: string; email: string; testCode?: string; verifyOnly?: boolean }, prefill?: string) {
  if (!resume) visitStep('register');
  const { panel, close } = modal(`<div class="ob-wrap">${offerArt(welcome)}<div class="ob" data-ob></div></div>`, { sheet: true });
  panel.classList.add('ob-panel');
  const bindPack = () => foilLight(panel.querySelector<HTMLElement>('.ob-foil'));
  bindPack();
  void state.api.call<Welcome>('lobby', 'welcomeOffer').then((w) => {
    if (w.count === welcome.count && w.gameName === welcome.gameName && w.minUsd === welcome.minUsd) return void (welcome = w);
    welcome = w;
    panel.querySelector('.ob-art')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: offerArt(w) }).firstElementChild!);
    bindPack();
  }).catch(() => undefined);
  const root = panel.querySelector<HTMLElement>('[data-ob]')!;
  const st = { step: resume ? 2 : 1, email: resume?.email ?? prefill ?? '', playerId: resume?.playerId ?? '', code: resume?.testCode ?? '', name: resume ? (me?.name || prefs.nick || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) : '', resendAt: Date.now() + 30_000, err: '' };
  const steps = ['Account', 'Verify', 'Welcome'];
  const head = () => `<div class="ob-prog">${steps.map((l, i) => `<span class="${i + 1 < st.step ? 'done' : i + 1 === st.step ? 'on' : ''}"><i></i>${l}</span>`).join('')}</div>`;
  const errHtml = () => (st.err ? `<p class="ob-err" role="alert">${esc(st.err)}</p>` : '');
  let timer = 0;
  const draw = () => {
    clearInterval(timer);
    if (st.step === 1) {
      root.innerHTML = `${head()}<h2>Create your account</h2><p class="ob-sub">Takes under a minute. Play straight after.</p>
        <form class="ob-form" data-ob1>
          <label class="ob-f"><span>Email</span><input name="email" type="email" required autocomplete="email" value="${esc(st.email)}" placeholder="you@example.com" data-v="email"><small class="ob-hint" data-hint="email"></small></label>
          <label class="ob-f"><span>Password</span><span class="ob-pw"><input name="password" type="password" required minlength="10" autocomplete="new-password" placeholder="10+ characters" data-v="pw"><button type="button" data-ob-eye aria-label="Show password">${svg('eye')}</button></span>
            <ul class="ob-rules" data-rules><li data-r="len">10+ characters</li><li data-r="let">A letter</li><li data-r="num">A number</li></ul></label>
          ${store.get('refIn', '') ? '' : '<button type="button" class="ob-ref" data-ob-ref>+ Add a referral code</button>'}
          <label class="ob-f" data-ob-refbox ${store.get('refIn', '') ? '' : 'hidden'}><span>${store.get('refIn', '') ? 'Invited by a friend: their code' : 'Referral code'}</span><input name="ref" autocomplete="off" value="${esc(store.get('refIn', ''))}"></label>
          <label class="ob-check"><input type="checkbox" name="age" required><span>I'm 18 or older and accept the <a href="#" data-ob-terms>Terms</a> and <a href="#" data-ob-terms>Privacy Policy</a>.</span></label>
          ${errHtml()}
          ${REAL ? '<div class="au-human" data-human hidden></div>' : ''}
          <button class="ob-go">Continue</button>
        </form>
        <p class="ob-foot">Already have an account? <button class="ob-link" data-ob-in>Sign in</button></p>`;
      if (REAL) void mountHumanCheck(root.querySelector('[data-human]'));
    } else if (st.step === 2) {
      root.innerHTML = `${head()}<h2>Pick a username, confirm your email</h2><p class="ob-sub">We sent a 6-digit code to <b>${esc(st.email)}</b>.</p>
        ${st.code ? `<div class="ob-test"><span>Beta: we couldn’t email your code, so here it is: <code>${esc(st.code)}</code></span><button type="button" data-ob-fill>Fill in</button></div>` : !REAL ? '<div class="ob-test"><span>Demo: any 6 digits work.</span></div>' : ''}
        <form class="ob-form" data-ob2>
          <label class="ob-f"><span>Username</span><span class="ob-at"><i>@</i><input name="username" required pattern="[A-Za-z0-9_]{3,16}" maxlength="16" autocomplete="username" value="${esc(st.name)}" placeholder="3–16 letters, numbers or _" data-v="user"></span><small class="ob-hint" data-hint="user">3–16 letters, numbers or _. Shown in chat, races and leaderboards.</small></label>
          <div class="ob-f"><span>Email code</span><div class="ob-otp" data-otp>${Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" ${i === 0 ? 'autocomplete="one-time-code"' : 'autocomplete="off"'} aria-label="Digit ${i + 1}" data-d="${i}">`).join('')}</div></div>
          ${errHtml()}
          <button class="ob-go">Verify and continue</button>
        </form>
        <p class="ob-foot"><span data-ob-resend></span>${REAL ? ' · <button class="ob-link" data-ob-later>Confirm later</button>' : ''}</p>`;
      const tick = () => {
        const left = Math.ceil((st.resendAt - Date.now()) / 1000);
        const el = root.querySelector('[data-ob-resend]');
        if (el) el.innerHTML = left > 0 ? `No code? You can send another in ${left}s` : `No code? <button class="ob-link" data-ob-resend-go>Send a new one</button>`;
      };
      tick();
      timer = window.setInterval(tick, 1000);
      root.querySelector<HTMLInputElement>(st.name ? '[data-d="0"]' : 'input[name=username]')?.focus();
    } else {
      root.innerHTML = `${head()}<div class="ob-wel"><span class="ob-badge">${badge('bronze', 'lg')}</span>
        <h2>Welcome, ${esc(st.name)}!</h2><p class="ob-sub">You're in. Here's what's waiting:</p>
        <ul class="ob-perks">
          <li class="ob-perk-hi"><i class="ob-plate">${svg('buy')}</i><span><b>${welcome.count} ${wWord(welcome)} on ${esc(welcome.gameName)}</b>Unlocked by your first deposit of $${welcome.minUsd} or more.</span></li>
          <li><i class="ob-plate">${svg('gift')}</i><span><b>Rakeback from your first bet</b>Every wager pays some back, claim it any time.</span></li>
          <li><i class="ob-plate">${svg('races')}</i><span><b>The daily ${raceShort()} race</b>Your first bet enters you.</span></li>
        </ul>
        <button class="ob-go" data-ob-dep>Deposit $${welcome.minUsd}+ and get ${welcome.count} ${wWord(welcome)}</button>
        <button class="ob-ghost" data-ob-skip>Look around first</button></div>`;
    }
    validate();
  };
  const finish = () => {
    // signed in as the new account
    store.set('signedIn', '1');
    applyAuth();
    renderContent();
    renderTop();
    void refreshBalance();
  };
  const otp = () => [...root.querySelectorAll<HTMLInputElement>('[data-otp] input')].map((i) => i.value).join('');
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const USER = /^[A-Za-z0-9_]{3,16}$/;
  /** check as they type: hints under the fields, the rules tick, Continue only when it's all good */
  const validate = (touched?: HTMLInputElement) => {
    const val = (k: string) => root.querySelector<HTMLInputElement>(`[data-v="${k}"]`)?.value ?? '';
    const go = root.querySelector<HTMLButtonElement>('.ob-go');
    if (st.step === 1) {
      const em = val('email').trim(), pw = val('pw');
      const rules = { len: pw.length >= 10, let: /[A-Za-z]/.test(pw), num: /\d/.test(pw) };
      root.querySelectorAll<HTMLElement>('[data-rules] [data-r]').forEach((li) => li.classList.toggle('ok', rules[li.dataset.r as keyof typeof rules]));
      const emOk = EMAIL.test(em);
      const emIn = root.querySelector<HTMLInputElement>('[data-v="email"]')!;
      const showEm = !emOk && em.length > 0 && (touched !== emIn || /@.+\./.test(em) || emIn.dataset.blurred === '1');
      emIn.classList.toggle('bad', showEm);
      root.querySelector<HTMLElement>('[data-hint="email"]')!.textContent = showEm ? 'Enter a valid email, like you@example.com' : '';
      const age = root.querySelector<HTMLInputElement>('input[name=age]')?.checked;
      if (go) go.disabled = !(emOk && rules.len && rules.let && rules.num && age);
    } else if (st.step === 2) {
      const u = val('user').trim();
      const uOk = USER.test(u);
      const uIn = root.querySelector<HTMLInputElement>('[data-v="user"]')!;
      uIn.closest('.ob-at')!.classList.toggle('bad', !uOk && u.length > 0);
      const hint = root.querySelector<HTMLElement>('[data-hint="user"]')!;
      hint.classList.toggle('bad', !uOk && u.length > 0);
      hint.textContent = !uOk && u.length > 0 ? (u.length < 3 ? 'At least 3 characters' : 'Only letters, numbers and _') : '3–16 letters, numbers or _. Shown in chat, races and leaderboards.';
      if (go) go.disabled = !(uOk && otp().length === 6);
    }
  };
  root.addEventListener('input', (e) => validate(e.target as HTMLInputElement));
  root.addEventListener('change', () => validate());
  root.addEventListener('focusout', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.v === 'email') {
      t.dataset.blurred = '1';
      validate();
    }
  });
  // a code pasted (or filled in by the phone) into any box fills them all: spaces, dashes and other text are ignored
  const fillCode = (raw: string, from = 0) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6 - from);
    if (!digits) return false;
    const boxes = root.querySelectorAll<HTMLInputElement>('[data-otp] input');
    digits.split('').forEach((d, i) => (boxes[from + i]!.value = d));
    boxes[Math.min(5, from + digits.length - (from + digits.length >= 6 ? 1 : 0))]!.focus();
    validate();
    return true;
  };
  root.addEventListener('paste', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.d === undefined) return;
    e.preventDefault();
    const text = e.clipboardData?.getData('text') ?? '';
    // a whole code starts from the first box, wherever it was pasted
    fillCode(text, text.replace(/\D/g, '').length >= 6 ? 0 : Number(t.dataset.d));
  });
  root.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.d === undefined) return;
    let digits = t.value.replace(/\D/g, '');
    // typing into a box that already has a digit replaces it
    if ((e as InputEvent).inputType === 'insertText' && digits.length > 1) digits = digits.slice(-1);
    // more than one digit at once (autofill, or a paste the browser handled itself): spread them over the boxes
    if (digits.length > 1) {
      fillCode(digits, digits.length >= 6 ? 0 : Number(t.dataset.d));
      return;
    }
    t.value = digits;
    if (digits) root.querySelector<HTMLInputElement>(`[data-d="${Number(t.dataset.d) + 1}"]`)?.focus();
  });
  root.addEventListener('keydown', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.d !== undefined && e.key === 'Backspace' && !t.value) root.querySelector<HTMLInputElement>(`[data-d="${Number(t.dataset.d) - 1}"]`)?.focus();
  });
  root.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-ob-eye]')) {
      const i = root.querySelector<HTMLInputElement>('input[name=password]')!;
      i.type = i.type === 'password' ? 'text' : 'password';
      return;
    }
    if (t.closest('[data-ob-ref]')) {
      root.querySelector<HTMLElement>('[data-ob-refbox]')!.hidden = false;
      t.closest<HTMLElement>('[data-ob-ref]')!.hidden = true;
      return;
    }
    if (t.closest('[data-ob-terms]')) return void e.preventDefault();
    if (t.closest('[data-ob-in]')) {
      close();
      return signIn('in');
    }
    if (t.closest('[data-ob-fill]')) {
      root.querySelectorAll<HTMLInputElement>('[data-otp] input').forEach((b, i) => (b.value = st.code[i] ?? ''));
      return validate();
    }
    if (t.closest('[data-ob-resend-go]')) {
      st.resendAt = Date.now() + 30_000;
      if (REAL) {
        const r = await state.api.call<{ testCode?: string }>('lobby', 'resendCode', { playerId: st.playerId }).catch(() => ({}) as { testCode?: string });
        st.code = r.testCode ?? '';
      }
      toast(`New code sent to ${st.email}`, 'ok', { title: 'Check your email' });
      return draw();
    }
    if (t.closest('[data-ob-dep]')) {
      close();
      return currencyPicker();
    }
    if (t.closest('[data-ob-skip]')) return close();
    if (t.closest('[data-ob-later]')) {
      // in and playing now; Notifications keeps reminding them to confirm
      const typed = root.querySelector<HTMLInputElement>('[data-v="user"]')?.value.trim();
      if (typed || st.name) {
        prefs.nick = typed || st.name;
        store.set('nick', prefs.nick);
        // the server keeps it (and checks nobody else has it); if taken, keep the one it has
        void state.api.call<{ name: string }>('lobby', 'setName', { playerId: state.player, name: prefs.nick }).then((r) => store.set('nickSynced', r.name)).catch(() => undefined);
      }
      close();
      finish();
      if (!resume?.verifyOnly) toast('Confirm your email any time from Notifications.', 'info', { title: `Welcome, ${prefs.nick || st.name}` });
      return;
    }
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const go = root.querySelector<HTMLButtonElement>('.ob-go')!;
    go.disabled = true;
    st.err = '';
    try {
      if (st.step === 1) {
        st.email = String(f.get('email')).trim();
        const ref = String(f.get('ref') ?? '').trim();
        if (REAL) {
          const r = await state.api.call<{ playerId: string; testCode?: string }>('lobby', 'register', { email: st.email, password: String(f.get('password')), currency: state.currency, affiliate: store.get('affIn', '') || undefined });
          st.playerId = r.playerId;
          st.code = r.testCode ?? '';
          state.player = r.playerId;
          store.set('player', r.playerId);
          playerChanged();
        }
        if (ref) await state.api.call('lobby', 'useReferral', { playerId: state.player, currency: state.currency, code: ref }).catch(() => undefined);
        prefs.email = st.email;
        store.set('email', st.email);
        st.name = st.email.split('@')[0]!.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
        st.step = 2;
        st.resendAt = Date.now() + 30_000;
        toast(`Code sent to ${st.email}`, 'ok', { title: 'Check your email' });
      } else if (st.step === 2) {
        const code = otp();
        st.name = String(f.get('username')).trim();
        if (code.length !== 6) throw new Error('enter the 6-digit code');
        if (REAL) {
          const r = await state.api.call<{ name: string }>('lobby', 'finishSignup', { playerId: st.playerId, username: st.name, code });
          st.name = r.name;
        }
        prefs.nick = st.name;
        store.set('nick', st.name);
        if (resume?.verifyOnly) {
          close();
          finish();
          return void toast('Your email is confirmed.', 'ok', { title: 'All set' });
        }
        st.step = 3;
        finish();
        draw();
        sfx.play('balance_win');
        confetti(root.querySelector('.ob-badge') ?? root);
        return;
      }
    } catch (er) {
      st.err = errMsg(er);
    }
    draw();
  });
  draw();
}

/** Settings: Stake's sections, our look. Everything here is kept on this device until accounts arrive */
let stSec = 'account';
const stFlags = () => JSON.parse(store.get('stFlags', '{}') || '{}') as Record<string, unknown>;
const setFlag = (k: string, v: unknown) => store.set('stFlags', JSON.stringify({ ...stFlags(), [k]: v }));
const COUNTRIES = ['Argentina', 'Australia', 'Brazil', 'Canada', 'Chile', 'Germany', 'India', 'Ireland', 'Japan', 'Mexico', 'New Zealand', 'Norway', 'Peru', 'Portugal', 'Spain', 'Sweden', 'Turkey', 'United Kingdom'];
const DIAL: [string, string, string][] = [['+34', 'Spain', 'es'], ['+44', 'United Kingdom', 'gb'], ['+1', 'Canada / United States', 'us'], ['+49', 'Germany', 'de'], ['+55', 'Brazil', 'br'], ['+52', 'Mexico', 'mx'], ['+54', 'Argentina', 'ar'], ['+61', 'Australia', 'au'], ['+81', 'Japan', 'jp'], ['+90', 'Turkey', 'tr']];
const dialFlag = (code: string) => `<span class="flag">${flagSvg((DIAL.find((d) => d[0] === code) ?? DIAL[0]!)[2])}</span>`;
function device() {
  const ua = navigator.userAgent;
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  return `${b} (${os})`;
}
const eye = () => `<button type="button" class="st-eye" data-st-eye aria-label="Show password">${svg('eye')}</button>`;
const pw = (name: string, label: string, auto = 'new-password') => `<label class="st-f"><small>${esc(label)} <i>*</i></small><span class="st-pw"><input name="${name}" type="password" autocomplete="${auto}" required>${eye()}</span></label>`;
const card = (title: string, body: string, foot = '', chip = '') => `<div class="st-card"><div class="st-ch"><h3>${esc(title)}${chip}</h3></div>${body}${foot ? `<div class="st-cf">${foot}</div>` : ''}</div>`;
const swRow = (key: string, on: boolean, label: string, sub: string) => `<label class="st-sw-row"><input type="checkbox" class="st-sw" data-st-tog="${key}" ${on ? 'checked' : ''}><span><b>${esc(label)}</b><small>${esc(sub)}</small></span></label>`;

type AiApp = { id: string; name: string; since: number; last?: number };
const AI_APPS: [string, string, string][] = [['claude', 'Claude', 'Anthropic’s assistant'], ['chatgpt', 'ChatGPT', 'OpenAI’s assistant'], ['other', 'Other MCP app', 'Any app that can add an MCP connector']];
const AI_URL = () => `${location.origin}/mcp`;
function aiConnect(id: string) {
  const name = (AI_APPS.find((a) => a[0] === id) ?? AI_APPS[2]!)[1];
  const where = id === 'claude' ? 'In Claude, add a custom connector and paste the address.' : id === 'chatgpt' ? 'In ChatGPT, add a custom connector and paste the address.' : 'In your app, add an MCP server and paste the address.';
  // the same pop-up as Log out: a round mark, a title, one line, then two buttons
  const { panel, close } = modal(
    `<div class="lo ai-lo"><span class="lo-ic ai-lo-ic">${esc(name.slice(0, 1))}</span><h2>Connect ${esc(name)}</h2>
     <p>${esc(where)} It asks you to sign in to Raw Casino before it can do anything.</p>
     <span class="ai-key"><code data-no-tr>${esc(AI_URL())}</code><button type="button" data-ai-copy>Copy</button></span>
     <div class="lo-btns"><button class="lo-cancel" data-ai-no>Not now</button><button class="lo-go" data-ai-done>I’ve added it</button></div></div>`,
    { sheet: true },
  );
  panel.classList.add('lo-panel');
  panel.querySelector('[data-ai-no]')?.addEventListener('click', close);
  panel.querySelector('[data-ai-copy]')?.addEventListener('click', () => void aiCopy());
  panel.querySelector('[data-ai-done]')?.addEventListener('click', () => {
    const apps = ((stFlags().aiApps as AiApp[] | undefined) ?? []).filter((a) => a.id !== id);
    setFlag('aiApps', [...apps, { id, name, since: Date.now() }]);
    close();
    toast(`${name} can now use your account, within what you’ve allowed.`, 'ok', { title: 'Connected' });
    renderContent();
  });
}
async function aiCopy() {
  await navigator.clipboard?.writeText(AI_URL()).catch(() => undefined);
  toast('Paste it into your assistant’s connector settings.', 'ok', { title: 'Address copied' });
}
function settingsPage() {
  const fl = stFlags();
  const menu: [string, string][] = [['account', 'Account'], ['security', 'Security'], ['preferences', 'Preferences'], ['assistants', 'AI assistants'], ['verification', 'Verification'], ['responsible', 'Responsible play']];
  let body = '';
  if (stSec === 'account') {
    const emailChip = prefs.email ? (fl.emailOk ? '<em class="st-chip ok">Verified</em>' : '<em class="st-chip">Not verified</em>') : '';
    body =
      card('Profile', `<div class="st-me"><span class="st-av">${esc((prefs.nick || state.player.replace(/^guest-/, '')).slice(0, 1).toUpperCase())}</span><div><b>${esc(prefs.nick || 'Set a username')}</b><small>Member since ${new Date(prefs.since).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</small><button type="button" class="st-id" data-copy-pid title="Copy player ID"><span>ID</span><code data-no-tr>${esc(state.player)}</code>${svg('copy')}</button></div></div>
        <form class="st-form" data-st-form="nick"><label class="st-f"><small>Username</small><input name="nick" maxlength="20" minlength="3" pattern="[A-Za-z0-9_.\\-]{3,20}" placeholder="Pick a name others will see" value="${esc(prefs.nick)}" data-nick autocomplete="off" spellcheck="false"><em class="st-nick" data-nick-hint>3 to 20 letters, numbers, dots, dashes or underscores. Nobody else can have it.</em></label></form>`, '<button class="st-save" data-st-submit="nick">Save</button>') +
      card('Email', `<p class="st-p">Used for receipts, security alerts and anything official.</p><form class="st-form" data-st-form="email"><label class="st-f"><small>Email</small><input name="email" type="email" placeholder="you@example.com" value="${esc(prefs.email)}"></label></form>`, `<span class="st-note">Confirmation emails switch on with accounts.</span><button class="st-save" data-st-submit="email">Save email</button>`, emailChip) +
      (REAL && me?.email ? mailCard(card) : '') +
      (REAL && me?.email ? phoneCard(card) : card('Phone number', `<p class="st-p">For account recovery and two-step checks by text.</p><form class="st-form st-2" data-st-form="phone"><label class="st-f"><small>Country code <i>*</i></small><span class="st-dial" data-st-dial>${dialFlag(String(fl.dial ?? '+34'))}<select name="dial">${DIAL.map(([c, n]) => `<option value="${c}" ${fl.dial === c ? 'selected' : ''}>${c} ${esc(n)}</option>`).join('')}</select></span></label><label class="st-f"><small>Phone number <i>*</i></small><input name="phone" inputmode="tel" required placeholder="600 000 000" value="${esc(String(fl.phone ?? ''))}"></label></form>`, '<button class="st-save" data-st-submit="phone">Submit</button>'));
  } else if (stSec === 'security') {
    // the Beta's accounts keep 2FA on the server, which checks the code at sign-in; the demo keeps it in this browser
    const acct = REAL && !!me?.email;
    const on = acct ? !!me?.tfa : !!fl.tfa;
    let tfa = '';
    if (on) tfa = `<div class="st-ok">${svg('shield')}<span><b>Two-factor is on</b><small>Signing in asks for a code from your authenticator app.</small></span></div>${acct ? '<form class="st-form st-2" data-st-form="tfaoff"><label class="st-f"><small>To turn it off: your password</small><input name="offpw" type="password" autocomplete="current-password"></label><label class="st-f"><small>and a code from the app</small><input name="offcode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456"></label></form>' : ''}`;
    else if (acct && !fl.tfaPending) {
      // the server makes the secret; the card fills in once it arrives
      tfa = '<p class="st-p">Setting up…</p>';
      void state.api.call<{ secret: string }>('lobby', 'tfa', { playerId: state.player, action: 'begin' }).then((r) => {
        setFlag('tfaPending', r.secret);
        renderContent();
      }).catch((er) => toast(errMsg(er), 'err'));
    } else {
      const sec = (fl.tfaPending as string) || newSecret();
      if (!fl.tfaPending) setFlag('tfaPending', sec);
      tfa = `<p class="st-p">Scan the QR code, or type the key into your authenticator app (Google Authenticator, 1Password, Authy).</p>
        <div class="st-2fa"><img class="st-qr" data-st-qr alt="Two-factor QR code" width="148" height="148"><div class="st-f"><small>Key</small><span class="st-key"><code>${esc(sec.replace(/(.{4})/g, '$1 ').trim())}</code><button type="button" class="st-copy" data-st-copykey="${esc(sec)}">Copy</button></span></div></div>
        <form class="st-form st-2" data-st-form="tfa">${pw('pw2', 'Password', 'current-password')}<label class="st-f"><small>Code from the app <i>*</i></small><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" required></label></form>`;
    }
    if (acct) {
      // a real account: everything here talks to the server
      if (!secInfo) void loadSecurity().then(() => state.view === 'settings' && stSec === 'security' && renderContent());
      const t2 = card('Two-step sign-in', tfa, on ? '<button class="st-ghost" data-st-tfa-off>Turn off</button>' : '<button class="st-save" data-st-submit="tfa">Turn on</button>', on ? '<em class="st-chip ok">On</em>' : '<em class="st-chip">Recommended</em>');
      const parts = securityCards(card, pw);
      // order: password, passkeys, 2-step, devices, activity
      const at = parts.indexOf('<div class="st-card"', parts.indexOf('<div class="st-card"', 1) + 1);
      // codes by text: another second step, for players without an authenticator app (the app wins when both are on)
      const pi = phoneInfo;
      if (!pi) void state.api.call<PhoneInfo>('lobby', 'myPhone', { playerId: state.player }).then((r) => { phoneInfo = r; if (state.view === 'settings' && stSec === 'security') renderContent(); }).catch(() => undefined);
      const t3 = !pi || !pi.sms ? '' : card(
        'Codes by text',
        !pi.phone || !pi.verified
          ? `<p class="st-p">Get a code by text when you sign in or withdraw. First add and confirm your mobile number.</p>`
          : smsTfaSent
            ? `<p class="st-p">We texted a code to <b>${esc(smsTfaSent)}</b>. Enter it to turn codes by text ${pi.smsTfa ? 'off' : 'on'}.</p><form class="st-form" data-st-form="smstfa"><label class="st-f"><small>Code from the text <i>*</i></small><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required placeholder="123456"></label></form>`
            : pi.smsTfa
              ? `<div class="st-ok">${svg('shield')}<span><b>Codes by text are on</b><small>Signing in and withdrawing ask for a code we text to ${esc(pi.phone)}.${on ? ' Your authenticator app is used first while it’s on.' : ''}</small></span></div>`
              : `<p class="st-p">Signing in and withdrawing ask for a code we text to <b>${esc(pi.phone)}</b>. An authenticator app or a passkey is safer: a phone number can be moved to another SIM, an app can’t.</p>`,
        !pi.phone || !pi.verified
          ? '<button class="st-ghost" data-st-sec="account">Add your number</button>'
          : smsTfaSent
            ? '<span class="row-btns"><button class="st-ghost" data-st-sms-cancel>Cancel</button><button class="st-save" data-st-submit="smstfa">Confirm</button></span>'
            : pi.smsTfa ? '<button class="st-ghost" data-st-sms-start>Turn off</button>' : '<button class="st-save" data-st-sms-start>Turn on</button>',
        pi.smsTfa ? '<em class="st-chip ok">On</em>' : '',
      );
      body = at > 0 ? parts.slice(0, at) + t2 + t3 + parts.slice(at) : parts + t2 + t3;
      return acctShell('Settings', 'settings', menu.map(([k, l]) => [k, l, k === stSec]), `<div class="st-stack">${body}</div>`, 'data-st-sec');
    }
    body =
      card('Password', `<form class="st-form st-pwf" data-st-form="pw">${pw('old', 'Current password', 'current-password')}${pw('new', 'New password')}${pw('again', 'Confirm new password')}</form>`, '<button class="st-save" data-st-submit="pw">Save</button>') +
      card('Two-factor', tfa, on ? '<button class="st-ghost" data-st-tfa-off>Turn off</button>' : '<button class="st-save" data-st-submit="tfa">Turn on</button>', on ? '<em class="st-chip ok">On</em>' : '') +
      card('Sessions', `<p class="st-p">Where your account is signed in.</p><div class="st-tbl"><div class="st-tr st-th"><span>Browser</span><span>Signed in</span><span>Last used</span><span>Action</span></div><div class="st-tr"><span>${esc(device())}</span><span>${new Date(prefs.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span>Now</span><span class="st-cur">Current</span></div></div>`);
  } else if (stSec === 'preferences') {
    body =
      card('Language', `<div class="st-langs" role="radiogroup" aria-label="Language">${LANGS.map(([k, n, f]) => `<button type="button" role="radio" aria-checked="${k === (prefs.lang || 'en')}" class="st-lang${k === (prefs.lang || 'en') ? ' on' : ''}" data-st-lang="${k}">${flag(f)}<span>${esc(n)}</span>${svg('check', 'ic st-lang-tick')}</button>`).join('')}</div>`) +
      card('Privacy', `<p class="st-p">Choose what other players can see.</p>${swRow('ghost', !!fl.ghost, 'Ghost mode', 'Your name won’t show in the live bets feed or chat wins')}${swRow('hideStats', !!fl.hideStats, 'Hide your statistics', 'Others can’t see your wins, losses or wagered total')}${swRow('hideRace', fl.hideRace !== false, 'Hide your race statistics', 'Others can’t see where you place in races')}`) +
      card('Display and sound', `${swRow('sound', prefs.sound, 'Sound effects', 'Lobby sounds like wins and claims')}${swRow('motion', prefs.motion, 'Animations', 'Turn off to keep the lobby still')}${swRow('hideBal', prefs.hideBal, 'Hide balance', 'Show •••• in the header instead')}`) +
      card('Marketing', `${swRow('mEmail', fl.mEmail !== false, 'Email offers', 'Bonuses and news by email')}${swRow('mSms', !!fl.mSms, 'Text offers', 'Bonuses and news by text message')}`);
  } else if (stSec === 'assistants') {
    // players connect Claude, ChatGPT or any MCP app to their account; until the MCP server exists this is kept on this device
    const apps = (fl.aiApps as AiApp[] | undefined) ?? [];
    const row = ([k, n, d]: [string, string, string]) => `<div class="ai-app"><span class="ai-ic">${esc(n.slice(0, 1))}</span><span class="ai-tx"><b>${esc(n)}</b><small>${esc(d)}</small></span>${apps.some((a) => a.id === k) ? '<em class="st-chip ok">Connected</em>' : `<button class="st-ghost sm" data-ai-connect="${k}">Connect</button>`}</div>`;
    const bet = !!fl.aiBet;
    body =
      card('Use Raw Casino from an AI assistant', `<p class="st-p">Ask Claude, ChatGPT or any app that supports MCP to check your balance, find a game or look up your bets. You choose what it can do and can disconnect it at any time.</p><div class="ai-apps">${AI_APPS.map(row).join('')}</div>`, '<span class="st-note">Preview: the MCP server isn’t live yet, so connections stay in this browser.</span>', '<em class="st-chip">New</em>') +
      card('What assistants can do', `${swRow('aiRead', fl.aiRead !== false, 'Balance and history', 'See your balance, transactions and past bets')}${swRow('aiGames', fl.aiGames !== false, 'Find games', 'Search the lobby and open a game for you')}${swRow('aiBet', bet, 'Place bets', 'Play rounds for you. You confirm every bet in the assistant first')}${bet ? `<form class="st-form ai-max" data-st-form="aimax"><label class="st-f"><small>Most an assistant can bet per round</small><span class="st-cur-in"><i>$</i><input name="aiMax" inputmode="decimal" value="${esc(String(fl.aiMax ?? 10))}"></span></label></form>` : ''}`, bet ? '<button class="st-save" data-st-submit="aimax">Save</button>' : '') +
      card('Connected assistants', apps.length
        ? `<div class="st-tbl ai-tbl"><div class="st-tr st-th"><span>Assistant</span><span>Connected</span><span>Last used</span><span></span></div>${apps.map((a) => `<div class="st-tr"><span>${esc(a.name)}</span><span>${new Date(a.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span>${a.last ? new Date(a.last).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Not yet'}</span><span class="st-cur"><button class="st-ghost sm" data-ai-revoke="${esc(a.id)}">Disconnect</button></span></div>`).join('')}</div>`
        : '<p class="st-p ai-none">No assistants connected yet.</p>') +
      card('Server address', `<p class="st-p">For any other MCP app, add this as a custom connector. It asks you to sign in to Raw Casino before it can do anything.</p><div class="st-f"><small>MCP server</small><span class="st-key"><code data-no-tr>${esc(AI_URL())}</code><button type="button" class="st-copy" data-ai-copy>Copy</button></span></div>`);
  } else if (stSec === 'verification') {
    const st = fl.kyc as string | undefined;
    const lvl = (n: number, t: string, d: string, done: boolean, cur: boolean) => `<div class="kv${done ? ' done' : ''}${cur ? ' cur' : ''}"><i>${done ? svg('check') : n}</i><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`;
    body =
      `<div class="st-card"><div class="kv-steps">${lvl(1, 'Basic details', 'Email and username', !!prefs.email, !prefs.email)}${lvl(2, 'Identity', 'Address and an ID document', st === 'review' || st === 'ok', !!prefs.email && !st)}${lvl(3, 'Enhanced', 'Proof of address, only if asked', false, false)}</div></div>` +
      (st === 'review'
        ? card('Identity verification', `<div class="st-ok pend">${svg('clock')}<span><b>Under review</b><small>We’re checking your documents. This usually takes a few hours; we’ll let you know in Notifications.</small></span></div>`, '<button class="st-ghost" data-st-kyc-reset>Start again</button>')
        : card(
            'Identity verification',
            `<form class="st-form" data-st-form="kyc"><h4>Residence details</h4>
              <label class="st-f"><small>Country <i>*</i></small><select name="country" required>${COUNTRIES.map((c) => `<option ${c === 'Spain' ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
              <label class="st-f"><small>Residential address <i>*</i></small><span class="st-search">${svg('search')}<input name="addr" required placeholder="Search your address"></span></label>
              <div class="st-2"><label class="st-f"><small>City <i>*</i></small><input name="city" required></label><label class="st-f"><small>Postal code <i>*</i></small><input name="zip" required></label></div>
              <h4>Upload identification</h4>
              <label class="st-f"><small>Document type <i>*</i></small><select name="doc"><option>Passport</option><option>National ID card</option><option>Driver’s licence</option></select></label>
              <div class="st-2">${['Front side', 'Back side'].map((l, i) => `<label class="st-up" data-st-up><input type="file" name="f${i}" accept=".png,.jpg,.jpeg,.pdf" hidden><span class="st-up-ic">${svg(i ? 'reload' : 'user')}</span><small>.png, .jpg or .pdf</small><b>Upload ${l.toLowerCase()}</b></label>`).join('')}</div>
            </form>`,
            '<span class="st-note">Demo: files stay in your browser; nothing is uploaded.</span><button class="st-save wide" data-st-submit="kyc">Submit for verification</button>',
          ));
  } else {
    const lim = (k: string, l: string) => `<label class="st-f"><small>${esc(l)}</small><span class="st-cur-in"><i>$</i><input name="${k}" inputmode="decimal" placeholder="No limit" value="${esc(String(fl[k] ?? ''))}"></span></label>`;
    const brk = breakEnds();
    body =
      card('Session reminder', `<p class="st-p">A gentle nudge after a stretch of play.</p><select class="st-sel" data-st-remind>${[[0, 'Off'], [30, 'Every 30 minutes'], [60, 'Every hour'], [120, 'Every 2 hours']].map(([v, n]) => `<option value="${v}" ${v === prefs.remind ? 'selected' : ''}>${n}</option>`).join('')}</select>`) +
      (REAL && me?.email ? rgCard(card) : card('Deposit limits', `<p class="st-p">Cap how much you can deposit. Lowering a limit is instant; raising one waits 24 hours.</p><form class="st-form st-3" data-st-form="limits">${lim('limD', 'Daily')}${lim('limW', 'Weekly')}${lim('limM', 'Monthly')}</form>`, '<span class="st-note">Demo: kept in this browser.</span><button class="st-save" data-st-submit="limits">Save limits</button>')) +
      card('Take a break', brk > Date.now()
        ? `<div class="st-ok pend">${svg('clock')}<span><b>On a break until ${new Date(brk).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b><small>Games stay closed until then. You can still browse and contact support.</small></span></div>`
        : `<p class="st-p">Step away from play for a while. Games close for the whole break and it can’t be undone early.</p><div class="st-brk">${[[1, '24 hours'], [7, '7 days'], [30, '30 days']].map(([d, l]) => `<button class="st-ghost" data-st-break="${d}">${l}</button>`).join('')}</div>`);
  }
  return acctShell('Settings', 'settings', menu.map(([k, l]) => [k, l, k === stSec]), `<div class="st-stack">${body}</div>`, 'data-st-sec');
}
function bindSettings(root: HTMLElement) {
  const qr = root.querySelector<HTMLImageElement>('[data-st-qr]');
  if (qr) {
    const sec = stFlags().tfaPending as string;
    void import('qrcode').then((Q) => Q.toDataURL(otpauth(sec, prefs.nick || state.player, state.studio), { margin: 1, width: 296, color: { dark: '#12161a', light: '#ffffff' } })).then((u) => (qr.src = u));
  }
  root.querySelectorAll<HTMLElement>('[data-st-up]').forEach((box) => {
    const inp = box.querySelector('input')!;
    inp.addEventListener('change', () => {
      const f = inp.files?.[0];
      if (!f) return;
      box.classList.add('has');
      box.querySelector('b')!.textContent = f.name.length > 28 ? `${f.name.slice(0, 25)}…` : f.name;
      if (f.type.startsWith('image/')) {
        const u = URL.createObjectURL(f);
        box.querySelector('.st-up-ic')!.innerHTML = `<img src="${u}" alt="">`;
      }
    });
  });
  root.querySelectorAll<HTMLInputElement>('[data-st-tog]').forEach((i) =>
    i.addEventListener('change', () => {
      const k = i.dataset.stTog!;
      if (k === 'sound' || k === 'motion' || k === 'hideBal') {
        prefs[k] = i.checked;
        store.set(k, i.checked ? '1' : '0');
        applyPrefs();
        renderTop();
      } else setFlag(k, i.checked);
      if (k === 'aiBet') renderContent();
      toast('Your preference is saved.', 'ok', { title: 'Saved', ms: 2200 });
    }),
  );
  root.querySelectorAll<HTMLElement>('[data-st-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      if (prefs.lang === b.dataset.stLang) return;
      prefs.lang = b.dataset.stLang!;
      store.set('lang', prefs.lang);
      location.reload();
    }),
  );
  // the country code shows its flag; swap it when the code changes
  root.querySelector<HTMLSelectElement>('[data-st-dial] select')?.addEventListener('change', (e) => {
    const box = (e.target as HTMLElement).closest('[data-st-dial]')!;
    box.querySelector('.flag')!.outerHTML = dialFlag((e.target as HTMLSelectElement).value);
  });
  root.querySelector<HTMLSelectElement>('[data-st-remind]')?.addEventListener('change', (e) => {
    prefs.remind = Number((e.currentTarget as HTMLSelectElement).value);
    store.set('remind', String(prefs.remind));
    armReminder();
    toast(prefs.remind ? `We'll check in every ${prefs.remind >= 60 ? `${prefs.remind / 60} hour${prefs.remind > 60 ? 's' : ''}` : `${prefs.remind} minutes`}.` : 'No more reminders.', 'ok', { title: prefs.remind ? 'Reminder on' : 'Reminder off' });
  });
}
/** clicks inside Settings (sections, eyes, copy, submit buttons in card footers) */
async function settingsClick(t: HTMLElement) {
  if (REAL && me?.email && (await securityClick(t))) return true;
  const sec = t.closest<HTMLElement>('[data-st-sec]');
  if (sec) {
    stSec = sec.dataset.stSec!;
    renderContent();
    return true;
  }
  // the mobile number: text a code (again, or to confirm a number saved before texts were on), or start over
  if (t.closest('[data-st-resend]')) {
    try {
      const r = await state.api.call<{ pending: string; testCode?: string }>('lobby', 'resendPhoneCode', { playerId: state.player });
      phoneInfo = { ...(phoneInfo ?? { phone: null, giftUsd: 0 }), pending: r.pending };
      toast(`We texted a code to ${r.pending}.`, 'ok', { title: 'Check your messages' });
      testCodeToast(r.testCode);
      renderContent();
    } catch (e) {
      toast(errMsg(e), 'err');
    }
    return true;
  }
  if (t.closest('[data-st-phone-redo]')) {
    if (phoneInfo) phoneInfo = { ...phoneInfo, pending: null };
    renderContent();
    return true;
  }
  // sign-in codes by text: step one texts a code to the verified number, then the card asks for it
  if (t.closest('[data-st-sms-start]')) {
    try {
      const r = await state.api.call<{ sent: string; testCode?: string }>('lobby', 'setMySmsTfa', { playerId: state.player, on: !phoneInfo?.smsTfa });
      smsTfaSent = r.sent;
      testCodeToast(r.testCode);
      renderContent();
    } catch (e) {
      toast(errMsg(e), 'err');
    }
    return true;
  }
  if (t.closest('[data-st-sms-cancel]')) {
    smsTfaSent = '';
    renderContent();
    return true;
  }
  const eyeB = t.closest<HTMLElement>('[data-st-eye]');
  if (eyeB) {
    const i = eyeB.parentElement!.querySelector('input')!;
    i.type = i.type === 'password' ? 'text' : 'password';
    return true;
  }
  const ck = t.closest<HTMLElement>('[data-st-copykey]');
  if (ck) {
    await navigator.clipboard?.writeText(ck.dataset.stCopykey!).catch(() => undefined);
    toast('Paste it into your authenticator app.', 'ok', { title: 'Key copied' });
    return true;
  }
  if (t.closest('[data-st-tfa-off]')) {
    if (REAL && me?.email) {
      const code = (document.querySelector<HTMLInputElement>('[data-st-form="tfaoff"] input[name=offcode]')?.value ?? '').replace(/\D/g, '');
      const password = document.querySelector<HTMLInputElement>('[data-st-form="tfaoff"] input[name=offpw]')?.value ?? '';
      if (!password || code.length !== 6) return void toast('Enter your password and the 6-digit code from your authenticator app to turn two-factor off.', 'warn', { title: 'Confirm it’s you' }), true;
      void state.api.call('lobby', 'tfa', { playerId: state.player, action: 'off', code, password }).then(async () => {
        await loadSecurity();
        setFlag('tfaPending', '');
        await loadMe();
        toast('Sign-ins no longer ask for a code.', 'info', { title: 'Two-factor is off' });
        renderContent();
      }).catch((er) => toast(errMsg(er), 'err', { title: 'Wrong code' }));
      return true;
    }
    setFlag('tfa', false);
    setFlag('tfaPending', '');
    toast('Sign-ins no longer ask for a code.', 'info', { title: 'Two-factor is off' });
    renderContent();
    return true;
  }
  const aic = t.closest<HTMLElement>('[data-ai-connect]');
  if (aic) return aiConnect(aic.dataset.aiConnect!), true;
  if (t.closest('[data-ai-copy]')) return void aiCopy(), true;
  const air = t.closest<HTMLElement>('[data-ai-revoke]');
  if (air) {
    const apps = (stFlags().aiApps as AiApp[] | undefined) ?? [];
    const gone = apps.find((a) => a.id === air.dataset.aiRevoke);
    setFlag('aiApps', apps.filter((a) => a.id !== air.dataset.aiRevoke));
    toast(`${gone?.name ?? 'The assistant'} can no longer use your account.`, 'info', { title: 'Disconnected' });
    renderContent();
    return true;
  }
  if (t.closest('[data-st-kyc-reset]')) {
    setFlag('kyc', '');
    renderContent();
    return true;
  }
  const brk = t.closest<HTMLElement>('[data-st-break]');
  if (brk) {
    const d = Number(brk.dataset.stBreak);
    const { panel, close } = modal(`<div class="lo"><span class="lo-ic">${svg('clock')}</span><h2>Take a ${d === 1 ? '24-hour' : `${d}-day`} break?</h2><p>Games close until ${new Date(Date.now() + d * 86_400_000).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. This can’t be undone early.</p><div class="lo-btns"><button class="lo-cancel" data-lo-no>Not now</button><button class="lo-go" data-lo-yes>Start my break</button></div></div>`, { sheet: true });
    panel.classList.add('lo-panel');
    panel.querySelector('[data-lo-no]')!.addEventListener('click', close);
    panel.querySelector('[data-lo-yes]')!.addEventListener('click', async () => {
      if (REAL) {
        try {
          breakUntil = (await state.api.call<{ until: number }>('lobby', 'takeBreak', { playerId: state.player, days: d })).until;
        } catch (er) {
          return void toast(errMsg(er), 'err');
        }
      } else setFlag('breakUntil', Date.now() + d * 86_400_000);
      close();
      renderContent();
      toast('Games are closed for the break. Look after yourself.', 'info', { title: 'Break started' });
      breakLock();
    });
    return true;
  }
  const sub = t.closest<HTMLElement>('[data-st-submit]');
  if (!sub) return false;
  const kind = sub.dataset.stSubmit!;
  const form = document.querySelector<HTMLFormElement>(`[data-st-form="${kind}"]`);
  if (!form) return true;
  if (!form.reportValidity()) return true;
  const f = new FormData(form);
  const v = (k: string) => String(f.get(k) ?? '').trim();
  if (kind === 'aimax') {
    const n = Math.max(0, Math.round(Number(v('aiMax').replace(/[^0-9.]/g, '')) * 100) / 100);
    setFlag('aiMax', n);
    toast(n ? `An assistant can bet up to $${n} a round.` : 'Assistants can’t bet until you set an amount.', 'ok', { title: 'Saved' });
    return true;
  }
  if (kind === 'nick') {
    const want = v('nick').slice(0, 20);
    void state.api
      .call<{ name: string }>('lobby', 'setName', { playerId: state.player, name: want })
      .then((r) => {
        prefs.nick = r.name;
        store.set('nick', r.name);
        toast('Others will see you as ' + r.name + '.', 'ok', { title: 'Username saved' });
        renderContent();
      })
      .catch((er) => toast(errMsg(er), 'warn', { title: 'Username not saved' }));
  } else if (kind === 'email') {
    prefs.email = v('email');
    store.set('email', prefs.email);
    setFlag('emailOk', false);
    toast('Saved to your profile.', 'ok', { title: 'Email saved' });
  } else if (kind === 'phone') {
    setFlag('dial', v('dial'));
    setFlag('phone', v('phone'));
    toast('Saved to your profile.', 'ok', { title: 'Phone number saved' });
  } else if (kind === 'pw') {
    if (v('new').length < 8) return void toast('Use at least 8 characters.', 'warn', { title: 'Password too short' });
    if (v('new') !== v('again')) return void toast('The two new passwords don’t match.', 'warn', { title: 'Check your password' });
    form.reset();
    toast('Use it next time you sign in.', 'ok', { title: 'Password changed' });
  } else if (kind === 'tfa') {
    const sec = stFlags().tfaPending as string;
    const pend = toast('Checking your code…', 'pending');
    if (REAL && me?.email) {
      // the server checks the code and keeps the secret from now on
      const ok = await state.api.call('lobby', 'tfa', { playerId: state.player, action: 'confirm', code: v('code').replace(/\D/g, '') }).then(() => true).catch(() => false);
      pend.close();
      if (!ok) return void toast('That code didn’t match. Codes change every 30 seconds; try the newest one.', 'err', { title: 'Wrong code' });
      setFlag('tfaPending', '');
      await loadMe();
      toast('Signing in will ask for a code from your app.', 'ok', { title: 'Two-factor is on' });
      return void renderContent();
    }
    const ok = await checkCode(sec, v('code'));
    pend.close();
    if (!ok) return void toast('That code didn’t match. Codes change every 30 seconds; try the newest one.', 'err', { title: 'Wrong code' });
    setFlag('tfa', true);
    toast('Sign-ins and withdrawals will ask for a code.', 'ok', { title: 'Two-factor is on' });
  } else if (kind === 'kyc') {
    const files = [...form.querySelectorAll<HTMLInputElement>('input[type=file]')];
    if (files.some((i) => !i.files?.length)) return void toast('Add both sides of your document.', 'warn', { title: 'Missing a photo' });
    const pend = toast('Sending your documents…', 'pending');
    await new Promise((r) => setTimeout(r, 900));
    pend.close();
    setFlag('kyc', 'review');
    addNote({ id: `kyc-${Date.now()}`, kind: 'account', title: 'Documents received', body: 'We’re checking them. This usually takes a few hours.', go: 'data-view="settings"' });
    toast('We’ll let you know when it’s checked.', 'ok', { title: 'Submitted for review' });
  } else if (kind === 'mobile') {
    try {
      const r = await state.api.call<{ phone: string | null; pending?: string; verified?: boolean; giftUsd: number; testCode?: string }>('lobby', 'setMyPhone', { playerId: state.player, dial: v('dial'), number: v('number') });
      if (r.pending) {
        // texts are on: the number waits for its code
        phoneInfo = { ...(phoneInfo ?? { phone: null, giftUsd: 0 }), pending: r.pending };
        toast(`We texted a code to ${r.pending}.`, 'ok', { title: 'Check your messages' });
        testCodeToast(r.testCode);
      } else {
        phoneInfo = { ...(phoneInfo ?? { phone: null, giftUsd: 0 }), phone: r.phone, verified: !!r.verified, pending: null, giftUsd: 0 };
        toast(r.giftUsd ? `$${r.giftUsd} is in your balance. Thanks!` : 'Your mobile number is saved.', 'ok', { title: r.giftUsd ? 'Gift added' : 'Mobile saved' });
      }
    } catch (e) {
      toast(errMsg(e), 'err');
      return false;
    }
  } else if (kind === 'mobilecode') {
    try {
      const r = await state.api.call<{ phone: string; verified: boolean; giftUsd: number }>('lobby', 'verifyMyPhone', { playerId: state.player, code: v('code') });
      phoneInfo = { ...(phoneInfo ?? { phone: null, giftUsd: 0 }), phone: r.phone, verified: true, pending: null, giftUsd: 0 };
      if (r.giftUsd) void refreshBalance();
      toast(r.giftUsd ? `Number confirmed, and $${r.giftUsd} is in your balance.` : 'Your mobile number is confirmed.', 'ok', { title: r.giftUsd ? 'Gift added' : 'Number confirmed' });
    } catch (e) {
      toast(errMsg(e), 'err');
      return false;
    }
  } else if (kind === 'smstfa') {
    try {
      const want = !phoneInfo?.smsTfa;
      const r = await state.api.call<{ on: boolean }>('lobby', 'setMySmsTfa', { playerId: state.player, on: want, code: v('code') });
      phoneInfo = { ...(phoneInfo ?? { phone: null, giftUsd: 0 }), smsTfa: r.on };
      smsTfaSent = '';
      toast(r.on ? 'Signing in now asks for a code we text to your phone.' : 'Sign-in codes by text are off.', 'ok', { title: r.on ? 'Text codes on' : 'Text codes off' });
    } catch (e) {
      toast(errMsg(e), 'err');
      return false;
    }
  } else if (kind === 'rglimits') {
    const limits: RgSet = {};
    for (const k of ['deposit', 'wager', 'loss'] as const) for (const per of ['day', 'week', 'month'] as const) {
      const n = Number(v(`${k}.${per}`).replace(/[^\d.]/g, '') || 0);
      if (n > 0) (limits[k] ??= {})[per] = n;
    }
    try {
      const r = await state.api.call<RgStatus & { waits: boolean }>('lobby', 'setMyLimits', { playerId: state.player, limits });
      rgInfo = r;
      toast(r.waits ? 'Raising or removing a limit waits 24 hours. Lower limits already apply.' : 'Your limits apply now.', 'ok', { title: 'Limits saved' });
    } catch (e) {
      toast(errMsg(e), 'err');
      return false;
    }
  } else if (kind === 'limits') {
    for (const k of ['limD', 'limW', 'limM']) setFlag(k, v(k).replace(/[^\d.]/g, ''));
    toast('Your deposit limits are saved.', 'ok', { title: 'Limits saved' });
  }
  renderContent();
  return true;
}

/** All Promotions: one card per promotion, Stake's layout. Live ones link through; races, tournaments and challenges are being built */
const nextMonday = () => {
  const d = new Date();
  const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 7);
};
type Promo = { id: string; title: string; sub: string; art: string; pos?: string; /** a glyph in holo foil on the purple topo art, in place of a picture */ glyph?: string; ends: 'week' | 'always' | 'soon' | 'day' | 'draw'; go: string };
const PROMOS: Promo[] = [
  {
    id: 'gotw',
    get title() { return `Game of the Week: ${byId(gotwId())?.name ?? 'Power Monger'}`; },
    get sub() { const g = byId(gotwId()); return g ? `Win up to ${Math.round(g.maxWinX ?? 0).toLocaleString('en-US')}× your bet` : 'Win up to 5,000× your bet'; },
    get art() { return gotwId(); },
    ends: 'week',
    get go() { return `data-play="${gotwId()}"`; },
  },
  { id: 'betstacks', title: 'Bet Stacks', sub: 'Picks made for you, boosted for 12 seconds, with free bets on our games', art: 'art/banners/bet-stacks-news.jpg', pos: '50% 50%', ends: 'always', go: 'data-sb-stack' },
  { id: 'missions', title: 'Daily Missions', sub: 'A new mission every day and a chest on Sunday', art: 'art/banners/missions.jpg?v=2', ends: 'week', go: 'data-missions' },
  { id: 'vip', title: 'VIP Club', sub: 'Rakeback, level-up cash and a personal host', art: 'art/banners/vip-match.jpg?v=2', ends: 'always', go: 'data-view="vip"' },
  { id: 'packs', title: 'Booster Packs', sub: 'Open a pack for bonus rounds on our slots', art: 'art/banners/packs.jpg', ends: 'always', go: 'data-view="packs"' },
  { id: 'refer', title: 'Refer-A-Friend', sub: 'Earn on every bet your friends place', art: 'art/banners/race.jpg', glyph: 'megaphone', ends: 'always', go: 'data-refer' },
  { id: 'rakeback', title: 'Rakeback', sub: 'A share of every bet back, ready when you are', art: 'art/banners/rewards.jpg?v=3', ends: 'always', go: 'data-rewards' },
  { id: 'races', get title() { return `Daily Race: ${raceShort()}`; }, get sub() { return `Every wager matters: the top ${racePaid()} share ${raceFull()} every day`; }, art: 'art/banners/race.jpg', glyph: 'races', ends: 'day', go: 'data-view="races"' },
  { id: 'raffle', title: 'Weekly Raffle', sub: 'A free ticket every week, more as you play. Winning tickets are drawn live', art: 'art/banners/raffle.jpg?v=4', ends: 'draw', go: 'data-view="raffle"' },
  { id: 'tournaments', title: 'Tournaments', sub: 'Cash entry and freerolls: everyone starts level, top 10 by profit share the pool', art: 'art/banners/tournaments.jpg?v=1', ends: 'always', go: 'data-view="tournaments"' },
];
const PROMO_VIEWS = new Set(['promos', 'races', 'tournaments', 'challenges']);
/** phones: the Promotions pages get a pill bar like the Casino's, to hop between them */
const PROMO_TABS = [
  { view: 'promos', label: 'All Promotions', icon: 'promos' },
  { view: 'races', label: 'Races', icon: 'races' },
  { view: 'tournaments', label: 'Tournaments', icon: 'trophy' },
  { view: 'raffle', label: 'Weekly Raffle', icon: 'ticket' },
  { view: 'refer', label: 'Refer-A-Friend', icon: 'refer' },
];
function promoArt(p: Promo, card = false) {
  // a mono glyph stamped in holo foil on the house purple art (as the race popup's flag)
  if (p.glyph) {
    const ink = svg(p.glyph, 'x').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, '#000');
    return `<img src="art/banners/race.jpg" alt="" loading="lazy" decoding="async" style="object-position:100% 50%"><i class="pa-glyph${card ? ' card' : ''}" aria-hidden="true" style="--m:url('data:image/svg+xml,${encodeURIComponent(ink)}')"><b></b></i>`;
  }
  const src = p.art.includes('/') ? p.art : (byId(p.art)?.promo ?? '');
  // banner art leaves its left side empty for copy: on a card, zoom in on the artwork so it fills the frame
 const zoom = card && p.id !== 'betstacks' && /^art\/(banners|refer)\//.test(src) ? ';transform:scale(1.35);transform-origin:86% 50%' : '';
  return src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" style="object-position:${p.pos ?? '100% 50%'}${zoom}">` : '';
}
/** a glyph stamped in holographic foil, for the brand's purple foil plates */
const holo = (k: string) => {
  const raw = svg(k, 'x').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, '#000');
  return `<i class="holo-g" aria-hidden="true" style="--m:url('data:image/svg+xml,${encodeURIComponent(raw)}')"></i>`;
};
const PROMO_META: Record<string, { ic: string; kick: string; cta: string }> = {
  gotw: { ic: 'spark', kick: 'Game of the week', cta: 'Play now' },
  betstacks: { ic: 'betstacks', kick: 'New', cta: 'Open Bet Stacks' },
  missions: { ic: 'calendar', kick: 'Every day', cta: 'See missions' },
  vip: { ic: 'gem', kick: 'Loyalty', cta: 'View VIP Club' },
  packs: { ic: 'gift', kick: 'Bonus rounds', cta: 'Open a pack' },
  refer: { ic: 'refer', kick: 'Invite friends', cta: 'Get your link' },
  rakeback: { ic: 'reload', kick: 'On every bet', cta: 'Claim rakeback' },
  races: { ic: 'races', kick: 'Daily race', cta: 'Leaderboard' },
  tournaments: { ic: 'trophy', kick: 'Compete', cta: 'See tournaments' },
  challenges: { ic: 'target', kick: 'Hit the target', cta: 'Coming soon' },
  raffle: { ic: 'ticket', kick: 'Every week', cta: 'Get your ticket' },
};
function promosPage(id: string) {
  const end = new Date(nextMonday()).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const order = id === 'promos' ? PROMOS : [...PROMOS].sort((a, b) => (a.id === id ? -1 : b.id === id ? 1 : 0));
  const title = id === 'promos' ? 'Promotions' : PROMOS.find((p) => p.id === id)?.title ?? 'Promotions';
  const dayLeft = () => {
    const l = Math.max(0, Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z') + 86_400_000 - Date.now());
    return `${Math.floor(l / 3_600_000)}h ${String(Math.floor((l % 3_600_000) / 60_000)).padStart(2, '0')}m`;
  };
  const pill = (p: Promo) =>
    p.ends === 'day' ? `<span class="xr-pill"><small>Ends in</small><b data-rc-left>${dayLeft()}</b></span>`
    : p.ends === 'week' ? `<span class="xr-pill"><small>Ends</small><b>${esc(end.replace(/,.*$/, ''))}</b></span>`
    : p.ends === 'always' ? '<span class="xr-pill"><small>Runs</small><b>Always</b></span>'
    : p.ends === 'draw' ? `<span class="xr-pill"><small>Draw</small><b>${esc(raffleTag() || 'Weekly')}</b></span>`
    : '<span class="xr-pill"><small>Starts</small><b>Soon</b></span>';
  const pillText = (p: Promo) =>
    p.ends === 'day' ? `${svg('recent')}<b data-rc-left>${dayLeft()}</b>`
    : p.ends === 'week' ? `${svg('recent')}Ends <b>${esc(end.replace(/,.*$/, ''))}</b>`
    : p.ends === 'always' ? 'Always on'
    : p.ends === 'draw' ? `${svg('recent')}Draw <b>${esc(raffleTag() || 'weekly')}</b>`
    : 'Soon';
  const [lead, ...rest] = order;
  const card = (p: Promo) => {
    const m = PROMO_META[p.id] ?? { ic: 'gift', kick: 'Promotion', cta: 'Open' };
    const soon = p.ends === 'soon';
    return `<button class="pc2${soon ? ' soon' : ''}" ${soon ? 'disabled' : p.go}>
      <span class="pc2-art">${promoArt(p, true)}<span class="pc2-tag">${pillText(p)}</span></span>
      <span class="pc2-b"><small>${esc(m.kick)}</small><b>${esc(p.title)}</b><em>${esc(p.sub)}</em></span>
      <span class="pc2-f">${soon ? '<span class="pc2-soon">Coming soon</span>' : `<span class="pc2-go">${esc(m.cta)}${svg('chev')}</span>`}</span>
    </button>`;
  };
  const lm = PROMO_META[lead!.id] ?? { ic: 'gift', kick: 'Promotion', cta: 'Open' };
  return `<section class="pr">
    <h1 class="pr-h">${esc(id === 'races' ? 'Races' : title)}</h1>
    <div class="pr-lead3 foil t-none foil-keep${lead!.ends === 'soon' ? ' soon' : ''}"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
      <div class="pl3-t">${lead!.id === 'gotw' ? `<span class="gbn-badge k-game-of-the-week pl3-badge">${svg('trophy')}Game of the Week</span>` : `<span class="gbn-badge k-popular pl3-badge">${svg(lm.ic)}${esc(lm.kick)}</span>`}
        <h2>${esc(lead!.title.replace(/^Game of the Week:\s*/, ''))}</h2><p>${esc(lead!.sub)}</p>
        <div class="pl3-acts">${lead!.ends === 'soon' ? '<span class="pl3-tag foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span>Coming soon</span></span>' : `<button class="lp-btn go" ${lead!.go}>${esc(lm.cta)}</button><span class="pl3-tag foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span>${pillText(lead!)}</span></span>`}</div></div>
      <button class="pl3-art" ${lead!.ends === 'soon' ? 'disabled' : lead!.go} aria-label="${esc(lm.cta)}">${promoArt(lead!)}</button>
    </div>
    <div class="pc2-grid">${rest.map(card).join('')}</div>
  </section>`;
}

// ------------------------------------------------------------------ Sports: coming soon
/** how markets will look (a preview, clearly marked): Polymarket-style, the chance drifting as if live */
// the US audience first: football, basketball, baseball, hockey
const SP_SPORTS: [icon: string, name: string, hue: string][] = [
  ['football', 'Football', '#f59e0b'], ['sports', 'Basketball', '#fb923c'], ['baseball', 'Baseball', '#fca5a5'], ['hockey', 'Hockey', '#7dd3fc'], ['soccer', 'Soccer', '#34d399'],
  ['mma', 'MMA', '#f87171'], ['tennis', 'Tennis', '#d9f99d'], ['motorsport', 'Racing', '#facc15'], ['esports', 'Esports', '#c4b5fd'], ['cricket', 'Cricket', '#86efac'],
];
let sportsState: { waiting: number; me: boolean } | null = null;
/** an American football field seen from the sideline, drawn already in perspective (no CSS 3D, so every browser shows the
 *  same thing): the near sideline at the bottom, the far one up towards the horizon, yard lines converging */
function spField() {
  const W = 1000, NY = 430, FY = 150; // near and far sidelines
  const nx = (u: number) => -260 + 1520 * u; // a point along the near sideline (u: 0 = one goal line… 1 = the other)
  const fx = (u: number) => 230 + 540 * u; // and along the far one
  const at = (u: number, d: number) => { const k = (d * 1.7) / (1 + 0.7 * d); return [nx(u) + (fx(u) - nx(u)) * k, NY - (NY - FY) * k] as const; };
  const pt = (q: readonly [number, number]) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`;
  const l: string[] = [];
  const U = (yd: number) => yd / 120; // yards from the back of one end zone
  // turf stripes every 5 yards, the end zones a shade lighter
  for (let k = 0; k < 24; k++) if (k % 2) l.push(`<path class="mw" d="M${pt(at(U(k * 5), 0))} L${pt(at(U(k * 5 + 5), 0))} L${pt(at(U(k * 5 + 5), 1))} L${pt(at(U(k * 5), 1))}Z"/>`);
  for (const [a0, a1] of [[0, 10], [110, 120]] as const) l.push(`<path class="ez" d="M${pt(at(U(a0), 0))} L${pt(at(U(a1), 0))} L${pt(at(U(a1), 1))} L${pt(at(U(a0), 1))}Z"/>`);
  // sidelines and yard lines
  l.push(`<path class="e" d="M${pt(at(0, 0))} L${pt(at(1, 0))} M${pt(at(0, 1))} L${pt(at(1, 1))} M${pt(at(0, 0))} L${pt(at(0, 1))} M${pt(at(1, 0))} L${pt(at(1, 1))}"/>`);
  for (let yd = 10; yd <= 110; yd += 5) l.push(`<path class="${yd % 10 ? 'y5' : 'y'}" d="M${pt(at(U(yd), 0))} L${pt(at(U(yd), 1))}"/>`);
  // hash marks, two rows across the middle
  for (let yd = 11; yd < 110; yd++) if (yd % 5) for (const d of [0.42, 0.58]) { const q0 = at(U(yd), d - 0.015), q1 = at(U(yd), d + 0.015); l.push(`<path class="h" d="M${pt(q0)} L${pt(q1)}"/>`); }
  return `<svg class="sp-fld" viewBox="0 0 ${W} ${NY}" preserveAspectRatio="xMidYMax slice">${l.join('')}</svg>`;
}
/** the banner's preview: one live market's chance chart, two sides drifting and bets streaming up it as "+$X" (an
 *  illustration of what's coming, marked Preview: no volumes, odds to take or anything else that pretends to be live) */
const SC = { a: { name: 'Kansas City', c: '#43e07f', p: 58 }, b: { name: 'Buffalo', c: '#8ab4ff', p: 42 } };
const SC_W = 400;
const SC_H = 150;
const scHist: number[] = (() => {
  const out: number[] = [];
  let v = 50;
  for (let i = 0; i < 48; i++) {
    v = Math.max(30, Math.min(70, v + Math.round((Math.sin(i * 0.55) * 0.8 + (Math.random() - 0.42)) * 3)));
    out.push(v);
  }
  out[out.length - 1] = SC.a.p;
  return out;
})();
const scY = (p: number) => (SC_H - 8 - (p / 100) * (SC_H - 16)).toFixed(1);
const scTop = (p: number) => ((Number(scY(p)) / SC_H) * 100).toFixed(2);
const scPath = (flip = false) => `M${scHist.map((p, i) => `${((i * SC_W) / (scHist.length - 1)).toFixed(1)},${scY(flip ? 100 - p : p)}`).join(' L')}`;
let scTimer = 0;
function spCta() {
  const s = sportsState;
  const demo = '<button type="button" class="sp-demo" data-sp-demo>Demo</button>';
  if (s?.me) return `<span class="sp-listed">${svg('check')}You’re on the list</span>${demo}`;
  return `<button class="lp-btn go" data-sp-notify>Notify me</button>${demo}${s && s.waiting >= 25 ? `<span class="sp-wait">${s.waiting.toLocaleString('en-US')} players waiting</span>` : ''}`;
}
/** the Demo button's PIN pop-up: four boxes, a wrong PIN shakes and clears, the right one opens the demo sportsbook */
function sportsDemoPin() {
  // the site's pop-up, as Log out has it: icon, title, line, then the two buttons
  const m = modal(`<div class="lo sp-pin"><span class="lo-ic">${svg('lock')}</span><h2>Sports demo</h2><p>Enter the 4-digit PIN to open the demo sportsbook.</p>
    <div class="sp-pinb" data-pin>${'<input inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="off" aria-label="PIN digit">'.repeat(4)}</div>
    <p class="sp-pine" data-pin-err hidden>That PIN isn’t right</p>
    <div class="lo-btns"><button class="lo-cancel" data-lo-no>Cancel</button><button class="lo-go" data-pin-go disabled>Open demo</button></div></div>`, { sheet: true });
  m.panel.classList.add('lo-panel');
  m.panel.querySelector('[data-lo-no]')!.addEventListener('click', m.close);
  const boxes = [...m.panel.querySelectorAll<HTMLInputElement>('[data-pin] input')];
  const err = m.panel.querySelector<HTMLElement>('[data-pin-err]')!;
  const go = m.panel.querySelector<HTMLButtonElement>('[data-pin-go]')!;
  go.addEventListener('click', () => check());
  const check = () => {
    const pin = boxes.map((b) => b.value).join('');
    go.disabled = pin.length < 4;
    if (pin.length < 4) return;
    if (pinHash(pin) !== SB_PIN_HASH) {
      err.hidden = false;
      const row = m.panel.querySelector<HTMLElement>('[data-pin]')!;
      row.classList.remove('bad');
      void row.offsetWidth;
      row.classList.add('bad');
      boxes.forEach((b) => (b.value = ''));
      boxes[0]!.focus();
      return;
    }
    try {
      localStorage.setItem('smr.sb.demo', '1');
    } catch {}
    m.close();
    toast('You’re in the demo sportsbook. Test games and a play balance, nothing real', 'ok', { title: 'Sports demo' });
    state.nav = 'sports';
    state.view = 'sports';
    renderContent();
    renderNav();
    window.scrollTo({ top: 0 });
  };
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => {
      b.value = b.value.replace(/\D/g, '').slice(-1);
      err.hidden = true;
      if (b.value && i < 3) boxes[i + 1]!.focus();
      check();
    });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !b.value && i > 0) boxes[i - 1]!.focus();
    });
    b.addEventListener('paste', (e) => {
      const d = (e.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 4);
      if (!d) return;
      e.preventDefault();
      d.split('').forEach((ch, k) => (boxes[k]!.value = ch));
      boxes[Math.min(d.length, 3)]!.focus();
      check();
    });
  });
  setTimeout(() => boxes[0]!.focus(), 60);
}
/** Sports, coming soon: our page layout (title, one banner, then the detail). The banner is the Promotions hero (the
 *  banners' foil: a sheen and glare round the pointer, a slow light sweep; the holo badge). No demo markets or numbers:
 *  nothing here pretends to be live. The banner's right side is the sports themselves */
function sportsPage() {
  return `<section class="pr sp-page">
    <div class="pr-lead3 sp-lead foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><div class="sp-turf" aria-hidden="true">${spField()}</div>
      <div class="pl3-t">
        <span class="site-tag sp-soon">Coming soon</span>
        <h2>Raw Sports</h2>
        <p>Every game is a market. Live prices on every play, cash out any time, rakeback on every bet.</p>
        <div class="pl3-acts" data-sp-cta>${spCta()}</div>
      </div>
      <div class="sp-chart2" aria-label="A preview of how a live market moves">
        <div class="sc-top"><span class="sc-prev">Preview</span><span class="sc-live"><i></i>Live</span></div>
        <div class="sc-lead"><b data-sc-lead>${SC.a.p}%</b><span>chance</span><em data-sc-who style="--c:${SC.a.c}">${SC.a.name}</em></div>
        <div class="sc-plot">
          <svg viewBox="0 0 ${SC_W} ${SC_H}" preserveAspectRatio="none" aria-hidden="true">${[25, 50, 75].map((g) => `<path class="g" d="M0,${scY(g)} H${SC_W}"/>`).join('')}<path class="ln" data-sc-lb style="--c:${SC.b.c}" d="${scPath(true)}"/><path class="ln" data-sc-la style="--c:${SC.a.c}" d="${scPath()}"/></svg>
          <i class="sc-dot" data-sc-da style="--c:${SC.a.c};top:${scTop(SC.a.p)}%"></i><i class="sc-dot" data-sc-db style="--c:${SC.b.c};top:${scTop(SC.b.p)}%"></i>
          <span class="sc-ax">${[75, 50, 25].map((g) => `<i style="top:${scTop(g)}%">${g}%</i>`).join('')}</span>
          <div class="sc-stream" data-sc-stream aria-hidden="true"></div>
        </div>
        <div class="sc-key"><span style="--c:${SC.a.c}"><i></i>${SC.a.name}</span><span style="--c:${SC.b.c}"><i></i>${SC.b.name}</span></div>
      </div>
    </div>
    <section class="sp-feats">
      <div class="sp-ft"><span class="sp-fi">${svg('trending')}</span><b>Cash out any time</b><span>Up at halftime? Take your winnings at the live price, no waiting for the final whistle.</span></div>
      <div class="sp-ft"><span class="sp-fi">${svg('gift')}</span><b>Free plays &amp; parlay boosts</b><span>Free plays every week and boosted parlays on the big games.</span></div>
      <div class="sp-ft"><span class="sp-fi">${svg('holdwin')}</span><b>Rakeback on every bet</b><span>Win or lose, part of every bet comes back to you, like the casino.</span></div>
    </section>
  </section>`;
}
function bindSports() {
  // the chart card catches the light under the pointer (its contours and a soft glare), like the foil cards
  const card = document.querySelector<HTMLElement>('.sp-chart2');
  card?.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  });
  // the preview chart moves on, and a bet streams up it every so often
  clearInterval(scTimer);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    scTimer = window.setInterval(() => {
      if (!document.querySelector('[data-sc-la]')) return clearInterval(scTimer);
      const p = Math.max(30, Math.min(70, SC.a.p + Math.round((Math.random() - 0.5) * 4)));
      SC.a.p = p;
      SC.b.p = 100 - p;
      scHist.push(p);
      scHist.shift();
      document.querySelector('[data-sc-la]')!.setAttribute('d', scPath());
      document.querySelector('[data-sc-lb]')!.setAttribute('d', scPath(true));
      document.querySelector<HTMLElement>('[data-sc-da]')!.style.top = `${scTop(SC.a.p)}%`;
      document.querySelector<HTMLElement>('[data-sc-db]')!.style.top = `${scTop(SC.b.p)}%`;
      const lead = SC.a.p >= SC.b.p ? SC.a : SC.b;
      document.querySelector('[data-sc-lead]')!.textContent = `${lead.p}%`;
      const who = document.querySelector<HTMLElement>('[data-sc-who]')!;
      who.textContent = lead.name;
      who.style.setProperty('--c', lead.c);
      if (Math.random() < 0.7) {
        const side = Math.random() < SC.a.p / 100 ? SC.a : SC.b;
        const bub = document.createElement('i');
        bub.className = 'sc-bub';
        bub.textContent = `+$${[25, 40, 50, 75, 100, 150, 250][Math.floor(Math.random() * 7)]}`;
        bub.style.setProperty('--c', side.c);
        bub.style.top = `${scTop(side.p)}%`;
        document.querySelector('[data-sc-stream]')?.append(bub);
        setTimeout(() => bub.remove(), 2400);
      }
    }, 1800);
  // who's waiting, and whether this player asked already
  void state.api
    .call<{ waiting: number; me: boolean }>('lobby', 'sportsInfo', { playerId: state.player })
    .then((r) => {
      sportsState = r;
      const box = document.querySelector<HTMLElement>('[data-sp-cta]');
      if (box) box.innerHTML = spCta();
    })
    .catch(() => undefined);
}

/** My Bets and Transactions: the account's history pages */
type MyBet = { id: string; sessionId?: string; gameId: string; game: string; at: number; currency: string; stake: number; win: number; payoutX: number; mode: string; demo: boolean; status: string; free?: { bet: number; campaign: string } };
type MyTx = { id: string; type: string; note: string; label?: string; detail?: string; amount: number; currency: string; balanceAfter?: number; status: string; at: number };
/** sessions the player has opened in My Bets, and how many of their rounds are showing */
const acctOpen = new Set<string>();
const acctShown = new Map<string, number>();
/** a run of rounds on one game in one sitting is one session: the same game session, or the same game with no
 *  more than 15 minutes between rounds (newest first, as the list is) */
function betGroups(bets: MyBet[]): MyBet[][] {
  const out: MyBet[][] = [];
  for (const b of [...bets].sort((x, y) => y.at - x.at)) {
    const cur = out[out.length - 1];
    const last = cur?.[cur.length - 1];
    if (last && last.gameId === b.gameId && last.demo === b.demo && (b.sessionId && last.sessionId ? b.sessionId === last.sessionId : true) && last.at - b.at < 15 * 60_000) cur!.push(b);
    else out.push([b]);
  }
  return out;
}
const acct: { bets: MyBet[] | null; txs: MyTx[] | null; filter: Record<string, string>; page: Record<string, number> } = { bets: null, txs: null, filter: { bets: 'all', txs: 'all', kind: 'casino', sports: 'all' }, page: { bets: 0, txs: 0 } };
/** My Bets and Transactions: rows a page (a session of rounds counts as one row) */
const AC_PER = 20;
const AC_MAX_BETS = 1000;
/** Previous / Next under a long list, with where you are in it */
function acPager(view: 'bets' | 'txs', total: number, page: number, what: string) {
  const pages = Math.ceil(total / AC_PER);
  if (pages <= 1) return '';
  const from = page * AC_PER + 1;
  const to = Math.min(total, from + AC_PER - 1);
  return `<nav class="ac-pager" aria-label="Pages"><span class="ac-pg-of">${from}–${to} of ${total.toLocaleString('en-US')} ${what}</span><div class="ac-pg-b"><button class="ac-pg prev" data-ac-pg="${view}:${page - 1}" ${page <= 0 ? 'disabled' : ''} aria-label="Previous page">${svg('chev')}<span>Previous</span></button><span class="ac-pg-n">${page + 1} / ${pages}</span><button class="ac-pg" data-ac-pg="${view}:${page + 1}" ${page >= pages - 1 ? 'disabled' : ''} aria-label="Next page"><span>Next</span>${svg('chev')}</button></div></nav>`;
}
async function loadAccount(view: 'bets' | 'txs') {
  try {
    if (view === 'bets') acct.bets = await state.api.call<MyBet[]>('lobby', 'myBets', { playerId: state.player, limit: AC_MAX_BETS });
    else acct.txs = await state.api.call<MyTx[]>('lobby', 'myTransactions', { playerId: state.player, limit: 500 });
  } catch {
    /* keep the last */
  }
  if (state.view === view) renderContent();
}
const REWARD_NAMES: Record<string, string> = { rakeback: 'Rakeback', 'level-up': 'Level-up bonus', commission: 'Referral commission', 'daily-bonus': 'Daily bonus', 'daily-reload': 'Daily reload', 'weekly-bonus': 'Weekly Cash Drop', 'monthly-bonus': 'Monthly Cash Drop' };
function txLabel(t: MyTx): [string, string] {
  if (t.type === 'deposit') return ['Deposit', 'wallet'];
  if (t.type === 'pack') return ['Booster Pack bought', 'buy'];
  if (t.type === 'packSell') return ['Booster Pack sold', 'buy'];
  if (t.type === 'rollback') return ['Refund', 'reload'];
  if (t.note.startsWith('reward:')) return [REWARD_NAMES[t.note.slice(7)] ?? 'Reward', 'gift'];
  if (t.note.startsWith('mission:')) return ['Daily mission', 'calendar'];
  // tournaments: the entry, any rebuys and the prize, each with the tournament's name
  if (t.note.startsWith('tournament')) return [`${t.label ?? 'Tournament'}${t.detail ? `: ${t.detail}` : ''}`, 'trophy'];
  if (/^(raffle|rain|race|chest|level|commission|gift|campaign|survey)/.test(t.note) && t.amount > 0 && t.label) return [t.label, 'gift'];
  if (t.label && !/^(Given by staff|Taken back by staff)$/.test(t.label)) return [t.label, t.note.startsWith('tip') || t.note.startsWith('rain') || t.note.startsWith('entry') ? 'chat' : 'wallet'];
  return [t.amount >= 0 ? 'Balance credit' : 'Balance debit', 'wallet'];
}
const when = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const amt = (m: number, cur: string) => {
  const t = money(Math.abs(m), cur).replace(` ${cur}`, '');
  // dollars only: demo and stablecoin amounts still read as $
  return /^[\d.,]/.test(t) && !/^(BTC|ETH|SOL|LTC|DOGE|TRX|XRP)$/.test(cur) ? `$${t}` : t;
};
/** My Bets' product switch: Casino, Sports, Other */
function betKinds() {
  const k = acct.filter.kind ?? 'casino';
  return `<div class="ac-kind" role="tablist" aria-label="Bet type">${[['casino', 'Casino'], ['sports', 'Sports'], ['other', 'Other']].map(([id, l]) => `<button role="tab" class="${k === id ? 'on' : ''}" aria-selected="${k === id}" data-ac-kind="${id}">${l}</button>`).join('')}</div>`;
}
function accountPage(view: 'bets' | 'txs') {
  if (view === 'bets' && acct.filter.kind === 'sports') {
    const f = acct.filter.sports ?? 'all';
    return acctShell('My Bets', 'bets', SPORTS_BET_TABS.map(([id, l]) => [`sports:${id}`, l, id === f]), betKinds() + sportsBetsBody(f), 'data-ac-sf', betFilterBtn());
  }
  if (view === 'bets' && acct.filter.kind === 'other') {
    return acctShell('My Bets', 'bets', [['other:all', 'All', true]], `${betKinds()}<div class="rt-empty"><span class="rp-k big">${svg('bets')}</span><b>Nothing here yet</b><p>Raffle tickets, Booster Packs and scratch cards will show here.</p></div>`, 'data-ac-sf');
  }
  const list = view === 'bets' ? acct.bets : acct.txs;
  const f = acct.filter[view]!;
  const tabs: [string, string][] = view === 'bets' ? [['all', 'All bets'], ['wins', 'Wins'], ['big', 'Big wins'], ['buys', 'Bonus buys'], ['free', 'Free spins']] : [['all', 'All'], ['wallet', 'Deposits'], ['withdraw', 'Withdrawals'], ['rewards', 'Rewards'], ['packs', 'Booster Packs']];
  if (!list) {
    void loadAccount(view);
    return acctShell(view === 'bets' ? 'My Bets' : 'Transactions', view === 'bets' ? 'bets' : 'txs', tabs.map(([id, l]) => [`${view}:${id}`, l, id === f]), skel('account').replace('<div class="sk-tabs">', '<div class="sk-tabs" hidden>'), 'data-ac-f');
  }
  let body = '';
  if (view === 'bets') {
    const bets = (list as MyBet[]).filter((b) => (f === 'wins' ? b.win > 0 : f === 'big' ? b.payoutX >= 10 : f === 'buys' ? b.mode !== 'base' && !b.free : f === 'free' ? !!b.free : true));
    const staked = bets.reduce((a, b) => a + b.stake, 0);
    const won = bets.reduce((a, b) => a + b.win, 0);
    const cur = bets[0]?.currency ?? state.currency;
    const groups = betGroups(bets);
    const pg = Math.min(acct.page.bets ?? 0, Math.max(0, Math.ceil(groups.length / AC_PER) - 1));
    acct.page.bets = pg;
    body = `${betKinds()}<div class="rp-stats ac-stats"><div><small>Bets</small><b>${bets.length}</b></div><div><small>Wagered</small><b>${amt(staked, cur)}</b></div><div><small>Won</small><b>${amt(won, cur)}</b></div><div class="pnl"><small>Net</small><b class="${won - staked >= 0 ? 'up' : 'down'}">${won - staked >= 0 ? '+' : '−'}${amt(won - staked, cur)}</b>${pnlSpark([...bets].sort((a, b) => a.at - b.at).map((b) => b.win - b.stake))}</div></div>
    ${
      bets.length
        ? `<div class="rt ac-t"><div class="rt-row rt-h"><span>Game</span><span>Time</span><span class="rt-n">Bet</span><span class="rt-n">Multiplier</span><span class="rt-n">Payout</span><span class="rt-n">Round</span></div>${groups
            .slice(pg * AC_PER, pg * AC_PER + AC_PER)
            .map((grp) => {
              const row = (b: MyBet, cls = '') => {
              const g = byId(b.gameId);
              const src = g?.thumb ?? g?.tile;
              return `<div class="rt-row${cls}" data-play="${esc(b.gameId)}"><span class="rt-who"><i class="ac-th">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}</i><b>${esc(b.game)}</b>${b.free ? `<em class="ac-tag fs">${b.free.campaign === 'welcome' ? 'Welcome spin' : 'Free spin'}</em>` : b.mode !== 'base' ? '<em class="ac-tag">Bonus buy</em>' : ''}${b.demo ? '<em class="ac-tag">Demo</em>' : ''}</span><span>${when(b.at)}</span><span class="rt-n">${b.free ? `<span class="rt-free" title="A free spin worth ${amt(b.free.bet, b.currency)}">Free · ${amt(b.free.bet, b.currency)}</span>` : amt(b.stake, b.currency)}</span><span class="rt-n ${b.payoutX >= 1 ? 'hi' : 'lo'}">${b.payoutX.toFixed(2)}×</span><span class="rt-n ${b.win > 0 ? 'rt-c' : 'lo'}">${b.win > 0 ? '+' : ''}${amt(b.win, b.currency)}</span><span class="rt-n ac-id"><button class="ac-rp" data-ac-replay="${esc(b.id)}" title="Watch this round again and check it">${svg('play')}Replay</button>${b.payoutX >= 2 && !b.demo ? `<button class="ac-sh ac-sh-i" data-share="${esc(b.id)}" title="Share to chat" aria-label="Share to chat">${svg('share')}</button>` : ''}</span></div>`;
              };
              if (grp.length === 1) return row(grp[0]!);
              // a session: one row with its totals, its rounds folded underneath
              const g0 = grp[0]!;
              const key = g0.sessionId ?? g0.id;
              const g = byId(g0.gameId);
              const src = g?.thumb ?? g?.tile;
              const st = grp.reduce((a, b) => a + (b.free ? 0 : b.stake), 0);
              const wn = grp.reduce((a, b) => a + b.win, 0);
              const best = Math.max(...grp.map((b) => b.payoutX));
              const first = grp[grp.length - 1]!.at;
              const open = acctOpen.has(key);
              const t = (x: number) => new Date(x).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
              return `<div class="ac-sess${open ? ' open' : ''}"><div class="rt-row ac-srow" data-ac-sess="${esc(key)}" role="button" aria-expanded="${open}"><span class="rt-who"><i class="ac-th">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}</i><b>${esc(g0.game)}</b><em class="ac-tag ac-n" title="${grp.length} rounds">${grp.length}<span class="ac-n-w"> rounds</span></em>${g0.demo ? '<em class="ac-tag">Demo</em>' : ''}</span><span>${when(first)}${t(first) !== t(g0.at) ? `–${t(g0.at)}` : ''}</span><span class="rt-n">${amt(st, g0.currency)}</span><span class="rt-n ${best >= 1 ? 'hi' : 'lo'}">best ${best.toFixed(2)}×</span><span class="rt-n ${wn > 0 ? 'rt-c' : 'lo'}">${wn > 0 ? '+' : ''}${amt(wn, g0.currency)}</span><span class="rt-n ac-id"><i class="ac-chev">${svg('chev')}</i></span></div>${open ? `<div class="ac-rounds">${grp.slice(0, acctShown.get(key) ?? AC_PER).map((b) => row(b, ' ac-sub')).join('')}${grp.length > (acctShown.get(key) ?? AC_PER) ? `<button class="ac-more" data-ac-more="${esc(key)}">Show ${Math.min(AC_PER, grp.length - (acctShown.get(key) ?? AC_PER))} more <small>${grp.length - (acctShown.get(key) ?? AC_PER)} left</small></button>` : ''}</div>` : ''}</div>`;
            })
            .join('')}</div>${acPager('bets', groups.length, pg, groups.length === 1 ? 'entry' : 'entries')}${(list as MyBet[]).length >= AC_MAX_BETS ? `<p class="ac-cap">Showing your latest ${AC_MAX_BETS.toLocaleString('en-US')} bets.</p>` : ''}`
        : `<div class="rt-empty"><span class="rp-k big">${svg('bets')}</span><b>No bets here yet</b><p>Your rounds show up here as soon as you play.</p></div>`
    }`;
  } else {
    // deposits still on their way lead the list, with how far the network (or bank) has got
    const pend: MyTx[] = payments.filter((d) => d.status === 'pending').map((d) => ({ id: d.id, type: 'deposit', note: d.method === 'card' ? 'Waiting for your bank' : `${d.confirmations}/${d.needed} confirmations`, amount: d.amount, currency: d.currency, status: 'pending', at: d.createdAt }));
    const txs = [...pend, ...(list as MyTx[])].filter((t) => {
      const [, ic] = txLabel(t);
      return f === 'rewards' ? ic === 'gift' || ic === 'calendar' || (ic === 'trophy' && t.amount > 0) : f === 'packs' ? ic === 'buy' : f === 'wallet' ? t.type === 'deposit' : f === 'withdraw' ? t.type === 'withdraw' : true;
    });
    const tpg = Math.min(acct.page.txs ?? 0, Math.max(0, Math.ceil(txs.length / AC_PER) - 1));
    acct.page.txs = tpg;
    body = txs.length
      ? `<div class="rt ac-t ac-tx"><div class="rt-row rt-h"><span>Type</span><span>Date</span><span>Status</span><span class="rt-n">Amount</span><span class="rt-n">Balance after</span></div>${txs
          .slice(tpg * AC_PER, tpg * AC_PER + AC_PER)
          .map((t) => {
            const [label, ic] = txLabel(t);
            return `<div class="rt-row"><span class="rt-who"><i class="rt-av ac-ic">${svg(ic)}</i><b>${esc(label)}</b></span><span>${when(t.at)}</span><span><em class="ac-st ${t.status}">${t.status === 'ok' ? 'Complete' : t.type === 'deposit' && t.status === 'pending' ? `Pending · ${esc(t.note)}` : 'Pending'}</em></span><span class="rt-n ${t.amount >= 0 ? 'rt-c' : ''}">${t.amount >= 0 ? '+' : '−'}${amt(t.amount, t.currency)}</span><span class="rt-n lo">${t.balanceAfter != null ? amt(t.balanceAfter, t.currency) : '—'}</span></div>`;
          })
          .join('')}</div>${acPager('txs', txs.length, tpg, txs.length === 1 ? 'transaction' : 'transactions')}`
      : `<div class="rt-empty"><span class="rp-k big">${svg('txs')}</span><b>Nothing here yet</b><p>Deposits, rewards and Booster Pack purchases appear here.</p></div>`;
  }
  return acctShell(view === 'bets' ? 'My Bets' : 'Transactions', view === 'bets' ? 'bets' : 'txs', tabs.map(([id, l]) => [`${view}:${id}`, l, id === f]), body, 'data-ac-f');
}

/** the account pages' frame (Stake's): title with its icon and a close, a sub-menu on the left, the content in a card */
/** friends invited by email from the Refer page (kept on the account, emailed by the server) until they join */
const invites = (): { email: string; at: number; openedAt?: number }[] => refs?.invites ?? [];
let friendRows = '';
let friendCount = 0;
function friendsTable() {
  const pend = invites();
  const pendRows = pend.map((x) => `<div class="rt-row rt-pend"><span class="rt-f"><i class="rt-av">${esc(x.email[0]!.toUpperCase())}</i>${esc(x.email)}</span><span>Invited ${new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span><em class="rt-tag">${(x as { openedAt?: number }).openedAt ? 'Opened' : 'Pending'}</em></span><span class="rt-n">—</span><span class="rt-n">—</span></div>`).join('');
  if (!friendCount && !pend.length) return `<div class="rt-empty"><span class="rp-k big">${svg('refer')}</span><b>No friends yet</b><p>Share your link and they’ll appear here as soon as they join.</p></div>`;
  return `<div class="rt"><div class="rt-row rt-h"><span>Friend</span><span>Joined</span><span>Last active</span><span class="rt-n">Wagered</span><span class="rt-n"><span class="af-long">Your commission</span><span class="af-short">Earned</span></span></div>${pendRows}${friendRows}</div>`;
}
function acctShell(title: string, icon: string, menu: [string, string, boolean][], body: string, attr: string, navEnd = '') {
  // on phones My Bets leads with Casino / Sports / Other, then the status tabs (with Filter at their end) on one line
  const lead = icon === 'bets' ? `<div class="acs-lead">${betKinds()}</div>` : '';
  return `<section class="acs">
    <header class="acs-h"><h1>${svg(icon)}${esc(title)}</h1><button class="acs-x" data-acs-close aria-label="Close">${svg('close')}</button></header>
    <div class="acs-b">
      ${lead}<nav class="acs-nav${navEnd ? ' has-end' : ''}" aria-label="${esc(title)}">${menu.map(([k, l, on]) => `<button class="${on ? 'on' : ''}" ${attr}="${esc(k)}">${esc(l)}</button>`).join('')}${navEnd ? `<span class="acs-nend">${navEnd}</span>` : ''}</nav>
      <div class="acs-main">${body}</div>
    </div>
  </section>`;
}

/** Refer-A-Friend: a page like the VIP Club. Your link and how to share it, what you have earned, your friends, how it works */
type Referrals = { code: string; rate: number; invites?: { email: string; at: number; openedAt?: number }[]; friends: { id: string; name: string; joinedAt: number; lastSeenAt: number; wageredUsd: number; commissionUsd: number }[]; commissionUsd: number; paidUsd: number; availableUsd: number; available: number };
let refs: Referrals | null = null;
const refLink = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?r=${refs?.code ?? ''}`;
const usd2 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const usd0 = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `$${(n / 1e3).toFixed(1)}K` : usd2(n));
const ago = (t: number) => {
  const d = Math.max(0, Date.now() - t);
  if (d < 3_600_000) return `${Math.max(1, Math.round(d / 60_000))}m ago`;
  if (d < 86_400_000) return `${Math.round(d / 3_600_000)}h ago`;
  return `${Math.round(d / 86_400_000)}d ago`;
};
async function loadRefs() {
  try {
    refs = await state.api.call<Referrals>('lobby', 'referrals', { playerId: state.player, currency: state.currency });
  } catch {
    /* keep the last */
  }
}
function referPage() {
  if (!refs) {
    void loadRefs().then(() => state.view === 'refer' && renderContent());
    return `<section class="vp">${skel('refer')}</section>`;
  }
  const r = refs;
  const link = refLink();
  const text = encodeURIComponent(`Join me on ${state.studio}: ${link}`);
  const share: [string, string, string][] = [
    ['X', `https://x.com/intent/post?text=${text}`, '<path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/>'],
    ['Telegram', `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(`Join me on ${state.studio}`)}`, '<path fill="currentColor" d="M21.4 4.3 18.3 19c-.2 1-.8 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.25.25-.46.46-.95.46l.34-4.8 8.7-7.9c.38-.34-.08-.53-.59-.19L6.4 12.9 1.8 11.4c-1-.31-1-1 .2-1.5L20 3c.84-.3 1.6.2 1.4 1.3Z"/>'],
    ['WhatsApp', `https://wa.me/?text=${text}`, '<path fill="currentColor" d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.2 21.8l5.1-1.3A9.7 9.7 0 1 0 12 2.2Zm5.7 13.7c-.24.67-1.4 1.3-1.9 1.35-.5.06-.97.24-3.27-.68-2.77-1.1-4.5-3.94-4.64-4.12-.13-.18-1.1-1.47-1.1-2.8 0-1.33.7-1.99.95-2.26.25-.27.54-.34.72-.34h.52c.17 0 .4-.06.62.47.24.56.8 1.9.86 2.04.07.13.11.3.02.48-.09.18-.13.29-.27.45-.13.16-.28.35-.4.47-.13.13-.27.28-.12.55.16.27.7 1.15 1.5 1.86 1.03.92 1.9 1.2 2.17 1.34.27.13.42.11.58-.07.16-.18.67-.78.85-1.05.18-.27.36-.22.6-.13.25.09 1.57.74 1.84.88.27.13.45.2.52.31.07.11.07.65-.17 1.32Z"/>'],
  ];
  const steps: [string, string, string][] = [
    ['refer', 'Share your link', 'Send it to friends, post it in your group chat, or invite by email.'],
    ['user', 'They join and play', 'Anyone who signs up through your link is linked to you for good.'],
    ['holdwin', 'You earn on every bet', `${(r.rate * 100).toFixed(1)}% of everything they wager comes back to you as commission.`],
    ['gift', 'Claim when you like', 'Your commission builds up in Rewards. Claim it any time; there is no minimum.'],
  ];
  const faq: [string, string][] = [
    ['How much do I earn?', `You get 10% of our edge on every bet your friends place, which works out at ${(r.rate * 100).toFixed(1)}% of what they wager. Wins and losses don’t change it.`],
    ['How long do I earn for?', 'For as long as they play. A friend who joins through your link stays linked to you.'],
    ['Where do I claim my commission?', 'Here, or in Rewards alongside your rakeback and bonuses. It goes straight into your balance.'],
    ['What is my referral code for?', 'It does the same job as your link. A friend who signs up without the link can type the code on the Register screen, and they’re linked to you.'],
    ['Can I refer myself?', 'No. Commission is only paid on other players, and accounts found referring themselves lose it.'],
  ];
  const rows = r.friends
    .map(
      (f) => `<div class="rt-row"><span class="rt-who"><i class="rt-av" style="--h:${[...f.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)}">${svg('user')}</i><b>${esc(f.name)}</b></span><span>${new Date(f.joinedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span>${ago(f.lastSeenAt)}</span><span class="rt-n">${usd0(f.wageredUsd)}</span><span class="rt-n rt-c">${usd2(f.commissionUsd)}</span></div>`,
    )
    .join('');
  const wagered = r.friends.reduce((a, f) => a + f.wageredUsd, 0);
  return `<section class="vp rp">
    <div class="rp-banner">
      <div class="rp-intro">
        <span class="vp-kicker"><i class="rp-k">${svg('refer')}</i>Refer-A-Friend</span>
        <h1>Bring your friends.<br>Earn on every bet.</h1>
        <p>Share your link. For as long as your friends play, ${(r.rate * 100).toFixed(1)}% of everything they wager comes back to you.</p>
      </div>
      <div class="rp-share foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
        <div class="rps-in">
          <small>Your referral link</small>
          <div class="rp-link"><span>${esc(link.replace(/^https?:\/\//, ''))}</span><button class="rp-copy" data-rp-copy>Copy</button></div>
          <div class="rp-meta"><span class="rp-code" title="Friends who sign up without your link can type this code on the Register screen">Or share your code <b>${esc(r.code)}</b><button type="button" class="rp-cc" data-rp-code aria-label="Copy code">${svg('copy')}</button></span><div class="rp-soc">${share.map(([n, u, ic]) => `<a class="rp-sb" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Share on ${n}" title="${n}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg></a>`).join('')}<button class="rp-sb" data-rp-native aria-label="More ways to share" title="Share">${svg('ext')}</button></div></div>
          <form class="rp-mail" data-rp-mail novalidate><input type="email" placeholder="Friend’s email" aria-label="Friend’s email" autocomplete="off"><button>Send invite</button></form><p class="rp-err" data-rp-err role="alert" hidden></p>
        </div>
      </div>
    </div>

    <div class="rp-stats">
      <div><small>Friends referred</small><b>${r.friends.length}</b></div>
      <div><small>Their wagers</small><b>${usd0(wagered)}</b></div>
      <div><small>Commission earned</small><b>${usd2(r.commissionUsd)}</b></div>
      <div class="rp-avail"><small>Ready to claim</small><b>${usd2(r.availableUsd)}</b><button class="vm-claim" data-rp-claim ${r.availableUsd > 0 && state.mode !== 'fun' ? '' : 'disabled'}>${r.availableUsd > 0 ? 'Claim' : 'Nothing yet'}</button></div>
    </div>

    <h2 class="vp-h2">Your friends</h2>
    <div data-rp-friends>${(friendRows = rows, friendCount = r.friends.length, friendsTable())}</div>

    <h2 class="vp-h2">How it works</h2>
    <div class="rp-steps">${steps.map(([ic, t, d], i) => `<div class="vbn"><span class="vbn-ic">${svg(ic)}</span><em class="rp-step">${i + 1}</em><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>

    <h2 class="vp-h2">Questions</h2>
    <div class="vp-fq">${faq.map(([q, a], i) => `<div class="fq${i === 0 ? ' open' : ''}"><button class="fq-q" data-faq aria-expanded="${i === 0}">${esc(q)}<i class="fq-x" aria-hidden="true"></i></button><div class="fq-a"><div><p>${esc(a)}</p></div></div></div>`).join('')}</div>
  </section>`;
}
function bindRefer(root: HTMLElement) {
  root.querySelector('[data-rp-copy]')?.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(refLink());
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Copy failed';
    }
    setTimeout(() => (b.textContent = 'Copy'), 1600);
  });
  root.querySelector('[data-rp-code]')?.addEventListener('click', async () => {
    await navigator.clipboard?.writeText(refs?.code ?? '').catch(() => undefined);
    toast('Friends can type it on the Register screen if they don’t use your link.', 'ok', { title: 'Code copied' });
  });
  root.querySelector('[data-rp-native]')?.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: state.studio, text: `Join me on ${state.studio}`, url: refLink() });
      } catch {
        /* closed */
      }
    } else {
      await navigator.clipboard?.writeText(refLink()).catch(() => undefined);
      toast('Share it anywhere.', 'ok', { title: 'Link copied' });
    }
  });
  root.querySelector<HTMLFormElement>('[data-rp-mail]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const inp = form.querySelector('input')!;
    const err = form.parentElement?.querySelector<HTMLElement>('[data-rp-err]');
    const fail = (msg: string) => {
      if (err) (err.textContent = msg), (err.hidden = false);
      inp.setAttribute('aria-invalid', 'true');
      inp.focus();
    };
    if (err) err.hidden = true;
    inp.removeAttribute('aria-invalid');
    const email = inp.value.trim().toLowerCase();
    if (!email) return fail('Enter your friend’s email.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('That doesn’t look like an email address.');
    if (invites().some((x) => x.email === email)) return fail(`You’ve already invited ${email}.`);
    try {
      const r = await state.api.call<{ invites: { email: string; at: number }[] }>('lobby', 'referralInvite', { playerId: state.player, currency: state.currency, email });
      if (refs) refs.invites = r.invites;
    } catch (er) {
      return fail(er instanceof Error ? er.message.replace(/^[A-Z_]+:\s*/, '') : 'The invite didn’t send. Try again.');
    }
    inp.value = '';
    // the card confirms in place: a tick, who it went to, and the pending row appears below
    const card = form.closest<HTMLElement>('.rp-share');
    card?.classList.add('sent');
    const note = document.createElement('div');
    note.className = 'rp-sent';
    note.innerHTML = `<span class="rp-sent-ic">${svg('check')}</span><div><b>Invite sent</b><small>We’ve emailed ${esc(email)} your link. They’ll show as pending below until they join.</small></div>`;
    form.after(note);
    setTimeout(() => {
      note.classList.add('out');
      setTimeout(() => { note.remove(); card?.classList.remove('sent'); }, 300);
    }, 4200);
    const tbl = document.querySelector<HTMLElement>('[data-rp-friends]');
    if (tbl) tbl.innerHTML = friendsTable();
  });
  root.querySelector('[data-rp-claim]')?.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    b.disabled = true;
    const pend = toast('Claiming your commission…', 'pending');
    try {
      const r = await state.api.call<{ amount: number; balance: number }>('lobby', 'claim', { playerId: state.player, currency: state.currency, rewardId: 'commission' });
      pend.close();
      rollBalance(r.balance);
      confetti(b);
      toast(`$${money(r.amount, state.currency).replace(` ${state.currency}`, '')} added to your balance.`, 'ok', { title: 'Commission claimed' });
      await loadRefs();
      rewardsCache = [];
      if (state.view === 'refer') renderContent();
    } catch (err) {
      pend.close();
      toast(errMsg(err), 'err');
      b.disabled = false;
    }
  });
}

/** Live Support: help topics first, then a chat with the team */
function liveSupport() {
  const topics: [string, string, string][] = [
    ['trophy', 'How the VIP Club works', 'data-view="vip"'],
    ['gift', 'Rewards and rakeback', 'data-rewards'],
    ['buy', 'Booster Packs', 'data-view="packs"'],
    ['shield', 'Provably fair games', 'data-fair'],
  ];
  const { panel, close } = modal(
    `<div class="sp">
      <div class="sp-top"><span class="sp-ic">${svg('support')}</span><div><b>${esc(state.studio)} Support</b><small><i class="sp-on"></i>We usually reply in a few minutes</small></div></div>
      <div class="sp-body" data-sp-body>
        <h2>Hi there. How can we help?</h2>
        <div class="sp-topics">${topics.map(([ic, t, a]) => `<button class="sp-topic" ${a} data-sp-close>${svg(ic)}<span>${esc(t)}</span>${svg('chev', 'ic sp-chev')}</button>`).join('')}</div>
        ${signedIn() ? `<div class="sp-id"><span>Your player ID</span><code data-no-tr>${esc(state.player)}</code><button type="button" class="sp-id-copy" data-copy-id="${esc(state.player)}">${svg('copy')}Copy</button></div>` : ''}
      </div>
      <form class="sp-send" data-sp-form><input data-sp-in placeholder="Write a message…" autocomplete="off" aria-label="Message"><button aria-label="Send">${svg('chev')}</button></form>
    </div>`,
    { sheet: true },
  );
  panel.classList.add('sp-panel');
  panel.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-sp-close]')) close();
  });
  const body = panel.querySelector<HTMLElement>('[data-sp-body]')!;
  const say = (who: 'me' | 'them', text: string) => {
    if (!body.classList.contains('chat')) {
      body.classList.add('chat');
      body.innerHTML = `<div class="sp-day">Today</div>`;
    }
    const m = document.createElement('div');
    m.className = `sp-msg ${who}`;
    m.textContent = text;
    body.appendChild(m);
    body.scrollTop = body.scrollHeight;
  };
  panel.querySelector('[data-sp-form]')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = panel.querySelector<HTMLInputElement>('[data-sp-in]')!;
    const text = inp.value.trim();
    if (!text) return;
    const first = !body.classList.contains('chat');
    say('me', text);
    inp.value = '';
    if (first) setTimeout(() => say('them', 'Thanks for your message. Someone from the team will reply here shortly. You can keep playing; we will let you know.'), 700);
  });
}

/** the last game played, as the first row of My Casino */
function lastRow() {
  const g = state.recent.map(byId).find((x): x is LobbyGame => !!x && x.status === 'live');
  if (!g) return '';
  const src = g.thumb ?? g.tile;
  const pic = src ? `<img src="${esc(src)}" alt="" decoding="async">` : `<b>${esc(g.name.slice(0, 1))}</b>`;
  return `<button class="sn-row sn-lastrow" data-play="${esc(g.id)}" data-tip="${esc(g.name)}" aria-label="Play ${esc(g.name)} again"><span class="sn-thumb">${pic}</span><span class="sn-t">${esc(g.name)}<small>Last played</small></span><span class="sn-lplay">${svg('play')}</span></button>`;
}
function renderLast() {
  if ($('[data-nav-panel]')) renderNav();
}

/** hover labels for the collapsed rail (one floating tip, never clipped by the pills) */
function navTips() {
  const tip = document.createElement('div');
  tip.className = 'sn-tip';
  document.body.appendChild(tip);
  // touch screens: no hover listener at all. iOS treats a page that changes on mouseover as "hover first, click second", which is the two-tap bug
  if (!matchMedia('(hover: hover)').matches) return;
  document.addEventListener('mouseover', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.side [data-tip]');
    const show = !!el && (state.rail || !!el.closest('.sn-top')) && matchMedia('(min-width: 1001px)').matches;
    tip.classList.toggle('on', show);
    if (!show || !el) return;
    tip.textContent = el.dataset.tip ?? '';
    const r = el.getBoundingClientRect();
    const below = !state.rail && !!el.closest('.sn-top');
    tip.classList.toggle('below', below);
    tip.style.left = `${below ? r.left + r.width / 2 : r.right + 10}px`;
    tip.style.top = `${below ? r.bottom + 8 : r.top + r.height / 2}px`;
  });
}

function setRail(on: boolean) {
  state.rail = on;
  store.set('rail', on ? '1' : '0');
  renderNav();
  setTimeout(updateArrows, 220);
}

/** Top of the lobby: every live game as a banner, labelled Game of the Week / Hot / Popular. */
const SPOT = {
  new: { label: 'New', icon: 'new', rank: -1 },
  'game-of-the-week': { label: 'Game of the Week', icon: 'trophy', rank: 0 },
  hot: { label: 'Hot', icon: 'fire', rank: 1 },
  popular: { label: 'Popular', icon: 'heart', rank: 2 },
} as const;
let bannerTimer = 0;
/** the top of Home, signed out: a join banner on the game of the week's art (like Promotions' hero): who we are,
 *  Register, or continue with Google / Apple / a wallet. Signed in it's gone: the dashboard takes its place. */
function renderHero() {
  const box = $('[data-hero]');
  // set in the back office (Content → Home hero); unset, the launch hero
  const h = content.hero ?? DEFAULT_HERO;
  const img = h.image ? (/^https:\/\//.test(h.image) ? h.image : h.image.replace(/^\//, '')) : '';
  const art = img || (byId('thunder-wheel')?.promo ?? state.games.find((g) => g.status === 'live' && g.promo)?.promo ?? '');
  box.innerHTML = `<div class="hj">
      ${art ? `<img class="hj-art" src="${esc(art)}" alt="" fetchpriority="high">` : ''}<i class="hj-fade" aria-hidden="true"></i>${art ? '<div class="hj-sky" data-hero-storm aria-hidden="true"></div>' : ''}
      <div class="hj-c">
        <span class="hj-k"><img class="hj-logo" src="brand/raw-casino-rc.png" alt="${esc(state.studio)}" width="256" height="256">${h.kicker && h.kicker.trim().toLowerCase() !== state.studio.toLowerCase() ? `<em>${esc(h.kicker)}</em>` : ''}</span>
        <h1>${h.title.split('\n').map(esc).join('<br>')}</h1>
        ${h.text ? `<p>${esc(h.text).replace('{race}', raceShort())}</p>` : ''}
        <div class="hj-acts"><button class="lp-btn go big" data-signin="up">${esc(h.cta || 'Register')}</button>
          <span class="lp-or">Or continue with <em class="soon-tag">Soon</em></span>
          <div class="lp-soc soon" title="Google, Apple and wallet sign-in are coming soon">${([['google', 'Google'], ['apple', 'Apple'], ['wallet', 'Wallet']] as const).map(([k, n]) => `<button type="button" disabled aria-label="${n} sign-in, coming soon">${svg(k)}</button>`).join('')}</div></div>
      </div>
    </div>`;
  syncHero();
  // a storm over the art now and then, in Power Monger's colours
  const hj = box.querySelector<HTMLElement>('[data-hero-storm]');
  if (hj) stormOn(hj, HERO_STORM);
}
function syncHero() {
  const box = $('[data-hero]');
  box.hidden = !(state.view === 'start' && !state.q.trim() && !signedIn());
}

/** banners follow the page: Home has its own list, Casino (and every other page) the Casino list; null lists are automatic */
let bannerKey = '';
function syncBanners() {
  const k = state.view === 'start' ? 'home' : isSports(state.view) ? 'sports' : 'casino';
  if (k !== bannerKey) renderPromos();
}
/** a banner from the back office: a game (its promo art) or one of our own (art, words and where it leads) */
function bannerCard(b: Banner) {
  const badge = (k: string | undefined) => (k && k in SPOT ? `<span class="gbn-badge k-${k}">${svg(SPOT[k as keyof typeof SPOT].icon)}${SPOT[k as keyof typeof SPOT].label}</span>` : k === 'new' ? `<span class="gbn-badge k-new">${svg('new')}New Release</span>` : '');
  if (b.kind === 'game') {
    const g = state.games.find((x) => x.id === b.gameId && x.status === 'live');
    if (!g) return '';
    return `<article class="gbn-card" data-game="${esc(g.id)}" tabindex="0" aria-label="${esc(g.name)}">
      <img class="gbn-art" src="${esc(g.promo ?? g.tile ?? g.thumb ?? '')}" alt="" decoding="async">
      <div class="gbn-copy">${badge(b.badge)}<h3>${esc(g.name)}</h3><p>${esc(g.studio)}</p><p class="gbn-win">Win up to <b>${mult(g.maxWinX)}</b></p><span class="gbn-cta">Play now</span></div></article>`;
  }
  // a few "views" open a drawer or popup instead of a page
  const OPEN: Record<string, () => string> = {
    'view:welcome': () => (signedIn() ? 'data-wallet' : 'data-signin="up"'),
    'view:rewards': () => 'data-rewards',
    'view:missions': () => 'data-missions',
    'view:vip-match': () => 'data-vip-match',
    'view:wallet': () => 'data-wallet',
    'view:betstacks': () => 'data-sb-stack',
  };
  // signed out, banners that need an account (Rewards, Missions) ask you to register instead
  const needsAccount = !signedIn() && (b.link === 'view:rewards' || b.link === 'view:missions');
  if (needsAccount) return bannerCard({ ...b, cta: 'Register', link: 'view:register' });
  OPEN['view:register'] = () => 'data-signin="up"';
  const to = OPEN[b.link] ? OPEN[b.link]!() : b.link.startsWith('game:') ? `data-play="${esc(b.link.slice(5))}"` : b.link.startsWith('view:') ? `data-view="${esc(b.link.slice(5))}"` : '';
  const inner = `<img class="gbn-art" src="${esc(b.image)}" alt="" decoding="async"><div class="gbn-copy">${badge(b.badge)}<h3>${esc(b.title)}</h3>${b.sub ? `<p>${esc(b.sub)}</p>` : ''}<span class="gbn-cta">${esc(b.cta)}</span></div>`;
  return to ? `<article class="gbn-card gbn-own" ${to} tabindex="0" aria-label="${esc(b.title)}">${inner}</article>` : `<a class="gbn-card gbn-own" href="${esc(b.link)}" target="_blank" rel="noopener" aria-label="${esc(b.title)}">${inner}</a>`;
}
/** VIP Match: bring your level from another casino. Built like the free-spins popup: foil art header, one line, three
 *  short steps, your player ID, one action. Support checks the screenshot and matches the level. */
function vipMatch() {
  const signed = signedIn();
  const { panel, close } = modal(`<div class="ob-spins vmx">
      <div class="ob-spins-art ob-foil vmx-art"><img src="art/banners/vip-match.jpg" alt=""><i class="ob-art-fade" aria-hidden="true"></i>${FOIL}
        <div class="ob-art-c"><span class="ob-sticker">VIP Match</span><b class="vmx-big">Bring your<br>level with you</b></div></div>
      <div class="ob">
        <p class="ob-sub">VIP at another casino? We'll match your level here, rakeback and perks included.</p>
        <ol class="vmx-steps">
          <li><i>1</i><span><b>Screenshot your VIP page</b>Your username and level showing</span></li>
          <li><i>2</i><span><b>Send it to support</b>With your player ID</span></li>
          <li><i>3</i><span><b>We match your level</b>Usually within 24 hours</span></li>
        </ol>
        ${signed ? `<button type="button" class="st-id vmx-id" data-copy-pid title="Copy player ID"><span>Player ID</span><code data-no-tr>${esc(state.player)}</code>${svg('copy')}</button>` : ''}
        ${signed ? '<button class="ob-go" data-support>Send to support</button><button class="ob-ghost" data-vmx-vip>See the VIP Club</button>' : '<button class="ob-go" data-signin="up">Sign up to get matched</button><button class="ob-ghost" data-signin="in">I have an account</button>'}
      </div></div>`, { sheet: true });
  panel.classList.add('ob-panel', 'ob-panel-spins', 'vmx-panel');
  foilLight(panel.querySelector<HTMLElement>('.ob-foil'));
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-vmx-vip]')) {
      close();
      state.view = 'vip';
      renderContent();
      scrollTo(0, 0);
    } else if (t.closest('[data-support], [data-signin]')) close();
  });
}
/** Home's banners until the back office sets its own: the welcome offer, VIP Match, Rewards, Daily Missions and the
 *  game of the week (art in art/banners/) */
const HOME_BANNERS: Banner[] = [
  { id: 'welcome', on: true, kind: 'custom', title: '50 free spins', sub: 'On your first $20 deposit', image: 'art/banners/welcome.jpg', cta: 'Get the bonus', link: 'view:welcome' },
  { id: 'raffle', on: true, kind: 'custom', title: 'Weekly Raffle', sub: 'A free ticket every week, drawn live', image: 'art/banners/raffle.jpg?v=4', cta: 'Get my ticket', link: 'view:raffle' },
  { id: 'vip-match', on: true, kind: 'custom', title: 'VIP Match', sub: 'VIP elsewhere? We match it', image: 'art/banners/vip-match.jpg?v=2', cta: 'Match my level', link: 'view:vip-match' },
  { id: 'rewards', on: true, kind: 'custom', title: 'Rakeback on every bet', sub: 'Claim it any time', image: 'art/banners/rewards.jpg?v=3', cta: 'Open Rewards', link: 'view:rewards' },
  { id: 'missions', on: true, kind: 'custom', title: 'Daily Missions', sub: 'A new one every day', image: 'art/banners/missions.jpg?v=2', cta: 'Today\u2019s mission', link: 'view:missions' },
  { id: 'packs', on: true, kind: 'custom', title: 'Booster Packs', sub: 'Free spins, free bets and scratch cards inside, from $5', image: 'art/banners/packs.jpg', cta: 'Open a pack', link: 'view:packs' },
  { id: 'gotw', on: true, kind: 'game', gameId: 'thunder-wheel', badge: 'game-of-the-week' },
];
/** the welcome banner says what the offer is today (count, free spins or free bets, the deposit) and shows its game */
function welcomeBanner(b: Banner): Banner {
  if (b.kind !== 'custom' || b.id !== 'welcome') return b;
  // already deposited: the first-deposit offer makes no sense. Show the next deposit's offer if one is running,
  // otherwise no banner at all
  if (signedIn() && welcome.deposited) {
    const nx = welcome.next;
    if (!nx) return { ...b, on: false };
    const g = nx.gameId ? byId(nx.gameId) : undefined;
    return { ...b, title: nx.title, sub: nx.sub, image: g?.promo ?? b.image, cta: 'Deposit' };
  }
  const g = byId(welcome.gameId);
  return { ...b, title: `${welcome.count} ${wWord(welcome)}`, sub: `On ${g?.name ?? welcome.gameName} with your first $${welcome.minUsd} deposit`, image: g?.promo ?? b.image };
}
/** the Bet Stacks banner, first on Home and on Sports (whatever banners the back office has set): it opens the stack */
const betStacksBanner = () => `<article class="gbn-card gbn-own gbn-bs" data-sb-stack tabindex="0" aria-label="Bet Stacks">
    <span class="gbn-bsw" data-bst>${bsWall()}</span><i class="gbn-bsv" aria-hidden="true"></i>
    <div class="gbn-copy"><span class="gbn-badge k-new">${svg('new')}New</span><h3 class="gbn-bsh">${betStacksIcon('gbn-bsl', true)}Bet Stacks</h3><p>Picks made for you, boosted for 12 seconds</p><span class="gbn-cta">Open Bet Stacks</span></div></article>`;
/** the Bet Stacks banner's picture: the maintenance page's drifting wall, team badges (real logos once the board is in)
 *  in some columns and the casino games a stack offers free bets on in the others */
function bsWall() {
  const badges = themeBadges();
  const tiles = ['coinflip', 'roulette', 'blackjack', 'dice', 'plinko', 'crash'].map((id) => byId(id)).filter((g) => !!g).map((g) => `<img src="${esc(g!.tile ?? g!.thumb ?? '')}" alt="" draggable="false">`);
  const col = (k: number) => {
    const list = Array.from({ length: 6 }, (_, i) => ((i + k) % 3 === 2 ? tiles[(k + i) % Math.max(1, tiles.length)] : badges[(k * 4 + i) % Math.max(1, badges.length)]) ?? '');
    return `<span class="mt-col ${k % 2 ? 'tl' : 'bd'}" style="--d:${36 + k * 5}s;--o:${k % 2 ? '-50%' : '0%'}">${list.join('')}${list.join('')}</span>`;
  };
  return `<span class="lp-th-wall bsw" aria-hidden="true">${Array.from({ length: 7 }, (_, k) => col(k)).join('')}</span>`;
}
/** Sports Home's banners: our Originals only (no slots, no tournaments). Each opens in the mini player on desktop, so a
 *  player can keep betting on sports while they play */
function sportsBanners() {
  const list = state.games.filter((g) => g.status === 'live' && g.promo && kindOf(g) === 'originals' && !g.tags.includes('slots') && !g.tags.includes('slot')).sort((a, b) => Date.parse(b.releasedAt) - Date.parse(a.releasedAt));
  return list
    .map((g) => `<article class="gbn-card gbn-sb" data-mini="${esc(g.id)}" tabindex="0" aria-label="Play ${esc(g.name)} in the mini player">
      <img class="gbn-art" src="${esc(g.promo!)}" alt="" decoding="async">
      <div class="gbn-copy">${isNew(g) ? `<span class="gbn-badge k-new">${svg('new')}New Release</span>` : ''}<h3>${esc(g.name)}</h3><p>${esc(g.studio)}</p><p class="gbn-win">Win up to <b>${mult(g.maxWinX)}</b></p><span class="gbn-cta">Play now</span></div>
      <span class="gbn-pop" aria-hidden="true">${svg('popout')}</span></article>`)
    .join('');
}
function renderPromos() {
  bannerKey = state.view === 'start' ? 'home' : isSports(state.view) ? 'sports' : 'casino';
  if (bannerKey === 'sports') {
    $('[data-promos]').hidden = false;
    return paintBanners(betStacksBanner() + sportsBanners());
  }
  const set = (bannerKey === 'home' ? (content.homeBanners ?? HOME_BANNERS) : content.casinoBanners)?.map((b) => welcomeBanner(b.kind === 'game' && b.badge === 'game-of-the-week' ? { ...b, gameId: gotwId() } : b));
  if (set) {
    $('[data-promos]').hidden = !set.some((b) => b.on) && !boostsNow().length;
    return paintBanners(boostBanners() + (bannerKey === 'home' && sbOpen() ? betStacksBanner() : '') + set.filter((b) => b.on).map(bannerCard).join(''));
  }
  $('[data-promos]').hidden = false;
  // the automatic banners: games, never scratch cards (they have their own row)
  const live = state.games.filter((g) => g.status === 'live' && g.promo && kindOf(g) !== 'scratch');
  // an unknown spotlight value is ignored, never fatal
  const spot = (g: LobbyGame) => { const k = spotOf(g); return k && k in SPOT ? SPOT[k as keyof typeof SPOT] : undefined; };
  const rank = (g: LobbyGame) => spot(g)?.rank ?? 3;
  // scratch cards always go last in the hero row
  const scr = (g: LobbyGame) => (kindOf(g) === 'scratch' ? 1 : 0);
  const list = [...live].sort((a, b) => scr(a) - scr(b) || rank(a) - rank(b) || Date.parse(b.releasedAt) - Date.parse(a.releasedAt));
  const card = (g: LobbyGame) => {
    const sp = spot(g) ?? (isNew(g) ? { label: 'New Release', icon: 'new' } : null);
    const kind = spot(g) ? spotOf(g) : 'new';
    return `<article class="gbn-card" data-game="${esc(g.id)}" tabindex="0" aria-label="${esc(g.name)}">
      <img class="gbn-art" src="${esc(g.promo!)}" alt="" decoding="async">
      <div class="gbn-copy">
        ${sp ? `<span class="gbn-badge k-${kind}">${svg(sp.icon)}${sp.label}</span>` : ''}
        <h3>${esc(g.name)}</h3>
        <p>${esc(g.studio)}</p><p class="gbn-win">Win up to <b>${mult(g.maxWinX)}</b></p>
        <span class="gbn-cta">Play now</span>
      </div></article>`;
  };
  // the tournament open to join right now leads the Casino banners: its real name, game art and prize pool, from the
  // schedule (nothing made up; no banner when none is open)
  const open = (tours() ?? []).filter((t) => t.regOpen && t.state !== 'finished').sort((a, b) => Number(b.state === 'live') - Number(a.state === 'live') || b.poolUsd - a.poolUsd)[0];
  const art = open ? byId(open.art)?.promo : undefined;
  const pool = open ? `$${Math.max(open.poolUsd, open.guaranteeUsd).toLocaleString('en-US')}` : '';
  const tour = open && art ? bannerCard({ id: 'tour-now', on: true, kind: 'custom', title: open.name, sub: `${pool} prize pool · ${open.kind === 'freeroll' ? 'free to enter' : `$${open.entryUsd} to enter`}${open.state === 'live' ? ' · playing now' : ''}`, image: art, cta: open.kind === 'freeroll' ? 'Join for free' : 'Join the tournament', link: 'view:tournaments', badge: open.state === 'live' ? 'hot' : undefined }) : '';
  if (!tours()?.length) void loadTours().then(() => tours()?.length && renderPromos()).catch(() => undefined);
  paintBanners(boostBanners() + tour + list.map(card).join(''));
}
// the theme cards' foil follows the pointer, like the banners'
document.addEventListener('pointermove', (e) => {
  const el = (e.target as HTMLElement).closest?.<HTMLElement>('.lp-th');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
}, { passive: true });
function paintBanners(cards: string) {
  $('[data-promos]').innerHTML = `<div class="gbn-track" data-gbn-track>${cards}</div>
    <button class="gbn-arrow prev" data-gbn="-1" aria-label="Previous">${svg('chevl')}</button>
    <button class="gbn-arrow next" data-gbn="1" aria-label="Next">${svg('chev')}</button>`;
  const track = $('[data-gbn-track]');
  zapAll(track);
  // every banner gets the promo hero's foil: a holographic sheen that follows the pointer, and a slow light sweep
  track.querySelectorAll<HTMLElement>('.gbn-card').forEach((c) => {
    c.insertAdjacentHTML('beforeend', '<i class="gbn-holo" aria-hidden="true"></i><i class="gbn-glare" aria-hidden="true"></i>');
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      c.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    });
  });
  const arrows = () => {
    const end = track.scrollWidth - track.clientWidth - 4;
    $('.gbn-arrow.prev').toggleAttribute('hidden', track.scrollLeft <= 4);
    $('.gbn-arrow.next').toggleAttribute('hidden', track.scrollLeft >= end);
  };
  track.addEventListener('scroll', arrows, { passive: true });
  arrows();
  // gentle auto-advance, paused while the pointer is over the banners, for a while after a swipe, and while the banners
  // are off screen (so it never moves something you're not looking at)
  let hover = false;
  let touchedAt = 0;
  let seen = true;
  const box = $('[data-promos]');
  box.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && (hover = true));
  box.addEventListener('pointerleave', () => (hover = false));
  track.addEventListener('touchstart', () => (touchedAt = Date.now()), { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => (seen = !!en?.isIntersecting), { threshold: 0.6 }).observe(track);
  clearInterval(bannerTimer);
  bannerTimer = window.setInterval(() => {
    if (!track.isConnected) return clearInterval(bannerTimer);
    if (hover || !seen || document.hidden || Date.now() - touchedAt < 10_000 || track.scrollWidth <= track.clientWidth + 4) return;
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 4;
    bannerStep(atEnd ? -99 : 1);
  }, 6000);
}
/** move to a card's own snap point (not by a distance), so scroll-snap never fights it and nothing jumps */
function bannerStep(dir: number) {
  const track = $('[data-gbn-track]');
  const cards = [...track.querySelectorAll<HTMLElement>('.gbn-card')];
  if (!cards.length) return;
  const pad = (parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0) + track.offsetLeft;
  const at = cards.reduce((best, c, i) => (Math.abs(c.offsetLeft - pad - track.scrollLeft) < Math.abs(cards[best]!.offsetLeft - pad - track.scrollLeft) ? i : best), 0);
  const to = Math.max(0, Math.min(cards.length - 1, at + dir));
  track.scrollTo({ left: Math.max(0, cards[to]!.offsetLeft - pad), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// ------------------------------------------------------------------ rewards (header gift)
type Reward = { id: string; name: string; amount: number; readyAt: number; note: string; locked?: 'deposit' };
/** a reward with nothing to claim yet still leads somewhere: how to earn it */
const GO_FOR: Record<string, string> = { commission: 'data-refer', 'level-up': 'data-view="vip"', race: 'data-race', rakeback: 'data-view="home"' };
const RW_ICON: Record<string, string> = { commission: 'refer', 'level-up': 'trophy', rakeback: 'holdwin', 'daily-bonus': 'gift', 'daily-reload': 'reload', 'weekly-bonus': 'calendar', 'monthly-bonus': 'trophy' };
let rewardsCache: Reward[] = [];
/** the rewards have loaded at least once this visit (so the drawer can open on them while it refreshes) */
let rewardsLoaded = false;
/** which list the Rewards popover shows: the claimable rewards (default) or pack prizes waiting to be played */
let rwTab: 'rewards' | 'prizes' = 'rewards';
const until = (t: number) => {
  const s = Math.max(0, Math.round((t - Date.now()) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
};
/** rakeback earned in a game: a pill counts the amount up (money counter), then flies into the Rewards button,
 *  which shakes as it lands */
sfx.preload(['count_loop', 'count_end', 'coin_land', 'nugget_fly', 'nugget_land', 'bet_down']);
function flyCoins(earned: number) {
  // Rewards in the header on wide screens, in the dock on phones: whichever is on screen
  const target = [...document.querySelectorAll<HTMLElement>('.hg-btn.gift[data-rewards], .mnav [data-rewards]')].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
  if (!earned) return;
  const fmt = (m: number) => `$${money(m, state.currency).replace(` ${state.currency}`, '')}`;
  if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) return rbToast(earned);
  const pill = document.createElement('div');
  pill.className = 'rb-pill';
  // during a rakeback boost the pill says so, with the time left ticking down
  const bx = rakebackBoost();
  // the usual silver pill; during a boost it adds a small dark tag with the bolt, X2 and the time left
  pill.innerHTML = `<span class="rb-coin2" aria-hidden="true">${svg('holdwin')}</span><span class="rb-t"><small>Rakeback earned</small><b data-rb-n>${fmt(0)}</b></span>${bx ? `<span class="rb-btag">${foilBolt()}<b>X${bx.x}</b><span data-bst-clock="${esc(bx.id)}">${boostClock(bx)}</span></span>` : ''}`;
  document.body.appendChild(pill);
  const n = pill.querySelector<HTMLElement>('[data-rb-n]')!;
  requestAnimationFrame(() => pill.classList.add('in'));
  // count up with the money counter
  const COUNT = 1100;
  const stop = sfx.play('count_loop', { gain: 0.55 });
  const t0 = performance.now();
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / COUNT);
    n.textContent = fmt(Math.round(earned * (1 - Math.pow(1 - k, 3))));
    if (k < 1) return void requestAnimationFrame(tick);
    stop?.(0.08);
    sfx.play('count_end', { gain: 0.6 });
    setTimeout(fly, 380);
  };
  setTimeout(() => requestAnimationFrame(tick), 260);
  const fly = () => {
    // the pill bursts into coins that swoosh along curves into Rewards; the button shakes as the last one lands
    const p = pill.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const sx = p.left + p.width / 2, sy = p.top + p.height / 2;
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    pill.animate([{ transform: 'translate(-50%, 0) scale(1)', opacity: 1 }, { transform: 'translate(-50%, 0) scale(0.85)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = () => pill.remove();
    sfx.play('nugget_fly', { gain: 0.7 });
    const N = 9;
    let landed = 0;
    for (let i = 0; i < N; i++) {
      const c = document.createElement('i');
      c.className = 'rb-c';
      c.innerHTML = svg('holdwin');
      document.body.appendChild(c);
      const ox = sx + (Math.random() - 0.5) * (p.width - 40), oy = sy + (Math.random() - 0.5) * 24;
      // from the centre the coins sweep out to the right and then up into Rewards, clear of the balance
      const side = 1;
      const cx = Math.min(innerWidth - 24, Math.max(ox, tx) + 70 + Math.random() * 110), cy = oy - (oy - ty) * (0.15 + Math.random() * 0.2);
      const pts = 14;
      const frames: Keyframe[] = [];
      for (let k = 0; k <= pts; k++) {
        const t = k / pts, u = 1 - t;
        const x = u * u * ox + 2 * u * t * cx + t * t * tx;
        const y = u * u * oy + 2 * u * t * cy + t * t * ty;
        const sc = t < 0.12 ? 0.4 + t * 5 : 1 - t * 0.55;
        frames.push({ transform: `translate(${x}px, ${y}px) scale(${sc}) rotate(${t * 540 * side}deg)`, opacity: t > 0.94 ? 0 : 1 });
      }
      const a = c.animate(frames, { duration: 760 + Math.random() * 180, delay: i * 45, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', fill: 'forwards' });
      a.onfinish = () => {
        c.remove();
        landed++;
        if (landed === 1 || landed === N) sfx.play(landed === N ? 'nugget_land' : 'coin_land', { gain: landed === N ? 0.75 : 0.5 });
        target.classList.remove('rb-shake');
        void target.offsetWidth;
        target.classList.add('rb-shake');
        if (landed === N) setTimeout(() => target.classList.remove('rb-shake'), 700);
      };
    }
  };
}
function rbToast(earned: number) {
  const bx = rakebackBoost();
  toast(`$${money(earned, state.currency).replace(` ${state.currency}`, '')} rakeback is waiting in Rewards${bx ? ` (X${bx.x} ${bx.name}, ${boostWhen(bx)})` : ''}`, 'ok', { title: bx ? `Rakeback earned · X${bx.x}` : 'Rakeback earned', ms: 5000, action: { label: 'Claim', run: () => void openRewards() } });
}
/** free spins given to the player and not yet played: Rewards lists them with Play */
type FreeSpins = { id: string; gameId: string; gameName: string; left: number; total: number; bet: number; currency: string; won: number; expiresAt: number; mode?: string; started?: boolean; queued?: boolean; gameIds?: string[]; pack?: boolean; kind?: 'spins' | 'bets' };
/** "Free Spins" on slots, "Free Bets" on roulette, blackjack, dice and the other games without reels */
const fsWord = (f: { kind?: string }, cap = true) => (f.kind === 'bets' ? (cap ? 'Free Bets' : 'free bets') : cap ? 'Free Spins' : 'free spins');
let spinsCache: FreeSpins[] = [];
const spinEach = (f: { bet: number; currency: string }) => `$${money(f.bet, f.currency).replace(` ${f.currency}`, '')}`;
/** free spins play one set at a time per game. Before a new set is played, check for a set already under way on that game:
 *  if there is one, say so on pack foil (playing now, up next) and let the player choose */
async function finishFirst(gameId: string, next: { title: string; sub: string }, excludeId = '', laterLabel = 'Later'): Promise<false | 'now' | 'after'> {
  const all = await state.api.call<FreeSpins[]>('lobby', 'freeSpins', { playerId: state.player }).catch(() => spinsCache);
  const busy = all.find((f) => (f.gameIds ?? [f.gameId]).includes(gameId) && f.started && f.id !== excludeId);
  if (!busy) return 'now';
  const g = byId(gameId);
  return new Promise((done) => {
    let answer = false;
    const { panel, close } = modal(
      `<div class="ob-spins ff">
        <div class="ob-spins-art ob-foil ff-art">${g?.promo ? `<img src="${esc(g.promo)}" alt="">` : ''}<i class="ob-art-fade" aria-hidden="true"></i>${FOIL}
          <div class="ob-art-c"><span class="ob-sticker">One set at a time</span><b class="ob-big">${busy.left}<small>${fsWord(busy, false)} left</small></b><p>on <b>${esc(g?.name ?? busy.gameName)}</b> at ${spinEach(busy)} each</p></div></div>
        <div class="ob">
          <p class="ob-sub">Finish these first. Your new ones start straight after, automatically.</p>
          <div class="ff-q">
            <div class="ff-row now"><span class="ff-k">Playing now</span><b>${busy.left} ${fsWord(busy, false)}</b><small>${spinEach(busy)} each</small></div>
            <div class="ff-row"><span class="ff-k">Up next</span><b>${esc(next.title)}</b><small>${esc(next.sub)}</small></div>
          </div>
          <button class="ob-go" data-ff-go>Play ${esc(g?.name ?? busy.gameName)}</button>
          <button class="ob-ghost" data-ff-no>${esc(laterLabel)}</button>
        </div></div>`,
      { sheet: true, onClose: () => done(answer && 'after') },
    );
    panel.classList.add('ob-panel', 'ob-panel-spins');
    foilLight(panel.querySelector<HTMLElement>('.ob-foil'));
    panel.querySelector('[data-ff-no]')!.addEventListener('click', () => close());
    panel.querySelector('[data-ff-go]')!.addEventListener('click', () => {
      answer = true;
      close();
    });
  });
}
/** the free spins set to play first when the game opens (the one the player pressed Play on) */
let launchGrant = '';
// a mission paid out free spins: show them in Your prizes straight away
addEventListener('slotzi:rewards', () => void loadRewards().then(() => { if (!$('[data-rw-pop]').hidden) renderRewards(); }));
async function loadRewards() {
  const [rw, fs] = await Promise.all([
    state.api.call<Reward[]>('lobby', 'rewards', { playerId: state.player, currency: state.currency }).catch(() => [] as Reward[]),
    signedIn() ? state.api.call<FreeSpins[]>('lobby', 'freeSpins', { playerId: state.player }).catch(() => [] as FreeSpins[]) : Promise.resolve([] as FreeSpins[]),
    // pack prizes too: one waiting to play leaves Your prizes once its first spin is played
    signedIn() ? loadPrizes() : Promise.resolve(),
  ]);
  rewardsCache = rw;
  rewardsLoaded = true;
  // pack prizes live in Your prizes; this list is the other free spins (welcome, campaigns)
  spinsCache = fs.filter((f) => !f.pack);
  // free spins awarded: a notification, once per award, that plays them
  for (const f of spinsCache) {
    const each = `$${money(f.bet, f.currency).replace(` ${f.currency}`, '')}`;
    addNote({ id: `fs-${f.id}`, kind: 'spins', title: `You've been awarded ${f.total} ${fsWord(f, false)}`, body: `On ${f.gameName}, ${each} each. Tap to play them.`, go: `data-fs-play="${esc(f.gameId)}" data-fs-grant="${esc(f.id)}"` });
  }
  // the badge counts rewards ready to claim, free spins to play and pack prizes waiting to be played
  const ready = rewardsCache.filter((r) => r.amount > 0 && r.readyAt <= Date.now()).length + spinsCache.length + unclaimed().length;
  queueMicrotask(syncBell);
  $$('[data-rw-dot]').forEach((d) => {
    d.hidden = !ready;
    d.textContent = String(ready);
  });
}
function renderRewards() {
  const pop = $('[data-rw-pop]');
  const fun = state.mode === 'fun';
  const mine = unclaimed();
  const ready = rewardsCache.filter((r) => r.amount > 0 && r.readyAt <= Date.now()).length;
  // Your prizes: every free spin you've won (missions, welcome, campaigns) and your booster pack prizes
  const nPrizes = mine.length + spinsCache.length;
  if (!nPrizes) rwTab = 'rewards';
  const tabs = `<div class="rw-tabs" role="tablist">
      <button role="tab" data-rw-tab="rewards" aria-selected="${rwTab === 'rewards'}">Rewards${ready ? `<small>${ready}</small>` : ''}</button>
      <button role="tab" data-rw-tab="prizes" aria-selected="${rwTab === 'prizes'}" ${nPrizes ? '' : 'disabled'}>Your prizes${nPrizes ? `<small>${nPrizes}</small>` : ''}</button>
      <button class="rw-promo" data-rw-promos><span>Promotions</span>${svg('ext')}</button>
    </div>`;
  const rate = (rewardsCache.find((r) => r.id === 'rakeback') as Reward & { rate?: number })?.rate ?? 0.005;
  // free spins waiting to be played: one tap launches the game and they're used automatically
  const spins = spinsCache.length
    ? `<div class="rw-spins">${spinsCache.map((f) => {
        const each = `$${money(f.bet, f.currency).replace(` ${f.currency}`, '')}`;
        // a set waiting behind one under way on the same game: it starts by itself when that one is done
        return f.queued
          ? `<div class="rw-row rw-fs"><span class="rw-ic">${svg(f.kind === 'bets' ? 'buy' : 'slots')}</span><div class="rw-t"><b>${f.left} ${fsWord(f)}</b><small>${esc(f.gameName)} · ${each} each · up next, after your current spins</small></div><button class="btn-claim next" data-fs-play="${esc(f.gameId)}" data-fs-grant="${esc(f.id)}">Up next</button></div>`
          : `<div class="rw-row rw-fs"><span class="rw-ic">${svg(f.kind === 'bets' ? 'buy' : 'slots')}</span><div class="rw-t"><b>${f.left} ${fsWord(f)}</b><small>${esc(f.gameName)} · ${each} each · ${until(f.expiresAt)} left</small></div><button class="btn-claim" data-fs-play="${esc(f.gameId)}" data-fs-grant="${esc(f.id)}">Play</button></div>`;
      }).join('')}</div>`
    : '';
  if (rwTab === 'prizes') {
    pop.innerHTML = `${GRIP}${tabs}${spins}<div class="rw-list rw-prizes">${mine.map(prizeRow).join('')}</div>`;
    return;
  }
  // rakeback lives in the top card only: its amount and Claim sit there
  const rb = rewardsCache.find((r) => r.id === 'rakeback');
  const rbReady = !!rb && rb.amount > 0;
  const rbAmt = rb ? `$${money(rb.amount, state.currency).replace(` ${state.currency}`, '')}` : '';
  // a rakeback boost running now: the boosted rate, the usual one struck through, and how long it lasts
  const rbx = rakebackBoost();
  const rbBoost = '';
  // every boost running now (or starting soon) gets a row of its own: what it is, a clock ticking down, and (i)
  // (a running rakeback boost is on the rakeback card itself, so it gets no row of its own)
  const bRows = boostsSoon().filter((b) => !(b.kind === 'rakeback' && rbx && b.id === rbx.id)).map((b) => {
    const live = boostLive(b);
    return `<div class="rw-row rw-bst${live ? ' on' : ''}"><span class="rw-ic bst-ic">${foilBolt()}</span><div class="rw-t"><b>X${b.x} ${boostKindL(b)}</b><small>${esc(b.name)}${live ? '' : ` · starts ${hhmm(b.startsAt)}`}</small></div><span class="bst-clock" data-bst-clock="${esc(b.id)}">${boostClock(b)}</span><button class="bst-info" data-boost-open="${esc(b.id)}" aria-label="About ${esc(b.name)}">${svg('info')}</button></div>`;
  }).join('');
  // supercharged: the card turns holographic, lightning crackles behind it, and the time left counts down
  pop.innerHTML = `${GRIP}${tabs}<div class="rw-hero${rbx ? ' boosted' : ''}"${rbx ? ` data-boost-open="${esc(rbx.id)}" data-storm="1"` : ''}><span class="rw-hero-ic">${rbx ? foilBolt() : svg('holdwin')}</span><div class="rw-hero-t"><b>${((rate * (rbx?.x ?? 1)) * 100).toFixed(1)}% Rakeback${rbx ? ` <s>${(rate * 100).toFixed(1)}%</s>` : ''}</b><small>${rbReady ? `<strong class="rw-amt">${rbAmt}</strong> ready to claim` : rbx ? `${esc(rbx.name)}` : `${vip && vip.level.index > 0 ? `${esc(vip.level.name)} · ` : ''}Back on every bet, claim any time`}</small>${rbx ? `<span class="rw-hero-clock"><i>X${rbx.x}</i>${svg('clock')}<span data-bst-clock="${esc(rbx.id)}">${boostClock(rbx)}</span></span>` : ''}${rbBoost}</div>${rbReady ? `<button class="btn-claim" data-claim="rakeback" ${fun ? 'disabled' : ''}>Claim</button>` : ''}</div>
    ${bRows ? `<div class="rw-list rw-bsts">${bRows}</div>` : ''}<div class="rw-list">${rewardsCache
      // the level-up row only shows once there is a level-up bonus to take (until the VIP Club is back)
      .filter((r) => r.id !== 'rakeback' && (r.id !== 'level-up' || LOYALTY_UI || r.amount > 0))
      .map((r) => {
        // a timed bonus on a new account: it opens with the first deposit
        if (r.locked === 'deposit')
          return `<div class="rw-row lock"><span class="rw-ic">${svg(RW_ICON[r.id] ?? 'gift')}</span><div class="rw-t"><b>${esc(r.name)}</b><small>Unlocks with your first deposit</small></div><button class="btn-claim dep" data-wallet>Deposit</button></div>`;
        const ready = r.amount > 0 && r.readyAt <= Date.now();
        // weekly and monthly pay a share of what was wagered: with nothing wagered yet there's nothing to wait for
        const wagerBased = (r.id === 'weekly-bonus' || r.id === 'monthly-bonus') && r.amount <= 0;
        const earn = r.id === 'rakeback' || r.id === 'level-up' || r.id === 'commission' || r.id === 'race' || wagerBased;
        const label = ready ? money(r.amount, state.currency).replace(` ${state.currency}`, '') : r.id === 'rakeback' ? 'Play to earn' : r.id === 'level-up' ? 'Level up' : r.id === 'commission' ? 'Refer friends' : r.id === 'race' ? 'Top 100' : wagerBased ? 'Play to earn' : until(r.readyAt);
        return `<div class="rw-row"><span class="rw-ic">${svg(RW_ICON[r.id] ?? 'gift')}</span><div class="rw-t"><b>${esc(r.name)}</b><small>${ready ? `<strong class="rw-amt">$${money(r.amount, state.currency).replace(` ${state.currency}`, '')}</strong> ready to claim` : earn ? (r.id === 'level-up' && vip?.next ? `At ${esc(vip.next.name)}` : r.id === 'race' ? 'Finish in the top 100 to win' : 'Nothing yet') : (r.id === 'weekly-bonus' || r.id === 'monthly-bonus') && r.amount > 0 ? `$${money(r.amount, state.currency).replace(` ${state.currency}`, '')} so far, claim in` : 'Next claim in'}</small></div>${ready ? `<button class="btn-claim" data-claim="${r.id}" ${fun ? 'disabled' : ''}>Claim</button>` : r.id === 'commission' ? `<button class="btn-claim go" ${GO_FOR[r.id]}>${label}</button>` : `<button class="btn-claim" disabled>${label}</button>`}</div>`;
      })
      .join('')}</div>
    ${fun ? '<p class="rw-note">Switch to Casino to claim rewards</p>' : ''}`;
}
let rwDrag = false;
async function openRewards(open = $('[data-rw-pop]').hidden) {
  const pop = $('[data-rw-pop]');
  // on phones Rewards is a bottom sheet: drag its grip down to close
  if (!rwDrag) rwDrag = !!dragToClose(pop, () => (pop.hidden = true));
  if (!open) return void (pop.hidden = true);
  closePopups();
  $('[data-hpop]').hidden = true;
  rwTab = 'rewards';
  // open straight away: what we already have (refreshed underneath), or a placeholder while the first load runs
  if (rewardsLoaded) renderRewards();
  else pop.innerHTML = `${GRIP}<div class="rw-skel" aria-busy="true" aria-label="Loading your rewards"><i class="rw-sk-tabs"></i><i class="rw-sk-hero"></i><i></i><i></i><i></i></div>`;
  pop.hidden = false;
  if (rewardsLoaded) zapAll(pop);
  await loadRewards();
  if (pop.hidden) return;
  renderRewards();
  zapAll(pop);
}
async function claim(id: string, btn: HTMLElement) {
  btn.setAttribute('disabled', '');
  try {
    const r = await state.api.call<{ amount: number; balance: number }>('lobby', 'claim', { playerId: state.player, currency: state.currency, rewardId: id });
    rollBalance(r.balance);
    confetti(btn);
    if (id === 'level-up') btn.closest('.vp-me')?.querySelector('.vm-claim')?.remove();
    void loadLoyalty();
    await loadRewards();
    renderRewards();
  } catch (e) {
    btn.removeAttribute('disabled');
    btn.textContent = errMsg(e);
  }
}
/** Claim celebration: canvas-confetti (MIT) fired from the button, in the brand colours,
 *  with a few heavier gold "coins" mixed in. Skipped for people who prefer reduced motion. */
function confetti(from: HTMLElement) {
  const r = from.getBoundingClientRect();
  const origin = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight };
  const base = { origin, zIndex: 3000, disableForReducedMotion: true, ticks: 240 };
  const css = getComputedStyle(document.documentElement);
  const colors = [css.getPropertyValue('--brand').trim() || '#7b5cff', css.getPropertyValue('--brand-2').trim() || '#b7a6ff', '#ffd23a', '#43e07f', '#ffffff'];
  void fireConfetti({ ...base, particleCount: 80, spread: 70, startVelocity: 42, angle: 90, colors, scalar: 0.95 });
  void fireConfetti({ ...base, particleCount: 35, spread: 50, startVelocity: 34, angle: 60, colors, scalar: 0.8 });
  void fireConfetti({ ...base, particleCount: 35, spread: 50, startVelocity: 34, angle: 120, colors, scalar: 0.8 });
  void fireConfetti({ ...base, particleCount: 14, spread: 80, startVelocity: 30, angle: 90, colors: ['#ffd23a', '#f2b630'], shapes: ['circle'], scalar: 1.5, gravity: 1.3, flat: true });
}

/** taps answer at once: a pressed state on touch-down (iOS only shows :active with a touch listener), and a tiny buzz where phones allow it */
const PRESSABLE = '.tile, button, a, [data-play], [data-view], .sn-row, .hp-row, .rt-row[data-play], .pr-card, .vbn, .vl, .mc';
/** a tile's picture has loaded: stop its shimmer (pictures already in the cache are caught after each render) */
function markLoaded(root: ParentNode = document) {
  root.querySelectorAll<HTMLImageElement>('.tile:not(.ld) img.art, .gbn-card:not(.ld) img').forEach((img) => {
    if (img.complete && img.naturalWidth) img.closest('.tile, .gbn-card')?.classList.add('ld');
  });
}
document.addEventListener('load', (e) => {
  const img = e.target as HTMLElement;
  if (img.tagName === 'IMG') img.closest('.tile, .gbn-card')?.classList.add('ld');
}, true);
document.addEventListener('error', (e) => {
  const img = e.target as HTMLElement;
  if (img.tagName === 'IMG') img.closest('.tile, .gbn-card')?.classList.add('ld');
}, true);
function pressFeedback() {
  document.addEventListener('touchstart', () => undefined, { passive: true });
  let held: HTMLElement | null = null;
  const release = () => {
    if (!held) return;
    const h = held;
    held = null;
    setTimeout(() => h.classList.remove('is-pressed'), 90);
  };
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>(PRESSABLE);
    if (!el || (el as HTMLButtonElement).disabled) return;
    held = el;
    el.classList.add('is-pressed');
  }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel', 'dragstart']) document.addEventListener(ev, release, { passive: true });
  document.addEventListener('scroll', release, { passive: true, capture: true });
}
const buzz = (ms = 8) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not allowed */
  }
};

/** iOS Safari ignores user-scalable=no for pinches, so stop the pinch gestures themselves */
function lockZoom() {
  const stop = (e: Event) => e.preventDefault();
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
  // no touchmove listener here: a non-passive one on the document makes the phone wait on the page's script before
  // every scroll frame, which is what made scrolling feel heavy. The gesture events above already stop the pinch.
  // double-tap zoom is off through touch-action: manipulation (which also drops the 300ms tap delay)
}

/** the phone dock tucks in while you scroll down (only Home stays), and eases back out when you scroll up or stop,
 *  like Stake's. It waits for a real move each way (not the jitter at the end of a flick), so it never flickers. */
let dockIdle: ReturnType<typeof setTimeout> | undefined;
let dockY = scrollY;
let dockRun = 0;
let dockMin = false;
// Stake's feel: a beat before it moves, and once it has moved it holds for a moment, so the end of a flick, iOS's
// bounce or a small correction never flips it back and forth. Only a real run of scrolling (or stopping) changes it.
let dockWait: ReturnType<typeof setTimeout> | undefined;
let dockWant = false;
let dockAt = -1e9;
// it opens slowly and stays open a while: it never folds while still opening, and folding waits for a real run down
const OPEN_HOLD = 1400;
const FOLD_HOLD = 500;
const DOCK_FOLDS = true;
const setDock = (on: boolean, now = false) => {
  if (!DOCK_FOLDS) return;
  if (on === dockWant) return;
  dockWant = on;
  clearTimeout(dockWait);
  const go = () => {
    if (dockWant === dockMin) return;
    const held = performance.now() - dockAt;
    const hold = dockMin ? FOLD_HOLD : OPEN_HOLD;
    if (!now && held < hold) return void (dockWait = setTimeout(go, hold - held));
    // folding: only if they're still scrolling down when the wait is over
    if (dockWant && dockRun <= 0) return void (dockWant = false);
    dockMin = dockWant;
    dockAt = performance.now();
    document.body.classList.toggle('dock-min', dockMin);
  };
  dockWait = setTimeout(go, now ? 0 : on ? 320 : 40);
};
addEventListener(
  'scroll',
  () => {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    const dy = y - dockY;
    dockY = y;
    if (!matchMedia('(max-width: 767px)').matches || document.body.classList.contains('playing')) return;
    // rubber-band past either end is not a scroll
    if (y < 0 || y > max) return;
    // the run so far in one direction; turning round starts a new one
    dockRun = Math.sign(dy) === Math.sign(dockRun) ? dockRun + dy : dy;
    // down folds it, up opens it straight away, the top always opens it; stopping opens it too, but only after a
    // proper pause, so reading in short bursts doesn't make it open and close over and over
    if (y <= 4) setDock(false, true);
    else if (dockRun < -24) setDock(false);
    else if (dockRun > 64) setDock(true);
    clearTimeout(dockIdle);
    dockIdle = setTimeout(() => {
      dockRun = 0;
      setDock(false);
    }, 1800);
  },
  { passive: true },
);
/** a tap on the phone dock answers at once: the bubble moves and paints first, the page is built right after
 *  (building it first held the whole screen still for a moment on slower phones) */
function dockGo(t: HTMLElement, build: () => void) {
  if (!t.closest('.mnav')) return build();
  syncDock();
  requestAnimationFrame(() => setTimeout(build, 0));
}
/** the phone dock (the desktop's top row: Home, Casino, Sports): the white pill slides to whichever you're in, and hides
 *  on other pages. Promotions is in the menu and in the Rewards pop-up */
function syncDock() {
  const seg = document.querySelector<HTMLElement>('[data-mseg]');
  if (!seg) return;
  const at = state.view === 'start' && !state.q ? 0 : VIEWS.some((v) => v.id === state.view) || state.view === 'favourites' || state.view === 'recent' || state.q ? 1 : isSports(state.view) ? 2 : -1;
  seg.style.setProperty('--at', String(Math.max(0, at)));
  seg.dataset.at = String(at);
  seg.classList.toggle('none', at < 0);
  seg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === at));
  // on Sports, the Betslip sits in the dock, left of Rewards; on desktop, a Betslip bar at the bottom centre
  document.querySelector('.mnav .mp-slip')?.toggleAttribute('hidden', !isSports(state.view) && !(state.view === 'start' && slipSize() > 0));
  document.querySelector('.bs-bar')?.toggleAttribute('hidden', !isSports(state.view) && !(state.view === 'start' && slipSize() > 0));
}
// ------------------------------------------------------------------ Home: the landing page
/** game themes for the home page's theme picker; a theme is a rule, so new games join by themselves */
const THEMES: { key: string; name: string; icon: string; has: (g: LobbyGame) => boolean }[] = [
  { key: 'table', name: 'Table Games', icon: 'cards', has: (g) => ['blackjack', 'roulette', 'craps'].includes(g.mechanic) },
  { key: 'instant', name: 'Instant Wins', icon: 'bolt', has: (g) => kindOf(g) === 'originals' },
  { key: 'scratch', name: 'Scratch & Win', icon: 'scratch', has: (g) => kindOf(g) === 'scratch' },
  { key: 'big', name: 'Big Win Hunters', icon: 'crown', has: (g) => g.maxWinX >= 5000 && kindOf(g) !== 'originals' },
  { key: 'buy', name: 'Bonus Buys', icon: 'buy', has: (g) => !!g.bonusBuyCost },
];
const themeGames = (key: string) => {
  const t = THEMES.find((x) => x.key === key);
  return t ? state.games.filter((g) => g.status === 'live' && t.has(g)) : [];
};
/** how many are playing each game (real players, and the demo's simulated room) */
let playing: Record<string, number> = {};
let playingTotal = 0;
/** games ranked by the last 7 days' real money (ids only): rows set to Most wagered or Biggest earners use it */
let ranks: { wagered: string[]; ggr: string[] } = { wagered: [], ggr: [] };
async function loadRanks() {
  const rows = [...(content.homeSections ?? []), ...(content.casinoRows ?? [])] as { kind?: string; row?: { source?: string }; source?: string }[];
  if (!rows.some((x) => ['wagered', 'ggr'].includes(x.row?.source ?? x.source ?? ''))) return false;
  const r = await state.api.call<{ wagered: string[]; ggr: string[] }>('lobby', 'gameRanks', {}).catch(() => null);
  if (!r || JSON.stringify(r) === JSON.stringify(ranks)) return false;
  ranks = r;
  return true;
}
async function loadPlaying() {
  try {
    const r = await state.api.call<{ games: Record<string, number>; total: number }>('lobby', 'playing', {});
    playing = r.games;
    playingTotal = r.total;
    document.querySelectorAll<HTMLElement>('[data-playing]').forEach((el) => {
      const n = playing[el.dataset.playing!];
      if (n !== undefined) el.textContent = n.toLocaleString('en-US');
      const line = el.closest<HTMLElement>('.t-play');
      if (line) line.hidden = !(n && n > 0);
    });
    document.querySelectorAll<HTMLElement>('[data-playing-total]').forEach((el) => {
      el.textContent = playingTotal.toLocaleString('en-US');
      if (playingTotal && el.parentElement) el.parentElement.hidden = false;
    });
  } catch {
    /* next time */
  }
}
/** "123 playing" under a tile; hidden while nobody is (a row of zeros looks empty) */
const playingLine = (id: string) => `<p class="t-play"${(playing[id] ?? 0) > 0 ? '' : ' hidden'}><i></i><b data-playing="${esc(id)}">${playing[id] !== undefined ? playing[id]!.toLocaleString('en-US') : '–'}</b> playing</p>`;

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
// the Home dashboard keeps up as rewards, missions and the race load and move
let vipLast = '';
let vipPageKey = '';
let vipSoon = 0;
setInterval(() => {
  const el = document.querySelector<HTMLElement>('[data-lp-vip]');
  if (!el) return;
  // the card is drawn once per level; wagers only slide its bar and numbers (syncVip)
  const key = `${signedIn()}|${vipKey()}`;
  if (key === el.dataset.k && el.childElementCount) return;
  el.dataset.k = key;
  const h = vipBanner(signedIn(), true);
  if (h !== vipLast || !el.childElementCount) {
    vipLast = h;
    el.innerHTML = h;
  }
}, 500);
let dashLast = '';
setInterval(() => {
  const el = document.querySelector<HTMLElement>('[data-lp-hi]');
  if (!el || el.matches(':hover')) return;
  const h = dashHtml();
  if (h !== dashLast || el.innerHTML === '') { dashLast = h; el.innerHTML = h; }
}, 500);

/** Home, signed in: who you are and where you stand, then what's waiting for you right now */
function dashHtml() {
  const v = vip;
  const pct = v ? Math.round(v.progress * 100) : 0;
  const ready = rewardsCache.filter((r) => r.amount > 0 && r.readyAt <= Date.now());
  const readySum = ready.reduce((n, r) => n + r.amount, 0);
  const nextRw = rewardsCache.filter((r) => r.readyAt > Date.now()).sort((a, b) => a.readyAt - b.readyAt)[0];
  const ms = todayMission();
  const r = raceNow();
  const tile = (attrs: string, ic: string, k: string, main: string, sub: string, go: string, hot = false) =>
    `<button class="ld-t${hot ? ' hot' : ''}" ${attrs}><span class="ld-ic">${svg(ic)}</span><span class="ld-tt"><small>${k}</small><b>${main}</b><em>${sub}</em></span><span class="ld-go">${go}${svg('chev')}</span></button>`;
  return `<div class="ld-me" data-vip-card role="link" tabindex="0" aria-label="Open the VIP Club">${badge(v?.level.tier ?? 'bronze', 'lg')}<div class="ld-mt"><small>Welcome back</small><b>${esc(prefs.nick || 'player')}</b>
      <span class="ld-lv"><strong>${esc(v ? (v.level.tier === 'none' ? 'Unranked' : v.level.name) : '')}</strong>${v?.next ? `<em>${pct}% to ${esc(v.next.name)}</em>` : ''}</span>
      ${v ? `<i class="lp-bar"><i style="width:${pct}%"></i></i><span class="ld-to">${v.next ? `${usdShortL(Math.max(0, v.next.min - v.wageredUsd))} more to level up` : 'Top level'}</span>` : ''}</div></div>
    <div class="ld-tiles">
      ${tile('data-rewards', 'gift', 'Rewards', ready.length ? `$${amt(readySum, state.currency).replace(/^\$/, '')}` : nextRw ? until(nextRw.readyAt) : 'Nothing yet', ready.length ? `${ready.length} ready to claim` : nextRw ? `until ${esc(nextRw.name)}` : 'Play to earn rakeback', ready.length ? 'Claim' : 'View', ready.length > 0)}
      ${tile('data-missions', 'target', 'Daily Mission', ms ? esc(ms.reward) : 'A reward a day', ms ? (ms.ready ? `${ms.ready} ready to claim` : ms.state === 'claimed' ? 'Done today, back tomorrow' : esc(ms.title)) : 'Open to see today’s task', ms?.ready ? 'Claim' : 'Open', !!ms?.ready)}
      ${tile('data-race', 'races', raceName(racePool()), r?.me.rank ? ord(r.me.rank) : 'Not in yet', r ? (r.me.rank ? `${usdShortL(r.me.wageredUsd)} wagered today` : 'Your first bet enters you') : `Top ${racePaid()} share ${raceFull()}`, 'Board')}
    </div>`;
}
function landingPage() {
  const live = state.games.filter((g) => g.status === 'live');
  const trending = trendingOrder(live);
  const originals = allOriginals(live);
  const v = vip;
  const welcome = signedIn() ? `<div class="lp-dash" data-lp-hi>${dashHtml()}</div>` : '';
  const sc = boardCounts();
  const bars = `<div class="lp-bars lp-bars3">
      <button class="lp-cat" data-view="home">${svg('slots')}<b>Casino</b><span${playingTotal ? '' : ' hidden'}><i></i><em data-playing-total>${playingTotal ? playingTotal.toLocaleString('en-US') : ''}</em> playing</span></button>
      <button class="lp-cat" data-view="sports">${svg('sports')}<b>Sports</b><span data-lp-sbn${sc.all ? '' : ' hidden'}>${sportsCountLine(sc)}</span></button>
      <button class="lp-cat" data-view="promos">${svg('promos')}<b>Promotions</b><span>Race, tournaments &amp; more</span></button>
    </div>`;
  const themes = THEMES.map((t) => ({ t, games: themeGames(t.key) })).filter((x) => x.games.length >= 2);
  const themeRow = `<section class="row" data-row="themes"><div class="row-h"><h2>${svg('stack', 'ic row-ic')}Themes</h2></div>
    <div class="lp-themes">${sportsTheme()}${themes
      .map(({ t, games }) => `<button class="lp-th" data-view="theme-${t.key}">${themeWall(games.map((g) => `<img src="${esc(g.tile ?? g.thumb ?? '')}" alt="" draggable="false">`))}<span class="lp-th-h">${svg(t.icon)}<b>${esc(t.name)}</b><em>${games.length} games</em></span>
        <span class="lp-th-fan">${games.slice(0, 3).map((g, i) => `<img style="--i:${i - Math.min(2, games.length - 1) / 2}" src="${esc(g.tile ?? g.thumb ?? '')}" alt="" loading="lazy">`).join('')}</span>
        <span class="lp-th-go">Show all games${svg('chev')}</span></button>`)
      .join('')}</div></section>`;
  const vipBlock = `<div data-lp-vip>${vipBanner(signedIn(), true)}</div>`;
  const rewards: [string, string, string, string][] = [
    ['coin', 'Rakeback', 'A share of every bet back, ready when you are.', 'data-rewards'],
    ['trophy', 'Level-up cash', 'Paid every time you reach a new VIP level.', 'data-view="vip"'],
    ['target', 'Daily Missions', 'A mission a day and a chest on Sunday.', 'data-missions'],
    ['races', `${raceShort()} Daily Race`, `The top ${racePaid()} by wager share ${raceFull()} every day.`, 'data-race'],
    ['ticket', 'Weekly Raffle', 'A free ticket every week, more as you play. Drawn live.', 'data-view="raffle"'],
    ['trophy', 'Tournaments', 'Freerolls and cash tournaments on our games.', 'data-view="tournaments"'],
    ['buy', 'Booster Packs', 'Open a pack for bonus rounds on our slots.', 'data-view="packs"'],
    ['refer', 'Refer-A-Friend', 'Earn on every bet your friends place.', 'data-refer'],
    ['chat', 'Chat Rain', '$50 falls on chat every 15 minutes.', 'data-xp-open="chat"'],
  ];
  const rewardBlock = `<section class="row"><div class="row-h"><h2>${svg('gift', 'ic row-ic')}Rewards we give you</h2></div>
    <div class="lp-rw">${rewards.map(([ic, t, d, go]) => `<button class="lp-r" ${go}><span class="lp-r-ic">${svg(ic)}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div></section>`;
  void trending;
  void originals;
  // the order and carousels are set in the back office (Content → Home page)
  const BLOCK: Record<string, () => string> = { categories: () => bars, continue: continueRow, themes: () => themeRow, vip: () => vipBlock, rewards: () => rewardBlock, sportsEvents: () => sportsRow('events'), sportsParlays: () => sportsRow('parlays') };
  const secs = withSportsBlocks(content.homeSections ?? DEFAULT_HOME);
  return [welcome, ...secs.map((sct) => (sct.kind === 'block' ? (sct.on ? BLOCK[sct.id]?.() ?? '' : '') : sct.row.on ? casinoRow(sct.row, live) : ''))].join('');
}
/** Home's sports: a carousel of the trending games, or of popular parlays (empty, and filled in, while the board loads) */
function sportsRow(kind: 'events' | 'parlays') {
  const inner = homeMix(kind);
  const [title, icon, view] = kind === 'events' ? ['Trending Events', 'fire', 'sports/trending'] : ['Popular Parlays', 'parlay', 'sports/parlays'];
  return `<section class="row sb sb-mix" data-row="sports-${kind}" data-sb-mix="${kind}"${inner ? '' : ' hidden'}>
    <div class="row-h"><h2><a class="row-link" href="${esc(urlOf(pathOf(view)))}" data-href="${esc(pathOf(view))}" data-view="${view}">${icon === 'parlay' ? parlayIcon() : svg(icon, 'ic row-ic')}${title}${svg('chev', 'ic row-chev')}</a></h2>
      <div class="row-nav"><button data-scroll="-1" aria-label="Scroll left">${svg('chevl')}</button><button data-scroll="1" aria-label="Scroll right">${svg('chev')}</button></div></div>
    <div class="track sb-mixt ${kind}">${inner}</div>
  </section>`;
}
/** a theme card's background: the maintenance page's wall (columns of its games drifting up and down, tilted, under a
 *  veil), from that theme's own games; the Sports card's is team badges */
function themeWall(items: string[], kind = 'tiles') {
  if (!items.length) return '';
  const cols = kind === 'badges' ? 5 : 4;
  const per = kind === 'badges' ? 7 : 5;
  const col = (k: number) => {
    const list = Array.from({ length: per }, (_, i) => items[(k * per + i) % items.length]!);
    // each column twice over, so the drift loops without a seam
    return `<span class="mt-col" style="--d:${38 + k * 6}s;--o:${k % 2 ? '-50%' : '0%'}">${list.join('')}${list.join('')}</span>`;
  };
  // the banners' foil over it: a rainbow sheen and glare round the pointer, and a slow light sweep at rest
  return `<span class="lp-th-wall ${kind}" aria-hidden="true">${Array.from({ length: cols }, (_, k) => col(k)).join('')}</span><i class="lp-th-veil" aria-hidden="true"></i><i class="gbn-holo" aria-hidden="true"></i><i class="gbn-glare" aria-hidden="true"></i>`;
}
/** the Sports card at the front of Themes: three of the games on now */
function sportsTheme() {
  const fan = homeFan();
  const sc = boardCounts();
  return `<button class="lp-th lp-th-sb" data-view="sports" data-sb-theme${fan ? '' : ' hidden'}>${themeWall(themeBadges(), 'badges')}<span class="lp-th-h">${svg('football')}<b>Sports</b><em>${sc.live ? `${sc.live} live` : sc.movers ? 'Biggest movers' : `${sc.all} games`}</em></span>
    <span class="lp-th-fan lp-sfan">${fan}</span><span class="lp-th-go">Open Sports${svg('chev')}</span></button>`;
}
const sportsCountLine = (sc: { live: number; all: number; movers?: boolean }) => (sc.live ? `<i></i><em>${sc.live}</em> live now` : `${sc.all} games`);
/** the board came in after Home was drawn: fill the sports rows, the theme card and the Sports button */
function fillHomeSports() {
  // the Bet Stacks banner's ticket, once there's a game with real logos to put on it
  document.querySelectorAll<HTMLElement>('[data-bst]').forEach((el) => {
    if (!el.querySelector('img.sb-bd')) el.innerHTML = bsWall();
  });
  document.querySelectorAll<HTMLElement>('[data-sb-mix]').forEach((s) => {
    const inner = homeMix(s.dataset.sbMix as 'events' | 'parlays');
    s.querySelector<HTMLElement>('.track')!.innerHTML = inner;
    s.hidden = !inner;
  });
  const th = document.querySelector<HTMLElement>('[data-sb-theme]');
  if (th) th.outerHTML = sportsTheme();
  const sc = boardCounts();
  document.querySelectorAll<HTMLElement>('[data-lp-sbn]').forEach((n) => {
    n.innerHTML = sportsCountLine(sc);
    n.hidden = !sc.all;
  });
  homeCharts();
  updateArrows();
}
/** My Bets (Sports) redraws as games move, but never under a finger or a moving scroll: rebuilding the page mid-scroll
 *  stopped the scroll and made it jump on iPhones. It waits until the page has been still for a moment. */
let scrollBusyUntil = 0;
let touching = false;
let betsRedrawWait: ReturnType<typeof setTimeout> | undefined;
addEventListener('scroll', () => (scrollBusyUntil = performance.now() + 900), { passive: true, capture: true });
addEventListener('touchstart', () => (touching = true), { passive: true, capture: true });
addEventListener('touchend', () => (touching = false), { passive: true, capture: true });
addEventListener('touchcancel', () => (touching = false), { passive: true, capture: true });
function betsRedraw() {
  if (state.view !== 'bets' || acct.filter.kind !== 'sports') return;
  clearTimeout(betsRedrawWait);
  const wait = touching ? 400 : scrollBusyUntil - performance.now();
  if (wait > 0) return void (betsRedrawWait = setTimeout(betsRedraw, wait));
  renderContent();
}
/** Continue Playing: signed in, the games you played, the last one first; nothing until you've played */
function continueRow() {
  if (!signedIn()) return '';
  const games = state.recent.map(byId).filter((g): g is LobbyGame => !!g && g.status === 'live');
  return games.length ? row('recent', 'Continue Playing', 'resume', games.map(tile).join('')) : '';
}
/** the race card and the next tournament; filled in again when either arrives */
function lpPromo() {
  const list = (tours() ?? []).filter((t) => t.state !== 'finished').sort((a, b) => (a.state === 'live' ? 0 : 1) - (b.state === 'live' ? 0 : 1) || a.startsAt - b.startsAt);
  return `${raceHome()}${list[0] ? tourHome(list[0]) : ''}`;
}
function refreshLpPromo() {
  const el = document.querySelector<HTMLElement>('[data-lp-pr]');
  if (el) el.innerHTML = lpPromo();
}
const usdShortL = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}M` : n >= 1000 ? `$${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}K` : `$${Math.round(n)}`);

let lastBrowse = 'start';
let shownView = '';
/** phones: pages you open from a menu get a back button by their title, back to where you came from */
let viewTrail: string[] = [];
let goingBack = false;
const NO_BACK = new Set(['start', 'home', 'bets', 'txs', 'settings']);
const PHONE_MQ = matchMedia('(max-width: 767px)');
function ensureBack() {
  const host = document.querySelector<HTMLElement>('[data-content]');
  if (!host) return;
  // matchMedia, not innerWidth: reading innerWidth makes the browser lay the page out again, and this runs on every change
  const want = PHONE_MQ.matches && !NO_BACK.has(state.view) && !VIEWS.some((v) => v.id === state.view) && !state.q;
  const have = host.querySelector('.m-back');
  if (!want) return void have?.remove();
  if (have) return;
  const btn = `<button class="m-back" data-m-back aria-label="Back">${svg('chevl')}</button>`;
  const h = host.querySelector<HTMLElement>('h1.pr-h');
  if (h) h.insertAdjacentHTML('afterbegin', btn);
  else host.insertAdjacentHTML('afterbegin', `<div class="m-backrow">${btn}<span>Back</span></div>`);
}
document.addEventListener('click', (e) => {
  if (!(e.target as Element | null)?.closest?.('[data-m-back]')) return;
  const prev = viewTrail.pop() ?? 'start';
  goingBack = true;
  state.view = prev;
  renderContent();
});
let backQueued = false;
new MutationObserver(() => {
  if (backQueued) return;
  backQueued = true;
  requestAnimationFrame(() => ((backQueued = false), ensureBack()));
}).observe(document.documentElement, { childList: true, subtree: true });
/** tell the CRM what the player did on the page (page views, clicks): never waits, never fails loudly */
function crm(type: 'page.viewed' | 'game.clicked' | 'promo.clicked', data: Record<string, string | number> = {}) {
  if (!state.player) return;
  void state.api.call('lobby', 'track', { playerId: state.player, type, data }).catch(() => undefined);
}
/** a tournament they joined: "starts in 10 minutes", then "it's live", once each (a toast, and a note in the bell) */
const tourNudged = new Set<string>();
function tourNudge(t: { id: string; name: string; startsAt: number; endsAt: number; joined?: boolean }) {
  const now = Date.now();
  const mins = Math.round((t.startsAt - now) / 60_000);
  const go = () => {
    state.view = 'tournaments';
    renderContent();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const once = (key: string, fn: () => void) => {
    if (tourNudged.has(key)) return;
    let seen = '';
    try {
      seen = sessionStorage.getItem(`slotzi.tn.${key}`) ?? '';
    } catch {
      /* private mode */
    }
    if (seen) return void tourNudged.add(key);
    tourNudged.add(key);
    try {
      sessionStorage.setItem(`slotzi.tn.${key}`, '1');
    } catch {
      /* private mode */
    }
    fn();
  };
  // not in it yet (an announced tournament): a heads-up with a way in, once
  if (t.joined === false) {
    if (mins > 0 && mins <= 15)
      once(`${t.id}:open`, () => {
        addNote({ id: `tour-open-${t.id}`, kind: 'race', title: `${t.name} starts in ${mins} minutes`, body: 'There’s still time to join. Everyone starts level: the top 10 by profit share the pool.', go: 'data-view="tournaments"' });
        syncBell();
        toast('Everyone starts level: the top 10 by profit share the pool.', 'info', { title: `${t.name} starts in ${mins} minutes`, action: { label: 'Join', run: go } });
      });
    return;
  }
  if (mins > 0 && mins <= 11)
    once(`${t.id}:soon`, () => {
      addNote({ id: `tour-soon-${t.id}`, kind: 'race', title: `${t.name} starts in ${mins} minutes`, body: 'You’re in. Everyone starts level: the top 10 by profit share the pool.', go: 'data-view="tournaments"' });
      syncBell();
      toast(`You’re in. It starts at ${new Date(t.startsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.`, 'info', { title: `${t.name} starts in ${mins} minutes`, action: { label: 'Go to it', run: go } });
      // and again the moment it starts, if they're still here
      setTimeout(() => once(`${t.id}:live`, () => toast('It’s on now: play to climb the board.', 'ok', { title: `${t.name} has started`, action: { label: 'Play', run: go } })), Math.max(0, t.startsAt - Date.now()));
    });
  else if (mins <= 0 && now < t.endsAt) once(`${t.id}:live`, () => toast('It’s on now: play to climb the board.', 'ok', { title: `${t.name} has started`, action: { label: 'Play', run: go } }));
}

// ------------------------------------------------------------------ boosts: set in the back office (Marketing → Boosts)
/** a boost running now or starting within a day, for this player's VIP tier: its window comes with it, so the lobby
 *  counts down and switches from "coming up" to "live" to gone by itself */
type LobbyBoost = { id: string; name: string; kind: 'levelUp' | 'progress' | 'rakeback'; x: number; games: { id: string; name: string }[]; startsAt: number; endsAt: number; live: boolean; repeat?: 'daily' | 'weekly' | 'biweekly' };
let boosts: LobbyBoost[] = [];
let boostSig = '';
async function loadBoosts() {
  try {
    // the coming week: a weekly boost (Saturday's rakeback hour) gets its banner days ahead, so players know to come back
    boosts = await state.api.call<LobbyBoost[]>('lobby', 'boosts', { playerId: signedIn() ? state.player : undefined, days: 7 });
  } catch {
    return;
  }
  boostTick(true);
}
/** what the boost does, in one line */
function boostLine(b: LobbyBoost) {
  const x = `X${b.x}`;
  const on = b.games.length === 1 ? ` on ${b.games[0]!.name}` : b.games.length ? ` on ${b.games.length} games` : '';
  return b.kind === 'rakeback' ? `Every bet earns ${x} rakeback` : b.kind === 'progress' ? `Bets count ${x} towards your next VIP level${on}` : `Level-up bonuses pay ${x}`;
}
const hhmm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
function boostLeft(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(sec).padStart(2, '0')}`;
}
/** "41:12 left" while it runs; "Starts at 20:00" (or "Starts Sat 20:00") before */
function boostWhen(b: LobbyBoost, now = Date.now()) {
  if (now >= b.startsAt) return `${boostLeft(b.endsAt - now)} left`;
  if (b.startsAt - now < 3_600_000) return `Starts in ${boostLeft(b.startsAt - now)}`;
  // days away (a weekly boost's banner): the banner says the day and time, so the clock counts down
  if (b.startsAt - now > 86_400_000) {
    const h = Math.floor((b.startsAt - now) / 3_600_000);
    return `${new Date(b.startsAt).toLocaleDateString('en-GB', { weekday: 'short' })} ${hhmm(b.startsAt)} · ${Math.floor(h / 24)}d ${h % 24}h`;
  }
  const sameDay = new Date(b.startsAt).toDateString() === new Date(now).toDateString();
  return `Starts ${sameDay ? 'at' : new Date(b.startsAt).toLocaleDateString('en-GB', { weekday: 'short' })} ${hhmm(b.startsAt)}`;
}
/** how long a window lasts, in words: "an hour", "90 minutes", "3 hours" */
function boostFor(ms: number) {
  const m = Math.round(ms / 60_000);
  return m === 60 ? 'an hour' : m < 120 ? `${m} minutes` : m % 60 === 0 ? `${m / 60} hours` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
const boostsNow = (now = Date.now()) => boosts.filter((b) => b.endsAt > now);
/** running now or starting within a day: what Rewards, the bell and the header show (banners show the whole week) */
const boostsSoon = (now = Date.now()) => boostsNow(now).filter((b) => b.startsAt - now < 86_400_000);
/** when it runs, in words: "every Saturday, 20:00 to 21:00", "today, 20:00 to 21:00", "Saturday, 20:00 to 21:00" */
function boostSchedule(b: LobbyBoost, now = Date.now()) {
  const day = new Date(b.startsAt).toLocaleDateString('en-GB', { weekday: 'long' });
  const span = `${hhmm(b.startsAt)} to ${hhmm(b.endsAt)}`;
  if (b.repeat === 'daily') return `every day, ${span}`;
  if (b.repeat === 'weekly') return `every ${day}, ${span}`;
  if (b.repeat === 'biweekly') return `every other ${day}, ${span}`;
  return `${new Date(b.startsAt).toDateString() === new Date(now).toDateString() ? 'today' : day}, ${span}`;
}
const boostLive = (b: LobbyBoost, now = Date.now()) => b.startsAt <= now && now < b.endsAt;
/** the biggest rakeback boost running now (for the Rewards card) */
function rakebackBoost(now = Date.now()) {
  return boostsNow(now).filter((b) => b.kind === 'rakeback' && boostLive(b, now)).sort((a, z) => z.x - a.x)[0] ?? null;
}
/** the art behind a boost: one game's own art when it's on that game, else the rakeback coins or the VIP cards */
function boostArt(b: LobbyBoost) {
  const g = b.games.length === 1 ? byId(b.games[0]!.id) : undefined;
  return g?.promo ?? (b.kind === 'rakeback' ? 'art/banners/rewards-hot.jpg' : 'art/banners/vip-match.jpg?v=2');
}
const boostKindL = (b: LobbyBoost) => (b.kind === 'rakeback' ? 'Rakeback' : b.kind === 'progress' ? 'VIP progress' : 'Level-ups');
const boostKind = (b: LobbyBoost) => (b.kind === 'rakeback' ? 'Rakeback' : b.kind === 'progress' ? 'VIP progress' : 'Level-up bonus');
/** the multiplier as a holographic sticker (×2, ×10) */
let boostSvgN = 0;
/** the bolt in holographic foil (the same colours as the X2) */
let foilBoltN = 0;
/** the bolt in foil: a shimmering holographic gradient (white, pink, lilac, ice) that drifts across it */
const foilBolt = (cls = '') => { const k = `fb${++foilBoltN}`; return `<svg class="ic holo-bolt ${cls}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1" spreadMethod="reflect"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#ffb8e6"/><stop offset=".5" stop-color="#b9a4ff"/><stop offset=".75" stop-color="#9fe2ff"/><stop offset="1" stop-color="#ffffff"/><animateTransform attributeName="gradientTransform" type="translate" values="0 0;.6 .6;0 0" dur="3s" repeatCount="indefinite"/></linearGradient></defs><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="url(#${k})" stroke="rgba(60,10,20,.55)" stroke-width=".8" stroke-linejoin="round"/></svg>`; };
const HOLO_BOLT = foilBolt();
/** the bolt for the foil stickers: dark like the sticker's text so it reads, with a bright foil glint sweeping through */
const stickerBolt = () => { const k = `sb${++foilBoltN}`; return `<svg class="ic sticker-bolt" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0008"/><stop offset=".38" stop-color="#2a0008"/><stop offset=".48" stop-color="#ff6aa0"/><stop offset=".52" stop-color="#fff3c8"/><stop offset=".62" stop-color="#2a0008"/><stop offset="1" stop-color="#2a0008"/><animateTransform attributeName="gradientTransform" type="translate" values="-1 -1;-1 -1;1 1" keyTimes="0;.6;1" dur="2.4s" repeatCount="indefinite"/></linearGradient></defs><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="url(#${k})"/></svg>`; };
/** the multiplier: "X2" in holographic foil, a bright sweep gliding across it and sparkles twinkling round it */
function boostX(b: LobbyBoost, cls = '') {
  const t = `X${b.x}`;
  const k = `bz${++boostSvgN}`;
  const w = 20 + t.length * 86;
  // little four-point sparkles that twinkle around the number
  const spark = (x: number, y: number, sz: number, d: number) => `<path class="bz-spark d${d}" d="M${x} ${y - sz}C${x + sz * 0.15} ${y - sz * 0.15} ${x + sz * 0.15} ${y - sz * 0.15} ${x + sz} ${y}C${x + sz * 0.15} ${y + sz * 0.15} ${x + sz * 0.15} ${y + sz * 0.15} ${x} ${y + sz}C${x - sz * 0.15} ${y + sz * 0.15} ${x - sz * 0.15} ${y + sz * 0.15} ${x - sz} ${y}C${x - sz * 0.15} ${y - sz * 0.15} ${x - sz * 0.15} ${y - sz * 0.15} ${x} ${y - sz}Z"/>`;
  const at = `x="${w - 8}" y="96" text-anchor="end"`;
  return `<span class="bst-stamp ${cls}${t.length > 2 ? ' long' : ''}"><svg class="bst-num" viewBox="-30 -24 ${w + 60} 166" aria-hidden="true">
    <defs>
      <!-- holographic foil: metallic bands of pink, violet, ice and mint with white highlights, drifting slowly -->
      <linearGradient id="${k}g" x1="0" y1="0" x2="1" y2="1" spreadMethod="reflect"><stop offset="0" stop-color="#fff1e6"/><stop offset=".12" stop-color="#ffb14d"/><stop offset=".26" stop-color="#ff6a1f"/><stop offset=".38" stop-color="#ff1f4b"/><stop offset=".48" stop-color="#ff7ab8"/><stop offset=".56" stop-color="#fff0f6"/><stop offset=".66" stop-color="#ffa13d"/><stop offset=".8" stop-color="#ff2a45"/><stop offset=".9" stop-color="#d9b8ff"/><stop offset="1" stop-color="#ff5a1f"/><animateTransform attributeName="gradientTransform" type="translate" values="0 0;.35 .2;0 0" dur="6s" repeatCount="indefinite"/></linearGradient>
      <linearGradient id="${k}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".44" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset=".56" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" values="-1 0;-1 0;1 0" keyTimes="0;.55;1" dur="2.8s" repeatCount="indefinite"/></linearGradient>
      <radialGradient id="${k}h"><stop offset="0" stop-color="#140806" stop-opacity=".75"/><stop offset=".6" stop-color="#140806" stop-opacity=".35"/><stop offset="1" stop-color="#140806" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="${w / 2 + 6}" cy="62" rx="${w / 2 + 26}" ry="70" fill="url(#${k}h)"/>
    <text class="bz-depth" ${at} dy="6" fill="#5a0a1c">${t}</text>
    <text class="bz-fill" ${at} fill="url(#${k}g)">${t}</text>
    <text class="bz-shine" ${at} fill="url(#${k}s)">${t}</text>
    ${spark(w + 14, 0, 10, 0)}${spark(-18, 30, 7, 1)}${spark(w * 0.5, -14, 6, 2)}${spark(w + 4, 120, 7, 3)}</svg></span>`;
}
/**
 * A storm over a whole card while a boost is on: thin forked strikes come down from the top edge every second or two
 * (sometimes two in quick succession), flicker, and light the card for a moment. Bolts are built like Power Monger's
 * (packages/engine/src/arcs.ts): midpoint-displaced zig-zags with forks, stroked as a soft glow, a colour and a white
 * core. One canvas per card, drawn only while it's on screen; none with reduced motion.
 */
type ZP = { x: number; y: number };
function zagged(a: ZP, b: ZP, jag: number, depth: number): ZP[] {
  let pts = [a, b];
  let amp = Math.hypot(b.x - a.x, b.y - a.y) * jag;
  for (let d = 0; d < depth; d++) {
    const next: ZP[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i]!, q = pts[i + 1]!;
      const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1;
      const off = (Math.random() - 0.5) * 2 * amp;
      next.push({ x: (p.x + q.x) / 2 + (-dy / l) * off, y: (p.y + q.y) / 2 + (dx / l) * off }, q);
    }
    pts = next;
    amp *= 0.55;
  }
  return pts;
}
const ZAP_COLORS = ['#ffb067', '#ff5a3d', '#ffd29a', '#ff3d6e'];
/** how a storm looks: bolt colours, the cloud's light, where bolts fall (share of the width) and the gap between them (s) */
type StormLook = { colors: string[]; cloud: [number, number, number]; core: string; zone: [number, number]; gap: [number, number]; sheet: number };
const BOOST_STORM: StormLook = { colors: ZAP_COLORS, cloud: [255, 196, 120], core: '#fff2e0', zone: [0.08, 0.92], gap: [0.9, 3.1], sheet: 0.25 };
/** the home hero: Power Monger's electric blue and violet, in the sky beside the art's character (never across it), now and then */
/** sports boosts: the holographic foil's colours (violet, ice blue), not the rakeback fire */
const HOLO_STORM: StormLook = { colors: ['#c9b6ff', '#a6e8ff', '#ffd1ee', '#8fe3ff'], cloud: [190, 180, 255], core: '#f4f0ff', zone: [0.1, 0.9], gap: [1.4, 3.6], sheet: 0.22 };
const HERO_STORM: StormLook = { colors: ['#8fe3ff', '#b49bff', '#6fd0ff', '#d7c9ff'], cloud: [170, 200, 255], core: '#eef8ff', zone: [0.06, 0.42], gap: [2.4, 6.5], sheet: 0.3 };
function stormOn(card: HTMLElement, look: StormLook = BOOST_STORM) {
  if (card.dataset.stormOn || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  card.dataset.stormOn = '1';
  const cv = document.createElement('canvas');
  cv.className = 'bst-storm';
  cv.setAttribute('aria-hidden', 'true');
  card.prepend(cv);
  const flash = document.createElement('i');
  flash.className = 'bst-flash';
  card.prepend(flash);
  // the charged sky between strikes: a slow electric pulse
  const charge = document.createElement('i');
  charge.className = 'bst-charge';
  card.prepend(charge);
  const ctx = cv.getContext('2d')!;
  // Power Monger's strike (packages/engine/src/backdrop.ts): a fractal bolt that tapers as it falls in five chunks,
  // forks into thinner fading branches (two levels deep), glows through a blur, lights the cloud where it leaves it,
  // and flickers on a fixed beat before fading
  type Seg = { pts: ZP[]; w: number; a: number };
  type Strike = { segs: Seg[]; x: number; t: number; color: string };
  const strikes: Strike[] = [];
  let W = 0, H = 0, dpr = 1, visible = true, last = performance.now(), next = 0.6, raf = 0, wake = 0;
  // the loop only runs while a bolt is on screen: between strikes it sleeps on a timer, so an idle card costs nothing
  // (it used to redraw and measure the card 60 times a second, which kept phones busy and warm)
  const run = () => {
    if (raf || !card.isConnected) return;
    clearTimeout(wake);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const sleep = (s: number) => {
    clearTimeout(wake);
    wake = window.setTimeout(() => ((next = 0), run()), Math.max(0, s) * 1000);
  };
  const ro = new ResizeObserver(() => (W = 0));
  ro.observe(card);
  const onVis = () => (card.isConnected ? !document.hidden && run() : document.removeEventListener('visibilitychange', onVis));
  document.addEventListener('visibilitychange', onVis);
  const size = () => {
    const rc = card.getBoundingClientRect();
    // light mode (phones): the glow is soft anyway, so drawing it at screen resolution x1 looks the same and costs far less
    dpr = LITE ? 1 : Math.min(2, devicePixelRatio || 1);
    W = rc.width;
    H = rc.height;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
  };
  const strike = (power = 1) => {
    const segs: Seg[] = [];
    const base = Math.max(1.8, W / 220) * (0.75 + 0.35 * power);
    const bolt = (a: ZP, angle: number, length: number, width: number, alpha: number, depth: number) => {
      const b = { x: a.x + Math.cos(angle) * length, y: a.y + Math.sin(angle) * length };
      const pts = zagged(a, b, 0.13, 7);
      const n = pts.length, chunks = 5;
      for (let k = 0; k < chunks; k++) {
        const t = 1 - k / chunks;
        segs.push({ pts: pts.slice(Math.floor((k * (n - 1)) / chunks), Math.floor(((k + 1) * (n - 1)) / chunks) + 1), w: width * (0.35 + 0.65 * t), a: alpha * (0.45 + 0.55 * t) });
      }
      if (depth <= 0) return;
      const forks = 1 + Math.floor(Math.random() * (depth > 1 ? 3 : 2));
      for (let f = 0; f < forks; f++) {
        const at = 0.12 + Math.random() * 0.6;
        const p = pts[Math.floor(at * (n - 1))]!;
        const side = Math.random() < 0.5 ? -1 : 1;
        bolt(p, angle + side * (0.3 + Math.random() * 0.55), length * (0.2 + Math.random() * 0.3) * (1 - at * 0.5), width * 0.5, alpha * 0.65, depth - 1);
      }
    };
    const x = W * (look.zone[0] + Math.random() * (look.zone[1] - look.zone[0]));
    bolt({ x, y: -H * 0.02 }, Math.PI / 2 + (Math.random() - 0.5) * 0.45, H * (0.85 + Math.random() * 0.3), base, 1, 3);
    strikes.push({ segs, x, t: 0, color: look.colors[Math.floor(Math.random() * look.colors.length)]! });
    run();
    flash.classList.remove('on', 'sheet');
    void flash.offsetWidth;
    flash.classList.add('on');
  };
  // the flicker: on, dip, on, dip, on, then a 0.55s fade (the same beats as the game)
  const flicker = (t: number) => (t < 0.05 ? 1 - (0.85 * t) / 0.05 : t < 0.09 ? 0.15 + (0.85 * (t - 0.05)) / 0.04 : t < 0.16 ? 1 - (0.7 * (t - 0.09)) / 0.07 : t < 0.2 ? 0.3 + (0.6 * (t - 0.16)) / 0.04 : t < 0.75 ? 0.9 * (1 - (t - 0.2) / 0.55) : 0);
  const cloud = (t: number) => (t < 0.06 ? 0.9 - (0.6 * t) / 0.06 : t < 0.11 ? 0.3 + (0.5 * (t - 0.06)) / 0.05 : t < 0.91 ? 0.8 * (1 - (t - 0.11) / 0.8) ** 2 : 0);
  const io = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) run();
  });
  io.observe(card);
  const path = (pts: ZP[]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j]!.x, pts[j]!.y);
  };
  const frame = (now: number) => {
    raf = 0;
    if (!card.isConnected) {
      io.disconnect();
      ro.disconnect();
      clearTimeout(wake);
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // off screen or in a background tab: stop; coming back on screen starts it again
    if (!visible || document.hidden) return;
    if (!W) size();
    next -= dt;
    if (next <= 0) {
      if (Math.random() < look.sheet) {
        // sheet lightning: the cloud lights up with no bolt to be seen
        flash.classList.remove('on', 'sheet');
        void flash.offsetWidth;
        flash.classList.add('on', 'sheet');
      } else {
        strike(0.85 + Math.random() * 0.15);
        // a storm: often a second strike right behind the first, sometimes a third
        if (Math.random() < 0.45) setTimeout(() => strike(0.7), 140 + Math.random() * 220);
        if (Math.random() < 0.15) setTimeout(() => strike(0.55), 420 + Math.random() * 300);
      }
      next = look.gap[0] + Math.random() * (look.gap[1] - look.gap[0]);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let i = strikes.length - 1; i >= 0; i--) {
      const s = strikes[i]!;
      s.t += dt;
      if (s.t > 0.95) {
        strikes.splice(i, 1);
        continue;
      }
      // the cloud lights up where the bolt leaves it
      const ca = cloud(s.t);
      if (ca > 0) {
        const g = ctx.createRadialGradient(s.x, 0, 0, s.x, 0, Math.min(W * 0.4, H * 0.95));
        g.addColorStop(0, `rgba(${look.cloud.join(', ')}, ${0.5 * ca})`);
        g.addColorStop(1, `rgba(${look.cloud.join(', ')}, 0)`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      const k = flicker(s.t);
      if (k <= 0) continue;
      // glow: wide and blurred
      ctx.filter = `blur(${Math.max(4, W / 90)}px)`;
      for (const sg of s.segs) {
        path(sg.pts);
        ctx.globalAlpha = 0.5 * sg.a * k;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = sg.w * 12;
        ctx.stroke();
      }
      ctx.filter = `blur(${Math.max(1.5, W / 300)}px)`;
      for (const sg of s.segs) {
        path(sg.pts);
        ctx.globalAlpha = 0.7 * sg.a * k;
        ctx.strokeStyle = look.core;
        ctx.lineWidth = sg.w * 4;
        ctx.stroke();
      }
      ctx.filter = 'none';
      // the bolt: a coloured stroke, then the white core
      for (const sg of s.segs) {
        path(sg.pts);
        ctx.globalAlpha = 0.8 * sg.a * k;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = sg.w * 2.6;
        ctx.stroke();
        ctx.globalAlpha = Math.min(1, 1.2 * sg.a * k);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = sg.w * 1.25;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // keep going while a bolt is still fading; otherwise the canvas is clear, so sleep until the next strike
    if (strikes.length) raf = requestAnimationFrame(frame);
    else sleep(next);
  };
  run();
}
/** start the storm on every boosted card on the page that hasn't got one yet */
const zapAll = (root: ParentNode = document) => root.querySelectorAll<HTMLElement>('[data-storm="1"]').forEach((el) => stormOn(el));
/** a banner for Home and Casino: the art (the rakeback coins), the multiplier stamped over it, the name, the countdown */
function boostCard(b: LobbyBoost) {
  const live = boostLive(b);
  // the same as the boost pop-up's header: holographic sticker, the name big, the clock, X2 on the art, and a storm
  // every boost banner gets the storm, coming up or running: the card we built for the supercharged rakeback
  return `<article class="gbn-card gbn-boost bst-card k-${b.kind}" data-storm="1" data-boost-open="${esc(b.id)}" tabindex="0" aria-label="${esc(b.name)}: ${esc(boostLine(b))}">
    <img class="gbn-art" src="${esc(boostArt(b))}" alt="" decoding="async"><i class="bst-shade" aria-hidden="true"></i>${boostX(b)}
    <div class="bst-copy"><span class="ob-sticker">${stickerBolt()}${live ? `${boostKindL(b)} supercharged` : b.repeat ? `${boostKindL(b)} · ${esc(boostSchedule(b).split(',')[0]!)}` : `${boostKindL(b)} · coming up`}</span>
      <b class="bst-title">${esc(b.name)}</b>
      <span class="bsp-clock">${svg('clock')}<span data-bst-t="${esc(b.id)}">${boostWhen(b)}</span></span></div></article>`;
}
const boostBanners = () => boostsNow().map(boostCard).join('');
/** the boost pop-up: built like the free-spins pop-up (foil art header, one line, one action), with the multiplier
 *  stamped on the coins and a bar that runs down with the time left */
function boostOpen(id: string) {
  const b = boosts.find((x) => x.id === id);
  if (!b) return;
  const live = boostLive(b);
  const one = b.games.length === 1 ? b.games[0]! : null;
  const { panel, close } = modal(`<div class="ob-spins bsp">
      <div class="ob-spins-art ob-foil bsp-art${live ? ' on' : ''}" data-storm="${live ? 1 : 0}"><i class="ob-art-fade" aria-hidden="true"></i>${FOIL}
        ${boostX(b, 'bsp-x')}
        <div class="ob-art-c"><span class="ob-sticker">${stickerBolt()}${live ? `${boostKindL(b)} supercharged` : `${boostKindL(b)} · coming up`}</span><b class="vmx-big">${esc(b.name)}</b><span class="bsp-clock">${svg('clock')}<span data-bst-t="${esc(b.id)}">${boostWhen(b)}</span></span></div></div>
      <div class="ob">
        <p class="ob-sub">${esc(boostLine(b))}${b.games.length > 1 ? `: ${esc(b.games.map((x) => x.name).join(', '))}` : ''}.</p>
        <div class="bsp-time"><span>${live ? `Ends at ${hhmm(b.endsAt)}` : `${hhmm(b.startsAt)} to ${hhmm(b.endsAt)}`}</span><b data-bst-t="${esc(b.id)}">${boostWhen(b)}</b><i class="bsp-bar"><i data-bst-bar="${esc(b.id)}" style="width:${100 - boostDone(b)}%"></i></i></div>
        <button class="ob-go" data-bst-go>${one ? `Play ${esc(one.name)}` : 'Play now'}</button><button class="ob-ghost" data-bst-no>Close</button>
      </div></div>`, { sheet: true });
  panel.classList.add('ob-panel', 'ob-panel-spins', 'bsp-panel');
  foilLight(panel.querySelector<HTMLElement>('.ob-foil'));
  setTimeout(() => zapAll(panel), 450);
  const art = panel.querySelector<HTMLElement>('.bsp-art')!;
  // set from code: the page's security policy drops inline style attributes
  art.style.setProperty('--art', `url("${new URL(boostArt(b), location.href).href}")`);
  art.addEventListener('pointermove', (e) => {
    const r = art.getBoundingClientRect();
    art.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    art.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  });
  panel.querySelector('[data-bst-no]')!.addEventListener('click', close);
  panel.querySelector('[data-bst-go]')!.addEventListener('click', () => {
    close();
    if (one) return void launch(one.id, state.mode);
    if (state.view !== 'home') {
      state.view = 'home';
      state.nav = navFor('home');
      renderContent();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
/** 23:57:26 to the end (running) or to the start (coming up) */
function boostClock(b: LobbyBoost, now = Date.now()) {
  const s = Math.max(0, Math.floor(((now < b.startsAt ? b.startsAt : b.endsAt) - now) / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
/** how much of a running boost has gone (0 before it starts) */
const boostDone = (b: LobbyBoost, now = Date.now()) => (now < b.startsAt ? 0 : Math.min(100, ((now - b.startsAt) / (b.endsAt - b.startsAt)) * 100));
/** once per boost window: a note in the bell, and a toast when it starts (or when they arrive while it's on) */
function boostNotify(b: LobbyBoost) {
  if (!signedIn()) return;
  const key = `slotzi.bst.${b.id}.${b.startsAt}`;
  if (boostLive(b)) {
    addNote({ id: `boost-${b.id}-${b.startsAt}`, kind: 'promo', title: `${b.name} is on`, body: `${boostLine(b)} until ${hhmm(b.endsAt)}.`, go: `data-boost-open="${b.id}"` });
    let seen = '';
    try {
      seen = sessionStorage.getItem(key) ?? '';
      sessionStorage.setItem(key, '1');
    } catch {
      /* private mode */
    }
    if (!seen) toast(`${boostLine(b)} until ${hhmm(b.endsAt)}.`, 'ok', { title: `${b.name} is on`, action: { label: 'See it', run: () => boostOpen(b.id) } });
  } else if (b.startsAt - Date.now() < 2 * 3_600_000) {
    addNote({ id: `boost-soon-${b.id}-${b.startsAt}`, kind: 'promo', title: `${b.name} starts at ${hhmm(b.startsAt)}`, body: `${boostLine(b)} for ${boostFor(b.endsAt - b.startsAt)}.`, go: `data-boost-open="${b.id}"` });
  }
}
/** every second: countdowns; when a boost starts or ends, the banners, the header chip and Rewards catch up */
function boostTick(force = false) {
  const now = Date.now();
  const list = boostsNow(now);
  const sig = list.map((b) => `${b.id}:${b.startsAt}:${boostLive(b, now) ? 1 : 0}`).join('|');
  if (force || sig !== boostSig) {
    boostSig = sig;
    boostsSoon(now).forEach(boostNotify);
    if (!current) renderPromos();
    const pop = document.querySelector<HTMLElement>('[data-rw-pop]');
    if (pop && !pop.hidden) {
      renderRewards();
      zapAll(pop);
    }
  }
  document.querySelectorAll<HTMLElement>('[data-bst-clock]').forEach((el) => {
    const b = boosts.find((x) => x.id === el.dataset.bstClock);
    if (b) el.textContent = boostClock(b, now);
  });
  document.querySelectorAll<HTMLElement>('[data-bst-bar]').forEach((el) => {
    const b = boosts.find((x) => x.id === el.dataset.bstBar);
    if (b) el.style.width = `${100 - boostDone(b, now)}%`;
  });
  document.querySelectorAll<HTMLElement>('[data-bst-t]').forEach((el) => {
    const b = boosts.find((x) => x.id === el.dataset.bstT);
    if (b) el.textContent = boostWhen(b, now);
  });
  // the Rewards (gift) button: while a boost runs it shows a bolt and the time left, with a little storm in it
  const on = list.filter((b) => boostLive(b, now)).sort((a, z) => z.x - a.x)[0];
  document.querySelectorAll<HTMLElement>('.hg-btn.gift[data-rewards]').forEach((g) => {
    let tag = g.querySelector<HTMLElement>('.gift-bst');
    if (!on) {
      if (tag) {
        tag.remove();
        g.classList.remove('boosted');
        g.querySelectorAll('.bst-storm, .bst-flash').forEach((x) => x.remove());
        delete g.dataset.stormOn;
        delete g.dataset.storm;
      }
      return;
    }
    if (!tag) {
      g.insertAdjacentHTML('beforeend', `<span class="gift-bst">${foilBolt()}<b></b></span>`);
      tag = g.querySelector<HTMLElement>('.gift-bst')!;
      g.classList.add('boosted');
    }
    tag.querySelector('b')!.textContent = boostLeft(on.endsAt - now);
    g.setAttribute('aria-label', `Rewards. ${on.name}: ${boostLine(on)}, ${boostWhen(on, now)}`);
  });
  // the phone's Rewards button (bottom bar): no room for the clock, so a small holographic bolt on the gift
  document.querySelectorAll<HTMLElement>('.mnav [data-rewards]').forEach((g) => {
    const tag = g.querySelector('.mn-bst');
    if (!on) {
      if (tag) {
        tag.remove();
        g.classList.remove('boosted');
        g.setAttribute('aria-label', 'Rewards');
      }
      return;
    }
    if (!tag) {
      g.insertAdjacentHTML('beforeend', `<span class="mn-bst" aria-hidden="true">${foilBolt()}</span>`);
      g.classList.add('boosted');
    }
    g.setAttribute('aria-label', `Rewards. ${on.name}: ${boostLine(on)}, ${boostWhen(on, now)}`);
  });
  document.querySelectorAll<HTMLElement>('[data-boost-chip]').forEach((c) => (c.hidden = true));
}
setInterval(() => boostTick(), 1000);

// ------------------------------------------------------------------ What's new
// Announcements from the back office (Marketing → What's new): the newest one this player hasn't seen, for their
// audience, from the last 30 days, shown once as a pop-up. Never over a game, another pop-up or a reveal.
// `?news=<id>` previews one from the back office (shown even if seen, and not marked seen).
const NEWS_KEY = 'slotzi.news.seen';
const newsSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(NEWS_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};
let newsTimer: ReturnType<typeof setTimeout> | undefined;
let newsShown = '';
/** announcements that ship with the site: shown once to everyone after the release that adds them (on top of the
 *  back office's own; one there with the same id replaces it) */
const BUILT_IN_NEWS: NonNullable<Content['news']> = [
  { id: 'bet-stacks-launch', on: true, title: 'New: Bet Stacks', body: 'A stack of picks made for you, from the teams and leagues you bet on. Each one is boosted for 12 seconds: add it or swipe it away. There are free bets on our games in there too.', image: 'art/banners/bet-stacks-news.jpg', cta: 'Open Bet Stacks', link: 'view:betstacks', audience: 'all', at: Date.UTC(2026, 11, 22, 22) },
];
function nextNews(force?: string) {
  const own = content.news ?? [];
  const all = [...BUILT_IN_NEWS.filter((b) => !own.some((n) => n.id === b.id)), ...own];
  if (force) return all.find((n) => n.id === force);
  const seen = new Set(newsSeen());
  const who = signedIn() ? 'players' : 'visitors';
  return all
    .filter((n) => n.on && !seen.has(n.id) && n.id !== newsShown && (n.audience === 'all' || n.audience === who) && Date.now() - n.at < 30 * 86_400_000)
    .sort((a, b) => b.at - a.at)[0];
}
function maybeNews(delay = 4000) {
  clearTimeout(newsTimer);
  newsTimer = setTimeout(() => {
    const force = new URLSearchParams(location.search).get('news') ?? undefined;
    const n = nextNews(force);
    if (!n || (force && newsShown === n.id)) return;
    // one pop-up at a time: wait for the game, the open pop-up, the pack or raffle stage, or a tour to finish
    if (current || document.querySelector('body > .modal, .pk-ov, .gt') || document.body.classList.contains('rz-on')) return maybeNews(15_000);
    showNews(n, !!force);
  }, delay);
}
function showNews(n: NonNullable<Content['news']>[number], preview: boolean) {
  newsShown = n.id;
  const img = /^https:/.test(n.image) ? n.image : `./${n.image.replace(/^\//, '')}`;
  const markSeen = () => {
    if (!preview) localStorage.setItem(NEWS_KEY, JSON.stringify([...new Set([...newsSeen(), n.id])].slice(-50)));
  };
  const { panel, close } = modal(
    `<div class="wn">
      <div class="wn-art"><img src="${esc(img)}" alt=""><span class="gbn-badge k-new wn-badge">${svg('new')}New</span></div>
      <div class="wn-body"><h2>${esc(n.title)}</h2><p>${esc(n.body)}</p>
        <div class="lo-btns"><button class="lo-cancel" data-wn-later>Later</button><button class="lo-go" data-wn-go>${esc(n.cta)}</button></div>
      </div>
    </div>`,
    { sheet: true, onClose: markSeen },
  );
  panel.classList.add('lo-panel', 'wn-panel');
  panel.querySelector('[data-wn-later]')!.addEventListener('click', close);
  panel.querySelector('[data-wn-go]')!.addEventListener('click', () => {
    close();
    openLink(n.link);
  });
}

/** what the back office last set for the lobby (content, brand, games); a change reloads them in place */
let siteRev = '';
let sitePending = false;
async function refreshSite() {
  // never under a player's feet: in a game, the lobby catches up when they come back
  if (current) return void (sitePending = true);
  sitePending = false;
  try {
    const [d, ct] = await Promise.all([
      state.api.call<{ studio: string; brand?: Brand; currencies: string[]; games: LobbyGame[] }>('lobby', 'games', { playerId: state.player }),
      state.api.call<Content>('lobby', 'content').catch(() => null),
    ]);
    if (ct) content = ct;
    maybeNews();
    void loadBoosts();
    if (d.brand) {
      applyBrand(d.brand, './');
      const mk = d.brand.mark ?? d.brand.logo;
      state.mark = /^(data:|https?:)/.test(mk) ? mk : `./${mk}`;
      state.logo = /^(data:|https?:)/.test(d.brand.logo) ? d.brand.logo : `./${d.brand.logo}`;
    // the logo as a CSS value too: Bet Stacks' tickets behind wear it as a card back
    document.documentElement.style.setProperty('--brand-logo', `url("${new URL(state.logo, document.baseURI).href}")`);
    }
    state.games = d.games.sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || scratchLast(a) - scratchLast(b) || b.releasedAt.localeCompare(a.releasedAt));
    $('[data-feed]').hidden = content.feed?.on === false || isSports(state.view);
    renderFooter();
    renderTop();
    if (!document.querySelector('body > .modal')) renderContent();
  } catch {
    /* next minute */
  }
}

/**
 * The heartbeat while the page is open and in view: where the player is (page or game) and on what, so staff can
 * see who is on the site right now. Once a minute, and straight away when they move; nothing while the tab is hidden.
 */
let lastPing = '';
let lastPingAt = 0;
function ping(force = false) {
  if (!state.player || !state.api || document.hidden) return;
  const data = { view: state.view, gameId: current?.gameId ?? '', device: matchMedia('(max-width: 767px)').matches ? 'phone' : 'desktop' };
  const key = JSON.stringify(data);
  if (!force && key === lastPing && Date.now() - lastPingAt < 55_000) return;
  lastPing = key;
  lastPingAt = Date.now();
  void state.api
    .call<{ ok: boolean; survey?: string | null; tours?: { id: string; name: string; startsAt: number; endsAt: number }[] }>('lobby', 'ping', { playerId: state.player, data })
    .then((r) => {
      for (const t of r?.tours ?? []) tourNudge(t);
      // a survey sent while they're here: fetch it and offer it (it waits until they're out of a game)
      if (r?.survey && survey?.id !== r.survey) void loadSurvey();
      if (sitePending && !current) void refreshSite();
    })
    .catch(() => undefined);
}
// a hidden tab doesn't count as time on the site, so it doesn't beat; it beats again the moment it's seen (below)
setInterval(() => !document.hidden && ping(), 15_000);
/** usernames used to be kept only in this browser: send one the server hasn't got (once), so races, chat and the
 *  back office all show the same name; if someone else has it now, keep the server's */
setTimeout(() => {
  if (!signedIn() || !prefs.nick || store.get('nickSynced', '') === prefs.nick || !state.api) return;
  void state.api
    .call<{ name: string }>('lobby', 'setName', { playerId: state.player, name: prefs.nick })
    .then((r) => store.set('nickSynced', r.name))
    .catch(() => store.set('nickSynced', prefs.nick));
}, 3000);
/** a link from the back office: a page, a game, or an outside address (new tab) */
function openLink(l: string) {
  if (l.startsWith('https://')) return void window.open(l, '_blank', 'noopener');
  if (l === 'view:betstacks') return void openBetStack();
  if (l.startsWith('game:')) return void launch(l.slice(5), state.mode);
  if (l.startsWith('view:')) {
    state.view = l.slice(5);
    renderContent();
  }
}
/** messages the team sent this player from the back office: into the bell, and a pop-up when it lands while they're here */
let inboxBusy = false;
async function checkInbox() {
  if (!state.player || !state.api || !signedIn() || document.hidden || inboxBusy) return;
  inboxBusy = true;
  try {
    const since = Number(store.get(nk('inboxAt'), '0'));
    const r = await state.api.call<{ rows: { id: string; at: number; title: string; body: string; link?: string; kind?: 'team' | 'tip' | 'mention' | 'raffle' | 'release' | 'tour' | 'gift' }[] }>('lobby', 'inbox', { playerId: state.player, since });
    if (!r.rows.length) return;
    const goOf = (l?: string) => (!l ? undefined : l === 'view:chat' ? 'data-xp-open="chat"' : l === 'view:betstacks' ? 'data-sb-stack' : l === 'view:raffle-draw' ? 'data-rf-watch' : l.startsWith('game:') ? `data-play="${esc(l.slice(5))}"` : l.startsWith('view:') ? `data-view="${esc(l.slice(5))}"` : undefined);
    for (const m of [...r.rows].reverse()) {
      addNote({ id: m.id, kind: m.kind === 'tip' ? 'deposit' : m.kind === 'mention' ? 'friend' : m.kind === 'raffle' ? 'promo' : m.kind === 'release' ? 'release' : m.kind === 'tour' ? 'tour' : m.kind === 'gift' ? 'spins' : 'team', title: m.title, body: m.body, at: m.at, go: goOf(m.link) });
      if (m.kind === 'tip') void refreshBalance();
      if (m.kind === 'raffle') {
        void loadRaffle();
        // the 5-minute call has its own toast (the hour-before reminder shows as a normal one); a win rolls the balance up
        if (/draws in 5 minutes/.test(m.title)) continue;
        if (/won/.test(m.title)) void refreshBalance();
      }
      // the first time it's seen here, it pops up (an https link opens in a new tab)
      toast(m.body, 'info', {
        title: m.title,
        ms: 9000,
        action: m.link === 'view:chat' ? { label: 'Open chat', run: () => document.querySelector<HTMLElement>('[data-xp-open="chat"]')?.click() } : m.link === 'view:raffle-draw' ? { label: 'See the draw', run: () => void openRaffleDraw() } : m.link ? { label: m.link.startsWith('game:') ? 'Play' : 'Open', run: () => openLink(m.link!) } : undefined,
      });
    }
    store.set(nk('inboxAt'), String(Math.max(...r.rows.map((m) => m.at))));
  } catch {
    /* next time */
  } finally {
    inboxBusy = false;
  }
}
setInterval(() => !document.hidden && void checkInbox(), 12_000);
document.addEventListener('visibilitychange', () => void checkInbox());
setTimeout(() => void checkInbox(), 2500);
document.addEventListener('visibilitychange', () => ping(true));
// a click on any promotion banner, whichever way it then goes
document.addEventListener('click', (e) => {
  const c = (e.target as Element | null)?.closest?.<HTMLElement>('.gbn-card');
  if (c) crm('promo.clicked', { page: bannerKey, target: c.dataset.game ?? c.dataset.play ?? c.dataset.view ?? c.getAttribute('href') ?? '' });
}, true);
/** Casino → Tournaments: every tournament as a tile, live first; a tile opens the tournament (no trip to Promotions) */
let ctFilter: 'all' | 'free' | 'cash' = 'all';
function casinoTours() {
  const list = tours();
  if (!list) {
    void loadTours().then(() => state.view === 'tourneys' && renderContent());
    return `<section class="ct"><div class="ct-h"><h2>${svg('trophy')}Tournaments</h2></div><div class="tp-grid">${'<div class="tc2 sk"><div class="tc2-art"></div><div class="tc2-b"><i></i><i></i><i></i></div></div>'.repeat(6)}</div></section>`;
  }
  const order: Record<string, number> = { live: 0, upcoming: 1, finished: 2 };
  const open = list.filter((t) => t.state !== 'finished');
  const shown = open.filter((t) => (ctFilter === 'free' ? t.kind === 'freeroll' : ctFilter === 'cash' ? t.kind !== 'freeroll' : true)).sort((a, b) => (order[a.state] ?? 3) - (order[b.state] ?? 3));
  const n = (k: typeof ctFilter) => open.filter((t) => (k === 'free' ? t.kind === 'freeroll' : k === 'cash' ? t.kind !== 'freeroll' : true)).length;
  const chips = ([['all', 'All'], ['free', 'Freerolls'], ['cash', 'Cash tournaments']] as const)
    .map(([k, l]) => `<button role="tab" aria-selected="${k === ctFilter}" class="${k === ctFilter ? 'on' : ''}" data-ct-f="${k}">${l}<small>${n(k)}</small></button>`)
    .join('');
  return `<section class="ct"><div class="ct-h"><div><h2>${svg('trophy')}Tournaments</h2><p>Everyone starts level on tournament credits. The top 10 by profit share the pool.</p></div><div class="tp-chips ct-chips" role="tablist">${chips}</div></div>${
    shown.length ? `<div class="tp-grid ct-grid">${shown.map(tourCard).join('')}</div>` : `<p class="pl-empty">No ${ctFilter === 'free' ? 'freerolls' : ctFilter === 'cash' ? 'cash tournaments' : 'tournaments'} right now. New ones open every day.</p>`
  }</section>`;
}
function renderContent() {
  // the activity feed sits under every page but Sports (no bets to show there yet)
  document.querySelector<HTMLElement>('[data-feed]')?.toggleAttribute('hidden', content.feed?.on === false || isSports(state.view));
  // the Betslip's way in (the dock icon, the desktop bar) shows on Sports, and on Home once it holds picks
  document.querySelector('.mnav .mp-slip')?.toggleAttribute('hidden', !isSports(state.view) && !(state.view === 'start' && slipSize() > 0));
  document.querySelector('.bs-bar')?.toggleAttribute('hidden', !isSports(state.view) && !(state.view === 'start' && slipSize() > 0));
  // a new page always opens at the top
  if (state.view !== shownView) {
    if (goingBack) goingBack = false;
    else if (shownView) viewTrail = [...viewTrail.filter((v) => v !== state.view), shownView].slice(-12);
    shownView = state.view;
    crm('page.viewed', { view: state.view });
    // signed out: what visitors look at (Insights → Visitors)
    if (!signedIn()) void state.api?.call('lobby', 'visitPage', { data: { view: state.view } }).catch(() => undefined);
    queueMicrotask(() => ping());
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.querySelectorAll<HTMLElement>('[data-content], main').forEach((el) => (el.scrollTop = 0));
    // a new page eases in (a short fade and rise), so moving page to page never just snaps
    const box = document.querySelector<HTMLElement>('[data-content]');
    if (box && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.classList.remove('page-in');
      void box.offsetWidth;
      box.classList.add('page-in');
    }
  }
  // sports/my-bets only forwards to the account's My Bets, so Close goes back to the page before it
  if (!['bets', 'txs', 'settings', 'sports/my-bets'].includes(state.view)) lastBrowse = state.view;
  syncUrl();
  applyMeta();
  renderSeo();
  queueMicrotask(syncDock);
  requestAnimationFrame(() => markLoaded());
  syncHero();
  syncBanners();
  const q = state.q.trim().toLowerCase();
  $$('[data-view]').forEach((b) => b.classList.toggle('on', !q && b.dataset.view === state.view));
  if ($('[data-nav-panel]').childElementCount) renderNav();
  const live = state.games.filter((g) => g.status === 'live');
  // the VIP Club is a page of its own: no promo banners, search or category tabs above it
  const promo = PROMO_VIEWS.has(state.view);
  document.body.classList.toggle('page-promo', !q && (promo || state.view === 'raffle' || state.view === 'refer'));
  $$('.ptabs [data-view-tab]').forEach((b) => b.classList.toggle('on', !q && b.dataset.viewTab === state.view));
  // the pill for this page in view (the bar scrolls sideways)
  requestAnimationFrame(() => document.querySelector('.ptabs .on')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' as ScrollBehavior }));
  document.body.classList.toggle('page-sports', !q && isSports(state.view));
  document.body.classList.toggle('page-vip', !q && (isSports(state.view) || state.view === 'vip' || state.view === 'raffle' || state.view === 'refer' || state.view === 'packs' || state.view === 'bets' || state.view === 'txs' || state.view === 'guides' || state.view.startsWith('guide-') || !!promo));
  if (!q && state.view === 'settings') {
    document.body.classList.add('page-vip');
    $('[data-content]').innerHTML = settingsPage();
    bindSettings($('[data-content]'));
    return;
  }
  if (!q && (state.view === 'bets' || state.view === 'txs')) {
    $('[data-content]').innerHTML = accountPage(state.view);
    return;
  }
  if (!q && isSports(state.view)) {
    if (sbOpen()) renderSportsbook(state.view, $('[data-content]'));
    else {
      $('[data-content]').innerHTML = sportsPage();
      bindSports();
    }
    return;
  }
  if (!q && state.view === 'refer') {
    $('[data-content]').innerHTML = referPage();
    bindRefer($('[data-content]'));
    return;
  }
  if (!q && state.view === 'tourneys') {
    $('[data-content]').innerHTML = casinoTours();
    return;
  }
  if (!q && state.view === 'races') {
    $('[data-content]').innerHTML = racePage();
    return;
  }
  if (!q && state.view === 'tournaments') {
    $('[data-content]').innerHTML = tourPage();
    return;
  }
  if (!q && state.view === 'raffle') {
    $('[data-content]').innerHTML = rafflePage();
    return;
  }
  if (!q && promo) {
    $('[data-content]').innerHTML = promosPage(state.view);
    return;
  }
  if (!q && state.view === 'vip' && LOYALTY_UI) {
    $('[data-content]').innerHTML = vipPage();
    vipPageKey = vipKey();
    return;
  }
  if (!q && state.view === 'packs') {
    $('[data-content]').innerHTML = packsPage();
    bindShop($('[data-content]'));
    return;
  }
  document.body.classList.toggle('page-guide', !q && (state.view === 'guides' || state.view.startsWith('guide-')));
  if (!q && state.view === 'guides') {
    $('[data-content]').innerHTML = guidesPage();
    return;
  }
  if (!q && state.view.startsWith('guide-')) {
    const gd = guideOf(state.view);
    $('[data-content]').innerHTML = gd ? guidePage(gd) : `<div class="empty">That guide has moved. <button class="lnk" data-view="guides">See all guides</button></div>`;
    return;
  }
  document.body.classList.toggle('page-start', !q && state.view === 'start');
  if (!q && state.view === 'start') {
    $('[data-content]').innerHTML = landingPage();
    bindShop($('[data-content]'));
    homeCharts();
    return;
  }
  if (!q && (state.view === 'home' || state.view === 'start')) {
    // Continue Playing first (signed in, once you've played), then the Casino carousels in the order the back office
    // set (Lobby content); scratch cards last in the automatic ones
    $('[data-content]').innerHTML = continueRow() + content.casinoRows.filter((r) => r.on).map((r) => casinoRow(r, live)).join('');
    bindShop($('[data-content]'));
    updateArrows();
    return;
  }
  const list = state.games.filter((g) => (q ? g.name.toLowerCase().includes(q) || g.tags.some((t) => t.includes(q)) : inView(g, state.view)));
  // Continue Playing: the game you played last comes first
  if (state.view === 'recent' && !q) list.sort((a, b) => state.recent.indexOf(a.id) - state.recent.indexOf(b.id));
  if (state.view === 'trending' && !q) list.splice(0, list.length, ...trendingOrder(list.filter((g) => g.status === 'live')));
  const head = q ? `Results for “${esc(state.q)}”` : esc(viewLabel(state.view));
  const empty = state.view === 'favourites' && !q ? 'Tap the heart on a game to keep it here.' : state.view === 'recent' && !q ? 'Games you play show up here.' : 'No games match.';
  $('[data-content]').innerHTML = `<section class="all">
    <div class="row-h"><h2>${svg(q ? 'search' : viewIcon(state.view), 'ic row-ic')}${head}<small>${list.length}</small></h2></div>
    ${list.length ? `<div class="grid">${list.map(tile).join('')}</div>` : `<div class="empty">${empty}</div>`}
  </section>`;
}

function updateArrows() {
  $$('.row').forEach((r) => {
    const t = r.querySelector<HTMLElement>('.track, .lp-themes, .lp-rw, .lp-pr');
    if (!t) return;
    const over = t.scrollWidth > t.clientWidth + 4;
    r.classList.toggle('scrolls', over);
  });
}

// ------------------------------------------------------------------ search (Stake-style overlay)
/** the site's own pages, found by what people type ("raffle", "tickets", "refer a friend", "withdraw"), each a direct link */
const SX_PAGES: { label: string; sub: string; icon: string; act: string; keys: string }[] = [
  { label: 'Weekly Raffle', sub: "Tickets for this week's draw", icon: 'ticket', act: 'data-view="raffle"', keys: 'raffle raffles ticket tickets draw lottery weekly prize' },
  { label: 'Races', sub: 'The Daily Race leaderboard', icon: 'races', act: 'data-view="races"', keys: 'race races daily race leaderboard wager prize' },
  { label: 'Tournaments', sub: 'Compete on a game for a prize pool', icon: 'trophy', act: 'data-view="tournaments"', keys: 'tournament tournaments compete leaderboard prize' },
  { label: 'Booster Packs', sub: 'Open packs for free spins and prizes', icon: 'buy', act: 'data-view="packs"', keys: 'booster packs pack packs cards open free spins free bets' },
  { label: 'VIP Club', sub: 'Levels, rakeback and a personal host', icon: 'trophy', act: 'data-view="vip"', keys: 'vip club level levels rakeback host loyalty tiers' },
  { label: 'Rewards', sub: 'Daily Bonus, reloads and cash drops', icon: 'gift', act: 'data-rewards', keys: 'rewards reward bonus bonuses daily bonus reload cash drop claim' },
  { label: 'Daily Missions', sub: 'A new mission every day, a chest on Sunday', icon: 'target', act: 'data-missions', keys: 'missions mission chest daily tasks challenges' },
  { label: 'Refer-A-Friend', sub: 'Invite friends and earn commission', icon: 'refer', act: 'data-refer', keys: 'refer referral referrals friend friends invite commission affiliate refer a friend' },
  { label: 'All Promotions', sub: 'Every offer running now', icon: 'promos', act: 'data-view="promos"', keys: 'promotions promotion promos promo offers offer deals bonus' },
  { label: 'My Bets', sub: 'Your casino and sports bets', icon: 'bets', act: 'data-view="bets"', keys: 'my bets bets bet history betslip sports bets' },
  { label: 'Wallet', sub: 'Deposit, withdraw or buy crypto', icon: 'wallet', act: 'data-wallet', keys: 'wallet deposit deposits withdraw withdrawal withdrawals balance crypto buy crypto cashier' },
  { label: 'Transactions', sub: 'Deposits, withdrawals and bonuses', icon: 'txs', act: 'data-view="txs"', keys: 'transactions history deposits withdrawals payments' },
  { label: 'Favourites', sub: 'Games you’ve liked', icon: 'heart', act: 'data-view="favourites"', keys: 'favourites favorites liked saved' },
  { label: 'Chat', sub: 'Talk to other players, catch the rain', icon: 'chat', act: 'data-xp-open="chat"', keys: 'chat rain community' },
  { label: 'Settings', sub: 'Account, security and limits', icon: 'settings', act: 'data-view="settings"', keys: 'settings account profile password security 2fa limits responsible gambling self exclusion' },
  { label: 'Live Support', sub: 'Talk to the team', icon: 'support', act: 'data-support', keys: 'support help live chat contact problem' },
];
/** a search word matches a page or promotion when one of its words starts with it ("ref" finds Refer-A-Friend) */
const sxFold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sxHits = (text: string, words: string[]) => { const ws = sxFold(text).split(/[^a-z0-9]+/); return words.every((w) => ws.some((x) => x.startsWith(w))); };
let sxClose: (() => void) | null = null;
function openSearch() {
  if (sxClose) return;
  walletDrop(false);
  $('[data-rw-pop]').hidden = true;
  $('[data-hpop]').hidden = true;
  syncHeaderPop();
  setSide(false);
  const wrap = document.createElement('div');
  wrap.className = 'sx';
  wrap.innerHTML = `<div class="sx-bg" data-sx-close></div>
    <div class="sx-panel" role="dialog" aria-modal="true" aria-label="Search games">
      <div class="sx-top"><label class="sx-in">${svg('search')}<input data-sxq placeholder="Search Games, Sports, Teams, Promotions" autocomplete="off" spellcheck="false" enterkeyhint="search"></label><button class="sx-x" data-sx-close aria-label="Close search">${svg('close')}</button></div>
      <div class="sx-body" data-sx-body></div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('sx-open');
  requestAnimationFrame(() => wrap.classList.add('open'));
  const input = wrap.querySelector<HTMLInputElement>('[data-sxq]')!;
  const body = wrap.querySelector<HTMLElement>('[data-sx-body]')!;
  const live = state.games.filter((g) => g.status === 'live');
  const day = Math.floor(Date.now() / 86_400_000);
  const hash = (id: string) => [...(id + day)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    if (q.length >= 2) {
      const words = sxFold(q).split(/\s+/).filter(Boolean);
      // casino games, the site's pages and promotions, and the sports board, each in its own section; whichever
      // matches best comes first (a page whose word starts with it, a game whose name does, then sports)
      const hits = live.filter((g) => sxFold(g.name).includes(sxFold(q)) || g.tags.some((t) => sxFold(t).includes(sxFold(q))) || kindOf(g).includes(q));
      const pages = SX_PAGES.filter((x) => sxHits(`${x.label} ${x.keys}`, words));
      const promos = PROMOS.filter((x) => sxHits(`${x.title} ${x.sub}`, words) && !pages.some((pg) => pg.act === x.go));
      const sp = sbOpen() ? sportsSearch(q) : { html: '', count: 0, loading: false };
      const pageRow = (icon: string, label: string, sub: string, act: string) => `<div class="sx-r"><button type="button" class="sx-ra" ${act}><span class="sx-ic sx-pg">${svg(icon)}</span><span class="sx-t"><b>${esc(label)}</b><small>${esc(sub)}</small></span>${svg('chev', 'ic sx-go')}</button></div>`;
      const pg = [...pages.map((x) => pageRow(x.icon, x.label, x.sub, x.act)), ...promos.slice(0, 4).map((x) => pageRow('promos', x.title, x.sub, x.go))];
      const secs: { score: number; html: string }[] = [];
      if (pg.length) secs.push({ score: pages.some((x) => sxHits(x.label, words)) ? 3 : 2.2, html: `<section class="sx-sec"><div class="sx-h">Promotions and pages</div><div class="sx-list">${pg.join('')}</div></section>` });
      if (hits.length) secs.push({ score: hits.some((g) => sxFold(g.name).startsWith(sxFold(q))) ? 2.5 : 1, html: `<section class="sx-sec"><div class="sx-h">Casino games <small>${hits.length}</small></div><div class="sx-grid">${hits.slice(0, 18).map(tile).join('')}</div></section>` });
      if (sp.count) secs.push({ score: 2, html: `<div class="sx-sports">${sp.html}</div>` });
      body.innerHTML = secs.length
        ? secs.sort((a, b) => b.score - a.score).map((x) => x.html).join('') + (sp.loading ? '<div class="sx-hint">Loading sports…</div>' : '')
        : sp.loading
          ? '<div class="sx-hint">Loading sports…</div>'
          : `<div class="sx-empty">${svg('search')}<b>Nothing found for "${esc(input.value.trim())}"</b><small>Try a game, a team, a league or a promotion</small></div>`;
      if (sp.loading) setTimeout(() => input.isConnected && draw(), 700);
      return;
    }
    // games for you: what you've played and liked, topped up with the newest; trending changes daily
    const mine = [...new Set([...state.recent, ...state.favs])].map(byId).filter((g): g is LobbyGame => !!g && g.status === 'live');
    const forYou = [...mine, ...live.filter((g) => !mine.includes(g))].slice(0, 12);
    const trending = [...live].sort((a, b) => scratchLast(a) - scratchLast(b) || hash(a.id) - hash(b.id)).slice(0, 12);
    // sports first when the box is empty: what's live and what's trending, prices tappable
    const sh: { html: string; liveHtml?: string; trendHtml?: string; count: number; loading: boolean } = sbOpen() ? sportsSearch('', true) : { html: '', count: 0, loading: false };
    // what's live, then the player's own games, then the trending events and games
    const split = sh.liveHtml !== undefined && sh.trendHtml !== undefined;
    body.innerHTML =
      (q.length === 1 ? `<div class="sx-hint">Search requires at least 2 characters</div>` : '') +
      (sh.count ? `<div class="sx-sports sx-home">${split ? sh.liveHtml : sh.html}</div>` : '') +
      row('sx-you', 'Games For You', 'fire', forYou.map(tile).join('')) +
      (sh.count && split && sh.trendHtml ? `<div class="sx-sports sx-home">${sh.trendHtml}</div>` : '') +
      row('sx-trend', 'Trending Games', 'trending', trending.map(tile).join(''));
    updateArrows();
    if (sh.loading) setTimeout(() => input.isConnected && !input.value.trim() && draw(), 700);
  };
  draw();
  input.addEventListener('input', draw);
  if (matchMedia('(pointer: fine)').matches) setTimeout(() => input.focus(), 60);
  const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
  document.addEventListener('keydown', key);
  const close = () => {
    sxClose = null;
    wrap.classList.remove('open');
    document.body.classList.remove('sx-open');
    document.removeEventListener('keydown', key);
    setTimeout(() => wrap.remove(), 180);
  };
  sxClose = close;
  wrap.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-sx-close]')) return close();
    // opening a game, a page, a match or a promotion closes the search (their own handlers do the rest); picking a
    // price doesn't, so a few can be added from here
    if (t.closest('.tile[data-game], [data-mini]') && !t.closest('[data-fav]')) setTimeout(close, 0);
    else if (!t.closest('[data-pick]') && t.closest('.sx-ra, [data-view], [data-sb-go]')) setTimeout(close, 0);
  });
}

const COIN_NAME: Record<string, string> = { USDT: 'Tether', USDC: 'USD Coin', BTC: 'Bitcoin', ETH: 'Ethereum', LTC: 'Litecoin', SOL: 'Solana', DOGE: 'Dogecoin', BCH: 'Bitcoin Cash', XRP: 'XRP', TRX: 'TRON' };
/** crypto-wallet style: every balance to 8 places */
const amt8 = (micros: number) => (micros / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 8, maximumFractionDigits: 8 });
const balances: Record<string, number> = {};

/** the real-money balance as the header shows it (dollars with two places, crypto with eight) */
function balText() {
  if (prefs.hideBal) return '••••••';
  const usd = state.currency === 'USDT' || state.currency === 'USDC' || state.currency === 'USD';
  return usd ? `$${(state.balance / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : amt8(state.balance);
}
/** money coming in (a claim, a reward, rain): the header balance counts up to the new total with the
 *  money counter sound, then the wallet pulses */
let rolling = 0;
/**
 * Phones: the lobby is full of endless shimmer and foil animations (tiles, banners, badges). Only the ones on screen
 * run; anything scrolled away pauses, so scrolling and transitions stay smooth.
 */
const offscreen = 'IntersectionObserver' in window
  ? new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('anim-off', !e.isIntersecting)), { rootMargin: '120px 0px' })
  : null;
function watchAnims() {
  if (!offscreen || !matchMedia('(max-width: 767px)').matches) return;
  document.querySelectorAll('.tile, .gbn-card, .lp-cat, .ld-me, .vbn, .xr-card, .rtk, .sn-mission, .lp-sc, .sb-g, .sb-sbd, .sb-trk-f, .sb-bdfoil, .bs-tk, .pk').forEach((el) => {
    if ((el as HTMLElement).dataset.aw) return;
    (el as HTMLElement).dataset.aw = '1';
    offscreen.observe(el);
  });
}
new MutationObserver(() => {
  clearTimeout((watchAnims as unknown as { t?: number }).t);
  (watchAnims as unknown as { t?: number }).t = window.setTimeout(watchAnims, 120);
}).observe(document.documentElement, { childList: true, subtree: true });
/** Sports: rakeback earned by bets, waiting for the balance to finish rolling and the slip's receipt to close */
let sbRbPending = 0;
let sbRbHeld = false;
let sbRollUntil = 0;
function sbFlyRakeback() {
  if (sbRbHeld || sbRbPending <= 0) return;
  const wait = Math.max(0, sbRollUntil - Date.now());
  setTimeout(() => {
    if (sbRbHeld || sbRbPending <= 0) return;
    const amt = sbRbPending;
    sbRbPending = 0;
    flyCoins(amt);
  }, wait + 150);
}
function rollBalance(to: number, o: { down?: boolean } = {}) {
  const from = state.balance;
  state.balance = to;
  // money the player sent (a tip, a rain, a pot entry): the balance rolls down so they see it leave
  if (o.down && to < from && !prefs.hideBal && state.mode !== 'fun' && !matchMedia('(prefers-reduced-motion: reduce)').matches) return rollDown(from, to);
  if (to <= from || prefs.hideBal || state.mode === 'fun' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (to > from) sfx.play('balance_win');
    return renderTop();
  }
  const el = $('[data-balance]');
  const usd = ['USDT', 'USDC', 'USD'].includes(state.currency);
  const fmt = (m: number) => (usd ? `$${(m / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : amt8(m));
  const id = ++rolling;
  renderTop();
  el.textContent = fmt(from);
  const dur = Math.min(1800, 700 + Math.log10(Math.max(10, (to - from) / 10_000)) * 260);
  // the claim sound with the confetti burst; once it has rung out, the money counter rolls the balance up
  sfx.play('balance_win');
  const pill = el.closest<HTMLElement>('[data-wbar]') ?? el.parentElement;
  let stop: ReturnType<typeof sfx.play> | undefined;
  let t0 = 0;
  setTimeout(() => {
    if (id !== rolling) return;
    stop = sfx.play('count_loop', { gain: 0.5 });
    pill?.classList.add('bal-rolling');
    t0 = performance.now();
    requestAnimationFrame(tick);
  }, CLAIM_CHIME_MS);
  const tick = (t: number) => {
    if (id !== rolling) return;
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round(from + (to - from) * e));
    if (k < 1) return void requestAnimationFrame(tick);
    rolling = 0;
    stop?.(0.08);
    sfx.play('count_end', { gain: 0.6 });
    el.textContent = fmt(state.balance);
    pill?.classList.remove('bal-rolling');
    pill?.classList.remove('bal-bump');
    void pill?.offsetWidth;
    pill?.classList.add('bal-bump');
  };
}
/** the balance counting down to what's left, on a lower-pitched counter, ending on a soft drop */
function rollDown(from: number, to: number) {
  const el = $('[data-balance]');
  const usd = ['USDT', 'USDC', 'USD'].includes(state.currency);
  const fmt = (m: number) => (usd ? `$${(m / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : amt8(m));
  const id = ++rolling;
  renderTop();
  el.textContent = fmt(from);
  const pill = el.closest<HTMLElement>('[data-wbar]') ?? el.parentElement;
  const dur = Math.min(1400, 600 + Math.log10(Math.max(10, (from - to) / 10_000)) * 220);
  const stop = sfx.play('count_loop', { gain: 0.45, rate: 0.72 });
  pill?.classList.remove('bal-bump', 'bal-drop');
  pill?.classList.add('bal-rolling', 'bal-down');
  const t0 = performance.now();
  const tick = (t: number) => {
    if (id !== rolling) return void stop?.(0.05);
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round(from - (from - to) * e));
    if (k < 1) return void requestAnimationFrame(tick);
    rolling = 0;
    stop?.(0.08);
    sfx.play('bet_down', { gain: 0.7 });
    el.textContent = fmt(state.balance);
    pill?.classList.remove('bal-rolling', 'bal-down');
    void pill?.offsetWidth;
    pill?.classList.add('bal-drop');
  };
  requestAnimationFrame(tick);
}
/** how long the claim chime plays before the balance starts counting up */
const CLAIM_CHIME_MS = 650;
function renderTop() {
  $$('[data-mode]').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === state.mode);
    b.setAttribute('aria-checked', String(b.dataset.mode === state.mode));
  });
  const fun = state.mode === 'fun';
  const usd = state.currency === 'USDT' || state.currency === 'USDC' || state.currency === 'USD';
  if (!rolling) $('[data-balance]').textContent = fun ? 'Fun Play' : usd ? `$${(state.balance / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : amt8(state.balance);
  if (prefs.hideBal && !fun && !rolling) $('[data-balance]').textContent = '••••••';
  $$('[data-pl-bal]').forEach((el) => (el.textContent = balText()));
  lowBalance();
  // one currency (dollars): no coin picker, the amount opens the wallet
  $('[data-wbar]').classList.toggle('single', state.currencies.length < 2);
  $('[data-coin]').innerHTML = coinSvg(state.currency);
  $('[data-coin]').title = state.currency;
  if (!$('[data-wdrop-pop]').hidden) renderWallet();
}

async function refreshBalance() {
  try {
    const who = state.player;
    state.balance = (await state.api.call<{ balance: number }>('lobby', 'balance', { playerId: who, currency: state.currency })).balance;
    balances[state.currency] = state.balance;
    balLoaded = true;
    balFor = who;
  } catch {
    /* keep last */
  }
  renderTop();
  void loadLoyalty();
  void checkDeposits();
  void checkCashOnce();
  void loadMe();
  void loadSurvey();
  void loadBreak();
}
async function refreshBalances() {
  await Promise.all(
    state.currencies.map(async (c) => {
      try {
        balances[c] = (await state.api.call<{ balance: number }>('lobby', 'balance', { playerId: state.player, currency: c })).balance;
      } catch {
        /* keep last */
      }
    }),
  );
}

// ------------------------------------------------------------------ wallet dropdown (Stake-style)
const hideZero = () => store.get('hideZero', '0') === '1';
function renderWallet() {
  const q = $<HTMLInputElement>('[data-wsearch]').value.trim().toLowerCase();
  const rows = state.currencies.filter((c) => {
    if (q && !c.toLowerCase().includes(q) && !(COIN_NAME[c] ?? '').toLowerCase().includes(q)) return false;
    return !hideZero() || (balances[c] ?? 0) > 0 || c === state.currency;
  });
  $('[data-wlist]').innerHTML = rows.length
    ? rows
        .map(
          (c) =>
            `<button class="wd-row${c === state.currency ? ' on' : ''}" data-c="${c}" role="option" aria-selected="${c === state.currency}"><b>${balances[c] === undefined ? '—' : amt8(balances[c]!)}</b><span class="wd-cur">${coinSvg(c)}<span>${c}</span></span></button>`,
        )
        .join('')
    : `<div class="wd-empty">No currencies match "${esc(q)}"</div>`;
}
function walletDrop(open: boolean = !!$('[data-wdrop-pop]').hidden) {
  const pop = $('[data-wdrop-pop]');
  pop.hidden = !open;
  $('[data-wbar]').classList.toggle('open', open);
  $$('.wb-coin').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  if (!open) return;
  $('[data-rw-pop]').hidden = true;
  $('[data-hpop]').hidden = true;
  syncHeaderPop();
  const input = $<HTMLInputElement>('[data-wsearch]');
  input.value = '';
  renderWallet();
  if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  void refreshBalances().then(() => !pop.hidden && renderWallet());
}
function pickCurrency(c: string) {
  state.currency = c;
  store.set('currency', c);
  state.mode = 'real';
  store.set('mode', 'real');
  state.balance = balances[c] ?? state.balance;
  walletDrop(false);
  renderTop();
  renderContent();
  void refreshBalance();
}
function walletSettings() {
  walletDrop(false);
  const { panel } = modal(`<span class="kicker">Wallet</span><h2>Wallet Settings</h2>
    <label class="ws-row"><span><b>Hide zero balances</b><small>Only show currencies you hold in the currency list.</small></span><input type="checkbox" data-hz ${hideZero() ? 'checked' : ''}></label>
    <p class="muted">Demo balances: every currency starts with 5,000. Operators connect their own cashier and wallet.</p>`);
  panel.classList.add('lobby-modal');
  panel.querySelector<HTMLInputElement>('[data-hz]')!.addEventListener('change', (e) => store.set('hideZero', (e.target as HTMLInputElement).checked ? '1' : '0'));
}

// ------------------------------------------------------------------ game overlay

let current: { el: HTMLElement; close: () => void; gameId: string; mode: 'real' | 'fun'; tourId: string } | null = null;

/** what the live-stats card and big-win toasts watch: this game's rounds since it was opened */
type Sess = { rounds: MyBet[]; since: number };
/** while a game is open: keep the live stats card current, and when a round lands big (10× or more) in real money,
 *  offer to share it to chat. Works for every game, no game changes. */
function watchRounds(ov: HTMLElement, gameId: string, real: boolean, sess: Sess, onChange: () => void) {
  let seen = new Set<string>();
  let first = true;
  // a round is recorded the moment it's bet, long before the game has played it out: hold the big-win alert
  // until the game is idle again (it marks itself busy while a round, its win and any autoplay are on screen)
  const held: { b: MyBet; at: number }[] = [];
  let idleSince = 0;
  let canLook = true;
  const presenting = () => {
    try {
      const d = ov.querySelector<HTMLIFrameElement>('iframe')?.contentDocument;
      if (!d) return false;
      return d.documentElement.hasAttribute('data-busy') || !!d.querySelector('.busy, .sm-bar [data-a=bet][disabled], [data-c=bet][disabled]');
    } catch {
      canLook = false;
      return false;
    }
  };
  const release = () => {
    if (!held.length) return;
    const now = Date.now();
    const gone = !ov.isConnected;
    if (!gone && presenting()) idleSince = 0;
    else if (!idleSince) idleSince = now;
    const oldest = held[0]!.at;
    const ready = gone || now - oldest > 90_000 || (canLook ? idleSince && now - idleSince >= 1400 : now - oldest >= 10_000);
    if (!ready) return;
    const { b } = held.reduce((m, x) => (x.b.win > m.b.win ? x : m));
    held.length = 0;
    idleSince = 0;
    toast(`${b.payoutX.toFixed(2)}× on ${b.game} · ${amt(b.win, b.currency)}`, 'ok', { title: 'Big win!', ms: 9000, action: { label: 'Share to chat', run: () => void shareWin({ id: b.id, gameId: b.gameId, x: b.payoutX, win: amt(b.win, b.currency), bet: amt(b.stake, b.currency) }) } });
  };
  const watch = setInterval(() => {
    release();
    if (!ov.isConnected && !held.length) clearInterval(watch);
  }, 400);
  const tick = async () => {
    if (!ov.isConnected) return;
    // a round shows in My Bets once the game has played it out (the balls have landed, the wheel has stopped)
    if (!first && presenting()) {
      setTimeout(tick, 500);
      return;
    }
    try {
      const bets = await state.api.call<MyBet[]>('lobby', 'myBets', { playerId: state.player, limit: 30 });
      let changed = false;
      for (const b of [...bets].reverse()) {
        if (seen.has(b.id)) continue;
        // a round still in play (Chicken before the cash-out, Blackjack mid-hand) isn't settled yet: wait for it,
        // or it would be listed as a loss and never updated
        if (b.status !== 'closed') continue;
        seen.add(b.id);
        if (b.gameId === gameId && b.at >= sess.since) {
          sess.rounds.push(b);
          changed = true;
        }
        if (real && !first && !b.demo && b.payoutX >= 10 && b.win > 0) held.push({ b, at: Date.now() });
      }
      if (seen.size > 200) seen = new Set([...seen].slice(-80));
      if (changed) onChange();
    } catch {
      /* try again next tick */
    }
    first = false;
    setTimeout(tick, 3000);
  };
  void tick();
}

/** the live stats card over the game: profit, wagered, wins, losses and a profit line, since the game opened (or reset) */
function liveHtml(sess: Sess) {
  const rs = sess.rounds.filter((r) => r.at >= sess.since);
  const cur = rs[rs.length - 1]?.currency ?? (current?.tourId ? 'credits' : state.currency);
  let wag = 0, prof = 0, wins = 0, losses = 0;
  const pts = [0];
  for (const r of rs) {
    wag += r.stake;
    prof += r.win - r.stake;
    if (r.win > r.stake) wins++;
    else losses++;
    pts.push(prof);
  }
  const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = hi - lo || 1;
  const W = 260, Hh = 84, pad = 6;
  const X = (i: number) => +((i / Math.max(1, pts.length - 1)) * W).toFixed(1);
  const Y = (v: number) => +(pad + (1 - (v - lo) / span) * (Hh - pad * 2)).toFixed(1);
  const zero = Y(0);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i)},${Y(p)}`).join('');
  const area = `${line}L${X(pts.length - 1)},${zero}L0,${zero}Z`;
  const ex = X(pts.length - 1), ey = Y(pts[pts.length - 1]!);
  const m = (v: number) => `${v < 0 ? '−' : ''}${amt(Math.abs(v), cur)}`;
  // the profit line: green above break-even, red below, each with a soft fill down (or up) to the zero line
  const chart = rs.length
    ? `<svg class="pll-c" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="pllU" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fd27f" stop-opacity=".38"/><stop offset="1" stop-color="#2fd27f" stop-opacity="0"/></linearGradient>
      <linearGradient id="pllD" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff7a7a" stop-opacity=".38"/><stop offset="1" stop-color="#ff7a7a" stop-opacity="0"/></linearGradient>
      <clipPath id="pllA"><rect x="0" y="0" width="${W}" height="${zero}"/></clipPath><clipPath id="pllB"><rect x="0" y="${zero}" width="${W}" height="${Hh - zero}"/></clipPath></defs>
      <path d="${area}" fill="url(#pllU)" clip-path="url(#pllA)"/><path d="${area}" fill="url(#pllD)" clip-path="url(#pllB)"/>
      <line class="pll-z" x1="0" x2="${W}" y1="${zero}" y2="${zero}"/>
      <path class="pll-l up" d="${line}" clip-path="url(#pllA)"/><path class="pll-l dn" d="${line}" clip-path="url(#pllB)"/>
    </svg><i class="pll-dot ${prof >= 0 ? 'up' : 'dn'}" style="left:${((ex / W) * 100).toFixed(2)}%;top:${((ey / Hh) * 100).toFixed(2)}%"></i>`
    : `<div class="pll-empty">Play a round to start the chart</div>`;
  return `<div class="pll-h"><b>${svg('bars')}Live stats</b><button data-pl-reset title="Reset">Reset</button><button class="pll-x" data-pl-stats aria-label="Close">${svg('close')}</button></div>
    <div class="pll-g"><div><small>Profit</small><b class="${prof > 0 ? 'up' : prof < 0 ? 'dn' : ''}">${m(prof)}</b></div><div><small>Wagered</small><b>${amt(wag, cur)}</b></div><div><small>Wins</small><b class="up">${wins}</b></div><div><small>Losses</small><b class="dn">${losses}</b></div></div>
    <div class="pll-cw">${chart}</div>
    <div class="pll-f"><span>${rs.length ? `${rs.length} round${rs.length === 1 ? '' : 's'} this session` : 'No rounds yet'}</span><button type="button" data-pl-history>Bet history${svg('down')}</button></div>`;
}

type GameStats = {
  periods: { label: string; rtp: number | null; wagered: number; bets: number }[];
  playersToday: number;
  playing: number;
  bigWins: WinRow[];
  luckyWins: WinRow[];
  mine: { periods: GameStats['periods']; rounds: number; profit: number; best: WinRow | null; recent: WinRow[] };
};
type WinRow = { id: string; name: string; mine: boolean; at: number; currency: string; bet: number; win: number; x: number; winUsd: number };
const agoT = (t: number) => {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`;
};
const usdM = (m: number) => `$${(m / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function periodTable(ps: GameStats['periods']) {
  return `<div class="pl-tw"><table class="pl-tb"><thead><tr><th>Period</th><th>RTP</th><th><span class="af-long">Total wagered</span><span class="af-short">Wagered</span></th><th><span class="af-long">Total bets</span><span class="af-short">Bets</span></th></tr></thead><tbody>${ps
    .map((p) => `<tr><td>${esc(p.label)}</td><td>${p.rtp == null ? '—' : `${(p.rtp * 100).toFixed(2)}%`}</td><td>${p.bets ? usdM(p.wagered) : '—'}</td><td>${p.bets.toLocaleString('en-US')}</td></tr>`)
    .join('')}</tbody></table></div>`;
}
function winsTable(rows: WinRow[]) {
  if (!rows.length) return `<p class="pl-empty">No wins recorded yet. Yours could be the first.</p>`;
  return `<div class="pl-tw"><table class="pl-tb wins"><thead><tr><th>Player</th><th>Time</th><th>Bet</th><th><span class="af-long">Multiplier</span><span class="af-short">Multi</span></th><th>Payout</th></tr></thead><tbody>${rows
    .map((r, i) => `<tr class="${r.mine ? 'mine' : ''}"><td><span class="pl-rk">${i + 1}</span>${esc(r.name)}</td><td>${agoT(r.at)}</td><td>${amt(r.bet, r.currency)} <small>${esc(r.currency)}</small></td><td>${r.x.toFixed(2)}×</td><td class="up">${amt(r.win, r.currency)} <small>${esc(r.currency)}</small></td></tr>`)
    .join('')}</tbody></table></div>`;
}
/** My Bets on the game page: every round of this game since it opened, newest first (the games no longer list them themselves) */
const BETS_PER_PAGE = 10;
let betsPage = 0;
/** earlier sessions on the game page the player has opened */
const gsOpen = new Set<string>();
const GS_PER_PAGE = 5;
let gsPage = 0;
const sign = (n: number, cur: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${amt(Math.abs(n), cur)}`;
function roundsTable(rows: MyBet[]) {
  return `<div class="pl-tw"><table class="pl-tb mybets"><thead><tr><th>Time</th><th>Bet</th><th><span class="af-long">Multiplier</span><span class="af-short">Multi</span></th><th>Payout</th><th>Profit</th></tr></thead><tbody>${rows
    .map((r) => {
      const won = r.win > 0, profit = r.win - (r.free ? 0 : r.stake);
      return `<tr><td>${new Date(r.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td><td>${r.free ? 'Free spin' : amt(r.stake, r.currency)}</td><td class="${won ? 'up' : ''}">${r.payoutX.toFixed(2)}×</td><td>${amt(r.win, r.currency)}</td><td class="${profit > 0 ? 'up' : profit < 0 ? 'dn' : ''}">${sign(profit, r.currency)}</td></tr>`;
    })
    .join('')}</tbody></table></div>`;
}
/** My Bets on a game page: this sitting's rounds 10 a page, then earlier sessions on this game folded (like My Bets) */
function betsTab(g: LobbyGame, rounds: MyBet[], past: MyBet[] = []) {
  if (!rounds.length && !past.length) return `<p class="pl-empty">Your bets on ${esc(g.name)} show here as you play.</p>`;
  let cur = '';
  if (rounds.length) {
    const pages = Math.ceil(rounds.length / BETS_PER_PAGE);
    betsPage = Math.min(Math.max(0, betsPage), pages - 1);
    const from = betsPage * BETS_PER_PAGE;
    const rows = [...rounds].reverse().slice(from, from + BETS_PER_PAGE);
    const pager = pages < 2 ? '' : `<div class="mb-pager"><span>${from + 1}–${from + rows.length} of ${rounds.length}</span><button type="button" data-bets-page="${betsPage - 1}" aria-label="Newer bets" ${betsPage === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><b>${betsPage + 1} / ${pages}</b><button type="button" data-bets-page="${betsPage + 1}" aria-label="Older bets" ${betsPage >= pages - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
    cur = `${past.length ? '<h4 class="gs-h">This session</h4>' : ''}${roundsTable(rows)}${pager}`;
  }
  const all = betGroups(past);
  const gpages = Math.ceil(all.length / GS_PER_PAGE);
  gsPage = Math.min(Math.max(0, gsPage), Math.max(0, gpages - 1));
  const gfrom = gsPage * GS_PER_PAGE;
  const groups = all.slice(gfrom, gfrom + GS_PER_PAGE);
  const gpager = gpages < 2 ? '' : `<div class="mb-pager"><span>${gfrom + 1}–${gfrom + groups.length} of ${all.length} sessions</span><button type="button" data-gs-page="${gsPage - 1}" aria-label="Newer sessions" ${gsPage === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><b>${gsPage + 1} / ${gpages}</b><button type="button" data-gs-page="${gsPage + 1}" aria-label="Older sessions" ${gsPage >= gpages - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
  const earlier = !groups.length
    ? ''
    : `<h4 class="gs-h">${rounds.length ? 'Earlier sessions' : 'Your sessions'}</h4><div class="gs-list">${groups
        .map((grp) => {
          const g0 = grp[0]!, key = g0.sessionId ?? g0.id, open = gsOpen.has(key);
          const st = grp.reduce((a, b) => a + (b.free ? 0 : b.stake), 0), wn = grp.reduce((a, b) => a + b.win, 0), net = wn - st;
          const best = Math.max(...grp.map((b) => b.payoutX));
          const first = grp[grp.length - 1]!.at;
          const t = (x: number) => new Date(x).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
          return `<div class="gs${open ? ' open' : ''}"><button type="button" class="gs-row" data-gs="${esc(key)}" aria-expanded="${open}"><span class="gs-when"><b>${when(first)}${t(first) !== t(g0.at) ? `–${t(g0.at)}` : ''}</b><small>${grp.length} round${grp.length === 1 ? '' : 's'}${g0.demo ? ' · Demo' : ''}</small></span><span class="gs-n"><small>Wagered</small><b>${amt(st, g0.currency)}</b></span><span class="gs-n"><small>Best</small><b class="${best >= 1 ? 'up' : ''}">${best.toFixed(2)}×</b></span><span class="gs-n"><small>Net</small><b class="${net > 0 ? 'up' : net < 0 ? 'dn' : ''}">${sign(net, g0.currency)}</b></span><i class="gs-chev">${svg('chev')}</i></button>${open ? `<div class="gs-rounds">${roundsTable(grp.slice(0, 50))}</div>` : ''}</div>`;
        })
        .join('')}</div>${gpager}`;
  return cur + earlier;
}
function infoTab(g: LobbyGame, tab: string, sub: string, st: GameStats | null, rounds: MyBet[] = [], past: MyBet[] = []) {
  if (tab === 'bets') return betsTab(g, rounds, past);
  if (tab === 'about') {
    const facts: [string, string][] = [
      ['Volatility', cap(g.volatility)],
      ['Max win', mult(g.maxWinX)],
      ['Grid', g.grid],
      ['Hit rate', g.hitRate ? `1 in ${(1 / g.hitRate).toFixed(1)}` : '—'],
      ['Bonus buy', g.bonusBuyCost ? `${g.bonusBuyCost}× bet` : 'No'],
      ['Released', new Date(g.releasedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })],
      ['Studio', g.studio],
    ];
    return `<p class="pl-desc">${esc(g.description)}</p><div class="pl-facts">${facts.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>`;
  }
  if (!st) return `<div class="pl-tsk">${'<i></i>'.repeat(5)}</div>`;
  if (tab === 'you') {
    if (!signedIn()) return `<p class="pl-empty">Sign in to see your statistics on ${esc(g.name)}.</p>`;
    const m = st.mine;
    return `<div class="pl-you"><div><small>Rounds</small><b>${m.rounds.toLocaleString('en-US')}</b></div><div><small>Profit</small><b class="${m.profit > 0 ? 'up' : m.profit < 0 ? 'dn' : ''}">${m.profit < 0 ? '−' : ''}${usdM(Math.abs(m.profit))}</b></div><div><small>Best multiplier</small><b>${m.best ? `${m.best.x.toFixed(2)}×` : '—'}</b></div></div>${periodTable(m.periods)}<p class="pl-note">Real-money rounds only, in USD.</p>`;
  }
  const subs: [string, string][] = [['stats', 'Statistics'], ['big', 'Big Wins'], ['lucky', 'Lucky Wins']];
  return `<div class="pl-subs">${subs.map(([k, n]) => `<button class="${k === sub ? 'on' : ''}" data-pl-sub="${k}">${n}</button>`).join('')}</div>${sub === 'big' ? winsTable(st.bigWins) : sub === 'lucky' ? winsTable(st.luckyWins) : periodTable(st.periods)}`;
}
function gameInfo(g: LobbyGame) {
  const fav = state.favs.has(g.id);
  const live = state.games.filter((x) => x.status === 'live' && x.id !== g.id);
  const more = [...live].sort((a, b) => (kindOf(b) === kindOf(g) ? 1 : 0) - (kindOf(a) === kindOf(g) ? 1 : 0)).slice(0, 6);
  const studioGames = state.games.filter((x) => x.status === 'live' && x.studio === g.studio).length;
  const initials = g.studio.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const kindName = (k: string) => (k === 'scratch' ? 'Scratch card' : k === 'originals' ? 'Original' : 'Slot');
  return `<div data-pl-tours></div><div class="pl-grid">
    <section class="pl-card pl-main">
      <div class="pl-studio"><span class="pl-slogo${/^raw\b/i.test(g.studio) ? ' raw' : ''}">${/^raw\b/i.test(g.studio) ? '<img src="/brand/raw-studio-logo3.png" alt="Raw Studio" draggable="false">' : esc(initials)}</span><div><b>${esc(g.studio)}</b><small>${studioGames} game${studioGames === 1 ? '' : 's'}</small></div><button class="pl-save${fav ? ' on' : ''}" data-pl-save>${svg('heart')}<span>${fav ? 'Saved' : 'Save game'}</span></button></div>
      <div class="pl-title"><h2>${esc(g.name)}</h2><div class="pl-meta" data-pl-meta><button class="pl-chip pl-fair" data-fair><i></i>Provably fair</button><span class="pl-chip"><b>${esc(cap(g.volatility))}</b> volatility</span><span class="pl-chip">Max <b>${mult(g.maxWinX)}</b></span>${isOriginal(g) ? VIP2 : ''}</div></div>
      <div class="pl-tabs" role="tablist"><button class="on" data-pl-tab="bets">My Bets</button><button data-pl-tab="game">Game Statistics</button><button data-pl-tab="you">Your Statistics</button><button data-pl-tab="about">Description</button></div>
      <div class="pl-tbody" data-pl-body>${infoTab(g, 'bets', 'stats', null)}</div>
    </section>
    <div class="pl-side"><aside class="pl-card pl-fy"><div class="pl-ch"><h3>${svg('spark')}Games For You</h3></div><div class="pl-fyl pl-tiles">${more.map(tile).join('')}</div></aside></div>
  </div>`;
}

/** Each game page has its own address (casino/games/<name>, ?mode=demo, ?t=<tournament>):
 *  Back closes it, a link opens it, a reload keeps it. The mini player floats over the lobby, so it has none. */
const gamePath = (id: string, mode: 'real' | 'fun', tour: string) => urlOf(`casino/games/${gameSlug(id)}`) + (tour ? `?t=${encodeURIComponent(tour)}` : mode === 'fun' ? '?mode=demo' : '');
let pushedGame = false;
let switching = false;
/** set while a click on another page closes the open game, so the address goes to that page, not Back */
let navAway = false;
function routeGame(url: string) {
  if (location.pathname + location.search === url) return;
  // already on a game: swap the address; from the lobby: a new entry, so Back returns to the lobby
  if (onGamePath()) history.replaceState(null, '', url);
  else {
    history.pushState(null, '', url);
    pushedGame = true;
  }
  applyMeta();
  renderSeo();
}
function leaveGameRoute() {
  if (!onGamePath()) return;
  if (pushedGame && !navAway) {
    pushedGame = false;
    history.back();
  } else {
    pushedGame = false;
    history.replaceState(null, '', urlOf(pathOf(state.view)));
    applyMeta();
    renderSeo();
  }
}
function openFromPath() {
  const r = routeOf(relPath());
  const g = r && 'game' in r ? gameBySlug(r.game) : undefined;
  if (!g) {
    if (current && !current.el.classList.contains('mini')) current.close();
    return;
  }
  const qs = new URLSearchParams(location.search);
  const tour = qs.get('t') ?? '';
  const mode = tour || qs.get('mode') === 'demo' ? 'fun' : 'real';
  if (current && current.gameId === g.id && current.tourId === tour && current.mode === mode) return setMini(current.el, false);
  void launch(g.id, mode, false, tour);
}
window.addEventListener('popstate', () => {
  pushedGame = false;
  if (inAppSteps > 0) inAppSteps--;
  const r = routeOf(relPath());
  if (r && 'view' in r && r.view !== state.view) {
    fromPop = true;
    state.view = r.view;
    state.q = '';
    renderContent();
    fromPop = false;
    const want = navFor(state.view);
    if (state.nav !== want) {
      state.nav = want;
      renderNav();
    }
  }
  openFromPath();
  applyMeta();
});

let launching = '';
/** Opens a game. On tablets and desktop it opens as a page under the header and beside the menu, Stake's layout:
 *  the game in a rounded frame with its controls underneath, then the game's statistics and more games.
 *  Phones get the game full screen. `mini` floats it in a small draggable window over the lobby.
 *  All are the same element, so switching between them never reloads the game.
 *  `tourId`: play on that tournament's credits instead of your balance. */
/** a signed-out visitor's step on the way in (first demo round, opening sign-up), once per browser */
function visitStep(step: 'demo' | 'register') {
  if (store.get(`step:${step}`, '')) return;
  store.set(`step:${step}`, '1');
  void state.api?.call('lobby', 'visitStep', { step }).catch(() => undefined);
}
async function launch(gameId: string, mode: 'real' | 'fun', mini = false, tourId = '') {
  const grant = mode === 'real' && !tourId ? launchGrant : '';
  launchGrant = '';
  const g = byId(gameId);
  if (!g) return;
  crm('game.clicked', { gameId, mode, from: state.view });
  if (mode === 'fun' && !signedIn()) {
    visitStep('demo');
    void state.api?.call('lobby', 'visitPage', { data: { game: gameId } }).catch(() => undefined);
  }
  const brk = breakEnds();
  if (brk > Date.now()) return void (REAL ? breakLock() : toast(`Games open again ${new Date(brk).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`, 'info', { title: 'You’re on a break' }));
  if (mini && innerWidth < 768) mini = false; // phones always get the full player
  // already open: bring it back, unless a set of free spins was chosen, which needs a fresh session to load it
  if (current?.gameId === gameId && current.mode === mode && current.tourId === tourId && !grant) return setMini(current.el, mini);
  // games paint the brand they were last opened with (coins, logos) before they hear from the RGS:
  // hand them this casino's current brand first, so a rebrand shows on the very first launch
  try {
    const b = localStorage.getItem(BRAND_KEY);
    if (b) localStorage.setItem(GAME_BRAND_KEY, b);
  } catch {
    /* storage blocked: the game still updates after it signs in */
  }
  // the tapped tile answers straight away while the session is made
  const tiles = document.querySelectorAll<HTMLElement>(`.tile[data-game="${CSS.escape(gameId)}"], .gbn-card[data-game="${CSS.escape(gameId)}"]`);
  if (launching === gameId) return;
  launching = gameId;
  tiles.forEach((el) => el.classList.add('launching'));
  let url: string;
  try {
    const s = tourId
      ? await state.api.call<{ launchUrl: string }>('lobby', 'tournamentLaunch', { id: tourId, gameId, playerId: state.player, currency: state.currency, lobbyUrl: location.href })
      : await state.api.call<{ launchUrl: string }>('lobby', 'launch', { gameId, playerId: state.player, currency: state.currency, mode, lobbyUrl: location.href, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, screen: `${screen.width}×${screen.height}`, freeRoundId: grant || undefined });
    url = onThisSite(s.launchUrl);
  } catch (e) {
    toast(errMsg(e), 'err');
    return;
  } finally {
    launching = '';
    setTimeout(() => tiles.forEach((el) => el.classList.remove('launching')), 350);
  }
  switching = true;
  current?.close();
  switching = false;
  state.recent = [gameId, ...state.recent.filter((x) => x !== gameId)].slice(0, 12);
  store.set('recent', JSON.stringify(state.recent));
  renderLast();
  const tour = !!tourId;
  const ov = document.createElement('div');
  ov.className = `player${kindOf(g) === 'scratch' ? ' scratch' : ''}${tour ? ' tour' : ''}`; // scratch cards: a phone-shaped frame in the mini player only
  const ico = g.thumb ? `<img class="pb-ico" src="${esc(g.thumb)}" alt="">` : '';
  // the wallet: balance in the game's currency with the deposit button; fun play and tournaments say what they play with
  // signed out: demo play with fun money, and the way to play for real
  const cur = tour ? `${svg('credits')}Credits` : mode === 'fun' ? `${svg('play')}Demo play` : `<b data-pl-bal>${balText()}</b><button class="pc-dep" data-wallet aria-label="Wallet" title="Deposit">${svg('wallet')}</button>`;
  ov.innerHTML = `<div class="player-bar" data-drag>
      <button class="pb full-only" data-x aria-label="Back to lobby">${svg('close')}</button>
      ${ico}<b>${esc(g.name)}</b><span class="muted full-only">${tour ? 'Tournament' : mode === 'fun' ? 'Fun Play' : esc(state.currency)}</span>
      <span class="grow"></span>
      <span class="pb-cur m-only">${tour ? `${svg('credits')}Credits` : mode === 'fun' ? (signedIn() ? `${svg('play')}Demo` : '<button class="pb-real foil" data-signin="up"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span>Play for real</span></button>') : `<b data-pl-bal>${balText()}</b><button class="pb-dep" data-wallet aria-label="Deposit">${svg('wallet')}</button>`}</span>
      <button class="pb m-only" data-pl-info aria-label="Game info, bets and tournaments" title="Game info">${svg('info')}</button>
      <button class="pb m-only pb-fav${state.favs.has(g.id) ? ' on' : ''}" data-pl-save aria-label="Save game" title="Save game">${svg('heart')}</button>
      <button class="pb full-only" data-to-mini aria-label="Mini player" title="Mini player">${svg('pip')}</button>
      <button class="pb full-only" data-fs aria-label="Full screen">${svg('expand')}</button>
      <button class="pb mini-only" data-to-full aria-label="Expand" title="Expand">${svg('full')}</button>
      <button class="pb mini-only" data-collapse aria-label="Minimise" title="Minimise">${svg('chev', 'ic pb-chev')}</button>
      <button class="pb mini-only" data-x aria-label="Close">${svg('close')}</button>
    </div>
    <div class="pl-page">
      ${tour ? '<div class="pl-top"><div class="pl-tourbar" data-pl-tour hidden></div></div>' : ''}
      <div class="pl-frame">
        <div class="player-body" style="--pl-bg:url('${esc(g.tile ?? g.thumb ?? '')}')"><div class="pl-load" aria-hidden="true">${g.thumb ? `<img src="${esc(g.thumb)}" alt="">` : ''}<b>${esc(g.name)}</b><i class="pl-bar"><i></i></i><span>Loading</span></div><iframe src="${esc(url)}" title="${esc(g.name)}" allow="autoplay; fullscreen" allowfullscreen></iframe><div class="pl-live" data-pl-live hidden></div></div>
        <div class="pl-ctrl">
          <button class="pc" data-fs title="Full screen" aria-label="Full screen">${svg('expand')}</button>
          <button class="pc" data-theatre title="Theatre mode" aria-label="Theatre mode">${svg('theatre')}</button>
          <button class="pc" data-pl-stats title="Live stats" aria-label="Live stats">${svg('bars')}</button>
          <button class="pc" data-to-mini title="Pop out" aria-label="Pop out">${svg('popout')}</button>
          <span class="pc-cur${!tour && mode === 'real' ? ' wal' : ''}">${cur}</span>${!tour && mode === 'fun' && !signedIn() ? '<button class="pc-real foil" data-signin="up" title="Sign up to play with real money"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span>Play for real</span></button>' : ''}
          <span class="pc-mid"><img class="logo" data-brand-logo src="${esc(state.logo)}" alt="${esc(state.studio)}"></span>
          ${tour ? `<button class="pc-leave" data-pl-leave title="Play this game with your balance; your tournament seat and credits are kept">Exit to real play</button>` : ''}<button class="pc-close" data-x aria-label="Close game">${svg('close')}<span>Close game</span></button>
        </div>
      </div>
      <div class="pl-info"><button class="pl-info-h m-only" data-pl-more aria-label="More about ${esc(g.name)}"><i class="pl-grip" aria-hidden="true"></i><span>Stats, tournaments and game info</span>${svg('down', 'ic pl-more-ic')}</button><div class="pl-info-b">${gameInfo(g)}</div></div>
    </div>`;
  // the loader stays until the game's page has loaded (and a moment for its first paint)
  ov.querySelector('iframe')!.addEventListener('load', () => setTimeout(() => ov.querySelector('.pl-load')?.classList.add('done'), 350), { once: true });
  document.body.appendChild(ov);
  setMini(ov, mini);
  requestAnimationFrame(() => ov.classList.add('open'));
  if (!mini) setTimeout(() => gameTour(ov, mode), 900);
  ov.scrollTop = 0;
  let stopTour: (() => void) | undefined;
  const rbAt = () => rewardsCache.find((r) => r.id === 'rakeback')?.amount ?? 0;
  let rbStart = rbAt();
  if (mode === 'real' && !tour) void loadRewards().then(() => (rbStart = rbAt()));
  const close = () => {
    // rakeback earned while playing flies into Rewards
    if (mode === 'real' && !tour && signedIn()) {
      // fly straight away if this session had real bets; the exact amount follows in the toast
      const rate = (rewardsCache.find((r) => r.id === 'rakeback') as (Reward & { rate?: number }) | undefined)?.rate ?? vip?.rakeback ?? 0.005;
      const staked = ((ov as HTMLElement & { _sess?: Sess })._sess?.rounds ?? []).filter((r) => !r.demo && r.status !== 'failed').reduce((a, r) => a + r.stake, 0);
      const guess = Math.floor(staked * rate);
      if (guess > 0) setTimeout(() => flyCoins(guess), 300);
      void loadRewards().then(() => {
        const earned = rbAt() - rbStart;
        if (earned > 0 && guess <= 0) flyCoins(earned);
      });
    }
    ov.classList.remove('open');
    document.body.classList.remove('playing', 'on-game');
    if (!switching) leaveGameRoute();
    syncHero();
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#0e1114');
    setTimeout(() => ov.remove(), 250);
    window.removeEventListener('message', onMsg);
    stopTour?.();
    if (current?.el === ov) current = null;
    ping();
    if (tour) void loadTours(true);
    void loadRace();
    const sy = Number(ov.dataset.sy ?? 0);
    if (sy) requestAnimationFrame(() => window.scrollTo({ top: sy }));
    // a round still animating when the game was closed has already been paid: say so when it lands
    const shown = state.balance;
    void refreshBalance().then(() => {
      const gained = state.balance - shown;
      if (mode === 'real' && !tour && gained >= 10_000) {
        sfx.play('balance_win');
        const a = ['USDT', 'USDC', 'USD'].includes(state.currency) ? `$${(gained / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : money(gained, state.currency);
        toast(`${a} from your last round is in your balance.`, 'ok', { title: 'Balance updated' });
      }
    });
    renderContent();
  };
  const onMsg = (e: MessageEvent) => {
    if (e.data?.type === 'slotmaker:close') close();
    // phones: a swipe the game doesn't use scrolls the page under it (tournaments, stats, game info)
    if (e.data?.type === 'slotmaker:scroll' && e.source === ov.querySelector('iframe')?.contentWindow && !ov.classList.contains('mini') && !matchMedia('(max-width: 767px)').matches) {
      if (typeof e.data.dy === 'number') ov.scrollTop += e.data.dy;
      if (typeof e.data.fling === 'number') ov.scrollBy({ top: Math.max(-900, Math.min(900, e.data.fling * 260)), behavior: 'smooth' });
    }
    if (e.data?.type === 'slotmaker:balance' && mode === 'real' && !tour) {
      state.balance = Math.round(e.data.balance * 1_000_000);
      renderTop();
      // every wager moves the VIP bars (card, menu, side nav) while you play
      clearTimeout(vipSoon);
      vipSoon = window.setTimeout(() => void loadLoyalty(), 400);
      // and may have earned a raffle ticket
      raffleNudge();
    }
  };
  window.addEventListener('message', onMsg);
  current = { el: ov, close, gameId, mode, tourId };
  ping();
  if (!mini) routeGame(gamePath(gameId, mode, tourId));
  // game page: statistics load in, tournaments on this game appear when known
  let tab = 'bets', sub = 'stats';
  let stats: GameStats | null = null;
  const body = $('[data-pl-body]', ov);
  betsPage = 0;
  gsPage = 0;
  // this game's earlier bets (before this sitting), folded into sessions under My Bets
  let pastAll: MyBet[] = [];
  const drawTab = () => {
    const ss = (ov as HTMLElement & { _sess?: Sess })._sess;
    const since = ss?.since ?? Date.now();
    const cur = new Set((ss?.rounds ?? []).map((r) => r.id));
    body.innerHTML = infoTab(g, tab, sub, stats, ss?.rounds ?? [], pastAll.filter((b) => b.at < since && !cur.has(b.id)));
  };
  void state.api
    .call<MyBet[]>('lobby', 'myBets', { playerId: state.player, limit: 200 })
    .then((bs) => {
      pastAll = bs.filter((b) => b.gameId === gameId && b.status === 'closed');
      if (tab === 'bets') drawTab();
    })
    .catch(() => {});
  void state.api
    .call<GameStats>('lobby', 'gameStats', { gameId, playerId: state.player })
    .then((s) => {
      stats = s;
      drawTab();
      const meta = ov.querySelector('[data-pl-meta]');
      if (meta && (s.playing || s.playersToday)) meta.insertAdjacentHTML('afterbegin', `<span class="pl-on"><i></i>${s.playing ? `${s.playing} playing` : `${s.playersToday.toLocaleString('en-US')} played today`}</span>`);
    })
    .catch(() => {
      stats = { periods: [], playersToday: 0, playing: 0, bigWins: [], luckyWins: [], mine: { periods: [], rounds: 0, profit: 0, best: null, recent: [] } };
      drawTab();
    });
  const drawTours = () => {
    const host = ov.querySelector('[data-pl-tours]');
    if (host && !tour) host.innerHTML = tourBlock(gameId);
  };
  void loadTours().then(drawTours);
  drawTours();
  if (tour) stopTour = tourStrip(tourId, $('[data-pl-tour]', ov));
  // phones: the info sheet slides down when dragged by its handle
  ov.insertAdjacentHTML('beforeend', '<i class="pl-scrim" data-pl-scrim aria-hidden="true"></i>');
  {
    const sheet = ov.querySelector<HTMLElement>('.pl-info')!;
    const body = sheet.querySelector<HTMLElement>('.pl-info-b')!;
    let y0 = 0, dy = 0, drag = false;
    sheet.addEventListener('touchstart', (e) => {
      // only the handle drags the sheet: a swipe in its content always scrolls it (no fight between the two)
      drag = ov.classList.contains('info-up') && !!(e.target as Element).closest('.pl-info-h');
      void body;
      y0 = e.touches[0]!.clientY;
      dy = 0;
    }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (!drag) return;
      dy = e.touches[0]!.clientY - y0;
      sheet.classList.add('dragging');
      sheet.style.setProperty('--drag', `${Math.max(0, dy)}px`);
    }, { passive: true });
    sheet.addEventListener('touchend', () => {
      if (!drag) return;
      drag = false;
      sheet.classList.remove('dragging');
      sheet.style.removeProperty('--drag');
      if (dy > 80) {
        ov.classList.remove('info-up');
        ov.querySelector('.pb[data-pl-info]')?.classList.remove('on');
      }
    });
  }
  // phones: the info button lights up while you're down in the details
  ov.addEventListener(
    'scroll',
    () => {
      const below = ov.scrollTop > 40;
      ov.classList.toggle('info-down', below);
      ov.querySelector('.pb[data-pl-info]')?.classList.toggle('on', below);
    },
    { passive: true },
  );
  // live stats: this game's rounds since it opened
  const sess: Sess = { rounds: [], since: Date.now() };
  (ov as HTMLElement & { _sess?: Sess })._sess = sess;
  const live = $('[data-pl-live]', ov);
  const drawLive = () => {
    if (!live.hidden) live.innerHTML = liveHtml(sess);
  };
  watchRounds(ov, gameId, mode === 'real' && !tour, sess, () => {
    drawLive();
    if (tab === 'bets') drawTab();
  });
  ov.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-x]')) return close();
    if (t.closest('[data-fs]')) {
      // the same button leaves full screen; phones (no frame on screen) take the whole player
      if (document.fullscreenElement) return void document.exitFullscreen().catch(() => undefined);
      const fr = ov.querySelector<HTMLElement>('.pl-frame');
      const target = fr && getComputedStyle(fr).display !== 'contents' ? fr : ov;
      return void target.requestFullscreen?.().catch(() => undefined);
    }
    if (t.closest('[data-to-mini]')) return setMini(ov, true);
    if (t.closest('[data-to-full]')) return setMini(ov, false);
    if (t.closest('[data-collapse]')) return void ov.classList.toggle('collapsed');
    if (t.closest('[data-theatre]')) {
      ov.classList.toggle('theatre');
      return void t.closest('[data-theatre]')!.classList.toggle('on', ov.classList.contains('theatre'));
    }
    // phones: the game's stats, tournaments and details sit under the game, like on desktop; the info button
    // (or the handle under the game) glides down to them, and back up to the game
    // phones: the game never moves; its stats, tournaments and details open as a sheet over it
    if (matchMedia('(max-width: 767px)').matches && (t.closest('[data-pl-info], [data-pl-more]') || t.closest('[data-pl-scrim]'))) {
      live.hidden = true;
      const up = !ov.classList.contains('info-up') && !t.closest('[data-pl-scrim]');
      ov.classList.toggle('info-up', up);
      ov.querySelector('.pb[data-pl-info]')?.classList.toggle('on', up);
      if (up) ov.querySelector<HTMLElement>('.pl-info-b')!.scrollTop = 0;
      return;
    }
    if (t.closest('[data-pl-info], [data-pl-more]')) {
      live.hidden = true;
      const info = ov.querySelector<HTMLElement>('.pl-info');
      const down = ov.scrollTop < 40;
      ov.scrollTo({ top: down && info ? info.offsetTop - ov.querySelector<HTMLElement>('.player-bar')!.offsetHeight + 6 : 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    if (t === ov && ov.classList.contains('info-open')) return void ov.classList.remove('info-open');
    if (t.closest('[data-pl-stats]')) {
      live.hidden = !live.hidden;
      ov.querySelectorAll('.pc[data-pl-stats], .pb[data-pl-stats]').forEach((b) => b.classList.toggle('on', !live.hidden));
      return drawLive();
    }
    if (t.closest('[data-pl-history]')) {
      // open My Bets under the game and glide down to it
      tab = 'bets';
      ov.querySelectorAll('[data-pl-tab]').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.plTab === 'bets'));
      drawTab();
      // phones: the game page doesn't scroll, so My Bets opens in the info sheet over the game instead
      if (matchMedia('(max-width: 767px)').matches) {
        live.hidden = true;
        ov.querySelectorAll('.pc[data-pl-stats], .pb[data-pl-stats]').forEach((b) => b.classList.remove('on'));
        ov.classList.add('info-up');
        ov.querySelector('.pb[data-pl-info]')?.classList.add('on');
        const sheet = ov.querySelector<HTMLElement>('.pl-info-b')!;
        const tabs = ov.querySelector<HTMLElement>('.pl-tabs');
        // the tabs come to rest at the top of the sheet's content, under its handle
        requestAnimationFrame(() => {
          sheet.scrollTop = tabs ? Math.max(0, sheet.scrollTop + tabs.getBoundingClientRect().top - sheet.getBoundingClientRect().top - 4) : 0;
        });
        return;
      }
      ov.querySelector('.pl-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (t.closest('[data-pl-reset]')) {
      sess.since = Date.now();
      return drawLive();
    }
    const pm = t.closest<HTMLElement>('[data-pl-mode]');
    if (pm) {
      const m = pm.dataset.plMode as 'real' | 'fun';
      if (m === mode) return;
      if (m === 'real' && !signedIn()) return signIn('in');
      state.mode = m;
      store.set('mode', m);
      renderTop();
      return void launch(gameId, m);
    }
    if (t.closest('[data-pl-leave]')) return void launch(gameId, state.mode === 'fun' ? 'fun' : 'real');
    const gpb = t.closest<HTMLButtonElement>('[data-gs-page]');
    if (gpb) {
      if (gpb.disabled) return;
      gsPage = Number(gpb.dataset.gsPage);
      return drawTab();
    }
    const gsb = t.closest<HTMLElement>('[data-gs]');
    if (gsb) {
      const k = gsb.dataset.gs!;
      if (gsOpen.has(k)) gsOpen.delete(k);
      else gsOpen.add(k);
      return drawTab();
    }
    const bp = t.closest<HTMLButtonElement>('[data-bets-page]');
    if (bp) {
      if (bp.disabled) return;
      betsPage = Number(bp.dataset.betsPage);
      return drawTab();
    }
    const tb = t.closest<HTMLElement>('[data-pl-tab]');
    if (tb) {
      tab = tb.dataset.plTab!;
      betsPage = 0;
      gsPage = 0;
      ov.querySelectorAll('[data-pl-tab]').forEach((b) => b.classList.toggle('on', b === tb));
      return drawTab();
    }
    const sb = t.closest<HTMLElement>('[data-pl-sub]');
    if (sb) {
      sub = sb.dataset.plSub!;
      return drawTab();
    }
    const sv = t.closest<HTMLElement>('[data-pl-save]');
    if (sv) {
      if (state.favs.has(g.id)) state.favs.delete(g.id);
      else state.favs.add(g.id);
      store.set('favs', JSON.stringify([...state.favs]));
      const on = state.favs.has(g.id);
      // the heart in the phone's game bar and the Save game button under the game stay in step
      ov.querySelectorAll<HTMLElement>('[data-pl-save]').forEach((b) => {
        b.classList.toggle('on', on);
        const label = b.querySelector('span');
        if (label) label.textContent = on ? 'Saved' : 'Save game';
      });
      if (!sv.querySelector('span')) toast(on ? `${g.name} saved to Favourites` : `${g.name} removed from Favourites`, 'ok');
      $$(`[data-fav="${g.id}"]`).forEach((b) => b.classList.toggle('on', on));
      return;
    }
    const pg = t.closest<HTMLElement>('[data-pl-game]');
    if (pg) return void launch(pg.dataset.plGame!, state.mode === 'fun' ? 'fun' : 'real');
  });
  dragMini(ov);
}

/** the first time someone opens a game: a short spotlight tour of the player's control bar (what the icons do, how to close it). Once per device. */
function gameTour(ov: HTMLElement, mode: 'real' | 'fun') {
  if (store.get('gameTour2', '0') === '1' || ov.classList.contains('mini') || !document.body.contains(ov)) return;
  type Step = { at: () => HTMLElement[]; title: string; body: string };
  const q = (sel: string) => [...ov.querySelectorAll<HTMLElement>(sel)].filter((el) => el.getClientRects().length && el.getBoundingClientRect().width > 0);
  const phone = innerWidth < 768;
  const steps: Step[] = phone ? [
    { at: () => q('.player-bar [data-pl-stats], .player-bar [data-pl-info]'), title: 'Stats and game info', body: '<b>Live stats</b> for this session, and the <b>game’s details</b>: volatility, max win and your own record.' },
    { at: () => q('.player-bar .pb-cur'), title: mode === 'fun' ? 'Demo play' : 'Your balance', body: mode === 'fun' ? 'You\'re playing with play money, so there\'s nothing to lose. <b>Play for real</b> when you\'re ready.' : 'Your balance, live as you play. Deposit from here without leaving the game.' },
    { at: () => q('.player-bar [data-x]').slice(0, 1), title: 'Close the game', body: 'Close the game here any time. Your balance is saved, and a round in play finishes for you.' },
  ].filter((st) => st.at().length) : [
    { at: () => q('.pl-ctrl [data-fs], .pl-ctrl [data-theatre], .pl-ctrl [data-pl-stats], .pl-ctrl [data-to-mini]'), title: 'Your view', body: '<b>Full screen</b>, <b>theatre mode</b> for a bigger game, <b>live stats</b> for this session, and <b>pop out</b> to keep playing in a mini player while you browse.' },
    { at: () => q('.pl-ctrl .pc-cur, .pl-ctrl .pc-real'), title: mode === 'fun' ? 'Demo play' : 'Your balance', body: mode === 'fun' ? 'You\'re playing with play money, so there\'s nothing to lose. <b>Play for real</b> when you\'re ready.' : 'Your balance, live as you play. Deposit from here without leaving the game.' },
    { at: () => q('.pl-ctrl .pc-close').concat(q('.player-bar [data-x]').slice(0, 1)).slice(0, 1), title: 'Close the game', body: 'Close the game here any time. Your balance is saved, and a round in play finishes for you.' },
  ].filter((st) => st.at().length);
  if (!steps.length) return;
  let i = 0;
  const el = document.createElement('div');
  el.className = 'gt';
  el.innerHTML = `<div class="gt-hole"></div><div class="gt-card" role="dialog" aria-label="Game tour"></div>`;
  document.body.appendChild(el);
  const hole = el.querySelector<HTMLElement>('.gt-hole')!;
  const card = el.querySelector<HTMLElement>('.gt-card')!;
  const end = () => {
    store.set('gameTour2', '1');
    el.classList.remove('on');
    setTimeout(() => el.remove(), 250);
    window.removeEventListener('resize', place);
    obs.disconnect();
  };
  function place() {
    const st = steps[i]!;
    const els = st.at();
    if (!els.length) return end();
    const rs = els.map((e) => e.getBoundingClientRect());
    const r = { left: Math.min(...rs.map((x) => x.left)), top: Math.min(...rs.map((x) => x.top)), right: Math.max(...rs.map((x) => x.right)), bottom: Math.max(...rs.map((x) => x.bottom)) };
    const pad = 6;
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.right - r.left + pad * 2}px`, height: `${r.bottom - r.top + pad * 2}px` });
    const big = r.bottom - r.top > innerHeight * 0.5;
    const cw = Math.min(340, innerWidth - 24);
    card.style.width = `${cw}px`;
    const ch = card.offsetHeight || 200;
    let left = Math.max(12, Math.min(innerWidth - cw - 12, (r.left + r.right) / 2 - cw / 2));
    let top = big ? Math.max(12, (r.top + r.bottom) / 2 - ch / 2) : r.top - ch - 16 > 12 ? r.top - ch - 16 : Math.min(innerHeight - ch - 12, r.bottom + 16);
    if (big) left = Math.max(12, Math.min(innerWidth - cw - 12, r.left + 24));
    Object.assign(card.style, { left: `${left}px`, top: `${top}px`, width: `${cw}px` });
  }
  function draw() {
    const st = steps[i]!;
    const last = i === steps.length - 1;
    card.innerHTML = `<small class="gt-n">${i + 1} of ${steps.length}</small><b class="gt-t">${esc(st.title)}</b><div class="gt-b">${st.body}</div>
      <div class="gt-f"><button class="gt-skip" data-gt-skip>${last ? '' : 'Skip'}</button><span>${i ? '<button class="gt-back" data-gt-back>Back</button>' : ''}<button class="gt-next" data-gt-next>${last ? 'Got it' : 'Next'}</button></span></div>`;
    requestAnimationFrame(place);
  }
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-gt-skip]')) return end();
    if (t.closest('[data-gt-back]')) { i = Math.max(0, i - 1); return draw(); }
    if (t.closest('[data-gt-next]')) { if (i === steps.length - 1) return end(); i++; return draw(); }
  });
  // closing the game, or switching to the mini player, ends the tour
  const obs = new MutationObserver(() => { if (!document.body.contains(ov) || ov.classList.contains('mini') || !ov.classList.contains('open')) end(); });
  obs.observe(ov, { attributes: true, attributeFilter: ['class'] });
  obs.observe(document.body, { childList: true });
  window.addEventListener('resize', place);
  draw();
  requestAnimationFrame(() => el.classList.add('on'));
}
function setMini(ov: HTMLElement, mini: boolean) {
  // the game page sits under the header: bring the lobby behind it back to the top so the header shows,
  // and remember where it was for when the game closes
  if (!mini && innerWidth >= 768 && !ov.dataset.sy) {
    ov.dataset.sy = String(scrollY);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  ov.classList.toggle('mini', mini);
  placePlayer(ov);
  document.body.classList.toggle('on-game', !mini);
  syncHero();
  // the mini player floats over the lobby: the address is the lobby's; back to full: the game's again
  if (current?.el === ov) {
    if (mini) leaveGameRoute();
    else routeGame(gamePath(current.gameId, current.mode, current.tourId));
  }
  ov.classList.remove('collapsed');
  if (!mini) ov.style.left = ov.style.top = '';
  document.body.classList.toggle('playing', !mini);
  // Safari takes its bar colour from theme-color: the player's black while a game is open
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', mini ? '#0e1114' : '#02040a');
}

/** The game page sits exactly beside the menu and under the header, measured from the page itself
 *  (the menu is a rail, a panel or hidden depending on width; the header height changes too). */
function placePlayer(ov: HTMLElement) {
  // the game page is its own full-screen overlay: no menu or header beside it
  if (!ov.isConnected) return;
  if (ov.classList.contains('mini') || innerWidth < 768) {
    ov.style.removeProperty('--pl-l');
    ov.style.removeProperty('--pl-t');
    return;
  }
  ov.style.setProperty('--pl-l', '0px');
  ov.style.setProperty('--pl-t', '0px');
}
const placeAll = () => current && placePlayer(current.el);
window.addEventListener('resize', placeAll);

/** Drag the mini player by its title bar; it stays inside the window. */
function dragMini(ov: HTMLElement) {
  const bar = $('[data-drag]', ov);
  bar.addEventListener('pointerdown', (e) => {
    if (!ov.classList.contains('mini') || (e.target as HTMLElement).closest('button')) return;
    const r = ov.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    bar.setPointerCapture(e.pointerId);
    ov.classList.add('dragging');
    const move = (m: PointerEvent) => {
      ov.style.left = `${Math.min(innerWidth - r.width - 8, Math.max(8, m.clientX - dx))}px`;
      ov.style.top = `${Math.min(innerHeight - 56, Math.max(8, m.clientY - dy))}px`;
    };
    const up = () => {
      ov.classList.remove('dragging');
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
}

/** a range when the return depends on the player's choices (Plinko board, Chicken cash-out point) */
function rtpText(g: LobbyGame) {
  if (!g.rtpRange) return pct(g.rtp ?? 0.96);
  const f = (v: number) => (Math.round(v * 1000) / 10).toFixed(1).replace(/\.0$/, '');
  return `${f(g.rtpRange[0])}–${f(g.rtpRange[1])}%`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function info(gameId: string) {
  const g = byId(gameId);
  if (!g) return;
  const rows: [string, string][] = [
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

// ------------------------------------------------------------------ the app: Raw Casino on the home screen
/** Android Chrome offers its own install prompt: keep it for our button instead of its mini bar */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let installEvt: InstallPrompt | null = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e as InstallPrompt;
});
addEventListener('appinstalled', () => {
  installEvt = null;
  document.querySelector('.ga-panel')?.closest('.modal')?.querySelector<HTMLElement>('.modal-x')?.click();
  toast(`${state.studio} is on your home screen.`, 'ok', { title: 'Added to home screen' });
});
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
document.body.classList.toggle('standalone', isStandalone());
function openGetApp() {
  if (matchMedia('(max-width: 1000px)').matches) setSide(false);
  const host = location.host || 'our site';
  let os: 'ios' | 'android' = /Android/i.test(navigator.userAgent) ? 'android' : 'ios';
  const { panel, close } = modal(`<div class="ga" data-ga></div>`);
  panel.classList.add('ga-panel');
  const root = panel.querySelector<HTMLElement>('[data-ga]')!;
  const row = (ic: string, label: string, hi = false) => `<div class="ga-mrow${hi ? ' hi' : ''}">${svg(ic)}<span>${label}</span></div>`;
  const step = (n: number, html: string) => `<li><i>${n}</i><span>${html}</span></li>`;
  const render = () => {
    const ios = os === 'ios';
    const mock = ios
      ? `<div class="ga-mock"><div class="ga-menu">${row('a-star', 'Add to Favourites')}${row('a-find', 'Find on Page')}${row('a-add', 'Add to Home Screen', true)}</div></div>`
      : `<div class="ga-mock android"><div class="ga-menu">${row('a-tab', 'New tab')}${row('a-hist', 'History')}${row('a-phone', 'Install app', true)}</div></div>`;
    const steps = ios
      ? [
          `Open <b>${esc(host)}</b> in Safari`,
          `Tap ${svg('a-share', 'ic ga-i')} <b>Share</b> (on newer iPhones, tap ${svg('a-hdots', 'ic ga-i')} first, then Share)`,
          `Scroll down and tap ${svg('a-add', 'ic ga-i')} <b>Add to Home Screen</b>`,
          `Tap <b>Add</b>`,
        ]
      : [
          `Open <b>${esc(host)}</b> in Chrome`,
          `Tap the ${svg('a-dots', 'ic ga-i')} <b>menu</b> at the top right`,
          `Tap <b>Install app</b> (or <b>Add to Home screen</b>)`,
          `Tap <b>Install</b>`,
        ];
    root.innerHTML = `<div class="ga-head"><img class="ga-ic" src="brand/app-192.png" alt=""><div><h2>Add ${esc(state.studio)} to your home screen</h2><p>One tap to open it, full screen, like an app.</p></div></div>
      <div class="ga-tabs" role="tablist"><button role="tab" aria-selected="${ios}" class="${ios ? 'on' : ''}" data-ga-os="ios">${svg('apple')}iPhone</button><button role="tab" aria-selected="${!ios}" class="${ios ? '' : 'on'}" data-ga-os="android">${svg('android')}Android</button></div>
      ${!ios && installEvt ? `<button class="ga-install" data-ga-install>${svg('a-phone')}Add to home screen</button><p class="ga-or">or add it yourself</p>` : ''}
      ${mock}
      <ol class="ga-steps">${steps.map((h, i) => step(i + 1, h)).join('')}</ol>
      <button class="ga-close" data-ga-close>Close</button>`;
  };
  render();
  root.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-ga-os]');
    if (b) {
      os = b.dataset.gaOs as typeof os;
      return render();
    }
    if (t.closest('[data-ga-close]')) return close();
    if (t.closest('[data-ga-install]') && installEvt) {
      const ev = installEvt;
      installEvt = null;
      await ev.prompt();
      const r = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
      if (r.outcome === 'accepted') close();
      else render();
    }
  });
}

/** Notifications: Daily Missions pinned first, then news (promotions, level-ups, deposits, rain, referrals, races).
 *  Rewards to claim live in the Rewards drawer, not here. Kept on this device; the bell counts what you haven't seen. */
type Note = { id: string; kind: 'raffle' | 'promo' | 'level' | 'deposit' | 'rain' | 'friend' | 'race' | 'account' | 'spins' | 'team' | 'release' | 'tour'; title: string; body: string; at: number; go?: string };
const NOTE_IC: Record<Note['kind'], string> = { tour: 'trophy', raffle: 'ticket', spins: 'slots', promo: 'promos', level: 'trophy', deposit: 'wallet', rain: 'chat', friend: 'refer', race: 'races', account: 'shield', team: 'support', release: 'new' };
/** a new game's note shows the game itself, not an icon */
const noteIcon = (n: Note) => {
  const g = n.kind === 'release' ? byId(/data-play="([^"]+)"/.exec(n.go ?? '')?.[1] ?? '') : undefined;
  return g?.thumb ? `<span class="nt-ic nt-art"><img src="${esc(g.thumb)}" alt="" loading="lazy"></span>` : `<span class="nt-ic">${svg(NOTE_IC[n.id.startsWith('raffle-') ? 'raffle' : n.kind])}</span>`;
};
/** each account keeps its own notifications: a new account on this device starts empty */
const nk = (k: string) => `${k}:${state.player}`;
function notes(): Note[] {
  try {
    return JSON.parse(store.get(nk('notes'), '[]') || '[]') as Note[];
  } catch {
    return [];
  }
}
/** notifications the player cleared: they don't come back */
const goneNotes = () => new Set<string>((store.get(nk('notesGone'), '') || '').split('|').filter(Boolean));
function removeNotes(ids: string[]) {
  const gone = goneNotes();
  ids.forEach((id) => gone.add(id));
  store.set(nk('notesGone'), [...gone].slice(-200).join('|'));
  store.set(nk('notes'), JSON.stringify(notes().filter((n) => !gone.has(n.id))));
  syncBell();
}
function addNote(n: Omit<Note, 'at'> & { at?: number }) {
  const list = notes();
  if (list.some((x) => x.id === n.id) || goneNotes().has(n.id)) return;
  list.unshift({ ...n, at: n.at ?? Date.now() });
  store.set(nk('notes'), JSON.stringify(list.slice(0, 40)));
  syncBell();
}
const seenAt = () => Number(store.get(nk('notesSeen'), '0'));
function seedNotes() {
  // the Beta stamps them when this account first sees them; the demo backdates them to look lived-in
  const now = Date.now();
  const back = (ms: number) => (REAL ? now : now - ms);
  addNote({ id: 'promo-gotw', kind: 'promo', title: `Game of the Week: ${byId(gotwId())?.name ?? 'Power Monger'}`, body: `Win up to ${Math.round(byId(gotwId())?.maxWinX ?? 5000).toLocaleString('en-US')}× your bet. Ends Monday.`, go: `data-play="${gotwId()}"`, at: back(3_600_000) });
  addNote({ id: 'promo-soon', kind: 'promo', title: 'Races and tournaments', body: 'The Daily Race and tournaments are live. See them in Promotions.', go: 'data-view="promos"', at: back(7_200_000) });
}
/** news that comes from the player's own account: a new VIP level, a deposit, a friend joining */
let lastLevel = -1;
function watchNotes() {
  if (vip) {
    const idx = vip.level.index;
    const known = Number(store.get(nk('noteLevel'), '-1'));
    if (known >= 0 && idx > known) addNote({ id: `level-${idx}`, kind: 'level', title: `You reached ${vip.level.name}`, body: vip.levelUpOwedUsd > 0 ? `Your level-up bonus is waiting in Rewards.` : 'See what your new level unlocks.', go: 'data-view="vip"' });
    if (idx !== lastLevel) store.set(nk('noteLevel'), String(idx));
    lastLevel = idx;
  }
  if (refs) {
    const known = Number(store.get(nk('noteFriends'), '-1'));
    if (known >= 0 && refs.friends.length > known) addNote({ id: `friend-${refs.friends.length}`, kind: 'friend', title: 'A friend joined with your link', body: 'You’ll earn on every bet they place.', go: 'data-refer' });
    store.set(nk('noteFriends'), String(refs.friends.length));
  }
}
let depCheck = 0;
/** a different account on this device: its own notifications, checked fresh */
function playerChanged() {
  depCheck = 0;
  lastLevel = -1;
  seedNotes();
  syncBell();
  // pick up deposits still on their way from before
  payments = [];
  setWalletPayments(payments);
  syncPending();
  if (signedIn() && REAL) watchPayments();
}
async function checkDeposits() {
  if (Date.now() - depCheck < 30_000 || !signedIn()) return;
  depCheck = Date.now();
  try {
    const txs = await state.api.call<MyTx[]>('lobby', 'myTransactions', { playerId: state.player, limit: 20 });
    for (const t of txs.filter((x) => x.type === 'deposit' && x.status === 'ok')) addNote({ id: `dep-${t.id}`, kind: 'deposit', title: 'Deposit arrived', body: `$${money(t.amount, t.currency).replace(` ${t.currency}`, '')} is in your balance.`, at: t.at });
  } catch {
    /* next time */
  }
}
// ------------------------------------------------------------------ surveys: one question at a time, from the back office
type SvQ = { id: string; type: 'nps' | 'rating' | 'choice' | 'multi' | 'text'; text: string; choices?: string[]; required: boolean; showIf?: { q: string; is: string } };
type MySurvey = { id: string; title: string; intro: string | null; questions: SvQ[]; rewardUsd: number; rewardSpins?: { count: number; gameId: string } | null; rewardNote?: 'confirm' | 'test' | null };
let survey: MySurvey | null = null;
let surveyWatch = false;
/** a live survey for this player: a note in the bell, and once per visit a gentle toast a little after the lobby opens */
async function loadSurvey() {
  // a survey sent while the lobby is open turns up without a reload: checked again every few minutes and on coming back to the tab
  if (!surveyWatch) {
    surveyWatch = true;
    setInterval(() => !survey && document.visibilityState === 'visible' && void loadSurvey(), 3 * 60_000);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && !survey && void loadSurvey());
  }
  if (!signedIn()) return;
  try {
    survey = await state.api.call<MySurvey | null>('lobby', 'mySurvey', { playerId: state.player });
  } catch {
    survey = null;
  }
  if (!survey) return;
  const sv = survey;
  const gift = sv.rewardUsd ? ` and get $${sv.rewardUsd}` : sv.rewardSpins ? ` and get ${sv.rewardSpins.count} free spins` : '';
  addNote({ id: `survey-${sv.id}`, kind: 'promo', title: sv.title, body: `${sv.questions.length} quick question${sv.questions.length === 1 ? '' : 's'}${gift ? `. Answer${gift}` : ''}.`, go: 'data-survey-open' });
  syncBell();
  let shown = '';
  try {
    shown = sessionStorage.getItem('slotzi.survey') ?? '';
  } catch {
    /* private mode */
  }
  if (shown === sv.id) return;
  try {
    sessionStorage.setItem('slotzi.survey', sv.id);
  } catch {
    /* private mode */
  }
  // a pop-up of its own, once per visit, but never over a game or another pop-up: it waits for a quiet moment
  const offer = (tries = 0) => {
    if (survey?.id !== sv.id) return;
    if (current || document.querySelector('body > .modal') || document.hidden) return void (tries < 40 && setTimeout(() => offer(tries + 1), 15_000));
    openSurvey();
  };
  setTimeout(offer, 3000);
}
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.8l2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.1l-5.6 3 1.1-6.3L2.9 9.4l6.3-.9z"/></svg>';
// ------------------------------------------------------------------ Take a break: kept on the account, the site locks
/** when this player's break ends (0: not on one). On the real site it's the server's; the demo keeps it in the browser */
let breakUntil = 0;
const breakEnds = () => (REAL ? breakUntil : Number(stFlags().breakUntil ?? 0));
const longDate = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** asks the server whether they're on a break (and carries over one set on this browser before breaks were kept on the account) */
async function loadBreak() {
  if (!REAL || !signedIn()) return;
  try {
    const local = Number(stFlags().breakUntil ?? 0);
    let b = await state.api.call<{ until: number } | null>('lobby', 'myBreak', { playerId: state.player });
    if (!b && local > Date.now()) b = await state.api.call<{ until: number }>('lobby', 'takeBreak', { playerId: state.player, until: local });
    if (local) setFlag('breakUntil', 0);
    breakUntil = b?.until ?? 0;
  } catch {
    return;
  }
  breakLock();
}
/** the whole site locks while they're on a break: a countdown, and a way to end it early with a code sent to their email */
function breakLock() {
  const old = document.querySelector<HTMLElement>('.brk-lock');
  if (!(REAL && signedIn() && breakUntil > Date.now())) return void old?.remove();
  if (old) return;
  current?.close();
  const el = document.createElement('div');
  el.className = 'brk-lock';
  el.innerHTML = `<div class="brk-card" role="dialog" aria-modal="true" aria-labelledby="brk-h">
    <span class="lo-ic">${svg('clock')}</span>
    <h2 id="brk-h">You’re on a break</h2>
    <p>You asked us to close games until <b>${esc(longDate(breakUntil))}</b>. Everything opens again by itself when the timer runs out.</p>
    <div class="brk-timer" data-brk-t aria-live="off"></div>
    <div class="brk-step" data-brk-step>
      <div class="lo-btns"><button class="lo-cancel" data-brk-out>Log out</button><button class="lo-go" data-brk-ask>End it early</button></div>
      <button class="brk-link" data-brk-help>Talk to support</button>
    </div>
  </div>`;
  document.body.appendChild(el);
  const tEl = el.querySelector<HTMLElement>('[data-brk-t]')!;
  const tick = () => {
    const left = breakUntil - Date.now();
    if (left <= 0 || !el.isConnected) {
      clearInterval(iv);
      if (left <= 0) {
        breakUntil = 0;
        el.remove();
        renderContent();
        toast('Welcome back. Games are open again.', 'ok', { title: 'Your break is over' });
      }
      return;
    }
    const d = Math.floor(left / 86_400_000), h = Math.floor(left / 3_600_000) % 24, m = Math.floor(left / 60_000) % 60, sec = Math.floor(left / 1000) % 60;
    const cell = (n: number, l: string) => `<span><b>${String(n).padStart(2, '0')}</b><small>${l}</small></span>`;
    tEl.innerHTML = `${d ? cell(d, d === 1 ? 'day' : 'days') : ''}${cell(h, 'hours')}${cell(m, 'min')}${cell(sec, 'sec')}`;
  };
  const iv = setInterval(tick, 1000);
  tick();
  // support may end it (a break taken by mistake): check every 30 seconds and unlock straight away
  const watch = setInterval(async () => {
    if (!el.isConnected) return clearInterval(watch);
    const b = await state.api.call<{ until: number } | null>('lobby', 'myBreak', { playerId: state.player }).catch(() => undefined);
    if (b === null) {
      clearInterval(watch);
      breakUntil = 0;
      el.remove();
      renderContent();
      toast('Games are open again.', 'ok', { title: 'Your break has ended' });
    }
  }, 30_000);
  const step = el.querySelector<HTMLElement>('[data-brk-step]')!;
  el.querySelector('[data-brk-out]')!.addEventListener('click', () => void logout());
  // support opens above the lock; the lock comes back when it closes
  el.querySelector('[data-brk-help]')!.addEventListener('click', () => {
    el.hidden = true;
    liveSupport();
    const back = setInterval(() => {
      if (document.querySelector('body > .modal')) return;
      clearInterval(back);
      if (el.isConnected) el.hidden = false;
    }, 400);
  });
  el.querySelector('[data-brk-ask]')!.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    b.disabled = true;
    try {
      const r = await state.api.call<{ sent: boolean; email?: string }>('lobby', 'breakUnlockCode', { playerId: state.player });
      if (!r.sent) return void loadBreak();
      step.innerHTML = `<p class="brk-sent">We’ve sent a 6-digit code to <b>${esc(r.email ?? 'your email')}</b>. Enter it to end your break now.</p>
        <form class="brk-code" data-brk-form novalidate><input inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" aria-label="Code from the email" required><button class="lo-go">End my break</button></form>
        <p class="brk-err" data-brk-err role="alert" hidden></p>
        <button class="brk-link" data-brk-keep>Keep my break</button>`;
      const form = step.querySelector<HTMLFormElement>('[data-brk-form]')!;
      const inp = form.querySelector('input')!;
      const err = step.querySelector<HTMLElement>('[data-brk-err]')!;
      inp.focus();
      step.querySelector('[data-brk-keep]')!.addEventListener('click', () => { el.remove(); breakLock(); });
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const code = inp.value.replace(/\D/g, '');
        if (code.length !== 6) return void ((err.textContent = 'Enter the 6 digits from the email.'), (err.hidden = false), inp.focus());
        try {
          await state.api.call('lobby', 'breakUnlock', { playerId: state.player, code });
          breakUntil = 0;
          el.remove();
          renderContent();
          toast('Your break has ended. Play safe, and take another any time.', 'ok', { title: 'Break ended' });
        } catch (er) {
          err.textContent = errMsg(er);
          err.hidden = false;
          inp.select();
        }
      });
    } catch (er) {
      toast(errMsg(er), 'err');
      b.disabled = false;
    }
  });
}
/** the Beta feedback survey (the Beta tag): the same survey pop-up, opened by the player whenever they like */
async function openFeedback() {
  if (!signedIn()) {
    toast('Sign in and tell us what you think of the Beta.', 'info', { title: 'We’d love your feedback' });
    return;
  }
  try {
    openSurvey(await state.api.call<MySurvey>('lobby', 'feedbackSurvey', { playerId: state.player }));
  } catch (er) {
    toast(errMsg(er), 'err');
  }
}
function openSurvey(given?: MySurvey) {
  const sv = given ?? survey;
  if (!sv) return;
  const onDemand = !!given;
  const answers: Record<string, number | string | string[]> = {};
  let step = -1; // -1 is the intro
  let done = false;
  const { panel, close } = modal(`<div class="sv" data-sv></div>`, {
    sheet: true,
    onClose: () => {
      // closed before the end: it comes back in a few days
      if (!done && !onDemand) void state.api.call('lobby', 'laterSurvey', { playerId: state.player, id: sv.id }).catch(() => undefined);
    },
  });
  panel.classList.add('sv-panel');
  const box = panel.querySelector<HTMLElement>('[data-sv]')!;
  // follow-ups only count when their answer was given: the progress and the questions shown follow what they picked
  const asked = (q: SvQ) => !q.showIf || answers[q.showIf.q] === q.showIf.is;
  const list = () => sv.questions.filter(asked);
  const has = (q: SvQ) => {
    const v = answers[q.id];
    return !(v === undefined || v === '' || (Array.isArray(v) && !v.length));
  };
  const next = () => {
    if (step < list().length - 1) {
      step++;
      draw();
    } else void submit();
  };
  const draw = () => {
    if (step < 0) {
      box.innerHTML = `<div class="sv-intro"><span class="lo-ic">${svg('heart')}</span><h2>${esc(sv.title)}</h2><p>${esc(sv.intro ?? 'We read every answer. It helps us make Raw Casino better for you.')}</p>
        <div class="sv-meta"><span>${list().length} question${list().length === 1 ? '' : 's'}</span><span>About ${Math.max(1, Math.round(list().length * 0.25))} minute${list().length > 5 ? 's' : ''}</span>${sv.rewardNote !== 'test' && sv.rewardUsd ? `<span class="sv-gift">$${sv.rewardUsd} when you finish</span>` : ''}${sv.rewardNote !== 'test' && sv.rewardSpins ? `<span class="sv-gift">${sv.rewardSpins.count} free spins when you finish</span>` : ''}${sv.rewardNote === 'confirm' ? '<span>Paid once your email is confirmed</span>' : ''}</div>
        <div class="lo-btns"><button class="lo-cancel" data-sv-later>Not now</button><button class="lo-go" data-sv-start>Start</button></div>
        <p class="sv-safe">${svg('shield')} We never ask for your password, codes, card details or seed phrase in a survey.</p></div>`;
      box.querySelector('[data-sv-start]')!.addEventListener('click', next);
      box.querySelector('[data-sv-later]')!.addEventListener('click', close);
      return;
    }
    const qs = list();
    const n = qs.length;
    const q = qs[step]!;
    const v = answers[q.id];
    let field = '';
    if (q.type === 'nps')
      field = `<div class="sv-nps">${Array.from({ length: 11 }, (_, k) => `<button data-v="${k}" class="${v === k ? 'on' : ''}">${k}</button>`).join('')}</div><div class="sv-ends"><span>Not likely</span><span>Very likely</span></div>`;
    else if (q.type === 'rating') field = `<div class="sv-stars">${[1, 2, 3, 4, 5].map((k) => `<button data-v="${k}" class="${typeof v === 'number' && k <= v ? 'on' : ''}" aria-label="${k} out of 5">${STAR}</button>`).join('')}</div>`;
    else if (q.type === 'choice' || q.type === 'multi')
      field = `<div class="sv-ch">${(q.choices ?? []).map((c, k) => `<button data-c="${esc(c)}" class="${(Array.isArray(v) ? v.includes(c) : v === c) ? 'on' : ''}"><kbd>${String.fromCharCode(65 + k)}</kbd>${esc(c)}${q.type === 'multi' ? '<i class="sv-tick"></i>' : ''}</button>`).join('')}</div>${q.type === 'multi' ? '<p class="sv-hint">Pick as many as you like</p>' : ''}`;
    else field = `<textarea data-sv-text rows="4" maxlength="1000" placeholder="Type your answer">${esc(typeof v === 'string' ? v : '')}</textarea>`;
    const auto = q.type === 'nps' || q.type === 'rating' || q.type === 'choice';
    box.innerHTML = `<div class="sv-top"><span class="sv-bar"><i style="width:${(step / n) * 100}%"></i></span><span class="sv-count">${step + 1} of ${n}</span></div>
      <div class="sv-q" data-q><h2>${esc(q.text)}${q.required ? '' : ' <small>(optional)</small>'}</h2>${field}</div>
      <div class="lo-btns"><button class="lo-cancel" data-sv-back>${step ? 'Back' : 'Close'}</button><button class="lo-go" data-sv-next ${(q.required && !has(q)) || auto ? (q.required && !has(q) ? 'disabled' : '') : ''}>${step === n - 1 ? 'Send answers' : q.required || has(q) ? 'Next' : 'Skip'}</button></div>`;
    const go = box.querySelector<HTMLButtonElement>('[data-sv-next]')!;
    const refresh = () => {
      go.disabled = q.required && !has(q);
      go.textContent = step === n - 1 ? 'Send answers' : q.required || has(q) ? 'Next' : 'Skip';
    };
    box.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => b.addEventListener('click', () => {
      answers[q.id] = Number(b.dataset.v);
      box.querySelectorAll<HTMLElement>('[data-v]').forEach((x) => x.classList.toggle('on', q.type === 'rating' ? Number(x.dataset.v) <= Number(b.dataset.v) : x === b));
      refresh();
      setTimeout(next, 280);
    }));
    box.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => b.addEventListener('click', () => {
      const c = b.dataset.c!;
      if (q.type === 'multi') {
        const cur = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
        answers[q.id] = cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c];
        b.classList.toggle('on');
        refresh();
      } else {
        answers[q.id] = c;
        box.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('on', x === b));
        refresh();
        setTimeout(next, 280);
      }
    }));
    const ta = box.querySelector<HTMLTextAreaElement>('[data-sv-text]');
    if (ta) {
      ta.addEventListener('input', () => ((answers[q.id] = ta.value.trim()), refresh()));
      setTimeout(() => ta.focus(), 60);
    }
    go.addEventListener('click', next);
    box.querySelector('[data-sv-back]')!.addEventListener('click', () => (step ? (step--, draw()) : close()));
  };
  const submit = async () => {
    const go = box.querySelector<HTMLButtonElement>('[data-sv-next]');
    if (go) go.disabled = true;
    try {
      const r = await state.api.call<{ ok: boolean; rewardUsd: number; spins?: number; spinsGame?: string | null; held?: 'confirm' | 'test' | null; heldUsd?: number; heldSpins?: number }>('lobby', 'answerSurvey', { playerId: state.player, id: sv.id, answers });
      done = true;
      if (!onDemand) survey = null;
      box.innerHTML = `<div class="sv-intro sv-done"><span class="lo-ic">${svg('heart')}</span><h2>Thank you!</h2><p>${r.held === 'confirm' ? `Your ${r.heldUsd ? `$${r.heldUsd}` : `${r.heldSpins} free spins`} thank-you is waiting: confirm your email and it lands in your account straight away. ` : r.held === 'test' ? 'Test accounts don’t get the thank-you. ' : ''}${r.rewardUsd ? `$${r.rewardUsd} is in your balance. ` : ''}${r.spins ? `${r.spins} free spins are waiting for you${r.spinsGame ? ` on ${esc(state.games.find((g) => g.id === r.spinsGame)?.name ?? 'the game')}` : ''}. ` : ''}We read every answer, and it shapes what we build next.</p><div class="lo-btns one"><button class="lo-go" data-sv-close>Back to the casino</button></div></div>`;
      box.querySelector('[data-sv-close]')!.addEventListener('click', close);
      // the thank-you lands now and says what it is (so it's never mistaken for a round's win later)
      if (r.rewardUsd) {
        void refreshBalance();
        toast(`$${r.rewardUsd.toFixed(2)} is in your balance.`, 'ok', { title: 'Thanks for your feedback' });
      }
      if (r.spins) toast(`${r.spins} free spins are waiting for you.`, 'ok', { title: 'Thanks for your feedback' });
    } catch (e) {
      toast(errMsg(e), 'err');
      if (go) go.disabled = false;
    }
  };
  draw();
}

/** the Real Site account: unconfirmed email shows as a pinned alert in Notifications until it's confirmed */
let me: { email: string | null; name: string; verified: boolean; tfa?: boolean } | null = null;
async function loadMe() {
  if (!REAL || !signedIn()) return void (me = null);
  try {
    const a = await state.api.call<{ exists: boolean; email: string | null; name: string; verified: boolean; tfa?: boolean }>('lobby', 'account', { playerId: state.player });
    me = a.exists ? a : null;
    // this device may not know the username yet (signed in elsewhere, storage cleared): take it from the account
    if (me?.name && me.name !== prefs.nick) {
      prefs.nick = me.name;
      store.set('nick', me.name);
      document.querySelectorAll('.ld-mt > b').forEach((el) => (el.textContent = me!.name));
    }
    // security events (a sign-in on a new device, a password change) also land in the bell, once each
    if (me?.email) {
      // no mobile yet and a gift for adding one: a nudge in the bell, and once a day a toast
      void state.api.call<PhoneInfo>('lobby', 'myPhone', { playerId: state.player }).then((r) => {
        phoneInfo = r;
        if (r.phone || !r.giftUsd) return;
        const go = () => { stSec = 'account'; state.view = 'settings'; renderContent(); };
        addNote({ id: 'mobile-gift', kind: 'account', title: `Add your mobile, get $${r.giftUsd}`, body: 'For account recovery and security checks. A one-time cash gift.', go: 'data-view="settings"' });
        const day = new Date().toISOString().slice(0, 10);
        if (store.get('mobileNudge', '') !== day) {
          store.set('mobileNudge', day);
          setTimeout(() => toast(`Add your mobile number and get $${r.giftUsd} in cash.`, 'info', { title: 'A small gift', action: { label: 'Add mobile', run: go } }), 4000);
        }
      }).catch(() => undefined);
      const sec = await loadSecurity();
      for (const x of sec?.alerts ?? []) addNote({ id: `sec-${x.id}`, kind: 'account', title: 'Security alert', body: `${x.text}. Not you? Change your password and sign out other devices.`, go: 'data-sec-open' });
    }
  } catch {
    /* keep the last */
  }
  syncBell();
}
const needsVerify = () => !!(REAL && signedIn() && me && me.email && !me.verified);
function notesHtml() {
  const items: string[] = [];
  if (needsVerify())
    items.push(`<div class="nt nt-verify"><span class="nt-ic">${svg('bell')}</span><span class="nt-t"><b>Confirm your email</b><em>We sent a 6-digit code to ${esc(me!.email!)}. Confirm it to keep your account safe and to withdraw.</em><button class="nt-go" data-verify>Enter code</button></span></div>`);
  // the welcome-back check-in, any time: closing it doesn't lose it
  if (REAL && signedIn() && state.mode !== 'fun')
    items.push(`<button class="nt nt-ms nt-ci" data-ci-open><span class="nt-ic nt-ci-ic">${vip ? badge(vip.level.tier, 'md') : svg('spark')}</span><span class="nt-t"><small>Welcome back</small><b>Your check-in</b><em>Where you stand today and what's new since your last visit</em></span>${svg('chev')}</button>`);
  const ms = noteHtml();
  if (ms) items.push(ms);
  const seen = seenAt();
  const list = notes();
  if (list.length) items.push(`<div class="nt-sec"><span>Latest</span><button class="nt-clear" data-nt-clear>Clear all</button></div>`);
  for (const n of [...list].sort((a, b) => b.at - a.at).slice(0, 12)) {
    items.push(`<div class="nt-wrap" data-nt="${esc(n.id)}"><button class="nt nt-row${n.at > seen ? ' new' : ''}" ${n.go ?? ''}>${noteIcon(n)}<span class="nt-t"><b>${esc(n.title)}</b><em>${esc(n.body)}</em><small class="nt-when">${ago(n.at)}</small></span></button><button class="nt-x" data-nt-x aria-label="Remove notification">${svg('close')}</button></div>`);
  }
  return `<div class="hp-head"><b>Notifications</b></div>${
    items.length ? `<div class="nt-list">${items.join('')}</div>` : `<div class="hp-empty">${svg('bell')}<b>You're all caught up</b><small>Promotions, level-ups and deposits show up here.</small></div>`
  }`;
}
/** the bell's badge: news you haven't opened yet, plus a mission reward that's ready */
function syncBell() {
  const n = notes().filter((x) => x.at > seenAt()).length + (missionsReady() ? 1 : 0) + (needsVerify() ? 1 : 0);
  const b = document.querySelector('[data-notes]');
  if (!b) return;
  let dot = b.querySelector<HTMLElement>('.cnt');
  if (!dot) {
    dot = document.createElement('i');
    dot.className = 'cnt bell';
    b.appendChild(dot);
  }
  dot.hidden = !n;
  dot.textContent = String(n);
  const pop = $('[data-hpop]');
  if (!pop.hidden && pop.dataset.kind === 'notes') pop.innerHTML = notesHtml();
}
/** the username field says straight away whether a name is free */
let nickT: ReturnType<typeof setTimeout> | undefined;
document.addEventListener('input', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLInputElement>('[data-nick]');
  if (!el) return;
  const hint = document.querySelector<HTMLElement>('[data-nick-hint]');
  if (!hint) return;
  const n = el.value.trim();
  clearTimeout(nickT);
  hint.className = 'st-nick';
  if (n === prefs.nick) return void (hint.textContent = 'This is your username.');
  if (!/^[A-Za-z0-9_.-]{3,20}$/.test(n)) {
    hint.textContent = n.length < 3 ? 'At least 3 characters.' : 'Only letters, numbers, dots, dashes or underscores.';
    hint.classList.add('bad');
    return;
  }
  hint.textContent = 'Checking…';
  nickT = setTimeout(() => {
    void state.api
      .call<{ free: boolean }>('lobby', 'nameFree', { playerId: state.player, name: n })
      .then((r) => {
        if (el.value.trim() !== n) return;
        hint.textContent = r.free ? `${n} is free.` : `${n} is taken. Try another.`;
        hint.classList.toggle('ok', r.free);
        hint.classList.toggle('bad', !r.free);
      })
      .catch(() => (hint.textContent = ''));
  }, 350);
});
/** remove one notification (it folds away), or all of them */
document.addEventListener(
  'click',
  (e) => {
    const t = e.target as HTMLElement;
    const x = t.closest<HTMLElement>('[data-nt-x]');
    const all = t.closest<HTMLElement>('[data-nt-clear]');
    if (!x && !all) return;
    e.stopPropagation();
    e.preventDefault();
    if (all) {
      const rows = [...document.querySelectorAll<HTMLElement>('[data-hpop] [data-nt]')];
      rows.forEach((r, i) => {
        r.style.height = `${r.offsetHeight}px`;
        setTimeout(() => r.classList.add('out'), 20 + i * 40);
      });
      setTimeout(() => removeNotes(notes().map((n) => n.id)), rows.length * 40 + 260);
      return;
    }
    const row = x!.closest<HTMLElement>('[data-nt]')!;
    row.style.height = `${row.offsetHeight}px`;
    requestAnimationFrame(() => row.classList.add('out'));
    setTimeout(() => removeNotes([row.dataset.nt!]), 280);
  },
  true,
);
function headerPop(kind: 'notes' | 'account') {
  const pop = $('[data-hpop]');
  if (!pop.hidden && pop.dataset.kind === kind) {
    pop.hidden = true;
    return syncHeaderPop();
  }
  closePopups();
  $('[data-rw-pop]').hidden = true;
  pop.dataset.kind = kind;
  pop.classList.toggle('acct', kind === 'account');
  pop.innerHTML =
    kind === 'notes'
      ? notesHtml()
      : `${levelLine('menu')}<button class="hp-row" data-wallet>${svg('wallet')}<span>Wallet</span></button>
        <button class="hp-row" data-view="bets">${svg('bets')}<span>My Bets</span></button>
        <button class="hp-row" data-view="txs">${svg('txs')}<span>Transactions</span></button>
        <button class="hp-row" data-rewards>${svg('gift')}<span>Rewards</span></button>
        <button class="hp-row" data-view="vip">${svg('trophy')}<span>VIP Club</span></button>
        <button class="hp-row" data-refer>${svg('refer')}<span>Refer-A-Friend</span></button>
        <button class="hp-row" data-support>${svg('support')}<span>Live Support</span></button>
        <button class="hp-row" data-get-app>${svg('a-phone')}<span>Add to home screen</span></button>
        <button class="hp-row" data-view="settings">${svg('settings')}<span>Settings</span></button>
        <button class="hp-row hp-out" data-logout>${svg('logout')}<span>Log out</span></button>
        <div class="hp-site" role="radiogroup" aria-label="Site"><button role="radio" aria-checked="${!REAL}" class="${REAL ? '' : 'on'}" data-site="demo">Demo</button><button role="radio" aria-checked="${REAL}" class="${REAL ? 'on' : ''}" data-site="real">Beta</button></div>
        <button class="hp-me" data-profile-open aria-label="Edit profile"><span class="hp-av">${esc((prefs.nick || state.player.replace(/^guest-/, '')).slice(0, 1).toUpperCase())}</span><span class="hp-mt"><b>${esc(prefs.nick || 'Set a username')}</b><small>${REAL ? 'Your account' : 'Demo · play money'}</small></span><span class="hp-pen">${svg('pen')}</span></button>`;
  pop.hidden = false;
  syncHeaderPop();
  if (kind === 'notes') {
    store.set(nk('notesSeen'), String(Date.now()));
    setTimeout(syncBell, 0);
  }
}
/** Mark the header button whose dropdown is open (Rainbet: lighter button, chevron flips up). */
function syncHeaderPop() {
  const pop = $('[data-hpop]');
  $('[data-account]').classList.toggle('on', !pop.hidden && pop.dataset.kind === 'account');
  $('[data-notes]').classList.toggle('on', !pop.hidden && pop.dataset.kind === 'notes');
}

/** the wallet: Deposit / Withdraw / Buy / Tip / Redeem (Rainbet layout) */
async function currencyPicker() {
  walletDrop(false);
  const w = REAL && signedIn() ? await state.api.call<Welcome & { eligible: boolean }>('lobby', 'welcomeOffer', { playerId: state.player }).catch(() => undefined) : undefined;
  const mine = REAL && signedIn() ? await state.api.call<{ withdrawals?: { id: string; amountUsd: number; status: string; createdAt: number; rejectReason?: string }[] }>('lobby', 'payments', { playerId: state.player }).catch(() => undefined) : undefined;
  type CashInfo = NonNullable<WalletCtx['cash']>['info'];
  const cashAll = REAL && signedIn() ? await state.api.call<CashInfo & { testDeposits?: boolean }>('lobby', 'myCashRequest', { playerId: state.player }).catch(() => undefined) : undefined;
  // test deposits (the site's switch) or, with no cashier, asking for cash
  const testDepositsOn = !cashAll || !!cashAll.testDeposits;
  const cashInfo = testDepositsOn ? undefined : cashAll;
  if (cashInfo?.last?.status === 'pending') watchCash();
  openWallet({
    redeem: REAL && signedIn()
      ? async (code) => {
          const r = await state.api.call<{ what: string; kind: 'cash' | 'spins'; gameId: string | null }>('lobby', 'redeemCode', { playerId: state.player, code });
          if (r.kind === 'cash') void refreshBalance();
          toast(r.kind === 'cash' ? 'It’s in your balance. Have fun!' : 'Find them in Rewards, or open the game.', 'ok', { title: `${r.what} unlocked` });
          return r;
        }
      : undefined,
    sendTip: REAL && signedIn()
      ? async (to, usd) => {
          const r = await state.api.call<{ to: string; amountUsd: number; balance: number }>('lobby', 'sendTip', { playerId: state.player, to, amountUsd: usd });
          if (typeof r.balance === 'number') rollBalance(r.balance, { down: true });
          else void refreshBalance();
          toast(`$${r.amountUsd.toFixed(2)} sent to ${r.to}.`, 'ok', { title: 'Tip sent' });
          return r;
        }
      : undefined,
    findPlayers: REAL && signedIn() ? (q) => state.api.call<{ name: string }[]>('lobby', 'findPlayers', { playerId: state.player, q }) : undefined,
    cash: cashInfo
      ? {
          info: cashInfo,
          request: async () => {
            const r = await state.api.call<{ request: { status: string; givenUsd?: number; amountUsd: number } }>('lobby', 'requestCash', { playerId: state.player });
            if (r.request.status === 'given') {
              await refreshBalance();
              toast('It’s in your balance. Have fun!', 'ok', { title: `$${(r.request.givenUsd ?? r.request.amountUsd).toLocaleString('en-US')} added` });
            } else {
              toast('Our team adds it soon, and we’ll email you when it’s in.', 'ok', { title: 'Cash requested' });
              watchCash();
            }
            return state.api.call<CashInfo>('lobby', 'myCashRequest', { playerId: state.player });
          },
        }
      : undefined,
    offer: w?.eligible ? w : undefined,
    withdrawals: mine?.withdrawals,
    withdraw: REAL && signedIn()
      ? async (usd, to) => {
          const r = await state.api.call<{ balance: number }>('lobby', 'withdraw', { playerId: state.player, currency: state.currency, amountUsd: usd, ...to });
          rollBalance(r.balance);
          toast('Our team checks it, then it’s sent to your wallet. You can cancel it until then.', 'ok', { title: `$${usd.toFixed(2)} withdrawal requested` });
        }
      : undefined,
    cancelWithdrawal: REAL && signedIn()
      ? async (id) => {
          const r = await state.api.call<{ balance: number }>('lobby', 'cancelWithdrawal', { playerId: state.player, id });
          rollBalance(r.balance);
          toast('The money is back in your balance.', 'ok', { title: 'Withdrawal cancelled' });
        }
      : undefined,
    player: state.player, balance: state.balance, logo: state.logo, brandName: state.studio,
    amount: (m) => `$${(m / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    deposit: REAL && signedIn() && testDepositsOn
      ? async (usd, how) => {
          const d = await state.api.call<Payment>('lobby', 'deposit', { playerId: state.player, currency: state.currency, amountUsd: usd, ...how });
          payments = [d, ...payments.filter((x) => x.id !== d.id)];
          setWalletPayments(payments);
          syncPending();
          toast(d.method === 'card' ? 'Waiting for your bank to approve it.' : `Waiting for ${d.needed} network confirmation${d.needed === 1 ? '' : 's'}. It lands in your balance once confirmed.`, 'info', { title: `$${usd} deposit on its way` });
          watchPayments();
        }
      : undefined,
  });
}

// ------------------------------------------------------------------ a cash request waiting for the team
/** while the player's cash request waits, check every few seconds; once it's given the balance goes up, a message
 *  says so and an open wallet shows it (turned down: the wallet shows why) */
let cashTimer = 0;
let cashChecked = false;
/** once a visit (after the balance first loads): a request still waiting from before is watched too */
async function checkCashOnce() {
  if (cashChecked || !REAL || !signedIn()) return;
  cashChecked = true;
  const info = await state.api.call<WalletCashInfo>('lobby', 'myCashRequest', { playerId: state.player }).catch(() => null);
  if (info?.last?.status === 'pending') watchCash();
}
function watchCash() {
  if (cashTimer || !REAL || !signedIn()) return;
  const tick = async () => {
    cashTimer = 0;
    if (!signedIn()) return;
    const info = await state.api.call<WalletCashInfo & { testDeposits?: boolean }>('lobby', 'myCashRequest', { playerId: state.player }).catch(() => null);
    if (!info?.last) return;
    if (info.last.status === 'pending') {
      cashTimer = window.setTimeout(() => void tick(), 6000);
      return;
    }
    setCashInfo(info);
    if (info.last.status === 'given') {
      await refreshBalance();
      toast('It’s in your balance. Have fun!', 'ok', { title: `$${(info.last.givenUsd ?? info.last.amountUsd).toLocaleString('en-US')} added` });
    } else toast(info.last.reason ?? 'You can ask again.', 'warn', { title: 'Cash request not given' });
  };
  cashTimer = window.setTimeout(() => void tick(), 6000);
}

// ------------------------------------------------------------------ deposits on their way
/** deposits pending (and just landed): the wallet shows them, the wallet button spins while one is on its way */
let payments: Payment[] = [];
let payTimer = 0;
function syncPending() {
  const n = payments.filter((d) => d.status === 'pending').length;
  $$('[data-wallet]').forEach((b) => {
    b.classList.toggle('pend', n > 0);
    b.setAttribute('aria-label', n ? `Wallet: ${n} deposit${n === 1 ? '' : 's'} on their way` : 'Wallet');
  });
}
/** check on deposits every couple of seconds while any are pending; credit the ones that land */
function watchPayments() {
  if (payTimer) return;
  const tickPay = async () => {
    payTimer = 0;
    if (!signedIn() || !REAL) return;
    const before = new Map(payments.map((d) => [d.id, d.status]));
    try {
      const r = await state.api.call<{ payments: Payment[]; balance?: number }>('lobby', 'payments', { playerId: state.player });
      payments = r.payments;
      setWalletPayments(payments);
      syncPending();
      if (state.view === 'txs') {
        if (payments.some((d) => d.status === 'completed' && before.get(d.id) === 'pending')) acct.txs = null;
        renderContent();
      }
      for (const d of payments) if (d.status === 'completed' && before.get(d.id) === 'pending') depositLanded(d, r.balance);
    } catch {
      /* try again next tick */
    }
    if (payments.some((d) => d.status === 'pending')) payTimer = window.setTimeout(() => void tickPay(), 2_000);
  };
  payTimer = window.setTimeout(() => void tickPay(), 1_200);
}
/** a deposit has been confirmed: the balance rolls up, a short note says so; a first deposit's free spins get their sheet */
function depositLanded(d: Payment, balance?: number) {
  if (balance !== undefined) rollBalance(balance);
  depCheck = 0;
  void checkDeposits();
  sfx.play('prize_epic', { gain: 0.6 });
  const btn = document.querySelector<HTMLElement>('.hdr [data-wallet]');
  if (btn) confetti(btn);
  void loadRewards();
  if (d.welcome) return void setTimeout(() => spinsReady(d.amountUsd, d.welcome as unknown as Welcome), 500);
  toast(`$${d.amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} is in your balance.`, 'ok', { title: 'Deposit confirmed', ms: 5000 });
}
/** first deposit with the welcome offer: the free spins are the way in */
function spinsReady(usd: number, w: Welcome) {
  const g = byId(w.gameId);
  const { panel, close } = modal(`<div class="ob-spins">
      <div class="ob-spins-art ob-foil">${g?.promo ? `<img src="${esc(g.promo)}" alt="">` : ''}<i class="ob-art-fade" aria-hidden="true"></i>${FOIL}
        <div class="ob-art-c"><span class="ob-sticker">First deposit · $${usd}</span><b class="ob-big">${w.count}<small>${wWord(w)}</small></b><p>on <b>${esc(w.gameName)}</b> are ready</p></div></div>
      <div class="ob">
        <p class="ob-sub">$${usd} is in your balance and your ${wWord(w)} are waiting. ${w.kind === 'bets' ? `Set your bet to $${w.betUsd.toFixed(2)} and each one is on us` : `They play at $${w.betUsd.toFixed(2)} each`}, and every win lands in your balance.</p>
        <button class="ob-go" data-ob-play="${esc(w.gameId)}">Play your ${wWord(w)}</button>
        <button class="ob-ghost" data-ob-all>See all games</button></div></div>`, { sheet: true });
  panel.classList.add('ob-panel', 'ob-panel-spins');
  foilLight(panel.querySelector<HTMLElement>('.ob-foil'));
  sfx.play('prize_epic', { gain: 1 });
  confetti(panel.querySelector('.ob-big') ?? panel);
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-ob-play]');
    if (b) {
      close();
      return void launch(b.dataset.obPlay!, 'real');
    }
    if (t.closest('[data-ob-all]')) {
      close();
      state.view = 'home';
      renderContent();
    }
  });
}
const setSide = (open: boolean) => document.body.classList.toggle('side-open', open);

// ------------------------------------------------------------------ boot

const bootStart = performance.now();
/** fade the logo preloader out once the lobby has painted (held briefly so it never just flashes) */
function hidePreload() {
  const pl = document.getElementById('preload');
  if (!pl) return;
  const wait = Math.max(0, 650 - (performance.now() - bootStart));
  setTimeout(() => {
    pl.classList.add('out');
    setTimeout(() => pl.remove(), 500);
  }, wait);
}

type SiteStatus = { rev?: string; blocked?: boolean; needTerms?: boolean; maintenance: { title: string; message: string; backAt: number | null } | null; notice: { text: string; tone: 'info' | 'warning' | 'success'; link: string | null; endsAt: number | null } | null; upcoming?: { from: number; backAt: number | null } | null };
/** the whole site closed for maintenance (System → Site status in the back office) */
function maintenancePage(m: NonNullable<SiteStatus['maintenance']>) {
  document.body.classList.add('maint-on');
  // a slow-drifting wall of our own game art behind a dark veil; the foil logo, the message and a live countdown in front
  const ART = ['thunder-wheel', 'lantern-lode', 'crash', 'plinko', 'roulette', 'dice', 'blackjack', 'chicken', 'wheel', 'craps', 'tycoon-street', 'emerald-fortune'];
  const col = (k: number) => `<div class="mt-col" style="--d:${46 + k * 7}s;--o:${k % 2 ? '-50%' : '0%'}">${[...ART.slice(k * 3), ...ART.slice(0, k * 3), ...ART].slice(0, 8).map((g) => `<img src="art/${g}/tile.png" alt="" loading="lazy">`).join('').repeat(2)}</div>`;
  const logo = new URL(state.logo, document.baseURI).href;
  $('#app').innerHTML = `<main class="maint" role="main">
      <div class="mt-wall" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(col).join('')}</div><i class="mt-veil" aria-hidden="true"></i>
      <section class="mt-card">
        <span class="mt-logo ob-logo" style="--lg:url('${esc(logo)}')" aria-label="${esc(state.studio)}"><img src="${esc(state.logo)}" alt="${esc(state.studio)}"><i class="ob-logo-silver"></i><i class="ob-logo-holo"></i></span>
        <span class="mt-chip"><i></i>Maintenance in progress</span>
        <h1>${esc(m.title)}</h1>
        <p>${esc(m.message)}</p>
        ${m.backAt ? `<div class="mt-count" data-mt-count aria-live="polite"></div><p class="mt-back">Back around ${esc(new Date(m.backAt).toLocaleString(undefined, { weekday: 'long', hour: '2-digit', minute: '2-digit' }))}</p>` : ''}
        <ul class="mt-safe"><li>Unfinished rounds finish when we’re back</li><li>Rewards and rakeback keep counting</li><li>This page opens the casino by itself</li></ul>
        <div class="mt-btns"><button class="lo-go" data-maint-retry>Try again</button></div>
      </section>
    </main>`;
  document.querySelector('[data-maint-retry]')?.addEventListener('click', () => location.reload());
  const cd = document.querySelector<HTMLElement>('[data-mt-count]');
  if (cd && m.backAt) {
    const tick = () => {
      const left = Math.max(0, m.backAt! - Date.now());
      const h = Math.floor(left / 3_600_000), mi = Math.floor((left % 3_600_000) / 60_000), se = Math.floor((left % 60_000) / 1000);
      cd.innerHTML = left ? [[h, 'hours'], [mi, 'minutes'], [se, 'seconds']].map(([v, l]) => `<span><b>${String(v).padStart(2, '0')}</b><em>${l}</em></span>`).join('') : '<span class="mt-soon">Any moment now</span>';
    };
    tick();
    setInterval(tick, 1000);
  }
  // the lobby never finishes loading behind this page, so the logo loader goes now
  hidePreload();
  // reopens by itself once staff switch maintenance off
  setInterval(() => void state.api.call<SiteStatus>('lobby', 'siteStatus').then((x) => !x.maintenance && location.reload()).catch(() => undefined), 30_000);
}
/** the terms changed since this player accepted them: they accept the new ones to carry on (Log out pop-up style) */
type MyRound = {
  round: { id: string; gameId: string; game: string; at: number; currency: string; stake: number; bet: number; win: number; payoutX: number; free: boolean; demo: boolean };
  record: RoundRec;
  fair: { serverSeedHash: string; clientSeed: string; nonce: number; serverSeed: string | null; verified: boolean };
};
/**
 * One of the player's own rounds, from My Bets: played back as it landed (slots in the game itself, Originals and
 * scratch cards drawn from the record), with the provably fair proof to check it. Nothing about the account shows.
 */
async function myRoundModal(id: string) {
  let d: MyRound;
  try {
    d = await state.api.call<MyRound>('lobby', 'myRound', { playerId: state.player, roundId: id });
  } catch (e) {
    return toast(errMsg(e), 'err');
  }
  const r = d.round, rec = d.record, f = d.fair;
  const g = byId(r.gameId);
  const src = g?.thumb ?? g?.tile;
  const stage =
    rec.kind === 'game'
      ? `<div class="rp-frame"><iframe src="${esc(onThisSite(rec.launchUrl!))}" title="Round replay" allow="autoplay; fullscreen"></iframe><span class="rp-badge"><i></i>Replay</span></div>`
      : rec.ok
        ? recordStage(rec)
        : `<div class="mr-none">This round can’t be drawn again${rec.reason ? ` (${esc(String(rec.reason))})` : ''}. Its result stands, and the proof below still checks it.</div>`;
  const row = (k: string, v: string, copy = true) => `<div class="mr-kv"><span>${k}</span><code>${esc(v)}</code>${copy ? `<button type="button" data-mr-copy="${esc(v)}" aria-label="Copy ${k}">${svg('copy')}</button>` : ''}</div>`;
  const stat = (k: string, v: string, cls = '') => `<div><small>${k}</small><b class="${cls}">${v}</b></div>`;
  const { panel, close } = modal(
    `<div class="mr">
      <div class="mr-h"><i class="ac-th">${src ? `<img src="${esc(src)}" alt="">` : ''}</i><div><h2>${esc(r.game)}</h2><span>${when(r.at)} · Round ${esc(r.id.slice(-8).toUpperCase())}${r.demo ? ' · Demo' : ''}</span></div></div>
      <div class="mr-stage">${stage}</div>
      <div class="mr-sum">${stat(r.free ? 'Free spin' : 'Bet', amt(r.free ? r.bet : r.stake, r.currency))}${stat('Multiplier', `${r.payoutX.toFixed(2)}×`, r.payoutX >= 1 ? 'hi' : '')}${stat('Payout', amt(r.win, r.currency), r.win > 0 ? 'up' : '')}</div>
      <details class="mr-fair">
        <summary><span class="mr-ic">${svg('shield')}</span><b>Provably fair</b><em class="${f.verified ? 'ok' : ''}">${f.verified ? 'Checked: this result came from these seeds' : 'Change your seed to check this round'}</em></summary>
        <div class="mr-fb">
          ${row('Server seed (hashed)', f.serverSeedHash)}
          ${f.serverSeed ? row('Server seed', f.serverSeed) : '<div class="mr-kv"><span>Server seed</span><code class="muted">Hidden until you change your seed</code></div>'}
          ${row('Client seed', f.clientSeed)}
          ${row('Nonce', String(f.nonce), false)}
          <p>The result comes from the server seed, your client seed and the nonce. We showed you the hashed server seed before you played; once you change your seed, the real one appears here so you can check it matches. <a href="${esc(urlOf('guides/provably-fair'))}" data-mr-guide>How to check a round</a></p>
        </div>
      </details>
      <div class="lo-btns"><button class="lo-cancel" data-mr-close>Close</button><button class="lo-go" data-mr-play>Play ${esc(r.game)}</button></div>
    </div>`,
    { wide: true },
  );
  panel.classList.add('mr-panel');
  panel.querySelector('[data-mr-close]')?.addEventListener('click', close);
  panel.querySelector('[data-mr-play]')?.addEventListener('click', () => (close(), void launch(r.gameId, state.mode)));
  panel.querySelector('[data-mr-guide]')?.addEventListener('click', (e) => {
    e.preventDefault();
    close();
    state.view = 'guide-provably-fair';
    renderContent();
  });
  panel.querySelectorAll<HTMLElement>('[data-mr-copy]').forEach((b) => b.addEventListener('click', () => void navigator.clipboard?.writeText(b.dataset.mrCopy!).then(() => toast('Copied', 'ok'))));
}
function termsPrompt() {
  const { panel, close } = modal(`<div class="lo"><span class="lo-ic">${svg('shield')}</span><h2>Our terms have changed</h2><p>Please read and accept the updated <a href="${esc(urlOf('guides/terms'))}" target="_blank" rel="noopener">Terms of Service</a> to keep playing.</p>
    <div class="lo-btns"><button class="lo-go" data-terms-ok>I accept</button></div></div>`, { sheet: true });
  panel.classList.add('lo-panel');
  panel.querySelector('[data-terms-ok]')!.addEventListener('click', async () => {
    await state.api.call('lobby', 'acceptTerms', { playerId: state.player }).catch(() => undefined);
    close();
  });
}
/** a notice across the top of every page: planned downtime, a new game, anything staff want everyone to see */
/**
 * The strip across the top: staff's notice, and planned maintenance with a live countdown to when it starts. Same calm
 * graphite as the rest of the site; players can hide it until the message changes.
 */
let noticeTimer: ReturnType<typeof setInterval> | undefined;
function siteNotice(n: SiteStatus['notice'], up: SiteStatus['upcoming'] = null) {
  let bar = document.querySelector<HTMLElement>('[data-site-notice]');
  const key = `${n ? `${n.text}|${n.endsAt ?? ''}` : ''}|${up?.from ?? ''}`;
  if (noticeTimer) clearInterval(noticeTimer);
  if ((!n && !up) || store.get('noticeHidden', '') === key) {
    bar?.remove();
    document.body.classList.remove('has-notice');
    return;
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.dataset.siteNotice = '';
    bar.setAttribute('role', 'status');
    document.body.prepend(bar);
  }
  bar.className = `site-notice t-${n?.tone ?? 'info'}`;
  const at = (t: number) => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const hm = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const link = n?.link ? (n.link.startsWith('/') ? `<a href="${esc(n.link)}">See more</a>` : `<a href="${esc(n.link)}" target="_blank" rel="noopener">See more</a>`) : '';
  const text = n ? esc(n.text) : 'Planned maintenance';
  const when = up ? `<span class="sn-when">${svg('clock')}${esc(at(up.from))}${up.backAt ? `–${esc(hm(up.backAt))}` : ''}<b data-sn-left></b></span>` : n?.endsAt ? `<span class="sn-when">${svg('clock')}until ${esc(at(n.endsAt))}</span>` : '';
  bar.innerHTML = `<div class="sn-in"><span class="sn-ic">${svg(up ? 'wrench' : 'bell')}</span><span class="sn-t">${text}</span>${when}${link}</div><button aria-label="Hide this notice" data-notice-x>${svg('close')}</button>`;
  document.body.classList.add('has-notice');
  const left = bar.querySelector<HTMLElement>('[data-sn-left]');
  if (up && left) {
    const tick = () => {
      const ms = up.from - Date.now();
      if (ms <= 0) return void location.reload();
      const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), sec = Math.floor((ms % 60_000) / 1000);
      left.textContent = `starts in ${h ? `${h}h ` : ''}${h || m ? `${m}m ` : ''}${h ? '' : `${sec}s`}`.trim();
    };
    tick();
    noticeTimer = setInterval(tick, 1000);
  }
  bar.querySelector('[data-notice-x]')!.addEventListener('click', () => {
    store.set('noticeHidden', key);
    siteNotice(null);
  });
}
/** the mobile number on a real account: kept on the server; the first one can pay a small gift (Promotions) */
type PhoneInfo = { phone: string | null; verified?: boolean; pending?: string | null; giftUsd: number; smsTfa?: boolean; sms?: boolean };
let phoneInfo: PhoneInfo | null = null;
/** sign-in codes by text: the number a code was just sent to (the card then asks for it) */
let smsTfaSent = '';
/** a test server's code, shown so the flow can be tried without a text */
const testCodeToast = (c?: string) => c && toast(`Test server: the code is ${c}.`, 'info', { title: 'No SMS provider', ms: 12_000 });
function phoneCard(card: (title: string, body: string, foot?: string, chip?: string) => string) {
  if (!phoneInfo) {
    void state.api.call<PhoneInfo>('lobby', 'myPhone', { playerId: state.player }).then((r) => {
      phoneInfo = r;
      if (state.view === 'settings') renderContent();
    }).catch(() => undefined);
    return card('Mobile number', '<p class="st-p">Loading…</p>');
  }
  const pi = phoneInfo;
  const gift = pi.giftUsd > 0 ? `<div class="st-gift">${svg('gift')}<span><b>Add your mobile and get $${pi.giftUsd}</b> in cash, once.</span></div>` : '';
  // a code texted and waiting: the card asks for it
  if (pi.pending)
    return card(
      'Mobile number',
      `<p class="st-p">We texted a 6-digit code to <b>${esc(pi.pending)}</b>. Enter it to confirm the number${pi.giftUsd > 0 ? ` and get your $${pi.giftUsd}` : ''}.</p>
       <form class="st-form" data-st-form="mobilecode"><label class="st-f"><small>Code from the text <i>*</i></small><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required placeholder="123456"></label></form>
       <p class="st-p st-alt"><button type="button" class="st-link" data-st-resend>Text me a new code</button><span aria-hidden="true">·</span><button type="button" class="st-link" data-st-phone-redo>Use a different number</button></p>`,
      '<button class="st-save" data-st-submit="mobilecode">Confirm number</button>',
      '<em class="st-chip">Waiting for code</em>',
    );
  const chip = pi.phone ? (pi.verified ? '<em class="st-chip ok">Verified</em>' : pi.sms ? '<em class="st-chip">Not verified</em>' : '<em class="st-chip ok">Added</em>') : '';
  const confirm = pi.phone && !pi.verified && pi.sms ? ` <button type="button" class="st-link" data-st-resend>Confirm it by text</button>` : '';
  return card(
    'Mobile number',
    `<p class="st-p">For account recovery and security checks by text.${pi.phone ? ` On file: <b>${esc(pi.phone)}</b>.${confirm}` : ''}</p>${gift}
     <form class="st-form st-2" data-st-form="mobile"><label class="st-f"><small>Country code <i>*</i></small><span class="st-dial" data-st-dial>${dialFlag('+34')}<select name="dial">${DIAL.map(([c, n]) => `<option value="${c}" ${c === '+34' ? 'selected' : ''}>${c} ${esc(n)}</option>`).join('')}</select></span></label><label class="st-f"><small>Mobile number <i>*</i></small><input name="number" inputmode="tel" required placeholder="600 000 000"></label></form>`,
    `<button class="st-save" data-st-submit="mobile">${pi.phone ? 'Change number' : pi.sms ? 'Text me a code' : pi.giftUsd > 0 ? `Save and get $${pi.giftUsd}` : 'Save number'}</button>`,
    chip,
  );
}

/** emails we send that a player can switch off (codes, security and money emails always go) */
type MailKey = 'tours' | 'boosts' | 'rewards' | 'news' | 'social';
const MAIL_ROWS: [MailKey, string, string][] = [
  ['rewards', 'Rewards and VIP', 'Free spins, gifts, level-ups and friends who join with your link.'],
  ['boosts', 'Supercharges', 'When a boost goes live, like double rakeback.'],
  ['tours', 'Tournaments', 'A heads-up before a tournament you’ve joined starts, and your result.'],
  ['news', 'Tips and news', 'Getting started, new games and what’s on.'],
  ['social', 'Chat mentions', 'When someone @mentions you in the chat.'],
];
let mailPrefs: (Record<MailKey, boolean> & { email: boolean }) | null = null;
function mailCard(card: (title: string, body: string, foot?: string, chip?: string) => string) {
  if (!mailPrefs) {
    void state.api.call<Record<MailKey, boolean> & { email: boolean }>('lobby', 'myMailPrefs', { playerId: state.player }).then((r) => {
      mailPrefs = { ...({ tours: true, boosts: true, rewards: true, news: true, social: true } as Record<MailKey, boolean>), ...r };
      if (state.view === 'settings') renderContent();
    }).catch(() => undefined);
    return card('Emails', '<p class="st-p">Loading…</p>');
  }
  const row = (key: MailKey, title: string, text: string) => `<div class="st-mrow"><span><b>${title}</b><small>${text}</small></span><button class="st-toggle ${mailPrefs![key] ? 'on' : ''}" data-mail-pref="${key}" role="switch" aria-checked="${mailPrefs![key]}"><span></span>${mailPrefs![key] ? 'On' : 'Off'}</button></div>`;
  return card('Emails', MAIL_ROWS.map(([k, t, x]) => row(k, t, x)).join(''), '<span class="st-note">Emails about your account, security and money always come through.</span>');
}

/** play limits on a real account: deposits, wagering and losses per day, week and month, kept on the server */
type RgSet = Partial<Record<'deposit' | 'wager' | 'loss', Partial<Record<'day' | 'week' | 'month', number>>>>;
type RgStatus = { player: RgSet; staff: RgSet | null; pending: { set: RgSet; at: number } | null; effective: RgSet; used: Record<'deposit' | 'wager' | 'loss', Record<'day' | 'week' | 'month', number>> };
let rgInfo: RgStatus | null = null;
function rgCard(card: (title: string, body: string, foot?: string, chip?: string) => string) {
  if (!rgInfo) {
    void state.api.call<RgStatus>('lobby', 'myLimits', { playerId: state.player }).then((r) => {
      rgInfo = r;
      if (state.view === 'settings') renderContent();
    }).catch(() => undefined);
    return card('Play limits', '<p class="st-p">Loading your limits…</p>');
  }
  const r = rgInfo;
  const $d = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  const rows: ['deposit' | 'wager' | 'loss', string][] = [['deposit', 'Deposits'], ['wager', 'Wagering'], ['loss', 'Losses']];
  const pers: ['day' | 'week' | 'month', string][] = [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']];
  const field = (k: 'deposit' | 'wager' | 'loss', per: 'day' | 'week' | 'month', l: string) => {
    const staff = r.staff?.[k]?.[per];
    const eff = r.effective[k]?.[per];
    return `<label class="st-f"><small>${l}</small><span class="st-cur-in"><i>$</i><input name="${k}.${per}" inputmode="decimal" placeholder="No limit" value="${r.player[k]?.[per] ?? ''}"></span><em class="st-rg-used">${eff ? `${$d(r.used[k][per])} of ${$d(eff)} used` : `${$d(r.used[k][per])} so far`}${staff ? ` · set by us: ${$d(staff)}` : ''}</em></label>`;
  };
  return card(
    'Play limits',
    `<p class="st-p">Cap what you deposit, bet or lose. Lowering a limit works straight away; raising or removing one waits 24 hours. Days reset at midnight UTC, weeks on Monday.</p>
     ${r.pending ? `<div class="st-ok pend">${svg('clock')}<span><b>Your change applies ${new Date(r.pending.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</b> (24-hour cool-off).</span></div>` : ''}
     <form class="st-form st-rg" data-st-form="rglimits">${rows.map(([k, t]) => `<div class="st-rg-row"><b>${t}</b><div class="st-3">${pers.map(([per, l]) => field(k, per, l)).join('')}</div></div>`).join('')}</form>`,
    '<button class="st-save" data-st-submit="rglimits">Save limits</button>',
  );
}

async function boot() {
  lockZoom();
  pressFeedback();
  applyAuth();
  applyPrefs();
  seedNotes();
  state.api = withBusy(await connect(''));
  // the live site has no Demo: someone who had picked it is moved to the real site (once)
  if (isLiveSite() && !REAL) return location.reload();
  // and no Beta label or Demo/Beta switch
  document.body.classList.toggle('live-site', isLiveSite());
  // on the shared server an account needs its session key: none here (expired, or signed in on the old browser Beta)
  // means signed out, and a key the server turns down mid-visit signs this browser out too
  const signOutHere = () => {
    setPlayerToken(null);
    store.set('signedIn', '0');
    state.player = 'guest-' + Math.random().toString(36).slice(2, 8);
    store.set('player', state.player);
    store.set('nick', '');
    playerChanged();
    applyAuth();
  };
  if (REAL && state.api.kind === 'server' && signedIn() && !playerToken()) signOutHere();
  addEventListener('slotzi:signed-out', () => {
    if (!signedIn()) return;
    signOutHere();
    renderContent();
    renderTop();
    toast('Please sign in again.', 'info', { title: 'Signed out' });
  });
  // a landing: where this browser came from (campaign, affiliate, referring site), once per visit
  try {
    if (!sessionStorage.getItem('slotzi.landed')) {
      sessionStorage.setItem('slotzi.landed', '1');
      const q = new URLSearchParams(location.search);
      const affIn = q.get('a')?.trim().toLowerCase();
      let refHost = '';
      try {
        refHost = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      } catch {
        /* no referrer */
      }
      if (refHost === location.hostname.replace(/^www\./, '')) refHost = '';
      const source = q.get('utm_source') ? `campaign:${q.get('utm_source')}` : affIn ? `affiliate:${affIn}` : q.get('r') ? 'refer-a-friend' : refHost || 'direct';
      const w = innerWidth;
      const device = /iPad|Tablet/.test(navigator.userAgent) || (w >= 768 && w < 1024 && 'ontouchstart' in window) ? 'tablet' : w < 768 ? 'phone' : 'desktop';
      // a tracked link or email: its code (utm_campaign) and the email send (em), so the visit is credited to it
      void state.api.call('lobby', 'land', { data: { source, referrer: refHost, landing: location.pathname, device, campaign: q.get('utm_campaign') ?? undefined, mail: q.get('em') ?? undefined } }).catch(() => undefined);
    }
  } catch {
    /* storage off: skip */
  }
  // arrived through a friend's referral link: link this player to them (once), then tidy the address bar
  const ref = new URLSearchParams(location.search).get('r');
  if (ref) store.set('refIn', ref);
  // arrived through an affiliate's link (?a=CODE): remember it for sign-up and count the visit once per browser
  const aff = new URLSearchParams(location.search).get('a')?.trim().toLowerCase();
  if (aff && /^[a-z0-9-]{2,30}$/.test(aff)) {
    if (store.get('affIn', '') !== aff) void state.api.call('lobby', 'affClick', { code: aff }).catch(() => undefined);
    store.set('affIn', aff);
    const u = new URL(location.href);
    u.searchParams.delete('a');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  // a chat-mention email (?chat=1): open the chat
  if (new URLSearchParams(location.search).get('chat') === '1') {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => document.querySelector<HTMLElement>('[data-xp-open="chat"]')?.click(), 800);
  }
  // an emailed invite (?r=CODE&inv=TOKEN): the sign-up opens with their email filled in and the friend's code kept
  const inv = new URLSearchParams(location.search).get('inv');
  if (ref) {
    void state.api.call('lobby', 'useReferral', { playerId: state.player, currency: state.currency, code: ref }).catch(() => undefined);
    history.replaceState(null, '', location.pathname);
  }
  if ((ref || inv) && !signedIn())
    setTimeout(async () => {
      const info = inv ? await state.api.call<{ email: string; registered: boolean } | null>('lobby', 'inviteInfo', { token: inv }).catch(() => null) : null;
      if (info?.registered) return void toast('You already have an account with this email: sign in to play.', 'info', { title: 'Welcome back' });
      onboard(undefined, info?.email);
    }, 600);
  const [d, ct, so] = await Promise.all([
    state.api.call<{ studio: string; brand?: Brand; currencies: string[]; games: LobbyGame[] }>('lobby', 'games', { playerId: state.player }),
    state.api.call<Content>('lobby', 'content').catch(() => null),
    state.api.call<Seo>('lobby', 'seo').catch(() => null),
  ]);
  if (ct) {
    content = ct;
    renderFooter();
    maybeNews(5000);
  }
  // the activity feed can be hidden from the back office (Content → Lobby layout)
  if (content.feed?.on === false) $('[data-feed]').hidden = true;
  seo = mergeSeo(so ?? undefined);
  state.studio = d.brand?.name ?? d.studio;
  if (d.brand) {
    applyBrand(d.brand, './');
    const mk = d.brand.mark ?? d.brand.logo;
    state.mark = /^(data:|https?:)/.test(mk) ? mk : `./${mk}`;
    state.logo = /^(data:|https?:)/.test(d.brand.logo) ? d.brand.logo : `./${d.brand.logo}`;
    // the logo as a CSS value too: Bet Stacks' tickets behind wear it as a card back
    document.documentElement.style.setProperty('--brand-logo', `url("${new URL(state.logo, document.baseURI).href}")`);
  }
  // closed for maintenance: a page of its own and nothing else; a notice shows as a strip across the top
  const site = await state.api.call<SiteStatus>('lobby', 'siteStatus', { playerId: state.player }).catch(() => null);
  if (site?.maintenance) return maintenancePage(site.maintenance);
  if (site?.blocked) return maintenancePage({ title: 'Not available where you are', message: `${state.studio} isn’t available in your country. If you think this is wrong, contact support.`, backAt: null });
  if (site?.needTerms) setTimeout(termsPrompt, 800);
  siteNotice(site?.notice ?? null, site?.upcoming ?? null);
  siteRev = site?.rev ?? '';
  // once a minute: maintenance, the notice strip, and whether anything players see was changed in the back office
  setInterval(
    () =>
      // a hidden tab skips its turn: everything catches up when it's seen again
      !document.hidden &&
      void state.api
        .call<SiteStatus>('lobby', 'siteStatus')
        .then((x) => {
          if (x.maintenance) return location.reload();
          siteNotice(x.notice, x.upcoming ?? null);
          if (x.rev && siteRev && x.rev !== siteRev) void refreshSite();
          if (x.rev) siteRev = x.rev;
        })
        .catch(() => undefined),
    60_000,
  );
  // scratch cards always come last in every row
  state.games = d.games.sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || scratchLast(a) - scratchLast(b) || b.releasedAt.localeCompare(a.releasedAt));
  // one balance, in dollars: players can deposit in crypto, but the balance (and every bet) is shown in $
  const dollar = d.currencies.includes('USD') ? 'USD' : d.currencies.includes('USDT') ? 'USDT' : d.currencies[0]!;
  state.currencies = [dollar];
  state.currency = dollar;
  store.set('currency', dollar);
  if (!state.currencies.includes(state.currency)) state.currency = state.currencies[0]!;
  initLoyalty({
    who: () => state.player,
    shareLevel,
    call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
    svg,
    cash: (m) => (['USDT', 'USDC', 'USD'].includes(state.currency) ? `$${(m / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : money(m, state.currency)),
    launch: (id) => void launch(id, 'real'),
    setBalance: (m) => {
      rollBalance(m);
    },
    confetti,
    demo: () => state.mode === 'fun',
    art: (id) => byId(id)?.promo,
    tile: (id) => byId(id)?.tile ?? byId(id)?.thumb,
    go: (v) => {
      // a sports mission's Bet now: the Sports page with the Sports menu, as the dock's Sports does
      if (v === 'sports') {
        state.nav = sbOpen() ? 'sports' : 'root';
        renderNav();
      }
      state.view = v;
      state.q = '';
      renderContent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    changed: () => {
      watchNotes();
      syncBell();
      if ($('[data-nav-panel]').childElementCount) renderNav();
      // the VIP page redraws only when the level changes; a wager just slides its bar
      if (state.view === 'vip' && vipKey() !== vipPageKey) {
        vipPageKey = vipKey();
        renderContent();
      }
    },
  });
  // absolute, or the stylesheet's folder would resolve it
  document.documentElement.style.setProperty('--vip-mark', `url("${new URL(state.mark, document.baseURI).href}")`);
  initPacks({
    api: () => state.api,
    player: () => state.player,
    currency: () => state.currency,
    logo: () => state.logo,
    promo: (id) => byId(id)?.promo,
    setBalance: (m) => {
      rollBalance(m);
    },
    launch: (id, grant) => {
      launchGrant = grant ?? '';
      void launch(id, 'real');
    },
    finishFirst,
    changed: () => {
      if (state.view === 'packs') renderContent();
      // opening packs can finish a mission
      clearTimeout(vipSoon);
      vipSoon = window.setTimeout(() => void loadLoyalty(), 600);
      // a prize kept, played or sold: the Rewards badge and list follow
      void loadRewards().then(() => {
        if (!$('[data-rw-pop]').hidden) renderRewards();
      });
    },
  });
  await loadPacks();
  shell();
  startI18n(prefs.lang);
  startLite();
  initSecurity({ api: () => state.api, player: () => state.player, esc, svg, toast, modal, errMsg, refresh: () => renderContent() });
  initPanel({
    svg,
    esc,
    toast,
    note: (n) => addNote({ ...n, kind: 'rain', go: 'data-xp-open="chat"' }),
    call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
    cash: (m) => money(m, state.currency),
    games: () => state.games.map((g) => ({ id: g.id, name: g.name, thumb: g.thumb, tile: g.tile, promo: g.promo, kind: kindOf(g), status: g.status })),
    recent: () => state.recent,
    launch: (id) => void launch(id, state.mode),
    playerId: () => state.player,
    me: () => ({ name: prefs.nick || state.player, tier: vip?.level.tier ?? 'bronze', tierName: vip ? vip.level.name : 'Bronze', progress: vip?.progress ?? 0, next: vip?.next ? `$${Math.max(0, Math.ceil(vip.next.min - vip.wageredUsd)).toLocaleString('en-US')} to ${vip.next.name}` : '' }),
    badge: (t) => badge(t, 'sm'),
    signedIn,
    signIn: () => signIn('in'),
    signUp: () => onboard(),
    // the chat: a tip, a rain or a pot entry rolls the balance down; a rain win rolls it up
    setBalance: (m) => rollBalance(m, { down: true }),
    missionNote: noteHtml,
    rewardsReady: () => rewardsCache.filter((r) => r.amount > 0 && r.readyAt <= Date.now()),
    openRewards: () => void openRewards(true),
    go: (v) => {
      if (v === 'refer') document.querySelector<HTMLElement>('[data-refer]')?.click();
      else {
        state.view = v;
        if (isSports(v)) state.nav = sbOpen() ? 'sports' : 'root';
        renderContent();
        if (isSports(v)) renderNav();
      }
      window.scrollTo({ top: 0 });
    },
    errMsg,
    refreshBalance: () => void refreshBalance(),
    // the betslip changed: the prices on the Sports page show what's in it
    slipChanged: () => undefined,
    betOdds: (d: number) => oddsText(d),
    betMark: () => parlayIcon(),
    sfx: (n) => {
      sfx.preload([n]);
      sfx.play(n);
    },
  });
  initTours({
    call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
    esc,
    svg,
    toast,
    errMsg,
    modal,
    game: (id) => {
      const g = byId(id);
      return g ? { id: g.id, name: g.name, promo: g.promo, tile: g.tile, thumb: g.thumb, kind: kindOf(g) } : undefined;
    },
    play: (tourId, gameId) => void launch(gameId, 'fun', false, tourId),
    signedIn,
    signIn: () => signIn('in'),
    balanceChanged: () => void refreshBalance(),
    refresh: () => {
      if (state.view === 'tournaments' && !state.q) renderContent();
      refreshLpPromo();
    },
  });
  initRaffle({
    // signed out, the raffle is public: no player id (an account's id without its session key would be refused)
    call: (method, args) => state.api.call('lobby', method, { ...(signedIn() ? { playerId: state.player } : {}), currency: state.currency, ...args }),
    esc,
    svg,
    modal,
    toast: (m, k, o) => toast(m, k, o),
    errMsg,
    sfx: sfx as never,
    confetti: (el) => confetti(el ?? document.body),
    real: () => REAL && signedIn() && state.mode !== 'fun',
    signUp: () => onboard(),
    go: () => {
      const b = document.querySelector<HTMLElement>('[data-view="raffle"]');
      if (b) b.click();
      else {
        state.view = 'raffle';
        renderContent();
      }
    },
    changed: () => {
      if (state.view === 'raffle' && !state.q) renderContent();
      else if (state.view === 'promos' && !state.q) renderContent();
    },
    playing: () => document.body.classList.contains('playing'),
    note: (id, title, body) => addNote({ id, kind: 'raffle', title, body, go: 'data-view="raffle"' }),
  });
  initCheckIn({
    call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
    esc,
    svg,
    badge: (t) => badge(t, 'md'),
    modal,
    who: () => state.player,
    signedIn: () => REAL && signedIn(),
    busy: () => !!current || !!document.querySelector('body > .modal, .pk-ov, .gt') || document.body.classList.contains('rz-on'),
    games: () => state.games.filter((g) => g.status === 'live').map((g) => ({ id: g.id, name: g.name, thumb: g.thumb, tile: g.tile })),
    recent: () => state.recent,
    picks: () => trendingOrder(state.games.filter((g) => g.status === 'live')).map((g) => g.id),
    notesSince: (t) => notes().filter((n) => n.at > t).map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, at: n.at, go: n.go })),
    unread: () => notes().filter((n) => n.at > seenAt()).length,
    stacks: () => ({ on: sbOpen(), readyAt: stackReadyAt(), opened: stackOpened() }),
    // a lobby link, done the way the page does it: a stand-in element with the same attribute, clicked
    act: (attr, value) => {
      const b = document.createElement('button');
      b.hidden = true;
      b.setAttribute(attr, value ?? '');
      document.body.appendChild(b);
      b.click();
      b.remove();
    },
  });
  // back after a while: the check-in (it waits for anything else on screen)
  checkInOnLoad();
  initSports({
    storm: (el) => stormOn(el, HOLO_STORM),
    gameArt: (id) => {
      const g = byId(id);
      return g ? { name: g.name, src: g.tile ?? g.thumb, maxWinX: g.maxWinX, rtp: g.rtp, playing: playing[g.id] } : undefined;
    },
    showing: () => isSports(state.view),
    // the casino Home's sports rows fill in once the board arrives
    boardChanged: () => fillHomeSports(),
    demo: () => !SB_LOCAL,
    currency: () => state.currency,
    // a sports bet placed or settled: the balance, and (like closing a casino game) the rakeback it earned flies into
    // Rewards and the Daily Race moves
    // a sports bet placed or settled: the balance rolls with its sound (down for a stake, up for a win), the Daily Race
    // moves, and the rakeback it earned flies into Rewards: after the roll, and for a new bet once its receipt is closed
    balanceChanged: (o) => {
      void state.api
        .call<{ balance: number }>('lobby', 'balance', { playerId: state.player, currency: state.currency })
        .then((r) => {
          balances[state.currency] = r.balance;
          sbRollUntil = Date.now() + 1600;
          rollBalance(r.balance, { down: true });
          void loadLoyalty();
        })
        .catch(() => void refreshBalance());
      if (!signedIn()) return;
      const rb = () => rewardsCache.find((r) => r.id === 'rakeback')?.amount ?? 0;
      const before = rb();
      if (o?.hold) sbRbHeld = true;
      void loadRewards().then(() => {
        const earned = rb() - before;
        if (earned <= 0) return;
        sbRbPending += earned;
        if (!sbRbHeld) sbFlyRakeback();
      });
      void loadRace();
    },
    releaseRakeback: () => {
      if (!sbRbHeld) return;
      sbRbHeld = false;
      sbFlyRakeback();
    },
    exitDemo: () => {
      try {
        localStorage.removeItem('smr.sb.demo');
      } catch {}
      state.nav = 'root';
      state.view = 'sports';
      renderContent();
      renderNav();
    },
    shareBet,
    shareRealBet: (id: string) => void shareRealBet(id),
    modal: (html, opts) => modal(html, opts),
    confetti: (from) => confetti(from),
    openBets: () => {
      acct.filter.kind = 'sports';
      state.view = 'bets';
      renderContent();
      window.scrollTo({ top: 0 });
      renderNav();
    },
    rerender: () => betsRedraw(),
    call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
    svg,
    esc,
    go: (v) => {
      state.view = v;
      state.nav = 'sports';
      state.q = '';
      renderContent();
      window.scrollTo({ top: 0 });
      renderNav();
    },
    renderNav: () => {
      if (state.nav === 'sports') renderNav();
    },
    signedIn,
    signIn: () => signIn('in'),
    toast,
  });
  initRace({
    call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
    esc,
    svg,
    modal,
    openRewards: () => void openRewards(true),
    claimRace: async (btn) => {
      const r = await state.api.call<{ amount: number; balance: number }>('lobby', 'claim', { playerId: state.player, currency: state.currency, rewardId: 'race' });
      rollBalance(r.balance);
      confetti(btn);
      rewardsLoaded = false;
      void loadRace();
    },
    foil: FOIL,
    foilLight,
    signedIn,
    changed: () => {
      renderNav();
      if (state.view === 'races' && !state.q) renderContent();
      refreshLpPromo();
    },
  });
  const TIER_IDS = ['none', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'black', 'obsidian'];
  initFeed(
    {
      call: (method, args) => state.api.call('lobby', method, { playerId: state.player, currency: state.currency, ...args }),
      esc,
      svg,
      game: (id) => {
        const g = byId(id);
        return g ? { id: g.id, name: g.name, thumb: g.thumb, tile: g.tile, rtp: rtpText(g), playing: playing[g.id], original: isOriginal(g) } : undefined;
      },
      coin: (cur) => `<span class="af-coin">${coinSvg(cur)}</span>`,
      medal: (t) => badge(TIER_IDS[Math.max(0, Math.min(7, t))]!, 'sm'),
      race: () => raceNow(),
      ghost: () => !!stFlags().ghost,
      signedIn,
      play: (id) => void launch(id, state.mode),
    },
    $('[data-feed]'),
  );
  // the address picks the page: a shared link, a reload, or an old #play link
  const legacy = /^#play\/([\w-]+)(?:\/(fun)|\/t\/([\w-]+))?$/.exec(location.hash);
  if (legacy) history.replaceState(null, '', urlOf(`casino/games/${gameSlug(legacy[1]!)}`) + (legacy[3] ? `?t=${legacy[3]}` : legacy[2] ? '?mode=demo' : ''));
  const start = routeOf(relPath());
  if (start && 'view' in start) state.view = start.view;
  else if (start && 'game' in start) state.view = 'home';
  // a reload lights the section you're in (Promotions stays Promotions), not always Home
  state.nav = navFor(state.view);
  renderFooter();
  renderHero();
  renderPromos();
  renderContent();
  void loadBoosts();
  // the welcome banner and sign-up show today's offer (count, game, free spins or free bets) as set in the back office
  void state.api.call<Welcome>('lobby', 'welcomeOffer', signedIn() ? { playerId: state.player } : {}).then((w) => {
    if (!w || (w.count === welcome.count && w.gameId === welcome.gameId && w.minUsd === welcome.minUsd && w.kind === welcome.kind && w.deposited === welcome.deposited && JSON.stringify(w.next) === JSON.stringify(welcome.next))) return;
    welcome = w;
    renderPromos();
  }).catch(() => undefined);
  if (onGamePath()) {
    routed = true;
    openFromPath();
  }
  void loadPlaying().then(() => state.view === 'start' && !state.q && renderContent());
  setInterval(() => !document.hidden && void loadPlaying(), 60_000);
  const ranksNow = () => void loadRanks().then((changed) => changed && (state.view === 'start' || state.view === 'casino') && !state.q && renderContent());
  ranksNow();
  setInterval(() => !document.hidden && ranksNow(), 300_000);
  // back on the tab: what was skipped while it was hidden, now
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    void loadPlaying();
  });
  renderTop();
  renderNav();
  renderLast();
  navTips();
  void refreshBalance();
  void loadRewards();
  window.addEventListener('resize', updateArrows);
  requestAnimationFrame(() => requestAnimationFrame(hidePreload));

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    // a game open as a page: going anywhere else in the casino closes it (the wallet, rewards and menus leave it open)
    if (current && !current.el.classList.contains('mini') && !t.closest('.modal, .lobby-modal, .pl-frame') && t.closest('[data-view], [data-href], [data-refer], [data-missions], [data-msec], [data-acs-close]')) {
      navAway = true;
      current.close();
      navAway = false;
    }
    // Booster Packs from the sports menu opens on the sports packs; from anywhere else, on all of them
    const toPacks = t.closest<HTMLElement>('[data-view="packs"]');
    if (toPacks) setPackKind(toPacks.hasAttribute('data-pk-sports') ? 'sports' : 'all');
    if (!t.closest('.pk-ov') && packClick(t)) return;
    if (t.closest('[data-site-pick]')) {
      e.preventDefault();
      // on the live site the Beta tag asks for feedback: a short survey, any time
      if (isLiveSite()) return void openFeedback();
      const { panel, close } = modal(`<div class="lo lo-site"><span class="site-tag lo-tag">Beta</span><h2>You're on the Beta</h2><p>Real accounts and real activity only. The demo is a full, busy casino to look around.</p>
        <div class="lo-btns"><button class="lo-cancel" data-x>Stay here</button><button class="lo-go" data-site="demo">Open the demo</button></div></div>`, { sheet: true });
      panel.classList.add('lo-panel');
      panel.querySelector('[data-x]')!.addEventListener('click', close);
      return;
    }
    if (t.closest('[data-verify]')) {
      $('[data-hpop]').hidden = true;
      syncHeaderPop();
      void state.api.call<{ verified: boolean; testCode?: string }>('lobby', 'resendCode', { playerId: state.player }).then((r) => {
        if (r.verified) return void loadMe();
        onboard({ playerId: state.player, email: me?.email ?? prefs.email, testCode: r.testCode, verifyOnly: true });
        toast(`New code sent to ${me?.email ?? prefs.email}`, 'ok', { title: 'Check your email' });
      });
      return;
    }
    const site = t.closest<HTMLElement>('[data-site]');
    if (site) return switchSite(site.dataset.site === 'real' ? 'real' : 'demo');
    const cl = t.closest<HTMLElement>('[data-claim]');
    if (cl) return void claim(cl.dataset.claim!, cl);
    const wrow = t.closest<HTMLElement>('[data-wlist] [data-c]');
    if (wrow) return pickCurrency(wrow.dataset.c!);
    if (t.closest('[data-wset]')) return walletSettings();
    if (t.closest('[data-wdrop]')) return state.currencies.length < 2 ? currencyPicker() : walletDrop();
    if (!t.closest('[data-wdrop-pop]')) walletDrop(false);
    const hp = $('[data-hpop]');
    if (t.closest('[data-notes]')) return headerPop('notes');
    if (t.closest('[data-account]')) return headerPop('account');
    if (!t.closest('[data-hpop]') || t.closest('.hp-row, .hp-vip')) {
      hp.hidden = true;
      syncHeaderPop();
    }
    if (t.closest('[data-get-app]')) return void openGetApp();
    if (t.closest('[data-rewards]')) return void openRewards();
    if (state.view === 'settings' && t.closest('.acs')) {
      void settingsClick(t).then((done) => done && undefined);
      if (t.closest('[data-st-sec], [data-st-eye], [data-st-copykey], [data-st-tfa-off], [data-st-kyc-reset], [data-st-break], [data-st-submit], [data-ai-connect], [data-ai-copy], [data-ai-revoke], [data-st-resend], [data-st-phone-redo], [data-st-sms-start], [data-st-sms-cancel]')) return;
    }
    if (t.closest('[data-acs-close]')) {
      state.view = lastBrowse;
      state.nav = navFor(state.view);
      renderContent();
      renderNav();
      return window.scrollTo({ top: 0 });
    }
    const ack = t.closest<HTMLElement>('[data-ac-kind]');
    if (ack) {
      acct.filter.kind = ack.dataset.acKind!;
      return renderContent();
    }
    const acsf = t.closest<HTMLElement>('[data-ac-sf]');
    if (acsf) {
      acct.filter.sports = acsf.dataset.acSf!.split(':')[1]!;
      return renderContent();
    }
    const acf = t.closest<HTMLElement>('[data-ac-f]');
    if (acf) {
      const [v, id] = acf.dataset.acF!.split(':') as ['bets' | 'txs', string];
      acct.filter[v] = id;
      acct.page[v] = 0;
      return renderContent();
    }
    const acp = t.closest<HTMLButtonElement>('[data-ac-pg]');
    if (acp && !acp.disabled) {
      const [v, n] = acp.dataset.acPg!.split(':') as ['bets' | 'txs', string];
      acct.page[v] = Math.max(0, Number(n));
      renderContent();
      // back to the top of the list, not the page
      const top = document.querySelector<HTMLElement>('.ac-stats, .ac-t');
      if (top) window.scrollTo({ top: Math.max(0, top.getBoundingClientRect().top + scrollY - 90), behavior: 'smooth' });
      return;
    }
    const av = t.closest<HTMLElement>('[data-view="bets"], [data-view="txs"]');
    if (av) void loadAccount(av.dataset.view as 'bets' | 'txs');
    const xm = $('[data-xpm]');
    // the chat button (or any way into the chat) closes Rewards and the other header pop-ups first: one pop-up at a time
    if (t.closest('[data-xp-menu], [data-xp-chat], [data-xp-foryou], [data-xp-open]')) {
      $('[data-rw-pop]').hidden = true;
      $('[data-hpop]').hidden = true;
      syncHeaderPop();
    }
    if (t.closest('[data-bs-open]')) {
      xm.hidden = true;
      setSide(false);
      return openSlip();
    }
    if (t.closest('[data-xp-menu]')) {
      // phones: straight into the drawer (its tabs switch between Chat and For You)
      if (innerWidth < 768) {
        xm.hidden = true;
        setSide(false);
        return openPanel('chat');
      }
      xm.hidden = !xm.hidden;
      return;
    }
    if (!t.closest('[data-xpm]')) xm.hidden = true;
    const xr = t.closest<HTMLElement>('[data-xp-chat], [data-xp-foryou]');
    if (xr) {
      setSide(false);
      return openPanel(xr.matches('[data-xp-chat]') ? 'chat' : 'foryou');
    }
    const xo = t.closest<HTMLElement>('[data-xp-open]');
    if (xo) {
      xm.hidden = true;
      return openPanel(xo.dataset.xpOpen as 'chat' | 'foryou');
    }
    const rp = t.closest<HTMLElement>('[data-ac-replay]');
    if (rp) return void myRoundModal(rp.dataset.acReplay!);
    const sh = t.closest<HTMLElement>('[data-share]');
    if (sh) {
      const b = acct.bets?.find((x) => x.id === sh.dataset.share);
      if (b) void shareWin({ id: b.id, gameId: b.gameId, x: b.payoutX, win: amt(b.win, b.currency), bet: amt(b.stake, b.currency) });
      return;
    }
    if (t.closest('[data-logout]')) return logout();
    // Sports: Notify me (signed out: sign up first)
    if (t.closest('[data-sp-demo]')) return sportsDemoPin();
    const spn = t.closest<HTMLButtonElement>('[data-sp-notify]');
    if (spn) {
      if (!signedIn()) return signIn('up');
      spn.disabled = true;
      void state.api
        .call<{ waiting: number; me: boolean }>('lobby', 'sportsNotify', { playerId: state.player })
        .then((r) => {
          sportsState = r;
          const box = document.querySelector<HTMLElement>('[data-sp-cta]');
          if (box) box.innerHTML = spCta();
          toast('We’ll tell you the day Sports opens.', 'ok', { title: 'You’re on the list' });
        })
        .catch((er) => {
          spn.disabled = false;
          toast(er instanceof Error ? er.message : 'Please try again', 'err');
        });
      return;
    }
    const acMore = t.closest<HTMLElement>('[data-ac-more]');
    if (acMore) {
      const k = acMore.dataset.acMore!;
      acctShown.set(k, (acctShown.get(k) ?? AC_PER) + AC_PER);
      const y = scrollY;
      renderContent();
      return window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    }
    const sess = t.closest<HTMLElement>('[data-ac-sess]');
    if (sess) {
      const k = sess.dataset.acSess!;
      if (acctOpen.has(k)) acctOpen.delete(k);
      else acctOpen.add(k);
      const y = scrollY;
      renderContent();
      return window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    }
    if (t.closest('[data-profile-open]')) {
      stSec = 'account';
      state.view = 'settings';
      closePopups();
      $('[data-hpop]').hidden = true;
      syncHeaderPop();
      renderContent();
      return window.scrollTo({ top: 0 });
    }
    const mp = t.closest<HTMLElement>('[data-mail-pref]');
    if (mp && mailPrefs) {
      const key = mp.dataset.mailPref as MailKey;
      const next = !mailPrefs[key];
      mailPrefs = { ...mailPrefs, [key]: next };
      renderContent();
      const what = `${MAIL_ROWS.find((r) => r[0] === key)?.[1] ?? 'These'} emails`;
      void state.api.call('lobby', 'setMailPrefs', { playerId: state.player, prefs: { [key]: next } }).then(() => toast(`${what} are ${next ? 'on' : 'off'}.`, 'ok')).catch((e) => toast(errMsg(e), 'err'));
      return;
    }
    if (t.closest('[data-survey-open]')) {
      closePopups();
      return void (survey ? openSurvey() : loadSurvey().then(() => survey && openSurvey()));
    }
    if (t.closest('[data-sec-open]')) {
      stSec = 'security';
      state.view = 'settings';
      renderContent();
      return window.scrollTo({ top: 0 });
    }
    // a reward's "how to earn it" button: the Rewards panel gets out of the way
    if (t.closest('.btn-claim.go, .btn-claim.dep')) $('[data-rw-pop]').hidden = true;
    const si = t.closest<HTMLElement>('[data-signin]');
    if (si) return si.dataset.signin === 'up' ? onboard() : signIn('in');
    // signed out: account features ask you to sign in first
    if (!signedIn() && t.closest('[data-rewards], [data-missions], [data-refer], [data-view="vip"], [data-view="bets"], [data-view="txs"], [data-wallet], .sn-vipw')) {
      e.preventDefault();
      return signIn('in');
    }
    if (t.closest('[data-refer]')) {
      state.view = 'refer';
      state.q = '';
      setSide(false);
      void loadRefs().then(() => state.view === 'refer' && renderContent());
      renderContent();
      return window.scrollTo({ top: 0 });
    }
    if (t.closest('[data-support]')) return liveSupport();
    if (t.closest('[data-missions]')) {
      setSide(false);
      return void openMissions();
    }
    if (t.closest('[data-ci-open]')) {
      $('[data-hpop]').hidden = true;
      setSide(false);
      return openCheckIn();
    }
    const fsp = t.closest<HTMLElement>('[data-fs-play]');
    if (fsp) {
      $('[data-rw-pop]').hidden = true;
      $('[data-hpop]').hidden = true;
      syncHeaderPop();
      setSide(false);
      const gid = fsp.dataset.fsPlay!;
      const fid = fsp.dataset.fsGrant ?? '';
      const f = spinsCache.find((x) => x.id === fid);
      // another set on this game is under way: say so first (this set plays straight after it)
      void finishFirst(gid, f ? { title: `${f.left} ${fsWord(f, false)}`, sub: `${spinEach(f)} each` } : { title: 'Your new free spins', sub: 'Straight after' }, fid).then((go) => {
        if (!go) return;
        launchGrant = fid;
        void launch(gid, 'real');
      });
      return;
    }
    // Rewards → the Promotions icon: close the pop-up, open the Promotions page (like the menu's Promotions)
    if (t.closest('[data-rw-promos]')) {
      $('[data-rw-pop]').hidden = true;
      state.nav = 'promos';
      state.view = 'promos';
      state.q = '';
      $<HTMLInputElement>('[data-q]').value = '';
      setSide(false);
      renderContent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      renderNav();
      return;
    }
    const rt = t.closest<HTMLElement>('[data-rw-tab]');
    if (rt) {
      rwTab = rt.dataset.rwTab as 'rewards' | 'prizes';
      return renderRewards();
    }
    if (!t.closest('[data-rw-pop]')) $('[data-rw-pop]').hidden = true;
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
    if (t.closest('[data-nav-toggle]')) return setRail(!state.rail);
    if (t.closest('[data-nav-casino]')) {
      // Casino opens its menu and its page, the Casino Lobby (no studio banner: that's the Home page's)
      state.nav = 'casino';
      state.view = 'home';
      state.q = '';
      $<HTMLInputElement>('[data-q]').value = '';
      // the bottom bar's Casino goes straight to the Casino page; the menu stays closed
      if (t.closest('.mnav')) setSide(false);
      if (state.rail && !t.closest('.sn-top')) setRail(false);
      return dockGo(t, () => {
        renderContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        renderNav();
      });
    }
    if (t.closest('[data-nav-sports]')) {
      // the dock's Sports: the Sports page, the menu stays closed
      state.nav = sbOpen() ? 'sports' : 'root';
      state.view = 'sports';
      state.q = '';
      $<HTMLInputElement>('[data-q]').value = '';
      setSide(false);
      return dockGo(t, () => {
        renderContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        renderNav();
      });
    }
    if (t.closest('[data-nav-root]')) {
      state.nav = 'root';
      setSide(false);
      state.view = 'start';
      state.q = '';
      return dockGo(t, () => {
        renderContent();
        renderNav();
      });
    }
    const ctf = t.closest<HTMLElement>('[data-ct-f]');
    if (ctf) {
      ctFilter = ctf.dataset.ctF as typeof ctFilter;
      return renderContent();
    }
    if (t.closest('[data-nav-promos]')) {
      // Promotions opens its menu and its page, like Casino
      state.nav = 'promos';
      state.view = 'promos';
      state.q = '';
      $<HTMLInputElement>('[data-q]').value = '';
      if (t.closest('.mnav')) setSide(false);
      if (state.rail && !t.closest('.sn-top')) setRail(false);
      return dockGo(t, () => {
        renderContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        renderNav();
      });
    }
    if (t.closest('[data-nav-back]')) {
      if (state.nav !== 'root') {
        state.nav = 'root';
        return renderNav();
      }
      return setRail(true);
    }
    const play = t.closest<HTMLElement>('[data-play]');
    if (play) {
      buzz();
      return void launch(play.dataset.play!, state.mode);
    }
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
    // links inside the casino (footer, SEO text, guides) open in place; Cmd/Ctrl-click still opens a new tab
    const link = t.closest<HTMLAnchorElement>('a[data-href]');
    if (link && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) {
      e.preventDefault();
      const r = routeOf(link.dataset.href!);
      if (r && 'game' in r) {
        const g = gameBySlug(r.game);
        if (g) void launch(g.id, state.mode);
        return;
      }
      if (r && 'view' in r) {
        if (r.view === 'races') return void openRace();
        state.view = r.view;
        state.q = '';
        setSide(false);
        renderContent();
      }
      return;
    }
    const more = t.closest<HTMLElement>('[data-seo-more]');
    if (more) {
      const box = more.closest('.seo')!;
      const open = box.classList.toggle('open');
      more.setAttribute('aria-expanded', String(open));
      more.querySelector('span')!.textContent = open ? 'See less' : 'See more';
      return;
    }
    if (t.closest('[data-guide-back]')) {
      // back to wherever you came from in the casino; arriving from outside, back to all guides
      if (inAppSteps > 0) {
        inAppSteps--;
        history.back();
      } else {
        state.view = 'guides';
        renderContent();
      }
      return;
    }
    if (t.closest('[data-copy-pid]')) {
      void navigator.clipboard?.writeText(state.player).then(() => toast('Support can find your account with it.', 'ok', { title: 'Player ID copied' }), () => toast(state.player, 'info', { title: 'Your player ID' }));
      return;
    }
    const cid = t.closest<HTMLElement>('[data-copy-id]');
    if (cid) {
      void navigator.clipboard?.writeText(cid.dataset.copyId!).then(() => toast('Player ID copied', 'ok'), () => toast(cid.dataset.copyId!, 'info', { title: 'Your player ID' }));
      return;
    }
    if (t.closest('[data-copy-link]')) {
      void navigator.clipboard?.writeText(location.href).then(() => toast('Link copied', 'ok'), () => toast(location.href, 'info'));
      return;
    }
    const view = t.closest<HTMLElement>('[data-view]');
    if (view && isSports(view.dataset.view!)) {
      // Sports is its own section with its own menu; the page at the top
      e.preventDefault();
      state.nav = sbOpen() ? 'sports' : 'root';
      state.view = sbOpen() ? view.dataset.view! : 'sports';
      state.q = '';
      $<HTMLInputElement>('[data-q]').value = '';
      setSide(false);
      renderContent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      renderNav();
      return;
    }
    if (view && view.dataset.view === 'races') {
      // races never open a page: the race popup (with its sliding leaderboard) is the whole thing
      setSide(false);
      void openRace();
      return;
    }
    if (view) {
      // a category (from the sub nav, or the side menu while you're already in the Casino): stay where you are, then
      // glide down so the sub nav sits at the top with that category's games under it
      // Every way into a category does this: the sub nav, the side menu, a row's "see all", Continue Playing. Coming
      // from another category you stay put and glide; coming from another page (Home, Promotions…) the Casino opens at
      // the top and glides down to the sub nav.
      const CAT = (v: string) => VIEWS.some((x) => x.id === v) || v === 'favourites' || v === 'recent';
      const fromTabs = CAT(view.dataset.view!);
      const stay = CAT(state.view) && !state.q;
      const was = stay ? scrollY : 0;
      state.view = view.dataset.view!;
      state.q = '';
      const qi = $<HTMLInputElement>('[data-q]');
      qi.value = '';
      setSide(false);
      renderContent();
      // a casino page (a category or a theme, from anywhere): the menu switches to Casino with it
      if (navFor(state.view) === 'casino' && state.nav !== 'casino') {
        state.nav = 'casino';
        renderNav();
      }
      if (fromTabs) {
        window.scrollTo({ top: was, behavior: 'instant' as ScrollBehavior });
        const glide = () => {
          const tabs = document.querySelector<HTMLElement>('.tabs');
          if (!tabs) return;
          const head = document.querySelector<HTMLElement>('.hdr')?.getBoundingClientRect().height ?? 0;
          const top = tabs.getBoundingClientRect().top + scrollY - head - 10;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
          const on = tabs.querySelector<HTMLElement>('button.on');
          // centre the chosen tab in the strip without moving the page
          if (on) tabs.scrollTo({ left: tabs.scrollLeft + on.getBoundingClientRect().left - tabs.getBoundingClientRect().left - (tabs.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
        };
        // from another page, let the Casino land first so the glide reads as one move
        if (stay) requestAnimationFrame(glide);
        else setTimeout(glide, 180);
      }
      return;
    }
    const mode = t.closest<HTMLElement>('[data-mode]');
    if (mode) {
      state.mode = mode.dataset.mode as 'real' | 'fun';
      store.set('mode', state.mode);
      return renderTop();
    }
    if (t.closest('[data-side]')) {
      const opening = !document.body.classList.contains('side-open');
      // the menu opens on the section you're in: the Casino menu on Casino pages, Promotions on promotions, Home elsewhere
      if (opening) {
        const want = navFor(state.view);
        if (state.nav !== want) {
          state.nav = want;
          renderNav();
        }
      }
      return setSide(opening);
    }
    if (t.closest('[data-search]')) {
      // from the phone menu: the menu steps aside for search
      if (t.closest('.side') && document.body.classList.contains('side-open')) setSide(false);
      return openSearch();
    }
    if (t.closest('[data-wallet]')) return currencyPicker();
    // Provably Fair is a page of its own (with Back), not a popup: better for players and for search
    if (t.closest('[data-fair]')) {
      state.view = 'guide-provably-fair';
      state.q = '';
      setSide(false);
      closePopups();
      renderContent();
      return;
    }
    const bo = t.closest<HTMLElement>('[data-boost-open]');
    if (bo) {
      closePopups();
      return void boostOpen(bo.dataset.boostOpen!);
    }
    if (t.closest('[data-vip-match]')) return void vipMatch();
    // the level card on Home opens the VIP Club (its own buttons, like Claim or Sign up, keep their job)
    if (t.closest('[data-vip-card]') && !t.closest('button, a')) {
      state.view = 'vip';
      closePopups();
      renderContent();
      scrollTo(0, 0);
      return;
    }
    const mini = t.closest<HTMLElement>('[data-mini]');
    if (mini) return void launch(mini.dataset.mini!, state.mode, true);
    const gb = t.closest<HTMLElement>('[data-gbn]');
    if (gb) return bannerStep(+gb.dataset.gbn!);
    const c = t.closest<HTMLElement>('.tile[data-game], .gbn-card[data-game]');
    if (c) return void launch(c.dataset.game!, state.mode);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      return openSearch();
    }
    if (e.key === 'Escape') {
      if (panelOpen() && !document.querySelector('.modal')) closePanel();
      walletDrop(false);
      $('[data-rw-pop]').hidden = true;
      $('[data-hpop]').hidden = true;
      syncHeaderPop();
    }
    const c = (e.target as HTMLElement).closest?.('.tile[data-game], .gbn-card[data-game]') as HTMLElement | null;
    if (c && e.key === 'Enter') void launch(c.dataset.game!, state.mode);
  });
  $('[data-wsearch]').addEventListener('input', renderWallet);
  $('[data-wsearch]').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const first = $('[data-wlist]').querySelector<HTMLElement>('[data-c]');
    if (first) pickCurrency(first.dataset.c!);
  });
  // the search bar on Casino pages opens the full search (games for you, trending, results as you type)
  const q = $<HTMLInputElement>('[data-q]');
  const toSearch = (e: Event) => {
    e.preventDefault();
    q.blur();
    openSearch();
  };
  q.readOnly = true;
  q.addEventListener('pointerdown', toSearch);
  q.addEventListener('focus', toSearch);
  q.closest('label')?.addEventListener('click', (e) => {
    if (e.target !== q) toSearch(e);
  });
}

boot().catch((e) => {
  const pl = document.querySelector('#preload .pl');
  if (pl) pl.innerHTML = `<img data-brand-logo src="./brand/raw-casino-logo.png" alt="${esc(state.studio)}"><p class="err">Could not load the lobby: ${esc(errMsg(e))}</p>`;
  else $('#app').innerHTML = `<div class="boot">Could not load the lobby: ${esc(errMsg(e))}</div>`;
});

document.documentElement.style.setProperty('--tile-logos', `url("${new URL('art/tile-logos.png?v=4', document.baseURI).href}")`);
/** game tiles catch the light under the pointer, like the banners' foil */
document.addEventListener('pointermove', (e) => {
  const t = (e.target as HTMLElement).closest?.('.tile') as HTMLElement | null;
  if (!t) return;
  const r = t.getBoundingClientRect();
  t.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
  t.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
}, { passive: true });
/** sideways strips (sub navs, tabs, chips) fade at whichever edge has more to scroll, in the strip's own colour */
const STRIPS = '.tabs, .acs-nav, .af-tabs, .pl-tabs, .vtm-tabs, .tp-chips, .rw-tabs, .wl-tabs';
const stripBg = (el: HTMLElement) => {
  for (let e: HTMLElement | null = el; e; e = e.parentElement) {
    const c = getComputedStyle(e).backgroundColor;
    if (c && c !== 'transparent' && !/rgba\(.*, 0\)$/.test(c)) return c.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)');
  }
  return '#0f1215';
};
const edgeOf = (t: HTMLElement) => {
  const more = t.scrollWidth - t.clientWidth > 2;
  t.classList.toggle('f-l', more && t.scrollLeft > 4);
  t.classList.toggle('f-r', more && t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
  if (!t.dataset.sbg) {
    t.dataset.sbg = '1';
    t.style.setProperty('--strip-bg', stripBg(t));
    const g = parseFloat(getComputedStyle(t).columnGap) || 0;
    t.style.setProperty('--strip-gap', `${g}px`);
    const cs = getComputedStyle(t);
    t.style.setProperty('--strip-p', `${parseFloat(cs.paddingRight) || 0}px`);
    t.style.setProperty('--strip-pt', `${parseFloat(cs.paddingTop) || 0}px`);
  }
};
document.addEventListener('scroll', (e) => e.target instanceof HTMLElement && e.target.matches(STRIPS) && edgeOf(e.target), true);
let edgeRaf = 0;
const edgeAll = () => {
  cancelAnimationFrame(edgeRaf);
  edgeRaf = requestAnimationFrame(() => document.querySelectorAll<HTMLElement>(STRIPS).forEach(edgeOf));
};
new MutationObserver(edgeAll).observe(document.body, { childList: true, subtree: true });
addEventListener('resize', edgeAll);

// ?preview=spins shows the "free spins are ready" popup a few seconds after load, to see it without a real first deposit
// a password reset link from support (?reset=…): pick a new password, then sign in with it
{
  const token = new URLSearchParams(location.search).get('reset');
  if (token) {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => {
      const { panel, close } = modal(
        `<div class="lo"><span class="lo-ic">${svg('lock')}</span><h2>Choose a new password</h2><p>Support sent you this link. Your new password signs you out on every other device.</p>
         <form class="lo-form" data-rp><input type="password" name="next" autocomplete="new-password" placeholder="New password" minlength="8" required><input type="password" name="again" autocomplete="new-password" placeholder="Type it again" minlength="8" required><p class="lo-err" data-rp-err hidden></p>
         <div class="lo-btns"><button type="button" class="lo-cancel" data-lo-no>Not now</button><button class="lo-go">Save password</button></div></form></div>`,
        { sheet: true },
      );
      panel.classList.add('lo-panel');
      panel.querySelector('[data-lo-no]')!.addEventListener('click', close);
      const form = panel.querySelector<HTMLFormElement>('[data-rp]')!;
      const err = panel.querySelector<HTMLElement>('[data-rp-err]')!;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(form);
        const next = String(f.get('next') ?? '');
        err.hidden = true;
        if (next !== String(f.get('again') ?? '')) {
          err.textContent = 'The two passwords don’t match.';
          err.hidden = false;
          return;
        }
        try {
          await state.api.call('lobby', 'resetPassword', { token, next });
          close();
          toast('Password saved. Sign in with your new password.', 'ok');
        } catch (er) {
          err.textContent = (er as Error).message || 'That didn’t work. Ask support for a new link.';
          err.hidden = false;
        }
      });
    }, 600);
  }
}
if (new URLSearchParams(location.search).get('preview') === 'spins') setTimeout(() => spinsReady(welcome.minUsd, welcome), 4000);
