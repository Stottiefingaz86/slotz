/**
 * Quick natural-maths diagnostic (no optimisation): how a spec behaves before
 * weighting. Use while designing a game's base weights and pays.
 *   tsx packages/math/src/cli/diag.ts games/proto [count] [mode]
 */
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { computeStats, simulate } from '../index.js';
import type { GameMode, GameSpec } from '../types.js';

const gameDir = resolve(process.argv[2] ?? 'games/proto');
const count = Number(process.argv[3] ?? 50_000);
const mode = (process.argv[4] ?? 'base') as GameMode;
const { spec } = (await import(pathToFileURL(join(gameDir, 'spec.ts')).href)) as { spec: GameSpec };
const cost = mode === 'bonusBuy' ? spec.bonusBuyCost ?? 100 : 1;
const sim = simulate(spec, mode, count, 777);
const s = computeStats(sim.lookup, { cost, maxWin: spec.maxWin });
const feature = spec.mechanic === 'waysHoldWin' ? 'holdWin' : 'freeSpins';
const fsRows = sim.lookup.filter((r) => r.tags.includes(feature));
const fsAvg = fsRows.reduce((a, r) => a + r.payout, 0) / Math.max(1, fsRows.length);
const fsRtp = fsRows.reduce((a, r) => a + r.payout, 0) / sim.lookup.length / cost;
console.log(
  JSON.stringify(
    {
      mode,
      feature,
      grandOdds: Math.round(count / Math.max(1, sim.lookup.filter((r) => r.tags.includes('grand')).length)),
      naturalRtp: +(s.rtp * 100).toFixed(2),
      baseOnlyRtp: +((s.rtp - fsRtp) * 100).toFixed(2),
      featureRtp: +(fsRtp * 100).toFixed(2),
      hitRate: +(s.hitRate * 100).toFixed(2),
      featureOdds: Math.round(count / Math.max(1, fsRows.length)),
      featureAvgX: +fsAvg.toFixed(1),
      maxX: s.maxPayout,
      stdDev: +s.stdDev.toFixed(2),
    },
    null,
    0,
  ),
);
