import type { LookupRow } from './types.js';

export interface OptimiseOptions {
  /** target return to player, e.g. 0.96 */
  targetRtp: number;
  /** price of one round in x bet (1 for base, e.g. 100 for bonus buy) */
  cost?: number;
  /** max total integer weight; must stay <= 2^48 for provably fair picks */
  maxTotalWeight?: number;
  tolerance?: number;
  /** start from each row's existing weight instead of uniform (e.g. importance-sampled subsets) */
  fromWeights?: boolean;
}

export interface OptimiseResult {
  lookup: LookupRow[];
  lambda: number;
  rtp: number;
}

/**
 * Re-weights books so the weighted average payout hits the target RTP while
 * keeping the shape of the natural distribution. Uses a power tilt:
 *   w_i = (1 + payout_i)^lambda
 * lambda < 0 shifts weight toward smaller wins, lambda > 0 toward bigger wins.
 * RTP is monotone in lambda, so we solve it by bisection, then convert to
 * integer weights (required for exact, provably fair selection).
 */
export function optimise(rows: LookupRow[], opts: OptimiseOptions): OptimiseResult {
  const cost = opts.cost ?? 1;
  const tol = opts.tolerance ?? 1e-5;
  const maxTotal = opts.maxTotalWeight ?? 2 ** 46;
  const logs = rows.map((r) => Math.log1p(r.payout));
  const baseLog = rows.map((r) => (opts.fromWeights ? Math.log(r.weight) : 0));

  const rtpAt = (lambda: number) => {
    // use log-sum-exp style scaling for stability
    let maxE = -Infinity;
    for (let i = 0; i < logs.length; i++) maxE = Math.max(maxE, lambda * logs[i]! + baseLog[i]!);
    let sw = 0;
    let swp = 0;
    for (let i = 0; i < rows.length; i++) {
      const w = Math.exp(lambda * logs[i]! + baseLog[i]! - maxE);
      sw += w;
      swp += w * rows[i]!.payout;
    }
    return swp / sw / cost;
  };

  let lo = -12;
  let hi = 12;
  const rLo = rtpAt(lo);
  const rHi = rtpAt(hi);
  if (opts.targetRtp < rLo || opts.targetRtp > rHi) {
    throw new Error(
      `Target RTP ${opts.targetRtp} unreachable: range with this sample is ${rLo.toFixed(4)}–${rHi.toFixed(4)}. Adjust symbol weights or pays.`,
    );
  }
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (rtpAt(mid) < opts.targetRtp) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-12) break;
  }
  const lambda = (lo + hi) / 2;

  // integer weights: scale so the total sits just under maxTotal
  const rawMax = logs.reduce((m, l, i) => Math.max(m, lambda * l + baseLog[i]!), -Infinity);
  const raw = logs.map((l, i) => Math.exp(lambda * l + baseLog[i]! - rawMax));
  const rawSum = raw.reduce((a, b) => a + b, 0);
  const scale = maxTotal / rawSum;
  const lookup = rows.map((r, i) => ({ ...r, weight: Math.max(1, Math.floor(raw[i]! * scale)) }));

  const total = lookup.reduce((a, r) => a + r.weight, 0);
  const rtp = lookup.reduce((a, r) => a + r.weight * r.payout, 0) / total / cost;
  if (Math.abs(rtp - opts.targetRtp) > tol) {
    throw new Error(`Integer rounding moved RTP to ${rtp}; target ${opts.targetRtp}`);
  }
  return { lookup, lambda, rtp };
}
