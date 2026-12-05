import { WeightedPicker, pickerFromTable } from '../rng.js';
import type {
  BookEvent,
  Cell,
  GameMode,
  Grid,
  Position,
  Rng,
  ScatterPaysTumbleSpec,
  SymbolDef,
} from '../types.js';

export interface RoundResult {
  payout: number;
  tags: string[];
  events: BookEvent[];
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export const isMultiplierCell = (c: Cell) => c.startsWith('M:');
export const multiplierValue = (c: Cell) => Number(c.slice(2));

/** Highest bracket in a pays table whose key <= count. */
export function bracketPay(pays: Record<number, number> | undefined, count: number): number {
  if (!pays) return 0;
  let best = 0;
  let bestKey = -1;
  for (const [k, v] of Object.entries(pays)) {
    const key = Number(k);
    if (count >= key && key > bestKey) {
      bestKey = key;
      best = v;
    }
  }
  return best;
}

/**
 * Scatter-pays tumble mechanic: symbols pay when `minCount`+ of a kind land
 * anywhere; winning symbols are removed and the column tumbles down with new
 * symbols filling from the top, repeating until no wins. Free spins add
 * multiplier symbols that sum and apply to the spin's total tumble win.
 */
export class ScatterPaysTumble {
  private readonly paying: SymbolDef[];
  private readonly basePicker: WeightedPicker<string>;
  private readonly fsPicker: WeightedPicker<string>;
  private readonly basePickerNoScatter: WeightedPicker<string>;
  private readonly multPicker: WeightedPicker<number>;

  constructor(readonly spec: ScatterPaysTumbleSpec) {
    this.paying = spec.symbols.filter((s) => s.role === 'low' || s.role === 'high');
    this.basePicker = pickerFromTable(spec.weights.base);
    this.fsPicker = pickerFromTable(spec.weights.freeSpins);
    const noScatter = { ...spec.weights.base };
    delete noScatter[spec.scatter.symbolId];
    this.basePickerNoScatter = pickerFromTable(noScatter);
    this.multPicker = new WeightedPicker(
      Object.entries(spec.multipliers.values).map(([v, w]) => [Number(v), w] as [number, number]),
    );
  }

  playRound(mode: GameMode, rng: Rng): RoundResult {
    const events: BookEvent[] = [];
    const tags: string[] = [];
    const spec = this.spec;
    let total = 0;
    let capped = false;

    const addWin = (amount: number): number => {
      if (capped) return 0;
      const room = spec.maxWin - total;
      if (amount >= room) {
        total = spec.maxWin;
        capped = true;
        events.push({ type: 'maxWinCapped', cap: spec.maxWin });
        return room;
      }
      total += amount;
      return amount;
    };

    // ---- base spin (or bonus-buy trigger spin)
    let startGrid: Grid;
    if (mode === 'bonusBuy') {
      startGrid = this.forcedScatterGrid(rng, spec.scatter.triggerCount);
      tags.push('bonusBuy');
    } else {
      startGrid = this.drawGrid(rng, false);
    }
    const base = this.runSpin(startGrid, false, 0, rng, events);
    addWin(base.win);

    const scatters = this.findScatters(base.grid);
    if (!capped && scatters.length >= spec.scatter.triggerCount) {
      const sPay = bracketPay(spec.scatter.pays, scatters.length);
      if (sPay > 0) {
        events.push({ type: 'scatterPay', count: scatters.length, payout: round2(sPay), positions: scatters });
        addWin(sPay);
      }
      tags.push('freeSpins');
      let spinsLeft = spec.scatter.awardSpins;
      let totalSpins = spinsLeft;
      events.push({ type: 'freeSpinTrigger', spins: spinsLeft, positions: scatters });
      let fsWin = 0;
      let spinIndex = 0;
      while (spinsLeft > 0 && !capped) {
        spinsLeft--;
        spinIndex++;
        const fs = this.runSpin(this.drawGrid(rng, true), true, spinIndex, rng, events);
        fsWin += addWin(fs.win);
        const fsScatters = this.findScatters(fs.grid);
        if (!capped && fsScatters.length >= spec.scatter.retriggerCount) {
          spinsLeft += spec.scatter.retriggerSpins;
          totalSpins += spec.scatter.retriggerSpins;
          events.push({ type: 'freeSpinRetrigger', added: spec.scatter.retriggerSpins, total: totalSpins });
        }
        events.push({ type: 'setTotalWin', amount: round2(total) });
      }
      events.push({ type: 'freeSpinEnd', totalWin: round2(fsWin) });
    }

    const payout = round2(total);
    if (capped) tags.push('maxWin');
    events.push({ type: 'finalWin', amount: payout });
    return { payout, tags, events };
  }

  // ------------------------------------------------------------------ internals

  private drawCell(rng: Rng, inFS: boolean): Cell {
    if (inFS && rng.next() < this.spec.multipliers.cellChance) {
      return `M:${this.multPicker.pick(rng)}`;
    }
    return (inFS ? this.fsPicker : this.basePicker).pick(rng);
  }

  private drawGrid(rng: Rng, inFS: boolean): Grid {
    const { cols, rows } = this.spec.grid;
    const grid: Grid = [];
    for (let c = 0; c < cols; c++) {
      const col: Cell[] = [];
      for (let r = 0; r < rows; r++) col.push(this.drawCell(rng, inFS));
      grid.push(col);
    }
    return grid;
  }

  /** Grid with exactly `count` scatters at random positions (bonus buy). */
  private forcedScatterGrid(rng: Rng, count: number): Grid {
    const { cols, rows } = this.spec.grid;
    const grid: Grid = [];
    for (let c = 0; c < cols; c++) {
      const col: Cell[] = [];
      for (let r = 0; r < rows; r++) col.push(this.basePickerNoScatter.pick(rng));
      grid.push(col);
    }
    // one scatter per distinct column, like most providers' buy screens
    const colsShuffled = [...Array(cols).keys()];
    for (let i = colsShuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [colsShuffled[i], colsShuffled[j]] = [colsShuffled[j]!, colsShuffled[i]!];
    }
    for (let i = 0; i < count; i++) {
      const c = colsShuffled[i % cols]!;
      const r = Math.floor(rng.next() * rows);
      grid[c]![r] = this.spec.scatter.symbolId;
    }
    return grid;
  }

  private findScatters(grid: Grid): Position[] {
    const out: Position[] = [];
    grid.forEach((col, c) =>
      col.forEach((cell, r) => {
        if (cell === this.spec.scatter.symbolId) out.push({ col: c, row: r });
      }),
    );
    return out;
  }

  private evaluate(grid: Grid) {
    const counts = new Map<string, Position[]>();
    grid.forEach((col, c) =>
      col.forEach((cell, r) => {
        let list = counts.get(cell);
        if (!list) counts.set(cell, (list = []));
        list.push({ col: c, row: r });
      }),
    );
    const wins: { symbol: string; count: number; payout: number; positions: Position[] }[] = [];
    for (const sym of this.paying) {
      const positions = counts.get(sym.id);
      if (!positions || positions.length < this.spec.minCount) continue;
      const payout = bracketPay(sym.pays, positions.length);
      if (payout > 0) wins.push({ symbol: sym.id, count: positions.length, payout, positions });
    }
    return wins;
  }

  private runSpin(grid: Grid, inFS: boolean, spin: number, rng: Rng, events: BookEvent[]) {
    const g: Grid = grid.map((col) => [...col]);
    events.push({ type: 'reveal', grid: g.map((col) => [...col]), mode: inFS ? 'freeSpins' : 'base', spin });
    let spinWin = 0;
    let tumble = 0;
    for (;;) {
      const wins = this.evaluate(g);
      if (!wins.length) break;
      const stepWin = wins.reduce((a, w) => a + w.payout, 0);
      spinWin += stepWin;
      events.push({
        type: 'winInfo',
        tumble,
        wins: wins.map((w) => ({ ...w, payout: round2(w.payout) })),
      });
      // remove winners and tumble
      const removed: Position[] = wins.flatMap((w) => w.positions);
      const removeSet = new Set(removed.map((p) => p.col * 100 + p.row));
      const fill: Cell[][] = [];
      for (let c = 0; c < g.length; c++) {
        const kept = g[c]!.filter((_, r) => !removeSet.has(c * 100 + r));
        const need = g[c]!.length - kept.length;
        const newCells: Cell[] = [];
        for (let i = 0; i < need; i++) newCells.push(this.drawCell(rng, inFS));
        fill.push(newCells);
        g[c] = [...newCells, ...kept];
      }
      events.push({ type: 'tumble', removed, fill });
      tumble++;
    }
    if (inFS && spinWin > 0) {
      const mults: { pos: Position; value: number }[] = [];
      g.forEach((col, c) =>
        col.forEach((cell, r) => {
          if (isMultiplierCell(cell)) mults.push({ pos: { col: c, row: r }, value: multiplierValue(cell) });
        }),
      );
      if (mults.length) {
        const sum = mults.reduce((a, m) => a + m.value, 0);
        events.push({ type: 'multipliers', values: mults });
        events.push({ type: 'applyMultiplier', base: round2(spinWin), multiplier: sum, total: round2(spinWin * sum) });
        spinWin *= sum;
      }
    }
    return { win: spinWin, grid: g };
  }
}
