import type { GameSpec } from '../../packages/math/src/index.js';

/**
 * Thunder Herd — storm-lit prairie buffalo game.
 * 5×4, 1,024 ways. Thunder Buffalo wild lands on reels 2–4 and expands.
 * 6+ coins trigger Hold & Win: 3 respins (reset on every landing), cash coins,
 * Mini/Minor/Major coins, Stampede collector coin, full board = Grand.
 */
const lows = { L1: 46, L2: 50, L3: 54, L4: 58, L5: 62 };
const highs = { H1: 13, H2: 17, H3: 21, H4: 25 };
const COIN = 31;

export const spec: GameSpec = {
  mechanic: 'waysHoldWin',
  id: 'thunder-herd',
  name: 'Thunder Herd',
  grid: { cols: 5, rows: 4 },
  symbols: [
    { id: 'H1', role: 'high', pays: { 3: 0.74, 4: 2.12, 5: 7.42 } }, // Thunder Buffalo
    { id: 'H2', role: 'high', pays: { 3: 0.58, 4: 1.48, 5: 4.45 } }, // Storm Eagle
    { id: 'H3', role: 'high', pays: { 3: 0.45, 4: 1.17, 5: 2.97 } }, // Prairie Wolf
    { id: 'H4', role: 'high', pays: { 3: 0.37, 4: 0.89, 5: 2.23 } }, // Elk
    { id: 'L1', role: 'low', pays: { 3: 0.21, 4: 0.45, 5: 1.17 } },
    { id: 'L2', role: 'low', pays: { 3: 0.18, 4: 0.37, 5: 0.89 } },
    { id: 'L3', role: 'low', pays: { 3: 0.15, 4: 0.3, 5: 0.74 } },
    { id: 'L4', role: 'low', pays: { 3: 0.12, 4: 0.22, 5: 0.59 } },
    { id: 'L5', role: 'low', pays: { 3: 0.08, 4: 0.18, 5: 0.45 } },
    { id: 'W', role: 'wild' },
    { id: 'C', role: 'coin' },
  ],
  reels: [
    { ...highs, ...lows, C: COIN },
    { ...highs, ...lows, W: 3, C: COIN },
    { ...highs, ...lows, W: 3, C: COIN },
    { ...highs, ...lows, W: 3, C: COIN },
    { ...highs, ...lows, C: COIN },
  ],
  wild: { symbolId: 'W', expand: true },
  coin: {
    symbolId: 'C',
    values: { 1: 30, 2: 26, 3: 18, 5: 12, 8: 7, 10: 5, 15: 3, 25: 1.5, mini: 1.2, minor: 0.4, major: 0.06 },
  },
  holdWin: {
    triggerCount: 6,
    respins: 3,
    landChance: 0.08,
    fillDamping: 0.6,
    collectorChance: 0.05,
    values: { 1: 20, 2: 24, 3: 20, 5: 15, 8: 9, 10: 6.5, 15: 4, 25: 2.2, 50: 0.7, 100: 0.2, mini: 1.5, minor: 0.55, major: 0.08 },
    buyStartCoins: 6,
  },
  jackpots: { mini: 20, minor: 50, major: 500, grand: 5000 },
  maxWin: 10000,
  bonusBuyCost: 75,
};

export const targets = {
  base: { rtp: 0.96 },
  bonusBuy: { rtp: 0.962 },
};
