import type { GameSpec } from '../../packages/math/src/index.js';

/**
 * Prototype game for building the engine. Neutral placeholder symbols
 * (H1–H4 high, L1–L5 low, S scatter); the theme comes later via the chat gates.
 * Mechanic: 6×5 scatter pays, 8+ anywhere, tumbles; free spins with
 * multiplier symbols that sum and apply to each spin's tumble win.
 */
export const spec: GameSpec = {
  mechanic: 'scatterPaysTumble',
  id: 'proto',
  name: 'Prototype',
  grid: { cols: 6, rows: 5 },
  minCount: 8,
  symbols: [
    { id: 'H1', role: 'high', pays: { 8: 14, 10: 35, 12: 70 } },
    { id: 'H2', role: 'high', pays: { 8: 3.5, 10: 14, 12: 35 } },
    { id: 'H3', role: 'high', pays: { 8: 2.8, 10: 7, 12: 21 } },
    { id: 'H4', role: 'high', pays: { 8: 2.1, 10: 2.8, 12: 16.8 } },
    { id: 'L1', role: 'low', pays: { 8: 1.4, 10: 2.1, 12: 14 } },
    { id: 'L2', role: 'low', pays: { 8: 1.1, 10: 1.7, 12: 11.2 } },
    { id: 'L3', role: 'low', pays: { 8: 0.7, 10: 1.4, 12: 7 } },
    { id: 'L4', role: 'low', pays: { 8: 0.55, 10: 1.25, 12: 5.6 } },
    { id: 'L5', role: 'low', pays: { 8: 0.35, 10: 1.05, 12: 2.8 } },
    { id: 'S', role: 'scatter' },
  ],
  weights: {
    base: { L5: 60, L4: 54, L3: 48, L2: 42, L1: 36, H4: 26, H3: 20, H2: 15, H1: 10, S: 5.0 },
    freeSpins: { L5: 75, L4: 65, L3: 55, L2: 45, L1: 38, H4: 26, H3: 20, H2: 15, H1: 10, S: 4.0 },
  },
  scatter: {
    symbolId: 'S',
    triggerCount: 4,
    awardSpins: 10,
    retriggerCount: 3,
    retriggerSpins: 5,
    pays: { 4: 3, 5: 5, 6: 100 },
  },
  multipliers: {
    cellChance: 0.07,
    values: { 2: 300, 3: 200, 4: 150, 5: 120, 6: 100, 8: 80, 10: 60, 12: 40, 15: 30, 20: 20, 25: 15, 50: 6, 100: 3, 250: 1, 500: 0.3 },
  },
  maxWin: 10000,
  bonusBuyCost: 100,
};

export const targets = {
  base: { rtp: 0.96 },
  bonusBuy: { rtp: 0.962 },
};
