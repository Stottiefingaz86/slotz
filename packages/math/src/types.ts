/**
 * Core types for the Slot maker maths SDK.
 *
 * All payouts are expressed as multiples of the total bet (1 = bet returned).
 * Books are pre-simulated rounds: an ordered list of events that the client
 * replays. The RGS never computes outcomes live; it only picks a book.
 */

export type SymbolRole = 'low' | 'high' | 'scatter' | 'multiplier' | 'wild';

export interface SymbolDef {
  id: string;
  role: SymbolRole;
  /** Scatter-pays table: minimum count -> payout (x bet). Highest matching bracket wins. */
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

export type GameSpec = ScatterPaysTumbleSpec;

export type GameMode = 'base' | 'bonusBuy';

export type Cell = string; // symbol id; multiplier cells encoded as "M:<value>"
export type Grid = Cell[][]; // [col][row], row 0 = top

export interface Position { col: number; row: number }

export type BookEvent =
  | { type: 'reveal'; grid: Grid; mode: 'base' | 'freeSpins'; spin: number }
  | { type: 'winInfo'; wins: { symbol: string; count: number; payout: number; positions: Position[] }[]; tumble: number }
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
