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
// games with a free collector bonus: the base books aim at the total RTP minus the collector's share (from the build)
import { existsSync as _ex, readFileSync as _rf } from 'node:fs';
const buildIndex = _ex(join(gameDir, 'build/index.json')) ? JSON.parse(_rf(join(gameDir, 'build/index.json'), 'utf8')) : {};
const collector = buildIndex.collector as { capacity: number; motherLodeEv: number; rtpShare: number } | undefined;
const baseTarget = collector ? targets.base.rtp - collector.rtpShare : undefined;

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
  if (cost === 0) {
    // a free bonus (no stake): keep the sample's importance weights, report its average value
    let ws = rows.map((r) => Math.max(1, Math.round(r.weight * 1000)));
    // the sample's average must equal the bonus's true average (from the build): tilt the weights to match it exactly
    const target = collector?.motherLodeEv;
    if (target) {
      const avg = (l: number) => {
        let a = 0, b = 0;
        rows.forEach((r, i) => { const w = ws[i]! * Math.exp(l * r.payout); a += w * r.payout; b += w; });
        return a / b;
      };
      let lo = -0.05, hi = 0.05;
      for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (avg(m) < target) lo = m; else hi = m; }
      const l = (lo + hi) / 2;
      ws = rows.map((r, i) => Math.max(1, Math.round(ws[i]! * Math.exp(l * r.payout) * 1000)));
    }
    const tw = ws.reduce((a, b) => a + b, 0);
    const ev = rows.reduce((a, r, i) => a + r.payout * ws[i]!, 0) / tw;
    console.log(`${mode}: ${rows.length} books, average ${ev.toFixed(2)}x (free)`);
    return { cost: 0, rtp: ev, books: chosen.map((c, i) => ({ id: i + 1, payout: c.book.payout, tags: c.book.tags, events: c.book.events })), weights: ws };
  }
  const target = mode === 'base' && baseTarget !== undefined ? baseTarget : (targets[mode] ?? targets.bonusBuy ?? { rtp: 0.96 }).rtp;
  const opt = optimise(rows, { targetRtp: target, cost, fromWeights: true, maxTotalWeight: 2 ** 40 });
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
    { min: 0, max: 1e-9, keep: spec.mechanic === 'clusterLanterns' ? 400 : 700 },
    { min: 1e-9, max: 2, keep: spec.mechanic === 'clusterLanterns' ? 450 : 700 },
    { min: 2, max: 10, keep: spec.mechanic === 'clusterLanterns' ? 350 : 500 },
    { min: 10, max: 50, keep: spec.mechanic === 'clusterLanterns' ? 200 : 250 },
    { min: 50, max: Infinity, keep: spec.mechanic === 'clusterLanterns' ? 140 : 160 },
  ],
  1,
);
const freePacks: Record<string, unknown> = {};
if (spec.mechanic === 'clusterLanterns') {
  freePacks.motherLode = pack(
    'motherLode',
    [
      { min: 0, max: 30, keep: 80 },
      { min: 30, max: 100, keep: 80 },
      { min: 100, max: 500, keep: 60 },
      { min: 500, max: Infinity, keep: 40 },
    ],
    0,
  );
}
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
  spec.mechanic === 'clusterLanterns'
    ? {
        ...common,
        rtpTotal: targets.base.rtp,
        minCluster: spec.minCluster,
        lantern: spec.lantern,
        burst: { chance: spec.burst.chance, sizes: Object.keys(spec.burst.sizes).map(Number) },
        collector: collector ? { symbolId: spec.nugget.symbolId, capacity: spec.nugget.capacity, mode: 'motherLode', average: collector.motherLodeEv, rtpShare: collector.rtpShare } : undefined,
        motherLode: spec.motherLode,
        featureOdds: Math.round(baseStats!.featureOdds['freeSpins'] ?? 0),
      }
    : spec.mechanic === 'scatterPaysTumble'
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

/** cluster games replay many full 8×8 grids: pack them small (a column = one string, a position = col*8+row) */
function compact(e: Record<string, unknown>): Record<string, unknown> {
  const P = (p: { col: number; row: number }) => p.col * 8 + p.row;
  const o: Record<string, unknown> = { ...e };
  if (Array.isArray(o.grid)) o.grid = (o.grid as string[][]).map((col) => col.join(''));
  for (const k of ['positions', 'removed']) if (Array.isArray(o[k])) o[k] = (o[k] as { col: number; row: number }[]).map(P);
  if (Array.isArray(o.fill) && o.type === 'cascade') o.fill = (o.fill as { pos: { col: number; row: number }; cell: string }[]).map((f) => [P(f.pos), f.cell]);
  if (Array.isArray(o.lanterns) && o.type === 'lanterns') o.lanterns = (o.lanterns as { pos: { col: number; row: number }; mult: number }[]).map((l) => [P(l.pos), l.mult]);
  if (Array.isArray(o.moves)) o.moves = (o.moves as { from: { col: number; row: number }; to: { col: number; row: number }; mult: number }[]).map((m) => [P(m.from), P(m.to), m.mult]);
  if (o.origin) o.origin = P(o.origin as { col: number; row: number });
  if (Array.isArray(o.wins)) o.wins = (o.wins as Record<string, unknown>[]).map((w) => ({ ...w, positions: (w.positions as { col: number; row: number }[]).map(P), lanterns: ((w.lanterns as { col: number; row: number }[]) ?? []).map(P) }));
  return o;
}
if (spec.mechanic === 'clusterLanterns') {
  for (const m of [base, ...Object.values(buyPacks), ...Object.values(freePacks)] as { books: { events: Record<string, unknown>[] }[] }[])
    for (const b of m.books) b.events = b.events.map(compact);
}

const data = {
  info,
  game: { id: spec.id, name: spec.name, mechanic: spec.mechanic, cols: spec.grid.cols, rows: spec.grid.rows, maxWin: spec.maxWin, bonusBuyCost: spec.bonusBuyCost },
  note: 'Preview pack: a stratified sample of the full books, re-weighted to the exact target RTP.',
  modes: { base, ...buyPacks, ...freePacks },
};
writeFileSync(outPath, JSON.stringify(data));
console.log(`wrote ${outPath} (${(JSON.stringify(data).length / 1e6).toFixed(2)} MB)`);
