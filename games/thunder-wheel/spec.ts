import type { GameSpec } from '../../packages/math/src/index.js';

/**
 * Power Monger: 3×3, 14 lines, storm prize wheel at the side.
 * Bolts lock and respin; 3–5 bolts spin the Storm wheel, 6–8 the Thunder
 * wheel, all 9 the Tempest wheel (up to 5,000×). A full grid of animals turns
 * into gold coins. A rare storm surge spins an all-or-nothing wheel.
 */
// Wheel of Power's balance: three premiums at 6× / 4× / 3×, three gems at a flat 0.5×;
// premiums land often enough that a full grid of them (Gold Rush) is a real event
const highs = { H1: 12, H2: 14, H3: 16 };
const lows = { L1: 20, L2: 20, L3: 20 };
const BOLT = 4;

export const spec: GameSpec = {
  mechanic: 'wheelRespin',
  id: 'thunder-wheel',
  name: 'Power Monger',
  grid: { cols: 3, rows: 3 },
  symbols: [
    { id: 'H1', role: 'high', pays: { 3: 6 } }, // Thunder Buffalo
    { id: 'H2', role: 'high', pays: { 3: 4 } }, // Storm Eagle
    { id: 'H3', role: 'high', pays: { 3: 3 } }, // Prairie Wolf
    { id: 'L1', role: 'low', pays: { 3: 0.5 } }, // diamond
    { id: 'L2', role: 'low', pays: { 3: 0.5 } }, // ruby
    { id: 'L3', role: 'low', pays: { 3: 0.5 } }, // sapphire
    { id: 'B', role: 'scatter' }, // bolt
  ],
  // row per column
  lines: [
    [1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0], [0, 1, 0], [2, 1, 2],
    [1, 0, 1], [1, 2, 1], [0, 0, 1], [2, 2, 1], [1, 0, 0], [1, 2, 2], [0, 2, 0],
  ],
  reels: [
    { ...highs, ...lows, B: BOLT },
    { ...highs, ...lows, B: BOLT },
    { ...highs, ...lows, B: BOLT },
  ],
  bolt: { symbolId: 'B', randomTrigger: { 1: 0.02, 2: 0.1 }, landChance: 0.17, fillDamping: 0.45, buyStartBolts: 3 },
  tiers: [
    { id: 'super', minBolts: 3, segments: [5, 10, 25, 10, 15, 5, 20, 10].map((value, i) => ({ value, weight: [24, 18, 4, 18, 10, 24, 6, 18][i]! })) },
    { id: 'mega', minBolts: 6, segments: [50, 100, 75, 250, 50, 150, 100, 75].map((value, i) => ({ value, weight: [22, 12, 18, 3, 22, 7, 12, 18][i]! })) },
    { id: 'ultra', minBolts: 9, segments: [250, 500, 1000, 250, 2000, 500, 5000, 750].map((value, i) => ({ value, weight: [24, 16, 6, 24, 3, 16, 1, 10][i]! })) },
  ],
  coins: { symbols: ['H1', 'H2', 'H3'], values: { 1: 30, 2: 26, 3: 20, 5: 14, 10: 8, 20: 4, 25: 3, 50: 1.5, 100: 0.6, 250: 0.15, 500: 0.05, 1000: 0.015, 5000: 0.002 } },
  maxWheel: { chance: 0.00001, segments: [5000, 0, 0, 0, 0, 5000, 0, 0, 0, 0] },
  maxWin: 5000,
  bonusBuyCost: 30,
  // four ways in, as the genre does: each is its own mode with its own books
  buys: [
    { id: 'bonusBuy', name: 'Bolt Respin', desc: 'Start a bolt respin with 3 bolts locked.', cost: 30, kind: 'bolts', bolts: 3 },
    { id: 'buyCharged', name: 'Charged Respin', desc: 'Start with 6 bolts: the Lightning wheel or better.', cost: 90, kind: 'bolts', bolts: 6 },
    { id: 'buyCoins', name: 'Gold Rush', desc: 'Every animal turns to gold: 9 coins worth up to 5,000× each.', cost: 68, kind: 'coins' },
    { id: 'buySurge', name: 'Storm Surge', desc: 'One spin of the surge wheel: 5,000× or nothing.', cost: 1000, kind: 'surge' },
  ],
};

export const targets = {
  base: { rtp: 0.96 },
  bonusBuy: { rtp: 0.962 },
  buyCharged: { rtp: 0.962 },
  buyCoins: { rtp: 0.962 },
  buySurge: { rtp: 0.962 },
};
