import type { LookupRow } from './types.js';

export interface GameStats {
  books: number;
  rtp: number;
  hitRate: number;
  /** standard deviation of payout per round, in x bet (volatility measure) */
  stdDev: number;
  maxPayout: number;
  /** odds of hitting the max-win cap, as "1 in N" (Infinity if never) */
  maxWinOdds: number;
  /** odds of triggering free spins, as "1 in N" */
  featureOdds: Record<string, number>;
  /** share of rounds per payout bucket */
  distribution: { bucket: string; share: number; rtpShare: number }[];
  volatilityLabel: string;
}

const BUCKETS: [string, number, number][] = [
  ['0x', 0, 0],
  ['<1x', 1e-9, 1],
  ['1–2x', 1, 2],
  ['2–5x', 2, 5],
  ['5–10x', 5, 10],
  ['10–50x', 10, 50],
  ['50–100x', 50, 100],
  ['100–500x', 100, 500],
  ['500–1000x', 500, 1000],
  ['1000–5000x', 1000, 5000],
  ['5000x+', 5000, Infinity],
];

export function computeStats(rows: LookupRow[], opts: { cost?: number; maxWin: number }): GameStats {
  const cost = opts.cost ?? 1;
  let total = 0;
  let sumP = 0;
  let sumP2 = 0;
  let hit = 0;
  let maxP = 0;
  let maxWinW = 0;
  const feat = new Map<string, number>();
  const bucketW = BUCKETS.map(() => 0);
  const bucketWP = BUCKETS.map(() => 0);
  for (const r of rows) {
    const w = r.weight;
    total += w;
    sumP += w * r.payout;
    sumP2 += w * r.payout * r.payout;
    if (r.payout > 0) hit += w;
    if (r.payout > maxP) maxP = r.payout;
    if (r.payout >= opts.maxWin) maxWinW += w;
    for (const t of r.tags) feat.set(t, (feat.get(t) ?? 0) + w);
    const b = BUCKETS.findIndex(([, lo, hi]) => (lo === 0 && hi === 0 ? r.payout === 0 : r.payout >= lo && r.payout < hi));
    if (b >= 0) {
      bucketW[b]! += w;
      bucketWP[b]! += w * r.payout;
    }
  }
  const mean = sumP / total;
  const stdDev = Math.sqrt(Math.max(0, sumP2 / total - mean * mean));
  const sd = stdDev / cost;
  return {
    books: rows.length,
    rtp: mean / cost,
    hitRate: hit / total,
    stdDev: sd,
    maxPayout: maxP,
    maxWinOdds: maxWinW ? total / maxWinW : Infinity,
    featureOdds: Object.fromEntries([...feat].map(([k, w]) => [k, total / w])),
    distribution: BUCKETS.map(([name], i) => ({
      bucket: name,
      share: bucketW[i]! / total,
      rtpShare: sumP ? bucketWP[i]! / sumP : 0,
    })),
    volatilityLabel: sd < 4 ? 'low' : sd < 8 ? 'medium' : sd < 15 ? 'high' : 'very high',
  };
}

export function formatStats(name: string, s: GameStats): string {
  const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
  const odds = (x: number) => (Number.isFinite(x) ? `1 in ${Math.round(x).toLocaleString('en')}` : 'not hit in sample');
  const lines = [
    `## ${name}`,
    `- Books: ${s.books.toLocaleString('en')}`,
    `- RTP: ${pct(s.rtp)}`,
    `- Hit rate: ${pct(s.hitRate)} (1 in ${(1 / s.hitRate).toFixed(2)})`,
    `- Volatility: ${s.volatilityLabel} (std dev ${s.stdDev.toFixed(2)}x)`,
    `- Max payout in sample: ${s.maxPayout.toLocaleString('en')}x`,
    `- Max-win cap odds: ${odds(s.maxWinOdds)}`,
    ...Object.entries(s.featureOdds).map(([k, v]) => `- ${k}: ${odds(v)}`),
    '',
    '| Payout | Share of rounds | Share of RTP |',
    '|---|---|---|',
    ...s.distribution.filter((d) => d.share > 0).map((d) => `| ${d.bucket} | ${pct(d.share)} | ${pct(d.rtpShare)} |`),
  ];
  return lines.join('\n');
}
