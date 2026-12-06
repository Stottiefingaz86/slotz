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

for (const [mode, count, cost] of modes) {
  const t0 = Date.now();
  const sim = simulate(spec, mode, count, mode === 'base' ? 1001 : 2002 + modes.findIndex((m) => m[0] === mode));
  const natural = computeStats(sim.lookup, { cost, maxWin: spec.maxWin });
  const opt = optimise(sim.lookup, { targetRtp: (targets[mode] ?? targets.bonusBuy ?? { rtp: 0.96 }).rtp, cost });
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
