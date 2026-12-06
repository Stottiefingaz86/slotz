import { WeightedPicker, pickerFromTable } from '../rng.js';
import type { BookEvent, Grid, GameMode, Position, Rng, SymbolDef, WheelRespinSpec } from '../types.js';
import type { RoundResult } from './scatterPaysTumble.js';

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Wheel + bolt respin mechanic (see WheelRespinSpec).
 * Order in a round: reveal → line wins → (coins | max wheel | bolt respin → wheel).
 */
export class WheelRespin {
  private readonly pay: Map<string, number>;
  private readonly reelPickers: WeightedPicker<string>[];
  private readonly reelNoBolt: WeightedPicker<string>[];
  private readonly coinPicker: WeightedPicker<string>;
  private readonly tierPickers: Map<string, WeightedPicker<number>>;

  constructor(readonly spec: WheelRespinSpec) {
    this.pay = new Map(spec.symbols.filter((s: SymbolDef) => s.pays?.[3]).map((s) => [s.id, s.pays![3]!]));
    this.reelPickers = spec.reels.map((t) => pickerFromTable(t));
    this.reelNoBolt = spec.reels.map((t) => {
      const c = { ...t };
      delete c[spec.bolt.symbolId];
      return pickerFromTable(c);
    });
    this.coinPicker = pickerFromTable(spec.coins.values);
    this.tierPickers = new Map(spec.tiers.map((t) => [t.id, new WeightedPicker(t.segments.map((s, i) => [i, s.weight] as [number, number]))]));
  }

  tierFor(count: number) {
    let tier: WheelRespinSpec['tiers'][number] | undefined;
    for (const t of this.spec.tiers) if (count >= t.minBolts) tier = t;
    return tier;
  }

  playRound(mode: GameMode, rng: Rng): RoundResult {
    const spec = this.spec;
    const { cols, rows } = spec.grid;
    const B = spec.bolt.symbolId;
    const events: BookEvent[] = [];
    const tags: string[] = [];
    let total = 0;
    let capped = false;
    const addWin = (amount: number) => {
      if (capped || amount <= 0) return;
      if (total + amount >= spec.maxWin) {
        total = spec.maxWin;
        capped = true;
        events.push({ type: 'maxWinCapped', cap: spec.maxWin });
      } else total += amount;
    };

    // ---------------------------------------------------------------- reveal
    let grid: Grid;
    const buy = mode === 'base' ? undefined : spec.buys?.find((b) => b.id === mode) ?? { id: 'bonusBuy', kind: 'bolts' as const, bolts: spec.bolt.buyStartBolts };
    const noBolts = () => Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, () => this.reelNoBolt[c]!.pick(rng)));
    if (buy) tags.push('bonusBuy', `buy:${buy.id}`);
    if (buy?.kind === 'bolts') {
      grid = noBolts();
      const cells: Position[] = [];
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) cells.push({ col: c, row: r });
      for (let i = 0; i < (buy.bolts ?? spec.bolt.buyStartBolts); i++) {
        const k = Math.floor(rng.next() * cells.length);
        const p = cells.splice(k, 1)[0]!;
        grid[p.col]![p.row] = B;
      }
    } else if (buy?.kind === 'coins') {
      // every cell an animal: Gold Rush is certain
      const highs = spec.coins.symbols;
      grid = Array.from({ length: cols }, () => Array.from({ length: rows }, () => highs[Math.floor(rng.next() * highs.length)]!));
    } else if (buy?.kind === 'surge') {
      // no bolts and not a full house of animals: the surge wheel is the whole round
      do grid = noBolts();
      while (grid.every((col) => col.every((c) => spec.coins.symbols.includes(c))));
    } else grid = Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, () => this.reelPickers[c]!.pick(rng)));
    const forceSurge = buy?.kind === 'surge';
    events.push({ type: 'reveal', grid: grid.map((c) => [...c]), mode: 'base', spin: 0 });

    // ---------------------------------------------------------------- lines
    const wins: { symbol: string; count: number; payout: number; positions: Position[]; line: number }[] = [];
    spec.lines.forEach((line, li) => {
      const s = grid[0]![line[0]!]!;
      if (!this.pay.has(s)) return;
      if (line.every((r, c) => grid[c]![r] === s)) wins.push({ symbol: s, count: 3, payout: this.pay.get(s)!, positions: line.map((r, c) => ({ col: c, row: r })), line: li });
    });
    if (wins.length) {
      events.push({ type: 'winInfo', tumble: 0, wins: wins.map((w) => ({ ...w, payout: round2(w.payout) })) });
      addWin(wins.reduce((a, w) => a + w.payout, 0));
    }

    // ---------------------------------------------------------------- coins: a full grid of highs
    const allHigh = grid.every((col) => col.every((c) => spec.coins.symbols.includes(c)));
    if (!capped && allHigh) {
      tags.push('coins');
      const coins: { pos: Position; value: number }[] = [];
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) coins.push({ pos: { col: c, row: r }, value: Number(this.coinPicker.pick(rng)) });
      const sum = coins.reduce((a, x) => a + x.value, 0);
      events.push({ type: 'setTotalWin', amount: round2(total) });
      events.push({ type: 'coinsTrigger', coins, total: sum });
      addWin(sum);
    }

    // ---------------------------------------------------------------- rare storm surge: all or nothing
    if (!capped && !allHigh && (forceSurge || (mode === 'base' && rng.next() < spec.maxWheel.chance))) {
      tags.push('maxWheel');
      const segs = spec.maxWheel.segments;
      const index = Math.floor(rng.next() * segs.length);
      events.push({ type: 'setTotalWin', amount: round2(total) });
      events.push({ type: 'maxWheel', segments: segs, index, value: segs[index]! });
      addWin(segs[index]!);
    }

    // ---------------------------------------------------------------- bolt respin
    const bolts: Position[] = [];
    grid.forEach((col, c) => col.forEach((cell, r) => cell === B && bolts.push({ col: c, row: r })));
    const n0 = bolts.length;
    const trigger = n0 >= 3 || (n0 === 1 && rng.next() < spec.bolt.randomTrigger[1]) || (n0 === 2 && rng.next() < spec.bolt.randomTrigger[2]);
    if (!capped && n0 > 0 && trigger && !tags.includes('maxWheel')) {
      tags.push('respin');
      events.push({ type: 'setTotalWin', amount: round2(total) });
      events.push({ type: 'boltTrigger', bolts: bolts.map((p) => ({ ...p })), random: n0 < 3 });
      const locked = new Set(bolts.map((p) => p.col * 10 + p.row));
      const cells = cols * rows;
      for (;;) {
        const chance = spec.bolt.landChance * (1 - spec.bolt.fillDamping * (locked.size / cells));
        const landed: Position[] = [];
        const missed: Position[] = [];
        for (let c = 0; c < cols; c++)
          for (let r = 0; r < rows; r++) {
            if (locked.has(c * 10 + r)) continue;
            (rng.next() < chance ? landed : missed).push({ col: c, row: r });
          }
        landed.forEach((p) => locked.add(p.col * 10 + p.row));
        events.push({ type: 'boltRespin', landed, missed, count: locked.size, tier: this.tierFor(locked.size)?.id ?? null });
        if (!landed.length || locked.size === cells) break;
      }
      const tier = this.tierFor(locked.size);
      events.push({ type: 'boltEnd', count: locked.size, tier: tier?.id ?? null });
      if (tier) {
        tags.push(tier.id);
        const index = this.tierPickers.get(tier.id)!.pick(rng);
        const value = tier.segments[index]!.value;
        events.push({ type: 'wheelSpin', tier: tier.id, segments: tier.segments.map((s) => s.value), index, value });
        addWin(value);
      }
    }

    const payout = round2(total);
    if (capped) tags.push('maxWin');
    events.push({ type: 'finalWin', amount: payout });
    return { payout, tags, events };
  }
}
