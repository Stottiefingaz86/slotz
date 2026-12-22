/**
 * Traffic metrics for Site health: requests, server errors and response times per hour, for the last 7 days.
 * Kept in memory (they start again when the server restarts); no addresses, paths with ids, or bodies.
 */
const HOUR = 3_600_000;
type Bucket = { hour: number; n: number; errors: number; ms: number[] };
const buckets = new Map<number, Bucket>();
export const STARTED_AT = Date.now();

/** the last server errors: which kind of request (scope and method only, never an id) and the status, for the
 *  failing-requests alert and Site health, so they say what failed */
type ErrHit = { at: number; route: string; status: number };
const recentErrors: ErrHit[] = [];
/** a request's kind, safe to keep: /api/lobby/spin → lobby/spin; any part that looks like an id becomes ":id" */
export function routeOf(path: string) {
  const parts = path.split('/').filter(Boolean);
  const keep = (x: string) => (x.length > 24 || /\d/.test(x) && /[a-z]/i.test(x) && x.length > 8 || /^\d+$/.test(x) ? ':id' : x);
  if (parts[0] === 'api' || parts[0] === 'v1') return parts.slice(1, 3).map(keep).join('/') || parts[0];
  return parts[0] === 'games' ? 'game files' : 'pages';
}
export function track(status: number, ms: number, path = '') {
  const hour = Math.floor(Date.now() / HOUR) * HOUR;
  let b = buckets.get(hour);
  if (!b) {
    buckets.set(hour, (b = { hour, n: 0, errors: 0, ms: [] }));
    for (const k of buckets.keys()) if (k < hour - 7 * 24 * HOUR) buckets.delete(k);
  }
  b.n++;
  if (status >= 500) {
    b.errors++;
    recentErrors.push({ at: Date.now(), route: routeOf(path), status });
    if (recentErrors.length > 500) recentErrors.splice(0, recentErrors.length - 500);
  }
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
  // the errors in the window, grouped by what failed, most first
  const since = now - (hours - 1) * HOUR;
  const by = new Map<string, { route: string; status: number; n: number; last: number }>();
  for (const e of recentErrors) {
    if (e.at < since) continue;
    const k = `${e.route}|${e.status}`;
    const x = by.get(k) ?? { route: e.route, status: e.status, n: 0, last: 0 };
    x.n++;
    x.last = Math.max(x.last, e.at);
    by.set(k, x);
  }
  const errorsBy = [...by.values()].sort((a, b) => b.n - a.n || b.last - a.last);
  return { startedAt: STARTED_AT, uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000), memoryMb: Math.round(process.memoryUsage().rss / 1048576), rows, errorsBy };
}
