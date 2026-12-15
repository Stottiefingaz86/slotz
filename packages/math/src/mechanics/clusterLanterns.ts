import { WeightedPicker, pickerFromTable } from '../rng.js';
import type { BookEvent, Cell, ClusterLanternsSpec, GameMode, Grid, Position, Rng, SymbolDef } from '../types.js';
import { bracketPay } from './scatterPaysTumble.js';

export interface RoundResult {
  payout: number;
  tags: string[];
  events: BookEvent[];
}

const round2 = (x: number) => Math.round(x * 100) / 100;
const key = (c: number, r: number) => c * 64 + r;
const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N8: [number, number][] = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Lantern Lode: 8×8 cluster pays with cascades and walking lantern wilds.
 * - A cluster is minCluster+ cells of one gem (lanterns count as any gem) touching side to side.
 * - A cluster pays its size bracket × the sum of the multipliers of the lanterns in it (1 if none).
 * - Every lantern that helped any win in a step gains +1 and hops to a cleared neighbouring cell.
 * - Lanterns don't fall; gems fall around them and new ones drop in from the top.
 * - Gold nuggets are collected as soon as they land (they feed the persistent collector meter).
 * - Base game: lanterns leave when the cascade sequence ends; a losing first look may burst into a giant gem.
 * - triggerCount+ lanterns on the grid at once start free spins; lanterns then never leave, and each new
 *   one adds spins. Mode 'motherLode' is the collector bonus, the Gold Rush: the cart tips nugget coins onto the board,
 *   Hold & Win style (see goldRush()).
 */
export class ClusterLanterns {
  private readonly gems: SymbolDef[];
  private readonly gemIds: Set<string>;
  private readonly base: WeightedPicker<string>;
  private readonly fs: WeightedPicker<string>;
  private readonly fsNoLantern: WeightedPicker<string>;
  private readonly burstSize: WeightedPicker<number>;
  private readonly burstGem: WeightedPicker<string>;
  private readonly W: string;
  private readonly N: string;

  constructor(readonly spec: ClusterLanternsSpec) {
    this.gems = spec.symbols.filter((s) => s.role === 'low' || s.role === 'high');
    this.gemIds = new Set(this.gems.map((g) => g.id));
    this.W = spec.lantern.symbolId;
    this.N = spec.nugget.symbolId;
    this.base = pickerFromTable(spec.weights.base);
    this.fs = pickerFromTable(spec.weights.freeSpins);
    const noW = { ...spec.weights.freeSpins };
    delete noW[this.W];
    this.fsNoLantern = pickerFromTable(noW);
    this.burstSize = new WeightedPicker(Object.entries(spec.burst.sizes).map(([k, w]) => [Number(k), w] as [number, number]));
    this.burstGem = pickerFromTable(spec.burst.gems);
  }

  playRound(mode: GameMode, rng: Rng): RoundResult {
    const spec = this.spec;
    const events: BookEvent[] = [];
    const tags: string[] = [];
    let total = 0;
    let capped = false;
    let nuggets = 0;
    const addWin = (amount: number) => {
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

    // lantern multipliers by cell
    let lanterns = new Map<number, number>();
    let fsSpins = 0;

    if (mode === 'motherLode') {
      tags.push('motherLode', 'goldRush');
      this.goldRush(rng, events, addWin);
    } else {
      const grid = this.drawGrid(rng, 'base', lanterns);
      const res = this.runSpin(grid, 'base', 0, lanterns, rng, events, addWin, () => capped, true);
      nuggets += res.nuggets;
      if (!capped && res.peakLanterns >= spec.lantern.triggerCount) {
        fsSpins = spec.lantern.awardSpins;
        lanterns = res.lanterns;
      }
    }

    if (fsSpins > 0 && !capped) {
      tags.push('freeSpins');
      let left = fsSpins;
      let totalSpins = fsSpins;
      events.push({ type: 'freeSpinTrigger', spins: fsSpins, positions: [...lanterns.keys()].map((k) => ({ col: Math.floor(k / 64), row: k % 64 })) });
      let fsWin = 0;
      let spin = 0;
      while (left > 0 && !capped) {
        left--;
        spin++;
        const before = lanterns.size;
        const grid = this.drawGrid(rng, 'freeSpins', lanterns);
        const res = this.runSpin(grid, 'freeSpins', spin, lanterns, rng, events, addWin, () => capped, false);
        fsWin += res.win;
        lanterns = res.lanterns;
        const added = (lanterns.size - before) * spec.lantern.spinsPerNewLantern;
        if (added > 0 && !capped) {
          left += added;
          totalSpins += added;
          events.push({ type: 'freeSpinRetrigger', added, total: totalSpins });
        }
        events.push({ type: 'setTotalWin', amount: round2(total) });
      }
      events.push({ type: 'freeSpinEnd', totalWin: round2(fsWin) });
    }

    if (nuggets) tags.push(`nuggets:${nuggets}`);
    if (capped) tags.push('maxWin');
    const payout = round2(total);
    events.push({ type: 'finalWin', amount: payout });
    return { payout, tags, events };
  }

  /**
   * Gold Rush: nugget coins land and stick; respins follow, each empty cell gaining a coin with probability `chance`.
   * Any new coin resets the respins. Positions are col*rows + row.
   */
  private goldRush(rng: Rng, events: BookEvent[], addWin: (x: number) => number) {
    const ml = this.spec.motherLode;
    const { cols, rows } = this.spec.grid;
    const cells = cols * rows;
    const coins = new Map<number, number>();
    const pick = this.coinValues ??= new WeightedPicker(Object.entries(ml.values).map(([k, w]) => [Number(k), w] as [number, number]));
    const n = ml.start.min + Math.floor(rng.next() * (ml.start.max - ml.start.min + 1));
    const start: [number, number][] = [];
    while (coins.size < n) {
      const p = Math.floor(rng.next() * cells);
      if (coins.has(p)) continue;
      const v = pick.pick(rng);
      coins.set(p, v);
      start.push([p, v]);
    }
    events.push({ type: 'goldRushStart', coins: start, respins: ml.respins });
    let left = ml.respins;
    while (left > 0 && coins.size < cells) {
      const added: [number, number][] = [];
      for (let p = 0; p < cells; p++) {
        if (coins.has(p)) continue;
        if (rng.next() < ml.chance) {
          const v = pick.pick(rng);
          coins.set(p, v);
          added.push([p, v]);
        }
      }
      left = added.length ? ml.respins : left - 1;
      events.push({ type: 'goldRushSpin', added, respins: left });
    }
    const full = coins.size === cells;
    const sum = [...coins.values()].reduce((a, b) => a + b, 0) + (full ? ml.jackpot : 0);
    const paid = addWin(sum);
    events.push({ type: 'goldRushEnd', total: round2(paid), full, jackpot: full ? ml.jackpot : 0 });
  }
  private coinValues?: WeightedPicker<number>;

  // ------------------------------------------------------------------ internals

  private drawCell(rng: Rng, phase: 'base' | 'freeSpins', lanternCount: number): Cell {
    if (phase === 'base') return this.base.pick(rng);
    return (lanternCount >= this.spec.lantern.maxLanterns ? this.fsNoLantern : this.fs).pick(rng);
  }

  private drawGrid(rng: Rng, phase: 'base' | 'freeSpins', lanterns: Map<number, number>): Grid {
    const { cols, rows } = this.spec.grid;
    const g: Grid = [];
    let count = lanterns.size;
    for (let c = 0; c < cols; c++) {
      const col: Cell[] = [];
      for (let r = 0; r < rows; r++) {
        if (lanterns.has(key(c, r))) col.push(this.W);
        else {
          const cell = this.drawCell(rng, phase, count);
          if (cell === this.W) count++;
          col.push(cell);
        }
      }
      g.push(col);
    }
    return g;
  }

  /** clusters: for each gem, groups of that gem or lanterns touching side to side */
  private clusters(g: Grid) {
    const { cols, rows } = this.spec.grid;
    const out: { symbol: string; cells: Position[]; lanterns: Position[] }[] = [];
    for (const gem of this.gems) {
      const seen = new Set<number>();
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          if (g[c]![r] !== gem.id || seen.has(key(c, r))) continue;
          const cells: Position[] = [];
          const lan: Position[] = [];
          const stack: [number, number][] = [[c, r]];
          seen.add(key(c, r));
          while (stack.length) {
            const [x, y] = stack.pop()!;
            cells.push({ col: x, row: y });
            if (g[x]![y] === this.W) lan.push({ col: x, row: y });
            for (const [dx, dy] of N4) {
              const nx = x + dx, ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key(nx, ny))) continue;
              const v = g[nx]![ny];
              if (v === gem.id || v === this.W) {
                seen.add(key(nx, ny));
                stack.push([nx, ny]);
              }
            }
          }
          // lanterns may join several gems' clusters: let them be seen again for the next gem
          if (cells.length >= this.spec.minCluster) out.push({ symbol: gem.id, cells, lanterns: lan });
        }
    }
    return out;
  }

  /** settle: gems fall around the fixed lanterns, new cells drop into the free slots at the top */
  private settle(g: Grid, removed: Set<number>, oldLanterns: Set<number>, lanterns: Map<number, number>, rng: Rng, phase: 'base' | 'freeSpins') {
    const { cols, rows } = this.spec.grid;
    const fill: { pos: Position; cell: Cell }[] = [];
    for (let c = 0; c < cols; c++) {
      const keep: Cell[] = [];
      for (let r = 0; r < rows; r++) {
        const k = key(c, r);
        // lanterns are placed from the map, never carried by gravity
        if (removed.has(k) || oldLanterns.has(k) || g[c]![r] === this.W) continue;
        keep.push(g[c]![r]!);
      }
      const col: Cell[] = new Array(rows);
      const free: number[] = [];
      for (let r = 0; r < rows; r++) {
        if (lanterns.has(key(c, r))) col[r] = this.W;
        else free.push(r);
      }
      // bottom-most free slots get the kept cells in order; the rest are new
      const nNew = free.length - keep.length;
      free.forEach((r, i) => {
        if (i < nNew) {
          const cell = this.drawCell(rng, phase, lanterns.size);
          col[r] = cell;
          fill.push({ pos: { col: c, row: r }, cell });
        } else col[r] = keep[i - nNew]!;
      });
      g[c] = col;
    }
    return fill;
  }

  private runSpin(
    grid: Grid, phase: 'base' | 'freeSpins', spin: number, start: Map<number, number>, rng: Rng, events: BookEvent[],
    addWin: (x: number) => number, isCapped: () => boolean, allowBurst: boolean,
  ) {
    const spec = this.spec;
    const { cols, rows } = spec.grid;
    const g: Grid = grid.map((col) => [...col]);
    const lanterns = new Map(start);
    const adopt = () => {
      // any lantern symbol on the grid without a multiplier is new: it starts at 1
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (g[c]![r] === this.W && !lanterns.has(key(c, r))) lanterns.set(key(c, r), 1);
    };
    adopt();
    events.push({ type: 'reveal', grid: g.map((col) => [...col]), mode: phase, spin });
    if (lanterns.size) events.push({ type: 'lanterns', lanterns: this.lanternList(lanterns) });
    let peak = lanterns.size;
    let win = 0;
    let nuggets = 0;
    let step = 0;
    let burstTried = !allowBurst;
    const grown = new Set<number>(); // lanterns already grown this spin (free spins, 'spin' growth)
    const perSpin = phase === 'freeSpins' && spec.lantern.fsGrowth === 'spin';

    for (;;) {
      // nuggets are collected as soon as they land
      const ng: Position[] = [];
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (g[c]![r] === this.N) ng.push({ col: c, row: r });
      if (ng.length) {
        nuggets += ng.length;
        events.push({ type: 'nuggets', positions: ng, count: ng.length });
        const fill = this.settle(g, new Set(ng.map((p) => key(p.col, p.row))), new Set(), lanterns, rng, phase);
        adopt();
        events.push({ type: 'cascade', removed: ng, fill, grid: g.map((col) => [...col]) });
        if (lanterns.size) events.push({ type: 'lanterns', lanterns: this.lanternList(lanterns) });
        peak = Math.max(peak, lanterns.size);
        continue;
      }
      let found = this.clusters(g);
      if (!found.length && !burstTried && phase === 'base' && step === 0) {
        burstTried = true;
        if (rng.next() < spec.burst.chance) {
          const size = this.burstSize.pick(rng);
          const gem = this.burstGem.pick(rng);
          // a spot clear of lanterns
          for (let tries = 0; tries < 30; tries++) {
            const oc = Math.floor(rng.next() * (cols - size + 1)), or = Math.floor(rng.next() * (rows - size + 1));
            let clear = true;
            for (let x = oc; x < oc + size && clear; x++) for (let y = or; y < or + size; y++) if (lanterns.has(key(x, y))) clear = false;
            if (!clear) continue;
            for (let x = oc; x < oc + size; x++) for (let y = or; y < or + size; y++) g[x]![y] = gem;
            events.push({ type: 'burst', symbol: gem, size, origin: { col: oc, row: or } });
            break;
          }
          found = this.clusters(g);
        }
      }
      if (!found.length || isCapped()) break;

      const wins = found.map((cl) => {
        const sym = this.gems.find((s) => s.id === cl.symbol)!;
        const basePay = bracketPay(sym.pays, cl.cells.length);
        const mult = cl.lanterns.length ? cl.lanterns.reduce((a, p) => a + lanterns.get(key(p.col, p.row))!, 0) : 1;
        return { symbol: cl.symbol, count: cl.cells.length, base: round2(basePay), multiplier: mult, payout: round2(basePay * mult), positions: cl.cells, lanterns: cl.lanterns };
      });
      events.push({ type: 'winInfo', tumble: step, wins });
      win += addWin(wins.reduce((a, w) => a + w.payout, 0));

      // clear the winning gems; lanterns that helped gain +1 and hop to a cleared neighbour
      const removed = new Set<number>();
      const helped = new Set<number>();
      for (const w of wins) {
        for (const p of w.positions) if (g[p.col]![p.row] !== this.W) removed.add(key(p.col, p.row));
        for (const p of w.lanterns) helped.add(key(p.col, p.row));
      }
      const oldLanterns = new Set(lanterns.keys());
      const next = new Map<number, number>();
      for (const [k, m] of lanterns) if (!helped.has(k)) next.set(k, m);
      const moves: { from: Position; to: Position; mult: number }[] = [];
      const order = [...helped];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      for (const k of order) {
        const c = Math.floor(k / 64), r = k % 64;
        // a lantern keeps a stable id across hops: its growth this spin is tracked by its current cell
        const mult = lanterns.get(k)! + (perSpin && grown.has(k) ? 0 : 1);
        let dest = k;
        for (const ring of [N4, N8]) {
          const options = ring
            .map(([dx, dy]) => [c + dx, r + dy] as const)
            .filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && removed.has(key(x, y)) && !next.has(key(x, y)));
          if (options.length) {
            const [x, y] = options[Math.floor(rng.next() * options.length)]!;
            dest = key(x, y);
            break;
          }
        }
        if (next.has(dest)) dest = k;
        next.set(dest, mult);
        if (perSpin) {
          grown.delete(k);
          grown.add(dest);
        }
        moves.push({ from: { col: c, row: r }, to: { col: Math.floor(dest / 64), row: dest % 64 }, mult });
      }
      if (moves.length) events.push({ type: 'lanternMove', moves });
      const removedList = [...removed].map((k) => ({ col: Math.floor(k / 64), row: k % 64 }));
      lanterns.clear();
      for (const [k, m] of next) lanterns.set(k, m);
      // old lantern cells that are now empty count as cleared too
      const fill = this.settle(g, removed, oldLanterns, lanterns, rng, phase);
      adopt();
      events.push({ type: 'cascade', removed: removedList, fill, grid: g.map((col) => [...col]) });
      if (lanterns.size) events.push({ type: 'lanterns', lanterns: this.lanternList(lanterns) });
      peak = Math.max(peak, lanterns.size);
      step++;
    }
    return { win, nuggets, lanterns, peakLanterns: peak };
  }

  private lanternList(l: Map<number, number>) {
    return [...l].map(([k, mult]) => ({ pos: { col: Math.floor(k / 64), row: k % 64 }, mult }));
  }
}
