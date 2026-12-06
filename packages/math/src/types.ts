/**
 * Core types for the Slot maker maths SDK.
 *
 * All payouts are expressed as multiples of the total bet (1 = bet returned).
 * Books are pre-simulated rounds: an ordered list of events that the client
 * replays. The RGS never computes outcomes live; it only picks a book.
 */

export type SymbolRole = 'low' | 'high' | 'scatter' | 'multiplier' | 'wild' | 'coin';

export interface SymbolDef {
  id: string;
  role: SymbolRole;
  /**
   * Scatter pays: minimum count -> payout (x bet), highest matching bracket wins.
   * Ways: reels in a row from the left -> payout per way (x bet).
   */
  pays?: Record<number, number>;
}

/** Weighted draw table: symbol id -> relative weight. */
export type WeightTable = Record<string, number>;

export interface MultiplierTable {
  /** multiplier value -> relative weight */
  values: Record<number, number>;
  /** chance that any given new cell is a multiplier symbol (free spins only) */
  cellChance: number;
}

export interface ScatterPaysTumbleSpec {
  mechanic: 'scatterPaysTumble';
  id: string;
  name: string;
  grid: { cols: number; rows: number };
  symbols: SymbolDef[];
  /** Minimum number of a paying symbol anywhere on the grid to win. */
  minCount: number;
  weights: { base: WeightTable; freeSpins: WeightTable };
  scatter: {
    symbolId: string;
    /** scatters needed to trigger free spins in the base game */
    triggerCount: number;
    /** free spins awarded on trigger */
    awardSpins: number;
    /** scatters needed to retrigger during free spins */
    retriggerCount: number;
    retriggerSpins: number;
    /** scatter count -> payout (x bet) when triggering */
    pays: Record<number, number>;
  };
  multipliers: MultiplierTable;
  /** Hard cap on a round's total payout (x bet). */
  maxWin: number;
  /** Bonus-buy cost (x bet). Omit to disable. */
  bonusBuyCost?: number;
}

/**
 * Ways + Hold & Win (the classic buffalo format): pays left to right on
 * adjacent reels in any row position; a wild on the middle reels expands to
 * fill its reel; enough coins trigger Hold & Win respins with jackpots and a
 * collector coin that gathers every value on the board.
 */
export interface WaysHoldWinSpec {
  mechanic: 'waysHoldWin';
  id: string;
  name: string;
  grid: { cols: number; rows: number };
  symbols: SymbolDef[];
  /** per-reel draw weights (index = column) */
  reels: WeightTable[];
  wild: { symbolId: string; expand: boolean };
  coin: {
    symbolId: string;
    /** coin face value -> weight; numbers are x bet, or 'mini' | 'minor' | 'major' */
    values: Record<string, number>;
  };
  holdWin: {
    triggerCount: number;
    respins: number;
    /** chance that each empty cell lands a coin on a respin */
    landChance: number;
    /** landing chance shrinks as the board fills: chance × (1 − fillDamping × filled / cells) */
    fillDamping?: number;
    /** chance a landed coin is a collector ("Stampede") */
    collectorChance: number;
    /** coin values on respins (same keys as coin.values) */
    values: Record<string, number>;
    /** coins on the board when Hold & Win is bought */
    buyStartCoins: number;
  };
  jackpots: { mini: number; minor: number; major: number; grand: number };
  maxWin: number;
  bonusBuyCost?: number;
}

/**
 * 3×3 lines game built around a side prize wheel: bolts lock and respin, the
 * number collected sets the wheel tier (super / mega / ultra), the wheel pays
 * a multiplier. A full grid of high symbols turns into coins; a rare storm
 * surge spins an all-or-nothing wheel.
 */
export interface WheelRespinSpec {
  mechanic: 'wheelRespin';
  id: string;
  name: string;
  grid: { cols: number; rows: number };
  symbols: SymbolDef[];
  /** row index per column for each payline */
  lines: number[][];
  /** per-reel draw weights (index = column) */
  reels: WeightTable[];
  bolt: {
    symbolId: string;
    /** chance that 1 or 2 bolts start the respin anyway */
    randomTrigger: { 1: number; 2: number };
    /** chance each empty cell lands a bolt on a respin */
    landChance: number;
    /** landing chance shrinks as the grid fills: chance × (1 − fillDamping × locked / cells) */
    fillDamping: number;
    /** bolts placed when the wheel feature is bought */
    buyStartBolts: number;
  };
  /** bolts needed for each tier, and the wheel segments (x bet, weight) */
  tiers: { id: 'super' | 'mega' | 'ultra'; minBolts: number; segments: { value: number; weight: number }[] }[];
  /** full grid of these symbols turns into coins */
  coins: { symbols: string[]; values: Record<string, number> };
  /** rare all-or-nothing wheel */
  maxWheel: { chance: number; segments: number[] };
  maxWin: number;
  bonusBuyCost?: number;
  /** several buys, each its own mode (replaces bonusBuyCost when present) */
  buys?: BuyDef[];
}

export type GameSpec = ScatterPaysTumbleSpec | WaysHoldWinSpec | WheelRespinSpec;

/** 'base', 'bonusBuy' (the classic single buy) or the id of one of a spec's `buys` */
export type GameMode = 'base' | 'bonusBuy' | (string & {});

/** one purchasable feature; each has its own books and lookup table */
export interface BuyDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  /** wheel games: start a bolt respin with `bolts`, a Gold Rush, or a surge wheel */
  kind: 'bolts' | 'coins' | 'surge';
  bolts?: number;
}

/** symbol id; multiplier "M:<value>"; coin "C:<value|mini|minor|major>"; collector "K:<value>" */
export type Cell = string;
export type Grid = Cell[][]; // [col][row], row 0 = top

export interface Position { col: number; row: number }

export type BookEvent =
  | { type: 'reveal'; grid: Grid; mode: 'base' | 'freeSpins'; spin: number }
  | { type: 'winInfo'; wins: { symbol: string; count: number; payout: number; positions: Position[]; ways?: number; line?: number }[]; tumble: number }
  | { type: 'boltTrigger'; bolts: Position[]; random: boolean }
  | { type: 'boltRespin'; landed: Position[]; missed: Position[]; count: number; tier: string | null }
  | { type: 'boltEnd'; count: number; tier: string | null }
  | { type: 'wheelSpin'; tier: string; segments: number[]; index: number; value: number }
  | { type: 'coinsTrigger'; coins: { pos: Position; value: number }[]; total: number }
  | { type: 'maxWheel'; segments: number[]; index: number; value: number }
  | { type: 'wildExpand'; cols: number[]; grid: Grid }
  | { type: 'holdWinTrigger'; respins: number; coins: { pos: Position; cell: Cell; value: number }[] }
  | { type: 'holdWinRespin'; landed: { pos: Position; cell: Cell; value: number }[]; respinsLeft: number }
  | { type: 'holdWinCollect'; pos: Position; value: number }
  | { type: 'holdWinGrand'; amount: number }
  | { type: 'holdWinEnd'; total: number }
  | { type: 'tumble'; removed: Position[]; fill: Cell[][] }
  | { type: 'scatterPay'; count: number; payout: number; positions: Position[] }
  | { type: 'multipliers'; values: { pos: Position; value: number }[] }
  | { type: 'applyMultiplier'; base: number; multiplier: number; total: number }
  | { type: 'freeSpinTrigger'; spins: number; positions: Position[] }
  | { type: 'freeSpinRetrigger'; added: number; total: number }
  | { type: 'freeSpinEnd'; totalWin: number }
  | { type: 'setTotalWin'; amount: number }
  | { type: 'maxWinCapped'; cap: number }
  | { type: 'finalWin'; amount: number };

export interface Book {
  id: number;
  mode: GameMode;
  /** total round payout in x bet (rounded to 0.01) */
  payout: number;
  /** feature tags for reporting (e.g. "freeSpins") */
  tags: string[];
  events: BookEvent[];
}

export interface LookupRow {
  id: number;
  /** integer selection weight */
  weight: number;
  payout: number;
  tags: string[];
}

export interface Rng {
  /** uniform float in [0, 1) */
  next(): number;
}
