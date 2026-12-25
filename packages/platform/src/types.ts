import type { Pack, PackOpen } from './packs.js';
/**
 * Slot maker platform (RGS) domain types.
 *
 * Money is held as integer micro-units: 1_000_000 = 1.00 of the currency
 * (the Stake Engine convention; fine-grained enough for crypto).
 */

export type Micros = number;
export const MICRO = 1_000_000;
export const toMicros = (x: number): Micros => Math.round(x * MICRO);
export const fromMicros = (m: Micros) => m / MICRO;

/** 'base', 'bonusBuy', or the id of one of a game's buys */
export type Mode = 'base' | 'bonusBuy' | (string & {});
export type WalletMode = 'internal' | 'seamless';
export type PlayMode = 'real' | 'fun' | 'replay';

export interface Limits {
  /** smallest bet per round, USD-equivalent micros */
  minBet: Micros;
  /** largest bet per round, USD-equivalent micros */
  maxBet: Micros;
  /** cap on a single round's payout, as a multiple of the stake (0 = game's own max win) */
  maxWinX: number;
  /** cap on a single round's payout as an amount, USD-equivalent micros (0 / missing = no amount cap).
   *  Protects the operator from exposure on high-multiplier games at high stakes. */
  maxWin?: Micros;
}

/** games settled from the player's seeds alone, with no pre-simulated books */
export const BOOKLESS_MECHANICS = ['crash', 'plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'chicken', 'scratch', 'blackjack'];

/**
 * Game of the Week: a different game every 7 days (weeks start Monday, UTC), round-robin through this list.
 * Games that aren't live, or have no banner art, are skipped.
 */
export const GOTW_ROTA = ['thunder-wheel', 'lantern-lode', 'roulette', 'blackjack', 'crash', 'chicken', 'craps', 'plinko', 'dice', 'wheel'];
const GOTW_FROM = Date.UTC(2026, 11, 14); // a Monday: the week Power Monger opened the rota
export function gotwOf(games: { id: string; status?: string; promo?: string; hero?: string; banner?: string }[], at = Date.now()): string {
  const pool = GOTW_ROTA.filter((id) => {
    const g = games.find((x) => x.id === id);
    return g && g.status === 'live' && (g.promo || g.hero || g.banner);
  });
  if (!pool.length) return 'thunder-wheel';
  const week = Math.floor((at - GOTW_FROM) / (7 * 86_400_000));
  return pool[((week % pool.length) + pool.length) % pool.length]!;
}
export interface GameEntry {
  id: string;
  name: string;
  studio: string;
  mechanic: string;
  /** lobby categories */
  tags: string[];
  grid: string;
  volatility: string;
  maxWinX: number;
  /** RTP per variant id, e.g. { '96': 0.9601 } */
  rtpVariants: Record<string, number>;
  /** when the return depends on the player's choices (board, cash-out point): lowest and highest RTP */
  rtpRange?: [number, number];
  bonusBuyCost?: number;
  /** every mode the game's maths has (base + buys) */
  modes?: string[];
  /** a persistent collector (Lantern Lode's mine cart): base rounds fill it, a full one plays `mode` free */
  collector?: { capacity: number; mode: string };
  hitRate?: number;
  featureOdds?: number;
  /** relative URL of the game client */
  url: string;
  thumb?: string;
  /** lobby card: transparent PNG, the character breaking out over the card's top edge */
  card?: string;
  /** lobby tile: flat portrait art, title baked in */
  tile?: string;
  promo?: string;
  hero?: string;
  /** transparent cut-out for promo cards */
  banner?: string;
  /** lobby banner label: 'game-of-the-week' | 'hot' | 'popular' */
  spotlight?: 'game-of-the-week' | 'hot' | 'popular';
  releasedAt: string;
  status: 'live' | 'disabled' | 'development';
  description: string;
}

export interface OperatorGameConfig {
  enabled: boolean;
  rtpVariant: string;
  /** Originals (dice, plinko, wheel, crash, chicken): the RTP they pay at, 0.94–0.99; unset is 0.99 */
  originalRtp?: number;
  /** Originals except Crash (one shared round for everyone): the RTP demo play pays at, 0.94–0.99; unset is the same as
   *  real money. Players in demo always see both figures. */
  demoRtp?: number | null;
  bonusBuy: boolean;
  /** countries (ISO codes) where the game isn't offered: hidden from the lobby and refused at launch */
  blockedCountries?: string[];
  /** only players at this VIP level (index) or above see and play it; 0 or unset is everyone */
  minVipLevel?: number;
  /** a VIP game: only players up to this level index see it (e.g. a low-stakes game kept from high rollers); unset is everyone */
  maxVipLevel?: number;
  /** closed for maintenance on its own: shown as "Back soon", can't be opened */
  maintenance?: boolean;
  /** largest single bet allowed in this game (USD); unset uses the site limit */
  maxBetUsd?: number;
}

export interface Operator {
  id: string;
  name: string;
  status: 'active' | 'suspended';
  walletMode: WalletMode;
  /** seamless wallet base URL (operator side) */
  walletUrl?: string;
  apiKey: string;
  /** HMAC-SHA256 secret for both directions */
  secret: string;
  ipAllow: string[];
  currencies: string[];
  limits: Limits;
  games: Record<string, OperatorGameConfig>;
  /** players start with this much in fun mode / internal demo wallets */
  /** what a new player's internal wallet opens with (defaults to funBalance; the Real Site opens at 0) */
  openingBalance?: Micros;
  funBalance: Micros;
  /** this casino's look in the games (logo, accent, powered-by), over the platform brand */
  brand?: Partial<import('./brand.js').Brand>;
  /** where we push events (signed like every other call); events: names, or '*' for all */
  webhook?: { url: string; events: string[] };
  createdAt: number;
}

export interface Player {
  /** `${operatorId}:${externalId}` */
  id: string;
  operatorId: string;
  externalId: string;
  currency: string;
  country?: string;
  createdAt: number;
  lastSeenAt: number;
  blocked?: boolean;
  /** why the account is shut: staff suspension, closed for good, or self-excluded at the player's request; and when it reopens by itself (none = until staff reopen it) */
  blockKind?: 'suspended' | 'closed' | 'excluded';
  blockedUntil?: number;
  /** a one-time password reset link support created: its hash and when it stops working */
  resetHash?: string;
  /** forgot password: a 6-digit code sent by email (kept hashed), its expiry and wrong tries */
  resetCode?: { hash: string; until: number; tries: number; sentAt: number };
  resetUntil?: number;
  /** chat: spam limits and strikes (see chat.ts), and any mute staff set */
  chat?: import('./chat.js').ChatState;
  chatMute?: { until: number; reason: string; by: string };
  /** reward id → when it was last claimed */
  claims?: Record<string, number>;
  /** collector progress per game (Lantern Lode's mine cart) */
  carts?: Record<string, number>;
  /** VIP: the highest level whose level-up bonus has been paid */
  vipPaid?: number;
  /** missions: `${week}:${day}` → when its reward was claimed */
  missionClaims?: Record<string, number>;
  /** missions: the tier a week's missions were set at (fixed for the week once seen) */
  missionWeek?: { week: number; tier: string };
  /** emails the player has turned off (on unless set to false) */
  mailPrefs?: { tours?: boolean; boosts?: boolean; rewards?: boolean; news?: boolean; social?: boolean };
  /** survey thank-yous earned before the email was confirmed: paid the moment it is (survey id → the reward) */
  heldRewards?: Record<string, { usd?: number; spins?: { gameId: string; count: number; betUsd: number; days: number }; title: string; at: number }>;
  /** casino accounts (Real Site): login email, password hash and salt, display name; test accounts are made in the back office */
  email?: string;
  passwordHash?: string;
  salt?: string;
  /** PBKDF2 work factor of passwordHash (unset: the old 120k) */
  pwIter?: number;
  /** bumped on sign-out everywhere: session keys made before it stop working */
  tokenVer?: number;
  /** two-factor sign-in: the authenticator secret once turned on, and one being set up */
  tfaSecret?: string;
  tfaPending?: string;
  /** failed sign-ins in a row, and the lock they triggered */
  loginFails?: number;
  lockedUntil?: number;
  /** staff notes (newest last) and tags, from Player 360 */
  notes?: { id: string; at: number; by: string; text: string }[];
  tags?: string[];
  /** why staff blocked the account */
  blockedReason?: string;
  /** KYC: 'required' holds withdrawals until the documents are checked; 'verified' once they are */
  kyc?: 'required' | 'verified';
  /** the version of the terms they accepted, and when */
  terms?: { version: number; at: number };
  /** personal data removed at their request (GDPR): the account stays for the money records only */
  erasedAt?: number;
  /** deleted by staff in the back office: erased and left out of every list; the money records stay */
  deletedAt?: number;
  /** the affiliate who sent them (their code), set once at sign-up */
  affiliate?: string;
  /** VIP level staff placed them at (VIP Match); their real level is never lower than this */
  vipFloor?: number;
  /** mobile number (+ country code), when it was added, and whether the add-your-mobile gift was paid */
  phone?: string;
  phoneAt?: number;
  phoneGift?: boolean;
  /** the number on file was confirmed with a code texted to it */
  phoneVerified?: boolean;
  /** a number being added or changed, waiting for its code */
  phonePending?: string;
  /** two-step sign-in by text message (to the verified number) */
  smsTfa?: boolean;
  /** when codes were last texted (the last hour), to keep sends in check */
  smsSent?: number[];
  /** a code made here when no SMS provider is connected (test servers only): its hash, number, expiry and tries */
  smsLocal?: { to: string; hash: string; until: number; tries: number };
  /** campaigns this player has already had (campaign id → when): each gives once per player */
  campaigns?: Record<string, number>;
  /** how happy they seem: their chat mood (rolling, -1 to 1), their latest survey scores, and surveys answered or put off */
  cx?: { chat?: { avg: number; n: number; at: number }; nps?: number; npsAt?: number; csat?: number; csatAt?: number; surveys?: Record<string, { at: number; done: boolean }> };
  /**
   * Play limits (responsible gambling): the player's own, and staff's (affordability, a support request). The lower
   * of the two applies. A player lowers theirs at once; raising or removing one waits 24 hours (`pending`).
   */
  rgLimits?: { player?: RgLimitSet; staff?: RgLimitSet & { reason?: string; by?: string; at?: number }; pending?: { set: RgLimitSet; at: number } };
  /** a target to keep the level staff placed them at: wager this much every so many days, or move to `fallback` */
  vipKeep?: { level: number; wagerUsd: number; days: number; fallback: number; since: number; startWagerUsd: number; kept: number };
  kycNote?: string;
  name?: string;
  /** a break the player took (Take a break): no bets, deposits, tournaments or rain until `until` */
  rgBreak?: { until: number; at: number; days: number };
  /** an emailed code to end a break early (hashed; 15 minutes, 5 tries) */
  breakUnlock?: { hash: string; expiresAt: number; tries: number };
  /** friends invited by email from Refer a friend (newest first): pending until they join */
  invites?: { email: string; at: number; openedAt?: number }[];
  /** the username in lower case: no two players on an operator share one */
  nameKey?: string;
  test?: boolean;
  /** email confirmed with the sign-up code; until then the account finishes sign-up on its next login */
  verified?: boolean;
  verify?: { code: string; expiresAt: number; tries: number };
  /** first deposit (FTD) */
  firstDepositAt?: number;
  /** Refer-A-Friend: the player who referred this one, and when */
  referredBy?: string;
  /** asked to hear when Sports opens (the Sports page's Notify me) */
  sportsNotifyAt?: number;
  /** staff let this player bet their real balance in the sports demo (Player 360 → Sports test account) */
  sportsTest?: boolean;
  /** sportsbook limits set by staff (Player 360 → Sportsbook limits); absent = normal */
  sportsLimits?: SportsLimits;
  referredAt?: number;
  /** Refer-A-Friend: commission already paid out, in USD */
  refPaidUsd?: number;
  /** chat rain drops already collected, by rain id */
  rainClaims?: Record<string, number>;
  /** where the account is signed in: each session key names one of these; removing it signs that device out */
  sessions?: PlayerSessionInfo[];
  /** browsers (device ids) this account has signed in from */
  devices?: string[];
  /** security events the player hasn't seen yet (a sign-in from a new device, a password change) */
  secAlerts?: SecurityAlert[];
  /** the password was found in a public breach at its last sign-in: the player is asked to change it */
  pwBreached?: boolean;
  passwordChangedAt?: number;
}

export interface PlayerSessionInfo {
  id: string;
  device: string;
  ip: string;
  country?: string;
  deviceId?: string;
  createdAt: number;
  lastAt: number;
  /** how it signed in */
  via: 'password' | 'passkey' | 'signup';
}

export interface SecurityAlert {
  id: string;
  at: number;
  kind: 'signin' | 'password' | 'passkey' | 'tfa' | 'signout';
  text: string;
}

/** a passkey (WebAuthn credential) on a player or staff account */
export interface Credential {
  /** the credential id (base64url) */
  id: string;
  owner: 'player' | 'admin';
  ownerId: string;
  publicKey: string;
  counter: number;
  transports?: string[];
  name: string;
  createdAt: number;
  lastUsedAt?: number;
}

/** a browser (device id) and the accounts seen on it: several accounts on one device is how bonus farms look */
export interface DeviceSeen {
  id: string;
  players: string[];
  firstAt: number;
  lastAt: number;
}

/** a player's place in a tournament (one per player per tournament) */
export interface TourEntry {
  /** `${tourId}|${playerId}` */
  id: string;
  tourId: string;
  playerId: string;
  /** what the board shows */
  name: string;
  /** the currency the fee was paid in, and the prize is paid in */
  currency: string;
  paidUsd: number;
  /** credits received in total (the first stack plus every rebuy), micros: profit is measured from it */
  start: Micros;
  /** rebuys taken */
  rebuys?: number;
  /** credits at the last look (the live figure is on the session) */
  credits: Micros;
  /** the tournament session the stack lives on */
  sessionId?: string;
  joinedAt: number;
  /** after the end: final rank and prize (USD), and when it was paid */
  rank?: number;
  prizeUsd?: number;
  settledAt?: number;
  /** the "starts in 10 minutes" email went out */
  remindedAt?: number;
}

/** who opened a game: where the request came from and on what (kept on the session, shown with its rounds) */
export interface LaunchClient {
  ip?: string;
  country?: string;
  city?: string;
  region?: string;
  ua?: string;
  deviceId?: string;
  tz?: string;
  lang?: string;
  screen?: string;
}
export interface Session {
  /** opaque token handed to the game client */
  id: string;
  /** who opened it (lobby launches) */
  client?: LaunchClient;
  operatorId: string;
  playerId: string;
  gameId: string;
  currency: string;
  mode: PlayMode;
  rtpVariant: string;
  createdAt: number;
  expiresAt: number;
  lobbyUrl?: string;
  /** the free spins the player pressed Play on: they play first unless another set on this game is already under way */
  freeRoundId?: string;
  /** fun-mode balance lives on the session */
  funBalance?: Micros;
  /** a tournament session: funBalance is the entrant's stack of credits */
  tournamentId?: string;
  /** Crash: the round in progress for this session (crash point stays on the server until it happens) */
  crash?: CrashState;
  /** Chicken: the crossing in progress (car slots stay on the server until it ends) */
  chicken?: ChickenState;
  /** Blackjack: the hand in progress (the shoe stays on the server until the hand is over) */
  blackjack?: BlackjackState;
  /** Craps: the table (point and the bets still up); every roll is its own round */
  craps?: { point: number; bets: Record<string, number> };
}

export interface BlackjackState {
  roundId: string;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  shoe: number[];
  pp: Micros;
  t21: Micros;
  game: import('./blackjack.js').BjGame;
  /** wallet debits taken so far for this hand (doubles, split, insurance) */
  debits: number;
  /** a free bet's grant, when the hand is one (hit or stand only) */
  free?: string;
}

export interface ChickenState {
  roundId: string;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'daredevil';
  bet: Micros;
  /** a free bet's grant: no stake was taken */
  free?: string;
  /** the RTP the crossing pays at, fixed when it starts (unset: 99%) */
  rtp?: number;
  /** 25-bit mask of the car slots */
  cars: number;
  /** lanes crossed so far */
  lane: number;
  status: 'open' | 'cashed' | 'hit' | 'crossed';
  x?: number;
  win?: Micros;
  /** the payout reached the operator's max win and the crossing was paid out there */
  capped?: boolean;
}

/** the shared Crash round (kept in the settings collection under id 'crash') */
export interface CrashGlobal {
  id: 'crash';
  no: number;
  seed: string;
  hash: string;
  startAt: number;
  crashX: number;
  crashAt: number;
  ticket: number;
  /** the RTP the round was drawn at (unset: 99%) */
  rtp?: number;
  /** crashed rounds, newest first: their seeds are public now */
  past: { no: number; hash: string; seed: string; crashX: number; at: number; rtp?: number }[];
}

export interface CrashState {
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  /** take-off time (end of the betting window), ms epoch on the platform clock */
  startAt: number;
  crashX: number;
  crashAt: number;
  ticket: number;
  settled: boolean;
  bet?: { roundId: string; bet: Micros; auto: number; cashedX?: number; win?: Micros; /** a free bet's grant: no stake was taken */ free?: string };
}

/** Provably fair seed pair per player and game */
export interface SeedPair {
  /** `${playerId}|${gameId}` */
  id: string;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  /** previously revealed seeds, newest first (kept short) */
  revealed: { serverSeed: string; serverSeedHash: string; clientSeed: string; lastNonce: number; at: number }[];
}

export type RoundStatus = 'open' | 'debited' | 'closed' | 'rolledBack' | 'failed' | 'voided';
/** how an unfinished round was finished by someone other than the player */
export interface RoundResolution {
  action: 'completed' | 'voided' | 'resumed';
  /** 'system:recovery' for the sweeper, an admin's email otherwise */
  by: string;
  at: number;
  reason?: string;
}

export interface Round {
  id: string;
  operatorId: string;
  playerId: string;
  sessionId: string;
  gameId: string;
  mode: Mode;
  playMode: PlayMode;
  currency: string;
  bet: Micros;
  /** price paid: bet × mode cost */
  stake: Micros;
  win: Micros;
  payoutX: number;
  bookId: number;
  rtpVariant: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  ticket: number;
  status: RoundStatus;
  error?: string;
  /** feature tags from the book (freeSpins, holdWin, ...) */
  tags: string[];
  createdAt: number;
  closedAt?: number;
  /** played with tournament credits */
  tournamentId?: string;
  /** set when the round was finished by the recovery sweeper or an admin */
  resolution?: RoundResolution;
  /** played on an operator-granted free spin */
  freeRound?: { grantId: string; campaignId: string };
  /** a feature round (free spins, bonus) the client has not finished showing; replayed on the next launch */
  seen?: boolean;
}

export type TxType = 'bet' | 'win' | 'rollback' | 'deposit' | 'withdraw' | 'adjust' | 'pack' | 'packSell';

export interface Tx {
  /** stable across retries */
  id: string;
  roundId?: string;
  operatorId: string;
  playerId: string;
  type: TxType;
  amount: Micros;
  currency: string;
  balanceAfter?: Micros;
  status: 'ok' | 'failed' | 'pending';
  error?: string;
  createdAt: number;
  /** rollback: the tx it reverses */
  refTxId?: string;
  /** adjustments: why (reward:rakeback, mission:…, a back-office note) */
  note?: string;
  /** pending wins and rollbacks: delivery attempts so far and when the next one is due */
  attempts?: number;
  nextAttemptAt?: number;
  /** still pending after many attempts: shown to finance in the back office */
  review?: boolean;
  /** the win came from an operator-granted free spin */
  promo?: { grantId: string; campaignId: string };
}

/** Internal wallet account (operators on internal wallet, and our own demo casino) */
export interface Account {
  /** `${playerId}|${currency}` */
  id: string;
  playerId: string;
  operatorId: string;
  currency: string;
  balance: Micros;
}

/** Daily rollup: one row per day × operator × game × currency */
export interface DailyStat {
  /** `${day}|${operatorId}|${gameId}|${currency}` */
  id: string;
  day: string;
  operatorId: string;
  gameId: string;
  currency: string;
  rounds: number;
  /** total stakes (turnover) */
  stake: Micros;
  win: Micros;
  /** expected win at theoretical RTP, for realised-vs-theoretical */
  expected: Micros;
  features: number;
  bonusBuys: number;
  /** players seen that day (approximate: distinct ids kept up to 5000) */
  players: string[];
  /** the day hour by hour (UTC): real stakes (free rounds not counted), wins and rounds, so "today so far" and
   *  "the same point yesterday" read 24 numbers, not every round */
  hours?: { stake: number[]; win: number[]; rounds: number[] };
  bigWins: number;
}

export type Role = 'owner' | 'admin' | 'finance' | 'marketing' | 'risk' | 'support' | 'viewer';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  salt: string;
  pwIter?: number;
  createdAt: number;
  lastLoginAt?: number;
  disabled?: boolean;
  /** two-factor sign-in for staff */
  tfaSecret?: string;
  tfaPending?: string;
  loginFails?: number;
  lockedUntil?: number;
}

export interface AdminSession {
  id: string;
  userId: string;
  expiresAt: number;
  /** last use: a session left idle for an hour ends */
  lastAt?: number;
  /** signed in without a second factor where one is required: only setting up 2-step or a passkey is allowed */
  limited?: boolean;
  ip?: string;
  /** when it was opened, and the browser it was opened in */
  createdAt?: number;
  device?: string;
}

export interface AuditEntry {
  id: string;
  at: number;
  actor: string;
  action: string;
  target: string;
  detail?: unknown;
  /** hash chain: position, previous entry's hash, this entry's hash */
  seq?: number;
  prev?: string;
  hash?: string;
}

/** Append-only, hash-chained record of every money movement (each tx state change is one entry). */
export interface LedgerEntry {
  /** `lg_` + zero-padded seq */
  id: string;
  seq: number;
  at: number;
  txId: string;
  roundId?: string;
  operatorId: string;
  playerId: string;
  type: TxType;
  amount: Micros;
  currency: string;
  status: Tx['status'];
  balanceAfter?: Micros;
  prev: string;
  hash: string;
}

/** Head of a hash chain, or a background job's last run */
export interface Head {
  /** 'audit' | 'ledger' | 'job:<name>' */
  id: string;
  seq: number;
  hash: string;
  at: number;
  detail?: unknown;
}

/** Totals of one currency in a reconciliation */
export interface ReconTotals {
  bets: number;
  bet: Micros;
  wins: number;
  win: Micros;
  rollbacks: number;
  rollback: Micros;
  /** bet - win - rollback: what the operator should have kept */
  net: Micros;
}

/** One operator's day, matched against our ledger and (when sent) the operator's own report */
export interface Recon {
  /** `${operatorId}|${day}` */
  id: string;
  day: string;
  operatorId: string;
  status: 'clean' | 'issues' | 'matched' | 'mismatch';
  totals: Record<string, ReconTotals>;
  txs: number;
  pending: number;
  failed: number;
  /** rounds of the day still open or debited */
  unfinished: number;
  /** rounds whose stake or win does not equal the sum of their transactions */
  roundIssues: { roundId: string; problem: string }[];
  operatorReport?: { rows: number; totals: Record<string, ReconTotals>; receivedAt: number; by: string };
  diffs?: { txId: string; problem: 'missingAtOperator' | 'missingAtUs' | 'amountMismatch' | 'typeMismatch'; ours?: Micros; theirs?: Micros }[];
  runAt: number;
  runBy: string;
}

/** Free spins an operator (or the back office) gave a player */
export interface FreeRoundGrant {
  id: string;
  operatorId: string;
  playerId: string;
  /** groups grants for reporting, e.g. 'welcome-dec' */
  campaignId: string;
  gameIds: string[];
  currency: string;
  /** bet per spin, micros */
  bet: Micros;
  total: number;
  used: number;
  /** total won on these spins, micros */
  won: Micros;
  expiresAt: number;
  status: 'active' | 'used' | 'expired' | 'cancelled';
  createdAt: number;
  createdBy: string;
  /** operator's own reference, echoed back on wins */
  externalRef?: string;
  /** a bonus round instead of spins: the game mode it plays (spins are 'base') */
  mode?: string;
}

/** One thing a player did, as the CRM sees it: account, money, play, loyalty, social and lobby behaviour */
export interface PlayerEvent {
  id: string;
  operatorId: string;
  playerId: string;
  type: string;
  at: number;
  data?: Record<string, unknown>;
}

/** A player's behaviour profile, kept current from their events (amounts in USD) */
export interface PlayerProfile {
  /** the player id */
  id: string;
  operatorId: string;
  playerId: string;
  registeredAt?: number;
  lastActiveAt: number;
  lastLoginAt?: number;
  logins: number;
  deposits: { count: number; usd: number; firstAt?: number; lastAt?: number; lastUsd?: number };
  play: { rounds: number; stakeUsd: number; wonUsd: number; freeRounds: number; bestX: number; lastAt?: number; firstAt?: number };
  /** VIP progress (Originals counted at the promos multiplier) and the level it has reached */
  vipWagerUsd: number;
  vipLevel: number;
  bonusUsd: number;
  bonusBy: Record<string, number>;
  byGame: Record<string, { rounds: number; stakeUsd: number }>;
  gamesOpened: number;
  country?: string;
  source?: string;
  referrer?: string;
  updatedAt: number;
  /** today's running totals (UTC day), kept as play happens so alerts never need to re-read rounds */
  today?: { day: string; netUsd: number; depUsd: number; depAt: number[]; nearLimit: number; lossAlerted?: boolean };
  /** running totals for play limits: this day, ISO week and month (UTC), in USD */
  rg?: { day: string; week: string; month: string; wager: Record<RgPeriod, number>; loss: Record<RgPeriod, number>; deposit: Record<RgPeriod, number> };
  /** on the site right now: the lobby's heartbeat (what page or game, which kind of device, since when) */
  live?: { at: number; since: number; view?: string; gameId?: string; device?: 'phone' | 'desktop'; name?: string; acct?: boolean };
  /** this visit's real-money play, kept as it happens (so Live now never re-reads rounds): reset when a new visit starts */
  visit?: { since: number; rounds: number; stakeUsd: number; winUsd: number };
  /** where they are (from the edge: region and town), kept up to date while they're on the site */
  region?: string;
  city?: string;
  /** time on the site by day and area (lobby views, or a game as `game:<id>`), in ms; the last 90 days */
  time?: Record<string, Record<string, number>>;
  /** visits by day: how many, and how long in total (ms) */
  visitDays?: Record<string, { n: number; ms: number }>;
  /** where visits ended: the area they were in when they left */
  exits?: Record<string, number>;
}

/**
 * A rain in chat. Players join while it is open; when the timer ends it is drawn: winners are picked at random
 * (provably fair: the server seed's hash is shown while it is open) and the pot is split equally between them.
 * house: free, on a schedule. pot: paid entry, seeded by the casino, every entry grows the pot. admin: started by staff.
 */
export interface RainDrop {
  id: string;
  operatorId: string;
  kind: 'house' | 'pot' | 'admin';
  /** the casino's money in the pot (USD) */
  seedUsd: number;
  /** price to join (USD); 0 is free */
  entryUsd: number;
  /** winners: up to this many (house, admin), or this share of entrants (pot, 0..1) */
  seats: number;
  winShare?: number;
  opensAt: number;
  closesAt: number;
  status: 'open' | 'drawn';
  entrants: { playerId: string; name: string; currency: string; at: number }[];
  serverSeed: string;
  serverSeedHash: string;
  winners?: { playerId: string; name: string; amountUsd: number }[];
  /** what each winner got (USD) */
  eachUsd?: number;
  potUsd?: number;
  drawnAt?: number;
  createdBy?: string;
}

/**
 * A week of the Weekly Raffle. Tickets are numbered 1, 2, 3… in the order they're given out; at `drawAt` the
 * `winners` tickets with the lowest HMAC(serverSeed, drawId:ticket) win an equal share of the prize (provably
 * fair: the seed's hash is shown all week and the seed after the draw).
 */
export interface RaffleDraw {
  id: string;
  operatorId: string;
  /** the draw's number (#1, #2…) */
  no: number;
  /** the draw's date, yyyy-mm-dd (UTC) */
  day: string;
  opensAt: number;
  drawAt: number;
  status: 'open' | 'drawn';
  prizeUsd: number;
  winners: number;
  perTicketUsd: number;
  /** tickets given out so far: the last ticket's number */
  sold: number;
  serverSeed: string;
  serverSeedHash: string;
  /** five minutes before the draw: players were told it's about to happen */
  /** when the "draws in an hour" reminder went to ticket holders, to how many, and how many of them got the email */
  soonAt?: number;
  soonHolders?: number;
  soonSent?: number;
  calledAt?: number;
  results?: { ticket: number; playerId: string; name: string; amountUsd: number; paid: boolean }[];
  players?: number;
  drawnAt?: number;
}

/** One player's tickets in one draw */
export interface RaffleEntry {
  /** `<drawId>:<playerId>` */
  id: string;
  operatorId: string;
  playerId: string;
  /** the draw's date (its id's day), to list a draw's entries */
  day: string;
  drawId: string;
  /** the free ticket was claimed */
  free: boolean;
  tickets: number[];
  /** how many tickets the player has seen revealed (the pop-up shows the rest) */
  seen: number;
  at: number;
  updatedAt: number;
}

/** Money moving through a payment method: a deposit is pending until the network (confirmations) or the bank approves it */
export interface Payment {
  id: string;
  operatorId: string;
  playerId: string;
  /** deposits come in; withdrawals go out (held from the balance the moment they're asked for) */
  kind: 'deposit' | 'withdrawal';
  method: 'crypto' | 'card';
  /** crypto: the coin and network it was sent on */
  coin?: string;
  network?: string;
  amount: Micros;
  currency: string;
  amountUsd: number;
  /** withdrawals: pending until staff approve (completed = sent), or rejected by staff, or cancelled by the player */
  status: 'pending' | 'completed' | 'failed' | 'rejected' | 'cancelled';
  /** withdrawals: where it goes, the staff who approved it (two above the limit), why it was stopped, and what to check */
  address?: string;
  approvals?: { by: string; at: number }[];
  needsTwo?: boolean;
  rejectReason?: string;
  decidedBy?: string;
  flags?: string[];
  /** confirmations seen and needed (a card needs one: the bank's approval) */
  confirmations: number;
  needed: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  txHash?: string;
  /** test money (no cashier connected): confirmations arrive on a timer, one every stepMs */
  test?: boolean;
  stepMs?: number;
  failReason?: string;
  /** what completing it gave: first deposit, and the welcome free spins if any */
  first?: boolean;
  welcome?: { grantId: string; count: number; gameId: string; gameName: string; betUsd: number };
}

/** One webhook event for one operator, and its delivery state */
export interface HookDelivery {
  /** `wh_…`: also sent as X-Slotzi-Delivery so the operator can ignore repeats */
  id: string;
  operatorId: string;
  event: string;
  data: unknown;
  createdAt: number;
  status: 'pending' | 'delivered' | 'failed';
  attempts: number;
  nextAttemptAt?: number;
  deliveredAt?: number;
  responseStatus?: number;
  lastError?: string;
  url?: string;
}

/** How the RGS treats unfinished rounds and undelivered payments */
export interface RgsPolicy {
  /** stateful games (blackjack, chicken) left mid-round are finished after this many minutes */
  autoCompleteAfterMin: number;
  /** complete = play it out the safest way for the player; void = refund every stake */
  unfinishedAction: 'complete' | 'void';
  /** single-call games (slots, scratch, plinko, wheel) stuck mid-settlement are repaired after this many seconds */
  repairAfterSec: number;
  /** a pending payment still undelivered after this many attempts is flagged for review (it keeps retrying) */
  reviewAfterAttempts: number;
  /** longest gap between delivery attempts, seconds */
  maxRetryGapSec: number;
}

/** Platform-wide settings (one record, id 'global') */
/**
 * An alert, stored when it's raised (as the thing happens, or by the sweep every couple of minutes), so the list is
 * read page by page like any other table and never re-worked out from millions of rounds. The id is a key that
 * repeats for the same thing (the same player and rule on the same day), so it's raised once and counted after that.
 */
/**
 * One browser that landed on the site (keyed by its device id): where it came from, and how far it got. Signed-out
 * visitors are counted here; once they sign up it links to the player, so the funnel runs from landing to playing.
 */
export interface Visitor {
  id: string;
  firstAt: number;
  lastAt: number;
  visits: number;
  /** utm_source, an affiliate, a referring site, or "direct" */
  source: string;
  referrer?: string;
  landing?: string;
  /** utm_campaign: one of our tracked links (its code), an email (its template) or the campaign's own name */
  campaign?: string;
  /** came from an email: the send it was (Marketing → Emails results) */
  mail?: string;
  country?: string;
  device?: 'phone' | 'tablet' | 'desktop';
  /** milestones: played a demo round, opened sign-up, signed up, first deposit, first real-money round */
  demoAt?: number;
  registerOpenAt?: number;
  signupAt?: number;
  ftdAt?: number;
  realPlayAt?: number;
  playerId?: string;
  /** what they looked at while signed out: page views by page, the last page, and the games they tried in demo */
  pages?: Record<string, number>;
  lastPage?: string;
  demoGames?: string[];
  /** every sign-up attempt, newest last (the last 10): the email tried, and why it failed */
  signupTries?: { at: number; ok: boolean; email?: string; why?: string }[];
}

/**
 * A tracked link (Marketing → Traffic): a short address for one post, bio or ad (rawcasino.io/go/<id>) that counts
 * its clicks and sends the visitor on with the channel and the link's code, so their visit, sign-up and deposits are
 * credited to it.
 */
export interface TrackLink {
  /** the short code in the address */
  id: string;
  name: string;
  channel: string;
  /** a page of the site: "/", "/casino/originals", "/promotions" */
  dest: string;
  createdAt: number;
  by: string;
  clicks: number;
  /** clicks by day (YYYY-MM-DD), the last 120 days */
  clickDays?: Record<string, number>;
  lastClickAt?: number;
  archived?: boolean;
}

/** Money spent on marketing: an ad, an influencer, a boosted post. Against a channel, and a link if it had one */
export interface SpendEntry {
  id: string;
  /** the day the money went on */
  at: number;
  channel: string;
  linkId?: string;
  amountUsd: number;
  note: string;
  by: string;
  createdAt: number;
}

/** One email sent to one player, and what came of it: opened (the image loaded), clicked (a link in it) */
export interface MailSend {
  id: string;
  at: number;
  playerId: string;
  operatorId: string;
  template: string;
  step?: string;
  opens: number;
  openAt?: number;
  clicks: number;
  clickAt?: number;
  lastAt?: number;
}

export interface AlertDoc {
  id: string;
  at: number;
  firstAt: number;
  rule: string;
  level: 'critical' | 'warning' | 'info';
  area: 'Money' | 'Players' | 'Games' | 'Security' | 'System' | 'Marketing';
  title: string;
  detail: string;
  link: string;
  playerId?: string;
  /** open until someone marks it done; resolved when the sweep sees it's no longer true */
  status: 'open' | 'done' | 'resolved';
  count: number;
  /** raised by the sweep: it closes by itself when the condition clears */
  auto?: boolean;
  doneBy?: string;
  doneAt?: number;
}

export interface AlertChannel {
  id: string;
  kind: 'slack' | 'mattermost' | 'email';
  name: string;
  /** the incoming webhook address (a secret), or the email addresses */
  target: string;
  on: boolean;
  /** which alerts go there: by how serious, and optionally only some areas */
  levels: ('critical' | 'warning' | 'info')[];
  areas?: string[];
  /** the morning summary goes there too */
  summary?: boolean;
}

export interface AlertRules {
  /** a single win this big (USD) */
  bigWinUsd: number;
  /** the casino losing this much (USD) on one game in 24 hours */
  gameLossUsd: number;
  /** today's GGR this far (%) below the same time last week */
  ggrDropPct: number;
  /** a game paying back this many points more than its maths over 7 days (with enough play) */
  rtpDriftPts: number;
  /** a deposit this big (USD) */
  bigDepositUsd: number;
  /** a player losing this much (USD) in 24 hours (responsible gambling) */
  playerLossUsd: number;
  /** deposits in one hour by one player (responsible gambling) */
  depositsPerHour: number;
  /** withdrawals waiting longer than this (hours) */
  withdrawalWaitH: number;
  /** failed sign-ins in the last hour across the site */
  failedSignins: number;
}

export interface Affiliate {
  /** the code in their link: ?a=CODE */
  code: string;
  name: string;
  email?: string;
  /** revshare: share of the NGR their players make; cpa: a fixed amount per first deposit of at least cpaMinUsd; hybrid: both */
  deal: 'revshare' | 'cpa' | 'hybrid';
  revsharePct: number;
  cpaUsd: number;
  cpaMinUsd: number;
  active: boolean;
  clicks: number;
  createdAt: number;
  note?: string;
  /** the person to talk to, and the business they invoice from */
  contact?: string;
  company?: string;
  website?: string;
  country?: string;
  regNo?: string;
  taxId?: string;
  address?: string;
  /** where they promote us: their channels and sites */
  media?: { label: string; url: string }[];
  /** how they want commission paid (they keep this up to date in the partner area) */
  payout?: { method: 'crypto' | 'bank'; currency: string; details: string };
  /** the partner area: invited, or signed in at least once */
  portal?: { status: 'invited' | 'active'; invitedAt?: number; lastLoginAt?: number };
}

/** an affiliate's sign-in to the partner area (kept apart from the affiliate list, which staff can read) */
/** limits in USD per day, week and month; unset means no limit */
export type RgPeriod = 'day' | 'week' | 'month';
export type RgLimitSet = Partial<Record<'deposit' | 'wager' | 'loss', Partial<Record<RgPeriod, number>>>>;

export interface AffLogin {
  id: string;
  email: string;
  passwordHash?: string;
  salt?: string;
  pwIter?: number;
  tokenVer?: number;
  inviteHash?: string;
  inviteUntil?: number;
  resetCode?: { hash: string; until: number; tries: number; sentAt: number };
  loginFails?: number;
  lockedUntil?: number;
}

/**
 * A campaign: a reward for players in a segment, given when something happens (their 1st, 2nd… deposit), when they've
 * gone quiet for a number of days (churn), or straight away to everyone in the segment. Once per player.
 */
/** a survey question: NPS (0 to 10, how likely to recommend), a 1-to-5 rating, one or several choices, or words */
export interface SurveyQ {
  id: string;
  type: 'nps' | 'rating' | 'choice' | 'multi' | 'text';
  text: string;
  choices?: string[];
  required: boolean;
  /** a rating about one part of the casino (games, payments…), so the score can be split by what drives it */
  topic?: 'payments' | 'games' | 'bonuses' | 'support' | 'site' | 'trust';
  /** a follow-up: only asked when an earlier one-choice question got this answer */
  showIf?: { q: string; is: string };
}
/** a survey sent to a segment: players in it see it in the lobby, one question at a time, until they answer it */
export interface Survey {
  id: string;
  title: string;
  intro?: string;
  questions: SurveyQ[];
  segmentId?: string;
  /** cash given for finishing it, if any */
  rewardUsd?: number;
  /** free spins given for finishing it, if any (instead of, or as well as, cash) */
  rewardSpins?: { gameId: string; count: number; betUsd: number; days: number };
  status: 'draft' | 'live' | 'closed';
  /** opened by the player when they choose (the Beta tag), never popped up; can be answered again (once an hour) */
  onDemand?: boolean;
  createdAt: number;
  by: string;
  sentAt?: number;
  closedAt?: number;
  updatedAt?: number;
}
/** one player's answers to one survey (campaignId holds the survey id, so answers can be listed by survey) */
export interface SurveyAnswer {
  id: string;
  campaignId: string;
  playerId: string;
  operatorId: string;
  at: number;
  answers: Record<string, number | string | string[]>;
  /** the mood of what they wrote in words (-1 to 1), if they wrote anything */
  textScore?: number;
  vipLevel: number;
}
/** something a player said in chat, with its mood and what it was about (for Player experience) */
export interface CxSignal {
  id: string;
  at: number;
  playerId: string;
  operatorId: string;
  kind: 'chat';
  score: number;
  topics: string[];
  text: string;
  vipLevel: number;
}

export interface Campaign {
  id: string;
  name: string;
  kind: 'deposit' | 'inactive' | 'now';
  /** who: a saved segment; unset is every player with an account */
  segmentId?: string;
  /** deposit: which deposit (1 first, 2 second…) and the least it must be */
  depositNo?: number;
  minUsd?: number;
  /** inactive: days without playing */
  inactiveDays?: number;
  reward: { type: 'cash'; usd?: number; pct?: number; capUsd?: number } | { type: 'spins'; gameIds: string[]; count: number; betUsd: number; days: number };
  startsAt?: number;
  endsAt?: number;
  status: 'active' | 'paused' | 'ended';
  createdAt: number;
  by: string;
  sentAt?: number;
  /** players are emailed about their reward unless this is set (Marketing → Emails → Campaign gift has the wording) */
  emailOff?: boolean;
  stats: { players: number; cashUsd: number; spins: number; emailed?: number };
}

/** a window when levelling up pays more (the level-up bonus ×N) or goes faster (wagering counts ×N towards VIP) */
export interface LevelBoost {
  id: string;
  name: string;
  /** progress: wagers count ×N towards the next VIP level; rakeback: bets earn ×N rakeback; levelUp: the bonus for reaching a level pays ×N */
  kind: 'levelUp' | 'progress' | 'rakeback';
  x: number;
  from: number;
  to: number;
  /** only these games (none = every game) */
  games?: string[];
  /** repeats every day or week from the first window, until `until` (if set) */
  repeat?: 'none' | 'daily' | 'weekly' | 'biweekly';
  until?: number;
  /** only players at this VIP tier or above (index into the tiers, 0 = everyone) */
  minTier: number;
  /** or only the players in this saved segment (Marketing → Segments) */
  segmentId?: string;
  /** the start of the last window players were told about (email, alert), so each window is announced once */
  announcedAt?: number;
  /** how many were emailed for each window */
  sentLog?: { startsAt: number; sent: number }[];
  /** the start of the last finished window whose report alert went out */
  reportedAt?: number;
  by: string;
  createdAt: number;
}

/** a game's launch on the site: when it went live and how players were told (Games → Launches) */
export interface GameLaunch {
  gameId: string;
  /** when it went live on the site (for games already out when launches were first tracked: their release date) */
  at: number;
  /** recorded without an announcement (it was out before launches were tracked) */
  quiet?: boolean;
  /** when players were told in the bell and the check-in */
  toldAt?: number;
  /** when the launch email went out, and to how many */
  emailedAt?: number;
  emailed?: number;
  emailSkipped?: number;
  /** email isn't connected: nothing could be sent */
  emailNoMailer?: boolean;
}

export interface Settings {
  /** new games: tell players in the bell and check-in, and email them (both on unless turned off) */
  launches?: { notify: boolean; email: boolean };
  /** saved player segments (Marketing → Segments) and campaigns aimed at them */
  segments?: import('./segments.js').Segment[];
  /** when the standard segments were first added (so a deleted one isn't added back by itself) */
  segmentsSeeded?: number;
  campaigns?: Campaign[];
  /** promo codes players type in the wallet's Redeem tab (Marketing → Promo codes) */
  promoCodes?: PromoCode[];
  surveys?: Survey[];
  /** missions planned by staff: week number → VIP tier → the seven days (null keeps the automatic mission) */
  missionPlans?: Record<string, Record<string, (import('./loyalty.js').MissionDef | null)[]>>;
  /** missions planned by date (YYYY-MM-DD, UTC): the Bronze mission, and any tier set by hand */
  missionDays?: Record<string, { base: import('./loyalty.js').MissionDef; overrides?: Record<string, import('./loyalty.js').MissionDef> }>;
  /** how each tier's missions scale from Bronze: wager targets, counts (rounds, wins) and rewards */
  missionScale?: Record<string, import('./loyalty.js').MissionScale>;
  levelBoosts?: LevelBoost[];
  /** player emails as staff changed them (Marketing → Emails): wording, and off for the ones that can be switched off */
  emails?: Record<string, import('./emails.js').EmailOverride>;
  /** players with a VIP keep target, checked by the alerts sweep (few: VIP Matches) */
  vipWatch?: string[];
  id: 'global';
  /** sign-in protection for the back office: staff may only sign in from these addresses (empty: anywhere), and how long an idle session lasts */
  security?: { staffIps?: string[]; idleMin?: number };
  /**
   * The site's status, set in System → Site status. Maintenance closes the casino to players (a maintenance page; no
   * sign-ins, bets, deposits or withdrawals) from `from` (now if unset) until it's switched off. A notice is a strip
   * across the top of every page between its start and end, e.g. planned downtime.
   */
  /** alert thresholds (Alerts → Rules) and alerts staff have dealt with (key → when) */
  alertRules?: Partial<AlertRules>;
  alertsDone?: Record<string, number>;
  /** where alerts go: Slack or Mattermost channels (incoming webhook) and email groups */
  alertChannels?: AlertChannel[];
  /** the morning summary: on, who it goes to, at what hour (UTC) */
  summary?: { on: boolean; to: string[]; hourUtc: number; lastSent?: string };
  /** tournaments set in the back office; unset, the launch schedule */
  tours?: import('./tournaments.js').TourTemplate[];
  /** affiliates: partners who send players, their deal and the clicks on their links */
  affiliates?: Affiliate[];
  site?: {
    maintenance?: { on: boolean; title: string; message: string; from?: number; backAt?: number };
    notice?: { on: boolean; text: string; tone: 'info' | 'warning' | 'success'; startsAt?: number; endsAt?: number; link?: string };
    /** countries (ISO codes) the casino doesn't serve: a page saying so, and no sign-ups, sign-ins or play */
    blockedCountries?: string[];
    /** the terms players accept: raise the version and everyone accepts again on their next visit */
    termsVersion?: number;
  };
  /** money rules: withdrawals at or above twoApprovalUsd need two different staff; payment fees for profit and loss */
  /** staff requests waiting for a second person (balance changes from the set amount) */
  approvals?: { id: string; kind: 'adjust'; playerId: string; currency: string; amount: number; usd: number; reason: string; by: string; at: number }[];
  /** Sports: open to every player (else test accounts only), and the most one bet can pay */
  /** Bet Stacks' casino cards: which originals, how many free bets, each worth (USD), and claims a day per player */
  betStacks?: { games?: string[]; count?: number; freeBetUsd?: number; perDay?: number };
  sports?: { ticker?: Partial<import('./sportsTicker.js').TickerRules>; open?: boolean; maxPayoutUsd?: number; minStakeUsd?: number; maxStakeUsd?: number; limited?: string[]; offerBoost?: number; offerSecs?: number; offerMaxStakeUsd?: number; offerLongAt?: number; offerBoostLong?: number; offerMaxStakeLongUsd?: number; offerNoBoostOver?: number; offerDailyMax?: number };
  money?: { adjustApprovalUsd?: number; twoApprovalUsd?: number; minWithdrawUsd?: number; cardFeePct?: number; cryptoFeePct?: number; bonusBudgetMonthUsd?: number };
  /** promotions and VIP figures edited in the back office (see promos.ts); unset parts use the launch defaults */
  promos?: Partial<import('./promos.js').Promos>;
  /** signs player session keys when the host doesn't set SESSION_SECRET; never sent to the back office */
  sessionSecret?: string;
  /** lobby banners and Casino carousels edited in the back office (see content.ts) */
  content?: Partial<import('./content.js').Content>;
  /** SEO copy, guides and social links (seo.ts) */
  seo?: Partial<import('./seo.js').Seo>;
  /** reporting rates to USD, per currency */
  fxToUsd: Record<string, number>;
  /** payout multiple that counts as a big win (feeds, alerts) */
  bigWinX: number;
  /** studio name shown in the lobby and catalogue */
  studioName: string;
  /** unfinished rounds and payment retries */
  rgs?: RgsPolicy;
  /** white-label branding of the lobby, back office and games */
  brand?: Partial<import('./brand.js').Brand>;
  /** house demo only (on unless set to false; the server and the Real Site always set it false): give a new player a few of the seeded players as referred friends, so Refer-A-Friend has something to show */
  demoReferrals?: boolean;
  /** studios whose games are ours (Originals): they count double towards VIP progress */
  originalStudios?: string[];
  /** demo: tournaments have a simulated field of other entrants */
  demoTournaments?: boolean;
  /** no email service yet (Real Site in the browser): show the sign-up code on screen, clearly marked as test */
  showOtp?: boolean;
  /** no cashier yet (Real Site in the browser): players can make logged test deposits. Never on in production */
  testDeposits?: boolean;
  cashRequests?: Partial<CashRequestSettings>;
}

/** a message staff sent a player: on the site (their bell, and a pop-up if they're on), by email, or both */
export interface StaffMessage {
  id: string;
  operatorId: string;
  playerId: string;
  at: number;
  title: string;
  body: string;
  /** where its button leads: view:<page>, game:<id> or an https address */
  link?: string;
  channels: ('site' | 'email')[];
  /** the staff member who sent it (system:tip, system:mention for player-to-player notes) */
  by: string;
  /** what kind of note it is in the player's bell: a team message, a tip, a chat mention */
  kind?: 'team' | 'tip' | 'mention' | 'raffle' | 'tour' | 'gift';
  /** email: waiting for the email provider, or no address on the account */
  email?: { to?: string; status: 'queued' | 'sent' | 'failed' | 'no-email' };
}
/**
 * A player asking for cash to play with, while no cashier is connected (Money → Cash requests). Staff give it
 * (any amount) or turn it down; or the site gives a set amount straight away.
 */
export interface CashRequest {
  id: string;
  operatorId: string;
  playerId: string;
  amountUsd: number;
  status: 'pending' | 'given' | 'declined';
  createdAt: number;
  decidedAt?: number;
  /** staff email, or "auto" */
  by?: string;
  givenUsd?: number;
  reason?: string;
}
/** a message in the community chat, kept so everyone sees it and it's still there after a refresh */
export interface ChatLine {
  id: string;
  operatorId: string;
  room: string;
  at: number;
  playerId: string;
  name: string;
  /** the VIP tier's badge shown beside the name */
  tier: string;
  text: string;
  /** removed by staff (Chat safety): no longer shown */
  deleted?: boolean;
  /** a player made it rain: who caught it and how much each */
  rain?: { eachUsd: number; names: string[]; more: number };
  /** a sports bet the player shared, built from their real bet (never from what the page sent) */
  bet?: ChatBet;
  /** a casino win the player shared, built from their real round */
  win?: { gameId: string; game: string; x: number; win: number; bet: number; currency: string };
  /** a VIP level the player shared (their real level) */
  level?: { name: string; tier: string };
}
/** a shared sports bet in chat: what the card shows, and the picks so others can add them to their slip */
export interface ChatBet {
  id: string;
  title: string;
  dec: number;
  legs: string[];
  currency: string;
  stake: number;
  /** what it pays if it wins (open) or what it paid (settled) */
  win: number;
  status: SportsBet['status'];
  /** the picks: fid|mid:side, joined by commas (the slip's "add this bet") */
  tail: string;
}
/** a promo code (Marketing → Promo codes): what it unlocks, for whom, how many times, and when */
export interface PromoCode {
  id: string;
  /** what players type: letters and numbers, kept in capitals */
  code: string;
  on: boolean;
  /** cash into their balance, or free spins on a game */
  reward: { kind: 'cash'; usd: number } | { kind: 'spins'; gameId: string; count: number; betUsd: number; days: number };
  /** how many players can use it in all (0: no limit); each player once */
  maxUses: number;
  uses: number;
  cashUsd: number;
  /** only accounts made in the last N days (0: anyone) */
  newDays?: number;
  /** only players in this segment */
  segmentId?: string;
  startsAt?: number;
  endsAt?: number;
  note?: string;
  createdAt: number;
  by: string;
  updatedAt?: number;
}
/** how cash requests work (Money → Cash requests) */
export interface CashRequestSettings {
  /** players can ask (the Deposit tab shows it while there's no cashier) */
  on: boolean;
  /** manual: staff give each one; auto: the set amount goes straight in */
  mode: 'manual' | 'auto';
  amountUsd: number;
  /** a player can ask again this many hours after their last request */
  everyHours: number;
  /** withdrawals are closed (no cashier to pay them out yet): the Withdraw tab says so and the server refuses them */
  withdrawalsOff: boolean;
}
export const CASH_REQUEST_DEFAULTS: CashRequestSettings = { on: true, mode: 'auto', amountUsd: 100, everyHours: 24, withdrawalsOff: true };
export interface Collections {
  operators: Operator;
  games: GameEntry;
  players: Player;
  sessions: Session;
  seeds: SeedPair;
  rounds: Round;
  txs: Tx;
  accounts: Account;
  stats: DailyStat;
  admins: AdminUser;
  adminSessions: AdminSession;
  audit: AuditEntry;
  settings: Settings;
  ledger: LedgerEntry;
  heads: Head;
  recons: Recon;
  freeRounds: FreeRoundGrant;
  hooks: HookDelivery;
  packs: Pack;
  packOpens: PackOpen;
  tourEntries: TourEntry;
  events: PlayerEvent;
  profiles: PlayerProfile;
  payments: Payment;
  rains: RainDrop;
  raffles: RaffleDraw;
  raffleEntries: RaffleEntry;
  creds: Credential;
  devices: DeviceSeen;
  messages: StaffMessage;
  alerts: AlertDoc;
  visitors: Visitor;
  affLogins: AffLogin;
  links: TrackLink;
  spend: SpendEntry;
  mails: MailSend;
  cxSignals: CxSignal;
  surveyAnswers: SurveyAnswer;
  cashRequests: CashRequest;
  chatLines: ChatLine;
  sportsBets: SportsBet;
  sportsHist: SportsHist;
}
export type Coll = keyof Collections;
/** a game's chance over time (the chart and Top movers), kept so a restart doesn't wipe it */
export interface SportsHist { id: string; at: number; h: { t: number; p: number[] }[] }

/** one leg of a sports bet: the pick as it was priced when the bet was taken */
export interface SportsLeg {
  fid: string;
  /** market id (ml, spread, total, …) and the side picked (home, away, over…) */
  mid: string;
  side: string;
  line?: number;
  /** American odds taken */
  price: number;
  label: string;
  market: string;
  match: string;
  sport: string;
  start: number;
  /** the live feed's name for the pick, for its grader (OpticOdds: market label and selection) */
  ref?: string;
}
/** a sports bet on the real wallet: its money moves through a round (game id `sports`), like any casino bet */
export interface SportsBet {
  id: string;
  operatorId: string;
  playerId: string;
  roundId: string;
  currency: string;
  /** what was staked, in the currency's micros */
  stake: Micros;
  legs: SportsLeg[];
  /** the bet's decimal price, Parlay Boost included */
  dec: number;
  boost?: number;
  /** same game parlays priced by OpticOdds: each game's factor (see sportsPricing SgpFactors) */
  sgp?: Record<string, { n: number; f: number }>;
  status: 'open' | 'won' | 'lost' | 'push' | 'cashout' | 'void';
  /** per leg (fid:mid:side): won, lost or push */
  results: Record<string, 'won' | 'lost' | 'push'>;
  /** paid back to the player when it settled or was cashed out */
  paid: Micros;
  createdAt: number;
  settledAt?: number;
}

export class PlatformError extends Error {
  constructor(
    readonly code:
      | 'INVALID_SESSION'
      | 'INSUFFICIENT_FUNDS'
      | 'LIMIT_EXCEEDED'
      | 'GAME_DISABLED'
      | 'PLAYER_BLOCKED'
      | 'OPERATOR_SUSPENDED'
      | 'BAD_REQUEST'
      | 'UNAUTHORIZED'
      | 'FORBIDDEN'
      | 'NOT_FOUND'
      | 'WALLET_ERROR'
      | 'BAD_SIGNATURE'
      /** signing in needs the code from the authenticator app */
      | 'TFA_REQUIRED'
      | 'MAINTENANCE'
      /** a sensitive change: confirm with your password (and 2-step code), or a passkey */
      | 'REAUTH_REQUIRED'
      | 'RATE_LIMITED',
    message?: string,
  ) {
    super(message ?? code);
  }
}

/**
 * A player's sportsbook limits, as a bookmaker's trading team sets them: "limited" scales and caps what they can stake
 * (and can stop live betting or parlays); "blocked" stops sports betting for them altogether. Amounts in USD.
 */
export type SportsLimits = {
  status: 'limited' | 'blocked';
  /** share of the normal largest stake they may bet, 0.01 to 1 (e.g. 0.1 = a tenth) */
  factor?: number;
  minStakeUsd?: number;
  maxStakeUsd?: number;
  maxPayoutUsd?: number;
  noLive?: boolean;
  noParlays?: boolean;
  reason: string;
  by: string;
  at: number;
};
