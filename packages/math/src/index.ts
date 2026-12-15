export * from './types.js';
export * from './rng.js';
export * from './simulate.js';
export * from './optimise.js';
export * from './stats.js';
export * from './provablyFair.js';
export * from './io.js';
export { ScatterPaysTumble, bracketPay, isMultiplierCell, multiplierValue } from './mechanics/scatterPaysTumble.js';
export { WaysHoldWin, coinValue, isCoinCell } from './mechanics/waysHoldWin.js';
export { WheelRespin } from './mechanics/wheelRespin.js';
export { ClusterLanterns } from './mechanics/clusterLanterns.js';

import type { GameSpec as _GS } from './types.js';
/** every purchasable mode of a spec: its `buys`, or the classic single bonus buy */
export function buyModes(spec: _GS): { id: string; name: string; desc: string; cost: number; kind?: string }[] {
  const buys = (spec as { buys?: { id: string; name: string; desc: string; cost: number; kind: string }[] }).buys;
  if (buys?.length) return buys;
  return spec.bonusBuyCost ? [{ id: 'bonusBuy', name: 'Bonus buy', desc: '', cost: spec.bonusBuyCost }] : [];
}
