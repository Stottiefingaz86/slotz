/**
 * Traffic metrics for Site health: requests, server errors and response times per hour, for the last 7 days.
 * Kept in memory (they start again when the server restarts); no addresses, paths with ids, or bodies.
 */
const HOUR = 3_600_000;
type Bucket = { hour: number; n: number; errors: number; ms: number[] };
const buckets = new Map<number, Bucket>();
export const STARTED_AT = Date.now();

export function track(status: number, ms: number) {
  const hour = Math.floor(Date.now() / HOUR) * HOUR;
  let b = buckets.get(hour);
  if (!b) {
    buckets.set(hour, (b = { hour, n: 0, errors: 0, ms: [] }));
    for (const k of buckets.keys()) if (k < hour - 7 * 24 * HOUR) buckets.delete(k);
  }
  b.n++;
  if (status >= 500) b.errors++;
  // a fair sample of response times for the percentiles (up to 2,000 a bucket)
  if (b.ms.length < 2000) b.ms.push(ms);
  else {
    const j = Math.floor(Math.random() * b.n);
    if (j < 2000) b.ms[j] = ms;
  }
}

const pctl = (xs: number[], p: number) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))]!);
};

export function serverStats(hours: number) {
  const now = Math.floor(Date.now() / HOUR) * HOUR;
  const rows = [];
  for (let h = now - (hours - 1) * HOUR; h <= now; h += HOUR) {
    const b = buckets.get(h);
    rows.push({ hour: h, requests: b?.n ?? 0, errors: b?.errors ?? 0, p50: b ? pctl(b.ms, 0.5) : null, p95: b ? pctl(b.ms, 0.95) : null });
  }
  return { startedAt: STARTED_AT, uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000), memoryMb: Math.round(process.memoryUsage().rss / 1048576), rows };
}
