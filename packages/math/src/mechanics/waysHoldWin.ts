import { WeightedPicker, pickerFromTable } from '../rng.js';
import type { BookEvent, Cell, GameMode, Grid, Position, Rng, SymbolDef, WaysHoldWinSpec } from '../types.js';
import type { RoundResult } from './scatterPaysTumble.js';

const round2 = (x: number) => Math.round(x * 100) / 100;

export const isCoinCell = (c: Cell) => c.startsWith('C:') || c.startsWith('K:');

/** x-bet value of a coin cell (jackpot coins resolve through the jackpot table). */
export function coinValue(cell: Cell, jackpots: WaysHoldWinSpec['jackpots']): number {
  const v = cell.slice(2);
  if (v === 'mini' || v === 'minor' || v === 'major') return jackpots[v];
  return Number(v);
}

/**
 * Ways + Hold & Win mechanic. Base spin pays ways left to right; wilds on
 * reels 2–4 expand to fill the reel. `triggerCount`+ coins start Hold & Win:
 * coins lock, every empty cell can land a coin each respin, any landing resets
 * the respins, a collector coin gathers the value of every coin on the board,
 * and filling the board awards the Grand jackpot.
 */
export class WaysHoldWin {
  private readonly paying: SymbolDef[];
  private readonly reelPickers: WeightedPicker<string>[];
  private readonly reelPickersNoCoin: WeightedPicker<string>[];
  private readonly coinPicker: WeightedPicker<string>;
  private readonly respinPicker: WeightedPicker<string>;

  constructor(readonly spec: WaysHoldWinSpec) {
    this.paying = spec.symbols.filter((s) => s.role === 'low' || s.role === 'high');
    this.reelPickers = spec.reels.map((t) => pickerFromTable(t));
    this.reelPickersNoCoin = spec.reels.map((t) => {
      const c = { ...t };
      delete c[spec.coin.symbolId];
      return pickerFromTable(c);
    });
    this.coinPicker = pickerFromTable(spec.coin.values);
    this.respinPicker = pickerFromTable(spec.holdWin.values);
  }

  playRound(mode: GameMode, rng: Rng): RoundResult {
    const spec = this.spec;
    const events: BookEvent[] = [];
    const tags: string[] = [];
    let total = 0;
    let capped = false;
    const addWin = (amount: number) => {
      if (capped || amount <= 0) return 0;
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

    let grid: Grid;
    if (mode === 'bonusBuy') {
      grid = this.buyGrid(rng);
      tags.push('bonusBuy');
    } else grid = this.drawGrid(rng);
    events.push({ type: 'reveal', grid: grid.map((c) => [...c]), mode: 'base', spin: 0 });

    // expanding wilds (coins stay where they are)
    if (spec.wild.expand) {
      const cols: number[] = [];
      grid.forEach((col, c) => {
        if (col.includes(spec.wild.symbolId)) {
          cols.push(c);
          grid[c] = col.map((cell) => (isCoinCell(cell) ? cell : spec.wild.symbolId));
        }
      });
      if (cols.length) events.push({ type: 'wildExpand', cols, grid: grid.map((c) => [...c]) });
    }

    const wins = this.evaluate(grid);
    if (wins.length) {
      events.push({ type: 'winInfo', tumble: 0, wins: wins.map((w) => ({ ...w, payout: round2(w.payout) })) });
      addWin(wins.reduce((a, w) => a + w.payout, 0));
    }

    // Hold & Win
    const coins: { pos: Position; cell: Cell; value: number }[] = [];
    grid.forEach((col, c) =>
      col.forEach((cell, r) => {
        if (isCoinCell(cell)) coins.push({ pos: { col: c, row: r }, cell, value: coinValue(cell, spec.jackpots) });
      }),
    );
    if (!capped && coins.length >= spec.holdWin.triggerCount) {
      tags.push('holdWin');
      events.push({ type: 'setTotalWin', amount: round2(total) });
      const hw = this.holdAndWin(coins, rng, events);
      if (hw.grand) tags.push('grand');
      addWin(hw.total);
    }

    const payout = round2(total);
    if (capped) tags.push('maxWin');
    events.push({ type: 'finalWin', amount: payout });
    return { payout, tags, events };
  }

  // ------------------------------------------------------------------ internals

  private coinCell(rng: Rng, picker: WeightedPicker<string>, allowCollector: boolean): Cell {
    if (allowCollector && rng.next() < this.spec.holdWin.collectorChance) return 'K:0';
    return `C:${picker.pick(rng)}`;
  }

  private drawCell(rng: Rng, col: number, allowCoins = true): Cell {
    const sym = (allowCoins ? this.reelPickers : this.reelPickersNoCoin)[col]!.pick(rng);
    return sym === this.spec.coin.symbolId ? this.coinCell(rng, this.coinPicker, false) : sym;
  }

  private drawGrid(rng: Rng): Grid {
    const { cols, rows } = this.spec.grid;
    return [...Array(cols)].map((_, c) => [...Array(rows)].map(() => this.drawCell(rng, c)));
  }

  /** Bonus buy: exactly `buyStartCoins` coins, the rest drawn without coins. */
  private buyGrid(rng: Rng): Grid {
    const { cols, rows } = this.spec.grid;
    const grid: Grid = [...Array(cols)].map((_, c) => [...Array(rows)].map(() => this.drawCell(rng, c, false)));
    const cells = [...Array(cols * rows).keys()];
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [cells[i], cells[j]] = [cells[j]!, cells[i]!];
    }
    for (const k of cells.slice(0, this.spec.holdWin.buyStartCoins)) {
      grid[Math.floor(k / rows)]![k % rows] = this.coinCell(rng, this.coinPicker, false);
    }
    return grid;
  }

  private evaluate(grid: Grid) {
    const W = this.spec.wild.symbolId;
    const wins: { symbol: string; count: number; ways: number; payout: number; positions: Position[] }[] = [];
    for (const sym of this.paying) {
      let ways = 1;
      let len = 0;
      const positions: Position[] = [];
      for (let c = 0; c < grid.length; c++) {
        const hits = grid[c]!.map((cell, r) => (cell === sym.id || cell === W ? r : -1)).filter((r) => r >= 0);
        if (!hits.length) break;
        // a reel of only wilds still needs the symbol itself somewhere earlier
        ways *= hits.length;
        len++;
        for (const r of hits) positions.push({ col: c, row: r });
      }
      const pay = sym.pays?.[len] ?? 0;
      if (len >= 3 && pay > 0 && positions.some((p) => grid[p.col]![p.row] === sym.id)) {
        wins.push({ symbol: sym.id, count: len, ways, payout: pay * ways, positions });
      }
    }
    return wins;
  }

  private holdAndWin(start: { pos: Position; cell: Cell; value: number }[], rng: Rng, events: BookEvent[]) {
    const spec = this.spec;
    const { cols, rows } = spec.grid;
    const board = new Map<number, { cell: Cell; value: number }>();
    for (const c of start) board.set(c.pos.col * 100 + c.pos.row, { cell: c.cell, value: c.value });
    events.push({ type: 'holdWinTrigger', respins: spec.holdWin.respins, coins: start });
    let left = spec.holdWin.respins;
    const size = cols * rows;
    while (left > 0 && board.size < size) {
      left--;
      const landed: { pos: Position; cell: Cell; value: number }[] = [];
      const chance = spec.holdWin.landChance * (1 - (spec.holdWin.fillDamping ?? 0) * (board.size / size));
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          const k = c * 100 + r;
          if (board.has(k) || rng.next() >= chance) continue;
          const cell = this.coinCell(rng, this.respinPicker, true);
          const value = cell.startsWith('K:') ? 0 : coinValue(cell, spec.jackpots);
          board.set(k, { cell, value });
          landed.push({ pos: { col: c, row: r }, cell, value });
        }
      if (landed.length) left = spec.holdWin.respins;
      events.push({ type: 'holdWinRespin', landed, respinsLeft: left });
      // collectors gather everything else on the board, in landing order
      for (const l of landed) {
        if (!l.cell.startsWith('K:')) continue;
        const k = l.pos.col * 100 + l.pos.row;
        let sum = 0;
        for (const [key, v] of board) if (key !== k) sum += v.value;
        const value = round2(sum);
        board.set(k, { cell: `K:${value}`, value });
        events.push({ type: 'holdWinCollect', pos: l.pos, value });
      }
    }
    let total = 0;
    for (const v of board.values()) total += v.value;
    let grand = false;
    if (board.size === size) {
      grand = true;
      total += spec.jackpots.grand;
      events.push({ type: 'holdWinGrand', amount: spec.jackpots.grand });
    }
    events.push({ type: 'holdWinEnd', total: round2(total) });
    return { total, grand };
  }
}
