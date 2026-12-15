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
export const BOOKLESS_MECHANICS = ['crash', 'plinko', 'wheel', 'chicken', 'scratch', 'blackjack'];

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
  bonusBuy: boolean;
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
  funBalance: Micros;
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
  /** reward id → when it was last claimed */
  claims?: Record<string, number>;
  /** collector progress per game (Lantern Lode's mine cart) */
  carts?: Record<string, number>;
}

export interface Session {
  /** opaque token handed to the game client */
  id: string;
  operatorId: string;
  playerId: string;
  gameId: string;
  currency: string;
  mode: PlayMode;
  rtpVariant: string;
  createdAt: number;
  expiresAt: number;
  lobbyUrl?: string;
  /** fun-mode balance lives on the session */
  funBalance?: Micros;
  /** Crash: the round in progress for this session (crash point stays on the server until it happens) */
  crash?: CrashState;
  /** Chicken: the crossing in progress (car slots stay on the server until it ends) */
  chicken?: ChickenState;
  /** Blackjack: the hand in progress (the shoe stays on the server until the hand is over) */
  blackjack?: BlackjackState;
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
}

export interface ChickenState {
  roundId: string;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'daredevil';
  bet: Micros;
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
  bet?: { roundId: string; bet: Micros; auto: number; cashedX?: number; win?: Micros };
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

export type RoundStatus = 'open' | 'debited' | 'closed' | 'rolledBack' | 'failed';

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
}

export type TxType = 'bet' | 'win' | 'rollback' | 'deposit' | 'adjust';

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
  bigWins: number;
}

export type Role = 'owner' | 'admin' | 'finance' | 'support' | 'viewer';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  salt: string;
  createdAt: number;
  lastLoginAt?: number;
  disabled?: boolean;
}

export interface AdminSession {
  id: string;
  userId: string;
  expiresAt: number;
}

export interface AuditEntry {
  id: string;
  at: number;
  actor: string;
  action: string;
  target: string;
  detail?: unknown;
}

/** Platform-wide settings (one record, id 'global') */
export interface Settings {
  id: 'global';
  /** reporting rates to USD, per currency */
  fxToUsd: Record<string, number>;
  /** payout multiple that counts as a big win (feeds, alerts) */
  bigWinX: number;
  /** studio name shown in the lobby and catalogue */
  studioName: string;
}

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
}
export type Coll = keyof Collections;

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
      | 'BAD_SIGNATURE',
    message?: string,
  ) {
    super(message ?? code);
  }
}
