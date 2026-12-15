/**
 * Build a game's maths: simulate → optimise → stats → write publish files.
 *   tsx packages/math/src/cli/build.ts games/proto [baseCount] [buyCount]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buyModes, computeStats, formatStats, optimise, simulate, writeBooks, writeLookup } from '../index.js';
import type { GameMode, GameSpec } from '../types.js';

const gameDir = resolve(process.argv[2] ?? 'games/proto');
const baseCount = Number(process.argv[3] ?? 200_000);
const buyCount = Number(process.argv[4] ?? 50_000);

const mod = (await import(pathToFileURL(join(gameDir, 'spec.ts')).href)) as {
  spec: GameSpec;
  targets: Record<GameMode, { rtp: number }>;
};
const { spec, targets } = mod;
const out = join(gameDir, 'build');
mkdirSync(out, { recursive: true });

const report: string[] = [`# Maths report: ${spec.name} (${spec.id})`, '', `Generated ${new Date().toISOString()}`, ''];
const index: Record<string, unknown> = { game: spec.id, modes: {} };

const modes: [GameMode, number, number][] = [['base', baseCount, 1]];
for (const b of buyModes(spec)) modes.push([b.id, buyCount, b.cost]);

/**
 * Collector bonus (cluster lanterns): the Mother Lode is played free whenever the cart fills, so its
 * value is part of the base game's return. Simulate it first at natural weights, then aim the base
 * books at (target − what the nuggets are worth), re-measuring the nugget rate under the tilt.
 */
let collector: { ev: number; capacity: number } | null = null;
if (spec.mechanic === 'clusterLanterns') {
  const t0 = Date.now();
  const sim = simulate(spec, 'motherLode', buyCount, 3003);
  const st = computeStats(sim.lookup, { cost: 1, maxWin: spec.maxWin });
  await writeBooks(join(out, 'books_motherLode.jsonl.gz'), sim.books);
  const lookupHash = writeLookup(join(out, 'lookup_motherLode.csv'), sim.lookup);
  collector = { ev: st.rtp, capacity: spec.nugget.capacity };
  (index.modes as Record<string, unknown>).motherLode = { cost: 0, free: true, books: 'books_motherLode.jsonl.gz', lookup: 'lookup_motherLode.csv', lookupSha256: lookupHash, ev: st.rtp, capacity: spec.nugget.capacity };
  report.push(formatStats('motherLode (free collector bonus; payout per bonus in x bet)', st), '', `Average Mother Lode: ${st.rtp.toFixed(2)}x. Simulated in ${((Date.now() - t0) / 1000).toFixed(1)}s.`, '');
  console.log(`motherLode: average ${st.rtp.toFixed(2)}x`);
}
const nuggetsOf = (tags: string[]) => Number(tags.find((t) => t.startsWith('nuggets:'))?.slice(8) ?? 0);

for (const [mode, count, cost] of modes) {
  const t0 = Date.now();
  const sim = simulate(spec, mode, count, mode === 'base' ? 1001 : 2002 + modes.findIndex((m) => m[0] === mode));
  const natural = computeStats(sim.lookup, { cost, maxWin: spec.maxWin });
  const goal = (targets[mode] ?? targets.bonusBuy ?? { rtp: 0.96 }).rtp;
  let opt = optimise(sim.lookup, { targetRtp: goal, cost });
  let collectorRtp = 0;
  if (collector && mode === 'base') {
    for (let it = 0; it < 6; it++) {
      const tw = opt.lookup.reduce((a, r) => a + r.weight, 0);
      const rate = opt.lookup.reduce((a, r) => a + r.weight * nuggetsOf(r.tags), 0) / tw;
      collectorRtp = (rate / collector.capacity) * collector.ev;
      opt = optimise(sim.lookup, { targetRtp: goal - collectorRtp, cost });
    }
    (index as Record<string, unknown>).collector = { capacity: collector.capacity, motherLodeEv: collector.ev, rtpShare: collectorRtp };
  }
  const stats = computeStats(opt.lookup, { cost, maxWin: spec.maxWin });
  await writeBooks(join(out, `books_${mode}.jsonl.gz`), sim.books);
  const lookupHash = writeLookup(join(out, `lookup_${mode}.csv`), opt.lookup);
  (index.modes as Record<string, unknown>)[mode] = {
    cost,
    books: `books_${mode}.jsonl.gz`,
    lookup: `lookup_${mode}.csv`,
    lookupSha256: lookupHash,
    rtp: stats.rtp,
    lambda: opt.lambda,
  };
  if (collectorRtp) report.push(`Collector: nuggets fill the cart (${collector!.capacity}) for a free Mother Lode worth ${collector!.ev.toFixed(2)}x on average, adding ${(collectorRtp * 100).toFixed(2)}% RTP. Base books aim at ${((goal - collectorRtp) * 100).toFixed(2)}%; total ${((stats.rtp + collectorRtp) * 100).toFixed(2)}%.`, '');
  report.push(
    formatStats(`${mode} (cost ${cost}x)`, stats),
    '',
    `Natural RTP before weighting: ${(natural.rtp * 100).toFixed(2)}% → tilt λ=${opt.lambda.toFixed(4)}. Simulated in ${((Date.now() - t0) / 1000).toFixed(1)}s.`,
    '',
  );
  console.log(`${mode}: natural ${(natural.rtp * 100).toFixed(2)}% → ${(stats.rtp * 100).toFixed(3)}%`);
}

writeFileSync(join(out, 'index.json'), JSON.stringify(index, null, 2));
writeFileSync(join(out, 'report.md'), report.join('\n'));
console.log(report.join('\n'));
