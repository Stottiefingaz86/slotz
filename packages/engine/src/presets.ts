/**
 * Motion and presentation presets. Data, not code: each game can override any
 * value from its game.json, and operators/markets can force e.g. no turbo.
 */

export interface SpeedPreset {
  id: 'normal' | 'turbo' | 'superTurbo';
  /** seconds for a column of symbols to fall into place */
  dropDuration: number;
  /** delay between columns starting their drop */
  columnStagger: number;
  /** delay between rows within a column (top lands last) */
  rowStagger: number;
  /** strength of the landing squash (0 = none) */
  squash: number;
  /** pause on a win before symbols explode */
  winHold: number;
  /** seconds for the remove (pop) animation */
  removeDuration: number;
  /** seconds for survivors to fall after a tumble */
  tumbleDropDuration: number;
  /** extra slowdown on columns when a feature is close (2+ scatters) */
  anticipation: number;
  /** global multiplier for count-ups and celebrations */
  celebrationScale: number;
  /** gravity multiplier for falling symbols (higher = snappier) */
  gravity: number;
}

export const SPEEDS: Record<SpeedPreset['id'], SpeedPreset> = {
  normal: {
    id: 'normal',
    dropDuration: 0.42,
    columnStagger: 0.07,
    rowStagger: 0,
    squash: 0.18,
    winHold: 0.55,
    removeDuration: 0.32,
    tumbleDropDuration: 0.34,
    anticipation: 1.15,
    celebrationScale: 1,
    gravity: 1,
  },
  turbo: {
    id: 'turbo',
    dropDuration: 0.26,
    columnStagger: 0.03,
    rowStagger: 0,
    squash: 0.12,
    winHold: 0.28,
    removeDuration: 0.22,
    tumbleDropDuration: 0.22,
    anticipation: 0.5,
    celebrationScale: 0.6,
    gravity: 1.9,
  },
  superTurbo: {
    id: 'superTurbo',
    dropDuration: 0.14,
    columnStagger: 0,
    rowStagger: 0,
    squash: 0.06,
    winHold: 0.12,
    removeDuration: 0.12,
    tumbleDropDuration: 0.14,
    anticipation: 0,
    celebrationScale: 0.3,
    gravity: 3.4,
  },
};

export interface WinTier {
  id: 'none' | 'small' | 'nice' | 'big' | 'mega' | 'epic' | 'legendary';
  /** minimum win as a multiple of total bet */
  minX: number;
  /** headline shown on screen ('' = no overlay) */
  label: string;
  /** count-up duration in seconds (before speed scaling) */
  countup: number;
  /** celebration intensity 0–1 (particles, shake, flash) */
  intensity: number;
}

export const WIN_TIERS: WinTier[] = [
  { id: 'none', minX: 0, label: '', countup: 0, intensity: 0 },
  { id: 'small', minX: 0.01, label: '', countup: 0.45, intensity: 0.1 },
  { id: 'nice', minX: 5, label: '', countup: 1.1, intensity: 0.3 },
  { id: 'big', minX: 15, label: 'BIG WIN', countup: 2.6, intensity: 0.55 },
  { id: 'mega', minX: 50, label: 'MEGA WIN', countup: 4, intensity: 0.75 },
  { id: 'epic', minX: 150, label: 'EPIC WIN', countup: 5.5, intensity: 0.9 },
  { id: 'legendary', minX: 500, label: 'LEGENDARY WIN', countup: 7.5, intensity: 1 },
];

export function tierFor(amountX: number): WinTier {
  let t = WIN_TIERS[0]!;
  for (const tier of WIN_TIERS) if (amountX >= tier.minX) t = tier;
  return t;
}
