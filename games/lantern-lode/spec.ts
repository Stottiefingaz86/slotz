import type { GameSpec } from '../../packages/math/src/index.js';

/**
 * Lantern Lode: 8×8 cluster pays in a gem mine. Lantern wilds walk and climb +1 each win,
 * giant gems burst onto losing looks, 3+ lanterns start free spins where lanterns stay,
 * and gold nuggets fill the mine cart for the Mother Lode bonus.
 */
const sizes = [5, 6, 7, 8, 9, 10, 12, 15, 20, 25];
const pays = (v: number[]) => Object.fromEntries(sizes.map((s, i) => [s, v[i]!]));

export const spec: GameSpec = {
  mechanic: 'clusterLanterns',
  id: 'lantern-lode',
  name: 'Lantern Lode',
  grid: { cols: 8, rows: 8 },
  minCluster: 5,
  symbols: [
    { id: 'C', role: 'low', pays: pays([0.32, 0.4, 0.48, 0.64, 0.8, 1.12, 1.6, 3.2, 8, 32]) }, // citrine
    { id: 'T', role: 'low', pays: pays([0.32, 0.4, 0.48, 0.64, 0.8, 1.12, 1.6, 3.2, 8, 32]) }, // topaz
    { id: 'A', role: 'low', pays: pays([0.4, 0.48, 0.64, 0.8, 0.96, 1.28, 2, 4, 9.6, 40]) }, // aquamarine
    { id: 'E', role: 'high', pays: pays([0.64, 0.8, 0.96, 1.28, 1.6, 2, 3.2, 6.4, 16, 64]) }, // emerald
    { id: 'S', role: 'high', pays: pays([0.8, 0.96, 1.28, 1.6, 2, 2.4, 4, 8, 19.2, 80]) }, // sapphire
    { id: 'R', role: 'high', pays: pays([1.2, 1.6, 2, 2.4, 3.2, 4, 6.4, 12.8, 32, 120]) }, // ruby
    { id: 'D', role: 'high', pays: pays([1.6, 2, 2.4, 3.2, 4, 4.8, 8, 16, 40, 160]) }, // diamond
    { id: 'W', role: 'wild' }, // lantern
    { id: 'N', role: 'coin' }, // gold nugget
  ],
  weights: {
    base: { C: 16, T: 16, A: 15, E: 15, S: 14, R: 13, D: 12, W: 0.42, N: 0.012 },
    freeSpins: { C: 15, T: 15, A: 15, E: 15, S: 14, R: 14, D: 13, W: 0.05 },
  },
  lantern: { symbolId: 'W', triggerCount: 3, awardSpins: 6, spinsPerNewLantern: 1, maxLanterns: 8, fsGrowth: 'spin' },
  burst: { chance: 0.06, sizes: { 3: 8, 4: 2 }, gems: { C: 30, T: 28, A: 26, E: 18, S: 14, R: 8, D: 4 } },
  nugget: { symbolId: 'N', capacity: 15 },
  // Gold Rush: the full cart tips nugget coins onto the board, Hold & Win style
  motherLode: {
    start: { min: 6, max: 10 },
    respins: 3,
    chance: 0.0125,
    values: { 1: 30, 2: 25, 3: 18, 5: 12, 8: 7, 10: 5, 15: 3, 20: 2, 25: 1.5, 50: 0.8, 100: 0.3, 250: 0.08, 500: 0.03 },
    jackpot: 2000,
  },
  maxWin: 20000,
};

export const targets = {
  base: { rtp: 0.96 },
  motherLode: { rtp: 1 },
};
