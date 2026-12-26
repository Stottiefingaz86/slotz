import { OpticOdds } from './optic.js';
import { OPTIC_COPILOT, OPTIC_DEFAULTS, OpticFeed } from './opticFeed.js';
import { moneyLabel } from './moneyNames.js';
import { CHANNELS, channelName, channelOf } from './channels.js';
import { rowAt, type BookSource } from './books.js';
import { pathBucket, plinkoPath, plinkoRtp, plinkoTable, plinkoValid } from './plinko.js';
import { DEFAULT_ORIGINAL_RTP, rtpAdjustable, rtpFromTags, rtpTag, validOriginalRtp } from './originalRtp.js';
import { SportsTicker, TICKER_DEFAULTS, type TickBet, type TickerRules } from './sportsTicker.js';
import type { PlinkoRisk } from './plinko.js';
import { wheelInt, wheelRtp, wheelSegment, wheelTable, wheelValid } from './wheel.js';
import { CRAPS_RTP, crapsChange, crapsDice, crapsRoll, crapsTableFromTag, crapsTableTag, crapsTotal, type CrapsTable } from './craps.js';
import { ROULETTE_RTP, rouletteBetsFromTag, rouletteBetsTag, rouletteInt, roulettePocket, rouletteReturn, rouletteTotal, rouletteValid, type RouletteBet } from './roulette.js';
import { diceChanceOf, diceInt, diceMultiplier, dicePointsFromTag, dicePointsTag, diceRollK, diceValidRange, diceWinsRange, type DiceMode } from './dice.js';
import { SCRATCH_RTP, scratchCard, scratchPay } from './scratch.js';
import { SETS_RTP, setsCard, setsPay } from './scratchSets.js';
import { MATCH_RTP, matchCard, matchPay } from './scratchMatch.js';
/** which scratch card each game is */
export const SCRATCH_TYPES: Record<string, 'numbers' | 'sets' | 'match3'> = { 'emerald-fortune': 'numbers', 'tycoon-street': 'sets', 'gold-bullion': 'match3' };
import type { WheelRisk } from './wheel.js';
import { CHICKEN_RTP, carIn, carLanes, chickenCars, chickenLadder, chickenLanes, chickenMultiplier, chickenValid } from './chicken.js';
import type { ChickenDifficulty } from './chicken.js';
import { coinFaces, coinFacesText, coinflipInt, coinHits, coinMultiplier, coinValid, coinWays as coinWaysOf, type CoinSide } from './coinflip.js';
import type { BlackjackState, ChickenState, CrashGlobal, StaffMessage, SportsHist } from './types.js';
import { BJ_MAX_X, BJ_RTP, PP_RTP, T21_RTP, actionCost, bjAct, bjDeal, bjPublic, bjReplay, bjShoe, legalActions, shoeTicket, type BjAction } from './blackjack.js';
import { BOOKLESS_MECHANICS, CASH_REQUEST_DEFAULTS, gotwOf, type CashRequest, type CashRequestSettings, type ChatLine, type RaffleDraw, type RaffleEntry } from './types.js';
import { AFTER_MS, BETTING_MS, MIN_CASHOUT, crashFromInt, crashInt, multAt, timeTo, crashSharedInt } from './crash.js';
import { PW_ITER, fairInt, hashPassword, hmacHex, randomHex, randomId, safeEqual, sha256Hex, verifyPassword } from './crypto.js';
import { checkCode, newSecret, otpauth } from './totp.js';
import { walletCheck } from './walletCheck.js';
import { ANY_SLOT, DEFAULT_MISSION_SCALE, LEVELS, PERKS, TIERS, dayOfWeek, levelFor, missionWords, scaleMission, setTierMins, levelUpOwed, progressOf, tierIndex, tierOf, weekOf, weekPlan, weekStart, type GameInfo, type SportFact, type MissionDef, type MissionScale, type RoundFact, type TierId } from './loyalty.js';
import { sandboxFetch } from './sandboxWallet.js';
import { feedStream } from './feed.js';
import { raceDay, raceEnd, raceField, racePrize, raceStart } from './race.js';
import { DEFAULT_PROMOS, mergePromos, raceName, validatePromos, type Promos } from './promos.js';
import { mergeContent, validateContent, type Content } from './content.js';
import { mergeSeo, pathOf, validateSeo, type Seo } from './seo.js';
import { network, testStepMs } from './payments.js';
import { DEFAULT_CHAT_RULES, cleanChat, moderateChat, screenChat, type ChatRules } from './chat.js';
import { countryFromTz } from './tzcountry.js';
import { sentiment, TOPICS, type Topic } from './sentiment.js';
import { cleanRules, lifecycle, segFacts, segMatch, STAGES, STARTER_SEGMENTS, type Segment, type Stage } from './segments.js';
import { RAIN_SHARED_DEVICE, checkPasswordRules, deviceLabel, isBreachedPassword, isDisposableEmail, maskIp, uaParts, type ReqMeta } from './security.js';
import { ALWAYS_SENT, EDITABLE, EMAILS, MAIL_PREFS, emailDef, renderEmail, spacedCode, type EmailOverride } from './emails.js';
import { CLIENT_EVENTS, EVENT_DAYS, EVENT_TYPES, applyEvent, cleanClientData, emptyProfile, profileView, type EventType } from './crm.js';
import { BUST_SHARE, DEFAULT_TOURS, field, poolUsd, prizeFor, schedule, setTourTemplates, tourById, type TourInstance, type TourTemplate } from './tournaments.js';
import type { ListQuery, Store } from './store.js';
import { GENESIS, chainHash, verifyEntries, type ChainCheck } from './chain.js';
import { resolveBrand, validateBrand, type Brand } from './brand.js';
import { DEFAULT_PACKS, packStats, prizeTitle, prizeValue, prizeWorth, validatePack, type Pack, type PackOpen } from './packs.js';
import {
  MICRO,
  PlatformError,
  type AdminUser,
  type AuditEntry,
  type FreeRoundGrant,
  type HookDelivery,
  type Payment,
  type Account,
  type Affiliate,
  type AlertRules,
  type AlertDoc,
  type Visitor,
  type TrackLink,
  type SpendEntry,
  type MailSend,
  type AffLogin,
  type Campaign,
  type PromoCode,
  type CxSignal,
  type LevelBoost,
  type Survey,
  type SurveyAnswer,
  type SurveyQ,
  type RgLimitSet,
  type RgPeriod,
  type AlertChannel,
  type Credential,
  type AdminSession,
  type DeviceSeen,
  type PlayerSessionInfo,
  type SecurityAlert,
  type RainDrop,
  type PlayerEvent,
  type PlayerProfile,
  type Head,
  type LedgerEntry,
  type Recon,
  type ReconTotals,
  type RgsPolicy,
  type DailyStat,
  type GameEntry,
  type Micros,
  type Mode,
  type Operator,
  type OperatorGameConfig,
  type PlayMode,
  type Player,
  type Role,
  type Round,
  type SportsBet,
  type SportsLeg,
  type SportsLimits,
  type ChatBet,
  type SeedPair,
  type Session,
  type LaunchClient,
  type Settings,
  type GameLaunch,
  type TourEntry,
  type Tx,
} from './types.js';
import { InternalWallet, type Wallet, type WalletCall } from './wallet.js';
import type { CrashState } from './types.js';
import { SimFeed, LEAGUES as SPORT_LEAGUES, SPORTS as SPORT_LIST, settlePick, type FeedFixture, type FeedMarket } from './sportsSim.js';
import { cashValueOf, decOf, legsDec, parlayDecOf, type SgpFactors } from './sportsPricing.js';

export interface PlatformDeps {
  store: Store;
  books: BookSource;
  /** seamless wallet transport; the internal ledger is built in */
  seamless?: Wallet;
  now?: () => number;
  /** the site's address (https://…/), for links in emails */
  publicUrl?: string;
  /** base URL games are launched from (default: relative) */
  launchBase?: string;
  /** HTTP for webhook deliveries (default: global fetch) */
  fetch?: typeof fetch;
  /** the server: account calls from the lobby must carry the player's session key */
  playerAuth?: boolean;
  /** signs player session keys (the host's SESSION_SECRET); otherwise one is made and kept in settings */
  sessionSecret?: string;
  /** ask Have I Been Pwned whether a new password has leaked (the server: yes; tests and the browser demo: no) */
  breachCheck?: boolean;
  /** passkeys: the site's domain and the pages allowed to use them (the server sets these from its settings) */
  webauthn?: { rpId?: string; origins?: string[] };
  /** staff must use a second factor (2-step code or passkey) to use the back office */
  requireStaffMfa?: boolean;
  /** OpticOdds (sports data): the host's OPTICODDS_API_KEY. Unset: Sports stays coming soon */
  opticOdds?: { key?: string; base?: string; /** "copilot": prices from OpticOdds Copilot; otherwise Pinnacle with our margin */ source?: string; /** OPTICODDS_STREAM=off: poll only, no live streams */ noStream?: boolean };
  /** a local test server (TEST_TOOLS=on): back office tools that bend time, like drawing the raffle now. Never on a public server. */
  testTools?: boolean;
}

export type Permission = 'read' | 'operators:write' | 'games:write' | 'players:write' | 'wallet:adjust' | 'admins:write' | 'settings:write' | 'rgs:write' | 'marketing:write';

const ROLE_PERMS: Record<Role, Permission[]> = {
  owner: ['read', 'operators:write', 'games:write', 'players:write', 'wallet:adjust', 'admins:write', 'settings:write', 'rgs:write', 'marketing:write'],
  admin: ['read', 'operators:write', 'games:write', 'players:write', 'wallet:adjust', 'settings:write', 'rgs:write', 'marketing:write'],
  finance: ['read', 'wallet:adjust', 'rgs:write'],
  /** promotions, VIP, tournaments, affiliates, lobby content and SEO; no players' money or site settings */
  marketing: ['read', 'marketing:write'],
  /** fraud and safety: players' accounts and checks, no money moves */
  risk: ['read', 'players:write'],
  support: ['read', 'players:write'],
  viewer: ['read'],
};

export const can = (role: Role, p: Permission) => ROLE_PERMS[role].includes(p);

const DAY = 86_400_000;
export const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
/** on the site now: seen in the last two minutes; a new visit after ten minutes away */
export const LIVE_WINDOW_MS = 120_000;
export const LIVE_GAP_MS = 600_000;

/** free spins play one set at a time per game: a set under way finishes first, then the set the player chose,
 *  then a free bonus round, then whichever expires soonest */
export function orderGrants<T extends { id: string; used: number; expiresAt: number; mode?: string }>(rows: T[], prefer?: string): T[] {
  const rank = (g: T) => (g.used > 0 ? 0 : g.id === prefer ? 1 : (g.mode ?? 'base') !== 'base' ? 2 : 3);
  return [...rows].sort((a, b) => rank(a) - rank(b) || a.expiresAt - b.expiresAt);
}

export interface LaunchInput {
  /** the request that opened the game (lobby launches): IP, location, browser */
  client?: ReqMeta;
  operatorId: string;
  playerId: string;
  gameId: string;
  currency: string;
  mode?: PlayMode;
  country?: string;
  lobbyUrl?: string;
  /** play these free spins first (the set the player pressed Play on) */
  freeRoundId?: string;
  /** a tournament session: play with this stack of credits until the end */
  tournament?: { id: string; credits: Micros; endsAt: number };
}

export interface Summary {
  from: string;
  to: string;
  totals: Agg;
  byDay: (Agg & { day: string })[];
  byGame: (Agg & { gameId: string })[];
  byOperator: (Agg & { operatorId: string })[];
  byCurrency: (Agg & { currency: string })[];
}

/** Aggregates in USD-equivalent micros (via settings.fxToUsd) */
export interface Agg {
  rounds: number;
  stake: Micros;
  win: Micros;
  ggr: Micros;
  expected: Micros;
  features: number;
  bonusBuys: number;
  bigWins: number;
  players: number;
}

const emptyAgg = (): Agg => ({ rounds: 0, stake: 0, win: 0, ggr: 0, expected: 0, features: 0, bonusBuys: 0, bigWins: 0, players: 0 });

const DEFAULT_SETTINGS: Settings = {
  id: 'global',
  fxToUsd: { USD: 1, USDT: 1, USDC: 1, EUR: 1.08, BTC: 95000, ETH: 3400, SOL: 180, LTC: 90 },
  bigWinX: 50,
  studioName: 'Raw Studio',
};

export const DEFAULT_RGS: RgsPolicy = { autoCompleteAfterMin: 1440, unfinishedAction: 'complete', repairAfterSec: 120, reviewAfterAttempts: 12, maxRetryGapSec: 3600 };

/** games whose rounds span several calls, with state kept on the session */
const STATEFUL = ['blackjack', 'chicken'];

/** a book's tags that mark a feature round (free spins, holds, bonus) the client should be able to replay */
const isFeature = (mode: string, tags: string[]) => mode !== 'base' || tags.some((t) => !t.includes(':') && t !== 'blackjack' && t !== 'chicken' && t !== 'crash');

/** a Coin Flip round's choice, from its tags */
const coinTags = (tags: readonly string[]) => {
  const t = (k: string) => tags.find((x) => x.startsWith(k + ':'))?.slice(k.length + 1);
  return { side: (t('side') === 't' ? 'tails' : 'heads') as CoinSide, coins: Number(t('n') ?? 1), atLeast: Number(t('k') ?? 1) };
};

/** Originals where a free bet works: one bet settles the round */
/** Bet Stacks: an hour after finishing a stack, the next one is ready */
export const STACK_COOLDOWN_MS = 3_600_000;
export const FREE_BET_MECHANICS = ['plinko', 'wheel', 'dice', 'roulette', 'scratch', 'crash', 'chicken', 'coinflip', 'blackjack'];
export const JOBS = ['retry', 'recovery', 'reconcile', 'verify', 'webhooks', 'events', 'payments', 'rain', 'alerts', 'summary', 'reminders', 'sports'] as const;

const RGS_EVENTS = ['round.settled', 'round.resolved', 'win.big', 'freerounds.granted', 'freerounds.used', 'freerounds.completed', 'freerounds.expired', 'freerounds.cancelled', 'payment.review'];
/** Events an operator can subscribe a webhook to: the round server's, then the CRM's player events */
export const WEBHOOK_EVENTS: string[] = [...RGS_EVENTS, ...Object.keys(EVENT_TYPES).filter((e) => !RGS_EVENTS.includes(e))];
const extId = (playerId: string) => playerId.split(':').slice(1).join(':');
/** a sports bet's round: not a game in the catalogue, its money moves like one */
export const SPORTS_GAME_ID = 'sports';
export type JobName = (typeof JOBS)[number];
/** what the server's email service is given, and what it reports back (nothing, from older mailers, counts as sent) */
export interface MailExtra {
  html?: string;
  headers?: Record<string, string>;
  /** which email (Marketing → Emails) */
  tag?: string;
}
export type MailResult = { ok: boolean; error?: string };
export type Mailer = (to: string, subject: string, text: string, extra?: MailExtra) => Promise<void | MailResult>;
/** text-message codes: the provider sends a code to a number and checks the one typed back (Twilio Verify) */
export type SmsVerifier = { send(to: string): Promise<{ ok: boolean; error?: string }>; check(to: string, code: string): Promise<boolean> };

/**
 * The RGS: operators launch sessions, game clients play rounds, money moves
 * through the operator's wallet (seamless) or our ledger (internal), outcomes
 * are provably fair picks from pre-simulated books, and every round rolls up
 * into daily stats for reporting.
 */
/** a played round: its record, book and the balance after it; Lantern Lode adds its cart and any free bonus */
export interface PlayResult {
  round: ReturnType<typeof publicRound>;
  book: unknown;
  balance: Micros;
  fairness: { serverSeedHash: string; clientSeed: string; nonce: number };
  cart?: { count: number; capacity: number; added: number; full: boolean };
  bonus?: PlayResult;
  /** a feature round: the client calls `seen` once it has shown it to the end */
  feature?: boolean;
  /** the free-spin grant this round used, after it */
  freeRound?: { id: string; remaining: number; total: number; bet: Micros; won: Micros; mode?: string };
}

/** one letter per blackjack action, kept on the round so it can be replayed */
const ACTION_CODE: Record<BjAction, string> = { hit: 'h', stand: 's', double: 'd', split: 'p', insurance: 'i', noInsurance: 'n' };
const CODE_ACTION: Record<string, BjAction> = Object.fromEntries(Object.entries(ACTION_CODE).map(([a, c]) => [c, a as BjAction]));

/** reward ids → their amount in the back office's Promotions settings */
const REWARD_KEY = { 'daily-bonus': 'dailyBonus', 'daily-reload': 'dailyReload' } as const;
/** weekly and monthly pay a share of what was wagered over the period, up to a cap */
const WAGER_REWARD = { 'weekly-bonus': ['weeklyPct', 'weeklyCap'], 'monthly-bonus': ['monthlyPct', 'monthlyCap'] } as const;

/** a bonus is any credit the casino gave: rewards, rakeback, level-ups, race prizes, missions, rain; staff adjustments are their own line */
type BiKpis = { ggr: number; ngr: number; stake: number; bonus: number; hold: number | null; rtp: number | null; theo: number | null; rounds: number; avgBet: number; bigWins: number; dau: number; actives: number; stickiness: number | null; arpu: number; arppu: number; bonusShare: number | null; deposits: number; depositsN: number; withdrawals: number; withdrawalsN: number; netDeposits: number; depositors: number; avgDeposit: number; cardShare: number | null; signups: number; ftds: number };
type BiRow = { key: string; players: number; newPlayers: number; depositors: number; depositsUsd: number; valueUsd: number };
/** the back office's business view (see Platform.biReport) */
export type BiReport = {
  days: number; from: number; to: number; at: number;
  cur: BiKpis; prev: BiKpis; conversion: number | null; ltv: number; depositorsEver: number; players: number; active: number;
  retention: { d1: number | null; d7: number | null; d30: number | null };
  concentration: { top10: number; top1pct: number; payers: number };
  owe: { totalUsd: number; balancesUsd: number; pendingWithdrawalsUsd: number };
  series: { day: string; ggr: number; ngr: number; stake: number; hold: number | null; dau: number; deposits: number }[];
  games: { gameId: string; stake: number; ggr: number; rounds: number; players: number; hold: number | null; share: number | null }[];
  partners: { operatorId: string; stake: number; ggr: number }[];
  splits: Record<'kind' | 'os' | 'browser' | 'country' | 'source' | 'vip', BiRow[]>;
  /** visitors who landed in the period, signed out or not, and how far they got */
  funnel: { landed: number; returning: number; bounced: number; demo: number; registerOpen: number; signedUp: number; deposited: number; playedReal: number };
  visits: { source: VisitRow[]; country: VisitRow[]; device: VisitRow[] };
  /** median minutes between the steps, for players who signed up in the period */
  timing: { landToSignup: number | null; signupToFtd: number | null; ftdToPlay: number | null; signupToPlay: number | null; avg: Record<'landToSignup' | 'signupToFtd' | 'ftdToPlay' | 'signupToPlay', number | null>; n: { landToSignup: number; signupToFtd: number; ftdToPlay: number; signupToPlay: number } };
};
type VisitRow = { key: string; visitors: number; signups: number; ftds: number };

/** a phone number shown without giving it all away: +44 •••• ••12 34 */
const maskPhone = (p: string) => `${p.slice(0, 3)} •••• ${p.slice(-4)}`;

/** the periods a total belongs to (UTC): day, ISO week (Monday start) and month */
function rgKeys(t: number) {
  const d = new Date(t);
  const day = d.toISOString().slice(0, 10);
  const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));
  return { day, week: mon.toISOString().slice(0, 10), month: day.slice(0, 7) };
}
const rgZero = () => ({ day: 0, week: 0, month: 0 });
/** this period's totals (a total from an earlier day, week or month counts as 0) */
function rgCurrent(rg: PlayerProfile['rg'], now: number) {
  const k = rgKeys(now);
  const pick = (m?: Record<RgPeriod, number>) => ({ day: rg && rg.day === k.day ? m?.day ?? 0 : 0, week: rg && rg.week === k.week ? m?.week ?? 0 : 0, month: rg && rg.month === k.month ? m?.month ?? 0 : 0 });
  return { wager: pick(rg?.wager), loss: pick(rg?.loss), deposit: pick(rg?.deposit) };
}
function rgAdd(prof: PlayerProfile, at: number, add: Partial<Record<'wager' | 'loss' | 'deposit', number>>) {
  const k = rgKeys(at);
  const cur = rgCurrent(prof.rg, at);
  for (const [key, v] of Object.entries(add) as ['wager' | 'loss' | 'deposit', number][]) for (const per of ['day', 'week', 'month'] as const) cur[key][per] = Math.round((cur[key][per] + v) * 100) / 100;
  prof.rg = { ...k, ...cur };
}
/** limits as typed: whole dollars above 0 kept, anything else means no limit */
function cleanRg(input: unknown): RgLimitSet {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, Record<string, unknown>>;
  const out: RgLimitSet = {};
  for (const k of ['deposit', 'wager', 'loss'] as const)
    for (const per of ['day', 'week', 'month'] as const) {
      const v = Math.round(Number(src[k]?.[per] ?? 0) * 100) / 100;
      if (Number.isFinite(v) && v > 0 && v <= 10_000_000) (out[k] ??= {})[per] = v;
    }
  return out;
}
/** a fresh affiliate ID: 8 letters and digits, none easy to misread (no 0/o, 1/l/i) */
export function affiliateId() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = new Uint8Array(8);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => abc[x % abc.length]).join('');
}
/** the business, channel and payout fields, checked (links must be https) */
function cleanAffProfile(input: Partial<Affiliate>, prev?: Affiliate): Partial<Affiliate> {
  const t = (v: unknown, old: string | undefined, max: number) => (v === undefined ? old : String(v ?? '').trim().slice(0, max) || undefined);
  const url = (v: string) => {
    try {
      const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
      return u.href.slice(0, 200);
    } catch {
      return null;
    }
  };
  const out: Partial<Affiliate> = {
    contact: t(input.contact, prev?.contact, 80),
    company: t(input.company, prev?.company, 120),
    website: input.website === undefined ? prev?.website : (input.website ? url(String(input.website)) ?? undefined : undefined),
    country: t(input.country, prev?.country, 2)?.toUpperCase(),
    regNo: t(input.regNo, prev?.regNo, 60),
    taxId: t(input.taxId, prev?.taxId, 60),
    address: t(input.address, prev?.address, 300),
  };
  if (input.media !== undefined) {
    const list = (Array.isArray(input.media) ? input.media : []).slice(0, 12).map((m) => ({ label: String(m?.label ?? '').trim().slice(0, 40), url: url(String(m?.url ?? '').trim()) })).filter((m) => m.url);
    out.media = list.map((m) => ({ label: m.label || new URL(m.url!).hostname.replace(/^www\./, ''), url: m.url! }));
  } else out.media = prev?.media;
  if (input.payout !== undefined) {
    const p = input.payout as Affiliate['payout'];
    out.payout = p && p.details ? { method: p.method === 'bank' ? 'bank' : 'crypto', currency: String(p.currency ?? '').trim().slice(0, 12).toUpperCase() || 'USDT', details: String(p.details).trim().slice(0, 300) } : undefined;
  } else out.payout = prev?.payout;
  return out;
}
/** what the affiliate sees of their own record (no staff notes) */
const affPublic = (a: Affiliate) => {
  const { note: _note, ...rest } = a;
  return rest;
};
/** the visitor's country: the edge's header, or a guess from the browser's time zone */
export const countryOf = (meta: ReqMeta) => (meta.country || countryFromTz(meta.tz))?.toUpperCase();

export function txKind(t: Tx): 'bonus' | 'staff' | 'other' {
  if (t.type !== 'adjust') return 'other';
  const n = t.note ?? '';
  // the player's own spend in chat (rain entries, Make it rain, tips) isn't a bonus
  if (t.amount < 0 && /^(entry|rain|tip):/.test(n)) return 'other';
  if (/^tournament(-rebuy)?:/.test(n)) return 'other';
  return /^(reward|rain|raffle|mission|race|commission|level|chest|tip|gift|campaign|survey|tournament-prize):?/.test(n) ? 'bonus' : /test account opening balance/.test(n) ? 'other' : 'staff';
}

/** the useful part of a money row's note: the tournament's name rather than its id, a staff member's reason */
export function moneyDetail(t: Tx, now: number): string {
  const n = t.note ?? '';
  const tour = /^tournament(?:-prize|-rebuy)?:(\S+)/.exec(n);
  if (tour) return tourById(tour[1]!, now)?.name ?? tour[1]!;
  if (/^refund:/.test(n)) return n.replace(/^refund:\S+\s*/, '');
  if (/^(raffle|rain|entry|mission|chest|race|reward):/.test(n)) return '';
  return t.roundId ? `round ${t.roundId}` : n;
}
const auditDetail = (d: unknown) =>
  d && typeof d === 'object'
    ? Object.entries(d as Record<string, unknown>)
        .filter(([, v]) => v !== undefined && v !== null && typeof v !== 'object')
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join(' · ')
    : '';

/** the request details worth keeping on a game session (trimmed; nothing the browser could use to inject) */
function clientOf(m: ReqMeta): LaunchClient {
  const t = (x: unknown, n: number) => (typeof x === 'string' && x ? x.replace(/[\u0000-\u001f<>]/g, '').slice(0, n) : undefined);
  return { ip: t(m.ip, 64), country: t(m.country, 2), city: t(m.city, 60), region: t(m.region, 20), ua: t(m.ua, 300), deviceId: t(m.device, 64), tz: t(m.tz, 60), lang: t(m.lang, 20), screen: t(m.screen, 20) };
}

/** whether a boost is running at a moment: its window, or (repeating daily or weekly) the same window that day or week */
export function boostRunning(b: { from: number; to: number; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number }, at: number) {
  if (at < b.from) return false;
  if (!b.repeat || b.repeat === 'none') return at <= b.to;
  const period = b.repeat === 'daily' ? DAY : b.repeat === 'biweekly' ? 14 * DAY : 7 * DAY;
  const start = b.from + Math.floor((at - b.from) / period) * period;
  return at <= start + (b.to - b.from) && (b.until === undefined || start <= b.until);
}

/** a boost's window running now, or else its next one (null once it's over for good) */
export function boostWindow(b: { from: number; to: number; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number }, at: number): { startsAt: number; endsAt: number } | null {
  const dur = b.to - b.from;
  if (!b.repeat || b.repeat === 'none') return at <= b.to ? { startsAt: b.from, endsAt: b.to } : null;
  const period = b.repeat === 'daily' ? DAY : b.repeat === 'biweekly' ? 14 * DAY : 7 * DAY;
  let start = at < b.from ? b.from : b.from + Math.floor((at - b.from) / period) * period;
  if (at > start + dur) start += period;
  if (b.until !== undefined && start > b.until) return null;
  return { startsAt: start, endsAt: start + dur };
}

/** whether two boosts ever run at the same time (looking from `at` over the next year): only one boost of a kind can be on */
export function boostsOverlap(a: { from: number; to: number; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number }, b: typeof a, at: number) {
  const wins = (x: typeof a) => {
    const out: { startsAt: number; endsAt: number }[] = [];
    let t = at;
    for (let k = 0; k < 400; k++) {
      const w = boostWindow(x, t);
      if (!w || w.startsAt > at + 366 * DAY) break;
      out.push(w);
      t = w.endsAt + 1;
    }
    return out;
  };
  const wb = wins(b);
  return wins(a).find((x) => wb.some((y) => x.startsAt < y.endsAt && y.startsAt < x.endsAt)) ?? null;
}

/** the windows a boost has run so far (started before `at`), newest last; at most the last `max` */
export function boostRuns(b: { from: number; to: number; repeat?: 'none' | 'daily' | 'weekly' | 'biweekly'; until?: number }, at: number, max = 26) {
  const dur = b.to - b.from;
  if (at < b.from) return [];
  if (!b.repeat || b.repeat === 'none') return [{ startsAt: b.from, endsAt: b.to }];
  const period = b.repeat === 'daily' ? DAY : b.repeat === 'biweekly' ? 14 * DAY : 7 * DAY;
  let k = Math.floor((at - b.from) / period);
  const out: { startsAt: number; endsAt: number }[] = [];
  for (; k >= 0 && out.length < max; k--) {
    const s = b.from + k * period;
    if (b.until !== undefined && s > b.until) continue;
    out.unshift({ startsAt: s, endsAt: s + dur });
  }
  return out;
}

/** chat rooms and the VIP tier each needs (index into the tiers: 0 = anyone) */
const CHAT_ROOMS: Record<string, number> = { en: 0, es: 0, vip: 3, hr: 4 };
/** player events that send an email as they happen */
const MAIL_EVENTS = new Set<string>(['account.verified', 'account.newDevice', 'account.security', 'account.kyc', 'withdraw.requested', 'withdraw.sent', 'withdraw.rejected', 'vip.levelup', 'freespins.granted', 'referral.joined']);
/** Bet Stacks: the leagues people in a country follow most (ISO country → our league ids) */
const HOME_LEAGUES: Record<string, string[]> = {
  GB: ['epl', 'efl', 'ucl'], IE: ['epl', 'ucl'], ES: ['laliga', 'ucl', 'euroleague'], IT: ['seriea', 'ucl', 'euroleague'], DE: ['bundesliga', 'ucl'], FR: ['ligue1', 'ucl'],
  PT: ['primeira', 'ucl'], NL: ['eredivisie', 'ucl'], US: ['nfl', 'nba', 'nhl', 'mlb', 'ncaaf', 'ncaab'], CA: ['nhl', 'nba', 'nfl'], MX: ['lmp', 'ligamx', 'nfl'],
  BR: ['ucl', 'nba'], AR: ['ucl'], AU: ['nba', 'epl'], TR: ['euroleague', 'ucl'], GR: ['euroleague', 'ucl'],
};
/** a security change, as the email's heading (changes not listed don't send one) */
const SECURITY_WORDS: Record<string, string> = {
  password: 'Your password was changed',
  'password reset with an email code': 'Your password was reset',
  'password reset with support link': 'Your password was reset',
  signOutOthers: 'Your other devices were signed out',
  passkeyAdd: 'A passkey was added to your account',
  tfaOn: '2-step sign-in is on',
  tfaOff: '2-step sign-in was turned off',
  'mobile number added': 'A mobile number was added to your account',
  'limits set': 'Your play limits were updated',
  'limits raised (waits 24 hours)': 'Your play limits go up in 24 hours',
};
/** "19 Dec, 19:42 UTC" */
const mailTime = (at: number) => {
  const d = new Date(at);
  return `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}, ${d.toISOString().slice(11, 16)} UTC`;
};
const countryName = (code: string) => {
  if (!/^[A-Z]{2}$/i.test(code)) return '';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code.toUpperCase();
  }
};
const NET_NAMES: Record<string, string> = { TRX: 'Tron', ETH: 'Ethereum', BTC: 'Bitcoin', SOL: 'Solana', BSC: 'BNB Chain', LTC: 'Litecoin', POLYGON: 'Polygon', MATIC: 'Polygon' };
const networkName = (id: string) => NET_NAMES[id.toUpperCase()] ?? id;
const shortAddress = (a: string) => (a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);
const pct = (r: number) => `${Math.round(r * 1000) / 10}%`;
/** a game's address in the lobby */
/** tips between players: per tip, per day, and from how much staff get an alert (USD) */
const TIP_MIN_USD = 1, TIP_MAX_USD = 1_000, TIP_DAY_USD = 500, TIP_ALERT_USD = 100;
/** the Beta feedback survey's id (Marketing → Surveys): opened from the Beta tag */
const BETA_SURVEY = 'sv-beta-feedback';
/** a game's one-line pitch from its description: the first sentence, and the next one too when the first is short */
const launchLine = (d?: string) => {
  const s = (d ?? '').split(/(?<=[.!?])\s+/).filter(Boolean);
  return s[0] && s[0].length < 40 && s[1] ? `${s[0]} ${s[1]}` : s[0] ?? '';
};
/** Players → Heavy losses: lost at least this much (USD) over the last 7 days, or deposited 3+ times in them while losing */
const HEAVY_LOSS_USD = 50;
/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st */
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const gamePath = (name: string, id: string) => `casino/games/${slugifyName(name) || id}`;
const slugifyName = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

/**
 * Reads that every spin makes but that rarely change (the site's settings, the operator, the games) are kept in
 * memory for a few seconds. A write through the platform updates the copy at once; other servers see it within the
 * few seconds. Each read hands out its own copy, so a caller changing it can't change the cache.
 */
type Coll = import('./types.js').Coll;
const CACHED: ReadonlySet<string> = new Set(['settings', 'operators', 'games']);
const CACHE_MS = 10_000;
function cachedReads(store: Store): Store {
  const one = new Map<string, { at: number; v: unknown }>();
  let allGames: { at: number; v: unknown } | null = null;
  const copy = <T>(v: T): T => (v === undefined ? v : structuredClone(v));
  return new Proxy(store, {
    get(t, k) {
      const real = (t as unknown as Record<string | symbol, unknown>)[k];
      if (k === 'get')
        return async (c: Coll, id: string) => {
          if (!CACHED.has(c)) return (real as Store['get']).call(t, c, id);
          const key = `${c}:${id}`;
          const hit = one.get(key);
          if (hit && Date.now() - hit.at < CACHE_MS) return copy(hit.v);
          const v = await (real as Store['get']).call(t, c, id);
          one.set(key, { at: Date.now(), v: copy(v) });
          return v;
        };
      if (k === 'put')
        return async (c: Coll, v: { id: string }) => {
          await (real as Store['put']).call(t, c, v as never);
          if (CACHED.has(c)) one.set(`${c}:${v.id}`, { at: Date.now(), v: copy(v) });
          if (c === 'games') allGames = null;
        };
      if (k === 'del')
        return async (c: Coll, id: string) => {
          await (real as (c: Coll, id: string) => Promise<void>).call(t, c, id);
          one.delete(`${c}:${id}`);
          if (c === 'games') allGames = null;
        };
      if (k === 'list')
        return async (c: Coll, q?: Record<string, unknown>) => {
          // the whole game list (no filter) is read on every spin
          if (c === 'games' && (!q || Object.keys(q).length === 0)) {
            if (allGames && Date.now() - allGames.at < CACHE_MS) return copy(allGames.v);
            const v = await (real as Store['list']).call(t, c, q as never);
            allGames = { at: Date.now(), v: copy(v) };
            return v;
          }
          return (real as Store['list']).call(t, c, q as never);
        };
      return typeof real === 'function' ? (real as (...a: unknown[]) => unknown).bind(t) : real;
    },
  });
}

/**
 * Is a game's payout explained by luck? Given turnover, wins, the maths' expected wins, rounds and the game's per-round
 * standard deviation (in multiples of the bet), the RTP's standard error is about sd / sqrt(rounds). Returns the RTPs,
 * the range luck usually covers (±2 standard errors), how many standard errors over it is, and a verdict:
 * normal (inside the range), watch (over by 2.5–3.3, about 1 in 160–2,000 by chance), check (over by 3.3+).
 */
export function rtpVerdict(stake: number, win: number, expected: number, rounds: number, sd: number) {
  if (!(stake > 0) || !(rounds > 0)) return null;
  const actual = (win / stake) * 100, exp = (expected / stake) * 100;
  const se = (sd / Math.sqrt(rounds)) * 100;
  const z = se > 0 ? (actual - exp) / se : 0;
  // one-sided tail odds, 1 in N (normal approximation)
  const tail = (x: number) => { const t = 1 / (1 + 0.2316419 * x); const d = 0.3989423 * Math.exp((-x * x) / 2); return d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); };
  const odds = z > 0 ? Math.max(1, Math.round(1 / Math.max(1e-12, tail(z)))) : 1;
  return { actual, expected: exp, low: exp - 2 * se, high: exp + 2 * se, z, odds, status: (z >= 3.3 ? 'check' : z >= 2.5 ? 'watch' : 'normal') as 'normal' | 'watch' | 'check' };
}

/** "1 ticket", "89 tickets" */
const heldText = (n: number) => `${n.toLocaleString('en-US')} ticket${n === 1 ? '' : 's'}`;
/** dollars without a pointless .00: 100, 12.50 */
const moneyText = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2));

export class Platform {
  readonly store: Store;
  readonly books: BookSource;
  readonly internal: InternalWallet;
  private seamless?: Wallet;
  private now: () => number;
  private launchBase: string;
  /** in-process locks (and, through the store, cross-instance ones) */
  private locks = new Map<string, Promise<void>>();
  /** listeners for live events (big wins, rounds) */
  private listeners = new Set<(e: { type: 'round'; round: Round }) => void>();

  private opts: { publicUrl?: string; playerAuth?: boolean; sessionSecret?: string; breachCheck?: boolean; webauthn?: { rpId?: string; origins?: string[] }; requireStaffMfa?: boolean; testTools?: boolean };
  constructor(deps: PlatformDeps) {
    this.store = cachedReads(deps.store);
    this.books = deps.books;
    this.internal = new InternalWallet(deps.store);
    this.seamless = deps.seamless;
    this.now = deps.now ?? Date.now;
    this.launchBase = deps.launchBase ?? '';
    this.fetchImpl = deps.fetch ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
    this.opticCfg = deps.opticOdds ?? {};
    this.opts = { publicUrl: deps.publicUrl, playerAuth: deps.playerAuth, sessionSecret: deps.sessionSecret, breachCheck: deps.breachCheck, webauthn: deps.webauthn, requireStaffMfa: deps.requireStaffMfa, testTools: deps.testTools };
    // every settled real-money round becomes a webhook event (and a big-win event when it is one)
    this.onEvent((e) => void this.onRound(e.round).catch(() => undefined));
  }

  private fetchImpl: typeof fetch;
  private opticCfg: { key?: string; base?: string; source?: string; noStream?: boolean };

  // ------------------------------------------------------------------ webhooks

  private async onRound(r: Round) {
    if (r.playMode !== 'real' || r.status !== 'closed') return;
    const data = { roundId: r.id, playerId: extId(r.playerId), gameId: r.gameId, mode: r.mode, currency: r.currency, bet: r.bet, stake: r.stake, win: r.win, payoutX: r.payoutX, freeRound: r.freeRound, closedAt: r.closedAt };
    await this.emit(r.operatorId, 'round.settled', data);
    const big = r.payoutX >= (await this.settings()).bigWinX;
    if (big) await this.emit(r.operatorId, 'win.big', data);
    const stakeUsd = await this.usd(r.freeRound ? 0 : r.stake, r.currency);
    const winUsd = await this.usd(r.win, r.currency);
    await this.note(r.playerId, 'round.settled', { roundId: r.id, gameId: r.gameId, stakeUsd, winUsd, payoutX: r.payoutX, ...(r.freeRound ? { free: true } : {}) }, r.closedAt ?? this.now());
    if (big) await this.note(r.playerId, 'win.big', { roundId: r.id, gameId: r.gameId, stakeUsd, winUsd, payoutX: r.payoutX });
  }

  // ------------------------------------------------------------------ CRM: the event stream and player profiles
  /** an amount in a coin, in USD (to the cent) */
  private async usd(amount: number, currency: string) {
    const fx = (await this.settings()).fxToUsd;
    return Math.round(((amount * (fx[currency] ?? 1)) / MICRO) * 100) / 100;
  }

  /**
   * Record something a player did: into the event stream, onto their profile, and out to the operator's webhook.
   * The first event for a player builds their profile from their history; a VIP level reached is its own event.
   */
  async track(playerId: string, type: EventType, data: Record<string, unknown> = {}, at = this.now()) {
    const e: PlayerEvent = { id: this.eventId(at), operatorId: playerId.split(':')[0]!, playerId, type, at, data };
    await this.record(e);
    await this.withLock('profile:' + playerId, async () => {
      const had = await this.store.get('profiles', playerId);
      // no profile yet: build it from everything they've done (which already includes this event)
      const prof = had ?? (await this.buildProfile(playerId));
      if (had) {
        let vipX = type === 'round.settled' && (await this.originalIds()).has(String(data.gameId)) ? (await this.promos()).originalsX : 1;
        // a VIP progress boost running now (Marketing → Missions & levels) makes this wager count for more
        if (type === 'round.settled') vipX *= this.boostX(await this.boostsFor((await this.settings()).levelBoosts, playerId), 'progress', at, tierIndex(LEVELS[Math.min(prof.vipLevel ?? 0, LEVELS.length - 1)]!.tier), String(data.gameId ?? ''));
        applyEvent(prof, e, vipX);
      }
      // alerts about this player (big win, a big loss today, deposit patterns), from their running totals
      if (type === 'round.settled' || type === 'deposit.made') await this.playerRules(prof, e).catch(() => undefined);
      if (type === 'round.settled' && !data.free) rgAdd(prof, at, { wager: Number(data.stakeUsd ?? 0), loss: Number(data.stakeUsd ?? 0) - Number(data.winUsd ?? 0) });
      if (type === 'deposit.made') rgAdd(prof, at, { deposit: Number(data.amountUsd ?? 0) });
      if (type === 'deposit.made') void this.campaignsOnDeposit(playerId, prof, Number(data.amountUsd ?? 0)).catch(() => undefined);
      const lv = levelFor(prof.vipWagerUsd);
      if (lv.index > prof.vipLevel) {
        prof.vipLevel = lv.index;
        await this.record({ id: this.eventId(at), operatorId: e.operatorId, playerId, type: 'vip.levelup', at, data: { index: lv.index, level: lv.name, tier: lv.tier } });
      }
      await this.store.put('profiles', prof);
    });
    return e;
  }
  /** event ids sort in the order events happened, even within one millisecond */
  private evSeq = 0;
  private eventId(at: number) {
    this.evSeq = (this.evSeq + 1) % 1_679_616;
    return `ev_${Math.max(0, at).toString(36).padStart(9, '0')}${this.evSeq.toString(36).padStart(4, '0')}${randomHex(4)}`;
  }
  /** track, but never let the CRM get in the way of the thing the player did */
  private async note(playerId: string, type: EventType, data: Record<string, unknown> = {}, at?: number) {
    try {
      await this.track(playerId, type, data, at);
    } catch {
      /* the event is lost; the action stands */
    }
  }
  private async record(e: PlayerEvent) {
    await this.store.put('events', e);
    // what players are told about by email as it happens (Marketing → Emails)
    if (this.mailer && MAIL_EVENTS.has(e.type)) void this.mailOnEvent(e).catch(() => undefined);
    // rounds and big wins already go out with their full round data
    if (e.type !== 'round.settled' && e.type !== 'win.big') await this.emit(e.operatorId, e.type, { playerId: extId(e.playerId), at: e.at, ...e.data });
  }

  /** a player's profile rebuilt from their history: account, deposits, rounds, bonuses, and the events only the stream holds */
  async buildProfile(playerId: string): Promise<PlayerProfile> {
    const p = await this.store.get('players', playerId);
    const now = this.now();
    const prof = emptyProfile({ operatorId: playerId.split(':')[0]!, playerId, at: p?.createdAt ?? now });
    if (p) {
      if (p.email) prof.registeredAt = p.createdAt;
      prof.lastActiveAt = p.lastSeenAt ?? p.createdAt;
      if (p.country) prof.country = p.country;
      if (p.referredBy) prof.referrer = extId(p.referredBy);
    }
    const orig = await this.originalIds();
    const ox = (await this.promos()).originalsX;
    const txs = ((await this.store.list('txs', { where: { playerId } as Partial<Tx>, desc: false })) as Tx[]).filter((t) => t.status === 'ok');
    for (const t of txs) {
      if (t.type === 'deposit') applyEvent(prof, { id: '', operatorId: prof.operatorId, playerId, type: 'deposit.made', at: t.createdAt, data: { amountUsd: await this.usd(t.amount, t.currency) } });
      else if (t.type === 'adjust' && /^(reward|rain|mission):/.test(t.note ?? '')) {
        const [kind, id] = (t.note ?? '').split(':');
        const type = kind === 'reward' ? 'reward.claimed' : kind === 'rain' ? 'rain.won' : 'mission.claimed';
        applyEvent(prof, { id: '', operatorId: prof.operatorId, playerId, type, at: t.createdAt, data: { rewardId: id, amountUsd: await this.usd(t.amount, t.currency) } });
      }
    }
    const rounds = (await this.store.list('rounds', { where: { playerId, playMode: 'real', status: 'closed' } as Partial<Round>, desc: false })) as Round[];
    for (const r of rounds)
      applyEvent(prof, { id: '', operatorId: prof.operatorId, playerId, type: 'round.settled', at: r.closedAt ?? r.createdAt, data: { gameId: r.gameId, stakeUsd: await this.usd(r.freeRound ? 0 : r.stake, r.currency), winUsd: await this.usd(r.win, r.currency), payoutX: r.payoutX, free: !!r.freeRound } }, orig.has(r.gameId) ? ox : 1);
    // what only the event stream knows: sign-ins, games opened, where they came from, the levels already announced
    for (const e of (await this.store.list('events', { where: { playerId } as Partial<PlayerEvent>, desc: false })) as PlayerEvent[])
      if (e.type === 'account.login' || e.type === 'game.opened' || e.type === 'account.registered' || e.type === 'vip.levelup' || e.type === 'referral.joined' || e.type.startsWith('page.') || e.type.endsWith('.clicked')) applyEvent(prof, e);
    prof.updatedAt = now;
    return prof;
  }

  /** a player's profile as staff and segments see it (built on first look) */
  async profile(playerId: string) {
    let prof = await this.store.get('profiles', playerId);
    if (!prof) {
      prof = await this.withLock('profile:' + playerId, async () => {
        const got = (await this.store.get('profiles', playerId)) ?? (await this.buildProfile(playerId));
        got.vipLevel = Math.max(got.vipLevel, levelFor(got.vipWagerUsd).index);
        await this.store.put('profiles', got);
        return got;
      });
    }
    return profileView(prof, this.now());
  }
  /** rebuild a profile from history (support: when its totals look wrong) */
  async rebuildProfile(playerId: string, actor: string) {
    await this.player(playerId);
    const prof = await this.withLock('profile:' + playerId, async () => {
      const prev = await this.store.get('profiles', playerId);
      const next = await this.buildProfile(playerId);
      next.vipLevel = Math.max(prev?.vipLevel ?? 0, levelFor(next.vipWagerUsd).index);
      await this.store.put('profiles', next);
      return next;
    });
    await this.audit(actor, 'profile.rebuild', playerId);
    return profileView(prof, this.now());
  }

  /** the event stream, newest first: everyone's, one player's, or one kind */
  async events(q: { playerId?: string; operatorId?: string; type?: string; group?: string; before?: number; limit?: number } = {}) {
    const where: Partial<PlayerEvent> = {};
    if (q.playerId) where.playerId = q.playerId;
    if (q.operatorId) where.operatorId = q.operatorId;
    if (q.type) where.type = q.type;
    const limit = Math.min(500, Math.max(1, q.limit ?? 100));
    let rows = (await this.store.list('events', { where, to: q.before ? q.before - 1 : undefined, desc: true, limit: q.group ? limit * 5 : limit })) as PlayerEvent[];
    if (q.group) rows = rows.filter((e) => EVENT_TYPES[e.type as EventType]?.group === q.group).slice(0, limit);
    return rows;
  }
  /** how many of each event in the last `hours` */
  async eventCounts(hours = 24) {
    const rows = (await this.store.list('events', { from: this.now() - hours * 3600_000, desc: true, limit: 50_000 })) as PlayerEvent[];
    const counts: Record<string, number> = {};
    const players = new Set<string>();
    // hour by hour, per group, for the Activity chart
    const top = Math.floor(this.now() / 3_600_000) * 3_600_000;
    const hourly = Array.from({ length: hours }, (_, i) => ({ hour: top - (hours - 1 - i) * 3_600_000, groups: {} as Record<string, number>, players: new Set<string>() }));
    for (const e of rows) {
      counts[e.type] = (counts[e.type] ?? 0) + 1;
      players.add(e.playerId);
      const h = hourly[hours - 1 - Math.floor((top - Math.floor(e.at / 3_600_000) * 3_600_000) / 3_600_000)];
      if (h) {
        const g = EVENT_TYPES[e.type as EventType]?.group ?? 'Other';
        h.groups[g] = (h.groups[g] ?? 0) + 1;
        h.players.add(e.playerId);
      }
    }
    return { hours, total: rows.length, players: players.size, counts, hourly: hourly.map((h) => ({ hour: h.hour, groups: h.groups, players: h.players.size })) };
  }
  /** what the lobby page reports about itself (page views and clicks); anything else is refused */
  async trackClient(operatorId: string, externalId: string, type: string, data: unknown) {
    if (!(CLIENT_EVENTS as string[]).includes(type)) throw new PlatformError('BAD_REQUEST', 'unknown event');
    const p = await this.store.get('players', `${operatorId}:${externalId}`);
    if (!p) return { ok: false };
    await this.note(p.id, type as EventType, cleanClientData(data));
    return { ok: true };
  }
  /** the PAR sheets shipped with the build (tools/maths/par.ts writes par/par.json); the server and the browser load them at start */
  private parFile: { generatedAt?: string; rng?: unknown; games: { id: string; name: string; kind?: string; maxWinX?: number; modes: unknown[] }[] } | null = null;
  setParSheets(file: unknown) {
    const f = file as { games?: unknown };
    if (f && Array.isArray(f.games)) this.parFile = file as NonNullable<Platform['parFile']>;
  }
  /** one game's PAR sheet, for an operator that has the game: the same sheet as the back office's PAR library */
  async parSheet(operatorId: string, gameId: string) {
    const mine = await this.catalogue(operatorId);
    if (!mine.some((g) => g.id === gameId)) throw new PlatformError('NOT_FOUND', 'game');
    const g = this.parFile?.games.find((x) => x.id === gameId);
    if (!g) throw new PlatformError('NOT_FOUND', 'PAR sheet');
    return { par: { ...g, generatedAt: this.parFile?.generatedAt ?? null, rng: this.parFile?.rng ?? null } };
  }
  /** how much one round's payout swings for a game (its PAR sheet's standard deviation, base game), for drift checks */
  gameSd(gameId: string) {
    const g = this.parFile?.games.find((x) => x.id === gameId);
    const m = (g?.modes as { mode?: string; exact?: { sd?: number }; volatility?: string }[] | undefined)?.find((x) => x.mode === 'base') ?? (g?.modes as { exact?: { sd?: number }; volatility?: string }[] | undefined)?.[0];
    if (m?.exact?.sd) return m.exact.sd;
    const vol = String(m?.volatility ?? '').toLowerCase();
    return vol.includes('low') ? 2 : vol.includes('high') ? 15 : 6;
  }
  /** every PAR sheet this operator's games have: a summary line per mode */
  async parSheets(operatorId: string) {
    const mine = new Set((await this.catalogue(operatorId)).map((g) => g.id));
    type M = { mode: string; declaredRtp?: number; exact?: { rtp?: number; hitRate?: number; maxOdds?: number; sd?: number }; volatility?: string; mc?: { rounds?: number; pass?: boolean } };
    return {
      generatedAt: this.parFile?.generatedAt ?? null,
      games: (this.parFile?.games ?? []).filter((g) => mine.has(g.id)).map((g) => ({
        id: g.id,
        name: g.name,
        kind: g.kind,
        maxWinX: g.maxWinX,
        modes: (g.modes as M[]).map((m) => ({ mode: m.mode, declaredRtp: m.declaredRtp, rtp: m.exact?.rtp, hitRate: m.exact?.hitRate, sd: m.exact?.sd, volatility: m.volatility, simulated: m.mc?.rounds, pass: m.mc?.pass })),
      })),
    };
  }

  /**
   * A browser landed on the site (once per visit): where it came from, on what, and from which country. Keyed by
   * the browser's device id, so a returning visitor is one visitor; a new visit counts after 30 minutes away.
   */
  async land(meta: ReqMeta, data: unknown) {
    const id = String(meta.device ?? '').replace(/[^\w-]/g, '').slice(0, 64);
    if (!id) return { ok: false };
    const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const clean = (v: unknown, n: number) => String(v ?? '').replace(/[^\w .:/@?=&%+-]/g, '').slice(0, n) || undefined;
    const now = this.now();
    await this.withLock('visit:' + id, async () => {
      const v = (await this.store.get('visitors', id)) ?? { id, firstAt: now, lastAt: 0, visits: 0, source: clean(d.source, 60) ?? 'direct', referrer: clean(d.referrer, 120), landing: clean(d.landing, 120), campaign: clean(d.campaign, 60)?.toLowerCase(), mail: clean(d.mail, 40) };
      // a returning visitor who comes back through a tracked link or an email: that send gets the visit too
      if (!v.mail && d.mail) v.mail = clean(d.mail, 40);
      if (now - v.lastAt > 30 * 60_000) v.visits++;
      v.lastAt = now;
      const cc = countryOf(meta);
      if (cc && (meta.country || !v.country)) v.country = cc;
      if (d.device === 'phone' || d.device === 'tablet' || d.device === 'desktop') v.device = d.device;
      await this.store.put('visitors', v);
    });
    return { ok: true };
  }
  /** a signed-out visitor looked at a page (or tried a game in demo): what they're doing, for Insights → Visitors */
  async visitPage(meta: ReqMeta, data: unknown) {
    const id = String(meta.device ?? '').replace(/[^\w-]/g, '').slice(0, 64);
    if (!id) return { ok: false };
    const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const view = String(d.view ?? '').replace(/[^\w:-]/g, '').slice(0, 40);
    const game = String(d.game ?? '').replace(/[^\w-]/g, '').slice(0, 40);
    if (!view && !game) return { ok: false };
    await this.withLock('visit:' + id, async () => {
      const v = await this.store.get('visitors', id);
      if (!v) return;
      if (view) {
        v.pages = v.pages ?? {};
        if (v.pages[view] != null || Object.keys(v.pages).length < 40) v.pages[view] = (v.pages[view] ?? 0) + 1;
        v.lastPage = view;
      }
      if (game) v.demoGames = [...new Set([...(v.demoGames ?? []), game])].slice(-10);
      v.lastAt = this.now();
      await this.store.put('visitors', v);
    });
    return { ok: true };
  }
  /** a sign-up attempt from this browser: kept on the visitor (the last 10), failures with the reason */
  async visitSignupTry(meta: ReqMeta, ok: boolean, email: string, why?: string) {
    const id = String(meta.device ?? '').replace(/[^\w-]/g, '').slice(0, 64);
    if (!id) return;
    await this.withLock('visit:' + id, async () => {
      const now = this.now();
      const v = (await this.store.get('visitors', id)) ?? { id, firstAt: now, lastAt: now, visits: 1, source: 'direct' };
      v.signupTries = [...(v.signupTries ?? []), { at: now, ok, email: email.trim().toLowerCase().slice(0, 120) || undefined, ...(why ? { why: why.slice(0, 120) } : {}) }].slice(-10);
      v.registerOpenAt = v.registerOpenAt ?? now;
      v.lastAt = now;
      await this.store.put('visitors', v);
    });
  }
  /** back office, Insights → Visitors: every browser seen in the period (signed out or not), newest first: where they
   *  are, their device, where they came from, what they looked at, and how far they got (sign-up attempts included) */
  async visitorsList(opts: { days?: number; show?: string; q?: string } = {}) {
    const now = this.now();
    const days = Math.max(1, Math.min(90, Number(opts.days) || 7));
    const since = now - days * 86_400_000;
    const all = ((await this.store.list('visitors', { limit: 2_000_000 })) as Visitor[]).filter((v) => v.lastAt >= since);
    const players = new Map(((await this.store.list('players', { limit: 1_000_000 })) as Player[]).map((p) => [p.id, p]));
    const profs = new Map(((await this.store.list('profiles', { limit: 200_000 })) as PlayerProfile[]).map((x) => [x.id, x]));
    const rows = all.map((v) => {
      const p = v.playerId ? players.get(v.playerId) : undefined;
      const tries = v.signupTries ?? [];
      const failed = tries.filter((t) => !t.ok);
      const pages = Object.entries(v.pages ?? {}).sort((a, b) => b[1] - a[1]);
      return {
        id: v.id, firstAt: v.firstAt, lastAt: v.lastAt, visits: v.visits, country: v.country ?? null, device: v.device ?? null,
        source: v.source, campaign: v.campaign ?? null, referrer: v.referrer ?? null, landing: v.landing ?? null,
        pages: pages.slice(0, 6).map(([k, n]) => ({ page: k, n })), pageViews: pages.reduce((n, [, c]) => n + c, 0), lastPage: v.lastPage ?? null,
        demoGames: v.demoGames ?? [], demo: !!v.demoAt, registerOpen: !!v.registerOpenAt,
        tries: tries.length, failed: failed.length, lastFail: failed.length ? failed[failed.length - 1]! : null, triedEmails: [...new Set(tries.map((t) => t.email).filter(Boolean))] as string[],
        signedUp: !!v.signupAt, player: p ? { id: p.id, name: p.name ?? p.externalId, verified: !!p.verified } : null,
        deposited: !!(p && profs.get(p.id)?.deposits.firstAt),
      };
    });
    const totals = {
      visitors: rows.length, newVisitors: rows.filter((r) => r.firstAt >= since).length, countries: new Set(rows.map((r) => r.country).filter(Boolean)).size,
      tried: rows.filter((r) => r.tries || r.registerOpen).length, failed: rows.filter((r) => r.failed && !r.signedUp).length,
      signedUp: rows.filter((r) => r.signedUp).length, unconfirmed: rows.filter((r) => r.player && !r.player.verified).length,
    };
    const q = String(opts.q ?? '').trim().toLowerCase();
    const show = String(opts.show ?? 'all');
    const list = rows
      .filter((r) => show === 'tried' ? r.tries > 0 || r.registerOpen : show === 'failed' ? r.failed > 0 && !r.signedUp : show === 'signed' ? r.signedUp : show === 'browsing' ? !r.signedUp && !r.tries : true)
      .filter((r) => !q || [r.country, r.source, r.campaign, r.player?.name, ...r.triedEmails].some((x) => x && String(x).toLowerCase().includes(q)))
      .sort((a, b) => b.lastAt - a.lastAt)
      .slice(0, 500);
    return { days, totals, rows: list };
  }
  /** a visitor's step on the way in (played a demo round, opened sign-up); only the first time counts */
  async visitStep(meta: ReqMeta, step: unknown) {
    const key = step === 'demo' ? 'demoAt' : step === 'register' ? 'registerOpenAt' : null;
    if (!key || !meta.device) return { ok: false };
    await this.visitMark(meta.device, key);
    return { ok: true };
  }
  private async visitMark(device: string, key: 'demoAt' | 'registerOpenAt' | 'signupAt', playerId?: string) {
    const id = device.replace(/[^\w-]/g, '').slice(0, 64);
    await this.withLock('visit:' + id, async () => {
      const v = await this.store.get('visitors', id);
      if (!v) return;
      v[key] ??= this.now();
      if (playerId) v.playerId ??= playerId;
      await this.store.put('visitors', v);
    });
  }

  /**
   * The lobby's heartbeat while a signed-in player has the site open: where they are (page or game) and on what.
   * It goes on their profile only, never into the event stream, so it costs one small write a minute.
   */
  async ping(operatorId: string, externalId: string, data: unknown, meta: ReqMeta = {}) {
    const id = `${operatorId}:${externalId}`;
    const pl = await this.store.get('players', id);
    if (!pl) return { ok: false };
    const d = cleanClientData(data);
    const now = this.now();
    await this.withLock('profile:' + id, async () => {
      const prof = (await this.store.get('profiles', id)) ?? (await this.buildProfile(id));
      const was = prof.live;
      // a new visit when they've been away for 10 minutes
      const since = was && now - was.at < LIVE_GAP_MS ? was.since : now;
      // time on the site: the gap since the last beat goes to where they were (at most 3 minutes, so a tab left
      // open in the background doesn't count as playing); a visit that ended is recorded with where it ended
      const area = (l?: { view?: string; gameId?: string }) => (l?.gameId ? `game:${l.gameId}` : `view:${l?.view || 'lobby'}`);
      const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
      if (was && now - was.at < LIVE_GAP_MS) {
        const dt = Math.min(now - was.at, 180_000);
        const k = dayKey(now);
        const day = (prof.time ??= {})[k] ?? (prof.time[k] = {});
        day[area(was)] = (day[area(was)] ?? 0) + dt;
      } else if (was) {
        const k = dayKey(was.since);
        const v = (prof.visitDays ??= {})[k] ?? { n: 0, ms: 0 };
        prof.visitDays[k] = { n: v.n + 1, ms: v.ms + Math.max(0, was.at - was.since) };
        (prof.exits ??= {})[area(was)] = (prof.exits[area(was)] ?? 0) + 1;
      }
      // the last 90 days only
      const cut = dayKey(now - 90 * 86_400_000);
      for (const k of Object.keys(prof.time ?? {})) if (k < cut) delete prof.time![k];
      for (const k of Object.keys(prof.visitDays ?? {})) if (k < cut) delete prof.visitDays![k];
      if (meta.city) prof.city = String(meta.city).slice(0, 60);
      if (meta.region) prof.region = String(meta.region).slice(0, 20);
      // name and account kept here too, so Live now can count, filter and search without reading every player
      prof.live = { at: now, since, view: d.view ? String(d.view) : undefined, gameId: d.gameId ? String(d.gameId) : undefined, device: d.device === 'phone' ? 'phone' : 'desktop', name: pl.name ?? pl.externalId, acct: !!pl.email };
      if (prof.visit?.since !== since) prof.visit = { since, rounds: 0, stakeUsd: 0, winUsd: 0 };
      prof.lastActiveAt = Math.max(prof.lastActiveAt, now);
      const cc = countryOf(meta);
      if (cc && !prof.country) prof.country = cc;
      await this.store.put('profiles', prof);
    });
    // a survey sent since the page opened: the lobby fetches and shows it, without a reload
    const live = ((await this.settings()).surveys ?? []).some((x) => x.status === 'live');
    return { ok: true, survey: live ? ((await this.mySurvey(operatorId, externalId).catch(() => null))?.id ?? null) : null, tours: await this.myToursSoon(id) };
  }

  /**
   * Who is on the site right now (signed in, seen in the last two minutes): counts for everyone, and one page of
   * players, filtered, searched and sorted. Built to scale: everything it filters and sorts on is kept on the profile
   * (where they are, device, name, this visit's stake), so only the page shown reads players and events.
   */
  async liveNow(q: { windowMs?: number; filter?: string; q?: string; sort?: string; offset?: number; limit?: number } = {}) {
    const now = this.now();
    const windowMs = q.windowMs ?? LIVE_WINDOW_MS;
    // everyone seen in the window (a store with an index on lastActiveAt reads just these)
    const profs = ((await this.store.list('profiles', { from: now - windowMs, desc: true, limit: 200_000 })) as PlayerProfile[]).filter((x) => x.lastActiveAt >= now - windowMs);
    const here = (p: PlayerProfile) => !!p.live && now - p.live.at < windowMs;
    const gameOf = (p: PlayerProfile) => (here(p) ? (p.live!.gameId ?? null) : null);
    const visitOf = (p: PlayerProfile) => (p.visit && p.live && p.visit.since === p.live.since ? p.visit : { since: p.live?.since ?? p.lastActiveAt, rounds: 0, stakeUsd: 0, winUsd: 0 });
    const counts = { all: profs.length, playing: 0, browsing: 0, accounts: 0, visitors: 0, phone: 0, desktop: 0, stakeUsd: 0, houseUsd: 0 };
    const games = new Map<string, number>();
    const pages = new Map<string, number>();
    for (const p of profs) {
      const g = gameOf(p);
      if (g) {
        counts.playing++;
        games.set(g, (games.get(g) ?? 0) + 1);
      } else {
        counts.browsing++;
        const v = (here(p) ? p.live!.view : undefined) || 'lobby';
        pages.set(v, (pages.get(v) ?? 0) + 1);
      }
      if (p.live?.acct !== false) counts.accounts++;
      else counts.visitors++;
      if (p.live?.device === 'phone') counts.phone++;
      else counts.desktop++;
      const v = visitOf(p);
      counts.stakeUsd += v.stakeUsd;
      counts.houseUsd += v.stakeUsd - v.winUsd;
    }
    counts.stakeUsd = Math.round(counts.stakeUsd * 100) / 100;
    counts.houseUsd = Math.round(counts.houseUsd * 100) / 100;
    // the list: filter, search, sort, then one page
    const f = q.filter ?? 'all';
    const term = String(q.q ?? '').trim().toLowerCase().slice(0, 60);
    let list = profs.filter((p) =>
      (f === 'all' || (f === 'playing' && gameOf(p)) || (f === 'browsing' && !gameOf(p)) || (f === 'accounts' && p.live?.acct !== false) || (f === 'phone' && p.live?.device === 'phone') || (f === 'desktop' && p.live?.device !== 'phone')) &&
      (!term || (p.live?.name ?? '').toLowerCase().includes(term) || p.playerId.toLowerCase().includes(term)));
    const sort = q.sort ?? 'stake';
    const key: Record<string, (p: PlayerProfile) => number | string> = {
      stake: (p) => -visitOf(p).stakeUsd,
      house: (p) => -(visitOf(p).stakeUsd - visitOf(p).winUsd),
      player: (p) => visitOf(p).stakeUsd - visitOf(p).winUsd,
      time: (p) => p.live?.since ?? p.lastActiveAt,
      recent: (p) => -p.lastActiveAt,
      name: (p) => (p.live?.name ?? '').toLowerCase(),
      vip: (p) => -(p.vipLevel ?? 0),
    };
    const k = key[sort] ?? key.stake!;
    list = list.sort((a, b) => {
      const x = k(a), y = k(b);
      return x < y ? -1 : x > y ? 1 : b.lastActiveAt - a.lastActiveAt;
    });
    const total = list.length;
    const limit = Math.max(1, Math.min(100, Math.floor(q.limit ?? 50)));
    const offset = Math.max(0, Math.min(Math.floor(q.offset ?? 0), Math.max(0, total - 1)));
    const out = [];
    for (const prof of list.slice(offset, offset + limit)) {
      const p = await this.store.get('players', prof.playerId);
      if (!p) continue;
      const v = visitOf(prof);
      const evs = (await this.store.list('events', { where: { playerId: p.id } as Partial<PlayerEvent>, from: v.since - 60_000, desc: true, limit: 20 })) as PlayerEvent[];
      const last = evs.find((e) => e.type !== 'page.viewed') ?? evs[0];
      out.push({
        id: p.id,
        name: p.name ?? p.externalId,
        email: p.email,
        vipLevel: prof.vipLevel,
        device: prof.live?.device ?? null,
        view: here(prof) ? (prof.live!.view ?? null) : null,
        gameId: gameOf(prof),
        since: v.since,
        lastAt: prof.lastActiveAt,
        last: last ? { type: last.type, label: EVENT_TYPES[last.type as EventType]?.label ?? last.type, at: last.at, data: last.data } : null,
        visit: { rounds: v.rounds, stakeUsd: v.stakeUsd, winUsd: v.winUsd },
      });
    }
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { at: now, windowMs, total, offset, limit, counts, games: top(games), pages: top(pages), players: out };
  }

  /**
   * The money, live: today so far (UTC day) against the same point yesterday, the last hour minute by minute,
   * and deposits still waiting on the network or the bank. USD-equivalent; real-money rounds only.
   */
  async liveMoney() {
    const now = this.now();
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, c: string) => (m * (fx[c] ?? 1)) / MICRO;
    const dayStart = Date.parse(dayOf(now));
    const yStart = dayStart - 86_400_000;
    // play from the day's hour-by-hour stats (24 numbers a game, whatever the traffic); rounds are read only for a
    // day whose stats started before hours were kept
    const play = async (from: number, to: number) => {
      const day = dayOf(from);
      const stats = (await this.store.list('stats', { from: day, to: day, desc: false })) as DailyStat[];
      if (stats.length && stats.every((x) => x.hours)) {
        // whole hours from the stats; the hour we're in from its rounds (under an hour's worth), so it's exact
        const H = Math.floor((to - Date.parse(day)) / 3_600_000);
        let stake = 0, win = 0, rounds = 0;
        const players = new Set<string>();
        for (const x of stats) {
          const f = fx[x.currency] ?? 1;
          for (let h = 0; h < H && h < 24; h++) {
            stake += ((x.hours!.stake[h] ?? 0) * f) / MICRO;
            win += ((x.hours!.win[h] ?? 0) * f) / MICRO;
            rounds += x.hours!.rounds[h] ?? 0;
          }
          if (x.hours!.rounds.some((n, h) => n > 0 && h < H)) x.players.forEach((p) => players.add(p));
        }
        const hourStart = Date.parse(day) + H * 3_600_000;
        const rs = ((await this.store.list('rounds', { from: hourStart, to, desc: false, limit: 200_000 })) as Round[]).filter((r) => r.playMode === 'real' && r.status === 'closed');
        for (const r of rs) {
          stake += r.freeRound ? 0 : usd(r.stake, r.currency);
          win += usd(r.win, r.currency);
          rounds++;
          players.add(r.playerId);
        }
        return { stake, win, rounds, players: players.size };
      }
      const rs = ((await this.store.list('rounds', { from, to, desc: false, limit: 500_000 })) as Round[]).filter((r) => r.playMode === 'real' && r.status === 'closed');
      return { stake: rs.reduce((a, r) => a + (r.freeRound ? 0 : usd(r.stake, r.currency)), 0), win: rs.reduce((a, r) => a + usd(r.win, r.currency), 0), rounds: rs.length, players: new Set(rs.map((r) => r.playerId)).size };
    };
    const period = async (from: number, to: number) => {
      const { stake, win, rounds, players } = await play(from, to);
      const txs = ((await this.store.list('txs', { from, to, desc: false, limit: 300_000 })) as Tx[]).filter((t) => t.status === 'ok');
      const deps = txs.filter((t) => t.type === 'deposit');
      const bonuses = txs.filter((t) => txKind(t) === 'bonus').reduce((a, t) => a + usd(t.amount, t.currency), 0);
      return { stake, win, ggr: stake - win, bonuses, ngr: stake - win - bonuses, deposits: deps.reduce((a, t) => a + usd(t.amount, t.currency), 0), depositCount: deps.length, players, roundCount: rounds };
    };
    const today = await period(dayStart, now);
    const yesterday = await period(yStart, now - 86_400_000);
    // the last hour, a bar a minute
    const hourFrom = Math.floor((now - 3_600_000) / 60_000) * 60_000 + 60_000;
    const hourRounds = ((await this.store.list('rounds', { from: hourFrom, to: now, desc: false, limit: 200_000 })) as Round[]).filter((r) => r.playMode === 'real' && r.status === 'closed');
    const minutes = Array.from({ length: 60 }, (_, i) => ({ at: hourFrom + i * 60_000, stake: 0, ggr: 0, rounds: 0 }));
    for (const r of hourRounds) {
      const m = minutes[Math.floor((r.createdAt - hourFrom) / 60_000)];
      if (!m) continue;
      const s = r.freeRound ? 0 : usd(r.stake, r.currency);
      m.stake += s;
      m.ggr += s - usd(r.win, r.currency);
      m.rounds++;
    }
    const pending = ((await this.store.list('payments', { from: now - 3 * 86_400_000, desc: true, limit: 5_000 })) as Payment[]).filter((x) => x.status === 'pending' && x.kind !== 'withdrawal');
    const c2 = (v: number) => Math.round(v * 100) / 100;
    const pick = (x: Awaited<ReturnType<typeof period>>) => ({ stake: c2(x.stake), win: c2(x.win), ggr: c2(x.ggr), bonuses: c2(x.bonuses), ngr: c2(x.ngr), deposits: c2(x.deposits), depositCount: x.depositCount, players: x.players, rounds: x.roundCount });
    return {
      at: now,
      today: pick(today),
      yesterday: pick(yesterday),
      minutes: minutes.map((m) => ({ at: m.at, stake: c2(m.stake), ggr: c2(m.ggr), rounds: m.rounds })),
      pending: { count: pending.length, usd: c2(pending.reduce((a, x) => a + x.amountUsd, 0)) },
    };
  }

  /** keep the stream to EVENT_DAYS days (profiles keep their totals) */
  async purgeEvents() {
    const old = (await this.store.list('events', { to: this.now() - EVENT_DAYS * 86_400_000, desc: false, limit: 5_000 })) as PlayerEvent[];
    for (const e of old) await this.store.del('events', e.id);
    return { removed: old.length };
  }

  /** KYC: 'required' holds withdrawals until the documents are checked (with the cashier), 'verified' once they are */
  async setPlayerKyc(id: string, status: 'none' | 'required' | 'verified', actor: string, note = '') {
    const p = await this.player(id);
    p.kyc = status === 'none' ? undefined : status;
    p.kycNote = note.trim().slice(0, 200) || undefined;
    await this.store.put('players', p);
    await this.audit(actor, 'player.kyc', id, { status, ...(p.kycNote ? { note: p.kycNote } : {}) });
    await this.note(id, 'account.kyc', { status });
    return { kyc: p.kyc ?? null };
  }

  /** Queue an event for the operator's webhook, if it subscribes to it. */
  async emit(operatorId: string, event: string, data: unknown) {
    const op = await this.store.get('operators', operatorId);
    const hook = op?.webhook;
    if (!hook?.url) return;
    if (event !== 'test.ping' && !hook.events.includes('*') && !hook.events.includes(event)) return;
    const h: HookDelivery = { id: 'wh_' + this.eventId(this.now()).slice(3), operatorId, event, data, createdAt: this.now(), status: 'pending', attempts: 0, nextAttemptAt: this.now(), url: hook.url };
    await this.store.put('hooks', h);
    return h;
  }

  /**
   * Deliver queued events (every few seconds on the server). POST to the operator's
   * URL, signed like every call between us: X-Signature = HMAC_SHA256(secret, timestamp + "." + body).
   * Anything but a 2xx is retried with back-off (10 s doubling to 1 h) for 20 attempts.
   */
  async deliverHooks(opts: { force?: boolean } = {}) {
    const due = (await this.store.list('hooks', { where: { status: 'pending' } as Partial<HookDelivery>, limit: 200, desc: false })).filter((h) => opts.force || (h.nextAttemptAt ?? 0) <= this.now());
    let delivered = 0;
    let failed = 0;
    for (const h of due) {
      const op = await this.store.get('operators', h.operatorId);
      const url = op?.webhook?.url;
      if (!op || !url) {
        await this.store.put('hooks', { ...h, status: 'failed', lastError: 'no webhook URL' });
        failed++;
        continue;
      }
      const body = JSON.stringify({ id: h.id, event: h.event, createdAt: h.createdAt, data: h.data });
      const ts = String(this.now());
      const attempts = h.attempts + 1;
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);
        const res = await this.fetchImpl(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-slotzi-event': h.event, 'x-slotzi-delivery': h.id, 'x-operator-id': op.id, 'x-timestamp': ts, 'x-signature': await hmacHex(op.secret, `${ts}.${body}`) },
          body,
          signal: ctl.signal,
        });
        clearTimeout(timer);
        if (res.status >= 200 && res.status < 300) {
          await this.store.put('hooks', { ...h, status: 'delivered', attempts, deliveredAt: this.now(), responseStatus: res.status, lastError: undefined, url });
          delivered++;
          continue;
        }
        throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      } catch (e) {
        const gaveUp = attempts >= 20;
        await this.store.put('hooks', {
          ...h, attempts, url, status: gaveUp ? 'failed' : 'pending', nextAttemptAt: this.now() + Math.min(3600_000, 10_000 * 2 ** (attempts - 1)),
          responseStatus: (e as { status?: number }).status, lastError: e instanceof Error ? (e.name === 'AbortError' ? 'timed out' : e.message) : String(e),
        });
        if (gaveUp) failed++;
      }
    }
    return { due: due.length, delivered, failed };
  }

  async hookDeliveries(operatorId: string, limit = 100) {
    return this.store.list('hooks', { where: { operatorId } as Partial<HookDelivery>, limit: Math.min(500, limit) });
  }

  /** Send a delivery again (a failed one, or one the operator lost). */
  async resendHook(id: string, actor: string, operatorId?: string) {
    const h = await this.store.get('hooks', id);
    if (!h || (operatorId && h.operatorId !== operatorId)) throw new PlatformError('NOT_FOUND', 'delivery');
    const next: HookDelivery = { ...h, status: 'pending', nextAttemptAt: this.now(), attempts: 0 };
    await this.store.put('hooks', next);
    await this.audit(actor, 'webhook.resend', id, { event: h.event });
    return next;
  }

  /** Set (or clear, with an empty url) an operator's webhook. */
  async setWebhook(operatorId: string, input: { url?: string; events?: string[] }, actor: string) {
    const op = await this.operator(operatorId);
    const url = String(input.url ?? '').trim();
    if (url && !/^https?:\/\/[^\s]+$/i.test(url)) throw new PlatformError('BAD_REQUEST', 'url must be http(s)');
    const events = [...new Set((input.events ?? ['*']).map(String))];
    for (const e of events) if (e !== '*' && !(WEBHOOK_EVENTS as readonly string[]).includes(e)) throw new PlatformError('BAD_REQUEST', `unknown event ${e}`);
    const next = { ...op, webhook: url ? { url, events: events.length ? events : ['*'] } : undefined };
    await this.store.put('operators', next);
    await this.audit(actor, 'operator.webhook', operatorId, next.webhook ?? { url: '' });
    return next.webhook ?? null;
  }

  /** A live feed of settlements: every money movement after a cursor (the ledger sequence number). */
  async settlements(operatorId: string, after = 0, limit = 500) {
    const rows = await this.store.list('ledger', { where: { operatorId } as Partial<LedgerEntry>, from: Math.max(0, Math.floor(after)) + 1, desc: false, limit: Math.min(2000, Math.max(1, limit)) });
    return {
      settlements: rows.map((e) => ({ seq: e.seq, at: e.at, txId: e.txId, roundId: e.roundId, playerId: extId(e.playerId), type: e.type, amount: e.amount, currency: e.currency, status: e.status, balanceAfter: e.balanceAfter })),
      next: rows.length ? rows[rows.length - 1]!.seq : Math.max(0, Math.floor(after)),
      more: rows.length === Math.min(2000, Math.max(1, limit)),
    };
  }

  onEvent(fn: (e: { type: 'round'; round: Round }) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // ------------------------------------------------------------------ settings

  async settings(): Promise<Settings> {
    const s = (await this.store.get('settings', 'global')) ?? DEFAULT_SETTINGS;
    // the tournament schedule follows what the back office set (a cheap check when nothing changed)
    setTourTemplates(s.tours);
    return s;
  }
  /** Marketing → Tournaments: the repeating schedule; checked, saved and audited */
  async saveTours(list: TourTemplate[], actor: string) {
    if (!Array.isArray(list) || list.length > 20) throw new PlatformError('BAD_REQUEST', 'Up to 20 tournaments');
    const games = new Set(((await this.store.list('games', {})) as GameEntry[]).map((g) => g.id));
    const H = 3_600_000;
    const seen = new Set<string>();
    const clean = list.map((t) => {
      const key = String(t.key ?? '').trim().toLowerCase();
      if (!/^[a-z0-9-]{2,30}$/.test(key) || seen.has(key)) throw new PlatformError('BAD_REQUEST', `Tournament id "${key}": 2–30 letters, numbers or dashes, each different`);
      seen.add(key);
      const name = String(t.name ?? '').trim().slice(0, 40);
      if (!name) throw new PlatformError('BAD_REQUEST', 'Every tournament needs a name');
      const gs = (t.games ?? []).map(String).filter((g) => games.has(g));
      if (!gs.length) throw new PlatformError('BAD_REQUEST', `${name}: pick at least one game`);
      const n = (v: unknown, lo: number, hi: number, what: string) => {
        const x = Number(v);
        if (!Number.isFinite(x) || x < lo || x > hi) throw new PlatformError('BAD_REQUEST', `${name}: ${what} ${lo}–${hi}`);
        return x;
      };
      // set by date: a first start, how it repeats, and (optionally) the last day it may start
      const dated = t.startAt !== undefined && t.startAt !== null;
      const repeat = dated ? (['none', 'daily', 'weekly', 'biweekly', 'hours'].includes(String(t.repeat)) ? (t.repeat as NonNullable<TourTemplate['repeat']>) : 'none') : undefined;
      const startAt = dated ? n(t.startAt, Date.UTC(2025, 0, 1), Date.UTC(2100, 0, 1), 'start date') : undefined;
      const every = !dated ? n(t.every, 0.5 * H, 7 * 24 * H, 'repeats every') : repeat === 'daily' ? 24 * H : repeat === 'weekly' ? 7 * 24 * H : repeat === 'biweekly' ? 14 * 24 * H : repeat === 'hours' ? n(t.every, 0.5 * H, 7 * 24 * H, 'repeats every') : 100 * 365 * 24 * H;
      const length = n(t.length, 0.25 * H, repeat === 'none' ? 30 * 24 * H : every, repeat === 'none' ? 'length (up to 30 days)' : 'length (no longer than the gap between runs)');
      const until = dated && repeat !== 'none' && t.until ? n(t.until, startAt!, Date.UTC(2100, 0, 1), 'last day') : undefined;
      return {
        key, name, kind: t.kind === 'freeroll' ? ('freeroll' as const) : ('cash' as const), games: gs,
        entryUsd: t.kind === 'freeroll' ? 0 : n(t.entryUsd, 0.1, 1_000, 'entry ($)'),
        guaranteeUsd: n(t.guaranteeUsd, 0, 1_000_000, 'guaranteed pool ($)'),
        credits: n(t.credits, 100, 100_000, 'starting credits'),
        every, length, regOpen: n(t.regOpen ?? length, 0, Math.min(every, 7 * 24 * H), 'registration window'), offset: dated ? startAt! : n(t.offset ?? 0, 0, 24 * H, 'first start'),
        ...(dated ? { startAt, repeat, ...(until ? { until } : {}) } : {}),
        art: gs.includes(String(t.art)) ? String(t.art) : gs[0]!,
        field: (Array.isArray(t.field) ? t.field : [0, 0]).map(Number).slice(0, 2) as [number, number],
        rebuys: t.kind === 'freeroll' ? 0 : n(t.rebuys ?? 0, 0, 10, 'rebuys'),
        ...(typeof t.announce === 'boolean' ? { announce: t.announce } : {}),
      };
    });
    const cur = await this.settings();
    await this.store.put('settings', { ...cur, tours: clean, id: 'global' });
    setTourTemplates(clean);
    await this.audit(actor, 'tours.update', 'settings', { count: clean.length, names: clean.map((t) => t.name) });
    return clean;
  }

  /** promotions and VIP figures: what the back office set, over the launch defaults */
  async promos(): Promise<Promos> {
    const pr = mergePromos((await this.settings()).promos);
    setTierMins(Object.fromEntries(Object.entries(pr.tiers).map(([k, v]) => [k, v.min])) as Partial<Record<TierId, number>>);
    return pr;
  }
  /**
   * The VIP level a player is at: their lifetime wager's level, or higher where staff placed them (VIP Match: a high
   * roller from another site starts at the level they had there).
   */
  private async vipLevelFor(id: string, wagerUsd?: number) {
    await this.promos();
    const w = wagerUsd ?? (await this.vipWagerUsd(id));
    const byWager = levelFor(w);
    const p = await this.store.get('players', id);
    const floor = p?.vipFloor ? LEVELS[Math.min(p.vipFloor, LEVELS.length - 1)] : undefined;
    return floor && floor.index > byWager.index ? floor : byWager;
  }
  /** staff place a player at a VIP level (or back to what they've wagered, with 0); reason kept in the audit log */
  async setVipLevel(id: string, level: number, reason: string, actor: string, keep?: { wagerUsd?: number; days?: number; fallback?: number }) {
    const why = String(reason ?? '').trim().slice(0, 200);
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: e.g. VIP Match from another casino');
    if (!Number.isInteger(level) || level < 0 || level >= LEVELS.length) throw new PlatformError('BAD_REQUEST', 'level');
    const p = await this.player(id);
    p.vipFloor = level || undefined;
    // a target to keep it: wager this much every N days, checked automatically; missed, they move to the fallback level
    const kw = Math.max(0, Number(keep?.wagerUsd ?? 0));
    if (level && kw > 0) {
      const days = Math.round(Number(keep?.days ?? 7));
      const fallback = Math.round(Number(keep?.fallback ?? Math.max(0, level - 1)));
      if (![7, 14, 30].includes(days)) throw new PlatformError('BAD_REQUEST', 'Check every 7, 14 or 30 days');
      if (!Number.isInteger(fallback) || fallback < 0 || fallback >= level) throw new PlatformError('BAD_REQUEST', 'The level they drop to must be below the one you set');
      p.vipKeep = { level, wagerUsd: kw, days, fallback, since: this.now(), startWagerUsd: await this.vipWagerUsd(id), kept: 0 };
      await this.watchVip(id, true);
    } else if (p.vipKeep) {
      p.vipKeep = undefined;
      await this.watchVip(id, false);
    }
    // a matched level doesn't pay the level-up bonuses below it: those are for wagering through the levels
    if (level && (p.vipPaid ?? 0) < level) p.vipPaid = level;
    await this.store.put('players', p);
    const prof = await this.store.get('profiles', id);
    if (prof && level > prof.vipLevel) await this.store.put('profiles', { ...prof, vipLevel: level });
    await this.audit(actor, 'vip.setLevel', id, { level, name: LEVELS[level]?.name, reason: why, keep: p.vipKeep ? { wagerUsd: p.vipKeep.wagerUsd, days: p.vipKeep.days, fallback: LEVELS[p.vipKeep.fallback]?.name } : undefined });
    return { level, name: LEVELS[level]?.name, keep: p.vipKeep ?? null };
  }
  private async watchVip(id: string, on: boolean) {
    const set = await this.settings();
    const list = new Set(set.vipWatch ?? []);
    if (on) list.add(id);
    else list.delete(id);
    await this.store.put('settings', { ...set, vipWatch: [...list], id: 'global' });
  }
  /** where a player stands against their VIP keep target (Player 360) */
  async vipKeepStatus(id: string) {
    const p = await this.player(id);
    const k = p.vipKeep;
    if (!k) return null;
    const wagered = Math.max(0, (await this.vipWagerUsd(id)) - k.startWagerUsd);
    return { ...k, levelName: LEVELS[k.level]?.name, fallbackName: LEVELS[k.fallback]?.name ?? 'what they’ve wagered', wageredUsd: Math.round(wagered * 100) / 100, dueAt: k.since + k.days * 86_400_000 };
  }
  /**
   * The keep-target check: each player whose period has ended either kept their level (a new period starts) or
   * moves to the fallback level staff chose, by itself. Both are audited and raise an alert.
   */
  async vipReview() {
    const ids = (await this.settings()).vipWatch ?? [];
    const now = this.now();
    let kept = 0, moved = 0;
    for (const id of ids) {
      const p = await this.store.get('players', id);
      const k = p?.vipKeep;
      if (!p || !k) {
        await this.watchVip(id, false);
        continue;
      }
      if (now < k.since + k.days * 86_400_000) continue;
      const total = await this.vipWagerUsd(id);
      const wagered = total - k.startWagerUsd;
      const name = p.name ?? p.externalId;
      const $ = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
      if (wagered >= k.wagerUsd) {
        p.vipKeep = { ...k, since: now, startWagerUsd: total, kept: k.kept + 1 };
        await this.store.put('players', p);
        await this.audit('system:vip', 'vip.kept', id, { level: LEVELS[k.level]?.name, wageredUsd: Math.round(wagered), targetUsd: k.wagerUsd });
        kept++;
        continue;
      }
      p.vipFloor = k.fallback || undefined;
      p.vipKeep = undefined;
      await this.store.put('players', p);
      await this.watchVip(id, false);
      const level = await this.vipLevelFor(id, total);
      const prof = await this.store.get('profiles', id);
      if (prof) await this.store.put('profiles', { ...prof, vipLevel: level.index });
      await this.audit('system:vip', 'vip.dropped', id, { from: LEVELS[k.level]?.name, to: level.name, wageredUsd: Math.round(wagered), targetUsd: k.wagerUsd, days: k.days });
      await this.raiseAlert({ id: `vipdrop:${id}:${dayOf(now)}`, rule: 'vipKeep', level: 'info', area: 'Players', title: `${name} moved from ${LEVELS[k.level]?.name} to ${level.name}`, detail: `Wagered ${$(wagered)} of the ${$(k.wagerUsd)} needed in ${k.days} days to keep ${LEVELS[k.level]?.name}.`, link: `#/players/${encodeURIComponent(id)}`, playerId: id, auto: false } as Parameters<Platform['raiseAlert']>[0]).catch(() => undefined);
      moved++;
    }
    return { checked: ids.length, kept, moved };
  }
  /** change part of the promotions (one section at a time from the back office); checked, saved and audited */
  async updatePromos(patch: Partial<Promos>, actor: string) {
    const before = await this.promos();
    const next = validatePromos(mergePromos({ ...before, ...patch, tiers: { ...before.tiers, ...(patch.tiers ?? {}) } } as Promos));
    if (next.welcome.enabled && !(await this.store.get('games', next.welcome.gameId))) throw new PlatformError('BAD_REQUEST', 'Welcome game not found');
    await this.store.put('settings', { ...(await this.settings()), promos: next, id: 'global' });
    const changed: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of Object.keys(next) as (keyof Promos)[]) if (JSON.stringify(before[k]) !== JSON.stringify(next[k])) changed[k] = { from: before[k], to: next[k] };
    await this.audit(actor, 'promos.update', 'promos', changed);
    // a new raffle draw day or time moves the open draw too: to the next time that day and hour comes round
    // (checked on every save of the raffle's settings, so pressing Save also brings a draw into line with them)
    if (patch.raffle) await this.raffleReschedule(next, actor);
    return next;
  }
  /** move every open draw that hasn't reached its time to the settings' next draw time; its reminders start again */
  private async raffleReschedule(pr: Promos, actor: string) {
    const now = this.now();
    const open = (await this.store.list('raffles', { where: { status: 'open' } as Partial<RaffleDraw>, limit: 20 })) as RaffleDraw[];
    for (const r0 of open) {
      await this.withLock('raffle:' + r0.id, async () => {
        const r = (await this.store.get('raffles', r0.id))!;
        if (r.status !== 'open' || r.drawAt <= now) return;
        const drawAt = this.raffleSlot(pr, now).drawAt;
        if (drawAt === r.drawAt) return;
        const { calledAt: _c, soonAt: _s, soonHolders: _h, soonSent: _n, ...rest } = r;
        await this.store.put('raffles', { ...rest, drawAt });
        await this.audit(actor, 'raffle.rescheduled', r.id, { from: r.drawAt, to: drawAt });
      });
    }
    this.raffleLook = 0;
  }

  /** lobby content: banners on Home and Casino, and the Casino carousels */
  async seo(): Promise<Seo> {
    return mergeSeo((await this.settings()).seo);
  }
  /** change SEO copy, guides or social links; checked, saved and audited */
  async updateSeo(patch: Partial<Seo>, actor: string) {
    const before = await this.seo();
    const next = validateSeo(mergeSeo({ ...before, ...patch }));
    await this.store.put('settings', { ...(await this.settings()), seo: next, id: 'global' });
    const changed = (Object.keys(patch) as (keyof Seo)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(next[k]));
    await this.audit(actor, 'seo.update', 'seo', { changed });
    return next;
  }
  async content(): Promise<Content> {
    return mergeContent((await this.settings()).content);
  }
  /** replace parts of the lobby content (banners or carousels); checked against the catalogue, saved and audited */
  async updateContent(patch: Partial<Content>, actor: string) {
    const before = await this.content();
    const next = validateContent(mergeContent({ ...before, ...patch }), new Set((await this.store.list('games', { limit: 1000 })).map((g) => g.id)));
    await this.store.put('settings', { ...(await this.settings()), content: next, id: 'global' });
    const changed = (Object.keys(patch) as (keyof Content)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(next[k]));
    await this.audit(actor, 'content.update', 'content', { changed });
    return next;
  }

  async updateSettings(patch: Partial<Omit<Settings, 'id'>>, actor: string) {
    const next = { ...(await this.settings()), ...patch, id: 'global' as const };
    await this.store.put('settings', next);
    await this.audit(actor, 'settings.update', 'global', patch);
    return next;
  }

  // ------------------------------------------------------------------ audit

  async audit(actor: string, action: string, target: string, detail?: unknown) {
    await this.chainAppend('audit', (seq) => ({ id: chainId('au_', seq), seq, at: this.now(), actor, action, target, detail: detail === undefined ? undefined : JSON.parse(JSON.stringify(detail)) }) as AuditEntry);
  }

  // ------------------------------------------------------------------ locks and hash chains

  /**
   * Run `fn` holding a named lock: game calls lock their session, so two
   * requests on one session can never interleave (double spend, nonce reuse).
   */
  async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((r) => (release = r));
    const tail = prev.then(() => mine);
    this.locks.set(key, tail);
    await prev;
    try {
      return this.store.lock ? await this.store.lock(key, fn) : await fn();
    } finally {
      release();
      if (this.locks.get(key) === tail) this.locks.delete(key);
    }
  }

  /** Append to the audit trail or the money ledger: each entry carries the previous entry's hash. */
  private async chainAppend<E extends { id: string; seq?: number; prev?: string; hash?: string }>(chain: 'audit' | 'ledger', make: (seq: number) => E) {
    return this.withLock('chain:' + chain, async () => {
      let head = (await this.store.get('heads', chain)) ?? { id: chain, seq: 0, hash: GENESIS, at: 0 };
      // an entry written just before a crash, without its head: move the head past it
      for (;;) {
        const ahead = (await this.store.get(chain, chainId(chain === 'audit' ? 'au_' : 'lg_', head.seq + 1))) as E | undefined;
        if (!ahead?.hash) break;
        head = { ...head, seq: ahead.seq!, hash: ahead.hash };
      }
      const e = make(head.seq + 1);
      e.prev = head.hash;
      e.hash = await chainHash(head.hash, e as unknown as Record<string, unknown>);
      await this.store.put(chain, e as never);
      await this.store.put('heads', { id: chain, seq: e.seq!, hash: e.hash, at: this.now() });
      return e;
    });
  }

  /** Recompute every link of a chain; a changed, inserted or deleted entry shows where it happened. */
  async verifyChain(chain: 'audit' | 'ledger'): Promise<ChainCheck> {
    const rows: { id: string; seq?: number; prev?: string; hash?: string }[] = [];
    for (let off = 0; ; off += 2000) {
      const page = (await this.store.list(chain, { desc: false, limit: 2000, offset: off })) as { id: string; seq?: number }[];
      rows.push(...page);
      if (page.length < 2000) break;
    }
    rows.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
    const out = await verifyEntries(chain, rows, undefined, this.now());
    const head = await this.store.get('heads', chain);
    if (out.ok && head && out.head && head.seq !== out.head.seq) out.ok = false;
    await this.store.put('heads', { id: 'verify:' + chain, seq: out.checked, hash: out.head?.hash ?? '', at: this.now(), detail: out });
    return out;
  }

  async ledger(q: { txId?: string; roundId?: string; operatorId?: string; limit?: number; offset?: number }) {
    const where: Partial<LedgerEntry> = {};
    if (q.roundId) where.roundId = q.roundId;
    if (q.operatorId) where.operatorId = q.operatorId;
    if (q.txId) where.txId = q.txId;
    return this.store.list('ledger', { where, limit: Math.min(500, q.limit ?? 100), offset: q.offset });
  }

  // ------------------------------------------------------------------ branding

  /** The brand in force: the platform's, with an operator's override for its games. */
  async brand(operatorId?: string): Promise<Brand> {
    const platform = resolveBrand((await this.settings()).brand);
    if (!operatorId) return platform;
    const op = await this.store.get('operators', operatorId);
    return op?.brand ? resolveBrand(op.brand, platform) : platform;
  }

  /** Set the platform brand (scope 'platform') or an operator's override (scope = operator id; empty clears it). */
  async updateBrand(scope: string, input: Partial<Brand>, actor: string) {
    if (scope === 'platform') {
      const b = validateBrand(input);
      const set = await this.settings();
      await this.store.put('settings', { ...set, brand: b, studioName: b.name ?? set.studioName });
      await this.audit(actor, 'brand.update', 'platform', { name: b.name, accent: b.accent, logo: b.logo?.slice(0, 40), poweredBy: b.poweredBy });
      return this.brand();
    }
    const op = await this.operator(scope);
    const b = validateBrand(input, true);
    const next = { ...op, brand: Object.keys(b).length ? b : undefined };
    await this.store.put('operators', next);
    await this.audit(actor, 'brand.update', scope, { name: b.name, accent: b.accent, logo: b.logo?.slice(0, 40), poweredBy: b.poweredBy });
    return this.brand(scope);
  }

  /** the unfinished-round and payment-retry policy in force */
  async rgsPolicy(): Promise<RgsPolicy> {
    return { ...DEFAULT_RGS, ...((await this.settings()).rgs ?? {}) };
  }

  // ------------------------------------------------------------------ games

  async upsertGame(g: GameEntry, actor = 'system') {
    const prev = await this.store.get('games', g.id);
    await this.store.put('games', g);
    if (actor !== 'system') await this.audit(actor, prev ? 'game.update' : 'game.create', g.id, prev ? diff(prev, g) : undefined);
  }

  async updateGame(id: string, patch: Partial<Pick<GameEntry, 'status' | 'tags' | 'description' | 'name'>>, actor: string) {
    const g = await this.store.get('games', id);
    if (!g) throw new PlatformError('NOT_FOUND', 'game');
    const next = { ...g, ...patch };
    await this.store.put('games', next);
    await this.audit(actor, 'game.update', id, patch);
    return next;
  }

  async games(): Promise<GameEntry[]> {
    return this.store.list('games', { desc: true });
  }

  /** Catalogue as an operator sees it: only games enabled for them */
  async catalogue(operatorId: string) {
    const op = await this.operator(operatorId);
    const games = await this.games();
    return games
      .filter((g) => g.status === 'live' && (op.games[g.id]?.enabled ?? true))
      .map((g) => {
        // Originals set below 99%: the lobby shows that RTP, not the catalogue's 99% range
        const orig = rtpAdjustable(g.mechanic) && this.origRtp(op, g) < DEFAULT_ORIGINAL_RTP;
        return { ...g, rtp: orig ? this.origRtp(op, g) : g.rtpVariants[this.gameCfg(op, g).rtpVariant] ?? Object.values(g.rtpVariants)[0], ...(orig ? { rtpRange: undefined } : {}), bonusBuy: this.gameCfg(op, g).bonusBuy && !!g.bonusBuyCost };
      });
  }

  /**
   * Highest multiplier one round may pay at this stake: the game's own max win, the operator's cap as a
   * multiple, and the operator's cap as an amount (USD-equivalent), whichever is lowest.
   */
  async winCap(op: Operator, game: GameEntry, bet: Micros, currency: string): Promise<number> {
    let cap = game.maxWinX;
    if (op.limits.maxWinX > 0) cap = Math.min(cap, op.limits.maxWinX);
    if (op.limits.maxWin && op.limits.maxWin > 0 && bet > 0) {
      const fx = (await this.settings()).fxToUsd[currency] ?? 1;
      cap = Math.min(cap, Math.floor((op.limits.maxWin / (bet * fx)) * 100) / 100);
    }
    return Math.max(1, cap);
  }

  /** may this player (and this country) see the game in the lobby */
  async gameVisible(op: Operator, g: GameEntry, country: string, playerId?: string) {
    const cfg = this.gameCfg(op, g);
    if (country && cfg.blockedCountries?.includes(country.toUpperCase())) return false;
    if (!cfg.minVipLevel && cfg.maxVipLevel === undefined) return true;
    const lv = playerId && (await this.store.get('players', `${op.id}:${playerId}`)) ? (await this.vipLevelFor(`${op.id}:${playerId}`)).index : 0;
    return !(cfg.minVipLevel && lv < cfg.minVipLevel) && !(cfg.maxVipLevel !== undefined && lv > cfg.maxVipLevel);
  }
  gameCfg(op: Operator, g: GameEntry): OperatorGameConfig {
    return op.games[g.id] ?? { enabled: true, rtpVariant: Object.keys(g.rtpVariants).sort().reverse()[0] ?? '96', bonusBuy: true };
  }
  /** the RTP an Original plays at for this operator (Back office → Games); 99% unless set lower */
  /** an Original's RTP; demo sessions ('fun') use the demo setting when there is one (never Crash: its round is shared) */
  origRtp(op: Operator, g: GameEntry, mode?: string) {
    if (!rtpAdjustable(g.mechanic)) return DEFAULT_ORIGINAL_RTP;
    const c = this.gameCfg(op, g);
    if (mode === 'fun' && g.mechanic !== 'crash' && validOriginalRtp(c.demoRtp)) return c.demoRtp;
    return validOriginalRtp(c.originalRtp) ? c.originalRtp : DEFAULT_ORIGINAL_RTP;
  }

  // ------------------------------------------------------------------ operators

  async operators() {
    return this.store.list('operators', { desc: false });
  }

  async operator(id: string) {
    const op = await this.store.get('operators', id);
    if (!op) throw new PlatformError('NOT_FOUND', `operator ${id}`);
    return op;
  }

  async createOperator(input: Partial<Operator> & { id: string; name: string }, actor: string) {
    if (await this.store.get('operators', input.id)) throw new PlatformError('BAD_REQUEST', 'operator id taken');
    const op: Operator = {
      status: 'active',
      walletMode: 'internal',
      ipAllow: [],
      currencies: ['USDT'],
      limits: { minBet: 0.1 * MICRO, maxBet: 100 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO },
      games: {},
      funBalance: 1000 * MICRO,
      createdAt: this.now(),
      ...input,
      apiKey: input.apiKey ?? 'pk_' + randomHex(12),
      secret: input.secret ?? 'sk_' + randomHex(24),
    };
    await this.store.put('operators', op);
    await this.audit(actor, 'operator.create', op.id, { name: op.name, walletMode: op.walletMode });
    return op;
  }

  async updateOperator(id: string, patch: Partial<Omit<Operator, 'id' | 'apiKey' | 'secret' | 'createdAt'>>, actor: string) {
    const op = await this.operator(id);
    const next: Operator = { ...op, ...patch, id: op.id, apiKey: op.apiKey, secret: op.secret, createdAt: op.createdAt };
    await this.store.put('operators', next);
    await this.audit(actor, 'operator.update', id, diff(op, next));
    return next;
  }

  async setOperatorGame(id: string, gameId: string, cfg: Partial<OperatorGameConfig>, actor: string) {
    const op = await this.operator(id);
    const g = await this.store.get('games', gameId);
    if (!g) throw new PlatformError('NOT_FOUND', 'game');
    const cur = this.gameCfg(op, g);
    if (cfg.rtpVariant && !(cfg.rtpVariant in g.rtpVariants)) throw new PlatformError('BAD_REQUEST', 'unknown RTP variant');
    if (cfg.originalRtp !== undefined) {
      if (!rtpAdjustable(g.mechanic)) throw new PlatformError('BAD_REQUEST', `${g.name}'s RTP comes from its own rules or maths and can't be changed here`);
      if (!validOriginalRtp(cfg.originalRtp)) throw new PlatformError('BAD_REQUEST', 'RTP: 94%, 95%, 96%, 97%, 98% or 99%');
    }
    if (cfg.demoRtp !== undefined && cfg.demoRtp !== null) {
      if (!rtpAdjustable(g.mechanic) || g.mechanic === 'crash') throw new PlatformError('BAD_REQUEST', `${g.name} plays at one RTP for demo and real money`);
      if (!validOriginalRtp(cfg.demoRtp)) throw new PlatformError('BAD_REQUEST', 'Demo RTP: 94%, 95%, 96%, 97%, 98% or 99%');
    }
    if (cfg.blockedCountries) {
      cfg.blockedCountries = [...new Set(cfg.blockedCountries.map((c) => String(c).trim().toUpperCase()).filter(Boolean))];
      if (cfg.blockedCountries.some((c) => !/^[A-Z]{2}$/.test(c))) throw new PlatformError('BAD_REQUEST', 'Countries: two-letter codes like GB, US, ES');
    }
    for (const k of ['minVipLevel', 'maxVipLevel'] as const) if (cfg[k] !== undefined && cfg[k] !== null && !(Number.isInteger(cfg[k]) && cfg[k]! >= 0 && cfg[k]! < LEVELS.length)) throw new PlatformError('BAD_REQUEST', 'VIP level');
    if (cfg.maxBetUsd !== undefined && cfg.maxBetUsd !== null && !(Number(cfg.maxBetUsd) > 0)) throw new PlatformError('BAD_REQUEST', 'Most a player can bet: more than $0');
    op.games[gameId] = { ...cur, ...cfg };
    for (const k of ['maxVipLevel', 'maxBetUsd', 'minVipLevel', 'demoRtp'] as const) if (op.games[gameId]![k] === null) delete op.games[gameId]![k];
    await this.store.put('operators', op);
    await this.audit(actor, 'operator.game', `${id}/${gameId}`, cfg);
    return op;
  }

  /**
   * Run the wallet test harness against an operator's seamless wallet (their URL, or a sandbox:// URL),
   * using their signing secret and a funded test player. Logged in the audit trail.
   */
  async walletCheck(id: string, opts: { playerId: string; currency: string; walletUrl?: string }, actor: string) {
    const op = await this.operator(id);
    const walletUrl = opts.walletUrl || op.walletUrl;
    if (!walletUrl) throw new PlatformError('BAD_REQUEST', 'no wallet URL to check');
    const report = await walletCheck({
      walletUrl, operatorId: op.id, secret: op.secret, playerId: opts.playerId, currency: opts.currency,
      fetchImpl: sandboxFetch((opId) => (opId === op.id ? op.secret : undefined)),
    });
    await this.audit(actor, 'operator.walletCheck', id, { walletUrl, ok: report.ok, passed: report.passed, warned: report.warned, failed: report.failed });
    return report;
  }

  async rotateSecret(id: string, actor: string) {
    const op = await this.operator(id);
    op.secret = 'sk_' + randomHex(24);
    await this.store.put('operators', op);
    await this.audit(actor, 'operator.rotateSecret', id);
    return op;
  }

  /**
   * Operator API auth: X-Operator-Id, X-Timestamp, X-Signature = HMAC_SHA256(secret, `${ts}.${body}`).
   * Rejects stale timestamps (replay protection) and non-allow-listed IPs.
   */
  async verifyOperator(opId: string, ts: string, sig: string, body: string, ip?: string) {
    const op = await this.store.get('operators', opId);
    if (!op) throw new PlatformError('UNAUTHORIZED', 'unknown operator');
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    if (Math.abs(this.now() - Number(ts)) > 5 * 60_000) throw new PlatformError('BAD_SIGNATURE', 'stale timestamp');
    if (!safeEqual(await hmacHex(op.secret, `${ts}.${body}`), sig ?? '')) throw new PlatformError('BAD_SIGNATURE');
    if (ip && op.ipAllow.length && !op.ipAllow.includes(ip)) throw new PlatformError('FORBIDDEN', 'IP not allowed');
    return op;
  }

  // ------------------------------------------------------------------ players

  async player(id: string) {
    const p = await this.store.get('players', id);
    if (!p) throw new PlatformError('NOT_FOUND', 'player');
    // a suspension or self-exclusion with an end date lifts by itself
    if (p.blocked && p.blockedUntil && p.blockedUntil <= this.now()) {
      Object.assign(p, { blocked: false, blockedReason: undefined, blockKind: undefined, blockedUntil: undefined });
      await this.store.put('players', p);
      await this.audit('system', 'player.unblock', p.id, { reason: 'end date reached' });
    }
    return p;
  }

  private async ensurePlayer(op: Operator, externalId: string, currency: string, country?: string) {
    const id = `${op.id}:${externalId}`;
    const p = (await this.store.get('players', id)) ?? { id, operatorId: op.id, externalId, currency, country, createdAt: this.now(), lastSeenAt: this.now() };
    p.lastSeenAt = this.now();
    if (country) p.country = country;
    await this.store.put('players', p);
    return p;
  }

  // ------------------------------------------------------------------ casino accounts (email + password)
  /** a new casino account; `test` marks accounts made from the back office */
  /** is this username free on the operator (case doesn't matter)? `self` is the player asking, who may keep their own */
  /** usernames that start with (then contain) what's typed, for tipping: confirmed, open accounts only, never you (cached 30 s) */
  private nameIndex: { at: number; op: string; rows: { id: string; name: string; key: string }[] } | null = null;
  async findPlayers(operatorId: string, externalId: string, raw: string) {
    const q = String(raw ?? '').trim().toLowerCase().replace(/^@/, '').slice(0, 30);
    if (q.length < 2) return [];
    if (!this.nameIndex || this.nameIndex.op !== operatorId || this.now() - this.nameIndex.at > 30_000) {
      const all = (await this.store.list('players', { where: { operatorId } as Partial<Player> })) as Player[];
      this.nameIndex = { at: this.now(), op: operatorId, rows: all.filter((p) => p.name && p.verified && !p.blocked && !p.test).map((p) => ({ id: p.id, name: p.name!, key: (p.nameKey ?? p.name!).toLowerCase() })) };
    }
    const me = `${operatorId}:${externalId}`;
    const rows = this.nameIndex.rows.filter((r) => r.id !== me);
    const starts = rows.filter((r) => r.key.startsWith(q)).sort((a, b) => a.key.length - b.key.length || a.key.localeCompare(b.key));
    const has = rows.filter((r) => !r.key.startsWith(q) && r.key.includes(q)).sort((a, b) => a.key.localeCompare(b.key));
    return [...starts, ...has].slice(0, 6).map((r) => ({ name: r.name }));
  }
  async nameFree(operatorId: string, name: string, self?: string) {
    const key = name.trim().toLowerCase();
    const hits = [...(await this.store.list('players', { where: { operatorId, nameKey: key } as Partial<Player> })), ...(await this.store.list('players', { where: { operatorId, name: name.trim() } as Partial<Player> }))];
    return !hits.some((x) => x.id !== self);
  }
  /** a free username near `want`: itself, or with a number on the end */
  private async freeName(operatorId: string, want: string) {
    const base = want.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 16) || 'player';
    if (base.length >= 3 && (await this.nameFree(operatorId, base))) return base;
    for (let i = 0; i < 50; i++) {
      const n = `${base.slice(0, 15)}${100 + Math.floor(Math.random() * 9900)}`;
      if (await this.nameFree(operatorId, n)) return n;
    }
    return `${base.slice(0, 12)}${randomHex(4)}`;
  }
  /** The username other players see (chat, races, big wins). 3–20 letters, numbers, dots, dashes or underscores, and
   *  nobody else's: two players can't share one, whatever the case. */
  async setPlayerName(operatorId: string, externalId: string, name: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const n = String(name ?? '').trim();
    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(n)) throw new PlatformError('BAD_REQUEST', 'Use 3 to 20 letters, numbers, dots, dashes or underscores');
    if (/^(admin|support|staff|moderator|mod|raw|rawcasino|raw-casino|official|system|house)$/i.test(n.replace(/[_.-]/g, ''))) throw new PlatformError('BAD_REQUEST', 'That name is reserved');
    // the same name again (the site re-saves it on load): nothing to change, nothing to record
    if (p.name === n) return { name: n };
    if (!(await this.nameFree(operatorId, n, p.id))) throw new PlatformError('BAD_REQUEST', 'That username is taken');
    const was = p.name;
    p.name = n;
    p.nameKey = n.toLowerCase();
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.rename', p.id, { from: was, to: n });
    return { name: n };
  }

  async registerPlayer(operatorId: string, input: { email: string; password: string; name?: string; currency?: string; test?: boolean; affiliate?: string }, actor?: string, meta: ReqMeta = {}) {
    const op = await this.operator(operatorId);
    const email = String(input.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new PlatformError('BAD_REQUEST', 'enter a valid email');
    if (!input.test && isDisposableEmail(email)) throw new PlatformError('BAD_REQUEST', 'please use your own email, not a throwaway inbox');
    const pw = String(input.password ?? '');
    await this.newPasswordOk(pw, email);
    const taken = await this.store.list('players', { where: { operatorId, email } as Partial<Player> });
    if (taken.length) throw new PlatformError('BAD_REQUEST', 'an account with that email already exists');
    const externalId = 'u-' + randomHex(5);
    const p = await this.ensurePlayer(op, externalId, input.currency ?? op.currencies[0] ?? 'USDT');
    const { hash, salt, iter } = await hashPassword(input.password);
    // test accounts (made by staff) are confirmed already; sign-ups confirm their email with a 6-digit code
    const code = this.signupCode();
    const name = await this.freeName(operatorId, (input.name ?? '').trim() || email.split('@')[0]!);
    Object.assign(p, { email, passwordHash: hash, salt, pwIter: iter, name, nameKey: name.toLowerCase(), test: !!input.test, verified: !!input.test });
    // signing up accepts the terms as they stand
    p.terms = { version: (await this.settings()).site?.termsVersion ?? 1, at: this.now() };
    // sent by an affiliate: theirs from now on (an unknown or switched-off code is ignored)
    const aff = String(input.affiliate ?? '').trim().toLowerCase();
    if (aff && !p.affiliate && ((await this.settings()).affiliates ?? []).some((a) => a.code === aff && a.active)) p.affiliate = aff;
    if (!input.test) p.verify = { code, expiresAt: this.now() + 15 * 60_000, tries: 0 };
    await this.store.put('players', p);
    await this.audit(actor ?? `player:${p.id}`, input.test ? 'player.createTest' : 'player.register', p.id, { email });
    await this.note(p.id, 'account.registered', { source: input.test ? 'staff' : 'email' });
    // with no email service the code is shown on screen, and only when the site says so (Real Site in a browser)
    const mailed = !input.test && (await this.sendTemplate(email, 'signup-code', { code: spacedCode(code), name: p.name ?? '' }));
    const show = !input.test && !mailed && (await this.settings()).showOtp;
    return { playerId: externalId, name: p.name, verified: !!p.verified, ...(show ? { testCode: code } : {}), ...(input.test ? {} : { playerToken: await this.playerToken(p, meta, 'signup') }) };
  }
  private signupCode() {
    const b = new Uint32Array(1);
    globalThis.crypto.getRandomValues(b);
    return String(b[0]! % 1_000_000).padStart(6, '0');
  }
  /** a fresh sign-up code (the old one stops working) */
  async resendCode(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    if (p.verified) return { verified: true };
    const code = this.signupCode();
    p.verify = { code, expiresAt: this.now() + 15 * 60_000, tries: 0 };
    await this.store.put('players', p);
    const mailed = !!p.email && (await this.sendTemplate(p.email, 'signup-code', { code: spacedCode(code), name: p.name ?? '' }));
    const show = !mailed && (await this.settings()).showOtp;
    return { verified: false, ...(show ? { testCode: code } : {}) };
  }
  /** the signed-in player's account, as they see it */
  async account(operatorId: string, externalId: string) {
    const p = await this.store.get('players', `${operatorId}:${externalId}`);
    if (!p) return { exists: false };
    return { exists: true, email: p.email ?? null, name: p.name ?? p.externalId, verified: p.email ? !!p.verified : true, firstDepositAt: p.firstDepositAt ?? null, tfa: !!p.tfaSecret };
  }
  /** step two of sign-up: a username (unique) and the email code */
  async finishSignup(operatorId: string, externalId: string, username: string, code: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const name = String(username ?? '').trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new PlatformError('BAD_REQUEST', 'username: 3 to 16 letters, numbers or _');
    if (!(await this.nameFree(operatorId, name, p.id))) throw new PlatformError('BAD_REQUEST', 'that username is taken');
    const wasVerified = !!p.verified;
    if (!p.verified) {
      const v = p.verify;
      if (!v || v.expiresAt < this.now()) throw new PlatformError('BAD_REQUEST', 'that code has expired: send a new one');
      if (v.tries >= 5) throw new PlatformError('BAD_REQUEST', 'too many tries: send a new code');
      if (!safeEqual(String(code ?? '').trim(), v.code)) {
        v.tries++;
        await this.store.put('players', p);
        throw new PlatformError('BAD_REQUEST', 'that code isn’t right');
      }
      p.verified = true;
      p.verify = undefined;
    }
    p.name = name;
    p.nameKey = name.toLowerCase();
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.verify', p.id, { name });
    if (!wasVerified) await this.note(p.id, 'account.verified');
    if (p.verified) await this.payHeldRewards(p.id).catch(() => undefined);
    return { name, verified: true };
  }
  /** the welcome offer: free spins on a first deposit of at least `minUsd` */
  static WELCOME = DEFAULT_PROMOS.welcome;
  async welcomeOffer(operatorId?: string, externalId?: string) {
    const w = (await this.promos()).welcome;
    const g = await this.store.get('games', w.gameId);
    // still open to this player until their first deposit
    const p = operatorId && externalId ? await this.store.get('players', `${operatorId}:${externalId}`) : undefined;
    // an Original takes free bets, a slot free spins: the offer says which
    return { ...w, gameName: g?.name ?? w.gameId, kind: g && BOOKLESS_MECHANICS.includes(g.mechanic) ? ('bets' as const) : ('spins' as const), eligible: w.enabled && !p?.firstDepositAt, deposited: !!p?.firstDepositAt, next: p?.firstDepositAt ? await this.nextDepositOffer(p).catch(() => null) : null };
  }
  /** after the first deposit, the welcome offer is gone: what's on offer for this player's next deposit (a running
   *  deposit campaign for that deposit number that they qualify for), or null */
  private async nextDepositOffer(p: Player) {
    const prof = (await this.store.get('profiles', p.id)) ?? undefined;
    const n = (prof?.deposits.count ?? 1) + 1;
    const segs = await this.segments();
    const c = (await this.campaigns()).find((x) => {
      if (x.kind !== 'deposit' || !this.campaignLive(x) || x.depositNo !== n || p.campaigns?.[x.id]) return false;
      const seg = x.segmentId ? segs.find((s) => s.id === x.segmentId) : undefined;
      if (x.segmentId && !seg) return false;
      return !seg || segMatch(seg, segFacts(p, prof, this.now()));
    });
    if (!c) return null;
    const ord = n === 2 ? 'second' : n === 3 ? 'third' : `${n}th`;
    if (c.reward.type === 'spins') {
      const g = await this.store.get('games', c.reward.gameIds[0] ?? '');
      const bets = !!g && BOOKLESS_MECHANICS.includes(g.mechanic);
      return { campaignId: c.id, depositNo: n, ord, minUsd: c.minUsd ?? 0, title: `${c.reward.count} free ${bets ? 'bets' : 'spins'}`, sub: `On ${g?.name ?? 'our games'} with your ${ord} deposit${c.minUsd ? ` of $${c.minUsd}+` : ''}`, gameId: g?.id ?? null };
    }
    const title = c.reward.pct ? `${c.reward.pct}% back` : `$${c.reward.usd ?? 0} cash`;
    return { campaignId: c.id, depositNo: n, ord, minUsd: c.minUsd ?? 0, title, sub: `${c.reward.pct ? `Up to $${c.reward.capUsd ?? 0} on` : 'With'} your ${ord} deposit${c.minUsd ? ` of $${c.minUsd}+` : ''}`, gameId: null };
  }
  /** first deposit made: grant the welcome spins (once per player) */
  private async grantWelcome(op: Operator, p: Player, currency: string, amountUsd: number) {
    const w = (await this.promos()).welcome;
    if (!w.enabled || amountUsd < w.minUsd) return undefined;
    try {
      const grant = await this.grantFreeRounds(op.id, { playerId: p.externalId, campaignId: 'welcome', gameIds: [w.gameId], currency, bet: await this.fromUsd(Math.round(w.betUsd * MICRO), currency), count: w.count, expiresInDays: w.days, externalRef: `welcome:${p.id}` }, 'welcome');
      const g = await this.store.get('games', w.gameId);
      return { grantId: grant.id, count: w.count, gameId: w.gameId, gameName: g?.name ?? w.gameId, betUsd: w.betUsd, kind: g && BOOKLESS_MECHANICS.includes(g.mechanic) ? ('bets' as const) : ('spins' as const) };
    } catch {
      return undefined; // the game is off or limits changed: the deposit still stands
    }
  }
  /** a test deposit: only where the site allows it (no cashier yet). Logged like a deposit; the first one is the FTD */
  async testDeposit(operatorId: string, externalId: string, currency: string, amountUsd: number) {
    if (!(await this.settings()).testDeposits) throw new PlatformError('FORBIDDEN', 'deposits go through the cashier');
    if (!(amountUsd >= 1 && amountUsd <= 10_000)) throw new PlatformError('BAD_REQUEST', 'amount must be between $1 and $10,000');
    const op = await this.operator(operatorId);
    const p = await this.player(`${operatorId}:${externalId}`);
    await this.assertRg(p, 'deposit', amountUsd);
    const amount = await this.fromUsd(Math.round(amountUsd * MICRO), currency);
    return this.creditDeposit(op, p, currency, amount, amountUsd, 'test deposit', 'test');
  }
  /** money has arrived: into the balance, logged as a deposit (the first is the FTD, with the welcome spins) */
  private async creditDeposit(op: Operator, p: Player, currency: string, amount: Micros, amountUsd: number, note: string, method: string) {
    const balanceAfter = await this.internal.adjust(op, p, currency, amount);
    await this.recordTx({ id: randomId('tx_'), operatorId: op.id, playerId: p.id, type: 'deposit', amount, currency, balanceAfter, status: 'ok', createdAt: this.now(), note });
    const fresh = await this.player(p.id);
    const first = !fresh.firstDepositAt;
    if (first) {
      fresh.firstDepositAt = this.now();
      await this.store.put('players', fresh);
    }
    await this.audit(`player:${p.id}`, method.startsWith('test') ? 'wallet.testDeposit' : 'wallet.deposit', p.id, { currency, amount, first, method });
    await this.note(p.id, 'deposit.made', { amountUsd: Math.round(amountUsd * 100) / 100, currency, first, method });
    const welcome = first ? await this.grantWelcome(op, fresh, currency, amountUsd) : undefined;
    if (fresh.email && this.mailer && method !== 'test cash')
      void this.sendTemplate(fresh.email, 'deposit', {
        amount: amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        method: note.replace(/^test /, '').replace(/ on (\w+)$/, (_, n: string) => ` on ${networkName(n)}`).replace(/^card deposit$/, 'Card'),
        when: mailTime(this.now()),
        welcomeLine: welcome ? `It’s your first deposit, so your welcome gift is ready too: **${welcome.count} free ${welcome.kind} on ${welcome.gameName}**.` : '',
      }, { player: fresh }).catch(() => false);
    return { balance: balanceAfter, first, ...(welcome ? { welcome } : {}) };
  }

  // ------------------------------------------------------------------ cash requests (no cashier yet)
  async cashRequestSettings(): Promise<CashRequestSettings> {
    return { ...CASH_REQUEST_DEFAULTS, ...((await this.settings()).cashRequests ?? {}) };
  }
  async saveCashRequestSettings(input: Partial<CashRequestSettings>, actor: string) {
    const cur = await this.cashRequestSettings();
    const amountUsd = Number(input.amountUsd ?? cur.amountUsd);
    const everyHours = Number(input.everyHours ?? cur.everyHours);
    if (!(amountUsd >= 1 && amountUsd <= 10_000)) throw new PlatformError('BAD_REQUEST', 'Amount: $1 to $10,000');
    if (!(everyHours >= 0 && everyHours <= 24 * 90)) throw new PlatformError('BAD_REQUEST', 'How often: 0 to 2,160 hours');
    const next: CashRequestSettings = { on: input.on === undefined ? cur.on : input.on !== false, mode: input.mode === 'auto' ? 'auto' : input.mode === 'manual' ? 'manual' : cur.mode, amountUsd: Math.round(amountUsd * 100) / 100, everyHours: Math.round(everyHours), withdrawalsOff: input.withdrawalsOff === undefined ? cur.withdrawalsOff : input.withdrawalsOff !== false };
    await this.updateSettings({ cashRequests: next }, actor);
    // switched to automatic: anyone still waiting gets theirs now, at the amount they asked for
    if (next.on && next.mode === 'auto') {
      const waiting = (await this.store.list('cashRequests', { where: { status: 'pending' } as Partial<CashRequest>, limit: 1000 })) as CashRequest[];
      for (const r of waiting) await this.giveCash(r.id, r.amountUsd, 'auto').catch(() => undefined);
    }
    return next;
  }
  /** the player's side: whether they can ask, what they'd get, and their last request */
  async myCashRequest(operatorId: string, externalId: string) {
    const cfg = await this.cashRequestSettings();
    const id = `${operatorId}:${externalId}`;
    const last = ((await this.store.list('cashRequests', { where: { playerId: id } as Partial<CashRequest>, desc: true, limit: 1 })) as CashRequest[])[0];
    const nextAt = last && last.status !== 'declined' ? last.createdAt + cfg.everyHours * 3_600_000 : 0;
    return { on: cfg.on, withdrawalsOff: cfg.withdrawalsOff, testDeposits: !!(await this.settings()).testDeposits, mode: cfg.mode, amountUsd: cfg.amountUsd, everyHours: cfg.everyHours, last: last ? { id: last.id, status: last.status, amountUsd: last.amountUsd, givenUsd: last.givenUsd, reason: last.reason, createdAt: last.createdAt } : null, nextAt: last?.status === 'pending' ? 0 : nextAt > this.now() ? nextAt : 0 };
  }
  /** a player asks for cash: straight in (auto), or an alert for staff to give it */
  async requestCash(operatorId: string, externalId: string) {
    const cfg = await this.cashRequestSettings();
    if (!cfg.on) throw new PlatformError('FORBIDDEN', 'Cash requests are closed');
    const id = `${operatorId}:${externalId}`;
    return this.withLock('cashreq:' + id, async () => {
      const p = await this.player(id);
      if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
      this.assertNoBreak(p);
      if (!p.email) throw new PlatformError('BAD_REQUEST', 'Sign up first');
      const mine = await this.myCashRequest(operatorId, externalId);
      if (mine.last?.status === 'pending') throw new PlatformError('BAD_REQUEST', 'You’ve already asked: our team will add it soon');
      if (mine.nextAt) throw new PlatformError('BAD_REQUEST', `You can ask again ${new Date(mine.nextAt).toUTCString().slice(5, 22)} UTC`);
      const now = this.now();
      const req: CashRequest = { id: 'cr_' + this.eventId(now).slice(3), operatorId, playerId: id, amountUsd: cfg.amountUsd, status: 'pending', createdAt: now };
      await this.store.put('cashRequests', req);
      await this.audit(`player:${id}`, 'cash.request', id, { amountUsd: cfg.amountUsd });
      if (cfg.mode === 'auto') return { request: await this.giveCash(req.id, cfg.amountUsd, 'auto') };
      await this.raiseAlert({ id: `cashreq:${req.id}`, rule: 'cash.request', level: 'warning', area: 'Money', title: `${p.name ?? p.externalId} asked for $${cfg.amountUsd.toLocaleString('en-US')}`, detail: `${p.email} wants cash to play with. Give it or turn it down in Money → Cash requests.`, link: '#/cashrequests', playerId: id }).catch(() => undefined);
      return { request: req };
    });
  }
  /** staff (or the auto setting) give the cash: into the balance like a deposit, so the welcome offer and deposit campaigns work */
  async giveCash(reqId: string, amountUsd: number, actor: string) {
    const usd = Math.round(Number(amountUsd) * 100) / 100;
    if (!(usd >= 1 && usd <= 10_000)) throw new PlatformError('BAD_REQUEST', 'Amount: $1 to $10,000');
    return this.withLock('cashgive:' + reqId, async () => {
      const r = await this.store.get('cashRequests', reqId);
      if (!r) throw new PlatformError('NOT_FOUND', 'cash request');
      if (r.status !== 'pending') throw new PlatformError('BAD_REQUEST', r.status === 'given' ? 'Already given' : 'Already turned down');
      const op = await this.operator(r.operatorId);
      const p = await this.player(r.playerId);
      const res = await this.creditDeposit(op, p, p.currency, await this.fromUsd(Math.round(usd * MICRO), p.currency), usd, 'Cash from Raw Casino', 'test cash');
      const done: CashRequest = { ...r, status: 'given', givenUsd: usd, decidedAt: this.now(), by: actor };
      await this.store.put('cashRequests', done);
      await this.audit(actor === 'auto' ? `player:${p.id}` : actor, 'cash.give', p.id, { id: reqId, amountUsd: usd });
      await this.closeAlert(`cashreq:${reqId}`, actor);
      if (p.email && this.mailer) void this.sendTemplate(p.email, 'cash-given', { amount: usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), welcomeLine: res.welcome ? `Your welcome gift is ready too: **${res.welcome.count} free ${res.welcome.kind} on ${res.welcome.gameName}**.` : '' }, { player: p }).catch(() => false);
      return done;
    });
  }
  async declineCash(reqId: string, reason: string, actor: string) {
    const why = String(reason ?? '').trim().slice(0, 200);
    return this.withLock('cashgive:' + reqId, async () => {
      const r = await this.store.get('cashRequests', reqId);
      if (!r) throw new PlatformError('NOT_FOUND', 'cash request');
      if (r.status !== 'pending') throw new PlatformError('BAD_REQUEST', 'Already decided');
      const done: CashRequest = { ...r, status: 'declined', reason: why || undefined, decidedAt: this.now(), by: actor };
      await this.store.put('cashRequests', done);
      await this.audit(actor, 'cash.decline', r.playerId, { id: reqId, reason: why });
      await this.closeAlert(`cashreq:${reqId}`, actor);
      const p = await this.store.get('players', r.playerId);
      if (p?.email && this.mailer) void this.sendTemplate(p.email, 'cash-declined', { reason: why }, { player: p }).catch(() => false);
      return done;
    });
  }
  /** Money → Cash requests: waiting ones first, then the latest decided */
  async cashRequests(q: { status?: string; limit?: number } = {}) {
    const rows = (await this.store.list('cashRequests', { ...(q.status ? { where: { status: q.status } as Partial<CashRequest> } : {}), desc: true, limit: Math.min(500, q.limit ?? 200) })) as CashRequest[];
    const ids = [...new Set(rows.map((r) => r.playerId))];
    const who = new Map<string, { name: string; email: string; deposits: number }>();
    for (const id of ids) {
      const p = await this.store.get('players', id);
      who.set(id, { name: p?.name ?? id.split(':')[1] ?? id, email: p?.email ?? '', deposits: 0 });
    }
    const given = await this.store.list('cashRequests', { where: { status: 'given' } as Partial<CashRequest>, limit: 20_000 }) as CashRequest[];
    return {
      settings: await this.cashRequestSettings(),
      pending: await this.store.count('cashRequests', { where: { status: 'pending' } as Partial<CashRequest> }),
      givenUsd: Math.round(given.reduce((a, r) => a + (r.givenUsd ?? 0), 0) * 100) / 100,
      rows: rows.map((r) => ({ ...r, player: who.get(r.playerId) })),
    };
  }
  /** how many are waiting (the back office checks this often, and plays a sound when it goes up) */
  async cashRequestCount() {
    return { pending: await this.store.count('cashRequests', { where: { status: 'pending' } as Partial<CashRequest> }) };
  }

  // ------------------------------------------------------------------ deposits on their way
  /**
   * Start a deposit. It's pending until the network confirms it enough times (crypto) or the bank approves it
   * (card); only then does the balance move. With no cashier connected (test deposits on), confirmations
   * arrive on a timer so the whole flow can be tried.
   */
  async startDeposit(operatorId: string, externalId: string, currency: string, input: { amountUsd: number; method?: string; coin?: string; network?: string }) {
    if (!(await this.settings()).testDeposits) throw new PlatformError('FORBIDDEN', 'deposits go through the cashier');
    const amountUsd = Math.round(Number(input.amountUsd) * 100) / 100;
    if (!(amountUsd >= 1 && amountUsd <= 10_000)) throw new PlatformError('BAD_REQUEST', 'amount must be between $1 and $10,000');
    const op = await this.operator(operatorId);
    const p = await this.player(`${operatorId}:${externalId}`);
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
    await this.assertRg(p, 'deposit', amountUsd);
    const method = input.method === 'card' ? 'card' : 'crypto';
    const coin = method === 'crypto' ? String(input.coin || 'USDT') : undefined;
    const net = method === 'crypto' ? network(coin!, String(input.network || (coin === 'USDT' ? 'TRX' : coin))) : undefined;
    if (method === 'crypto' && !net) throw new PlatformError('BAD_REQUEST', 'pick a network');
    const needed = method === 'card' ? 1 : net!.conf;
    const now = this.now();
    const pay: Payment = {
      id: 'pay_' + this.eventId(now).slice(3), operatorId: op.id, playerId: p.id, kind: 'deposit', method, coin, network: net?.id,
      amount: await this.fromUsd(Math.round(amountUsd * MICRO), currency), currency, amountUsd, status: 'pending', confirmations: 0, needed,
      createdAt: now, updatedAt: now, test: true, stepMs: testStepMs(method, needed),
      txHash: method === 'crypto' ? randomHex(32) : undefined,
    };
    await this.store.put('payments', pay);
    await this.note(p.id, 'deposit.pending', { paymentId: pay.id, amountUsd, method, ...(coin ? { coin, network: net!.id, needed } : {}) });
    return pay;
  }

  /** move pending deposits on: count confirmations (test deposits on their timer) and credit the ones that are done */
  async settlePayments(playerId?: string) {
    const where: Partial<Payment> = { status: 'pending' };
    if (playerId) where.playerId = playerId;
    const due = ((await this.store.list('payments', { where, desc: false, limit: 500 })) as Payment[]).filter((x) => x.kind !== 'withdrawal');
    let completed = 0;
    for (const d of due) {
      if (!d.test) continue; // real ones move when their provider reports
      const seen = Math.min(d.needed, Math.floor((this.now() - d.createdAt) / (d.stepMs ?? 2_000)));
      if (seen > d.confirmations || seen >= d.needed) if ((await this.confirmPayment(d.id, seen)).status === 'completed') completed++;
    }
    return { pending: due.length - completed, completed };
  }

  /** the network or bank reports progress on a deposit; enough confirmations credits it (once) */
  async confirmPayment(id: string, confirmations: number, txHash?: string) {
    return this.withLock('pay:' + id, async () => {
      const d = await this.store.get('payments', id);
      if (!d || d.kind === 'withdrawal') throw new PlatformError('NOT_FOUND', 'payment');
      if (d.status !== 'pending') return d;
      d.confirmations = Math.max(d.confirmations, Math.min(d.needed, Math.floor(confirmations)));
      if (txHash) d.txHash = txHash;
      d.updatedAt = this.now();
      if (d.confirmations >= d.needed) {
        const op = await this.operator(d.operatorId);
        const p = await this.player(d.playerId);
        const r = await this.creditDeposit(op, p, d.currency, d.amount, d.amountUsd, d.method === 'card' ? 'card deposit' : `${d.coin} on ${d.network}`, d.test ? `test ${d.method}` : d.method);
        Object.assign(d, { status: 'completed', completedAt: this.now(), first: r.first, welcome: r.welcome });
      }
      await this.store.put('payments', d);
      return d;
    });
  }

  /** a player's deposits still on their way, and the ones that landed in the last day (for the wallet) */
  async myPayments(operatorId: string, externalId: string) {
    const playerId = `${operatorId}:${externalId}`;
    await this.settlePayments(playerId);
    const all = (await this.store.list('payments', { where: { playerId } as Partial<Payment>, from: this.now() - 7 * 86_400_000, limit: 60 })) as Payment[];
    const rows = all.filter((x) => x.kind !== 'withdrawal' && x.createdAt > this.now() - 86_400_000).slice(0, 20);
    // withdrawals: the ones still waiting, and the last few decided (no staff names or internal checks)
    const withdrawals = all.filter((x) => x.kind === 'withdrawal').slice(0, 10).map((w) => ({ id: w.id, amountUsd: w.amountUsd, coin: w.coin, network: w.network, address: w.address, status: w.status, createdAt: w.createdAt, completedAt: w.completedAt, txHash: w.txHash, rejectReason: w.rejectReason }));
    const balance = await this.playerBalance(playerId).catch(() => undefined);
    return { payments: rows.map(({ stepMs: _s, ...d }) => d), withdrawals, balance };
  }
  async loginPlayer(operatorId: string, email: string, password: string, code?: string, meta: ReqMeta = {}) {
    this.ipGate(meta);
    const [p] = await this.store.list('players', { where: { operatorId, email: String(email ?? '').trim().toLowerCase() } as Partial<Player> });
    if (!p?.passwordHash || !p.salt) {
      // the same work and the same answer as a wrong password, so bots can't tell which emails have accounts
      await verifyPassword(String(password ?? ''), { passwordHash: 'x', salt: '00', pwIter: PW_ITER }).catch(() => undefined);
      await this.noteAuthFail(meta, String(email ?? ''));
      throw new PlatformError('UNAUTHORIZED', 'wrong email or password');
    }
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED', 'this account is closed: contact support');
    try {
      await this.signIn(p, String(password ?? ''), code, (x) => this.store.put('players', x as Player));
    } catch (e) {
      if (e instanceof PlatformError && e.code === 'UNAUTHORIZED') await this.noteAuthFail(meta, String(email ?? ''));
      throw e;
    }
    // text-message codes on (and no authenticator app): the password was right, now the code texted to them
    await this.smsGate(p, code, 'sign in');
    p.lastSeenAt = this.now();
    // a password found in a public breach: still signs in, but the player is asked to change it
    p.pwBreached = await this.breached(String(password ?? ''));
    await this.store.put('players', p);
    await this.note(p.id, 'account.login', { via: 'password' });
    const playerToken = await this.playerToken(p, meta, 'password');
    const flags = { ...(p.pwBreached ? { pwBreached: true } : {}) };
    // an unconfirmed account picks up sign-up where it left off
    if (!p.verified) return { playerId: p.externalId, name: p.name ?? p.externalId, playerToken, ...flags, ...(await this.resendCode(operatorId, p.externalId)) };
    return { playerId: p.externalId, name: p.name ?? p.externalId, verified: true, playerToken, ...flags };
  }

  /** a sign-in attempt on a player or staff account: lock after repeated failures, the authenticator code when 2FA is on,
   *  and today's password work factor the first time an old hash signs in. Mutates `u`; saves through `save`. */
  private async signIn(u: { passwordHash?: string; salt?: string; pwIter?: number; tfaSecret?: string; loginFails?: number; lockedUntil?: number }, password: string, code: string | undefined, save: (u: object) => Promise<unknown>) {
    const now = this.now();
    if (u.lockedUntil && u.lockedUntil > now) throw new PlatformError('RATE_LIMITED', `Too many tries. Try again in ${Math.ceil((u.lockedUntil - now) / 60_000)} minutes.`);
    const v = await verifyPassword(password, u);
    if (!v.ok) {
      u.loginFails = (u.loginFails ?? 0) + 1;
      if (u.loginFails >= MAX_FAILS) Object.assign(u, { loginFails: 0, lockedUntil: now + LOCK_MS });
      await save(u);
      throw new PlatformError('UNAUTHORIZED', 'wrong email or password');
    }
    if (u.tfaSecret) {
      if (!code) throw new PlatformError('TFA_REQUIRED', 'Enter the code from your authenticator app');
      if (!(await checkCode(u.tfaSecret, code, now))) {
        u.loginFails = (u.loginFails ?? 0) + 1;
        if (u.loginFails >= MAX_FAILS) Object.assign(u, { loginFails: 0, lockedUntil: now + LOCK_MS });
        await save(u);
        throw new PlatformError('TFA_REQUIRED', 'That code didn’t match. Try the newest one.');
      }
    }
    if (v.upgrade) Object.assign(u, await hashPassword(password).then((h) => ({ passwordHash: h.hash, salt: h.salt, pwIter: h.iter })));
    Object.assign(u, { loginFails: 0, lockedUntil: undefined });
  }

  // ------------------------------------------------------------------ player sessions
  /** set by the server: lobby calls for an account must carry its session key (the browser Beta is one person's own) */
  get playerAuth() {
    return !!this.opts.playerAuth;
  }
  private async sessionSecret() {
    if (this.opts.sessionSecret) return this.opts.sessionSecret;
    const set = await this.settings();
    if (set.sessionSecret) return set.sessionSecret;
    const secret = randomHex(32);
    await this.store.put('settings', { ...set, sessionSecret: secret, id: 'global' });
    return secret;
  }
  /**
   * A new signed session key for a player account: who, which sign-out generation, which session, until when (30 days).
   * Each key names a session in the account's list, so one device can be signed out on its own. A browser the account
   * hasn't used before raises a security alert (shown in the lobby; by email once an email service is connected).
   */
  async playerToken(p: Player, meta: ReqMeta = {}, via: PlayerSessionInfo['via'] = 'password', keepSid?: string) {
    const now = this.now();
    const fresh = (await this.store.get('players', p.id)) ?? p;
    const sid = keepSid ?? randomHex(8);
    if (!keepSid) {
      const device = deviceLabel(meta.ua);
      const known = !meta.device || (fresh.devices ?? []).includes(meta.device);
      const hadSessions = (fresh.sessions?.length ?? 0) > 0 || (fresh.devices?.length ?? 0) > 0;
      if (meta.device && !known) {
        fresh.devices = [...(fresh.devices ?? []), meta.device].slice(-20);
        await this.linkDevice(fresh, meta.device);
      }
      if (!known && hadSessions && via !== 'signup') {
        this.secAlert(fresh, 'signin', `New sign-in on ${device}${meta.country ? ` in ${meta.country}` : ''}${meta.ip ? ` (${maskIp(meta.ip)})` : ''}`);
        await this.note(fresh.id, 'account.newDevice', { device, country: meta.country, via });
      }
      const live = (fresh.sessions ?? []).filter((x) => x.lastAt > now - 30 * 86_400_000);
      fresh.sessions = [...live, { id: sid, device, ip: maskIp(meta.ip), country: meta.country, deviceId: meta.device, createdAt: now, lastAt: now, via }].slice(-10);
    }
    // where they are: the edge's country, or a guess from the browser's time zone; kept up to date at each sign-in
    const cc = countryOf(meta);
    if (cc && fresh.country !== cc && (meta.country || !fresh.country)) fresh.country = cc;
    await this.store.put('players', fresh);
    Object.assign(p, { sessions: fresh.sessions, devices: fresh.devices, secAlerts: fresh.secAlerts, tags: fresh.tags, country: fresh.country });
    if (via === 'signup' && meta.device) await this.visitMark(meta.device, 'signupAt', p.id).catch(() => undefined);
    const body = b64u(JSON.stringify({ i: p.id, v: fresh.tokenVer ?? 0, e: now + 30 * 86_400_000, s: sid }));
    return `pt.${body}.${await hmacHex(await this.sessionSecret(), body)}`;
  }
  /** the session a key belongs to (undefined for keys made before sessions were listed) */
  async sessionOf(token: string | undefined) {
    const m = /^pt\.([\w-]+)\./.exec(token ?? '');
    try {
      return m ? (JSON.parse(unb64u(m[1]!)) as { s?: string }).s : undefined;
    } catch {
      return undefined;
    }
  }
  /** the account a session key belongs to, if it is genuine, current and not signed out */
  async playerFromToken(token: string | undefined) {
    const m = /^pt\.([\w-]+)\.([0-9a-f]{64})$/.exec(token ?? '');
    if (!m) return undefined;
    if (!safeEqual(await hmacHex(await this.sessionSecret(), m[1]!), m[2]!)) return undefined;
    let c: { i: string; v: number; e: number };
    try {
      c = JSON.parse(unb64u(m[1]!));
    } catch {
      return undefined;
    }
    if (!(c.e > this.now())) return undefined;
    const p = await this.store.get('players', c.i);
    if (!p || (p.tokenVer ?? 0) !== c.v || p.blocked) return undefined;
    // signed out on this device (or pushed out of the list)
    const sid = (c as { s?: string }).s;
    if (sid) {
      const s = p.sessions?.find((x) => x.id === sid);
      if (!s) return undefined;
      // last used: kept to the nearest 5 minutes so every call isn't a write
      if (s.lastAt < this.now() - 300_000) {
        s.lastAt = this.now();
        await this.store.put('players', p);
      }
    }
    return p;
  }
  /** sign out everywhere: every session key made so far stops working */
  async logoutPlayer(playerId: string) {
    const p = await this.player(playerId);
    p.tokenVer = (p.tokenVer ?? 0) + 1;
    p.sessions = [];
    await this.store.put('players', p);
    return { ok: true };
  }
  /** sign out on this device only */
  async logoutSession(playerId: string, token: string | undefined) {
    const sid = await this.sessionOf(token);
    if (!sid) return this.logoutPlayer(playerId);
    const p = await this.player(playerId);
    p.sessions = (p.sessions ?? []).filter((x) => x.id !== sid);
    await this.store.put('players', p);
    return { ok: true };
  }

  // ------------------------------------------------------------------ account security (players)
  private async breached(pw: string) {
    return this.opts.breachCheck ? isBreachedPassword(pw, this.fetchImpl) : false;
  }
  /** a new password: long enough, not a common one, not seen in a public breach */
  private async newPasswordOk(pw: string, email = '') {
    checkPasswordRules(pw, email);
    if (await this.breached(pw)) throw new PlatformError('BAD_REQUEST', 'that password has appeared in a data breach on another site: please pick a new one');
  }
  private secAlert(p: Player, kind: SecurityAlert['kind'], text: string) {
    p.secAlerts = [...(p.secAlerts ?? []), { id: randomHex(6), at: this.now(), kind, text }].slice(-20);
  }
  /** several accounts on one browser is how bonus farms look: tag them all for staff, and keep them out of rain */
  private async linkDevice(p: Player, deviceId: string) {
    const id = `${p.operatorId}:${deviceId.slice(0, 64)}`;
    const now = this.now();
    const d: DeviceSeen = (await this.store.get('devices', id)) ?? { id, players: [], firstAt: now, lastAt: now };
    if (!d.players.includes(p.id)) d.players = [...d.players, p.id].slice(-50);
    d.lastAt = now;
    await this.store.put('devices', d);
    if (d.players.length < 2) return;
    for (const pid of d.players) {
      const other = pid === p.id ? p : await this.store.get('players', pid);
      // already flagged, or staff checked it and said it's fine
      if (!other || other.tags?.includes('shared-device') || other.tags?.includes('device-ok')) continue;
      other.tags = [...(other.tags ?? []), 'shared-device'];
      if (pid !== p.id) await this.store.put('players', other);
      await this.note(pid, 'account.sharedDevice', { accounts: d.players.length });
    }
  }
  /**
   * Step-up check before a sensitive change (password, passkeys, signing other devices out, and withdrawals once the
   * cashier is in): the password again, plus the 2-step code when it's on. Wrong answers count towards the lock.
   */
  private async reauthPlayer(p: Player, a: { password?: string; code?: string }) {
    if (!a.password) throw new PlatformError('REAUTH_REQUIRED', 'Confirm it’s you: enter your password');
    try {
      await this.signIn(p, String(a.password), a.code ? String(a.code) : undefined, (x) => this.store.put('players', x as Player));
      await this.smsGate(p, a.code ? String(a.code) : undefined, 'confirm this change');
    } catch (e) {
      // not "signed out": the page keeps its session, the change just doesn't happen
      if (e instanceof PlatformError && e.code === 'UNAUTHORIZED') throw new PlatformError('REAUTH_REQUIRED', 'that password isn’t right');
      throw e;
    }
    await this.store.put('players', p);
  }
  /** the Security page: where the account is signed in, its passkeys, 2-step, and alerts not seen yet */
  async securityInfo(playerId: string, token?: string) {
    const p = await this.player(playerId);
    const sid = await this.sessionOf(token);
    const keys = ((await this.store.list('creds', { where: { owner: 'player', ownerId: p.id } as Partial<Credential> })) as Credential[]).map((c) => ({ id: c.id, name: c.name, createdAt: c.createdAt, lastUsedAt: c.lastUsedAt }));
    return {
      sessions: (p.sessions ?? []).map((s) => ({ id: s.id, device: s.device, ip: s.ip, country: s.country, createdAt: s.createdAt, lastAt: s.lastAt, via: s.via, current: s.id === sid })).sort((a, b) => Number(b.current) - Number(a.current) || b.lastAt - a.lastAt),
      passkeys: keys,
      tfa: !!p.tfaSecret,
      alerts: p.secAlerts ?? [],
      pwBreached: !!p.pwBreached,
      passwordChangedAt: p.passwordChangedAt ?? null,
    };
  }
  async securityAlertsSeen(playerId: string) {
    const p = await this.player(playerId);
    p.secAlerts = [];
    await this.store.put('players', p);
    return { ok: true };
  }
  /** sign one device out (not this one: that's Log out) */
  async revokeSession(playerId: string, sessionId: string) {
    const p = await this.player(playerId);
    p.sessions = (p.sessions ?? []).filter((x) => x.id !== sessionId);
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.signOutDevice', p.id);
    return { ok: true };
  }
  /** sign every other device out (every old key stops working); this device gets a fresh key */
  async signOutOthers(playerId: string, token: string | undefined, a: { password?: string; code?: string }, meta: ReqMeta = {}) {
    const p = await this.player(playerId);
    await this.reauthPlayer(p, a);
    const sid = await this.sessionOf(token);
    p.tokenVer = (p.tokenVer ?? 0) + 1;
    p.sessions = (p.sessions ?? []).filter((x) => x.id === sid);
    this.secAlert(p, 'signout', 'Signed out on every other device');
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.signOutOthers', p.id);
    await this.note(p.id, 'account.security', { change: 'signOutOthers' });
    return { playerToken: await this.playerToken(p, meta, 'password', sid) };
  }
  /** change the password: the current one (and 2-step code) first; every other device is signed out */
  async changePassword(playerId: string, token: string | undefined, a: { password?: string; code?: string; next?: string }, meta: ReqMeta = {}) {
    const p = await this.player(playerId);
    await this.reauthPlayer(p, a);
    const next = String(a.next ?? '');
    if (next === a.password) throw new PlatformError('BAD_REQUEST', 'pick a password you haven’t used here');
    await this.newPasswordOk(next, p.email ?? '');
    const { hash, salt, iter } = await hashPassword(next);
    const sid = await this.sessionOf(token);
    Object.assign(p, { passwordHash: hash, salt, pwIter: iter, pwBreached: false, passwordChangedAt: this.now(), tokenVer: (p.tokenVer ?? 0) + 1 });
    p.sessions = (p.sessions ?? []).filter((x) => x.id === sid);
    this.secAlert(p, 'password', 'Your password was changed, and every other device was signed out');
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.passwordChange', p.id);
    await this.note(p.id, 'account.security', { change: 'password' });
    return { playerToken: await this.playerToken(p, meta, 'password', sid) };
  }

  // ------------------------------------------------------------------ passkeys (players and staff)
  /**
   * Passkeys (WebAuthn): sign-in with Face ID, a fingerprint or the device PIN. The private key never leaves the device
   * and only works on our own domain, so there's no password to steal, reuse or phish.
   */
  private rp(meta: ReqMeta) {
    const origin = meta.origin ?? '';
    let host = '';
    try {
      host = origin ? new URL(origin).hostname : '';
    } catch {
      /* not a URL */
    }
    const allowed = this.opts.webauthn?.origins ?? [];
    if (allowed.length && !allowed.includes(origin)) throw new PlatformError('FORBIDDEN', 'passkeys can’t be used from this page');
    const rpId = this.opts.webauthn?.rpId || host;
    const origins = allowed.length ? allowed : origin ? [origin] : [];
    if (!rpId || !origins.length) throw new PlatformError('BAD_REQUEST', 'passkeys need the site’s address');
    return { rpId, origins };
  }
  /** a challenge that needs no storage: random, who it's for, when it ends, signed with the session secret */
  private async pkChallenge(who: string) {
    const body = `${randomHex(16)}.${this.now() + 300_000}.${who}`;
    return new TextEncoder().encode(`${body}.${(await hmacHex(await this.sessionSecret(), 'pk:' + body)).slice(0, 32)}`);
  }
  private usedChallenges = new Map<string, number>();
  private async pkCheck(challengeB64: string, who: string) {
    let s = '';
    try {
      s = unb64u(challengeB64);
    } catch {
      return false;
    }
    const parts = s.split('.');
    if (parts.length !== 4) return false;
    const [nonce, exp, owner, sig] = parts as [string, string, string, string];
    const body = `${nonce}.${exp}.${owner}`;
    if (!safeEqual((await hmacHex(await this.sessionSecret(), 'pk:' + body)).slice(0, 32), sig)) return false;
    if (Number(exp) < this.now() || owner !== who) return false;
    // each challenge works once
    if (this.usedChallenges.has(nonce)) return false;
    for (const [k, t] of this.usedChallenges) if (t < this.now()) this.usedChallenges.delete(k);
    this.usedChallenges.set(nonce, Number(exp));
    return true;
  }
  private async credsOf(owner: Credential['owner'], ownerId: string) {
    return (await this.store.list('creds', { where: { owner, ownerId } as Partial<Credential> })) as Credential[];
  }
  private async pkRegisterOptions(owner: Credential['owner'], ownerId: string, userName: string, displayName: string, meta: ReqMeta) {
    const { rpId } = this.rp(meta);
    const { generateRegistrationOptions } = await import('@simplewebauthn/server');
    const have = await this.credsOf(owner, ownerId);
    return generateRegistrationOptions({
      rpName: 'Raw Casino', rpID: rpId, userName, userDisplayName: displayName, userID: new TextEncoder().encode(`${owner}:${ownerId}`),
      challenge: await this.pkChallenge(`${owner}:${ownerId}`), attestationType: 'none', timeout: 300_000,
      excludeCredentials: have.map((c) => ({ id: c.id, transports: c.transports as never })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
  }
  private async pkRegister(owner: Credential['owner'], ownerId: string, response: unknown, name: string, meta: ReqMeta) {
    const { rpId, origins } = this.rp(meta);
    const { verifyRegistrationResponse } = await import('@simplewebauthn/server');
    const v = await verifyRegistrationResponse({ response: response as never, expectedChallenge: (c) => this.pkCheck(c, `${owner}:${ownerId}`), expectedOrigin: origins, expectedRPID: rpId, requireUserVerification: true }).catch((e) => {
      throw new PlatformError('BAD_REQUEST', `that passkey couldn’t be added (${e instanceof Error ? e.message : 'error'})`);
    });
    if (!v.verified) throw new PlatformError('BAD_REQUEST', 'that passkey couldn’t be added');
    const c = v.registrationInfo.credential;
    if (await this.store.get('creds', c.id)) throw new PlatformError('BAD_REQUEST', 'that passkey is already added');
    const cred: Credential = {
      id: c.id, owner, ownerId, publicKey: bytesB64(c.publicKey), counter: c.counter, transports: c.transports as string[] | undefined,
      name: String(name || '').trim().slice(0, 40) || `Passkey on ${deviceLabel(meta.ua)}`, createdAt: this.now(),
    };
    await this.store.put('creds', cred);
    return cred;
  }
  private async pkLoginOptions(meta: ReqMeta) {
    const { rpId } = this.rp(meta);
    const { generateAuthenticationOptions } = await import('@simplewebauthn/server');
    return generateAuthenticationOptions({ rpID: rpId, userVerification: 'required', challenge: await this.pkChallenge(''), timeout: 300_000 });
  }
  /** check a passkey sign-in; returns the credential (counter moved on) */
  private async pkAuthenticate(owner: Credential['owner'], response: { id?: string } | undefined, meta: ReqMeta) {
    const cred = await this.store.get('creds', String(response?.id ?? ''));
    if (!cred || cred.owner !== owner) throw new PlatformError('UNAUTHORIZED', 'that passkey isn’t linked to an account here');
    const { rpId, origins } = this.rp(meta);
    const { verifyAuthenticationResponse } = await import('@simplewebauthn/server');
    const v = await verifyAuthenticationResponse({
      response: response as never, expectedChallenge: (c) => this.pkCheck(c, ''), expectedOrigin: origins, expectedRPID: rpId, requireUserVerification: true,
      credential: { id: cred.id, publicKey: b64Bytes(cred.publicKey), counter: cred.counter, transports: cred.transports as never },
    }).catch(() => ({ verified: false, authenticationInfo: undefined }));
    if (!v.verified || !v.authenticationInfo) throw new PlatformError('UNAUTHORIZED', 'that passkey sign-in didn’t check out: try again');
    Object.assign(cred, { counter: v.authenticationInfo.newCounter, lastUsedAt: this.now() });
    await this.store.put('creds', cred);
    return cred;
  }

  /** players: add a passkey (a step-up first: password and 2-step code) */
  async passkeyOptions(playerId: string, a: { password?: string; code?: string }, meta: ReqMeta = {}) {
    const p = await this.player(playerId);
    await this.reauthPlayer(p, a);
    return this.pkRegisterOptions('player', p.id, p.email ?? p.externalId, p.name ?? p.externalId, meta);
  }
  async passkeyAdd(playerId: string, response: unknown, name: string, meta: ReqMeta = {}) {
    const p = await this.player(playerId);
    const cred = await this.pkRegister('player', p.id, response, name, meta);
    this.secAlert(p, 'passkey', `A passkey was added: ${cred.name}`);
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.passkeyAdd', p.id, { name: cred.name });
    await this.note(p.id, 'account.security', { change: 'passkeyAdd' });
    return { ok: true, id: cred.id, name: cred.name };
  }
  async passkeyRemove(playerId: string, credId: string, a: { password?: string; code?: string }) {
    const p = await this.player(playerId);
    await this.reauthPlayer(p, a);
    const c = await this.store.get('creds', credId);
    if (!c || c.owner !== 'player' || c.ownerId !== p.id) throw new PlatformError('NOT_FOUND', 'passkey');
    await this.store.del('creds', credId);
    this.secAlert(p, 'passkey', `A passkey was removed: ${c.name}`);
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.passkeyRemove', p.id, { name: c.name });
    return { ok: true };
  }
  async passkeyLoginOptions(meta: ReqMeta = {}) {
    return this.pkLoginOptions(meta);
  }
  /** sign in with a passkey: no password, and it counts as two factors (the device, and the face, finger or PIN) */
  async passkeyLogin(operatorId: string, response: { id?: string } | undefined, meta: ReqMeta = {}) {
    const cred = await this.pkAuthenticate('player', response, meta);
    const p = await this.player(cred.ownerId);
    if (p.operatorId !== operatorId) throw new PlatformError('UNAUTHORIZED', 'that passkey isn’t linked to an account here');
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED', 'this account is closed: contact support');
    p.lastSeenAt = this.now();
    Object.assign(p, { loginFails: 0, lockedUntil: undefined });
    await this.store.put('players', p);
    await this.note(p.id, 'account.login', { via: 'passkey' });
    const playerToken = await this.playerToken(p, meta, 'passkey');
    return { playerId: p.externalId, name: p.name ?? p.externalId, verified: p.email ? !!p.verified : true, playerToken };
  }

  /** staff: passkeys for the back office */
  async adminPasskeyOptions(adminId: string, meta: ReqMeta = {}) {
    const u = await this.store.get('admins', adminId);
    if (!u) throw new PlatformError('NOT_FOUND', 'admin');
    return this.pkRegisterOptions('admin', u.id, u.email, u.name, meta);
  }
  async adminPasskeyAdd(adminId: string, response: unknown, name: string, meta: ReqMeta = {}) {
    const u = await this.store.get('admins', adminId);
    if (!u) throw new PlatformError('NOT_FOUND', 'admin');
    const cred = await this.pkRegister('admin', u.id, response, name, meta);
    await this.audit(u.email, 'admin.passkeyAdd', u.email, { name: cred.name });
    await this.unlimitAdmin(u.id);
    return { ok: true, id: cred.id, name: cred.name };
  }
  async adminPasskeys(adminId: string) {
    return (await this.credsOf('admin', adminId)).map((c) => ({ id: c.id, name: c.name, createdAt: c.createdAt, lastUsedAt: c.lastUsedAt }));
  }
  async adminPasskeyRemove(adminId: string, credId: string) {
    const u = await this.store.get('admins', adminId);
    const c = await this.store.get('creds', credId);
    if (!u || !c || c.owner !== 'admin' || c.ownerId !== adminId) throw new PlatformError('NOT_FOUND', 'passkey');
    if (this.opts.requireStaffMfa && !u.tfaSecret && (await this.credsOf('admin', adminId)).length <= 1) throw new PlatformError('BAD_REQUEST', 'staff need a second factor: turn on 2-step before removing your last passkey');
    await this.store.del('creds', credId);
    await this.audit(u.email, 'admin.passkeyRemove', u.email, { name: c.name });
    return { ok: true };
  }
  async adminPasskeyLoginOptions(meta: ReqMeta = {}) {
    return this.pkLoginOptions(meta);
  }
  async adminPasskeyLogin(response: { id?: string } | undefined, meta: ReqMeta = {}) {
    const cred = await this.pkAuthenticate('admin', response, meta);
    const u = await this.store.get('admins', cred.ownerId);
    if (!u || u.disabled) throw new PlatformError('UNAUTHORIZED', 'that passkey isn’t linked to an account here');
    return this.startAdminSession(u, meta, false, 'passkey');
  }
  /** a staff member finished setting up a second factor: their limited sessions open up */
  private async unlimitAdmin(adminId: string) {
    for (const s of (await this.store.list('adminSessions', {})) as AdminSession[]) if (s.userId === adminId && s.limited) await this.store.put('adminSessions', { ...s, limited: false });
  }
  private async startAdminSession(u: AdminUser, meta: ReqMeta, limited: boolean, via: string) {
    const token = 'adm_' + randomHex(24);
    const now = this.now();
    const device = deviceLabel(meta.ua);
    await this.store.put('adminSessions', { id: token, userId: u.id, expiresAt: now + 12 * 3600_000, lastAt: now, limited, ip: maskIp(meta.ip), createdAt: now, device });
    u.lastLoginAt = now;
    // a sign-in from a network and browser this staff member hasn't used before: flagged in Security
    const seenKey = `${maskIp(meta.ip)}|${device}`;
    const seen = (u as AdminUser & { seenSignIns?: string[] }).seenSignIns ?? [];
    if (!seen.includes(seenKey)) {
      if (seen.length) {
        await this.audit(u.email, 'admin.newSignIn', u.email, { ip: maskIp(meta.ip), device });
        await this.raiseAlert({ id: `staffnew:${u.id}:${now}`, rule: 'staffnew', level: 'warning', area: 'Security', title: `${u.email} signed in from a new browser or network`, detail: `${device}, ${maskIp(meta.ip)}. If that wasn’t them, sign them out and change their password.`, link: '#/security' }).catch(() => undefined);
      }
      (u as AdminUser & { seenSignIns?: string[] }).seenSignIns = [...seen, seenKey].slice(-12);
    }
    Object.assign(u, { loginFails: 0, lockedUntil: undefined });
    await this.store.put('admins', u);
    await this.audit(u.email, 'admin.login', u.email, { via, ip: maskIp(meta.ip), device: deviceLabel(meta.ua) });
    return { token, user: safeUser(u), ...(limited ? { mustSetupMfa: true } : {}) };
  }

  // ------------------------------------------------------------------ two-factor sign-in (players and staff)
  /** start turning 2FA on: a new secret to scan; it only counts once a code from the app is confirmed */
  private tfaBeginFor(u: { tfaPending?: string }, account: string) {
    u.tfaPending = newSecret();
    return { secret: u.tfaPending, otpauth: otpauth(u.tfaPending, account, 'Raw Casino') };
  }
  private async tfaConfirmFor(u: { tfaPending?: string; tfaSecret?: string }, code: string) {
    if (!u.tfaPending) throw new PlatformError('BAD_REQUEST', 'Start two-factor setup first');
    if (!(await checkCode(u.tfaPending, code, this.now()))) throw new PlatformError('BAD_REQUEST', 'That code didn’t match. Try the newest one.');
    u.tfaSecret = u.tfaPending;
    u.tfaPending = undefined;
  }
  private async tfaOffFor(u: { tfaSecret?: string; tfaPending?: string }, code: string) {
    if (!u.tfaSecret) return;
    if (!(await checkCode(u.tfaSecret, code, this.now()))) throw new PlatformError('BAD_REQUEST', 'That code didn’t match. Try the newest one.');
    u.tfaSecret = undefined;
    u.tfaPending = undefined;
  }
  async playerTfa(playerId: string, action: 'begin' | 'confirm' | 'off', code = '', password?: string) {
    const p = await this.player(playerId);
    // turning 2-step off is a step-up: the password as well as a code (when the page sends it; older pages send the code only)
    if (action === 'off' && password !== undefined) await this.reauthPlayer(p, { password, code });
    let out: object = {};
    if (action === 'begin') out = this.tfaBeginFor(p, p.email ?? p.externalId);
    else if (action === 'confirm') await this.tfaConfirmFor(p, code);
    else await this.tfaOffFor(p, code);
    await this.store.put('players', p);
    if (action !== 'begin') {
      await this.audit(`player:${p.id}`, action === 'off' ? 'player.tfaOff' : 'player.tfaOn', p.id);
      this.secAlert(p, 'tfa', action === 'off' ? '2-step sign-in was turned off' : '2-step sign-in was turned on');
      await this.store.put('players', p);
      await this.note(p.id, 'account.security', { change: action === 'off' ? 'tfaOff' : 'tfaOn' });
    }
    return { ...out, on: !!p.tfaSecret };
  }
  async adminTfa(adminId: string, action: 'begin' | 'confirm' | 'off', code = '') {
    const u = await this.store.get('admins', adminId);
    if (!u) throw new PlatformError('NOT_FOUND', 'admin');
    let out: object = {};
    if (action === 'begin') out = this.tfaBeginFor(u, u.email);
    else if (action === 'confirm') await this.tfaConfirmFor(u, code);
    else {
      if (this.opts.requireStaffMfa && (await this.credsOf('admin', u.id)).length === 0) throw new PlatformError('BAD_REQUEST', 'staff need a second factor: add a passkey before turning 2-step off');
      await this.tfaOffFor(u, code);
    }
    await this.store.put('admins', u);
    if (action === 'confirm') await this.unlimitAdmin(u.id);
    if (action !== 'begin') await this.audit(u.email, action === 'off' ? 'admin.tfaOff' : 'admin.tfaOn', u.email);
    return { ...out, on: !!u.tfaSecret };
  }
  /** first run of an empty back office: the owner account, only while there are no admins at all */
  async setupOwner(input: { email: string; name: string; password: string }) {
    if ((await this.store.count('admins')) > 0) throw new PlatformError('FORBIDDEN', 'the back office is already set up');
    if (String(input.password ?? '').length < 8) throw new PlatformError('BAD_REQUEST', 'password must be at least 8 characters');
    await this.createAdmin({ email: input.email, name: input.name || 'Owner', role: 'owner', password: input.password }, 'setup');
    return this.login(input.email, input.password);
  }

  async setPlayerBlocked(id: string, blocked: boolean, actor: string, reason = '', kind: 'suspended' | 'closed' | 'excluded' = 'suspended', untilTs?: number) {
    const p = await this.player(id);
    if (blocked && !reason.trim()) throw new PlatformError('BAD_REQUEST', 'give a reason: it goes in the audit log');
    p.blocked = blocked;
    p.blockedReason = blocked ? reason.trim().slice(0, 200) || undefined : undefined;
    p.blockKind = blocked ? kind : undefined;
    p.blockedUntil = blocked && kind !== 'closed' && untilTs && untilTs > this.now() ? untilTs : undefined;
    // a blocked account is signed out everywhere straight away
    if (blocked) p.tokenVer = (p.tokenVer ?? 0) + 1;
    await this.store.put('players', p);
    await this.audit(actor, blocked ? 'player.block' : 'player.unblock', id, reason ? { reason, ...(blocked ? { kind, until: p.blockedUntil } : {}) } : undefined);
    return p;
  }

  /**
   * Risk & safety: what needs a look today, in one place. Shared devices (several accounts on one browser),
   * big wins to review, players waiting on KYC, and accounts suspended, self-excluded or closed.
   */
  async riskOverview(q: { bigWinUsd?: number; days?: number } = {}) {
    const now = this.now();
    const days = Math.max(1, Math.min(30, q.days ?? 7));
    const fx = (await this.settings()).fxToUsd;
    const players = (await this.store.list('players', { limit: 200_000 })) as Player[];
    const byId = new Map(players.map((p) => [p.id, p]));
    const who = (id: string) => {
      const p = byId.get(id);
      return { id, name: p?.name ?? p?.externalId ?? id.split(':')[1] ?? id, email: p?.email ?? null, lastSeenAt: p?.lastSeenAt ?? null, blocked: !!p?.blocked };
    };
    // several accounts on one browser
    const devs = ((await this.store.list('devices', { limit: 20_000 })) as DeviceSeen[]).filter((d) => d.players.length > 1);
    const shared = devs
      .map((d) => ({ device: d.id.slice(0, 10), lastAt: d.lastAt ?? null, players: d.players.slice(0, 8).map(who), count: d.players.length }))
      .sort((a, b) => b.count - a.count || (b.lastAt ?? 0) - (a.lastAt ?? 0))
      .slice(0, 50);
    // big wins in the last `days`
    const minUsd = q.bigWinUsd ?? 500;
    const rounds = (await this.store.list('rounds', { from: now - days * 86_400_000, desc: true, limit: 500_000 })) as Round[];
    const bigWins = rounds
      .filter((r) => r.playMode !== 'fun' && ((r.win - r.stake) * (fx[r.currency] ?? 1)) / 1e6 >= minUsd)
      .slice(0, 100)
      .map((r) => ({ id: r.id, at: r.createdAt, gameId: r.gameId, player: who(r.playerId), stakeUsd: (r.stake * (fx[r.currency] ?? 1)) / 1e6, winUsd: (r.win * (fx[r.currency] ?? 1)) / 1e6, x: r.payoutX }));
    const kyc = players.filter((p) => p.kyc === 'required').map((p) => who(p.id));
    const status = players
      .filter((p) => p.blocked)
      .map((p) => ({ ...who(p.id), kind: p.blockKind ?? 'suspended', reason: p.blockedReason ?? '', until: p.blockedUntil ?? null }))
      .sort((a, b) => (a.until ?? Infinity) - (b.until ?? Infinity));
    const locked = players.filter((p) => p.lockedUntil && p.lockedUntil > now).map((p) => ({ ...who(p.id), until: p.lockedUntil! }));
    return { days, bigWinUsd: minUsd, shared, bigWins, kyc, status, locked };
  }

  /** email out (set by the server: Resend); without it, codes show on screen only where settings allow (test sites) */
  private mailer: Mailer | null = null;
  /** SMS codes (Twilio Verify on the server, when its keys are set): send a code to a number, and check one */
  private sms: SmsVerifier | null = null;
  setSms(s: SmsVerifier | null) {
    this.sms = s;
  }
  /** the back office: is a text-message provider connected? */
  smsStatus() {
    return { connected: !!this.sms, test: !this.sms && !!this.opts.testTools };
  }
  /** can codes be texted? A provider, or a local test server (TEST_TOOLS) that shows its codes on screen */
  async smsReady() {
    // never on a live server without a provider: a code on screen would confirm nothing
    return !!this.sms || !!this.opts.testTools;
  }
  /** text a code to `to` for player `p` (mutates p; the caller saves): at most 5 an hour and one every 30 seconds */
  private async smsSend(p: Player, to: string): Promise<{ testCode?: string }> {
    const now = this.now();
    const sent = (p.smsSent ?? []).filter((t) => now - t < 3_600_000);
    if (sent.length && now - sent[sent.length - 1]! < 30_000) throw new PlatformError('RATE_LIMITED', 'We just sent a code. Wait 30 seconds before asking for another.');
    if (sent.length >= 5) throw new PlatformError('RATE_LIMITED', 'That’s 5 codes this hour. Try again later.');
    p.smsSent = [...sent, now];
    if (this.sms) {
      const r = await this.sms.send(to);
      if (!r.ok) throw new PlatformError('BAD_REQUEST', `We couldn’t text ${maskPhone(to)}${r.error ? ` (${r.error})` : ''}. Check the number and try again.`);
      return {};
    }
    if (!(await this.smsReady())) throw new PlatformError('BAD_REQUEST', 'Text messages aren’t set up yet.');
    // no provider: a test server makes the code itself and shows it
    const code = this.signupCode();
    p.smsLocal = { to, hash: await sha256Hex(`${p.id}:${to}:${code}`), until: now + 10 * 60_000, tries: 0 };
    return { testCode: code };
  }
  /** is `code` the one texted to `to`? (mutates p on a local code's tries) */
  private async smsCheck(p: Player, to: string, code: string) {
    const c = String(code ?? '').replace(/\s/g, '');
    if (!/^\d{4,8}$/.test(c)) return false;
    if (this.sms) return this.sms.check(to, c);
    const l = p.smsLocal;
    if (!l || l.to !== to || l.until < this.now() || l.tries >= 5) return false;
    l.tries++;
    if (!safeEqual(l.hash, await sha256Hex(`${p.id}:${to}:${c}`))) return false;
    p.smsLocal = undefined;
    return true;
  }
  private mailFrom = '';
  setMailer(fn: Mailer, info: { from?: string } = {}) {
    this.mailer = fn;
    this.mailFrom = info.from ?? '';
  }
  /** one email out. False when there's no email service or the provider turned it down (staff get an alert with its reason) */
  private async sendMail(to: string, subject: string, text: string, extra?: MailExtra) {
    if (!this.mailer) return false;
    let r: void | MailResult;
    try {
      r = await this.mailer(to, subject, text, extra);
    } catch (e) {
      r = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
    if (r && !r.ok) {
      await this.mailFailed(r.error ?? 'no reason given', extra?.tag).catch(() => undefined);
      return false;
    }
    return true;
  }
  private async mailFailed(error: string, tag?: string) {
    const hour = new Date(this.now()).toISOString().slice(0, 13);
    await this.raiseAlert({ id: `mail-fail:${hour}`, rule: 'mail.failed', level: 'critical', area: 'System', title: 'Player emails aren’t sending', detail: `The email provider turned down ${tag ? `“${emailDef(tag)?.name ?? tag}”` : 'an email'}: ${error.slice(0, 300)}`, link: '#/emails' });
  }
  /**
   * A player email from Marketing → Emails: staff wording, the house layout, sent once. Emails a player can turn off
   * (rewards, tournaments, boosts, tips) skip test accounts, closed or excluded accounts, unconfirmed emails and anyone
   * who turned that kind off, and carry a one-click link to turn them off. Sends are kept in the player's timeline.
   */
  async sendTemplate(to: string | undefined, id: string, vars: Record<string, string>, o: { player?: Player; step?: string } = {}) {
    const def = emailDef(id);
    if (!def || !to || !this.mailer) return false;
    const ov = (await this.settings()).emails?.[id];
    if (!def.locked && ov?.on === false) return false;
    const p = o.player;
    const optional = !ALWAYS_SENT.includes(def.cat);
    if (p && optional && (p.blocked || p.test || !p.verified || (p.mailPrefs as Record<string, boolean | undefined> | undefined)?.[def.cat] === false)) return false;
    const site = (this.opts.publicUrl ?? '').replace(/\/$/, '');
    const unsubUrl = p && optional && site ? `${site}/api/email/unsub?t=${await this.unsubToken(p.id, def.cat)}` : undefined;
    // a player's email is tracked: its id goes on the button's link and the open pixel (Marketing → Emails → Results)
    const mailId = p && site ? randomId('m_') : undefined;
    const r = renderEmail(def, { name: p?.name ?? 'there', ...vars }, { site, unsubUrl, mailId }, ov);
    const ok = await this.sendMail(to, r.subject, r.text, { html: r.html, tag: id, headers: unsubUrl ? { 'List-Unsubscribe': `<${unsubUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined });
    if (ok && p) {
      const at = this.now();
      if (mailId) await this.store.put('mails', { id: mailId, at, playerId: p.id, operatorId: p.operatorId, template: id, ...(o.step ? { step: o.step } : {}), opens: 0, clicks: 0 }).catch(() => undefined);
      await this.record({ id: this.eventId(at), operatorId: p.operatorId, playerId: p.id, type: 'email.sent', at, data: { template: id, ...(mailId ? { mailId } : {}), ...(o.step ? { step: o.step } : {}) } }).catch(() => undefined);
    }
    return ok;
  }
  /** an email for something that just happened to a player (every bell notification has its email) */
  private async mailOnEvent(e: PlayerEvent) {
    const d = (e.data ?? {}) as Record<string, unknown>;
    const p = await this.store.get('players', e.playerId);
    if (!p?.email) return;
    const usd = (n: unknown) => Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    switch (e.type) {
      case 'account.verified':
        return void (await this.sendWelcome(p));
      case 'account.newDevice':
        return void (await this.sendTemplate(p.email, 'new-device', { device: String(d.device ?? 'A new device'), where: countryName(String(d.country ?? '')), when: mailTime(e.at) }, { player: p }));
      case 'account.security': {
        const what = SECURITY_WORDS[String(d.change ?? '')];
        if (what) await this.sendTemplate(p.email, 'security-change', { what, when: mailTime(e.at) }, { player: p });
        return;
      }
      case 'account.kyc':
        if (d.status === 'required') await this.sendTemplate(p.email, 'kyc-required', {}, { player: p });
        else if (d.status === 'verified') await this.sendTemplate(p.email, 'kyc-verified', {}, { player: p });
        return;
      case 'withdraw.requested':
        return void (await this.sendTemplate(p.email, 'withdrawal-requested', { amount: usd(d.amountUsd), coin: String(d.coin ?? ''), network: networkName(String(d.network ?? '')), address: shortAddress(String(d.address ?? '')) }, { player: p }));
      case 'withdraw.sent':
        return void (await this.sendTemplate(p.email, 'withdrawal-sent', { amount: usd(d.amountUsd), coin: String(d.coin ?? ''), network: networkName(String(d.network ?? '')) }, { player: p }));
      case 'withdraw.rejected':
        return void (await this.sendTemplate(p.email, 'withdrawal-rejected', { amount: usd(d.amountUsd), reason: String(d.reason ?? '') }, { player: p }));
      case 'vip.levelup': {
        // a fast run of levels sends one email, not one each
        if (await this.mailedSince(p.id, 'level-up', e.at - 30 * 60_000)) return;
        const pr = await this.promos();
        const tier = String(d.tier ?? 'bronze') as TierId;
        const bonus = pr.tiers[tier]?.levelUp ?? 0;
        return void (await this.sendTemplate(p.email, 'level-up', { level: String(d.level ?? ''), bonusLine: bonus > 0 ? `Your **$${bonus.toLocaleString('en-US')} level-up bonus** is waiting in Rewards.` : '', rakeback: pct(pr.tiers[tier]?.rakeback ?? 0) }, { player: p }));
      }
      case 'freespins.granted': {
        // the welcome gift is in the deposit email, campaigns send their own, missions and packs are claimed on the site
        const cid = String(d.campaignId ?? '');
        if (cid === 'welcome' || cid === 'bet-stacks' || cid.startsWith('cmp-') || cid.startsWith('mission') || cid.startsWith('pack') || cid.startsWith('tour')) return;
        const gid = (d.gameIds as string[] | undefined)?.[0] ?? '';
        const g = gid ? await this.store.get('games', gid) : undefined;
        const grant = d.grantId ? await this.store.get('freeRounds', String(d.grantId)) : undefined;
        const days = grant?.expiresAt ? Math.max(1, Math.round((grant.expiresAt - e.at) / 86_400_000)) : 7;
        const bets = g && BOOKLESS_MECHANICS.includes(g.mechanic);
        return void (await this.sendTemplate(p.email, 'free-spins', { count: String(d.count ?? ''), spinWord: bets ? 'bets' : 'spins', game: g?.name ?? 'our games', bet: usd(d.betUsd), days: String(days), art: g?.promo ?? 'art/banners/rewards.jpg', gameLink: g ? gamePath(g.name, g.id) : 'casino' }, { player: p }));
      }
      case 'referral.joined': {
        const owner = d.referrer ? await this.store.get('players', `${p.operatorId}:${String(d.referrer)}`) : undefined;
        // they were invited by email: no longer pending, they're a friend now
        const mine = (p.email ?? '').toLowerCase();
        if (owner && mine && owner.invites?.some((x) => x.email === mine)) await this.store.put('players', { ...owner, invites: owner.invites.filter((x) => x.email !== mine) });
        if (owner?.email) await this.sendTemplate(owner.email, 'friend-joined', { friend: p.name ?? 'A friend' }, { player: owner });
        return;
      }
    }
  }
  /** the welcome offer as one line for an email, or '' when there's none */
  private async offerLine(short = false) {
    const w = (await this.promos()).welcome;
    if (!w?.enabled) return '';
    const g = await this.store.get('games', w.gameId);
    const word = g && BOOKLESS_MECHANICS.includes(g.mechanic) ? 'bets' : 'spins';
    const min = w.minUsd > 0 ? ` of $${w.minUsd}+` : '';
    return short ? `${w.count} free ${word} with your first deposit.` : `Make your first deposit${min} and get **${w.count} free ${word} on ${g?.name ?? 'our games'}**.`;
  }
  /** day 0 of the first week: straight after the email is confirmed (once) */
  private async sendWelcome(p: Player) {
    if (await this.mailedSince(p.id, 'welcome', 0)) return false;
    const offer = p.firstDepositAt ? '' : await this.offerLine();
    return this.sendTemplate(p.email, 'welcome', { offerLine: offer, ctaLabel: offer ? 'Make my first deposit' : 'Start playing' }, { player: p });
  }
  private lifecycleAt = 0;
  /**
   * The first week, by email (every few minutes, from the reminders job):
   * - sign-ups who haven't confirmed their email get a fresh code after 1 hour, 1 day and 3 days;
   * - confirmed players get the welcome series: Originals (day 1), rewards (2), VIP (3), tournaments (5), and on day 7
   *   either their welcome offer again (no deposit yet) or how their first week went.
   * Each step goes once, and only within a day of being due (so nobody gets a pile of them at once).
   */
  async lifecycleMail(force = false) {
    const now = this.now();
    if (!this.mailer || (!force && now - this.lifecycleAt < 5 * 60_000)) return { nudged: 0, series: 0 };
    this.lifecycleAt = now;
    const H = 3_600_000, D = 24 * H;
    let nudged = 0, series = 0;
    // ---- confirm your email
    const regs = (await this.store.list('events', { where: { type: 'account.registered' } as Partial<PlayerEvent>, from: now - 4 * D, limit: 5000 })) as PlayerEvent[];
    for (const e of regs) {
      const age = now - e.at;
      const step = [72 * H, 24 * H, 1 * H].find((s) => age >= s && age < s + D);
      if (!step) continue;
      const tag = `${step / H}h`;
      const p = await this.store.get('players', e.playerId);
      if (!p?.email || p.verified || p.test || p.blocked) continue;
      if (await this.mailedSince(p.id, 'verify-reminder', e.at, tag)) continue;
      // a fresh code that lasts a day (the one on screen at sign-up has long run out)
      const code = this.signupCode();
      await this.withLock(`cx:${p.id}`, async () => {
        const cur = await this.player(p.id);
        cur.verify = { code, expiresAt: now + D, tries: 0 };
        await this.store.put('players', cur);
      });
      if (await this.sendTemplate(p.email, 'verify-reminder', { code: spacedCode(code), offerLine: await this.offerLine() }, { player: p, step: tag })) nudged++;
    }
    // ---- the welcome series
    const STEPS: [number, string][] = [[7 * D, 'day7'], [5 * D, 'series-compete'], [3 * D, 'series-vip'], [2 * D, 'series-rewards'], [1 * D, 'series-originals']];
    const confirmed = (await this.store.list('events', { where: { type: 'account.verified' } as Partial<PlayerEvent>, from: now - 8 * D, limit: 5000 })) as PlayerEvent[];
    for (const e of confirmed) {
      const age = now - e.at;
      const hit = STEPS.find(([at]) => age >= at && age < at + D);
      if (!hit) continue;
      const p = await this.store.get('players', e.playerId);
      if (!p?.email || !p.verified || p.test || p.blocked || p.mailPrefs?.news === false) continue;
      const id = hit[1] === 'day7' ? (p.firstDepositAt ? 'series-week' : 'series-nudge') : hit[1];
      if (await this.mailedSince(p.id, id, e.at)) continue;
      if (await this.sendTemplate(p.email, id, await this.seriesVars(id, p), { player: p })) series++;
    }
    return { nudged, series };
  }
  /** what each welcome-series email fills in for this player */
  private async seriesVars(id: string, p: Player): Promise<Record<string, string>> {
    if (id === 'series-originals') {
      const orig = await this.originalIds();
      const all = (await this.store.list('games', { limit: 200 })) as GameEntry[];
      const games = all.filter((g) => orig.has(g.id) && g.status === 'live');
      const gotwId = gotwOf(all as never, this.now());
      const top = all.find((g) => g.id === gotwId) ?? games.find((g) => !!g.promo) ?? games[0];
      const maxX = top?.maxWinX ?? 5000;
      return { gotw: top?.name ?? 'our Originals', games: games.slice(0, 4).map((g) => g.name).join(', '), maxWin: `${Math.round(maxX).toLocaleString('en-US')}×`, art: top?.promo ?? 'art/banners/welcome.jpg', gameLink: top ? gamePath(top.name, top.id) : 'casino/originals' };
    }
    if (id === 'series-nudge') return { offerLine: await this.offerLine(), offerShort: await this.offerLine(true) };
    if (id === 'series-vip' || id === 'series-week') {
      const prof = await this.store.get('profiles', p.id);
      const lv = levelFor(prof?.vipWagerUsd ?? 0);
      const next = LEVELS[lv.index + 1];
      const progress = next ? Math.max(0, Math.min(1, ((prof?.vipWagerUsd ?? 0) - lv.min) / (next.min - lv.min))) : 1;
      const pr = await this.promos();
      const nextLine = next ? `${Math.round(progress * 100)}% of the way to ${next.name}` : 'You’re at the top';
      return { level: lv.name, rakeback: pct(pr.tiers[lv.tier]?.rakeback ?? 0), nextLine, levelLine: next ? `You’re at **${lv.name}** right now, **${Math.round(progress * 100)}%** of the way to ${next.name}.` : '' };
    }
    return {};
  }
  // ---------------------------------------------------------------- Sports (coming soon)
  /** the Sports page: how many players asked to hear when it opens, and whether this one did */
  async sportsInfo(operatorId: string, externalId?: string) {
    const players = (await this.store.list('players', { where: { operatorId } as Partial<Player>, limit: 1_000_000 })) as Player[];
    const waiting = players.filter((x) => x.sportsNotifyAt && !x.deletedAt).length;
    const me = externalId ? players.find((x) => x.externalId === externalId) : undefined;
    return { waiting, me: !!me?.sportsNotifyAt };
  }
  /** back office, Sports → Feed: is OpticOdds connected (the key is set on the server; never shown) */
  private opticClient?: OpticOdds;
  private optic() {
    return (this.opticClient ??= new OpticOdds(this.opticCfg.key, this.fetchImpl, this.opticCfg.base));
  }
  async sportsFeed() {
    const f = this.liveFeed;
    return { leagueReport: f?.leagueReport() ?? [], configured: this.optic().configured, live: !!f, lastSync: f?.lastSync ?? 0, lastError: f?.lastError || undefined, games: f ? f.fixtures().length : 0, calls: f?.calls ?? 0, streams: f?.streamStatus() ?? [], leagues: f?.leagueList().map((l) => ({ id: l.id, optic: l.optic, name: l.name })) ?? [] };
  }
  /** back office, Sports → Feed → Test: a real call to OpticOdds (its leagues for a sport, and the fixtures with odds) */
  async sportsFeedTest(opts: { sport?: string; league?: string } = {}) {
    const sport = String(opts.sport ?? 'football').replace(/[^\w-]/g, '').slice(0, 30) || 'football';
    const league = opts.league ? String(opts.league).replace(/[^\w .-]/g, '').slice(0, 60) : undefined;
    const started = this.now();
    try {
      const [leagues, fixtures] = await Promise.all([this.optic().leagues(sport), this.optic().activeFixtures(sport, league)]);
      return { ok: true as const, ms: this.now() - started, sport, league: league ?? null, leagues: leagues.length, fixtures: fixtures.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 25), more: Math.max(0, fixtures.length - 25) };
    } catch (e) {
      return { ok: false as const, sport, league: league ?? null, error: e instanceof Error ? e.message : String(e) };
    }
  }
  // ------------------------------------------------------------------ sportsbook (the board players see)
  private simFeed?: SimFeed;
  private liveFeed?: OpticFeed;
  /** the feed the board reads: OpticOdds once its key is set on the server, the simulation until then */
  private sportsFeedNow(): SimFeed | OpticFeed {
    if (this.opticCfg.key) return (this.liveFeed ??= new OpticFeed((path, params) => this.optic().raw(path, params), () => this.now(), this.opticCfg.source === 'copilot' ? OPTIC_COPILOT : OPTIC_DEFAULTS, { post: (path, body) => this.optic().post(path, body), stream: this.opticCfg.noStream ? undefined : (path, params, on, signal) => this.optic().stream(path, params, on, signal), bytes: async (url) => {
      // team logos only, from OpticOdds' own image host
      if (!/^https:\/\/cdn\.opticodds\.com\//.test(url)) throw new Error('not a logo');
      const res = await this.fetchImpl(url, { signal: AbortSignal.timeout(8_000) });
      if (!res.ok) throw new Error(`logo ${res.status}`);
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length > 2_000_000) throw new Error('logo too big');
      return buf;
    }, keep: {
      // a game's price history, so Top movers and the charts don't start again from nothing after a deploy
      load: async () => {
        const old = this.now() - 3 * 24 * 3_600_000;
        const all = (await this.store.list('sportsHist', { limit: 5000 })) as SportsHist[];
        for (const r of all) if (r.at < old) await this.store.del('sportsHist', r.id).catch(() => undefined);
        return all.filter((r) => r.at >= old);
      },
      save: (id, h) => this.store.put('sportsHist', { id, at: this.now(), h }),
    } }));
    // showcase: one game in each main league is always in play, so the demo always has live betting to try
    return (this.simFeed ??= new SimFeed(() => this.now(), { showcase: true }));
  }
  /** a pick by its ids: the board's markets first, then the game page's (props, alternates, quarters…) */
  private sportsOutcome(fid: string, mid: string, side: string) {
    const feed = this.sportsFeedNow();
    const f = feed.fixture(fid);
    const oid = `${mid}:${side}`;
    if (!f) {
      // an outright (champion, MVP): one list of prices, standing in for a game until the season ends
      const fu = feed.futures().find((x) => x.id === fid);
      if (!fu) return null;
      // the slip names an outright pick's market "future"; the outcome ids carry their own prefix ("fut:", "win:")
      const o = fu.outcomes.find((x) => x.id === oid || x.id.slice(x.id.indexOf(':') + 1) === side) ?? null;
      const team = o?.team ?? fu.outcomes[0]!.team;
      const pseudo: FeedFixture = { id: fu.id, sport: fu.sport, league: fu.league, leagueName: fu.leagueName, start: this.now(), status: 'upcoming', home: team, away: team, chance: [], markets: [] };
      return { f: pseudo, m: { id: 'fut', name: fu.name, suspended: fu.suspended, outcomes: fu.outcomes } as FeedMarket, o, fu };
    }
    for (const m of f.markets) {
      const o = m.outcomes.find((x) => x.id === oid);
      if (o) return { f, m, o, fu: undefined };
    }
    for (const g of feed.detail(fid)?.groups ?? []) {
      for (const m of g.markets) {
        if (m.id !== mid) continue;
        const o = m.outcomes.find((x) => x.id === oid);
        if (o) return { f, m, o, fu: undefined };
      }
    }
    return { f, m: null, o: null, fu: undefined };
  }
  /** the whole board: sports and leagues with how many games each has, and every game in the next week */
  async sportsBoard(opts: { hours?: number } = {}) {
    const hours = Math.min(24 * 8, Math.max(1, Number(opts.hours) || 24 * 7));
    const feed = this.sportsFeedNow();
    const fixtures = feed.fixtures({ hours });
    const count = (pred: (f: FeedFixture) => boolean) => ({ games: fixtures.filter((f) => pred(f) && f.status !== 'final').length, live: fixtures.filter((f) => pred(f) && f.status === 'live').length });
    return {
      now: this.now(),
      source: feed instanceof OpticFeed ? ('optic' as const) : ('sim' as const),
      // the live feed's first pass (after a restart) is still filling the board: the page waits rather than say "no games"
      ...(feed instanceof OpticFeed && !feed.lastSync ? { warming: true } : {}),
      sports: SPORT_LIST.map((s) => ({ ...s, ...count((f) => f.sport === s.id) })),
      leagues: (feed instanceof OpticFeed ? feed.leagueList() : SPORT_LEAGUES).map((l) => ({ id: l.id, sport: l.sport, name: l.name, short: l.short, country: l.country, ...count((f) => f.league === l.id) })),
      fixtures,
      futures: this.sportsFeedNow().futures(),
      boosts: this.sportsFeedNow().boosts(),
    };
  }
  /** one game: its prices and the chance chart */
  async sportsEvent(id: string) {
    const f = this.sportsFeedNow().fixture(String(id ?? '').slice(0, 80));
    if (!f) throw new PlatformError('NOT_FOUND', 'that game is not on the board');
    return { now: this.now(), fixture: f, history: this.sportsFeedNow().history(f.id), detail: this.sportsFeedNow().detail(f.id), bets: await this.sportsRecentBets(f) };
  }
  // ---------------------------------------------------------------- sportsbook: bets on the real wallet
  // Sports is closed on the live site. The demo (behind a PIN on the Coming soon page) lets sports test accounts bet
  // their real balance on the simulated feed. A bet's money moves through a round (game id `sports`) and the ledger,
  // like any casino bet, so it counts toward the Daily Race, raffle, VIP progress, missions and rakeback.
  /** the one player who may bet real balance on sports: a test account (made in the back office or switched on) */
  /** each game with two or more of these picks: OpticOdds' same game parlay factor, when it can price them */
  private async sportsSgpOf(legs: { fid: string; ref?: string }[]): Promise<SgpFactors> {
    const feed = this.sportsFeedNow();
    if (!(feed instanceof OpticFeed)) return {};
    const out: SgpFactors = {};
    const by = new Map<string, string[]>();
    for (const l of legs) by.set(l.fid, [...(by.get(l.fid) ?? []), l.ref ?? '']);
    for (const [fid, refs] of by) {
      if (refs.length < 2 || refs.some((r) => !r)) continue;
      const f = await feed.sgpFactor(fid, refs);
      if (f !== null) out[fid] = { n: refs.length, f };
    }
    return out;
  }
  /** the betslip asks: how its same game parlays will be priced (the same answer the bet gets when placed) */
  async sportsSgp(a: { legs?: { fid?: string; mid?: string; side?: string }[] }) {
    const legs: { fid: string; ref?: string }[] = [];
    for (const r of (Array.isArray(a.legs) ? a.legs : []).slice(0, 12)) {
      const fid = String(r.fid ?? ''), hit = this.sportsOutcome(fid, String(r.mid ?? ''), String(r.side ?? ''));
      if (hit?.o) legs.push({ fid, ref: hit.o.ref });
    }
    return { sgp: await this.sportsSgpOf(legs) };
  }
  /** may this player bet real balance on Sports: everyone once it's open, test accounts before */
  private async sportsMayBet(p: Player) {
    return (await this.sportsRules()).open || !!(p.test || p.sportsTest);
  }
  /** Sports → Performance: open to everyone (default) or test accounts only, and the most one bet can pay (USD) */
  /**
   * the sportsbook's own rules (Sports → Performance): open to everyone or tests only, the most one bet can pay, and
   * the smallest and largest stake for everyone (unset = the casino's per-bet limits)
   */
  async sportsRules() {
    const s = (await this.settings()).sports ?? {};
    const op = await this.operator('house').catch(() => null);
    const casinoMin = op ? op.limits.minBet / MICRO : 0.1, casinoMax = op ? op.limits.maxBet / MICRO : 100;
    return {
      open: s.open ?? true,
      maxPayoutUsd: s.maxPayoutUsd ?? 25_000,
      minStakeUsd: s.minStakeUsd ?? casinoMin,
      maxStakeUsd: s.maxStakeUsd ?? casinoMax,
      stakesSet: s.minStakeUsd !== undefined || s.maxStakeUsd !== undefined,
      /** More picks: how much a boost adds to the winnings (0.15 = +15%), how long it's offered, and the most staked on one */
      offerBoost: s.offerBoost ?? 0.15,
      offerSecs: s.offerSecs ?? 12,
      offerMaxStakeUsd: s.offerMaxStakeUsd ?? 50,
      /** long shots (decimal odds over this) get a smaller boost and a lower cap; none at all over offerNoBoostOver */
      offerLongAt: s.offerLongAt ?? 3,
      offerBoostLong: s.offerBoostLong ?? 0.1,
      offerMaxStakeLongUsd: s.offerMaxStakeLongUsd ?? 25,
      offerNoBoostOver: s.offerNoBoostOver ?? 10,
      /** boosted bets one player can place a day (0: no limit) */
      offerDailyMax: s.offerDailyMax ?? 20,
      /** Bet ticker alerts: when a bet, a player, a pick or a game is flagged */
      ticker: { ...TICKER_DEFAULTS, ...(s.ticker ?? {}) } as TickerRules,
      casinoMin,
      casinoMax,
    };
  }
  async setSportsRules(patch: { ticker?: unknown; open?: unknown; maxPayoutUsd?: unknown; minStakeUsd?: unknown; maxStakeUsd?: unknown; offerBoost?: unknown; offerSecs?: unknown; offerMaxStakeUsd?: unknown; offerLongAt?: unknown; offerBoostLong?: unknown; offerMaxStakeLongUsd?: unknown; offerNoBoostOver?: unknown; offerDailyMax?: unknown }, actor: string) {
    const cur = await this.settings();
    const next = { ...(cur.sports ?? {}) };
    // Bet Stacks boosts: each checked against a sensible range
    const num = (k: keyof typeof patch, lo: number, hi: number, label: string, round = 100) => {
      if (patch[k] === undefined) return;
      const v = Number(patch[k]);
      if (!Number.isFinite(v) || v < lo || v > hi) throw new PlatformError('BAD_REQUEST', `${label}: ${lo} to ${hi}`);
      (next as Record<string, number>)[k] = Math.round(v * round) / round;
    };
    num('offerBoost', 0, 1, 'Boost (0.15 = +15%)');
    num('offerBoostLong', 0, 1, 'Long shot boost (0.10 = +10%)');
    num('offerSecs', 5, 120, 'Seconds to take a boost', 1);
    num('offerMaxStakeUsd', 1, 10_000, 'Most staked on a boosted pick ($)');
    num('offerMaxStakeLongUsd', 1, 10_000, 'Most staked on a boosted long shot ($)');
    num('offerLongAt', 1.2, 50, 'Long shots start at (decimal odds)');
    num('offerNoBoostOver', 1.5, 1000, 'No boost over (decimal odds)');
    num('offerDailyMax', 0, 1000, 'Boosted bets a player can place a day', 1);
    // Bet ticker alerts
    if (patch.ticker !== undefined && patch.ticker !== null && typeof patch.ticker === 'object') {
      const t = patch.ticker as Record<string, unknown>, cur = { ...TICKER_DEFAULTS, ...(next.ticker ?? {}) };
      const tn = (k: keyof TickerRules, lo: number, hi: number, label: string, round = 1) => {
        if (t[k] === undefined) return;
        const v = Number(t[k]);
        if (!Number.isFinite(v) || v < lo || v > hi) throw new PlatformError('BAD_REQUEST', `${label}: ${lo} to ${hi}`);
        cur[k] = Math.round(v * round) / round;
      };
      tn('bigUsd', 10, 10_000_000, 'Big bet from ($)');
      tn('newUsd', 1, 10_000_000, 'New account bet from ($)');
      tn('steamPlayers', 2, 1000, 'Steam: players on one pick');
      tn('steamUsd', 10, 100_000_000, 'Steam: money on one pick ($)');
      tn('exposureUsd', 100, 100_000_000, 'Game liability alert from ($)');
      tn('sharpBets', 5, 10_000, 'Sharp: settled bets at least');
      tn('sharpRoi', 0.01, 1, 'Sharp: return over stake (0.08 = +8%)', 1000);
      next.ticker = cur;
      this.ticker.rules = cur;
    }
    if (patch.open !== undefined) next.open = !!patch.open;
    if (patch.maxPayoutUsd !== undefined) {
      const v = Number(patch.maxPayoutUsd);
      if (!Number.isFinite(v) || v < 100 || v > 10_000_000) throw new PlatformError('BAD_REQUEST', 'Most one bet can pay: $100 to $10,000,000');
      next.maxPayoutUsd = Math.round(v);
    }
    if (patch.minStakeUsd !== undefined) {
      const v = Number(patch.minStakeUsd);
      if (!Number.isFinite(v) || v < 0.01 || v > 1_000) throw new PlatformError('BAD_REQUEST', 'Smallest stake: $0.01 to $1,000');
      next.minStakeUsd = Math.round(v * 100) / 100;
    }
    if (patch.maxStakeUsd !== undefined) {
      const v = Number(patch.maxStakeUsd);
      if (!Number.isFinite(v) || v < 1 || v > 1_000_000) throw new PlatformError('BAD_REQUEST', 'Largest stake: $1 to $1,000,000');
      next.maxStakeUsd = Math.round(v * 100) / 100;
    }
    if ((next.minStakeUsd ?? 0) > (next.maxStakeUsd ?? Infinity)) throw new PlatformError('BAD_REQUEST', 'The smallest stake must be below the largest');
    await this.store.put('settings', { ...cur, sports: next, id: 'global' });
    await this.audit(actor, 'sports.rules', 'settings', next);
    return this.sportsRules();
  }
  /**
   * More picks boosts: a related pick offered at a boosted price for a few seconds, one chance to take it. The offer is
   * made and timed here; once accepted it's held for 15 minutes for the bet, and used up by it
   */
  private offers = new Map<string, { id: string; pid: string; fid: string; mid: string; side: string; was: number; price: number; expiresAt: number; capUsd?: number; acceptedAt?: number; until?: number; used?: boolean }>();
  async sportsOffer(operatorId: string, externalId: string, a: { fid?: string; mid?: string; side?: string; currency?: string }) {
    const pid = `${operatorId}:${externalId}`;
    const p = await this.player(pid);
    if (!p.email) throw new PlatformError('UNAUTHORIZED', 'Sign in for boosts');
    if (!(await this.sportsMayBet(p)) || (await this.sportsLimitsOf(p)).limited || p.sportsLimits) return { offer: null };
    const fid = String(a.fid ?? ''), mid = String(a.mid ?? ''), side = String(a.side ?? '');
    const hit = this.sportsOutcome(fid, mid, side);
    if (!hit?.f || !hit.m || !hit.o || hit.m.suspended || hit.f.status === 'final') return { offer: null };
    const r = await this.sportsRules();
    const d = decOf(hit.o.price);
    // too long a shot for a boost, or their boosts for today are used: the pick at its normal price
    if (d > r.offerNoBoostOver) return { offer: null };
    if (r.offerDailyMax && (await this.offerDayCount(pid)) >= r.offerDailyMax) return { offer: null };
    const long = d > r.offerLongAt;
    const boost = long ? r.offerBoostLong : r.offerBoost;
    const capUsd = long ? r.offerMaxStakeLongUsd : r.offerMaxStakeUsd;
    if (!(boost > 0)) return { offer: null };
    const bd = 1 + (d - 1) * (1 + boost);
    const price = bd >= 2 ? Math.round((bd - 1) * 100) : Math.round(-100 / (bd - 1));
    const now = this.now();
    for (const [k, v] of this.offers) if (now - v.expiresAt > 30 * 60_000) this.offers.delete(k);
    const id = 'of_' + randomHex(8);
    const expiresAt = now + r.offerSecs * 1000;
    this.offers.set(id, { id, pid, fid, mid, side, was: hit.o.price, price, expiresAt, capUsd });
    const fx = (await this.settings()).fxToUsd[String(a.currency ?? 'USDT')] ?? 1;
    return { offer: { id, price, was: hit.o.price, boost, expiresAt, secs: r.offerSecs, maxStake: Math.floor((capUsd / fx) * 100) / 100 } };
  }
  /** boosted bets a player has placed today (UTC) */
  private async offerDayCount(pid: string) {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    return ((await this.store.get('heads', `offerday:${pid}:${day}`)) as { n?: number } | undefined)?.n ?? 0;
  }
  private async offerDayAdd(pid: string, n: number) {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    const id = `offerday:${pid}:${day}`;
    await this.store.put('heads', { id, at: this.now(), n: (await this.offerDayCount(pid)) + n } as never);
  }
  async sportsOfferAccept(operatorId: string, externalId: string, id: string) {
    const o = this.offers.get(String(id));
    if (!o || o.pid !== `${operatorId}:${externalId}`) throw new PlatformError('NOT_FOUND', 'That boost has gone');
    // a second of grace for the trip from the page
    if (!o.acceptedAt && this.now() > o.expiresAt + 1500) throw new PlatformError('BAD_REQUEST', 'Too late: that boost has gone');
    if (!o.acceptedAt) this.offers.set(o.id, { ...o, acceptedAt: this.now(), until: this.now() + 15 * 60_000 });
    return { ok: true as const, price: o.price, until: this.offers.get(o.id)!.until };
  }
  /**
   * Bet Stacks: a stack of picks made from what this player bets on (the teams they back first, then their leagues,
   * then their sports; the big games for someone new), with casino cards mixed in: free bets on an original, to try
   * the casino. A casino card is offered here and claimed once; a player can claim one a day.
   */
  private stackCards = new Map<string, { id: string; pid: string; gameId: string; count: number; bet: Micros; currency: string; until: number }>();
  /** a player's Bet Stacks memory: when they last finished a stack, and every game a stack has shown them */
  private async stackMemo(pid: string) {
    return ((await this.store.get('heads', `stack:${pid}`)) as unknown as { id: string; doneAt?: number; shown?: string[] } | undefined) ?? { id: `stack:${pid}`, shown: [] as string[] };
  }
  /** they reached the end of a stack: the next one is ready an hour later */
  async betStackDone(operatorId: string, externalId: string) {
    const pid = `${operatorId}:${externalId}`;
    const m = await this.stackMemo(pid);
    const doneAt = this.now();
    await this.store.put('heads', { ...m, doneAt, at: doneAt } as never);
    return { nextAt: doneAt + STACK_COOLDOWN_MS };
  }
  async betStack(operatorId: string, externalId: string, o: { stars?: string[]; seen?: string[] } = {}) {
    const pid = `${operatorId}:${externalId}`;
    const p = await this.player(pid).catch(() => undefined);
    // an hour between stacks, counted from finishing the last one
    const memo = await this.stackMemo(pid);
    if (memo.doneAt && this.now() < memo.doneAt + STACK_COOLDOWN_MS) return { picks: [], casino: [], casinoFirst: false, nextAt: memo.doneAt + STACK_COOLDOWN_MS };
    // never the same game twice: everything a stack has shown them before is left out
    const shownBefore = new Set(memo.shown ?? []);
    const stars = new Set((o.stars ?? []).slice(0, 100).map(String)), seen = (o.seen ?? []).slice(0, 30).map(String);
    const fixtures = (await this.sportsBoard()).fixtures.filter((f) => f.status !== 'final' && !shownBefore.has(f.id) && f.markets.some((m) => (m.id === 'ml' || m.id === '1x2') && !m.suspended));
    // what they bet on: teams (from each leg's game), leagues and sports, the recent ones weighing more
    const team = new Map<string, number>(), league = new Map<string, number>(), sport = new Map<string, number>();
    const mine = p ? ((await this.store.list('sportsBets', { where: { playerId: pid } as Partial<SportsBet>, desc: true, limit: 200 })) as SportsBet[]) : [];
    const byId = new Map(fixtures.map((f) => [f.id, f]));
    mine.forEach((b, i) => {
      const w = i < 20 ? 2 : 1;
      for (const l of b.legs) {
        sport.set(l.sport, (sport.get(l.sport) ?? 0) + w);
        const f = byId.get(l.fid);
        if (f) league.set(f.league, (league.get(f.league) ?? 0) + w);
        // the team they backed: the side they picked on a moneyline or spread, else both teams of the game
        const names = f ? (l.side === 'home' || l.side === 'h' ? [f.home.name] : l.side === 'away' || l.side === 'a' ? [f.away.name] : [f.home.name, f.away.name]) : l.match.split(/\s+(?:@|v|vs\.?)\s+/);
        for (const n of names) team.set(n, (team.get(n) ?? 0) + w);
      }
    });
    // a new player has none of that, so every stack also leans on: games they opened, what they starred, their
    // country's leagues, and what everyone's betting on now (the last day's stakes on each game)
    const home = HOME_LEAGUES[String(p?.country ?? '').toUpperCase()] ?? [];
    const crowd = await this.shared('stack:crowd', 60_000, async () => {
      const m = new Map<string, number>();
      for (const b of (await this.store.list('sportsBets', { from: this.now() - DAY, limit: 5000 })) as SportsBet[]) for (const l of b.legs) m.set(l.fid, (m.get(l.fid) ?? 0) + 1);
      return m;
    });
    const top = Math.max(1, ...crowd.values());
    const BIG = new Set(['nfl', 'nba', 'epl', 'laliga', 'seriea', 'bundesliga', 'ucl', 'nhl', 'mlb', 'ligue1', 'euroleague']);
    const picks: { fid: string; mid: string; oid: string; why: string }[] = [];
    const scored = fixtures.map((f) => {
      const t = Math.max(team.get(f.home.name) ?? 0, team.get(f.away.name) ?? 0);
      const opened = seen.indexOf(f.id);
      const star = stars.has(`ev:${f.id}`) ? 4 : stars.has(f.league) ? 2.5 : stars.has(`sp:${f.sport}`) ? 1.2 : 0;
      const parts = {
        opened: opened >= 0 ? 9 - Math.min(6, opened) * .8 : 0,
        team: t * 6, league: (league.get(f.league) ?? 0) * 2, sport: sport.get(f.sport) ?? 0, star: star * 3,
        home: home.includes(f.league) ? 3 : 0, crowd: ((crowd.get(f.id) ?? 0) / top) * 3,
        // the fill: in play now, the big leagues, starting soon
        fill: (f.status === 'live' ? 1.5 : 0) + (BIG.has(f.league) ? 1 : 0) + (f.start - this.now() < 6 * 3_600_000 ? .5 : 0),
      };
      const why = parts.opened ? 'You looked at this' : parts.team ? 'Your team' : parts.star ? 'In My Sports' : parts.league ? 'Your league' : parts.home ? 'Near you' : parts.crowd > 1 ? 'Popular now' : parts.sport ? 'Your sport' : f.status === 'live' ? 'Live now' : 'Popular';
      return { f, t, why, score: Object.values(parts).reduce((a, b) => a + b, 0) };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.f.start - b.f.start);
    // a mix: no more than three from one league or six from one sport
    const perLeague = new Map<string, number>(), perSport = new Map<string, number>();
    for (const { f, t, why } of scored) {
      if (picks.length >= 10) break;
      if ((perLeague.get(f.league) ?? 0) >= 3 || (perSport.get(f.sport) ?? 0) >= 6) continue;
      perLeague.set(f.league, (perLeague.get(f.league) ?? 0) + 1);
      perSport.set(f.sport, (perSport.get(f.sport) ?? 0) + 1);
      const m = f.markets.find((x) => (x.id === 'ml' || x.id === '1x2') && !x.suspended)!;
      // their team when they back one in this game, else the favourite
      const backed = t ? ((team.get(f.home.name) ?? 0) >= (team.get(f.away.name) ?? 0) ? 'h' : 'a') : '';
      const o = (backed && m.outcomes.find((x) => x.id.endsWith(':' + backed))) || [...m.outcomes].sort((a, b) => decOf(a.price) - decOf(b.price))[0]!;
      picks.push({ fid: f.id, mid: m.id, oid: o.id, why });
    }
    // casino cards: free bets on an original, for signed-in players who haven't had today's
    // a game they've had Bet Stacks free bets on comes back as just the game (Play), with no offer
    const casino: { id?: string; gameId: string; name: string; count?: number; bet?: number; currency?: string; claimed?: boolean }[] = [];
    if (p?.email) {
      const cfg = (await this.settings()).betStacks ?? {};
      const ids = cfg.games?.length ? cfg.games : ['coinflip', 'roulette', 'blackjack'];
      const op = await this.operator(operatorId);
      const games = (await Promise.all(ids.map((id) => this.store.get('games', id)))).filter((g): g is NonNullable<typeof g> => !!g && g.status !== 'disabled' && this.gameCfg(op, g).enabled && FREE_BET_MECHANICS.includes(g.mechanic));
      const today = await this.stackClaimsToday(pid);
      const had = new Set(((await this.store.list('freeRounds', { where: { playerId: pid, campaignId: 'bet-stacks' } as Partial<FreeRoundGrant>, limit: 200 })) as FreeRoundGrant[]).flatMap((g) => g.gameIds));
      const fx = (await this.settings()).fxToUsd[p.currency] ?? 1;
      // limits are kept in micro-dollars
      const betUsd = Math.min(Math.max(cfg.freeBetUsd ?? 0.2, op.limits.minBet / MICRO), op.limits.maxBet / MICRO);
      const bet = Math.round((betUsd / fx) * MICRO);
      const now = this.now();
      for (const [k, v] of this.stackCards) if (v.until < now) this.stackCards.delete(k);
      // two of the games, picked at random
      for (const g of [...games].sort(() => Math.random() - 0.5).slice(0, Math.min(2, games.length))) {
        if (had.has(g.id)) {
          casino.push({ gameId: g.id, name: g.name });
          continue;
        }
        const id = 'sc_' + randomHex(8);
        const count = cfg.count ?? 10;
        this.stackCards.set(id, { id, pid, gameId: g.id, count, bet, currency: p.currency, until: now + 30 * 60_000 });
        casino.push({ id, gameId: g.id, name: g.name, count, bet, currency: p.currency, ...(today >= (cfg.perDay ?? 1) ? { claimed: true } : {}) });
      }
    }
    // someone who mostly plays the casino gets a casino card first
    const casinoFirst = !!p && mine.length < 3 && ((await this.store.list('rounds', { where: { playerId: pid } as Partial<Round>, desc: true, limit: 30 })) as Round[]).length >= 10;
    // remembered as shown (the newest 2,000 games), so the next stack is a different one
    if (p && picks.length) await this.store.put('heads', { ...memo, at: this.now(), shown: [...(memo.shown ?? []), ...picks.map((x) => x.fid)].slice(-2000) } as never);
    return { picks, casino, casinoFirst };
  }
  private async stackClaimsToday(pid: string) {
    const since = this.now() - DAY;
    const rows = (await this.store.list('freeRounds', { where: { playerId: pid, campaignId: 'bet-stacks' } as Partial<FreeRoundGrant>, desc: true, limit: 20 })) as FreeRoundGrant[];
    return rows.filter((g) => g.createdAt >= since).length;
  }
  /** a casino offer skipped or let run out: gone for good */
  async betStackPass(operatorId: string, externalId: string, id: string) {
    const c = this.stackCards.get(String(id));
    if (c && c.pid === `${operatorId}:${externalId}`) this.stackCards.delete(c.id);
    return { ok: true as const };
  }
  async betStackClaim(operatorId: string, externalId: string, id: string) {
    const pid = `${operatorId}:${externalId}`;
    const c = this.stackCards.get(String(id));
    if (!c || c.pid !== pid || c.until < this.now()) throw new PlatformError('NOT_FOUND', 'That offer has gone. Open Bet Stacks again for a new one');
    const p = await this.player(pid);
    if (!p.email) throw new PlatformError('UNAUTHORIZED', 'Sign in to claim');
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
    const cfg = (await this.settings()).betStacks ?? {};
    if (((await this.store.list('freeRounds', { where: { playerId: pid, campaignId: 'bet-stacks' } as Partial<FreeRoundGrant>, limit: 200 })) as FreeRoundGrant[]).some((g) => g.gameIds.includes(c.gameId)))
      throw new PlatformError('BAD_REQUEST', 'You’ve had your free bets on this game');
    if ((await this.stackClaimsToday(pid)) >= (cfg.perDay ?? 1)) throw new PlatformError('LIMIT_EXCEEDED', 'You’ve had today’s free bets from Bet Stacks. More tomorrow');
    this.stackCards.delete(c.id);
    const g = await this.grantFreeRounds(operatorId, { playerId: externalId, campaignId: 'bet-stacks', gameIds: [c.gameId], currency: c.currency, bet: c.bet, count: c.count, expiresInDays: 7 }, 'bet-stacks');
    // in the bell, and in Rewards with the other free bets (which lists every grant with Play)
    const gm = await this.store.get('games', c.gameId);
    await this.notePlayer(p, 'gift', `${c.count} free bets on ${gm?.name ?? c.gameId}`, 'From Bet Stacks. They’re in Rewards for 7 days: play them any time.', `game:${c.gameId}`);
    return { ok: true as const, grantId: g.id, gameId: c.gameId, count: g.total, bet: g.bet, expiresAt: g.expiresAt };
  }
  /** what one player may do on the sportsbook: the house rules narrowed by their own limits (amounts in USD) */
  async sportsLimitsOf(p: Player) {
    const r = await this.sportsRules();
    const l = p.sportsLimits;
    const factor = l?.status === 'limited' ? Math.min(1, Math.max(0.01, l.factor ?? 1)) : 1;
    let max = r.maxStakeUsd * factor;
    if (l?.status === 'limited' && l.maxStakeUsd) max = Math.min(max, l.maxStakeUsd);
    let min = r.minStakeUsd;
    if (l?.status === 'limited' && l.minStakeUsd) min = Math.max(min, l.minStakeUsd);
    max = Math.floor(max * 100) / 100;
    if (min > max) min = max;
    const maxPayoutUsd = l?.status === 'limited' && l.maxPayoutUsd ? Math.min(r.maxPayoutUsd, l.maxPayoutUsd) : r.maxPayoutUsd;
    return {
      blocked: l?.status === 'blocked',
      limited: l?.status === 'limited',
      minStakeUsd: min,
      maxStakeUsd: max,
      maxPayoutUsd,
      live: !(l?.status === 'limited' && l.noLive),
      parlays: !(l?.status === 'limited' && l.noParlays),
    };
  }
  /** the bet slip: this player's smallest and largest stake (in the currency they bet in) and what's open to them */
  async sportsMyLimits(operatorId: string, externalId: string, currency = 'USDT') {
    const p = await this.player(`${operatorId}:${externalId}`);
    const e = await this.sportsLimitsOf(p);
    const fx = (await this.settings()).fxToUsd[currency] ?? 1;
    const inCur = (usd: number) => Math.floor((usd / fx) * 100) / 100;
    return { currency, minStake: Math.ceil((e.minStakeUsd / fx) * 100) / 100, maxStake: inCur(e.maxStakeUsd), maxPayout: inCur(e.maxPayoutUsd), live: e.live, parlays: e.parlays, blocked: e.blocked };
  }
  /** back office (Player 360 → Sportsbook limits): limit or block a player on the sportsbook, or clear it (audited) */
  async setSportsLimits(id: string, patch: Record<string, unknown> | null, actor: string) {
    const p = await this.player(id);
    const cur = await this.settings();
    const listed = new Set(cur.sports?.limited ?? []);
    let next: SportsLimits | undefined;
    if (patch && patch.status !== 'normal') {
      const status = patch.status === 'blocked' ? 'blocked' : patch.status === 'limited' ? 'limited' : null;
      if (!status) throw new PlatformError('BAD_REQUEST', 'Pick Limited or Blocked');
      const reason = String(patch.reason ?? '').trim().slice(0, 300);
      if (!reason) throw new PlatformError('BAD_REQUEST', 'Say why, so the team knows later');
      const amt = (k: string, lo: number, hi: number, what: string) => {
        const v = patch[k];
        if (v === undefined || v === null || v === '') return undefined;
        const n = Number(v);
        if (!Number.isFinite(n) || n < lo || n > hi) throw new PlatformError('BAD_REQUEST', `${what}: $${lo.toLocaleString('en-US')} to $${hi.toLocaleString('en-US')}`);
        return Math.round(n * 100) / 100;
      };
      next = { status, reason, by: actor, at: Date.now() };
      if (status === 'limited') {
        const f = patch.factor === undefined || patch.factor === '' ? undefined : Number(patch.factor);
        if (f !== undefined && (!Number.isFinite(f) || f < 0.01 || f > 1)) throw new PlatformError('BAD_REQUEST', 'Stake factor: 1% to 100%');
        if (f !== undefined && f < 1) next.factor = Math.round(f * 1000) / 1000;
        const mn = amt('minStakeUsd', 0.01, 100_000, 'Smallest stake');
        const mx = amt('maxStakeUsd', 0.01, 1_000_000, 'Largest stake');
        const mp = amt('maxPayoutUsd', 1, 10_000_000, 'Most one bet can pay');
        if (mn !== undefined && mx !== undefined && mn > mx) throw new PlatformError('BAD_REQUEST', 'The smallest stake must be below the largest');
        if (mn !== undefined) next.minStakeUsd = mn;
        if (mx !== undefined) next.maxStakeUsd = mx;
        if (mp !== undefined) next.maxPayoutUsd = mp;
        if (patch.noLive) next.noLive = true;
        if (patch.noParlays) next.noParlays = true;
      }
      listed.add(p.id);
    } else listed.delete(p.id);
    await this.store.put('players', { ...p, sportsLimits: next });
    await this.store.put('settings', { ...cur, sports: { ...(cur.sports ?? {}), limited: [...listed] }, id: 'global' });
    const { by: _b, at: _a, ...det } = next ?? ({} as Partial<SportsLimits>);
    await this.audit(actor, next ? (next.status === 'blocked' ? 'player.sportsBlocked' : 'player.sportsLimited') : 'player.sportsLimitsCleared', id, next ? det : {});
    return { sportsLimits: next ?? null };
  }
  // ---------------------------------------------------------------- the bet ticker (Sports → Bet ticker)
  /** live sports bets for traders: kept in memory as bets land and settle (see sportsTicker.ts) */
  readonly ticker = new SportsTicker(() => this.now());
  private tickerReady?: Promise<void>;
  private tickerLastCheck = 0;
  private static decOf(american: number) {
    return american > 0 ? 1 + american / 100 : 1 + 100 / -american;
  }
  private tickRow(b: SportsBet, fx: Record<string, number>, player: string): Omit<TickBet, 'seq' | 'flags'> {
    const u = (v: number) => Math.round(((v * (fx[b.currency] ?? 1)) / MICRO) * 100) / 100;
    const stakeUsd = u(b.stake);
    return {
      id: b.id, at: b.createdAt, playerId: b.playerId, player, stakeUsd, liabUsd: Math.round(stakeUsd * (b.dec - 1) * 100) / 100, dec: b.dec, status: b.status,
      ...(b.status !== 'open' ? { paidUsd: u(b.paid) } : {}),
      legs: b.legs.map((l) => ({ fid: l.fid, mid: l.mid, side: l.side, match: l.match, label: l.label, market: l.market, sport: l.sport, start: l.start, dec: Math.round(Platform.decOf(l.price) * 100) / 100, live: l.start > 0 && l.start <= b.createdAt })),
    };
  }
  /** start-up: the rules, every open bet's liability, and the latest bets back on the ticker */
  private ensureTicker() {
    return (this.tickerReady ??= (async () => {
      const st = await this.settings();
      this.ticker.rules = { ...TICKER_DEFAULTS, ...(st.sports?.ticker ?? {}) };
      const names = new Map<string, string>();
      const nameOf = async (id: string) => {
        if (!names.has(id)) { const p = await this.store.get('players', id); names.set(id, p?.name ?? p?.externalId ?? id); }
        return names.get(id)!;
      };
      const open = (await this.store.list('sportsBets', { where: { status: 'open' } as Partial<SportsBet>, limit: 20_000, desc: false }).catch(() => [])) as SportsBet[];
      const recent = ((await this.store.list('sportsBets', { limit: 300, desc: true }).catch(() => [])) as SportsBet[]).reverse();
      const onTicker = new Set(recent.map((b) => b.id));
      for (const b of open) if (!onTicker.has(b.id)) this.ticker.restore(this.tickRow(b, st.fxToUsd, await nameOf(b.playerId)), false);
      for (const b of recent) this.ticker.restore(this.tickRow(b, st.fxToUsd, await nameOf(b.playerId)), true);
    })().catch(() => undefined));
  }
  /** a bet that just landed goes on the ticker; never allowed to fail the bet */
  private async tickerAdd(b: SportsBet, p: Player, maxStakeUsd: number) {
    try {
      await this.ensureTicker();
      const fx = (await this.settings()).fxToUsd;
      if (!this.ticker.knows(p.id)) {
        const past = (await this.store.list('sportsBets', { where: { playerId: p.id } as Partial<SportsBet>, limit: 2000 }).catch(() => [])) as SportsBet[];
        const u = (x: SportsBet, v: number) => (v * (fx[x.currency] ?? 1)) / MICRO;
        const prior = past.filter((x) => x.id !== b.id);
        const done = prior.filter((x) => x.status !== 'open' && x.status !== 'void' && x.status !== 'push');
        this.ticker.seedPlayer(p.id, { bets: prior.length, stakeSum: prior.reduce((a, x) => a + u(x, x.stake), 0), settled: done.length, settledStake: done.reduce((a, x) => a + u(x, x.stake), 0), returned: done.reduce((a, x) => a + u(x, x.paid), 0) });
      }
      this.ticker.add(this.tickRow(b, fx, p.name ?? p.externalId), { player: p.name ?? p.externalId, accountAgeMs: this.now() - (p.createdAt ?? this.now()), maxStakeUsd });
    } catch {
      /* the ticker is for traders; a bet never waits on it */
    }
  }
  private async tickerSettle(b: SportsBet, status: SportsBet['status'], pay: Micros) {
    try {
      if (!this.tickerReady) return;
      const fx = (await this.settings()).fxToUsd;
      this.ticker.settle(b.id, status, Math.round(((pay * (fx[b.currency] ?? 1)) / MICRO) * 100) / 100);
    } catch {
      /* as above */
    }
  }
  /**
   * Back office, Sports → Bet ticker: new bets since `since` and the overview. Every 15 seconds it also checks a few
   * open singles over 15 minutes old against today's price: a player who took a better price than the market now
   * shows has beaten the move (the strongest sign of a sharp).
   */
  async sportsTicker(q: { since?: number; limit?: number; minUsd?: number; flagged?: boolean; sport?: string; player?: string } = {}) {
    await this.ensureTicker();
    if (this.now() - this.tickerLastCheck > 15_000) {
      this.tickerLastCheck = this.now();
      for (const t of this.ticker.toPriceCheck(3 * 3600_000, 60)) {
        if (this.now() - t.at < 15 * 60_000) continue;
        this.ticker.markChecked(t.id);
        if (t.legs.length !== 1) continue;
        const l = t.legs[0]!;
        const o = this.sportsOutcome(l.fid, l.mid, l.side)?.o;
        if (!o) continue;
        const nowDec = Math.round(Platform.decOf(o.price) * 100) / 100;
        this.ticker.priceCheck(t.id, nowDec <= l.dec * 0.95, `Beat the move: took ${l.dec.toFixed(2)}, now ${nowDec.toFixed(2)}`);
      }
    }
    return this.ticker.view(q);
  }

  /** back office, Sports → Player limits: everyone limited or blocked, with what they've bet */
  async sportsLimitedPlayers() {
    const st = await this.settings();
    const ids = st.sports?.limited ?? [];
    const fx = st.fxToUsd;
    const rows = [];
    for (const id of ids) {
      const p = await this.store.get('players', id);
      if (!p?.sportsLimits) continue;
      const bets = (await this.store.list('sportsBets', { where: { playerId: id } as Partial<SportsBet>, limit: 5_000 }).catch(() => [])) as SportsBet[];
      const usd = (b: SportsBet, v: number) => (v * (fx[b.currency] ?? 1)) / MICRO;
      const stake = bets.reduce((a, b) => a + usd(b, b.stake), 0);
      const done = bets.filter((b) => b.status !== 'open');
      const paid = done.reduce((a, b) => a + usd(b, b.paid), 0);
      const settled = done.reduce((a, b) => a + usd(b, b.stake), 0);
      rows.push({ id: p.id, externalId: p.externalId, name: p.name ?? p.externalId, email: p.email, limits: p.sportsLimits, effective: await this.sportsLimitsOf(p), bets: bets.length, handle: stake, playerNet: paid - settled });
    }
    return rows.sort((a, b) => b.limits.at - a.limits.at);
  }
  private sportsLegKey = (l: { fid: string; mid: string; side: string }) => `${l.fid}|${l.mid}:${l.side}`;
  /** what the betslip shows for a bet: money in the bet's currency units */
  private sportsPublic(b: SportsBet) {
    return {
      id: b.id, at: b.createdAt, currency: b.currency, stake: b.stake / MICRO, dec: b.dec, boost: b.boost, sgp: b.sgp, status: b.status, settledAt: b.settledAt, paid: b.paid / MICRO,
      legs: b.legs.map((l) => ({ ...l, key: this.sportsLegKey(l) })),
      results: b.results,
    };
  }
  /** the last 15 minutes of real bets on a game, for the chart's "+$25" bubbles: which side and how much (no names) */
  private async sportsRecentBets(f: FeedFixture) {
    const since = this.now() - 15 * 60_000;
    const fx = (await this.settings()).fxToUsd;
    const recent = ((await this.store.list('sportsBets', { limit: 300, desc: true })) as SportsBet[]).filter((b) => b.createdAt >= since);
    const out: { id: string; at: number; i: number; usd: number }[] = [];
    for (const b of recent) {
      const l = b.legs.find((x) => x.fid === f.id && /^[had]$/.test(x.side));
      if (!l) continue;
      const i = l.side === 'h' ? 0 : l.side === 'd' ? 1 : f.chance.length === 3 ? 2 : 1;
      out.push({ id: b.id, at: b.createdAt, i, usd: Math.max(1, Math.round(((b.stake * (fx[b.currency] ?? 1)) / MICRO))) });
    }
    return out;
  }
  /** can this player bet real balance on sports (the demo asks before it shows a real balance) */
  async sportsAccess(operatorId: string, externalId: string) {
    const p = await this.store.get('players', `${operatorId}:${externalId}`);
    return { real: !!p?.email && (await this.sportsMayBet(p)) };
  }
  /**
   * Place a sports bet: every leg is priced again from the feed now. A price that moved is taken or refused by the
   * player's setting (accept: never, higher, any); refused, nothing is placed and the new prices come back.
   */
  async sportsPlace(operatorId: string, externalId: string, a: { currency?: string; stake?: number; accept?: string; legs?: { fid?: string; mid?: string; side?: string; price?: number; offer?: string }[] }) {
    const op = await this.operator(operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const pid = `${operatorId}:${externalId}`;
    const p0 = await this.player(pid);
    if (!p0.email) throw new PlatformError('UNAUTHORIZED', 'Sign in to bet');
    if (!(await this.sportsMayBet(p0))) throw new PlatformError('FORBIDDEN', 'Sports betting opens soon');
    if (p0.blocked) throw new PlatformError('PLAYER_BLOCKED');
    const currency = String(a.currency ?? 'USDT');
    if (!op.currencies.includes(currency)) throw new PlatformError('BAD_REQUEST', 'currency not available');
    const raw = Array.isArray(a.legs) ? a.legs.slice(0, 13) : [];
    if (!raw.length) throw new PlatformError('BAD_REQUEST', 'Add a pick first');
    if (raw.length > 12) throw new PlatformError('BAD_REQUEST', 'A parlay can have up to 12 legs');
    const stake = Math.round(Number(a.stake) * MICRO);
    if (!(stake > 0)) throw new PlatformError('BAD_REQUEST', 'Enter a stake');
    const fx = (await this.settings()).fxToUsd[currency] ?? 1;
    const stakeUsd = stake * fx;
    // the house rules narrowed by this player's own limits (Player 360 → Sportsbook limits)
    const lim = await this.sportsLimitsOf(p0);
    if (lim.blocked) throw new PlatformError('FORBIDDEN', 'Sports betting isn’t available on your account. Contact support if you think this is wrong');
    if (raw.length > 1 && !lim.parlays) throw new PlatformError('FORBIDDEN', 'Parlays aren’t available on your account. Bet your picks as singles');
    const cur = (usd: number, up = false) => (up ? Math.ceil((usd / fx) * 100) : Math.floor((usd / fx) * 100)) / 100;
    if (stakeUsd / MICRO < lim.minStakeUsd * 0.98) throw new PlatformError('LIMIT_EXCEEDED', `The smallest stake is ${cur(lim.minStakeUsd, true).toLocaleString('en-US')} ${currency}`);
    if (stakeUsd / MICRO > lim.maxStakeUsd * 1.0001) throw new PlatformError('LIMIT_EXCEEDED', `The most you can stake on this bet is ${cur(lim.maxStakeUsd).toLocaleString('en-US')} ${currency}`);
    const accept = a.accept === 'any' || a.accept === 'never' ? a.accept : 'higher';
    const legs: SportsLeg[] = [];
    const changed: { fid: string; mid: string; side: string; price: number }[] = [];
    const gone: { fid: string; mid: string; side: string; why: 'gone' | 'final' | 'offer' | 'paused' }[] = [];
    const seen = new Set<string>();
    const offerLegs: string[] = [];
    for (const r of raw) {
      const fid = String(r.fid ?? ''), mid = String(r.mid ?? ''), side = String(r.side ?? '');
      const hit = this.sportsOutcome(fid, mid, side);
      const f = hit?.f;
      // a pick that can't be taken is named back to the slip (which marks it), not one message for the whole bet
      if (!f) {
        gone.push({ fid, mid, side, why: 'gone' });
        continue;
      }
      if (f.status === 'final') {
        gone.push({ fid, mid, side, why: 'final' });
        continue;
      }
      const m = hit.m, o = hit.o;
      if (!m || !o) {
        gone.push({ fid, mid, side, why: 'offer' });
        continue;
      }
      if (m.suspended) {
        gone.push({ fid, mid, side, why: 'paused' });
        continue;
      }
      if (f.status === 'live' && !lim.live) throw new PlatformError('FORBIDDEN', 'Live betting isn’t available on your account. Bet before the game starts');
      if (seen.has(`${fid}|${mid}`)) throw new PlatformError('BAD_REQUEST', 'Two picks from one market can’t go in the same bet');
      seen.add(`${fid}|${mid}`);
      const asked = Number(r.price);
      // a More picks boost the player accepted: its boosted price, held for them (checked here, never taken from the page)
      const off = r.offer ? this.offers.get(String(r.offer)) : undefined;
      const boosted = !!(off && off.pid === pid && off.acceptedAt && !off.used && this.now() <= (off.until ?? 0) && off.fid === fid && off.mid === mid && off.side === side);
      if (r.offer && !boosted) throw new PlatformError('BAD_REQUEST', 'That boost has gone. Take the pick off and add it again at its normal price');
      if (boosted) offerLegs.push(off!.id);
      else if (o.price !== asked && !(accept === 'any' || (accept === 'higher' && o.price > asked))) changed.push({ fid, mid, side, price: o.price });
      const lg = SPORT_LEAGUES.find((l) => l.id === f.league);
      legs.push({ fid, mid, side, line: o.line, price: boosted ? off!.price : o.price, label: o.label, market: m.name, match: hit.fu ? `${hit.fu.leagueName} ${hit.fu.name}` : `${f.away.name} ${f.sport === 'soccer' ? 'v' : '@'} ${f.home.name}`, sport: lg?.sport ?? f.sport, start: f.start, ...(o.ref ? { ref: o.ref } : {}) });
    }
    if (gone.length) return { placed: false as const, changed, gone };
    if (changed.length) return { placed: false as const, changed };
    // same game parlays priced by OpticOdds' parlay pricer where it can (else the flat cut per extra leg)
    const sgp = await this.sportsSgpOf(legs);
    const { dec, boost } = parlayDecOf(legs, sgp);
    // the most one bet can pay (set in Sports → Performance)
    // a boosted pick: the stake is capped, and the boost is used up by this bet
    if (offerLegs.length) {
      // each boost carries its own cap (lower on long shots); the tightest one counts
      const rules = await this.sportsRules();
      const capUsd = Math.min(...offerLegs.map((id) => this.offers.get(id)?.capUsd ?? rules.offerMaxStakeUsd));
      if (stakeUsd / MICRO > capUsd * 1.0001) throw new PlatformError('LIMIT_EXCEEDED', `The most you can stake on a boosted pick is ${(Math.floor((capUsd / fx) * 100) / 100).toLocaleString('en-US')} ${currency}`);
      for (const id of offerLegs) this.offers.set(id, { ...this.offers.get(id)!, used: true });
      await this.offerDayAdd(pid, offerLegs.length);
    }
    const { maxPayoutUsd } = lim;
    if ((stakeUsd / MICRO) * dec > maxPayoutUsd) {
      const most = Math.floor((maxPayoutUsd / dec / fx) * 100) / 100;
      throw new PlatformError('LIMIT_EXCEEDED', `The most one bet can pay is $${maxPayoutUsd.toLocaleString('en-US')}. Lower the stake to ${most.toLocaleString('en-US')} ${currency} or less`);
    }
    return this.withLock('sports:' + pid, async () => {
      const p = await this.player(pid);
      const round: Round = {
        id: 'rnd_' + randomHex(12), operatorId: op.id, playerId: p.id, sessionId: 'sports', gameId: SPORTS_GAME_ID, mode: 'base', playMode: 'real', currency,
        bet: stake, stake, win: 0, payoutX: 0, bookId: 0, rtpVariant: '', serverSeedHash: '', clientSeed: '', nonce: 0, ticket: 0, status: 'open', tags: ['sports', legs.length > 1 ? 'parlay' : 'single'], createdAt: this.now(),
      };
      await this.store.put('rounds', round);
      const w = this.wallet(op);
      const betCall: WalletCall = { txId: `${round.id}:bet`, roundId: round.id, gameId: SPORTS_GAME_ID, sessionId: 'sports', currency, amount: stake, type: 'bet' };
      let balance: Micros;
      try {
        balance = await w.debit(op, p, betCall);
        await this.tx(betCall, op, p, 'ok', balance);
      } catch (e) {
        const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
        await this.tx(betCall, op, p, 'failed', undefined, code);
        if (code === 'WALLET_ERROR') {
          const rb: WalletCall = { ...betCall, txId: `${round.id}:rb`, type: 'rollback', refTxId: betCall.txId };
          try {
            await this.tx(rb, op, p, 'ok', await w.rollback(op, p, rb));
          } catch {
            await this.tx(rb, op, p, 'pending');
          }
          round.status = 'rolledBack';
        } else round.status = 'failed';
        round.error = code;
        await this.store.put('rounds', round);
        throw e;
      }
      round.status = 'debited';
      await this.store.put('rounds', round);
      const bet: SportsBet = { id: 'sb_' + randomHex(10), operatorId: op.id, playerId: p.id, roundId: round.id, currency, stake, legs, dec: Math.round(dec * 10_000) / 10_000, boost: boost > 1 ? boost : undefined, ...(Object.keys(sgp).length ? { sgp } : {}), status: 'open', results: {}, paid: 0, createdAt: this.now() };
      await this.store.put('sportsBets', bet);
      await this.audit(`player:${p.id}`, 'sports.bet', bet.id, { stake: stake / MICRO, currency, legs: legs.length, dec: bet.dec });
      await this.tickerAdd(bet, p, lim.maxStakeUsd);
      return { placed: true as const, bet: this.sportsPublic(bet), balance };
    });
  }
  /** close a sports bet's round: pay what's due (nothing on a loss) and let races, VIP and missions count it */
  private async sportsClose(b: SportsBet, status: SportsBet['status'], pay: Micros) {
    const op = await this.operator(b.operatorId);
    const p = await this.player(b.playerId);
    const round = await this.store.get('rounds', b.roundId);
    if (!round || round.status !== 'debited') return null;
    let balance: Micros | undefined;
    if (pay > 0) {
      const winCall: WalletCall = { txId: `${round.id}:win`, roundId: round.id, gameId: SPORTS_GAME_ID, sessionId: 'sports', currency: b.currency, amount: pay, type: 'win' };
      try {
        balance = await this.wallet(op).credit(op, p, winCall);
        await this.tx(winCall, op, p, 'ok', balance);
      } catch (e) {
        // the retry job pays it when the wallet answers, and closes the round then
        await this.tx(winCall, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
        await this.store.put('rounds', { ...round, win: pay, payoutX: pay / round.stake, error: 'WIN_PENDING' });
        await this.store.put('sportsBets', { ...b, status, paid: pay, settledAt: this.now() });
        await this.tickerSettle(b, status, pay);
        return null;
      }
    }
    const closed: Round = { ...round, win: pay, payoutX: Math.round((pay / round.stake) * 10_000) / 10_000, status: 'closed', closedAt: this.now() };
    await this.store.put('rounds', closed);
    await this.store.put('sportsBets', { ...b, status, paid: pay, settledAt: this.now() });
    await this.tickerSettle(b, status, pay);
    for (const l of this.listeners) l({ type: 'round', round: closed });
    return balance ?? null;
  }
  /** settle what has finished: a lost leg loses the bet; every leg in, it pays (pushed legs drop out of the price) */
  private async sportsSettleOne(b0: SportsBet) {
    return this.withLock('sports:' + b0.playerId, async () => {
      const b = await this.store.get('sportsBets', b0.id);
      if (!b || b.status !== 'open') return false;
      const feed = this.sportsFeedNow();
      const results = { ...b.results };
      for (const l of b.legs) {
        const k = this.sportsLegKey(l);
        if (results[k]) continue;
        const f = feed.fixture(l.fid);
        if (feed instanceof OpticFeed) {
          // OpticOdds grades the pick once the game is over (or gone from the board well after it started)
          const over = f ? f.status === 'final' : this.now() > l.start + 4 * 3_600_000;
          if (!over || !l.ref) continue;
          const r = await feed.grade(l.fid, l.ref).catch(() => null);
          if (r) results[k] = r;
          continue;
        }
        if (!f || f.status !== 'final') continue;
        const r = settlePick(f, l.mid, l.side, l.line);
        if (r) results[k] = r;
      }
      const rs = b.legs.map((l) => results[this.sportsLegKey(l)]);
      const next = { ...b, results };
      if (rs.includes('lost')) await this.sportsClose(next, 'lost', 0);
      else if (rs.every(Boolean)) {
        const live = b.legs.filter((l) => results[this.sportsLegKey(l)] !== 'push');
        if (!live.length) await this.sportsClose(next, 'push', b.stake);
        else {
          const d = 1 + (legsDec(live, b.sgp) - 1) * (b.boost ?? 1);
          await this.sportsClose(next, 'won', Math.round(b.stake * d));
        }
      } else {
        if (Object.keys(results).length !== Object.keys(b.results).length) await this.store.put('sportsBets', next);
        return false;
      }
      return true;
    });
  }
  /** the server's sweep: settle every open sports bet whose games are over (run on a timer, and when a player looks) */
  async sportsSettle() {
    const open = (await this.store.list('sportsBets', { where: { status: 'open' } as Partial<SportsBet>, limit: 1000, desc: false })) as SportsBet[];
    let settled = 0;
    for (const b of open) if (await this.sportsSettleOne(b).catch(() => false)) settled++;
    return { open: open.length - settled, settled };
  }
  /** a player's sports bets, newest first, after settling any that are due */
  async sportsMyBets(operatorId: string, externalId: string) {
    const pid = `${operatorId}:${externalId}`;
    const mine = (await this.store.list('sportsBets', { where: { playerId: pid } as Partial<SportsBet>, limit: 500 })) as SportsBet[];
    for (const b of mine) if (b.status === 'open') await this.sportsSettleOne(b).catch(() => false);
    const now = (await this.store.list('sportsBets', { where: { playerId: pid } as Partial<SportsBet>, limit: 500 })) as SportsBet[];
    return now.sort((x, y) => y.createdAt - x.createdAt).map((b) => this.sportsPublic(b));
  }
  /** what cash out pays for an open bet now, or null when it can't be cashed out (a price paused, a game over) */
  private sportsCashNow(b: SportsBet) {
    const now: number[] = [];
    for (const l of b.legs) {
      const r = b.results[this.sportsLegKey(l)];
      if (r === 'lost') return null;
      if (r) continue;
      const hit = this.sportsOutcome(l.fid, l.mid, l.side);
      const f = hit?.f, m = hit?.m, o = hit?.o;
      if (!f || !m || !o || m.suspended || f.status === 'final') return null;
      now.push(o.price);
    }
    return cashValueOf(b.stake / MICRO, b.dec, now);
  }
  /** cash out at today's value; if it moved more than a cent from what the player saw, the new value comes back instead */
  async sportsCashout(operatorId: string, externalId: string, betId: string, seen: number) {
    const pid = `${operatorId}:${externalId}`;
    const p = await this.player(pid);
    if (!(await this.sportsMayBet(p))) throw new PlatformError('FORBIDDEN', 'Sports betting opens soon');
    return this.withLock('sports:' + pid, async () => {
      const b = await this.store.get('sportsBets', String(betId));
      if (!b || b.playerId !== pid) throw new PlatformError('NOT_FOUND', 'bet');
      if (b.status !== 'open') throw new PlatformError('BAD_REQUEST', 'That bet has already settled');
      const value = this.sportsCashNow(b);
      if (value === null) throw new PlatformError('BAD_REQUEST', 'Cash out is paused for a moment');
      if (Math.abs(value - Number(seen)) > 0.01) return { cashed: false as const, value };
      const balance = await this.sportsClose(b, 'cashout', Math.round(value * MICRO));
      const after = (await this.store.get('sportsBets', b.id))!;
      return { cashed: true as const, bet: this.sportsPublic(after), balance };
    });
  }
  /** back office: mark a player as a staff test account (left out of reports and marketing; can bet in the Sports demo) */
  async setPlayerTest(id: string, on: boolean, actor: string) {
    const p = await this.player(id);
    await this.store.put('players', { ...p, test: on || undefined });
    this.nameIndex = undefined as never;
    await this.audit(actor, on ? 'player.testOn' : 'player.testOff', id, {});
    return { test: on };
  }
  /**
   * Back office → Sports → Performance: handle, payouts, GGR and hold over a period; open bets and what they could
   * cost (liability); by sport, league and market; the biggest games, wins and open bets. Money in USD.
   */
  async sportsStats(q: { days?: number; tests?: boolean } = {}) {
    const days = Math.min(3650, Math.max(1, Number(q.days) || 30));
    const from = this.now() - days * DAY;
    const fx = (await this.settings()).fxToUsd;
    const all = (await this.store.list('sportsBets', { limit: 100_000, desc: true })) as SportsBet[];
    const tests = new Set<string>();
    if (!q.tests) for (const p of (await this.store.list('players', { limit: 1_000_000 })) as Player[]) if (p.test || p.sportsTest) tests.add(p.id);
    const usd = (b: SportsBet, m: number) => (m * (fx[b.currency] ?? 1)) / MICRO;
    const inRange = all.filter((b) => b.createdAt >= from && !tests.has(b.playerId) && b.status !== 'void');
    const open = all.filter((b) => b.status === 'open' && !tests.has(b.playerId));
    const settled = inRange.filter((b) => b.status !== 'open');
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const sum = (xs: SportsBet[], f: (b: SportsBet) => number) => xs.reduce((a, b) => a + f(b), 0);
    const stake = (b: SportsBet) => usd(b, b.stake);
    const paid = (b: SportsBet) => usd(b, b.paid);
    const liab = (b: SportsBet) => usd(b, b.stake) * b.dec;
    const live = (b: SportsBet) => b.legs.some((l) => l.start <= b.createdAt);
    type Row = { key: string; name: string; bets: number; handle: number; paid: number; ggr: number; open: number; liability: number };
    const roll = (keyOf: (b: SportsBet) => { key: string; name: string }[]) => {
      const m = new Map<string, Row>();
      const add = (b: SportsBet, isOpen: boolean) => {
        for (const k of keyOf(b)) {
          const r = m.get(k.key) ?? { key: k.key, name: k.name, bets: 0, handle: 0, paid: 0, ggr: 0, open: 0, liability: 0 };
          if (isOpen) {
            r.open += 1;
            r.liability += liab(b);
          } else {
            r.bets += 1;
            r.handle += stake(b);
            if (b.status !== 'open') {
              r.paid += paid(b);
              r.ggr += stake(b) - paid(b);
            }
          }
          m.set(k.key, r);
        }
      };
      for (const b of inRange) add(b, false);
      for (const b of open) add(b, true);
      return [...m.values()].map((r) => ({ ...r, handle: r2(r.handle), paid: r2(r.paid), ggr: r2(r.ggr), liability: r2(r.liability), hold: r.handle ? Math.round((r.ggr / r.handle) * 1000) / 10 : 0 })).sort((a, b) => b.handle + b.liability - (a.handle + a.liability));
    };
    const uniq = <T,>(xs: T[], k: (x: T) => string) => [...new Map(xs.map((x) => [k(x), x])).values()];
    const leagueName = (fid: string, sport: string) => {
      const lid = fid.split('-')[0] ?? '';
      return SPORT_LEAGUES.find((l) => l.id === lid)?.name ?? sport;
    };
    const handle = sum(inRange, stake), settledHandle = sum(settled, stake), payouts = sum(settled, paid);
    const players = new Set(inRange.map((b) => b.playerId));
    const names = new Map<string, string>();
    for (const id of new Set([...inRange, ...open].map((b) => b.playerId))) {
      const p = await this.store.get('players', id);
      names.set(id, p?.name ?? p?.externalId ?? id);
    }
    const betRow = (b: SportsBet) => ({ id: b.id, player: names.get(b.playerId) ?? '', playerId: b.playerId, at: b.createdAt, status: b.status, legs: b.legs.length, title: b.legs.length === 1 ? `${b.legs[0]!.label} · ${b.legs[0]!.market}` : `${b.legs.length}-leg parlay`, match: b.legs.length === 1 ? b.legs[0]!.match : b.legs.map((l) => l.match).slice(0, 3).join(', '), stake: r2(stake(b)), paid: r2(paid(b)), toWin: r2(liab(b)), dec: b.dec });
    return {
      days, tests: !!q.tests,
      totals: {
        bets: inRange.length, players: players.size, handle: r2(handle), settledHandle: r2(settledHandle), payouts: r2(payouts), ggr: r2(settledHandle - payouts),
        hold: settledHandle ? Math.round(((settledHandle - payouts) / settledHandle) * 1000) / 10 : 0,
        avgStake: inRange.length ? r2(handle / inRange.length) : 0,
        open: open.length, openStake: r2(sum(open, stake)), liability: r2(sum(open, liab)),
        cashouts: settled.filter((b) => b.status === 'cashout').length, cashoutPaid: r2(sum(settled.filter((b) => b.status === 'cashout'), paid)),
        parlayShare: inRange.length ? Math.round((inRange.filter((b) => b.legs.length > 1).length / inRange.length) * 100) : 0,
        liveShare: inRange.length ? Math.round((inRange.filter(live).length / inRange.length) * 100) : 0,
        won: settled.filter((b) => b.status === 'won').length, lost: settled.filter((b) => b.status === 'lost').length,
      },
      bySport: roll((b) => uniq(b.legs, (l) => l.sport).map((l) => ({ key: l.sport, name: SPORT_LIST.find((x) => x.id === l.sport)?.name ?? l.sport }))),
      byLeague: roll((b) => uniq(b.legs, (l) => l.fid.split('-')[0] ?? '').map((l) => ({ key: l.fid.split('-')[0] ?? l.sport, name: leagueName(l.fid, l.sport) }))).slice(0, 20),
      byMarket: roll((b) => (b.legs.length > 1 ? [{ key: 'parlay', name: new Set(b.legs.map((l) => l.fid)).size === 1 ? 'Same game parlays' : 'Parlays' }] : [{ key: b.legs[0]!.market, name: b.legs[0]!.market }])).slice(0, 15),
      games: roll((b) => uniq(b.legs, (l) => l.fid).map((l) => ({ key: l.fid, name: l.match }))).slice(0, 15),
      biggestWins: settled.filter((b) => b.status === 'won' || b.status === 'cashout').sort((a, b) => paid(b) - stake(b) - (paid(a) - stake(a))).slice(0, 10).map(betRow),
      openBets: [...open].sort((a, b) => liab(b) - liab(a)).slice(0, 25).map(betRow),
      latest: inRange.slice(0, 25).map(betRow),
    };
  }
  /** back office: let a player bet real balance in the sports demo, or stop them (players:write, audited) */
  async setSportsTest(id: string, on: boolean, actor: string) {
    const p = await this.player(id);
    await this.store.put('players', { ...p, sportsTest: on || undefined });
    await this.audit(actor, on ? 'player.sportsTestOn' : 'player.sportsTestOff', id, {});
    return { sportsTest: on };
  }
  /** back office, Sports → Waitlist: who asked to hear when Sports opens, newest first, and sign-ups per day (30 days) */
  async sportsWaitlist() {
    const now = this.now();
    const all = ((await this.store.list('players', { limit: 1_000_000 })) as Player[]).filter((p) => p.sportsNotifyAt && !p.deletedAt);
    const day = (t: number) => new Date(t).toISOString().slice(0, 10);
    const byDay: { day: string; n: number }[] = [];
    for (let i = 29; i >= 0; i--) byDay.push({ day: day(now - i * 86_400_000), n: 0 });
    const idx = new Map(byDay.map((d, i) => [d.day, i]));
    for (const p of all) {
      const i = idx.get(day(p.sportsNotifyAt!));
      if (i != null) byDay[i]!.n++;
    }
    const players = all
      .sort((a, b) => b.sportsNotifyAt! - a.sportsNotifyAt!)
      .map((p) => ({ id: p.id, name: p.name ?? p.externalId, email: p.email ?? '', at: p.sportsNotifyAt!, test: !!p.test }));
    return { total: players.length, today: byDay[29]!.n, week: byDay.slice(23).reduce((n, d) => n + d.n, 0), byDay, players };
  }
  /** Notify me: this player hears when Sports opens (a note in their timeline, and they're findable for that email) */
  async sportsNotify(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    if (!p.email) throw new PlatformError('UNAUTHORIZED', 'Sign up to hear when Sports opens');
    if (!p.sportsNotifyAt) {
      await this.store.put('players', { ...p, sportsNotifyAt: this.now() });
      await this.note(p.id, 'sports.notify', {});
    }
    return this.sportsInfo(operatorId, externalId);
  }

  // ---------------------------------------------------------------- Marketing → Traffic: tracked links, spend, results
  /** every tracked link, newest first */
  async links() {
    return ((await this.store.list('links', { limit: 5000 })) as TrackLink[]).sort((a, b) => b.createdAt - a.createdAt);
  }
  /** a new tracked link, or a change to one (its code never changes once made: it's in posts already) */
  async saveLink(input: Partial<TrackLink> & { code?: string }, actor: string) {
    const name = String(input.name ?? '').trim().slice(0, 60);
    if (!name) throw new PlatformError('BAD_REQUEST', 'Name the link, e.g. “Xmas giveaway tweet”');
    const channel = String(input.channel ?? '');
    if (!CHANNELS.some(([id]) => id === channel)) throw new PlatformError('BAD_REQUEST', 'Pick where it will be posted');
    let dest = String(input.dest ?? '/').trim() || '/';
    try {
      // a full address of our own site is fine: keep its path
      if (/^https?:\/\//i.test(dest)) dest = new URL(dest).pathname + new URL(dest).search;
    } catch {
      throw new PlatformError('BAD_REQUEST', 'Use a page of the site, e.g. / or /casino/originals');
    }
    if (!/^\/[\w\-/.?=&%]*$/.test(dest) || dest.startsWith('//') || dest.length > 160) throw new PlatformError('BAD_REQUEST', 'Use a page of the site, e.g. / or /casino/originals');
    if (input.id) {
      const cur = await this.store.get('links', String(input.id));
      if (!cur) throw new PlatformError('NOT_FOUND', 'link');
      const next = { ...cur, name, channel, dest };
      await this.store.put('links', next);
      await this.audit(actor, 'link.update', cur.id, { name, channel, dest });
      return next;
    }
    let id = String(input.code ?? '').trim().toLowerCase();
    if (id) {
      if (!/^[a-z0-9-]{3,24}$/.test(id)) throw new PlatformError('BAD_REQUEST', 'A custom code is 3 to 24 letters, numbers or dashes');
      if (await this.store.get('links', id)) throw new PlatformError('BAD_REQUEST', 'That code is taken');
    } else {
      // six characters with nothing that reads two ways (no 0/o, 1/l/i)
      const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
      do id = Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * abc.length)]).join('');
      while (await this.store.get('links', id));
    }
    const link: TrackLink = { id, name, channel, dest, createdAt: this.now(), by: actor, clicks: 0 };
    await this.store.put('links', link);
    await this.audit(actor, 'link.create', id, { name, channel, dest });
    return link;
  }
  async archiveLink(id: string, archived: boolean, actor: string) {
    const cur = await this.store.get('links', id);
    if (!cur) throw new PlatformError('NOT_FOUND', 'link');
    await this.store.put('links', { ...cur, archived });
    await this.audit(actor, archived ? 'link.archive' : 'link.restore', id, {});
    return { ok: true };
  }
  /**
   * Someone opened a tracked link: count the click (not link-preview robots), and say where to send them, with the
   * channel and the link's code on the address so their visit is credited to it. An unknown code goes to the home page.
   */
  async linkClick(code: string, meta: ReqMeta = {}) {
    const id = String(code ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
    const link = id ? await this.store.get('links', id) : undefined;
    if (!link) return { to: '/' };
    const bot = /bot|crawl|spider|preview|facebookexternalhit|embedly|slack|whatsapp|telegram|discord|skype|vkshare|pinterest|curl|wget|python|headless/i.test(meta.ua ?? '');
    if (!bot) {
      await this.withLock(`link:${id}`, async () => {
        const cur = (await this.store.get('links', id)) ?? link;
        const day = new Date(this.now()).toISOString().slice(0, 10);
        const days = { ...(cur.clickDays ?? {}) };
        days[day] = (days[day] ?? 0) + 1;
        const keep = new Date(this.now() - 120 * 86_400_000).toISOString().slice(0, 10);
        for (const k of Object.keys(days)) if (k < keep) delete days[k];
        await this.store.put('links', { ...cur, clicks: cur.clicks + 1, clickDays: days, lastClickAt: this.now() });
      });
    }
    const sep = link.dest.includes('?') ? '&' : '?';
    return { to: `${link.dest}${sep}utm_source=${encodeURIComponent(link.channel)}&utm_medium=link&utm_campaign=${encodeURIComponent(link.id)}` };
  }
  /** spend in the last `days` days, newest first */
  async spendList(days = 90) {
    return ((await this.store.list('spend', { from: this.now() - days * 86_400_000, limit: 5000 })) as SpendEntry[]).sort((a, b) => b.at - a.at);
  }
  async addSpend(input: Partial<SpendEntry>, actor: string) {
    const amountUsd = Math.round(Number(input.amountUsd) * 100) / 100;
    if (!(amountUsd > 0 && amountUsd <= 10_000_000)) throw new PlatformError('BAD_REQUEST', 'Enter what was spent, in dollars');
    const channel = String(input.channel ?? '');
    if (!CHANNELS.some(([id]) => id === channel)) throw new PlatformError('BAD_REQUEST', 'Pick the channel the money went on');
    const linkId = input.linkId ? String(input.linkId) : undefined;
    if (linkId && !(await this.store.get('links', linkId))) throw new PlatformError('BAD_REQUEST', 'That link doesn’t exist');
    const at = Number(input.at) || this.now();
    const e: SpendEntry = { id: randomId('sp_'), at, channel, ...(linkId ? { linkId } : {}), amountUsd, note: String(input.note ?? '').trim().slice(0, 140), by: actor, createdAt: this.now() };
    await this.store.put('spend', e);
    await this.audit(actor, 'spend.add', e.id, { channel, amountUsd, linkId, note: e.note });
    return e;
  }
  async deleteSpend(id: string, actor: string) {
    const e = await this.store.get('spend', id);
    if (!e) throw new PlatformError('NOT_FOUND', 'spend');
    await this.store.del('spend', id);
    await this.audit(actor, 'spend.delete', id, { channel: e.channel, amountUsd: e.amountUsd, note: e.note });
    return { ok: true };
  }
  /**
   * Where players came from, and what they were worth: every channel (tracked links, referring sites, Refer-A-Friend,
   * affiliates, direct) and every tracked link, over the last `days` days. Visitors are browsers that first landed in
   * the period; sign-ups and first deposits are theirs; deposits and casino profit are those players' totals so far.
   */
  async trafficReport(q: { days?: number } = {}) {
    const days = Math.min(365, Math.max(1, Math.round(q.days ?? 30)));
    const now = this.now();
    const from = now - days * 86_400_000;
    const fromDay = new Date(from).toISOString().slice(0, 10);
    const links = await this.links();
    const byLink = new Map(links.map((l) => [l.id, l]));
    const visitors = ((await this.store.list('visitors', { from, limit: 2_000_000 })) as Visitor[]).filter((v) => v.firstAt >= from);
    const profs = new Map(((await this.store.list('profiles', { limit: 200_000 })) as PlayerProfile[]).map((x) => [x.id, x]));
    const spend = await this.spendList(days);
    type Row = { key: string; label: string; clicks: number; visitors: number; signups: number; ftds: number; depositsUsd: number; ngrUsd: number; spendUsd: number; players: Set<string>; ftdSet: Set<string> };
    const mk = (key: string, label: string): Row => ({ key, label, clicks: 0, visitors: 0, signups: 0, ftds: 0, depositsUsd: 0, ngrUsd: 0, spendUsd: 0, players: new Set(), ftdSet: new Set() });
    const chans = new Map<string, Row>();
    const lrows = new Map<string, Row>(links.map((l) => [l.id, mk(l.id, l.name)]));
    const credit = (r: Row, v: Visitor) => {
      r.visitors++;
      if (!v.signupAt || !v.playerId || r.players.has(v.playerId)) return;
      r.players.add(v.playerId);
      r.signups++;
      const pr = profs.get(v.playerId);
      if (pr?.deposits.firstAt) {
        r.ftdSet.add(v.playerId);
        r.ftds++;
      }
      r.depositsUsd += pr?.deposits.usd ?? 0;
      r.ngrUsd += pr ? pr.play.stakeUsd - pr.play.wonUsd - (pr.bonusUsd ?? 0) : 0;
    };
    for (const v of visitors) {
      const link = v.campaign ? byLink.get(v.campaign) : undefined;
      const ch = link ? { key: link.channel, label: channelName(link.channel) } : v.mail ? { key: 'email', label: 'Email' } : channelOf(v.source, v.referrer);
      const row = chans.get(ch.key) ?? mk(ch.key, ch.label);
      chans.set(ch.key, row);
      credit(row, v);
      if (link) credit(lrows.get(link.id)!, v);
    }
    for (const l of links) {
      const c = Object.entries(l.clickDays ?? {}).reduce((t: number, [d, n]) => t + (d >= fromDay ? Number(n) : 0), 0);
      lrows.get(l.id)!.clicks = c;
      const row = chans.get(l.channel) ?? mk(l.channel, channelName(l.channel));
      row.clicks += c;
      if (c) chans.set(l.channel, row);
    }
    for (const e of spend) {
      const row = chans.get(e.channel) ?? mk(e.channel, channelName(e.channel));
      row.spendUsd += e.amountUsd;
      chans.set(e.channel, row);
      if (e.linkId && lrows.has(e.linkId)) lrows.get(e.linkId)!.spendUsd += e.amountUsd;
    }
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const out = (r: Row) => ({
      key: r.key, label: r.label, clicks: r.clicks, visitors: r.visitors, signups: r.signups, ftds: r.ftds,
      depositsUsd: r2(r.depositsUsd), ngrUsd: r2(r.ngrUsd), spendUsd: r2(r.spendUsd),
      /** what each first deposit cost */
      cpaUsd: r.spendUsd && r.ftds ? r2(r.spendUsd / r.ftds) : null,
      /** casino profit back for every dollar spent (1 = broke even) */
      returnX: r.spendUsd ? Math.round((r.ngrUsd / r.spendUsd) * 100) / 100 : null,
    });
    const channels = [...chans.values()].map(out).sort((a, b) => b.ftds - a.ftds || b.signups - a.signups || b.visitors - a.visitors || b.clicks - a.clicks);
    const linkRows = links.map((l) => ({ ...out(lrows.get(l.id)!), id: l.id, name: l.name, channel: l.channel, channelLabel: channelName(l.channel), dest: l.dest, createdAt: l.createdAt, archived: !!l.archived, totalClicks: l.clicks, lastClickAt: l.lastClickAt ?? null }));
    const sum = (k: 'visitors' | 'signups' | 'ftds' | 'depositsUsd' | 'ngrUsd' | 'spendUsd' | 'clicks') => r2(channels.reduce((t, c) => t + c[k], 0));
    const totals = { clicks: sum('clicks'), visitors: sum('visitors'), signups: sum('signups'), ftds: sum('ftds'), depositsUsd: sum('depositsUsd'), ngrUsd: sum('ngrUsd'), spendUsd: sum('spendUsd') };
    return { days, from, channels, links: linkRows, spend, totals };
  }

  // ---------------------------------------------------------------- Marketing → Refer-A-Friend (back office)
  /**
   * How Refer-A-Friend is doing: who refers, how many friends joined and deposited, what those friends are worth to
   * the casino, and the commission earned and paid. Commission is the same as the player sees: their friends'
   * real-money wagers times the rate.
   */
  async referralReport() {
    const now = this.now();
    const players = ((await this.store.list('players', { limit: 1_000_000 })) as Player[]).filter((p) => !p.deletedAt);
    const byId = new Map(players.map((p) => [p.id, p]));
    const profs = new Map(((await this.store.list('profiles', { limit: 200_000 })) as PlayerProfile[]).map((x) => [x.id, x]));
    const rate = (await this.promos()).refRate;
    type Ref = { id: string; name: string; friends: number; deposited: number; depositsUsd: number; ngrUsd: number; wageredUsd: number; commissionUsd: number; paidUsd: number; invites: number; lastJoinAt: number };
    const refs = new Map<string, Ref>();
    const friends: { id: string; name: string; referrer: string; referrerName: string; joinedAt: number; depositsUsd: number; deposited: boolean; ngrUsd: number; lastSeenAt: number | null }[] = [];
    for (const f of players) {
      if (!f.referredBy) continue;
      const by = byId.get(f.referredBy);
      if (!by) continue;
      const pr = profs.get(f.id);
      const wageredUsd = await this.wageredUsd(f.id);
      const r = refs.get(by.id) ?? { id: by.id, name: by.name ?? by.externalId, friends: 0, deposited: 0, depositsUsd: 0, ngrUsd: 0, wageredUsd: 0, commissionUsd: 0, paidUsd: by.refPaidUsd ?? 0, invites: (by.invites ?? []).length, lastJoinAt: 0 };
      r.friends++;
      if (pr?.deposits.firstAt) r.deposited++;
      r.depositsUsd += pr?.deposits.usd ?? 0;
      const ngr = pr ? pr.play.stakeUsd - pr.play.wonUsd - (pr.bonusUsd ?? 0) : 0;
      r.ngrUsd += ngr;
      r.wageredUsd += wageredUsd;
      r.commissionUsd += wageredUsd * rate;
      r.lastJoinAt = Math.max(r.lastJoinAt, f.referredAt ?? f.createdAt);
      refs.set(by.id, r);
      friends.push({ id: f.id, name: f.name ?? f.externalId, referrer: by.id, referrerName: by.name ?? by.externalId, joinedAt: f.referredAt ?? f.createdAt, depositsUsd: Math.round((pr?.deposits.usd ?? 0) * 100) / 100, deposited: !!pr?.deposits.firstAt, ngrUsd: Math.round(ngr * 100) / 100, lastSeenAt: f.lastSeenAt ?? null });
    }
    // invites sent from the Refer page, and visits that came through a friend's link
    const invites = players.reduce((t, p) => t + (p.invites ?? []).length, 0);
    const invitesOpened = players.reduce((t, p) => t + (p.invites ?? []).filter((i) => i.openedAt).length, 0);
    const since = now - 30 * 86_400_000;
    const visits30 = ((await this.store.list('visitors', { from: since, limit: 2_000_000 })) as Visitor[]).filter((v) => v.firstAt >= since && v.source === 'refer-a-friend').length;
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const referrers = [...refs.values()].map((r) => ({ ...r, depositsUsd: r2(r.depositsUsd), ngrUsd: r2(r.ngrUsd), wageredUsd: r2(r.wageredUsd), commissionUsd: r2(r.commissionUsd), paidUsd: r2(r.paidUsd) })).sort((a, b) => b.ngrUsd - a.ngrUsd || b.friends - a.friends);
    const t = (k: 'friends' | 'deposited' | 'depositsUsd' | 'ngrUsd' | 'commissionUsd' | 'paidUsd') => r2(referrers.reduce((a, r) => a + r[k], 0));
    return {
      rate,
      totals: { referrers: referrers.length, friends: t('friends'), deposited: t('deposited'), depositsUsd: t('depositsUsd'), ngrUsd: t('ngrUsd'), commissionUsd: t('commissionUsd'), paidUsd: t('paidUsd'), invites, invitesOpened, visits30 },
      referrers,
      friends: friends.sort((a, b) => b.joinedAt - a.joinedAt).slice(0, 500),
    };
  }

  // ---------------------------------------------------------------- Marketing → Emails → Results
  /** the open pixel loaded: count the open (the first one is the open time; a click without one counts as opened too) */
  async mailOpened(id: string) {
    const key = String(id ?? '').replace(/[^\w-]/g, '').slice(0, 40);
    const m = key ? await this.store.get('mails', key) : undefined;
    if (!m) return { ok: false };
    const now = this.now();
    await this.withLock(`mail:${key}`, async () => {
      const cur = (await this.store.get('mails', key)) ?? m;
      const first = !cur.openAt;
      await this.store.put('mails', { ...cur, opens: cur.opens + 1, openAt: cur.openAt ?? now, lastAt: now });
      if (first) await this.note(cur.playerId, 'email.opened', { template: cur.template, mailId: cur.id }).catch(() => undefined);
    });
    return { ok: true };
  }
  /**
   * The button in an email was clicked: count it, and say where to go: only ever a page of our own site, with the
   * email on the address (utm) so the visit is credited to it.
   */
  async mailClicked(id: string, u: string) {
    const key = String(id ?? '').replace(/[^\w-]/g, '').slice(0, 40);
    const site = (this.opts.publicUrl ?? '').replace(/\/$/, '');
    let path = '/';
    try {
      const url = new URL(String(u ?? '/'), site || 'https://x.invalid');
      // our own site only (no sending people elsewhere through our address)
      if (!site || url.origin === new URL(site).origin) path = url.pathname + url.search;
    } catch {
      path = '/';
    }
    const m = key ? await this.store.get('mails', key) : undefined;
    if (!m) return { to: path };
    const now = this.now();
    await this.withLock(`mail:${key}`, async () => {
      const cur = (await this.store.get('mails', key)) ?? m;
      const first = !cur.clickAt;
      await this.store.put('mails', { ...cur, clicks: cur.clicks + 1, clickAt: cur.clickAt ?? now, openAt: cur.openAt ?? now, opens: cur.opens || 1, lastAt: now });
      if (first) await this.note(cur.playerId, 'email.clicked', { template: cur.template, mailId: cur.id }).catch(() => undefined);
    });
    const sep = path.includes('?') ? '&' : '?';
    return { to: `${path}${sep}utm_source=email&utm_medium=email&utm_campaign=${encodeURIComponent(m.template)}&em=${encodeURIComponent(m.id)}` };
  }
  /**
   * Every email over the last `days` days: how many went out, were opened and clicked, and what the players did in the
   * 7 days after opening (deposited, played): the money each email brought in. Plus the latest sends, one by one.
   */
  async emailResults(q: { days?: number; template?: string } = {}) {
    const days = Math.min(90, Math.max(1, Math.round(q.days ?? 30)));
    const now = this.now();
    const from = now - days * 86_400_000;
    const AFTER = 7 * 86_400_000;
    let mails = ((await this.store.list('mails', { from, limit: 50_000 })) as MailSend[]).filter((m) => m.at >= from);
    if (q.template) mails = mails.filter((m) => m.template === q.template);
    // what each player did after an email: their deposits and real-money rounds from the first open on
    const byPlayer = new Map<string, MailSend[]>();
    for (const m of mails) if (m.openAt) byPlayer.set(m.playerId, [...(byPlayer.get(m.playerId) ?? []), m]);
    type After = { deposits: number; depositsUsd: number; rounds: number; stakeUsd: number; ngrUsd: number; games: Map<string, number>; rewards: number };
    const after = new Map<string, After>();
    const games = new Map((await this.games()).map((g) => [g.id, g.name]));
    for (const [pid, ms] of byPlayer) {
      const start = Math.min(...ms.map((m) => m.openAt!));
      const evs = (await this.store.list('events', { where: { playerId: pid } as Partial<PlayerEvent>, from: start, limit: 20_000 })) as PlayerEvent[];
      for (const m of ms) {
        const a: After = { deposits: 0, depositsUsd: 0, rounds: 0, stakeUsd: 0, ngrUsd: 0, games: new Map(), rewards: 0 };
        for (const e of evs) {
          if (e.at < m.openAt! || e.at > m.openAt! + AFTER) continue;
          if (e.type === 'deposit.made') (a.deposits++, (a.depositsUsd += Number(e.data?.amountUsd ?? 0)));
          else if (e.type === 'round.settled') {
            a.rounds++;
            a.stakeUsd += Number(e.data?.stakeUsd ?? 0);
            a.ngrUsd += Number(e.data?.stakeUsd ?? 0) - Number(e.data?.winUsd ?? 0);
            const g = String(e.data?.gameId ?? '');
            a.games.set(g, (a.games.get(g) ?? 0) + 1);
          } else if (e.type === 'reward.claimed') a.rewards++;
        }
        after.set(m.id, a);
      }
    }
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const tpl = new Map<string, { template: string; name: string; sent: number; opened: number; clicked: number; deposited: number; played: number; depositsUsd: number; ngrUsd: number }>();
    for (const m of mails) {
      const t = tpl.get(m.template) ?? { template: m.template, name: emailDef(m.template)?.name ?? m.template, sent: 0, opened: 0, clicked: 0, deposited: 0, played: 0, depositsUsd: 0, ngrUsd: 0 };
      t.sent++;
      if (m.openAt) t.opened++;
      if (m.clickAt) t.clicked++;
      const a = after.get(m.id);
      if (a?.deposits) t.deposited++;
      if (a?.rounds) t.played++;
      t.depositsUsd += a?.depositsUsd ?? 0;
      t.ngrUsd += a?.ngrUsd ?? 0;
      tpl.set(m.template, t);
    }
    const templates = [...tpl.values()].map((t) => ({ ...t, depositsUsd: r2(t.depositsUsd), ngrUsd: r2(t.ngrUsd), openRate: t.sent ? t.opened / t.sent : 0, clickRate: t.sent ? t.clicked / t.sent : 0 })).sort((a, b) => b.depositsUsd - a.depositsUsd || b.sent - a.sent);
    const names = new Map<string, string>();
    const recent = mails.sort((a, b) => b.at - a.at).slice(0, 300);
    for (const m of recent) if (!names.has(m.playerId)) names.set(m.playerId, await this.shownName(m.playerId).catch(() => m.playerId));
    const sends = recent.map((m) => {
      const a = after.get(m.id);
      const top = a ? [...a.games.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([g]) => games.get(g) ?? g) : [];
      return { id: m.id, at: m.at, playerId: m.playerId, player: names.get(m.playerId) ?? m.playerId, template: m.template, name: emailDef(m.template)?.name ?? m.template, openAt: m.openAt ?? null, opens: m.opens, clickAt: m.clickAt ?? null, clicks: m.clicks, after: a ? { deposits: a.deposits, depositsUsd: r2(a.depositsUsd), rounds: a.rounds, stakeUsd: r2(a.stakeUsd), ngrUsd: r2(a.ngrUsd), games: top, rewards: a.rewards } : null };
    });
    const sum = (k: 'sent' | 'opened' | 'clicked' | 'deposited' | 'played' | 'depositsUsd' | 'ngrUsd') => r2(templates.reduce((t, x) => t + x[k], 0));
    const unsubs = ((await this.store.list('audit', { from, limit: 50_000 })) as AuditEntry[]).filter((e) => e.action === 'player.unsubscribe').length;
    return { days, totals: { sent: sum('sent'), opened: sum('opened'), clicked: sum('clicked'), deposited: sum('deposited'), played: sum('played'), depositsUsd: sum('depositsUsd'), ngrUsd: sum('ngrUsd'), unsubs }, templates, sends };
  }

  // ---------------------------------------------------------------- Marketing → Emails (back office)
  /** every email, what it says now, whether it's on, and how many went out in the last 7 days */
  async emailTemplates() {
    const set = await this.settings();
    const since = this.now() - 7 * 86_400_000;
    const sent: Record<string, number> = {};
    for (const e of (await this.store.list('events', { where: { type: 'email.sent' } as Partial<PlayerEvent>, from: since, limit: 50_000 })) as PlayerEvent[]) {
      const t = String(e.data?.template ?? '');
      sent[t] = (sent[t] ?? 0) + 1;
    }
    return {
      connected: !!this.mailer,
      from: this.mailFrom,
      prefs: MAIL_PREFS,
      emails: EMAILS.map((d) => {
        const ov = set.emails?.[d.id] ?? {};
        return {
          id: d.id, group: d.group, name: d.name, when: d.when, cat: d.cat, locked: !!d.locked, optional: !ALWAYS_SENT.includes(d.cat),
          on: d.locked || ov.on !== false, edited: EDITABLE.some((k) => (ov[k] ?? '') !== ''),
          defaults: { subject: d.subject, preheader: d.preheader, heading: d.heading, body: d.body, cta: d.cta ?? '' },
          override: ov, vars: [...new Set([...`${d.subject} ${d.preheader} ${d.heading} ${d.body} ${d.cta ?? ''}`.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]!))],
          hasCta: d.cta !== undefined, sent7d: sent[d.id] ?? 0,
        };
      }),
    };
  }
  private cleanOverride(id: string, input: unknown): EmailOverride {
    const d = emailDef(id);
    if (!d) throw new PlatformError('NOT_FOUND', 'email');
    const a = (input ?? {}) as Record<string, unknown>;
    const out: EmailOverride = {};
    const lim = { subject: 120, preheader: 160, heading: 100, body: 3000, cta: 40 } as const;
    for (const k of EDITABLE) {
      const v = String(a[k] ?? '').replace(/\r/g, '').trim();
      if (v && v !== (d[k] ?? '')) out[k] = v.slice(0, lim[k]);
    }
    if (a.on === false && !d.locked) out.on = false;
    return out;
  }
  /** an email as players see it, with made-up details (the back office's preview) */
  async emailPreview(id: string, override: unknown, site: string) {
    const d = emailDef(id);
    if (!d) throw new PlatformError('NOT_FOUND', 'email');
    const base = /^https?:\/\/[\w.:-]+$/.test(String(site ?? '')) ? String(site) : (this.opts.publicUrl ?? '').replace(/\/$/, '');
    return renderEmail(d, d.sample, { site: base, unsubUrl: ALWAYS_SENT.includes(d.cat) ? undefined : `${base}/settings` }, override === undefined ? (await this.settings()).emails?.[id] : this.cleanOverride(id, override));
  }
  /** save staff's wording (blank fields go back to ours) and whether it's on */
  async saveEmail(id: string, input: unknown, actor: string) {
    const ov = this.cleanOverride(id, input);
    return this.withLock('settings-emails', async () => {
      const cur = await this.settings();
      const emails = { ...(cur.emails ?? {}) };
      if (Object.keys(ov).length) emails[id] = ov;
      else delete emails[id];
      await this.store.put('settings', { ...cur, emails, id: 'global' });
      await this.audit(actor, 'email.save', id, ov);
      return { id, override: ov };
    });
  }
  /** send an email to a member of staff with made-up details, marked as a test */
  async testEmail(id: string, to: string, override: unknown, actor: string) {
    const d = emailDef(id);
    if (!d) throw new PlatformError('NOT_FOUND', 'email');
    if (!this.mailer) throw new PlatformError('BAD_REQUEST', 'Email isn’t connected yet: add the email settings in Render (see Settings → Email)');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new PlatformError('BAD_REQUEST', 'Your account has no email address');
    const r = await this.emailPreview(id, override, '');
    const ok = await this.sendMail(to, `[Test] ${r.subject}`, r.text, { html: r.html, tag: id });
    await this.audit(actor, 'email.test', id, { to, ok });
    if (!ok) throw new PlatformError('BAD_REQUEST', 'The email provider didn’t take it: see the alert in Home for its reason');
    return { sent: true, to };
  }
  /** has this player had this email (optionally this step of it) since `since`? */
  private async mailedSince(playerId: string, template: string, since: number, step?: string) {
    const rows = (await this.store.list('events', { where: { playerId, type: 'email.sent' } as Partial<PlayerEvent>, from: since, limit: 200 })) as PlayerEvent[];
    return rows.some((e) => e.data?.template === template && (step === undefined || e.data?.step === step));
  }
  private async unsubToken(playerId: string, cat: string) {
    const sig = (await hmacHex(await this.sessionSecret(), `unsub:${playerId}:${cat}`)).slice(0, 32);
    return `${encodeURIComponent(playerId)}.${cat}.${sig}`;
  }
  private async unsubCheck(token: string) {
    const [pid, cat, sig] = String(token ?? '').split('.');
    const playerId = decodeURIComponent(pid ?? '');
    const pref = MAIL_PREFS.find((x) => x.cat === cat);
    if (!playerId || !pref || !sig || !safeEqual((await hmacHex(await this.sessionSecret(), `unsub:${playerId}:${cat}`)).slice(0, 32), sig)) throw new PlatformError('BAD_REQUEST', 'That link isn’t valid');
    const p = await this.store.get('players', playerId);
    if (!p) throw new PlatformError('BAD_REQUEST', 'That link isn’t valid');
    return { p, pref };
  }
  /** the one-click link in an email's footer: what it would turn off (the page asks before it does) */
  async unsubInfo(token: string) {
    const { p, pref } = await this.unsubCheck(token);
    return { label: pref.label, off: (p.mailPrefs as Record<string, boolean | undefined> | undefined)?.[pref.cat] === false };
  }
  /** turn that kind of email off for the player (from the link, or the inbox's own Unsubscribe button) */
  async unsubscribe(token: string) {
    const { p: p0, pref } = await this.unsubCheck(token);
    return this.withLock(`cx:${p0.id}`, async () => {
      const p = await this.player(p0.id);
      p.mailPrefs = { ...p.mailPrefs, [pref.cat]: false };
      await this.store.put('players', p);
      await this.audit(`player:${p.id}`, 'player.unsubscribe', p.id, { cat: pref.cat });
      return { label: pref.label, off: true };
    });
  }
  /**
   * Forgot password, step one: a 6-digit code to the account's email, good for 15 minutes. The answer is the same
   * whether or not the email has an account, so nobody can use it to find out who plays here. One code a minute.
   */
  async requestPasswordReset(operatorId: string, emailIn: string, meta: ReqMeta = {}) {
    const email = String(emailIn ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new PlatformError('BAD_REQUEST', 'Enter the email you signed up with');
    await this.ipGate(meta);
    const p = ((await this.store.list('players', { where: { operatorId, email } as Partial<Player>, limit: 1 })) as Player[])[0];
    const out: { ok: true; testCode?: string } = { ok: true };
    if (!p || !p.passwordHash) return out;
    const now = this.now();
    if (p.resetCode && now - p.resetCode.sentAt < 60_000) return out;
    const code = this.signupCode();
    p.resetCode = { hash: await sha256Hex(`${p.id}:${code}`), until: now + 15 * 60_000, tries: 0, sentAt: now };
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.resetRequested', p.id, { ip: maskIp(meta.ip) });
    const sent = await this.sendTemplate(email, 'reset-code', { code: spacedCode(code), name: p.name ?? '' });
    if (!sent && (await this.settings()).showOtp) out.testCode = code;
    return out;
  }
  /** forgot password, step two: the code and a new password; every device is signed out and any lock lifts */
  async resetWithCode(operatorId: string, emailIn: string, code: string, next: string, meta: ReqMeta = {}) {
    const email = String(emailIn ?? '').trim().toLowerCase();
    await this.ipGate(meta);
    const p = ((await this.store.list('players', { where: { operatorId, email } as Partial<Player>, limit: 1 })) as Player[])[0];
    const bad = new PlatformError('BAD_REQUEST', 'That code is wrong or has expired. Ask for a new one.');
    if (!p?.resetCode || p.resetCode.until < this.now() || p.resetCode.tries >= 5) {
      if (!p) await this.noteAuthFail(meta, email);
      throw bad;
    }
    if (!safeEqual(p.resetCode.hash, await sha256Hex(`${p.id}:${String(code ?? '').trim()}`))) {
      p.resetCode.tries++;
      await this.store.put('players', p);
      await this.noteAuthFail(meta, email);
      throw bad;
    }
    await this.newPasswordOk(String(next ?? ''), email);
    const { hash, salt, iter } = await hashPassword(String(next));
    Object.assign(p, { passwordHash: hash, salt, pwIter: iter, pwBreached: false, passwordChangedAt: this.now(), tokenVer: (p.tokenVer ?? 0) + 1, sessions: [], loginFails: 0, lockedUntil: undefined, resetCode: undefined, resetHash: undefined, resetUntil: undefined });
    // a code that reached their inbox also proves the email is theirs
    if (!p.verified) p.verified = true;
    this.secAlert(p, 'password', 'Your password was reset with a code sent to your email, and every device was signed out');
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.passwordReset', p.id, { ip: maskIp(meta.ip), via: 'email code' });
    await this.note(p.id, 'account.security', { change: 'password reset with an email code' });
    await this.payHeldRewards(p.id).catch(() => undefined);
    return { ok: true, email };
  }

  /** support: a one-time link that lets the player set a new password (lasts 24 hours; a new one replaces the old) */
  async playerResetLink(id: string, actor: string) {
    const p = await this.player(id);
    if (!p.email) throw new PlatformError('BAD_REQUEST', 'this visitor has no account to reset');
    const token = randomHex(24);
    p.resetHash = await sha256Hex(token);
    p.resetUntil = this.now() + 24 * 3600_000;
    await this.store.put('players', p);
    await this.audit(actor, 'player.resetLink', id);
    await this.note(p.id, 'account.security', { change: 'reset link created by support' });
    return { token, expiresAt: p.resetUntil };
  }
  /** the player opens the link and picks a new password: every device is signed out and any sign-in lock lifts */
  async resetPassword(operatorId: string, token: string, next: string, meta: ReqMeta = {}) {
    const h = await sha256Hex(String(token ?? ''));
    const p = ((await this.store.list('players', { where: { operatorId }, limit: 200_000 })) as Player[]).find((x) => x.resetHash && safeEqual(x.resetHash, h));
    if (!p || !p.resetUntil || p.resetUntil < this.now()) throw new PlatformError('BAD_REQUEST', 'this reset link has expired or was already used: ask support for a new one');
    await this.newPasswordOk(String(next ?? ''), p.email ?? '');
    const { hash, salt, iter } = await hashPassword(String(next));
    Object.assign(p, { passwordHash: hash, salt, pwIter: iter, pwBreached: false, passwordChangedAt: this.now(), tokenVer: (p.tokenVer ?? 0) + 1, sessions: [], loginFails: 0, lockedUntil: undefined, resetHash: undefined, resetUntil: undefined });
    this.secAlert(p, 'password', 'Your password was reset with a link from support, and every device was signed out');
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.passwordReset', p.id, { ip: maskIp(meta.ip) });
    await this.note(p.id, 'account.security', { change: 'password reset with support link' });
    return { ok: true, email: p.email };
  }

  // ------------------------------------------------------------------ Player 360 (back office)
  /** everything staff need on one player: account, money in and out, play, bonuses, VIP, notes and history */
  async player360(id: string) {
    const p = await this.player(id);
    const op = await this.operator(p.operatorId);
    let balance: number | null = null;
    try {
      balance = await this.playerBalance(id);
    } catch {
      balance = null;
    }
    const txs = (await this.store.list('txs', { where: { playerId: id } as Partial<Tx>, desc: true })) as Tx[];
    const ok = txs.filter((t) => t.status === 'ok');
    const sum = (f: (t: Tx) => boolean) => ok.filter(f).reduce((a, t) => a + t.amount, 0);
    const count = (f: (t: Tx) => boolean) => ok.filter(f).length;
    // a bonus is any credit the casino gave: rewards, rakeback, level-ups, race prizes, missions, rain; staff adjustments are their own line
    const kindOf = txKind;
    const bonusBy: Record<string, number> = {};
    for (const t of ok) if (kindOf(t) === 'bonus') {
      const k = (t.note ?? 'bonus').replace(/^reward:/, '').split(/[:\s]/)[0] || 'bonus';
      bonusBy[k] = (bonusBy[k] ?? 0) + t.amount;
    }
    const rounds = (await this.store.list('rounds', { where: { playerId: id } as Partial<Round>, desc: true })) as Round[];
    const real = rounds.filter((r) => r.playMode === 'real' && r.status === 'closed');
    const paid = real.filter((r) => !r.freeRound);
    const stake = paid.reduce((a, r) => a + r.stake, 0);
    const won = real.reduce((a, r) => a + r.win, 0);
    const freeWon = real.filter((r) => r.freeRound).reduce((a, r) => a + r.win, 0);
    const byGame: Record<string, { rounds: number; stake: number; win: number }> = {};
    for (const r of paid) {
      const g = (byGame[r.gameId] ??= { rounds: 0, stake: 0, win: 0 });
      g.rounds++;
      g.stake += r.stake;
      g.win += r.win;
    }
    const level = await this.vipLevelFor(id);
    const audit = (await this.store.list('audit', { where: { target: id } as Partial<AuditEntry>, desc: true, limit: 100 })) as AuditEntry[];
    const grants = (await this.store.list('freeRounds', { where: { playerId: id } as Partial<FreeRoundGrant>, desc: true, limit: 50 })) as FreeRoundGrant[];
    const bonuses = sum((t) => kindOf(t) === 'bonus');
    // the other accounts seen on this player's browsers (why rain is paused for them)
    const devs = ((await this.store.list('devices', { limit: 5000 })) as DeviceSeen[]).filter((d) => d.players.includes(id) && d.players.length > 1);
    const otherIds = [...new Set(devs.flatMap((d) => d.players).filter((x) => x !== id))].slice(0, 20);
    const sharedWith = (await Promise.all(otherIds.map((x) => this.store.get('players', x)))).filter((x): x is Player => !!x).map((x) => ({ id: x.id, name: x.name ?? x.externalId, email: x.email ?? null, lastSeenAt: x.lastSeenAt }));
    const pr = await this.promos();
    const pays = (await this.store.list('payments', { where: { playerId: id } as Partial<Payment>, desc: true, limit: 50 })) as Payment[];
    const pending = pays.filter((x) => x.status === 'pending' && x.kind !== 'withdrawal');
    // bets and pack buys staff have already refunded, so the button only shows once
    const refunded = ok.filter((t) => t.type === 'adjust' && /^refund:/.test(t.note ?? '')).map((t) => (t.note ?? '').slice(7).split(/\s/)[0]!);
    return {
      flags: {
        sharedDevice: !!p.tags?.includes('shared-device'),
        rainPaused: !!(pr.rain.oneAccountPerDevice && p.tags?.includes('shared-device')),
        sharedWith,
      },
      pending: pending.map((x) => ({ id: x.id, method: x.method, coin: x.coin, network: x.network, amountUsd: x.amountUsd, createdAt: x.createdAt })),
      refunded,
      player: p,
      walletMode: op.walletMode,
      balance,
      vip: { level: level.name, tier: level.tier, index: level.index },
      money: {
        deposits: sum((t) => t.type === 'deposit'),
        depositCount: count((t) => t.type === 'deposit'),
        firstDepositAt: p.firstDepositAt ?? null,
        lastDepositAt: ok.find((t) => t.type === 'deposit')?.createdAt ?? null,
        bonuses,
        bonusBy,
        staffAdjust: sum((t) => kindOf(t) === 'staff'),
        freeSpinWins: freeWon,
      },
      play: {
        rounds: real.length,
        stake,
        won,
        /** the casino's take from this player: stakes less wins (GGR), and after bonuses (NGR) */
        ggr: stake - won,
        ngr: stake - won - bonuses,
        best: real.reduce((m, r) => Math.max(m, r.payoutX), 0),
        lastPlayedAt: rounds[0]?.createdAt ?? null,
        byGame: Object.entries(byGame).map(([gameId, v]) => ({ gameId, ...v })).sort((a, b) => b.stake - a.stake),
      },
      security: { tfa: !!p.tfaSecret, lockedUntil: p.lockedUntil && p.lockedUntil > this.now() ? p.lockedUntil : null, verified: p.email ? !!p.verified : true },
      txs: txs.slice(0, 200).map((t) => ({ ...t, label: moneyLabel(t), detail: moneyDetail(t, this.now()) })),
      /** money in and out that isn't a bet or a win: deposits, withdrawals, prizes, entries, packs, staff changes */
      moneyTxs: txs.filter((t) => t.type !== 'bet' && t.type !== 'win').slice(0, 300).map((t) => ({ ...t, label: moneyLabel(t), detail: moneyDetail(t, this.now()) })),
      tours: await this.playerTours(id),
      rounds: rounds.slice(0, 200),
      grants,
      audit,
    };
  }
  /**
   * Players (back office): every account with what it's worth and how it's going, in views staff ask for:
   * recently seen, newest, oldest, most valuable, doing well, having a hard time (losing heavily this week: look after them),
   * and churning (deposited, then went quiet). Amounts in USD; `trend` is real-money turnover by day, last 14 days.
   */
  async playersBoard(q: { operatorId?: string; accountsOnly?: boolean; q?: string; view?: string; offset?: number; limit?: number }) {
    const now = this.now();
    const where: Partial<Player> = q.operatorId ? { operatorId: q.operatorId } : {};
    let players = ((await this.store.list('players', { where, desc: true })) as Player[]).filter((x) => !x.deletedAt);
    if (q.accountsOnly) players = players.filter((x) => !!x.email);
    if (q.q) {
      const n = q.q.toLowerCase().trim().replace(/^@/, '');
      players = players.filter((x) => x.id.toLowerCase().includes(n) || (x.externalId ?? '').toLowerCase().includes(n) || (x.email ?? '').toLowerCase().includes(n) || (x.name ?? '').toLowerCase().includes(n) || (x.tags ?? []).includes(n.replace(/^#/, '')));
    }
    const profs = new Map(((await this.store.list('profiles', { limit: 200_000 })) as PlayerProfile[]).map((x) => [x.id, x]));
    // real-money play over each player's own stretch: from when they joined (14 days at most) to now, in 14 slices,
    // so a new account's line shows its own shape rather than 13 empty days and a spike
    const day0 = now - 14 * DAY;
    const fx = (await this.settings()).fxToUsd;
    const since = new Map(players.map((pl) => [pl.id, Math.min(now - 3_600_000, Math.max(day0, pl.createdAt))]));
    const by = new Map<string, { days: number[]; stake7: number; win7: number }>();
    for (const r of (await this.store.list('rounds', { from: day0, limit: 500_000 })) as Round[]) {
      if (r.playMode !== 'real' || r.status !== 'closed') continue;
      const f = fx[r.currency] ?? 1;
      const row = by.get(r.playerId) ?? { days: Array(14).fill(0), stake7: 0, win7: 0 };
      const from = since.get(r.playerId) ?? day0;
      const d = Math.min(13, Math.floor(((r.createdAt - from) / (now - from)) * 14));
      if (d >= 0) row.days[d] += (r.stake * f) / MICRO;
      if (r.createdAt >= now - 7 * DAY) {
        row.stake7 += (r.stake * f) / MICRO;
        row.win7 += (r.win * f) / MICRO;
      }
      by.set(r.playerId, row);
    }
    const deps7 = new Map<string, number>();
    for (const t of (await this.store.list('txs', { from: now - 7 * DAY, limit: 200_000 })) as Tx[]) if (t.type === 'deposit' && t.status === 'ok') deps7.set(t.playerId, (deps7.get(t.playerId) ?? 0) + 1);
    const c2 = (x: number) => Math.round(x * 100) / 100;
    const rows = players.map((pl) => {
      const pr = profs.get(pl.id);
      const w = by.get(pl.id);
      const stake = pr?.play.stakeUsd ?? 0;
      const won = pr?.play.wonUsd ?? 0;
      const bonus = pr?.bonusUsd ?? 0;
      const seen = Math.max(pl.lastSeenAt ?? 0, pr?.lastActiveAt ?? 0);
      return {
        player: pl,
        stats: {
          depositsUsd: c2(pr?.deposits.usd ?? 0),
          deposits: pr?.deposits.count ?? 0,
          lastDepositAt: pr?.deposits.lastAt ?? null,
          wageredUsd: c2(stake),
          rounds: pr?.play.rounds ?? 0,
          /** what the player is up (+) or down (−), bonuses counted */
          playerNetUsd: c2(won + bonus - stake),
          /** what the casino has made from them after bonuses */
          ngrUsd: c2(stake - won - bonus),
          vip: levelFor(pr?.vipWagerUsd ?? 0).name,
          country: pr?.country,
          lastSeenAt: seen || null,
          quietDays: seen ? Math.floor((now - seen) / DAY) : null,
          lost7Usd: c2(w ? w.stake7 - w.win7 : 0),
          deposits7: deps7.get(pl.id) ?? 0,
          trend: (w?.days ?? Array(14).fill(0)).map(c2),
          trendFrom: since.get(pl.id) ?? day0,
        },
      };
    });
    type R = (typeof rows)[number];
    const VIEWS: Record<string, { keep: (r: R) => boolean; sort: (a: R, b: R) => number }> = {
      recent: { keep: () => true, sort: (a, b) => (b.stats.lastSeenAt ?? 0) - (a.stats.lastSeenAt ?? 0) },
      newest: { keep: () => true, sort: (a, b) => b.player.createdAt - a.player.createdAt },
      oldest: { keep: () => true, sort: (a, b) => a.player.createdAt - b.player.createdAt },
      valuable: { keep: (r) => r.stats.wageredUsd > 0 || r.stats.depositsUsd > 0, sort: (a, b) => b.stats.ngrUsd - a.stats.ngrUsd || b.stats.depositsUsd - a.stats.depositsUsd },
      winning: { keep: (r) => r.stats.playerNetUsd > 0, sort: (a, b) => b.stats.playerNetUsd - a.stats.playerNetUsd },
      // lost money this week, most first: a heavy loss, or several deposits in a few days, is when to check in
      struggling: { keep: (r) => r.stats.lost7Usd >= HEAVY_LOSS_USD || (r.stats.lost7Usd > 0 && r.stats.deposits7 >= 3), sort: (a, b) => b.stats.lost7Usd - a.stats.lost7Usd || b.stats.deposits7 - a.stats.deposits7 },
      // deposited before, quiet for a week or more (but not gone for good: within 90 days)
      churning: { keep: (r) => r.stats.deposits > 0 && r.stats.quietDays != null && r.stats.quietDays >= 7 && r.stats.quietDays <= 90, sort: (a, b) => b.stats.depositsUsd - a.stats.depositsUsd },
    };
    const counts = Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, rows.filter(v.keep).length]));
    const v = VIEWS[q.view ?? 'recent'] ?? VIEWS.recent!;
    const list = rows.filter(v.keep).sort(v.sort);
    const off = Math.max(0, q.offset ?? 0);
    const kpis = {
      accounts: rows.length,
      active7: rows.filter((r) => (r.stats.lastSeenAt ?? 0) >= now - 7 * DAY).length,
      depositors: rows.filter((r) => r.stats.deposits > 0).length,
      ngrUsd: c2(rows.reduce((t, r) => t + r.stats.ngrUsd, 0)),
    };
    return { total: list.length, counts, kpis, rows: list.slice(off, off + Math.min(200, q.limit ?? 50)), now };
  }
  /** every tournament a player entered: what they paid, where they finished and what they won */
  private async playerTours(id: string) {
    const now = this.now();
    const rows = ((await this.store.list('tourEntries', { where: { playerId: id } as Partial<TourEntry>, limit: 500 })) as TourEntry[]).sort((a, b) => b.joinedAt - a.joinedAt);
    return rows.map((e) => {
      const t = tourById(e.tourId, now);
      return { id: e.tourId, name: t?.name ?? e.tourId, kind: t?.kind ?? 'cash', state: t?.state ?? 'finished', startsAt: t?.startsAt ?? null, endsAt: t?.endsAt ?? null, joinedAt: e.joinedAt, paidUsd: e.paidUsd, rebuys: e.rebuys ?? 0, rank: e.rank ?? null, prizeUsd: e.prizeUsd ?? null, settledAt: e.settledAt ?? null };
    });
  }

  /**
   * Everything a player did and everything that happened to them, newest first, in one list: the event stream,
   * money that moved outside a bet, tournaments, bell notes and messages, chat lines and what staff did to the account.
   * Rounds are left out unless asked for (the Bets tab has them, with filters). `before` pages back.
   */
  async playerTimeline(id: string, q: { group?: string; q?: string; before?: number; from?: number; rounds?: boolean; limit?: number } = {}) {
    const p = await this.player(id);
    const limit = Math.min(300, Math.max(20, q.limit ?? 150));
    const before = q.before && q.before > 0 ? q.before : this.now() + 1;
    const from = q.from && q.from > 0 ? q.from : 0;
    type Row = { id: string; at: number; group: string; label: string; detail: string; amount?: number; currency?: string; roundId?: string; by?: string; e?: PlayerEvent };
    const rows: Row[] = [];
    // each source is read down to a point; the page only goes as far back as every source has been read
    let floor = from;
    const read = async <T>(coll: Coll, where: Record<string, unknown>, at: (x: T) => number, keep: (x: T) => boolean, size = limit * 2, pages = 1) => {
      const out: T[] = [];
      let to = before - 1;
      for (let i = 0; i < pages; i++) {
        const batch = (await this.store.list(coll, { where: where as never, to, desc: true, limit: size })) as unknown as T[];
        for (const x of batch) if (keep(x)) out.push(x);
        if (batch.length < size) return out;
        to = at(batch[batch.length - 1]!) - 1;
        if (out.length >= limit) break;
      }
      floor = Math.max(floor, to + 1);
      return out;
    };
    const roundsToo = !!q.rounds;
    // the event stream: a busy player has thousands of rounds, so read past them in pages
    const evs = await read<PlayerEvent>('events', { playerId: id }, (e) => e.at, (e) => roundsToo || e.type !== 'round.settled', 600, 8);
    for (const e of evs) {
      const t = EVENT_TYPES[e.type as EventType];
      rows.push({ id: e.id, at: e.at, group: t?.group ?? 'Other', label: t?.label ?? e.type, detail: '', e, roundId: typeof e.data?.roundId === 'string' ? (e.data.roundId as string) : undefined });
    }
    // money the event stream doesn't already describe: tournament fees and prizes, race and level prizes, packs sold, refunds, staff changes
    const covered = /^(reward|mission|rain|raffle|tip|entry):/;
    const txs = await read<Tx>('txs', { playerId: id }, (t) => t.createdAt, (t) => t.type !== 'bet' && t.type !== 'win' && t.type !== 'deposit' && t.type !== 'withdraw' && t.type !== 'pack' && !covered.test(t.note ?? ''), 800, 6);
    for (const t of txs) rows.push({ id: t.id, at: t.createdAt, group: 'Money', label: moneyLabel(t), detail: moneyDetail(t, this.now()), amount: t.amount, currency: t.currency, roundId: t.roundId });
    // bell notes and staff messages they were sent
    const msgs = await read<StaffMessage>('messages', { playerId: id }, (m) => m.at, () => true);
    for (const m of msgs) rows.push({ id: m.id, at: m.at, group: 'Messages', label: m.by.startsWith('system:') ? 'Notification' : 'Message from the team', detail: `${m.title}${m.body ? `: ${m.body}` : ''}`, by: m.by.startsWith('system:') ? undefined : m.by });
    // what they wrote in chat
    const lines = await read<ChatLine>('chatLines', { playerId: id }, (c) => c.at, () => true);
    for (const c of lines) rows.push({ id: c.id, at: c.at, group: 'Chat', label: c.deleted ? 'Chat message (removed by staff)' : 'Chat message', detail: c.text });
    // what staff (and the player, on their own settings) did to the account
    const audit = await read<AuditEntry>('audit', { target: id }, (a) => a.at, () => true);
    for (const a of audit) rows.push({ id: a.id, at: a.at, group: a.actor.startsWith('player:') ? 'Account' : 'Staff', label: a.action, detail: auditDetail(a.detail), by: a.actor.startsWith('player:') ? 'the player' : a.actor });
    // tournaments entered before the event stream recorded them
    const tourEv = new Set(evs.filter((e) => e.type.startsWith('tour.')).map((e) => `${e.type}|${String(e.data?.tourId ?? '')}`));
    const hadEvents = new Set((await this.store.list('events', { where: { playerId: id, type: 'tour.joined' } as Partial<PlayerEvent>, limit: 2000 })).map((e) => String(e.data?.tourId ?? '')));
    for (const t of await this.playerTours(id)) {
      if (hadEvents.has(t.id)) continue;
      if (!tourEv.has(`tour.joined|${t.id}`) && t.joinedAt < before) rows.push({ id: `tj-${t.id}`, at: t.joinedAt, group: 'Play', label: 'Joined a tournament', detail: `${t.name}${t.paidUsd ? ` · paid $${t.paidUsd.toFixed(2)}` : ' · free'}` });
      if (t.settledAt && t.settledAt < before) rows.push({ id: `tf-${t.id}`, at: t.settledAt, group: 'Play', label: 'Tournament finished', detail: `${t.name} · ${ordinal(t.rank ?? 0)}${t.prizeUsd ? ` · won $${t.prizeUsd.toFixed(2)}` : ''}` });
    }
    const needle = (q.q ?? '').trim().toLowerCase();
    const shown = rows
      .filter((r) => r.at >= floor && r.at < before)
      .filter((r) => !q.group || r.group === q.group)
      .filter((r) => !needle || `${r.label} ${r.detail} ${r.roundId ?? ''} ${r.e ? JSON.stringify(r.e.data ?? {}) : ''} ${r.by ?? ''}`.toLowerCase().includes(needle))
      .sort((a, b) => b.at - a.at);
    const page = shown.slice(0, limit);
    // more to read: this page was cut short, or a source stopped before the start of the account
    const more = shown.length > limit || floor > Math.max(from, p.createdAt ?? 0);
    const next = shown.length > limit ? page[page.length - 1]!.at : floor > from ? floor : null;
    return { rows: page, next: more ? next : null, currency: p.currency };
  }
  async addPlayerNote(id: string, text: string, actor: string) {
    const t = text.trim();
    if (!t || t.length > 2000) throw new PlatformError('BAD_REQUEST', 'A note is 1 to 2,000 characters');
    const p = await this.player(id);
    p.notes = [...(p.notes ?? []), { id: randomId('note_'), at: this.now(), by: actor, text: t }].slice(-200);
    await this.store.put('players', p);
    await this.audit(actor, 'player.note', id);
    return p.notes;
  }
  /** for staff: accounts that share a device with another account, grouped by device, waiting for a look */
  async sharedDevices() {
    const devices = (await this.store.list('devices', { limit: 5000 })) as DeviceSeen[];
    const groups: { device: string; lastAt: number; players: { id: string; name: string; email?: string; flagged: boolean }[] }[] = [];
    for (const d of devices.filter((x) => x.players.length > 1)) {
      const ps = (await Promise.all(d.players.map((id) => this.store.get('players', id)))).filter((x): x is Player => !!x);
      if (!ps.some((x) => x.tags?.includes('shared-device'))) continue;
      groups.push({ device: d.id.split(':').slice(1).join(':').slice(0, 8), lastAt: d.lastAt, players: ps.map((x) => ({ id: x.id, name: x.name ?? x.externalId, email: x.email, flagged: !!x.tags?.includes('shared-device') })) });
    }
    return groups.sort((a, b) => b.lastAt - a.lastAt);
  }
  /** staff looked and it's fine (a household, a tester): the flag comes off and stays off for these accounts */
  async clearSharedDevice(ids: string[], actor: string) {
    for (const id of ids.slice(0, 50)) {
      const p = await this.player(id);
      p.tags = [...(p.tags ?? []).filter((t) => t !== 'shared-device'), ...(p.tags?.includes('device-ok') ? [] : ['device-ok'])];
      await this.store.put('players', p);
      await this.audit(actor, 'player.deviceOk', id);
    }
    return { ok: true };
  }
  async setPlayerTags(id: string, tags: string[], actor: string) {
    const clean = [...new Set(tags.map((t) => String(t).trim().toLowerCase().replace(/\s+/g, '-')).filter((t) => /^[a-z0-9][a-z0-9-]{0,23}$/.test(t)))].slice(0, 20);
    const p = await this.player(id);
    const before = p.tags ?? [];
    p.tags = clean;
    await this.store.put('players', p);
    await this.audit(actor, 'player.tags', id, { from: before, to: clean });
    return clean;
  }
  /** support actions on an account: lift a sign-in lock, remove 2FA (lost phone), or sign out everywhere */
  async playerSupport(id: string, action: 'unlock' | 'resetTfa' | 'signOut', actor: string) {
    const p = await this.player(id);
    if (action === 'unlock') Object.assign(p, { loginFails: 0, lockedUntil: undefined });
    else if (action === 'resetTfa') Object.assign(p, { tfaSecret: undefined, tfaPending: undefined, tokenVer: (p.tokenVer ?? 0) + 1 });
    else p.tokenVer = (p.tokenVer ?? 0) + 1;
    await this.store.put('players', p);
    await this.audit(actor, `player.${action}`, id);
    return { ok: true };
  }

  async adjustBalance(playerId: string, currency: string, amount: Micros, reason: string, actor: string) {
    const p = await this.player(playerId);
    const op = await this.operator(p.operatorId);
    if (op.walletMode !== 'internal') throw new PlatformError('BAD_REQUEST', 'balance is held by the operator (seamless wallet)');
    const balanceAfter = await this.internal.adjust(op, p, currency, amount);
    await this.recordTx({ id: randomId('tx_'), operatorId: op.id, playerId: p.id, type: 'adjust', amount, currency, balanceAfter, status: 'ok', createdAt: this.now(), note: reason });
    await this.audit(actor, 'wallet.adjust', playerId, { currency, amount, reason });
    return balanceAfter;
  }

  /**
   * A balance change from staff. Small ones happen straight away; from the set amount (Money rules) a second person
   * must approve it, so no single staff member can move a lot of money alone.
   */
  async requestAdjust(playerId: string, currency: string, amount: Micros, reason: string, actor: string) {
    const why = String(reason ?? '').trim().slice(0, 200);
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: it goes on the transaction and in the audit log');
    const limit = (await this.settings()).money?.adjustApprovalUsd ?? 500;
    const usdAmt = Math.abs(await this.usd(amount, currency));
    if (usdAmt < limit) return { done: true, balance: await this.adjustBalance(playerId, currency, amount, why, actor) };
    const cur = await this.settings();
    const req = { id: randomId('apr_'), kind: 'adjust' as const, playerId, currency, amount, usd: usdAmt, reason: why, by: actor, at: this.now() };
    await this.store.put('settings', { ...cur, approvals: [...(cur.approvals ?? []), req].slice(-200), id: 'global' });
    await this.audit(actor, 'approval.request', playerId, { kind: 'adjust', usd: usdAmt, reason: why });
    return { done: false, pending: req };
  }
  /**
   * A gift to one player from Player 360: cash (a bonus on their balance; a second approval from the usual amount) or
   * free spins / free bets on games picked. Both count as bonus cost, show in their history and in the audit log.
   */
  async giftPlayer(playerId: string, input: { kind?: string; amountUsd?: number; gameIds?: string[]; count?: number; betUsd?: number; expiresInDays?: number; note?: string }, actor: string) {
    const p = await this.player(playerId);
    const note = String(input.note ?? '').trim().slice(0, 120);
    if (!note) throw new PlatformError('BAD_REQUEST', 'Add a note: it shows on the transaction and in the audit log');
    if (input.kind === 'cash') {
      const usd = Math.round(Number(input.amountUsd) * 100) / 100;
      if (!(usd >= 0.01 && usd <= 100_000)) throw new PlatformError('BAD_REQUEST', 'Amount: $0.01 to $100,000');
      const r = await this.requestAdjust(p.id, p.currency, await this.fromUsd(Math.round(usd * MICRO), p.currency), `gift: ${note}`, actor);
      if (r.done) await this.note(p.id, 'reward.claimed', { rewardId: 'gift', amountUsd: usd, by: 'staff' });
      return { kind: 'cash', ...r };
    }
    const betUsd = Number(input.betUsd);
    if (!(betUsd > 0)) throw new PlatformError('BAD_REQUEST', 'Set the value of each spin');
    const g = await this.grantFreeRounds(p.operatorId, { playerId: p.externalId, campaignId: 'gift', gameIds: (input.gameIds ?? []).map(String), currency: p.currency, bet: await this.fromUsd(Math.round(betUsd * MICRO), p.currency), count: Number(input.count), expiresInDays: Math.min(90, Math.max(1, Number(input.expiresInDays ?? 7))) }, actor);
    await this.audit(actor, 'player.gift', p.id, { kind: 'spins', count: g.total, betUsd, note });
    return { kind: 'spins', done: true, grant: g };
  }
  async approvals() {
    return (await this.settings()).approvals ?? [];
  }
  /** a second staff member approves (it happens now) or turns it down */
  async decideApproval(id: string, approve: boolean, actor: string) {
    return this.withLock('approvals', async () => {
      const cur = await this.settings();
      const list = cur.approvals ?? [];
      const req = list.find((a) => a.id === id);
      if (!req) throw new PlatformError('NOT_FOUND', 'That request was already dealt with');
      if (approve && req.by === actor) throw new PlatformError('BAD_REQUEST', 'Someone else has to approve your own request');
      await this.store.put('settings', { ...cur, approvals: list.filter((a) => a.id !== id), id: 'global' });
      if (approve) await this.adjustBalance(req.playerId, req.currency, req.amount, `${req.reason} (approved by ${actor})`, req.by);
      await this.audit(actor, approve ? 'approval.approve' : 'approval.reject', req.playerId, { kind: req.kind, usd: req.usd, requestedBy: req.by });
      return { ok: true };
    });
  }

  /**
   * Staff give back a bet or a pack buy (a game fault, a goodwill gesture): the amount goes back to the balance as its own
   * line, logged with who and why, and only once per transaction.
   */
  async refundTx(playerId: string, txId: string, reason: string, actor: string) {
    const why = String(reason ?? '').trim().slice(0, 200);
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: it goes on the transaction and in the audit log');
    return this.withLock('refund:' + playerId, async () => {
      const t = (await this.store.get('txs', txId)) as Tx | undefined;
      if (!t || t.playerId !== playerId) throw new PlatformError('NOT_FOUND', 'transaction');
      if (t.status !== 'ok' || (t.type !== 'bet' && t.type !== 'pack')) throw new PlatformError('BAD_REQUEST', 'Only a bet or a pack buy can be refunded');
      const mine = (await this.store.list('txs', { where: { playerId } as Partial<Tx>, desc: true, limit: 5000 })) as Tx[];
      if (mine.some((x) => x.type === 'adjust' && (x.note ?? '').startsWith(`refund:${txId}`))) throw new PlatformError('BAD_REQUEST', 'Already refunded');
      const amount = Math.abs(t.amount);
      const p = await this.player(playerId);
      const op = await this.operator(p.operatorId);
      if (op.walletMode !== 'internal') throw new PlatformError('BAD_REQUEST', 'balance is held by the operator (seamless wallet)');
      const balanceAfter = await this.internal.adjust(op, p, t.currency, amount);
      await this.recordTx({ id: randomId('tx_'), operatorId: op.id, playerId, type: 'adjust', amount, currency: t.currency, balanceAfter, status: 'ok', createdAt: this.now(), note: `refund:${txId} ${why}`, roundId: t.roundId });
      await this.audit(actor, 'wallet.refund', playerId, { txId, amount, currency: t.currency, reason: why });
      return { balanceAfter };
    });
  }

  // ------------------------------------------------------------------ rewards
  /** what each reward pays (in the player's coin) and how often; rakeback pays back a share of real bets */
  static REWARDS = [
    { id: 'rakeback', name: 'Rakeback', every: 0, rate: 0.005 },
    // no daily cash: the weekly and monthly cash drops are a share of what the player wagered (like rakeback).
    // (a Daily Spin the Wheel is planned; old daily-bonus / daily-reload claims stay in the books under their names)
    { id: 'weekly-bonus', name: 'Weekly Cash Drop', every: 7 * 86_400_000, amount: 0 },
    { id: 'monthly-bonus', name: 'Monthly Cash Drop', every: 30 * 86_400_000, amount: 0 },
  ] as const;

  /** each reward with what it would pay now and when it is next claimable */
  async rewards(operatorId: string, externalId: string, currency: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const now = this.now();
    const out = [];
    const lv = await this.vipLevelFor(p.id);
    const pr = await this.promos();
    // reaching a new VIP level pays its bonus; it waits here until claimed
    // a level-up boost running now multiplies the bonus waiting to be claimed
    const lux = this.boostX(await this.boostsFor((await this.settings()).levelBoosts, p.id), 'levelUp', now, tierIndex(lv.tier));
    const owed = Math.round(levelUpOwed(p.vipPaid ?? 0, lv.index, (t) => pr.tiers[t].levelUp) * lux * 100) / 100;
    out.push({ id: 'level-up', name: 'Level-up bonus', amount: owed ? await this.fromUsd(owed * MICRO, currency) : 0, readyAt: owed ? now : 0, note: `Paid for every VIP level reached`, level: lv.name });
    // Refer-A-Friend commission waits here until claimed
    const ref = await this.referralTotals(p);
    out.push({ id: 'commission', name: 'Referral commission', amount: ref.availableUsd > 0 ? await this.fromUsd(Math.floor(ref.availableUsd * MICRO), currency) : 0, readyAt: ref.availableUsd > 0 ? now : 0, note: `From ${ref.friends.length} referred friend${ref.friends.length === 1 ? '' : 's'}`, rate: pr.refRate });
    // yesterday's Daily Race prize waits here until claimed
    const race = await this.raceYesterday(p);
    const racePaid = race.prizeUsd > 0 && !race.claimed;
    out.push({ id: 'race', name: 'Daily Race prize', amount: racePaid ? await this.fromUsd(Math.round(race.prizeUsd * MICRO), currency) : 0, readyAt: racePaid ? now : 0, note: race.rank ? `Finished ${race.rank} in yesterday’s race` : `Place in the top ${(await this.promos()).race.paid} to win`, day: race.day });
    for (const r of Platform.REWARDS) {
      const last = p.claims?.[r.id] ?? 0;
      if ('rate' in r) {
        const bets = await this.store.list('txs', { where: { playerId: p.id, type: 'bet', currency }, from: last + 1, desc: false });
        // rakeback grows with the VIP level; a rakeback boost running when a bet was placed multiplies that bet's share
        const rate = pr.tiers[lv.tier].rakeback;
        const rbBoosts = (await this.boostsFor((await this.settings()).levelBoosts, p.id)).filter((b) => b.kind === 'rakeback');
        const ti = tierIndex(lv.tier);
        const amount = Math.floor(bets.reduce((a, t) => a + (t.status === 'ok' ? t.amount * (rbBoosts.length ? this.boostX(rbBoosts, 'rakeback', t.createdAt, ti, (t as { gameId?: string }).gameId) : 1) : 0), 0) * rate);
        out.push({ id: r.id, name: r.name, amount, readyAt: amount > 0 ? now : 0, note: 'Back on every bet', rate });
      } else if (p.email && !p.firstDepositAt) {
        // casino accounts: the timed bonuses open with the first deposit, not on sign-up
        out.push({ id: r.id, name: r.name, amount: 0, readyAt: 0, note: '', locked: 'deposit' as const });
      } else {
        // the first one comes a full period after the first deposit (accounts), then a period after each claim
        const readyAt = last ? last + r.every : p.email && p.firstDepositAt ? p.firstDepositAt + r.every : now;
        const wr = WAGER_REWARD[r.id as keyof typeof WAGER_REWARD];
        if (wr) {
          // a share of the period's real wagering (since the last claim, at most one period back), capped
          const from = Math.max(last, p.firstDepositAt ?? 0, now - r.every);
          const bets = await this.store.list('txs', { where: { playerId: p.id, type: 'bet', currency }, from: from + 1, desc: false });
          const wagered = bets.reduce((a, t) => a + (t.status === 'ok' ? t.amount : 0), 0);
          const pct = pr.rewards[wr[0]];
          const cap = await this.fromUsd(Math.round(pr.rewards[wr[1]] * MICRO), currency);
          const amount = Math.min(cap, Math.floor(wagered * pct));
          out.push({ id: r.id, name: r.name, amount, readyAt: Math.max(now, readyAt), note: `${+(pct * 100).toFixed(3)}% of what you wager`, rate: pct });
          continue;
        }
        const usd = pr.rewards[REWARD_KEY[r.id as keyof typeof REWARD_KEY]] ?? 0;
        out.push({ id: r.id, name: r.name, amount: Math.round(usd * 1_000_000), readyAt: Math.max(now, readyAt), note: '' });
      }
    }
    return out;
  }

  /** claim one reward: credits the player's balance if it is ready */
  async claimReward(operatorId: string, externalId: string, currency: string, rewardId: string) {
    const list = await this.rewards(operatorId, externalId, currency);
    const r = list.find((x) => x.id === rewardId);
    if (!r) throw new PlatformError('NOT_FOUND', 'reward');
    if (!r.amount || r.readyAt > this.now()) throw new PlatformError('BAD_REQUEST', 'not ready yet');
    const id = `${operatorId}:${externalId}`;
    const balance = await this.adjustBalance(id, currency, r.amount as Micros, `reward:${rewardId}`, 'rewards');
    const p = await this.player(id);
    if (rewardId === 'level-up') p.vipPaid = (await this.vipLevelFor(p.id)).index;
    else if (rewardId === 'commission') p.refPaidUsd = (await this.referralTotals(p)).commissionUsd;
    else if (rewardId === 'race') p.claims = { ...(p.claims ?? {}), [`race:${(r as { day?: string }).day}`]: this.now() };
    else p.claims = { ...(p.claims ?? {}), [rewardId]: this.now() };
    await this.store.put('players', p);
    await this.note(id, 'reward.claimed', { rewardId, amountUsd: await this.usd(r.amount, currency) });
    return { amount: r.amount, balance };
  }

  // ------------------------------------------------------------------ Refer-A-Friend
  /** commission on a referred friend's bets: 10% of a 3% house edge, so 0.3% of what they wager */
  static REF_RATE = 0.003;

  /** a short, stable code for a player's referral link */
  static refCode(playerId: string) {
    let h = 2166136261;
    for (const ch of playerId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 7; i++, h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0) out += abc[h % abc.length];
    return out;
  }

  /** a player's referred friends with what each has wagered and earned them, and the commission waiting */
  private async referralTotals(p: Player) {
    const refRate = (await this.promos()).refRate;
    let friends = (await this.store.list('players', { where: { referredBy: p.id } as Partial<Player> })) as Player[];
    if (!friends.length && (await this.settings()).demoReferrals !== false && p.operatorId === 'house' && !p.referredBy) friends = await this.adoptDemoFriends(p);
    const rows = [];
    for (const f of friends) {
      const wageredUsd = await this.wageredUsd(f.id);
      rows.push({ id: f.id, name: await this.shownName(f.id, f), joinedAt: f.referredAt ?? f.createdAt, lastSeenAt: f.lastSeenAt, wageredUsd, commissionUsd: wageredUsd * refRate });
    }
    rows.sort((a, b) => b.commissionUsd - a.commissionUsd);
    const commissionUsd = rows.reduce((a, r) => a + r.commissionUsd, 0);
    const paidUsd = p.refPaidUsd ?? 0;
    return { friends: rows, commissionUsd, paidUsd, availableUsd: Math.max(0, Math.floor((commissionUsd - paidUsd) * 100) / 100) };
  }

  /** demo: link a handful of the seeded house players (with real play history) to this player as referred friends */
  private async adoptDemoFriends(p: Player) {
    const pool = ((await this.store.list('players', { where: { operatorId: 'house' } as Partial<Player> })) as Player[]).filter((x) => x.id !== p.id && !x.referredBy && x.externalId.startsWith('guest-'));
    const picked = [];
    for (const f of pool) {
      if (picked.length >= 7) break;
      if ((await this.wageredUsd(f.id)) <= 0) continue;
      f.referredBy = p.id;
      f.referredAt = f.createdAt;
      await this.store.put('players', f);
      picked.push(f);
    }
    return picked;
  }

  /** a new player arrived through a referral link: link them to its owner (once, never to themselves) */
  async applyReferral(operatorId: string, externalId: string, currency: string, code: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    if (p.referredBy) return { linked: false };
    const all = (await this.store.list('players', { where: { operatorId } as Partial<Player> })) as Player[];
    const owner = all.find((x) => Platform.refCode(x.id) === code.trim().toUpperCase());
    if (!owner || owner.id === p.id || owner.referredBy === p.id) return { linked: false };
    p.referredBy = owner.id;
    p.referredAt = this.now();
    await this.store.put('players', p);
    await this.note(p.id, 'referral.joined', { referrer: owner.externalId });
    return { linked: true };
  }

  // ------------------------------------------------------------------ chat: rain and tips (money moves here, never in the page)
  /**
   * Rain: players join while a rain is open; when its timer ends it is drawn and random winners share the pot equally.
   * Joining never pays by itself. Two run on a schedule (a free house rain, and the paid Rain Pot that the casino seeds
   * and every entry grows); staff can start one too. Each is made the first time it's looked at while open, and drawn
   * by the `rain` job (or the next look after it closes). Provably fair: the server seed's hash is shown while it's
   * open and revealed with the draw; winners are the entrants with the lowest HMAC(seed, rainId:playerId).
   */
  static RAIN = { every: 15 * 60_000, window: 60_000, poolUsd: 50, seats: 40 };
  /**
   * The two rains on a timer, spread apart: the Rain Pot opens `atMin` past its interval (half past the hour by
   * default), and a free Chat Rain never falls while the pot is open or within 5 minutes either side of it.
   */
  rainPotWindow(pr: Promos, at: number) {
    const rp = pr.rainPot;
    const pe = rp.everyMin * 60_000, off = (rp.atMin ?? 0) * 60_000;
    const ps = Math.floor((at - off) / pe);
    return { slot: ps, opensAt: ps * pe + off, closesAt: ps * pe + off + rp.windowMin * 60_000, next: (ps + 1) * pe + off };
  }
  /** a free rain opening then would crowd the Rain Pot */
  private rainClash(pr: Promos, opensAt: number) {
    if (!pr.rainPot.enabled) return false;
    const gap = 5 * 60_000;
    for (const t of [opensAt - pr.rainPot.everyMin * 60_000, opensAt, opensAt + pr.rainPot.everyMin * 60_000]) {
      const w = this.rainPotWindow(pr, t);
      if (opensAt >= w.opensAt - gap && opensAt < w.closesAt + gap) return true;
    }
    return false;
  }
  private rainSlots(pr: Promos, at: number) {
    const h = pr.rain;
    const every = h.everyMin * 60_000;
    let slot = Math.floor(at / every);
    const out: { id: string; kind: 'house' | 'pot'; opensAt: number; closesAt: number; next: number; seedUsd: number; entryUsd: number; seats: number; winShare?: number }[] = [];
    if (h.enabled !== false) {
      // a slot that would crowd the pot is skipped: the timer counts down to the next free one
      let next = slot + 1;
      for (let i = 0; i < 200 && this.rainClash(pr, next * every); i++) next++;
      if (this.rainClash(pr, slot * every)) {
        // not open now: the next one is the first free slot (players see its countdown)
        slot = next;
        out.push({ id: `rain-${slot}`, kind: 'house', opensAt: slot * every, closesAt: slot * every + h.windowSec * 1000, next: slot * every, seedUsd: h.poolUsd, entryUsd: 0, seats: h.seats });
      } else out.push({ id: `rain-${slot}`, kind: 'house', opensAt: slot * every, closesAt: slot * every + h.windowSec * 1000, next: next * every, seedUsd: h.poolUsd, entryUsd: 0, seats: h.seats });
    }
    const rp = pr.rainPot;
    if (rp.enabled) {
      const w = this.rainPotWindow(pr, at);
      out.push({ id: `pot-${w.slot}`, kind: 'pot', opensAt: w.opensAt, closesAt: w.closesAt, next: w.next, seedUsd: rp.seedUsd, entryUsd: rp.entryUsd, seats: rp.maxWinners, winShare: rp.winPct });
    }
    return out;
  }
  /** the rain record for a slot, made on first sight (its seed fixed then) */
  private async rainRecord(operatorId: string, slot: ReturnType<Platform['rainSlots']>[number]) {
    const id = `${operatorId}:${slot.id}`;
    const have = await this.store.get('rains', id);
    if (have) return have;
    return this.withLock('rain:' + id, async () => {
      const again = await this.store.get('rains', id);
      if (again) return again;
      const serverSeed = randomHex(32);
      const r: RainDrop = {
        id, operatorId, kind: slot.kind, seedUsd: slot.seedUsd, entryUsd: slot.entryUsd, seats: slot.seats, winShare: slot.winShare,
        opensAt: slot.opensAt, closesAt: slot.closesAt, status: 'open', entrants: [], serverSeed, serverSeedHash: await sha256Hex(serverSeed),
      };
      await this.store.put('rains', r);
      return r;
    });
  }
  private rainPotUsd(r: RainDrop) {
    return Math.round((r.seedUsd + r.entryUsd * r.entrants.length) * 100) / 100;
  }
  /** what a player sees of a rain: never the seed while it's open, never anyone else's details */
  private rainView(r: RainDrop, me?: string, next?: number) {
    const open = r.status === 'open' && this.now() < r.closesAt;
    const won = r.winners?.find((w) => w.playerId === me);
    return {
      id: r.id, kind: r.kind, open, opensAt: r.opensAt, closesAt: r.closesAt, next: next ?? r.closesAt,
      potUsd: r.potUsd ?? this.rainPotUsd(r), seedUsd: r.seedUsd, entryUsd: r.entryUsd, seats: r.seats, winShare: r.winShare,
      entrants: r.entrants.length, joined: !!me && r.entrants.some((e) => e.playerId === me), serverSeedHash: r.serverSeedHash,
      ...(r.status === 'drawn'
        ? { drawn: true, drawnAt: r.drawnAt, serverSeed: r.serverSeed, eachUsd: r.eachUsd ?? 0, winnerCount: r.winners?.length ?? 0, winnerNames: (r.winners ?? []).slice(0, 12).map((w) => w.name), wonUsd: won?.amountUsd ?? 0 }
        : { drawn: false }),
    };
  }
  /** can this player join rains: a verified email (accounts that have one), and a real-money bet in the last 24 hours */
  private async rainEligible(p: Player, pr: Promos): Promise<{ ok: true } | { ok: false; why: string }> {
    if (pr.rain.verifiedOnly && p.email && !p.verified) return { ok: false, why: 'Confirm your email to join rains.' };
    // several accounts on one device: rain waits until staff have looked (they remove the tag in Player 360)
    if (pr.rain.oneAccountPerDevice && p.tags?.includes('shared-device')) return { ok: false, why: RAIN_SHARED_DEVICE };
    if (pr.rain.activeOnly) {
      const since = this.now() - 86_400_000;
      const recent = (await this.store.list('rounds', { where: { playerId: p.id, playMode: 'real' } as Partial<Round>, from: since, limit: 5 })) as Round[];
      if (!recent.some((r) => r.stake > 0)) return { ok: false, why: 'Place a real-money bet today to join rains.' };
    }
    return { ok: true };
  }
  /** the rains now: free house rain, Rain Pot, any open staff rain, and the last draw of each, for this player */
  async rainInfo(operatorId = 'house', externalId?: string, at = this.now()) {
    await this.drawRains();
    const pr = await this.promos();
    const me = externalId ? `${operatorId}:${externalId}` : undefined;
    const out: Record<string, unknown> = {};
    for (const slot of this.rainSlots(pr, at)) {
      const open = at >= slot.opensAt && at < slot.closesAt;
      // a rain is only made once someone sees it open; after it closes the next one counts down
      const r = open ? await this.rainRecord(operatorId, slot) : await this.store.get('rains', `${operatorId}:${slot.id}`);
      out[slot.kind] = r
        ? this.rainView(r, me, slot.next)
        : { id: `${operatorId}:${slot.id}`, kind: slot.kind, open: false, opensAt: slot.opensAt, closesAt: slot.closesAt, next: slot.next, potUsd: slot.seedUsd, seedUsd: slot.seedUsd, entryUsd: slot.entryUsd, seats: slot.seats, winShare: slot.winShare, entrants: 0, joined: false, drawn: false };
    }
    const admin = ((await this.store.list('rains', { where: { operatorId, status: 'open' } as Partial<RainDrop>, limit: 20 })) as RainDrop[]).find((r) => r.kind === 'admin' && r.closesAt > at);
    if (admin) out.admin = this.rainView(admin, me);
    // the latest draws (so a player who joined hears how it went)
    const last = ((await this.store.list('rains', { where: { operatorId, status: 'drawn' } as Partial<RainDrop>, desc: true, limit: 6 })) as RainDrop[]).map((r) => this.rainView(r, me));
    const p = me ? await this.store.get('players', me) : undefined;
    const elig = p ? await this.rainEligible(p, pr) : { ok: false as const, why: 'Sign in to join rains.' };
    return { ...out, last, eligible: elig.ok, why: elig.ok ? undefined : elig.why };
  }
  /** join a rain while it's open. Free rains cost nothing; the Rain Pot takes its entry from the balance and adds it to the pot. Nothing is paid until the draw */
  // ------------------------------------------------------------------ chat safety
  /** the chat rules from settings, in the shape chat.ts reads */
  private chatRules(pr: Promos): ChatRules {
    const c = pr.chat;
    return { ...DEFAULT_CHAT_RULES, maxLen: c.maxLen, minGapMs: c.minGapSec * 1000, burst: { count: c.burst, windowMs: c.burstSec * 1000 }, extraBlocked: c.blocked, extraMasked: c.masked, extraAllowed: c.allowed };
  }
  /**
   * Post a chat message: who may chat, staff mutes, spam limits, then the words (chat.ts). Returns the text to show
   * (swearing bleeped), or why it wasn't sent. Two rule breaks in a day bring a mute that gets longer each time.
   */
  async chatPost(operatorId: string, externalId: string, currency: string, raw: string, roomIn = 'en') {
    const room = CHAT_ROOMS[roomIn] !== undefined ? roomIn : 'en';
    const op = await this.operator(operatorId);
    const pr = await this.promos();
    if (!pr.chat.enabled) throw new PlatformError('BAD_REQUEST', 'Chat is closed right now.');
    return this.withLock('chat:' + `${op.id}:${externalId}`, async () => {
      const p = await this.ensurePlayer(op, externalId, currency);
      if (p.blocked) throw new PlatformError('FORBIDDEN', 'this account is closed');
      if (p.chatMute && p.chatMute.until > this.now())
        return { ok: false as const, kind: 'muted', reason: `You’re muted in chat until ${new Date(p.chatMute.until).toUTCString().slice(5, 22)} UTC${p.chatMute.reason ? `: ${p.chatMute.reason}` : ''}.`, mutedUntil: p.chatMute.until };
      if (pr.chat.needVerified && p.email && !p.verified) return { ok: false as const, kind: 'blocked', reason: 'Confirm your email to chat.' };
      if (pr.chat.needWager && !((await this.store.list('rounds', { where: { playerId: p.id, playMode: 'real' } as Partial<Round>, limit: 5 })) as Round[]).some((r) => r.stake > 0)) return { ok: false as const, kind: 'blocked', reason: 'Place a real-money bet to start chatting.' };
      const v = moderateChat(raw, p.chat ?? {}, this.now(), this.chatRules(pr));
      const wasMuted = (p.chat?.mutedUntil ?? 0) > this.now();
      p.chat = v.state;
      // the message's mood, for Player experience: a rolling average on the player, and the message itself
      const mood = v.ok ? sentiment(cleanChat(raw, 200)) : null;
      if (mood && v.ok) {
        const c = p.cx?.chat;
        const n = (c?.n ?? 0) + 1;
        const avg = c ? (n <= 10 ? c.avg + (mood.score - c.avg) / n : c.avg * 0.9 + mood.score * 0.1) : mood.score;
        p.cx = { ...(p.cx ?? {}), chat: { avg: Math.round(avg * 1000) / 1000, n, at: this.now() } };
      }
      await this.store.put('players', p);
      if (mood && v.ok) await this.store.put('cxSignals', { id: randomId('cx_'), at: this.now(), playerId: p.id, operatorId: op.id, kind: 'chat', score: mood.score, topics: mood.topics, text: String(v.text).slice(0, 200), vipLevel: 0 });
      if (!v.ok && v.kind === 'muted' && !wasMuted) {
        await this.audit('system', 'chat.autoMute', p.id, { until: v.mutedUntil, reason: v.state.muteReason });
        await this.emit(op.id, 'account.security', { playerId: externalId, at: this.now(), what: 'chat.muted', until: v.mutedUntil });
      }
      if (!v.ok) {
        if (v.kind === 'blocked') await this.audit('system', 'chat.blocked', p.id, { text: cleanChat(raw, 200) });
        return { ok: false as const, kind: v.kind, reason: v.reason, mutedUntil: v.mutedUntil };
      }
      // kept, so everyone in the room sees it and it's still there after a refresh
      const prof = await this.store.get('profiles', p.id);
      const tier = LEVELS[Math.min(prof?.vipLevel ?? 0, LEVELS.length - 1)]!.tier;
      if (CHAT_ROOMS[room]! > tierIndex(tier)) return { ok: false as const, kind: 'blocked', reason: 'That room is for higher VIP levels.' };
      const line: ChatLine = { id: 'cl_' + this.eventId(this.now()).slice(3), operatorId: op.id, room, at: this.now(), playerId: p.id, name: await this.shownName(p.id, p), tier, text: String(v.text) };
      await this.store.put('chatLines', line);
      void this.chatMentions(p, line).catch(() => undefined);
      return { ok: true as const, id: line.id, at: line.at, text: v.text, masked: v.masked, name: line.name, tier };
    });
  }
  /** a note in a player's bell (and the toast when they're on the site), from the system rather than staff */
  private async notePlayer(p: Player, kind: 'tip' | 'mention' | 'raffle' | 'tour' | 'gift', title: string, body: string, link?: string) {
    await this.store.put('messages', { id: randomId('msg_'), operatorId: p.operatorId, playerId: p.id, at: this.now(), title, body, link, channels: ['site'], by: `system:${kind}`, kind } as StaffMessage);
  }
  /**
   * @username in a chat message: each player named gets a bell note, and an email unless they turned chat emails off
   * (one email every 30 minutes at most, so a busy chat can't flood an inbox). Up to 3 names a message.
   */
  private async chatMentions(from: Player, line: ChatLine) {
    const names = [...new Set([...line.text.matchAll(/(?:^|[\s(])@([A-Za-z0-9_.-]{2,30})/g)].map((m) => m[1]!.toLowerCase()))].slice(0, 3);
    for (const n of names) {
      const to = ((await this.store.list('players', { where: { operatorId: from.operatorId, nameKey: n } as Partial<Player>, limit: 1 })) as Player[])[0];
      if (!to || to.id === from.id || to.blocked) continue;
      const text = line.text.length > 140 ? `${line.text.slice(0, 137)}…` : line.text;
      await this.notePlayer(to, 'mention', `${line.name} mentioned you in the chat`, text, 'view:chat');
      const key = `mention:${to.id}`;
      const last = (await this.store.get('heads', key)) as unknown as { at: number } | undefined;
      if (to.email && to.verified && this.mailer && (!last || this.now() - last.at > 30 * 60_000)) {
        await this.store.put('heads', { id: key, at: this.now() } as never);
        await this.sendTemplate(to.email, 'chat-mention', { from: line.name, text }, { player: to }).catch(() => false);
      }
    }
  }
  /** tips and rain come from fully verified accounts only: confirmed email and a mobile number */
  private assertCanGift(p: Player) {
    if (!p.email || !p.verified) throw new PlatformError('BAD_REQUEST', 'Confirm your email to send tips or make it rain');
    if (!p.phone) throw new PlatformError('BAD_REQUEST', 'Add your mobile number in Settings to send tips or make it rain');
  }
  /** what a player has given other players (tips and rain) in the last 24 hours, USD */
  private async giftedToday(p: Player) {
    const rows = ((await this.store.list('txs', { where: { playerId: p.id, type: 'adjust' } as Partial<Tx>, from: this.now() - DAY, desc: true, limit: 500 })) as Tx[]).filter((t) => t.note?.startsWith('Tip to ') || t.note?.startsWith('Rain in chat'));
    return (await Promise.all(rows.map((t) => this.usd(-t.amount, t.currency)))).reduce((a, b) => a + b, 0);
  }
  /**
   * A player makes it rain in a chat room: the amount is split evenly between players who chatted there in the last 10
   * minutes (up to `seats`, picked at random, never the sender). Same rules as tips. Only what's actually shared leaves
   * their balance; the room sees who caught it; each catcher gets a note.
   */
  async chatRain(operatorId: string, externalId: string, roomIn: string, rawUsd: number, rawSeats: number) {
    const id = `${operatorId}:${externalId}`;
    const usd = Math.floor(Number(rawUsd) * 100) / 100;
    const seats = Math.max(1, Math.min(50, Math.round(Number(rawSeats) || 10)));
    const room = CHAT_ROOMS[roomIn] !== undefined ? roomIn : 'en';
    return this.withLock(`tip:${id}`, async () => {
      const p = await this.player(id);
      if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
      this.assertNoBreak(p);
      this.assertCanGift(p);
      if (!(usd >= 1 && usd <= 1000)) throw new PlatformError('BAD_REQUEST', 'Pick between $1 and $1,000');
      const recent = (await this.store.list('chatLines', { where: { operatorId, room } as Partial<ChatLine>, from: this.now() - 10 * 60_000, desc: true, limit: 300 })) as ChatLine[];
      const ids = [...new Set(recent.filter((l) => !l.deleted && !l.rain && l.playerId !== p.id).map((l) => l.playerId))];
      const pool: Player[] = [];
      for (const x of ids) {
        const pl = await this.store.get('players', x);
        if (pl && pl.verified && !pl.blocked && !pl.test) pool.push(pl);
      }
      if (!pool.length) throw new PlatformError('BAD_REQUEST', 'Nobody else has chatted here in the last 10 minutes. Rain goes to players who are chatting.');
      const lucky = pool.sort(() => Math.random() - 0.5).slice(0, seats);
      const each = Math.floor((usd / lucky.length) * 100) / 100;
      if (each < 0.01) throw new PlatformError('BAD_REQUEST', 'That’s too little to split');
      const total = Math.round(each * lucky.length * 100) / 100;
      if ((await this.giftedToday(p)) + total > TIP_DAY_USD) throw new PlatformError('BAD_REQUEST', `Tips and rain are capped at $${TIP_DAY_USD.toLocaleString('en-US')} a day`);
      const op = await this.operator(operatorId);
      const cost = await this.fromUsd(Math.round(total * MICRO), p.currency);
      if ((await this.internal.balance(op, p, p.currency)) < cost) throw new PlatformError('INSUFFICIENT_FUNDS', 'Not enough in your balance for that rain');
      const fromName = await this.shownName(p.id, p);
      const balance = await this.adjustBalance(p.id, p.currency, -cost, `Rain in chat: ${lucky.length} player${lucky.length === 1 ? '' : 's'}`, 'system:rain');
      const amt = each.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const names: string[] = [];
      for (const to of lucky) {
        await this.adjustBalance(to.id, to.currency, await this.fromUsd(Math.round(each * MICRO), to.currency), `Rain from ${fromName}`, 'system:rain');
        names.push(await this.shownName(to.id, to));
        await this.notePlayer(to, 'tip', `You caught ${fromName}’s rain: $${amt}`, 'It’s in your balance now.', 'view:chat');
        await this.record({ id: this.eventId(this.now()), operatorId, playerId: to.id, type: 'tip.received', at: this.now(), data: { from: p.id, fromName, amountUsd: each, rain: true } }).catch(() => undefined);
      }
      await this.record({ id: this.eventId(this.now()), operatorId, playerId: p.id, type: 'tip.sent', at: this.now(), data: { rain: true, players: lucky.length, amountUsd: total } }).catch(() => undefined);
      const prof = await this.store.get('profiles', p.id);
      const tier = LEVELS[Math.min(prof?.vipLevel ?? 0, LEVELS.length - 1)]!.tier;
      const line: ChatLine = { id: 'cl_' + this.eventId(this.now()).slice(3), operatorId, room, at: this.now(), playerId: p.id, name: fromName, tier, text: `made it rain on ${lucky.length} player${lucky.length === 1 ? '' : 's'}`, rain: { eachUsd: each, names: names.slice(0, 8), more: Math.max(0, names.length - 8) } };
      await this.store.put('chatLines', line);
      if (total >= TIP_ALERT_USD) await this.raiseAlert({ id: `rain:${p.id}:${this.now()}`, rule: 'tip.big', level: 'warning', area: 'Players', title: `${fromName} made it rain $${total.toFixed(2)}`, detail: 'Money moved from one player to others in the chat. Check they’re not moving money between their own accounts.', link: `#/players/${encodeURIComponent(p.id)}`, playerId: p.id }).catch(() => undefined);
      return { ok: true, players: lucky.length, eachUsd: each, totalUsd: total, balance, names };
    });
  }
  /**
   * A tip to another player: from a fully verified account (confirmed email and a mobile number), $1 to $1,000 a tip,
   * $500 a day in all, never during a break. The money leaves the sender's
   * balance and lands in the other player's at once; both see it in their wallet, the receiver gets a note and an email.
   */
  async sendTip(operatorId: string, externalId: string, toName: string, rawUsd: number) {
    const id = `${operatorId}:${externalId}`;
    const usd = Math.floor(Number(rawUsd) * 100) / 100;
    return this.withLock(`tip:${id}`, async () => {
      const p = await this.player(id);
      if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
      this.assertNoBreak(p);
      this.assertCanGift(p);
      if (!(usd >= TIP_MIN_USD)) throw new PlatformError('BAD_REQUEST', `The smallest tip is $${TIP_MIN_USD}`);
      if (usd > TIP_MAX_USD) throw new PlatformError('BAD_REQUEST', `The biggest tip is $${TIP_MAX_USD.toLocaleString('en-US')}`);
      const key = String(toName ?? '').trim().replace(/^@/, '').toLowerCase();
      const to = key ? ((await this.store.list('players', { where: { operatorId, nameKey: key } as Partial<Player>, limit: 1 })) as Player[])[0] : undefined;
      if (!to || !to.verified || to.test) throw new PlatformError('BAD_REQUEST', `There's no player called ${String(toName ?? '').trim() || 'that'}`);
      if (to.id === p.id) throw new PlatformError('BAD_REQUEST', 'You can’t tip yourself');
      if (to.blocked) throw new PlatformError('BAD_REQUEST', 'That player can’t get tips right now');
      // a day's tips in all
      const sentUsd = await this.giftedToday(p);
      if (sentUsd + usd > TIP_DAY_USD) throw new PlatformError('BAD_REQUEST', `Tips are capped at $${TIP_DAY_USD.toLocaleString('en-US')} a day: you can send $${Math.max(0, TIP_DAY_USD - sentUsd).toFixed(2)} more today`);
      const amount = await this.fromUsd(Math.round(usd * MICRO), p.currency);
      const op = await this.operator(operatorId);
      if ((await this.internal.balance(op, p, p.currency)) < amount) throw new PlatformError('INSUFFICIENT_FUNDS', 'Not enough in your balance for that tip');
      const fromName = await this.shownName(p.id, p), toShown = await this.shownName(to.id, to);
      const balance = await this.adjustBalance(p.id, p.currency, -amount, `Tip to ${toShown}`, 'system:tip');
      await this.adjustBalance(to.id, to.currency, await this.fromUsd(Math.round(usd * MICRO), to.currency), `Tip from ${fromName}`, 'system:tip');
      const amt = usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      await this.record({ id: this.eventId(this.now()), operatorId, playerId: p.id, type: 'tip.sent', at: this.now(), data: { to: to.id, toName: toShown, amountUsd: usd } }).catch(() => undefined);
      await this.record({ id: this.eventId(this.now()), operatorId, playerId: to.id, type: 'tip.received', at: this.now(), data: { from: p.id, fromName, amountUsd: usd } }).catch(() => undefined);
      await this.notePlayer(to, 'tip', `${fromName} tipped you $${amt}`, 'It’s in your balance now.', 'view:home');
      if (to.email && this.mailer) void this.sendTemplate(to.email, 'tip-received', { from: fromName, amount: amt, noteLine: '' }, { player: to }).catch(() => false);
      // big tips are worth a look (money moving between accounts)
      if (usd >= TIP_ALERT_USD) await this.raiseAlert({ id: `tip:${p.id}:${this.now()}`, rule: 'tip.big', level: 'warning', area: 'Players', title: `${fromName} tipped ${toShown} $${amt}`, detail: 'Money moved between two players. Check they’re not the same person or moving money to dodge limits.', link: `#/players/${encodeURIComponent(p.id)}`, playerId: p.id }).catch(() => undefined);
      return { ok: true, to: toShown, amountUsd: usd, balance };
    });
  }
  /** who's been looking at the chat lately (one server: kept in memory), for the Online count; signed-in viewers keep their account */
  private chatSeen = new Map<string, { at: number; pid?: string }>();
  /**
   * The room's messages: the latest 60, or the ones after `since`. Anyone can read the chat; reading counts you as
   * online for a minute (signed in or not, by the viewer id the page keeps).
   */
  /**
   * share one of your sports bets in chat: the card is built here from the bet itself (so it can't be faked) and kept
   * like any chat line, so everyone in the room sees it and it's still there after a refresh
   */
  private shareAt = new Map<string, number>();
  async chatShareBet(operatorId: string, externalId: string, betId: string, roomIn = 'en') {
    const room = CHAT_ROOMS[roomIn] !== undefined ? roomIn : 'en';
    const pid = `${operatorId}:${externalId}`;
    const p = await this.player(pid);
    if (!p.email) throw new PlatformError('UNAUTHORIZED', 'Sign in to share a bet');
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
    if ((p.chatMute?.until ?? 0) > this.now()) throw new PlatformError('FORBIDDEN', 'You’re muted in chat for now');
    const tier = (await this.vipLevelFor(p.id)).tier;
    if (CHAT_ROOMS[room]! > tierIndex(tier)) throw new PlatformError('FORBIDDEN', 'That room is for higher VIP levels');
    // one share every 10 seconds, so a room can't be flooded with tickets
    if (this.now() - (this.shareAt.get(pid) ?? 0) < 10_000) throw new PlatformError('RATE_LIMITED', 'Give it a few seconds before sharing another');
    const b = (await this.store.get('sportsBets', String(betId))) as SportsBet | undefined;
    if (!b || b.playerId !== pid) throw new PlatformError('NOT_FOUND', 'That bet isn’t yours to share');
    this.shareAt.set(pid, this.now());
    const ln = (l: SportsLeg) => (l.line === undefined ? '' : /total|^at|tt|h1t/.test(l.mid) ? ` ${l.line}` : ` ${l.line > 0 ? '+' : ''}${l.line}`);
    const bet: ChatBet = {
      id: b.id,
      title: b.legs.length > 1 ? `${b.legs.length}-leg parlay` : `${b.legs[0]!.label}${ln(b.legs[0]!)}`,
      dec: b.dec,
      legs: b.legs.map((l) => `${l.label}${ln(l)} · ${l.match}`).slice(0, 12),
      currency: b.currency,
      stake: b.stake / MICRO,
      win: b.status === 'open' ? (b.stake * b.dec) / MICRO : b.paid / MICRO,
      status: b.status,
      tail: b.status === 'open' ? b.legs.map((l) => `${l.fid}|${l.mid}:${l.side}`).join(',') : '',
    };
    const line: ChatLine = { id: 'cl_' + this.eventId(this.now()).slice(3), operatorId, room, at: this.now(), playerId: pid, name: await this.shownName(pid, p), tier, text: '', bet };
    await this.store.put('chatLines', line);
    return { ok: true as const, id: line.id };
  }
  /** the checks every share makes: signed in, not blocked or muted, allowed in the room, not too often */
  private async shareCheck(operatorId: string, externalId: string, roomIn: string) {
    const room = CHAT_ROOMS[roomIn] !== undefined ? roomIn : 'en';
    const pid = `${operatorId}:${externalId}`;
    const p = await this.player(pid);
    if (!p.email) throw new PlatformError('UNAUTHORIZED', 'Sign in to share');
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
    if ((p.chatMute?.until ?? 0) > this.now()) throw new PlatformError('FORBIDDEN', 'You’re muted in chat for now');
    const tier = (await this.vipLevelFor(p.id)).tier;
    if (CHAT_ROOMS[room]! > tierIndex(tier)) throw new PlatformError('FORBIDDEN', 'That room is for higher VIP levels');
    if (this.now() - (this.shareAt.get(pid) ?? 0) < 10_000) throw new PlatformError('RATE_LIMITED', 'Give it a few seconds before sharing another');
    this.shareAt.set(pid, this.now());
    return { room, pid, p, tier, name: await this.shownName(pid, p) };
  }
  /** share a casino win in chat: the card comes from the round itself, and stays in the room like any line */
  async chatShareWin(operatorId: string, externalId: string, roundId: string, roomIn = 'en') {
    const r = (await this.store.get('rounds', String(roundId))) as Round | undefined;
    if (!r || r.playerId !== `${operatorId}:${externalId}`) throw new PlatformError('NOT_FOUND', 'That win isn’t yours to share');
    if (!(r.win > 0)) throw new PlatformError('BAD_REQUEST', 'Only a win can be shared');
    const s = await this.shareCheck(operatorId, externalId, roomIn);
    const g = await this.store.get('games', r.gameId);
    const line: ChatLine = { id: 'cl_' + this.eventId(this.now()).slice(3), operatorId, room: s.room, at: this.now(), playerId: s.pid, name: s.name, tier: s.tier, text: '',
      win: { gameId: r.gameId, game: g?.name ?? r.gameId, x: Math.round(r.payoutX * 100) / 100, win: r.win / MICRO, bet: r.bet / MICRO, currency: r.currency } };
    await this.store.put('chatLines', line);
    return { ok: true as const, id: line.id };
  }
  /** share your VIP level in chat (the level you're really at) */
  async chatShareLevel(operatorId: string, externalId: string, roomIn = 'en') {
    const s = await this.shareCheck(operatorId, externalId, roomIn);
    const v = await this.vipLevelFor(s.pid);
    const line: ChatLine = { id: 'cl_' + this.eventId(this.now()).slice(3), operatorId, room: s.room, at: this.now(), playerId: s.pid, name: s.name, tier: s.tier, text: '', level: { name: v.name, tier: v.tier } };
    await this.store.put('chatLines', line);
    return { ok: true as const, id: line.id };
  }
  async chatFeed(operatorId: string, roomIn: string, since = 0, viewer = '', externalId = '') {
    const room = CHAT_ROOMS[roomIn] !== undefined ? roomIn : 'en';
    const now = this.now();
    if (viewer) this.chatSeen.set(String(viewer).slice(0, 64), { at: now, ...(externalId ? { pid: `${operatorId}:${externalId}` } : {}) });
    for (const [k, v] of this.chatSeen) if (now - v.at > 60_000) this.chatSeen.delete(k);
    const rows = (await this.store.list('chatLines', { where: { operatorId, room } as Partial<ChatLine>, ...(since ? { from: since + 1, desc: false } : { desc: true }), limit: 60 })) as ChatLine[];
    const lines = (since ? rows : rows.reverse()).filter((l) => !l.deleted).map((l) => ({ id: l.id, at: l.at, name: l.name, tier: l.tier, text: l.text, ...(l.rain ? { rain: l.rain } : {}), ...(l.bet ? { bet: l.bet } : {}), ...(l.win ? { win: l.win } : {}), ...(l.level ? { level: l.level } : {}) }));
    return { lines, online: Math.max(1, this.chatSeen.size) };
  }
  /**
   * Who's in the chat now: players with a username, highest VIP level first, and how many more are just looking
   * (visitors, or accounts without a username). The same minute as the Online count.
   */
  private onlineCache?: { at: number; op: string; r: { players: { name: string; tier: string; level: number; levelName: string }[]; more: number; online: number } };
  async chatOnline(operatorId: string) {
    const now = this.now();
    // a busy room asks often: the same answer for 10 seconds
    if (this.onlineCache && this.onlineCache.op === operatorId && now - this.onlineCache.at < 10_000) return this.onlineCache.r;
    const ids = new Set<string>();
    let lookers = 0;
    for (const [k, v] of this.chatSeen) {
      if (now - v.at > 60_000) {
        this.chatSeen.delete(k);
        continue;
      }
      if (v.pid?.startsWith(`${operatorId}:`)) ids.add(v.pid);
      else lookers++;
    }
    const players: { name: string; tier: string; level: number; levelName: string }[] = [];
    for (const id of [...ids].slice(0, 300)) {
      const p = (await this.store.get('players', id)) as Player | undefined;
      if (!p?.name?.trim() || p.blocked) {
        lookers++;
        continue;
      }
      const lvl = Math.min(((await this.store.get('profiles', id)) as { vipLevel?: number } | undefined)?.vipLevel ?? 0, LEVELS.length - 1);
      players.push({ name: await this.shownName(id, p), tier: LEVELS[lvl]!.tier, level: lvl, levelName: LEVELS[lvl]!.name });
    }
    players.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
    // past 300 accounts, the rest are counted, not looked up
    const r = { players: players.slice(0, 100), more: Math.max(0, players.length - 100) + Math.max(0, ids.size - 300) + lookers, online: Math.max(1, this.chatSeen.size) };
    this.onlineCache = { at: now, op: operatorId, r };
    return r;
  }
  /** staff take a message down (Chat safety); it disappears for everyone */
  async chatDelete(id: string, actor: string) {
    const l = await this.store.get('chatLines', id);
    if (!l) throw new PlatformError('NOT_FOUND', 'message');
    await this.store.put('chatLines', { ...l, deleted: true });
    await this.audit(actor, 'chat.delete', l.playerId, { id, text: l.text });
    return { ok: true };
  }
  /** a player reports a chat message; staff see reports in Chat safety */
  async chatReport(operatorId: string, externalId: string, about: string, text: string, why: string) {
    const by = `${operatorId}:${externalId}`;
    const recent = (await this.store.list('audit', { from: this.now() - 3_600_000, limit: 200 })) as AuditEntry[];
    if (recent.filter((a) => a.action === 'chat.report' && a.actor === by).length >= 10) throw new PlatformError('RATE_LIMITED', 'too many reports, try again later');
    await this.audit(by, 'chat.report', String(about).slice(0, 40), { text: cleanChat(text, 200), why: String(why).slice(0, 40) });
    return { ok: true };
  }
  /**
   * Staff message a player: an on-site notification (their bell, and a pop-up if they're on the site), an email, or
   * both. Email goes out once an email provider (Optimove) is connected; until then it waits in the outbox, marked
   * so. Every message is in the audit log and in the player's 360.
   */
  async sendMessage(playerId: string, input: { title?: unknown; body?: unknown; link?: unknown; channels?: unknown }, actor: string) {
    const p = await this.player(playerId);
    const title = String(input.title ?? '').trim().slice(0, 80);
    const body = String(input.body ?? '').trim().slice(0, 400);
    if (!title) throw new PlatformError('BAD_REQUEST', 'Give the message a title');
    if (!body) throw new PlatformError('BAD_REQUEST', 'Write the message');
    const link = String(input.link ?? '').trim();
    if (link && !/^(view:[a-z0-9-]{1,40}|game:[a-z0-9-]{1,60}|https:\/\/[^\s"'<>]{1,300})$/.test(link)) throw new PlatformError('BAD_REQUEST', 'Link: a lobby page, a game or an https address');
    const want = Array.isArray(input.channels) ? input.channels.map(String) : ['site'];
    const channels = (['site', 'email'] as const).filter((c) => want.includes(c));
    if (!channels.length) throw new PlatformError('BAD_REQUEST', 'Pick at least one way to send it');
    const email = channels.includes('email') ? (p.email ? { to: p.email, status: 'queued' as const } : { status: 'no-email' as const }) : undefined;
    const msg: StaffMessage = { id: randomId('msg_'), operatorId: p.operatorId, playerId, at: this.now(), title, body, link: link || undefined, channels: [...channels], by: actor, email };
    // email goes out now when an email service is connected; otherwise it waits, marked queued
    if (email?.status === 'queued' && this.mailer) {
      const site = (this.opts.publicUrl ?? '').replace(/\/$/, '');
      const href = link.startsWith('https://') ? link : link.startsWith('view:') ? pathOf(link.slice(5)) : link.startsWith('game:') ? `casino/games/${link.slice(5)}` : '';
      const ok = await this.sendTemplate(p.email, 'team-message', { title, body, link: href.startsWith('https://') ? href : site ? `${site}/${href}` : href }, { player: p });
      msg.email = { to: p.email!, status: ok ? 'sent' : 'failed' };
    }
    await this.store.put('messages', msg);
    await this.audit(actor, 'player.message', playerId, { title, channels, email: msg.email?.status });
    return msg;
  }
  /** what staff have sent this player, newest first */
  async playerMessages(playerId: string) {
    return (await this.store.list('messages', { where: { playerId } as Partial<StaffMessage>, desc: true, limit: 50 })) as StaffMessage[];
  }
  /** the player's on-site messages from staff, newer than they've already got */
  async inbox(operatorId: string, externalId: string, since: number) {
    const id = `${operatorId}:${externalId}`;
    const rows = (await this.store.list('messages', { where: { playerId: id } as Partial<StaffMessage>, from: since + 1, desc: true, limit: 20 })) as StaffMessage[];
    const out = rows.filter((m) => m.channels.includes('site')).map((m) => ({ id: m.id, at: m.at, title: m.title, body: m.body, link: m.link, kind: m.kind ?? 'team' }));
    // new games: one note for everyone (kept on the launch, not copied to each player), for accounts that existed when it launched
    const p = await this.store.get('players', id);
    if (p && !p.blocked) {
      const games = new Map(((await this.store.list('games', { limit: 1000 })) as GameEntry[]).map((g) => [g.id, g]));
      for (const l of await this.launchesSince(since)) {
        const g = games.get(l.gameId);
        if (!g || g.status !== 'live' || (p.createdAt && p.createdAt > l.at)) continue;
        const line = launchLine(g.description) || 'Out now. Try it in demo or for real.';
        out.push({ id: `launch-${g.id}`, at: l.at, title: `New game: ${g.name}`, body: line, link: `game:${g.id}`, kind: 'release' as never });
      }
      // new features: from launch (or when the team told everyone, if sooner), for two weeks, to every player
      const log = await this.featureLog();
      for (const [id, f] of Object.entries(Platform.FEATURES)) {
        const told = Math.min(log.find((x) => x.id === id)?.toldAt ?? Infinity, f.launchedAt);
        if (told > this.now() || told <= since || told < this.now() - 14 * DAY) continue;
        out.push({ id: `feature-${id}`, at: told, title: f.title, body: f.body, link: f.link, kind: 'release' as never });
      }
    }
    return { rows: out.sort((a, b) => b.at - a.at) };
  }

  /** staff mute a player in chat for a while (0 minutes lifts it) */
  async chatMutePlayer(id: string, minutes: number, reason: string, actor: string) {
    const p = await this.player(id);
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > 525_600) throw new PlatformError('BAD_REQUEST', 'minutes');
    p.chatMute = minutes > 0 ? { until: this.now() + minutes * 60_000, reason: reason.trim().slice(0, 120), by: actor } : undefined;
    if (minutes === 0 && p.chat) p.chat = { ...p.chat, mutedUntil: undefined, strikes: [] };
    await this.store.put('players', p);
    await this.audit(actor, minutes > 0 ? 'chat.mute' : 'chat.unmute', id, minutes > 0 ? { minutes, reason } : undefined);
    return { chatMute: p.chatMute ?? null };
  }
  /**
   * Staff say a blocked message was fine: the player's strike for it is taken back, it leaves the blocked list, and
   * with `always` the same message always goes through from now on.
   */
  async chatAllow(auditId: string, always: boolean, actor: string) {
    const a = (await this.store.get('audit', auditId)) as AuditEntry | undefined;
    if (!a || a.action !== 'chat.blocked') throw new PlatformError('NOT_FOUND', 'blocked message');
    const text = String((a.detail as { text?: string } | undefined)?.text ?? '');
    const p = (await this.store.get('players', a.target)) as Player | undefined;
    if (p?.chat?.strikes?.length) {
      const strikes = [...p.chat.strikes];
      const i = strikes.findIndex((t) => Math.abs(t - a.at) < 5_000);
      strikes.splice(i >= 0 ? i : strikes.length - 1, 1);
      p.chat = { ...p.chat, strikes };
      await this.store.put('players', p);
    }
    if (always && text) {
      const pr = await this.promos();
      if (!pr.chat.allowed.includes(text.toLowerCase())) await this.updatePromos({ chat: { ...pr.chat, allowed: [...pr.chat.allowed, text.toLowerCase()] } } as never, actor);
    }
    await this.audit(actor, 'chat.allowed', a.target, { ref: auditId, text, always });
    return { ok: true };
  }
  /** for the back office: reports, blocked messages and mutes over the last week */
  async chatSafety(days = 7) {
    const list = (await this.store.list('audit', { from: this.now() - days * 86_400_000, limit: 2000 })) as AuditEntry[];
    const pick = (a: AuditEntry) => ({ at: a.at, actor: a.actor, target: a.target, action: a.action, detail: a.detail });
    const all = list.filter((a) => a.action.startsWith('chat.')).sort((x, y) => y.at - x.at);
    // a blocked message staff have allowed, or one today's rules would let through (a filter mistake since fixed), drops off
    const rules = this.chatRules(await this.promos());
    const allowedIds = new Set(all.filter((a) => a.action === 'chat.allowed').map((a) => String((a.detail as { ref?: string } | undefined)?.ref ?? '')));
    const chat = all.filter((a) => a.action !== 'chat.blocked' || (!allowedIds.has(a.id) && screenChat(String((a.detail as { text?: string } | undefined)?.text ?? ''), rules).verdict === 'block'));
    return {
      reports: chat.filter((a) => a.action === 'chat.report').slice(0, 100).map(pick),
      blocked: chat.filter((a) => a.action === 'chat.blocked').slice(0, 100).map((a) => ({ ...pick(a), id: a.id })),
      mutes: chat.filter((a) => /^chat\.(autoMute|mute|unmute)$/.test(a.action)).slice(0, 100).map(pick),
      counts: { reports: chat.filter((a) => a.action === 'chat.report').length, blocked: chat.filter((a) => a.action === 'chat.blocked').length, mutes: chat.filter((a) => a.action === 'chat.autoMute' || a.action === 'chat.mute').length },
    };
  }

  async rainJoin(operatorId: string, externalId: string, currency: string, id: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    this.assertNoBreak(p);
    const pr = await this.promos();
    const elig = await this.rainEligible(p, pr);
    if (!elig.ok) throw new PlatformError('BAD_REQUEST', elig.why);
    // old clients send the slot id without the operator
    const rid = id.includes(':') ? id : `${operatorId}:${id}`;
    let r = await this.store.get('rains', rid);
    if (!r) {
      const slot = this.rainSlots(pr, this.now()).find((x) => `${operatorId}:${x.id}` === rid);
      if (slot && this.now() >= slot.opensAt && this.now() < slot.closesAt) r = await this.rainRecord(operatorId, slot);
    }
    if (!r || r.operatorId !== operatorId) throw new PlatformError('NOT_FOUND', 'rain');
    return this.withLock('rain:' + rid, async () => {
      const cur = (await this.store.get('rains', rid))!;
      if (cur.status !== 'open' || this.now() >= cur.closesAt) throw new PlatformError('BAD_REQUEST', 'that rain has closed');
      if (cur.entrants.some((e) => e.playerId === p.id)) throw new PlatformError('BAD_REQUEST', 'you’re already in this rain');
      let balance: Micros | undefined;
      if (cur.entryUsd > 0) {
        if (op.walletMode !== 'internal') throw new PlatformError('BAD_REQUEST', 'paid rains need the casino wallet');
        const cost = await this.fromUsd(Math.round(cur.entryUsd * MICRO), currency);
        if ((await this.internal.balance(op, p, currency)) < cost) throw new PlatformError('INSUFFICIENT_FUNDS', 'not enough balance');
        balance = await this.adjustBalance(p.id, currency, -cost, `entry:rain:${cur.id}`, 'chat');
      }
      const next: RainDrop = { ...cur, entrants: [...cur.entrants, { playerId: p.id, name: await this.shownName(p.id, p), currency, at: this.now() }] };
      await this.store.put('rains', next);
      await this.note(p.id, 'rain.joined', { rainId: cur.id, kind: cur.kind, entryUsd: cur.entryUsd });
      return { joined: true, balance, entrants: next.entrants.length, potUsd: this.rainPotUsd(next) };
    });
  }
  /** old clients: joining was collecting. Now it's joining */
  async rainClaim(operatorId: string, externalId: string, currency: string, id: string) {
    return this.rainJoin(operatorId, externalId, currency, id);
  }
  /** draw every rain whose time is up: random winners (fair, from the seed), the pot split equally, paid to their balances */
  async drawRains() {
    const due = ((await this.store.list('rains', { where: { status: 'open' } as Partial<RainDrop>, limit: 50 })) as RainDrop[]).filter((r) => r.closesAt <= this.now());
    const done: string[] = [];
    for (const r0 of due)
      await this.withLock('rain:' + r0.id, async () => {
        const r = (await this.store.get('rains', r0.id))!;
        if (r.status !== 'open') return;
        const n = r.entrants.length;
        const count = n === 0 ? 0 : r.kind === 'pot' ? Math.min(r.seats, n, Math.max(1, Math.round(n * (r.winShare ?? 0.2)))) : Math.min(r.seats, n);
        const keyed = await Promise.all(r.entrants.map(async (e) => ({ e, k: await hmacHex(r.serverSeed, `${r.id}:${e.playerId}`) })));
        keyed.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
        const potUsd = this.rainPotUsd(r);
        const eachUsd = count ? Math.floor((potUsd / count) * 100) / 100 : 0;
        const winners: NonNullable<RainDrop['winners']> = [];
        for (const { e } of keyed.slice(0, count)) {
          try {
            const amount = await this.fromUsd(Math.round(eachUsd * MICRO), e.currency);
            await this.adjustBalance(e.playerId, e.currency, amount, `rain:${r.id}`, 'rain');
            await this.note(e.playerId, 'rain.won', { rainId: r.id, kind: r.kind, amountUsd: eachUsd });
            winners.push({ playerId: e.playerId, name: e.name, amountUsd: eachUsd });
          } catch {
            /* a player whose balance the operator holds can't be paid here: skipped, logged in the draw */
          }
        }
        await this.store.put('rains', { ...r, status: 'drawn', winners, eachUsd, potUsd, drawnAt: this.now() });
        done.push(r.id);
      });
    // the Weekly Raffle rides the same job: looked at every few seconds, so it draws on time
    const raffle = await this.drawRaffles().catch(() => ({ drawn: 0, called: 0 }));
    return { drawn: done.length, raffle };
  }

  // ------------------------------------------------------------------ the Weekly Raffle
  /** draws are numbered from the first one after this (#1) */
  static RAFFLE_EPOCH = Date.UTC(2026, 11, 14);
  /** the draw a moment belongs to: the next draw time after it, and the week before that */
  raffleSlot(pr: Promos, at: number) {
    const rf = pr.raffle;
    const D = 86_400_000, W = 7 * D;
    const next = (t: number) => {
      const d = new Date(t);
      let drawAt = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), rf.drawHour, rf.drawMinute ?? 0) + ((rf.drawDow - d.getUTCDay() + 7) % 7) * D;
      if (drawAt <= t) drawAt += W;
      return drawAt;
    };
    const drawAt = next(at);
    const no = Math.round((drawAt - next(Platform.RAFFLE_EPOCH)) / W) + 1;
    return { drawAt, opensAt: drawAt - W, no, day: new Date(drawAt).toISOString().slice(0, 10) };
  }
  /**
   * The current draw: the open one if there is one (saving a new draw day or time moves it, see raffleReschedule),
   * else the next draw after the last one, made the first time it's looked at (its seed fixed then).
   * An open draw follows the prize, winners and wager-per-ticket settings.
   */
  private async raffleRecord(operatorId: string, pr: Promos, at = this.now()): Promise<RaffleDraw> {
    const rf = pr.raffle;
    const sync = async (r: RaffleDraw) => {
      if (r.prizeUsd === rf.prizeUsd && r.winners === rf.winners && r.perTicketUsd === rf.perTicketUsd) return r;
      return this.withLock('raffle:' + r.id, async () => {
        const again = (await this.store.get('raffles', r.id))!;
        if (again.status !== 'open') return again;
        const synced = { ...again, prizeUsd: rf.prizeUsd, winners: rf.winners, perTicketUsd: rf.perTicketUsd };
        await this.store.put('raffles', synced);
        return synced;
      });
    };
    const open = ((await this.store.list('raffles', { where: { operatorId, status: 'open' } as Partial<RaffleDraw>, limit: 5 })) as RaffleDraw[]).sort((a, b) => a.drawAt - b.drawAt);
    if (open[0]) return sync(open[0]);
    return this.withLock('raffle:new:' + operatorId, async () => {
      const again = ((await this.store.list('raffles', { where: { operatorId, status: 'open' } as Partial<RaffleDraw>, limit: 5 })) as RaffleDraw[]).sort((a, b) => a.drawAt - b.drawAt);
      if (again[0]) return again[0];
      const last = ((await this.store.list('raffles', { where: { operatorId } as Partial<RaffleDraw>, desc: true, limit: 1 })) as RaffleDraw[])[0];
      const slot = this.raffleSlot(pr, Math.max(at, last?.drawAt ?? 0));
      // a draw already made for that day (a test draw run early): the next one that day gets its own id
      let day = slot.day;
      for (let i = 2; await this.store.get('raffles', `${operatorId}:raffle-${day}`); i++) day = `${slot.day}-${i}`;
      const serverSeed = randomHex(32);
      const r: RaffleDraw = {
        id: `${operatorId}:raffle-${day}`, operatorId, no: Math.max(slot.no, (last?.no ?? 0) + 1), day, opensAt: Math.max(slot.opensAt, last?.drawAt ?? 0), drawAt: slot.drawAt, status: 'open',
        prizeUsd: rf.prizeUsd, winners: rf.winners, perTicketUsd: rf.perTicketUsd, sold: 0, serverSeed, serverSeedHash: await sha256Hex(serverSeed),
      };
      await this.store.put('raffles', r);
      return r;
    });
  }
  /**
   * A local test server only: draw this week's raffle in `minutes` (0 = now, 5 = after the 5-minute call), so the
   * whole flow can be watched without waiting for the real draw time.
   */
  async raffleTestDraw(minutes: number, by: string) {
    if (!this.opts.testTools) throw new PlatformError('FORBIDDEN', 'Only on a local test server (TEST_TOOLS=on)');
    const pr = await this.promos();
    const r = await this.raffleRecord('house', pr);
    const drawAt = this.now() + Math.max(0, Math.min(60, Number(minutes) || 0)) * 60_000 + (minutes > 0 ? 2_000 : 0);
    await this.withLock('raffle:' + r.id, async () => {
      const again = (await this.store.get('raffles', r.id))!;
      if (again.status !== 'open') throw new PlatformError('BAD_REQUEST', 'That draw is already drawn');
      const { calledAt: _c, ...rest } = again;
      await this.store.put('raffles', { ...rest, drawAt });
    });
    await this.audit(by, 'raffle.testDraw', r.id, { minutes });
    if (!minutes) await this.drawRaffles(true);
    else this.raffleLook = 0;
    return { drawAt };
  }
  /** what a player wagered with real money between two moments, in USD */
  private async wagerUsdBetween(playerId: string, from: number, to: number) {
    const fx = (await this.settings()).fxToUsd;
    const bets = (await this.store.list('txs', { where: { playerId, type: 'bet' } as Partial<Tx>, from, to: to - 1, desc: false })) as Tx[];
    return bets.reduce((a, t) => a + (t.status === 'ok' ? (t.amount * (fx[t.currency] ?? 1)) / MICRO : 0), 0);
  }
  /**
   * Give a player the tickets they've earned in a draw and haven't got yet (one free when claimed, one for every
   * `perTicketUsd` wagered that week). Run inside the draw's lock: tickets are numbered in the order they go out.
   */
  private async raffleIssue(draw: RaffleDraw, p: Player, wagerUsd: number, pr: Promos, claimFree = false) {
    const id = `${draw.id}:${p.id}`;
    const now = this.now();
    const e: RaffleEntry = (await this.store.get('raffleEntries', id)) ?? { id, operatorId: draw.operatorId, playerId: p.id, day: draw.day, drawId: draw.id, free: false, tickets: [], seen: 0, at: now, updatedAt: now };
    if (claimFree) e.free = true;
    let earned = Math.floor(wagerUsd / draw.perTicketUsd + 1e-9);
    if (pr.raffle.maxTickets > 0) earned = Math.min(earned, pr.raffle.maxTickets);
    const add = (e.free ? 1 : 0) + earned - e.tickets.length;
    if (add <= 0 && !claimFree) return { draw, entry: e, added: [] as number[] };
    const added: number[] = [];
    for (let i = 0; i < Math.max(0, add); i++) added.push(draw.sold + i + 1);
    const d2 = { ...draw, sold: draw.sold + added.length };
    e.tickets = [...e.tickets, ...added];
    e.updatedAt = now;
    if (added.length) await this.store.put('raffles', d2);
    await this.store.put('raffleEntries', e);
    return { draw: d2, entry: e, added };
  }
  /** a draw as players see it: the seed only after the draw, winners by username */
  private raffleView(r: RaffleDraw) {
    const each = r.winners ? Math.floor((r.prizeUsd / r.winners) * 100) / 100 : 0;
    return {
      id: r.id, no: r.no, opensAt: r.opensAt, drawAt: r.drawAt, status: r.status, prizeUsd: r.prizeUsd, winners: r.winners, eachUsd: each,
      perTicketUsd: r.perTicketUsd, sold: r.sold, players: r.players, serverSeedHash: r.serverSeedHash,
      serverSeed: r.status === 'drawn' ? r.serverSeed : undefined, drawnAt: r.drawnAt,
      results: r.results?.map((x) => ({ ticket: x.ticket, name: x.name, amountUsd: x.amountUsd })),
    };
  }
  /**
   * The raffle for the lobby: this week's draw, the player's tickets (new ones handed out here, so the lobby can
   * reveal them), what's left to wager for the next ticket, and the last draws' winning tickets.
   */
  async raffleInfo(operatorId = 'house', externalId?: string) {
    const pr = await this.promos();
    await this.drawRaffles();
    const rf = pr.raffle;
    const draw0 = await this.raffleRecord(operatorId, pr);
    let draw = draw0;
    let me: Record<string, unknown> | undefined;
    const pid = externalId ? `${operatorId}:${externalId}` : undefined;
    const p = pid ? await this.store.get('players', pid) : undefined;
    if (p && rf.enabled) {
      const wagerUsd = await this.wagerUsdBetween(p.id, draw.opensAt, Math.min(this.now() + 1, draw.drawAt));
      const out = await this.withLock('raffle:' + draw.id, async () => this.raffleIssue((await this.store.get('raffles', draw.id)) ?? draw, p, wagerUsd, pr));
      draw = out.draw;
      const e = out.entry;
      const earned = Math.floor(wagerUsd / draw.perTicketUsd + 1e-9);
      const capped = rf.maxTickets > 0 && earned >= rf.maxTickets;
      me = {
        tickets: e.tickets, free: e.free, canClaimFree: rf.freeTicket && !e.free && !!p.email,
        needsVerify: !!p.email && !p.verified,
        fresh: e.tickets.slice(e.seen), wagerUsd: Math.round(wagerUsd * 100) / 100,
        toNextUsd: capped ? 0 : Math.round((draw.perTicketUsd - (wagerUsd % draw.perTicketUsd)) * 100) / 100, capped,
      };
    }
    // the last draws (the newest first), and anything this player won in them
    const past = ((await this.store.list('raffles', { where: { operatorId, status: 'drawn' } as Partial<RaffleDraw>, desc: true, limit: 8 })) as RaffleDraw[]);
    const won = p ? past.flatMap((r) => (r.results ?? []).filter((x) => x.playerId === p.id).map((x) => ({ drawId: r.id, no: r.no, ticket: x.ticket, amountUsd: x.amountUsd }))) : [];
    let lastMine: number[] | undefined;
    if (p && past[0]) lastMine = (await this.store.get('raffleEntries', `${past[0].id}:${p.id}`))?.tickets;
    return { enabled: rf.enabled, freeTicket: rf.freeTicket, draw: this.raffleView(draw), me, last: past.map((r) => this.raffleView(r)), won, lastMine: lastMine ?? [] };
  }
  /**
   * The welcome-back check-in: where the player stands now (VIP, today's race, raffle tickets, today's mission, what
   * they can claim) and what happened since `since` (their last visit): a raffle drawn, yesterday's race, tips in,
   * new games. One call, so the pop-up opens with everything at once.
   */
  async checkIn(operatorId: string, externalId: string, currency: string, since: number) {
    const now = this.now();
    const from = Number.isFinite(since) && since > 0 && since < now ? Math.max(since, now - 30 * 86_400_000) : now - 86_400_000;
    const p = await this.player(`${operatorId}:${externalId}`);
    const fx = (await this.settings()).fxToUsd[currency] ?? 1;
    const usd = (m: number) => Math.round(((m * fx) / MICRO) * 100) / 100;
    const [vip, race, raffle, missions, rewards] = await Promise.all([
      this.vip(operatorId, externalId, currency),
      this.race(operatorId, externalId, currency, 1).catch(() => null),
      this.raffleInfo(operatorId, externalId).catch(() => null),
      this.missions(operatorId, externalId, currency).catch(() => null),
      this.rewards(operatorId, externalId, currency).catch(() => []),
    ]);
    const today = missions?.days.find((d) => d.day === missions.today);
    const claim = (rewards as { id: string; name: string; amount: number; readyAt: number; locked?: string }[]).filter((r) => r.amount > 0 && r.readyAt <= now && !r.locked);
    // since the last visit
    const drawn = raffle?.last.filter((d) => (d.drawnAt ?? d.drawAt) > from) ?? [];
    const tips = ((await this.store.list('events', { where: { playerId: p.id, type: 'tip.received' } as Partial<PlayerEvent>, from, desc: true, limit: 20 })) as PlayerEvent[])
      .map((e) => ({ from: String((e.data as { fromName?: string }).fromName ?? 'Someone'), amountUsd: Number((e.data as { amountUsd?: number }).amountUsd ?? 0), at: e.at }));
    // new games since the last visit: launches (the moment a game went live on the site), newest first; a game the
    // launch job hasn't picked up yet (it runs every minute) goes by its release date
    const liveGames = (await this.games()).filter((g) => g.status === 'live');
    const log = await this.launchLog();
    const told = (await this.launchesSince(from)).filter((l) => liveGames.some((g) => g.id === l.gameId));
    const unlogged = liveGames.filter((g) => !log.some((l) => l.gameId === g.id) && Date.parse(g.releasedAt) > from).map((g) => ({ gameId: g.id, at: Date.parse(g.releasedAt) }));
    const games = [...told, ...unlogged].sort((a, b) => b.at - a.at).map((l) => l.gameId);
    // tournaments they played that finished since then: where they came and what they won
    const tours = ((await this.store.list('tourEntries', { where: { playerId: p.id } as Partial<TourEntry>, limit: 200 })) as TourEntry[])
      .filter((e) => (e.settledAt ?? 0) > from)
      .map((e) => ({ name: tourById(e.tourId, now)?.name ?? 'A tournament', rank: e.rank ?? 0, prizeUsd: e.prizeUsd ?? 0, at: e.settledAt! }))
      .sort((a, b) => b.at - a.at);
    return {
      name: p.name ?? p.externalId,
      since: from,
      vip: { level: vip.level.name, tier: vip.level.tier, next: vip.next?.name ?? null, progress: vip.progress, rakeback: vip.rakeback },
      race: race ? { name: race.name, poolUsd: race.poolUsd, paid: race.paid, racers: race.racers, endsAt: race.endsAt, cutUsd: race.cutUsd, rank: race.me.rank, wageredUsd: race.me.wageredUsd, prizeUsd: race.me.prizeUsd, yesterday: race.yesterday ?? null } : null,
      raffle: raffle?.enabled ? { no: raffle.draw.no, drawAt: raffle.draw.drawAt, prizeUsd: raffle.draw.prizeUsd, tickets: (raffle.me?.tickets as number[] | undefined)?.length ?? 0, canClaimFree: !!raffle.me?.canClaimFree, toNextUsd: Number(raffle.me?.toNextUsd ?? 0) } : null,
      mission: today ? { title: today.title, have: today.have, need: today.need, unit: today.unit, state: today.state, gameId: today.gameId ?? null, reward: today.reward.type === 'cash' ? { type: 'cash' as const, usd: today.reward.usd } : { type: 'spins' as const, count: today.reward.count, gameName: today.reward.gameName } } : null,
      claim: claim.map((r) => ({ id: r.id, name: r.name, usd: usd(r.amount) })),
      claimUsd: Math.round(claim.reduce((a, r) => a + usd(r.amount), 0) * 100) / 100,
      happened: {
        draws: drawn.map((d) => ({ no: d.no, winners: d.winners, prizeUsd: d.prizeUsd, won: raffle!.won.filter((w) => w.no === d.no).reduce((a, w) => a + w.amountUsd, 0) })),
        tips,
        games,
        tours,
      },
    };
  }
  /** claim this week's free ticket (signed-in, email confirmed, not on a break) */
  async raffleClaimFree(operatorId: string, externalId: string) {
    const pr = await this.promos();
    if (!pr.raffle.enabled) throw new PlatformError('BAD_REQUEST', 'The raffle is off right now');
    if (!pr.raffle.freeTicket) throw new PlatformError('BAD_REQUEST', 'There’s no free ticket this week');
    const p = await this.player(`${operatorId}:${externalId}`);
    this.assertNoBreak(p);
    if (p.blocked) throw new PlatformError('FORBIDDEN', 'This account is closed');
    if (!p.email) throw new PlatformError('BAD_REQUEST', 'Create an account to get your free ticket');
    if (!p.verified) throw new PlatformError('BAD_REQUEST', 'Confirm your email to get your free ticket');
    const draw0 = await this.raffleRecord(operatorId, pr);
    if (draw0.status !== 'open' || this.now() >= draw0.drawAt) throw new PlatformError('BAD_REQUEST', 'This week’s draw is closed');
    const wagerUsd = await this.wagerUsdBetween(p.id, draw0.opensAt, Math.min(this.now() + 1, draw0.drawAt));
    const out = await this.withLock('raffle:' + draw0.id, async () => {
      const d = (await this.store.get('raffles', draw0.id)) ?? draw0;
      const had = await this.store.get('raffleEntries', `${d.id}:${p.id}`);
      if (had?.free) throw new PlatformError('BAD_REQUEST', 'You’ve got this week’s free ticket already');
      return this.raffleIssue(d, p, wagerUsd, pr, true);
    });
    await this.audit(`player:${p.id}`, 'raffle.free', out.draw.id, { tickets: out.added });
    return { tickets: out.entry.tickets, fresh: out.entry.tickets.slice(out.entry.seen) };
  }
  /** the player has watched their new tickets revealed */
  async raffleSeen(operatorId: string, externalId: string, upTo: number) {
    const pr = await this.promos();
    const draw = await this.raffleRecord(operatorId, pr);
    const id = `${draw.id}:${operatorId}:${externalId}`;
    const e = await this.store.get('raffleEntries', id);
    if (!e) return { seen: 0 };
    const seen = Math.max(e.seen, Math.min(e.tickets.length, Math.round(Number(upTo) || 0)));
    if (seen !== e.seen) await this.store.put('raffleEntries', { ...e, seen });
    return { seen };
  }
  private raffleLook = 0;
  /**
   * Draw any raffle whose time has come, and tell ticket holders five minutes before. Every ticket earned that
   * week is handed out first (players who never opened the raffle still get theirs), then the winning tickets are
   * the ones with the lowest HMAC(seed, drawId:ticket). Each wins prize ÷ winners, paid to the balance.
   */
  async drawRaffles(force = false) {
    const now = this.now();
    if (!force && now - this.raffleLook < 10_000) return { drawn: 0, called: 0 };
    this.raffleLook = now;
    const open = (await this.store.list('raffles', { where: { status: 'open' } as Partial<RaffleDraw>, limit: 20 })) as RaffleDraw[];
    let drawn = 0, called = 0;
    const pr = await this.promos();
    for (const r0 of open) {
      // an hour to go: an email to everyone holding a ticket (once; not when the draw is already minutes away)
      if (!r0.soonAt && r0.drawAt - now <= 60 * 60_000 && r0.drawAt - now > 10 * 60_000) {
        const done = await this.withLock('raffle:' + r0.id, async () => {
          const r = (await this.store.get('raffles', r0.id))!;
          if (r.soonAt || r.status !== 'open') return false;
          await this.store.put('raffles', { ...r, soonAt: now });
          return true;
        });
        if (done) {
          const each = r0.winners ? Math.floor((r0.prizeUsd / r0.winners) * 100) / 100 : 0;
          const mins = Math.max(1, Math.round((r0.drawAt - now) / 60_000));
          const entries = (await this.store.list('raffleEntries', { where: { operatorId: r0.operatorId, day: r0.day } as Partial<RaffleEntry>, limit: 100_000 })) as RaffleEntry[];
          // a note in the bell (and a toast on the site) for every holder, and the email where they take emails
          let holders = 0, sent = 0;
          for (const e of entries) {
            if (!e.tickets.length) continue;
            const p = await this.store.get('players', e.playerId);
            if (!p || p.blocked) continue;
            holders++;
            const word = mins >= 55 ? 'in 1 hour' : `in ${mins} minutes`;
            await this.notePlayer(p, 'raffle', `Raffle #${r0.no} draws ${word}`, `You have ${e.tickets.length} ticket${e.tickets.length === 1 ? '' : 's'} in. ${r0.winners} winning tickets win $${each.toFixed(2)} each, drawn live.`, 'view:raffle').catch(() => undefined);
            if (p.email && (await this.sendTemplate(p.email, 'raffle-soon', { no: String(r0.no), tickets: String(e.tickets.length), held: heldText(e.tickets.length), winners: String(r0.winners), each: moneyText(each), prize: String(r0.prizeUsd), when: word }, { player: p }).catch(() => false))) sent++;
          }
          // what went out, for the back office (an email is skipped for an unconfirmed address, a test account or emails turned off)
          await this.withLock('raffle:' + r0.id, async () => {
            const r = (await this.store.get('raffles', r0.id))!;
            if (r.soonAt === now) await this.store.put('raffles', { ...r, soonHolders: holders, soonSent: sent });
          });
          await this.audit('system:raffle', 'raffle.reminded', r0.id, { holders, emails: sent });
        }
      }
      // five minutes to go: a bell note to everyone holding a ticket (the lobby shows its own toast)
      if (!r0.calledAt && r0.drawAt - now <= 5 * 60_000 && r0.drawAt > now) {
        const done = await this.withLock('raffle:' + r0.id, async () => {
          const r = (await this.store.get('raffles', r0.id))!;
          if (r.calledAt || r.status !== 'open') return false;
          await this.store.put('raffles', { ...r, calledAt: now });
          return true;
        });
        if (done) {
          called++;
          const entries = (await this.store.list('raffleEntries', { where: { operatorId: r0.operatorId, day: r0.day } as Partial<RaffleEntry>, limit: 100_000 })) as RaffleEntry[];
          for (const e of entries) {
            const p = await this.store.get('players', e.playerId);
            if (p && !p.blocked) await this.notePlayer(p, 'raffle', `Raffle #${r0.no} draws in 5 minutes`, `You have ${e.tickets.length} ticket${e.tickets.length === 1 ? '' : 's'} in. Watch the winning tickets come out live.`, 'view:raffle-draw').catch(() => undefined);
          }
        }
      }
      if (r0.drawAt > now) continue;
      const results = await this.withLock('raffle:' + r0.id, async () => {
        let r = (await this.store.get('raffles', r0.id))!;
        if (r.status !== 'open') return null;
        // hand out every ticket earned that week
        const bets = (await this.store.list('txs', { where: { type: 'bet' } as Partial<Tx>, from: r.opensAt, to: r.drawAt - 1, desc: false })) as Tx[];
        const fx = (await this.settings()).fxToUsd;
        const by = new Map<string, number>();
        for (const t of bets) if (t.status === 'ok') by.set(t.playerId, (by.get(t.playerId) ?? 0) + (t.amount * (fx[t.currency] ?? 1)) / MICRO);
        const entries0 = (await this.store.list('raffleEntries', { where: { operatorId: r.operatorId, day: r.day } as Partial<RaffleEntry>, limit: 100_000 })) as RaffleEntry[];
        const ids = new Set([...by.keys(), ...entries0.map((e) => e.playerId)]);
        for (const pid of ids) {
          const p = await this.store.get('players', pid);
          if (!p || p.operatorId !== r.operatorId) continue;
          r = (await this.raffleIssue(r, p, by.get(pid) ?? 0, pr)).draw;
        }
        const entries = (await this.store.list('raffleEntries', { where: { operatorId: r.operatorId, day: r.day } as Partial<RaffleEntry>, limit: 100_000 })) as RaffleEntry[];
        const owner = new Map<number, string>();
        for (const e of entries) for (const t of e.tickets) owner.set(t, e.playerId);
        const keyed = await Promise.all([...owner.keys()].map(async (t) => ({ t, k: await hmacHex(r.serverSeed, `${r.id}:${t}`) })));
        keyed.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
        const each = r.winners ? Math.floor((r.prizeUsd / r.winners) * 100) / 100 : 0;
        const out: NonNullable<RaffleDraw['results']> = [];
        for (const { t } of keyed.slice(0, r.winners)) {
          const pid = owner.get(t)!;
          const p = await this.store.get('players', pid);
          let paid = false;
          if (p && !p.blocked && each > 0) {
            try {
              await this.adjustBalance(pid, p.currency, await this.fromUsd(Math.round(each * MICRO), p.currency), `raffle:${r.id}:${t}`, 'raffle');
              paid = true;
            } catch {
              /* a balance the operator holds can't be paid here: kept in the results as unpaid */
            }
          }
          out.push({ ticket: t, playerId: pid, name: await this.shownName(pid, p), amountUsd: each, paid });
        }
        await this.store.put('raffles', { ...r, status: 'drawn', results: out, players: entries.filter((e) => e.tickets.length).length, drawnAt: this.now() });
        await this.audit('system:raffle', 'raffle.drawn', r.id, { tickets: r.sold, winners: out.map((x) => ({ ticket: x.ticket, playerId: x.playerId, amountUsd: x.amountUsd, paid: x.paid })) });
        return { r, out, entries };
      });
      if (!results) continue;
      drawn++;
      // tell everyone who had a ticket: winners what they won, the rest how it went
      const { r, out, entries } = results;
      const wins = new Map<string, typeof out>();
      for (const x of out) wins.set(x.playerId, [...(wins.get(x.playerId) ?? []), x]);
      for (const e of entries) {
        if (!e.tickets.length) continue;
        const p = await this.store.get('players', e.playerId);
        if (!p || p.blocked) continue;
        const mine = wins.get(e.playerId);
        try {
          if (mine?.length) {
            const usd = mine.reduce((a, x) => a + x.amountUsd, 0);
            const nums = mine.map((x) => `#${String(x.ticket).padStart(6, '0')}`).join(', ');
            await this.note(p.id, 'raffle.won', { drawId: r.id, amountUsd: usd, tickets: mine.map((x) => x.ticket) });
            await this.notePlayer(p, 'raffle', `Your raffle ticket won $${usd.toFixed(2)}`, `Ticket ${nums} came out in Raffle #${r.no}. It’s in your balance now.`, 'view:raffle-draw');
            await this.sendTemplate(p.email, 'raffle-won', { amount: moneyText(usd), tickets: nums, drawn: mine.length === 1 ? `Ticket ${nums} was` : `Tickets ${nums} were`, no: String(r.no) }, { player: p }).catch(() => false);
          } else {
            await this.notePlayer(p, 'raffle', `Raffle #${r.no} is drawn`, `${out.length} ticket${out.length === 1 ? '' : 's'} won $${(out[0]?.amountUsd ?? 0).toFixed(2)} each. Not yours this time: next week’s draw is open now.`, 'view:raffle-draw');
            await this.sendTemplate(p.email, 'raffle-drawn', { no: String(r.no), winners: String(out.length), each: moneyText(out[0]?.amountUsd ?? 0), tickets: String(e.tickets.length), held: heldText(e.tickets.length) }, { player: p }).catch(() => false);
          }
        } catch {
          /* one player's note failing doesn't stop the rest */
        }
      }
    }
    return { drawn, called };
  }
  /** back office: draws, newest first, with how many played; the seed only once drawn */
  async raffleList(limit = 30) {
    const rows = (await this.store.list('raffles', { desc: true, limit: Math.min(200, limit) })) as RaffleDraw[];
    return rows.map((r) => ({ ...r, serverSeed: r.status === 'drawn' ? r.serverSeed : undefined }));
  }
  /** back office: this week's draw with its entries (busiest first) */
  async raffleNow(operatorId = 'house') {
    const pr = await this.promos();
    const r = await this.raffleRecord(operatorId, pr);
    const entries = (await this.store.list('raffleEntries', { where: { operatorId, day: r.day } as Partial<RaffleEntry>, limit: 100_000 })) as RaffleEntry[];
    const top = entries.sort((a, b) => b.tickets.length - a.tickets.length).slice(0, 50);
    return {
      testTools: !!this.opts.testTools,
      draw: { ...r, serverSeed: undefined }, players: entries.length, free: entries.filter((e) => e.free).length,
      top: await Promise.all(top.map(async (e) => ({ playerId: e.playerId, name: await this.shownName(e.playerId), tickets: e.tickets.length, free: e.free }))),
    };
  }
  /** back office: rains, newest first */
  async rainList(limit = 100) {
    return ((await this.store.list('rains', { desc: true, limit: Math.min(500, limit) })) as RainDrop[]).map((r) => ({ ...r, serverSeed: r.status === 'drawn' ? r.serverSeed : undefined, potUsd: r.potUsd ?? this.rainPotUsd(r) }));
  }
  /** back office: start a rain now (free to join), drawn when its timer ends */
  async startRain(input: { poolUsd: number; seats: number; windowSec: number }, actor: string, operatorId = 'house') {
    const pool = Number(input.poolUsd), seats = Math.round(Number(input.seats)), win = Math.round(Number(input.windowSec));
    if (!(pool > 0 && pool <= 100_000)) throw new PlatformError('BAD_REQUEST', 'pool must be between $1 and $100,000');
    if (!(seats >= 1 && seats <= 1000)) throw new PlatformError('BAD_REQUEST', 'winners must be between 1 and 1,000');
    if (!(win >= 15 && win <= 3600)) throw new PlatformError('BAD_REQUEST', 'join time must be 15 seconds to an hour');
    const serverSeed = randomHex(32);
    const now = this.now();
    const r: RainDrop = { id: `${operatorId}:admin-${now.toString(36)}`, operatorId, kind: 'admin', seedUsd: pool, entryUsd: 0, seats, opensAt: now, closesAt: now + win * 1000, status: 'open', entrants: [], serverSeed, serverSeedHash: await sha256Hex(serverSeed), createdBy: actor };
    await this.store.put('rains', r);
    await this.audit(actor, 'rain.start', r.id, { poolUsd: pool, seats, windowSec: win });
    return r;
  }
  /** spend from your own balance into chat: make it rain on other players, or tip one */
  async chatSpend(operatorId: string, externalId: string, currency: string, kind: 'rain' | 'tip', amountUsd: number, to: string) {
    if (!(amountUsd >= 1 && amountUsd <= 1000)) throw new PlatformError('BAD_REQUEST', 'amount must be between $1 and $1,000');
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const amount = await this.fromUsd(Math.round(amountUsd * MICRO), currency);
    const bal = await this.internal.balance(op, p, currency);
    if (bal < amount) throw new PlatformError('INSUFFICIENT_FUNDS', 'not enough balance');
    const balance = await this.adjustBalance(p.id, currency, -amount, `${kind}:${to.slice(0, 40)}`, 'chat');
    await this.note(p.id, 'chat.spend', { kind, amountUsd });
    return { amount, balance };
  }

  // ------------------------------------------------------------------ activity feed
  /**
   * Live bets for the feed at the foot of every page: everyone's latest real-money rounds ('all'),
   * the big ones ('high', $100 and up), or the player's own ('mine', any mode). In the demo a simulated
   * stream fills the room. Amounts are in each bet's own currency; payout is the net result.
   */
  /** a player's VIP badge for public lists (bets feed, race board): 1 bronze … 7 obsidian, the site's medal scale */
  private async medalOf(playerId: string, cache: Map<string, number>) {
    let t = cache.get(playerId);
    if (t === undefined) {
      t = tierIndex((await this.vipLevelFor(playerId)).tier) + 1;
      cache.set(playerId, t);
    }
    return t;
  }
  /**
   * High Rollers, all time: every real round staked at $100 or more, newest first (the latest 300 kept). Read in full
   * once, then only what's new every 20 seconds (with the last five minutes again, so rounds that closed since count).
   */
  private highCache?: { at: number; last: number; rows: Round[] };
  private async highRounds(now: number) {
    if (this.highCache && now - this.highCache.at < 20_000) return this.highCache.rows;
    const fx = (await this.settings()).fxToUsd;
    const big = (r: Round) => (r.stake * (fx[r.currency] ?? 1)) / MICRO >= 100;
    const prev = this.highCache;
    const since = prev ? prev.last - 5 * 60_000 : undefined;
    const fresh = ((await this.store.list('rounds', { where: { playMode: 'real' } as Partial<Round>, limit: 1_000_000, ...(since !== undefined ? { from: since } : {}) })) as Round[]).filter(big);
    const byId = new Map((prev?.rows ?? []).map((r) => [r.id, r]));
    for (const r of fresh) byId.set(r.id, r);
    const rows = [...byId.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 300);
    this.highCache = { at: now, last: now, rows };
    return rows;
  }
  async feed(operatorId: string, externalId: string, kind: 'all' | 'high' | 'mine', limit = 10) {
    const now = this.now();
    const me = `${operatorId}:${externalId}`;
    const set = await this.settings();
    const fx = set.fxToUsd;
    const games = (await this.games()).filter((g) => g.status === 'live');
    const n = Math.max(1, Math.min(50, limit));
    // High Rollers looks back over the week (big bets are rare; the last 80 rounds may hold none)
    const rounds = kind === 'high'
      ? await this.highRounds(now)
      : kind === 'mine'
        ? ((await this.store.list('rounds', { where: { playerId: me } as Partial<Round>, limit: n })) as Round[])
        // everyone's latest: one read shared by every open feed for 3 seconds
        : await this.shared('feed:all', 3_000, async () => (await this.store.list('rounds', { where: { playMode: 'real' } as Partial<Round>, limit: 80 })) as Round[]);
    const live = new Set(games.map((g) => g.id));
    // players show by their display name (accounts), else their id
    const names = new Map<string, string>();
    const medals = new Map<string, number>();
    for (const id of new Set(rounds.map((r) => r.playerId))) {
      const pl = await this.store.get('players', id);
      names.set(id, await this.shownName(id, pl));
      await this.medalOf(id, medals);
    }
    const real = rounds
      .filter((r) => (r.status === 'closed' || r.status === 'debited') && live.has(r.gameId))
      .map((r) => {
        const usd = (r.stake * (fx[r.currency] ?? 1)) / MICRO;
        return { id: r.id, gameId: r.gameId, user: r.playerId === me ? 'You' : names.get(r.playerId) ?? 'player', hidden: false, mine: r.playerId === me, tier: medals.get(r.playerId) ?? 1, at: r.createdAt, currency: r.currency, bet: r.stake, x: r.payoutX, payout: r.win - r.stake, betUsd: usd, demo: r.playMode === 'fun' };
      })
      .filter((r) => kind !== 'high' || r.betUsd >= 100);
    let rows = real;
    if (kind !== 'mine' && set.demoTournaments !== false) {
      const sim = feedStream(games.map((g) => g.id), now - 10 * 60_000, now, kind === 'high').map((b) => {
        const bet = Math.round((b.betUsd / (fx[b.currency] ?? 1)) * MICRO);
        return { id: b.id, gameId: b.gameId, user: b.user, hidden: b.hidden, mine: false, tier: b.tier, at: b.at, currency: b.currency, bet, x: b.x, payout: Math.round(bet * b.x) - bet, betUsd: b.betUsd, demo: false };
      });
      rows = [...real, ...sim];
    }
    rows.sort((a, b) => b.at - a.at);
    return rows.slice(0, n);
  }

  /** how many are playing each game: real players in the last 15 minutes, plus (in the demo) the feed's simulated room */
  /**
   * Games ranked by real money over the last 7 days: most wagered (turnover) and biggest earners (GGR). Only the order
   * leaves the server, never the amounts, so a lobby row can use it without showing what any game makes.
   */
  private ranksCache?: { at: number; r: { wagered: string[]; ggr: string[] } };
  async gameRanks() {
    const now = this.now();
    if (this.ranksCache && now - this.ranksCache.at < 300_000) return this.ranksCache.r;
    const fx = (await this.settings()).fxToUsd;
    const rows = (await this.store.list('stats', { from: dayOf(now - 6 * 86_400_000), to: dayOf(now), desc: false })) as DailyStat[];
    const by = new Map<string, { stake: number; ggr: number }>();
    for (const x of rows) {
      const f = fx[x.currency] ?? 1;
      const a = by.get(x.gameId) ?? { stake: 0, ggr: 0 };
      a.stake += x.stake * f;
      a.ggr += (x.stake - x.win) * f;
      by.set(x.gameId, a);
    }
    const list = [...by].filter(([, a]) => a.stake > 0);
    const r = { wagered: [...list].sort((a, b) => b[1].stake - a[1].stake).map(([id]) => id), ggr: [...list].sort((a, b) => b[1].ggr - a[1].ggr).map(([id]) => id) };
    this.ranksCache = { at: now, r };
    return r;
  }
  async playing() {
    return this.shared('playing', 15_000, () => this.playingRead());
  }
  private async playingRead() {
    const now = this.now();
    const set = await this.settings();
    const games = (await this.games()).filter((g) => g.status === 'live');
    const out: Record<string, number> = Object.fromEntries(games.map((g) => [g.id, 0]));
    const seen = new Map<string, Set<string>>();
    const add = (g: string, u: string) => {
      if (!(g in out)) return;
      if (!seen.has(g)) seen.set(g, new Set());
      seen.get(g)!.add(u);
    };
    // real players: each counts once, on the game they played last, if that was in the last 10 minutes
    const rounds = (await this.store.list('rounds', { from: now - 10 * 60_000, limit: 3000 })) as Round[];
    const latest = new Map<string, Round>();
    for (const r of rounds) if (!latest.has(r.playerId) || r.createdAt > latest.get(r.playerId)!.createdAt) latest.set(r.playerId, r);
    for (const r of latest.values()) add(r.gameId, r.playerId);
    if (set.demoTournaments !== false) {
      // the simulated room: each name seen in the last 15 minutes is someone playing, scaled to a busy evening
      for (const b of feedStream(games.map((g) => g.id), now - 15 * 60_000, now)) add(b.gameId, b.user);
      for (const [g, s] of seen) out[g] = s.size;
      for (const g of Object.keys(out)) out[g] = Math.round(out[g]! * 2.6 + ((Math.floor(now / 60_000) * 7 + g.length * 13) % 9));
    } else for (const [g, s] of seen) out[g] = s.size;
    return { games: out, total: Object.values(out).reduce((a, b) => a + b, 0) };
  }

  // ------------------------------------------------------------------ Daily Race
  /** the names players show as on leaderboards, chat and feeds: their username, never their account id (cached a minute) */
  private shownNames = new Map<string, { name: string; at: number }>();
  async shownName(playerId: string, known?: Player | null) {
    const hit = this.shownNames.get(playerId);
    if (!known && hit && this.now() - hit.at < 60_000) return hit.name;
    const p = known ?? (await this.store.get('players', playerId));
    // no username: our own made-up ids (u-…, guest-…) become "Player 3F9A"; an operator's own player handle shows as it is
    const ext = p?.externalId ?? playerId.split(':').slice(1).join(':');
    const name = p?.name?.trim() || (!ext || /^(u|guest)-/.test(ext) ? `Player ${playerId.replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase()}` : ext);
    this.shownNames.set(playerId, { name, at: this.now() });
    if (this.shownNames.size > 5000) this.shownNames.clear();
    return name;
  }
  /** everyone's wager on `day` (USD), best first: real players and, in the demo, the simulated field */
  private async raceBoard(day: string) {
    // shared: today's board for 15 seconds, a finished day's for 10 minutes (it no longer changes)
    const rows = await this.shared(`race:${day}`, raceEnd(day) < this.now() ? 600_000 : 15_000, () => this.raceBoardRead(day));
    return rows.map((r) => ({ ...r }));
  }
  private async raceBoardRead(day: string) {
    const start = raceStart(day);
    const now = this.now();
    const fx = (await this.settings()).fxToUsd;
    const bets = await this.store.list('txs', { where: { type: 'bet' } as Partial<Tx>, from: start, to: Math.min(raceEnd(day) - 1, now), desc: false });
    const sums = new Map<string, number>();
    for (const t of bets) if (t.status === 'ok') sums.set(t.playerId, (sums.get(t.playerId) ?? 0) + (t.amount * (fx[t.currency] ?? 1)) / MICRO);
    const rows: { name: string; wageredUsd: number; playerId?: string }[] = [];
    for (const [playerId, w] of sums) rows.push({ playerId, name: await this.shownName(playerId), wageredUsd: Math.round(w * 100) / 100 });
    if ((await this.settings()).demoTournaments !== false) rows.push(...raceField(day, now));
    rows.sort((a, b) => b.wageredUsd - a.wageredUsd);
    return rows;
  }
  /** yesterday's result for a player: their place and prize, and whether it's been claimed */
  private async raceYesterday(p: Player) {
    const day = raceDay(this.now() - DAY);
    const rows = await this.raceBoard(day);
    const i = rows.findIndex((r) => r.playerId === p.id);
    const rc = (await this.promos()).race;
    const prizeUsd = i >= 0 ? racePrize(i + 1, rc.poolUsd, rc.paid) : 0;
    return { day, rank: i >= 0 ? i + 1 : 0, prizeUsd, claimed: !!p.claims?.[`race:${day}`] };
  }
  /** today's race: the clock, the pool, the top of the board and where you stand */
  async race(operatorId: string, externalId: string, currency: string, rowsWanted = 10) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const day = raceDay(this.now());
    const rows = await this.raceBoard(day);
    const i = rows.findIndex((r) => r.playerId === p.id);
    const rc = (await this.promos()).race;
    // real players wear their own VIP badge; the made-up field leaves it to the board
    const medals = new Map<string, number>();
    for (const r of rows.slice(0, Math.min(100, rowsWanted))) if (r.playerId) await this.medalOf(r.playerId, medals);
    if (i >= 0) await this.medalOf(p.id, medals);
    const row = (r: (typeof rows)[number], k: number) => ({ rank: k + 1, name: r.playerId === p.id ? 'You' : r.name, mine: r.playerId === p.id, wageredUsd: r.wageredUsd, prizeUsd: racePrize(k + 1, rc.poolUsd, rc.paid), ...(r.playerId ? { tier: medals.get(r.playerId) } : {}) });
    return {
      name: raceName(rc.poolUsd),
      poolUsd: rc.poolUsd,
      paid: rc.paid,
      startsAt: raceStart(day),
      endsAt: raceEnd(day),
      racers: rows.length,
      board: rows.slice(0, Math.min(100, rowsWanted)).map(row),
      /** what 100th place has wagered: the bar to clear for a prize */
      cutUsd: rows[rc.paid - 1]?.wageredUsd ?? 0,
      me: i >= 0 ? row(rows[i]!, i) : { rank: 0, name: 'You', mine: true, wageredUsd: 0, prizeUsd: 0 },
      yesterday: await this.raceYesterday(p),
    };
  }

  // ------------------------------------------------------------------ game page stats
  /**
   * The game page under the player: return to players over 24 hours, 7 and 28 days and all time,
   * the biggest wins and luckiest multipliers, and the player's own figures. Real money only, in USD.
   */
  async gameStats(operatorId: string, externalId: string, gameId: string) {
    const now = this.now();
    const me = `${operatorId}:${externalId}`;
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, cur: string) => Math.round(m * (fx[cur] ?? 1));
    const sum = (rows: { stake: number; win: number; n: number; cur: string }[]) => {
      let stake = 0, win = 0, bets = 0;
      for (const r of rows) {
        stake += usd(r.stake, r.cur);
        win += usd(r.win, r.cur);
        bets += r.n;
      }
      return { rtp: stake ? win / stake : null, wagered: stake, bets };
    };
    // the game-wide figures are the same for everyone: read once a minute, not on every game open
    const stats = await this.shared(`gs:stats:${gameId}`, 60_000, async () => (await this.store.list('stats', { where: { gameId } as Partial<DailyStat>, desc: false })) as DailyStat[]);
    const fromDay = (n: number) => dayOf(now - n * DAY);
    const st = (rows: DailyStat[]) => sum(rows.map((s) => ({ stake: s.stake, win: s.win, n: s.rounds, cur: s.currency })));
    const live = await this.shared(`gs:live:${gameId}`, 60_000, async () => (await this.store.list('rounds', { where: { gameId, playMode: 'real', status: 'closed' } as Partial<Round>, limit: 4000 })) as Round[]);
    const day = live.filter((r) => r.createdAt >= now - DAY);
    const rs = (rows: Round[]) => sum(rows.map((r) => ({ stake: r.stake, win: r.win, n: 1, cur: r.currency })));
    const periods = [
      { label: 'Last 24 hours', ...rs(day) },
      { label: 'Last 7 days', ...st(stats.filter((s) => s.day >= fromDay(6))) },
      { label: 'Last 28 days', ...st(stats.filter((s) => s.day >= fromDay(27))) },
      { label: 'All time', ...st(stats) },
    ];
    const today = new Set(stats.filter((s) => s.day === dayOf(now)).flatMap((s) => s.players));
    const playing = new Set(live.filter((r) => r.createdAt >= now - 15 * 60_000).map((r) => r.playerId)).size;
    const winners = [...live].filter((r) => r.win > 0);
    const big = [...winners].sort((a, b) => usd(b.win, b.currency) - usd(a.win, a.currency)).slice(0, 10);
    const lucky = [...winners].sort((a, b) => b.payoutX - a.payoutX).slice(0, 10);
    const names = new Map<string, string>();
    for (const id of new Set([...big, ...lucky].map((r) => r.playerId))) names.set(id, await this.shownName(id));
    const show = (r: Round) => ({
      id: r.id,
      name: r.playerId === me ? 'You' : names.get(r.playerId) ?? 'Player',
      mine: r.playerId === me,
      at: r.createdAt,
      currency: r.currency,
      bet: r.stake,
      win: r.win,
      x: r.payoutX,
      winUsd: usd(r.win, r.currency),
    });
    const bigWins = big.map(show);
    const luckyWins = lucky.map(show);
    const mine = live.filter((r) => r.playerId === me);
    const myAll = (await this.store.list('rounds', { where: { playerId: me, gameId, playMode: 'real', status: 'closed' } as Partial<Round>, limit: 5000 })) as Round[];
    const within = (n: number) => myAll.filter((r) => r.createdAt >= now - n * DAY);
    const best = [...myAll].sort((a, b) => b.payoutX - a.payoutX)[0];
    return {
      periods,
      playersToday: today.size,
      playing,
      bigWins,
      luckyWins,
      mine: {
        periods: [
          { label: 'Last 24 hours', ...rs(within(1)) },
          { label: 'Last 7 days', ...rs(within(7)) },
          { label: 'Last 28 days', ...rs(within(28)) },
          { label: 'All time', ...rs(myAll) },
        ],
        rounds: myAll.length,
        profit: myAll.reduce((a, r) => a + usd(r.win - r.stake, r.currency), 0),
        best: best ? show(best) : null,
        recent: mine.slice(0, 10).map(show),
      },
    };
  }

  // ------------------------------------------------------------------ tournaments
  private async tourField(t: TourInstance) {
    return (await this.settings()).demoTournaments === false ? [] : field(t, this.now());
  }
  /** a real entrant's stack right now: it lives on their tournament session while that is open */
  private async entryCredits(e: TourEntry) {
    if (!e.sessionId) return e.credits;
    const s = await this.store.get('sessions', e.sessionId);
    return s?.funBalance ?? e.credits;
  }
  /** everyone in the tournament, best first: real entrants and, in the demo, the simulated field */
  private async tourBoard(t: TourInstance) {
    const entries = await this.store.list('tourEntries', { where: { tourId: t.id } as Partial<TourEntry>, limit: 5000 });
    const rows: { name: string; profit: number; joinedAt: number; playerId?: string; entry?: TourEntry }[] = [];
    for (const e of entries) {
      const credits = e.settledAt ? e.credits : await this.entryCredits(e);
      rows.push({ name: await this.shownName(e.playerId), profit: Math.round(((credits - e.start) / MICRO) * 100) / 100, joinedAt: e.joinedAt, playerId: e.playerId, entry: { ...e, credits } });
    }
    for (const f of await this.tourField(t)) rows.push(f);
    rows.sort((a, b) => b.profit - a.profit || a.joinedAt - b.joinedAt);
    const rebuys = entries.reduce((n, e) => n + (e.rebuys ?? 0), 0);
    return { rows, pool: poolUsd(t, rows.length, rebuys) };
  }
  /**
   * Every minute: any tournament that has finished is settled straight away, so prizes are paid (and players told)
   * whether or not anyone opens the tournament page. Settling twice does nothing.
   */
  async settleTournaments() {
    const now = this.now();
    const due = new Map<string, TourInstance>();
    for (const t of schedule(now)) if (t.state === 'finished') due.set(t.id, t);
    // once an hour: anything older still waiting (a tournament that ended while the server was down, or before this job existed)
    if (now - this.tourSweepAt >= 3_600_000) {
      this.tourSweepAt = now;
      const open = ((await this.store.list('tourEntries', { desc: true, limit: 5000 })) as TourEntry[]).filter((e) => !e.settledAt);
      for (const e of open) {
        if (due.has(e.tourId)) continue;
        const t = tourById(e.tourId, now);
        if (t?.state === 'finished') due.set(t.id, t);
      }
    }
    let n = 0;
    for (const t of due.values()) n += await this.withLock(`tour-settle:${t.id}`, () => this.settleTour(t));
    return n;
  }
  private tourSweepAt = 0;
  /** once a tournament is over: freeze every stack, rank it, and pay the top 10 their share of the pool */
  private async settleTour(t: TourInstance): Promise<number> {
    if (t.state !== 'finished') return 0;
    const open = (await this.store.list('tourEntries', { where: { tourId: t.id } as Partial<TourEntry>, limit: 5000 })).filter((e) => !e.settledAt);
    if (!open.length) return 0;
    let n = 0;
    const { rows, pool } = await this.tourBoard(t);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const e = row.entry;
      if (!e || e.settledAt) continue;
      const prizeUsd = prizeFor(i + 1, pool);
      const done: TourEntry = { ...e, rank: i + 1, prizeUsd, settledAt: this.now() };
      await this.store.put('tourEntries', done);
      n++;
      await this.note(e.playerId, 'tour.finished', { tourId: t.id, tour: t.name, rank: i + 1, of: rows.length, profit: Math.round(row.profit * 100) / 100, prizeUsd });
      const p = await this.store.get('players', e.playerId);
      if (prizeUsd > 0) {
        await this.adjustBalance(e.playerId, e.currency, await this.fromUsd(Math.round(prizeUsd * MICRO), e.currency), `tournament-prize:${t.id}`, 'tournament');
        const prize = prizeUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        // the bell (and a pop-up if they're on the site), the email, and the check-in's "Since you left"
        if (p) await this.notePlayer(p, 'tour', `You won $${prize} in ${t.name}`, `You finished ${ordinal(i + 1)} of ${rows.length}. Your prize is in your balance now.`, 'view:tournaments').catch(() => undefined);
        if (p?.email) void this.sendTemplate(p.email, 'tour-won', { tour: t.name, rank: String(i + 1), prize }, { player: p }).catch(() => false);
      } else if (p) await this.notePlayer(p, 'tour', `${t.name} has finished`, `You finished ${ordinal(i + 1)} of ${rows.length}. The top 10 win a share of the pool: see the next one in Tournaments.`, 'view:tournaments').catch(() => undefined);
    }
    return n;
  }
  private tourRow(r: { name: string; profit: number; playerId?: string }, rank: number, pool: number, me: string) {
    return { rank, name: r.playerId === me ? 'You' : r.name, mine: r.playerId === me, profit: r.profit, prizeUsd: prizeFor(rank, pool) };
  }
  private async tourView(t: TourInstance, me: string, rowsWanted: number) {
    if (t.state === 'finished') await this.withLock(`tour-settle:${t.id}`, () => this.settleTour(t));
    const now = this.now();
    const { rows, pool } = await this.tourBoard(t);
    const i = rows.findIndex((r) => r.playerId === me);
    const mine = i >= 0 ? rows[i]! : undefined;
    return {
      ...t,
      regOpen: now >= t.regOpensAt && now < t.regClosesAt,
      entrants: rows.length,
      poolUsd: pool,
      board: rows.slice(0, rowsWanted).map((r, k) => this.tourRow(r, k + 1, pool, me)),
      me: mine
        ? (() => {
            const credits = mine.entry?.credits ?? 0;
            const used = mine.entry?.rebuys ?? 0;
            const out = credits < t.credits * MICRO * BUST_SHARE;
            return {
              ...this.tourRow(mine, i + 1, pool, me),
              credits: Math.round((credits / MICRO) * 100) / 100,
              paidUsd: mine.entry?.paidUsd ?? 0,
              settledPrizeUsd: mine.entry?.prizeUsd,
              settled: !!mine.entry?.settledAt,
              out,
              rebuys: used,
              rebuysLeft: Math.max(0, t.rebuys - used),
              canRebuy: out && t.state === 'live' && now < t.regClosesAt && used < t.rebuys,
            };
          })()
        : null,
    };
  }

  /** the lobby's tournaments: running, coming up, and the ones that ended in the last day */
  async tournaments(operatorId: string, externalId: string, currency: string, gameId?: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const now = this.now();
    const out = [];
    for (const t of schedule(now)) {
      if (t.state === 'finished' && now - t.endsAt > DAY) continue;
      if (gameId && !t.games.includes(gameId)) continue;
      out.push(await this.tourView(t, p.id, 3));
    }
    return out;
  }

  /** one tournament with its leaderboard (top 50, and your row wherever you are) */
  async tournament(operatorId: string, externalId: string, currency: string, id: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const t = tourById(id, this.now());
    if (!t) throw new PlatformError('NOT_FOUND', 'tournament');
    return this.tourView(t, p.id, 50);
  }

  /** enter: cash tournaments take the fee from your balance; either way you get the starting stack */
  async tournamentJoin(operatorId: string, externalId: string, currency: string, id: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
    this.assertNoBreak(p);
    const now = this.now();
    const t = tourById(id, now);
    if (!t) throw new PlatformError('NOT_FOUND', 'tournament');
    if (now < t.regOpensAt) throw new PlatformError('BAD_REQUEST', 'registration hasn’t opened yet');
    if (now >= t.regClosesAt) throw new PlatformError('BAD_REQUEST', 'registration has closed');
    const key = `${t.id}|${p.id}`;
    if (await this.store.get('tourEntries', key)) throw new PlatformError('BAD_REQUEST', 'you’re already in this tournament');
    let balance: number | undefined;
    if (t.entryUsd > 0) {
      const fee = await this.fromUsd(Math.round(t.entryUsd * MICRO), currency);
      if ((await this.internal.balance(op, p, currency)) < fee) throw new PlatformError('INSUFFICIENT_FUNDS', 'not enough balance for the entry fee');
      balance = await this.adjustBalance(p.id, currency, -fee, `tournament:${t.id}`, 'tournament');
    }
    const e: TourEntry = { id: key, tourId: t.id, playerId: p.id, name: await this.shownName(p.id, p), currency, paidUsd: t.entryUsd, start: t.credits * MICRO, credits: t.credits * MICRO, joinedAt: now };
    await this.store.put('tourEntries', e);
    await this.note(p.id, 'tour.joined', { tourId: t.id, tour: t.name, entryUsd: t.entryUsd, credits: t.credits });
    return { ok: true, credits: t.credits, balance };
  }

  /** rebuy: out of credits in a cash tournament with rebuys left, pay the entry again for a fresh stack.
   *  The stack is added to what you've received, so profit stays fair; 90% of the fee joins the pool. */
  async tournamentRebuy(operatorId: string, externalId: string, currency: string, id: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
    const now = this.now();
    const t = tourById(id, now);
    if (!t) throw new PlatformError('NOT_FOUND', 'tournament');
    if (t.state !== 'live') throw new PlatformError('BAD_REQUEST', 'rebuys are only open while the tournament is live');
    if (now >= t.regClosesAt) throw new PlatformError('BAD_REQUEST', 'rebuys have closed');
    const e = await this.store.get('tourEntries', `${t.id}|${p.id}`);
    if (!e) throw new PlatformError('BAD_REQUEST', 'enter the tournament first');
    const used = e.rebuys ?? 0;
    if (used >= t.rebuys) throw new PlatformError('BAD_REQUEST', 'no rebuys left');
    const credits = await this.entryCredits(e);
    if (credits >= t.credits * MICRO * BUST_SHARE) throw new PlatformError('BAD_REQUEST', 'you still have credits to play');
    let balance: number | undefined;
    if (t.entryUsd > 0) {
      const fee = await this.fromUsd(Math.round(t.entryUsd * MICRO), e.currency);
      if ((await this.internal.balance(op, p, e.currency)) < fee) throw new PlatformError('INSUFFICIENT_FUNDS', 'not enough balance for the rebuy');
      balance = await this.adjustBalance(p.id, e.currency, -fee, `tournament-rebuy:${t.id}`, 'tournament');
    }
    const stack = t.credits * MICRO;
    // the old session stops; the next launch starts on the new stack
    if (e.sessionId) {
      const old = await this.store.get('sessions', e.sessionId);
      if (old) await this.store.put('sessions', { ...old, expiresAt: Math.min(old.expiresAt, now - 1) });
    }
    await this.store.put('tourEntries', { ...e, credits: credits + stack, start: e.start + stack, paidUsd: e.paidUsd + t.entryUsd, rebuys: used + 1, sessionId: undefined });
    await this.note(p.id, 'tour.rebuy', { tourId: t.id, tour: t.name, entryUsd: t.entryUsd, rebuy: used + 1 });
    return { ok: true, credits: (credits + stack) / MICRO, rebuysLeft: t.rebuys - used - 1, balance };
  }

  /** open one of the tournament's games on your stack of credits */
  async tournamentLaunch(operatorId: string, externalId: string, currency: string, id: string, gameId: string, lobbyUrl?: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const now = this.now();
    const t = tourById(id, now);
    if (!t) throw new PlatformError('NOT_FOUND', 'tournament');
    if (t.state === 'upcoming') throw new PlatformError('BAD_REQUEST', 'the tournament hasn’t started yet');
    if (t.state === 'finished') throw new PlatformError('BAD_REQUEST', 'the tournament has finished');
    if (!t.games.includes(gameId)) throw new PlatformError('BAD_REQUEST', 'that game isn’t part of this tournament');
    const e = await this.store.get('tourEntries', `${t.id}|${p.id}`);
    if (!e) throw new PlatformError('BAD_REQUEST', 'enter the tournament first');
    const credits = await this.entryCredits(e);
    // one live stack: the session it was on stops working, so the credits can't be played twice
    if (e.sessionId) {
      const old = await this.store.get('sessions', e.sessionId);
      if (old) await this.store.put('sessions', { ...old, expiresAt: Math.min(old.expiresAt, now - 1) });
    }
    const s = await this.createSession({ operatorId: op.id, playerId: externalId, gameId, currency, mode: 'fun', lobbyUrl, tournament: { id: t.id, credits, endsAt: t.endsAt } });
    await this.store.put('tourEntries', { ...e, credits, sessionId: s.sessionId });
    return { ...s, credits: credits / MICRO, endsAt: t.endsAt };
  }

  /** My Bets: the player's own rounds, newest first */
  /**
   * One of the player's own rounds, to watch again and check: the picture rebuilt from the record, and the
   * fairness proof. The server seed only shows once the player has rotated it (until then, only its hash).
   * Nothing about the player or where they played from goes back.
   */
  async myRound(operatorId: string, externalId: string, roundId: string) {
    const r = await this.store.get('rounds', String(roundId));
    if (!r || r.playerId !== `${operatorId}:${externalId}`) throw new PlatformError('NOT_FOUND', 'round');
    if (r.status !== 'closed') throw new PlatformError('BAD_REQUEST', 'This round is still being played');
    const game = await this.store.get('games', r.gameId);
    const record = await this.roundRecord(r.id);
    const v = (await this.verify(r.id).catch(() => ({ ok: false, revealed: false }))) as { ok: boolean; revealed?: boolean; serverSeed?: string };
    return {
      round: { id: r.id, gameId: r.gameId, game: game?.name ?? r.gameId, at: r.createdAt, currency: r.currency, stake: r.freeRound ? 0 : r.stake, bet: r.bet, win: r.win, payoutX: r.payoutX, free: !!r.freeRound, demo: r.playMode === 'fun' },
      record,
      fair: { serverSeedHash: r.serverSeedHash, clientSeed: r.clientSeed, nonce: r.nonce, serverSeed: v.revealed ? (v.serverSeed ?? null) : null, verified: !!(v.revealed && v.ok) },
    };
  }

  async myBets(operatorId: string, externalId: string, limit = 100) {
    const id = `${operatorId}:${externalId}`;
    const names = new Map((await this.games()).map((g) => [g.id, g.name]));
    const rounds = ((await this.store.list('rounds', { where: { playerId: id } as Partial<Round>, limit: Math.min(1000, limit) })) as Round[]).filter((r) => r.gameId !== SPORTS_GAME_ID);
    // a free spin costs nothing: its multiplier is on the spin's value, and it says where the spin came from
    return rounds.map((r) => ({ id: r.id, sessionId: r.sessionId, gameId: r.gameId, game: names.get(r.gameId) ?? r.gameId, at: r.createdAt, currency: r.currency, stake: r.stake, win: r.win,
      payoutX: r.freeRound && r.bet ? r.win / r.bet : r.payoutX, mode: r.mode, demo: r.playMode === 'fun' && !r.tournamentId, tournament: r.tournamentId, status: r.status,
      ...(r.freeRound ? { free: { bet: r.bet, campaign: r.freeRound.campaignId } } : {}) }));
  }

  /** Transactions: money in and out that isn't a bet or a win (deposits, rewards and bonuses, packs, refunds) */
  async myTransactions(operatorId: string, externalId: string, limit = 200) {
    const id = `${operatorId}:${externalId}`;
    const txs = (await this.store.list('txs', { where: { playerId: id } as Partial<Tx>, limit: 5000 })) as Tx[];
    const now = this.now();
    return txs
      .filter((t) => t.type !== 'bet' && t.type !== 'win' && t.status !== 'failed')
      .slice(0, Math.min(500, limit))
      .map((t) => ({ id: t.id, type: t.type, note: t.note ?? '', label: moneyLabel(t), detail: /^tournament/.test(t.note ?? '') ? moneyDetail(t, now) : '', amount: t.amount, currency: t.currency, balanceAfter: t.balanceAfter, status: t.status, at: t.createdAt }));
  }

  /** Refer-A-Friend page: the player's code, friends, and commission */
  async referrals(operatorId: string, externalId: string, currency: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const t = await this.referralTotals(p);
    return { code: Platform.refCode(p.id), rate: (await this.promos()).refRate, ...t, available: t.availableUsd > 0 ? await this.fromUsd(Math.floor(t.availableUsd * MICRO), currency) : 0, invites: (p.invites ?? []).slice(0, 50) };
  }
  /**
   * Invite a friend by email (Refer a friend): checked, then the friend gets one email with the player's link. Not your
   * own address, not someone who already has an account, not a throwaway inbox; 10 invites a day; the same address is
   * emailed at most once a month whoever invites it.
   */
  async referralInvite(operatorId: string, externalId: string, currency: string, rawEmail: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    const email = String(rawEmail ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) throw new PlatformError('BAD_REQUEST', 'Enter a valid email address');
    if (email === (p.email ?? '').toLowerCase()) throw new PlatformError('BAD_REQUEST', 'That’s your own email: this is your account. Invite a friend’s address instead.');
    if (isDisposableEmail(email)) throw new PlatformError('BAD_REQUEST', 'That looks like a throwaway inbox: use your friend’s real email');
    if (!p.email || !p.verified) throw new PlatformError('BAD_REQUEST', 'Confirm your email first, then invite friends');
    const list = p.invites ?? [];
    if (list.some((x) => x.email === email)) throw new PlatformError('BAD_REQUEST', `You’ve already invited ${email}`);
    if (list.filter((x) => this.now() - x.at < DAY).length >= 10) throw new PlatformError('RATE_LIMITED', 'That’s 10 invites today: you can send more tomorrow');
    if ((await this.store.list('players', { where: { operatorId: op.id, email } as Partial<Player>, limit: 1 })).length) throw new PlatformError('BAD_REQUEST', 'That friend already has an account, so they can’t join with your link');
    if (!this.mailer) throw new PlatformError('BAD_REQUEST', 'We can’t send emails right now: copy your link and send it to them instead');
    // one invite email per address a month, whoever sends it: friends can't be spammed through us
    const key = `refinv:${(await sha256Hex(email)).slice(0, 32)}`;
    const last = (await this.store.get('heads', key)) as { at?: number } | null;
    const recent = !!last?.at && this.now() - last.at < 30 * DAY;
    if (!recent) {
      // the link carries the referral code (who gets the credit) and a one-off token, so the sign-up opens with their email filled in
      const token = randomHex(12);
      await this.store.put('heads', { id: `refinvt:${token}`, email, by: p.id, at: this.now() } as never);
      const ok = await this.sendTemplate(email, 'refer-invite', { inviter: await this.shownName(p.id, p), code: Platform.refCode(p.id), token });
      if (!ok) throw new PlatformError('BAD_REQUEST', 'The invite didn’t send: try again in a minute, or copy your link and send it to them');
      await this.store.put('heads', { id: key, at: this.now() } as never);
    }
    p.invites = [{ email, at: this.now() }, ...list].slice(0, 50);
    await this.store.put('players', p);
    await this.record({ id: this.eventId(this.now()), operatorId: p.operatorId, playerId: p.id, type: 'email.sent', at: this.now(), data: { template: 'refer-invite', ...(recent ? { skipped: 'invited this month' } : {}) } }).catch(() => undefined);
    return { email, sent: !recent, invites: p.invites };
  }

  // ------------------------------------------------------------------ VIP and missions
  /** lifetime wager across every currency, in USD */
  async wageredUsd(playerId: string) {
    return (await this.wagerTotals(playerId)).plain;
  }
  /**
   * A player's lifetime wager (plain, and VIP progress with Originals and progress boosts), kept as a running total:
   * rounds older than 15 minutes have settled and never change, so they're added once and remembered; each call reads
   * only the rounds since. Before, every Rewards, Missions, Boosts and Refer-A-Friend call read the player's whole
   * history from the database. Settings that change the maths (rates, Originals, boosts) start the total again.
   */
  private wagerCache = new Map<string, { sig: string; upTo: number; plain: number; vip: number }>();
  /**
   * one answer shared by every caller for a few seconds: what every open browser asks for (the race board, who's
   * playing, the live wins feed) is read from the database once per window, not once per browser
   */
  private memo = new Map<string, { at: number; v: Promise<unknown> }>();
  private shared<T>(key: string, ms: number, fn: () => Promise<T>): Promise<T> {
    const now = this.now();
    const hit = this.memo.get(key);
    if (hit && now - hit.at < ms) return hit.v as Promise<T>;
    const v = fn();
    this.memo.set(key, { at: now, v });
    // a failed read isn't kept
    v.catch(() => this.memo.get(key)?.v === v && this.memo.delete(key));
    if (this.memo.size > 500) for (const [k, x] of this.memo) if (now - x.at > 600_000) this.memo.delete(k);
    return v;
  }
  private async wagerTotals(playerId: string) {
    const SETTLED = 15 * 60_000;
    const set = await this.settings();
    const fx = set.fxToUsd;
    const orig = await this.originalIds();
    const ox = (await this.promos()).originalsX;
    const boosts = (await this.boostsFor(set.levelBoosts, playerId)).filter((b) => b.kind === 'progress');
    const sig = JSON.stringify([fx, ox, [...orig].sort(), boosts.map((b) => [b.id, b.x, b.from, b.to, b.repeat, b.until, b.minTier, b.games])]);
    let c = this.wagerCache.get(playerId);
    if (!c || c.sig !== sig) c = { sig, upTo: 0, plain: 0, vip: 0 };
    const now = this.now();
    const cut = now - SETTLED;
    const rounds = (await this.store.list('rounds', { where: { playerId, playMode: 'real' } as Partial<Round>, ...(c.upTo ? { from: c.upTo } : {}), desc: false })) as Round[];
    let plain = c.plain, vip = c.vip;
    let foldPlain = c.plain, foldVip = c.vip;
    for (const r of rounds) {
      const usd = (r.stake * (fx[r.currency] ?? 1)) / MICRO;
      if (r.status === 'closed' && !r.freeRound && !r.tournamentId) plain += usd;
      if (!(r.status === 'failed' || r.status === 'rolledBack' || r.status === 'voided' || r.freeRound)) {
        const tierIdx = tierIndex(levelFor(vip).tier);
        vip += usd * (orig.has(r.gameId) ? ox : 1) * (boosts.length ? this.boostX(boosts, 'progress', r.createdAt, tierIdx, r.gameId) : 1);
      }
      // settled: remembered, so the next call starts after it
      if (r.createdAt < cut) {
        foldPlain = plain;
        foldVip = vip;
      }
    }
    // the fold point: just after the last settled round read (rounds are in time order)
    const lastSettled = rounds.filter((r) => r.createdAt < cut).at(-1);
    if (lastSettled) {
      this.wagerCache.delete(playerId);
      this.wagerCache.set(playerId, { sig, upTo: lastSettled.createdAt + 1, plain: foldPlain, vip: foldVip });
      // at most 20,000 players remembered (each a few numbers): the longest unseen goes first
      if (this.wagerCache.size > 20_000) this.wagerCache.delete(this.wagerCache.keys().next().value!);
    } else if (c.sig === sig && this.wagerCache.get(playerId) !== c) this.wagerCache.set(playerId, c);
    return { plain, vip };
  }
  /**
   * The Real Site never shows made-up friends: take back any seeded or guest players the demo attached to a player's
   * Refer-A-Friend (a guest with no account, linked at the moment it was created). Real referrals are left alone.
   */
  async unlinkDemoFriends() {
    const linked = ((await this.store.list('players', { limit: 1_000_000 })) as Player[]).filter((f) => f.referredBy && !f.email && f.externalId.startsWith('guest-') && f.referredAt === f.createdAt);
    for (const f of linked) {
      const was = f.referredBy!;
      delete f.referredBy;
      delete f.referredAt;
      await this.store.put('players', f);
      await this.audit('system', 'referral.unlinkDemo', f.id, { referrer: was });
    }
    return linked.length;
  }

  /** wagers on our own games (Originals) count this many times towards VIP progress */
  static ORIGINALS_X = 2;
  /** the games that are ours: everything from the house studios (a provider's games count once) */
  async originalIds() {
    const studios = (await this.settings()).originalStudios ?? ['Raw Studio', 'Raw Originals', 'Slotzi', 'Slotzi Originals'];
    return new Set((await this.games()).filter((g) => studios.includes(g.studio)).map((g) => g.id));
  }
  /** VIP progress in USD: every real-money stake, Originals counted ORIGINALS_X times */
  async vipWagerUsd(playerId: string) {
    return (await this.wagerTotals(playerId)).vip;
  }

  /** the player's VIP level, progress to the next one, and the whole ladder for the VIP Club page */
  async vip(operatorId: string, externalId: string, currency: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, currency);
    // progress: Originals count double; the plain wager is shown alongside
    const wageredUsd = await this.vipWagerUsd(p.id);
    const level = await this.vipLevelFor(p.id, wageredUsd);
    const next = LEVELS[level.index + 1] ?? null;
    const pr = await this.promos();
    return {
      level,
      next,
      wageredUsd,
      plainWageredUsd: await this.wageredUsd(p.id),
      originalsX: pr.originalsX,
      progress: next ? Math.min(1, (wageredUsd - level.min) / (next.min - level.min)) : 1,
      rakeback: pr.tiers[level.tier].rakeback,
      levelUpOwedUsd: levelUpOwed(p.vipPaid ?? 0, level.index, (t) => pr.tiers[t].levelUp),
      tiers: TIERS.map((t) => ({ id: t.id, name: t.name, min: pr.tiers[t.id].min ?? t.mins[0], rakeback: pr.tiers[t.id].rakeback, levelUp: pr.tiers[t.id].levelUp })),
      perks: PERKS,
    };
  }

  /** the games missions can point at, by kind */
  private async missionGames(op: Operator): Promise<GameInfo[]> {
    const games = await this.store.list('games', { limit: 500 });
    return games
      .filter((g) => g.status === 'live' && this.gameCfg(op, g).enabled)
      .map((g) => {
        const kind = g.tags.includes('originals') ? 'originals' : g.tags.includes('scratch') ? 'scratch' : 'slots';
        return { id: g.id, name: g.name, kind, spins: kind === 'slots' && !BOOKLESS_MECHANICS.includes(g.mechanic) } as GameInfo;
      });
  }

  /**
   * This week's missions: one a day, Monday to Saturday, and Sunday's chest. A day's mission
   * counts that day's real-money rounds only. Done missions can be claimed until the week ends;
   * a past day left unfinished is missed. The tier is fixed for the week when first seen.
   */
  async missions(operatorId: string, externalId: string, currency: string) {
    const op = await this.operator(operatorId);
    let p = await this.ensurePlayer(op, externalId, currency);
    const now = this.now();
    const week = weekOf(now);
    const start = weekStart(week);
    const today = dayOfWeek(now);
    const vip = await this.vip(operatorId, externalId, currency);
    if (p.missionWeek?.week !== week) {
      p = { ...(await this.player(p.id)), missionWeek: { week, tier: vip.level.tier } };
      await this.store.put('players', p);
    }
    // weeks saved before Unranked went away carry 'none': that player is on Bronze now
    const tier = tierOf(p.missionWeek!.tier as TierId).id;
    const games = await this.missionGames(op);
    const names = new Map(games.map((g) => [g.id, g]));
    // a day staff planned in Marketing → Missions & levels (Bronze, scaled for this tier, or set by hand) replaces the automatic one
    const set = await this.settings();
    const scale = await this.missionScale();
    const sportsOn = (await this.sportsRules()).open;
    const plan: MissionDef[] = weekPlan(week, tier, games, { sports: sportsOn }).map((m, d) => {
      const { source: _s, ...def } = this.resolveMission(set, scale, new Date(start + d * DAY).toISOString().slice(0, 10), d, tier, m, (id) => names.get(id)?.name ?? id);
      return def;
    });
    const fx = (await this.settings()).fxToUsd;
    const rounds = await this.store.list('rounds', { where: { playerId: p.id, playMode: 'real', status: 'closed' } as Partial<Round>, from: start, to: start + 7 * DAY - 1, desc: false });
    // sports bets count toward any-game missions (wager, bets); a slots or originals mission stays with those games
    const facts: RoundFact[] = rounds.map((r) => ({ gameId: r.gameId, kind: r.gameId === SPORTS_GAME_ID ? ('sports' as const) : names.get(r.gameId)?.kind ?? 'slots', stakeUsd: (r.stake * (fx[r.currency] ?? 1)) / MICRO, payoutX: r.payoutX, at: r.createdAt }));
    const packs = await this.store.list('txs', { where: { playerId: p.id, type: 'pack' } as Partial<Tx>, from: start, to: start + 7 * DAY - 1, desc: false });
    const onDay = <T extends { at?: number; createdAt?: number }>(xs: T[], d: number) => xs.filter((x) => {
      const t = x.at ?? x.createdAt ?? 0;
      return t >= start + d * DAY && t < start + (d + 1) * DAY;
    });
    // sports bets for the sports missions, counted on the day they were placed (void ones don't count)
    const sbets = ((await this.store.list('sportsBets', { where: { playerId: p.id } as Partial<SportsBet>, from: start, to: start + 7 * DAY - 1, desc: false })) as SportsBet[]).filter((b) => b.status !== 'void');
    const sfacts: SportFact[] = sbets.map((b) => ({
      at: b.createdAt,
      stakeUsd: (b.stake * (fx[b.currency] ?? 1)) / MICRO,
      legs: b.legs.length,
      live: b.legs.some((l) => l.start <= b.createdAt),
      // an underdog: a team to win (not the draw) at +120 or longer
      underdog: b.legs.length === 1 && (b.legs[0]!.mid === 'ml' || b.legs[0]!.mid === '1x2') && b.legs[0]!.side !== 'draw' && b.legs[0]!.price >= 120,
      sports: [...new Set(b.legs.map((l) => l.sport))],
    }));
    const prog = plan.slice(0, 6).map((m) => progressOf(m, onDay(facts, m.day), onDay(packs, m.day).length, 0, !!p.phone, onDay(sfacts, m.day)));
    const done = prog.filter((x) => x.have >= x.need).length;
    const days = [];
    for (const m of plan) {
      const pr = m.day === 6 ? progressOf(m, [], 0, done) : prog[m.day]!;
      const complete = pr.have >= pr.need;
      const claimedAt = p.missionClaims?.[`${week}:${m.day}`];
      const state = claimedAt ? 'claimed' : complete && m.day <= today ? 'ready' : m.day < today ? 'missed' : m.day === today ? 'active' : 'locked';
      const rw = m.reward;
      days.push({
        day: m.day,
        date: start + m.day * DAY,
        title: m.title,
        goal: m.goal.type,
        gameId: m.gameId,
        gameName: names.get(m.gameId ?? '')?.name,
        have: Math.min(pr.have, pr.need),
        need: pr.need,
        unit: m.goal.type === 'wager' ? 'usd' : 'count',
        state,
        reward: rw.type === 'cash'
          ? { type: 'cash' as const, amount: await this.fromUsd(rw.usd * MICRO, currency), usd: rw.usd }
          : { type: 'spins' as const, count: rw.count, gameId: rw.gameId, gameName: rw.gameId === ANY_SLOT ? 'any slot' : names.get(rw.gameId)?.name ?? rw.gameId, bet: await this.fromUsd(rw.betUsd * MICRO, currency), betUsd: rw.betUsd },
      });
    }
    return { week, startsAt: start, endsAt: start + 7 * DAY, today, tier: { id: tier, name: tierOf(tier).name }, done, vip, days };
  }

  /** claim a finished mission: cash to the balance, or free spins on its game */
  async claimMission(operatorId: string, externalId: string, currency: string, day: number) {
    const id = `${operatorId}:${externalId}`;
    return this.withLock('mission:' + id, async () => {
      const m = await this.missions(operatorId, externalId, currency);
      const d = m.days.find((x) => x.day === day);
      if (!d) throw new PlatformError('NOT_FOUND', 'mission');
      if (d.state === 'claimed') throw new PlatformError('BAD_REQUEST', 'already claimed');
      if (d.state !== 'ready') throw new PlatformError('BAD_REQUEST', 'not finished yet');
      let out: { balance?: Micros; grant?: FreeRoundGrant; gameId?: string } = {};
      if (d.reward.type === 'cash') out.balance = await this.adjustBalance(id, currency, d.reward.amount as Micros, `mission:${m.week}:${day}`, 'missions');
      else {
        const grant = await this.grantFreeRounds(
          operatorId,
          { playerId: externalId, campaignId: `mission-${m.week}`, gameIds: d.reward.gameId === ANY_SLOT ? (await this.missionGames(await this.operator(operatorId))).filter((g) => g.spins).map((g) => g.id) : [d.reward.gameId], currency, bet: d.reward.bet as Micros, count: d.reward.count, expiresInDays: 7, externalRef: `mission:${id}:${m.week}:${day}` },
          'missions',
        );
        out = { grant, gameId: d.reward.gameId };
      }
      const p = await this.player(id);
      p.missionClaims = { ...(p.missionClaims ?? {}), [`${m.week}:${day}`]: this.now() };
      await this.store.put('players', p);
      await this.note(id, 'mission.claimed', d.reward.type === 'cash' ? { day, reward: 'cash', amountUsd: d.reward.usd } : { day, reward: 'spins', count: d.reward.count, gameId: d.reward.gameId });
      return { day, reward: d.reward, ...out };
    });
  }

  async playerBalance(playerId: string, currency?: string) {
    const p = await this.player(playerId);
    const op = await this.operator(p.operatorId);
    return this.wallet(op).balance(op, p, currency ?? p.currency);
  }

  /** a real-money bet: play limits first (house players), then the wallet */
  private async betDebit(op: Operator, p: Player, call: WalletCall) {
    if (op.id === 'house' && call.amount > 0) await this.assertRg(p, 'bet', await this.usd(call.amount, call.currency));
    return this.wallet(op).debit(op, p, call);
  }
  /** the limits that apply now: the lower of the player's and staff's; a player's pending raise counts once its 24 hours pass */
  private async rgEffective(p: Player) {
    const L = p.rgLimits;
    if (L?.pending && L.pending.at <= this.now()) {
      L.player = L.pending.set;
      L.pending = undefined;
      await this.store.put('players', p);
    }
    const out: RgLimitSet = {};
    for (const k of ['deposit', 'wager', 'loss'] as const)
      for (const per of ['day', 'week', 'month'] as const) {
        const vals = [L?.player?.[k]?.[per], L?.staff?.[k]?.[per]].filter((x): x is number => typeof x === 'number' && x > 0);
        if (vals.length) (out[k] ??= {})[per] = Math.min(...vals);
      }
    return out;
  }
  // ------------------------------------------------------------------ Take a break (self-imposed, on the account)
  private onBreak(p: Player) {
    return (p.rgBreak?.until ?? 0) > this.now() ? p.rgBreak! : null;
  }
  /** no bets, deposits, tournaments or rain while a player is on a break */
  private assertNoBreak(p: Player) {
    const b = this.onBreak(p);
    if (b) throw new PlatformError('FORBIDDEN', `You’re on a break until ${mailTime(b.until)}. Games, deposits and rewards open again then.`);
  }
  async myBreak(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`).catch(() => null);
    const b = p ? this.onBreak(p) : null;
    return b ? { until: b.until, at: b.at, days: b.days, email: !!p?.email } : null;
  }
  /** start a break: 1, 7 or 30 days (or carry over a break set on this browser before breaks were kept on the account) */
  async takeBreak(operatorId: string, externalId: string, days: number, until?: number, meta: ReqMeta = {}) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const now = this.now();
    let end: number;
    if (until !== undefined) {
      if (!(until > now && until <= now + 31 * DAY)) throw new PlatformError('BAD_REQUEST', 'pick 24 hours, 7 days or 30 days');
      end = Math.round(until);
    } else {
      if (![1, 7, 30].includes(days)) throw new PlatformError('BAD_REQUEST', 'pick 24 hours, 7 days or 30 days');
      end = now + days * DAY;
    }
    // a break only ever gets longer from the player's side
    if (p.rgBreak && p.rgBreak.until > end && p.rgBreak.until > now) return { until: p.rgBreak.until };
    p.rgBreak = { until: end, at: now, days: Math.round((end - now) / DAY) || 1 };
    p.breakUnlock = undefined;
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.break', p.id, { until: new Date(end).toISOString(), days: p.rgBreak.days, ip: meta.ip });
    await this.record({ id: this.eventId(now), operatorId: p.operatorId, playerId: p.id, type: 'rg.break', at: now, data: { until: end, days: p.rgBreak.days } }).catch(() => undefined);
    return { until: end };
  }
  /** "end it early": a 6-digit code to their email (15 minutes); they type it to end the break */
  async breakUnlockCode(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const b = this.onBreak(p);
    if (!b) return { sent: false, onBreak: false };
    if (!p.email) throw new PlatformError('BAD_REQUEST', 'Add an email to your account, or ask support to end your break');
    if (p.breakUnlock && p.breakUnlock.expiresAt - 14 * 60_000 > this.now()) throw new PlatformError('RATE_LIMITED', 'We’ve just sent a code: check your inbox (and spam), or ask again in a minute');
    const code = this.signupCode();
    p.breakUnlock = { hash: await sha256Hex(`${p.id}:${code}`), expiresAt: this.now() + 15 * 60_000, tries: 0 };
    await this.store.put('players', p);
    const ok = await this.sendTemplate(p.email, 'break-unlock', { code: spacedCode(code), until: mailTime(b.until) }, { player: p });
    if (!ok) throw new PlatformError('BAD_REQUEST', 'The email didn’t send: try again in a minute, or ask support');
    return { sent: true, email: p.email.replace(/^(.).*(@.*)$/, '$1•••$2') };
  }
  async breakUnlock(operatorId: string, externalId: string, rawCode: string, meta: ReqMeta = {}) {
    return this.withLock(`brk:${operatorId}:${externalId}`, async () => {
      const p = await this.player(`${operatorId}:${externalId}`);
      if (!this.onBreak(p)) return { ok: true };
      const u = p.breakUnlock;
      if (!u || u.expiresAt < this.now()) throw new PlatformError('BAD_REQUEST', 'That code has expired: ask for a new one');
      if (u.tries >= 5) throw new PlatformError('RATE_LIMITED', 'Too many wrong codes: ask for a new one');
      const code = String(rawCode ?? '').replace(/\D/g, '');
      if (!safeEqual(await sha256Hex(`${p.id}:${code}`), u.hash)) {
        p.breakUnlock = { ...u, tries: u.tries + 1 };
        await this.store.put('players', p);
        throw new PlatformError('BAD_REQUEST', 'That code isn’t right: check the email and try again');
      }
      const was = p.rgBreak!;
      p.rgBreak = undefined;
      p.breakUnlock = undefined;
      await this.store.put('players', p);
      await this.audit(`player:${p.id}`, 'player.breakEnded', p.id, { by: 'player (email code)', was: new Date(was.until).toISOString(), ip: meta.ip });
      await this.record({ id: this.eventId(this.now()), operatorId: p.operatorId, playerId: p.id, type: 'rg.breakEnded', at: this.now(), data: { by: 'player', was: was.until } }).catch(() => undefined);
      return { ok: true };
    });
  }
  /** an invite link was opened: the email to fill in on the sign-up, and the inviter sees it was opened (30 days) */
  async inviteInfo(rawToken: string) {
    const token = String(rawToken ?? '').replace(/[^a-f0-9]/gi, '').slice(0, 40);
    if (!token) return null;
    const t = (await this.store.get('heads', `refinvt:${token}`)) as unknown as { email: string; by: string; at: number; opened?: number } | undefined;
    if (!t || this.now() - t.at > 30 * DAY) return null;
    if ((await this.store.list('players', { where: { email: t.email } as Partial<Player>, limit: 1 })).length) return { email: t.email, registered: true };
    if (!t.opened) {
      await this.store.put('heads', { ...t, id: `refinvt:${token}`, opened: this.now() } as never);
      const by = await this.store.get('players', t.by);
      if (by?.invites?.some((x) => x.email === t.email && !x.openedAt)) await this.store.put('players', { ...by, invites: by.invites.map((x) => (x.email === t.email ? { ...x, openedAt: this.now() } : x)) });
    }
    return { email: t.email, registered: false };
  }
  /** staff end a break (the player asked, e.g. took one by mistake): logged with the reason */
  async endBreak(id: string, reason: string, actor: string) {
    const why = String(reason ?? '').trim().slice(0, 300);
    if (!why) throw new PlatformError('BAD_REQUEST', 'say why the break is ending (for the record)');
    const p = await this.player(id);
    const was = p.rgBreak;
    if (!was || was.until <= this.now()) return { ok: true };
    p.rgBreak = undefined;
    p.breakUnlock = undefined;
    await this.store.put('players', p);
    await this.audit(actor, 'player.breakEnded', p.id, { by: actor, reason: why, was: new Date(was.until).toISOString() });
    await this.record({ id: this.eventId(this.now()), operatorId: p.operatorId, playerId: p.id, type: 'rg.breakEnded', at: this.now(), data: { by: actor, reason: why, was: was.until } }).catch(() => undefined);
    return { ok: true };
  }
  /** stops a bet or deposit that would go past a limit, with a plain reason and when it resets */
  private async assertRg(p: Player, kind: 'bet' | 'deposit', usd: number) {
    this.assertNoBreak(p);
    const lim = await this.rgEffective(p);
    if (!Object.keys(lim).length) return;
    const prof = await this.store.get('profiles', p.id);
    const used = rgCurrent(prof?.rg, this.now());
    const name: Record<RgPeriod, string> = { day: 'daily', week: 'weekly', month: 'monthly' };
    const resets: Record<RgPeriod, string> = { day: 'at midnight (UTC)', week: 'on Monday (UTC)', month: 'on the 1st (UTC)' };
    for (const per of ['day', 'week', 'month'] as const) {
      if (kind === 'deposit') {
        const cap = lim.deposit?.[per];
        if (cap && used.deposit[per] + usd > cap + 1e-9) throw new PlatformError('LIMIT_EXCEEDED', `This deposit would go past your ${name[per]} deposit limit of $${cap}. You can deposit $${Math.max(0, Math.floor((cap - used.deposit[per]) * 100) / 100)} more; it resets ${resets[per]}.`);
        continue;
      }
      const w = lim.wager?.[per];
      if (w && used.wager[per] + usd > w + 1e-9) throw new PlatformError('LIMIT_EXCEEDED', `You’ve reached your ${name[per]} wager limit of $${w}. It resets ${resets[per]}.`);
      const l = lim.loss?.[per];
      if (l && used.loss[per] + usd > l + 1e-9) throw new PlatformError('LIMIT_EXCEEDED', `This bet could take you past your ${name[per]} loss limit of $${l}. It resets ${resets[per]}.`);
    }
  }
  /**
   * The player adds or changes their mobile number. The first time, if the mobile gift is on, a small cash bonus
   * is paid (once per account, whatever number they add later).
   */
  async setMyPhone(operatorId: string, externalId: string, dial: string, number: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const cc = String(dial ?? '').replace(/[^\d]/g, '').slice(0, 4);
    const digits = String(number ?? '').replace(/[^\d]/g, '').replace(/^0+/, '');
    if (!cc || digits.length < 6 || digits.length + cc.length > 15) throw new PlatformError('BAD_REQUEST', 'That number doesn’t look right. Check the country code and the number.');
    const phone = `+${cc}${digits}`;
    const taken = ((await this.store.list('players', { where: { operatorId, phone } as Partial<Player>, limit: 2 })) as Player[]).some((x) => x.id !== p.id);
    if (taken) throw new PlatformError('BAD_REQUEST', 'That number is already on another account.');
    // with texts set up, the number is saved only once the code sent to it comes back (and the gift waits for that)
    if (await this.smsReady()) {
      const out = await this.smsSend(p, phone);
      p.phonePending = phone;
      await this.store.put('players', p);
      return { phone: p.phone ? maskPhone(p.phone) : null, pending: maskPhone(phone), giftUsd: 0, ...out };
    }
    return this.phoneSave(p, phone, false);
  }
  /** the code texted to the new number: it's confirmed and saved (and the mobile gift paid, the first time) */
  async verifyMyPhone(operatorId: string, externalId: string, code: string) {
    return this.withLock('phone:' + `${operatorId}:${externalId}`, async () => {
      const p = await this.player(`${operatorId}:${externalId}`);
      const to = p.phonePending;
      if (!to) throw new PlatformError('BAD_REQUEST', 'Add your number first.');
      if (!(await this.smsCheck(p, to, code))) {
        await this.store.put('players', p);
        throw new PlatformError('BAD_REQUEST', 'That code didn’t match. Check the text and try again.');
      }
      const taken = ((await this.store.list('players', { where: { operatorId, phone: to } as Partial<Player>, limit: 2 })) as Player[]).some((x) => x.id !== p.id);
      if (taken) throw new PlatformError('BAD_REQUEST', 'That number is already on another account.');
      p.phonePending = undefined;
      p.smsLocal = undefined;
      return this.phoneSave(p, to, true);
    });
  }
  /** text the code again to the number waiting for it */
  async resendPhoneCode(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    // a number saved before texts were set up: confirm that one
    if (!p.phonePending && p.phone && !p.phoneVerified) p.phonePending = p.phone;
    if (!p.phonePending) throw new PlatformError('BAD_REQUEST', 'Add your number first.');
    const out = await this.smsSend(p, p.phonePending);
    await this.store.put('players', p);
    return { pending: maskPhone(p.phonePending), ...out };
  }
  private async phoneSave(p: Player, phone: string, verified: boolean) {
    const changed = p.phone && p.phone !== phone;
    p.phone = phone;
    p.phoneAt = this.now();
    p.phoneVerified = verified;
    // a new number can't carry on sign-in codes meant for the old one
    if (changed && p.smsTfa) p.smsTfa = false;
    const promo = (await this.promos()).phone;
    let giftUsd = 0;
    if (!p.phoneGift && promo.enabled && promo.amountUsd > 0 && p.email) {
      p.phoneGift = true;
      giftUsd = promo.amountUsd;
    }
    await this.store.put('players', p);
    await this.note(p.id, 'account.security', { change: 'mobile number added' });
    if (giftUsd) {
      await this.adjustBalance(p.id, p.currency, await this.fromUsd(Math.round(giftUsd * MICRO), p.currency), 'gift: added a mobile number', 'system:mobile-gift');
      await this.note(p.id, 'reward.claimed', { rewardId: 'mobile', amountUsd: giftUsd });
    }
    return { phone: maskPhone(phone), verified, giftUsd };
  }
  /** what the account page shows about the mobile number, and the gift on offer if none yet */
  async myPhone(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const promo = (await this.promos()).phone;
    return {
      phone: p.phone ? maskPhone(p.phone) : null,
      verified: !!p.phoneVerified,
      pending: p.phonePending ? maskPhone(p.phonePending) : null,
      giftUsd: !p.phoneGift && promo.enabled ? promo.amountUsd : 0,
      smsTfa: !!p.smsTfa,
      sms: await this.smsReady(),
    };
  }
  /**
   * Two-step sign-in by text: turning it on or off texts a code to the verified number first (step one, no code),
   * then takes that code (step two).
   */
  async setMySmsTfa(operatorId: string, externalId: string, on: boolean, code?: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    if (on && !(p.phone && p.phoneVerified)) throw new PlatformError('BAD_REQUEST', 'Confirm your mobile number first.');
    if (!p.phone) throw new PlatformError('BAD_REQUEST', 'Add your mobile number first.');
    if (!code) {
      const out = await this.smsSend(p, p.phone);
      await this.store.put('players', p);
      return { sent: maskPhone(p.phone), on: !!p.smsTfa, ...out };
    }
    if (!(await this.smsCheck(p, p.phone, code))) {
      await this.store.put('players', p);
      throw new PlatformError('BAD_REQUEST', 'That code didn’t match. Check the text and try again.');
    }
    p.smsTfa = on;
    await this.store.put('players', p);
    await this.note(p.id, 'account.security', { change: on ? 'text-message sign-in codes on' : 'text-message sign-in codes off' });
    this.secAlert(p, 'tfa', on ? '2-step sign-in by text was turned on' : '2-step sign-in by text was turned off');
    return { on: p.smsTfa };
  }
  /** a sign-in (or withdrawal) on an account with text codes and no authenticator app: text a code, then check it */
  private async smsGate(p: Player, code: string | undefined, what: string) {
    if (p.tfaSecret || !p.smsTfa || !p.phone) return;
    if (!code) {
      const out = await this.smsSend(p, p.phone);
      await this.store.put('players', p);
      throw new PlatformError('TFA_REQUIRED', `We texted a code to ${maskPhone(p.phone)}. Enter it to ${what}.${out.testCode ? ` (Test code: ${out.testCode})` : ''}`);
    }
    if (!(await this.smsCheck(p, p.phone, code))) {
      p.loginFails = (p.loginFails ?? 0) + 1;
      await this.store.put('players', p);
      throw new PlatformError('TFA_REQUIRED', 'That code didn’t match. Check the text and try again.');
    }
  }
  /** a player's limits, what applies now, and how much of each is used (the account page and Player 360) */
  async rgStatus(playerId: string) {
    const p = await this.player(playerId);
    const prof = await this.store.get('profiles', p.id);
    return { player: p.rgLimits?.player ?? {}, staff: p.rgLimits?.staff ?? null, pending: p.rgLimits?.pending ?? null, effective: await this.rgEffective(p), used: rgCurrent(prof?.rg, this.now()) };
  }
  /** the player sets their own limits: lower (or new) ones apply now; a raise or removal waits 24 hours */
  async setMyLimits(operatorId: string, externalId: string, input: unknown) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const next = cleanRg(input);
    const cur = p.rgLimits?.player ?? {};
    let looser = false;
    for (const k of ['deposit', 'wager', 'loss'] as const)
      for (const per of ['day', 'week', 'month'] as const) {
        const a = cur[k]?.[per], b = next[k]?.[per];
        if (a && (!b || b > a)) looser = true;
      }
    p.rgLimits = { ...p.rgLimits, ...(looser ? { pending: { set: next, at: this.now() + 24 * 3_600_000 } } : { player: next, pending: undefined }) };
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.limits', p.id, { limits: next, waits: looser });
    await this.note(p.id, 'account.security', { change: looser ? 'limits raised (waits 24 hours)' : 'limits set' });
    return { ...(await this.rgStatus(p.id)), waits: looser };
  }
  /** staff set limits on a player (affordability, a request through support); the player can't raise past these */
  async setStaffLimits(playerId: string, input: unknown, reason: string, actor: string) {
    const why = String(reason ?? '').trim().slice(0, 200);
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: it’s kept in the audit log');
    const p = await this.player(playerId);
    const set = cleanRg(input);
    p.rgLimits = { ...p.rgLimits, staff: Object.keys(set).length ? { ...set, reason: why, by: actor, at: this.now() } : undefined };
    await this.store.put('players', p);
    await this.audit(actor, 'player.staffLimits', p.id, { limits: set, reason: why });
    return this.rgStatus(p.id);
  }

  private wallet(op: Operator): Wallet {
    if (op.walletMode === 'seamless') {
      if (!this.seamless) throw new PlatformError('WALLET_ERROR', 'seamless wallet not available here');
      return this.seamless;
    }
    return this.internal;
  }

  // ------------------------------------------------------------------ launch

  async createSession(input: LaunchInput) {
    const op = await this.operator(input.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const game = await this.store.get('games', input.gameId);
    if (!game) throw new PlatformError('NOT_FOUND', 'game');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    if (cfg.maintenance) throw new PlatformError('GAME_DISABLED', `${game.name} is closed for maintenance. Back soon.`);
    if (!op.currencies.includes(input.currency)) throw new PlatformError('BAD_REQUEST', `currency ${input.currency} not enabled`);
    const mode = input.mode ?? 'real';
    const player = await this.ensurePlayer(op, input.playerId, input.currency, input.country);
    if (player.blocked && mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    // who may play it: by country, and by VIP level (set per game in Games)
    const country = (input.client?.country ?? input.country ?? player.country ?? '').toUpperCase();
    if (country && cfg.blockedCountries?.includes(country)) throw new PlatformError('GAME_DISABLED', `${game.name} isn’t available in your country`);
    if (cfg.minVipLevel || cfg.maxVipLevel !== undefined) {
      const lv = (await this.vipLevelFor(player.id)).index;
      if (cfg.minVipLevel && lv < cfg.minVipLevel) throw new PlatformError('GAME_DISABLED', `${game.name} opens at ${LEVELS[cfg.minVipLevel]?.name ?? 'a higher'} VIP level`);
      if (cfg.maxVipLevel !== undefined && lv > cfg.maxVipLevel) throw new PlatformError('GAME_DISABLED', `${game.name} isn’t available at your VIP level`);
    }
    const s: Session = {
      id: 'ses_' + randomHex(16),
      operatorId: op.id,
      playerId: player.id,
      gameId: game.id,
      currency: input.currency,
      mode,
      rtpVariant: cfg.rtpVariant,
      createdAt: this.now(),
      expiresAt: input.tournament ? Math.min(this.now() + 12 * 3600_000, input.tournament.endsAt) : this.now() + 12 * 3600_000,
      lobbyUrl: input.lobbyUrl,
      funBalance: input.tournament ? input.tournament.credits : mode === 'fun' ? op.funBalance : undefined,
      tournamentId: input.tournament?.id,
      freeRoundId: input.freeRoundId || undefined,
      client: input.client ? clientOf(input.client) : undefined,
    };
    if (STATEFUL.includes(game.mechanic)) await this.adoptUnfinished(s);
    await this.store.put('sessions', s);
    if (!input.tournament) await this.note(player.id, 'game.opened', { gameId: game.id, mode });
    const sep = game.url.includes('?') ? '&' : '?';
    return { sessionId: s.id, launchUrl: `${this.launchBase}${game.url}${sep}session=${s.id}`, expiresAt: s.expiresAt };
  }

  private async session(token: string) {
    const s = await this.store.get('sessions', token);
    if (!s || s.expiresAt < this.now()) throw new PlatformError('INVALID_SESSION');
    return s;
  }

  /**
   * A relaunch picks up a hand or crossing the player left mid-way in an earlier
   * session of the same game, so an interrupted round resumes instead of hanging.
   */
  private async adoptUnfinished(s: Session) {
    const prev = await this.store.list('sessions', { where: { playerId: s.playerId, gameId: s.gameId } as Partial<Session>, limit: 20 });
    for (const o of prev) {
      if (o.id === s.id || o.mode !== s.mode || (o.tournamentId ?? '') !== (s.tournamentId ?? '')) continue;
      // craps: bets left up on the table follow the player to the new session
      if (o.craps && crapsTotal(o.craps.bets) > 0 && !s.craps) {
        s.craps = o.craps;
        if (s.mode === 'fun') s.funBalance = o.funBalance;
        o.craps = undefined;
        await this.store.put('sessions', o);
        await this.store.put('sessions', s);
      }
      const bj = o.blackjack && o.blackjack.game.phase !== 'done' ? o.blackjack : undefined;
      const ch = o.chicken?.status === 'open' ? o.chicken : undefined;
      if (!bj && !ch) continue;
      if (bj) s.blackjack = bj;
      if (ch) s.chicken = ch;
      if (s.mode === 'fun') s.funBalance = o.funBalance;
      o.blackjack = bj ? undefined : o.blackjack;
      o.chicken = ch ? undefined : o.chicken;
      await this.store.put('sessions', o);
      const roundId = (bj ?? ch)!.roundId;
      const r = await this.store.get('rounds', roundId);
      if (r) await this.store.put('rounds', { ...r, sessionId: s.id, resolution: { action: 'resumed', by: 'player', at: this.now() } });
      return roundId;
    }
    return undefined;
  }

  private async seeds(s: Session): Promise<SeedPair> {
    const id = `${s.playerId}|${s.gameId}`;
    const got = await this.store.get('seeds', id);
    if (got) return got;
    const serverSeed = randomHex(32);
    const seeds: SeedPair = { id, serverSeed, serverSeedHash: await sha256Hex(serverSeed), clientSeed: randomHex(8), nonce: 0, revealed: [] };
    await this.store.put('seeds', seeds);
    return seeds;
  }

  /** Game client start: balance, limits, fairness commitment. */
  async authenticate(token: string) {
    const s = await this.session(token);
    const op = await this.operator(s.operatorId);
    const game = (await this.store.get('games', s.gameId))!;
    const p = await this.player(s.playerId);
    const seeds = await this.seeds(s);
    const balance = s.mode === 'fun' ? s.funBalance! : await this.wallet(op).balance(op, p, s.currency);
    const cfg = this.gameCfg(op, game);
    const modeIds = BOOKLESS_MECHANICS.includes(game.mechanic) ? [] : game.modes?.length ? game.modes : ['base', 'bonusBuy'];
    // only the totals: a mode's whole table loads when it's first played, not when the game opens
    const totals = Object.fromEntries(await Promise.all(modeIds.map(async (m) => [m, this.books.total ? await this.books.total(game.id, m, s.rtpVariant) : (await this.books.table(game.id, m, s.rtpVariant))?.total] as const)));
    return {
      session: { id: s.id, mode: s.mode, currency: s.currency, lobbyUrl: s.lobbyUrl },
      betLevels: await this.betLevels(op, s.currency),
      /** total weights, so the client can recompute every ticket after a seed reveal */
      tables: totals,
      balance,
      game: { id: game.id, name: game.name, rtp: game.rtpVariants[s.rtpVariant], bonusBuy: cfg.bonusBuy && !!game.bonusBuyCost, maxWinX: game.maxWinX },
      /** Originals: the RTP their payouts are worked out at (multipliers, tables, the fairness check) */
      originalRtp: this.origRtp(op, game, s.mode),
      /** in demo: the real-money RTP, so a game whose demo pays differently can show players both */
      ...(s.mode === 'fun' && rtpAdjustable(game.mechanic) ? { realRtp: this.origRtp(op, game) } : {}),
      limits: op.limits,
      /** largest payout of one round in the session currency (micros), 0 = no amount cap */
      maxWinAmount: op.limits.maxWin ? Math.floor(op.limits.maxWin / ((await this.settings()).fxToUsd[s.currency] ?? 1)) : 0,
      fairness: { serverSeedHash: seeds.serverSeedHash, clientSeed: seeds.clientSeed, nonce: seeds.nonce },
      cart: game.collector ? { count: p.carts?.[game.id] ?? 0, capacity: game.collector.capacity } : undefined,
      freeRounds: s.mode === 'real' ? await this.freeRoundsFor(p.id, game.id, s.currency, s.freeRoundId) : [],
      brand: await this.brand(op.id),
      resume: await this.unseenFeature(s),
    };
  }

  /** active free-spin grants this player can use in this game, in the order they play: one set at a time */
  private async freeRoundsFor(playerId: string, gameId: string, currency: string, prefer?: string) {
    const now = this.now();
    const rows = (await this.store.list('freeRounds', { where: { playerId, status: 'active' } as Partial<FreeRoundGrant>, limit: 50 })) as FreeRoundGrant[];
    return orderGrants(rows.filter((g) => g.expiresAt > now && g.used < g.total && g.currency === currency && g.gameIds.includes(gameId)), prefer)
      .map((g) => ({ id: g.id, campaignId: g.campaignId, remaining: g.total - g.used, total: g.total, bet: g.bet, won: g.won, expiresAt: g.expiresAt, mode: g.mode ?? 'base' }));
  }

  /** the last feature round the player never saw to the end (closed the game mid free spins), to replay it */
  private async unseenFeature(s: Session) {
    const recent = await this.store.list('rounds', { where: { playerId: s.playerId, gameId: s.gameId } as Partial<Round>, limit: 5 });
    const r = recent.find((x) => x.seen === false && x.status === 'closed' && x.createdAt > this.now() - 86_400_000 && x.playMode === s.mode);
    if (!r) return undefined;
    return { round: publicRound(r), book: await this.books.book(r.gameId, r.mode, r.rtpVariant, r.bookId) };
  }

  /** the client finished showing a feature round */
  async seen(token: string, roundId: string) {
    const s = await this.session(token);
    const r = await this.store.get('rounds', roundId);
    if (!r || r.playerId !== s.playerId) throw new PlatformError('NOT_FOUND', 'round');
    if (r.seen === false) await this.store.put('rounds', { ...r, seen: true });
    return { ok: true };
  }

  /** Bet ladder in the session currency: a USD ladder converted and rounded, inside the operator's limits. */
  async betLevels(op: Operator, currency: string) {
    const fx = (await this.settings()).fxToUsd[currency] ?? 1;
    const ladder = [0.1, 0.2, 0.4, 0.6, 1, 2, 3, 5, 10, 20, 50, 100, 200];
    const nice = (x: number) => {
      const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
      return Math.round(x / p) * p;
    };
    const out = ladder
      .filter((usd) => usd * MICRO >= op.limits.minBet && usd * MICRO <= op.limits.maxBet)
      .map((usd) => (fx === 1 ? usd : Number(nice(usd / fx).toPrecision(2))));
    return [...new Set(out)];
  }

  async setClientSeed(token: string, clientSeed: string) {
    const s = await this.session(token);
    const seeds = await this.seeds(s);
    seeds.clientSeed = clientSeed.slice(0, 64) || 'seed';
    await this.store.put('seeds', seeds);
    return { clientSeed: seeds.clientSeed };
  }

  /** Reveal the active server seed (so every round on it can be checked) and commit to a new one. */
  async rotateSeed(token: string) {
    const s = await this.session(token);
    // revealing the seed before a crash round lands would give its crash point away
    if (s.crash && !s.crash.settled && this.now() < s.crash.crashAt) throw new PlatformError('BAD_REQUEST', 'wait for the round to end');
    // revealing the seed mid-crossing would give the car slots away
    if (s.chicken?.status === 'open') throw new PlatformError('BAD_REQUEST', 'finish the crossing first');
    // and mid-hand would give the shoe away
    if (s.blackjack && s.blackjack.game.phase !== 'done') throw new PlatformError('BAD_REQUEST', 'finish the hand first');
    const seeds = await this.seeds(s);
    const revealed = { serverSeed: seeds.serverSeed, serverSeedHash: seeds.serverSeedHash, clientSeed: seeds.clientSeed, lastNonce: seeds.nonce, at: this.now() };
    seeds.revealed = [revealed, ...seeds.revealed].slice(0, 20);
    seeds.serverSeed = randomHex(32);
    seeds.serverSeedHash = await sha256Hex(seeds.serverSeed);
    seeds.nonce = 0;
    await this.store.put('seeds', seeds);
    return { revealed, next: { serverSeedHash: seeds.serverSeedHash, clientSeed: seeds.clientSeed } };
  }

  /**
   * One round: validate → provably fair pick → debit stake → credit win → close.
   * A failed debit is rolled back; a failed credit leaves the round open with a
   * pending win tx that `retryPending()` keeps paying until the wallet acknowledges.
   */
  async play(token: string, req: { mode: Mode; bet: Micros; freeRoundId?: string }, internal?: { free: true }): Promise<PlayResult> {
    const s = await this.session(token);
    if (s.mode === 'replay') throw new PlatformError('BAD_REQUEST', 'replay session');
    const op = await this.operator(s.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const game = await this.store.get('games', s.gameId);
    if (!game) throw new PlatformError('NOT_FOUND', 'game');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    const p = await this.player(s.playerId);
    if (p.blocked && s.mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    // an operator-granted free spin (or free bonus round): its bet is fixed by the grant and one is used before the outcome is drawn
    let grant: FreeRoundGrant | undefined;
    if (req.freeRoundId && !internal) {
      grant = await this.store.get('freeRounds', req.freeRoundId);
      if (!grant || grant.playerId !== p.id) throw new PlatformError('NOT_FOUND', 'free spins');
      if (grant.status !== 'active' || grant.used >= grant.total) throw new PlatformError('BAD_REQUEST', 'no free spins left');
      if (grant.expiresAt <= this.now()) throw new PlatformError('BAD_REQUEST', 'free spins expired');
      if (!grant.gameIds.includes(game.id) || grant.currency !== s.currency || s.mode !== 'real' || req.mode !== (grant.mode ?? 'base')) throw new PlatformError('BAD_REQUEST', 'free spins not valid here');
      if (grant.used === 0) {
        const id = grant.id;
        const now = this.now();
        const busy = ((await this.store.list('freeRounds', { where: { playerId: p.id, status: 'active' } as Partial<FreeRoundGrant>, limit: 50 })) as FreeRoundGrant[]).find(
          (g) => g.id !== id && g.used > 0 && g.used < g.total && g.expiresAt > now && g.gameIds.includes(game.id),
        );
        if (busy) throw new PlatformError('BAD_REQUEST', 'finish your current free spins first');
      }
    }
    // a collector bonus is only ever played by the platform itself, when the collector fills (or as a granted bonus)
    if (!internal && !grant && game.collector && req.mode === game.collector.mode) throw new PlatformError('BAD_REQUEST', 'mode not playable');
    if (!internal && !grant && req.mode !== 'base' && !cfg.bonusBuy) throw new PlatformError('BAD_REQUEST', 'bonus buy disabled');
    if (grant) {
      grant.used += 1;
      if (grant.used >= grant.total) grant.status = 'used';
      await this.store.put('freeRounds', grant);
    }
    const bet = grant ? grant.bet : Math.round(req.bet);
    const fx = (await this.settings()).fxToUsd[s.currency] ?? 1;
    const betUsd = bet * fx;
    // limits are set in USD-equivalent so one setting covers every currency (small tolerance for rounding)
    if (!grant && (!(bet > 0) || betUsd < op.limits.minBet * 0.98 || betUsd > op.limits.maxBet * 1.02)) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');
    { const mb = this.gameCfg(op, game).maxBetUsd; if (!grant && mb && betUsd > mb * MICRO * 1.02) throw new PlatformError('LIMIT_EXCEEDED', `The most you can bet on ${game.name} is $${mb}`); }

    const table = await this.books.table(game.id, req.mode, s.rtpVariant);
    if (!table) throw new PlatformError('BAD_REQUEST', 'mode not available');
    const seeds = await this.seeds(s);
    seeds.nonce += 1;
    await this.store.put('seeds', seeds);
    const ticket = await fairInt(table.total, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const row = rowAt(table, ticket);
    const cap = await this.winCap(op, game, bet, s.currency);
    const payoutX = Math.min(row.payout, cap);
    const stake = internal?.free || grant ? 0 : Math.round(bet * table.cost);
    const win = Math.round(bet * payoutX);
    const promo = grant ? { grantId: grant.id, campaignId: grant.campaignId } : undefined;

    const round: Round = {
      id: 'rnd_' + randomHex(12),
      operatorId: op.id,
      playerId: p.id,
      sessionId: s.id,
      gameId: game.id,
      mode: req.mode,
      playMode: s.mode, tournamentId: s.tournamentId,
      currency: s.currency,
      bet,
      stake,
      win,
      payoutX,
      bookId: row.id,
      rtpVariant: s.rtpVariant,
      serverSeedHash: seeds.serverSeedHash,
      clientSeed: seeds.clientSeed,
      nonce: seeds.nonce,
      ticket,
      status: 'open',
      tags: grant ? [...row.tags, 'freeRound'] : row.tags,
      createdAt: this.now(),
      freeRound: promo,
      seen: isFeature(req.mode, row.tags) ? false : undefined,
    };
    await this.store.put('rounds', round);

    let balance: Micros;
    if (s.mode === 'fun') {
      if (s.funBalance! < stake) {
        round.status = 'failed';
        round.error = 'INSUFFICIENT_FUNDS';
        await this.store.put('rounds', round);
        throw new PlatformError('INSUFFICIENT_FUNDS');
      }
      s.funBalance = s.funBalance! - stake + win;
      await this.store.put('sessions', s);
      balance = s.funBalance;
      round.status = 'closed';
      round.closedAt = this.now();
      await this.store.put('rounds', round);
    } else {
      const w = this.wallet(op);
      const call = (type: WalletCall['type'], amount: Micros, suffix: string, refTxId?: string): WalletCall => ({
        txId: `${round.id}:${suffix}`,
        roundId: round.id,
        gameId: game.id,
        sessionId: s.id,
        currency: s.currency,
        amount,
        type,
        refTxId,
        promo: type === 'win' ? promo : undefined,
      });
      const betCall = call('bet', stake, 'bet');
      if (stake === 0) balance = await w.balance(op, p, s.currency);
      else try {
        balance = await w.debit(op, p, betCall);
        await this.tx(betCall, op, p, 'ok', balance);
      } catch (e) {
        const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
        await this.tx(betCall, op, p, 'failed', undefined, code);
        if (code === 'WALLET_ERROR') {
          // unknown outcome of the debit: reverse it to be safe
          const rb = call('rollback', stake, 'rb', betCall.txId);
          try {
            const b = await w.rollback(op, p, rb);
            await this.tx(rb, op, p, 'ok', b);
          } catch {
            await this.tx(rb, op, p, 'pending');
          }
          round.status = 'rolledBack';
        } else round.status = 'failed';
        round.error = code;
        await this.store.put('rounds', round);
        throw e;
      }
      round.status = 'debited';
      await this.store.put('rounds', round);
      if (win > 0) {
        const winCall = call('win', win, 'win');
        try {
          balance = await w.credit(op, p, winCall);
          await this.tx(winCall, op, p, 'ok', balance);
        } catch (e) {
          await this.tx(winCall, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
          round.error = 'WIN_PENDING';
          await this.store.put('rounds', round);
          await this.rollup(round, table.rtp);
          throw new PlatformError('WALLET_ERROR', 'win pending: it will be paid when the wallet answers');
        }
      }
      round.status = 'closed';
      round.closedAt = this.now();
      await this.store.put('rounds', round);
      await this.rollup(round, table.rtp);
    }
    if (grant) {
      const g0 = (await this.store.get('freeRounds', grant.id))!;
      const g = win > 0 ? { ...g0, won: g0.won + win } : g0;
      if (win > 0) await this.store.put('freeRounds', g);
      const info = { grantId: g.id, campaignId: g.campaignId, externalRef: g.externalRef, playerId: extId(g.playerId), gameId: game.id, roundId: round.id, win, won: g.won, used: g.used, total: g.total, remaining: g.total - g.used, currency: g.currency };
      await this.emit(op.id, 'freerounds.used', info);
      if (g.status === 'used') {
        await this.emit(op.id, 'freerounds.completed', info);
        await this.note(g.playerId, 'freespins.finished', { grantId: g.id, campaignId: g.campaignId, count: g.total, wonUsd: await this.usd(g.won, g.currency) });
      }
    }
    for (const l of this.listeners) l({ type: 'round', round });
    const book = await this.books.book(game.id, req.mode, s.rtpVariant, row.id);
    const out: PlayResult = { round: publicRound(round), book, balance, fairness: { serverSeedHash: seeds.serverSeedHash, clientSeed: seeds.clientSeed, nonce: seeds.nonce } };
    if (round.seen === false) out.feature = true;
    if (grant) {
      const g = (await this.store.get('freeRounds', grant.id))!;
      out.freeRound = { id: g.id, remaining: g.status === 'active' ? g.total - g.used : 0, total: g.total, bet: g.bet, won: g.won, mode: g.mode ?? 'base' };
    }
    // the collector: nuggets from this round go into the player's cart; a full cart plays its bonus free, right away
    if (game.collector && !internal && req.mode === 'base') {
      const n = Number(row.tags.find((t) => t.startsWith('nuggets:'))?.slice(8) ?? 0);
      const pl = await this.player(s.playerId);
      const carts = { ...(pl.carts ?? {}) };
      let count = (carts[game.id] ?? 0) + n;
      let full = false;
      if (count >= game.collector.capacity) {
        count -= game.collector.capacity;
        full = true;
      }
      carts[game.id] = count;
      await this.store.put('players', { ...pl, carts });
      out.cart = { count, capacity: game.collector.capacity, added: n, full };
      if (full) {
        const bonus = await this.play(token, { mode: game.collector.mode, bet: req.bet }, { free: true });
        out.bonus = bonus;
        out.balance = bonus.balance;
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ crash (originals)
  // A crash round: crashNext → (crashBet → crashCashout?) → crashResult. The crash point is drawn
  // from the player's seed pair when the round is announced and only leaves the platform once
  // the round has crashed; cash-outs are checked against the platform clock.

  private crashPublic(c: CrashState, extra: object = {}) {
    const done = this.now() >= c.crashAt;
    return {
      nonce: c.nonce,
      serverSeedHash: c.serverSeedHash,
      clientSeed: c.clientSeed,
      startAt: c.startAt,
      now: this.now(),
      crashX: done ? c.crashX : undefined,
      bet: c.bet ? { bet: c.bet.bet, auto: c.bet.auto, cashedX: c.bet.cashedX, win: c.bet.win } : undefined,
      ...extra,
    };
  }

  private async crashSession(token: string) {
    const s = await this.session(token);
    if (s.mode === 'replay') throw new PlatformError('BAD_REQUEST', 'replay session');
    const game = await this.store.get('games', s.gameId);
    if (!game || game.mechanic !== 'crash') throw new PlatformError('BAD_REQUEST', 'not a crash game');
    return { s, game, rtp: this.origRtp(await this.operator(s.operatorId), game) };
  }

  /**
   * The shared round everyone plays: one crash point for all players. Its seed's SHA-256 is public from
   * the moment betting opens; the seed itself is revealed once the round has crashed. A new round opens
   * when the last one has crashed and its pause is over (or betting opens straight away after a quiet spell).
   */
  private async crashGlobal(rtp = DEFAULT_ORIGINAL_RTP): Promise<CrashGlobal> {
    return this.withLock('crash:global', async () => {
      const now = this.now();
      const prev = (await this.store.get('settings', 'crash' as Settings['id'])) as unknown as CrashGlobal | undefined;
      if (prev && now < prev.crashAt + AFTER_MS) return prev;
      const past = prev ? [{ no: prev.no, hash: prev.hash, seed: prev.seed, crashX: prev.crashX, at: prev.crashAt, ...(prev.rtp ? { rtp: prev.rtp } : {}) }, ...prev.past].slice(0, 300) : [];
      const seed = randomHex(32);
      const no = (prev?.no ?? 0) + 1;
      const open = prev ? Math.max(now, prev.crashAt + AFTER_MS) : now;
      const startAt = open + BETTING_MS;
      const ticket = await crashSharedInt(seed, no);
      // the casino's RTP when the round is drawn; a change applies from the next round
      const crashX = crashFromInt(ticket, rtp);
      const g: CrashGlobal = { id: 'crash', no, seed, hash: await sha256Hex(seed), startAt, crashX, crashAt: startAt + timeTo(crashX), ticket, ...(rtp < DEFAULT_ORIGINAL_RTP ? { rtp } : {}), past };
      await this.store.put('settings', g as unknown as Settings);
      return g;
    });
  }

  /** everyone's bets in shared round `no` (bets placed from `from` on), biggest first */
  private async crashTable(s: Session, no: number, from: number, done: boolean) {
    const rounds = (await this.store.list('rounds', { where: { gameId: s.gameId } as Partial<Round>, from, desc: true, limit: 300 }))
      .filter((r) => r.tags.includes(`cr:${no}`) && r.status !== 'rolledBack' && r.status !== 'failed');
    const fx = (await this.settings()).fxToUsd;
    // usernames where players have one; otherwise their id, masked
    const names = new Map<string, string>();
    const levels = new Map<string, { tier: string; level: string }>();
    for (const id of new Set(rounds.map((r) => r.playerId))) {
      const pl = await this.store.get('players', id);
      if (pl?.name) names.set(id, pl.name);
      // their VIP level, for the badge beside their name
      const prof = await this.store.get('profiles', id);
      const lv = LEVELS[prof?.vipLevel ?? 0] ?? LEVELS[0]!;
      levels.set(id, { tier: lv.tier === 'none' ? 'bronze' : lv.tier, level: lv.name });
    }
    return rounds.map((r) => {
      const ext = r.playerId.split(':').slice(1).join(':') || r.playerId;
      const name = names.get(r.playerId) ?? (/^(u|guest)-/.test(ext) ? `Player ${r.playerId.replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase()}` : ext);
      return {
        name,
        ...(levels.get(r.playerId) ?? { tier: 'bronze', level: 'Bronze' }),
        me: r.playerId === s.playerId,
        currency: r.currency,
        bet: r.bet,
        usd: Math.round(r.bet * (fx[r.currency] ?? 1)),
        cashedX: r.win > 0 ? r.payoutX : undefined,
        win: r.win > 0 ? r.win : undefined,
        lost: done && !(r.win > 0) ? true : undefined,
      };
    }).sort((a, b) => b.usd - a.usd);
  }

  /** what a player sees of the shared round: everyone's bets and cash-outs, the last round's results, the last crash points */
  private async crashView(s: Session, g: CrashGlobal, extra: object = {}) {
    const done = this.now() >= g.crashAt;
    const players = await this.crashTable(s, g.no, g.startAt - BETTING_MS - 5000, done);
    const p = g.past[0];
    const last = p
      ? { no: p.no, crashX: p.crashX, players: (await this.crashTable(s, p.no, p.at - timeTo(p.crashX) - BETTING_MS - 5000, true)).sort((a, b) => (b.cashedX ?? 0) - (a.cashedX ?? 0) || b.usd - a.usd) }
      : undefined;
    return {
      ...this.crashPublic(s.crash!, extra),
      round: g.no,
      roundHash: g.hash,
      roundSeed: done ? g.seed : undefined,
      players,
      last,
      history: g.past.slice(0, 40).map((x) => ({ no: x.no, crashX: x.crashX, hash: x.hash, seed: x.seed, rtp: x.rtp ?? DEFAULT_ORIGINAL_RTP })),
      rtp: g.rtp ?? DEFAULT_ORIGINAL_RTP,
    };
  }

  /** a bet on shared round `no` carries the RTP that round was drawn at */
  private async crashRtpTag(no: number) {
    const g = (await this.store.get('settings', 'crash' as Settings['id'])) as unknown as CrashGlobal | undefined;
    const rtp = g?.no === no ? g.rtp : g?.past.find((x) => x.no === no)?.rtp;
    return rtp && rtp < DEFAULT_ORIGINAL_RTP ? [rtpTag(rtp)] : [];
  }
  /** the shared round's live table (polled while betting is open and while it flies) */
  async crashLive(token: string) {
    const { s, rtp } = await this.crashSession(token);
    const g = await this.crashGlobal(rtp);
    if (!s.crash || s.crash.nonce !== g.no) return this.crashNext(token);
    return this.crashView(s, g);
  }

  /** Join the shared round (idempotent while it's the same round); settles this player's last one first. */
  async crashNext(token: string) {
    const { s, rtp } = await this.crashSession(token);
    const g = await this.crashGlobal(rtp);
    if (s.crash && s.crash.nonce === g.no && s.crash.clientSeed === 'shared') return this.crashView(s, g);
    if (s.crash && !s.crash.settled) await this.crashSettle(s);
    s.crash = { nonce: g.no, serverSeedHash: g.hash, clientSeed: 'shared', startAt: g.startAt, crashX: g.crashX, crashAt: g.crashAt, ticket: g.ticket, settled: false };
    await this.store.put('sessions', s);
    return this.crashView(s, g);
  }

  /** Bet on the announced round; only before take-off. `auto` 0 = manual cash-out only. */
  async crashBet(token: string, req: { bet: Micros; auto?: number; freeRoundId?: string }) {
    const { s, game } = await this.crashSession(token);
    const c = s.crash;
    if (!c || this.now() >= c.startAt) throw new PlatformError('BAD_REQUEST', 'betting is closed for this round');
    if (c.bet) throw new PlatformError('BAD_REQUEST', 'already in this round');
    const op = await this.operator(s.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    const p = await this.player(s.playerId);
    if (p.blocked && s.mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    if (req.freeRoundId && s.mode !== 'real') throw new PlatformError('BAD_REQUEST', 'free bets are for real-money play');
    const named = req.freeRoundId ? await this.store.get('freeRounds', req.freeRoundId) : undefined;
    const bet = named ? named.bet : Math.round(req.bet);
    const fx = (await this.settings()).fxToUsd[s.currency] ?? 1;
    if (!named && (!(bet > 0) || bet * fx < op.limits.minBet * 0.98 || bet * fx > op.limits.maxBet * 1.02)) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');
    let auto = req.auto && req.auto > 0 ? Math.max(MIN_CASHOUT, Math.round(req.auto * 100) / 100) : 0;
    // the round can never pay past the cap, so cash out there automatically
    const capX = await this.winCap(op, game, bet, s.currency);
    if (capX < game.maxWinX && (!auto || auto > capX)) auto = Math.max(MIN_CASHOUT, capX);
    const round: Round = {
      id: 'rnd_' + randomHex(12), operatorId: op.id, playerId: p.id, sessionId: s.id, gameId: game.id, mode: 'base', playMode: s.mode, tournamentId: s.tournamentId,
      currency: s.currency, bet, stake: bet, win: 0, payoutX: 0, bookId: 0, rtpVariant: s.rtpVariant, serverSeedHash: c.serverSeedHash,
      clientSeed: c.clientSeed, nonce: c.nonce, ticket: c.ticket, status: 'open', tags: c.clientSeed === 'shared' ? ['crash', `cr:${c.nonce}`, ...(await this.crashRtpTag(c.nonce))] : ['crash'], createdAt: this.now(),
    };
    await this.store.put('rounds', round);
    let balance: Micros;
    let fb: FreeRoundGrant | undefined;
    if (s.mode === 'fun') {
      if (s.funBalance! < bet) {
        await this.store.put('rounds', { ...round, status: 'failed', error: 'INSUFFICIENT_FUNDS' });
        throw new PlatformError('INSUFFICIENT_FUNDS');
      }
      s.funBalance = s.funBalance! - bet;
      balance = s.funBalance;
    } else {
      fb = await this.takeFreeBet(p, s, game.id, bet, req.freeRoundId);
      if (fb) {
        round.freeRound = { grantId: fb.id, campaignId: fb.campaignId };
        balance = await this.wallet(op).balance(op, p, s.currency);
      } else {
      const call: WalletCall = { txId: `${round.id}:bet`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: bet, type: 'bet' };
      try {
        balance = await this.betDebit(op, p, call);
        await this.tx(call, op, p, 'ok', balance);
      } catch (e) {
        const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
        await this.tx(call, op, p, 'failed', undefined, code);
        await this.store.put('rounds', { ...round, status: 'failed', error: code });
        throw e;
      }
      }
    }
    round.status = 'debited';
    await this.store.put('rounds', round);
    c.bet = { roundId: round.id, bet, auto, ...(fb ? { free: fb.id } : {}) };
    await this.store.put('sessions', s);
    return this.crashPublic(c, { balance });
  }

  /** Take a bet back before take-off. */
  async crashCancel(token: string) {
    const { s } = await this.crashSession(token);
    const c = s.crash;
    if (!c?.bet || this.now() >= c.startAt) throw new PlatformError('BAD_REQUEST', 'nothing to cancel');
    const round = await this.round(c.bet.roundId);
    let balance: Micros;
    if (s.mode === 'fun') {
      s.funBalance = s.funBalance! + c.bet.bet;
      balance = s.funBalance;
    } else if (c.bet.free) {
      await this.freeBetBack(c.bet.free);
      const op = await this.operator(s.operatorId);
      balance = await this.wallet(op).balance(op, await this.player(s.playerId), s.currency);
    } else {
      const op = await this.operator(s.operatorId);
      const p = await this.player(s.playerId);
      const call: WalletCall = { txId: `${round.id}:rb`, roundId: round.id, gameId: s.gameId, sessionId: s.id, currency: s.currency, amount: c.bet.bet, type: 'rollback', refTxId: `${round.id}:bet` };
      balance = await this.wallet(op).rollback(op, p, call);
      await this.tx(call, op, p, 'ok', balance);
    }
    await this.store.put('rounds', { ...round, status: 'rolledBack', closedAt: this.now() });
    c.bet = undefined;
    await this.store.put('sessions', s);
    return this.crashPublic(c, { balance });
  }

  /** Cash out now, at the multiplier on the platform clock; too late once the round has crashed. */
  async crashCashout(token: string) {
    const { s } = await this.crashSession(token);
    const c = s.crash;
    if (!c?.bet || c.bet.cashedX) throw new PlatformError('BAD_REQUEST', 'no bet to cash out');
    const now = this.now();
    if (now < c.startAt) throw new PlatformError('BAD_REQUEST', 'round has not started');
    let x = multAt(now - c.startAt);
    if (c.bet.auto && x >= c.bet.auto) x = c.bet.auto; // the auto target already fired
    if (now >= c.crashAt || x >= c.crashX) return this.crashPublic(c, { lost: true, balance: await this.crashBalance(s) });
    if (x < MIN_CASHOUT) throw new PlatformError('BAD_REQUEST', `cash out from ${MIN_CASHOUT}×`);
    const balance = await this.crashPay(s, x);
    return this.crashPublic(c, { balance });
  }

  /** After the crash: reveal the crash point and settle what is still open (auto cash-outs, losses). */
  async crashResult(token: string) {
    const { s } = await this.crashSession(token);
    const c = s.crash;
    if (!c) throw new PlatformError('BAD_REQUEST', 'no round');
    if (this.now() < c.crashAt) throw new PlatformError('BAD_REQUEST', 'round still running');
    if (!c.settled) await this.crashSettle(s);
    if (c.clientSeed === 'shared') {
      const g = (await this.store.get('settings', 'crash' as Settings['id'])) as unknown as CrashGlobal | undefined;
      if (g && g.no === c.nonce) return this.crashView(s, g, { balance: await this.crashBalance(s) });
      const p = g?.past.find((x) => x.no === c.nonce);
      return this.crashPublic(c, { balance: await this.crashBalance(s), round: c.nonce, roundHash: c.serverSeedHash, roundSeed: p?.seed });
    }
    return this.crashPublic(c, { balance: await this.crashBalance(s) });
  }

  private async crashBalance(s: Session) {
    if (s.mode === 'fun') return s.funBalance!;
    const op = await this.operator(s.operatorId);
    return this.wallet(op).balance(op, await this.player(s.playerId), s.currency);
  }

  private async crashSettle(s: Session) {
    const c = s.crash!;
    const b = c.bet;
    if (b && !b.cashedX) {
      if (b.auto && b.auto <= c.crashX) await this.crashPay(s, b.auto);
      else {
        const round = await this.round(b.roundId);
        const closed = { ...round, status: 'closed' as const, closedAt: this.now() };
        await this.store.put('rounds', closed);
        await this.rollup(closed, rtpFromTags(closed.tags));
        for (const l of this.listeners) l({ type: 'round', round: closed });
      }
    }
    c.settled = true;
    await this.store.put('sessions', s);
  }

  /** Pay a cash-out at x and close the round. */
  private async crashPay(s: Session, x: number) {
    const c = s.crash!;
    const b = c.bet!;
    const op = await this.operator(s.operatorId);
    const game = (await this.store.get('games', s.gameId))!;
    const cap = await this.winCap(op, game, b.bet, s.currency);
    const payX = Math.min(x, cap);
    const win = Math.round(b.bet * payX);
    b.cashedX = x;
    b.win = win;
    const round = await this.round(b.roundId);
    round.win = win;
    round.payoutX = payX;
    if (b.free) await this.freeBetWon(b.free, win);
    let balance: Micros;
    if (s.mode === 'fun') {
      s.funBalance = s.funBalance! + win;
      balance = s.funBalance;
    } else {
      const p = await this.player(s.playerId);
      const call: WalletCall = { txId: `${round.id}:win`, roundId: round.id, gameId: s.gameId, sessionId: s.id, currency: s.currency, amount: win, type: 'win' };
      try {
        balance = await this.wallet(op).credit(op, p, call);
        await this.tx(call, op, p, 'ok', balance);
      } catch (e) {
        await this.tx(call, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
        round.error = 'WIN_PENDING';
        await this.store.put('rounds', round);
        await this.store.put('sessions', s);
        throw new PlatformError('WALLET_ERROR', 'win pending: it will be paid when the wallet answers');
      }
    }
    round.status = 'closed';
    round.closedAt = this.now();
    await this.store.put('rounds', round);
    await this.store.put('sessions', s);
    await this.rollup(round, rtpFromTags(round.tags));
    for (const l of this.listeners) l({ type: 'round', round });
    return balance;
  }

  private async tx(c: WalletCall, op: Operator, p: Player, status: Tx['status'], balanceAfter?: Micros, error?: string) {
    const t: Tx = { id: c.txId, roundId: c.roundId, operatorId: op.id, playerId: p.id, type: c.type, amount: c.amount, currency: c.currency, balanceAfter, status, error, createdAt: this.now(), refTxId: c.refTxId, promo: c.promo };
    if (status === 'pending') {
      t.attempts = 1;
      t.nextAttemptAt = this.now() + 15_000;
    }
    await this.store.put('txs', t);
    await this.ledgerAppend(t);
  }

  /** a money movement outside a round (deposit, withdrawal, staff change, refund): its transaction and its ledger entry */
  private async recordTx(t: Tx) {
    await this.store.put('txs', t);
    await this.ledgerAppend(t);
  }

  /** one ledger entry per money movement or change of its state */
  private async ledgerAppend(t: Tx) {
    await this.chainAppend('ledger', (seq) => ({
      id: chainId('lg_', seq), seq, at: this.now(), txId: t.id, roundId: t.roundId, operatorId: t.operatorId, playerId: t.playerId,
      type: t.type, amount: t.amount, currency: t.currency, status: t.status, balanceAfter: t.balanceAfter, prev: '', hash: '',
    }) as LedgerEntry);
  }

  /** Pay out pending wins / rollbacks (run on a timer by the server). */
  async retryPending(opts: { force?: boolean } = {}) {
    const pending = await this.store.list('txs', { where: { status: 'pending' } as Partial<Tx>, limit: 200, desc: false });
    const pol = await this.rgsPolicy();
    let paid = 0;
    let due = 0;
    for (const t of pending) {
      // back off: 15 s, 30 s, 1 min … up to the policy's longest gap
      if (!opts.force && (t.nextAttemptAt ?? 0) > this.now()) continue;
      due++;
      const op = await this.operator(t.operatorId);
      const p = await this.player(t.playerId);
      const r = t.roundId ? await this.store.get('rounds', t.roundId) : undefined;
      const w = this.wallet(op);
      const call: WalletCall = { txId: t.id, roundId: t.roundId!, gameId: r?.gameId ?? '', sessionId: r?.sessionId ?? '', currency: t.currency, amount: t.amount, type: t.type as WalletCall['type'], refTxId: t.refTxId, promo: t.promo };
      try {
        const b = t.type === 'rollback' ? await w.rollback(op, p, call) : await w.credit(op, p, call);
        const done: Tx = { ...t, status: 'ok', balanceAfter: b, error: undefined, nextAttemptAt: undefined, attempts: (t.attempts ?? 0) + 1 };
        await this.store.put('txs', done);
        await this.ledgerAppend(done);
        if (r && t.type === 'win' && r.status === 'debited') await this.store.put('rounds', { ...r, status: 'closed', error: undefined, closedAt: this.now() });
        if (r && t.type === 'win' && r.error === 'WIN_PENDING') await this.store.put('rounds', { ...((await this.store.get('rounds', r.id)) ?? r), status: 'closed', error: undefined, closedAt: r.closedAt ?? this.now() });
        paid++;
      } catch (e) {
        const attempts = (t.attempts ?? 0) + 1;
        const gap = Math.min(pol.maxRetryGapSec * 1000, 15_000 * 2 ** Math.min(attempts, 20));
        const review = attempts >= pol.reviewAfterAttempts;
        await this.store.put('txs', { ...t, attempts, nextAttemptAt: this.now() + gap, review, error: e instanceof PlatformError ? e.code + (e.message !== e.code ? ': ' + e.message : '') : String(e) });
        if (review && !t.review) {
          await this.audit('system:retry', 'tx.review', t.id, { attempts, amount: t.amount, currency: t.currency, operatorId: t.operatorId });
          await this.emit(t.operatorId, 'payment.review', { txId: t.id, roundId: t.roundId, playerId: extId(t.playerId), type: t.type, amount: t.amount, currency: t.currency, attempts, lastError: t.error });
        }
      }
    }
    return { pending: pending.length, due, paid };
  }

  async history(token: string, limit = 50) {
    const s = await this.session(token);
    const rounds = await this.store.list('rounds', { where: { playerId: s.playerId, gameId: s.gameId } as Partial<Round>, limit });
    return rounds.map(publicRound);
  }

  // ------------------------------------------------------------------ rounds, replay, verify

  async round(id: string) {
    const r = await this.store.get('rounds', id);
    if (!r) throw new PlatformError('NOT_FOUND', 'round');
    return r;
  }

  async rounds(q: ListQuery<Round>) {
    return this.store.list('rounds', q);
  }

  async roundTxs(roundId: string) {
    const out: Tx[] = await this.store.list('txs', { where: { roundId } as Partial<Tx>, desc: false });
    // older stores without the roundId column fall back to the well-known ids
    if (!out.length)
      for (const suf of ['bet', 'win', 'rb']) {
        const t = await this.store.get('txs', `${roundId}:${suf}`);
        if (t) out.push(t);
      }
    return out;
  }

  async replay(roundId: string) {
    const r = await this.round(roundId);
    const book = await this.books.book(r.gameId, r.mode, r.rtpVariant, r.bookId);
    return { round: publicRound(r), book };
  }

  // ------------------------------------------------------------------ instant originals (plinko, wheel)
  /**
   * One instant round for an original: validate → outcome from the player's seeds → debit → credit
   * → close, all in one call. The client animates the settled result afterwards.
   */
  /**
   * A free bet on an Original or a scratch card (from a booster pack, the welcome offer, a campaign): the grant named
   * by the game, or else one whose value is exactly this bet. One is used per bet; the bet is on the casino.
   */
  private async takeFreeBet(p: Player, s: Session, gameId: string, bet: Micros, freeRoundId?: string) {
    if (s.mode !== 'real' || s.tournamentId) {
      if (freeRoundId) throw new PlatformError('BAD_REQUEST', 'free bets are for real-money play');
      return undefined;
    }
    const now = this.now();
    const ok = (g: FreeRoundGrant | undefined) => !!g && g.playerId === p.id && g.status === 'active' && g.expiresAt > now && g.used < g.total && g.currency === s.currency && g.gameIds.includes(gameId) && (g.mode ?? 'base') === 'base';
    let fb: FreeRoundGrant | undefined;
    if (freeRoundId) {
      fb = await this.store.get('freeRounds', freeRoundId);
      if (!ok(fb)) throw new PlatformError('BAD_REQUEST', 'That free bet has been used or has expired');
    } else {
      fb = (((await this.store.list('freeRounds', { where: { playerId: p.id, status: 'active' } as Partial<FreeRoundGrant>, limit: 50 })) as FreeRoundGrant[])
        .filter((g) => ok(g) && Math.abs(g.bet - bet) <= 1)
        .sort((a, b) => a.expiresAt - b.expiresAt)[0]);
    }
    if (!fb) return undefined;
    fb.used += 1;
    if (fb.used >= fb.total) fb.status = 'used';
    await this.store.put('freeRounds', fb);
    return fb;
  }
  /** a free bet's win, added to its grant once the round settles */
  private async freeBetWon(grantId: string, win: Micros) {
    if (!(win > 0)) return;
    const g = await this.store.get('freeRounds', grantId);
    if (g) await this.store.put('freeRounds', { ...g, won: g.won + win });
  }
  /** a free bet taken back (Crash cancelled before take-off): the grant gets it back */
  private async freeBetBack(grantId: string) {
    const g = await this.store.get('freeRounds', grantId);
    if (g) await this.store.put('freeRounds', { ...g, used: Math.max(0, g.used - 1), status: g.expiresAt > this.now() ? 'active' : g.status });
  }

  private async instantRound(
    token: string,
    mechanic: string,
    req: { bet: Micros; freeRoundId?: string },
    outcome: (serverSeed: string, clientSeed: string, nonce: number, rtp: number) => Promise<{ x: number; ticket: number; bookId: number; tags: string[]; rtp: number }>,
  ) {
    const s = await this.session(token);
    if (s.mode === 'replay') throw new PlatformError('BAD_REQUEST', 'replay session');
    const game = await this.store.get('games', s.gameId);
    if (!game || game.mechanic !== mechanic) throw new PlatformError('BAD_REQUEST', `not a ${mechanic} game`);
    const op = await this.operator(s.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    const p = await this.player(s.playerId);
    if (p.blocked && s.mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    if (req.freeRoundId && s.mode !== 'real') throw new PlatformError('BAD_REQUEST', 'free bets are for real-money play');
    const named = req.freeRoundId ? await this.store.get('freeRounds', req.freeRoundId) : undefined;
    if (req.freeRoundId && named && Math.abs(named.bet - Math.round(req.bet)) > 1) throw new PlatformError('BAD_REQUEST', 'a free bet plays at its own value');
    const bet = Math.round(req.bet);
    const fx = (await this.settings()).fxToUsd[s.currency] ?? 1;
    if (!req.freeRoundId) {
      if (!(bet > 0) || bet * fx < op.limits.minBet * 0.98 || bet * fx > op.limits.maxBet * 1.02) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');
      if (cfg.maxBetUsd && bet * fx > cfg.maxBetUsd * MICRO * 1.02) throw new PlatformError('LIMIT_EXCEEDED', `The most you can bet on ${game.name} is $${cfg.maxBetUsd}`);
    } else if (!(bet > 0)) throw new PlatformError('BAD_REQUEST', 'bet');

    const seeds = await this.seeds(s);
    seeds.nonce += 1;
    await this.store.put('seeds', seeds);
    // the casino's RTP for this game (Originals with a setting): it shapes the payouts and is kept on the round
    const rtp = this.origRtp(op, game, s.mode);
    const o = await outcome(seeds.serverSeed, seeds.clientSeed, seeds.nonce, rtp);
    if (rtp < DEFAULT_ORIGINAL_RTP) o.tags = [...o.tags, rtpTag(rtp)];
    const cap = await this.winCap(op, game, bet, s.currency);
    const payX = Math.min(o.x, cap);
    const win = Math.round(bet * payX);

    const round: Round = {
      id: 'rnd_' + randomHex(12), operatorId: op.id, playerId: p.id, sessionId: s.id, gameId: game.id, mode: 'base', playMode: s.mode, tournamentId: s.tournamentId,
      currency: s.currency, bet, stake: bet, win: 0, payoutX: 0, bookId: o.bookId, rtpVariant: s.rtpVariant, serverSeedHash: seeds.serverSeedHash,
      clientSeed: seeds.clientSeed, nonce: seeds.nonce, ticket: o.ticket, status: 'open', tags: o.tags, createdAt: this.now(),
    };
    await this.store.put('rounds', round);
    let balance: Micros;
    if (s.mode === 'fun') {
      if (s.funBalance! < bet) {
        await this.store.put('rounds', { ...round, status: 'failed', error: 'INSUFFICIENT_FUNDS' });
        throw new PlatformError('INSUFFICIENT_FUNDS');
      }
      s.funBalance = s.funBalance! - bet + win;
      balance = s.funBalance;
      await this.store.put('sessions', s);
    } else {
      // a free bet (booster pack, welcome offer, a campaign): the one the game named, or one of exactly this value
      const fb = await this.takeFreeBet(p, s, game.id, bet, req.freeRoundId);
      if (fb) {
        await this.freeBetWon(fb.id, win);
        round.freeRound = { grantId: fb.id, campaignId: fb.campaignId };
        balance = await this.wallet(op).balance(op, p, s.currency);
      } else {
      const debit: WalletCall = { txId: `${round.id}:bet`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: bet, type: 'bet' };
      try {
        balance = await this.betDebit(op, p, debit);
        await this.tx(debit, op, p, 'ok', balance);
      } catch (e) {
        const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
        await this.tx(debit, op, p, 'failed', undefined, code);
        await this.store.put('rounds', { ...round, status: 'failed', error: code });
        throw e;
      }
      }
      round.status = 'debited';
      await this.store.put('rounds', round);
      if (win > 0) {
        const credit: WalletCall = { txId: `${round.id}:win`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: win, type: 'win' };
        try {
          balance = await this.wallet(op).credit(op, p, credit);
          await this.tx(credit, op, p, 'ok', balance);
        } catch (e) {
          await this.tx(credit, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
          round.win = win;
          round.payoutX = payX;
          round.error = 'WIN_PENDING';
          await this.store.put('rounds', round);
          throw new PlatformError('WALLET_ERROR', 'win pending: it will be paid when the wallet answers');
        }
      }
    }
    round.win = win;
    round.payoutX = payX;
    round.status = 'closed';
    round.closedAt = this.now();
    await this.store.put('rounds', round);
    await this.rollup(round, o.rtp);
    for (const l of this.listeners) l({ type: 'round', round });
    return { roundId: round.id, nonce: round.nonce, serverSeedHash: round.serverSeedHash, ticket: o.ticket, bookId: o.bookId, x: payX, win, balance };
  }

  /** One Plinko ball: path from the seeds, one byte per row. */
  async plinkoBet(token: string, req: { bet: Micros; risk: PlinkoRisk; rows: number; freeRoundId?: string }) {
    if (!plinkoValid(req.risk, req.rows)) throw new PlatformError('BAD_REQUEST', 'risk or rows not offered');
    const r = await this.instantRound(token, 'plinko', req, async (ss, cs, nonce, rtp) => {
      const bits = await plinkoPath(ss, cs, nonce, req.rows);
      const bucket = pathBucket(bits, req.rows);
      return { x: plinkoTable(req.risk, req.rows, rtp)[bucket]!, ticket: bits, bookId: bucket, tags: ['plinko', `risk:${req.risk}`, `rows:${req.rows}`], rtp: plinkoRtp(req.risk, req.rows, rtp) };
    });
    return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, path: r.ticket, bucket: r.bookId, x: r.x, win: r.win, balance: r.balance };
  }

  /**
   * One scratch card: the win is drawn from the card series, then the card is printed to pay it.
   * Pays scratchPay(card) — what the printed card shows — which always equals the drawn win.
   */
  async scratchBet(token: string, req: { bet: Micros; freeRoundId?: string }) {
    const type = SCRATCH_TYPES[(await this.session(token)).gameId] ?? 'numbers';
    if (type === 'match3') {
      let card!: Awaited<ReturnType<typeof matchCard>>;
      const r = await this.instantRound(token, 'scratch', req, async (ss, cs, nonce) => {
        card = await matchCard(ss, cs, nonce);
        return { x: matchPay(card).x, ticket: card.ticket, bookId: card.x, tags: ['scratch', 'type:match3'], rtp: MATCH_RTP };
      });
      return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, card: { type: 'match3' as const, bars: card.bars, vault: card.vault }, ticket: card.ticket, x: r.x, win: r.win, balance: r.balance };
    }
    if (type === 'sets') {
      let card!: Awaited<ReturnType<typeof setsCard>>;
      const r = await this.instantRound(token, 'scratch', req, async (ss, cs, nonce) => {
        card = await setsCard(ss, cs, nonce);
        return { x: setsPay(card).x, ticket: card.ticket, bookId: card.x, tags: ['scratch', 'type:sets'], rtp: SETS_RTP };
      });
      return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, card: { type: 'sets' as const, panels: card.panels, mult: card.mult }, ticket: card.ticket, x: r.x, win: r.win, balance: r.balance };
    }
    let card!: Awaited<ReturnType<typeof scratchCard>>;
    const r = await this.instantRound(token, 'scratch', req, async (ss, cs, nonce) => {
      card = await scratchCard(ss, cs, nonce);
      return { x: scratchPay(card).x, ticket: card.ticket, bookId: card.x, tags: ['scratch'], rtp: SCRATCH_RTP };
    });
    return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, card: { winning: card.winning, spots: card.spots }, ticket: card.ticket, x: r.x, win: r.win, balance: r.balance };
  }

  /** One Wheel spin: segment = ⌊first 32 bits × N / 2³²⌋. */
  async wheelBet(token: string, req: { bet: Micros; risk: WheelRisk; segments: number; freeRoundId?: string }) {
    if (!wheelValid(req.risk, req.segments)) throw new PlatformError('BAD_REQUEST', 'risk or segments not offered');
    const r = await this.instantRound(token, 'wheel', req, async (ss, cs, nonce, rtp) => {
      const n = await wheelInt(ss, cs, nonce);
      const seg = wheelSegment(n, req.segments);
      return { x: wheelTable(req.risk, req.segments, rtp)[seg]!, ticket: n, bookId: seg, tags: ['wheel', `risk:${req.risk}`, `segments:${req.segments}`], rtp: wheelRtp(req.risk, req.segments, rtp) };
    });
    return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, segment: r.bookId, x: r.x, win: r.win, balance: r.balance };
  }

  /**
   * One Dice roll: roll = ⌊first 32 bits × 10000 / 2³²⌋ ÷ 100. The player picks a range type (under, over,
   * between, outside, double) and its points; the multiplier is 99 ÷ the win chance. Plain over/under still works.
   */
  async diceBet(token: string, req: { bet: Micros; mode?: DiceMode; points?: number[]; target?: number; over?: boolean; freeRoundId?: string }) {
    const mode: DiceMode = req.mode ?? (req.over ? 'over' : 'under');
    const points = (req.points ?? [req.target]).map(Number);
    if (!diceValidRange(mode, points)) throw new PlatformError('BAD_REQUEST', 'range outside 0.01%–98% win chance');
    const chance = diceChanceOf(mode, points);
    const r = await this.instantRound(token, 'dice', req, async (ss, cs, nonce, rtp) => {
      const mult = diceMultiplier(chance, rtp);
      const n = await diceInt(ss, cs, nonce);
      const k = diceRollK(n);
      const tags = ['dice', `mode:${mode}`, `pts:${dicePointsTag(points)}`];
      return { x: diceWinsRange(k / 100, mode, points) ? mult : 0, ticket: n, bookId: k, tags, rtp: (chance / 100) * mult };
    });
    return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, roll: r.bookId / 100, x: r.x, win: r.win, balance: r.balance };
  }

  /**
   * One Coin Flip: up to 20 coins from the first 32 bits of the round's hash (coin i is heads when bit 31 − i is
   * set). The player picks a side, the coins and the least that must land on that side; a win pays RTP ÷ chance.
   */
  async coinflipBet(token: string, req: { bet: Micros; side: CoinSide; coins: number; atLeast: number; freeRoundId?: string }) {
    const side = req.side, n = Math.round(Number(req.coins)), k = Math.round(Number(req.atLeast));
    // the casino's RTP sets the smallest choice offered (a win always pays at least 1.0102×)
    const s0 = await this.session(token), g0 = await this.store.get('games', s0.gameId);
    const rtp0 = g0 ? this.origRtp(await this.operator(s0.operatorId), g0, s0.mode) : DEFAULT_ORIGINAL_RTP;
    if (!coinValid(side, n, k, rtp0)) throw new PlatformError('BAD_REQUEST', 'pick heads or tails, 1–20 coins and how many must land');
    const r = await this.instantRound(token, 'coinflip', req, async (ss, cs, nonce, rtp) => {
      const mult = coinMultiplier(n, k, rtp);
      const int = await coinflipInt(ss, cs, nonce);
      const hits = coinHits(int, n, side);
      const tags = ['coinflip', `side:${side === 'heads' ? 'h' : 't'}`, `n:${n}`, `k:${k}`];
      return { x: hits >= k ? mult : 0, ticket: int, bookId: hits, tags, rtp: (coinWaysOf(n, k) / 2 ** n) * mult };
    });
    return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, faces: coinFacesText(coinFaces(r.ticket, n)), hits: r.bookId, x: r.x, win: r.win, balance: r.balance };
  }

  /** Roulette: one spin settles every chip on the table; x is what they return ÷ what they cost */
  async rouletteBet(token: string, req: { bets: RouletteBet[]; freeRoundId?: string }) {
    const bets = (req.bets ?? []).map((b) => ({ key: String(b.key), amount: Math.round(Number(b.amount)) }));
    if (!rouletteValid(bets)) throw new PlatformError('BAD_REQUEST', 'those bets are not on the table');
    const total = rouletteTotal(bets);
    const r = await this.instantRound(token, 'roulette', { bet: total, freeRoundId: req.freeRoundId }, async (ss, cs, nonce) => {
      const n = await rouletteInt(ss, cs, nonce);
      const pocket = roulettePocket(n);
      return { x: rouletteReturn(bets, pocket) / total, ticket: n, bookId: pocket, tags: ['roulette', `bets:${rouletteBetsTag(bets)}`], rtp: ROULETTE_RTP };
    });
    return { roundId: r.roundId, nonce: r.nonce, serverSeedHash: r.serverSeedHash, pocket: r.bookId, x: r.x, win: r.win, balance: r.balance };
  }

  // ------------------------------------------------------------------ craps (originals)
  /** the table as it stands: the point and every bet still up */
  async crapsState(token: string) {
    const s = await this.session(token);
    const game = await this.store.get('games', s.gameId);
    if (!game || game.mechanic !== 'craps') throw new PlatformError('BAD_REQUEST', 'not a craps game');
    const balance = await this.crashBalance(s);
    return { point: s.craps?.point ?? 0, bets: s.craps?.bets ?? {}, balance };
  }

  /**
   * One roll. `table` is every bet the player wants up for this roll: anything new is debited, anything
   * taken down is returned, then the dice settle what they settle and the rest stays on the table.
   * The round's bet is what went on this roll; its win is what came back (winnings plus anything taken down).
   */
  async crapsRollDice(token: string, req: { table: CrapsTable }) {
    const s = await this.session(token);
    if (s.mode === 'replay') throw new PlatformError('BAD_REQUEST', 'replay session');
    const game = await this.store.get('games', s.gameId);
    if (!game || game.mechanic !== 'craps') throw new PlatformError('BAD_REQUEST', 'not a craps game');
    const op = await this.operator(s.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    const p = await this.player(s.playerId);
    if (p.blocked && s.mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    const cur = s.craps ?? { point: 0, bets: {} };
    const want: CrapsTable = {};
    for (const [k, v] of Object.entries(req.table ?? {})) if (Math.round(Number(v)) > 0) want[k] = Math.round(Number(v));
    const ch = crapsChange(cur, want);
    if ('error' in ch) throw new PlatformError('BAD_REQUEST', ch.error);
    if (!crapsTotal(want)) throw new PlatformError('BAD_REQUEST', 'put a bet on the table');
    const fx = (await this.settings()).fxToUsd[s.currency] ?? 1;
    if (ch.add * fx > op.limits.maxBet * 1.02 || crapsTotal(want) * fx < op.limits.minBet * 0.98) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');

    const seeds = await this.seeds(s);
    seeds.nonce += 1;
    await this.store.put('seeds', seeds);
    const dice = await crapsDice(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const before = { point: cur.point, bets: want };
    const res = crapsRoll(before, dice);
    const bet = ch.add, win = res.paid + ch.refund;
    const round: Round = {
      id: 'rnd_' + randomHex(12), operatorId: op.id, playerId: p.id, sessionId: s.id, gameId: game.id, mode: 'base', playMode: s.mode, tournamentId: s.tournamentId,
      currency: s.currency, bet, stake: bet, win: 0, payoutX: 0, bookId: res.sum, rtpVariant: s.rtpVariant, serverSeedHash: seeds.serverSeedHash,
      clientSeed: seeds.clientSeed, nonce: seeds.nonce, ticket: dice[0] * 10 + dice[1], status: 'open',
      tags: ['craps', `pt:${cur.point}`, `t:${crapsTableTag(want)}`, `rf:${ch.refund}`], createdAt: this.now(),
    };
    await this.store.put('rounds', round);
    let balance: Micros;
    if (s.mode === 'fun') {
      if (s.funBalance! < bet) {
        await this.store.put('rounds', { ...round, status: 'failed', error: 'INSUFFICIENT_FUNDS' });
        throw new PlatformError('INSUFFICIENT_FUNDS');
      }
      s.funBalance = s.funBalance! - bet + win;
      balance = s.funBalance;
    } else {
      balance = await this.crashBalance(s);
      if (bet > 0) {
        const debit: WalletCall = { txId: `${round.id}:bet`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: bet, type: 'bet' };
        try {
          balance = await this.betDebit(op, p, debit);
          await this.tx(debit, op, p, 'ok', balance);
        } catch (e) {
          const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
          await this.tx(debit, op, p, 'failed', undefined, code);
          await this.store.put('rounds', { ...round, status: 'failed', error: code });
          throw e;
        }
      }
      round.status = 'debited';
      await this.store.put('rounds', round);
      if (win > 0) {
        const credit: WalletCall = { txId: `${round.id}:win`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: win, type: 'win' };
        try {
          balance = await this.wallet(op).credit(op, p, credit);
          await this.tx(credit, op, p, 'ok', balance);
        } catch (e) {
          await this.tx(credit, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
          s.craps = { point: res.point, bets: res.bets };
          await this.store.put('sessions', s);
          await this.store.put('rounds', { ...round, win, payoutX: bet ? win / bet : 0, error: 'WIN_PENDING' });
          throw new PlatformError('WALLET_ERROR', 'win pending: it will be paid when the wallet answers');
        }
      }
    }
    s.craps = { point: res.point, bets: res.bets };
    await this.store.put('sessions', s);
    round.win = win;
    round.payoutX = bet ? win / bet : 0;
    round.status = 'closed';
    round.closedAt = this.now();
    await this.store.put('rounds', round);
    await this.rollup(round, CRAPS_RTP);
    for (const l of this.listeners) l({ type: 'round', round });
    return { roundId: round.id, nonce: round.nonce, serverSeedHash: round.serverSeedHash, dice, sum: res.sum, point: res.point, bets: res.bets, events: res.events, staked: bet, refund: ch.refund, win, balance };
  }

  // ------------------------------------------------------------------ chicken (originals)
  /**
   * A crossing: chickenStart (debit; car slots fixed from the seeds) → chickenStep… → chickenCashout,
   * or a car ends it. Reaching the far side pays the top multiplier automatically. The car slots
   * leave the server only when the crossing is over.
   */
  private chickenPublic(c: ChickenState, extra: object = {}) {
    const over = c.status !== 'open';
    return {
      roundId: c.roundId, nonce: c.nonce, serverSeedHash: c.serverSeedHash, clientSeed: c.clientSeed, difficulty: c.difficulty, bet: c.bet,
      lane: c.lane, lanes: chickenLanes(c.difficulty), status: c.status, x: c.x ?? chickenMultiplier(c.difficulty, c.lane, c.rtp), win: c.win, ladder: chickenLadder(c.difficulty, c.rtp), rtp: c.rtp ?? DEFAULT_ORIGINAL_RTP,
      cars: over ? carLanes(c.cars).filter((l) => l < chickenLanes(c.difficulty)) : undefined,
      capped: c.capped || undefined,
      ...extra,
    };
  }

  private async chickenSession(token: string) {
    const s = await this.session(token);
    if (s.mode === 'replay') throw new PlatformError('BAD_REQUEST', 'replay session');
    const game = await this.store.get('games', s.gameId);
    if (!game || game.mechanic !== 'chicken') throw new PlatformError('BAD_REQUEST', 'not a chicken game');
    return { s, game };
  }

  /** The crossing in progress, if any (to resume after a reload). */
  async chickenState(token: string) {
    const { s } = await this.chickenSession(token);
    return s.chicken ? this.chickenPublic(s.chicken, { balance: await this.crashBalance(s) }) : { status: 'none', balance: await this.crashBalance(s) };
  }

  async chickenStart(token: string, req: { bet: Micros; difficulty: ChickenDifficulty; freeRoundId?: string }) {
    const { s, game } = await this.chickenSession(token);
    if (!chickenValid(req.difficulty)) throw new PlatformError('BAD_REQUEST', 'difficulty not offered');
    if (s.chicken?.status === 'open') throw new PlatformError('BAD_REQUEST', 'a crossing is already in progress');
    const op = await this.operator(s.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    const p = await this.player(s.playerId);
    if (p.blocked && s.mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    if (req.freeRoundId && s.mode !== 'real') throw new PlatformError('BAD_REQUEST', 'free bets are for real-money play');
    const named = req.freeRoundId ? await this.store.get('freeRounds', req.freeRoundId) : undefined;
    const bet = named ? named.bet : Math.round(req.bet);
    const fx = (await this.settings()).fxToUsd[s.currency] ?? 1;
    if (!named && (!(bet > 0) || bet * fx < op.limits.minBet * 0.98 || bet * fx > op.limits.maxBet * 1.02)) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');

    const seeds = await this.seeds(s);
    seeds.nonce += 1;
    await this.store.put('seeds', seeds);
    const cars = await chickenCars(seeds.serverSeed, seeds.clientSeed, seeds.nonce, req.difficulty);
    const round: Round = {
      id: 'rnd_' + randomHex(12), operatorId: op.id, playerId: p.id, sessionId: s.id, gameId: game.id, mode: 'base', playMode: s.mode, tournamentId: s.tournamentId,
      currency: s.currency, bet, stake: bet, win: 0, payoutX: 0, bookId: 0, rtpVariant: s.rtpVariant, serverSeedHash: seeds.serverSeedHash,
      clientSeed: seeds.clientSeed, nonce: seeds.nonce, ticket: cars, status: 'open', tags: ['chicken', `difficulty:${req.difficulty}`, ...(this.origRtp(op, game, s.mode) < DEFAULT_ORIGINAL_RTP ? [rtpTag(this.origRtp(op, game, s.mode))] : [])], createdAt: this.now(),
    };
    await this.store.put('rounds', round);
    let balance: Micros;
    let fb: FreeRoundGrant | undefined;
    if (s.mode === 'fun') {
      if (s.funBalance! < bet) {
        await this.store.put('rounds', { ...round, status: 'failed', error: 'INSUFFICIENT_FUNDS' });
        throw new PlatformError('INSUFFICIENT_FUNDS');
      }
      s.funBalance = s.funBalance! - bet;
      balance = s.funBalance;
    } else {
      fb = await this.takeFreeBet(p, s, game.id, bet, req.freeRoundId);
      if (fb) {
        round.freeRound = { grantId: fb.id, campaignId: fb.campaignId };
        balance = await this.wallet(op).balance(op, p, s.currency);
      } else {
      const call: WalletCall = { txId: `${round.id}:bet`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: bet, type: 'bet' };
      try {
        balance = await this.betDebit(op, p, call);
        await this.tx(call, op, p, 'ok', balance);
      } catch (e) {
        const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
        await this.tx(call, op, p, 'failed', undefined, code);
        await this.store.put('rounds', { ...round, status: 'failed', error: code });
        throw e;
      }
      }
    }
    round.status = 'debited';
    await this.store.put('rounds', round);
    const rtp = this.origRtp(op, game, s.mode);
    s.chicken = { roundId: round.id, ...(fb ? { free: fb.id } : {}), nonce: seeds.nonce, serverSeedHash: seeds.serverSeedHash, clientSeed: seeds.clientSeed, difficulty: req.difficulty, bet, cars, lane: 0, status: 'open', ...(rtp < DEFAULT_ORIGINAL_RTP ? { rtp } : {}) };
    await this.store.put('sessions', s);
    return this.chickenPublic(s.chicken, { balance });
  }

  /** Cross the next lane. A car there ends the round; the last lane pays the top multiplier. */
  async chickenStep(token: string) {
    const { s } = await this.chickenSession(token);
    const c = s.chicken;
    if (!c || c.status !== 'open') throw new PlatformError('BAD_REQUEST', 'no crossing in progress');
    if (carIn(c.cars, c.lane)) {
      c.status = 'hit';
      c.x = 0;
      c.win = 0;
      const round = await this.round(c.roundId);
      round.bookId = c.lane;
      const closed = { ...round, status: 'closed' as const, closedAt: this.now() };
      await this.store.put('rounds', closed);
      await this.store.put('sessions', s);
      await this.rollup(closed, c.rtp ?? CHICKEN_RTP);
      for (const l of this.listeners) l({ type: 'round', round: closed });
      return this.chickenPublic(c, { balance: await this.crashBalance(s), hitLane: c.lane });
    }
    c.lane += 1;
    await this.store.put('sessions', s);
    if (c.lane >= chickenLanes(c.difficulty)) {
      const balance = await this.chickenPay(s, 'crossed');
      return this.chickenPublic(c, { balance });
    }
    // max win reached: the crossing pays out here (it could never pay more)
    const op = await this.operator(s.operatorId);
    const game = (await this.store.get('games', s.gameId))!;
    if (chickenMultiplier(c.difficulty, c.lane, c.rtp) >= (await this.winCap(op, game, c.bet, s.currency))) {
      const balance = await this.chickenPay(s, 'cashed');
      return this.chickenPublic(c, { balance });
    }
    return this.chickenPublic(c);
  }

  /** Take the multiplier for the lanes crossed so far. */
  async chickenCashout(token: string) {
    const { s } = await this.chickenSession(token);
    const c = s.chicken;
    if (!c || c.status !== 'open') throw new PlatformError('BAD_REQUEST', 'no crossing in progress');
    if (c.lane < 1) throw new PlatformError('BAD_REQUEST', 'cross at least one lane first');
    const balance = await this.chickenPay(s, 'cashed');
    return this.chickenPublic(c, { balance });
  }

  private async chickenPay(s: Session, status: 'cashed' | 'crossed') {
    const c = s.chicken!;
    const op = await this.operator(s.operatorId);
    const game = (await this.store.get('games', s.gameId))!;
    const cap = await this.winCap(op, game, c.bet, s.currency);
    const x = Math.min(chickenMultiplier(c.difficulty, c.lane, c.rtp), cap);
    if (chickenMultiplier(c.difficulty, c.lane, c.rtp) >= cap) c.capped = true;
    const win = Math.round(c.bet * x);
    c.status = status;
    c.x = x;
    c.win = win;
    const round = await this.round(c.roundId);
    round.win = win;
    round.payoutX = x;
    round.bookId = c.lane;
    if (c.free) await this.freeBetWon(c.free, win);
    let balance: Micros;
    if (s.mode === 'fun') {
      s.funBalance = s.funBalance! + win;
      balance = s.funBalance;
    } else {
      const p = await this.player(s.playerId);
      const call: WalletCall = { txId: `${round.id}:win`, roundId: round.id, gameId: s.gameId, sessionId: s.id, currency: s.currency, amount: win, type: 'win' };
      try {
        balance = await this.wallet(op).credit(op, p, call);
        await this.tx(call, op, p, 'ok', balance);
      } catch (e) {
        await this.tx(call, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
        round.error = 'WIN_PENDING';
        await this.store.put('rounds', round);
        await this.store.put('sessions', s);
        throw new PlatformError('WALLET_ERROR', 'win pending: it will be paid when the wallet answers');
      }
    }
    round.status = 'closed';
    round.closedAt = this.now();
    await this.store.put('rounds', round);
    await this.store.put('sessions', s);
    await this.rollup(round, c.rtp ?? CHICKEN_RTP);
    for (const l of this.listeners) l({ type: 'round', round });
    return balance;
  }

  // ------------------------------------------------------------------ blackjack (originals)
  /**
   * A hand: bjStart (debit the bet and any side bets; the shoe is fixed from the seeds and the first
   * four cards dealt) → bjAct… (hit / stand / double / split / insurance; doubles, the split and
   * insurance are debited as they are taken) → settled when the last hand is done. The shoe and the
   * dealer's hole card leave the server only when the hand is over.
   */
  private bjView(b: BlackjackState, extra: object = {}) {
    const g = b.game;
    const done = g.phase === 'done';
    return {
      roundId: b.roundId, nonce: b.nonce, serverSeedHash: b.serverSeedHash, clientSeed: b.clientSeed,
      ...bjPublic(g),
      // a free bet hand: hit or stand only (doubling, splitting and insurance would need money of the player's own)
      ...(b.free ? { free: true, actions: done ? [] : legalActions(g).filter((x) => actionCost(g, x) === 0) } : {}),
      status: done ? 'done' : 'open',
      log: done ? g.log : undefined,
      ...extra,
    };
  }

  private async bjSession(token: string) {
    const s = await this.session(token);
    if (s.mode === 'replay') throw new PlatformError('BAD_REQUEST', 'replay session');
    const game = await this.store.get('games', s.gameId);
    if (!game || game.mechanic !== 'blackjack') throw new PlatformError('BAD_REQUEST', 'not a blackjack game');
    return { s, game };
  }

  /** The hand in progress, if any (to resume after a reload). */
  async bjState(token: string) {
    const { s } = await this.bjSession(token);
    const balance = await this.crashBalance(s);
    return s.blackjack && s.blackjack.game.phase !== 'done' ? this.bjView(s.blackjack, { balance }) : { status: 'none', balance };
  }

  /** take more of the player's money for this hand (double, split, insurance) */
  private async bjDebit(s: Session, b: BlackjackState, amount: Micros, what: string): Promise<Micros> {
    if (s.mode === 'fun') {
      if (s.funBalance! < amount) throw new PlatformError('INSUFFICIENT_FUNDS');
      s.funBalance = s.funBalance! - amount;
      return s.funBalance;
    }
    const op = await this.operator(s.operatorId);
    const p = await this.player(s.playerId);
    b.debits += 1;
    const call: WalletCall = { txId: `${b.roundId}:${what}`, roundId: b.roundId, gameId: s.gameId, sessionId: s.id, currency: s.currency, amount, type: 'bet' };
    try {
      const balance = await this.betDebit(op, p, call);
      await this.tx(call, op, p, 'ok', balance);
      return balance;
    } catch (e) {
      await this.tx(call, op, p, 'failed', undefined, e instanceof PlatformError ? e.code : 'WALLET_ERROR');
      throw e;
    }
  }

  async bjStart(token: string, req: { bet: Micros; pp?: Micros; t21?: Micros; freeRoundId?: string }) {
    const { s, game } = await this.bjSession(token);
    if (s.blackjack && s.blackjack.game.phase !== 'done') throw new PlatformError('BAD_REQUEST', 'a hand is already in progress');
    const op = await this.operator(s.operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const cfg = this.gameCfg(op, game);
    if (game.status === 'disabled' || !cfg.enabled) throw new PlatformError('GAME_DISABLED');
    const p = await this.player(s.playerId);
    if (p.blocked && s.mode === 'real') throw new PlatformError('PLAYER_BLOCKED');
    // a free bet: the hand is played at the free bet's value, with no side bets (and no doubling or splitting, see bjAct)
    if (req.freeRoundId && s.mode !== 'real') throw new PlatformError('BAD_REQUEST', 'free bets are for real-money play');
    const named = req.freeRoundId ? await this.store.get('freeRounds', req.freeRoundId) : undefined;
    const bet = named ? named.bet : Math.round(req.bet);
    const pp = named ? 0 : Math.max(0, Math.round(req.pp ?? 0));
    const t21 = named ? 0 : Math.max(0, Math.round(req.t21 ?? 0));
    const fx = (await this.settings()).fxToUsd[s.currency] ?? 1;
    const inLimits = (v: number) => v * fx >= op.limits.minBet * 0.98 && v * fx <= op.limits.maxBet * 1.02;
    if (!(bet > 0) || (!named && !inLimits(bet))) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');
    if ((pp > 0 && (pp > bet || !inLimits(pp))) || (t21 > 0 && (t21 > bet || !inLimits(t21)))) throw new PlatformError('LIMIT_EXCEEDED', 'a side bet can be up to the main bet');
    // the most this hand could pay must fit under the operator's max win
    const cap = await this.winCap(op, game, bet, s.currency);
    if ((8 * bet + 26 * pp + 101 * t21) / bet > cap) throw new PlatformError('LIMIT_EXCEEDED', 'bet too large for the max win');

    const seeds = await this.seeds(s);
    seeds.nonce += 1;
    await this.store.put('seeds', seeds);
    const shoe = await bjShoe(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const stake = bet + pp + t21;
    const tags = ['blackjack', `pp:${pp}`, `t21:${t21}`];
    const round: Round = {
      id: 'rnd_' + randomHex(12), operatorId: op.id, playerId: p.id, sessionId: s.id, gameId: game.id, mode: 'base', playMode: s.mode, tournamentId: s.tournamentId,
      currency: s.currency, bet, stake, win: 0, payoutX: 0, bookId: 0, rtpVariant: s.rtpVariant, serverSeedHash: seeds.serverSeedHash,
      clientSeed: seeds.clientSeed, nonce: seeds.nonce, ticket: shoeTicket(shoe), status: 'open', tags, createdAt: this.now(),
    };
    await this.store.put('rounds', round);
    let balance: Micros;
    let free: string | undefined;
    if (s.mode === 'fun') {
      if (s.funBalance! < stake) {
        await this.store.put('rounds', { ...round, status: 'failed', error: 'INSUFFICIENT_FUNDS' });
        throw new PlatformError('INSUFFICIENT_FUNDS');
      }
      s.funBalance = s.funBalance! - stake;
      balance = s.funBalance;
    } else {
      const fb = await this.takeFreeBet(p, s, game.id, bet, req.freeRoundId);
      if (fb) {
        round.freeRound = { grantId: fb.id, campaignId: fb.campaignId };
        free = fb.id;
        balance = await this.wallet(op).balance(op, p, s.currency);
      } else {
      const call: WalletCall = { txId: `${round.id}:bet`, roundId: round.id, gameId: game.id, sessionId: s.id, currency: s.currency, amount: stake, type: 'bet' };
      try {
        balance = await this.betDebit(op, p, call);
        await this.tx(call, op, p, 'ok', balance);
      } catch (e) {
        const code = e instanceof PlatformError ? e.code : 'WALLET_ERROR';
        await this.tx(call, op, p, 'failed', undefined, code);
        await this.store.put('rounds', { ...round, status: 'failed', error: code });
        throw e;
      }
      }
    }
    round.status = 'debited';
    await this.store.put('rounds', round);
    const g = bjDeal(shoe, bet, pp, t21);
    s.blackjack = { roundId: round.id, nonce: seeds.nonce, serverSeedHash: seeds.serverSeedHash, clientSeed: seeds.clientSeed, shoe, pp, t21, game: g, debits: 0, ...(free ? { free } : {}) };
    await this.store.put('sessions', s);
    if (g.phase === 'done') balance = await this.bjSettle(s);
    // a free bet hand never buys insurance: it's declined for them, so the hand is only ever hit or stand
    if (free && g.phase === 'insurance') return this.bjAct(token, 'noInsurance');
    return this.bjView(s.blackjack, { balance });
  }

  async bjAct(token: string, action: BjAction) {
    const { s } = await this.bjSession(token);
    const b = s.blackjack;
    if (!b || b.game.phase === 'done') throw new PlatformError('BAD_REQUEST', 'no hand in progress');
    if (!legalActions(b.game).includes(action)) throw new PlatformError('BAD_REQUEST', `${action} is not allowed now`);
    const cost = actionCost(b.game, action);
    if (b.free && cost > 0) throw new PlatformError('BAD_REQUEST', 'A free bet hand is hit or stand');
    let balance: Micros | undefined;
    if (cost > 0) {
      const n = b.game.actions.filter((a) => a === action).length;
      balance = await this.bjDebit(s, b, cost, `${action}${n ? n + 1 : ''}`);
      const round = await this.round(b.roundId);
      round.stake += cost;
      await this.store.put('rounds', round);
    }
    bjAct(b.shoe, b.game, action);
    await this.store.put('sessions', s);
    if ((b.game.phase as string) === 'done') balance = await this.bjSettle(s);
    return this.bjView(b, { balance: balance ?? (await this.crashBalance(s)) });
  }

  /** expected return of what was staked on this hand, for the operator report */
  private bjExpected(b: BlackjackState) {
    const g = b.game;
    const ins = g.insurance?.bet ?? 0;
    const main = g.staked - b.pp - b.t21 - ins;
    // insurance on 8 decks returns 3 × P(ten in the hole) ≈ 3 × 128 / 415 (a touch less with tens in the player's hand)
    return main * BJ_RTP + b.pp * PP_RTP + b.t21 * T21_RTP + ins * 0.925;
  }

  private async bjSettle(s: Session): Promise<Micros> {
    const b = s.blackjack!;
    const g = b.game;
    const win = g.returned;
    const round = await this.round(b.roundId);
    round.stake = g.staked;
    round.win = win;
    round.payoutX = Math.round((win / g.bet) * 100) / 100;
    round.bookId = g.next;
    round.tags = ['blackjack', `pp:${b.pp}`, `t21:${b.t21}`, `a:${g.actions.map((a) => ACTION_CODE[a]).join('')}`,
      ...g.hands.map((h) => h.result!), ...(g.side.pp?.kind ? ['pp:' + g.side.pp.kind] : []), ...(g.side.t21?.kind ? ['t21:' + g.side.t21.kind] : [])];
    let balance: Micros;
    if (s.mode === 'fun') {
      s.funBalance = s.funBalance! + win;
      balance = s.funBalance;
    } else if (win > 0) {
      const op = await this.operator(s.operatorId);
      const p = await this.player(s.playerId);
      const call: WalletCall = { txId: `${round.id}:win`, roundId: round.id, gameId: s.gameId, sessionId: s.id, currency: s.currency, amount: win, type: 'win' };
      try {
        balance = await this.wallet(op).credit(op, p, call);
        await this.tx(call, op, p, 'ok', balance);
      } catch (e) {
        await this.tx(call, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
        round.error = 'WIN_PENDING';
        await this.store.put('rounds', round);
        await this.store.put('sessions', s);
        throw new PlatformError('WALLET_ERROR', 'win pending: it will be paid when the wallet answers');
      }
    } else {
      balance = await this.crashBalance(s);
    }
    if (b.free) await this.freeBetWon(b.free, win);
    round.status = 'closed';
    round.closedAt = this.now();
    await this.store.put('rounds', round);
    await this.store.put('sessions', s);
    await this.rollup(round, g.staked ? this.bjExpected(b) / g.staked : BJ_RTP);
    for (const l of this.listeners) l({ type: 'round', round });
    return balance;
  }

  /** A replay-only session for a round (support, disputes, streamers). */
  /**
   * Everything staff want beside a replay: the round, who played it (account, VIP, flags) and where from (IP,
   * location, device, system, browser). The game session records the request that opened the game; rounds from
   * before that, or from launches that didn't say, fall back to the player's latest sign-in.
   */
  async roundContext(roundId: string) {
    const r = await this.round(roundId);
    const [p, ses, game, prof] = await Promise.all([this.store.get('players', r.playerId), this.store.get('sessions', r.sessionId), this.store.get('games', r.gameId), this.store.get('profiles', r.playerId)]);
    const acc = p as (Player & { email?: string; name?: string; tags?: string[]; test?: boolean; sessions?: PlayerSessionInfo[] }) | undefined;
    const c = ses?.client;
    const signIn = !c ? [...(acc?.sessions ?? [])].sort((a, b) => b.lastAt - a.lastAt)[0] : undefined;
    const dev = c?.deviceId ?? signIn?.deviceId;
    const shared = dev ? ((await this.store.get('devices', dev))?.players ?? []).filter((x) => x !== r.playerId) : [];
    const parts = uaParts(c?.ua);
    return {
      round: r,
      game: game ? { id: game.id, name: game.name, studio: game.studio } : undefined,
      player: acc
        ? { id: acc.id, externalId: acc.externalId, name: acc.name ?? acc.externalId, email: acc.email, createdAt: acc.createdAt, lastSeenAt: acc.lastSeenAt, blocked: !!acc.blocked, test: !!acc.test, tags: acc.tags ?? [], vipLevel: prof?.vipLevel ?? 0, vipName: LEVELS[prof?.vipLevel ?? 0]?.name ?? 'Unranked', rounds: prof?.play.rounds ?? 0, stakeUsd: prof?.play.stakeUsd ?? 0, wonUsd: prof?.play.wonUsd ?? 0 }
        : undefined,
      where: c
        ? { from: 'session' as const, at: ses!.createdAt, ip: c.ip, country: c.country, city: c.city, region: c.region, tz: c.tz, lang: c.lang, screen: c.screen, ...parts, label: deviceLabel(c.ua), deviceId: c.deviceId, sharedWith: shared.length }
        : signIn
          ? { from: 'signin' as const, at: signIn.lastAt, ip: signIn.ip, country: signIn.country, label: signIn.device, deviceId: signIn.deviceId, sharedWith: shared.length }
          : undefined,
      mode: ses?.mode ?? r.playMode,
    };
  }

  /**
   * A recorded round that staff can watch in the back office. Slots replay in the game itself (it plays the
   * recorded book). Originals and scratch cards draw their outcome from the seeds, so the record is rebuilt from
   * them (the same sums Verify runs) and shown as it happened: the ball's path, the segment, the crash curve, the
   * lanes, the cards, the scratched card.
   */
  async roundRecord(roundId: string): Promise<{ kind: 'game'; launchUrl: string } | { kind: string; ok: boolean; [k: string]: unknown }> {
    const r = await this.round(roundId);
    const orig = ['plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'crash', 'chicken', 'blackjack', 'scratch'].find((t) => r.tags.includes(t));
    if (!orig) return { kind: 'game', ...(await this.replaySession(roundId)) };
    const v = (await this.verify(roundId)) as Record<string, unknown> & { ok: boolean; reason?: string };
    const tag = (k: string) => r.tags.find((t) => t.startsWith(k + ':'))?.slice(k.length + 1);
    const base = { kind: orig, ok: v.ok, reason: v.reason, x: r.payoutX, won: r.win > 0 };
    if (!v.ok && v.reason) return base;
    if (orig === 'plinko') {
      const rows = Number(tag('rows')), risk = tag('risk') as PlinkoRisk;
      const bits = Number(v.ticket);
      return { ...base, rows, risk, path: Array.from({ length: rows }, (_, i) => (bits >> i) & 1), bucket: v.bookId, table: plinkoValid(risk, rows) ? plinkoTable(risk, rows, rtpFromTags(r.tags)) : [] };
    }
    if (orig === 'wheel') {
      const segments = Number(tag('segments')), risk = tag('risk') as WheelRisk;
      return { ...base, segments, risk, segment: v.bookId, table: wheelValid(risk, segments) ? wheelTable(risk, segments, rtpFromTags(r.tags)) : [] };
    }
    if (orig === 'coinflip') return { ...base, ...coinTags(r.tags), faces: v.faces, hits: v.bookId, multiplier: v.coinX };
    if (orig === 'dice') return { ...base, roll: Number(v.bookId) / 100, mode: tag('mode'), points: dicePointsFromTag(tag('pts') ?? ''), multiplier: v.diceX };
    if (orig === 'roulette') return { ...base, pocket: Number(v.bookId), bets: rouletteBetsFromTag(tag('bets') ?? '') };
    if (orig === 'craps') return { ...base, dice: v.dice, point: Number(tag('pt') ?? 0), table: crapsTableFromTag(tag('t') ?? ''), settled: v.events };
    if (orig === 'crash') return { ...base, crashX: v.crashX, cashedAt: r.win > 0 ? r.payoutX : null };
    if (orig === 'chicken') {
      const d = tag('difficulty') as ChickenDifficulty;
      return { ...base, difficulty: d, lanes: chickenLanes(d), cars: v.cars, reached: r.bookId, ladder: chickenLadder(d, rtpFromTags(r.tags)) };
    }
    if (orig === 'blackjack') {
      const num = (k: string) => Number(tag(k) ?? 0);
      const acts = [...(tag('a') ?? '')].map((c) => CODE_ACTION[c]!).filter(Boolean);
      const g = bjReplay((v.blackjack as { shoe: number[] }).shoe, r.bet, num('pp'), num('t21'), acts);
      return { ...base, dealer: g.dealer, hands: g.hands.map((h) => ({ cards: h.cards, result: h.result, doubled: !!h.doubled, split: !!h.split })), actions: acts, side: { pp: g.side.pp?.kind ?? null, t21: g.side.t21?.kind ?? null }, insurance: !!g.insurance };
    }
    return { ...base, card: v.card };
  }

  /**
   * What bonuses cost the casino over a period, in USD: cash bonuses as they were claimed (rakeback, rewards,
   * level-ups, missions, race prizes, rain, referral commission) and free spins at what they paid out. Against
   * the period's GGR, so it reads as a share of what the casino won. Paid Booster Pack spins aren't a bonus (the
   * player bought them) and show apart; a tip from another player costs the casino nothing and is left out.
   */
  /** why NGR and GGR moved between this period and the one before (the Performance page's NGR and GGR deep dives):
   *  turnover, wins, what the games' maths expected and GGR for each period; bonus cost by type for each; every game
   *  in both; the players who received the most bonus next to the GGR they brought in; how much of GGR the top ten
   *  players made; GGR and bonus by day. Same periods and the same bonus rules as the dashboard (biReport) */
  async revenueWhy(days = 30) {
    days = [1, 7, 30, 90].includes(days) ? days : 30;
    const DAYMS = 86_400_000;
    const now = this.now();
    const dayStr = (t: number) => new Date(t).toISOString().slice(0, 10);
    const start = Date.parse(dayStr(now - (days - 1) * DAYMS) + 'T00:00:00Z');
    const prevStart = start - days * DAYMS;
    const fx = (await this.settings()).fxToUsd;
    const u = (m: number, c: string) => (m / MICRO) * (fx[c] ?? 1);
    const r2 = (v: number) => Math.round(v * 100) / 100;
    type Per = { stake: number; win: number; expected: number; rounds: number };
    const per = () => ({ stake: 0, win: 0, expected: 0, rounds: 0 });
    const cur: Per = per(), prev: Per = per();
    const games = new Map<string, { cur: Per; prev: Per; players: Set<string> }>();
    const stats = (await this.store.list('stats', { from: dayStr(prevStart), to: dayStr(now), desc: false, limit: 500_000 })) as DailyStat[];
    for (const st of stats) {
      if (st.operatorId !== 'house') continue;
      const isCur = Date.parse(st.day + 'T00:00:00Z') >= start;
      const P = isCur ? cur : prev;
      const stake = u(st.stake, st.currency), win = u(st.win, st.currency), exp = u(st.expected, st.currency);
      P.stake += stake;
      P.win += win;
      P.expected += exp;
      P.rounds += st.rounds;
      const g = games.get(st.gameId) ?? { cur: per(), prev: per(), players: new Set<string>() };
      const G = isCur ? g.cur : g.prev;
      G.stake += stake;
      G.win += win;
      G.expected += exp;
      G.rounds += st.rounds;
      if (isCur) st.players.forEach((x) => g.players.add(x));
      games.set(st.gameId, g);
    }
    const [bc, bp] = await Promise.all([this.bonusReport(start, now), this.bonusReport(prevStart, start - 1)]);
    // each player's GGR this period, for the top ten's share and to set each big bonus receiver against what they brought in
    const ggrBy = new Map<string, number>();
    const rounds = ((await this.store.list('rounds', { from: start, limit: 500_000 })) as Round[]).filter((r) => r.playMode === 'real' && r.status === 'closed' && !r.freeRound);
    for (const r of rounds) ggrBy.set(r.playerId, (ggrBy.get(r.playerId) ?? 0) + u(r.stake - r.win, r.currency));
    const ggrSorted = [...ggrBy.values()].sort((a, b) => b - a);
    const ggrPos = ggrSorted.filter((v) => v > 0).reduce((a, v) => a + v, 0);
    const top10 = ggrSorted.slice(0, 10).filter((v) => v > 0).reduce((a, v) => a + v, 0);
    const side = (P: Per, b: { totalUsd: number }) => ({ stake: r2(P.stake), win: r2(P.win), expected: r2(P.expected), ggr: r2(P.stake - P.win), expGgr: r2(P.stake - P.expected), rounds: P.rounds, bonus: r2(b.totalUsd), ngr: r2(P.stake - P.win - b.totalUsd) });
    // bonus by type, both periods; free spins (at what they paid out) as a type of their own
    const types = new Map<string, { type: string; cur: number; prev: number; claims: number; players: number }>();
    const T = (k: string) => types.get(k) ?? (types.set(k, { type: k, cur: 0, prev: 0, claims: 0, players: 0 }), types.get(k)!);
    for (const x of bc.byType) Object.assign(T(x.type), { cur: x.usd, claims: x.claims, players: x.players });
    for (const x of bp.byType) T(x.type).prev = x.usd;
    if (bc.spinsUsd || bp.spinsUsd) Object.assign(T('free-spins'), { cur: bc.spinsUsd, prev: bp.spinsUsd, claims: bc.spins?.played ?? 0, players: (bc.campaigns ?? []).reduce((a: number, c: { players: number }) => a + c.players, 0) });
    return {
      days, from: start, to: now, at: now,
      cur: side(cur, bc), prev: side(prev, bp),
      bonusTypes: [...types.values()].map((x) => ({ ...x, cur: r2(x.cur), prev: r2(x.prev) })).sort((a, b) => b.cur - a.cur || b.prev - a.prev),
      games: [...games.entries()].map(([gameId, g]) => ({ gameId, stake: r2(g.cur.stake), ggr: r2(g.cur.stake - g.cur.win), expGgr: r2(g.cur.stake - g.cur.expected), prevStake: r2(g.prev.stake), prevGgr: r2(g.prev.stake - g.prev.win), rounds: g.cur.rounds, players: g.players.size })).filter((g) => g.stake || g.prevStake).sort((a, b) => b.stake - a.stake),
      bonusPlayers: bc.top.map((x: { id: string; name: string; usd: number }) => ({ id: x.id, name: x.name, bonus: r2(x.usd), ggr: r2(ggrBy.get(x.id) ?? 0) })),
      players: ggrBy.size, top10Share: ggrPos > 0 ? top10 / ggrPos : null,
      daily: bc.days.map((d: { day: string; cash: number; spins: number; ggr: number }) => ({ day: d.day, ggr: r2(d.ggr), bonus: r2(d.cash + d.spins) })),
    };
  }
  async bonusReport(fromMs: number, toMs: number) {
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, cur: string) => (m / MICRO) * (fx[cur] ?? 1);
    const day = (t: number) => new Date(t).toISOString().slice(0, 10);
    const txs = ((await this.store.list('txs', { from: fromMs, limit: 200_000 })) as Tx[]).filter((t) => t.createdAt <= toMs && t.status === 'ok');
    const rounds = ((await this.store.list('rounds', { from: fromMs, limit: 500_000 })) as Round[]).filter((r) => r.createdAt <= toMs && r.playMode === 'real' && r.status === 'closed');
    const grants = ((await this.store.list('freeRounds', { from: fromMs, limit: 100_000 })) as FreeRoundGrant[]).filter((g) => g.createdAt <= toMs);
    const paidPack = (c: string) => /^pack/.test(c);
    const types: Record<string, { usd: number; claims: number; players: Set<string> }> = {};
    const days: Record<string, { cash: number; spins: number; ggr: number }> = {};
    const per: Record<string, number> = {};
    const d0 = (k: string) => (days[k] ??= { cash: 0, spins: 0, ggr: 0 });
    for (const t of txs) {
      if (txKind(t) !== 'bonus' || /^tip/.test(t.note ?? '')) continue;
      const k = (t.note ?? 'bonus').replace(/^reward:/, '').split(/[:\s]/)[0] || 'bonus';
      const v = usd(t.amount, t.currency);
      const row = (types[k] ??= { usd: 0, claims: 0, players: new Set() });
      row.usd += v;
      row.claims++;
      row.players.add(t.playerId);
      d0(day(t.createdAt)).cash += v;
      per[t.playerId] = (per[t.playerId] ?? 0) + v;
    }
    let ggr = 0, stake = 0, spinWins = 0, packWins = 0, spinsPlayed = 0;
    for (const r of rounds) {
      if (r.freeRound) {
        const w = usd(r.win, r.currency);
        if (paidPack(r.freeRound.campaignId)) packWins += w;
        else {
          spinWins += w;
          spinsPlayed++;
          d0(day(r.createdAt)).spins += w;
          per[r.playerId] = (per[r.playerId] ?? 0) + w;
        }
        continue;
      }
      const g = usd(r.stake - r.win, r.currency);
      ggr += g;
      stake += usd(r.stake, r.currency);
      d0(day(r.createdAt)).ggr += g;
    }
    const campaigns: Record<string, { grants: number; spins: number; used: number; valueUsd: number; wonUsd: number; players: Set<string> }> = {};
    for (const g of grants) {
      if (paidPack(g.campaignId)) continue;
      const c = (campaigns[g.campaignId] ??= { grants: 0, spins: 0, used: 0, valueUsd: 0, wonUsd: 0, players: new Set() });
      c.grants++;
      c.spins += g.total;
      c.used += g.used;
      c.valueUsd += usd(g.bet * g.total, g.currency);
      c.wonUsd += usd(g.won, g.currency);
      c.players.add(g.playerId);
    }
    const cash = Object.values(types).reduce((a, x) => a + x.usd, 0);
    // free spins cost what they paid out: the grants given in the period (their spins may land later), or the
    // spins played in it, whichever shows more
    const grantWon = Object.values(campaigns).reduce((a, c) => a + c.wonUsd, 0);
    spinWins = Math.max(spinWins, grantWon);
    spinsPlayed = Math.max(spinsPlayed, Object.values(campaigns).reduce((a, c) => a + c.used, 0));
    const players = await Promise.all(
      Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 10).map(async ([id, v]) => {
        const p = (await this.store.get('players', id)) as (Player & { name?: string; email?: string }) | undefined;
        return { id, name: p?.name ?? id.split(':').slice(1).join(':'), usd: v };
      }),
    );
    return {
      from: fromMs, to: toMs,
      totalUsd: cash + spinWins, cashUsd: cash, spinsUsd: spinWins, packSpinWinsUsd: packWins, ggrUsd: ggr, stakeUsd: stake,
      byType: Object.entries(types).map(([k, x]) => ({ type: k, usd: x.usd, claims: x.claims, players: x.players.size })).sort((a, b) => b.usd - a.usd),
      spins: { granted: Object.values(campaigns).reduce((a, c) => a + c.spins, 0), played: spinsPlayed, wonUsd: spinWins, valueUsd: Object.values(campaigns).reduce((a, c) => a + c.valueUsd, 0) },
      campaigns: Object.entries(campaigns).map(([id, c]) => ({ id, grants: c.grants, spins: c.spins, used: c.used, valueUsd: c.valueUsd, wonUsd: c.wonUsd, players: c.players.size })).sort((a, b) => b.wonUsd - a.wonUsd),
      days: Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).map(([d, x]) => ({ day: d, ...x })),
      top: players,
    };
  }

  async replaySession(roundId: string) {
    const r = await this.round(roundId);
    const game = (await this.store.get('games', r.gameId))!;
    const sep = game.url.includes('?') ? '&' : '?';
    return { launchUrl: `${this.launchBase}${game.url}${sep}replay=${r.id}` };
  }

  /**
   * Recompute a round's pick. Uses the revealed seed if the player rotated it,
   * otherwise (back office only) the active server seed, without revealing it.
   */
  async verify(roundId: string) {
    const r = await this.round(roundId);
    const cr = r.tags.find((t) => t.startsWith('cr:'));
    if (cr) {
      const no = Number(cr.slice(3));
      const g = (await this.store.get('settings', 'crash' as Settings['id'])) as unknown as CrashGlobal | undefined;
      // the seed is public once the round has crashed (still the current round, or in the past list)
      const p = g?.past.find((x) => x.no === no) ?? (g && g.no === no && this.now() >= g.crashAt ? { seed: g.seed } : undefined);
      if (!p) return { ok: false, reason: g?.no === no ? 'round still running' : 'round seed no longer held', revealed: false };
      if ((await sha256Hex(p.seed)) !== r.serverSeedHash) return { ok: false, reason: 'seed does not match its hash', revealed: true };
      const n = await crashSharedInt(p.seed, no);
      return { ok: n === r.ticket, ticket: n, bookId: 0, crashX: crashFromInt(n, rtpFromTags(r.tags)), revealed: true, serverSeed: p.seed };
    }
    const seeds = await this.store.get('seeds', `${r.playerId}|${r.gameId}`);
    if (!seeds) return { ok: false, reason: 'no seed record', revealed: false };
    const rev = seeds.revealed.find((x) => x.serverSeedHash === r.serverSeedHash);
    const serverSeed = rev?.serverSeed ?? (seeds.serverSeedHash === r.serverSeedHash ? seeds.serverSeed : undefined);
    if (!serverSeed) return { ok: false, reason: 'seed no longer held', revealed: false };
    if ((await sha256Hex(serverSeed)) !== r.serverSeedHash) return { ok: false, reason: 'seed does not match its hash', revealed: !!rev };
    if (r.tags.includes('blackjack')) {
      const num = (k: string) => Number(r.tags.find((t) => t.startsWith(k + ':') && /^\w+:\d+$/.test(t))?.split(':')[1] ?? 0);
      const acts = [...(r.tags.find((t) => t.startsWith('a:'))?.slice(2) ?? '')].map((c) => CODE_ACTION[c]!).filter(Boolean);
      const shoe = await bjShoe(serverSeed, r.clientSeed, r.nonce);
      const g = bjReplay(shoe, r.bet, num('pp'), num('t21'), acts);
      return { ok: shoeTicket(shoe) === r.ticket && g.returned === r.win, ticket: shoeTicket(shoe), bookId: g.next, blackjack: { shoe: shoe.slice(0, g.next), dealer: g.dealer, hands: g.hands.map((h) => h.cards), returned: g.returned, staked: g.staked }, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('chicken')) {
      const d = r.tags.find((t) => t.startsWith('difficulty:'))?.slice(11) as ChickenDifficulty;
      const cars = await chickenCars(serverSeed, r.clientSeed, r.nonce, d);
      return { ok: cars === r.ticket, ticket: cars, bookId: r.bookId, cars: carLanes(cars).filter((l) => l < chickenLanes(d)), revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('scratch') && r.tags.includes('type:match3')) {
      const card = await matchCard(serverSeed, r.clientSeed, r.nonce);
      return { ok: card.ticket === r.ticket && card.x === r.bookId, ticket: card.ticket, bookId: card.x, card: { type: 'match3', bars: card.bars, vault: card.vault }, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('scratch') && r.tags.includes('type:sets')) {
      const card = await setsCard(serverSeed, r.clientSeed, r.nonce);
      return { ok: card.ticket === r.ticket && card.x === r.bookId, ticket: card.ticket, bookId: card.x, card: { type: 'sets', panels: card.panels, mult: card.mult }, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('scratch')) {
      const card = await scratchCard(serverSeed, r.clientSeed, r.nonce);
      return { ok: card.ticket === r.ticket && card.x === r.bookId, ticket: card.ticket, bookId: card.x, card: { winning: card.winning, spots: card.spots }, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('craps')) {
      const tg = (k: string) => r.tags.find((t) => t.startsWith(k + ':'))?.slice(k.length + 1) ?? '';
      const dice = await crapsDice(serverSeed, r.clientSeed, r.nonce);
      const res = crapsRoll({ point: Number(tg('pt')), bets: crapsTableFromTag(tg('t')) }, dice);
      const win = res.paid + Number(tg('rf') || 0);
      return { ok: dice[0] * 10 + dice[1] === r.ticket && res.sum === r.bookId && win === r.win, ticket: r.ticket, bookId: res.sum, dice, events: res.events, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('roulette')) {
      const bets = rouletteBetsFromTag(r.tags.find((t) => t.startsWith('bets:'))?.slice(5) ?? '');
      const n = await rouletteInt(serverSeed, r.clientSeed, r.nonce);
      const pocket = roulettePocket(n);
      return { ok: n === r.ticket && pocket === r.bookId, ticket: n, bookId: pocket, pocket, rouletteX: bets.length ? rouletteReturn(bets, pocket) / rouletteTotal(bets) : 0, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('coinflip')) {
      const cf = coinTags(r.tags);
      const n = await coinflipInt(serverSeed, r.clientSeed, r.nonce);
      const faces = coinFaces(n, cf.coins);
      const hits = coinHits(n, cf.coins, cf.side);
      return { ok: n === r.ticket && hits === r.bookId, ticket: n, bookId: hits, faces: coinFacesText(faces), hits, coinX: coinMultiplier(cf.coins, cf.atLeast, rtpFromTags(r.tags)), won: hits >= cf.atLeast, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('dice')) {
      const mode = r.tags.find((t) => t.startsWith('mode:'))?.slice(5) as DiceMode;
      const pts = dicePointsFromTag(r.tags.find((t) => t.startsWith('pts:'))?.slice(4) ?? '');
      const n = await diceInt(serverSeed, r.clientSeed, r.nonce);
      const k = diceRollK(n);
      return { ok: n === r.ticket && k === r.bookId, ticket: n, bookId: k, roll: k / 100, diceX: diceMultiplier(diceChanceOf(mode, pts), rtpFromTags(r.tags)), won: diceWinsRange(k / 100, mode, pts), revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('wheel')) {
      const segments = Number(r.tags.find((t) => t.startsWith('segments:'))?.slice(9));
      const risk = r.tags.find((t) => t.startsWith('risk:'))?.slice(5) as WheelRisk;
      const n = await wheelInt(serverSeed, r.clientSeed, r.nonce);
      const seg = wheelSegment(n, segments);
      return { ok: n === r.ticket && seg === r.bookId, ticket: n, bookId: seg, wheelX: wheelValid(risk, segments) ? wheelTable(risk, segments, rtpFromTags(r.tags))[seg] : undefined, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('plinko')) {
      const rows = Number(r.tags.find((t) => t.startsWith('rows:'))?.slice(5));
      const risk = r.tags.find((t) => t.startsWith('risk:'))?.slice(5) as PlinkoRisk;
      const bits = await plinkoPath(serverSeed, r.clientSeed, r.nonce, rows);
      const bucket = pathBucket(bits, rows);
      return { ok: bits === r.ticket && bucket === r.bookId, ticket: bits, bookId: bucket, plinkoX: plinkoValid(risk, rows) ? plinkoTable(risk, rows, rtpFromTags(r.tags))[bucket] : undefined, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    if (r.tags.includes('crash')) {
      const n = await crashInt(serverSeed, r.clientSeed, r.nonce);
      return { ok: n === r.ticket, ticket: n, bookId: 0, crashX: crashFromInt(n, rtpFromTags(r.tags)), revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
    }
    const table = await this.books.table(r.gameId, r.mode, r.rtpVariant);
    if (!table) return { ok: false, reason: 'maths not loaded', revealed: !!rev };
    const ticket = await fairInt(table.total, serverSeed, r.clientSeed, r.nonce);
    const row = rowAt(table, ticket);
    return { ok: row.id === r.bookId && ticket === r.ticket, ticket, bookId: row.id, revealed: !!rev, serverSeed: rev ? serverSeed : undefined };
  }

  // ------------------------------------------------------------------ reporting

  private async rollup(r: Round, rtp: number) {
    if (r.playMode !== 'real') return;
    const day = dayOf(r.createdAt);
    const id = `${day}|${r.operatorId}|${r.gameId}|${r.currency}`;
    const st: DailyStat = (await this.store.get('stats', id)) ?? {
      id,
      day,
      operatorId: r.operatorId,
      gameId: r.gameId,
      currency: r.currency,
      rounds: 0,
      stake: 0,
      win: 0,
      expected: 0,
      features: 0,
      bonusBuys: 0,
      players: [],
      bigWins: 0,
    };
    const set = await this.settings();
    st.rounds++;
    st.stake += r.stake;
    st.win += r.win;
    st.expected += Math.round(r.stake * rtp);
    if (r.tags.some((t) => t !== 'win' && t !== 'base')) st.features++;
    if (r.mode !== 'base') st.bonusBuys++;
    if (r.payoutX >= set.bigWinX) st.bigWins++;
    if (!st.players.includes(r.playerId) && st.players.length < 5000) st.players.push(r.playerId);
    // hour by hour, for the live money view (a row started before hours were kept never gets them, so it can't half-count)
    if (st.rounds === 1) st.hours = { stake: Array(24).fill(0), win: Array(24).fill(0), rounds: Array(24).fill(0) };
    if (st.hours) {
      const h = new Date(r.createdAt).getUTCHours();
      st.hours.stake[h] = (st.hours.stake[h] ?? 0) + (r.freeRound ? 0 : r.stake);
      st.hours.win[h] = (st.hours.win[h] ?? 0) + r.win;
      st.hours.rounds[h] = (st.hours.rounds[h] ?? 0) + 1;
    }
    await this.store.put('stats', st);
    await this.visitAdd(r, set.fxToUsd[r.currency] ?? 1);
  }
  /** a settled real round adds to the player's visit on their profile (Live now reads it, never the rounds) */
  private async visitAdd(r: Round, fx: number) {
    await this.withLock('profile:' + r.playerId, async () => {
      const prof = await this.store.get('profiles', r.playerId);
      if (!prof?.live) return;
      // the visit the round belongs to: the current one, started (or restarted) by the heartbeat
      if (!prof.visit || prof.visit.since !== prof.live.since) prof.visit = { since: prof.live.since, rounds: 0, stakeUsd: 0, winUsd: 0 };
      if (r.createdAt < prof.visit.since - 60_000) return;
      const v = prof.visit;
      v.rounds++;
      v.stakeUsd = Math.round((v.stakeUsd + (r.freeRound ? 0 : (r.stake * fx) / MICRO)) * 100) / 100;
      v.winUsd = Math.round((v.winUsd + (r.win * fx) / MICRO) * 100) / 100;
      await this.store.put('profiles', prof);
    }).catch(() => undefined);
  }

  /** GGR / turnover / RTP for a day range, in USD-equivalent micros. */
  async summary(q: { from: string; to: string; operatorId?: string; gameId?: string; currency?: string }): Promise<Summary> {
    const set = await this.settings();
    const where: Partial<DailyStat> = {};
    if (q.operatorId) where.operatorId = q.operatorId;
    if (q.gameId) where.gameId = q.gameId;
    if (q.currency) where.currency = q.currency;
    const rows = await this.store.list('stats', { where, from: q.from, to: q.to, desc: false });
    const totals = emptyAgg();
    const days = new Map<string, Agg>();
    const games = new Map<string, Agg>();
    const ops = new Map<string, Agg>();
    const curs = new Map<string, Agg>();
    const allPlayers = new Set<string>();
    const sets = new Map<Agg, Set<string>>();
    const add = (m: Map<string, Agg>, k: string, st: DailyStat, fx: number) => {
      let a = m.get(k);
      if (!a) m.set(k, (a = emptyAgg()));
      addTo(a, st, fx);
      let ps = sets.get(a);
      if (!ps) sets.set(a, (ps = new Set()));
      st.players.forEach((p) => ps!.add(p));
    };
    for (const st of rows) {
      const fx = set.fxToUsd[st.currency] ?? 1;
      addTo(totals, st, fx);
      st.players.forEach((p) => allPlayers.add(p));
      add(days, st.day, st, fx);
      add(games, st.gameId, st, fx);
      add(ops, st.operatorId, st, fx);
      add(curs, st.currency, st, 1);
    }
    totals.players = allPlayers.size;
    for (const [a, ps] of sets) a.players = ps.size;
    // fill empty days so charts are continuous
    const byDay: (Agg & { day: string })[] = [];
    for (let t = Date.parse(q.from); t <= Date.parse(q.to); t += DAY) {
      const d = dayOf(t);
      byDay.push({ day: d, ...(days.get(d) ?? emptyAgg()) });
    }
    return {
      from: q.from,
      to: q.to,
      totals,
      byDay,
      byGame: [...games].map(([gameId, a]) => ({ gameId, ...a })).sort((x, y) => y.stake - x.stake),
      byOperator: [...ops].map(([operatorId, a]) => ({ operatorId, ...a })).sort((x, y) => y.stake - x.stake),
      byCurrency: [...curs].map(([currency, a]) => ({ currency, ...a })).sort((x, y) => y.rounds - x.rounds),
    };
  }

  /** Raw daily rows (for CSV exports and reconciliation). */
  /**
   * Retention, Mixpanel style: players grouped by the week they joined, and the share of each group who
   * played again in each week after (week 0 = the week they joined). Plus day 1 / 7 / 30 return rates.
   * "Played" = any bet on that day (from the daily stats); real accounts only on the real site.
   */
  async retention(q: { weeks?: number; operatorId?: string } = {}) {
    const weeks = Math.max(4, Math.min(16, q.weeks ?? 8));
    const now = this.now();
    const DAY = 86_400_000;
    const today = Math.floor(now / DAY);
    const since = today - weeks * 7 - 31;
    const where: Partial<DailyStat> = {};
    if (q.operatorId) where.operatorId = q.operatorId;
    const stats = (await this.store.list('stats', { where, from: dayOf(since * DAY), to: dayOf(now), desc: false, limit: 500_000 })) as DailyStat[];
    // player → the days they played
    const days = new Map<string, Set<number>>();
    for (const r of stats) {
      const d = Math.floor(Date.parse(r.day) / DAY);
      for (const id of r.players) {
        let set = days.get(id);
        if (!set) days.set(id, (set = new Set()));
        set.add(d);
      }
    }
    const pw: Partial<Player> = {};
    if (q.operatorId) pw.operatorId = q.operatorId;
    let players = (await this.store.list('players', { where: pw, desc: true, limit: 200_000 })) as Player[];
    if (players.some((p) => !!p.email)) players = players.filter((p) => !!p.email || p.test);
    // weeks start on Monday (UTC)
    const weekStart = (day: number) => day - ((new Date(day * DAY).getUTCDay() + 6) % 7);
    const firstWeek = weekStart(today) - (weeks - 1) * 7;
    const cohorts = Array.from({ length: weeks }, (_, i) => ({ start: dayOf((firstWeek + i * 7) * DAY), size: 0, back: Array<number>(weeks - i).fill(0) }));
    const ret = { d1: [0, 0], d7: [0, 0], d30: [0, 0] };
    for (const p of players) {
      const join = Math.floor(p.createdAt / DAY);
      const played = days.get(p.id);
      for (const [k, n] of [['d1', 1], ['d7', 7], ['d30', 30]] as const) {
        if (today - join <= n) continue; // too new to tell
        ret[k][1]!++;
        if (played?.has(join + n)) ret[k][0]!++;
      }
      const c = cohorts[Math.floor((weekStart(join) - firstWeek) / 7)];
      if (!c || join < firstWeek) continue;
      c.size++;
      if (!played) continue;
      for (let w = 0; w < c.back.length; w++) {
        for (let d = join + w * 7; d < join + w * 7 + 7; d++) {
          if (played.has(d)) {
            c.back[w]!++;
            break;
          }
        }
      }
    }
    const rate = ([a, b]: number[]) => (b ? a! / b : null);
    return { weeks, cohorts, d1: rate(ret.d1), d7: rate(ret.d7), d30: rate(ret.d30), base: { d1: ret.d1[1], d7: ret.d7[1], d30: ret.d30[1] } };
  }

  /** deposits, newest first, for Money → Deposits */
  async depositsList(q: { status?: string; from?: number; to?: number; playerId?: string; offset?: number; limit?: number }) {
    const where: Partial<Payment> = {};
    if (q.status) where.status = q.status as Payment['status'];
    if (q.playerId) where.playerId = q.playerId;
    const rows = ((await this.store.list('payments', { where, from: q.from, to: q.to, desc: true, limit: 50_000 })) as Payment[]).filter((x) => x.kind !== 'withdrawal');
    const off = q.offset ?? 0;
    const sumUsd = rows.filter((r) => r.status === 'completed').reduce((a, r) => a + r.amountUsd, 0);
    return { total: rows.length, completedUsd: Math.round(sumUsd * 100) / 100, pending: rows.filter((r) => r.status === 'pending').length, rows: rows.slice(off, off + (q.limit ?? 50)) };
  }

  // ------------------------------------------------------------------ withdrawals
  private async moneyRules() {
    const m = (await this.settings()).money ?? {};
    return { adjustApprovalUsd: m.adjustApprovalUsd ?? 500, twoApprovalUsd: m.twoApprovalUsd ?? 1_000, minWithdrawUsd: m.minWithdrawUsd ?? 10, cardFeePct: m.cardFeePct ?? 3, cryptoFeePct: m.cryptoFeePct ?? 0.5, bonusBudgetMonthUsd: m.bonusBudgetMonthUsd ?? 0 };
  }
  /** what staff should look at before paying: worked out when the player asks, kept on the withdrawal */
  private async withdrawalFlags(p: Player, amountUsd: number, address: string, twoApprovalUsd: number) {
    const flags: string[] = [];
    const pays = (await this.store.list('payments', { where: { playerId: p.id } as Partial<Payment>, desc: true, limit: 500 })) as Payment[];
    const outs = pays.filter((x) => x.kind === 'withdrawal' && x.status === 'completed');
    // deposits from the ledger: every way money came in (cashier, card, test) lands there
    const fx0 = (await this.settings()).fxToUsd;
    const deps = ((await this.store.list('txs', { where: { playerId: p.id, type: 'deposit' } as Partial<Tx>, desc: true, limit: 500 })) as Tx[])
      .filter((t) => t.status === 'ok')
      .map((t) => ({ amountUsd: (t.amount / MICRO) * (fx0[t.currency] ?? 1), at: t.createdAt }));
    if (!outs.length) flags.push('First withdrawal');
    if (amountUsd >= twoApprovalUsd) flags.push('Large amount');
    if (p.kyc === 'required') flags.push('ID not checked');
    if (outs.length && !outs.some((x) => x.address === address)) flags.push('New wallet address');
    if (p.tags?.includes('shared-device')) flags.push('Shares a device with another account');
    if (this.now() - p.createdAt < 86_400_000) flags.push('Account less than a day old');
    const depUsd = deps.reduce((a, x) => a + x.amountUsd, 0);
    if (depUsd > 0 && amountUsd > depUsd * 5) flags.push('More than 5× what they deposited');
    // money in and straight out: little played since the last deposit (a money-laundering sign)
    const lastDep = deps[0];
    if (lastDep) {
      const fx = (await this.settings()).fxToUsd;
      const rounds = (await this.store.list('rounds', { where: { playerId: p.id, playMode: 'real' } as Partial<Round>, from: lastDep.at, limit: 20_000 })) as Round[];
      const played = rounds.reduce((a, r) => a + (r.stake / MICRO) * (fx[r.currency] ?? 1), 0);
      if (played < lastDep.amountUsd) flags.push('Played less than their last deposit');
    }
    return flags;
  }
  /**
   * A player asks to withdraw: the money leaves their balance straight away (so it can't be played or asked for
   * twice) and waits for staff. Rejected or cancelled, it goes back.
   */
  async requestWithdrawal(operatorId: string, externalId: string, currency: string, input: { amountUsd: number; coin?: string; network?: string; address?: string; code?: string }) {
    if ((await this.cashRequestSettings()).withdrawalsOff) throw new PlatformError('FORBIDDEN', 'Withdrawals open when our cashier goes live. Your balance is safe in the meantime.');
    const rules = await this.moneyRules();
    const amountUsd = Math.floor(Number(input.amountUsd) * 100) / 100;
    if (!(amountUsd >= rules.minWithdrawUsd)) throw new PlatformError('BAD_REQUEST', `The smallest withdrawal is $${rules.minWithdrawUsd}`);
    const op = await this.operator(operatorId);
    if (op.walletMode !== 'internal') throw new PlatformError('BAD_REQUEST', 'withdrawals go through the operator’s cashier');
    const coin = String(input.coin || 'USDT');
    const net = network(coin, String(input.network || (coin === 'USDT' ? 'TRX' : coin)));
    if (!net) throw new PlatformError('BAD_REQUEST', 'Pick a network');
    const address = String(input.address ?? '').trim();
    if (!/^[A-Za-z0-9:_-]{20,110}$/.test(address)) throw new PlatformError('BAD_REQUEST', `That doesn’t look like a ${coin} address`);
    return this.withLock('wallet:' + `${operatorId}:${externalId}`, async () => {
      const p = await this.player(`${operatorId}:${externalId}`);
      if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
      if (p.email && !p.verified) throw new PlatformError('FORBIDDEN', 'Confirm your email before you withdraw');
      // two-step on: every withdrawal asks for a code
      await this.smsGate(p, input.code ? String(input.code) : undefined, 'confirm this withdrawal');
      if (p.tfaSecret && !(input.code && (await checkCode(p.tfaSecret, String(input.code), this.now())))) throw new PlatformError('TFA_REQUIRED', input.code ? 'That code didn’t match. Try the newest one.' : 'Enter the code from your authenticator app');
      const amount = await this.fromUsd(Math.round(amountUsd * MICRO), currency);
      const bal = await this.internal.balance(op, p, currency);
      if (amount > bal) throw new PlatformError('INSUFFICIENT_FUNDS', 'That’s more than your balance');
      const open = ((await this.store.list('payments', { where: { playerId: p.id, status: 'pending' } as Partial<Payment>, limit: 50 })) as Payment[]).filter((x) => x.kind === 'withdrawal');
      if (open.length >= 3) throw new PlatformError('BAD_REQUEST', 'You have 3 withdrawals waiting already: wait for those first');
      const now = this.now();
      const flags = await this.withdrawalFlags(p, amountUsd, address, rules.twoApprovalUsd);
      const w: Payment = {
        id: 'wd_' + this.eventId(now).slice(3), operatorId: op.id, playerId: p.id, kind: 'withdrawal', method: 'crypto', coin, network: net.id, address,
        amount, currency, amountUsd, status: 'pending', confirmations: 0, needed: 0, createdAt: now, updatedAt: now,
        approvals: [], needsTwo: amountUsd >= rules.twoApprovalUsd, flags,
      };
      const balanceAfter = await this.internal.adjust(op, p, currency, -amount);
      await this.recordTx({ id: randomId('tx_'), operatorId: op.id, playerId: p.id, type: 'withdraw', amount: -amount, currency, balanceAfter, status: 'ok', createdAt: now, note: `withdraw:${w.id}` });
      await this.store.put('payments', w);
      await this.audit(`player:${p.id}`, 'wallet.withdrawRequest', p.id, { id: w.id, amountUsd, coin, network: net.id, flags });
      await this.note(p.id, 'withdraw.requested', { amountUsd, coin, network: net.id, address: w.address });
      if (flags.includes('Played less than their last deposit')) await this.raiseAlert({ id: `aml:${w.id}`, rule: 'aml', level: 'warning', area: 'Players', title: `${p.name ?? p.externalId} is withdrawing with little play`, detail: `$${amountUsd.toLocaleString('en-US')} asked for after playing less than their last deposit: money in and straight out (anti-money-laundering).`, link: '#/withdrawals?status=pending', playerId: p.id }).catch(() => undefined);
      return { withdrawal: this.publicWithdrawal(w), balance: balanceAfter };
    });
  }
  private publicWithdrawal(w: Payment) {
    return { id: w.id, amountUsd: w.amountUsd, coin: w.coin, network: w.network, address: w.address, status: w.status, createdAt: w.createdAt, completedAt: w.completedAt, txHash: w.txHash, rejectReason: w.rejectReason };
  }
  /** money back to the balance for a withdrawal that won't be sent */
  private async refundWithdrawal(w: Payment, why: string) {
    const op = await this.operator(w.operatorId);
    const p = await this.player(w.playerId);
    const balanceAfter = await this.internal.adjust(op, p, w.currency, w.amount);
    await this.recordTx({ id: randomId('tx_'), operatorId: op.id, playerId: p.id, type: 'withdraw', amount: w.amount, currency: w.currency, balanceAfter, status: 'ok', createdAt: this.now(), note: `withdraw:${w.id} ${why}` });
    return balanceAfter;
  }
  /** the player takes back a withdrawal nobody has approved yet */
  async cancelWithdrawal(operatorId: string, externalId: string, id: string) {
    return this.withLock('wd:' + id, async () => {
      const w = await this.store.get('payments', id);
      if (!w || w.kind !== 'withdrawal' || w.playerId !== `${operatorId}:${externalId}`) throw new PlatformError('NOT_FOUND', 'withdrawal');
      if (w.status !== 'pending' || (w.approvals?.length ?? 0) > 0) throw new PlatformError('BAD_REQUEST', 'It’s already being sent');
      const balance = await this.refundWithdrawal(w, 'cancelled');
      Object.assign(w, { status: 'cancelled', updatedAt: this.now() });
      await this.store.put('payments', w);
      await this.audit(`player:${w.playerId}`, 'wallet.withdrawCancel', w.playerId, { id });
      return { withdrawal: this.publicWithdrawal(w), balance };
    });
  }
  /**
   * Staff approve a withdrawal. At or above the two-approval amount it needs two different people; the last approval
   * sends it. No payout provider is connected yet, so sending is recorded with a test transaction id.
   */
  async approveWithdrawal(id: string, actor: string) {
    return this.withLock('wd:' + id, async () => {
      const w = await this.store.get('payments', id);
      if (!w || w.kind !== 'withdrawal') throw new PlatformError('NOT_FOUND', 'withdrawal');
      if (w.status !== 'pending') throw new PlatformError('BAD_REQUEST', `Already ${w.status}`);
      const p = await this.player(w.playerId);
      if (p.kyc === 'required') throw new PlatformError('BAD_REQUEST', 'Check their ID first (Player 360 → Account status)');
      if (p.blocked) throw new PlatformError('BAD_REQUEST', 'Their account is blocked: reject it instead');
      const approvals = w.approvals ?? [];
      if (approvals.some((a) => a.by === actor)) throw new PlatformError('BAD_REQUEST', 'You’ve approved it already: a second person has to approve it too');
      approvals.push({ by: actor, at: this.now() });
      w.approvals = approvals;
      w.updatedAt = this.now();
      const done = !w.needsTwo || approvals.length >= 2;
      if (done) Object.assign(w, { status: 'completed', completedAt: this.now(), decidedBy: actor, txHash: randomHex(32) });
      await this.store.put('payments', w);
      await this.audit(actor, done ? 'wallet.withdrawSent' : 'wallet.withdrawApprove', w.playerId, { id, amountUsd: w.amountUsd, approvals: approvals.length });
      if (done) await this.note(w.playerId, 'withdraw.sent', { amountUsd: w.amountUsd, coin: w.coin, network: w.network });
      return w;
    });
  }
  async rejectWithdrawal(id: string, reason: string, actor: string) {
    const why = String(reason ?? '').trim().slice(0, 200);
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: the player sees it');
    return this.withLock('wd:' + id, async () => {
      const w = await this.store.get('payments', id);
      if (!w || w.kind !== 'withdrawal') throw new PlatformError('NOT_FOUND', 'withdrawal');
      if (w.status !== 'pending') throw new PlatformError('BAD_REQUEST', `Already ${w.status}`);
      await this.refundWithdrawal(w, 'rejected');
      Object.assign(w, { status: 'rejected', rejectReason: why, decidedBy: actor, updatedAt: this.now() });
      await this.store.put('payments', w);
      await this.audit(actor, 'wallet.withdrawReject', w.playerId, { id, amountUsd: w.amountUsd, reason: why });
      await this.note(w.playerId, 'withdraw.rejected', { amountUsd: w.amountUsd, reason: why });
      return w;
    });
  }
  /** Money → Withdrawals: the queue and what's been decided, with who the player is */
  async withdrawalsList(q: { status?: string; offset?: number; limit?: number } = {}) {
    const all = ((await this.store.list('payments', { desc: true, limit: 50_000 })) as Payment[]).filter((x) => x.kind === 'withdrawal');
    const rows = q.status ? all.filter((x) => (q.status === 'second' ? x.status === 'pending' && (x.approvals?.length ?? 0) > 0 : x.status === q.status)) : all;
    const off = q.offset ?? 0;
    const page = rows.slice(off, off + (q.limit ?? 50));
    const players = await Promise.all(page.map((w) => this.store.get('players', w.playerId)));
    const day = this.now() - 86_400_000;
    const pend = all.filter((x) => x.status === 'pending');
    const sum = (l: Payment[]) => Math.round(l.reduce((a, x) => a + x.amountUsd, 0) * 100) / 100;
    return {
      rules: await this.moneyRules(),
      summary: {
        pending: pend.length, pendingUsd: sum(pend), second: pend.filter((x) => (x.approvals?.length ?? 0) > 0).length, flagged: pend.filter((x) => x.flags?.length).length,
        sentToday: all.filter((x) => x.status === 'completed' && (x.completedAt ?? 0) > day).length, sentTodayUsd: sum(all.filter((x) => x.status === 'completed' && (x.completedAt ?? 0) > day)),
      },
      total: rows.length,
      rows: page.map((w, i) => ({ ...w, player: players[i] ? { id: players[i]!.id, externalId: players[i]!.externalId, name: players[i]!.name ?? players[i]!.externalId, email: players[i]!.email ?? null, kyc: players[i]!.kyc ?? null } : null })),
    };
  }
  async updateMoneyRules(patch: Partial<NonNullable<Settings['money']>>, actor: string) {
    const cur = await this.settings();
    const m = { ...(cur.money ?? {}) };
    const n = (k: keyof typeof m, lo: number, hi: number, what: string) => {
      if (patch[k] === undefined) return;
      const v = Number(patch[k]);
      if (!Number.isFinite(v) || v < lo || v > hi) throw new PlatformError('BAD_REQUEST', `${what}: ${lo} to ${hi}`);
      m[k] = v;
    };
    n('twoApprovalUsd', 0, 1_000_000, 'Two approvals from');
    n('adjustApprovalUsd', 0, 1_000_000, 'Balance changes need a second person from');
    n('minWithdrawUsd', 1, 1_000, 'Smallest withdrawal');
    n('cardFeePct', 0, 15, 'Card fee %');
    n('cryptoFeePct', 0, 10, 'Crypto fee %');
    n('bonusBudgetMonthUsd', 0, 10_000_000, 'Monthly bonus budget');
    await this.store.put('settings', { ...cur, money: m, id: 'global' });
    await this.audit(actor, 'money.rules', 'settings', m);
    return this.moneyRules();
  }

  /**
   * What the casino owes players right now: every real balance, withdrawals waiting to go out and prizes won but not
   * collected. This is what must be on hand if everyone cashed out today.
   */
  // ------------------------------------------------------------------ business view (BI)
  private biCache = new Map<number, { at: number; v: BiReport }>();
  /**
   * The business view for the last `days` days against the same stretch before it: money, play, players,
   * devices, countries, where players came from and VIP. Game figures come from the daily totals; player splits read
   * every player once, so the result is kept for five minutes.
   */
  async biReport(days = 30, live = false): Promise<BiReport> {
    const d = [1, 7, 30, 90].includes(days) ? days : 30;
    const hit = this.biCache.get(d);
    // Live (today, redrawn every 30 seconds) keeps figures for 25 seconds; the longer ranges for five minutes
    if (hit && this.now() - hit.at < (live && d === 1 ? 25_000 : 300_000)) return hit.v;
    const v = await this.biBuild(d);
    this.biCache.set(d, { at: this.now(), v });
    return v;
  }

  private async biBuild(days: number): Promise<BiReport> {
    const DAYMS = 86_400_000;
    const now = this.now();
    const dayStr = (t: number) => new Date(t).toISOString().slice(0, 10);
    const start = Date.parse(dayStr(now - (days - 1) * DAYMS) + 'T00:00:00Z');
    const prevStart = start - days * DAYMS;
    const fx = (await this.settings()).fxToUsd;
    const u = (m: number, c: string) => (m / MICRO) * (fx[c] ?? 1);
    const HOUSE_OP = 'house';
    type P = { stake: number; win: number; expected: number; rounds: number; bigWins: number; dau: Map<string, Set<string>>; all: Set<string> };
    const emptyP = (): P => ({ stake: 0, win: 0, expected: 0, rounds: 0, bigWins: 0, dau: new Map(), all: new Set() });
    const cur = emptyP();
    const prev = emptyP();
    const games = new Map<string, { stake: number; ggr: number; rounds: number; players: Set<string> }>();
    const partners = new Map<string, { stake: number; ggr: number }>();
    const stats = (await this.store.list('stats', { from: dayStr(prevStart), to: dayStr(now), desc: false, limit: 500_000 })) as DailyStat[];
    for (const st of stats) {
      const t = Date.parse(st.day + 'T00:00:00Z');
      const stake = u(st.stake, st.currency);
      const win = u(st.win, st.currency);
      if (st.operatorId !== HOUSE_OP) {
        if (t >= start) {
          const x = partners.get(st.operatorId) ?? { stake: 0, ggr: 0 };
          x.stake += stake;
          x.ggr += stake - win;
          partners.set(st.operatorId, x);
        }
        continue;
      }
      const P = t >= start ? cur : prev;
      P.stake += stake;
      P.win += win;
      P.expected += u(st.expected, st.currency);
      P.rounds += st.rounds;
      P.bigWins += st.bigWins;
      const set = P.dau.get(st.day) ?? new Set<string>();
      for (const id of st.players) (set.add(id), P.all.add(id));
      P.dau.set(st.day, set);
      if (P === cur) {
        const g = games.get(st.gameId) ?? { stake: 0, ggr: 0, rounds: 0, players: new Set<string>() };
        g.stake += stake;
        g.ggr += stake - win;
        g.rounds += st.rounds;
        st.players.forEach((x) => g.players.add(x));
        games.set(st.gameId, g);
      }
    }
    // money in and out
    const pays = ((await this.store.list('payments', { from: prevStart, limit: 500_000 })) as Payment[]).filter((x) => x.status === 'completed');
    type M = { dep: number; depN: number; wd: number; wdN: number; depositors: Set<string>; card: number; crypto: number };
    const m0 = (): M => ({ dep: 0, depN: 0, wd: 0, wdN: 0, depositors: new Set(), card: 0, crypto: 0 });
    const mc = m0();
    const mp = m0();
    const depDay = new Map<string, number>();
    const depByPlayer = new Map<string, number>();
    for (const x of pays) {
      const t = x.completedAt ?? x.createdAt;
      if (t < prevStart || t > now) continue;
      const M = t >= start ? mc : mp;
      if (x.kind === 'withdrawal') {
        M.wd += x.amountUsd;
        M.wdN++;
        continue;
      }
      M.dep += x.amountUsd;
      M.depN++;
      M.depositors.add(x.playerId);
      M[x.method === 'card' ? 'card' : 'crypto'] += x.amountUsd;
      if (M === mc) {
        depDay.set(dayStr(t), (depDay.get(dayStr(t)) ?? 0) + x.amountUsd);
        depByPlayer.set(x.playerId, (depByPlayer.get(x.playerId) ?? 0) + x.amountUsd);
      }
    }
    const [bc, bp, owe, ret] = await Promise.all([this.bonusReport(start, now), this.bonusReport(prevStart, start - 1), this.liability(), this.retention({ weeks: 8, operatorId: HOUSE_OP })]);
    const bonusDay = new Map(bc.days.map((x) => [x.day, x.cash + x.spins]));
    // every player of the casino once: device, country, where they came from, VIP, lifetime value
    const players = (await this.store.list('players', { where: { operatorId: HOUSE_OP } as Partial<Player>, limit: 2_000_000 })) as Player[];
    const profs = new Map(((await this.store.list('profiles', { where: { operatorId: HOUSE_OP } as Partial<PlayerProfile>, limit: 2_000_000 })) as PlayerProfile[]).map((x) => [x.playerId, x]));
    type Row = { key: string; players: number; newPlayers: number; depositors: number; depositsUsd: number; valueUsd: number };
    const split = () => new Map<string, Row>();
    const bump = (m: Map<string, Row>, key: string, f: { isNew: boolean; dep: number; value: number }) => {
      const r = m.get(key) ?? { key, players: 0, newPlayers: 0, depositors: 0, depositsUsd: 0, valueUsd: 0 };
      r.players++;
      if (f.isNew) r.newPlayers++;
      if (f.dep) (r.depositors++, (r.depositsUsd += f.dep));
      r.valueUsd += f.value;
      m.set(key, r);
    };
    const byKind = split(), byOs = split(), byBrowser = split(), byCountry = split(), bySource = split(), byVip = split();
    let signups = 0, signupsPrev = 0, ftds = 0, ftdsPrev = 0, cohortFtd = 0, ltvSum = 0, ltvN = 0, active = 0;
    const values: number[] = [];
    const kindOf = (label: string) => (/iPhone|Android/.test(label) ? 'Phone' : /iPad/.test(label) ? 'Tablet' : label ? 'Desktop' : '');
    for (const p of players) {
      const prof = profs.get(p.id);
      const reg = prof?.registeredAt ?? (p.email ? p.createdAt : undefined);
      if (reg && reg >= start) signups++;
      else if (reg && reg >= prevStart) signupsPrev++;
      const ftd = prof?.deposits.firstAt ?? p.firstDepositAt;
      if (ftd && ftd >= start) (ftds++, reg && reg >= start && cohortFtd++);
      else if (ftd && ftd >= prevStart) ftdsPrev++;
      const value = prof ? prof.play.stakeUsd - prof.play.wonUsd - prof.bonusUsd : 0;
      if (prof?.deposits.count) (ltvSum += value, ltvN++);
      if (value > 0) values.push(value);
      const isActive = cur.all.has(p.id) || (p.lastSeenAt ?? 0) >= start;
      if (!isActive) continue;
      active++;
      const f = { isNew: !!reg && reg >= start, dep: depByPlayer.get(p.id) ?? 0, value };
      const last = [...(p.sessions ?? [])].sort((a, b) => b.lastAt - a.lastAt)[0]?.device ?? '';
      const kind = kindOf(last) || (prof?.live?.device === 'phone' ? 'Phone' : prof?.live?.device === 'desktop' ? 'Desktop' : 'Not known yet');
      bump(byKind, kind, f);
      const [browser, os] = last ? last.split(' on ') : [];
      bump(byOs, os || 'Not known yet', f);
      bump(byBrowser, browser || 'Not known yet', f);
      bump(byCountry, (p.country ?? prof?.country ?? [...(p.sessions ?? [])].reverse().find((x) => x.country)?.country ?? '').toUpperCase() || '??', f);
      bump(bySource, p.affiliate ? 'Affiliates' : p.referredBy ? 'Refer-A-Friend' : 'Direct', f);
      bump(byVip, String(prof?.vipLevel ?? 0), f);
    }
    values.sort((a, b) => b - a);
    const totalValue = values.reduce((a, v) => a + v, 0);
    const topShare = (n: number) => (totalValue > 0 ? values.slice(0, n).reduce((a, v) => a + v, 0) / totalValue : 0);
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const rows = (m: Map<string, Row>) => [...m.values()].map((r) => ({ ...r, depositsUsd: r2(r.depositsUsd), valueUsd: r2(r.valueUsd) })).sort((a, b) => b.players - a.players);
    const avg = (P: P) => (P.dau.size ? [...P.dau.values()].reduce((a, x) => a + x.size, 0) / days : 0);
    const kpis = (P: P, M: M, bonus: number, sign: number, ftd: number) => {
      const ggr = P.stake - P.win;
      return {
        ggr: r2(ggr), ngr: r2(ggr - bonus), stake: r2(P.stake), bonus: r2(bonus), hold: P.stake ? ggr / P.stake : null, rtp: P.stake ? P.win / P.stake : null, theo: P.stake ? P.expected / P.stake : null,
        rounds: P.rounds, avgBet: P.rounds ? r2(P.stake / P.rounds) : 0, bigWins: P.bigWins, dau: Math.round(avg(P)), actives: P.all.size, stickiness: P.all.size ? avg(P) / P.all.size : null,
        arpu: P.all.size ? r2(ggr / P.all.size) : 0, arppu: M.depositors.size ? r2(ggr / M.depositors.size) : 0, bonusShare: ggr > 0 ? bonus / ggr : null,
        deposits: r2(M.dep), depositsN: M.depN, withdrawals: r2(M.wd), withdrawalsN: M.wdN, netDeposits: r2(M.dep - M.wd), depositors: M.depositors.size, avgDeposit: M.depN ? r2(M.dep / M.depN) : 0,
        cardShare: M.dep ? M.card / M.dep : null, signups: sign, ftds: ftd,
      };
    };
    const series: BiReport['series'] = [];
    for (let t = start; t <= now; t += DAYMS) {
      const k = dayStr(t);
      const g = stats.filter((x) => x.day === k && x.operatorId === HOUSE_OP);
      const stake = g.reduce((a, x) => a + u(x.stake, x.currency), 0);
      const win = g.reduce((a, x) => a + u(x.win, x.currency), 0);
      series.push({ day: k, ggr: r2(stake - win), ngr: r2(stake - win - (bonusDay.get(k) ?? 0)), stake: r2(stake), hold: stake ? (stake - win) / stake : null, dau: cur.dau.get(k)?.size ?? 0, deposits: r2(depDay.get(k) ?? 0) });
    }
    // landing to playing: every browser that landed in the period, signed in or not
    const visitors = ((await this.store.list('visitors', { from: start, limit: 2_000_000 })) as Visitor[]).filter((v) => v.firstAt >= start && v.firstAt <= now);
    const funnel = { landed: visitors.length, returning: 0, bounced: 0, demo: 0, registerOpen: 0, signedUp: 0, deposited: 0, playedReal: 0 };
    const vrow = () => new Map<string, VisitRow>();
    const vSource = vrow(), vCountry = vrow(), vDevice = vrow();
    const vbump = (m: Map<string, VisitRow>, key: string, signed: boolean, ftd: boolean) => {
      const r = m.get(key) ?? { key, visitors: 0, signups: 0, ftds: 0 };
      r.visitors++;
      if (signed) r.signups++;
      if (ftd) r.ftds++;
      m.set(key, r);
    };
    const landToSignup: number[] = [];
    for (const v of visitors) {
      const pr = v.playerId ? profs.get(v.playerId) : undefined;
      const signed = !!v.signupAt;
      const ftd = !!pr?.deposits.firstAt;
      if (v.visits > 1) funnel.returning++;
      // bounced: one visit, and they didn't play a demo, open sign-up or sign up
      else if (!v.demoAt && !v.registerOpenAt && !v.signupAt) funnel.bounced++;
      if (v.demoAt) funnel.demo++;
      if (v.registerOpenAt || signed) funnel.registerOpen++;
      if (signed) (funnel.signedUp++, landToSignup.push((v.signupAt! - v.firstAt) / 60_000));
      if (ftd) funnel.deposited++;
      if (pr?.play.firstAt || (pr && pr.play.stakeUsd > 0)) funnel.playedReal++;
      vbump(vSource, v.source.replace(/^affiliate:/, 'Affiliate: ').replace(/^campaign:/, 'Campaign: ').replace(/^direct$/, 'Direct').replace(/^refer-a-friend$/, 'Refer-A-Friend'), signed, ftd);
      vbump(vCountry, v.country ?? '??', signed, ftd);
      vbump(vDevice, v.device ? v.device[0]!.toUpperCase() + v.device.slice(1) : 'Not known yet', signed, ftd);
    }
    const signupToFtd: number[] = [], ftdToPlay: number[] = [], signupToPlay: number[] = [];
    for (const pr of profs.values()) {
      const reg = pr.registeredAt;
      if (!reg || reg < start) continue;
      const ftdAt = pr.deposits.firstAt, playAt = pr.play.firstAt;
      if (ftdAt && ftdAt >= reg) signupToFtd.push((ftdAt - reg) / 60_000);
      if (playAt && playAt >= reg) signupToPlay.push((playAt - reg) / 60_000);
      if (ftdAt && playAt && playAt >= ftdAt) ftdToPlay.push((playAt - ftdAt) / 60_000);
    }
    const median = (xs: number[]) => {
      if (!xs.length) return null;
      const a = [...xs].sort((x, y) => x - y);
      const m = a.length >> 1;
      return Math.round((a.length % 2 ? a[m]! : (a[m - 1]! + a[m]!) / 2) * 10) / 10;
    };
    const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, x) => a + x, 0) / xs.length) * 10) / 10 : null);
    const vrows = (m: Map<string, VisitRow>) => [...m.values()].sort((a, b) => b.visitors - a.visitors);
    const curK = kpis(cur, mc, bc.totalUsd, signups, ftds);
    return {
      days, from: start, to: now, at: now,
      cur: curK, prev: kpis(prev, mp, bp.totalUsd, signupsPrev, ftdsPrev),
      conversion: signups ? cohortFtd / signups : null,
      ltv: ltvN ? r2(ltvSum / ltvN) : 0, depositorsEver: ltvN, players: players.length, active,
      retention: { d1: ret.d1, d7: ret.d7, d30: ret.d30 },
      concentration: { top10: topShare(10), top1pct: topShare(Math.max(1, Math.ceil(values.length / 100))), payers: values.length },
      owe: { totalUsd: owe.totalUsd, balancesUsd: owe.balancesUsd, pendingWithdrawalsUsd: owe.pendingWithdrawalsUsd },
      series,
      games: [...games.entries()].map(([id, g]) => ({ gameId: id, stake: r2(g.stake), ggr: r2(g.ggr), rounds: g.rounds, players: g.players.size, hold: g.stake ? g.ggr / g.stake : null, share: curK.ggr > 0 ? g.ggr / curK.ggr : null })).sort((a, b) => b.ggr - a.ggr),
      partners: [...partners.entries()].map(([id, x]) => ({ operatorId: id, stake: r2(x.stake), ggr: r2(x.ggr) })).sort((a, b) => b.stake - a.stake),
      splits: { kind: rows(byKind), os: rows(byOs), browser: rows(byBrowser), country: rows(byCountry), source: rows(bySource), vip: rows(byVip).sort((a, b) => Number(a.key) - Number(b.key)) },
      funnel,
      visits: { source: vrows(vSource), country: vrows(vCountry), device: vrows(vDevice) },
      timing: { landToSignup: median(landToSignup), signupToFtd: median(signupToFtd), ftdToPlay: median(ftdToPlay), signupToPlay: median(signupToPlay), avg: { landToSignup: mean(landToSignup), signupToFtd: mean(signupToFtd), ftdToPlay: mean(ftdToPlay), signupToPlay: mean(signupToPlay) }, n: { landToSignup: landToSignup.length, signupToFtd: signupToFtd.length, ftdToPlay: ftdToPlay.length, signupToPlay: signupToPlay.length } },
    };
  }

  async liability() {
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, cur: string) => (m / MICRO) * (fx[cur] ?? 1);
    const [accounts, players, pays, opens, ops] = await Promise.all([
      this.store.list('accounts', { limit: 500_000 }) as Promise<Account[]>,
      this.store.list('players', { limit: 500_000 }) as Promise<Player[]>,
      this.store.list('payments', { where: { status: 'pending' } as Partial<Payment>, limit: 50_000 }) as Promise<Payment[]>,
      this.store.list('packOpens', { limit: 200_000 }) as Promise<PackOpen[]>,
      this.store.list('operators', {}) as Promise<Operator[]>,
    ]);
    const internal = new Set(ops.filter((o) => o.walletMode === 'internal').map((o) => o.id));
    const pl = new Map(players.map((p) => [p.id, p]));
    let balances = 0;
    let holders = 0;
    const top: { id: string; name: string; usd: number }[] = [];
    const per = new Map<string, number>();
    for (const a of accounts) {
      const p = pl.get(a.playerId);
      if (!p || p.test || !internal.has(a.operatorId) || a.balance <= 0 || /^guest-/.test(p.externalId)) continue;
      const v = usd(a.balance, a.currency);
      balances += v;
      per.set(a.playerId, (per.get(a.playerId) ?? 0) + v);
    }
    for (const [id, v] of per) {
      holders++;
      top.push({ id, name: pl.get(id)?.name ?? pl.get(id)?.externalId ?? id, usd: Math.round(v * 100) / 100 });
    }
    top.sort((a, b) => b.usd - a.usd);
    const outs = pays.filter((x) => x.kind === 'withdrawal');
    const pendingOut = outs.reduce((a, x) => a + x.amountUsd, 0);
    const unclaimed = opens.filter((o) => o.status === 'unclaimed' && !pl.get(o.playerId)?.test).reduce((a, o) => a + usd(o.worth ?? 0, o.currency), 0);
    const r2 = (v: number) => Math.round(v * 100) / 100;
    return { at: this.now(), balancesUsd: r2(balances), holders, pendingWithdrawalsUsd: r2(pendingOut), pendingWithdrawals: outs.length, unclaimedPrizesUsd: r2(unclaimed), totalUsd: r2(balances + pendingOut + unclaimed), top: top.slice(0, 10) };
  }

  /**
   * Profit and loss, day by day: what players bet and won (GGR), minus bonuses (NGR), minus payment fees, gives the
   * casino's profit. Our own games cost nothing to run per bet. Deposits and withdrawals show the cash moving.
   */
  async profitLoss(fromMs: number, toMs: number): Promise<{ rules: Awaited<ReturnType<Platform['moneyRules']>>; rows: Record<string, number | string>[]; total: Record<string, number>; games: { gameId: string; stake: number; ggr: number; rounds: number }[]; budget: { monthUsd: number; spentUsd: number } }> {
    const rules = await this.moneyRules();
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, cur: string) => (m / MICRO) * (fx[cur] ?? 1);
    const day = (t: number) => new Date(t).toISOString().slice(0, 10);
    const [rounds, txs, pays] = await Promise.all([
      this.store.list('rounds', { from: fromMs, limit: 2_000_000 }) as Promise<Round[]>,
      this.store.list('txs', { from: fromMs, limit: 500_000 }) as Promise<Tx[]>,
      this.store.list('payments', { from: fromMs, limit: 200_000 }) as Promise<Payment[]>,
    ]);
    type D = { day: string; stake: number; win: number; ggr: number; bonus: number; ngr: number; fees: number; profit: number; deposits: number; withdrawals: number };
    const days = new Map<string, D>();
    for (let t = fromMs; t <= toMs; t += 86_400_000) days.set(day(t), { day: day(t), stake: 0, win: 0, ggr: 0, bonus: 0, ngr: 0, fees: 0, profit: 0, deposits: 0, withdrawals: 0 });
    const at = (t: number) => days.get(day(t));
    const byGame = new Map<string, { gameId: string; stake: number; ggr: number; rounds: number }>();
    for (const r of rounds) {
      if (r.createdAt > toMs || r.playMode !== 'real' || r.status !== 'closed') continue;
      const d = at(r.createdAt);
      if (!d) continue;
      const w = usd(r.win, r.currency);
      if (r.freeRound) {
        d.bonus += w; // free spin wins are paid by the casino
        continue;
      }
      const st = usd(r.stake, r.currency);
      d.stake += st;
      d.win += w;
      const g = byGame.get(r.gameId) ?? { gameId: r.gameId, stake: 0, ggr: 0, rounds: 0 };
      g.stake += st;
      g.ggr += st - w;
      g.rounds++;
      byGame.set(r.gameId, g);
    }
    for (const t of txs) if (t.createdAt <= toMs && t.status === 'ok' && txKind(t) === 'bonus') at(t.createdAt) && (at(t.createdAt)!.bonus += usd(t.amount, t.currency));
    for (const p of pays) {
      if (p.createdAt > toMs) continue;
      const d = at(p.completedAt ?? p.createdAt);
      if (!d || p.status !== 'completed') continue;
      d.fees += (p.amountUsd * (p.method === 'card' ? rules.cardFeePct : rules.cryptoFeePct)) / 100;
      if (p.kind === 'withdrawal') d.withdrawals += p.amountUsd;
    }
    for (const t of txs) if (t.type === 'deposit' && t.status === 'ok' && t.createdAt <= toMs) at(t.createdAt) && (at(t.createdAt)!.deposits += usd(t.amount, t.currency));
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const rows = [...days.values()].map((d) => {
      d.ggr = d.stake - d.win;
      d.ngr = d.ggr - d.bonus;
      d.profit = d.ngr - d.fees;
      return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])) as D;
    });
    const tot = rows.reduce((a, d) => ({ stake: a.stake + d.stake, win: a.win + d.win, ggr: a.ggr + d.ggr, bonus: a.bonus + d.bonus, ngr: a.ngr + d.ngr, fees: a.fees + d.fees, profit: a.profit + d.profit, deposits: a.deposits + d.deposits, withdrawals: a.withdrawals + d.withdrawals }), { stake: 0, win: 0, ggr: 0, bonus: 0, ngr: 0, fees: 0, profit: 0, deposits: 0, withdrawals: 0 });
    // the bonus budget for this calendar month so far
    const mStart = new Date(new Date(this.now()).toISOString().slice(0, 7) + '-01T00:00:00Z').getTime();
    const monthBonus: number = mStart >= fromMs ? rows.filter((d) => Date.parse(d.day) >= mStart).reduce((a, d) => a + d.bonus, 0) : (await this.profitLoss(mStart, this.now())).total.bonus!;
    return {
      rules,
      rows,
      total: Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, r2(v)])) as typeof tot,
      games: [...byGame.values()].map((g) => ({ ...g, stake: r2(g.stake), ggr: r2(g.ggr) })).sort((a, b) => b.ggr - a.ggr),
      budget: { monthUsd: rules.bonusBudgetMonthUsd, spentUsd: r2(monthBonus) },
    };
  }

  async dailyRows(q: { from: string; to: string; operatorId?: string; gameId?: string }) {
    const where: Partial<DailyStat> = {};
    if (q.operatorId) where.operatorId = q.operatorId;
    if (q.gameId) where.gameId = q.gameId;
    return this.store.list('stats', { where, from: q.from, to: q.to, desc: false });
  }

  // ------------------------------------------------------------------ admin users

  async createAdmin(input: { email: string; name: string; role: Role; password: string }, actor: string) {
    const email = input.email.trim().toLowerCase();
    const exists = await this.store.list('admins', { where: { email } as Partial<AdminUser> });
    if (exists.length) throw new PlatformError('BAD_REQUEST', 'email already used');
    // staff made in the back office get the same password rules as players (the host's first owner is set by its settings)
    if (actor !== 'system' && actor !== 'setup') await this.newPasswordOk(String(input.password ?? ''), email);
    const { hash, salt, iter } = await hashPassword(input.password);
    const u: AdminUser = { id: randomId('adm_'), email, name: input.name, role: input.role, passwordHash: hash, salt, pwIter: iter, createdAt: this.now() };
    await this.store.put('admins', u);
    await this.audit(actor, 'admin.create', email, { role: input.role });
    return safeUser(u);
  }

  async updateAdmin(id: string, patch: { role?: Role; disabled?: boolean; name?: string }, actor: string) {
    const u = await this.store.get('admins', id);
    if (!u) throw new PlatformError('NOT_FOUND', 'admin');
    Object.assign(u, patch);
    await this.store.put('admins', u);
    await this.audit(actor, 'admin.update', u.email, patch);
    return safeUser(u);
  }

  /**
   * Remove a team member for good: their account, sign-ins and passkeys go; the audit log keeps what they did.
   * Never the owner, and never yourself (change your own sign-in instead).
   */
  async removeAdmin(id: string, actor: { id: string; email: string }) {
    const u = await this.store.get('admins', id);
    if (!u) throw new PlatformError('NOT_FOUND', 'team member');
    if (u.id === actor.id) throw new PlatformError('BAD_REQUEST', "You can't remove yourself");
    if (u.role === 'owner') throw new PlatformError('BAD_REQUEST', "The owner can't be removed");
    for (const x of (await this.store.list('adminSessions', {})) as AdminSession[]) if (x.userId === u.id) await this.store.del('adminSessions', x.id);
    for (const c of await this.credsOf('admin', u.id)) await this.store.del('creds', c.id);
    await this.store.del('admins', u.id);
    await this.audit(actor.email, 'admin.remove', u.email, { name: u.name, role: u.role });
    return { ok: true };
  }

  /**
   * Staff change their own sign-in email or password. Their current password (and 2FA code, when it's on) proves
   * it's them; a new password follows the same rules as everyone's; every other session of theirs is signed out.
   */
  async updateMyLogin(adminId: string, token: string | undefined, a: { current?: string; email?: string; password?: string; code?: string }) {
    const u = await this.store.get('admins', adminId);
    if (!u) throw new PlatformError('NOT_FOUND', 'account');
    await this.signIn(u, String(a.current ?? ''), a.code ? String(a.code) : undefined, (x) => this.store.put('admins', x as AdminUser));
    const email = String(a.email ?? '').trim().toLowerCase();
    const changes: string[] = [];
    if (email && email !== u.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new PlatformError('BAD_REQUEST', 'That email doesn’t look right');
      if ((await this.store.list('admins', { where: { email } as Partial<AdminUser> })).length) throw new PlatformError('BAD_REQUEST', 'Another staff account uses that email');
      u.email = email;
      changes.push('email');
    }
    if (a.password) {
      await this.newPasswordOk(String(a.password), u.email);
      const h = await hashPassword(String(a.password));
      Object.assign(u, { passwordHash: h.hash, salt: h.salt, pwIter: h.iter });
      changes.push('password');
    }
    if (!changes.length) throw new PlatformError('BAD_REQUEST', 'Nothing to change');
    await this.store.put('admins', u);
    for (const s of (await this.store.list('adminSessions', {})) as AdminSession[]) if (s.userId === u.id && s.id !== token) await this.store.del('adminSessions', s.id);
    await this.audit(u.email, 'admin.updateLogin', u.email, { changed: changes });
    return safeUser(u);
  }

  async admins() {
    return (await this.store.list('admins', { desc: false })).map(safeUser);
  }

  // ------------------------------------------------------------------ sign-in protection
  /**
   * Attacks on sign-in: wrong passwords from one address across many accounts (credential stuffing) block
   * that address for an hour. Counted in memory per server; the totals by hour feed Security in the back office.
   */
  private authFails = new Map<string, { at: number; who: string }[]>();
  private blockedIps = new Map<string, { until: number; fails: number; accounts: number }>();
  private failHours = new Map<number, number>();
  private botCheck = false;
  setBotCheck(on: boolean) {
    this.botCheck = on;
  }
  private ipGate(meta: ReqMeta) {
    const ip = meta.ip ?? '';
    const b = ip ? this.blockedIps.get(ip) : undefined;
    if (b && b.until > this.now()) throw new PlatformError('RATE_LIMITED', 'too many failed sign-ins from your network: try again later');
    if (b) this.blockedIps.delete(ip);
  }
  private async noteAuthFail(meta: ReqMeta, who: string) {
    const now = this.now();
    const hour = Math.floor(now / 3_600_000) * 3_600_000;
    this.failHours.set(hour, (this.failHours.get(hour) ?? 0) + 1);
    for (const k of this.failHours.keys()) if (k < hour - 7 * 86_400_000) this.failHours.delete(k);
    const ip = meta.ip ?? '';
    if (!ip) return;
    const list = (this.authFails.get(ip) ?? []).filter((x) => x.at > now - 600_000);
    list.push({ at: now, who: who.toLowerCase() });
    this.authFails.set(ip, list);
    const accounts = new Set(list.map((x) => x.who)).size;
    // 20 wrong tries in 10 minutes, or 6 different accounts tried: an attack, not a forgetful player
    if (list.length >= 20 || accounts >= 6) {
      this.blockedIps.set(ip, { until: now + 3_600_000, fails: list.length, accounts });
      this.authFails.delete(ip);
      await this.audit('system', 'security.ipBlocked', maskIp(ip), { fails: list.length, accounts });
      await this.raiseAlert({ id: `ipblock:${maskIp(ip)}:${Math.floor(now / 3_600_000)}`, rule: 'ipblock', level: 'warning', area: 'Security', title: `A network was blocked for attacking sign-in`, detail: `${maskIp(ip)}: ${list.length} wrong passwords across ${accounts} accounts in 10 minutes. Blocked for an hour.`, link: '#/security' }).catch(() => undefined);
    }
  }
  /** staff may only sign in from the listed addresses (exact, or a prefix ending in . or *) */
  private async staffIpOk(meta: ReqMeta) {
    const allow = (await this.settings()).security?.staffIps ?? [];
    if (!allow.length) return true;
    const ip = (meta.ip ?? '').replace(/^::ffff:/, '');
    return allow.some((a) => (a.endsWith('*') || a.endsWith('.') ? ip.startsWith(a.replace(/\*$/, '')) : ip === a));
  }

  async login(email: string, password: string, code?: string, meta: ReqMeta = {}) {
    this.ipGate(meta);
    if (!(await this.staffIpOk(meta))) {
      await this.audit('system', 'security.staffIpRefused', email.trim().toLowerCase(), { ip: maskIp(meta.ip) });
      await this.raiseAlert({ id: `staffip:${email.trim().toLowerCase()}:${Math.floor(this.now() / 3_600_000)}`, rule: 'staffip', level: 'critical', area: 'Security', title: `Back-office sign-in refused for ${email.trim().toLowerCase()}`, detail: `Someone tried from a network that isn’t allowed (${maskIp(meta.ip)}).`, link: '#/security' }).catch(() => undefined);
      throw new PlatformError('FORBIDDEN', 'the back office can’t be reached from this network');
    }
    const [u] = await this.store.list('admins', { where: { email: email.trim().toLowerCase() } as Partial<AdminUser> });
    if (!u || u.disabled) {
      await verifyPassword(String(password ?? ''), { passwordHash: 'x', salt: '00', pwIter: PW_ITER }).catch(() => undefined);
      await this.noteAuthFail(meta, email);
      throw new PlatformError('UNAUTHORIZED', 'wrong email or password');
    }
    try {
      await this.signIn(u, password, code, (x) => this.store.put('admins', x as AdminUser));
    } catch (e) {
      if (e instanceof PlatformError && e.code === 'UNAUTHORIZED') await this.noteAuthFail(meta, email);
      throw e;
    }
    // staff must have a second factor: without one, the session can only set one up
    const limited = !!this.opts.requireStaffMfa && !u.tfaSecret && (await this.credsOf('admin', u.id)).length === 0;
    return this.startAdminSession(u, meta, limited, 'password');
  }

  /** the staff member behind a back-office key. A key left idle for an hour ends; `limited` keys can only set up a second factor */
  async adminFromToken(token: string | undefined, allowLimited = false) {
    if (!token) throw new PlatformError('UNAUTHORIZED');
    const s = await this.store.get('adminSessions', token);
    const now = this.now();
    const idleMs = ((await this.settings()).security?.idleMin ?? 60) * 60_000;
    if (!s || s.expiresAt < now || (s.lastAt && now - s.lastAt > idleMs)) {
      if (s) await this.store.del('adminSessions', token);
      throw new PlatformError('UNAUTHORIZED', 'your session ended: sign in again');
    }
    const u = await this.store.get('admins', s.userId);
    if (!u || u.disabled) throw new PlatformError('UNAUTHORIZED');
    if (s.limited && !allowLimited) throw new PlatformError('FORBIDDEN', 'set up 2-step sign-in or a passkey to use the back office');
    if (!s.lastAt || now - s.lastAt > 60_000) await this.store.put('adminSessions', { ...s, lastAt: now });
    return { ...safeUser(u), limited: !!s.limited };
  }

  async logout(token: string) {
    await this.store.del('adminSessions', token);
  }

  // ------------------------------------------------------------------ alerts
  async alertRules(): Promise<AlertRules> {
    return { bigWinUsd: 2_500, gameLossUsd: 2_000, ggrDropPct: 40, rtpDriftPts: 5, bigDepositUsd: 5_000, playerLossUsd: 2_000, depositsPerHour: 4, withdrawalWaitH: 24, failedSignins: 50, ...((await this.settings()).alertRules ?? {}) };
  }
  async updateAlertRules(patch: Partial<AlertRules>, actor: string) {
    const cur = await this.settings();
    const next = { ...(await this.alertRules()) };
    for (const [k, v] of Object.entries(patch ?? {})) {
      if (!(k in next)) continue;
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 100_000_000) throw new PlatformError('BAD_REQUEST', `${k}: a number`);
      (next as Record<string, number>)[k] = n;
    }
    await this.store.put('settings', { ...cur, alertRules: next, id: 'global' });
    await this.audit(actor, 'alerts.rules', 'settings', next);
    return next;
  }
  // Alerts are stored, not re-worked out on every look. Two ways in:
  //  - as things happen (a round settles, a deposit lands, a withdrawal is asked for, a sign-in attack, a staff
  //    sign-in): the rule is checked against that one player's running totals, so it costs nothing extra at any scale;
  //  - a sweep every couple of minutes for conditions on the whole site (stuck wins, slow withdrawals, a game paying
  //    more than its maths, GGR down, the bonus budget, server errors). It reads the daily totals and indexed
  //    queues, never every round. Sweep alerts close by themselves once the condition clears.
  // The list is read a page at a time and counted with indexed counts, so a million alerts don't slow the page.
  private notifier: ((a: AlertDoc, channels: AlertChannel[]) => void) | null = null;
  /** the server sends new alerts on to Slack, Mattermost and email (the browser demo can't reach those) */
  setNotifier(fn: (a: AlertDoc, channels: AlertChannel[]) => void) {
    this.notifier = fn;
  }
  async raiseAlert(a: Omit<AlertDoc, 'status' | 'count' | 'firstAt' | 'at'> & { at?: number }) {
    const now = a.at ?? this.now();
    return this.withLock('alert:' + a.id, async () => {
      const cur = await this.store.get('alerts', a.id);
      if (cur && cur.status === 'done') return cur;
      const fresh = !cur || cur.status === 'resolved';
      const doc: AlertDoc = { ...(cur ?? {}), ...a, at: now, firstAt: fresh ? now : cur!.firstAt, status: 'open', count: fresh ? 1 : cur!.count + 1 };
      await this.store.put('alerts', doc);
      // only new alerts go out to channels, so a busy player doesn't flood Slack
      if (fresh) void this.sendAlert(doc).catch(() => undefined);
      return doc;
    });
  }
  private async sendAlert(a: AlertDoc) {
    const chans = ((await this.settings()).alertChannels ?? []).filter((c) => c.on && c.levels.includes(a.level) && (!c.areas?.length || c.areas.includes(a.area)));
    // Slack and Mattermost through the server's webhook sender; email through the same mailer as player emails
    // (SMTP or Resend, whichever the server has), so alert emails work however email is set up
    const hooks = chans.filter((c) => c.kind !== 'email');
    if (hooks.length && this.notifier) this.notifier(a, hooks);
    await this.emailAlert(a, chans.filter((c) => c.kind === 'email').flatMap((c) => c.target.split(/[,;\s]+/)));
  }
  /** every new alert also emails the owner (and any email channel picked it): at most 20 an hour, then one summary
   *  of the rest that hour, so a burst of big wins can't flood the inbox. The "emails aren't sending" alert isn't
   *  emailed (it can't arrive) */
  private alertMails = { hour: '', sent: 0, held: 0, summed: false };
  private async emailAlert(a: AlertDoc, extra: string[]) {
    if (!this.mailer || a.rule === 'mail.failed') return;
    const owners = ((await this.store.list('admins', { desc: false })) as AdminUser[]).filter((u) => u.role === 'owner' && u.email && !u.disabled).map((u) => u.email);
    const to = [...new Set([...owners, ...extra].map((x) => x.trim().toLowerCase()).filter((x) => x.includes('@')))];
    if (!to.length) return;
    const hour = new Date(this.now()).toISOString().slice(0, 13);
    const m = this.alertMails;
    if (m.hour !== hour) Object.assign(m, { hour, sent: 0, held: 0, summed: false });
    const site = (this.opts.publicUrl ?? '').replace(/\/$/, '');
    const link = site && a.link ? `${site}/admin/${a.link}` : site ? `${site}/admin/` : '';
    const mark = a.level === 'critical' ? '🔴 Act now' : a.level === 'warning' ? '🟠 Check soon' : '⚪ For your information';
    if (m.sent >= 20) {
      m.held++;
      // one note that more are waiting, the first time the cap is hit this hour
      if (m.summed) return;
      m.summed = true;
      for (const t of to) await this.sendMail(t, 'More alerts in the back office', `More than 20 alerts came in this hour, so the rest won't be emailed one by one.\n\nSee them all in the back office: ${site ? `${site}/admin/#/alerts` : 'Alerts'}`, { tag: 'alert' }).catch(() => false);
      return;
    }
    m.sent++;
    const text = `${mark} · ${a.area}\n\n${a.title}\n\n${a.detail}${link ? `\n\nOpen in the back office: ${link}` : ''}`;
    for (const t of to) await this.sendMail(t, `${a.level === 'critical' ? '🔴' : a.level === 'warning' ? '🟠' : '⚪'} ${a.title}`, text, { tag: 'alert' }).catch(() => false);
  }
  /** a player's running totals for today move on; the player rules are checked on just this player */
  private async playerRules(prof: PlayerProfile, e: PlayerEvent) {
    const R = await this.alertRules();
    const day = new Date(e.at).toISOString().slice(0, 10);
    const t = prof.today && prof.today.day === day ? prof.today : { day, netUsd: 0, depUsd: 0, depAt: [], nearLimit: 0 };
    prof.today = t;
    const d = e.data as Record<string, number | string | boolean | undefined>;
    const name = async () => {
      const p = await this.store.get('players', e.playerId);
      return p?.test ? null : p?.name ?? p?.externalId ?? e.playerId.split(':')[1] ?? e.playerId;
    };
    const link = `#/players/${encodeURIComponent(e.playerId)}`;
    const $ = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
    if (e.type === 'round.settled') {
      const stake = Number(d.stakeUsd ?? 0), win = Number(d.winUsd ?? 0);
      if (!d.free) t.netUsd += stake - win;
      if (win >= R.bigWinUsd) {
        const n = await name();
        if (n) await this.raiseAlert({ id: `bigwin:${d.roundId}`, rule: 'bigwin', level: 'info', area: 'Players', title: `Big win: ${$(win)} on ${d.gameId} by ${n}`, detail: `${Math.round(Number(d.payoutX ?? 0) * 100) / 100}× their bet. Worth a look if it’s unusual for them.`, link: `#/rounds/${encodeURIComponent(String(d.roundId))}`, playerId: e.playerId, at: e.at });
      }
      if (t.netUsd >= R.playerLossUsd && !t.lossAlerted) {
        t.lossAlerted = true;
        const n = await name();
        if (n) await this.raiseAlert({ id: `rgloss:${e.playerId}:${day}`, rule: 'rgloss', level: 'warning', area: 'Players', title: `${n} has lost ${$(t.netUsd)} today`, detail: 'A big loss for one day. Consider a check-in or offering limits (responsible gambling).', link, playerId: e.playerId, at: e.at });
      }
    } else if (e.type === 'deposit.made') {
      const v = Number(d.amountUsd ?? 0);
      t.depUsd += v;
      t.depAt = [...t.depAt.filter((x) => e.at - x < 3_600_000), e.at].slice(-20);
      if ([1_000, 2_000, 5_000, 10_000].some((cap) => v >= cap * 0.9 && v < cap)) t.nearLimit++;
      const n = v >= R.bigDepositUsd || t.depAt.length >= R.depositsPerHour || t.nearLimit >= 3 ? await name() : null;
      if (n && v >= R.bigDepositUsd) await this.raiseAlert({ id: `bigdep:${e.id}`, rule: 'bigdep', level: 'warning', area: 'Players', title: `Large deposit: ${$(v)} from ${n}`, detail: 'Check where the money comes from if it’s unusual for them (anti-money-laundering).', link, playerId: e.playerId, at: e.at });
      if (n && t.depAt.length >= R.depositsPerHour) await this.raiseAlert({ id: `rgdep:${e.playerId}:${day}`, rule: 'rgdep', level: 'warning', area: 'Players', title: `${n}: ${t.depAt.length} deposits in an hour`, detail: 'Quick repeat deposits can be a sign of chasing losses. Consider a check-in message or a limit (responsible gambling).', link, playerId: e.playerId, at: e.at });
      if (n && t.nearLimit >= 3) await this.raiseAlert({ id: `struct:${e.playerId}:${day}`, rule: 'struct', level: 'warning', area: 'Players', title: `${n}: ${t.nearLimit} deposits just under a round limit today`, detail: 'Splitting money into amounts just below a limit can be a way to avoid checks (anti-money-laundering).', link, playerId: e.playerId, at: e.at });
    }
  }
  /** the site-wide checks, at most every 2 minutes (the server runs it as a job; the back office nudges it too) */
  private lastSweep = 0;
  async alertSweep(force = false) {
    const now = this.now();
    if (!force && now - this.lastSweep < 120_000) return { skipped: true };
    this.lastSweep = now;
    await this.vipReview().catch(() => undefined);
    await this.campaignsSweep().catch(() => undefined);
    const R = await this.alertRules();
    const set = await this.settings();
    const fx = set.fxToUsd;
    const usd = (m: number, cur: string) => (m / MICRO) * (fx[cur] ?? 1);
    const $ = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
    const live = new Set<string>();
    const up = async (a: Parameters<Platform['raiseAlert']>[0]) => {
      live.add(a.id);
      await this.raiseAlert({ ...a, auto: true });
    };
    const today = new Date(now).toISOString().slice(0, 10);
    // stuck wins and slow withdrawals: indexed queues (status), never the whole table
    const stuck = ((await this.store.list('rounds', { where: { status: 'debited' } as Partial<Round>, limit: 1_000 })) as Round[]).filter((r) => r.error === 'WIN_PENDING');
    if (stuck.length) await up({ id: 'stuck', rule: 'stuck', level: 'critical', area: 'Money', title: `${stuck.length} win${stuck.length > 1 ? 's' : ''} not paid yet`, detail: 'The wallet didn’t confirm the payment. It retries every 15 seconds; if it stays, retry or check the rounds.', link: '#/rounds?status=debited' });
    const waiting = ((await this.store.list('payments', { where: { status: 'pending' } as Partial<Payment>, limit: 5_000 })) as Payment[]).filter((p) => p.kind === 'withdrawal');
    const old = waiting.filter((p) => now - p.createdAt > R.withdrawalWaitH * 3_600_000);
    if (old.length) await up({ id: 'wdold', rule: 'wdold', level: 'warning', area: 'Money', title: `${old.length} withdrawal${old.length > 1 ? 's' : ''} waiting over ${R.withdrawalWaitH} hours`, detail: `${$(old.reduce((a, p) => a + p.amountUsd, 0))} in total. Players notice slow withdrawals first.`, link: '#/withdrawals?status=pending' });
    if (waiting.length) await up({ id: 'wd', rule: 'wd', level: 'info', area: 'Money', title: `${waiting.length} withdrawal${waiting.length > 1 ? 's' : ''} to review`, detail: `${$(waiting.reduce((a, p) => a + p.amountUsd, 0))} in total.`, link: '#/withdrawals?status=pending' });
    for (const ap of set.approvals ?? []) await up({ id: `apr:${ap.id}`, rule: 'approval', level: 'warning', area: 'Money', title: `Balance change waiting for a second person: ${$(ap.usd)}`, detail: `“${ap.reason}”, asked by ${ap.by}. Someone else must approve it.`, link: '#/alerts', playerId: ap.playerId, at: ap.at });
    // the games and revenue: from the daily totals (one row per game per day), however many rounds there were
    const stats = (await this.store.list('stats', { from: new Date(now - 8 * 86_400_000).toISOString().slice(0, 10), desc: false, limit: 20_000 })) as DailyStat[];
    const day = (d: DailyStat) => d.day;
    const byGameToday = new Map<string, number>();
    const drift = new Map<string, { stake: number; win: number; expected: number; rounds: number }>();
    let ggrToday = 0, ggrWeekAgo = 0;
    const weekAgo = new Date(now - 7 * 86_400_000).toISOString().slice(0, 10);
    for (const d of stats) {
      const g = usd(d.stake - d.win, d.currency);
      if (day(d) === today) {
        byGameToday.set(d.gameId, (byGameToday.get(d.gameId) ?? 0) + g);
        ggrToday += g;
      }
      if (day(d) === weekAgo) ggrWeekAgo += g;
      if (day(d) >= weekAgo) {
        const k = drift.get(d.gameId) ?? { stake: 0, win: 0, expected: 0, rounds: 0 };
        k.stake += usd(d.stake, d.currency);
        k.win += usd(d.win, d.currency);
        k.expected += usd(d.expected, d.currency);
        k.rounds += d.rounds;
        drift.set(d.gameId, k);
      }
    }
    for (const [g, ggr] of byGameToday) if (ggr <= -R.gameLossUsd) await up({ id: `gameloss:${g}:${today}`, rule: 'gameloss', level: 'warning', area: 'Games', title: `${g}: the casino is down ${$(-ggr)} today`, detail: 'Usually luck on a few big wins; check the big wins and that the game’s maths look right.', link: '#/gameperf' });
    // a game paying back more than its maths: judged against what luck can explain for that game's spread (its PAR
    // sheet's standard deviation) and that many rounds, not a flat line (a swingy slot is +20 points on a few hundred
    // rounds by luck alone; a dice game 1 point over on 100,000 rounds is a real problem)
    for (const [g, k] of drift) {
      const v = rtpVerdict(k.stake, k.win, k.expected, k.rounds, this.gameSd(g));
      if (!v || k.rounds < 300) continue;
      const name = (await this.store.get('games', g))?.name ?? g;
      const minPts = Math.min(R.rtpDriftPts, 1);
      if (v.status === 'check' && v.actual - v.expected >= minPts)
        await up({ id: `drift:${g}`, rule: 'drift', level: 'critical', area: 'Games', title: `${name} is paying back ${v.actual.toFixed(1)}% against ${v.expected.toFixed(1)}% expected`, detail: `Over 7 days and ${k.rounds.toLocaleString('en-US')} rounds, luck alone would almost never be this far over (about 1 chance in ${v.odds.toLocaleString('en-US')}). Check the PAR sheet against the game, look for one player winning most of it, and pause the game if it's a bug.`, link: '#/gameperf' });
      else if (v.status === 'watch' && v.actual - v.expected >= minPts && k.rounds >= 1_000)
        await up({ id: `drift-watch:${g}`, rule: 'drift', level: 'warning', area: 'Games', title: `${name}: paying back ${v.actual.toFixed(1)}% against ${v.expected.toFixed(1)}% expected`, detail: `Over 7 days and ${k.rounds.toLocaleString('en-US')} rounds: unusual, but can still be luck (about 1 chance in ${v.odds.toLocaleString('en-US')}). Worth watching; it raises a critical alert if it keeps going.`, link: '#/gameperf' });
    }
    // today so far against the whole of the same day last week, scaled to the share of the day gone
    const share = Math.max(0.05, (now - Date.parse(today + 'T00:00:00Z')) / 86_400_000);
    if (ggrWeekAgo > 200 && share > 0.25 && ggrToday < ggrWeekAgo * share * (1 - R.ggrDropPct / 100)) await up({ id: `ggrdrop:${today}`, rule: 'ggrdrop', level: 'warning', area: 'Money', title: `GGR down ${Math.round((1 - ggrToday / (ggrWeekAgo * share)) * 100)}% on the same time last week`, detail: `${$(ggrToday)} so far today. Check Live now and Site health for fewer players or a problem.`, link: '#/health' });
    const budget = set.money?.bonusBudgetMonthUsd ?? 0;
    if (budget > 0) {
      const mStart = Date.parse(today.slice(0, 7) + '-01T00:00:00Z');
      // the month's bonus spend, worked out every 30 minutes (it reads the whole month's play)
      const spent = await this.shared(`budget:${today.slice(0, 7)}`, 30 * 60_000, async () => (await this.profitLoss(mStart, now)).total.bonus ?? 0);
      if (spent >= budget * 0.8) await up({ id: `budget:${today.slice(0, 7)}`, rule: 'budget', level: spent >= budget ? 'critical' : 'warning', area: 'Marketing', title: spent >= budget ? 'Bonus budget used up this month' : 'Bonus budget 80% used', detail: `${$(spent)} of ${$(budget)} spent on bonuses so far this month.`, link: '#/bonuscost' });
    }
    // sign-in attacks and the server
    const hour = Math.floor(now / 3_600_000) * 3_600_000;
    const fails = (this.failHours.get(hour) ?? 0) + (this.failHours.get(hour - 3_600_000) ?? 0);
    if (fails >= R.failedSignins) await up({ id: `fails:${hour}`, rule: 'fails', level: 'critical', area: 'Security', title: `${fails} failed sign-ins in the last hour`, detail: 'Far more than normal: someone may be trying stolen passwords. Attack blocking is on; check Security.', link: '#/security' });
    const srv = this.serverStats ? ((await this.serverStats(2)) as { uptimeSec?: number; rows?: { requests: number; errors: number }[]; errorsBy?: { route: string; status: number; n: number }[] } | null) : null;
    const rq = srv?.rows?.reduce((a, r) => a + r.requests, 0) ?? 0, er = srv?.rows?.reduce((a, r) => a + r.errors, 0) ?? 0;
    if (rq > 100 && er / rq > 0.01) {
      // say what failed (the kind of request and its status), and if the server only just restarted (a deploy), say so:
      // a few errors right after a restart are usually requests caught mid-deploy. Critical only when errors are many and sustained
      const what = (srv?.errorsBy ?? []).slice(0, 3).map((x) => `${x.route} ×${x.n} (${x.status})`).join(', ');
      const mins = srv?.uptimeSec != null ? Math.round(srv.uptimeSec / 60) : null;
      const fresh = mins != null && mins < 30;
      const serious = er >= 20 && er / rq > 0.02;
      await up({ id: 'errors', rule: 'errors', level: serious ? 'critical' : 'warning', area: 'System', title: `${((er / rq) * 100).toFixed(1)}% of requests failing`, detail: `${er} of ${rq.toLocaleString('en-US')} requests failed with a server error in the last 2 hours${what ? `: ${what}` : ''}.${fresh ? ` The server restarted ${mins} min ago (a deploy?), so some may be requests caught mid-restart.` : ''} Site health lists them; full detail is in Sentry.`, link: '#/health' });
    }
    if ((await this.siteStatus()).maintenance) await up({ id: 'maint', rule: 'maint', level: 'info', area: 'System', title: 'The casino is closed for maintenance', detail: 'Players see the maintenance page.', link: '#/sitestatus' });
    // sweep alerts that are no longer true close by themselves
    for (const a of (await this.store.list('alerts', { where: { status: 'open' } as Partial<AlertDoc>, limit: 2_000 })) as AlertDoc[]) if (a.auto && !live.has(a.id)) await this.store.put('alerts', { ...a, status: 'resolved' });
    return { ok: true };
  }
  /** Home → Alerts: open alerts a page at a time, newest first, with counts by level and area */
  async alerts(q: { area?: string; level?: string; offset?: number; limit?: number } = {}) {
    await this.alertSweep().catch(() => undefined);
    const where: Partial<AlertDoc> = { status: 'open' };
    if (q.area) where.area = q.area as AlertDoc['area'];
    if (q.level) where.level = q.level as AlertDoc['level'];
    const limit = Math.min(100, Math.max(1, q.limit ?? 50));
    const rank = { critical: 0, warning: 1, info: 2 };
    // the most serious first: one indexed page per level
    const rows: AlertDoc[] = [];
    const lvls = q.level ? [q.level as AlertDoc['level']] : (['critical', 'warning', 'info'] as const);
    let skip = q.offset ?? 0;
    const counts = { critical: 0, warning: 0, info: 0 } as Record<AlertDoc['level'], number>;
    for (const l of ['critical', 'warning', 'info'] as const) counts[l] = await this.store.count('alerts', { where: { status: 'open', level: l, ...(q.area ? { area: q.area } : {}) } as Partial<AlertDoc> });
    for (const l of lvls) {
      if (rows.length >= limit) break;
      const n = counts[l];
      if (skip >= n) {
        skip -= n;
        continue;
      }
      rows.push(...((await this.store.list('alerts', { where: { ...where, level: l }, desc: true, offset: skip, limit: limit - rows.length })) as AlertDoc[]));
      skip = 0;
    }
    const areas: Record<string, number> = {};
    for (const a of ['Money', 'Players', 'Games', 'Security', 'System', 'Marketing']) areas[a] = await this.store.count('alerts', { where: { status: 'open', area: a } as Partial<AlertDoc> });
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return { rules: await this.alertRules(), alerts: rows.sort((a, b) => rank[a.level] - rank[b.level] || b.at - a.at), counts, areas, total, offset: q.offset ?? 0 };
  }
  /** staff mark an alert dealt with: it's hidden for everyone and the note goes in the audit log */
  /** an alert whose job is done (a cash request decided): closed, if it's still open */
  private async closeAlert(id: string, actor: string) {
    const a = await this.store.get('alerts', id);
    if (a && a.status === 'open') await this.store.put('alerts', { ...a, status: 'done', doneBy: actor, doneAt: this.now() });
  }
  async alertDone(key: string, actor: string, note = '') {
    const a = await this.store.get('alerts', String(key));
    if (!a) throw new PlatformError('NOT_FOUND', 'alert');
    await this.store.put('alerts', { ...a, status: 'done', doneBy: actor, doneAt: this.now() });
    await this.audit(actor, 'alert.done', a.id, { title: a.title, ...(note ? { note: String(note).slice(0, 200) } : {}) });
    return { ok: true };
  }
  /** mark every open alert of one kind done at once (e.g. all of today's big wins) */
  async alertDoneRule(rule: string, actor: string) {
    let n = 0;
    for (;;) {
      const batch = ((await this.store.list('alerts', { where: { status: 'open', rule } as Partial<AlertDoc>, limit: 500 })) as AlertDoc[]);
      if (!batch.length) break;
      for (const a of batch) await this.store.put('alerts', { ...a, status: 'done', doneBy: actor, doneAt: this.now() });
      n += batch.length;
    }
    await this.audit(actor, 'alert.doneAll', rule, { count: n });
    return { done: n };
  }

  // ------------------------------------------------------------------ where alerts go: Slack, Mattermost, email
  /** a webhook address must be a public https address (never this server's own network) */
  private webhookOk(url: string) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return false;
    }
    const h = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^\[|^\d+\.\d+\.\d+\.\d+$/.test(h)) return false;
    return true;
  }
  /** the channels, with webhook addresses hidden (they're secrets: anyone with one can post) */
  async alertChannels() {
    return ((await this.settings()).alertChannels ?? []).map((c) => ({ ...c, target: c.kind === 'email' ? c.target : c.target.replace(/^(https:\/\/[^/]+\/).*(.{4})$/, '$1…$2') }));
  }
  async saveAlertChannel(input: Partial<AlertChannel> & { id?: string }, actor: string) {
    const cur = await this.settings();
    const list = [...(cur.alertChannels ?? [])];
    const i = input.id ? list.findIndex((c) => c.id === input.id) : -1;
    const prev = i >= 0 ? list[i] : undefined;
    const kind = (['slack', 'mattermost', 'email'] as const).includes(input.kind as never) ? input.kind! : prev?.kind ?? 'slack';
    const name = String(input.name ?? prev?.name ?? '').trim().slice(0, 40);
    if (!name) throw new PlatformError('BAD_REQUEST', 'Give the channel a name, e.g. #casino-alerts');
    // the stored webhook stays unless a new one is typed (the list only shows a hidden version)
    let target = String(input.target ?? '').trim();
    if (!target || target.includes('…')) target = prev?.target ?? '';
    if (kind === 'email') {
      const emails = target.split(/[,\s]+/).filter(Boolean);
      if (!emails.length || emails.some((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) throw new PlatformError('BAD_REQUEST', 'Emails, separated by commas');
      target = emails.join(', ');
    } else if (!this.webhookOk(target)) throw new PlatformError('BAD_REQUEST', 'Paste the incoming webhook address (https://…) from Slack or Mattermost');
    const levels = (input.levels ?? prev?.levels ?? ['critical', 'warning']).filter((l) => ['critical', 'warning', 'info'].includes(l));
    const c: AlertChannel = { id: prev?.id ?? randomId('ch_'), kind, name, target, on: input.on ?? prev?.on ?? true, levels, areas: (input.areas ?? prev?.areas ?? []).slice(0, 6), summary: input.summary ?? prev?.summary ?? false };
    if (i >= 0) list[i] = c;
    else list.push(c);
    await this.store.put('settings', { ...cur, alertChannels: list.slice(0, 20), id: 'global' });
    await this.audit(actor, prev ? 'alertChannel.update' : 'alertChannel.create', c.name, { kind, levels, on: c.on });
    return (await this.alertChannels()).find((x) => x.id === c.id);
  }
  async deleteAlertChannel(id: string, actor: string) {
    const cur = await this.settings();
    const c = (cur.alertChannels ?? []).find((x) => x.id === id);
    await this.store.put('settings', { ...cur, alertChannels: (cur.alertChannels ?? []).filter((x) => x.id !== id), id: 'global' });
    await this.audit(actor, 'alertChannel.delete', c?.name ?? id);
    return { ok: true };
  }
  /** send a test message to one channel */
  async testAlertChannel(id: string, actor: string) {
    const c = ((await this.settings()).alertChannels ?? []).find((x) => x.id === id);
    if (!c) throw new PlatformError('NOT_FOUND', 'channel');
    if (!this.notifier) throw new PlatformError('BAD_REQUEST', 'Alerts are sent by the casino server; this preview runs in your browser. It works once the server is on Render.');
    this.notifier({ id: 'test', at: this.now(), firstAt: this.now(), rule: 'test', level: 'info', area: 'System', title: 'Test from the Raw Casino back office', detail: `Sent by ${actor}. Alerts will arrive here.`, link: '#/alerts', status: 'open', count: 1 }, [c]);
    await this.audit(actor, 'alertChannel.test', c.name);
    return { ok: true };
  }

  /**
   * The morning summary: yesterday's numbers (UTC day) and what needs a look. It's sent by email at the set hour once
   * an email provider is connected; the back office shows the same summary any time.
   */
  async dailySummary(day?: string) {
    const d = day ?? new Date(this.now() - 86_400_000).toISOString().slice(0, 10);
    const from = Date.parse(d + 'T00:00:00Z'), to = from + 86_400_000 - 1;
    const prev = Date.parse(new Date(from - 7 * 86_400_000).toISOString().slice(0, 10) + 'T00:00:00Z');
    const [pl, plPrev, players, al] = await Promise.all([this.profitLoss(from, to), this.profitLoss(prev, prev + 86_400_000 - 1), this.store.list('players', { from, to, limit: 100_000 }) as Promise<Player[]>, this.alerts()]);
    const signups = players.filter((p) => p.email && !p.test && p.createdAt >= from && p.createdAt <= to).length;
    const ftds = ((await this.store.list('players', { limit: 500_000 })) as Player[]).filter((p) => !p.test && p.firstDepositAt && p.firstDepositAt >= from && p.firstDepositAt <= to).length;
    return { day: d, ggr: pl.total.ggr, ggrLastWeek: plPrev.total.ggr, ngr: pl.total.ngr, profit: pl.total.profit, wagered: pl.total.stake, bonus: pl.total.bonus, deposits: pl.total.deposits, withdrawals: pl.total.withdrawals, signups, ftds, topGames: pl.games.slice(0, 3), alerts: al.alerts.filter((a) => a.level !== 'info').slice(0, 8), settings: (await this.settings()).summary ?? { on: false, to: [], hourUtc: 7 } };
  }
  /** the morning summary goes out once a day at its hour (UTC), to the email list and to channels that take it */
  async summaryDue() {
    const set = await this.settings();
    const sm = set.summary;
    const now = new Date(this.now());
    const today = now.toISOString().slice(0, 10);
    if (!sm?.on || now.getUTCHours() < sm.hourUtc || sm.lastSent === today || !this.notifier) return { sent: false };
    const d0 = await this.dailySummary();
    const d = { ...d0, ggr: d0.ggr ?? 0, ggrLastWeek: d0.ggrLastWeek ?? 0, profit: d0.profit ?? 0, wagered: d0.wagered ?? 0, deposits: d0.deposits ?? 0 };
    const $ = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
    const detail = `GGR ${$(d.ggr)}${d.ggrLastWeek ? ` (${d.ggr >= d.ggrLastWeek ? '+' : ''}${Math.round(((d.ggr - d.ggrLastWeek) / Math.abs(d.ggrLastWeek)) * 100)}% on last week)` : ''} · profit ${$(d.profit)} · wagered ${$(d.wagered)} · deposits ${$(d.deposits)} · ${d.signups} new players, ${d.ftds} first deposits${d.alerts.length ? `\n${d.alerts.length} alerts need a look: ${d.alerts.slice(0, 3).map((a) => a.title).join('; ')}` : ''}`;
    const doc: AlertDoc = { id: `summary:${today}`, at: this.now(), firstAt: this.now(), rule: 'summary', level: 'info', area: 'System', title: `Morning summary for ${d.day}`, detail, link: '#/alerts', status: 'open', count: 1 };
    const chans = (set.alertChannels ?? []).filter((c) => c.on && c.summary);
    if (sm.to.length) chans.push({ id: 'summary-email', kind: 'email', name: 'Morning summary', target: sm.to.join(', '), on: true, levels: ['info'] });
    if (chans.length) this.notifier(doc, chans);
    await this.store.put('settings', { ...set, summary: { ...sm, lastSent: today }, id: 'global' });
    return { sent: true };
  }
  async updateSummary(patch: { on?: boolean; to?: string[]; hourUtc?: number }, actor: string) {
    const cur = await this.settings();
    const s0 = cur.summary ?? { on: false, to: [], hourUtc: 7 };
    const to = Array.isArray(patch.to) ? patch.to.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 10) : s0.to;
    if (to.some((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) throw new PlatformError('BAD_REQUEST', 'One of the emails doesn’t look right');
    const hourUtc = patch.hourUtc === undefined ? s0.hourUtc : Math.round(Number(patch.hourUtc));
    if (!(hourUtc >= 0 && hourUtc <= 23)) throw new PlatformError('BAD_REQUEST', 'Hour: 0 to 23');
    const next = { on: patch.on ?? s0.on, to, hourUtc };
    await this.store.put('settings', { ...cur, summary: next, id: 'global' });
    await this.audit(actor, 'summary.update', 'settings', next);
    return next;
  }

  // ------------------------------------------------------------------ affiliates
  async affiliates() {
    return (await this.settings()).affiliates ?? [];
  }
  /** add or change an affiliate (by code); checked and audited */
  async saveAffiliate(input: Partial<Affiliate> & { code?: string }, actor: string) {
    const cur = await this.settings();
    const list = [...(cur.affiliates ?? [])];
    // a new affiliate gets a generated ID: it's their code in every link and how they're known everywhere
    let code = String(input.code ?? '').trim().toLowerCase();
    if (!code) {
      do code = affiliateId();
      while (list.some((a) => a.code === code));
    }
    if (!/^[a-z0-9-]{2,30}$/.test(code)) throw new PlatformError('BAD_REQUEST', 'That affiliate ID isn’t valid');
    const i = list.findIndex((a) => a.code === code);
    const prev = i >= 0 ? list[i]! : undefined;
    const t = (v: unknown, old: string | undefined, max: number) => (v === undefined ? old : String(v ?? '').trim().slice(0, max) || undefined);
    const name = t(input.name, prev?.name, 60) ?? '';
    if (!name) throw new PlatformError('BAD_REQUEST', 'Give the affiliate a name');
    const email = (t(input.email, prev?.email, 120) ?? '').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new PlatformError('BAD_REQUEST', 'Add their email: it’s how they sign in to the partner area');
    if (list.some((a) => a.code !== code && a.email?.toLowerCase() === email)) throw new PlatformError('BAD_REQUEST', 'Another affiliate already uses that email');
    const deal = (['revshare', 'cpa', 'hybrid'] as const).includes(input.deal as never) ? input.deal! : prev?.deal ?? 'revshare';
    const n = (v: unknown, d: number, lo: number, hi: number, what: string) => {
      const x = v === undefined || v === null || v === '' ? d : Number(v);
      if (!Number.isFinite(x) || x < lo || x > hi) throw new PlatformError('BAD_REQUEST', `${what}: ${lo} to ${hi}`);
      return x;
    };
    const a: Affiliate = {
      ...prev,
      code, name, email, deal,
      revsharePct: n(input.revsharePct, prev?.revsharePct ?? 25, 0, 60, 'Revenue share %'),
      cpaUsd: n(input.cpaUsd, prev?.cpaUsd ?? 0, 0, 5_000, 'CPA'),
      cpaMinUsd: n(input.cpaMinUsd, prev?.cpaMinUsd ?? 20, 0, 10_000, 'CPA minimum deposit'),
      active: input.active === undefined ? prev?.active ?? true : !!input.active,
      clicks: prev?.clicks ?? 0, createdAt: prev?.createdAt ?? this.now(), note: t(input.note, prev?.note, 300),
      ...cleanAffProfile(input, prev),
    };
    if (i >= 0) list[i] = a;
    else list.push(a);
    await this.store.put('settings', { ...cur, affiliates: list, id: 'global' });
    // their sign-in follows the email staff set
    const login = await this.store.get('affLogins', code);
    if (login && login.email !== email) await this.store.put('affLogins', { ...login, email });
    await this.audit(actor, prev ? 'affiliate.update' : 'affiliate.create', code, { name, deal: a.deal, revsharePct: a.revsharePct, cpaUsd: a.cpaUsd, active: a.active });
    return a;
  }

  // ------------------------------------------------------------------ segments and campaigns
  async segments() {
    return (await this.settings()).segments ?? [];
  }
  /** every player with an account, with their profile: what segments are checked against (kept for two minutes) */
  private segPool: { at: number; list: { p: Player; prof?: PlayerProfile }[] } | null = null;
  /** staff test accounts and erased players: left out of segments and reports */
  private segSkip = new Set<string>();
  private async segPlayers() {
    if (this.segPool && this.now() - this.segPool.at < 120_000) return this.segPool.list;
    const all = (await this.store.list('players', { where: { operatorId: 'house' } as Partial<Player>, limit: 2_000_000 })) as Player[];
    // visitors who only played for fun (a guest id, no account) aren't players for marketing
    const out = (p: Player) => !!(p.test || p.erasedAt || p.deletedAt || (p.externalId.startsWith('guest-') && !p.email));
    this.segSkip = new Set(all.filter(out).map((p) => p.id));
    const players = all.filter((p) => !out(p));
    const profs = new Map(((await this.store.list('profiles', { where: { operatorId: 'house' } as Partial<PlayerProfile>, limit: 2_000_000 })) as PlayerProfile[]).map((x) => [x.playerId, x]));
    const list = players.map((p) => ({ p, prof: profs.get(p.id) }));
    this.segPool = { at: this.now(), list };
    return list;
  }
  /** who is in a segment (or in rules not saved yet): the count and a few of them */
  async segmentMembers(seg: Pick<Segment, 'match' | 'rules'>) {
    const now = this.now();
    return (await this.segPlayers()).filter((x) => segMatch(seg, segFacts(x.p, x.prof, now)));
  }
  async segmentPreview(input: { match?: string; rules?: unknown }) {
    let rules;
    try {
      rules = cleanRules(input.rules);
    } catch (e) {
      throw new PlatformError('BAD_REQUEST', (e as Error).message);
    }
    const members = await this.segmentMembers({ match: input.match === 'any' ? 'any' : 'all', rules });
    const total = (await this.segPlayers()).length;
    return { count: members.length, total, sample: members.slice(0, 8).map((x) => ({ id: x.p.id, name: x.p.name ?? x.p.externalId, country: x.p.country ?? null, vipLevel: x.prof?.vipLevel ?? 0 })) };
  }
  async saveSegment(input: { id?: string; name?: string; match?: string; rules?: unknown }, actor: string) {
    const name = String(input.name ?? '').trim().slice(0, 60);
    if (!name) throw new PlatformError('BAD_REQUEST', 'Give the segment a name');
    let rules;
    try {
      rules = cleanRules(input.rules);
    } catch (e) {
      throw new PlatformError('BAD_REQUEST', (e as Error).message);
    }
    const cur = await this.settings();
    const list = [...(cur.segments ?? [])];
    const i = input.id ? list.findIndex((x) => x.id === input.id) : -1;
    const seg: Segment = { ...(i >= 0 ? list[i]! : { id: randomId('seg_'), createdAt: this.now(), by: actor }), name, match: input.match === 'any' ? 'any' : 'all', rules, updatedAt: this.now() };
    if (i >= 0) list[i] = seg;
    else list.push(seg);
    await this.store.put('settings', { ...cur, segments: list, id: 'global' });
    await this.audit(actor, i >= 0 ? 'segment.update' : 'segment.create', seg.id, { name, rules: rules.length });
    return seg;
  }
  async deleteSegment(id: string, actor: string) {
    const cur = await this.settings();
    const used = (cur.campaigns ?? []).filter((c) => c.segmentId === id && c.status === 'active');
    if (used.length) throw new PlatformError('BAD_REQUEST', `Pause the campaigns that use it first: ${used.map((c) => c.name).join(', ')}`);
    await this.store.put('settings', { ...cur, segments: (cur.segments ?? []).filter((x) => x.id !== id), id: 'global' });
    await this.audit(actor, 'segment.delete', id);
    return { ok: true };
  }
  /**
   * Add the standard segments (VIP levels, lifecycle, value…). Runs once by itself; after that, only the ones
   * missing by name are added, when staff ask for them back.
   */
  async seedSegments(actor: string) {
    const cur = await this.settings();
    const have = new Set((cur.segments ?? []).map((x) => x.name.toLowerCase()));
    const now = this.now();
    const add = STARTER_SEGMENTS.filter((x) => !have.has(x.name.toLowerCase())).map((x, i) => ({ id: randomId('seg_'), name: x.name, note: x.note, group: x.group, match: x.match ?? 'all', rules: x.rules, createdAt: now + i, by: actor }) as Segment);
    await this.store.put('settings', { ...cur, segments: [...(cur.segments ?? []), ...add], segmentsSeeded: cur.segmentsSeeded ?? now, id: 'global' });
    if (add.length) await this.audit(actor, 'segment.seed', 'segments', { added: add.length });
    return { added: add.length };
  }
  /** all segments with how many players are in each now (the standard ones are added the first time) */
  async segmentsWithCounts() {
    if (!(await this.settings()).segmentsSeeded) await this.seedSegments('system');
    const segs = await this.segments();
    const pool = await this.segPlayers();
    const now = this.now();
    const facts = pool.map((x) => segFacts(x.p, x.prof, now));
    return { total: pool.length, segments: segs.map((sg) => ({ ...sg, count: facts.filter((f) => segMatch(sg, f)).length })) };
  }

  /**
   * The churn detector: every player with an account put in a stage (new, active, churning, lapsed, dormant, never
   * deposited), what each stage is worth a month, how long players have been quiet, and the most valuable players
   * slipping away. "Churning" is judged against each player's own pace: a daily player quiet for 4 days is churning,
   * a weekly player isn't.
   */
  async churnReport() {
    const now = this.now();
    const pool = await this.segPlayers();
    const stages = Object.fromEntries((Object.keys(STAGES) as Stage[]).map((k) => [k, { players: 0, depositors: 0, monthlyUsd: 0, ngrUsd: 0 }])) as Record<Stage, { players: number; depositors: number; monthlyUsd: number; ngrUsd: number }>;
    const BUCKETS: [string, number, number][] = [['0–2 days', 0, 2], ['3–6', 3, 6], ['7–13', 7, 13], ['14–29', 14, 29], ['30–59', 30, 59], ['60–89', 60, 89], ['90+', 90, Infinity]];
    const quiet = BUCKETS.map(([label]) => ({ label, players: 0, depositors: 0 }));
    const slipping: { id: string; name: string; email: string; stage: Stage; quiet: number; gap: number | null; vipLevel: number; depositsUsd: number; ngrUsd: number; monthlyUsd: number; lastDepositAt: number | null; topGame: string | null; gotWinback: boolean }[] = [];
    const cmps = (await this.settings()).campaigns ?? [];
    for (const { p, prof } of pool) {
      const lc = lifecycle(p, prof, now);
      const st = stages[lc.stage];
      const dep = (prof?.deposits.count ?? 0) > 0;
      const ngr = prof ? prof.play.stakeUsd - prof.play.wonUsd - prof.bonusUsd : 0;
      // what they're worth a month: net revenue spread over the months since they first deposited (at least one)
      const since = prof?.deposits.firstAt ?? prof?.registeredAt ?? p.createdAt ?? now;
      const monthly = Math.max(0, ngr) / Math.max(1, (now - since) / (30 * 86_400_000));
      st.players++;
      if (dep) st.depositors++;
      st.monthlyUsd += monthly;
      st.ngrUsd += ngr;
      const b = BUCKETS.findIndex(([, lo, hi]) => lc.quiet >= lo && lc.quiet <= hi);
      if (b >= 0) {
        quiet[b]!.players++;
        if (dep) quiet[b]!.depositors++;
      }
      if (dep && (lc.stage === 'atRisk' || lc.stage === 'lapsed' || lc.stage === 'dormant')) {
        const top = prof ? Object.entries(prof.byGame).sort((a, z) => z[1].stakeUsd - a[1].stakeUsd)[0]?.[0] ?? null : null;
        slipping.push({ id: p.id, name: p.name ?? p.externalId, email: p.email ?? '', stage: lc.stage, quiet: lc.quiet, gap: lc.gap, vipLevel: prof?.vipLevel ?? 0, depositsUsd: prof?.deposits.usd ?? 0, ngrUsd: Math.round(ngr * 100) / 100, monthlyUsd: Math.round(monthly * 100) / 100, lastDepositAt: prof?.deposits.lastAt ?? null, topGame: top, gotWinback: cmps.some((c) => c.kind !== 'deposit' && (p.campaigns ?? {})[c.id]) });
      }
    }
    for (const k of Object.keys(stages) as Stage[]) {
      stages[k].monthlyUsd = Math.round(stages[k].monthlyUsd);
      stages[k].ngrUsd = Math.round(stages[k].ngrUsd);
    }
    slipping.sort((a, z) => z.monthlyUsd - a.monthlyUsd || z.depositsUsd - a.depositsUsd);
    // the games churning players played most, so a win-back can offer spins on something they like
    const games = new Map<string, number>();
    for (const x of slipping) if (x.topGame) games.set(x.topGame, (games.get(x.topGame) ?? 0) + 1);
    // games that keep players coming back, for win-back spins: of the players who played each game in the last 30
    // days, how many played on another day too. High-volatility games are left out: they can empty a returning
    // player's balance fast, which is the opposite of what a win-back is for.
    const VOL: Record<string, number> = { low: 1, medium: 2, 'you choose': 2, high: 3, 'very high': 4 };
    const NO_FREE = ['crash', 'chicken', 'blackjack', 'craps'];
    const gameDocs = (await this.store.list('games', { limit: 1000 })) as { id: string; name: string; status?: string; mechanic: string; volatility: string }[];
    const okGames = new Map(gameDocs.filter((g) => g.status !== 'disabled' && !NO_FREE.includes(g.mechanic) && (VOL[String(g.volatility).toLowerCase()] ?? 3) < 3).map((g) => [g.id, g]));
    const days30 = (await this.store.list('rounds', { from: now - 30 * 86_400_000, limit: 300_000 })) as Round[];
    const gp = new Map<string, Map<string, Set<string>>>();
    for (const r of days30) {
      if (r.playMode !== 'real' || !okGames.has(r.gameId) || this.segSkip.has(r.playerId)) continue;
      const m = gp.get(r.gameId) ?? (gp.set(r.gameId, new Map()), gp.get(r.gameId)!);
      const d = m.get(r.playerId) ?? (m.set(r.playerId, new Set()), m.get(r.playerId)!);
      d.add(new Date(r.createdAt).toISOString().slice(0, 10));
    }
    const sticky = [...okGames.values()]
      .map((g) => {
        const m = gp.get(g.id);
        const players = m?.size ?? 0;
        const back = m ? [...m.values()].filter((d) => d.size >= 2).length : 0;
        return { id: g.id, name: g.name, volatility: g.volatility, players, returnRate: players ? back / players : null };
      })
      // games with at least 5 players are ranked by how many come back; the rest after, lowest volatility first
      .sort((a, z) => Number(z.players >= 5) - Number(a.players >= 5) || (z.returnRate ?? -1) - (a.returnRate ?? -1) || (VOL[a.volatility.toLowerCase()] ?? 3) - (VOL[z.volatility.toLowerCase()] ?? 3) || z.players - a.players)
      .slice(0, 5);
    const segs = (await this.settings()).segments ?? [];
    const stageSeg = (k: Stage) => segs.find((sg) => sg.rules.length === 1 && sg.rules[0]!.field === 'stage' && sg.rules[0]!.op === 'is' && sg.rules[0]!.value === k)?.id ?? null;
    return {
      total: pool.length,
      stages,
      quiet,
      slipping: slipping.slice(0, 100),
      slippingCount: slipping.length,
      favouriteGames: [...games].sort((a, z) => z[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id, players: n })),
      stickyGames: sticky,
      stageSegments: Object.fromEntries((Object.keys(STAGES) as Stage[]).map((k) => [k, stageSeg(k)])),
      winbacks: cmps.filter((c) => c.kind !== 'deposit' || segs.find((sg) => sg.id === c.segmentId)?.rules.some((r) => r.field === 'stage')).map((c) => ({ id: c.id, name: c.name, status: c.status, players: c.stats.players })),
    };
  }
  /** the saved segment for one stage, made the first time it's needed ("Churning players", "Lapsed players"…) */
  async stageSegment(stage: string, actor: string) {
    if (!(stage in STAGES)) throw new PlatformError('BAD_REQUEST', 'Pick a stage');
    const segs = (await this.settings()).segments ?? [];
    const have = segs.find((sg) => sg.rules.length === 1 && sg.rules[0]!.field === 'stage' && sg.rules[0]!.op === 'is' && sg.rules[0]!.value === stage);
    if (have) return have;
    return this.saveSegment({ name: `${STAGES[stage as Stage].label} players`, match: 'all', rules: [{ field: 'stage', op: 'is', value: stage }] }, actor);
  }

  // ------------------------------------------------------------------ player experience: mood, surveys, behaviour
  private cxCache = new Map<number, { at: number; v: unknown }>();
  /**
   * Player experience for the last `days`: how happy players are (chat mood, NPS and satisfaction from surveys, and
   * one happiness score made of them), what they talk about, who's unhappy, and how they play.
   */
  async cxReport(days = 30) {
    days = [1, 7, 30, 90].includes(days) ? days : 30;
    const hit = this.cxCache.get(days);
    if (hit && this.now() - hit.at < 60_000) return hit.v as Awaited<ReturnType<Platform['cxBuild']>>;
    const v = await this.cxBuild(days);
    this.cxCache.set(days, { at: this.now(), v });
    return v;
  }
  private async cxBuild(days: number) {
    const now = this.now();
    const from = now - days * 86_400_000;
    const pool = await this.segPlayers();
    const byId = new Map(pool.map((x) => [x.p.id, x]));
    const name = (id: string) => byId.get(id)?.p.name ?? byId.get(id)?.p.externalId ?? id.split(':').pop() ?? id;
    const lvl = (id: string) => byId.get(id)?.prof?.vipLevel ?? 0;
    const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
    const dayList = Array.from({ length: days }, (_, i) => dayKey(now - (days - 1 - i) * 86_400_000));
    const r1 = (x: number) => Math.round(x * 10) / 10;

    // chat mood
    // everyone but staff test accounts (a player who joined in the last couple of minutes counts too)
    const keep = (id: string) => !this.segSkip.has(id);
    const sig = ((await this.store.list('cxSignals', { from, limit: 300_000 })) as CxSignal[]).filter((x) => keep(x.playerId));
    const lab = (x: number) => (x >= 0.15 ? 'pos' : x <= -0.15 ? 'neg' : 'neu');
    const chat = { messages: sig.length, players: new Set(sig.map((x) => x.playerId)).size, avg: sig.length ? sig.reduce((a, x) => a + x.score, 0) / sig.length : null, pos: 0, neu: 0, neg: 0 };
    for (const x of sig) chat[lab(x.score)]++;
    const chatDay = new Map(dayList.map((d) => [d, { sum: 0, n: 0, neg: 0 }]));
    for (const x of sig) {
      const d = chatDay.get(dayKey(x.at));
      if (d) (d.sum += x.score), d.n++, (d.neg += x.score <= -0.15 ? 1 : 0);
    }
    const topics = (Object.keys(TOPICS) as Topic[]).map((k) => {
      const m = sig.filter((x) => x.topics.includes(k));
      return { key: k, label: TOPICS[k].label, mentions: m.length, avg: m.length ? r1((m.reduce((a, x) => a + x.score, 0) / m.length) * 100) / 100 : null, negShare: m.length ? m.filter((x) => x.score <= -0.15).length / m.length : 0 };
    }).sort((a, z) => z.mentions - a.mentions);
    const msg = (x: CxSignal) => ({ at: x.at, playerId: x.playerId, name: name(x.playerId), text: x.text, score: x.score, topics: x.topics });
    const sorted = [...sig].sort((a, z) => z.at - a.at);
    const perPlayer = new Map<string, { sum: number; n: number; last: number }>();
    for (const x of sig) {
      const e = perPlayer.get(x.playerId) ?? { sum: 0, n: 0, last: 0 };
      e.sum += x.score;
      e.n++;
      e.last = Math.max(e.last, x.at);
      perPlayer.set(x.playerId, e);
    }
    const unhappy = [...perPlayer].filter(([, e]) => e.n >= 3 && e.sum / e.n <= -0.2).map(([id, e]) => ({ playerId: id, name: name(id), avg: Math.round((e.sum / e.n) * 100) / 100, messages: e.n, lastAt: e.last, vipLevel: lvl(id), depositsUsd: byId.get(id)?.prof?.deposits.usd ?? 0 })).sort((a, z) => a.avg - z.avg || z.depositsUsd - a.depositsUsd).slice(0, 15);

    // surveys
    const surveys = (await this.settings()).surveys ?? [];
    const qType = new Map<string, SurveyQ['type']>();
    for (const sv of surveys) for (const q of sv.questions) qType.set(`${sv.id}:${q.id}`, q.type);
    const ans = ((await this.store.list('surveyAnswers', { from, limit: 300_000 })) as SurveyAnswer[]).filter((x) => keep(x.playerId));
    const nps: number[] = [], rating: number[] = [];
    const npsDay = new Map(dayList.map((d) => [d, [] as number[]]));
    for (const a of ans)
      for (const [qid, v] of Object.entries(a.answers)) {
        const t = qType.get(`${a.campaignId}:${qid}`);
        if (t === 'nps' && typeof v === 'number') nps.push(v), npsDay.get(dayKey(a.at))?.push(v);
        if (t === 'rating' && typeof v === 'number') rating.push(v);
      }
    // what drives the score: each area's 1-5 ratings, and how promoters (9-10) and detractors (0-6) rated it in the same survey
    const qTopic = new Map<string, string>();
    for (const sv of surveys) for (const q of sv.questions) if (q.type === 'rating' && q.topic) qTopic.set(`${sv.id}:${q.id}`, q.topic);
    const drv = new Map<string, { all: number[]; pro: number[]; det: number[] }>();
    for (const a of ans) {
      const npsV = Object.entries(a.answers).find(([qid, v]) => qType.get(`${a.campaignId}:${qid}`) === 'nps' && typeof v === 'number')?.[1] as number | undefined;
      for (const [qid, v] of Object.entries(a.answers)) {
        const t = qTopic.get(`${a.campaignId}:${qid}`);
        if (!t || typeof v !== 'number') continue;
        const d = drv.get(t) ?? (drv.set(t, { all: [], pro: [], det: [] }), drv.get(t)!);
        d.all.push(v);
        if (npsV !== undefined && npsV >= 9) d.pro.push(v);
        if (npsV !== undefined && npsV <= 6) d.det.push(v);
      }
    }
    const avgN = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s2, x) => s2 + x, 0) / xs.length) * 100) / 100 : null);
    const drivers = [...drv].map(([k, d]) => ({ key: k, label: TOPICS[k as Topic]?.label ?? k, n: d.all.length, avg: avgN(d.all), satisfied: d.all.length ? d.all.filter((x) => x >= 4).length / d.all.length : null, promoters: avgN(d.pro), detractors: avgN(d.det), gap: d.pro.length && d.det.length ? Math.round((avgN(d.pro)! - avgN(d.det)!) * 100) / 100 : null })).sort((a, z) => (a.avg ?? 9) - (z.avg ?? 9));
    const npsOf = (xs: number[]) => (xs.length ? Math.round(((xs.filter((v) => v >= 9).length - xs.filter((v) => v <= 6).length) / xs.length) * 100) : null);
    const npsScore = npsOf(nps);
    // how sure we can be: the NPS margin of error at 95% (±), and under 30 answers it's only an early read
    const npsMoe = nps.length ? (() => {
      const P = nps.filter((v) => v >= 9).length / nps.length, D = nps.filter((v) => v <= 6).length / nps.length;
      return Math.round(1.96 * Math.sqrt(Math.max(0, P + D - (P - D) ** 2) / nps.length) * 100);
    })() : null;
    const csat = rating.length ? rating.filter((v) => v >= 4).length / rating.length : null;
    const chatScore = chat.avg == null ? null : (chat.avg + 1) * 50;
    // the happiness score: NPS, satisfaction and chat mood on one 0-100 scale, averaged over the ones we have
    const parts = [npsScore == null ? null : (npsScore + 100) / 2, csat == null ? null : csat * 100, chatScore].filter((x): x is number => x != null);
    const happiness = parts.length ? Math.round(parts.reduce((a, x) => a + x, 0) / parts.length) : null;
    // the answers behind it: under 30 survey answers and 100 chat messages, it's an early read, not a verdict
    const basis = { answers: ans.length, messages: sig.length, enough: ans.length >= 30 || sig.length >= 100 };

    // by VIP level: mood and survey scores
    const vip = new Map<number, { players: number; chatSum: number; chatN: number; nps: number[]; rating: number[] }>();
    const vrow = (l: number) => vip.get(l) ?? (vip.set(l, { players: 0, chatSum: 0, chatN: 0, nps: [], rating: [] }), vip.get(l)!);
    // active: played in the period, or visited (the same as the rest of Insights)
    const rs = (await this.store.list('rounds', { from: now - Math.min(days, 28) * 86_400_000, limit: 150_000 })) as Round[];
    const playedIds = new Set(rs.filter((r) => r.playMode === 'real').map((r) => r.playerId));
    const isActive = (x: (typeof pool)[number]) => playedIds.has(x.p.id) || Math.max(x.p.lastSeenAt ?? 0, x.prof?.lastActiveAt ?? 0) >= from;
    for (const x of pool) if (isActive(x)) vrow(x.prof?.vipLevel ?? 0).players++;
    for (const x of sig) {
      const r = vrow(lvl(x.playerId));
      r.chatSum += x.score;
      r.chatN++;
    }
    for (const a of ans)
      for (const [qid, v] of Object.entries(a.answers)) {
        const t = qType.get(`${a.campaignId}:${qid}`);
        if (typeof v !== 'number') continue;
        if (t === 'nps') vrow(lvl(a.playerId)).nps.push(v);
        if (t === 'rating') vrow(lvl(a.playerId)).rating.push(v);
      }
    const byVip = [...vip].sort((a, z) => a[0] - z[0]).map(([l, r]) => ({ level: l, players: r.players, chat: r.chatN ? Math.round((r.chatSum / r.chatN) * 100) / 100 : null, chatN: r.chatN, nps: npsOf(r.nps), npsN: r.nps.length, csat: r.rating.length ? r.rating.filter((v) => v >= 4).length / r.rating.length : null }));

    // behaviour: how active players play, from their real-money rounds in the period (four weeks at most)
    const active = pool.filter((x) => isActive(x));
    const fx = (await this.settings()).fxToUsd;
    const per = new Map<string, { rounds: number; stakeUsd: number; games: Map<string, number> }>();
    let freeRounds = 0;
    const known = new Set(pool.map((x) => x.p.id));
    for (const r of rs) {
      if (r.playMode !== 'real' || !keep(r.playerId) || !known.has(r.playerId)) continue;
      const e = per.get(r.playerId) ?? { rounds: 0, stakeUsd: 0, games: new Map<string, number>() };
      e.rounds++;
      e.stakeUsd += (r.stake / MICRO) * (fx[r.currency] ?? 1);
      e.games.set(r.gameId, (e.games.get(r.gameId) ?? 0) + 1);
      if (!r.stake) freeRounds++;
      per.set(r.playerId, e);
    }
    const playedN = per.size;
    const deps = ((await this.store.list('payments', { from, limit: 500_000 })) as Payment[]).filter((x) => x.kind === 'deposit' && x.status === 'completed' && keep(x.playerId));
    const rounds = [...per.values()].reduce((a, e) => a + e.rounds, 0);
    const stake = [...per.values()].reduce((a, e) => a + e.stakeUsd, 0);
    const topGame = new Map<string, number>();
    for (const e of per.values()) {
      const g = [...e.games].sort((x, z) => z[1] - x[1])[0]?.[0];
      if (g) topGame.set(g, (topGame.get(g) ?? 0) + 1);
    }
    // when they play: rounds by weekday and hour (UTC)
    const heat = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
    for (const r of rs) {
      if (r.playMode !== 'real' || !keep(r.playerId)) continue;
      const d = new Date(r.createdAt);
      const row = heat[(d.getUTCDay() + 6) % 7]!;
      row[d.getUTCHours()] = (row[d.getUTCHours()] ?? 0) + 1;
    }
    // visits: sign-ins from their profile, where we have one
    const withLogins = active.filter((x) => (x.prof?.logins ?? 0) > 0);
    const visits = withLogins.reduce((a, x) => a + x.prof!.logins, 0);
    const visitRounds = withLogins.reduce((a, x) => a + (per.get(x.p.id)?.rounds ?? 0), 0);
    const behaviour = {
      active: active.length,
      sessions: withLogins.length ? r1(visits / withLogins.length) : 0,
      roundsPerPlayer: playedN ? Math.round(rounds / playedN) : 0,
      roundsPerSession: visits ? Math.round(visitRounds / visits) : 0,
      gamesTried: playedN ? r1([...per.values()].reduce((a, e) => a + e.games.size, 0) / playedN) : 0,
      multiGame: playedN ? [...per.values()].filter((e) => e.games.size >= 2).length / playedN : null,
      avgBetUsd: rounds ? Math.round((stake / rounds) * 100) / 100 : 0,
      avgDepositUsd: deps.length ? Math.round((deps.reduce((a, x) => a + x.amountUsd, 0) / deps.length) * 100) / 100 : 0,
      deposits: deps.length,
      playedShare: active.length ? active.filter((x) => per.has(x.p.id)).length / active.length : null,
      depositedShare: active.length ? active.filter((x) => (x.prof?.deposits.count ?? 0) > 0 || !!x.p.firstDepositAt).length / active.length : null,
      freeShare: rounds ? freeRounds / rounds : 0,
      favourites: [...topGame].sort((a, z) => z[1] - a[1]).slice(0, 8).map(([gameId, players]) => ({ gameId, players })),
      heat,
    };
    return {
      days,
      happiness,
      basis,
      npsMoe,
      nps: npsScore,
      npsN: nps.length,
      npsSplit: { promoters: nps.filter((v) => v >= 9).length, passives: nps.filter((v) => v >= 7 && v <= 8).length, detractors: nps.filter((v) => v <= 6).length },
      csat,
      csatN: rating.length,
      drivers,
      responses: ans.length,
      chat: { ...chat, avg: chat.avg == null ? null : Math.round(chat.avg * 1000) / 1000 },
      series: dayList.map((d) => {
        const c = chatDay.get(d)!;
        return { day: d, mood: c.n ? Math.round((c.sum / c.n) * 100) / 100 : null, messages: c.n, negative: c.neg, nps: npsOf(npsDay.get(d) ?? []) };
      }),
      topics,
      recentNegative: sorted.filter((x) => x.score <= -0.15).slice(0, 12).map(msg),
      recentPositive: sorted.filter((x) => x.score >= 0.15).slice(0, 8).map(msg),
      unhappy,
      byVip,
      behaviour,
      liveSurveys: surveys.filter((x) => x.status === 'live').length,
    };
  }

  /**
   * Insights → Breakdown: every number split by VIP level, device, country, where players came from or lifecycle
   * stage. Read straight from the records that move money (real-money rounds and completed payments), never
   * estimated. If the period holds more rounds than one read allows, `sampled` says so.
   */
  private bdCache = new Map<string, { at: number; v: unknown }>();
  async breakdown(days = 30, by = 'vip') {
    days = [1, 7, 30, 90].includes(days) ? days : 30;
    by = ['vip', 'device', 'country', 'source', 'stage'].includes(by) ? by : 'vip';
    const key = `${days}|${by}`;
    const hit = this.bdCache.get(key);
    if (hit && this.now() - hit.at < 60_000) return hit.v as Awaited<ReturnType<Platform['breakdownBuild']>>;
    const v = await this.breakdownBuild(days, by as 'vip' | 'device' | 'country' | 'source' | 'stage');
    this.bdCache.set(key, { at: this.now(), v });
    return v;
  }
  private async breakdownBuild(days: number, by: 'vip' | 'device' | 'country' | 'source' | 'stage') {
    const now = this.now();
    const from = now - days * 86_400_000;
    const pool = await this.segPlayers();
    const keep = (id: string) => !this.segSkip.has(id);
    const fx = (await this.settings()).fxToUsd;
    const usdOf = (m: number, c: string) => (m / MICRO) * (fx[c] ?? 1);
    const LIMIT = 1_000_000;
    const rs = (await this.store.list('rounds', { from, limit: LIMIT })) as Round[];
    const pays = ((await this.store.list('payments', { from, limit: 500_000 })) as Payment[]).filter((x) => x.status === 'completed' && keep(x.playerId));
    const sig = ((await this.store.list('cxSignals', { from, limit: 300_000 })) as CxSignal[]).filter((x) => keep(x.playerId));
    const surveys = (await this.settings()).surveys ?? [];
    const npsQ = new Set(surveys.flatMap((sv) => sv.questions.filter((q) => q.type === 'nps').map((q) => `${sv.id}:${q.id}`)));
    const ans = ((await this.store.list('surveyAnswers', { from, limit: 300_000 })) as SurveyAnswer[]).filter((x) => keep(x.playerId));

    type Per = { rounds: number; stake: number; win: number; bets: number[]; games: Map<string, number>; dep: number; depN: number; wd: number };
    const per = new Map<string, Per>();
    const get = (id: string) => per.get(id) ?? (per.set(id, { rounds: 0, stake: 0, win: 0, bets: [], games: new Map(), dep: 0, depN: 0, wd: 0 }), per.get(id)!);
    for (const r of rs) {
      if (r.playMode !== 'real' || !keep(r.playerId)) continue;
      const e = get(r.playerId);
      const st = usdOf(r.stake, r.currency);
      e.rounds++;
      e.stake += st;
      e.win += usdOf(r.win ?? 0, r.currency);
      if (st > 0) e.bets.push(st);
      e.games.set(r.gameId, (e.games.get(r.gameId) ?? 0) + 1);
    }
    for (const x of pays) {
      const e = get(x.playerId);
      if (x.kind === 'deposit') (e.dep += x.amountUsd, e.depN++);
      else e.wd += x.amountUsd;
    }
    const mood = new Map<string, { sum: number; n: number }>();
    for (const x of sig) {
      const m = mood.get(x.playerId) ?? { sum: 0, n: 0 };
      m.sum += x.score;
      m.n++;
      mood.set(x.playerId, m);
    }
    const npsBy = new Map<string, number>();
    for (const a of ans) for (const [qid, v] of Object.entries(a.answers)) if (npsQ.has(`${a.campaignId}:${qid}`) && typeof v === 'number') npsBy.set(a.playerId, v);

    const kindOf = (label: string) => (/iPhone|Android/.test(label) ? 'Phone' : /iPad/.test(label) ? 'Tablet' : label ? 'Computer' : '');
    const groupOf = (x: (typeof pool)[number]): string => {
      const { p, prof } = x;
      if (by === 'vip') return String(prof?.vipLevel ?? 0);
      if (by === 'device') {
        const last = [...(p.sessions ?? [])].sort((a, z) => z.lastAt - a.lastAt)[0]?.device ?? '';
        return kindOf(last) || (prof?.live?.device === 'phone' ? 'Phone' : prof?.live?.device === 'desktop' ? 'Computer' : 'Not known yet');
      }
      if (by === 'country') return (p.country ?? prof?.country ?? '').toUpperCase() || '??';
      if (by === 'source') return p.affiliate ? 'Affiliate' : p.referredBy ? 'Refer-a-Friend' : 'Direct';
      return lifecycle(p, prof, now).stage;
    };
    type G = { players: number; new: number; playing: number; depositors: number; firstDep: number; depN: number; dep: number; wd: number; rounds: number; stake: number; win: number; bets: number[]; games: number; gameCount: Map<string, number>; moodSum: number; moodN: number; nps: number[] };
    const groups = new Map<string, G>();
    const blank = (): G => ({ players: 0, new: 0, playing: 0, depositors: 0, firstDep: 0, depN: 0, dep: 0, wd: 0, rounds: 0, stake: 0, win: 0, bets: [], games: 0, gameCount: new Map(), moodSum: 0, moodN: 0, nps: [] });
    const total = blank();
    for (const x of pool) {
      const e = per.get(x.p.id);
      const seen = Math.max(x.p.lastSeenAt ?? 0, x.prof?.lastActiveAt ?? 0) >= from;
      if (!e && !seen) continue;
      const k = groupOf(x);
      const g = groups.get(k) ?? (groups.set(k, blank()), groups.get(k)!);
      for (const t of [g, total]) {
        t.players++;
        const reg = x.prof?.registeredAt ?? x.p.createdAt;
        if (reg >= from) t.new++;
        if (e?.rounds) (t.playing++, (t.games += e.games.size));
        if (e?.depN) t.depositors++;
        const first = x.prof?.deposits.firstAt ?? x.p.firstDepositAt;
        if (first && first >= from) t.firstDep++;
        if (e) {
          t.depN += e.depN;
          t.dep += e.dep;
          t.wd += e.wd;
          t.rounds += e.rounds;
          t.stake += e.stake;
          t.win += e.win;
          for (const b of e.bets) t.bets.push(b);
          for (const [gid, n] of e.games) t.gameCount.set(gid, (t.gameCount.get(gid) ?? 0) + n);
        }
        const m = mood.get(x.p.id);
        if (m) (t.moodSum += m.sum, (t.moodN += m.n));
        const n = npsBy.get(x.p.id);
        if (n !== undefined) t.nps.push(n);
      }
    }
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const med = (xs: number[]) => {
      if (!xs.length) return null;
      const a = xs.slice().sort((x, z) => x - z);
      const m = a.length >> 1;
      return r2(a.length % 2 ? a[m]! : (a[m - 1]! + a[m]!) / 2);
    };
    const row = (key: string, g: G) => {
      const ggr = g.stake - g.win;
      const nps = g.nps.length ? Math.round(((g.nps.filter((v) => v >= 9).length - g.nps.filter((v) => v <= 6).length) / g.nps.length) * 100) : null;
      return {
        key,
        players: g.players,
        newPlayers: g.new,
        playing: g.playing,
        depositors: g.depositors,
        firstDeposits: g.firstDep,
        conversion: g.players ? g.depositors / g.players : null,
        deposits: g.depN,
        depositUsd: r2(g.dep),
        avgDepositUsd: g.depN ? r2(g.dep / g.depN) : null,
        depositsPerDepositor: g.depositors ? Math.round((g.depN / g.depositors) * 10) / 10 : null,
        depositPerDepositorUsd: g.depositors ? r2(g.dep / g.depositors) : null,
        withdrawUsd: r2(g.wd),
        netDepositUsd: r2(g.dep - g.wd),
        rounds: g.rounds,
        turnoverUsd: r2(g.stake),
        avgBetUsd: g.rounds ? r2(g.stake / g.rounds) : null,
        medianBetUsd: med(g.bets),
        maxBetUsd: g.bets.length ? r2(Math.max(...g.bets)) : null,
        roundsPerPlayer: g.playing ? Math.round(g.rounds / g.playing) : null,
        turnoverPerPlayerUsd: g.playing ? r2(g.stake / g.playing) : null,
        gamesPerPlayer: g.playing ? Math.round((g.games / g.playing) * 10) / 10 : null,
        topGame: [...g.gameCount].sort((a, z) => z[1] - a[1])[0]?.[0] ?? null,
        ggrUsd: r2(ggr),
        holdPct: g.stake ? ggr / g.stake : null,
        ggrPerPlayerUsd: g.players ? r2(ggr / g.players) : null,
        ggrPerDepositorUsd: g.depositors ? r2(ggr / g.depositors) : null,
        mood: g.moodN ? Math.round((g.moodSum / g.moodN + 1) * 50) : null,
        moodMessages: g.moodN,
        nps,
        npsAnswers: g.nps.length,
      };
    };
    const order = (k: string) => (by === 'vip' ? Number(k) : by === 'stage' ? ['new', 'active', 'atRisk', 'lapsed', 'dormant', 'noDeposit'].indexOf(k) : 0);
    const rows = [...groups].map(([k, g]) => row(k, g)).sort((a, z) => (by === 'vip' || by === 'stage' ? order(a.key) - order(z.key) : z.players - a.players || z.turnoverUsd - a.turnoverUsd));
    return {
      days,
      by,
      from,
      to: now,
      rows,
      total: row('Total', total),
      source: { rounds: rs.length, payments: pays.length, sampled: rs.length >= LIMIT, chatMessages: sig.length, surveyAnswers: ans.length },
    };
  }

  /**
   * Insights → Audience: who the players are and what they do. Where they are (country, region, town), what they
   * play and for how long, where they spend their time on the site, how often they come back and where visits end.
   * Play figures come from real-money rounds; time and visits from the lobby's heartbeat (counted since it began).
   */
  private audCache = new Map<number, { at: number; v: unknown }>();
  async audience(days = 30) {
    days = [1, 7, 30, 90].includes(days) ? days : 30;
    const hit = this.audCache.get(days);
    if (hit && this.now() - hit.at < 60_000) return hit.v as Awaited<ReturnType<Platform['audienceBuild']>>;
    const v = await this.audienceBuild(days);
    this.audCache.set(days, { at: this.now(), v });
    return v;
  }
  private async audienceBuild(days: number) {
    const now = this.now();
    const from = now - days * 86_400_000;
    const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
    const fromDay = dayKey(from);
    const pool = await this.segPlayers();
    const keep = (id: string) => !this.segSkip.has(id);
    const fx = (await this.settings()).fxToUsd;
    const rs = (await this.store.list('rounds', { from, limit: 1_000_000 })) as Round[];
    const pays = ((await this.store.list('payments', { from, limit: 500_000 })) as Payment[]).filter((x) => x.status === 'completed' && x.kind === 'deposit' && keep(x.playerId));
    const gameDocs = new Map(((await this.store.list('games', { limit: 1000 })) as { id: string; name: string; mechanic: string; tags?: string[]; volatility?: string }[]).map((g) => [g.id, g]));
    const catOf = (id: string) => {
      const g = gameDocs.get(id);
      if (!g) return 'Other';
      if (g.tags?.includes('scratch')) return 'Scratch cards';
      if (['blackjack', 'roulette', 'craps'].includes(g.mechanic)) return 'Table games';
      if (g.tags?.includes('originals')) return 'Originals';
      return 'Slots';
    };
    // per player: rounds, stake, games and the days they played
    type PP = { rounds: number; stake: number; win: number; games: Map<string, { rounds: number; stake: number; win: number; days: Set<string> }>; days: Set<string>; dep: number };
    const per = new Map<string, PP>();
    const getP = (id: string) => per.get(id) ?? (per.set(id, { rounds: 0, stake: 0, win: 0, games: new Map(), days: new Set(), dep: 0 }), per.get(id)!);
    // players with an account only (a demo's simulated crowd, or a round with no account behind it, isn't audience)
    const known = new Set(pool.map((x) => x.p.id));
    for (const r of rs) {
      if (r.playMode !== 'real' || !known.has(r.playerId)) continue;
      const e = getP(r.playerId);
      const st = (r.stake / MICRO) * (fx[r.currency] ?? 1), wn = ((r.win ?? 0) / MICRO) * (fx[r.currency] ?? 1);
      const d = dayKey(r.createdAt);
      e.rounds++;
      e.stake += st;
      e.win += wn;
      e.days.add(d);
      const g = e.games.get(r.gameId) ?? { rounds: 0, stake: 0, win: 0, days: new Set<string>() };
      g.rounds++;
      g.stake += st;
      g.win += wn;
      g.days.add(d);
      e.games.set(r.gameId, g);
    }
    for (const x of pays) if (known.has(x.playerId)) getP(x.playerId).dep += x.amountUsd;
    const active = pool.filter((x) => per.has(x.p.id) || Math.max(x.p.lastSeenAt ?? 0, x.prof?.lastActiveAt ?? 0) >= from);
    const r2 = (v: number) => Math.round(v * 100) / 100;

    // where: country, then region and town inside it
    const countries = new Map<string, { players: number; depositors: number; depositUsd: number; ggrUsd: number; regions: Map<string, number>; cities: Map<string, number> }>();
    const cities = new Map<string, { city: string; region: string; country: string; players: number; depositUsd: number }>();
    for (const x of active) {
      const cc = (x.p.country ?? x.prof?.country ?? '').toUpperCase() || '??';
      const c = countries.get(cc) ?? (countries.set(cc, { players: 0, depositors: 0, depositUsd: 0, ggrUsd: 0, regions: new Map(), cities: new Map() }), countries.get(cc)!);
      const e = per.get(x.p.id);
      c.players++;
      if (e?.dep) (c.depositors++, (c.depositUsd += e.dep));
      if (e) c.ggrUsd += e.stake - e.win;
      const region = x.prof?.region ?? '';
      const city = x.prof?.city ?? '';
      if (region) c.regions.set(region, (c.regions.get(region) ?? 0) + 1);
      if (city) {
        const k = `${cc}|${region}|${city}`;
        const ct = cities.get(k) ?? { city, region, country: cc, players: 0, depositUsd: 0 };
        ct.players++;
        ct.depositUsd += e?.dep ?? 0;
        cities.set(k, ct);
      }
    }
    const located = active.filter((x) => x.prof?.city).length;

    // games: who plays what, how much, for how long, and whether they come back to it
    const gameRows = new Map<string, { players: number; rounds: number; stake: number; win: number; back: number; ms: number }>();
    for (const [, e] of per) for (const [gid, g] of e.games) {
      const row = gameRows.get(gid) ?? { players: 0, rounds: 0, stake: 0, win: 0, back: 0, ms: 0 };
      row.players++;
      row.rounds += g.rounds;
      row.stake += g.stake;
      row.win += g.win;
      if (g.days.size >= 2) row.back++;
      gameRows.set(gid, row);
    }
    // time on the site, from the heartbeat: by area and by game
    const areaMs = new Map<string, number>();
    let totalMs = 0;
    const timePlayers = new Set<string>();
    const activeDays = new Map<string, Set<string>>();
    let visits = 0, visitMs = 0;
    const exits = new Map<string, number>();
    for (const x of active) {
      for (const [d, m] of Object.entries(x.prof?.time ?? {})) {
        if (d < fromDay) continue;
        for (const [a, ms] of Object.entries(m)) {
          totalMs += ms;
          timePlayers.add(x.p.id);
          if (a.startsWith('game:')) {
            const gid = a.slice(5);
            const row = gameRows.get(gid);
            if (row) row.ms += ms;
            areaMs.set('In games', (areaMs.get('In games') ?? 0) + ms);
          } else {
            const v = a.slice(5);
            const label = v === 'lobby' || v === 'home' ? 'Home' : v === 'casino' || v === 'slots' ? 'Casino lobby' : v === 'originals' ? 'Originals lobby' : ['promos', 'races', 'tournaments', 'challenges'].includes(v) ? 'Promotions & tournaments' : ['vip', 'rewards', 'missions'].includes(v) ? 'VIP & rewards' : ['settings', 'wallet', 'cashier', 'account'].includes(v) ? 'Account & cashier' : v === 'packs' ? 'Booster packs' : 'Other pages';
            areaMs.set(label, (areaMs.get(label) ?? 0) + ms);
          }
        }
        const set = activeDays.get(x.p.id) ?? new Set<string>();
        set.add(d);
        activeDays.set(x.p.id, set);
      }
      for (const [d, v] of Object.entries(x.prof?.visitDays ?? {})) if (d >= fromDay) (visits += v.n, (visitMs += v.ms));
      for (const [a, n] of Object.entries(x.prof?.exits ?? {})) {
        const label = a.startsWith('game:') ? `In ${gameDocs.get(a.slice(5))?.name ?? 'a game'}` : a.slice(5) === 'lobby' ? 'Home' : a.slice(5);
        exits.set(label, (exits.get(label) ?? 0) + n);
      }
      // play days count as active days too (for players before the heartbeat began)
      const pd = per.get(x.p.id)?.days;
      if (pd) {
        const set = activeDays.get(x.p.id) ?? new Set<string>();
        for (const d of pd) set.add(d);
        activeDays.set(x.p.id, set);
      }
    }
    // how often they come back: active days in the period, and the gap between them
    const freqB: [string, number, number][] = [['1 day', 1, 1], ['2–3 days', 2, 3], ['4–7 days', 4, 7], ['8–14 days', 8, 14], ['15+ days', 15, 999]];
    const freq = freqB.map(([label]) => ({ label, players: 0 }));
    const gaps: number[] = [];
    for (const [, set] of activeDays) {
      const n = set.size;
      const i = freqB.findIndex(([, lo, hi]) => n >= lo && n <= hi);
      if (i >= 0) freq[i]!.players++;
      const ds = [...set].sort().map((d) => Date.parse(d));
      for (let k = 1; k < ds.length; k++) gaps.push((ds[k]! - ds[k - 1]!) / 86_400_000);
    }
    gaps.sort((a, z) => a - z);
    const cats = new Map<string, { players: Set<string>; rounds: number; stake: number; ms: number }>();
    for (const [pid, e] of per) for (const [gid, g] of e.games) {
      const c = cats.get(catOf(gid)) ?? (cats.set(catOf(gid), { players: new Set(), rounds: 0, stake: 0, ms: 0 }), cats.get(catOf(gid))!);
      c.players.add(pid);
      c.rounds += g.rounds;
      c.stake += g.stake;
    }
    for (const [gid, row] of gameRows) {
      const c = cats.get(catOf(gid));
      if (c) c.ms += row.ms;
    }
    const playing = per.size || 1;
    return {
      days,
      active: active.length,
      where: {
        located,
        countries: [...countries].map(([cc, c]) => ({ country: cc, players: c.players, depositors: c.depositors, depositUsd: r2(c.depositUsd), ggrUsd: r2(c.ggrUsd), regions: [...c.regions].sort((a, z) => z[1] - a[1]).slice(0, 6).map(([region, players]) => ({ region, players })) })).sort((a, z) => z.players - a.players).slice(0, 60),
        cities: [...cities.values()].sort((a, z) => z.players - a.players || z.depositUsd - a.depositUsd).slice(0, 25).map((c) => ({ ...c, depositUsd: r2(c.depositUsd) })),
      },
      games: [...gameRows].map(([gid, g]) => ({ gameId: gid, name: gameDocs.get(gid)?.name ?? gid, category: catOf(gid), volatility: gameDocs.get(gid)?.volatility ?? '', players: g.players, share: g.players / playing, rounds: g.rounds, turnoverUsd: r2(g.stake), ggrUsd: r2(g.stake - g.win), avgBetUsd: g.rounds ? r2(g.stake / g.rounds) : 0, returnRate: g.players ? g.back / g.players : null, minutes: Math.round(g.ms / 60_000), minutesPerPlayer: g.players && g.ms ? Math.round((g.ms / 60_000 / g.players) * 10) / 10 : null })).sort((a, z) => z.players - a.players || z.turnoverUsd - a.turnoverUsd),
      categories: [...cats].map(([k, c]) => ({ category: k, players: c.players.size, share: c.players.size / playing, rounds: c.rounds, turnoverUsd: r2(c.stake), minutes: Math.round(c.ms / 60_000) })).sort((a, z) => z.turnoverUsd - a.turnoverUsd),
      time: {
        players: timePlayers.size,
        hours: Math.round(totalMs / 3_600_000),
        minutesPerPlayerDay: timePlayers.size ? Math.round((totalMs / 60_000 / Math.max(1, [...activeDays.values()].reduce((a, s2) => a + s2.size, 0))) * 10) / 10 : null,
        areas: [...areaMs].map(([label, ms]) => ({ label, minutes: Math.round(ms / 60_000), share: totalMs ? ms / totalMs : 0 })).sort((a, z) => z.minutes - a.minutes),
      },
      visits: {
        count: visits,
        avgMinutes: visits ? Math.round((visitMs / visits / 60_000) * 10) / 10 : null,
        perPlayer: active.length && visits ? Math.round((visits / active.length) * 10) / 10 : null,
        frequency: freq,
        gapDays: gaps.length ? Math.round(gaps[gaps.length >> 1]! * 10) / 10 : null,
        exits: [...exits].map(([label, n]) => ({ label, visits: n })).sort((a, z) => z.visits - a.visits).slice(0, 10),
      },
      source: { rounds: rs.length, sampled: rs.length >= 1_000_000 },
    };
  }

  /**
   * A stat, opened up: its trend by day, how it splits by VIP level, device, country and where players came from,
   * the spread behind an average (deposit sizes, bet sizes…), and the players who make it. From the same records as
   * Breakdown.
   */
  async deepDive(metric: string, days = 30) {
    days = [1, 7, 30, 90].includes(days) ? days : 30;
    const M: Record<string, { field: string; label: string; fmt: 'usd' | 'usd2' | 'num' | 'pct'; dist?: 'deposit' | 'bet' | 'rounds' | 'games' }> = {
      deposits: { field: 'depositUsd', label: 'Deposited', fmt: 'usd' },
      avgDeposit: { field: 'avgDepositUsd', label: 'Average deposit', fmt: 'usd2', dist: 'deposit' },
      avgBet: { field: 'avgBetUsd', label: 'Average bet', fmt: 'usd2', dist: 'bet' },
      turnover: { field: 'turnoverUsd', label: 'Turnover', fmt: 'usd' },
      ggr: { field: 'ggrUsd', label: 'GGR', fmt: 'usd' },
      active: { field: 'players', label: 'Active players', fmt: 'num' },
      depositors: { field: 'depositors', label: 'Depositors', fmt: 'num' },
      conversion: { field: 'conversion', label: 'Converted', fmt: 'pct' },
      firstDeposits: { field: 'firstDeposits', label: 'First deposits', fmt: 'num' },
      newPlayers: { field: 'newPlayers', label: 'New players', fmt: 'num' },
      rounds: { field: 'roundsPerPlayer', label: 'Rounds per player', fmt: 'num', dist: 'rounds' },
      games: { field: 'gamesPerPlayer', label: 'Games per player', fmt: 'num', dist: 'games' },
      netDeposits: { field: 'netDepositUsd', label: 'Net deposits', fmt: 'usd' },
    };
    const m = M[metric];
    if (!m) throw new PlatformError('BAD_REQUEST', 'Unknown stat');
    const splits: Record<string, { key: string; value: number | null; players: number }[]> = {};
    for (const by of ['vip', 'device', 'source', 'country'] as const) {
      const b = await this.breakdown(days, by);
      splits[by] = b.rows.map((r) => ({ key: r.key, value: (r as unknown as Record<string, number | null>)[m.field] ?? null, players: r.players })).slice(0, by === 'country' ? 12 : 20);
    }
    // the trend by day, and the spread and the players behind it, from the rounds and payments themselves
    const now = this.now();
    const from = now - days * 86_400_000;
    const pool = await this.segPlayers();
    const known = new Map(pool.map((x) => [x.p.id, x]));
    const fx = (await this.settings()).fxToUsd;
    const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
    const dayList = Array.from({ length: days }, (_, i) => dayKey(now - (days - 1 - i) * 86_400_000));
    const byDay = new Map(dayList.map((d) => [d, { dep: 0, depN: 0, stake: 0, win: 0, rounds: 0, players: new Set<string>(), depositors: new Set<string>(), first: 0, newP: 0, wd: 0, games: new Map<string, Set<string>>() }]));
    const per = new Map<string, { dep: number; depN: number; stake: number; win: number; rounds: number; games: Set<string> }>();
    const P = (id: string) => per.get(id) ?? (per.set(id, { dep: 0, depN: 0, stake: 0, win: 0, rounds: 0, games: new Set() }), per.get(id)!);
    const bets: number[] = [], deps: number[] = [];
    const rs = (await this.store.list('rounds', { from, limit: 1_000_000 })) as Round[];
    for (const r of rs) {
      if (r.playMode !== 'real' || !known.has(r.playerId)) continue;
      const st = (r.stake / MICRO) * (fx[r.currency] ?? 1), wn = ((r.win ?? 0) / MICRO) * (fx[r.currency] ?? 1);
      const d = byDay.get(dayKey(r.createdAt));
      if (d) (d.stake += st, (d.win += wn), d.rounds++, d.players.add(r.playerId));
      const e = P(r.playerId);
      e.stake += st;
      e.win += wn;
      e.rounds++;
      e.games.add(r.gameId);
      if (st > 0) bets.push(st);
    }
    const pays = ((await this.store.list('payments', { from, limit: 500_000 })) as Payment[]).filter((x) => x.status === 'completed' && known.has(x.playerId));
    for (const x of pays) {
      const d = byDay.get(dayKey(x.completedAt ?? x.createdAt));
      if (x.kind === 'deposit') {
        deps.push(x.amountUsd);
        const e = P(x.playerId);
        e.dep += x.amountUsd;
        e.depN++;
        if (d) (d.dep += x.amountUsd, d.depN++, d.depositors.add(x.playerId));
      } else if (d) d.wd += x.amountUsd;
    }
    for (const x of pool) {
      const reg = x.prof?.registeredAt ?? x.p.createdAt;
      const d = byDay.get(dayKey(reg));
      if (d && reg >= from) d.newP++;
      const fd = x.prof?.deposits.firstAt ?? x.p.firstDepositAt;
      const d2 = fd ? byDay.get(dayKey(fd)) : undefined;
      if (d2 && fd! >= from) d2.first++;
    }
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const series = dayList.map((day) => {
      const d = byDay.get(day)!;
      const v: Record<string, number | null> = {
        deposits: d.dep, avgDeposit: d.depN ? d.dep / d.depN : null, avgBet: d.rounds ? d.stake / d.rounds : null, turnover: d.stake, ggr: d.stake - d.win,
        active: d.players.size, depositors: d.depositors.size, conversion: d.players.size ? d.depositors.size / d.players.size : null, firstDeposits: d.first, newPlayers: d.newP,
        rounds: d.players.size ? d.rounds / d.players.size : null, games: null, netDeposits: d.dep - d.wd,
      };
      const val = v[metric];
      return { day, value: val == null ? null : m.fmt === 'pct' ? val : r2(val) };
    });
    // the spread behind an average
    const bucket = (xs: number[], edges: number[], label: (lo: number, hi: number) => string) => edges.map((lo, i) => {
      const hi = edges[i + 1] ?? Infinity;
      return { label: label(lo, hi), count: xs.filter((x) => x >= lo && x < hi).length };
    });
    const money = (lo: number, hi: number) => (hi === Infinity ? `$${lo.toLocaleString('en-US')}+` : `$${lo.toLocaleString('en-US')}–${hi.toLocaleString('en-US')}`);
    const dist = m.dist === 'deposit' ? bucket(deps, [0, 20, 50, 100, 250, 500, 1000, 5000], money)
      : m.dist === 'bet' ? bucket(bets, [0, 0.5, 1, 2, 5, 10, 25, 100, 500], money)
      : m.dist === 'rounds' ? bucket([...per.values()].filter((e) => e.rounds).map((e) => e.rounds), [1, 10, 50, 100, 500, 1000, 5000], (lo, hi) => (hi === Infinity ? `${lo}+` : `${lo}–${hi - 1}`))
      : m.dist === 'games' ? bucket([...per.values()].filter((e) => e.rounds).map((e) => e.games.size), [1, 2, 3, 5, 8], (lo, hi) => (hi === Infinity ? `${lo}+ games` : hi - lo === 1 ? `${lo} game${lo === 1 ? '' : 's'}` : `${lo}–${hi - 1} games`))
      : null;
    // the players who make the number
    const valueOf = (e: { dep: number; depN: number; stake: number; win: number; rounds: number; games: Set<string> }) =>
      metric === 'deposits' || metric === 'netDeposits' || metric === 'depositors' || metric === 'firstDeposits' || metric === 'conversion' ? e.dep
      : metric === 'avgDeposit' ? (e.depN ? e.dep / e.depN : 0)
      : metric === 'avgBet' ? (e.rounds ? e.stake / e.rounds : 0)
      : metric === 'ggr' ? e.stake - e.win
      : metric === 'games' ? e.games.size
      : metric === 'rounds' || metric === 'active' ? e.rounds
      : e.stake;
    const top = [...per].map(([id, e]) => ({ playerId: id, name: known.get(id)?.p.name ?? id.split(':').pop() ?? id, value: r2(valueOf(e)), depositUsd: r2(e.dep), turnoverUsd: r2(e.stake), rounds: e.rounds, vipLevel: known.get(id)?.prof?.vipLevel ?? 0 })).filter((x) => x.value).sort((a, z) => z.value - a.value).slice(0, 10);
    const total = (await this.breakdown(days, 'vip')).total as unknown as Record<string, number | null>;
    return { metric, label: m.label, fmt: m.fmt, days, value: total[m.field] ?? null, series, splits, dist, top, bottom: metric === 'ggr' ? [...per].map(([id, e]) => ({ playerId: id, name: known.get(id)?.p.name ?? id, value: r2(e.stake - e.win) })).filter((x) => x.value < 0).sort((a, z) => a.value - z.value).slice(0, 5) : [] };
  }

  /** surveys with how many players they're aimed at and how many answered */
  async surveys() {
    const list = (await this.settings()).surveys ?? [];
    const segs = await this.segmentsWithCounts();
    return {
      total: segs.total,
      surveys: await Promise.all(
        list
          .slice()
          .sort((a, z) => z.createdAt - a.createdAt)
          .map(async (sv) => ({ ...sv, target: sv.segmentId ? segs.segments.find((x) => x.id === sv.segmentId)?.count ?? 0 : segs.total, segmentName: sv.segmentId ? segs.segments.find((x) => x.id === sv.segmentId)?.name ?? 'Deleted segment' : 'Everyone with an account', answers: await this.store.count('surveyAnswers', { where: { campaignId: sv.id } as Partial<SurveyAnswer> }) })),
      ),
    };
  }
  /**
   * Survey words go to players as if from the casino, so a hijacked staff account must not be able to use one for
   * phishing: no links, emails, phone numbers or wallet addresses (the chat filter), and nothing asking for
   * passwords, codes, card or bank details, seed phrases or for money to be sent somewhere.
   */
  private screenSurveyText(text: string, where: string) {
    if (!text) return;
    const v = screenChat(text, { ...DEFAULT_CHAT_RULES, maxLen: 300, maxMentions: 0 });
    if (v.verdict === 'block') throw new PlatformError('BAD_REQUEST', `${where}: ${String(v.reason ?? 'not allowed').replace(/ in chat/g, ' in surveys').replace('so it wasn’t sent', 'so it can’t be used')}`);
    if (/\b(pass ?words?|pass ?codes?|pins?|2fa|otp|one[- ]time code|verification code|security code|auth(entication)? code|log ?in details|sign[- ]in details|card (number|details)|cvv|cvc|expiry date|bank (details|account)|account number|iban|sort code|routing number|seed phrase|recovery phrase|secret phrase|private key|mnemonic|social security|ssn|passport number)\b/i.test(text))
      throw new PlatformError('BAD_REQUEST', `${where}: surveys can’t ask for passwords, codes, card or bank details, seed phrases or ID numbers. Players are told we never ask for these.`);
    if (/\b(send|transfer|move)\b[^?]{0,40}\b(btc|eth|usdt|usdc|sol|ltc|doge|crypto|coins?|tokens?|funds|money)\b/i.test(text) || /\b(to|into)\s+(this|our|my|that|the following)\s+(wallet|address)\b/i.test(text))
      throw new PlatformError('BAD_REQUEST', `${where}: surveys can’t ask players to send money anywhere.`);
  }
  async saveSurvey(input: Partial<Survey>, actor: string) {
    const cur = await this.settings();
    const list = [...(cur.surveys ?? [])];
    const i = input.id ? list.findIndex((x) => x.id === input.id) : -1;
    const prev = i >= 0 ? list[i] : undefined;
    if (prev && prev.status !== 'draft') throw new PlatformError('BAD_REQUEST', 'A survey that’s been sent can’t be changed (its answers would no longer match). Close it and make a new one.');
    const title = String(input.title ?? '').trim().slice(0, 80);
    if (!title) throw new PlatformError('BAD_REQUEST', 'Give the survey a title');
    const qs = Array.isArray(input.questions) ? input.questions : [];
    if (!qs.length) throw new PlatformError('BAD_REQUEST', 'Add at least one question');
    if (qs.length > 20) throw new PlatformError('BAD_REQUEST', 'Keep it to 20 questions or fewer (follow-ups included): long surveys don’t get finished');
    const TYPES = ['nps', 'rating', 'choice', 'multi', 'text'];
    const questions: SurveyQ[] = qs.map((q, n) => {
      const type = String(q?.type ?? '') as SurveyQ['type'];
      if (!TYPES.includes(type)) throw new PlatformError('BAD_REQUEST', `Question ${n + 1}: pick a type`);
      const text = String(q?.text ?? '').trim().slice(0, 200);
      if (!text) throw new PlatformError('BAD_REQUEST', `Question ${n + 1}: write the question`);
      const out: SurveyQ = { id: String(q?.id || randomId('q_')).slice(0, 24), type, text, required: q?.required !== false };
      if (type === 'rating' && q?.topic && q.topic in TOPICS) out.topic = q.topic;
      this.screenSurveyText(text, `Question ${n + 1}`);
      if (type === 'choice' || type === 'multi') {
        const ch = [...new Set((Array.isArray(q?.choices) ? q.choices : []).map((c) => String(c).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60)).filter(Boolean))];
        if (ch.length < 2) throw new PlatformError('BAD_REQUEST', `Question ${n + 1}: give at least two answers to choose from`);
        ch.forEach((c) => this.screenSurveyText(c, `Question ${n + 1}, answer “${c}”`));
        out.choices = ch.slice(0, 8);
      }
      return out;
    });
    // follow-ups point back at an earlier one-choice question and one of its answers
    questions.forEach((q, n) => {
      const raw = (qs[n] as { showIf?: { q?: string; is?: string } }).showIf;
      if (!raw?.q) return;
      const ref = questions.slice(0, n).find((x) => x.id === raw.q);
      if (!ref || ref.type !== 'choice' || !ref.choices?.includes(String(raw.is))) throw new PlatformError('BAD_REQUEST', `Question ${n + 1}: it follows up an answer that isn’t there any more. Pick the question and answer again.`);
      q.showIf = { q: ref.id, is: String(raw.is) };
    });
    this.screenSurveyText(title, 'Title');
    this.screenSurveyText(String(input.intro ?? '').trim(), 'Intro');
    const rewardUsd = Number(input.rewardUsd ?? 0);
    if (!(rewardUsd >= 0 && rewardUsd <= 50)) throw new PlatformError('BAD_REQUEST', 'Thank-you reward: $0 to $50');
    const segmentId = input.segmentId ? String(input.segmentId) : undefined;
    if (segmentId && !(cur.segments ?? []).some((x) => x.id === segmentId)) throw new PlatformError('BAD_REQUEST', 'That segment no longer exists');
    let rewardSpins: Survey['rewardSpins'];
    if (input.rewardSpins && input.rewardSpins.count) {
      const r = input.rewardSpins;
      const g = (await this.store.get('games', String(r.gameId ?? ''))) as { id: string; status?: string } | undefined;
      if (!g || g.status === 'disabled') throw new PlatformError('BAD_REQUEST', 'Pick a game for the free spins');
      const count = Math.floor(Number(r.count)), betUsd = Number(r.betUsd), days = Math.floor(Number(r.days ?? 7));
      if (!(count >= 1 && count <= 100)) throw new PlatformError('BAD_REQUEST', 'Free spins: 1 to 100');
      if (!(betUsd >= 0.01 && betUsd <= 5)) throw new PlatformError('BAD_REQUEST', 'Value of each spin: $0.01 to $5');
      rewardSpins = { gameId: g.id, count, betUsd, days: Math.min(30, Math.max(1, days)) };
    }
    const sv: Survey = { ...(prev ?? { id: randomId('sv_'), createdAt: this.now(), by: actor, status: 'draft' as const }), title, intro: String(input.intro ?? '').trim().slice(0, 240) || undefined, questions, segmentId, rewardUsd: rewardUsd ? Math.round(rewardUsd * 100) / 100 : undefined, rewardSpins, updatedAt: this.now() };
    if (i >= 0) list[i] = sv;
    else list.push(sv);
    await this.store.put('settings', { ...cur, surveys: list, id: 'global' });
    await this.audit(actor, i >= 0 ? 'survey.update' : 'survey.create', sv.id, { title });
    return sv;
  }
  async setSurveyStatus(id: string, status: string, actor: string, canPay = false) {
    if (!['live', 'closed'].includes(status)) throw new PlatformError('BAD_REQUEST', 'status');
    const cur = await this.settings();
    const sv = (cur.surveys ?? []).find((x) => x.id === id);
    if (!sv) throw new PlatformError('NOT_FOUND', 'survey');
    // a survey that pays a reward moves money: only staff who can adjust balances (owner, admin) may send it
    if (status === 'live' && (sv.rewardUsd || sv.rewardSpins) && !canPay) throw new PlatformError('FORBIDDEN', 'This survey pays a thank-you reward, so an owner or admin has to send it.');
    // the words are checked again on send, in case the rules have tightened since it was saved
    if (status === 'live') {
      this.screenSurveyText(sv.title, 'Title');
      if (sv.intro) this.screenSurveyText(sv.intro, 'Intro');
      sv.questions.forEach((q, n) => (this.screenSurveyText(q.text, `Question ${n + 1}`), (q.choices ?? []).forEach((c) => this.screenSurveyText(c, `Question ${n + 1}`))));
    }
    const next: Survey = { ...sv, status: status as Survey['status'], ...(status === 'live' ? { sentAt: sv.sentAt ?? this.now(), closedAt: undefined } : { closedAt: this.now() }) };
    await this.store.put('settings', { ...cur, surveys: (cur.surveys ?? []).map((x) => (x.id === id ? next : x)), id: 'global' });
    await this.audit(actor, status === 'live' ? 'survey.send' : 'survey.close', id, { title: sv.title });
    // every survey going live is announced to the alert channels, so a send nobody expected is seen at once
    if (status === 'live') {
      const target = (await this.surveys()).surveys.find((x) => x.id === id)?.target ?? 0;
      await this.raiseAlert({ id: `survey:${id}:${this.now()}`, rule: 'surveySent', level: 'info', area: 'Marketing', title: `Survey “${sv.title}” sent by ${actor}`, detail: `${target.toLocaleString('en-US')} players will see it in the lobby${sv.rewardUsd ? `, with a $${sv.rewardUsd} thank-you (up to $${(sv.rewardUsd * target).toLocaleString('en-US')} in total)` : ''}${sv.rewardSpins ? `, with ${sv.rewardSpins.count} free spins at $${sv.rewardSpins.betUsd}` : ''}. Not expected? Close it in Insights → Player experience → Surveys.`, link: '#/cx/surveys' }).catch(() => undefined);
    }
    return next;
  }
  async deleteSurvey(id: string, actor: string) {
    const cur = await this.settings();
    const sv = (cur.surveys ?? []).find((x) => x.id === id);
    if (!sv) throw new PlatformError('NOT_FOUND', 'survey');
    if (sv.status !== 'draft') throw new PlatformError('BAD_REQUEST', 'Only drafts can be deleted; close a sent survey instead, so its answers stay');
    await this.store.put('settings', { ...cur, surveys: (cur.surveys ?? []).filter((x) => x.id !== id), id: 'global' });
    await this.audit(actor, 'survey.delete', id, { title: sv.title });
    return { ok: true };
  }
  /** a survey's results: per question (NPS, ratings, choices, written answers with their mood) */
  async surveyResults(id: string) {
    const sv = ((await this.settings()).surveys ?? []).find((x) => x.id === id);
    if (!sv) throw new PlatformError('NOT_FOUND', 'survey');
    const ans = ((await this.store.list('surveyAnswers', { where: { campaignId: id } as Partial<SurveyAnswer>, limit: 300_000 })) as SurveyAnswer[]).sort((a, z) => z.at - a.at);
    const names = new Map((await this.segPlayers()).map((x) => [x.p.id, x.p.name ?? x.p.externalId]));
    const row = (await this.surveys()).surveys.find((x) => x.id === id);
    const target = row?.target ?? 0;
    const questions = sv.questions.map((q) => {
      const vals = ans.map((a) => a.answers[q.id]).filter((v) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length));
      if (q.type === 'nps') {
        const xs = vals.filter((v): v is number => typeof v === 'number');
        const dist = Array(11).fill(0) as number[];
        xs.forEach((v) => dist[v]!++);
        const pro = xs.filter((v) => v >= 9).length, det = xs.filter((v) => v <= 6).length;
        return { ...q, n: xs.length, nps: xs.length ? Math.round(((pro - det) / xs.length) * 100) : null, promoters: pro, passives: xs.length - pro - det, detractors: det, dist };
      }
      if (q.type === 'rating') {
        const xs = vals.filter((v): v is number => typeof v === 'number');
        const dist = Array(5).fill(0) as number[];
        xs.forEach((v) => dist[v - 1]!++);
        return { ...q, n: xs.length, avg: xs.length ? Math.round((xs.reduce((a, v) => a + v, 0) / xs.length) * 100) / 100 : null, csat: xs.length ? xs.filter((v) => v >= 4).length / xs.length : null, dist };
      }
      if (q.type === 'choice' || q.type === 'multi') {
        const counts = (q.choices ?? []).map((c) => ({ choice: c, n: vals.filter((v) => (Array.isArray(v) ? v.includes(c) : v === c)).length }));
        return { ...q, n: vals.length, counts };
      }
      const texts = ans.filter((a) => typeof a.answers[q.id] === 'string' && a.answers[q.id]).map((a) => {
        const t = String(a.answers[q.id]);
        return { at: a.at, playerId: a.playerId, name: names.get(a.playerId) ?? a.playerId.split(':').pop(), text: t, score: sentiment(t).score };
      });
      return { ...q, n: texts.length, avgMood: texts.length ? Math.round((texts.reduce((a, x) => a + x.score, 0) / texts.length) * 100) / 100 : null, texts: texts.slice(0, 100) };
    });
    return { survey: { ...sv, segmentName: row?.segmentName ?? 'Everyone with an account' }, answers: ans.length, target, rate: target ? ans.length / target : null, questions };
  }

  /**
   * The Beta feedback survey, opened from the Beta tag next to the logo: always there for signed-in players, answered as
   * often as they like (once an hour). It sits in Marketing → Surveys like any other, so staff can change its questions
   * and read the answers; made with these questions the first time it's asked for.
   */
  async feedbackSurvey(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`).catch(() => null);
    if (!p || p.blocked) throw new PlatformError('FORBIDDEN', 'Sign in to send us feedback');
    const cur = await this.settings();
    let sv = (cur.surveys ?? []).find((x) => x.id === BETA_SURVEY);
    if (!sv) {
      sv = {
        id: BETA_SURVEY, title: 'How’s the Beta?', intro: 'You’re one of the first to play Raw Casino. Tell us what works and what doesn’t: it takes a minute, and we read every answer.', onDemand: true, status: 'live', createdAt: this.now(), sentAt: this.now(), by: 'system',
        questions: [
          { id: 'q1', type: 'rating', text: 'How’s Raw Casino so far?', required: true, topic: 'site' },
          { id: 'q2', type: 'multi', text: 'What should we improve first?', choices: ['Games', 'Speed', 'Rewards and bonuses', 'Design', 'Deposits and withdrawals', 'Something else'], required: false },
          { id: 'q3', type: 'text', text: 'Anything broken, confusing or missing? Tell us', required: false },
        ],
      };
      await this.updateSettings({ surveys: [...(cur.surveys ?? []), sv] }, 'system');
    }
    if (sv.status !== 'live') throw new PlatformError('BAD_REQUEST', 'Feedback is closed for now. Thanks for checking!');
    return { id: sv.id, title: sv.title, intro: sv.intro ?? null, questions: sv.questions, rewardUsd: 0, rewardSpins: null, rewardNote: null };
  }
  /** the survey to show this player now, if any: live, aimed at them, not answered and not put off in the last 3 days */
  async mySurvey(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`).catch(() => null);
    // staff test accounts see surveys too (to check them), but their answers stay out of the reports and aren't paid
    if (!p || p.blocked) return null;
    const live = ((await this.settings()).surveys ?? []).filter((x) => x.status === 'live' && !x.onDemand);
    if (!live.length) return null;
    const prof = (await this.store.get('profiles', p.id)) as PlayerProfile | undefined;
    const facts = segFacts(p, prof, this.now());
    const segs = (await this.settings()).segments ?? [];
    for (const sv of live.sort((a, z) => (a.sentAt ?? 0) - (z.sentAt ?? 0))) {
      const seen = p.cx?.surveys?.[sv.id];
      if (seen?.done || (seen && this.now() - seen.at < 3 * 86_400_000)) continue;
      const seg = sv.segmentId ? segs.find((x) => x.id === sv.segmentId) : null;
      if (sv.segmentId && (!seg || !segMatch(seg, facts))) continue;
      // whether the thank-you will be paid: test accounts never; an unconfirmed email holds it until it's confirmed
      const rewardNote = !sv.rewardUsd && !sv.rewardSpins ? null : p.test ? 'test' : p.email && !p.verified ? 'confirm' : null;
      return { id: sv.id, title: sv.title, intro: sv.intro ?? null, questions: sv.questions, rewardUsd: sv.rewardUsd ?? 0, rewardSpins: sv.rewardSpins ? { count: sv.rewardSpins.count, gameId: sv.rewardSpins.gameId } : null, rewardNote };
    }
    return null;
  }
  /** "not now": the survey comes back in three days */
  async laterSurvey(operatorId: string, externalId: string, id: string) {
    return this.withLock(`cx:${operatorId}:${externalId}`, async () => {
      const p = await this.player(`${operatorId}:${externalId}`);
      p.cx = { ...(p.cx ?? {}), surveys: { ...(p.cx?.surveys ?? {}), [String(id).slice(0, 40)]: { at: this.now(), done: false } } };
      await this.store.put('players', p);
      return { ok: true };
    });
  }
  async answerSurvey(operatorId: string, externalId: string, id: string, input: Record<string, unknown>) {
    return this.withLock(`cx:${operatorId}:${externalId}`, async () => {
      const p = await this.player(`${operatorId}:${externalId}`);
      const sv = ((await this.settings()).surveys ?? []).find((x) => x.id === id && x.status === 'live');
      if (!sv) throw new PlatformError('BAD_REQUEST', 'This survey has closed. Thanks anyway!');
      if (p.blocked) throw new PlatformError('FORBIDDEN', 'This survey isn’t for this account.');
      // only players the survey is aimed at may answer it, even by calling the API directly
      const profNow = (await this.store.get('profiles', p.id)) as PlayerProfile | undefined;
      if (sv.segmentId) {
        const seg = ((await this.settings()).segments ?? []).find((x) => x.id === sv.segmentId);
        if (!seg || !segMatch(seg, segFacts(p, profNow, this.now()))) throw new PlatformError('FORBIDDEN', 'This survey isn’t for this account.');
      }
      // feedback they open themselves can be sent again (once an hour); a sent survey is answered once
      const last = p.cx?.surveys?.[sv.id];
      if (sv.onDemand && last?.done && this.now() - last.at < 3_600_000) throw new PlatformError('RATE_LIMITED', 'Thanks, we’ve got your feedback. You can send more in an hour.');
      const aid = sv.onDemand ? `${sv.id}:${p.id}:${this.now()}` : `${sv.id}:${p.id}`;
      if (!sv.onDemand && (p.cx?.surveys?.[sv.id]?.done || (await this.store.get('surveyAnswers', aid)))) throw new PlatformError('BAD_REQUEST', 'You’ve already answered this one. Thank you!');
      const answers: SurveyAnswer['answers'] = {};
      for (const q of sv.questions) {
        // a follow-up whose condition wasn't met isn't asked, so isn't required (and any answer to it is dropped)
        if (q.showIf && answers[q.showIf.q] !== q.showIf.is) continue;
        const v = (input ?? {})[q.id];
        const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
        if (empty) {
          if (q.required) throw new PlatformError('BAD_REQUEST', `Please answer: ${q.text}`);
          continue;
        }
        if (q.type === 'nps' || q.type === 'rating') {
          const n = Number(v), max = q.type === 'nps' ? 10 : 5, min = q.type === 'nps' ? 0 : 1;
          if (!Number.isInteger(n) || n < min || n > max) throw new PlatformError('BAD_REQUEST', `Pick ${min} to ${max} for: ${q.text}`);
          answers[q.id] = n;
        } else if (q.type === 'choice') {
          if (!q.choices?.includes(String(v))) throw new PlatformError('BAD_REQUEST', `Pick one of the answers for: ${q.text}`);
          answers[q.id] = String(v);
        } else if (q.type === 'multi') {
          const list = (Array.isArray(v) ? v : [v]).map(String).filter((c) => q.choices?.includes(c));
          if (!list.length) throw new PlatformError('BAD_REQUEST', `Pick at least one answer for: ${q.text}`);
          answers[q.id] = [...new Set(list)];
        } else answers[q.id] = String(v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000);
      }
      const words = sv.questions.filter((q) => q.type === 'text' && answers[q.id]).map((q) => String(answers[q.id])).join('. ');
      const prof = profNow;
      const rec: SurveyAnswer = { id: aid, campaignId: sv.id, playerId: p.id, operatorId: p.operatorId, at: this.now(), answers, vipLevel: prof?.vipLevel ?? 0, ...(words ? { textScore: sentiment(words).score } : {}) };
      await this.store.put('surveyAnswers', rec);
      // their latest scores, shown on their Player 360 and used by segments later
      const npsQ = sv.questions.find((q) => q.type === 'nps' && typeof answers[q.id] === 'number');
      const ratings = sv.questions.filter((q) => q.type === 'rating' && typeof answers[q.id] === 'number').map((q) => answers[q.id] as number);
      p.cx = { ...(p.cx ?? {}), surveys: { ...(p.cx?.surveys ?? {}), [sv.id]: { at: this.now(), done: true } }, ...(npsQ ? { nps: answers[npsQ.id] as number, npsAt: this.now() } : {}), ...(ratings.length ? { csat: Math.round((ratings.reduce((a, x) => a + x, 0) / ratings.length) * 10) / 10, csatAt: this.now() } : {}) };
      await this.store.put('players', p);
      // feedback they open themselves never pays (it can be sent again)
      if (sv.onDemand) return { ok: true, rewardUsd: 0, spins: 0, spinsGame: null, held: null, heldUsd: 0, heldSpins: 0 };
      let rewardUsd = 0;
      // the thank-you goes to real accounts only (no farming with throwaways): an unconfirmed email holds it, paid
      // the moment the email is confirmed; staff test accounts never get one
      let held: 'confirm' | 'test' | null = null;
      if ((sv.rewardUsd || sv.rewardSpins) && p.test) held = 'test';
      else if ((sv.rewardUsd || sv.rewardSpins) && p.email && !p.verified) {
        held = 'confirm';
        const p2 = await this.player(p.id);
        p2.heldRewards = { ...(p2.heldRewards ?? {}), [sv.id]: { usd: sv.rewardUsd || undefined, spins: sv.rewardSpins, title: sv.title, at: this.now() } };
        await this.store.put('players', p2);
      }
      if (!held && sv.rewardUsd && sv.rewardUsd > 0) {
        rewardUsd = sv.rewardUsd;
        await this.adjustBalance(p.id, p.currency, await this.fromUsd(Math.round(rewardUsd * MICRO), p.currency), `survey: ${sv.title}`.slice(0, 80), 'system:survey');
        await this.note(p.id, 'reward.claimed', { rewardId: `survey:${sv.id}`, amountUsd: rewardUsd });
      }
      let spins = 0;
      if (!held && sv.rewardSpins) {
        const r = sv.rewardSpins;
        await this.grantFreeRounds(p.operatorId, { playerId: p.externalId, campaignId: `sv-${sv.id}`.slice(0, 64), gameIds: [r.gameId], currency: p.currency, bet: await this.fromUsd(Math.round(r.betUsd * MICRO), p.currency), count: r.count, expiresInDays: r.days }, 'system:survey');
        spins = r.count;
      }
      this.cxCache.clear();
      return { ok: true, rewardUsd, spins, spinsGame: spins ? sv.rewardSpins!.gameId : null, held, heldUsd: held ? sv.rewardUsd ?? 0 : 0, heldSpins: held ? sv.rewardSpins?.count ?? 0 : 0 };
    });
  }

  /** survey thank-yous held while the email wasn't confirmed: paid now that it is */
  private async payHeldRewards(playerId: string) {
    const p = await this.player(playerId);
    const held = p.heldRewards;
    if (!held || !Object.keys(held).length) return;
    p.heldRewards = undefined;
    await this.store.put('players', p);
    for (const [id, r] of Object.entries(held)) {
      if (r.usd) {
        await this.adjustBalance(p.id, p.currency, await this.fromUsd(Math.round(r.usd * MICRO), p.currency), `survey: ${r.title}`.slice(0, 80), 'system:survey');
        await this.note(p.id, 'reward.claimed', { rewardId: `survey:${id}`, amountUsd: r.usd });
      }
      if (r.spins) await this.grantFreeRounds(p.operatorId, { playerId: p.externalId, campaignId: `sv-${id}`.slice(0, 64), gameIds: [r.spins.gameId], currency: p.currency, bet: await this.fromUsd(Math.round(r.spins.betUsd * MICRO), p.currency), count: r.spins.count, expiresInDays: r.spins.days }, 'system:survey').catch(() => undefined);
    }
  }

  /** tournaments this player joined that start within 15 minutes (or started in the last 2), for the lobby's reminder */
  private async myToursSoon(playerId: string) {
    const now = this.now();
    const out: { id: string; name: string; startsAt: number; endsAt: number; joined: boolean }[] = [];
    for (const t of schedule(now)) {
      if (!(t.startsAt - now <= 15 * 60_000 && now - t.startsAt <= 2 * 60_000)) continue;
      const joined = !!(await this.store.get('tourEntries', `${t.id}|${playerId}`));
      // joined ones always; the rest when the tournament is announced to everyone (a chance to join)
      if (joined || t.announce) out.push({ id: t.id, name: t.name, startsAt: t.startsAt, endsAt: t.endsAt, joined });
    }
    return out;
  }
  /**
   * Every minute: players who joined a tournament starting in about 10 minutes get an email (once), if email is
   * connected, their address is confirmed, and they haven't turned tournament emails off. The lobby shows its own
   * reminder to anyone on the site.
   */
  async tourReminders() {
    const now = this.now();
    let sent = 0, checked = 0;
    const sched = schedule(now);
    // announced tournaments: about 30 minutes before the start, everyone who hasn't joined hears it's on (once a run)
    for (const t of sched) {
      if (!t.announce || t.state !== 'upcoming' || t.startsAt - now > 31 * 60_000 || t.startsAt - now < 2 * 60_000) continue;
      const claimed = await this.withLock('tour-announce', async () => {
        const key = `tourann:${t.id}`;
        if (await this.store.get('heads', key)) return false;
        await this.store.put('heads', { id: key, at: now } as never);
        return true;
      });
      if (!claimed || !this.mailer) continue;
      const pool = await this.tourBoard(t).then((b) => b.pool).catch(() => t.guaranteeUsd);
      const starts = `${new Date(t.startsAt).toISOString().slice(11, 16)} UTC`;
      for (const { p } of await this.segPlayers()) {
        if (!p.email || !p.verified || p.blocked || p.mailPrefs?.tours === false) continue;
        if (await this.store.get('tourEntries', `${t.id}|${p.id}`)) continue;
        if (await this.sendTemplate(p.email, 'tour-open', { tour: t.name, starts, mins: String(Math.max(1, Math.round((t.startsAt - now) / 60_000))), pool: pool > 0 ? `$${Math.round(pool).toLocaleString('en-US')}` : '', entry: t.kind === 'freeroll' || !t.entryUsd ? 'Free' : `$${t.entryUsd}`, games: t.games.length > 3 ? `${t.games.length} games` : '' }, { player: p }).catch(() => false)) sent++;
      }
    }
    for (const t of sched) {
      if (t.state !== 'upcoming' || t.startsAt - now > 11 * 60_000) continue;
      const entries = (await this.store.list('tourEntries', { where: { tourId: t.id } as Partial<TourEntry>, limit: 5000 })) as TourEntry[];
      for (const e of entries) {
        if (e.remindedAt) continue;
        checked++;
        await this.store.put('tourEntries', { ...e, remindedAt: now });
        const p = await this.store.get('players', e.playerId);
        if (!p?.email || !p.verified || p.blocked || p.mailPrefs?.tours === false) continue;
        const mins = Math.max(1, Math.round((t.startsAt - now) / 60_000));
        const pool = await this.tourBoard(t).then((b) => b.pool).catch(() => 0);
        const ok = await this.sendTemplate(p.email, 'tour-soon', { tour: t.name, mins: String(mins), starts: `${new Date(t.startsAt).toISOString().slice(11, 16)} UTC`, pool: pool > 0 ? `$${Math.round(pool).toLocaleString('en-US')}` : '' }, { player: p });
        if (ok) sent++;
      }
    }
    return { checked, sent };
  }
  // ------------------------------------------------------------------ game launches
  /** every game's launch: when it went live on the site, and how players were told (one record, `heads/launches`) */
  private async launchLog(): Promise<GameLaunch[]> {
    return (((await this.store.get('heads', 'launches')) as unknown as { list?: GameLaunch[] } | undefined)?.list ?? []);
  }
  private async saveLaunch(gameId: string, patch: Partial<GameLaunch>) {
    await this.withLock('launches', async () => {
      const list = await this.launchLog();
      const i = list.findIndex((l) => l.gameId === gameId);
      if (i < 0) return;
      list[i] = { ...list[i]!, ...patch };
      await this.store.put('heads', { id: 'launches', at: this.now(), list } as never);
    });
  }
  /** what the back office's Game launches page shows and lets staff change */
  launchPrefs(set: Settings) {
    return { notify: set.launches?.notify !== false, email: set.launches?.email !== false };
  }
  /**
   * Every minute: a game that's live on the site for the first time is a launch. Players hear about it once: a note in
   * the bell (with a pop-up for anyone on the site), "New" in the welcome-back check-in, and an email to everyone who
   * takes Tips and news emails. Games that were already out before launches were tracked are recorded quietly (no
   * announcement), so turning this on never re-announces old games.
   */
  async gameLaunches() {
    const now = this.now();
    const live = ((await this.store.list('games', { limit: 1000 })) as GameEntry[]).filter((g) => g.status === 'live');
    const fresh = await this.withLock('launches', async () => {
      const list = await this.launchLog();
      const added: GameLaunch[] = [];
      for (const g of live) {
        if (list.some((l) => l.gameId === g.id)) continue;
        const rel = Date.parse(g.releasedAt) || 0;
        // released in the last two days: a launch to announce; older: just recorded
        const recent = now - rel < 2 * DAY;
        const l: GameLaunch = { gameId: g.id, at: recent ? now : rel, quiet: !recent };
        list.push(l);
        if (recent) added.push(l);
      }
      if (added.length || list.length !== (await this.launchLog()).length) await this.store.put('heads', { id: 'launches', at: now, list } as never);
      return added;
    });
    let told = 0, emailed = 0;
    for (const l of fresh) {
      const r = await this.announceLaunch(l.gameId, 'system:launch').catch(() => null);
      if (r) {
        told++;
        emailed += r.emailed;
      }
    }
    return { launched: fresh.length, told, emailed };
  }
  /**
   * Tell players a game is out: the bell, the check-in and (when Email is on, or staff send it) an email to everyone
   * who takes Tips and news emails, once per game. Returns how many were emailed.
   */
  async announceLaunch(gameId: string, actor: string, o: { email?: boolean } = {}) {
    const g = await this.store.get('games', gameId);
    if (!g || g.status !== 'live') throw new PlatformError('BAD_REQUEST', 'Only a game that is live on the site can be announced');
    const set = await this.settings();
    const prefs = this.launchPrefs(set);
    // claim it: the first call for a game announces it (a second server or a double click does nothing)
    const claim = await this.withLock('launches', async () => {
      const list = await this.launchLog();
      let l = list.find((x) => x.gameId === gameId);
      if (!l) {
        l = { gameId, at: this.now() };
        list.push(l);
      }
      const notify = !l.toldAt && (prefs.notify || actor !== 'system:launch');
      const email = !l.emailedAt && (o.email ?? (prefs.email && actor === 'system:launch'));
      if (notify) l.toldAt = this.now();
      if (notify && l.quiet) l.at = this.now();
      if (email) l.emailedAt = this.now();
      l.quiet = false;
      await this.store.put('heads', { id: 'launches', at: this.now(), list } as never);
      return { notify, email };
    });
    if (!claim.notify && !claim.email) return { emailed: 0, told: false };
    if (claim.notify) {
      await this.raiseAlert({ id: `launch:${gameId}`, rule: 'game.launched', level: 'info', area: 'Games', title: `${g.name} is live`, detail: claim.email ? 'Players are being told in the bell and the check-in, and emailed.' : 'Players are being told in the bell and the check-in.', link: '#/launches' }).catch(() => undefined);
      await this.audit(actor, 'game.launched', gameId, { email: claim.email });
    }
    let emailed = 0, skipped = 0;
    if (claim.email && this.mailer) {
      const vars = await this.launchVars(g);
      for (const { p } of await this.segPlayers()) {
        if (!p.email || !p.verified || p.blocked || p.test || p.mailPrefs?.news === false) {
          skipped++;
          continue;
        }
        if (await this.sendTemplate(p.email, 'game-launch', vars, { player: p }).catch(() => false)) emailed++;
      }
      await this.audit(actor, 'game.launchEmailed', gameId, { emailed, skipped });
    }
    if (claim.email) await this.saveLaunch(gameId, { emailed, emailSkipped: skipped, emailNoMailer: !this.mailer || undefined });
    return { emailed, told: claim.notify };
  }
  /**
   * New features: told once to everyone, like a game launch. The bell gets one note (kept on the feature, not copied to
   * each player, for accounts that existed when it was told); the email goes to verified players who take news emails.
   * Sent from the back office (Marketing → What's new), never on its own.
   */
  /** new features: each is in every player's bell from its launch for two weeks (in-app, by itself); the email only
   *  goes when the team presses it in the back office */
  static readonly FEATURES: Record<string, { title: string; body: string; link: string; template: string; launchedAt: number }> = {
    'bet-stacks': { title: 'New: Bet Stacks', body: 'Picks made for you, each boosted +15%, with free bets on our games in the stack. Open it from the menu.', link: 'view:betstacks', template: 'feature-bet-stacks', launchedAt: Date.UTC(2026, 11, 22, 22) },
  };
  private async featureLog(): Promise<{ id: string; toldAt?: number; emailedAt?: number; emailed?: number; skipped?: number }[]> {
    return ((await this.store.get('heads', 'features')) as { list?: never[] } | undefined)?.list ?? [];
  }
  async featuresView() {
    const log = await this.featureLog();
    return Object.entries(Platform.FEATURES).map(([id, f]) => ({ id, title: f.title, ...(log.find((x) => x.id === id) ?? {}) }));
  }
  async announceFeature(id: string, actor: string, o: { email?: boolean } = {}) {
    const f = Platform.FEATURES[id];
    if (!f) throw new PlatformError('NOT_FOUND', 'No such feature');
    const claim = await this.withLock('features', async () => {
      const list = await this.featureLog();
      let l = list.find((x) => x.id === id);
      if (!l) list.push((l = { id }));
      const notify = !l.toldAt;
      const email = !!o.email && !l.emailedAt;
      if (notify) l.toldAt = this.now();
      if (email) l.emailedAt = this.now();
      await this.store.put('heads', { id: 'features', at: this.now(), list } as never);
      return { notify, email };
    });
    if (claim.notify) await this.audit(actor, 'feature.announced', id, {});
    let emailed = 0, skipped = 0;
    if (claim.email && this.mailer) {
      for (const { p } of await this.segPlayers()) {
        if (!p.email || !p.verified || p.blocked || p.test || p.mailPrefs?.news === false) {
          skipped++;
          continue;
        }
        if (await this.sendTemplate(p.email, f.template, {}, { player: p }).catch(() => false)) emailed++;
      }
      await this.withLock('features', async () => {
        const list = await this.featureLog();
        const l = list.find((x) => x.id === id);
        if (l) Object.assign(l, { emailed, skipped });
        await this.store.put('heads', { id: 'features', at: this.now(), list } as never);
      });
      await this.audit(actor, 'feature.emailed', id, { emailed, skipped });
    }
    return { told: claim.notify, emailed, mailer: !!this.mailer };
  }
  /** what the launch email fills in */
  private async launchVars(g: GameEntry) {
    const orig = g.tags.includes('originals'), scratch = g.tags.includes('scratch');
    const rtp = Object.values(g.rtpVariants)[0] ?? 0.96;
    const kind = orig ? 'a new Raw Original' : scratch ? 'a new scratch card' : 'a new slot';
    const about = (g.description ?? '').split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
    return {
      game: g.name, kind, about: about || `${g.name} is ${kind}, made by our own studio.`, line: launchLine(g.description) || `${g.name} is live now.`,
      maxWin: `${Math.round(g.maxWinX).toLocaleString('en-US')}×`, rtp: `${(rtp * 100).toFixed(2).replace(/\.?0+$/, '')}%`,
      art: g.promo ?? g.thumb ?? 'art/banners/welcome.jpg', gameLink: gamePath(g.name, g.id),
    };
  }
  /** launches players should hear about since `from` (announced ones, last two weeks) */
  private async launchesSince(from: number) {
    const cut = Math.max(from, this.now() - 14 * DAY);
    return (await this.launchLog()).filter((l) => !l.quiet && l.toldAt && l.at > cut);
  }
  /** back office: Games → Launches */
  async launchesView() {
    const [list, games, set] = await Promise.all([this.launchLog(), this.store.list('games', { limit: 1000 }) as Promise<GameEntry[]>, this.settings()]);
    const byId = new Map(games.map((g) => [g.id, g]));
    const rows = list
      .filter((l) => byId.has(l.gameId))
      .sort((a, b) => b.at - a.at)
      .map((l) => {
        const g = byId.get(l.gameId)!;
        return { ...l, name: g.name, thumb: g.thumb ?? null, status: g.status, tags: g.tags };
      });
    // live games with no launch yet (the job records them within a minute)
    const unseen = games.filter((g) => g.status === 'live' && !list.some((l) => l.gameId === g.id)).map((g) => ({ gameId: g.id, name: g.name, thumb: g.thumb ?? null }));
    return { prefs: this.launchPrefs(set), mailer: !!this.mailer, rows, unseen };
  }
  async saveLaunchPrefs(patch: { notify?: boolean; email?: boolean }, actor: string) {
    const cur = this.launchPrefs(await this.settings());
    const next = { notify: patch.notify ?? cur.notify, email: patch.email ?? cur.email };
    await this.updateSettings({ launches: next }, actor);
    return next;
  }

  /**
   * A supercharge (boost) just started: a back-office alert, and an email to every player it's for who has a confirmed
   * email and hasn't turned boost emails off. Once per window (the window's start is kept on the boost), so a restart
   * or a second server doesn't send twice. SMS goes the same way once an SMS provider is connected.
   */
  async boostAnnouncements() {
    const now = this.now();
    let sent = 0, started = 0;
    const set = await this.settings();
    for (const b of set.levelBoosts ?? []) {
      const win = boostWindow(b, now);
      if (!win || win.startsAt > now || (b.announcedAt ?? 0) >= win.startsAt) continue;
      // claim this window first (under the settings lock), so only one server sends it
      const claimed = await this.withLock('boost-announce', async () => {
        const cur = await this.settings();
        const list = [...(cur.levelBoosts ?? [])];
        const i = list.findIndex((x) => x.id === b.id);
        if (i < 0 || (list[i]!.announcedAt ?? 0) >= win.startsAt) return false;
        list[i] = { ...list[i]!, announcedAt: win.startsAt };
        await this.store.put('settings', { ...cur, levelBoosts: list, id: 'global' });
        return true;
      });
      if (!claimed) continue;
      started++;
      let winSent = 0;
      const what = b.kind === 'rakeback' ? `every bet earns ×${b.x} rakeback` : b.kind === 'progress' ? `bets count ×${b.x} towards the next VIP level` : `level-up bonuses pay ×${b.x}`;
      const ends = new Date(win.endsAt).toUTCString().slice(17, 22);
      const who = b.segmentId ? (set.segments ?? []).find((x) => x.id === b.segmentId)?.name ?? 'a segment' : b.minTier ? `${TIERS[b.minTier]} and up` : 'everyone';
      await this.raiseAlert({ id: `boost:${b.id}:${win.startsAt}`, rule: 'boost.started', level: 'info', area: 'Marketing', title: `${b.name} is on`, detail: `Supercharged until ${ends} UTC: ${what}. For ${who}.`, link: '#/boosts' }).catch(() => undefined);
      // the players it's for, with a confirmed email (staff test accounts and erased players are left out)
      const boostGame = b.games?.length === 1 ? await this.store.get('games', b.games[0]!) : undefined;
      for (const { p, prof } of await this.segPlayers()) {
        if (!p.email || !p.verified || p.blocked || p.test || p.mailPrefs?.boosts === false) continue;
        if (b.minTier && tierIndex(LEVELS[Math.min(prof?.vipLevel ?? 0, LEVELS.length - 1)]!.tier) < b.minTier) continue;
        if (b.segmentId && !(await this.inSegment(b.segmentId, p.id))) continue;
        const ok = await this.sendTemplate(p.email, 'boost-live', { boost: b.name, what: what.replace(/×/g, 'X'), whatCap: what.replace(/×/g, 'X').replace(/^./, (c) => c.toUpperCase()), ends: `${ends} UTC`, x: String(b.x), art: boostGame?.promo ?? (b.kind === 'rakeback' ? 'art/banners/rewards-hot.jpg' : 'art/banners/vip-match.jpg?v=2') }, { player: p }).catch(() => false);
        if (ok) {
          sent++;
          winSent++;
        }
      }
      // how many were emailed for this window (for the boost's report)
      await this.withLock('boost-announce', async () => {
        const cur = await this.settings();
        const list = [...(cur.levelBoosts ?? [])];
        const i = list.findIndex((x) => x.id === b.id);
        if (i < 0) return;
        list[i] = { ...list[i]!, sentLog: [...(list[i]!.sentLog ?? []).filter((x) => x.startsAt !== win.startsAt), { startsAt: win.startsAt, sent: winSent }].slice(-30) };
        await this.store.put('settings', { ...cur, levelBoosts: list, id: 'global' });
      });
    }
    // a window that just finished (in the last two hours): an alert with the headline and a link to its report
    for (const b of (await this.settings()).levelBoosts ?? []) {
      const last = boostRuns(b, now).filter((r) => r.endsAt <= now).pop();
      if (!last || now - last.endsAt > 2 * 3_600_000 || (b.reportedAt ?? 0) >= last.startsAt) continue;
      const claimed = await this.withLock('boost-announce', async () => {
        const cur = await this.settings();
        const list = [...(cur.levelBoosts ?? [])];
        const i = list.findIndex((x) => x.id === b.id);
        if (i < 0 || (list[i]!.reportedAt ?? 0) >= last.startsAt) return false;
        list[i] = { ...list[i]!, reportedAt: last.startsAt };
        await this.store.put('settings', { ...cur, levelBoosts: list, id: 'global' });
        return true;
      });
      if (!claimed) continue;
      const r = await this.boostReport(b.id, last.startsAt).catch(() => null);
      const up = (a: number, z: number) => (z > 0 ? ` (${a >= z ? '+' : ''}${Math.round(((a - z) / z) * 100)}% on the week before)` : '');
      await this.raiseAlert({ id: `boost-done:${b.id}:${last.startsAt}`, rule: 'boost.finished', level: 'info', area: 'Marketing', title: `${b.name} finished: report ready`, detail: r ? `Turnover $${Math.round(r.cur.turnoverUsd).toLocaleString('en-US')}${up(r.cur.turnoverUsd, r.base.turnoverUsd)}, ${r.cur.players} players, boost cost $${Math.round(r.cur.costUsd).toLocaleString('en-US')}.` : 'See the report.', link: `#/boosts/${b.id}` }).catch(() => undefined);
    }
    return { started, sent };
  }

  /**
   * What a boost did in one of its windows, from real rounds and deposits: turnover, GGR, players, deposits, what the
   * boost cost (extra rakeback, or extra VIP progress), the same figures for the same time a week before, a timeline
   * across the window, and the games and players that made it. Who it applied to is checked against today's VIP
   * levels and segments.
   */
  async boostReport(id: string, startsAt?: number) {
    const now = this.now();
    const set = await this.settings();
    const b = (set.levelBoosts ?? []).find((x) => x.id === id);
    if (!b) throw new PlatformError('NOT_FOUND', 'boost');
    const runs = boostRuns(b, now);
    const next = boostWindow(b, now);
    if (!runs.length) return { boost: { id: b.id, name: b.name, kind: b.kind, x: b.x, minTier: b.minTier, segmentId: b.segmentId ?? null, games: b.games ?? [] }, runs: [], run: null, next, cur: null, base: null, timeline: null, topGames: [], topPlayers: [], emailed: null, eligible: 0 } as never;
    const run = runs.find((r) => r.startsAt === Number(startsAt)) ?? runs[runs.length - 1]!;
    const WEEK = 7 * DAY;
    const base = { startsAt: run.startsAt - WEEK, endsAt: run.endsAt - WEEK };
    const fx = set.fxToUsd;
    const pr = await this.promos();
    const pool = new Map((await this.segPlayers()).map((x) => [x.p.id, x]));
    const tierOfP = (pid: string) => tierIndex(LEVELS[Math.min(pool.get(pid)?.prof?.vipLevel ?? 0, LEVELS.length - 1)]!.tier);
    const segIds = b.segmentId ? new Set((await this.segmentMembers((set.segments ?? []).find((x) => x.id === b.segmentId) ?? { match: 'all', rules: [] })).map((x) => x.p.id)) : null;
    const applies = (pid: string) => pool.has(pid) && (!b.minTier || tierOfP(pid) >= b.minTier) && (!segIds || segIds.has(pid));
    const eligible = [...pool.keys()].filter(applies).length;
    const games = new Map(((await this.store.list('games', { limit: 1000 })) as { id: string; name: string }[]).map((g) => [g.id, g.name]));
    const BUCKETS = 12;
    const measure = async (w: { startsAt: number; endsAt: number }) => {
      const end = Math.min(w.endsAt, now);
      const rounds = (await this.store.list('rounds', { from: w.startsAt, to: end, desc: false, limit: 2_000_000 })) as Round[];
      const players = new Set<string>(), inBoost = new Set<string>();
      let n = 0, turnoverUsd = 0, ggrUsd = 0, boostedUsd = 0, costUsd = 0;
      const byGame = new Map<string, { rounds: number; turnoverUsd: number; ggrUsd: number; players: Set<string> }>();
      const byPlayer = new Map<string, { rounds: number; turnoverUsd: number; ggrUsd: number }>();
      const line = new Array<number>(BUCKETS).fill(0);
      for (const r of rounds) {
        if (r.playMode !== 'real' || r.freeRound || r.status === 'failed' || r.status === 'rolledBack' || r.status === 'voided') continue;
        if (!pool.has(r.playerId)) continue; // staff test accounts and erased players are left out
        const k = fx[r.currency] ?? 1;
        const stake = (r.stake * k) / MICRO, win = (r.win * k) / MICRO;
        n++;
        turnoverUsd += stake;
        ggrUsd += stake - win;
        players.add(r.playerId);
        const bi = Math.min(BUCKETS - 1, Math.floor(((r.createdAt - w.startsAt) / (w.endsAt - w.startsAt)) * BUCKETS));
        if (bi >= 0) line[bi]! += stake;
        const g = byGame.get(r.gameId) ?? { rounds: 0, turnoverUsd: 0, ggrUsd: 0, players: new Set<string>() };
        g.rounds++;
        g.turnoverUsd += stake;
        g.ggrUsd += stake - win;
        g.players.add(r.playerId);
        byGame.set(r.gameId, g);
        const pp = byPlayer.get(r.playerId) ?? { rounds: 0, turnoverUsd: 0, ggrUsd: 0 };
        pp.rounds++;
        pp.turnoverUsd += stake;
        pp.ggrUsd += stake - win;
        byPlayer.set(r.playerId, pp);
        // what the boost added for this bet: the extra rakeback paid, or the extra VIP progress given
        if (applies(r.playerId) && (b.kind !== 'progress' || !b.games?.length || b.games.includes(r.gameId))) {
          inBoost.add(r.playerId);
          boostedUsd += stake;
          if (b.kind === 'rakeback') costUsd += stake * pr.tiers[LEVELS[Math.min(pool.get(r.playerId)?.prof?.vipLevel ?? 0, LEVELS.length - 1)]!.tier].rakeback * (b.x - 1);
        }
      }
      const pays = (await this.store.list('payments', { where: { status: 'completed' } as Partial<Payment>, from: w.startsAt, to: end, desc: false, limit: 200_000 })) as Payment[];
      const deps = pays.filter((x) => x.kind === 'deposit' && pool.has(x.playerId));
      return {
        rounds: n, turnoverUsd, ggrUsd, players: players.size, boostedPlayers: inBoost.size, boostedTurnoverUsd: boostedUsd, costUsd,
        extraProgressUsd: b.kind === 'progress' ? boostedUsd * (b.x - 1) : 0,
        avgBetUsd: n ? turnoverUsd / n : 0, perPlayerUsd: players.size ? turnoverUsd / players.size : 0,
        deposits: deps.length, depositUsd: deps.reduce((a, x) => a + (x.amountUsd ?? 0), 0), depositors: new Set(deps.map((x) => x.playerId)).size,
        line, byGame, byPlayer, sampled: rounds.length >= 2_000_000,
      };
    };
    const cur = await measure(run);
    const before = await measure(base);
    const strip = (m: Awaited<ReturnType<typeof measure>>) => { const { line: _l, byGame: _g, byPlayer: _p, ...rest } = m; return rest; };
    const dur = run.endsAt - run.startsAt;
    const labels = Array.from({ length: BUCKETS }, (_, i) => run.startsAt + (dur * i) / BUCKETS);
    const name = (pid: string) => { const p = pool.get(pid)?.p; return p?.name ?? p?.externalId ?? pid.split(':').pop()!; };
    return {
      boost: { id: b.id, name: b.name, kind: b.kind, x: b.x, minTier: b.minTier, segmentId: b.segmentId ?? null, games: b.games ?? [] },
      runs, run, live: now < run.endsAt, next,
      cur: strip(cur), base: { ...strip(before), ...base },
      timeline: { at: labels, cur: cur.line, base: before.line },
      topGames: [...cur.byGame].map(([gid, g]) => ({ gameId: gid, name: games.get(gid) ?? gid, rounds: g.rounds, turnoverUsd: g.turnoverUsd, ggrUsd: g.ggrUsd, players: g.players.size, beforeUsd: before.byGame.get(gid)?.turnoverUsd ?? 0 })).sort((a, z) => z.turnoverUsd - a.turnoverUsd).slice(0, 10),
      topPlayers: [...cur.byPlayer].map(([pid, x]) => ({ playerId: pid, name: name(pid), ...x, beforeUsd: before.byPlayer.get(pid)?.turnoverUsd ?? 0, inBoost: applies(pid) })).sort((a, z) => z.turnoverUsd - a.turnoverUsd).slice(0, 10),
      emailed: (b.sentLog ?? []).find((x) => x.startsAt === run.startsAt)?.sent ?? null,
      eligible,
    };
  }
  async myMailPrefs(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const mp = (p.mailPrefs ?? {}) as Record<string, boolean | undefined>;
    return { ...Object.fromEntries(MAIL_PREFS.map((x) => [x.cat, mp[x.cat] !== false])), email: !!p.email } as { tours: boolean; boosts: boolean; rewards: boolean; news: boolean; social: boolean; email: boolean };
  }
  async setMailPrefs(operatorId: string, externalId: string, prefs: Record<string, unknown>) {
    return this.withLock(`cx:${operatorId}:${externalId}`, async () => {
      const p = await this.player(`${operatorId}:${externalId}`);
      const mp = (p.mailPrefs ?? {}) as Record<string, boolean | undefined>;
      p.mailPrefs = Object.fromEntries(MAIL_PREFS.map((x) => [x.cat, prefs[x.cat] === undefined ? mp[x.cat] !== false : prefs[x.cat] !== false])) as Player['mailPrefs'];
      await this.store.put('players', p);
      return Object.fromEntries(MAIL_PREFS.map((x) => [x.cat, (p.mailPrefs as Record<string, boolean>)[x.cat] !== false])) as { tours: boolean; boosts: boolean; rewards: boolean; news: boolean; social: boolean };
    });
  }

  // ------------------------------------------------------------------ missions calendar and level boosts
  /** how each tier's missions scale from Bronze (staff can change it; the launch figures otherwise) */
  async missionScale() {
    return { ...DEFAULT_MISSION_SCALE, ...((await this.settings()).missionScale ?? {}) } as Record<string, MissionScale>;
  }
  async saveMissionScale(input: Record<string, Partial<MissionScale>>, actor: string) {
    const out: Record<string, MissionScale> = {};
    for (const t of TIERS) {
      if (t.id === 'none') continue;
      const x = input?.[t.id] ?? {};
      const n = (v: unknown, what: string) => {
        const k = Number(v);
        if (!Number.isFinite(k) || k < 0.1 || k > 1000) throw new PlatformError('BAD_REQUEST', `${t.name} ${what}: ×0.1 to ×1,000`);
        return Math.round(k * 100) / 100;
      };
      out[t.id] = t.id === 'bronze' ? { target: 1, count: 1, reward: 1 } : { target: n(x.target, 'wager targets'), count: n(x.count, 'rounds and wins'), reward: n(x.reward, 'rewards') };
    }
    const cur = await this.settings();
    await this.store.put('settings', { ...cur, missionScale: out, id: 'global' });
    await this.audit(actor, 'mission.scale', 'settings', out);
    return out;
  }
  /** one day's mission for a tier: planned by date (Bronze, scaled, or set by hand), an older week plan, or automatic */
  private resolveMission(set: Settings, scale: Record<string, MissionScale>, date: string, day: number, tier: string, auto: MissionDef, gameName: (id: string) => string): MissionDef & { source: 'auto' | 'planned' | 'scaled' | 'set' } {
    const md = set.missionDays?.[date];
    if (md) {
      const o = md.overrides?.[tier];
      if (o) return { ...o, day, source: 'set' };
      if (tier === 'bronze') return { ...md.base, day, source: 'planned' };
      return { ...scaleMission(md.base, scale[tier] ?? DEFAULT_MISSION_SCALE[tier]!, gameName), day, source: 'scaled' };
    }
    const wk = weekOf(Date.parse(`${date}T12:00:00Z`));
    const legacy = set.missionPlans?.[String(wk)]?.[tier]?.[day];
    if (legacy) return { ...legacy, day, source: 'set' };
    return { ...auto, source: 'auto' };
  }
  /** Marketing → Missions & levels: a month of missions for every tier, with the level boosts running */
  async missionMonth(month?: string) {
    const now = this.now();
    const m = /^\d{4}-\d{2}$/.test(String(month)) ? String(month) : new Date(now).toISOString().slice(0, 7);
    const first = Date.parse(`${m}-01T00:00:00Z`);
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + 1);
    // the grid runs Monday to Sunday, from the week the month starts in to the week it ends in
    const from = weekStart(weekOf(first));
    const to = weekStart(weekOf(next.getTime() - 1)) + 7 * DAY;
    const games = await this.missionGames(await this.operator('house'));
    const name = (id: string) => games.find((g) => g.id === id)?.name ?? id;
    const set = await this.settings();
    const scale = await this.missionScale();
    const tiers = TIERS.filter((t) => t.id !== 'none');
    const autoCache = new Map<string, MissionDef[]>();
    const sportsOn = (await this.sportsRules()).open;
    const auto = (week: number, tier: TierId) => {
      const k = `${week}|${tier}`;
      if (!autoCache.has(k)) autoCache.set(k, weekPlan(week, tier, games, { sports: sportsOn }));
      return autoCache.get(k)!;
    };
    const today = new Date(now).toISOString().slice(0, 10);
    const days = [];
    for (let t = from; t < to; t += DAY) {
      const date = new Date(t).toISOString().slice(0, 10);
      const day = dayOfWeek(t);
      const week = weekOf(t);
      days.push({
        date,
        day,
        inMonth: date.startsWith(m),
        past: date < today,
        today: date === today,
        tiers: Object.fromEntries(tiers.map((tr) => [tr.id, this.resolveMission(set, scale, date, day, tr.id, auto(week, tr.id)[day]!, name)])),
      });
    }
    const boosts = (set.levelBoosts ?? []).filter((b) => b.to >= from && b.from < to).map((b) => ({ id: b.id, name: b.name, kind: b.kind, x: b.x, from: b.from, to: b.to, minTier: b.minTier }));
    return { month: m, today, tiers: tiers.map((t) => ({ id: t.id, name: t.name })), days, boosts, scale, games };
  }
  /** a mission as staff set it, checked: what it asks for, its reward and its title */
  private async cleanMission(d: Partial<MissionDef>, day: number, games: GameInfo[]): Promise<MissionDef> {
    const gameOk = (id?: string) => !id || games.some((g) => g.id === id);
    const num = (v: unknown, lo: number, hi: number, what: string) => {
      const x = Number(v);
      if (!Number.isFinite(x) || x < lo || x > hi) throw new PlatformError('BAD_REQUEST', `${what}: ${lo} to ${hi.toLocaleString('en-US')}`);
      return x;
    };
    const g = (d.goal ?? {}) as Record<string, unknown>;
    const kind = ['slots', 'originals', 'scratch'].includes(String(g.kind)) ? (g.kind as 'slots' | 'originals' | 'scratch') : undefined;
    const gameId = g.gameId ? String(g.gameId) : undefined;
    if (!gameOk(gameId)) throw new PlatformError('BAD_REQUEST', 'That game isn’t on');
    let goal: MissionDef['goal'];
    if (day === 6) goal = { type: 'week', count: num(g.count, 1, 6, 'Missions to finish for the chest') };
    else if (g.type === 'wager') goal = { type: 'wager', usd: num(g.usd, 1, 10_000_000, 'Wager ($)'), ...(gameId ? { gameId } : kind ? { kind } : {}) };
    else if (g.type === 'rounds') goal = { type: 'rounds', count: num(g.count, 1, 100_000, 'Rounds'), ...(gameId ? { gameId } : kind ? { kind } : {}) };
    else if (g.type === 'winX') goal = { type: 'winX', x: num(g.x, 2, 10_000, 'Win size (×)'), ...(gameId ? { gameId } : kind ? { kind } : {}) };
    else if (g.type === 'wins') {
      if (!gameId) throw new PlatformError('BAD_REQUEST', 'Pick the game the wins count on');
      goal = { type: 'wins', count: num(g.count, 1, 10_000, 'Wins'), minX: num(g.minX, 1.01, 1_000, 'Each win at least (×)'), gameId };
    } else if (g.type === 'games') goal = { type: 'games', count: num(g.count, 2, 20, 'Different games') };
    else if (g.type === 'pack') goal = { type: 'pack', count: num(g.count, 1, 20, 'Booster packs') };
    else if (g.type === 'mobile') goal = { type: 'mobile' };
    else if (g.type === 'sbets') {
      const pick = ['any', 'underdog', 'parlay', 'live'].includes(String(g.pick)) ? (g.pick as 'any' | 'underdog' | 'parlay' | 'live') : 'any';
      goal = { type: 'sbets', count: num(g.count, 1, 1_000, 'Sports bets'), pick };
    } else if (g.type === 'ssports') goal = { type: 'ssports', count: num(g.count, 2, 10, 'Different sports') };
    else throw new PlatformError('BAD_REQUEST', 'Pick what the mission asks for');
    const r = (d.reward ?? {}) as Record<string, unknown>;
    let reward: MissionDef['reward'];
    if (r.type === 'spins') {
      const rg = String(r.gameId ?? ANY_SLOT);
      if (rg !== ANY_SLOT && !games.some((x) => x.id === rg && x.spins)) throw new PlatformError('BAD_REQUEST', 'Free spins play on a slot: pick one, or any slot');
      reward = { type: 'spins', gameId: rg, count: num(r.count, 1, 500, 'Free spins'), betUsd: num(r.betUsd, 0.1, 100, 'Value of each spin ($)') };
    } else reward = { type: 'cash', usd: num(r.usd, 0.5, 100_000, 'Cash reward ($)') };
    const name = (id: string) => games.find((x) => x.id === id)?.name ?? id;
    const title = String(d.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || missionWords(goal, name);
    this.screenSurveyText(title, 'Title');
    return { day, title, goal, reward, ...(gameId ? { gameId } : {}) };
  }
  /** plan a date: the Bronze mission (every tier scales from it) and any tier set by hand; null puts it back to automatic */
  async saveMissionDate(input: { date?: string; base?: Partial<MissionDef> | null; overrides?: Record<string, Partial<MissionDef> | null> }, actor: string) {
    const date = String(input.date ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new PlatformError('BAD_REQUEST', 'Pick a day');
    const t = Date.parse(`${date}T12:00:00Z`);
    const today = new Date(this.now()).toISOString().slice(0, 10);
    if (date < today) throw new PlatformError('BAD_REQUEST', 'That day is over');
    if (t > this.now() + 366 * DAY) throw new PlatformError('BAD_REQUEST', 'Plan up to a year ahead');
    const day = dayOfWeek(t);
    const cur = await this.settings();
    const all = { ...(cur.missionDays ?? {}) };
    // days that are over drop off, so the plan stays small
    for (const k of Object.keys(all)) if (k < new Date(this.now() - 14 * DAY).toISOString().slice(0, 10)) delete all[k];
    if (!input.base) delete all[date];
    else {
      const games = await this.missionGames(await this.operator('house'));
      const base = await this.cleanMission(input.base, day, games);
      const overrides: Record<string, MissionDef> = {};
      for (const [tier, def] of Object.entries(input.overrides ?? {})) {
        if (!def || tier === 'bronze' || !TIERS.some((x) => x.id === tier)) continue;
        overrides[tier] = await this.cleanMission(def, day, games);
      }
      all[date] = { base, ...(Object.keys(overrides).length ? { overrides } : {}) };
    }
    await this.store.put('settings', { ...cur, missionDays: all, id: 'global' });
    await this.audit(actor, input.base ? 'mission.plan' : 'mission.reset', date, { title: all[date]?.base.title, overrides: Object.keys(all[date]?.overrides ?? {}) });
    return this.missionMonth(date.slice(0, 7));
  }

  async levelBoosts() {
    const now = this.now();
    return ((await this.settings()).levelBoosts ?? []).slice().sort((a, z) => a.from - z.from).map((b) => {
      const rep = b.repeat && b.repeat !== 'none';
      const over = rep ? b.until !== undefined && now > b.until + (b.to - b.from) : now > b.to;
      return { ...b, state: boostRunning(b, now) ? 'live' : over ? 'ended' : 'upcoming' };
    });
  }
  async saveLevelBoost(input: Partial<LevelBoost>, actor: string) {
    const name = String(input.name ?? '').trim().slice(0, 60);
    if (!name) throw new PlatformError('BAD_REQUEST', 'Give the boost a name players will see, e.g. Double level-up weekend');
    this.screenSurveyText(name, 'Name');
    const kind = input.kind === 'rakeback' ? 'rakeback' : input.kind === 'levelUp' ? 'levelUp' : 'progress';
    const x = Number(input.x);
    const maxX = kind === 'progress' ? 20 : 5;
    if (!(x >= 1.1 && x <= maxX)) throw new PlatformError('BAD_REQUEST', `Boost: ×1.1 to ×${maxX}`);
    const from = Number(input.from), to = Number(input.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) throw new PlatformError('BAD_REQUEST', 'Set when it starts and ends (end after start)');
    const repeat = input.repeat === 'daily' || input.repeat === 'weekly' || input.repeat === 'biweekly' ? input.repeat : 'none';
    const period = repeat === 'daily' ? 86_400_000 : repeat === 'weekly' ? 7 * 86_400_000 : repeat === 'biweekly' ? 14 * 86_400_000 : 31 * 86_400_000;
    if (to - from > period) throw new PlatformError('BAD_REQUEST', repeat === 'none' ? 'A boost can run for 31 days at most' : `A ${repeat === 'biweekly' ? 'fortnightly' : repeat} boost has to end before the next one starts`);
    const until = repeat !== 'none' && input.until ? Number(input.until) : undefined;
    if (until !== undefined && !(until >= from)) throw new PlatformError('BAD_REQUEST', 'The last day has to be after the first');
    const known = new Set(((await this.store.list('games', { limit: 1000 })) as { id: string }[]).map((g) => g.id));
    const gamesSel = kind !== 'progress' ? [] : [...new Set((input.games ?? []).map(String))].filter((g) => known.has(g));
    const minTier = Math.max(0, Math.min(TIERS.length - 1, Math.floor(Number(input.minTier ?? 0))));
    const cur = await this.settings();
    const segId = input.segmentId ? String(input.segmentId) : '';
    if (segId && !(cur.segments ?? []).some((x) => x.id === segId)) throw new PlatformError('BAD_REQUEST', 'That segment no longer exists: pick another, or Everyone');
    const list = [...(cur.levelBoosts ?? [])];
    const i = input.id ? list.findIndex((b) => b.id === input.id) : -1;
    const b: LevelBoost = { ...(i >= 0 ? list[i]! : { id: randomId('lb_'), by: actor, createdAt: this.now() }), name, kind, x: Math.round(x * 100) / 100, from, to, minTier, repeat, ...(until ? { until } : {}), ...(gamesSel.length ? { games: gamesSel } : {}), ...(segId ? { segmentId: segId, minTier: 0 } : {}) };
    if (!until) delete b.until;
    if (!segId) delete b.segmentId;
    if (!gamesSel.length) delete b.games;
    // one boost of a kind at a time: a second rakeback boost can't run while another is on
    for (const o of list) {
      if (o.id === b.id || o.kind !== b.kind) continue;
      const clash = boostsOverlap(b, o, this.now());
      if (clash) throw new PlatformError('BAD_REQUEST', `Only one ${kind === 'rakeback' ? 'rakeback' : kind === 'levelUp' ? 'level-up' : 'VIP progress'} boost can be on at a time: this one overlaps "${o.name}" (${new Date(clash.startsAt).toISOString().slice(0, 16).replace('T', ' ')} UTC). Change the times, or delete that boost first`);
    }
    if (i >= 0) list[i] = b;
    else list.push(b);
    await this.store.put('settings', { ...cur, levelBoosts: list.filter((z) => (z.repeat && z.repeat !== 'none' ? (z.until ?? Infinity) : z.to) > this.now() - 90 * 86_400_000), id: 'global' });
    this.revCache = null;
    await this.audit(actor, i >= 0 ? 'boost.update' : 'boost.create', b.id, { name, kind, x: b.x, from, to });
    return b;
  }
  async deleteLevelBoost(id: string, actor: string) {
    const cur = await this.settings();
    await this.store.put('settings', { ...cur, levelBoosts: (cur.levelBoosts ?? []).filter((b) => b.id !== id), id: 'global' });
    this.revCache = null;
    await this.audit(actor, 'boost.delete', id);
    return { ok: true };
  }
  /** the boosts a player can see in the lobby: running now or starting within a day, for their VIP tier (signed out:
   *  the ones for everyone). Each comes with its current or next window, so the lobby counts down by itself. */
  async lobbyBoosts(operatorId: string, externalId?: string, days = 1) {
    const ahead = Math.min(14, Math.max(1, days)) * DAY;
    const now = this.now();
    let tier = 0;
    let pid = '';
    if (externalId) {
      const pl = await this.store.get('players', `${operatorId}:${externalId}`);
      if (pl) {
        tier = tierIndex((await this.vipLevelFor(pl.id)).tier);
        pid = pl.id;
      }
    }
    const games = new Map(((await this.store.list('games', { limit: 1000 })) as { id: string; name?: string }[]).map((g) => [g.id, g.name ?? g.id]));
    const out: { id: string; name: string; kind: LevelBoost['kind']; x: number; games: { id: string; name: string }[]; startsAt: number; endsAt: number; live: boolean; repeat?: LevelBoost['repeat'] }[] = [];
    for (const b of (await this.settings()).levelBoosts ?? []) {
      if (tier < b.minTier) continue;
      // aimed at a segment: only its members see it (signed out, nobody)
      if (b.segmentId && !(pid && (await this.inSegment(b.segmentId, pid)))) continue;
      const win = boostWindow(b, now);
      if (!win || win.startsAt - now > ahead) continue;
      out.push({ id: b.id, name: b.name, kind: b.kind, x: b.x, games: (b.games ?? []).filter((g) => games.has(g)).map((g) => ({ id: g, name: games.get(g)! })), ...win, live: win.startsAt <= now, ...(b.repeat && b.repeat !== 'none' ? { repeat: b.repeat } : {}) });
    }
    return out.sort((a, z) => Number(z.live) - Number(a.live) || a.startsAt - z.startsAt);
  }
  /** segment members for boosts, kept for five minutes (a boost aimed at a segment is checked against who's in it now) */
  private boostSegs = new Map<string, { at: number; ids: Set<string> }>();
  private async inSegment(segId: string, playerId: string) {
    const c = this.boostSegs.get(segId);
    if (c && this.now() - c.at < 5 * 60_000) return c.ids.has(playerId);
    const seg = (await this.segments()).find((x) => x.id === segId);
    const ids = new Set(seg ? (await this.segmentMembers(seg)).map((x) => x.p.id) : []);
    this.boostSegs.set(segId, { at: this.now(), ids });
    return ids.has(playerId);
  }
  /** the boosts that apply to this player: those for everyone (or their VIP tier), and those aimed at a segment they're in */
  private async boostsFor(list: LevelBoost[] | undefined, playerId: string) {
    const out: LevelBoost[] = [];
    for (const b of list ?? []) if (!b.segmentId || (await this.inSegment(b.segmentId, playerId))) out.push(b);
    return out;
  }
  /** the boost multiplier at a moment, for a player at a VIP tier (the biggest one running wins) */
  private boostX(list: LevelBoost[] | undefined, kind: LevelBoost['kind'], at: number, tierIdx: number, gameId?: string) {
    let x = 1;
    for (const b of list ?? []) if (b.kind === kind && tierIdx >= b.minTier && (!b.games?.length || (gameId && b.games.includes(gameId))) && boostRunning(b, at)) x = Math.max(x, b.x);
    return x;
  }

  async campaigns() {
    return (await this.settings()).campaigns ?? [];
  }
  /** add or change a campaign; checked and audited */
  async saveCampaign(input: Partial<Campaign>, actor: string) {
    const name = String(input.name ?? '').trim().slice(0, 60);
    if (!name) throw new PlatformError('BAD_REQUEST', 'Give the campaign a name');
    const kind = (['deposit', 'inactive', 'now'] as const).includes(input.kind as never) ? input.kind! : 'deposit';
    const cur = await this.settings();
    if (input.segmentId && !(cur.segments ?? []).some((x) => x.id === input.segmentId)) throw new PlatformError('BAD_REQUEST', 'That segment no longer exists');
    const r = (input.reward ?? {}) as Campaign['reward'];
    let reward: Campaign['reward'];
    if (r.type === 'spins') {
      const gameIds = [...new Set((r.gameIds ?? []).map(String))];
      if (!gameIds.length) throw new PlatformError('BAD_REQUEST', 'Pick at least one game for the free spins');
      const count = Math.floor(Number(r.count)), betUsd = Number(r.betUsd), days = Math.floor(Number(r.days ?? 7));
      if (!(count >= 1 && count <= 500)) throw new PlatformError('BAD_REQUEST', 'Free spins: 1 to 500');
      if (!(betUsd >= 0.01 && betUsd <= 100)) throw new PlatformError('BAD_REQUEST', 'Value of each spin: $0.01 to $100');
      reward = { type: 'spins', gameIds, count, betUsd, days: Math.min(90, Math.max(1, days)) };
    } else {
      // rewards are cash or free spins only: we don't run deposit matches
      if (Number(r.pct ?? 0) > 0) throw new PlatformError('BAD_REQUEST', 'Deposit matches aren’t offered: give a cash reward or free spins');
      const usd = Number(r.usd ?? 0);
      if (!(usd >= 0.5 && usd <= 10_000)) throw new PlatformError('BAD_REQUEST', 'Cash: $0.50 to $10,000');
      reward = { type: 'cash', usd };
    }
    const list = [...(cur.campaigns ?? [])];
    const i = input.id ? list.findIndex((x) => x.id === input.id) : -1;
    const prev = i >= 0 ? list[i] : undefined;
    const c: Campaign = {
      id: prev?.id ?? randomId('cmp_'), name, kind, segmentId: input.segmentId || undefined,
      depositNo: kind === 'deposit' ? Math.min(10, Math.max(1, Math.floor(Number(input.depositNo ?? 1)))) : undefined,
      minUsd: kind === 'deposit' ? Math.max(0, Number(input.minUsd ?? 0)) : undefined,
      inactiveDays: kind === 'inactive' ? Math.min(365, Math.max(3, Math.floor(Number(input.inactiveDays ?? 14)))) : undefined,
      reward, emailOff: input.emailOff === true ? true : undefined, startsAt: input.startsAt ? Number(input.startsAt) : undefined, endsAt: input.endsAt ? Number(input.endsAt) : undefined,
      status: prev?.status ?? (kind === 'now' ? 'paused' : 'active'), createdAt: prev?.createdAt ?? this.now(), by: prev?.by ?? actor, sentAt: prev?.sentAt,
      stats: prev?.stats ?? { players: 0, cashUsd: 0, spins: 0 },
    };
    if (i >= 0) list[i] = c;
    else list.push(c);
    await this.store.put('settings', { ...cur, campaigns: list, id: 'global' });
    await this.audit(actor, prev ? 'campaign.update' : 'campaign.create', c.id, { name, kind, segmentId: c.segmentId, reward });
    return c;
  }
  async setCampaignStatus(id: string, status: 'active' | 'paused' | 'ended', actor: string) {
    const cur = await this.settings();
    const list = (cur.campaigns ?? []).map((c) => (c.id === id ? { ...c, status } : c));
    await this.store.put('settings', { ...cur, campaigns: list, id: 'global' });
    await this.audit(actor, 'campaign.status', id, { status });
    return list.find((c) => c.id === id);
  }
  private campaignLive(c: Campaign) {
    const now = this.now();
    return c.status === 'active' && (!c.startsAt || c.startsAt <= now) && (!c.endsAt || c.endsAt > now);
  }
  /** gives a campaign's reward to one player, once; returns false if they already had it */
  private async campaignGive(c: Campaign, playerId: string, depositUsd = 0) {
    return this.withLock('cmpgive:' + playerId, async () => {
      const p = await this.store.get('players', playerId);
      if (!p || p.campaigns?.[c.id] || p.blocked) return false;
      p.campaigns = { ...p.campaigns, [c.id]: this.now() };
      await this.store.put('players', p);
      // the cached pool still has this player without the campaign: drop it so counts and results stay true
      this.segPool = null;
      let cash = 0, spins = 0;
      if (c.reward.type === 'cash') {
        cash = c.reward.pct ? Math.min(c.reward.capUsd ?? 0, (depositUsd * c.reward.pct) / 100) : c.reward.usd ?? 0;
        cash = Math.round(cash * 100) / 100;
        if (cash > 0) {
          await this.adjustBalance(p.id, p.currency, await this.fromUsd(Math.round(cash * MICRO), p.currency), `campaign: ${c.name}`, `system:campaign`);
          await this.note(p.id, 'reward.claimed', { rewardId: `campaign:${c.id}`, amountUsd: cash });
        }
      } else {
        await this.grantFreeRounds(p.operatorId, { playerId: p.externalId, campaignId: `cmp-${c.id}`.slice(0, 64), gameIds: c.reward.gameIds, currency: p.currency, bet: await this.fromUsd(Math.round(c.reward.betUsd * MICRO), p.currency), count: c.reward.count, expiresInDays: c.reward.days }, 'system:campaign');
        spins = c.reward.count;
      }
      // the player hears about it (unless the campaign is set to stay quiet, or they turned reward emails off)
      let emailed = 0;
      if (!c.emailOff && p.email && this.mailer) emailed = (await this.sendTemplate(p.email, 'campaign', await this.campaignVars(c, cash), { player: p }).catch(() => false)) ? 1 : 0;
      await this.withLock('campaigns', async () => {
        const cur = await this.settings();
        const list = (cur.campaigns ?? []).map((x) => (x.id === c.id ? { ...x, stats: { players: x.stats.players + 1, cashUsd: Math.round((x.stats.cashUsd + cash) * 100) / 100, spins: x.stats.spins + spins, emailed: (x.stats.emailed ?? 0) + emailed } } : x));
        await this.store.put('settings', { ...cur, campaigns: list, id: 'global' });
      });
      return true;
    });
  }
  // ------------------------------------------------------------------ promo codes (Marketing → Promo codes)
  async promoCodes() {
    return ((await this.settings()).promoCodes ?? []).slice().sort((a, b) => b.createdAt - a.createdAt);
  }
  /** create or change a code: what it unlocks, the limits and the window */
  async savePromoCode(input: Partial<PromoCode>, actor: string) {
    const code = String(input.code ?? '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) throw new PlatformError('BAD_REQUEST', 'Code: 3 to 24 letters, numbers, - or _');
    const r = input.reward as PromoCode['reward'] | undefined;
    let reward: PromoCode['reward'];
    if (r?.kind === 'spins') {
      const g = await this.store.get('games', String(r.gameId ?? ''));
      if (!g || g.status !== 'live') throw new PlatformError('BAD_REQUEST', 'Pick a live game for the free spins');
      const count = Math.round(Number(r.count)), betUsd = Math.round(Number(r.betUsd) * 100) / 100, days = Math.round(Number(r.days));
      if (!(count >= 1 && count <= 500)) throw new PlatformError('BAD_REQUEST', 'Free spins: 1 to 500');
      if (!(betUsd >= 0.1 && betUsd <= 100)) throw new PlatformError('BAD_REQUEST', 'Bet per spin: $0.10 to $100');
      if (!(days >= 1 && days <= 90)) throw new PlatformError('BAD_REQUEST', 'Use within: 1 to 90 days');
      reward = { kind: 'spins', gameId: g.id, count, betUsd, days };
    } else {
      const usd = Math.round(Number(r?.usd) * 100) / 100;
      if (!(usd >= 0.5 && usd <= 5_000)) throw new PlatformError('BAD_REQUEST', 'Cash: $0.50 to $5,000');
      reward = { kind: 'cash', usd };
    }
    const maxUses = Math.max(0, Math.round(Number(input.maxUses ?? 0)));
    const newDays = Math.max(0, Math.min(365, Math.round(Number(input.newDays ?? 0))));
    const startsAt = input.startsAt ? Number(input.startsAt) : undefined;
    const endsAt = input.endsAt ? Number(input.endsAt) : undefined;
    if (startsAt && endsAt && endsAt <= startsAt) throw new PlatformError('BAD_REQUEST', 'It has to end after it starts');
    const segmentId = input.segmentId ? String(input.segmentId) : undefined;
    if (segmentId && !(await this.segments()).some((x) => x.id === segmentId)) throw new PlatformError('BAD_REQUEST', 'That segment no longer exists');
    return this.withLock('promocodes', async () => {
      const cur = await this.settings();
      const list = cur.promoCodes ?? [];
      const old = input.id ? list.find((x) => x.id === input.id) : undefined;
      if (list.some((x) => x.code === code && x.id !== old?.id)) throw new PlatformError('BAD_REQUEST', `There's already a code ${code}`);
      const next: PromoCode = { id: old?.id ?? `pc-${randomHex(5)}`, code, on: input.on !== false, reward, maxUses, uses: old?.uses ?? 0, cashUsd: old?.cashUsd ?? 0, ...(newDays ? { newDays } : {}), ...(segmentId ? { segmentId } : {}), ...(startsAt ? { startsAt } : {}), ...(endsAt ? { endsAt } : {}), ...(input.note ? { note: String(input.note).slice(0, 200) } : {}), createdAt: old?.createdAt ?? this.now(), by: old?.by ?? actor, ...(old ? { updatedAt: this.now() } : {}) };
      await this.store.put('settings', { ...cur, promoCodes: old ? list.map((x) => (x.id === old.id ? next : x)) : [next, ...list], id: 'global' });
      await this.audit(actor, old ? 'promo.update' : 'promo.create', next.id, { code, reward, maxUses });
      return next;
    });
  }
  async deletePromoCode(id: string, actor: string) {
    return this.withLock('promocodes', async () => {
      const cur = await this.settings();
      const c = (cur.promoCodes ?? []).find((x) => x.id === id);
      if (!c) return { ok: true };
      await this.store.put('settings', { ...cur, promoCodes: (cur.promoCodes ?? []).filter((x) => x.id !== id), id: 'global' });
      await this.audit(actor, 'promo.delete', id, { code: c.code });
      return { ok: true };
    });
  }
  /** a player types a code in the wallet: checked, then what it unlocks goes straight in (once per player) */
  async redeemCode(operatorId: string, externalId: string, raw: string) {
    const code = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) throw new PlatformError('BAD_REQUEST', 'Enter a code');
    const id = `${operatorId}:${externalId}`;
    return this.withLock(`promo:${id}`, async () => {
      const p = await this.player(id);
      if (p.blocked) throw new PlatformError('PLAYER_BLOCKED');
      this.assertNoBreak(p);
      // a few wrong guesses an hour, so codes can't be found by trying them all
      const tries = ((await this.store.get('heads', `pctry:${id}`)) as unknown as { n: number; at: number } | undefined) ?? { n: 0, at: this.now() };
      const fresh = this.now() - tries.at > 3_600_000 ? { n: 0, at: this.now() } : tries;
      if (fresh.n >= 10) throw new PlatformError('RATE_LIMITED', 'Too many codes tried: try again in an hour');
      const c = (await this.promoCodes()).find((x) => x.code === code);
      const wrong = async (msg: string) => {
        await this.store.put('heads', { id: `pctry:${id}`, ...fresh, n: fresh.n + 1 } as never);
        return new PlatformError('BAD_REQUEST', msg);
      };
      if (!c || !c.on) throw await wrong(`“${code}” isn’t a valid code`);
      if (c.startsAt && this.now() < c.startsAt) throw new PlatformError('BAD_REQUEST', 'This code isn’t active yet');
      if (c.endsAt && this.now() >= c.endsAt) throw new PlatformError('BAD_REQUEST', 'This code has expired');
      if (c.maxUses && c.uses >= c.maxUses) throw new PlatformError('BAD_REQUEST', 'This code has been fully used');
      if (p.claims?.[`promo:${c.id}`]) throw new PlatformError('BAD_REQUEST', 'You’ve already used this code');
      if (!p.email || !p.verified) throw new PlatformError('BAD_REQUEST', 'Confirm your email first, then use the code');
      if (p.test) throw new PlatformError('BAD_REQUEST', 'Test accounts can’t use promo codes');
      if (c.newDays && this.now() - p.createdAt > c.newDays * DAY) throw new PlatformError('BAD_REQUEST', 'This code is for new players only');
      if (c.segmentId) {
        const seg = (await this.segments()).find((x) => x.id === c.segmentId);
        const prof = (await this.store.get('profiles', p.id)) ?? undefined;
        if (!seg || !segMatch(seg, segFacts(p, prof, this.now()))) throw new PlatformError('BAD_REQUEST', 'This code isn’t available on your account');
      }
      // count the use first (under the codes' lock), so a limited code can't be used past its limit
      const ok = await this.withLock('promocodes', async () => {
        const cur = await this.settings();
        const now = (cur.promoCodes ?? []).find((x) => x.id === c.id);
        if (!now || (now.maxUses && now.uses >= now.maxUses)) return false;
        const cash = now.reward.kind === 'cash' ? now.reward.usd : 0;
        await this.store.put('settings', { ...cur, promoCodes: (cur.promoCodes ?? []).map((x) => (x.id === c.id ? { ...x, uses: x.uses + 1, cashUsd: Math.round((x.cashUsd + cash) * 100) / 100 } : x)), id: 'global' });
        return true;
      });
      if (!ok) throw new PlatformError('BAD_REQUEST', 'This code has been fully used');
      p.claims = { ...(p.claims ?? {}), [`promo:${c.id}`]: this.now() };
      await this.store.put('players', p);
      let what = '';
      if (c.reward.kind === 'cash') {
        await this.adjustBalance(p.id, p.currency, await this.fromUsd(Math.round(c.reward.usd * MICRO), p.currency), `promo code ${c.code}`, 'system:promo');
        what = `$${c.reward.usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} cash`;
      } else {
        const g = await this.store.get('games', c.reward.gameId);
        await this.grantFreeRounds(p.operatorId, { playerId: p.externalId, campaignId: `promo-${c.id}`.slice(0, 64), gameIds: [c.reward.gameId], currency: p.currency, bet: await this.fromUsd(Math.round(c.reward.betUsd * MICRO), p.currency), count: c.reward.count, expiresInDays: c.reward.days }, 'system:promo');
        what = `${c.reward.count} free ${g && BOOKLESS_MECHANICS.includes(g.mechanic) ? 'bets' : 'spins'}${g ? ` on ${g.name}` : ''}`;
      }
      await this.audit('system:promo', 'promo.redeem', p.id, { code: c.code, reward: what });
      await this.record({ id: this.eventId(this.now()), operatorId: p.operatorId, playerId: p.id, type: 'promo.redeemed', at: this.now(), data: { code: c.code, reward: what } }).catch(() => undefined);
      return { ok: true, what, kind: c.reward.kind, gameId: c.reward.kind === 'spins' ? c.reward.gameId : null };
    });
  }
  /** a campaign's reward, in words, for its email */
  private async campaignVars(c: Campaign, cash: number) {
    if (c.reward.type === 'spins') {
      const g = await this.store.get('games', c.reward.gameIds[0] ?? '');
      const word = g && BOOKLESS_MECHANICS.includes(g.mechanic) ? 'bets' : 'spins';
      return { reward: `${c.reward.count} free ${word}${g ? ` on ${g.name}` : ''}`, art: g?.promo ?? 'art/banners/rewards.jpg', gameLink: g ? gamePath(g.name, g.id) : 'casino', expiryLine: `Use them within ${c.reward.days} day${c.reward.days === 1 ? '' : 's'}.` };
    }
    return { reward: `$${cash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} cash`, art: 'art/banners/rewards.jpg', gameLink: 'casino', expiryLine: 'It’s real cash in your balance: play it or withdraw it.' };
  }
  /** a deposit came in: deposit campaigns for that deposit number, for players in their segment */
  private async campaignsOnDeposit(playerId: string, prof: PlayerProfile, amountUsd: number) {
    const cs = (await this.campaigns()).filter((c) => c.kind === 'deposit' && this.campaignLive(c) && c.depositNo === prof.deposits.count && amountUsd >= (c.minUsd ?? 0));
    if (!cs.length) return;
    const p = await this.store.get('players', playerId);
    if (!p?.email || p.test) return;
    const segs = await this.segments();
    for (const c of cs) {
      const seg = c.segmentId ? segs.find((x) => x.id === c.segmentId) : undefined;
      if (c.segmentId && !seg) continue;
      if (seg && !segMatch(seg, segFacts(p, prof, this.now()))) continue;
      await this.campaignGive(c, playerId, amountUsd).catch(() => false);
    }
  }
  /** churn campaigns: players in the segment who haven't played for the set days get the reward (a batch at a time) */
  async campaignsSweep() {
    const cs = (await this.campaigns()).filter((c) => c.kind === 'inactive' && this.campaignLive(c));
    let given = 0;
    if (!cs.length) return { given };
    const segs = await this.segments();
    const now = this.now();
    const pool = await this.segPlayers();
    for (const c of cs) {
      const seg = c.segmentId ? segs.find((x) => x.id === c.segmentId) : undefined;
      for (const x of pool) {
        if (given >= 200) return { given };
        if (x.p.campaigns?.[c.id]) continue;
        const f = segFacts(x.p, x.prof, now);
        if ((f.lastActiveDays as number) < (c.inactiveDays ?? 14)) continue;
        if (seg && !segMatch(seg, f)) continue;
        if (await this.campaignGive(c, x.p.id).catch(() => false)) given++;
      }
    }
    return { given };
  }
  /** a one-off campaign: everyone in the segment gets it now (once each) */
  async sendCampaign(id: string, actor: string) {
    const c = (await this.campaigns()).find((x) => x.id === id);
    if (!c) throw new PlatformError('NOT_FOUND', 'campaign');
    if (c.kind !== 'now') throw new PlatformError('BAD_REQUEST', 'Only a send-now campaign is sent by hand');
    const seg = c.segmentId ? (await this.segments()).find((x) => x.id === c.segmentId) : undefined;
    if (c.segmentId && !seg) throw new PlatformError('BAD_REQUEST', 'Its segment no longer exists');
    const members = seg ? await this.segmentMembers(seg) : await this.segPlayers();
    if (members.length > 20_000) throw new PlatformError('BAD_REQUEST', `That’s ${members.length} players: narrow the segment to 20,000 or fewer`);
    let given = 0;
    for (const x of members) if (await this.campaignGive({ ...c, status: 'active' }, x.p.id).catch(() => false)) given++;
    await this.setCampaignStatus(id, 'ended', actor);
    const cur = await this.settings();
    await this.store.put('settings', { ...cur, campaigns: (cur.campaigns ?? []).map((x) => (x.id === id ? { ...x, sentAt: this.now() } : x)), id: 'global' });
    await this.audit(actor, 'campaign.send', id, { players: given });
    return { given, of: members.length };
  }
  /** what a campaign did: who got it, what it cost, and how many have played or deposited since */
  async campaignResults(id: string) {
    const c = (await this.campaigns()).find((x) => x.id === id);
    if (!c) throw new PlatformError('NOT_FOUND', 'campaign');
    const pool = await this.segPlayers();
    let back = 0, deposited = 0, depositsUsd = 0, n = 0;
    for (const x of pool) {
      const at = x.p.campaigns?.[c.id];
      if (!at) continue;
      n++;
      if ((x.prof?.play.lastAt ?? 0) > at) back++;
      if ((x.prof?.deposits.lastAt ?? 0) > at) {
        deposited++;
        depositsUsd += x.prof?.deposits.lastUsd ?? 0;
      }
    }
    return { campaign: c, players: n, playedSince: back, depositedSince: deposited, lastDepositsUsd: Math.round(depositsUsd * 100) / 100 };
  }

  // ------------------------------------------------------------------ partner area (affiliates sign in)
  /** staff invite an affiliate to the partner area: a one-time link to set their password (7 days; a new one replaces it) */
  async affiliateInvite(code: string, actor: string) {
    const a = (await this.affiliates()).find((x) => x.code === code);
    if (!a?.email) throw new PlatformError('BAD_REQUEST', 'Add the affiliate’s email first');
    const token = randomHex(24);
    const login: AffLogin = { ...((await this.store.get('affLogins', code)) ?? { id: code, email: a.email }), email: a.email, inviteHash: await sha256Hex(token), inviteUntil: this.now() + 7 * 86_400_000 };
    await this.store.put('affLogins', login);
    await this.setAffPortal(code, { status: a.portal?.status === 'active' ? 'active' : 'invited', invitedAt: this.now() });
    await this.audit(actor, 'affiliate.invite', code);
    const link = `${this.opts.publicUrl ?? ''}partners/?invite=${token}`;
    const mailed = await this.sendTemplate(a.email, 'partner-invite', { name: a.contact ?? a.name, link });
    return { token, path: `partners/?invite=${token}`, mailed, expiresAt: login.inviteUntil };
  }
  private async setAffPortal(code: string, portal: Partial<NonNullable<Affiliate['portal']>>) {
    const cur = await this.settings();
    const list = (cur.affiliates ?? []).map((a) => (a.code === code ? { ...a, portal: { status: 'invited' as const, ...a.portal, ...portal } } : a));
    await this.store.put('settings', { ...cur, affiliates: list, id: 'global' });
  }
  private async affToken(login: AffLogin) {
    const body = b64u(JSON.stringify({ c: login.id, v: login.tokenVer ?? 0, e: this.now() + 7 * 86_400_000 }));
    return `af.${body}.${await hmacHex(await this.sessionSecret(), 'aff:' + body)}`;
  }
  private async affFromToken(token: unknown) {
    const m = /^af\.([\w-]+)\.([0-9a-f]+)$/.exec(String(token ?? ''));
    const bad = new PlatformError('UNAUTHORIZED', 'Please sign in again');
    if (!m || !safeEqual(m[2]!, await hmacHex(await this.sessionSecret(), 'aff:' + m[1]!))) throw bad;
    const b = JSON.parse(unb64u(m[1]!)) as { c: string; v: number; e: number };
    const login = await this.store.get('affLogins', b.c);
    const a = (await this.affiliates()).find((x) => x.code === b.c);
    if (!login || !a || b.e < this.now() || (login.tokenVer ?? 0) !== b.v) throw bad;
    if (!a.active) throw new PlatformError('FORBIDDEN', 'This partner account is paused. Contact your account manager.');
    return { a, login };
  }
  /** the affiliate opens their invite and sets a password; signed in straight away */
  async affAcceptInvite(token: string, password: string) {
    const h = await sha256Hex(String(token ?? ''));
    const login = ((await this.store.list('affLogins', { limit: 100_000 })) as AffLogin[]).find((x) => x.inviteHash && safeEqual(x.inviteHash, h));
    if (!login || !login.inviteUntil || login.inviteUntil < this.now()) throw new PlatformError('BAD_REQUEST', 'This invite has expired or was already used. Ask your account manager for a new one.');
    await this.newPasswordOk(String(password ?? ''), login.email);
    const { hash, salt, iter } = await hashPassword(String(password));
    Object.assign(login, { passwordHash: hash, salt, pwIter: iter, tokenVer: (login.tokenVer ?? 0) + 1, inviteHash: undefined, inviteUntil: undefined, loginFails: 0, lockedUntil: undefined });
    await this.store.put('affLogins', login);
    await this.setAffPortal(login.id, { status: 'active', lastLoginAt: this.now() });
    await this.audit(`affiliate:${login.id}`, 'affiliate.passwordSet', login.id);
    return { affToken: await this.affToken(login) };
  }
  async affLogin(email: string, password: string, meta: ReqMeta = {}) {
    await this.ipGate(meta);
    const em = String(email ?? '').trim().toLowerCase();
    const login = ((await this.store.list('affLogins', { where: { email: em } as Partial<AffLogin>, limit: 1 })) as AffLogin[])[0];
    if (!login?.passwordHash) {
      await verifyPassword(String(password ?? ''), { passwordHash: 'x', salt: '00', pwIter: PW_ITER }).catch(() => undefined);
      await this.noteAuthFail(meta, em);
      throw new PlatformError('UNAUTHORIZED', 'wrong email or password');
    }
    try {
      await this.signIn(login, String(password ?? ''), undefined, (x) => this.store.put('affLogins', x as AffLogin));
    } catch (e) {
      if (e instanceof PlatformError && e.code === 'UNAUTHORIZED') await this.noteAuthFail(meta, em);
      throw e;
    }
    await this.store.put('affLogins', login);
    await this.setAffPortal(login.id, { status: 'active', lastLoginAt: this.now() });
    return { affToken: await this.affToken(login) };
  }
  /** forgot password in the partner area: a code by email, the same answer for any email */
  async affRequestReset(email: string, meta: ReqMeta = {}) {
    await this.ipGate(meta);
    const em = String(email ?? '').trim().toLowerCase();
    const login = ((await this.store.list('affLogins', { where: { email: em } as Partial<AffLogin>, limit: 1 })) as AffLogin[])[0];
    const out: { ok: true; testCode?: string } = { ok: true };
    if (!login?.passwordHash || (login.resetCode && this.now() - login.resetCode.sentAt < 60_000)) return out;
    const code = this.signupCode();
    login.resetCode = { hash: await sha256Hex(`${login.id}:${code}`), until: this.now() + 15 * 60_000, tries: 0, sentAt: this.now() };
    await this.store.put('affLogins', login);
    const sent = await this.sendTemplate(em, 'partner-code', { code: spacedCode(code) });
    if (!sent && (await this.settings()).showOtp) out.testCode = code;
    return out;
  }
  async affResetWithCode(email: string, code: string, next: string, meta: ReqMeta = {}) {
    await this.ipGate(meta);
    const em = String(email ?? '').trim().toLowerCase();
    const login = ((await this.store.list('affLogins', { where: { email: em } as Partial<AffLogin>, limit: 1 })) as AffLogin[])[0];
    const bad = new PlatformError('BAD_REQUEST', 'That code is wrong or has expired. Ask for a new one.');
    if (!login?.resetCode || login.resetCode.until < this.now() || login.resetCode.tries >= 5) throw bad;
    if (!safeEqual(login.resetCode.hash, await sha256Hex(`${login.id}:${String(code ?? '').trim()}`))) {
      login.resetCode.tries++;
      await this.store.put('affLogins', login);
      await this.noteAuthFail(meta, em);
      throw bad;
    }
    await this.newPasswordOk(String(next ?? ''), em);
    const { hash, salt, iter } = await hashPassword(String(next));
    Object.assign(login, { passwordHash: hash, salt, pwIter: iter, tokenVer: (login.tokenVer ?? 0) + 1, resetCode: undefined, loginFails: 0, lockedUntil: undefined });
    await this.store.put('affLogins', login);
    await this.audit(`affiliate:${login.id}`, 'affiliate.passwordReset', login.id);
    return { ok: true };
  }
  private affReportCache = new Map<number, { at: number; v: Awaited<ReturnType<Platform['affiliateReport']>> }>();
  /**
   * The partner area: the affiliate's own figures, link, players (no names or contact details) and our brand assets.
   * Figures are shared with the back office and kept for five minutes.
   */
  async affPortal(token: unknown, days = 30) {
    const { a } = await this.affFromToken(token);
    const d = [7, 30, 90].includes(days) ? days : 30;
    const now = this.now();
    let rep = this.affReportCache.get(d);
    if (!rep || now - rep.at > 300_000) {
      rep = { at: now, v: await this.affiliateReport(now - d * 86_400_000, now) };
      this.affReportCache.set(d, rep);
    }
    const row = rep.v.rows.find((r) => r.code === a.code);
    const players = (await this.store.list('players', { where: { affiliate: a.code } as Partial<Player>, limit: 5_000 })) as Player[];
    const profs = await Promise.all(players.map((p) => this.store.get('profiles', p.id)));
    const list = players
      .filter((p) => p.email && !p.test)
      .map((p, i) => {
        const pr = profs[i];
        return { ref: p.id.slice(-6).toUpperCase(), joined: p.createdAt, country: p.country ?? null, deposited: !!(p.firstDepositAt ?? pr?.deposits.firstAt), lastSeen: p.lastSeenAt ?? null, ngrUsd: pr ? Math.round((pr.play.stakeUsd - pr.play.wonUsd - pr.bonusUsd) * 100) / 100 : 0 };
      })
      .sort((x, y) => y.joined - x.joined)
      .slice(0, 500);
    const brand = (await this.settings()).brand;
    const content = await this.content();
    const custom = [...(content.homeBanners ?? []), ...(content.casinoBanners ?? [])].flatMap((b) => (b.kind === 'custom' && b.on && b.image ? [{ title: b.title, image: b.image }] : []));
    const gameArt = (await this.games()).filter((g) => g.status === 'live').flatMap((g) => [g.promo, g.tile].filter((x): x is string => !!x).slice(0, 1).map((image) => ({ title: g.name, image })));
    const banners = [...custom, ...gameArt];
    return {
      affiliate: affPublic(a),
      days: d,
      stats: row ?? { clicks: a.clicks, signups: 0, ftds: 0, cpaFtds: 0, depositsUsd: 0, ngrUsd: 0, commissionUsd: 0, players: 0 },
      players: list,
      kit: { logo: brand?.logo ?? null, mark: brand?.mark ?? null, banners: banners.slice(0, 24) },
    };
  }
  /** the affiliate keeps their own business, channel and payout details up to date (deal and status stay with staff) */
  async affUpdate(token: unknown, patch: Partial<Affiliate>) {
    const { a } = await this.affFromToken(token);
    const cur = await this.settings();
    const next = { ...a, ...cleanAffProfile(patch, a) };
    await this.store.put('settings', { ...cur, affiliates: (cur.affiliates ?? []).map((x) => (x.code === a.code ? next : x)), id: 'global' });
    await this.audit(`affiliate:${a.code}`, 'affiliate.selfUpdate', a.code, { fields: Object.keys(patch ?? {}) });
    return affPublic(next);
  }

  /** someone opened an affiliate's link (the lobby sends this once per browser per code) */
  async affiliateClick(code: string) {
    const c = String(code ?? '').trim().toLowerCase();
    return this.withLock('affiliates', async () => {
      const cur = await this.settings();
      const list = cur.affiliates ?? [];
      const a = list.find((x) => x.code === c && x.active);
      if (!a) return { ok: false };
      a.clicks++;
      await this.store.put('settings', { ...cur, affiliates: list, id: 'global' });
      return { ok: true };
    });
  }
  /**
   * Affiliates report for a period: per affiliate, their sign-ups, first deposits, deposits, what their players made the
   * casino (NGR) and the commission owed; plus where all new players came from (affiliates, friends' referrals, direct).
   */
  async affiliateReport(fromMs: number, toMs: number) {
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, cur: string) => (m / MICRO) * (fx[cur] ?? 1);
    const affs = await this.affiliates();
    const [players, rounds, txs] = await Promise.all([
      this.store.list('players', { limit: 500_000 }) as Promise<Player[]>,
      this.store.list('rounds', { from: fromMs, limit: 2_000_000 }) as Promise<Round[]>,
      this.store.list('txs', { from: fromMs, limit: 500_000 }) as Promise<Tx[]>,
    ]);
    const real = players.filter((p) => !p.test && p.email);
    const byPlayer = new Map(real.map((p) => [p.id, p]));
    type Row = { code: string; name: string; deal: string; active: boolean; clicks: number; signups: number; ftds: number; cpaFtds: number; depositsUsd: number; ggrUsd: number; bonusUsd: number; ngrUsd: number; commissionUsd: number; players: number };
    const rows = new Map<string, Row>(affs.map((a) => [a.code, { code: a.code, name: a.name, deal: a.deal, active: a.active, clicks: a.clicks, signups: 0, ftds: 0, cpaFtds: 0, depositsUsd: 0, ggrUsd: 0, bonusUsd: 0, ngrUsd: 0, commissionUsd: 0, players: 0 }]));
    const inRange = (t?: number) => !!t && t >= fromMs && t <= toMs;
    const sources = { affiliate: 0, referral: 0, direct: 0 };
    const firstDep = new Map<string, number>();
    for (const t of txs) if (t.type === 'deposit' && t.status === 'ok' && t.createdAt <= toMs) {
      const p = byPlayer.get(t.playerId);
      if (!p) continue;
      const v = usd(t.amount, t.currency);
      if (p.firstDepositAt && Math.abs(t.createdAt - p.firstDepositAt) < 60_000 && !firstDep.has(p.id)) firstDep.set(p.id, v);
      const r = p.affiliate ? rows.get(p.affiliate) : undefined;
      if (r) r.depositsUsd += v;
    }
    for (const p of real) {
      if (inRange(p.createdAt)) sources[p.affiliate ? 'affiliate' : p.referredBy ? 'referral' : 'direct']++;
      const r = p.affiliate ? rows.get(p.affiliate) : undefined;
      if (!r) continue;
      r.players++;
      if (inRange(p.createdAt)) r.signups++;
      if (inRange(p.firstDepositAt)) {
        r.ftds++;
        const a = affs.find((x) => x.code === r.code)!;
        if ((firstDep.get(p.id) ?? 0) >= a.cpaMinUsd) r.cpaFtds++;
      }
    }
    for (const x of rounds) {
      if (x.createdAt > toMs || x.playMode !== 'real' || x.status !== 'closed') continue;
      const p = byPlayer.get(x.playerId);
      const r = p?.affiliate ? rows.get(p.affiliate) : undefined;
      if (!r) continue;
      if (x.freeRound) r.bonusUsd += usd(x.win, x.currency);
      else r.ggrUsd += usd(x.stake - x.win, x.currency);
    }
    for (const t of txs) {
      if (t.createdAt > toMs || t.status !== 'ok' || txKind(t) !== 'bonus') continue;
      const p = byPlayer.get(t.playerId);
      const r = p?.affiliate ? rows.get(p.affiliate) : undefined;
      if (r) r.bonusUsd += usd(t.amount, t.currency);
    }
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const out = [...rows.values()].map((r) => {
      const a = affs.find((x) => x.code === r.code)!;
      r.ngrUsd = r.ggrUsd - r.bonusUsd;
      // revenue share is paid on a positive month only: a losing period isn't charged back to the affiliate
      const rev = a.deal !== 'cpa' ? Math.max(0, r.ngrUsd) * (a.revsharePct / 100) : 0;
      const cpa = a.deal !== 'revshare' ? r.cpaFtds * a.cpaUsd : 0;
      r.commissionUsd = rev + cpa;
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' && !['clicks', 'signups', 'ftds', 'cpaFtds', 'players'].includes(k) ? r2(v) : v])) as Row;
    });
    return { rows: out.sort((a, b) => b.ngrUsd - a.ngrUsd), sources };
  }

  /** what players see right now: is the casino closed for maintenance, and is there a notice to show */
  /**
   * A short fingerprint of everything players see that the back office can change (lobby content, brand, which
   * games are on and how they're set up). Open lobbies compare it once a minute and refresh themselves when it moves,
   * so a change shows without anyone reloading. Worked out at most every 10 seconds.
   */
  private revCache: { at: number; rev: string } | null = null;
  async contentRev() {
    if (this.revCache && this.now() - this.revCache.at < 10_000) return this.revCache.rev;
    const set = await this.settings();
    const games = ((await this.store.list('games', { limit: 1000 })) as { id: string; status?: string }[]).map((g) => `${g.id}:${g.status ?? ''}`).join(',');
    const ops = (await this.store.get('operators', 'house')) as unknown;
    const src = JSON.stringify([set.levelBoosts ?? null, set.content ?? null, set.brand ?? null, set.studioName ?? null, games, (ops as { games?: unknown } | undefined)?.games ?? null]);
    let h = 2166136261;
    for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 16777619);
    const rev = (h >>> 0).toString(36);
    this.revCache = { at: this.now(), rev };
    return rev;
  }
  async siteStatus() {
    const site = (await this.settings()).site ?? {};
    const now = this.now();
    const m = site.maintenance;
    const n = site.notice;
    const closed = !!m?.on && (!m.from || m.from <= now);
    const showNotice = !!n?.on && !!n.text && (!n.startsAt || n.startsAt <= now) && (!n.endsAt || n.endsAt > now);
    return {
      maintenance: closed ? { title: m!.title, message: m!.message, backAt: m!.backAt ?? null } : null,
      notice: showNotice ? { text: n!.text, tone: n!.tone, link: n!.link ?? null, endsAt: n!.endsAt ?? null } : null,
      // maintenance booked for later (within two days): the lobby counts down to it
      upcoming: m?.on && m.from && m.from > now && m.from - now < 48 * 3_600_000 ? { from: m.from, backAt: m.backAt ?? null } : null,
      rev: await this.contentRev(),
    };
  }
  /** System → Site status: maintenance and the notice strip; saved, checked and audited */
  async updateSite(patch: NonNullable<Settings['site']>, actor: string) {
    const cur = await this.settings();
    const next = { ...(cur.site ?? {}) };
    const t = (v: unknown, max: number, what: string) => {
      const x = String(v ?? '').trim();
      if (x.length > max) throw new PlatformError('BAD_REQUEST', `${what}: ${max} characters at most`);
      return x;
    };
    const ts = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number.isFinite(Number(v)) ? Number(v) : undefined);
    if (patch.maintenance) {
      const m = patch.maintenance;
      next.maintenance = { on: !!m.on, title: t(m.title, 80, 'Title') || 'We’ll be right back', message: t(m.message, 400, 'Message') || 'The casino is closed for maintenance. Your balance is safe.', from: ts(m.from), backAt: ts(m.backAt) };
    }
    if (patch.notice) {
      const n = patch.notice;
      const text = t(n.text, 200, 'Notice');
      if (n.on && !text) throw new PlatformError('BAD_REQUEST', 'Write the notice first');
      const link = t(n.link, 300, 'Link');
      if (link && !/^(https:\/\/|\/)[^\s"'<>]*$/.test(link)) throw new PlatformError('BAD_REQUEST', 'Link: an https address or a page like /promotions');
      next.notice = { on: !!n.on, text, tone: (['info', 'warning', 'success'] as const).includes(n.tone) ? n.tone : 'info', startsAt: ts(n.startsAt), endsAt: ts(n.endsAt), link: link || undefined };
    }
    if (Array.isArray(patch.blockedCountries)) {
      const list = [...new Set(patch.blockedCountries.map((c) => String(c).trim().toUpperCase()).filter(Boolean))];
      if (list.some((c) => !/^[A-Z]{2}$/.test(c))) throw new PlatformError('BAD_REQUEST', 'Countries: two-letter codes like US, FR');
      next.blockedCountries = list;
    }
    if (patch.termsVersion !== undefined) {
      const v = Math.round(Number(patch.termsVersion));
      if (!(v >= 1 && v <= 1000)) throw new PlatformError('BAD_REQUEST', 'Terms version');
      next.termsVersion = v;
    }
    await this.store.put('settings', { ...cur, site: next, id: 'global' });
    await this.audit(actor, 'site.update', 'settings', { maintenance: next.maintenance?.on, notice: next.notice?.on, blockedCountries: next.blockedCountries?.length, termsVersion: next.termsVersion });
    return { site: next, status: await this.siteStatus() };
  }
  /** during maintenance players can't sign in, play or move money */
  async assertOpen(meta: ReqMeta = {}) {
    if ((await this.siteStatus()).maintenance) throw new PlatformError('MAINTENANCE', 'The casino is closed for maintenance. Please try again soon.');
    // the host's country (Vercel or Cloudflare, from the visitor's address); without a server (browser mode) the
    // browser's time zone is the best guess there is
    const c = String(countryOf(meta) ?? '').toUpperCase();
    if (c && ((await this.settings()).site?.blockedCountries ?? []).includes(c)) throw new PlatformError('FORBIDDEN', 'Raw Casino isn’t available in your country.');
  }
  /** a player accepts the current terms (asked again whenever the version goes up) */
  async acceptTerms(operatorId: string, externalId: string) {
    const p = await this.player(`${operatorId}:${externalId}`);
    const version = (await this.settings()).site?.termsVersion ?? 1;
    p.terms = { version, at: this.now() };
    await this.store.put('players', p);
    await this.audit(`player:${p.id}`, 'player.terms', p.id, { version });
    return { version };
  }
  /** GDPR: everything we hold about a player, as one file for them */
  async exportPlayer(id: string, actor: string) {
    const p = await this.player(id);
    const [txs, rounds, events, pays, messages] = await Promise.all([
      this.store.list('txs', { where: { playerId: id } as Partial<Tx>, limit: 100_000 }),
      this.store.list('rounds', { where: { playerId: id } as Partial<Round>, limit: 100_000 }),
      this.store.list('events', { where: { playerId: id } as Partial<PlayerEvent>, limit: 100_000 }),
      this.store.list('payments', { where: { playerId: id } as Partial<Payment>, limit: 10_000 }),
      this.store.list('messages', { where: { playerId: id } as Partial<StaffMessage>, limit: 10_000 }),
    ]);
    const { passwordHash: _h, salt: _s, tfaSecret: _t, tfaPending: _tp, resetHash: _r, verify: _v, ...account } = p as Player & Record<string, unknown>;
    await this.audit(actor, 'player.export', id);
    return { exportedAt: new Date(this.now()).toISOString(), account, transactions: txs, rounds: (rounds as Round[]).map(({ ticket: _k, ...r }) => r), activity: events, payments: pays, messages };
  }
  /**
   * GDPR: remove a player's personal details at their request. Money and play records stay (the law requires them),
   * but no longer say who it was: email, name, devices and notes go, and the account is closed.
   */
  async erasePlayer(id: string, reason: string, actor: string) {
    const why = String(reason ?? '').trim();
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: e.g. the player asked by email on 19 Dec');
    const p = await this.player(id);
    const bal = await this.playerBalance(id).catch(() => 0);
    if (typeof bal === 'number' && bal > 0) throw new PlatformError('BAD_REQUEST', 'They still have money in their balance: pay it out first');
    const erased = { ...p, email: undefined, name: `Erased ${p.id.slice(-6)}`, nameKey: undefined, passwordHash: undefined, salt: undefined, tfaSecret: undefined, notes: [], tags: [], country: undefined, blocked: true, blockKind: 'closed' as const, blockedReason: 'Personal data erased on request', erasedAt: this.now(), tokenVer: (p.tokenVer ?? 0) + 1 };
    await this.store.put('players', erased as Player);
    for (const d of (await this.store.list('devices', { where: { playerId: id } as never, limit: 1000 })) as { id: string }[]) await this.store.del('devices', d.id);
    await this.audit(actor, 'player.erase', id, { reason: why });
    return { ok: true };
  }

  /**
   * Delete a player from the back office: their personal details are erased (as for GDPR) and the account is
   * hidden from every list and search. Bets, payments and the audit log stay, as the money records must, but
   * no longer say who it was. Refused while they still have money, a game in play or a payment waiting.
   */
  async deletePlayer(id: string, reason: string, actor: string, opts: { takeBackTest?: boolean } = {}) {
    const why = String(reason ?? '').trim();
    if (!why) throw new PlatformError('BAD_REQUEST', 'Say why: e.g. a test account, or the player asked');
    const p = await this.player(id);
    if (p.deletedAt) return { ok: true };
    let bal = await this.playerBalance(id).catch(() => 0);
    // a test account's play money can go with it; a real player's money is paid out or taken back in Wallet, with a reason
    if (typeof bal === 'number' && bal > 0 && p.test && opts.takeBackTest) {
      await this.adjustBalance(id, p.currency, -bal, `Test balance taken back before deleting: ${why}`.slice(0, 200), actor);
      bal = 0;
    }
    if (typeof bal === 'number' && bal > 0) throw new PlatformError('BAD_REQUEST', p.test ? 'They still have a test balance: tick “Take back the test balance”' : 'They still have money in their balance: pay it out, or take it back in Wallet with a reason, first');
    const open = (await this.store.list('rounds', { where: { playerId: id, status: 'open' } as Partial<Round>, limit: 5 })) as Round[];
    if (open.some((r) => r.playMode === 'real')) throw new PlatformError('BAD_REQUEST', 'They have a game in play: let it settle first (RGS → Interrupted rounds)');
    const pays = (await this.store.list('payments', { where: { playerId: id } as Partial<Payment>, desc: true, limit: 200 })) as Payment[];
    if (pays.some((x) => x.status === 'pending')) throw new PlatformError('BAD_REQUEST', 'They have a deposit or withdrawal waiting: settle it first');
    if (!p.erasedAt) await this.erasePlayer(id, why, actor);
    const erased = await this.player(id);
    await this.store.put('players', { ...erased, deletedAt: this.now(), blockedReason: 'Deleted from the back office' } as Player);
    this.segPool = null;
    await this.audit(actor, 'player.delete', id, { reason: why, username: p.externalId, email: p.email ? p.email.replace(/^(.).*(@.*)$/, '$1•••$2') : undefined });
    return { ok: true };
  }

  /** System → Security: who can get in, from where, and who's been trying */
  async securityOverview(myToken?: string, meta: ReqMeta = {}) {
    const now = this.now();
    const sec = (await this.settings()).security ?? {};
    const admins = (await this.store.list('admins', { desc: false })) as AdminUser[];
    const sessions = ((await this.store.list('adminSessions', { limit: 1000 })) as AdminSession[]).filter((x) => x.expiresAt > now);
    const creds = await Promise.all(admins.map((a) => this.credsOf('admin', a.id).then((c) => c.length)));
    const audit = (await this.store.list('audit', { from: now - 14 * 86_400_000, desc: true, limit: 5000 })) as AuditEntry[];
    const signIns = audit.filter((a) => a.action === 'admin.login' || a.action === 'admin.newSignIn' || a.action === 'security.staffIpRefused').slice(0, 60);
    const blocks = audit.filter((a) => a.action === 'security.ipBlocked').slice(0, 40);
    const hour = Math.floor(now / 3_600_000) * 3_600_000;
    const fails = Array.from({ length: 24 }, (_, i) => ({ hour: hour - (23 - i) * 3_600_000, fails: this.failHours.get(hour - (23 - i) * 3_600_000) ?? 0 }));
    const blocked = [...this.blockedIps.entries()].filter(([, b]) => b.until > now).map(([ip, b]) => ({ key: encodeURIComponent(ip), ip: maskIp(ip), ...b }));
    return {
      myIp: maskIp(meta.ip),
      myIpRaw: (meta.ip ?? '').replace(/^::ffff:/, ''),
      settings: { staffIps: sec.staffIps ?? [], idleMin: sec.idleMin ?? 60 },
      botCheck: this.botCheck,
      staffMfaRequired: !!this.opts.requireStaffMfa,
      staff: admins.map((a, i) => ({ id: a.id, name: a.name, email: a.email, role: a.role, disabled: !!a.disabled, tfa: !!a.tfaSecret, passkeys: creds[i] ?? 0, lastLoginAt: a.lastLoginAt ?? null })),
      sessions: sessions.map((x) => ({ key: x.id.slice(-8), mine: x.id === myToken, who: admins.find((a) => a.id === x.userId)?.email ?? '?', ip: x.ip ?? '', device: x.device ?? '', createdAt: x.createdAt ?? null, lastAt: x.lastAt ?? null, limited: !!x.limited })),
      signIns: signIns.map((a) => ({ at: a.at, action: a.action, who: a.target, detail: a.detail })),
      blocks: blocks.map((a) => ({ at: a.at, ip: a.target, detail: a.detail })),
      fails,
      blocked,
    };
  }
  async revokeStaffSession(key: string, myToken: string | undefined, actor: string) {
    const all = (await this.store.list('adminSessions', { limit: 1000 })) as AdminSession[];
    const hit = key === 'all' ? all.filter((x) => x.id !== myToken) : all.filter((x) => x.id.slice(-8) === key && x.id !== myToken);
    for (const x of hit) await this.store.del('adminSessions', x.id);
    await this.audit(actor, 'security.sessionsRevoked', key === 'all' ? 'all other sessions' : key, { count: hit.length });
    return { revoked: hit.length };
  }
  async unblockIp(key: string, actor: string) {
    const ip = decodeURIComponent(key);
    this.blockedIps.delete(ip);
    await this.audit(actor, 'security.ipUnblocked', maskIp(ip));
    return { ok: true };
  }
  async updateSecurity(patch: { staffIps?: string[]; idleMin?: number }, actor: string, meta: ReqMeta = {}) {
    const cur = await this.settings();
    const sec = { ...(cur.security ?? {}) };
    if (patch.staffIps) {
      const list = patch.staffIps.map((x) => String(x).trim()).filter(Boolean).slice(0, 50);
      for (const a of list) if (!/^[0-9a-f:.]+\*?$/i.test(a)) throw new PlatformError('BAD_REQUEST', `"${a}" isn’t an IP address or prefix`);
      const ip = (meta.ip ?? '').replace(/^::ffff:/, '');
      // never lock yourself out: the list must include where you're signed in from now
      if (list.length && !list.some((a) => (a.endsWith('*') || a.endsWith('.') ? ip.startsWith(a.replace(/\*$/, '')) : ip === a))) throw new PlatformError('BAD_REQUEST', 'add the address you’re using now first, or you’d lock yourself out');
      sec.staffIps = list;
    }
    if (patch.idleMin !== undefined) {
      const m = Math.round(Number(patch.idleMin));
      if (![15, 30, 60, 120].includes(m)) throw new PlatformError('BAD_REQUEST', 'idle time: 15, 30, 60 or 120 minutes');
      sec.idleMin = m;
    }
    await this.store.put('settings', { ...cur, security: sec, id: 'global' });
    await this.audit(actor, 'security.update', 'settings', { staffIps: sec.staffIps?.length ?? 0, idleMin: sec.idleMin });
    return sec;
  }

  // ------------------------------------------------------------------ interrupted rounds

  /** Rounds still open or mid-settlement, oldest first. */
  async unfinishedRounds(limit = 200) {
    const [open, debited] = await Promise.all([
      this.store.list('rounds', { where: { status: 'open' } as Partial<Round>, limit, desc: false }),
      this.store.list('rounds', { where: { status: 'debited' } as Partial<Round>, limit, desc: false }),
    ]);
    // an open sports bet waits for its games, sometimes days: not an unfinished round (the sports job settles it)
    return [...open, ...debited].filter((r) => r.gameId !== SPORTS_GAME_ID).sort((a, b) => a.createdAt - b.createdAt).slice(0, limit);
  }

  /** the session holding a multi-call round's state (its own, or the one a relaunch moved it to) */
  private async stateSession(r: Round): Promise<Session | undefined> {
    const holds = (s?: Session) => !!s && (s.blackjack?.roundId === r.id || s.chicken?.roundId === r.id || s.crash?.bet?.roundId === r.id);
    const own = await this.store.get('sessions', r.sessionId);
    if (holds(own)) return own;
    const others = await this.store.list('sessions', { where: { playerId: r.playerId, gameId: r.gameId } as Partial<Session>, limit: 50 });
    return others.find(holds);
  }

  /**
   * The recovery sweep (every 30 s on the server). Single-call rounds stuck
   * mid-settlement are repaired; crash bets whose round has ended are settled;
   * blackjack hands and chicken crossings left longer than the policy allows are
   * completed or voided. Expired free spins are closed.
   */
  async recoverRounds() {
    const pol = await this.rgsPolicy();
    const now = this.now();
    const games = new Map((await this.games()).map((g) => [g.id, g]));
    const out = { checked: 0, completed: 0, voided: 0, repaired: 0, waiting: 0, stuck: [] as string[], expiredGrants: 0 };
    for (const r of await this.unfinishedRounds(500)) {
      out.checked++;
      const mech = games.get(r.gameId)?.mechanic ?? '';
      const age = now - r.createdAt;
      try {
        if (STATEFUL.includes(mech)) {
          if (age < pol.autoCompleteAfterMin * 60_000) {
            out.waiting++;
            continue;
          }
          const res = await this.resolveRound(r.id, pol.unfinishedAction, 'system:recovery', `left unfinished for over ${pol.autoCompleteAfterMin} min`);
          if (res.round.status === 'voided') out.voided++;
          else out.completed++;
        } else {
          const s = mech === 'crash' ? await this.stateSession(r) : undefined;
          if ((s?.crash && now < s.crash.crashAt + 10_000) || age < pol.repairAfterSec * 1000) {
            out.waiting++;
            continue;
          }
          const res = await this.resolveRound(r.id, 'complete', 'system:recovery', mech === 'crash' ? 'crash round ended without the client' : 'settlement was interrupted');
          if (res.round.status === 'voided') out.voided++;
          else out.repaired++;
        }
      } catch (e) {
        out.stuck.push(`${r.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    for (const g of await this.store.list('freeRounds', { where: { status: 'active' } as Partial<FreeRoundGrant>, limit: 1000 }))
      if (g.expiresAt <= now) {
        await this.store.put('freeRounds', { ...g, status: 'expired' });
        await this.emit(g.operatorId, 'freerounds.expired', { grantId: g.id, campaignId: g.campaignId, externalRef: g.externalRef, playerId: extId(g.playerId), used: g.used, total: g.total, won: g.won, currency: g.currency });
        out.expiredGrants++;
      }
    return out;
  }

  /**
   * Finish an unfinished round. `complete` plays it out the safest way for the
   * player (blackjack: decline insurance and stand; chicken: cash out the lanes
   * crossed; crash: settle at the crash point; slots: pay the drawn win).
   * `void` refunds every stake taken. Either way the round records who did it and why.
   */
  async resolveRound(id: string, action: 'complete' | 'void', actor: string, reason = '') {
    const first = await this.round(id);
    return this.withLock('ses:' + first.sessionId, async () => {
      const r = await this.round(id);
      if (r.status !== 'open' && r.status !== 'debited') throw new PlatformError('BAD_REQUEST', `round is already ${r.status}`);
      const game = await this.store.get('games', r.gameId);
      const mech = game?.mechanic ?? '';
      const op = await this.operator(r.operatorId);
      const p = await this.player(r.playerId);
      const why = reason || undefined;
      const multi = STATEFUL.includes(mech) || mech === 'crash';
      const s = multi ? await this.stateSession(r) : undefined;
      if (action === 'void' || (multi && !s)) return this.voidRound(r, op, p, s, actor, why ?? 'game state was lost');
      const pendingOk = async (fn: () => Promise<unknown>) => {
        try {
          await fn();
        } catch (e) {
          // the win is recorded and will be delivered by the retry job
          if (!(e instanceof PlatformError && e.code === 'WALLET_ERROR')) throw e;
        }
      };
      if (multi && s) {
        if (mech === 'blackjack') {
          const b = s.blackjack!;
          while (b.game.phase !== 'done') bjAct(b.shoe, b.game, legalActions(b.game).includes('noInsurance') ? 'noInsurance' : 'stand');
          await this.store.put('sessions', s);
          await pendingOk(() => this.bjSettle(s));
        } else if (mech === 'chicken') {
          if (s.chicken!.lane < 1) return this.voidRound(r, op, p, s, actor, why ?? 'no lane crossed');
          await pendingOk(() => this.chickenPay(s, 'cashed'));
        } else {
          if (this.now() < s.crash!.crashAt) throw new PlatformError('BAD_REQUEST', 'crash round still running');
          if (!s.crash!.settled) await pendingOk(() => this.crashSettle(s));
        }
      } else {
        // single-call game: the outcome was drawn; finish the money side
        let cur = r;
        const txs = await this.roundTxs(r.id);
        if (cur.status === 'open') {
          if (cur.playMode !== 'real') {
            await this.store.put('rounds', { ...cur, status: 'failed', error: 'INTERRUPTED', closedAt: this.now(), resolution: { action: 'voided', by: actor, at: this.now(), reason: why } });
            await this.audit(actor, 'round.void', r.id, { reason: why });
            return { round: (await this.round(id))! };
          }
          const bet = txs.find((t) => t.id === `${r.id}:bet`);
          // the stake may or may not have been taken: refund it rather than guess
          if (cur.stake > 0 && bet?.status !== 'ok') return this.voidRound(r, op, p, undefined, actor, why ?? 'stake not confirmed');
          cur = { ...cur, status: 'debited' };
        }
        const winTx = txs.find((t) => t.type === 'win');
        if (cur.win > 0 && !winTx) {
          const call: WalletCall = { txId: `${r.id}:win`, roundId: r.id, gameId: r.gameId, sessionId: r.sessionId, currency: r.currency, amount: r.win, type: 'win', promo: r.freeRound };
          try {
            await this.tx(call, op, p, 'ok', await this.wallet(op).credit(op, p, call));
          } catch (e) {
            await this.tx(call, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
            await this.store.put('rounds', { ...cur, error: 'WIN_PENDING', resolution: { action: 'completed', by: actor, at: this.now(), reason: why } });
            await this.audit(actor, 'round.complete', r.id, { reason: why, winPending: true });
            return { round: (await this.round(id))! };
          }
        } else if (winTx?.status === 'pending') {
          await this.store.put('rounds', { ...cur, error: 'WIN_PENDING' });
          return { round: (await this.round(id))! };
        }
        const wasRolledUp = cur.error === 'WIN_PENDING';
        cur = { ...cur, status: 'closed', closedAt: this.now(), error: undefined };
        await this.store.put('rounds', cur);
        if (!wasRolledUp) await this.rollup(cur, game?.rtpVariants[cur.rtpVariant] ?? 0.96);
        for (const l of this.listeners) l({ type: 'round', round: cur });
      }
      const done = await this.round(id);
      done.resolution = { action: 'completed', by: actor, at: this.now(), reason: why };
      await this.store.put('rounds', done);
      await this.audit(actor, 'round.complete', id, { reason: why, win: done.win, status: done.status });
      if (done.playMode === 'real') await this.emit(done.operatorId, 'round.resolved', { roundId: id, playerId: extId(done.playerId), gameId: done.gameId, action: 'completed', by: actor, reason: why, stake: done.stake, win: done.win, currency: done.currency, status: done.status });
      return { round: done };
    });
  }

  /** refund every stake a round took and close it as voided */
  private async voidRound(r: Round, op: Operator, p: Player, s: Session | undefined, actor: string, reason?: string) {
    if (r.playMode === 'real') {
      const txs = await this.roundTxs(r.id);
      if (txs.some((t) => t.type === 'win' && t.status === 'ok')) throw new PlatformError('BAD_REQUEST', 'a win was already paid: complete the round instead');
      const refunded = new Set(txs.filter((t) => t.type === 'rollback').map((t) => t.refTxId));
      const bets = txs.filter((t) => t.type === 'bet' && (t.status === 'ok' || t.error === 'WALLET_ERROR') && !refunded.has(t.id));
      // a round that died before its bet was recorded: reverse the bet id in case the debit landed
      if (r.status === 'open' && r.stake > 0 && !txs.some((t) => t.type === 'bet') && !refunded.has(`${r.id}:bet`))
        bets.push({ id: `${r.id}:bet`, operatorId: r.operatorId, playerId: r.playerId, type: 'bet', amount: r.stake, currency: r.currency, status: 'failed', createdAt: r.createdAt, roundId: r.id });
      const w = this.wallet(op);
      for (const b of bets) {
        const call: WalletCall = { txId: `${b.id}:rb`, roundId: r.id, gameId: r.gameId, sessionId: r.sessionId, currency: b.currency, amount: b.amount, type: 'rollback', refTxId: b.id };
        try {
          await this.tx(call, op, p, 'ok', await w.rollback(op, p, call));
        } catch (e) {
          await this.tx(call, op, p, 'pending', undefined, e instanceof PlatformError ? e.code : String(e));
        }
      }
    } else if (s) s.funBalance = (s.funBalance ?? 0) + r.stake;
    if (s) {
      if (s.blackjack?.roundId === r.id) s.blackjack = undefined;
      if (s.chicken?.roundId === r.id) s.chicken = undefined;
      if (s.crash?.bet?.roundId === r.id) s.crash.bet = undefined;
      await this.store.put('sessions', s);
    }
    // a free spin that never completed is given back
    if (r.freeRound) {
      const g = await this.store.get('freeRounds', r.freeRound.grantId);
      if (g) await this.store.put('freeRounds', { ...g, used: Math.max(0, g.used - 1), status: g.status === 'used' && g.expiresAt > this.now() ? 'active' : g.status });
    }
    const round: Round = { ...r, status: 'voided', win: 0, payoutX: 0, closedAt: this.now(), resolution: { action: 'voided', by: actor, at: this.now(), reason } };
    await this.store.put('rounds', round);
    await this.audit(actor, 'round.void', r.id, { reason, stake: r.stake, currency: r.currency });
    if (r.playMode === 'real') await this.emit(r.operatorId, 'round.resolved', { roundId: r.id, playerId: extId(r.playerId), gameId: r.gameId, action: 'voided', by: actor, reason, stake: r.stake, win: 0, currency: r.currency, status: 'voided' });
    return { round };
  }

  // ------------------------------------------------------------------ reconciliation

  /**
   * Reconcile one operator's day against our ledger: totals per currency, pending
   * and failed payments, unfinished rounds, and rounds whose stake or win does not
   * equal the sum of their transactions.
   */
  async reconcile(operatorId: string, day: string, actor = 'system:reconcile'): Promise<Recon> {
    await this.operator(operatorId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new PlatformError('BAD_REQUEST', 'day must be YYYY-MM-DD');
    const from = Date.parse(day + 'T00:00:00Z');
    const to = from + DAY - 1;
    const txs = await this.store.list('txs', { where: { operatorId } as Partial<Tx>, from, to, desc: false });
    const totals: Record<string, ReconTotals> = {};
    let pending = 0;
    let failed = 0;
    const byRound = new Map<string, Tx[]>();
    for (const t of txs) {
      if (t.roundId) byRound.set(t.roundId, [...(byRound.get(t.roundId) ?? []), t]);
      if (t.status === 'pending') pending++;
      if (t.status === 'failed') failed++;
      if (t.status !== 'ok') continue;
      const tt = (totals[t.currency] ??= emptyTotals());
      if (t.type === 'bet') (tt.bets++, (tt.bet += t.amount));
      else if (t.type === 'win') (tt.wins++, (tt.win += t.amount));
      else if (t.type === 'rollback') (tt.rollbacks++, (tt.rollback += t.amount));
    }
    for (const tt of Object.values(totals)) tt.net = tt.bet - tt.win - tt.rollback;
    const rounds = await this.store.list('rounds', { where: { operatorId } as Partial<Round>, from, to, desc: false });
    let unfinished = 0;
    const roundIssues: Recon['roundIssues'] = [];
    for (const r of rounds) {
      if (r.playMode !== 'real') continue;
      if (r.status === 'open' || r.status === 'debited') {
        unfinished++;
        continue;
      }
      if (r.status !== 'closed' || roundIssues.length >= 200) continue;
      let ts = byRound.get(r.id) ?? [];
      if (r.closedAt && dayOf(r.closedAt) !== day) ts = await this.roundTxs(r.id);
      const ok = ts.filter((t) => t.status === 'ok');
      const staked = ok.filter((t) => t.type === 'bet').reduce((a, t) => a + t.amount, 0) - ok.filter((t) => t.type === 'rollback').reduce((a, t) => a + t.amount, 0);
      const won = ok.filter((t) => t.type === 'win').reduce((a, t) => a + t.amount, 0);
      if (staked !== r.stake) roundIssues.push({ roundId: r.id, problem: `stake ${r.stake} but transactions take ${staked}` });
      else if (won !== r.win && !ts.some((t) => t.type === 'win' && t.status === 'pending')) roundIssues.push({ roundId: r.id, problem: `win ${r.win} but transactions pay ${won}` });
    }
    const prev = await this.store.get('recons', `${operatorId}|${day}`);
    const rec: Recon = {
      id: `${operatorId}|${day}`, day, operatorId, totals, txs: txs.length, pending, failed, unfinished, roundIssues,
      operatorReport: prev?.operatorReport, diffs: prev?.diffs, runAt: this.now(), runBy: actor, status: 'clean',
    };
    rec.status = roundIssues.length || pending || unfinished ? 'issues' : rec.operatorReport ? (rec.diffs?.length ? 'mismatch' : 'matched') : 'clean';
    await this.store.put('recons', rec);
    if (actor !== 'system:reconcile') await this.audit(actor, 'recon.run', rec.id, { status: rec.status });
    return rec;
  }

  /** Match the operator's own transaction report for a day against ours, transaction by transaction. */
  async reconcileImport(operatorId: string, day: string, rows: { txId: string; type?: string; amount: number; currency?: string }[], actor: string) {
    if (!Array.isArray(rows) || rows.length > 200_000) throw new PlatformError('BAD_REQUEST', 'rows: up to 200,000 transactions');
    const rec = await this.reconcile(operatorId, day, actor);
    const from = Date.parse(day + 'T00:00:00Z');
    const ours = new Map((await this.store.list('txs', { where: { operatorId, status: 'ok' } as Partial<Tx>, from, to: from + DAY - 1 })).map((t) => [t.id, t]));
    const theirs = new Map<string, { txId: string; type?: string; amount: number; currency?: string }>();
    const totals: Record<string, ReconTotals> = {};
    for (const r of rows) {
      const txId = String(r.txId ?? '').trim();
      if (!txId) continue;
      const amount = Math.round(Number(r.amount));
      theirs.set(txId, { ...r, txId, amount });
      const cur = r.currency ?? ours.get(txId)?.currency ?? '?';
      const tt = (totals[cur] ??= emptyTotals());
      const type = r.type ?? ours.get(txId)?.type;
      if (type === 'bet') (tt.bets++, (tt.bet += amount));
      else if (type === 'win') (tt.wins++, (tt.win += amount));
      else if (type === 'rollback') (tt.rollbacks++, (tt.rollback += amount));
    }
    for (const tt of Object.values(totals)) tt.net = tt.bet - tt.win - tt.rollback;
    const diffs: NonNullable<Recon['diffs']> = [];
    for (const [id, t] of ours) {
      const o = theirs.get(id);
      if (!o) diffs.push({ txId: id, problem: 'missingAtOperator', ours: t.amount });
      else if (o.amount !== t.amount) diffs.push({ txId: id, problem: 'amountMismatch', ours: t.amount, theirs: o.amount });
      else if (o.type && o.type !== t.type) diffs.push({ txId: id, problem: 'typeMismatch', ours: t.amount, theirs: o.amount });
    }
    for (const [id, o] of theirs) {
      if (ours.has(id)) continue;
      const elsewhere = await this.store.get('txs', id);
      // a tx booked by the operator just across midnight is not a difference
      if (elsewhere?.status === 'ok' && elsewhere.operatorId === operatorId && elsewhere.amount === o.amount) continue;
      diffs.push({ txId: id, problem: 'missingAtUs', theirs: o.amount });
    }
    rec.operatorReport = { rows: theirs.size, totals, receivedAt: this.now(), by: actor };
    rec.diffs = diffs.slice(0, 500);
    rec.status = rec.roundIssues.length || rec.pending || rec.unfinished ? 'issues' : diffs.length ? 'mismatch' : 'matched';
    await this.store.put('recons', rec);
    await this.audit(actor, 'recon.import', rec.id, { rows: theirs.size, diffs: diffs.length, status: rec.status });
    return { ...rec, diffCount: diffs.length };
  }

  async recons(q: { operatorId?: string; from?: string; to?: string; limit?: number }) {
    const where: Partial<Recon> = {};
    if (q.operatorId) where.operatorId = q.operatorId;
    return this.store.list('recons', { where, from: q.from, to: q.to, limit: Math.min(500, q.limit ?? 60) });
  }

  async recon(id: string) {
    const r = await this.store.get('recons', id);
    if (!r) throw new PlatformError('NOT_FOUND', 'reconciliation');
    return r;
  }

  /** Our transactions for an operator's day, for the operator to reconcile on their side. */
  async operatorTxs(operatorId: string, day: string, offset = 0, limit = 1000) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new PlatformError('BAD_REQUEST', 'day must be YYYY-MM-DD');
    const from = Date.parse(day + 'T00:00:00Z');
    const rows = await this.store.list('txs', { where: { operatorId } as Partial<Tx>, from, to: from + DAY - 1, desc: false, offset, limit: Math.min(5000, limit) });
    return {
      day,
      offset,
      next: rows.length === Math.min(5000, limit) ? offset + rows.length : null,
      transactions: rows.map((t) => ({ txId: t.id, roundId: t.roundId, playerId: t.playerId.split(':').slice(1).join(':'), type: t.type, amount: t.amount, currency: t.currency, status: t.status, refTxId: t.refTxId, promo: t.promo, createdAt: t.createdAt })),
    };
  }

  /** Daily job: reconcile yesterday (final) and today (so far) for every operator. */
  async reconcileDaily(actor = 'system:reconcile') {
    const out: { id: string; status: Recon['status'] }[] = [];
    for (const op of await this.operators()) for (const day of [dayOf(this.now() - DAY), dayOf(this.now())]) {
      const r = await this.reconcile(op.id, day, actor);
      out.push({ id: r.id, status: r.status });
    }
    return out;
  }

  // ------------------------------------------------------------------ free spins (operator-granted)

  async grantFreeRounds(
    operatorId: string,
    input: { playerId: string; campaignId: string; gameIds: string[]; currency: string; bet: Micros; count: number; expiresAt?: number; expiresInDays?: number; externalRef?: string; mode?: string },
    actor: string,
  ) {
    const op = await this.operator(operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    const campaignId = String(input.campaignId ?? '').trim();
    if (!/^[\w.-]{1,64}$/.test(campaignId)) throw new PlatformError('BAD_REQUEST', 'campaignId: letters, digits, . _ - (up to 64)');
    const gameIds = [...new Set((input.gameIds ?? []).map(String))];
    if (!gameIds.length) throw new PlatformError('BAD_REQUEST', 'pick at least one game');
    for (const id of gameIds) {
      const g = await this.store.get('games', id);
      if (!g) throw new PlatformError('NOT_FOUND', `game ${id}`);
      // Originals and scratch cards take free bets (Blackjack and Craps, with their multi-step bets, don't yet)
      if (BOOKLESS_MECHANICS.includes(g.mechanic) && !FREE_BET_MECHANICS.includes(g.mechanic)) throw new PlatformError('BAD_REQUEST', `${g.name}: free bets aren’t available on this game yet`);
      if (g.status === 'disabled' || !this.gameCfg(op, g).enabled) throw new PlatformError('GAME_DISABLED', g.name);
    }
    if (!op.currencies.includes(input.currency)) throw new PlatformError('BAD_REQUEST', `currency ${input.currency} not enabled`);
    const count = Math.floor(Number(input.count));
    if (!(count >= 1 && count <= 1000)) throw new PlatformError('BAD_REQUEST', 'count: 1 to 1000 spins');
    const bet = Math.round(Number(input.bet));
    const fx = (await this.settings()).fxToUsd[input.currency] ?? 1;
    if (!(bet > 0) || bet * fx < op.limits.minBet * 0.98 || bet * fx > op.limits.maxBet * 1.02) throw new PlatformError('LIMIT_EXCEEDED', 'bet outside limits');
    const expiresAt = input.expiresAt ? Number(input.expiresAt) : this.now() + (input.expiresInDays ?? 7) * DAY;
    if (!(expiresAt > this.now() && expiresAt <= this.now() + 366 * DAY)) throw new PlatformError('BAD_REQUEST', 'expiry must be within a year');
    if (input.externalRef) {
      const dup = (await this.store.list('freeRounds', { where: { operatorId, externalRef: String(input.externalRef) } as Partial<FreeRoundGrant>, limit: 1 }))[0];
      if (dup) return dup; // the operator retried a grant it already made
    }
    const p = await this.ensurePlayer(op, String(input.playerId), input.currency);
    const g: FreeRoundGrant = {
      id: 'fr_' + randomHex(10), operatorId, playerId: p.id, campaignId, gameIds, currency: input.currency, bet, total: count, used: 0, won: 0,
      expiresAt, status: 'active', createdAt: this.now(), createdBy: actor, externalRef: input.externalRef ? String(input.externalRef) : undefined,
    };
    if (input.mode && input.mode !== 'base') {
      // a free bonus round: one game, and a mode that game really has
      if (gameIds.length !== 1) throw new PlatformError('BAD_REQUEST', 'a bonus round is for one game');
      const op2 = await this.operator(operatorId);
      const gm = (await this.store.get('games', gameIds[0]!))!;
      if (!(await this.books.table(gm.id, input.mode, this.gameCfg(op2, gm).rtpVariant))) throw new PlatformError('BAD_REQUEST', `${gm.name} has no ${input.mode} bonus`);
      g.mode = input.mode;
    }
    await this.store.put('freeRounds', g);
    await this.audit(actor, 'freeRounds.grant', g.id, { playerId: p.id, campaignId, gameIds, count, bet, currency: g.currency });
    await this.emit(operatorId, 'freerounds.granted', { grantId: g.id, campaignId, externalRef: g.externalRef, playerId: extId(p.id), gameIds, bet, total: count, currency: g.currency, expiresAt });
    await this.note(p.id, 'freespins.granted', { grantId: g.id, campaignId, gameIds, count, betUsd: await this.usd(bet, g.currency) });
    return g;
  }

  // ------------------------------------------------------------------ booster packs

  /** the pack catalogue: shipped packs, with back-office edits on top */
  async packs(all = false): Promise<Pack[]> {
    const stored = await this.store.list('packs', { limit: 500 });
    const have = new Set(stored.map((p) => p.id));
    const list = [...stored, ...DEFAULT_PACKS.filter((p) => !have.has(p.id))].sort((a, b) => a.sort - b.sort);
    return all ? list : list.filter((p) => p.status === 'live');
  }

  async pack(id: string) {
    const p = (await this.packs(true)).find((x) => x.id === id);
    if (!p) throw new PlatformError('NOT_FOUND', 'pack');
    return p;
  }

  /** USD micros → the currency's micros */
  private async fromUsd(m: Micros, currency: string) {
    const fx = (await this.settings()).fxToUsd[currency] ?? 1;
    return Math.round(m / fx);
  }

  /** what a casino's players see: live packs whose games are on, priced in their currency */
  async packShop(operatorId: string, currency: string) {
    const op = await this.operator(operatorId);
    const games = await this.store.list('games', { limit: 500 });
    const on = (id: string) => {
      const g = games.find((x) => x.id === id);
      return !!g && g.status !== 'disabled' && this.gameCfg(op, g).enabled;
    };
    const name = (id: string) => games.find((g) => g.id === id)?.name ?? id;
    const out = [];
    for (const p of await this.packs()) {
      if (!p.prizes.every((x) => x.weight === 0 || on(x.gameId))) continue;
      const st = packStats(p);
      const conv = (m: number) => this.fromUsd(m, currency);
      out.push({
        id: p.id, name: p.name, label: p.label, blurb: p.blurb, art: p.art, color: p.color, sellBack: p.sellBack,
        price: await conv(p.price), currency, rtp: st.rtp, top: await conv(st.top),
        prizes: await Promise.all(
          st.prizes.filter((x) => x.weight > 0).sort((a, b) => b.worth - a.worth).map(async (x) => ({
            id: x.id, gameId: x.gameId, gameName: name(x.gameId), kind: x.kind, mode: x.mode, count: x.count,
            bet: await conv(x.bet), value: await conv(x.value), worth: await conv(x.worth), chance: x.chance, tier: x.tier, title: prizeTitle({ ...x }, name(x.gameId)),
          })),
        ),
      });
    }
    return out;
  }

  /**
   * Open packs for a player. charge: take the price from the internal wallet (the house lobby);
   * an operator with its own wallet charges the player itself and opens with charge off.
   * demo: nothing is charged or kept; the reveal is real but the prize is not.
   */
  async openPacks(operatorId: string, externalId: string, currency: string, packId: string, qty: number, opts: { charge: boolean; demo?: boolean; actor?: string } = { charge: true }) {
    const op = await this.operator(operatorId);
    if (op.status !== 'active') throw new PlatformError('OPERATOR_SUSPENDED');
    if (!op.currencies.includes(currency)) throw new PlatformError('BAD_REQUEST', `currency ${currency} not enabled`);
    const pack = await this.pack(packId);
    if (pack.status !== 'live') throw new PlatformError('BAD_REQUEST', 'pack not on sale');
    const n = Math.floor(Number(qty));
    if (!(n >= 1 && n <= 10)) throw new PlatformError('BAD_REQUEST', 'open 1 to 10 packs');
    const p = await this.ensurePlayer(op, externalId, currency);
    if (p.blocked && !opts.demo) throw new PlatformError('PLAYER_BLOCKED');
    const games = await this.store.list('games', { limit: 500 });
    const gname = (id: string) => games.find((g) => g.id === id)?.name ?? id;
    return this.withLock('player:' + p.id, async () => {
      const price = await this.fromUsd(pack.price, currency);
      let balance: Micros | undefined;
      if (opts.charge && !opts.demo) {
        if (op.walletMode !== 'internal') throw new PlatformError('BAD_REQUEST', 'this casino charges for packs itself: open with charge off');
        const bal = await this.internal.balance(op, p, currency);
        if (bal < price * n) throw new PlatformError('INSUFFICIENT_FUNDS');
        balance = await this.internal.adjust(op, p, currency, -price * n);
        const t: Tx = { id: randomId('tx_'), operatorId: op.id, playerId: p.id, type: 'pack', amount: -price * n, currency, balanceAfter: balance, status: 'ok', createdAt: this.now() };
        await this.store.put('txs', t);
        await this.ledgerAppend(t);
      }
      const st = packStats(pack);
      const live = pack.prizes.filter((x) => x.weight > 0);
      const total = live.reduce((s, x) => s + x.weight, 0);
      const opens: PackOpen[] = [];
      for (let i = 0; i < n; i++) {
        const serverSeed = randomHex(32);
        const clientSeed = randomHex(8);
        const nonce = i + 1;
        const ticket = await fairInt(total, serverSeed, clientSeed, nonce);
        let acc = 0;
        const prize = live.find((x) => ticket < (acc += x.weight))!;
        const s = st.prizes.find((x) => x.id === prize.id)!;
        const value = await this.fromUsd(prizeValue(prize), currency);
        const o: PackOpen = {
          id: 'po_' + randomHex(10), operatorId: op.id, playerId: p.id, packId: pack.id, packName: pack.name, prize: { ...prize },
          title: prizeTitle(prize, gname(prize.gameId)), tier: s.tier, chance: s.chance, currency,
          price: opts.charge && !opts.demo ? price : 0, value, worth: await this.fromUsd(prizeWorth(prize), currency), sellValue: Math.round(value * pack.sellBack), status: 'unclaimed',
          serverSeed, serverSeedHash: await sha256Hex(serverSeed), clientSeed, nonce, ticket, createdAt: this.now(),
        };
        if (!opts.demo) await this.store.put('packOpens', o);
        opens.push(o);
      }
      if (!opts.demo && opts.actor) await this.audit(opts.actor, 'packs.open', pack.id, { playerId: p.id, count: n });
      if (!opts.demo) await this.note(p.id, 'pack.opened', { packId: pack.id, count: n, costUsd: opts.charge ? Math.round((pack.price * n) / 10_000) / 100 : 0 });
      return { opens: opens.map((o) => this.publicOpen(o, opts.demo)), balance: balance ?? (op.walletMode === 'internal' ? await this.internal.balance(op, p, currency) : undefined) };
    });
  }

  private publicOpen(o: PackOpen, demo = false, play?: { left: number; started: boolean; queued: boolean }) {
    return { ...o, demo, prize: { ...o.prize }, gameId: o.prize.gameId, waiting: !!play, left: play?.left, started: play?.started ?? false, queued: play?.queued ?? false };
  }
  /** a redeemed prize whose spins aren't all played: it stays in Your prizes until they are */
  private async prizeInPlay(o: PackOpen) {
    if (o.status !== 'redeemed' || !o.grantId) return undefined;
    const g = await this.store.get('freeRounds', o.grantId);
    return g && g.status === 'active' && g.used < g.total && g.expiresAt > this.now() ? g : undefined;
  }

  /** a prize the player pressed Play on whose spins haven't started (queued behind another set): still theirs to play or sell */
  private async waitingGrant(o: PackOpen) {
    if (o.status !== 'redeemed' || !o.grantId) return undefined;
    const g = await this.store.get('freeRounds', o.grantId);
    return g && g.status === 'active' && g.used === 0 && g.expiresAt > this.now() ? g : undefined;
  }

  /** a player's pack prizes, newest first */
  async packInventory(operatorId: string, externalId: string) {
    const op = await this.operator(operatorId);
    const p = await this.ensurePlayer(op, externalId, op.currencies[0]!);
    const rows = await this.store.list('packOpens', { where: { playerId: p.id } as Partial<PackOpen>, limit: 200 });
    // queued: another set of free spins on the same game is under way, so this one plays after it
    const now = this.now();
    const busy = ((await this.store.list('freeRounds', { where: { playerId: p.id, status: 'active' } as Partial<FreeRoundGrant>, limit: 50 })) as FreeRoundGrant[]).filter((g) => g.used > 0 && g.used < g.total && g.expiresAt > now);
    return Promise.all(
      rows.map(async (o) => {
        const g = await this.prizeInPlay(o);
        if (!g) return this.publicOpen(o);
        return this.publicOpen(o, false, { left: g.total - g.used, started: g.used > 0, queued: g.used === 0 && busy.some((b) => b.id !== g.id && b.gameIds.some((x) => g.gameIds.includes(x))) });
      }),
    );
  }

  private async myOpen(operatorId: string, externalId: string, openId: string, waitingOk = false) {
    const o = await this.store.get('packOpens', openId);
    if (!o || o.operatorId !== operatorId || o.playerId !== `${operatorId}:${externalId}`) throw new PlatformError('NOT_FOUND', 'pack prize');
    if (waitingOk && (await this.waitingGrant(o))) return o;
    if (o.status !== 'unclaimed') throw new PlatformError('BAD_REQUEST', o.status === 'sold' ? 'already sold back' : 'already redeemed');
    return o;
  }

  /** turn a prize into free spins (or a free bonus round) on its game; the game then opens with it on */
  async redeemPack(operatorId: string, externalId: string, openId: string) {
    const o = await this.myOpen(operatorId, externalId, openId);
    return this.withLock('pack:' + o.id, async () => {
      const grant = await this.grantFreeRounds(
        operatorId,
        {
          playerId: externalId, campaignId: `pack-${o.packId}`, gameIds: [o.prize.gameId], currency: o.currency, bet: await this.fromUsd(o.prize.bet, o.currency),
          count: o.prize.count, expiresInDays: 30, externalRef: `pack:${o.id}`, mode: o.prize.kind === 'bonus' ? o.prize.mode : undefined,
        },
        'packs',
      );
      const next: PackOpen = { ...o, status: 'redeemed', grantId: grant.id, closedAt: this.now() };
      await this.store.put('packOpens', next);
      return { open: this.publicOpen(next), grant, gameId: o.prize.gameId };
    });
  }

  /** sell a prize back for its sell value (internal wallets; an operator with its own wallet credits the player itself).
   *  A prize waiting to play (Play pressed, not a spin used yet) can still be sold: its spins are cancelled */
  async sellPack(operatorId: string, externalId: string, openId: string) {
    const o = await this.myOpen(operatorId, externalId, openId, true);
    const op = await this.operator(operatorId);
    const p = await this.player(o.playerId);
    return this.withLock('player:' + p.id, async () => {
      const cur = (await this.store.get('packOpens', o.id))!;
      if (cur.status === 'sold') throw new PlatformError('BAD_REQUEST', 'already sold back');
      if (cur.status === 'redeemed') {
        const g = await this.waitingGrant(cur);
        if (!g) throw new PlatformError('BAD_REQUEST', 'already played');
        await this.cancelFreeRounds(g.id, 'packs');
      }
      let balance: Micros | undefined;
      if (op.walletMode === 'internal') {
        balance = await this.internal.adjust(op, p, o.currency, o.sellValue);
        const t: Tx = { id: randomId('tx_'), operatorId: op.id, playerId: p.id, type: 'packSell', amount: o.sellValue, currency: o.currency, balanceAfter: balance, status: 'ok', createdAt: this.now() };
        await this.store.put('txs', t);
        await this.ledgerAppend(t);
      }
      const next: PackOpen = { ...o, status: 'sold', closedAt: this.now() };
      await this.store.put('packOpens', next);
      return { open: this.publicOpen(next), amount: o.sellValue, balance };
    });
  }

  /** back office: change a pack (price, odds, sell back, status) */
  async updatePack(id: string, patch: Partial<Pack>, actor: string) {
    const cur = await this.pack(id);
    const next: Pack = { ...cur, ...patch, id: cur.id, updatedAt: this.now() };
    if (patch.prizes) next.prizes = patch.prizes.map((x, i) => ({ ...x, id: x.id || `p${i + 1}`, count: Math.round(x.count), bet: Math.round(x.bet), weight: Math.round(x.weight) }));
    try {
      validatePack(next);
    } catch (e) {
      throw new PlatformError('BAD_REQUEST', (e as Error).message);
    }
    await this.store.put('packs', next);
    await this.audit(actor, 'packs.update', id, { price: next.price, status: next.status, rtp: Math.round(packStats(next).rtp * 10000) / 100 });
    return next;
  }

  /** back office: each pack with its maths and what players have done with it */
  async packReport() {
    const opens = await this.store.list('packOpens', { limit: 20000 });
    const fx = (await this.settings()).fxToUsd;
    const usd = (m: number, c: string) => Math.round(m * (fx[c] ?? 1));
    return (await this.packs(true)).map((p) => {
      const st = packStats(p);
      const mine = opens.filter((o) => o.packId === p.id);
      const sum = (f: (o: PackOpen) => number) => mine.reduce((s, o) => s + f(o), 0);
      const sales = sum((o) => usd(o.price, o.currency));
      return {
        pack: p, rtp: st.rtp, ev: st.ev, top: st.top, prizes: st.prizes,
        opened: mine.length, sales, prizeValue: sum((o) => usd(o.value, o.currency)),
        redeemed: mine.filter((o) => o.status === 'redeemed').length, sold: mine.filter((o) => o.status === 'sold').length,
        soldBack: sum((o) => (o.status === 'sold' ? usd(o.sellValue, o.currency) : 0)), unclaimed: mine.filter((o) => o.status === 'unclaimed').length,
      };
    });
  }

  async packOpensList(limit = 200) {
    return (await this.store.list('packOpens', { limit })).map((o) => ({ ...o, serverSeed: o.serverSeed }));
  }

  async cancelFreeRounds(id: string, actor: string, operatorId?: string) {
    const g = await this.store.get('freeRounds', id);
    if (!g || (operatorId && g.operatorId !== operatorId)) throw new PlatformError('NOT_FOUND', 'free spins');
    if (g.status !== 'active') return g;
    const next = { ...g, status: 'cancelled' as const };
    await this.store.put('freeRounds', next);
    await this.audit(actor, 'freeRounds.cancel', id, { used: g.used, total: g.total });
    await this.emit(g.operatorId, 'freerounds.cancelled', { grantId: g.id, campaignId: g.campaignId, externalRef: g.externalRef, playerId: extId(g.playerId), used: g.used, total: g.total, won: g.won, currency: g.currency });
    return next;
  }

  async freeRoundGrants(q: { operatorId?: string; playerId?: string; campaignId?: string; status?: FreeRoundGrant['status']; limit?: number }) {
    const where: Partial<FreeRoundGrant> = {};
    for (const k of ['operatorId', 'playerId', 'campaignId', 'status'] as const) if (q[k]) (where as Record<string, unknown>)[k] = q[k];
    return this.store.list('freeRounds', { where, limit: Math.min(1000, q.limit ?? 200) });
  }

  /** the player's own free spins still to play: what's left, on which game, and until when (for Rewards) */
  async myFreeSpins(operatorId: string, externalId: string) {
    const now = this.now();
    const rows = (await this.store.list('freeRounds', { where: { playerId: `${operatorId}:${externalId}`, status: 'active' } as Partial<FreeRoundGrant>, limit: 50 })) as FreeRoundGrant[];
    const games = new Map((await this.store.list('games', { limit: 500 })).map((g) => [g.id, g]));
    const live = orderGrants(rows.filter((g) => g.expiresAt > now && g.used < g.total && g.gameIds.some((id) => games.get(id)?.status === 'live')));
    const firstOn = new Map<string, FreeRoundGrant>();
    return live.map((g) => {
      const gameId = g.gameIds.find((id) => games.get(id)?.status === 'live')!;
      const ahead = firstOn.get(gameId);
      if (!ahead) firstOn.set(gameId, g);
      // under way: some spins used. queued: another set on this game is under way, so this one starts after it
      return {
        id: g.id, campaignId: g.campaignId, gameId, gameName: g.gameIds.length > 1 ? 'any slot' : games.get(gameId)?.name ?? gameId, left: g.total - g.used, total: g.total, bet: g.bet, currency: g.currency, won: g.won, expiresAt: g.expiresAt, mode: g.mode,
        started: g.used > 0, queued: !!ahead && ahead.used > 0, gameIds: g.gameIds,
        // from a booster pack: it lives in Your prizes, not in the free spins list
        pack: !!g.externalRef?.startsWith('pack:'),
        // roulette, blackjack, dice and the like take free bets, not free spins
        kind: (() => { const gm = games.get(gameId); return gm && BOOKLESS_MECHANICS.includes(gm.mechanic) ? ('bets' as const) : ('spins' as const); })(),
      };
    });
  }

  /** grants rolled up per campaign: reach, spins used and what they paid */
  async freeRoundCampaigns(operatorId?: string) {
    const rows = await this.freeRoundGrants({ operatorId, limit: 1000 });
    const by = new Map<string, { campaignId: string; operatorId: string; grants: number; players: Set<string>; spins: number; used: number; won: Micros; active: number; currency: string; games: Set<string>; lastAt: number }>();
    for (const g of rows) {
      const k = `${g.operatorId}|${g.campaignId}`;
      const c = by.get(k) ?? { campaignId: g.campaignId, operatorId: g.operatorId, grants: 0, players: new Set(), spins: 0, used: 0, won: 0, active: 0, currency: g.currency, games: new Set(), lastAt: 0 };
      c.grants++;
      c.players.add(g.playerId);
      c.spins += g.total;
      c.used += g.used;
      c.won += g.won;
      if (g.status === 'active') c.active++;
      g.gameIds.forEach((x) => c.games.add(x));
      c.lastAt = Math.max(c.lastAt, g.createdAt);
      by.set(k, c);
    }
    return [...by.values()].sort((a, b) => b.lastAt - a.lastAt).map((c) => ({ ...c, players: c.players.size, games: [...c.games] }));
  }

  // ------------------------------------------------------------------ health and jobs

  /** Everything the back office needs to see that the RGS is healthy. */
  /** the casino server registers its traffic numbers here (requests, errors, response times by hour) */
  private serverStats: ((hours: number) => unknown) | null = null;
  setServerStats(fn: (hours: number) => unknown) {
    this.serverStats = fn;
  }
  /**
   * Site health, hour by hour: players on, bets, sign-ins, sign-ups, deposits and casino win, so peaks show;
   * plus the server's own requests, errors and response times when it's running.
   */
  async siteHealth(hours = 24) {
    hours = Math.max(6, Math.min(168, Math.round(hours)));
    const HOUR = 3_600_000;
    const now = this.now();
    const first = Math.floor(now / HOUR) * HOUR - (hours - 1) * HOUR;
    const fx = (await this.settings()).fxToUsd;
    const slot = (t: number) => Math.floor((t - first) / HOUR);
    const rows = Array.from({ length: hours }, (_, i) => ({ hour: first + i * HOUR, players: new Set<string>(), bets: 0, stakeUsd: 0, ggrUsd: 0, logins: 0, signups: 0, deposits: 0, depositUsd: 0, games: 0 }));
    const [rounds, events, pays] = await Promise.all([
      this.store.list('rounds', { from: first, desc: false, limit: 2_000_000 }) as Promise<Round[]>,
      this.store.list('events', { from: first, desc: false, limit: 500_000 }) as Promise<PlayerEvent[]>,
      (this.store.list('payments', { from: first, desc: false, limit: 200_000 }) as Promise<Payment[]>).then((l) => l.filter((x) => x.kind !== 'withdrawal')),
    ]);
    for (const r of rounds) {
      const row = rows[slot(r.createdAt)];
      if (!row || r.playMode === 'fun') continue;
      const k = fx[r.currency] ?? 1;
      row.bets++;
      row.players.add(r.playerId);
      row.stakeUsd += (r.stake * k) / 1e6;
      row.ggrUsd += ((r.stake - r.win) * k) / 1e6;
    }
    for (const e of events) {
      const row = rows[slot(e.at)];
      if (!row) continue;
      row.players.add(e.playerId);
      if (e.type === 'account.login') row.logins++;
      else if (e.type === 'account.registered') row.signups++;
      else if (e.type === 'game.opened') row.games++;
    }
    for (const p of pays) {
      const row = rows[slot(p.createdAt)];
      if (!row || p.status !== 'completed') continue;
      row.deposits++;
      row.depositUsd += p.amountUsd;
    }
    const live = await this.liveNow({ limit: 1 }).catch(() => null);
    return {
      hours,
      now,
      onlineNow: live?.counts.all ?? null,
      rows: rows.map((r) => ({ ...r, players: r.players.size, stakeUsd: Math.round(r.stakeUsd * 100) / 100, ggrUsd: Math.round(r.ggrUsd * 100) / 100, depositUsd: Math.round(r.depositUsd * 100) / 100 })),
      server: this.serverStats ? this.serverStats(hours) : null,
      store: this.store.kind ?? 'unknown',
    };
  }

  async rgsHealth() {
    const now = this.now();
    const [unfinished, pending, heads, recons, activeGrants, policy, failed24h] = await Promise.all([
      this.unfinishedRounds(500),
      this.store.list('txs', { where: { status: 'pending' } as Partial<Tx>, limit: 500, desc: false }),
      this.store.list('heads', { limit: 200 }),
      this.store.list('recons', { limit: 40 }),
      this.store.count('freeRounds', { where: { status: 'active' } }),
      this.rgsPolicy(),
      this.store.count('txs', { where: { status: 'failed' }, from: now - DAY }),
    ]);
    const head = (id: string) => heads.find((h) => h.id === id);
    return {
      now,
      store: this.store.kind ?? 'unknown',
      policy,
      unfinished: { total: unfinished.length, oldestAt: unfinished[0]?.createdAt ?? null, rows: unfinished.slice(0, 100) },
      pending: { total: pending.length, review: pending.filter((t) => t.review).length, oldestAt: pending[0]?.createdAt ?? null, rows: pending.slice(0, 100) },
      failed24h,
      jobs: JOBS.map((name) => {
        const h = head('job:' + name);
        const d = (h?.detail ?? {}) as { ok?: boolean; ms?: number; actor?: string; result?: unknown };
        return { name, runs: h?.seq ?? 0, at: h?.at ?? null, ok: d.ok ?? null, ms: d.ms ?? null, by: d.actor, result: d.result };
      }),
      chains: (['audit', 'ledger'] as const).map((c) => ({ chain: c, seq: head(c)?.seq ?? 0, hash: head(c)?.hash ?? GENESIS, at: head(c)?.at ?? null, verify: (head('verify:' + c)?.detail as ChainCheck | undefined) ?? null })),
      recons,
      freeRounds: { active: activeGrants },
    };
  }

  /** Run a background job now and record how it went (the server also runs them on timers). */
  async runJob(name: JobName, actor = 'system') {
    if (!JOBS.includes(name)) throw new PlatformError('BAD_REQUEST', `unknown job ${name}`);
    const t0 = Date.now();
    let ok = true;
    let result: unknown;
    // a manual run is logged first, so a chain check it starts includes its own entry
    if (actor !== 'system') await this.audit(actor, 'job.run', name);
    try {
      if (name === 'retry') result = await this.retryPending({ force: actor !== 'system' });
      else if (name === 'recovery') result = await this.recoverRounds();
      else if (name === 'sports') {
        const feed = this.sportsFeedNow();
        const synced = feed instanceof OpticFeed ? await feed.sync() : undefined;
        result = { ...(synced ? { feed: synced } : {}), ...(await this.sportsSettle()) };
      }
      else if (name === 'reconcile') result = await this.reconcileDaily(actor === 'system' ? 'system:reconcile' : actor);
      else if (name === 'webhooks') result = await this.deliverHooks({ force: actor !== 'system' });
      else if (name === 'events') result = await this.purgeEvents();
      else if (name === 'payments') result = await this.settlePayments();
      else if (name === 'alerts') result = await this.alertSweep(true);
      else if (name === 'summary') result = await this.summaryDue();
      else if (name === 'rain') result = await this.drawRains();
      else if (name === 'reminders') result = { ...(await this.tourReminders()), settled: await this.settleTournaments(), boosts: await this.boostAnnouncements(), launches: await this.gameLaunches(), lifecycle: await this.lifecycleMail() };
      else {
        const audit = await this.verifyChain('audit');
        const ledger = await this.verifyChain('ledger');
        result = { audit, ledger };
        ok = audit.ok && ledger.ok;
        if (!ok) await this.audit('system:verify', 'chain.broken', !audit.ok ? 'audit' : 'ledger', !audit.ok ? audit.brokenAt : ledger.brokenAt);
      }
    } catch (e) {
      ok = false;
      result = { error: e instanceof Error ? e.message : String(e) };
    }
    const prev = await this.store.get('heads', 'job:' + name);
    await this.store.put('heads', { id: 'job:' + name, seq: (prev?.seq ?? 0) + 1, hash: ok ? 'ok' : 'error', at: this.now(), detail: { ok, ms: Date.now() - t0, actor, result } } as Head);
    return { ok, result };
  }
}

export type SafeUser = Omit<AdminUser, 'passwordHash' | 'salt' | 'pwIter' | 'tfaSecret' | 'tfaPending' | 'loginFails' | 'lockedUntil'> & { tfa: boolean };

/** chain entry ids sort in sequence order */
const chainId = (prefix: string, seq: number) => prefix + String(seq).padStart(12, '0');
const emptyTotals = (): ReconTotals => ({ bets: 0, bet: 0, wins: 0, win: 0, rollbacks: 0, rollback: 0, net: 0 });
const safeUser = (u: AdminUser): SafeUser => {
  const { passwordHash: _h, salt: _s, pwIter: _i, tfaSecret: _t, tfaPending: _tp, loginFails: _f, lockedUntil: _l, ...rest } = u;
  return { ...rest, tfa: !!u.tfaSecret } as SafeUser;
};
/** failed sign-ins in a row before a 15-minute lock */
const MAX_FAILS = 8;
const LOCK_MS = 15 * 60_000;
const b64u = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const bytesB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64Bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** What the game client and operator see of a round (no server seed). */
export const publicRound = (r: Round) => ({
  id: r.id,
  gameId: r.gameId,
  mode: r.mode,
  playMode: r.playMode,
  currency: r.currency,
  bet: r.bet,
  stake: r.stake,
  win: r.win,
  payoutX: r.payoutX,
  bookId: r.bookId,
  serverSeedHash: r.serverSeedHash,
  clientSeed: r.clientSeed,
  nonce: r.nonce,
  ticket: r.ticket,
  status: r.status,
  createdAt: r.createdAt,
});

function addTo(a: Agg, st: DailyStat, fx: number) {
  a.rounds += st.rounds;
  a.stake += st.stake * fx;
  a.win += st.win * fx;
  a.ggr += (st.stake - st.win) * fx;
  a.expected += st.expected * fx;
  a.features += st.features;
  a.bonusBuys += st.bonusBuys;
  a.bigWins += st.bigWins;
}

function diff(a: object, b: object) {
  const out: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = (a as Record<string, unknown>)[k];
    const y = (b as Record<string, unknown>)[k];
    if (JSON.stringify(x) !== JSON.stringify(y)) out[k] = y;
  }
  return out;
}
