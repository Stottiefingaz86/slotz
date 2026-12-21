/**
 * OpticOdds (sports data): fixtures, odds, results and grading for Raw Sports. The key is the host's
 * OPTICODDS_API_KEY (Render → Environment), never in the repo. Until it's set, Sports stays a coming-soon page.
 * Docs: https://developer.opticodds.com (v3: X-Api-Key header; SSE streams for live odds and results).
 */
export const OPTIC_BASE = 'https://api.opticodds.com/api/v3';

export interface OpticFixture {
  id: string;
  start: string;
  home: string;
  away: string;
  league: string;
  status: string;
  live: boolean;
  hasOdds: boolean;
}

type Raw = Record<string, unknown>;
const names = (x: unknown) => (Array.isArray(x) ? x.map((c) => String((c as Raw)?.name ?? '')).filter(Boolean).join(' / ') : '');
const leagueName = (x: unknown) => (x && typeof x === 'object' ? String((x as Raw).name ?? (x as Raw).id ?? '') : String(x ?? ''));

export class OpticOdds {
  constructor(
    private readonly key: string | undefined,
    private readonly fetcher: typeof fetch = fetch,
    private readonly base = OPTIC_BASE,
  ) {}
  get configured() {
    return !!this.key;
  }
  private async get(path: string, params: Record<string, string | undefined> = {}): Promise<Raw[]> {
    if (!this.key) throw new Error('OpticOdds isn’t connected: add OPTICODDS_API_KEY on the server');
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 10_000);
    try {
      const res = await this.fetcher(`${this.base}${path}${qs.size ? `?${qs}` : ''}`, { headers: { 'X-Api-Key': this.key, accept: 'application/json' }, signal: ctl.signal });
      if (res.status === 401 || res.status === 403) throw new Error('OpticOdds refused the key (check OPTICODDS_API_KEY and what your plan includes)');
      if (res.status === 429) throw new Error('OpticOdds rate limit reached: try again in a few seconds');
      if (!res.ok) throw new Error(`OpticOdds answered ${res.status}`);
      const body = (await res.json()) as { data?: Raw[] };
      return Array.isArray(body.data) ? body.data : [];
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new Error('OpticOdds didn’t answer in 10 seconds');
      throw e;
    } finally {
      clearTimeout(t);
    }
  }
  /** any endpoint, with repeated params (fixture_id, sportsbook, market…); an object answer comes back as one row */
  async raw(path: string, params: [string, string][]): Promise<Raw[]> {
    if (!this.key) throw new Error('OpticOdds isn’t connected: add OPTICODDS_API_KEY on the server');
    const qs = new URLSearchParams(params);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12_000);
    try {
      const res = await this.fetcher(`${this.base}${path}${params.length ? `?${qs}` : ''}`, { headers: { 'X-Api-Key': this.key, accept: 'application/json' }, signal: ctl.signal });
      if (res.status === 401 || res.status === 403) throw new Error('OpticOdds refused the key (check OPTICODDS_API_KEY and what your plan includes)');
      if (res.status === 429) throw new Error('OpticOdds rate limit reached: try again in a few seconds');
      if (!res.ok) throw new Error(`OpticOdds answered ${res.status} for ${path}`);
      const body = (await res.json()) as { data?: unknown };
      return Array.isArray(body.data) ? (body.data as Raw[]) : body.data && typeof body.data === 'object' ? [body.data as Raw] : [];
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new Error('OpticOdds didn’t answer in 12 seconds');
      throw e;
    } finally {
      clearTimeout(t);
    }
  }
  /** a POST endpoint (the parlay pricer): the JSON body in, the answer's data out */
  async post(path: string, body: unknown): Promise<unknown> {
    if (!this.key) throw new Error('OpticOdds isn’t connected: add OPTICODDS_API_KEY on the server');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8_000);
    try {
      const res = await this.fetcher(`${this.base}${path}`, { method: 'POST', headers: { 'X-Api-Key': this.key, accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      if (!res.ok) throw new Error(`OpticOdds answered ${res.status} for ${path}`);
      const out = (await res.json()) as { data?: unknown };
      return out.data ?? out;
    } finally {
      clearTimeout(t);
    }
  }
  /**
   * A server-sent-events stream (live odds, results): each event's name, data and id go to `on` as they arrive.
   * Resolves when the connection ends (the caller reconnects); `signal` closes it.
   */
  async stream(path: string, params: [string, string][], on: (event: string, data: string, id: string) => void, signal?: AbortSignal): Promise<void> {
    if (!this.key) throw new Error('OpticOdds isn’t connected: add OPTICODDS_API_KEY on the server');
    const qs = new URLSearchParams(params);
    const res = await this.fetcher(`${this.base}${path}${params.length ? `?${qs}` : ''}`, { headers: { 'X-Api-Key': this.key, accept: 'text/event-stream' }, signal });
    if (!res.ok || !res.body) throw new Error(`OpticOdds stream answered ${res.status} for ${path}`);
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const dec = new TextDecoder();
    let buf = '';
    let ev = 'message', data: string[] = [], id = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).replace(/\r$/, '');
        buf = buf.slice(nl + 1);
        if (!line) {
          if (data.length) on(ev, data.join('\n'), id);
          ev = 'message';
          data = [];
          continue;
        }
        if (line.startsWith(':')) continue;
        const i = line.indexOf(':');
        const k = i < 0 ? line : line.slice(0, i), v = i < 0 ? '' : line.slice(i + 1).replace(/^ /, '');
        if (k === 'event') ev = v;
        else if (k === 'data') data.push(v);
        else if (k === 'id') id = v;
      }
    }
  }
  /** the leagues OpticOdds covers for a sport (e.g. football → NFL, NCAAF) */
  async leagues(sport: string) {
    return (await this.get('/leagues', { sport })).map((l) => ({ id: String(l.id ?? ''), name: String(l.name ?? l.id ?? '') }));
  }
  /** fixtures that have (or had) odds and aren't finished: the starting point for markets */
  async activeFixtures(sport: string, league?: string): Promise<OpticFixture[]> {
    return (await this.get('/fixtures/active', { sport, league })).map((f) => ({
      id: String(f.id ?? ''),
      start: String(f.start_date ?? ''),
      home: names(f.home_competitors) || String(f.home_team_display ?? ''),
      away: names(f.away_competitors) || String(f.away_team_display ?? ''),
      league: leagueName(f.league),
      status: String(f.status ?? ''),
      live: !!f.is_live,
      hasOdds: f.has_odds !== false,
    }));
  }
}
