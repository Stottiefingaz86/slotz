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
import type { FeedBoost, FeedDetail, FeedFixture, FeedFuture, FeedHistory, FeedMarket, FeedOutcome, FeedPlayer, FeedTeam, FixtureStatus } from './sportsSim.js';
import { LEAGUES as SIM_LEAGUES, type SportId } from './sportsTeams.js';
import { decOf } from './sportsPricing.js';
import { logoColor } from './logoColor.js';

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type OpticGet = (path: string, params: [string, string][]) => Promise<Raw[]>;
/** the rest of OpticOdds: POST (the parlay pricer) and server-sent-event streams (live odds and results) */
export interface OpticIO {
  post?: (path: string, body: unknown) => Promise<unknown>;
  stream?: (path: string, params: [string, string][], on: (event: string, data: string, id: string) => void, signal?: AbortSignal) => Promise<void>;
  /** a file's bytes (team logos, to read their colour) */
  bytes?: (url: string) => Promise<Uint8Array>;
  /** where each game's price history is kept, so Top movers and the charts survive a restart or deploy */
  keep?: { load: () => Promise<{ id: string; h: FeedHistory[] }[]>; save: (id: string, h: FeedHistory[]) => Promise<void> };
}
type StreamState = { kind: 'odds' | 'results'; sport: SportId; at: number; last?: string; running: boolean; err?: string; failedAt?: number; events: number; ctl?: AbortController };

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
  // more soccer and basketball: OpticOdds' ids are looked up by name (they change between seasons)
  { optic: 'uefa_-_champions_league', id: 'ucl', sport: 'soccer', name: 'Champions League', short: 'UCL', country: 'Europe', find: /^uefa.*champions league$/i },
  { optic: 'uefa_-_europa_league', id: 'uel', sport: 'soccer', name: 'Europa League', short: 'UEL', country: 'Europe', find: /^uefa.*europa league$/i },
  { optic: 'uefa_-_europa_conference_league', id: 'uecl', sport: 'soccer', name: 'Conference League', short: 'UECL', country: 'Europe', find: /^uefa.*conference league$/i },
  { optic: 'france_-_ligue_1', id: 'ligue1', sport: 'soccer', name: 'Ligue 1', short: 'Ligue 1', country: 'France', find: /^france.*ligue 1$/i },
  { optic: 'england_-_championship', id: 'efl', sport: 'soccer', name: 'Championship', short: 'EFL', country: 'England', find: /^england.*championship$/i },
  { optic: 'england_-_fa_cup', id: 'facup', sport: 'soccer', name: 'FA Cup', short: 'FA Cup', country: 'England', find: /^england.*fa cup$/i },
  { optic: 'netherlands_-_eredivisie', id: 'eredivisie', sport: 'soccer', name: 'Eredivisie', short: 'Eredivisie', country: 'Netherlands', find: /^netherlands.*eredivisie$/i },
  { optic: 'portugal_-_primeira_liga', id: 'primeira', sport: 'soccer', name: 'Primeira Liga', short: 'Primeira', country: 'Portugal', find: /^portugal.*(primeira liga|liga portugal)$/i },
  { optic: 'usa_-_major_league_soccer', id: 'mls', sport: 'soccer', name: 'MLS', short: 'MLS', country: 'USA', find: /^usa.*(mls|major league soccer)$/i },
  { optic: 'mexico_-_liga_mx', id: 'ligamx', sport: 'soccer', name: 'Liga MX', short: 'Liga MX', country: 'Mexico', find: /^mexico.*liga mx$/i },
  { optic: 'euroleague', id: 'euroleague', sport: 'basketball', name: 'EuroLeague', short: 'EuroLeague', country: 'Europe', find: /^euroleague$/i },
  { optic: 'wnba', id: 'wnba', sport: 'basketball', name: 'WNBA', short: 'WNBA', country: 'USA' },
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

/** team colours read from their logos, by logo address (null: the logo had no strong colour) */
const LOGO_HEX = new Map<string, string | null>();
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
  // a team we don't know (college mostly: "New Orleans", "Incarnate Word") keeps its whole name, never its last word
  const short = known.short || name;
  // a team we have no colours for takes its colour from its logo (worked out once the logo has been read)
  const fromLogo = !known.short && c?.logo ? LOGO_HEX.get(String(c.logo)) : undefined;
  return { id: String(c?.id ?? slug(name)), name, short, abbr, color: fromLogo ?? known.color, ...(c?.logo ? { logo: String(c.logo) } : {}) };
}

/** the clock in our words: Q3 8:42, P2, 62', Top 7, Round 2 */
/** college basketball is two halves, not four quarters */
const HALVES = new Set(['ncaab', 'ncaaw']);
function clockOf(sport: SportId, ip: Raw | undefined, league = '') {
  if (!ip) return 'Live';
  const per = String(ip.period ?? '').trim();
  const clk = String(ip.clock ?? '').trim();
  const n = Number(per);
  // the clock at nothing: the period is over (between periods, the feed holds 0:00)
  const zero = /^0?0:00(\.0+)?$/.test(clk);
  if (sport === 'basketball' && HALVES.has(league)) {
    if (/half/i.test(per + clk) || (n === 1 && zero)) return 'Halftime';
    const p = n > 2 ? 'OT' : n ? `H${n}` : per;
    return (zero ? `End ${p}` : `${p}${clk && /\d/.test(clk) ? ` ${clk}` : ''}`).trim() || 'Live';
  }
  if (sport === 'basketball' || sport === 'football') {
    if (/half/i.test(per + clk) || (n === 2 && zero)) return 'Halftime';
    const p = n > 4 ? 'OT' : n ? `Q${n}` : per;
    return (zero ? `End ${p}` : `${p}${clk && /\d/.test(clk) ? ` ${clk}` : ''}`).trim() || 'Live';
  }
  if (sport === 'hockey') return `${n > 3 ? 'OT' : n ? `P${n}` : per}${clk && /\d/.test(clk) ? ` ${clk}` : ''}`.trim() || 'Live';
  if (sport === 'baseball') return `${clk && !/\d/.test(clk) ? `${clk} ` : ''}${per || ''}`.trim() || 'Live';
  if (sport === 'soccer') return /half/i.test(per + clk) ? 'HT' : ip.time_min != null ? `${ip.time_min}'` : clk ? `${clk}'` : 'Live';
  if (sport === 'mma') return per ? `Round ${per}` : 'Live';
  return [per, clk].filter(Boolean).join(' ') || 'Live';
}
/** a results row for a game that's over */
const finished = (x: Raw) => {
  const st = String(x?.fixture?.status ?? '').toLowerCase();
  return /complet|final|finish|ended/.test(st) && x?.scores?.home?.total != null && x?.scores?.away?.total != null;
};
/** a player's stat over their last games, from a prop's market name: "Player Points + Rebounds" adds two stats */
const STAT_KEYS: Record<string, string[]> = {
  points: ['points', 'pts'],
  rebounds: ['total_rebounds', 'rebounds', 'reb', 'totalrebounds'],
  assists: ['assists', 'ast'],
  steals: ['steals', 'stl'],
  blocks: ['blocks', 'blocked_shots', 'blk'],
  turnovers: ['turnovers', 'tov'],
  threes: ['three_point_field_goals_made', 'three_pointers_made', 'threes_made', 'three_point_made', 'fg3m', 'three_points_made'],
  'made threes': ['three_point_field_goals_made', 'three_pointers_made', 'threes_made', 'fg3m'],
  'double double': ['double_double', 'double_doubles'],
  'triple double': ['triple_double', 'triple_doubles'],
  goals: ['goals'],
  shots: ['shots', 'shots_on_goal'],
  'shots on goal': ['shots_on_goal', 'shots_on_target'],
  saves: ['saves'],
  strikeouts: ['strikeouts', 'pitching_strikeouts'],
  hits: ['hits'],
  'total bases': ['total_bases'],
  'home runs': ['home_runs'],
};
export function statLine(stats: Record<string, number[]>, market: string): number[] | undefined {
  const parts = market.replace(/^Player /i, '').toLowerCase().split('+').map((x) => x.trim()).filter(Boolean);
  const cols: number[][] = [];
  for (const part of parts) {
    const keys = [...(STAT_KEYS[part] ?? []), part.replace(/[^a-z0-9]+/g, '_')];
    const hit = keys.map((k) => stats[k]).find((v) => Array.isArray(v) && v.length);
    if (!hit) return undefined;
    cols.push(hit);
  }
  if (!cols.length) return undefined;
  const n = Math.min(...cols.map((x) => x.length));
  return Array.from({ length: n }, (_, i) => cols.reduce((a, col) => a + (col[i] ?? 0), 0)).slice(-5);
}
/** how far a final margin strays from the spread (points), to turn a spread into a chance of winning */
const SPREAD_SD: Partial<Record<SportId, number>> = { basketball: 11.5, football: 13.5 };
/** the standard normal's cumulative chance */
function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
/** the team stats worth showing first, per sport; anything else numeric fills up to six */
const LIVE_STATS: Partial<Record<SportId, string[]>> = {
  basketball: ['field_goal_percentage', 'three_point_field_goals_made', 'total_rebounds', 'rebounds', 'assists', 'turnovers', 'steals', 'blocks', 'fouls', 'personal_fouls'],
  football: ['total_yards', 'passing_yards', 'rushing_yards', 'first_downs', 'turnovers', 'penalties', 'sacks'],
  soccer: ['possession', 'shots', 'shots_on_target', 'shots_on_goal', 'corners', 'corner_kicks', 'fouls', 'yellow_cards', 'saves'],
  hockey: ['shots_on_goal', 'shots', 'hits', 'faceoffs_won', 'power_play_goals', 'penalty_minutes', 'blocked_shots'],
  baseball: ['hits', 'errors', 'strikeouts', 'walks', 'home_runs', 'left_on_base'],
};
const human = (k: string) => k.replace(/_/g, ' ').replace(/\bpercentage\b/, '%').replace(/^./, (c) => c.toUpperCase());
/** a results row's team stats: the whole-game entry, or every period added up */
function statsOf(xs: unknown): Record<string, number> {
  const list = Array.isArray(xs) ? (xs as Raw[]) : [];
  const all = list.find((x) => String(x?.period ?? '').toLowerCase() === 'all');
  const out: Record<string, number> = {};
  for (const x of all ? [all] : list)
    for (const [k, v] of Object.entries(x?.stats ?? {})) if (typeof v === 'number' && Number.isFinite(v)) out[k] = (out[k] ?? 0) + v;
  return out;
}
/** what the match tracker shows for a live game, from OpticOdds' results (REST or stream) */
function liveOf(res: Raw | undefined, sport: SportId, fx: Raw): FeedDetail['live'] | undefined {
  if (!res) return undefined;
  const ip = res.in_play ?? {};
  const hs = statsOf(res.stats?.home), as = statsOf(res.stats?.away);
  const keys = Object.keys(hs).filter((k) => k in as && !/^(points|score|goals|runs)$/.test(k));
  const pick = [...(LIVE_STATS[sport] ?? []).filter((k) => keys.includes(k)), ...keys.filter((k) => !(LIVE_STATS[sport] ?? []).includes(k))].slice(0, 6);
  const stats = pick.map((k) => [human(k), Math.round(hs[k]! * 10) / 10, Math.round(as[k]! * 10) / 10] as [string, number, number]);
  const hp = res.scores?.home?.periods ?? {}, ap = res.scores?.away?.periods ?? {};
  const periods = Object.keys(hp)
    .filter((k) => hp[k] != null && ap[k] != null)
    .sort((a, b) => (Number(a.replace(/\D/g, '')) || 0) - (Number(b.replace(/\D/g, '')) || 0))
    .map((k) => {
      const n = Number(k.replace(/\D/g, '')) || 0;
      const lab = sport === 'basketball' || sport === 'football' ? (n > 4 ? `OT${n > 5 ? n - 4 : ''}` : `Q${n}`) : sport === 'hockey' ? (n > 3 ? 'OT' : `P${n}`) : sport === 'soccer' ? (n === 1 ? '1st' : n === 2 ? '2nd' : `P${n}`) : String(n);
      return { label: lab, home: Number(hp[k]), away: Number(ap[k]) };
    });
  // who has the ball, however the feed names it: home/away, the team's id, name, display name or abbreviation
  const pv = ip.possession;
  const poss = String((pv && typeof pv === 'object' ? pv.id ?? pv.name ?? pv.abbreviation : pv) ?? '').toLowerCase().trim();
  const names = (c: Raw | undefined, disp: unknown) => [c?.id, c?.name, c?.abbreviation, disp].filter(Boolean).map((x) => String(x).toLowerCase());
  const hn = ['home', 'h', ...names(fx.home_competitors?.[0], fx.home_team_display)], an = ['away', 'a', ...names(fx.away_competitors?.[0], fx.away_team_display)];
  const possession = !poss ? undefined : hn.includes(poss) ? 'home' : an.includes(poss) ? 'away' : undefined;
  const lastPlay = typeof ip.last_play === 'string' ? ip.last_play.slice(0, 140) : ip.last_play?.description ? String(ip.last_play.description).slice(0, 140) : undefined;
  // the situation the sport has: down and distance, or the count and outs
  const ordn = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
  const down = Number(ip.down), dist = ip.distance_to_go;
  const situation = sport === 'football' && down >= 1 && down <= 4 && dist != null ? `${ordn(down)} & ${String(dist)}`
    : sport === 'baseball' && ip.balls != null && ip.strikes != null ? `${Number(ip.balls)}-${Number(ip.strikes)}${ip.outs != null ? ` · ${Number(ip.outs)} out${Number(ip.outs) === 1 ? '' : 's'}` : ''}`
    : undefined;
  if (!stats.length && !periods.length && !lastPlay && !possession && !situation) return undefined;
  return { ...(possession ? { possession } : {}), ...(situation ? { situation } : {}), ...(lastPlay ? { lastPlay } : {}), periods, stats };
}
/** the futures worth a place on the board */
const HEADLINE_FUTURE = /champion|winner|super bowl|stanley cup|world series|mvp|most valuable|rookie of the year|top (goal)?scorer|golden boot|conference|division|relegat|top 4|playoffs/i;
const PERIODS: Partial<Record<SportId, number>> = { basketball: 4, football: 4, hockey: 3, baseball: 9, soccer: 2, mma: 3 };

/** a game's history kept small for saving: the newest 150 points as they are, the rest sampled evenly down to 150
 *  (the first is always kept, so the chart still starts where it did), chances rounded to 4 places */
export function thinHist(h: FeedHistory[], max = 300): FeedHistory[] {
  let out = h;
  if (h.length > max) {
    const recent = h.slice(-max / 2), old = h.slice(0, h.length - max / 2), n = max / 2;
    const picked: FeedHistory[] = [];
    for (let i = 0; i < n; i++) picked.push(old[Math.floor((i * (old.length - 1)) / Math.max(1, n - 1))]!);
    out = [...new Set(picked), ...recent];
  }
  return out.map((x) => ({ t: x.t, p: x.p.map((v) => Math.round(v * 1e4) / 1e4) }));
}
export class OpticFeed {
  private leagues = new Map<string, OpticLeague>(); // OpticOdds league id → ours
  private fx = new Map<string, Raw>(); // OpticOdds fixtures by id
  private main = new Map<string, { at: number; rows: Raw[] }>(); // the main lines, per fixture
  private full = new Map<string, { at: number; rows: Raw[] }>(); // every market, for the game page
  private res = new Map<string, { at: number; r: Raw }>(); // results: scores, clock, status
  private hist = new Map<string, FeedHistory[]>();
  private histLoad?: Promise<void>;
  private histDirty = new Set<string>();
  private histSavedAt = 0;
  private histSaving = false;
  private fullAsked = new Set<string>();
  private extrasRunning = false;
  private extrasP: Promise<void> = Promise.resolve();
  /** for tests: wait for the futures, injuries and colours pass that sync() started */
  extrasDone() {
    return this.extrasP;
  }
  private streams = new Map<string, StreamState>(); // live odds and results, one connection each per sport
  private extras = new Map<string, { at: number; form: FeedDetail['form']; h2h: FeedDetail['h2h'] }>(); // each game's form and head to head
  private people = new Map<string, { at: number; team?: string; teamName?: string; pos?: string; stats?: Record<string, number[]>; num?: string; numAt?: number; teamRaw?: Raw }>(); // players: team, position, last games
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
    private readonly io: OpticIO = {},
  ) {
    for (const l of OPTIC_LEAGUES) this.leagues.set(l.optic, l);
  }

  // ------------------------------------------------------------------ filling the cache (the server's timer)
  /** each league's last answer from /fixtures/active (Sports → Odds feed) */
  private lgSeen = new Map<string, { at: number; active: number; err?: string }>();
  /** back office: per league, what OpticOdds sent, what made the board (priced), what's live, and any error */
  leagueReport() {
    const fx = this.fixtures();
    const resolved = new Set([...this.leagues.values()].map((l) => l.id));
    return OPTIC_LEAGUES.map((l) => {
      const mine = fx.filter((f) => f.league === l.id);
      const seen = this.lgSeen.get(l.id);
      return { id: l.id, name: l.name, sport: l.sport, country: l.country, optic: [...this.leagues.values()].find((x) => x.id === l.id)?.optic ?? l.optic, found: resolved.has(l.id), active: seen?.active ?? null, onBoard: mine.length, live: mine.filter((f) => f.status === 'live').length, err: seen?.err, at: seen?.at ?? 0 };
    });
  }
  private async call(path: string, params: [string, string][]) {
    this.calls++;
    return this.get(path, params);
  }
  /** soccer league ids are long and change between seasons: find ours by name once an hour */
  private async resolve() {
    if (this.now() - this.resolvedAt < 3_600_000) return;
    this.resolvedAt = this.now();
    const by = new Map<string, Raw[]>();
    for (const sp of new Set(OPTIC_LEAGUES.filter((l) => l.find).map((l) => l.sport))) by.set(sp, await this.call('/leagues', [['sport', sp]]).catch(() => [] as Raw[]));
    for (const l of OPTIC_LEAGUES) {
      if (!l.find) continue;
      const soccer = by.get(l.sport) ?? [];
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
    const one = async (b: string[]): Promise<Raw[]> => {
      if (this.opts.copilot) {
        // Copilot: our own prices (set up in OpticOdds → Copilot → Configurations); the rows carry no sportsbook, so we name it
        const params: [string, string][] = [...b.map((id) => ['fixture_id', id] as [string, string]), ...(markets ?? []).map((m) => ['market', m] as [string, string])];
        const got = await this.call('/copilot/fixtures/odds', params);
        return got.map((fx) => ({ ...fx, odds: (Array.isArray(fx.odds) ? fx.odds : []).map((o: Raw) => ({ ...o, sportsbook: 'Copilot' })) }));
      }
      const params: [string, string][] = [...b.map((id) => ['fixture_id', id] as [string, string]), ['sportsbook', this.opts.book], ['sportsbook', this.opts.depth], ...(markets ?? []).map((m) => ['market', m] as [string, string])];
      return this.call('/fixtures/odds', params);
    };
    // four calls at a time: a full board after a restart in a few seconds, without flooding OpticOdds
    const rows: Raw[] = [];
    const all = this.batches(ids, 5);
    for (const group of this.batches(all, 4)) for (const got of await Promise.all(group.map(one))) rows.push(...got);
    return rows;
  }

  /**
   * One pass: the games every minute; the main lines every minute (live games every pass); results for games in play
   * or just finished every pass; the full markets of a game someone is looking at.
   */
  async sync() {
    try {
      await (this.histLoad ??= this.loadHist());
      await this.resolve();
      const t = this.now();
      if (t - this.fxAt > 60_000 || !this.fx.size) {
        this.fxAt = t;
        const seen = new Set<string>();
        // every league at once (a restart fills the board in seconds, not one league after another)
        // each league's answer is kept for the back office (Sports → Odds feed): how many games, or why none
        const answers = await Promise.all([...this.leagues.values()].map((l) => this.call('/fixtures/active', [['league', l.optic]]).then(
          (rows) => (this.lgSeen.set(l.id, { at: t, active: rows.length, err: undefined }), rows),
          (e: unknown) => (this.lgSeen.set(l.id, { at: t, active: 0, err: e instanceof Error ? e.message.slice(0, 160) : String(e).slice(0, 160) }), [] as Raw[]),
        )));
        for (const rows of answers) {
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
      this.ensureStreams();
      // a live game whose odds stream is flowing needs only a slow check; without the stream, every pass
      const every = (r: Raw) => (this.statusOf(r) === 'live' ? (this.streamOk('odds', this.leagueOf(r)?.sport) ? 60_000 : 10_000) : Date.parse(r.start_date) < t + 48 * 3_600_000 ? 60_000 : 180_000);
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
      const watch = all
        .filter((r) => this.statusOf(r) === 'live' || (Date.parse(r.start_date) < t && Date.parse(r.start_date) > t - 8 * 3_600_000 && this.statusOf(r) !== 'final'))
        // the results stream keeps live scores current; polled once a minute as a check
        .filter((r) => !this.streamOk('results', this.leagueOf(r)?.sport) || t - (this.res.get(String(r.id))?.at ?? 0) > 60_000);
      for (const b of this.batches(watch.map((r) => String(r.id)), 5)) {
        const rows = await this.call('/fixtures/results', b.map((id) => ['fixture_id', id] as [string, string])).catch(() => [] as Raw[]);
        for (const r of rows) {
          const id = String(r?.fixture?.id ?? r?.id ?? '');
          if (id) this.res.set(id, { at: t, r });
        }
      }
      for (const id of this.fullAsked) {
        this.fullAsked.delete(id);
        const got = await this.oddsFor([id]);
        const fresh: Raw[] = got[0]?.odds ?? [];
        // a line missing from this answer (the books pulling it for a moment, often in play) stays up, paused, for two
        // minutes rather than vanishing from the page; back in a later answer, it's live again
        const ids = new Set(fresh.map((x) => x.id));
        const gone = (this.full.get(id)?.rows ?? []).filter((x) => !ids.has(x.id) && t - (x.goneAt ?? t) < 120_000).map((x) => ({ ...x, locked: true, goneAt: x.goneAt ?? t }));
        this.full.set(id, { at: t, rows: [...fresh, ...gone] });
        await this.extrasFor(id).catch(() => undefined);
      }
      void live;
      this.lastSync = t;
      void this.saveHist();
      // futures, injuries and team colours on their own, so they never hold up the prices
      if (!this.extrasRunning) {
        this.extrasRunning = true;
        this.extrasP = (async () => {
          await this.syncFutures().catch(() => undefined);
          await this.syncInjuries().catch(() => undefined);
          await this.syncLogoColors().catch(() => undefined);
        })().finally(() => (this.extrasRunning = false));
      }
      this.lastError = '';
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
    }
    return { games: this.fx.size, calls: this.calls, error: this.lastError || undefined };
  }
  // ------------------------------------------------------------------ same game parlays (OpticOdds parlay pricer)
  private sgpCache = new Map<string, { at: number; f: number | null }>();
  /**
   * How a same game parlay of these picks should pay against their prices multiplied: the depth book's own same game
   * parlay price over its legs multiplied (0.2 to 1), or null when it can't price them (the flat cut is used then).
   * Kept 30 seconds per set of picks.
   */
  async sgpFactor(fid: string, refs: string[]): Promise<number | null> {
    if (!this.io.post || refs.length < 2) return null;
    const legs = refs.map((r) => {
      try {
        return JSON.parse(r) as { m?: string; n?: string };
      } catch {
        return {};
      }
    });
    if (legs.some((l) => !l.m || !l.n)) return null;
    const key = `${fid}|${legs.map((l) => `${l.m}~${l.n}`).sort().join('|')}`;
    const hit = this.sgpCache.get(key);
    if (hit && this.now() - hit.at < 30_000) return hit.f;
    let f: number | null = null;
    try {
      const book = this.opts.copilot ? 'OpticOdds' : this.opts.depth;
      const out = (await this.io.post('/parlay/odds', { sportsbooks: [book], entries: legs.map((l) => ({ fixture_id: fid, market: l.m, name: l.n })), allow_sgp_points_mismatch: true })) as Raw;
      const all = out?.data && typeof out.data === 'object' && !Array.isArray(out.data) ? out.data : out;
      const d = all?.[book] ?? Object.values(all ?? {}).find((v) => v && typeof v === 'object' && 'price' in (v as object));
      if (d && !d.error && d.price != null && Array.isArray(d.legs) && d.legs.length === legs.length) {
        const prod = d.legs.reduce((a: number, l: Raw) => a * decOf(Number(l.price)), 1);
        const x = decOf(Number(d.price)) / prod;
        if (Number.isFinite(x) && x > 0) f = Math.min(1, Math.max(0.2, x));
      }
    } catch {
      f = null;
    }
    this.sgpCache.set(key, { at: this.now(), f });
    if (this.sgpCache.size > 2000) this.sgpCache.delete(this.sgpCache.keys().next().value!);
    return f;
  }

  // ------------------------------------------------------------------ live streams (OpticOdds SSE)
  /** a stream is flowing when it has sent anything (a ping included) in the last 30 seconds */
  private streamOk(kind: 'odds' | 'results', sport?: SportId) {
    const st = sport && this.streams.get(`${kind}:${sport}`);
    return !!st && st.running && this.now() - st.at < 30_000;
  }
  /** for the back office: each stream, whether it's flowing, and its last error */
  streamStatus() {
    return [...this.streams.values()].map((x) => ({ kind: x.kind, sport: x.sport, flowing: this.streamOk(x.kind, x.sport), events: x.events, lastAt: x.at || undefined, error: x.err }));
  }
  /**
   * One odds stream (live games only, our two books) and one results stream per sport while it has a game in play or
   * about to start. A stream that drops is opened again on the next pass, from where it left off (last_entry_id).
   */
  private ensureStreams() {
    if (!this.io.stream) return;
    const t = this.now();
    const bySport = new Map<SportId, string[]>();
    for (const l of this.leagues.values()) bySport.set(l.sport, [...(bySport.get(l.sport) ?? []), l.optic]);
    for (const [sport, lgs] of bySport) {
      const hot = [...this.fx.values()].some((r) => this.leagueOf(r)?.sport === sport && (this.statusOf(r) === 'live' || Math.abs(Date.parse(r.start_date) - t) < 30 * 60_000));
      for (const kind of ['odds', 'results'] as const) {
        if (kind === 'odds' && this.opts.copilot) continue;
        const key = `${kind}:${sport}`;
        const st = this.streams.get(key);
        if (!hot) {
          if (st?.running) st.ctl?.abort();
          continue;
        }
        if (st?.running) {
          // a connection that has gone quiet (no ping for a minute) is dropped and opened again
          if (t - st.at > 60_000 && st.at) st.ctl?.abort();
          continue;
        }
        if (st?.failedAt && t - st.failedAt < 30_000) continue;
        this.openStream(kind, sport, lgs.slice(0, 10), st);
      }
    }
  }
  private openStream(kind: 'odds' | 'results', sport: SportId, lgs: string[], prev?: StreamState) {
    const st: StreamState = { kind, sport, at: this.now(), last: prev?.last, running: true, events: prev?.events ?? 0, ctl: new AbortController() };
    this.streams.set(`${kind}:${sport}`, st);
    const params: [string, string][] = [
      ...(kind === 'odds' ? [['sportsbook', this.opts.book], ['sportsbook', this.opts.depth], ['is_live', 'true']] as [string, string][] : []),
      ...lgs.map((l) => ['league', l] as [string, string]),
      ...(st.last ? [['last_entry_id', st.last] as [string, string]] : []),
    ];
    void this.io.stream!(`/stream/${kind}/${sport}`, params, (ev, data, id) => {
      st.at = this.now();
      if (id) st.last = id;
      if (ev === 'ping' || ev === 'connected') return;
      st.events++;
      try {
        this.onStream(ev, JSON.parse(data));
      } catch {
        /* a malformed event is skipped */
      }
    }, st.ctl!.signal)
      .then(() => {
        st.running = false;
      })
      .catch((e) => {
        st.running = false;
        if ((e as Error)?.name !== 'AbortError') {
          st.err = e instanceof Error ? e.message : String(e);
          st.failedAt = this.now();
        }
      });
  }
  /** an event from a stream: prices change (or lock) in the caches the board reads; live scores replace the results */
  onStream(ev: string, j: Raw) {
    const t = this.now();
    if (ev === 'odds' || ev === 'locked-odds') {
      const touched = new Set<string>();
      for (const o0 of Array.isArray(j?.data) ? j.data : []) {
        const o: Raw = { ...o0, market_id: o0.market_id ?? String(o0.id ?? '').split(':')[2], price: o0.price ?? o0.bet_price, name: o0.name ?? o0.bet_name };
        const fid = String(o.fixture_id ?? '');
        if (!fid || !o.id || !o.market_id) continue;
        for (const cache of [this.main, this.full]) {
          const c = cache.get(fid);
          if (!c || (cache === this.main && !MAIN_MARKETS.includes(o.market_id))) continue;
          const i = c.rows.findIndex((x) => x.id === o.id);
          // a locked line stays on the board, paused (lock icon), until the stream posts it again
          if (ev === 'locked-odds') {
            if (i >= 0) c.rows[i] = { ...c.rows[i], locked: true };
          } else if (i >= 0) c.rows[i] = { ...c.rows[i], ...o, locked: false };
          else c.rows.push({ ...o, locked: false });
        }
        touched.add(fid);
      }
      for (const fid of touched) {
        const r = this.fx.get(fid);
        const f = r && this.toFixture(r);
        if (f) this.note(f);
      }
      return;
    }
    if (ev === 'fixture-results') {
      const d = j?.data ?? j;
      const fid = String(d?.fixture_id ?? d?.score?.fixture?.id ?? '');
      if (fid && d?.score) this.res.set(fid, { at: t, r: { ...d.score, fixture: d.score.fixture ?? { id: fid } } });
    }
  }
  /** stop every stream (the server is shutting down) */
  close() {
    for (const st of this.streams.values()) st.ctl?.abort();
  }
  /**
   * The side panel and the Player props tab: each team's last five results, their last meetings, and every player's team,
   * position and last five games. Fetched when someone opens the game, kept six hours.
   */
  private async extrasFor(id: string) {
    const r = this.fx.get(id);
    if (!r) return;
    const t = this.now();
    const hid = String(r.home_competitors?.[0]?.id ?? ''), aid = String(r.away_competitors?.[0]?.id ?? '');
    const ex = this.extras.get(id);
    if (hid && aid && (!ex || t - ex.at > 6 * 3_600_000)) {
      this.extras.set(id, { at: t, form: ex?.form ?? { home: [], away: [] }, h2h: ex?.h2h ?? [] }); // a failed fetch waits too
      const formOf = async (team: string) => {
        const rows = await this.call('/fixtures/results', [['team_id', team], ['lookback_num', '6']]).catch(() => [] as Raw[]);
        return rows
          .filter((x) => String(x?.fixture?.id ?? '') !== id && finished(x))
          .sort((a, b) => Date.parse(a.fixture?.start_date ?? 0) - Date.parse(b.fixture?.start_date ?? 0))
          .slice(-5)
          .map((x) => {
            const home = String(x.fixture?.home_competitors?.[0]?.id ?? '') === team;
            const us = Number(x.scores?.[home ? 'home' : 'away']?.total), them = Number(x.scores?.[home ? 'away' : 'home']?.total);
            return (us > them ? 'W' : us < them ? 'L' : 'D') as 'W' | 'D' | 'L';
          });
      };
      const [fh, fa, hh] = await Promise.all([
        formOf(hid),
        formOf(aid),
        this.call('/fixtures/results/head-to-head', [['team1_id', hid], ['team2_id', aid], ['lookback_num', '5']]).catch(() => [] as Raw[]),
      ]);
      const h2h = hh
        .filter((x) => String(x?.fixture?.id ?? '') !== id && finished(x))
        .map((x) => ({ at: Date.parse(x.fixture?.start_date ?? 0), home: String(x.fixture?.home_competitors?.[0]?.name ?? x.fixture?.home_team_display ?? ''), away: String(x.fixture?.away_competitors?.[0]?.name ?? x.fixture?.away_team_display ?? ''), hs: Number(x.scores?.home?.total ?? 0), as: Number(x.scores?.away?.total ?? 0) }))
        .filter((x) => x.home && x.away && Number.isFinite(x.at))
        .sort((a, b) => b.at - a.at);
      // nothing came back: try again in half an hour, not six
      this.extras.set(id, { at: fh.length || fa.length || h2h.length ? t : t - 5.5 * 3_600_000, form: { home: fh, away: fa }, h2h });
    }
    // players with a prop on this game: their team, position and last five games (10 to a call)
    const ids = [...new Set((this.full.get(id)?.rows ?? []).map((x) => x.player_id).filter(Boolean).map(String))];
    const due = ids.filter((p) => t - (this.people.get(p)?.at ?? 0) > 6 * 3_600_000).slice(0, 40);
    for (const b of this.batches(due, 10)) {
      for (const p of b) this.people.set(p, { ...this.people.get(p), at: t });
      const rows = await this.call('/fixtures/player-results/last-x', [...b.map((p) => ['player_id', p] as [string, string]), ['lookback_num', '5']]).catch(() => [] as Raw[]);
      for (const x of rows) {
        const p = String(x?.player?.id ?? '');
        if (!p) continue;
        const stats: Record<string, number[]> = {};
        for (const [k, v] of Object.entries(x.stats ?? {})) if (Array.isArray(v)) stats[k] = (v as unknown[]).map(Number).filter(Number.isFinite);
        this.people.set(p, { at: t, team: x.team?.id ? String(x.team.id) : undefined, teamName: x.team?.name ? String(x.team.name) : undefined, pos: x.player?.position ? String(x.player.position) : undefined, stats });
      }
    }
  }
  /** teams we have no colours for: read their logo's colour, 20 a pass */
  private async syncLogoColors() {
    if (!this.io.bytes) return;
    const todo = new Set<string>();
    for (const r of this.fx.values()) {
      const l = this.leagueOf(r);
      if (!l) continue;
      for (const c of [r.home_competitors?.[0], r.away_competitors?.[0]]) {
        if (!c?.logo || LOGO_HEX.has(String(c.logo))) continue;
        if (colorOf(l.sport, String(c.name ?? ''), String(c.abbreviation ?? '').toUpperCase()).short) continue;
        todo.add(String(c.logo));
      }
    }
    for (const url of [...todo].slice(0, 20)) {
      LOGO_HEX.set(url, null);
      try {
        LOGO_HEX.set(url, await logoColor(await this.io.bytes(url)));
      } catch {
        /* unreadable: the palette colour stays */
      }
    }
  }
  /** the injury report, per league every 30 minutes: by player id, their status and what's wrong */
  private hurt = new Map<string, { status: string; type?: string; team?: string; pos?: string }>();
  private hurtAt = new Map<string, number>();
  private async syncInjuries() {
    const t = this.now();
    for (const l of this.leagues.values()) {
      if (l.sport === 'mma' || t - (this.hurtAt.get(l.optic) ?? 0) < 30 * 60_000) continue;
      // only leagues with a game in the next two days
      if (![...this.fx.values()].some((r) => this.leagueOf(r)?.optic === l.optic && Date.parse(r.start_date) < t + 48 * 3_600_000)) continue;
      this.hurtAt.set(l.optic, t);
      const rows = await this.call('/injuries', [['league', l.optic]]).catch(() => null);
      if (!rows) continue;
      for (const x of rows) {
        const id = String(x?.player?.id ?? '');
        if (id && x.status) this.hurt.set(id, { status: String(x.status), ...(x.type ? { type: String(x.type) } : {}), ...(x.team?.id ? { team: String(x.team.id) } : {}), ...(x.player?.position ? { pos: String(x.player.position) } : {}) });
      }
    }
  }
  /** a prop's player: name, team side, position and the stat over their last games */
  private playerOf(r: Raw, row: Raw, label: string): FeedPlayer {
    const pid = row.player_id ? String(row.player_id) : undefined;
    const hurt = pid ? this.hurt.get(pid) : undefined;
    const p0 = pid ? this.people.get(pid) : undefined;
    // the injury report knows their team and position too, when their last games haven't come in
    const p = p0?.team || !hurt ? p0 : { ...(p0 ?? { at: 0 }), team: hurt.team, pos: p0?.pos ?? hurt.pos };
    const home = r.home_competitors?.[0], away = r.away_competitors?.[0];
    const side = p?.team ? (p.team === String(home?.id) ? 'home' : p.team === String(away?.id) ? 'away' : undefined) : undefined;
    const side2 = side ?? (p?.teamName ? (p.teamName === home?.name ? 'home' : p.teamName === away?.name ? 'away' : undefined) : undefined);
    const last = p?.stats ? statLine(p.stats, label) : undefined;
    return { ...(pid ? { id: pid } : {}), name: String(row.selection || '').trim(), ...(side2 ? { side: side2 } : {}), ...(p?.pos ? { pos: p.pos } : {}), ...(last?.length ? { last } : {}), ...(hurt ? { injury: { status: hurt.status, ...(hurt.type ? { type: hurt.type } : {}) } } : {}) };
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
    // the sharp book's moneyline when it has both sides, else the depth book's (big mismatches: Pinnacle often has none)
    const mlSets = [{ rows: book.filter((x) => x.market_id === 'moneyline'), sharp: true }, { rows: rows.filter((x) => x.sportsbook === this.opts.depth && x.market_id === 'moneyline'), sharp: false }];
    for (const ml of mlSets) {
      if (board.length) break;
      const mlRows = ml.rows.filter((x) => this.side(r, x));
      if (mlRows.length < 2) continue;
      const three = mlRows.some((x) => this.side(r, x) === 'd');
      const order: ('h' | 'd' | 'a')[] = three ? ['h', 'd', 'a'] : ['h', 'a'];
      const xs = order.map((s) => mlRows.find((x) => this.side(r, x) === s)).filter(Boolean) as Raw[];
      if (xs.length === order.length) {
        const pr = priced(xs, ml.sharp);
        const id = three ? '1x2' : 'ml';
        chance = pr.map((p) => p.chance);
        const tm = (i: number) => (order[i] === 'h' ? teamOf(r.home_competitors?.[0], sport, r.home_team_display) : teamOf(r.away_competitors?.[0], sport, r.away_team_display)).short;
        board.push({ id, name: three ? 'Match result' : sport === 'mma' ? 'Fight winner' : 'Moneyline', suspended: susp || xs.some((x) => x.locked), outcomes: xs.map((x, i) => ({ id: `${id}:${order[i]}`, label: order[i] === 'd' ? 'Draw' : tm(i), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) });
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
          m: { id, kind: kind === 'spread' ? 'alt_spread' : 'alt_total', name: kind === 'spread' ? 'Spread' : sport === 'soccer' ? 'Total goals' : sport === 'baseball' ? 'Total runs' : 'Total points', ladder: kind, suspended: susp || !!(a.locked || b.locked), outcomes: [a, b].map((x, i) => ({ id: `${id}:${sides[i]}`, label: label(x, i), line: Number(x.points), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) },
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
    // no moneyline anywhere (a 40-point spread): who wins comes from the spread, so the chance isn't a flat 50-50
    if (!chance.length) {
      const sp = board.find((m) => m.id === 'spread');
      const sd = SPREAD_SD[sport];
      const ln = sp?.outcomes[0]?.line;
      if (sd && ln !== undefined) {
        const h = Math.min(0.995, Math.max(0.005, phi(-ln / sd)));
        chance = [h, 1 - h];
      }
    }
    const btts = src('both_teams_to_score');
    const y = btts.rows.find((x) => /yes/i.test(x.name)), n = btts.rows.find((x) => /no/i.test(x.name));
    if (y && n) {
      const pr = priced([y, n], btts.sharp);
      board.push({ id: 'btts', name: 'Both teams to score', suspended: susp || !!(y.locked || n.locked), outcomes: [y, n].map((x, i) => ({ id: `btts:${i ? 'n' : 'y'}`, label: i ? 'No' : 'Yes', ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) });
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
      ...(st === 'live' ? { clock: clockOf(sport, ip, l.id), progress: Math.min(0.99, Math.max(0.02, per ? (per - 0.5) / (sport === 'basketball' && HALVES.has(l.id) ? 2 : n) : 0.05)) } : st === 'final' ? { clock: 'Final' } : {}),
      home, away, ...(score && st !== 'upcoming' ? { score } : {}),
      // no prices right now (the books have pulled them): the last chance they gave, not a made-up 50-50
      chance: chance.length ? chance : st === 'final' && score ? (score.home > score.away ? [1, 0] : score.home < score.away ? [0, 1] : [0.5, 0.5]) : (this.hist.get(String(r.id))?.at(-1)?.p ?? [0.5, 0.5]),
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
  /** the price history kept from before a restart (merged under anything noted since) */
  private async loadHist() {
    const rows = await this.io.keep?.load().catch(() => []) ?? [];
    for (const r of rows) {
      const now = this.hist.get(r.id) ?? [];
      const first = now[0]?.t ?? Infinity;
      this.hist.set(r.id, [...r.h.filter((x) => x.t < first), ...now].slice(-1500));
    }
  }
  /** games whose history changed, saved at most every two minutes */
  private async saveHist() {
    const keep = this.io.keep;
    if (!keep || this.histSaving || !this.histDirty.size || this.now() - this.histSavedAt < 120_000) return;
    this.histSaving = true;
    this.histSavedAt = this.now();
    // a light copy, a few games at a time: whole 1,500-point histories for every live game every two minutes made
    // big writes (and big bursts of memory) on a small server; the chart and Top movers only need the shape
    const ids = [...this.histDirty].slice(0, 60);
    for (const id of ids) this.histDirty.delete(id);
    try {
      for (const id of ids) {
        const h = this.hist.get(id);
        if (h?.length) await keep.save(id, thinHist(h)).catch(() => this.histDirty.add(id));
      }
    } finally {
      this.histSaving = false;
    }
  }
  /** keep each game's chance over time, for the chart and Top movers (OpticOdds' history isn't needed for this) */
  private note(f: FeedFixture) {
    // only a chance the books gave (a moneyline, or a spread): never the 50-50 stand-in while lines are changing over
    if (f.status === 'final' || !f.markets.some((m) => m.id === 'ml' || m.id === '1x2' || m.id === 'spread')) return;
    const h = this.hist.get(f.id) ?? [];
    const last = h[h.length - 1];
    if (!last || this.now() - last.t > 60_000 || Math.abs((last.p[0] ?? 0) - (f.chance[0] ?? 0)) > 0.002) h.push({ t: this.now(), p: f.chance });
    if (h.length > 1500) h.splice(0, h.length - 1500);
    this.hist.set(f.id, h);
    if (h[h.length - 1] !== last) this.histDirty.add(f.id);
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
    // now, but only from real prices: a game with none has no point to add (the chart would drop to a flat 50-50)
    if (f && f.markets.some((m) => m.id === 'ml' || m.id === '1x2' || m.id === 'spread')) h.push({ t: this.now(), p: f.chance });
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
        return { id, kind, name, shape, suspended: f.status === 'final' || list.some((x) => x.locked), outcomes: list.map((x, i) => ({ id: `${id}:${slug(x.selection_line ? `${x.selection_line}` : x.normalized_selection ?? x.name)}${list.filter((y) => slug(y.selection_line ?? y.normalized_selection ?? y.name) === slug(x.selection_line ?? x.normalized_selection ?? x.name)).length > 1 ? `_${i}` : ''}`, label: ou ? (x.selection_line === 'over' ? 'Over' : 'Under') : String(x.selection || x.name), ...(x.points != null ? { line: Number(x.points) } : {}), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome) };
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
          const pl = o?.player_id || u?.player_id ? { player: this.playerOf(r, (o ?? u)!, label), stat: label.replace(/^Player /, '') } : {};
          if (o && u) {
            const m = mk(`${mid}_${k}`, who ? `${who} ${label.replace(/^Player /, '').toLowerCase()}` : label, [o, u], 'ou', 'prop');
            if (m) out[bucket(mid)]!.push({ ...m, ladder: `${mid}:${who}`, unit: label.replace(/^Player /, '').toLowerCase(), ...pl });
          } else if (o) lone.set(who, [...(lone.get(who) ?? []), o]);
        }
        for (const [who, xs1] of lone) {
          const list = [...xs1].sort((a, b) => Number(a.points) - Number(b.points));
          const pr = list.map((x) => asIs(Number(x.price)));
          const id = `o_${slug(`${mid}_${who}_plus`)}`;
          const what = label.replace(/^Player /, '').toLowerCase();
          // a single line at 0.5 (double double, to score) is a yes: "Yes", not "1+ double double"
          const yes = list.length === 1 && Number(list[0]!.points) <= 0.5;
          const pl = list[0]!.player_id ? { player: this.playerOf(r, list[0]!, label), stat: label.replace(/^Player /, '') } : {};
          out[bucket(mid)]!.push({ id, kind: 'prop', name: who ? `${who} ${what}` : label, shape: 'list', suspended: f.status === 'final' || list.some((x) => x.locked), outcomes: list.map((x, i) => ({ id: `${id}:${slug(String(x.points))}`, label: yes ? 'Yes' : `${Math.ceil(Number(x.points))}+ ${what}`, line: Number(x.points), ...pr[i]!, ref: this.ref(x) }) as FeedOutcome), ...pl });
        }
      } else {
        const m = mk(mid, label, xs, xs.length > 3 ? 'list' : 'sides', 'prop');
        if (m) out[bucket(mid)]!.push(m);
      }
    }
    for (const k of ['parts', 'team', 'props', 'more'] as const) if (out[k]!.length) groups.push({ id: k, name: NAMES[k]!, markets: out[k]! });
    const ex = this.extras.get(id);
    const live = f.status === 'live' ? liveOf(this.res.get(id)?.r, f.sport, r) : undefined;
    return { ...(live ? { live } : {}), groups, form: ex?.form ?? { home: [], away: [] }, h2h: ex?.h2h ?? [], stats: [], timeline: [], ...(full || f.status === 'final' ? {} : { loading: true }) };
  }
  /** outrights: each league's headline futures (champion, MVP, division…), favourites first */
  futures(): FeedFuture[] {
    const out: FeedFuture[] = [];
    // team logos and colours from the games on the board, by name
    const known = new Map<string, Raw>(this.teamsSeen);
    for (const r of this.fx.values()) for (const c of [r.home_competitors?.[0], r.away_competitors?.[0]]) if (c?.name) known.set(String(c.name).toLowerCase(), c);
    for (const [k, c] of known) this.teamsSeen.set(k, c);
    for (const [fid, x] of this.futs) {
      const l = this.leagues.get(String(x.f.league?.id ?? x.f.league ?? ''));
      if (!l || !x.odds.length) continue;
      const sharp = x.odds.some((o) => o.sportsbook === this.opts.book);
      const rows = x.odds.filter((o) => o.sportsbook === (sharp ? this.opts.book : this.opts.depth));
      const seen = new Set<string>();
      const list = rows.filter((o) => {
        const k = String(o.normalized_selection ?? o.selection ?? o.name);
        if (seen.has(k) || o.price == null) return false;
        seen.add(k);
        return true;
      });
      if (list.length < 2) continue;
      const pr = sharp && !this.opts.copilot && list.length <= 60 ? reprice(list.map((o) => Number(o.price)), this.opts.margin) : list.map((o) => asIs(Number(o.price)));
      const tid = x.f.tournament?.id ?? x.f.tournament ?? '';
      const outcomes = list
        .map((o, i) => {
          const name = String(o.selection || o.name);
          // a player: shown with his team's colours and his shirt number
          const who = o.player_id ? this.people.get(String(o.player_id)) : undefined;
          const tn = who?.teamName;
          const team = o.player_id
            ? tn
              ? teamOf(known.get(tn.toLowerCase()) ?? who?.teamRaw ?? { name: tn }, l.sport, tn)
              : { ...teamOf({ name }, l.sport, name), color: '#3a3f4a' }
            : teamOf(known.get(name.split(/\s*\/{2,}\s*/)[0]!.toLowerCase()) ?? { name: name.split(/\s*\/{2,}\s*/)[0] }, l.sport, name.split(/\s*\/{2,}\s*/)[0]!);
          // an exacta ("San Francisco 49ers /// Buffalo Bills"): the winner, then the team it beats
          const two = name.split(/\s*\/{2,}\s*/);
          const pair = !o.player_id && two.length === 2 ? teamOf(known.get(two[1]!.toLowerCase()) ?? { name: two[1] }, l.sport, two[1]!) : undefined;
          const player = o.player_id ? { ...(who?.num ? { num: who.num } : {}), ...(who?.pos ? { pos: who.pos } : {}) } : undefined;
          return { id: `fut:${slug(String(o.normalized_selection ?? name))}`, label: name, ...pr[i]!, team, ...(player ? { player } : {}), ...(pair ? { pair } : {}), ...(!o.player_id && !pair && !team.logo && !colorOf(l.sport, team.name, team.abbr).short ? { plain: true } : {}), move: 0, ref: JSON.stringify({ fut: 1, s: l.sport, l: l.optic, t: String(tid), m: o.market ?? x.f.name, n: o.name, ...(o.player_id ? { p: o.player_id } : {}) }) } as FeedFuture['outcomes'][number];
        })
        .sort((a, b) => a.dec - b.dec)
        .slice(0, 60);
      out.push({ id: fid, sport: l.sport, league: l.id, leagueName: l.name, name: String(x.f.name ?? 'Outright'), suspended: false, outcomes });
    }
    return out;
  }
  /** each league's futures list (every 6 hours) and the headline ones' odds (every 30 minutes) */
  private futs = new Map<string, { at: number; f: Raw; odds: Raw[] }>();
  private futListAt = new Map<string, number>();
  /** every team seen on the board since the server started (logos for futures' teams not playing this week) */
  private teamsSeen = new Map<string, Raw>();
  private async syncFutures() {
    const t = this.now();
    for (const l of this.leagues.values()) {
      if (t - (this.futListAt.get(l.optic) ?? 0) < 6 * 3_600_000) continue;
      this.futListAt.set(l.optic, t);
      const list = await this.call('/futures', [['league', l.optic]]).catch(() => [] as Raw[]);
      const head = list.filter((x) => HEADLINE_FUTURE.test(String(x.name ?? ''))).slice(0, 6);
      for (const x of head) if (!this.futs.has(String(x.id))) this.futs.set(String(x.id), { at: 0, f: x, odds: [] });
    }
    const due = [...this.futs.entries()].filter(([, x]) => t - x.at > 30 * 60_000).slice(0, 25);
    for (const b of this.batches(due, 5)) {
      for (const [, x] of b) x.at = t;
      const rows = await this.call('/futures/odds', [...b.map(([id]) => ['future_id', id] as [string, string]), ['sportsbook', this.opts.book], ['sportsbook', this.opts.depth]]).catch(() => [] as Raw[]);
      for (const r of rows) {
        const x = this.futs.get(String(r.id));
        if (x) x.odds = Array.isArray(r.odds) ? r.odds : [];
      }
    }
    // the players in player outrights (MVP, rookie of the year…): their team and shirt number, the favourites first
    const want: [string, string][] = [];
    for (const x of this.futs.values()) {
      const l = this.leagues.get(String(x.f.league?.id ?? x.f.league ?? ''));
      if (!l) continue;
      const top = x.odds.filter((o) => o.player_id).sort((a, b) => decOf(Number(a.price)) - decOf(Number(b.price))).slice(0, 16);
      for (const o of top) {
        const p = String(o.player_id);
        if (t - (this.people.get(p)?.numAt ?? 0) > 24 * 3_600_000 && !want.some(([q]) => q === p)) want.push([p, l.optic]);
      }
    }
    for (const [p, league] of want.slice(0, 40)) {
      const was = this.people.get(p);
      this.people.set(p, { ...(was ?? { at: 0 }), numAt: t });
      const rows = await this.call('/players', [['id', p], ['league', league]]).catch(() => [] as Raw[]);
      const x = (Array.isArray(rows) ? rows : [rows]).find((y) => String(y?.id ?? '') === p) as Raw | undefined;
      if (!x) continue;
      const num = x.number ?? x.jersey_number;
      this.people.set(p, { ...this.people.get(p)!, numAt: t, ...(num != null && String(num).trim() ? { num: String(num).trim() } : {}), ...(x.position ? { pos: String(x.position) } : {}), ...(x.team?.name ? { teamName: String(x.team.name), team: String(x.team.id ?? ''), teamRaw: x.team } : {}) });
    }
  }
  boosts(): FeedBoost[] {
    return [];
  }
  /** the leagues on the board, with OpticOdds' ids for the back office */
  leagueList() {
    return [...this.leagues.values()];
  }

  // ------------------------------------------------------------------ settlement
  /** a future: asked at most every 30 minutes (it settles at the end of a season) */
  private async gradeFuture(fid: string, q: { s?: string; l?: string; t?: string; m: string; n: string; p?: string }) {
    const k = `fut|${fid}|${q.m}|${q.n}`;
    if (this.now() - (this.gradedAt.get(k) ?? 0) < 30 * 60_000) return null;
    this.gradedAt.set(k, this.now());
    const rows = await this.call('/grader/futures', [['sport', q.s ?? ''], ['league', q.l ?? ''], ['tournament_id', q.t ?? ''], ['market', q.m], ['name', q.n], ...(q.p ? [['player_id', q.p] as [string, string]] : [])]);
    const d = (Array.isArray(rows) ? rows[0] : rows) as Raw | undefined;
    const res = String(d?.result ?? '').toLowerCase();
    if (res === 'won') return 'won';
    if (res === 'lost') return 'lost';
    if (res === 'refunded') return 'push';
    return null;
  }
  /** OpticOdds' grader: won, lost, push (Refunded), or null while it's pending */
  async grade(fid: string, ref: string): Promise<'won' | 'lost' | 'push' | null> {
    let q: { m?: string; n?: string; p?: string };
    try {
      q = JSON.parse(ref);
    } catch {
      return null;
    }
    if (!q.m || !q.n) return null;
    if ((q as { fut?: number }).fut) return this.gradeFuture(fid, q as { s?: string; l?: string; t?: string; m: string; n: string; p?: string });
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
