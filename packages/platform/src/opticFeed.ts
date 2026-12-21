/**
 * The live sports feed from OpticOdds, in the same shapes as the simulated one (sportsSim.ts), so the board, the game
 * pages, the betslip and settlement work unchanged.
 *
 * - Games: /fixtures/active per league, refreshed every minute; scores and the clock from /fixtures/results.
 * - Prices: the main lines (moneyline, spread, total) and their alternates come from the reference book (Pinnacle,
 *   the sharpest), with its margin taken out and ours put in. Markets that book doesn't offer (player props, first
 *   basket…) come from the second book (DraftKings) as they are.
 * - Settlement: OpticOdds' grader (/grader/odds) says whether each pick won, lost or was refunded.
 *
 * Everything here reads from a cache the server fills on a timer (sync), so the board never waits on OpticOdds.
 * Team logos come with the feed; league logos don't (OpticOdds has none).
 */
import type { FeedBoost, FeedDetail, FeedFixture, FeedFuture, FeedHistory, FeedMarket, FeedOutcome, FeedTeam, FixtureStatus } from './sportsSim.js';
import { LEAGUES as SIM_LEAGUES, type SportId } from './sportsTeams.js';
import { decOf } from './sportsPricing.js';

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type OpticGet = (path: string, params: [string, string][]) => Promise<Raw[]>;

/** the leagues we carry, by OpticOdds' league id (soccer ids are looked up by name at start, see resolve) */
export interface OpticLeague { optic: string; id: string; sport: SportId; name: string; short: string; country: string; find?: RegExp }
export const OPTIC_LEAGUES: OpticLeague[] = [
  { optic: 'nfl', id: 'nfl', sport: 'football', name: 'NFL', short: 'NFL', country: 'USA' },
  { optic: 'nba', id: 'nba', sport: 'basketball', name: 'NBA', short: 'NBA', country: 'USA' },
  { optic: 'nhl', id: 'nhl', sport: 'hockey', name: 'NHL', short: 'NHL', country: 'USA' },
  { optic: 'mlb', id: 'mlb', sport: 'baseball', name: 'MLB', short: 'MLB', country: 'USA' },
  { optic: 'ncaaf', id: 'ncaaf', sport: 'football', name: 'College Football', short: 'NCAAF', country: 'USA' },
  { optic: 'ncaab', id: 'ncaab', sport: 'basketball', name: 'College Basketball', short: 'NCAAB', country: 'USA' },
  { optic: 'england_-_premier_league', id: 'epl', sport: 'soccer', name: 'Premier League', short: 'EPL', country: 'England', find: /^england.*premier league$/i },
  { optic: 'spain_-_la_liga', id: 'laliga', sport: 'soccer', name: 'La Liga', short: 'La Liga', country: 'Spain', find: /^spain.*la ?liga$/i },
  { optic: 'italy_-_serie_a', id: 'seriea', sport: 'soccer', name: 'Serie A', short: 'Serie A', country: 'Italy', find: /^italy.*serie a$/i },
  { optic: 'germany_-_bundesliga', id: 'bundesliga', sport: 'soccer', name: 'Bundesliga', short: 'Bundesliga', country: 'Germany', find: /^germany.*bundesliga$/i },
  { optic: 'ufc', id: 'ufc', sport: 'mma', name: 'UFC', short: 'UFC', country: 'International' },
];

/** the price book (sharp, margin swapped for ours) and the depth book (props, as offered) */
export interface OpticFeedOpts { book: string; depth: string; margin: number; /** prices from OpticOdds Copilot (our own configs: sources, margin), taken as they come */ copilot?: boolean }
export const OPTIC_DEFAULTS: OpticFeedOpts = { book: 'Pinnacle', depth: 'DraftKings', margin: 0.045 };
export const OPTIC_COPILOT: OpticFeedOpts = { book: 'Copilot', depth: 'Copilot', margin: 0, copilot: true };

const MAIN_MARKETS = ['moneyline', 'point_spread', 'total_points', 'total_goals', 'total_runs', 'run_line', 'puck_line', 'asian_handicap', 'both_teams_to_score'];
const isSpread = (m: string) => /^(point_spread|run_line|puck_line|asian_handicap)$/.test(m);
const isTotal = (m: string) => /^total_(points|goals|runs)$/.test(m);
const slug = (s: string) => String(s).toLowerCase().replace(/-(?=\d)/g, 'm').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'x';
const american = (dec: number) => {
  const d = Math.max(1.01, dec);
  const a = d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1));
  return a === -100 ? 100 : a;
};
/** a group's fair chances (the book's margin taken out), then our prices: each chance lifted so the group sums to 1 + margin */
function reprice(prices: number[], margin: number) {
  const imp = prices.map((p) => 1 / decOf(p));
  const sum = imp.reduce((a, b) => a + b, 0) || 1;
  const fair = imp.map((x) => x / sum);
  return fair.map((p) => {
    const price = american(1 / Math.min(0.995, p * (1 + margin)));
    return { chance: p, price, dec: decOf(price) };
  });
}
/** a price we take as is (the depth book's props): its chance is just 1 / decimal */
const asIs = (price: number) => ({ chance: Math.min(0.995, 1 / decOf(price)), price, dec: decOf(price) });

const PALETTE = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6', '#e11d48', '#0ea5e9', '#84cc16', '#f97316'];
function colorOf(sport: SportId, name: string, abbr: string) {
  for (const l of SIM_LEAGUES) {
    if (l.sport !== sport) continue;
    const t = l.teams.find((x) => x.name === name || (abbr && x.abbr === abbr && name.endsWith(x.short)));
    if (t) return { color: t.color, short: t.short };
  }
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { color: PALETTE[h % PALETTE.length]!, short: '' };
}
function teamOf(c: Raw | undefined, sport: SportId, fallback: string): FeedTeam {
  const name = String(c?.name ?? fallback ?? 'TBD');
  const abbr = String(c?.abbreviation ?? name.slice(0, 3)).toUpperCase().slice(0, 4);
  const known = colorOf(sport, name, abbr);
  const short = known.short || (sport === 'soccer' || sport === 'mma' ? name : name.split(' ').slice(-1)[0]!);
  return { id: String(c?.id ?? slug(name)), name, short, abbr, color: known.color, ...(c?.logo ? { logo: String(c.logo) } : {}) };
}

/** the clock in our words: Q3 8:42, P2, 62', Top 7, Round 2 */
function clockOf(sport: SportId, ip: Raw | undefined) {
  if (!ip) return 'Live';
  const per = String(ip.period ?? '').trim();
  const clk = String(ip.clock ?? '').trim();
  const n = Number(per);
  if (sport === 'basketball' || sport === 'football') return /half/i.test(per + clk) ? 'Halftime' : `${n > 4 ? 'OT' : n ? `Q${n}` : per}${clk && /\d/.test(clk) ? ` ${clk}` : ''}`.trim() || 'Live';
  if (sport === 'hockey') return `${n > 3 ? 'OT' : n ? `P${n}` : per}${clk && /\d/.test(clk) ? ` ${clk}` : ''}`.trim() || 'Live';
  if (sport === 'baseball') return `${clk && !/\d/.test(clk) ? `${clk} ` : ''}${per || ''}`.trim() || 'Live';
  if (sport === 'soccer') return /half/i.test(per + clk) ? 'HT' : ip.time_min != null ? `${ip.time_min}'` : clk ? `${clk}'` : 'Live';
  if (sport === 'mma') return per ? `Round ${per}` : 'Live';
  return [per, clk].filter(Boolean).join(' ') || 'Live';
}
const PERIODS: Partial<Record<SportId, number>> = { basketball: 4, football: 4, hockey: 3, baseball: 9, soccer: 2, mma: 3 };

export class OpticFeed {
  private leagues = new Map<string, OpticLeague>(); // OpticOdds league id → ours
  private fx = new Map<string, Raw>(); // OpticOdds fixtures by id
  private main = new Map<string, { at: number; rows: Raw[] }>(); // the main lines, per fixture
  private full = new Map<string, { at: number; rows: Raw[] }>(); // every market, for the game page
  private res = new Map<string, { at: number; r: Raw }>(); // results: scores, clock, status
  private hist = new Map<string, FeedHistory[]>();
  private fullAsked = new Set<string>();
  private gradedAt = new Map<string, number>();
  private resolvedAt = 0;
  private fxAt = 0;
  lastError = '';
  lastSync = 0;
  calls = 0;
  constructor(
    private readonly get: OpticGet,
    private readonly now: () => number = Date.now,
    private readonly opts: OpticFeedOpts = OPTIC_DEFAULTS,
  ) {
    for (const l of OPTIC_LEAGUES) this.leagues.set(l.optic, l);
  }

  // ------------------------------------------------------------------ filling the cache (the server's timer)
  private async call(path: string, params: [string, string][]) {
    this.calls++;
    return this.get(path, params);
  }
  /** soccer league ids are long and change between seasons: find ours by name once an hour */
  private async resolve() {
    if (this.now() - this.resolvedAt < 3_600_000) return;
    this.resolvedAt = this.now();
    const soccer = await this.call('/leagues', [['sport', 'soccer']]).catch(() => [] as Raw[]);
    for (const l of OPTIC_LEAGUES) {
      if (!l.find) continue;
      const hit = soccer.find((x) => l.find!.test(String(x.name ?? '')) || l.find!.test(`${x.region ?? ''} ${x.name ?? ''}`) || l.find!.test(String(x.id ?? '').replace(/_/g, ' ')));
      if (hit?.id && hit.id !== l.optic) {
        this.leagues.delete(l.optic);
        this.leagues.set(String(hit.id), { ...l, optic: String(hit.id) });
      }
    }
  }
  private batches<T>(xs: T[], n: number) {
    const out: T[][] = [];
    for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
    return out;
  }
  private async oddsFor(ids: string[], markets?: string[]) {
    const rows: Raw[] = [];
    for (const b of this.batches(ids, 5)) {
      if (this.opts.copilot) {
        // Copilot: our own prices (set up in OpticOdds → Copilot → Configurations); the rows carry no sportsbook, so we name it
        const params: [string, string][] = [...b.map((id) => ['fixture_id', id] as [string, string]), ...(markets ?? []).map((m) => ['market', m] as [string, string])];
        const got = await this.call('/copilot/fixtures/odds', params);
        rows.push(...got.map((fx) => ({ ...fx, odds: (Array.isArray(fx.odds) ? fx.odds : []).map((o: Raw) => ({ ...o, sportsbook: 'Copilot' })) })));
        continue;
      }
      const params: [string, string][] = [...b.map((id) => ['fixture_id', id] as [string, string]), ['sportsbook', this.opts.book], ['sportsbook', this.opts.depth], ...(markets ?? []).map((m) => ['market', m] as [string, string])];
      rows.push(...(await this.call('/fixtures/odds', params)));
    }
    return rows;
  }
  /**
   * One pass: the games every minute; the main lines every minute (live games every pass); results for games in play
   * or just finished every pass; the full markets of a game someone is looking at.
   */
  async sync() {
    try {
      await this.resolve();
      const t = this.now();
      if (t - this.fxAt > 60_000 || !this.fx.size) {
        this.fxAt = t;
        const seen = new Set<string>();
        for (const l of this.leagues.values()) {
          const rows = await this.call('/fixtures/active', [['league', l.optic]]).catch(() => [] as Raw[]);
          for (const r of rows) {
            if (!r?.id) continue;
            seen.add(String(r.id));
            this.fx.set(String(r.id), r);
          }
        }
        // games gone from the active list: kept a day after they started (results and settlement), then dropped
        for (const [id, r] of this.fx) if (!seen.has(id) && Date.parse(r.start_date) < t - 36 * 3_600_000) this.fx.delete(id);
      }
      const all = [...this.fx.values()];
      // prices for the next 7 days: live games every pass, the next two days every minute, further out every 3 minutes
      const soon = all.filter((r) => r.has_odds !== false && Date.parse(r.start_date) < t + 7 * 24 * 3_600_000);
      const live = soon.filter((r) => this.statusOf(r) === 'live');
      const every = (r: Raw) => (this.statusOf(r) === 'live' ? 10_000 : Date.parse(r.start_date) < t + 48 * 3_600_000 ? 60_000 : 180_000);
      const stale = soon.filter((r) => (this.main.get(String(r.id))?.at ?? 0) < t - every(r)).slice(0, 150);
      if (stale.length) {
        const rows = await this.oddsFor(stale.map((r) => String(r.id)), MAIN_MARKETS);
        const by = new Map<string, Raw[]>();
        for (const fx of rows) by.set(String(fx.id), Array.isArray(fx.odds) ? fx.odds : []);
        for (const r of stale) {
          this.main.set(String(r.id), { at: t, rows: by.get(String(r.id)) ?? [] });
          const f = this.toFixture(r);
          if (f) this.note(f);
        }
      }
      const watch = all.filter((r) => this.statusOf(r) === 'live' || (Date.parse(r.start_date) < t && Date.parse(r.start_date) > t - 8 * 3_600_000 && this.statusOf(r) !== 'final'));
      for (const b of this.batches(watch.map((r) => String(r.id)), 5)) {
        const rows = await this.call('/fixtures/results', b.map((id) => ['fixture_id', id] as [string, string])).catch(() => [] as Raw[]);
        for (const r of rows) {
          const id = String(r?.fixture?.id ?? r?.id ?? '');
          if (id) this.res.set(id, { at: t, r });
        }
      }
      for (const id of this.fullAsked) {
        this.fullAsked.delete(id);
        const rows = await this.oddsFor([id]);
        this.full.set(id, { at: t, rows: rows[0]?.odds ?? [] });
      }
      void live;
      this.lastSync = t;
      this.lastError = '';
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
    }
    return { games: this.fx.size, calls: this.calls, error: this.lastError || undefined };
  }
  /** for tests and the first load: put rows in as if they came from OpticOdds */
  load(fixtures: Raw[], odds: Raw[] = [], full = false) {
    const t = this.now();
    for (const r of fixtures) this.fx.set(String(r.id), r);
    for (const fx of odds) (full ? this.full : this.main).set(String(fx.id), { at: t, rows: fx.odds ?? [] });
  }
  loadResults(rows: Raw[]) {
    for (const r of rows) this.res.set(String(r?.fixture?.id ?? r?.id), { at: this.now(), r });
  }

  // ------------------------------------------------------------------ reading: the shapes the board uses
  private statusOf(r: Raw): FixtureStatus | 'void' {
    const res = this.res.get(String(r.id))?.r;
    const s = String(res?.fixture?.status ?? r.status ?? '').toLowerCase();
    if (/cancel|postpon|abandon|void/.test(s)) return 'void';
    if (/complete|final|ended|finished|closed/.test(s)) return 'final';
    if (res?.fixture?.is_live || r.is_live || s === 'live' || s === 'in_play' || s === 'in progress') return 'live';
    return 'upcoming';
  }
  private leagueOf(r: Raw) {
    return this.leagues.get(String(r.league?.id ?? '')) ?? null;
  }
  private side(r: Raw, row: Raw): 'h' | 'a' | 'd' | null {
    const h = r.home_competitors?.[0], a = r.away_competitors?.[0];
    if (row.team_id && h?.id === row.team_id) return 'h';
    if (row.team_id && a?.id === row.team_id) return 'a';
    const sel = String(row.selection ?? row.name ?? '');
    if (h && sel.startsWith(String(h.name))) return 'h';
    if (a && sel.startsWith(String(a.name))) return 'a';
    if (/^draw$|^tie$/i.test(sel)) return 'd';
    return null;
  }
  private ref = (row: Raw) => JSON.stringify({ m: row.market, n: row.name, ...(row.player_id ? { p: row.player_id } : {}) });
  /** the main lines in our ids: ml (or 1x2), spread, total, btts; plus their alternates for the game page */
  private mainMarkets(r: Raw, rows: Raw[], sport: SportId, susp: boolean): { board: FeedMarket[]; alts: FeedMarket[]; chance: number[] } {
    const book = rows.filter((x) => x.sportsbook === this.opts.book);
    const src = (mid: string) => {
      const b = book.filter((x) => x.market_id === mid);
      return b.length ? { rows: b, sharp: true } : { rows: rows.filter((x) => x.sportsbook === this.opts.depth && x.market_id === mid), sharp: false };
    };
    const priced = (xs: Raw[], sharp: boolean) => (sharp && !this.opts.copilot ? reprice(xs.map((x) => Number(x.price)), this.opts.margin) : xs.map((x) => asIs(Number(x.price))));
    const board: FeedMarket[] = [];
    const alts: FeedMarket[] = [];
    let chance: number[] = [];
    // moneyline: two-way, or three-way with the draw (soccer)
    const ml = src('moneyline');
    const mlRows = ml.rows.filter((x) => this.side(r, x));
    if (mlRows.length >= 2) {
      const three = mlRows.some((x) => this.side(r, x) === 'd');
      const order: ('h' | 'd' | 'a')[] = three ? ['h', 'd', 'a'] : ['h', 'a'];
      const xs = order.map((s) => mlRows.find((x) => this.side(r, x) === s)).filter(Boolean) as Raw[];
      if (xs.length === order.length) {
        const pr = priced(xs, ml.sharp);
        const id = three ? '1x2' : 'ml';
        chance = pr.map((p) => p.chance);
        const tm = (i: number) => (order[i] === 'h' ? teamOf(r.home_competitors?.[0], sport, r.home_team_display) : teamOf(r.away_competitors?.[0], sport, r.away_team_display)).short;
        board.push({ id, name: three ? 'Match result' : sport === 'mma' ? 'Fight winner' : 'Moneyline', suspended: susp, outcomes: xs.map((x, i) => ({ id: `${id}:${order[i]}`, label: order[i] === 'd' ? 'Draw' : tm(i), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) });
      }
    }
    // spread and total: every line the book has; the main one on the board, the rest in a ladder on the game page
    const pairs = (mid: string, kind: 'spread' | 'total') => {
      const s = src(mid);
      const groups = new Map<string, Raw[]>();
      for (const x of s.rows) groups.set(String(x.grouping_key ?? x.points), [...(groups.get(String(x.grouping_key ?? x.points)) ?? []), x]);
      const out: { main: boolean; m: FeedMarket; even: number }[] = [];
      for (const [k, xs] of groups) {
        const a = kind === 'spread' ? xs.find((x) => this.side(r, x) === 'h') : xs.find((x) => x.selection_line === 'over');
        const b = kind === 'spread' ? xs.find((x) => this.side(r, x) === 'a') : xs.find((x) => x.selection_line === 'under');
        if (!a || !b) continue;
        const pr = priced([a, b], s.sharp);
        const sides = kind === 'spread' ? ['h', 'a'] : ['o', 'u'];
        const id = kind === 'spread' ? `as_${slug(k)}` : `at_${slug(k)}`;
        // the short name on the price buttons ("Betis", "Bulls"); the full one is in the game's title
        const label = (x: Raw, i: number) => (kind === 'spread' ? (i ? teamOf(r.away_competitors?.[0], sport, r.away_team_display) : teamOf(r.home_competitors?.[0], sport, r.home_team_display)).short : i ? 'Under' : 'Over');
        out.push({
          main: !!(a.is_main || b.is_main),
          even: Math.abs(pr[0]!.chance - 0.5),
          m: { id, kind: kind === 'spread' ? 'alt_spread' : 'alt_total', name: kind === 'spread' ? 'Spread' : sport === 'soccer' ? 'Total goals' : sport === 'baseball' ? 'Total runs' : 'Total points', ladder: kind, suspended: susp, outcomes: [a, b].map((x, i) => ({ id: `${id}:${sides[i]}`, label: label(x, i), line: Number(x.points), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) },
        });
      }
      out.sort((x, y) => Number(x.m.outcomes[0]!.line) - Number(y.m.outcomes[0]!.line));
      const main = out.find((x) => x.main) ?? [...out].sort((x, y) => x.even - y.even)[0];
      if (main) board.push({ ...main.m, id: kind, kind: undefined, ladder: undefined, name: kind === 'spread' ? (sport === 'hockey' ? 'Puck line' : sport === 'baseball' ? 'Run line' : 'Spread') : main.m.name, outcomes: main.m.outcomes.map((o, i) => ({ ...o, id: `${kind}:${kind === 'spread' ? ['h', 'a'][i] : ['o', 'u'][i]}` })) });
      alts.push(...out.map((x) => x.m));
    };
    const spreadId = MAIN_MARKETS.find((m) => isSpread(m) && src(m).rows.length);
    if (spreadId) pairs(spreadId, 'spread');
    const totalId = MAIN_MARKETS.find((m) => isTotal(m) && src(m).rows.length);
    if (totalId) pairs(totalId, 'total');
    const btts = src('both_teams_to_score');
    const y = btts.rows.find((x) => /yes/i.test(x.name)), n = btts.rows.find((x) => /no/i.test(x.name));
    if (y && n) {
      const pr = priced([y, n], btts.sharp);
      board.push({ id: 'btts', name: 'Both teams to score', suspended: susp, outcomes: [y, n].map((x, i) => ({ id: `btts:${i ? 'n' : 'y'}`, label: i ? 'No' : 'Yes', ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) });
    }
    return { board, alts, chance };
  }
  private toFixture(r: Raw): FeedFixture | null {
    const l = this.leagueOf(r);
    if (!l) return null;
    const st = this.statusOf(r);
    if (st === 'void') return null;
    const sport = l.sport;
    const home = teamOf(r.home_competitors?.[0], sport, r.home_team_display);
    const away = teamOf(r.away_competitors?.[0], sport, r.away_team_display);
    const res = this.res.get(String(r.id))?.r;
    const sc = res?.scores ?? r.result?.scores;
    const score = sc?.home?.total != null && sc?.away?.total != null ? { home: Number(sc.home.total), away: Number(sc.away.total) } : undefined;
    const ip = res?.in_play ?? r.result?.in_play_data;
    const rows = this.main.get(String(r.id))?.rows ?? [];
    const { board, chance } = this.mainMarkets(r, rows, sport, st === 'final');
    const per = Number(ip?.period) || 0, n = PERIODS[sport] ?? 4;
    const f: FeedFixture = {
      id: String(r.id), sport, league: l.id, leagueName: l.name, start: Date.parse(r.start_date), status: st,
      ...(st === 'live' ? { clock: clockOf(sport, ip), progress: Math.min(0.99, Math.max(0.02, per ? (per - 0.5) / n : 0.05)) } : st === 'final' ? { clock: 'Final' } : {}),
      home, away, ...(score && st !== 'upcoming' ? { score } : {}),
      chance: chance.length ? chance : st === 'final' && score ? (score.home > score.away ? [1, 0] : score.home < score.away ? [0, 1] : [0.5, 0.5]) : [0.5, 0.5],
      markets: st === 'final' ? [] : board,
    };
    const h = this.hist.get(f.id);
    if (h && h.length > 1) {
      const six = this.now() - 6 * 3_600_000;
      const from = h.find((x) => x.t >= (st === 'live' ? f.start : six)) ?? h[0]!;
      f.move = (f.chance[0] ?? 0) - (from.p[0] ?? 0);
      f.spark = h.slice(-12).map((x) => x.p[0] ?? 0);
    }
    return f;
  }
  /** keep each game's chance over time, for the chart and Top movers (OpticOdds' history isn't needed for this) */
  private note(f: FeedFixture) {
    if (f.status === 'final' || !f.markets.length) return;
    const h = this.hist.get(f.id) ?? [];
    const last = h[h.length - 1];
    if (!last || this.now() - last.t > 60_000 || Math.abs((last.p[0] ?? 0) - (f.chance[0] ?? 0)) > 0.002) h.push({ t: this.now(), p: f.chance });
    if (h.length > 1500) h.splice(0, h.length - 1500);
    this.hist.set(f.id, h);
  }

  fixtures(o: { hours?: number } = {}): FeedFixture[] {
    const t = this.now(), until = t + (o.hours ?? 24 * 7) * 3_600_000;
    const out: FeedFixture[] = [];
    for (const r of this.fx.values()) {
      const start = Date.parse(r.start_date);
      if (start > until || start < t - 12 * 3_600_000) continue;
      const f = this.toFixture(r);
      if (f && (f.markets.length || f.status !== 'upcoming')) out.push(f);
    }
    return out.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  }
  fixture(id: string): FeedFixture | null {
    const r = this.fx.get(id);
    return r ? this.toFixture(r) : null;
  }
  history(id: string): FeedHistory[] {
    const f = this.fixture(id);
    const h = [...(this.hist.get(id) ?? [])];
    if (f) h.push({ t: this.now(), p: f.chance });
    if (h.length === 1) h.unshift({ t: this.now() - 6 * 3_600_000, p: h[0]!.p });
    return h;
  }
  /** a game's page: the main lines, then every other market OpticOdds has for it, grouped the way the page shows them */
  detail(id: string): FeedDetail | null {
    const r = this.fx.get(id);
    const f = r && this.toFixture(r);
    if (!r || !f) return null;
    const full = this.full.get(id);
    if (!full || this.now() - full.at > (f.status === 'live' ? 15_000 : 60_000)) this.fullAsked.add(id);
    const rows = full?.rows ?? this.main.get(id)?.rows ?? [];
    const { alts } = this.mainMarkets(r, rows, f.sport, f.status === 'final');
    const groups: FeedDetail['groups'] = [{ id: 'popular', name: 'Popular', markets: f.markets }];
    if (alts.length > 2) groups.push({ id: 'lines', name: 'Lines', markets: alts });
    const done = new Set(MAIN_MARKETS);
    // the rest: one market per OpticOdds market (and per player for props), from the sharp book when it has it
    const by = new Map<string, Raw[]>();
    for (const x of rows) {
      if (done.has(x.market_id)) continue;
      by.set(String(x.market_id), [...(by.get(String(x.market_id)) ?? []), x]);
    }
    const bucket = (mid: string) => (/^player_|_player$|^first_|^most_/.test(mid) ? 'props' : /quarter|half|period|inning|_1st_|^1st_|^2nd_|^3rd_|^4th_|minutes/.test(mid) ? 'parts' : /team_total/.test(mid) ? 'team' : 'more');
    const NAMES: Record<string, string> = { props: 'Player props', parts: f.sport === 'hockey' ? 'Periods' : f.sport === 'baseball' ? 'Innings' : f.sport === 'soccer' ? 'Halves' : 'Quarters', team: 'Team totals', more: 'More' };
    const out: Record<string, FeedMarket[]> = { props: [], parts: [], team: [], more: [] };
    for (const [mid, xs0] of by) {
      const sharp = xs0.some((x) => x.sportsbook === this.opts.book);
      const xs = xs0.filter((x) => x.sportsbook === (sharp ? this.opts.book : this.opts.depth));
      if (!xs.length) continue;
      const label = String(xs[0]!.market ?? mid);
      // over/under pairs (props, team totals, part totals): one row per line, Over and Under side by side
      const ou = xs.every((x) => x.selection_line === 'over' || x.selection_line === 'under');
      const mk = (key: string, name: string, list: Raw[], shape: FeedMarket['shape'], kind: string): FeedMarket | null => {
        if (!list.length) return null;
        const pr = sharp && !this.opts.copilot && list.length >= 2 && list.length <= 3 ? reprice(list.map((x) => Number(x.price)), this.opts.margin) : list.map((x) => asIs(Number(x.price)));
        const id = `o_${slug(key)}`;
        return { id, kind, name, shape, suspended: f.status === 'final', outcomes: list.map((x, i) => ({ id: `${id}:${slug(x.selection_line ? `${x.selection_line}` : x.normalized_selection ?? x.name)}${list.filter((y) => slug(y.selection_line ?? y.normalized_selection ?? y.name) === slug(x.selection_line ?? x.normalized_selection ?? x.name)).length > 1 ? `_${i}` : ''}`, label: ou ? (x.selection_line === 'over' ? 'Over' : 'Under') : String(x.selection || x.name), ...(x.points != null ? { line: Number(x.points) } : {}), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) };
      };
      if (ou) {
        const pairs = new Map<string, Raw[]>();
        for (const x of xs) pairs.set(String(x.grouping_key ?? `${x.selection}:${x.points}`), [...(pairs.get(String(x.grouping_key ?? `${x.selection}:${x.points}`)) ?? []), x]);
        // pairs (Over and Under at one line) join the player's line ladder; lone Overs ("17.5 or more") gather into one
        // milestones market per player: 10+, 15+, 20+
        const lone = new Map<string, Raw[]>();
        for (const [k, p] of pairs) {
          const o = p.find((x) => x.selection_line === 'over'), u = p.find((x) => x.selection_line === 'under');
          const who = String(p[0]!.selection || '').trim();
          if (o && u) {
            const m = mk(`${mid}_${k}`, who ? `${who} ${label.replace(/^Player /, '').toLowerCase()}` : label, [o, u], 'ou', 'prop');
            if (m) out[bucket(mid)]!.push({ ...m, ladder: `${mid}:${who}`, unit: label.replace(/^Player /, '').toLowerCase() });
          } else if (o) lone.set(who, [...(lone.get(who) ?? []), o]);
        }
        for (const [who, xs1] of lone) {
          const list = [...xs1].sort((a, b) => Number(a.points) - Number(b.points));
          const pr = list.map((x) => asIs(Number(x.price)));
          const id = `o_${slug(`${mid}_${who}_plus`)}`;
          const what = label.replace(/^Player /, '').toLowerCase();
          out[bucket(mid)]!.push({ id, kind: 'prop', name: who ? `${who} ${what}` : label, shape: 'list', suspended: f.status === 'final', outcomes: list.map((x, i) => ({ id: `${id}:${slug(String(x.points))}`, label: `${Math.ceil(Number(x.points))}+ ${what}`, line: Number(x.points), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) });
        }
      } else {
        const m = mk(mid, label, xs, xs.length > 3 ? 'list' : 'sides', 'prop');
        if (m) out[bucket(mid)]!.push(m);
      }
    }
    for (const k of ['parts', 'team', 'props', 'more'] as const) if (out[k]!.length) groups.push({ id: k, name: NAMES[k]!, markets: out[k]! });
    return { groups, form: { home: [], away: [] }, h2h: [], stats: [], timeline: [], ...(full || f.status === 'final' ? {} : { loading: true }) };
  }
  futures(): FeedFuture[] {
    return [];
  }
  boosts(): FeedBoost[] {
    return [];
  }
  /** the leagues on the board, with OpticOdds' ids for the back office */
  leagueList() {
    return [...this.leagues.values()];
  }

  // ------------------------------------------------------------------ settlement
  /** OpticOdds' grader: won, lost, push (Refunded), or null while it's pending */
  async grade(fid: string, ref: string): Promise<'won' | 'lost' | 'push' | null> {
    let q: { m?: string; n?: string; p?: string };
    try {
      q = JSON.parse(ref);
    } catch {
      return null;
    }
    if (!q.m || !q.n) return null;
    const r = this.fx.get(fid);
    if (r && this.statusOf(r) === 'void') return 'push';
    // a pick still pending is asked again at most once a minute
    const k = `${fid}|${ref}`;
    if (this.now() - (this.gradedAt.get(k) ?? 0) < 60_000) return null;
    this.gradedAt.set(k, this.now());
    const params: [string, string][] = [['fixture_id', fid], ['market', q.m], ['name', q.n], ...(q.p ? [['player_id', q.p] as [string, string]] : [])];
    const rows = await this.call('/grader/odds', params);
    const d = (Array.isArray(rows) ? rows[0] : rows) as Raw | undefined;
    const res = String(d?.result ?? '').toLowerCase();
    if (res === 'won' || res === 'half won') return 'won';
    if (res === 'lost' || res === 'half lost') return 'lost';
    if (res === 'refunded' || res === 'push' || res === 'void') return 'push';
    return null;
  }
}
