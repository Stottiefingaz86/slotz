/**
 * Build a compact, RTP-exact demo pack for preview links.
 * Stratified sample of books (every big win kept, small wins sampled), with
 * importance weights so the distribution shape survives, then re-optimised
 * to the exact target RTP.
 *   tsx packages/math/src/cli/demo.ts games/proto out.json
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buyModes, computeStats, optimise, readBooks, readLookup } from '../index.js';
import type { Book, GameMode, GameSpec, LookupRow } from '../types.js';

const gameDir = resolve(process.argv[2] ?? 'games/proto');
const outPath = resolve(process.argv[3] ?? join(gameDir, 'build/demo.json'));
const { spec, targets } = (await import(pathToFileURL(join(gameDir, 'spec.ts')).href)) as {
  spec: GameSpec;
  targets: Record<GameMode, { rtp: number }>;
};

// deterministic sampler
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);

let baseStats: ReturnType<typeof computeStats> | undefined;

function pack(mode: GameMode, strata: { min: number; max: number; keep: number }[], cost: number) {
  const books = readBooks(join(gameDir, `build/books_${mode}.jsonl.gz`));
  const lookup = new Map(readLookup(join(gameDir, `build/lookup_${mode}.csv`)).map((r) => [r.id, r]));
  const chosen: { book: Book; row: LookupRow }[] = [];
  for (const s of strata) {
    const pool = books.filter((b) => b.payout >= s.min && b.payout < s.max);
    if (!pool.length) continue;
    const rate = Math.min(1, s.keep / pool.length);
    for (const b of pool) {
      if (rate < 1 && rand() >= rate) continue;
      const row = lookup.get(b.id)!;
      chosen.push({ book: b, row: { ...row, weight: row.weight / rate } });
    }
  }
  const rows = chosen.map((c, i) => ({ ...c.row, id: i + 1 }));
  const opt = optimise(rows, { targetRtp: (targets[mode] ?? targets.bonusBuy ?? { rtp: 0.96 }).rtp, cost, fromWeights: true, maxTotalWeight: 2 ** 40 });
  const stats = computeStats(opt.lookup, { cost, maxWin: spec.maxWin });
  if (mode === 'base') baseStats = computeStats(readLookup(join(gameDir, `build/lookup_${mode}.csv`)), { cost, maxWin: spec.maxWin });
  console.log(`${mode}: ${rows.length} books, RTP ${(stats.rtp * 100).toFixed(3)}%, hit ${(stats.hitRate * 100).toFixed(1)}%`);
  return {
    cost,
    rtp: opt.rtp,
    books: chosen.map((c, i) => ({ id: i + 1, payout: c.book.payout, tags: c.book.tags, events: c.book.events })),
    weights: opt.lookup.map((r) => r.weight),
  };
}

const base = pack(
  'base',
  [
    { min: 0, max: 1e-9, keep: 700 },
    { min: 1e-9, max: 2, keep: 700 },
    { min: 2, max: 10, keep: 500 },
    { min: 10, max: 50, keep: 250 },
    { min: 50, max: Infinity, keep: 160 },
  ],
  1,
);
const buys = buyModes(spec);
const buyPacks = Object.fromEntries(
  buys.map((b) => [
    b.id,
    pack(
      b.id,
      [
        { min: 0, max: b.cost * 1.5, keep: 60 },
        { min: b.cost * 1.5, max: b.cost * 5, keep: 50 },
        { min: b.cost * 5, max: b.cost * 15, keep: 40 },
        { min: b.cost * 15, max: Infinity, keep: 30 },
      ],
      b.cost,
    ),
  ]),
);

const common = {
  mechanic: spec.mechanic,
  symbols: spec.symbols.map((s) => ({ id: s.id, role: s.role, pays: s.pays })),
  maxWin: spec.maxWin,
  rtp: { base: targets.base.rtp, ...Object.fromEntries(buys.map((b) => [b.id, (targets[b.id] ?? targets.bonusBuy)!.rtp])) },
  buys: buys.map((b) => ({ id: b.id, name: b.name, desc: b.desc, cost: b.cost, kind: b.kind })),
  volatility: baseStats!.volatilityLabel,
  hitRate: baseStats!.hitRate,
};
const info =
  spec.mechanic === 'scatterPaysTumble'
    ? (() => {
        const mults = Object.keys(spec.multipliers.values).map(Number);
        return {
          ...common,
          minCount: spec.minCount,
          scatter: spec.scatter,
          multipliers: { min: Math.min(...mults), max: Math.max(...mults) },
          featureOdds: Math.round(baseStats!.featureOdds['freeSpins'] ?? 0),
        };
      })()
    : spec.mechanic === 'wheelRespin'
    ? {
        ...common,
        lines: spec.lines,
        bolt: { symbolId: spec.bolt.symbolId, buyStartBolts: spec.bolt.buyStartBolts },
        tiers: spec.tiers.map((t) => ({ id: t.id, minBolts: t.minBolts, values: t.segments.map((x) => x.value) })),
        coins: { symbols: spec.coins.symbols, values: Object.keys(spec.coins.values).map(Number) },
        maxWheel: { prize: Math.max(...spec.maxWheel.segments) },
        featureOdds: Math.round(baseStats!.featureOdds['respin'] ?? 0),
      }
    : {
        ...common,
        wild: spec.wild,
        coin: { symbolId: spec.coin.symbolId, values: Object.keys(spec.coin.values) },
        holdWin: { triggerCount: spec.holdWin.triggerCount, respins: spec.holdWin.respins, buyStartCoins: spec.holdWin.buyStartCoins },
        jackpots: spec.jackpots,
        featureOdds: Math.round(baseStats!.featureOdds['holdWin'] ?? 0),
      };

const data = {
  info,
  game: { id: spec.id, name: spec.name, mechanic: spec.mechanic, cols: spec.grid.cols, rows: spec.grid.rows, maxWin: spec.maxWin, bonusBuyCost: spec.bonusBuyCost },
  note: 'Preview pack: a stratified sample of the full books, re-weighted to the exact target RTP.',
  modes: { base, ...buyPacks },
};
writeFileSync(outPath, JSON.stringify(data));
console.log(`wrote ${outPath} (${(JSON.stringify(data).length / 1e6).toFixed(2)} MB)`);
