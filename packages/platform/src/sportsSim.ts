/**
 * The simulated sports feed: real teams, a real-looking schedule, prices that move, games that play out
 * live and finish with a result. Everything is a pure function of the clock and a seed, so every server
 * and every player sees the same board, and a bet can always be settled by asking for the final score.
 * It returns the same shapes the OpticOdds feed will (see sportsFeed.ts), so swapping is one switch.
 */
import { LEAGUES, type SimLeague, type SimTeam, type SportId } from './sportsTeams.js';

// ------------------------------------------------------------------ shapes the board uses
export type FixtureStatus = 'upcoming' | 'live' | 'final';
export interface FeedTeam { id: string; name: string; short: string; abbr: string; color: string; logo?: string }
export interface FeedOutcome { id: string; label: string; line?: number; price: number; dec: number; chance: number; /** the live feed's own name for the pick (market and selection), for its grader */ ref?: string }
export interface FeedMarket { id: MarketId; name: string; suspended: boolean; outcomes: FeedOutcome[]; /** how it settles when it isn't one of the main five: alt_spread, alt_total, tt_h, tt_a, dc, dnb, cs, h1, h1_total, prop */ kind?: string; /** markets sharing a ladder show as one block with a line stepper */ ladder?: string; /** the ladder's unit word (corners, points…) */ unit?: string; /** what the market is about, for its rows: "over" (one row, over and under), "list" (a long list), "sides" (one row per side) */ shape?: 'ou' | 'list' | 'sides'; /** a player prop: whose it is (side: which team), for the Player props tab */ player?: FeedPlayer; /** the stat, for a player's row: "Points", "Points + Rebounds" */ stat?: string }
export interface FeedPlayer { id?: string; name: string; side?: 'home' | 'away'; pos?: string; /** the stat in their last games, oldest first */ last?: number[]; /** on the injury report: "Out", "Questionable", "Day-To-Day"…, and what ("Knee") */ injury?: { status: string; type?: string } }
export type MarketId = 'ml' | 'spread' | 'total' | '1x2' | 'btts' | string;
/** a game's page: every market in groups, each side's recent form, their last meetings and a few numbers */
export interface FeedDetail {
  groups: { id: string; name: string; markets: FeedMarket[] }[];
  form: { home: ('W' | 'D' | 'L')[]; away: ('W' | 'D' | 'L')[] };
  h2h: { at: number; home: string; away: string; hs: number; as: number }[];
  stats: { label: string; home: string; away: string; hv: number; av: number }[];
  /** live and finished games: every score so far, with when it happened */
  timeline: { at: string; side: 'home' | 'away'; pts: number; score: string }[];
  /** more markets are on their way (the live feed fetches a game's full list when someone opens it) */
  loading?: boolean;
  /** the live feed's in-play data for the match tracker: who has the ball, the last play, the score by period, team stats */
  live?: { possession?: 'home' | 'away'; /** the situation: "3rd & 4", "2-1 · 1 out" */ situation?: string; lastPlay?: string; periods: { label: string; home: number; away: number }[]; stats: [string, number, number][] };
}
export interface FeedFixture {
  id: string;
  sport: SportId;
  league: string;
  leagueName: string;
  start: number;
  status: FixtureStatus;
  /** what the board shows for a live or finished game: "Q3 8:42", "HT", "62'", "Final", "Final/OT" */
  clock?: string;
  /** how far through the game, 0..1 (live only) */
  progress?: number;
  home: FeedTeam;
  away: FeedTeam;
  score?: { home: number; away: number };
  /** the score at half time (finished games): settles first-half markets */
  half?: { home: number; away: number };
  /** the chance of each side winning, no margin: [home, away] or [home, draw, away] */
  chance: number[];
  /** how far the first side's chance has moved: over the last 6 hours before the start, since the start once live */
  move?: number;
  /** the first side's chance at 12 points over the last 6 hours (or since the start once live): a sparkline */
  spark?: number[];
  markets: FeedMarket[];
}
export interface FeedHistory { t: number; p: number[] }
/** an outright: who wins the league, every team with its chance and price */
export interface FeedFuture { id: string; sport: SportId; league: string; leagueName: string; name: string; suspended: boolean; outcomes: (FeedOutcome & { team: FeedTeam; move: number; /** a player outright (MVP, rookie of the year…): the shirt number and position; team is the player's team */ player?: { num?: string; pos?: string }; /** a two-team pick (an exacta: this team beats pair) */ pair?: FeedTeam; /** not a team (a division, a conference…): no badge of its own */ plain?: boolean })[] }
/** a boosted price: one side of a big game paying more than the book would, for a day */
export interface FeedBoost { id: string; fid: string; oid: string; sport: SportId; league: string; title: string; pick: string; was: number; price: number; dec: number; start: number }
const FUTURE_NAME: Record<string, string> = { ncaaf: 'National Champion', ncaab: 'National Champion', lmp: 'LMP Champion', bbl: 'BBL Champion', cs2: 'Major winner', nfl: 'Super Bowl winner', nba: 'NBA Champion', nhl: 'Stanley Cup winner', epl: 'Premier League winner', laliga: 'La Liga winner', seriea: 'Serie A winner', bundesliga: 'Bundesliga winner' };

// ------------------------------------------------------------------ randomness that repeats
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: T[], r: () => number) {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
/** a smooth wobble in [-1, 1] that drifts over a few hours: how prices move before kick-off */
function wobble(seed: string, t: number, every = 3 * 3_600_000) {
  const k = Math.floor(t / every), f = t / every - k;
  const a = rng(`${seed}:${k}`)() * 2 - 1, b = rng(`${seed}:${k + 1}`)() * 2 - 1;
  const s = (1 - Math.cos(f * Math.PI)) / 2;
  return a + (b - a) * s;
}

// ------------------------------------------------------------------ maths
function phi(x: number) {
  // the normal curve's area to the left of x
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
function poisson(l: number, max = 12) {
  const out: number[] = [];
  let p = Math.exp(-l);
  for (let k = 0; k <= max; k++) {
    out.push(p);
    p = (p * l) / (k + 1);
  }
  return out;
}
/** chance of each final score given what's already in and what's still expected from each side */
function goalGrid(lh: number, la: number, h0: number, a0: number) {
  const ph = poisson(lh), pa = poisson(la);
  const cells: { h: number; a: number; p: number }[] = [];
  for (let i = 0; i < ph.length; i++) for (let j = 0; j < pa.length; j++) cells.push({ h: h0 + i, a: a0 + j, p: ph[i]! * pa[j]! });
  return cells;
}
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** fair chances → book prices: the margin spread over the outcomes, shown as American odds */
const MARGIN_2 = 0.045, MARGIN_3 = 0.06;
function priced(chances: number[]) {
  const m = chances.length > 2 ? MARGIN_3 : MARGIN_2;
  return chances.map((c) => {
    const q = Math.min(0.96, Math.max(0.0196, c * (1 + m)));
    const dec = 1 / q;
    return { dec: Math.round(dec * 1000) / 1000, price: american(dec), chance: c };
  });
}
export function american(dec: number) {
  if (dec >= 2) return Math.round(((dec - 1) * 100) / 5) * 5;
  return -Math.round(100 / (dec - 1) / 5) * 5;
}
export function decimalOf(price: number) {
  return price > 0 ? 1 + price / 100 : 1 + 100 / -price;
}
const half = (x: number) => Math.round(x * 2) / 2;

// ------------------------------------------------------------------ how each sport plays
interface SportModel {
  /** wall-clock length of a game, start to final whistle */
  periods: { label: string; minutes: number }[];
  /** wall minutes of play per period and the break after each (the last break is unused) */
  wall: number[];
  breaks: number[];
  breakLabels: string[];
  /** points (football, basketball) or goals (hockey, soccer) */
  goals: boolean;
  homeEdge: number;
  /** expected score for one side in an average game */
  base: number;
  /** spread of the final margin (points sports) */
  sd: number;
  draws: boolean;
  /** no running clock: the board shows the period's name (innings, maps, rounds) */
  clockless?: boolean;
  /** one-on-one or best-of: decided by who wins, not by a score that adds up */
  duel?: 'mma' | 'maps';
}
const MODELS: Record<SportId, SportModel> = {
  football: { periods: [1, 2, 3, 4].map((q) => ({ label: `Q${q}`, minutes: 15 })), wall: [38, 38, 38, 40], breaks: [3, 20, 3], breakLabels: ['End Q1', 'Halftime', 'End Q3'], goals: false, homeEdge: 1.5, base: 22.5, sd: 13, draws: false },
  basketball: { periods: [1, 2, 3, 4].map((q) => ({ label: `Q${q}`, minutes: 12 })), wall: [28, 28, 28, 32], breaks: [2, 15, 2], breakLabels: ['End Q1', 'Halftime', 'End Q3'], goals: false, homeEdge: 2.5, base: 114, sd: 12, draws: false },
  hockey: { periods: [1, 2, 3].map((p) => ({ label: `P${p}`, minutes: 20 })), wall: [36, 36, 38], breaks: [18, 18], breakLabels: ['1st Int', '2nd Int'], goals: true, homeEdge: 0.15, base: 3.05, sd: 0, draws: false },
  soccer: { periods: [{ label: '1H', minutes: 45 }, { label: '2H', minutes: 45 }], wall: [47, 50], breaks: [15], breakLabels: ['HT'], goals: true, homeEdge: 0.15, base: 1.4, sd: 0, draws: true },
  baseball: { periods: Array.from({ length: 9 }, (_, i) => ({ label: `Inning ${i + 1}`, minutes: 1 })), wall: Array(9).fill(19), breaks: Array(8).fill(2), breakLabels: Array.from({ length: 8 }, (_, i) => `End ${i + 1}`), goals: true, homeEdge: 0.15, base: 4.4, sd: 0, draws: false, clockless: true },
  cricket: { periods: [{ label: '1st innings', minutes: 1 }, { label: '2nd innings', minutes: 1 }], wall: [80, 80], breaks: [15], breakLabels: ['Innings break'], goals: false, homeEdge: 4, base: 168, sd: 30, draws: false, clockless: true },
  mma: { periods: [1, 2, 3].map((r) => ({ label: `Round ${r}`, minutes: 5 })), wall: [5, 5, 5], breaks: [1, 1], breakLabels: ['Between rounds', 'Between rounds'], goals: true, homeEdge: 0, base: 1, sd: 0, draws: false, clockless: true, duel: 'mma' },
  esports: { periods: [1, 2, 3].map((m) => ({ label: `Map ${m}`, minutes: 1 })), wall: [45, 45, 45], breaks: [6, 6], breakLabels: ['Map break', 'Map break'], goals: true, homeEdge: 0, base: 1, sd: 0, draws: false, clockless: true, duel: 'maps' },
};
/** a duel's win chance per map (or the fight) from the two strengths */
const duelP = (m: SportModel, dr: number) => 1 / (1 + Math.exp(-dr * (m.duel === 'mma' ? 1.6 : 1.4)));
const lengthOf = (m: SportModel) => (sum(m.wall) + sum(m.breaks)) * 60_000;

/** where a game is at a moment: how much of the play is done (0–1) and what the clock reads */
function gameClock(m: SportModel, sport: SportId, start: number, now: number): { f: number; clock: string; inBreak: boolean } {
  let t = (now - start) / 60_000;
  const playTotal = sum(m.wall);
  let played = 0;
  for (let i = 0; i < m.wall.length; i++) {
    const w = m.wall[i]!;
    if (t < w) {
      const inP = t / w;
      played += t;
      const per = m.periods[i]!;
      let clock: string;
      if (m.clockless) clock = per.label;
      else if (sport === 'soccer') {
        const min = Math.floor(i * 45 + inP * 47);
        clock = min >= (i + 1) * 45 ? `${(i + 1) * 45}+${min - (i + 1) * 45 + 1}'` : `${min + 1}'`;
      } else {
        const left = per.minutes * (1 - inP);
        const mm = Math.floor(left), ss = Math.floor((left - mm) * 60);
        clock = `${per.label} ${mm}:${String(ss).padStart(2, '0')}`;
      }
      return { f: played / playTotal, clock, inBreak: false };
    }
    t -= w;
    played += w;
    if (i < m.breaks.length) {
      const b = m.breaks[i]!;
      if (t < b) return { f: played / playTotal, clock: m.breakLabels[i]!, inBreak: true };
      t -= b;
    }
  }
  return { f: 1, clock: 'Final', inBreak: false };
}

// ------------------------------------------------------------------ the schedule
interface Slot { day: number; hour: number; min: number }
interface Game { id: string; league: SimLeague; home: SimTeam; away: SimTeam; start: number }

const DAY = 86_400_000;
const WEEK0 = Date.UTC(1970, 0, 5); // a Monday
/** US Eastern and Central European offsets, daylight saving included */
function nthSunday(y: number, mo: number, n: number) {
  const d = new Date(Date.UTC(y, mo, 1));
  const first = (7 - d.getUTCDay()) % 7;
  return Date.UTC(y, mo, 1 + first + (n - 1) * 7);
}
function lastSunday(y: number, mo: number) {
  const end = new Date(Date.UTC(y, mo + 1, 0));
  return Date.UTC(y, mo, end.getUTCDate() - end.getUTCDay());
}
function tzOffset(zone: 'et' | 'cet' | 'uk' | 'mx' | 'au', dayUtc: number) {
  const y = new Date(dayUtc).getUTCFullYear();
  if (zone === 'mx') return -7;
  if (zone === 'au') return dayUtc >= nthSunday(y, 3, 1) && dayUtc < nthSunday(y, 9, 1) ? 10 : 11;
  if (zone === 'et') return dayUtc >= nthSunday(y, 2, 2) && dayUtc < nthSunday(y, 10, 1) ? -4 : -5;
  const summer = dayUtc >= lastSunday(y, 2) && dayUtc < lastSunday(y, 9);
  return (zone === 'cet' ? 1 : 0) + (summer ? 1 : 0);
}
const ZONE: Record<string, 'et' | 'cet' | 'uk' | 'mx' | 'au'> = { nfl: 'et', nba: 'et', nhl: 'et', ncaaf: 'et', ncaab: 'et', fn: 'et', epl: 'uk', laliga: 'cet', seriea: 'cet', bundesliga: 'cet', cs2: 'cet', lmp: 'mx', bbl: 'au' };
function at(league: string, dayUtc: number, hour: number, min: number) {
  return dayUtc + (hour - tzOffset(ZONE[league] ?? 'et', dayUtc)) * 3_600_000 + min * 60_000;
}
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
const gameId = (l: string, start: number, a: SimTeam, h: SimTeam) => `${l}-${ymd(start)}-${a.abbr}-${h.abbr}`.toLowerCase();

function weekly(l: SimLeague, week: number, slots: Slot[]): Game[] {
  const r = rng(`${l.id}:w${week}`);
  const ts = shuffle(l.teams, r);
  const out: Game[] = [];
  for (let i = 0; i + 1 < ts.length && i / 2 < slots.length; i += 2) {
    const s = slots[i / 2]!;
    const day = WEEK0 + week * 7 * DAY + s.day * DAY;
    const start = at(l.id, day, s.hour, s.min);
    out.push({ id: gameId(l.id, start, ts[i]!, ts[i + 1]!), league: l, away: ts[i]!, home: ts[i + 1]!, start });
  }
  return out;
}
function daily(l: SimLeague, day: number, min: number, max: number, times: [number, number][]): Game[] {
  const r = rng(`${l.id}:d${day}`);
  const n = min + Math.floor(r() * (max - min + 1));
  const ts = shuffle(l.teams, r);
  const out: Game[] = [];
  for (let g = 0; g < n; g++) {
    const [hh, mm] = times[Math.min(times.length - 1, Math.floor((g / n) * times.length))]!;
    const start = at(l.id, WEEK0 + day * DAY, hh, mm);
    out.push({ id: gameId(l.id, start, ts[2 * g]!, ts[2 * g + 1]!), league: l, away: ts[2 * g]!, home: ts[2 * g + 1]!, start });
  }
  return out;
}
const NFL_SLOTS: Slot[] = [{ day: 3, hour: 20, min: 15 }, { day: 6, hour: 20, min: 20 }, { day: 7, hour: 20, min: 15 }, ...Array.from({ length: 8 }, () => ({ day: 6, hour: 13, min: 0 })), ...Array.from({ length: 5 }, () => ({ day: 6, hour: 16, min: 25 }))];
const SOCCER_SLOTS: Slot[] = [{ day: 4, hour: 20, min: 0 }, { day: 5, hour: 12, min: 30 }, { day: 5, hour: 15, min: 0 }, { day: 5, hour: 15, min: 0 }, { day: 5, hour: 15, min: 0 }, { day: 5, hour: 17, min: 30 }, { day: 6, hour: 14, min: 0 }, { day: 6, hour: 14, min: 0 }, { day: 6, hour: 16, min: 30 }, { day: 7, hour: 20, min: 0 }];

/** preview only: one game always on the go in each of these leagues, so the live pages show every sport at any hour */
let SHOWCASE = false;
let showNow: () => number = Date.now;
const SHOWCASE_LEAGUES = ['nfl', 'nba', 'nhl', 'epl', 'laliga', 'lmp', 'bbl', 'fn', 'ncaab'];
function showcase(from: number, to: number): Game[] {
  const out: Game[] = [];
  for (const id of SHOWCASE_LEAGUES) {
    const l = LEAGUES.find((x) => x.id === id);
    if (!l) continue;
    const m = MODELS[l.sport];
    // back to back: the next starts as the last one ends, staggered by league
    const len = lengthOf(m) + 10 * 60_000;
    const off = (rng(`sc:${id}`)() * len) | 0;
    // just the game on now and the one after it
    const last = Math.min(to, showNow() + len);
    for (let b = Math.floor((from - off) / len) - 1; b * len + off < last; b++) {
      const r = rng(`sc:${id}:${b}`);
      const ts = shuffle(l.teams, r);
      const start = b * len + off;
      out.push({ id: `${gameId(l.id, start, ts[0]!, ts[1]!)}-x${b}`, league: l, away: ts[0]!, home: ts[1]!, start });
    }
  }
  return out;
}
/** every game whose start falls between two moments */
function gamesBetween(from: number, to: number): Game[] {
  const out: Game[] = [];
  const w0 = Math.floor((from - WEEK0) / (7 * DAY)) - 1, w1 = Math.floor((to - WEEK0) / (7 * DAY));
  const d0 = Math.floor((from - WEEK0) / DAY) - 1, d1 = Math.floor((to - WEEK0) / DAY) + 1;
  for (const l of LEAGUES) {
    if (l.id === 'nfl') for (let w = w0; w <= w1; w++) out.push(...weekly(l, w, NFL_SLOTS));
    else if (l.sport === 'soccer') for (let w = w0; w <= w1; w++) out.push(...weekly(l, w, SOCCER_SLOTS));
    else if (l.id === 'nba') for (let d = d0; d <= d1; d++) out.push(...daily(l, d, 6, 11, [[19, 0], [19, 30], [20, 0], [21, 0], [22, 0], [22, 30]]));
    else if (l.id === 'nhl') for (let d = d0; d <= d1; d++) out.push(...daily(l, d, 5, 9, [[19, 0], [19, 0], [19, 30], [20, 0], [21, 0], [22, 0]]));
    else if (l.id === 'ncaab') for (let d = d0; d <= d1; d++) out.push(...daily(l, d, 4, 8, [[18, 0], [19, 0], [20, 0], [21, 0], [21, 30]]));
    else if (l.id === 'ncaaf') for (let w = w0; w <= w1; w++) out.push(...weekly(l, w, [{ day: 5, hour: 12, min: 0 }, { day: 5, hour: 15, min: 30 }, { day: 5, hour: 19, min: 0 }, { day: 5, hour: 20, min: 0 }, { day: 4, hour: 19, min: 30 }, { day: 1, hour: 20, min: 0 }, { day: 2, hour: 19, min: 0 }, { day: 3, hour: 20, min: 0 }]));
    else if (l.id === 'lmp') for (let d = d0; d <= d1; d++) out.push(...daily(l, d, 4, 5, [[19, 0], [19, 30], [20, 0]]));
    else if (l.id === 'bbl') for (let d = d0; d <= d1; d++) out.push(...daily(l, d, 1, 1, [[19, 15]]));
    else if (l.id === 'cs2') for (let d = d0; d <= d1; d++) out.push(...daily(l, d, 6, 7, [[10, 0], [11, 30], [13, 0], [14, 30], [16, 0], [17, 30], [19, 0], [20, 30]]));
    else if (l.id === 'fn') for (let w = w0; w <= w1; w++) out.push(...weekly(l, w, Array.from({ length: 10 }, (_, i) => ({ day: 5, hour: 18 + Math.floor((i * 25) / 60), min: (i * 25) % 60 }))));
  }
  if (SHOWCASE) out.push(...showcase(from, to));
  return out.filter((g) => g.start >= from && g.start < to).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}

// ------------------------------------------------------------------ how a game plays out (fixed by its id)
interface ScoreEvent { f: number; side: 0 | 1; pts: number }
function expected(m: SportModel, g: Game) {
  const d = g.home.rating - g.away.rating;
  if (m.goals) return { h: Math.max(0.3, m.base + d / 2 + m.homeEdge / 2), a: Math.max(0.3, m.base - d / 2 - m.homeEdge / 2) };
  return { h: m.base + (d + m.homeEdge) / 2, a: m.base - (d + m.homeEdge) / 2 };
}
const eventsCache = new Map<string, ScoreEvent[]>();
function scoreEvents(g: Game): ScoreEvent[] {
  const hit = eventsCache.get(g.id);
  if (hit) return hit;
  const sport = g.league.sport, m = MODELS[sport], e = expected(m, g), r = rng(`play:${g.id}`);
  const ev: ScoreEvent[] = [];
  if (m.duel === 'maps') {
    const p = duelP(m, g.home.rating - g.away.rating);
    let h = 0, a = 0;
    for (let k = 0; k < 3 && h < 2 && a < 2; k++) {
      const side = (r() < p ? 0 : 1) as 0 | 1;
      side === 0 ? h++ : a++;
      ev.push({ f: (k + 1) / 3 - (k === 2 ? 0 : 0.0001), side, pts: 1 });
    }
    // a 2-0 finishes after the second map
    if (ev.length === 2) ev[1]!.f = 1;
  } else if (m.duel === 'mma') {
    const p = duelP(m, g.home.rating - g.away.rating);
    const side = (r() < p ? 0 : 1) as 0 | 1;
    ev.push({ f: r() < 0.5 ? 0.15 + r() * 0.8 : 1, side, pts: 1 });
  } else if (sport === 'cricket') {
    // the away side bats first, then the home side chases
    for (const side of [1, 0] as const) {
      const mean = (side === 0 ? e.h : e.a) / 20, sd = 22 / Math.sqrt(20);
      for (let i = 0; i < 20; i++) {
        const pts = Math.max(0, Math.round(mean + (r() + r() + r() - 1.5) * 2 * sd * 1.15));
        if (pts) ev.push({ f: (side === 1 ? 0 : 0.5) + (i + 0.5) / 40, side, pts });
      }
    }
  } else if (sport === 'football') {
    for (let i = 0; i < 24; i++) {
      const side = (i % 2) as 0 | 1;
      const per = (side === 0 ? e.h : e.a) / 12;
      const fg = 0.17, td = Math.max(0.04, (per - 3 * fg) / 7);
      const x = r();
      if (x < td) ev.push({ f: (i + 0.5) / 24, side, pts: 7 });
      else if (x < td + fg) ev.push({ f: (i + 0.5) / 24, side, pts: 3 });
    }
  } else if (sport === 'basketball') {
    const slices = 96, sd = 8.5 / Math.sqrt(slices);
    for (let i = 0; i < slices; i++)
      for (const side of [0, 1] as const) {
        const mean = (side === 0 ? e.h : e.a) / slices;
        const pts = Math.max(0, Math.round(mean + (r() + r() + r() - 1.5) * 2 * sd * 1.15));
        if (pts) ev.push({ f: (i + 0.5) / slices, side, pts });
      }
  } else {
    for (const side of [0, 1] as const) {
      const l = side === 0 ? e.h : e.a;
      // Poisson by inversion
      let k = 0, p = Math.exp(-l), s = p;
      const u = r();
      while (u > s && k < 12) {
        k++;
        p = (p * l) / k;
        s += p;
      }
      for (let i = 0; i < k; i++) ev.push({ f: 0.01 + r() * 0.98, side, pts: 1 });
    }
  }
  ev.sort((a, b) => a.f - b.f);
  // no ties except in soccer: one more score in overtime decides it
  if (!m.draws && !m.duel) {
    const h = sum(ev.filter((x) => x.side === 0).map((x) => x.pts)), a = sum(ev.filter((x) => x.side === 1).map((x) => x.pts));
    if (h === a) ev.push({ f: 1, side: r() < e.h / (e.h + e.a) ? 0 : 1, pts: sport === 'football' ? 3 : sport === 'basketball' ? 2 + Math.round(r() * 6) : sport === 'cricket' ? 1 + Math.round(r() * 4) : 1 });
  }
  eventsCache.set(g.id, ev);
  if (eventsCache.size > 5000) eventsCache.delete(eventsCache.keys().next().value!);
  return ev;
}
function scoreAt(g: Game, f: number, final = false) {
  let h = 0, a = 0;
  for (const e of scoreEvents(g)) if (final || e.f < f) (e.side === 0 ? (h += e.pts) : (a += e.pts));
  return { home: h, away: a };
}

// ------------------------------------------------------------------ prices
interface Lines { win: number[]; spread?: { line: number; p: number }; total?: { line: number; pOver: number }; btts?: number }
function linesAt(g: Game, now: number, f: number, score: { home: number; away: number }): Lines {
  const sport = g.league.sport, m = MODELS[sport], e = expected(m, g);
  const left = Math.max(0.0001, 1 - f);
  // before the start the market drifts a little; once live, the score does the moving
  const drift = f > 0 ? 0 : (wobble(`px:${g.id}`, now) + 0.35 * wobble(`px2:${g.id}`, now, 40 * 60_000) + 0.12 * wobble(`px3:${g.id}`, now, 10 * 60_000)) * (m.goals ? 0.08 : 1.2);
  if (m.duel) {
    const p0 = duelP(m, g.home.rating - g.away.rating + (f > 0 ? 0 : (wobble(`px:${g.id}`, now) + 0.3 * wobble(`px2:${g.id}`, now, 40 * 60_000)) * 0.05));
    if (m.duel === 'mma') return { win: [p0, 1 - p0] };
    // best of three: what's left of the series from here
    const h = score.home, a = score.away;
    const pSeries = h >= 2 ? 1 : a >= 2 ? 0 : h === 1 && a === 1 ? p0 : h === 1 ? 1 - (1 - p0) ** 2 : a === 1 ? p0 ** 2 : p0 * p0 + 2 * p0 * p0 * (1 - p0);
    const p20 = h + a === 0 ? p0 * p0 : h === 1 && a === 0 ? p0 : 0;
    const p02 = h + a === 0 ? (1 - p0) ** 2 : a === 1 && h === 0 ? 1 - p0 : 0;
    const fav = pSeries >= 0.5;
    return { win: [pSeries, 1 - pSeries], spread: { line: fav ? -1.5 : 1.5, p: fav ? p20 : 1 - p02 }, total: { line: 2.5, pOver: 1 - p20 - p02 } };
  }
  if (!m.goals) {
    const mean = (e.h - e.a + drift) * left + (score.home - score.away);
    const sd = m.sd * Math.sqrt(left);
    const pHome = phi(mean / sd);
    const sLine = -(Math.floor(mean) + 0.5);
    const pCover = phi((mean + sLine) / sd);
    const expTot = (e.h + e.a) * left + score.home + score.away;
    const tLine = Math.floor(expTot + (f > 0 ? 0 : drift * 0.6)) + 0.5;
    const pOver = 1 - phi((tLine - expTot) / (m.sd * 1.05 * Math.sqrt(left)));
    return { win: [pHome, 1 - pHome], spread: { line: sLine, p: pCover }, total: { line: tLine, pOver } };
  }
  const k = Math.exp(drift);
  const grid = goalGrid(e.h * k * left, (e.a / k) * left, score.home, score.away);
  const pH = sum(grid.filter((c) => c.h > c.a).map((c) => c.p)), pA = sum(grid.filter((c) => c.h < c.a).map((c) => c.p)), pD = 1 - pH - pA;
  const goals = score.home + score.away;
  // the total line sits where the goals still to come are expected to land it
  const overAt = (ln: number) => sum(grid.filter((c) => c.h + c.a > ln).map((c) => c.p));
  let tLine = 2.5;
  if (f > 0 || sport !== 'soccer') {
    const mid = Math.floor(goals + (e.h + e.a) * left) + 0.5;
    tLine = [mid - 1, mid, mid + 1].filter((x) => x > goals).sort((x, y) => Math.abs(overAt(x) - 0.5) - Math.abs(overAt(y) - 0.5))[0] ?? goals + 0.5;
  }
  const pOver = overAt(tLine);
  if (sport === 'soccer') {
    const btts = sum(grid.filter((c) => c.h > 0 && c.a > 0).map((c) => c.p));
    return { win: [pH, pD, pA], total: { line: tLine, pOver }, btts };
  }
  // hockey: a tie goes to overtime, split by strength; the puck line is ±1.5 with the favourite giving it
  const ot = e.h / (e.h + e.a);
  const fav = pH + pD * ot >= 0.5;
  const pCover = fav ? sum(grid.filter((c) => c.h - c.a >= 2).map((c) => c.p)) : sum(grid.filter((c) => c.h - c.a >= -1).map((c) => c.p));
  return { win: [pH + pD * ot, pA + pD * (1 - ot)], spread: { line: fav ? -1.5 : 1.5, p: pCover }, total: { line: tLine, pOver } };
}

function marketsOf(g: Game, l: Lines, suspended: boolean): FeedMarket[] {
  const sport = g.league.sport;
  const H = g.home, A = g.away;
  const out: FeedMarket[] = [];
  const two = (id: MarketId, name: string, labels: [string, string], pFirst: number, lines?: [number, number]): FeedMarket => {
    const [a, b] = priced([pFirst, 1 - pFirst]);
    const sides = id === 'total' ? ['o', 'u'] : id === 'btts' ? ['y', 'n'] : ['h', 'a'];
    return {
      id, name, suspended,
      outcomes: [
        { id: `${id}:${sides[0]}`, label: labels[0], ...(lines ? { line: lines[0] } : {}), ...a! },
        { id: `${id}:${sides[1]}`, label: labels[1], ...(lines ? { line: lines[1] } : {}), ...b! },
      ],
    };
  };
  if (sport === 'soccer') {
    const [h, d, a] = priced(l.win);
    out.push({ id: '1x2', name: 'Match result', suspended, outcomes: [{ id: '1x2:h', label: H.short, ...h! }, { id: '1x2:d', label: 'Draw', ...d! }, { id: '1x2:a', label: A.short, ...a! }] });
  } else out.push(two('ml', sport === 'mma' ? 'Fight winner' : sport === 'esports' ? 'Match winner' : 'Moneyline', [H.short, A.short], l.win[0]!));
  const SPREAD_NAME: Partial<Record<SportId, string>> = { hockey: 'Puck line', baseball: 'Run line', esports: 'Map handicap' };
  const TOTAL_NAME: Partial<Record<SportId, string>> = { soccer: 'Total goals', baseball: 'Total runs', cricket: 'Total runs', esports: 'Total maps' };
  if (l.spread && sport !== 'cricket') out.push(two('spread', SPREAD_NAME[sport] ?? 'Spread', [H.short, A.short], l.spread.p, [l.spread.line, -l.spread.line]));
  if (l.total) out.push(two('total', TOTAL_NAME[sport] ?? 'Total', ['Over', 'Under'], l.total.pOver, [l.total.line, l.total.line]));
  if (l.btts !== undefined) out.push(two('btts', 'Both teams to score', ['Yes', 'No'], l.btts));
  return out;
}

// ------------------------------------------------------------------ the feed
const teamOut = (t: SimTeam): FeedTeam => ({ id: t.id, name: t.name, short: t.short, abbr: t.abbr, color: t.color });

function fixtureOf(g: Game, now: number): FeedFixture {
  const m = MODELS[g.league.sport];
  const end = g.start + lengthOf(m);
  const base = { id: g.id, sport: g.league.sport, league: g.league.id, leagueName: g.league.name, start: g.start, home: teamOut(g.home), away: teamOut(g.away) };
  if (now < g.start) {
    const l = linesAt(g, now, 0, { home: 0, away: 0 });
    const was = linesAt(g, now - 6 * 3_600_000, 0, { home: 0, away: 0 });
    return { ...base, status: 'upcoming', chance: l.win, move: l.win[0]! - was.win[0]!, markets: marketsOf(g, l, false) };
  }
  if (now >= end) {
    const s = scoreAt(g, 1, true);
    const ot = !m.duel && scoreEvents(g).some((e) => e.f === 1);
    const win = m.draws && s.home === s.away ? [0, 1, 0] : s.home > s.away ? (m.draws ? [1, 0, 0] : [1, 0]) : m.draws ? [0, 0, 1] : [0, 1];
    const fin = m.duel === 'mma' ? (scoreEvents(g)[0]!.f < 1 ? `Final · R${Math.min(3, Math.floor(scoreEvents(g)[0]!.f * 3) + 1)} finish` : 'Final · Decision') : ot ? (g.league.sport === 'baseball' ? 'Final/10' : 'Final/OT') : 'Final';
    const half = scoreAt(g, 0.5);
    return { ...base, status: 'final', half, clock: fin, ...(m.duel === 'mma' ? {} : { score: s }), chance: win, markets: [] };
  }
  const c = gameClock(m, g.league.sport, g.start, now);
  const s = scoreAt(g, c.f);
  // the book pulls its prices for a minute after every score
  const wallOf = (f: number) => g.start + f * sum(m.wall) * 60_000 + m.breaks.slice(0, Math.min(m.breaks.length, Math.floor(f * m.wall.length))).reduce((a, b) => a + b, 0) * 60_000;
  const lastScore = scoreEvents(g).filter((e) => e.f < c.f).at(-1);
  // basketball and cricket score all the time, so only the other sports pause after a score
  const suspended = g.league.sport !== 'basketball' && g.league.sport !== 'cricket' && !!lastScore && now - wallOf(lastScore.f) < 60_000;
  const l = linesAt(g, now, c.f, s);
  const pre = linesAt(g, g.start - 1, 0, { home: 0, away: 0 });
  return { ...base, status: 'live', clock: c.clock, progress: c.f, ...(m.duel === 'mma' ? {} : { score: s }), chance: l.win, move: l.win[0]! - pre.win[0]!, markets: marketsOf(g, l, suspended) };
}


/** every market a game's page shows, built from the same model as the main prices */
// ------------------------------------------------------------------ more markets: corners, cards, periods, players
const PLAYER_FUTURE: Record<string, string> = { basketball: 'MVP', football: 'MVP', hockey: 'Top goalscorer', baseball: 'MVP', soccer: 'Top goalscorer' };
const slugOf = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '_');
// invented players (the live feed brings the real squads): a name and a position, the same every time for a team
const FIRST = ['Nico', 'Viktor', 'Cormac', 'Andre', 'Owen', 'Luca', 'Mateo', 'Jonas', 'Theo', 'Rafael', 'Elias', 'Kai', 'Marcus', 'Dante', 'Isaac', 'Felix', 'Hugo', 'Tobias', 'Jalen', 'Darius', 'Malik', 'Tyrese', 'Brandon', 'Caleb'];
const LAST = ['Kowal', 'Pryce', 'Drago', 'Jarvik', 'Oakes', 'Imre', 'Varga', 'Lindgren', 'Moreau', 'Castell', 'Brandt', 'Okafor', 'Reyes', 'Hale', 'Novak', 'Sterling', 'Ward', 'Quinn', 'Mercer', 'Barlow', 'Hayes', 'Foster', 'Graves', 'Coleman'];
const POS: Record<string, string[]> = { soccer: ['FW', 'FW', 'MF', 'MF', 'FW', 'MF'], basketball: ['G', 'F', 'C', 'G', 'F', 'G'], football: ['QB', 'RB', 'WR', 'WR', 'TE', 'RB'], hockey: ['C', 'LW', 'RW', 'D', 'C', 'RW'], baseball: ['SP', 'SP', '1B', 'SS', 'CF', 'RF'] };
function playersOf(t: SimTeam, sport: string) {
  const r = rng(`squad:${t.abbr}:${sport}`);
  const used = new Set<string>();
  return (POS[sport] ?? POS.soccer!).map((pos) => {
    let n = '';
    do n = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
    while (used.has(n));
    used.add(n);
    return { name: n, pos };
  });
}
type Mk = (id: string, kind: string, name: string, outs: { side: string; label: string; p: number; line?: number }[]) => FeedMarket;
function extraGroups(g: Game, sport: string, f: number, left: number, live: boolean, mk: Mk): FeedDetail['groups'] {
  const H = g.home, A = g.away;
  const r = rng(`props:${g.id}`);
  const edge = Math.max(0.15, Math.min(0.85, 0.5 + (H.rating - A.rating) * 0.08));
  const out: FeedDetail['groups'] = [];
  const ou = (id: string, name: string, lines: number[], mean: number, sd: number, unit: string) =>
    lines.map((ln) => {
      const po = 1 - phi((ln - mean) / sd);
      return { ...mk(`${id}${ln}`.replace('.', '_'), 'prop', name, [{ side: 'o', label: 'Over', p: po, line: ln }, { side: 'u', label: 'Under', p: 1 - po, line: ln }]), ladder: id, shape: 'ou' as const, unit } as FeedMarket;
    });
  const yn = (id: string, name: string, p: number) => ({ ...mk(id, 'prop', name, [{ side: 'y', label: 'Yes', p }, { side: 'n', label: 'No', p: 1 - p }]), shape: 'ou' as const });
  const sides = (id: string, name: string, ps: [string, string, number][]) => ({ ...mk(id, 'prop', name, ps.map(([side, label, p]) => ({ side, label, p }))), shape: 'sides' as const });
  const scorers = (id: string, name: string, base: number, withNone: boolean) => {
    const ps = [...playersOf(H, sport).map((x, i) => ({ ...x, t: H, w: (x.pos === 'FW' || x.pos === 'C' || x.pos === 'RB' || x.pos === 'WR' || x.pos === 'LW' ? 1.6 : 0.8) * (1 - i * 0.08) * (0.5 + edge) })), ...playersOf(A, sport).map((x, i) => ({ ...x, t: A, w: (x.pos === 'FW' || x.pos === 'C' || x.pos === 'RB' || x.pos === 'WR' || x.pos === 'LW' ? 1.6 : 0.8) * (1 - i * 0.08) * (1.5 - edge) }))];
    const tot = ps.reduce((a, x) => a + x.w, 0);
    const outs = ps.map((x, i) => ({ side: `p${i}`, label: `${x.name} · ${x.t.abbr} ${x.pos}`, p: Math.min(0.7, (x.w / tot) * base) })).sort((a, b) => b.p - a.p);
    if (withNone) outs.push({ side: 'none', label: 'No scorer', p: Math.max(0.04, 1 - base) * 0.4 });
    return { ...mk(id, 'prop', name, outs), shape: 'list' as const };
  };
  const wobble = () => 0.9 + r() * 0.2;
  if (sport === 'soccer') {
    out.push({ id: 'corners', name: 'Corners', markets: [...ou('cor', 'Total corners', [7.5, 8.5, 9.5, 10.5, 11.5], 9.6 * left + (live ? 9.6 * (1 - left) * wobble() : 0), 2.8 * Math.sqrt(left + 0.05), 'corners'), sides('cmost', 'Most corners', [['h', H.short, edge * 0.9], ['d', 'Tie', 0.12], ['a', A.short, (1 - edge) * 0.9]]), ...ou('cor1h', '1st half corners', [3.5, 4.5, 5.5], 4.6 * Math.max(0.05, 1 - f * 2), 1.9, 'corners')] });
    out.push({ id: 'cards', name: 'Cards', markets: [...ou('crd', 'Total cards', [2.5, 3.5, 4.5, 5.5], 4.1 * left + (live ? 4.1 * (1 - left) * wobble() : 0), 1.7 * Math.sqrt(left + 0.05), 'cards'), yn('red', 'A red card shown', 0.13 * left + 0.01), sides('cmore', 'Most cards', [['h', H.short, 1 - edge], ['d', 'Tie', 0.22], ['a', A.short, edge]])] });
    out.push({ id: 'props', name: 'Player props', markets: [scorers('ags', 'Anytime goalscorer', 2.6 * left, false), scorers('fgs', 'First goalscorer', 0.92, true)] });
  } else if (sport === 'basketball') {
    const qd = (H.rating - A.rating) * 0.25;
    out.push({ id: 'quarters', name: 'Quarters', markets: [sides('q1', '1st quarter winner', [['h', H.short, phi(qd / 6)], ['a', A.short, 1 - phi(qd / 6)]]), ...ou('q1t', '1st quarter total', [52.5, 55.5, 58.5], 56 * wobble(), 6, 'points'), sides('r20', 'Race to 20 points', [['h', H.short, edge], ['a', A.short, 1 - edge]])] });
    // five a side, each with points, rebounds, assists, threes and the three added up; a line ladder around their average
    const pp = [...playersOf(H, sport).slice(0, 5).map((x) => ({ ...x, t: H, side: 'home' as const })), ...playersOf(A, sport).slice(0, 5).map((x) => ({ ...x, t: A, side: 'away' as const }))];
    const AVG: [string, string, number[], number][] = [['Points', 'points', [26, 21, 17, 12, 9], 6], ['Rebounds', 'rebounds', [6, 5, 9, 4, 7], 2.4], ['Assists', 'assists', [7, 5, 3, 4, 2], 2], ['Threes', 'threes', [3, 2, 1, 2, 1], 1.2]];
    out.push({ id: 'props', name: 'Player props', markets: pp.flatMap((x, i) => {
      const stats = AVG.map(([stat, unit, avgs, sd]) => [stat, unit, avgs[i % 5]! * wobble(), sd] as [string, string, number, number]);
      stats.push(['Points + Rebounds + Assists', 'pra', stats.slice(0, 3).reduce((a, y) => a + y[2], 0), 7]);
      return stats.flatMap(([stat, unit, avg, sd], j) => {
        const base = Math.max(0.5, Math.floor(avg) + 0.5);
        const lines = [base - 2, base - 1, base, base + 1, base + 2].filter((ln) => ln > 0);
        const last = Array.from({ length: 5 }, () => Math.max(0, Math.round(avg + (r() - 0.5) * sd * 2.4)));
        return ou(`pp${i}_${j}_`, `${x.name} ${unit}`, lines, avg, sd, unit).map((mm) => ({ ...mm, name: `${x.name} · ${x.t.abbr} ${unit}`, stat, player: { name: x.name, side: x.side, pos: x.pos, last } }));
      });
    }) });
  } else if (sport === 'football') {
    out.push({ id: 'quarters', name: 'Quarters', markets: [sides('q1', '1st quarter winner', [['h', H.short, edge * 0.8], ['d', 'Tie', 0.22], ['a', A.short, (1 - edge) * 0.8]]), ...ou('q1t', '1st quarter total', [7.5, 9.5, 10.5], 9.5 * wobble(), 5, 'points'), sides('fts', 'First to score', [['h', H.short, edge], ['a', A.short, 1 - edge]])] });
    const qb = (t: SimTeam) => playersOf(t, sport).find((x) => x.pos === 'QB')!;
    out.push({ id: 'props', name: 'Player props', markets: [scorers('atd', 'Anytime touchdown scorer', 4.8 * left, false), ...ou('py_h', `${qb(H).name} · ${H.abbr} passing yards`, [224.5, 244.5, 264.5], 246 * wobble(), 45, 'yards'), ...ou('py_a', `${qb(A).name} · ${A.abbr} passing yards`, [214.5, 234.5, 254.5], 232 * wobble(), 45, 'yards')] });
  } else if (sport === 'hockey') {
    out.push({ id: 'periods', name: 'Periods', markets: [sides('p1', '1st period result', [['h', H.short, edge * 0.62], ['d', 'Draw', 0.38], ['a', A.short, (1 - edge) * 0.62]]), ...ou('p1t', '1st period goals', [0.5, 1.5, 2.5], 1.8 * wobble(), 1.2, 'goals'), yn('btts', 'Both teams score', 0.64)] });
    out.push({ id: 'props', name: 'Player props', markets: [scorers('ags', 'Anytime goalscorer', 5.6 * left, false)] });
  } else if (sport === 'baseball') {
    out.push({ id: 'innings', name: 'Innings', markets: [sides('f5', 'First 5 innings', [['h', H.short, edge * 0.85], ['d', 'Tie', 0.15], ['a', A.short, (1 - edge) * 0.85]]), yn('r1', 'A run in the 1st inning', 0.48), ...ou('f5t', 'First 5 innings runs', [3.5, 4.5, 5.5], 4.6 * wobble(), 2, 'runs')] });
    const sp = (t: SimTeam) => playersOf(t, sport)[0]!;
    out.push({ id: 'props', name: 'Player props', markets: [...ou('k_h', `${sp(H).name} · ${H.abbr} strikeouts`, [4.5, 5.5, 6.5], 5.8 * wobble(), 1.8, 'strikeouts'), ...ou('k_a', `${sp(A).name} · ${A.abbr} strikeouts`, [4.5, 5.5, 6.5], 5.4 * wobble(), 1.8, 'strikeouts')] });
  }
  return out;
}
function detailOf(g: Game, now: number): FeedDetail {
  const sport = g.league.sport, m = MODELS[sport], e = expected(m, g);
  const fx = fixtureOf(g, now);
  const live = fx.status === 'live', fin = fx.status === 'final';
  const f = live ? gameClock(m, sport, g.start, now).f : 0;
  const score = fx.score ?? { home: 0, away: 0 };
  const left = Math.max(0.0001, 1 - f);
  const H = g.home, A = g.away;
  const susp = fx.markets[0]?.suspended ?? false;
  const mk = (id: string, kind: string, name: string, outs: { side: string; label: string; p: number; line?: number }[]): FeedMarket => {
    const pr = priced(outs.map((o) => o.p));
    return { id, kind, name, suspended: susp, outcomes: outs.map((o, i) => ({ id: `${id}:${o.side}`, label: o.label, ...(o.line !== undefined ? { line: o.line } : {}), ...pr[i]! })) };
  };
  const groups: FeedDetail['groups'] = [{ id: 'popular', name: 'Popular', markets: fx.markets }];
  if (!fin && !m.duel) {
    const lines: FeedMarket[] = [], team: FeedMarket[] = [], match: FeedMarket[] = [], half: FeedMarket[] = [];
    if (!m.goals) {
      const mean = (e.h - e.a) * left + (score.home - score.away), sd = m.sd * Math.sqrt(left);
      const expTot = (e.h + e.a) * left + score.home + score.away, sdT = m.sd * 1.05 * Math.sqrt(left);
      const main = -(Math.floor(mean) + 0.5), step = sport === 'basketball' ? 3 : sport === 'cricket' ? 10 : 3;
      for (const d of [-2, -1, 1, 2]) {
        const ln = main + d * step;
        lines.push({ ...mk(`as${ln}`.replace('.', '_'), 'alt_spread', `Alternate spread ${ln > 0 ? '+' : ''}${ln}`, [{ side: 'h', label: H.short, p: phi((mean + ln) / sd), line: ln }, { side: 'a', label: A.short, p: 1 - phi((mean + ln) / sd), line: -ln }]), ladder: 'spread' });
      }
      const tmain = Math.floor(expTot) + 0.5, tstep = sport === 'basketball' ? 5 : sport === 'cricket' ? 15 : 3;
      for (const d of [-2, -1, 1, 2]) {
        const ln = tmain + d * tstep, po = 1 - phi((ln - expTot) / sdT);
        lines.push({ ...mk(`at${ln}`.replace('.', '_'), 'alt_total', `Total points`, [{ side: 'o', label: 'Over', p: po, line: ln }, { side: 'u', label: 'Under', p: 1 - po, line: ln }]), ladder: 'total' });
      }
      for (const [side, t, ex, sc] of [['h', H, e.h, score.home], ['a', A, e.a, score.away]] as const) {
        const exp2 = ex * left + sc, ln = Math.floor(exp2) + 0.5, po = 1 - phi((ln - exp2) / (m.sd * 0.75 * Math.sqrt(left)));
        team.push(mk(`tt${side}`, `tt_${side}`, `${t.name} total`, [{ side: 'o', label: 'Over', p: po, line: ln }, { side: 'u', label: 'Under', p: 1 - po, line: ln }]));
      }
      if (f < 0.5 && sport !== 'cricket') {
        const hm = (e.h - e.a) * 0.5 * (1 - f * 2) + (score.home - score.away), hsd = m.sd * Math.sqrt(0.5 * (1 - f * 2) + 0.0001);
        half.push(mk('h1', 'h1', '1st half winner', [{ side: 'h', label: H.short, p: phi(hm / hsd) }, { side: 'a', label: A.short, p: 1 - phi(hm / hsd) }]));
        const ht = (e.h + e.a) * 0.5 * (1 - f * 2) + score.home + score.away, hl = Math.floor(ht) + 0.5, hpo = 1 - phi((hl - ht) / (m.sd * 0.75 * Math.sqrt(0.5)));
        half.push(mk('h1t', 'h1_total', '1st half total', [{ side: 'o', label: 'Over', p: hpo, line: hl }, { side: 'u', label: 'Under', p: 1 - hpo, line: hl }]));
      }
    } else {
      const grid = goalGrid(e.h * left, e.a * left, score.home, score.away);
      const P = (fn: (c: { h: number; a: number }) => boolean) => sum(grid.filter(fn).map((c) => c.p));
      const goals = score.home + score.away, unit = sport === 'soccer' ? 'goals' : 'runs';
      for (let ln = Math.max(0.5, goals + 0.5); ln <= goals + (sport === 'baseball' ? 6.5 : 4.5); ln += 1) {
        const po = P((c) => c.h + c.a > ln);
        if (po < 0.04 || po > 0.96) continue;
        lines.push({ ...mk(`at${ln}`.replace('.', '_'), 'alt_total', `Total ${unit}`, [{ side: 'o', label: 'Over', p: po, line: ln }, { side: 'u', label: 'Under', p: 1 - po, line: ln }]), ladder: 'total' });
      }
      if (sport !== 'soccer')
        for (const ln of [-2.5, 2.5]) {
          const ph = P((c) => c.h - c.a + ln > 0);
          lines.push(mk(`as${ln}`.replace('.', '_'), 'alt_spread', `${sport === 'hockey' ? 'Puck' : 'Run'} line ${ln > 0 ? '+' : ''}${ln}`, [{ side: 'h', label: H.short, p: ph, line: ln }, { side: 'a', label: A.short, p: 1 - ph, line: -ln }]));
        }
      for (const [side, t] of [['h', H], ['a', A]] as const) {
        const own = (c: { h: number; a: number }) => (side === 'h' ? c.h : c.a);
        const base = side === 'h' ? score.home : score.away;
        const ln = base + (sport === 'baseball' ? 3.5 : sport === 'hockey' ? 2.5 : 0.5) - (sport === 'soccer' ? 0 : 0);
        const po = P((c) => own(c) > ln);
        team.push(mk(`tt${side}`, `tt_${side}`, `${t.name} ${sport === 'soccer' ? 'to score' : 'total'}`, [{ side: 'o', label: sport === 'soccer' ? 'Yes' : 'Over', p: po, line: ln }, { side: 'u', label: sport === 'soccer' ? 'No' : 'Under', p: 1 - po, line: ln }]));
      }
      if (sport === 'soccer') {
        const pH = P((c) => c.h > c.a), pD = P((c) => c.h === c.a), pA = 1 - pH - pD;
        match.push(mk('dc', 'dc', 'Double chance', [{ side: '1x', label: `${H.short} or draw`, p: pH + pD }, { side: '12', label: `${H.short} or ${A.short}`, p: pH + pA }, { side: 'x2', label: `Draw or ${A.short}`, p: pD + pA }].map((o) => ({ ...o, p: o.p / 2 }))));
        match.push(mk('dnb', 'dnb', 'Draw no bet', [{ side: 'h', label: H.short, p: pH / (pH + pA) }, { side: 'a', label: A.short, p: pA / (pH + pA) }]));
        const cs = grid.filter((c) => c.h <= score.home + 4 && c.a <= score.away + 4).sort((x, y) => y.p - x.p).slice(0, 12);
        match.push(mk('cs', 'cs', 'Correct score', cs.map((c) => ({ side: `${c.h}-${c.a}`, label: `${c.h}-${c.a}`, p: c.p }))));
        if (f < 0.5) {
          const hg = goalGrid(e.h * 0.45 * (1 - f * 2), e.a * 0.45 * (1 - f * 2), score.home, score.away);
          const q = (fn: (c: { h: number; a: number }) => boolean) => sum(hg.filter(fn).map((c) => c.p));
          half.push(mk('h1', 'h1', '1st half result', [{ side: 'h', label: H.short, p: q((c) => c.h > c.a) }, { side: 'd', label: 'Draw', p: q((c) => c.h === c.a) }, { side: 'a', label: A.short, p: q((c) => c.h < c.a) }]));
          const po = q((c) => c.h + c.a > score.home + score.away + 0.5);
          half.push(mk('h1t', 'h1_total', '1st half goals', [{ side: 'o', label: 'Over', p: po, line: score.home + score.away + 0.5 }, { side: 'u', label: 'Under', p: 1 - po, line: score.home + score.away + 0.5 }]));
        }
      }
    }
    extraGroups(g, sport, f, left, live, mk).forEach((x) => groups.push(x));
    if (lines.length) groups.splice(1, 0, { id: 'lines', name: sport === 'soccer' ? 'Goals' : 'Lines', markets: lines });
    if (team.length) groups.push({ id: 'team', name: 'Team totals', markets: team });
    if (match.length) groups.push({ id: 'match', name: 'Match', markets: match });
    if (half.length) groups.push({ id: 'half', name: 'Halves', markets: half });
  } else if (!fin && m.duel === 'maps') {
    const p0 = duelP(m, g.home.rating - g.away.rating);
    groups.push({ id: 'match', name: 'Maps', markets: [mk('cs', 'cs', 'Correct score', [{ side: '2-0', label: `${H.short} 2-0`, p: p0 * p0 }, { side: '2-1', label: `${H.short} 2-1`, p: 2 * p0 * p0 * (1 - p0) }, { side: '1-2', label: `${A.short} 2-1`, p: 2 * p0 * (1 - p0) ** 2 }, { side: '0-2', label: `${A.short} 2-0`, p: (1 - p0) ** 2 }])] });
  }
  // form and meetings: replayed from the same model, so the strong side usually has the better run
  const r = rng(`hist:${g.id.split('-').slice(0, 1).join('')}:${[H.abbr, A.abbr].sort().join('')}`);
  const res = (pw: number, pd = m.draws ? 0.25 : 0): 'W' | 'D' | 'L' => { const x = r(); return x < pd ? 'D' : x < pd + (1 - pd) * pw ? 'W' : 'L'; };
  const strength = (t: SimTeam) => 1 / (1 + Math.exp(-t.rating / (m.goals ? 0.35 : m.sd / 2)));
  const form = { home: Array.from({ length: 5 }, () => res(strength(H))), away: Array.from({ length: 5 }, () => res(strength(A))) };
  const h2h = m.duel === 'mma' ? [] : Array.from({ length: 5 }, (_, i) => {
    const homeFirst = i % 2 === 0, t1 = homeFirst ? H : A, t2 = homeFirst ? A : H;
    const base = m.duel ? 1 : m.base;
    const d = t1.rating - t2.rating;
    const pois = (l: number) => { let k = 0, p = Math.exp(-l), acc = p; const u = r(); while (u > acc && k < 15) { k++; p = (p * l) / k; acc += p; } return k; };
    const s1 = m.duel ? (r() < duelP(m, d) ? 2 : Math.floor(r() * 2)) : m.goals ? pois(Math.max(0.3, base + d / 2)) : Math.round(base + d / 2 + (r() - 0.5) * m.sd * 1.6);
    let s2 = m.duel ? (s1 === 2 ? Math.floor(r() * 2) : 2) : m.goals ? pois(Math.max(0.3, base - d / 2)) : Math.round(base - d / 2 + (r() - 0.5) * m.sd * 1.6);
    if (!m.draws && !m.duel && s1 === s2) s2 += 1;
    return { at: g.start - (i + 1) * (sport === 'football' || sport === 'soccer' ? 180 : 60) * DAY * (0.8 + r() * 0.4), home: t1.name, away: t2.name, hs: s1, as: s2 };
  });
  const per = (t: SimTeam, k: number) => Math.round((m.goals ? m.base + t.rating / 2 : m.base + t.rating / 2) * k * 10) / 10;
  const stats: FeedDetail['stats'] = m.duel
    ? []
    : [
        { label: sport === 'soccer' ? 'Goals per game' : sport === 'baseball' ? 'Runs per game' : 'Points per game', home: String(per(H, 1)), away: String(per(A, 1)), hv: per(H, 1), av: per(A, 1) },
        { label: sport === 'soccer' ? 'Goals conceded' : 'Allowed per game', home: String(per({ ...H, rating: -H.rating }, 1)), away: String(per({ ...A, rating: -A.rating }, 1)), hv: per({ ...H, rating: -H.rating }, 1), av: per({ ...A, rating: -A.rating }, 1) },
        { label: 'Wins in last 5', home: String(form.home.filter((x) => x === 'W').length), away: String(form.away.filter((x) => x === 'W').length), hv: form.home.filter((x) => x === 'W').length, av: form.away.filter((x) => x === 'W').length },
      ];
  // the scores so far, each with the clock it came on
  const timeline: FeedDetail['timeline'] = [];
  if (live || fin) {
    const playTotal = sum(m.wall), done = fin ? 1 : f;
    let hs = 0, as = 0;
    for (const ev of scoreEvents(g)) {
      if (ev.f > done || (!fin && ev.f >= done)) break;
      ev.side === 0 ? (hs += ev.pts) : (as += ev.pts);
      // the wall time this happened, back to a clock reading
      let wall = ev.f * playTotal, acc = 0;
      for (let i = 0; i < m.wall.length && i < Math.floor(ev.f * m.wall.length); i++) acc += m.breaks[i] ?? 0;
      wall += acc;
      const at = ev.f >= 1 ? (sport === 'baseball' ? 'Extra' : 'OT') : gameClock(m, sport, 0, wall * 60_000 + 1).clock;
      timeline.push({ at, side: ev.side === 0 ? 'home' : 'away', pts: ev.pts, score: `${hs}-${as}` });
    }
  }
  return { groups, form, h2h, stats, timeline: timeline.reverse().slice(0, sport === 'basketball' || sport === 'cricket' ? 8 : 20) };
}

const leagueById = new Map(LEAGUES.map((l) => [l.id, l]));
/** one showcase game by its block number: any block, past or future, so a bet on one always finds its game to settle */
function showcaseGame(id: string, b: number): Game | null {
  const l = LEAGUES.find((x) => x.id === id);
  if (!l || !SHOWCASE_LEAGUES.includes(id)) return null;
  const len = lengthOf(MODELS[l.sport]) + 10 * 60_000;
  const off = (rng(`sc:${id}`)() * len) | 0;
  const ts = shuffle(l.teams, rng(`sc:${id}:${b}`));
  const start = b * len + off;
  return { id: `${gameId(l.id, start, ts[0]!, ts[1]!)}-x${b}`, league: l, away: ts[0]!, home: ts[1]!, start };
}
function gameOf(id: string): Game | null {
  const sc = /-x(-?\d+)$/.exec(id);
  if (sc) {
    const g = showcaseGame(id.split('-')[0]!, Number(sc[1]));
    return g && g.id === id ? g : null;
  }
  const [lid, day, aa, ha] = id.split('-');
  const l = leagueById.get(lid ?? '');
  if (!l || !day || !/^\d{8}$/.test(day)) return null;
  const t = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6, 8)));
  if (!aa || !ha) return null;
  return gamesBetween(t - DAY, t + 2 * DAY).find((g) => g.id === id) ?? null;
}

export class SimFeed {
  constructor(private now: () => number = Date.now, opts: { showcase?: boolean } = {}) {
    if (opts.showcase) {
      SHOWCASE = true;
      showNow = now;
    }
  }

  /** today's odds boosts: in each league, the next two games' favourite paying about a quarter more */
  boosts(): FeedBoost[] {
    const out: FeedBoost[] = [];
    const t = this.now();
    const up = this.fixtures({ hours: 36 }).filter((f) => f.status === 'upcoming');
    for (const l of LEAGUES) {
      for (const f of up.filter((x) => x.league === l.id).slice(0, 2)) {
        const m = f.markets.find((x) => x.id === 'ml' || x.id === '1x2');
        if (!m) continue;
        const o = [...m.outcomes].filter((x) => !x.id.endsWith(':d')).sort((a, b) => b.chance - a.chance)[0]!;
        const dec = Math.round((1 + (o.dec - 1) * 1.25 + 0.04) * 100) / 100;
        const side = o.id.endsWith(':h') ? f.home : f.away;
        out.push({ id: `boost-${f.id}`, fid: f.id, oid: o.id, sport: f.sport, league: f.league, title: f.sport === 'soccer' ? `${f.home.short} v ${f.away.short}` : `${f.away.short} @ ${f.home.short}`, pick: `${side.name} to win`, was: o.price, price: american(dec), dec, start: f.start });
      }
    }
    void t;
    return out.sort((a, b) => a.start - b.start);
  }

  /** who wins each league: a team's strength sets its chance (the strong get most of it), drifting day to day */
  futures(opts: { sport?: string; league?: string } = {}): FeedFuture[] {
    const t = this.now();
    const chances = (l: SimLeague, at: number) => {
      const scale = l.sport === 'football' ? 2.4 : l.sport === 'basketball' ? 2.8 : l.sport === 'cricket' ? 3 : l.sport === 'esports' ? 0.25 : l.sport === 'baseball' ? 0.18 : l.sport === 'hockey' ? 0.16 : 0.24;
      const w = l.teams.map((tm) => Math.exp((tm.rating + wobble(`fut:${tm.id}`, at, 2 * DAY) * scale * 0.35) / scale));
      const sumW = sum(w);
      return w.map((x) => x / sumW);
    };
    return LEAGUES.filter((l) => l.sport !== 'mma' && (!opts.sport || l.sport === opts.sport) && (!opts.league || l.id === opts.league)).map((l) => {
      const now = chances(l, t), was = chances(l, t - DAY);
      const outcomes = l.teams
        .map((tm, i) => {
          // outrights carry a bigger margin than a single game, and long shots pay a little less than fair
          const q = Math.min(0.95, now[i]! * 1.18 + 0.004);
          const dec = Math.max(1.01, Math.round((1 / q) * 100) / 100);
          return { id: `win:${tm.abbr.toLowerCase()}`, label: tm.short, price: american(dec), dec, chance: now[i]!, team: teamOut(tm), move: now[i]! - was[i]! };
        })
        .sort((a, b) => b.chance - a.chance);
      return { id: `fut-${l.id}`, sport: l.sport, league: l.id, leagueName: l.name, name: FUTURE_NAME[l.id] ?? `${l.name} winner`, suspended: false, outcomes };
    }).flatMap((fu) => {
      // a player outright beside the winner (invented players, as on the game pages): each team's two leading players
      const l = LEAGUES.find((x) => x.id === fu.league)!;
      const title = PLAYER_FUTURE[l.sport];
      if (!title) return [fu];
      const seenName = new Set<string>();
      const pool = l.teams
        .flatMap((tm) => playersOf(tm, l.sport).slice(0, 2).map((pl, k) => ({ tm, pl, w: Math.exp(tm.rating * 0.3 + wobble(`pfut:${tm.abbr}:${pl.name}`, t, 2 * DAY) * 0.35) * (k ? 0.6 : 1) })))
        .filter((x) => !seenName.has(x.pl.name) && !!seenName.add(x.pl.name));
      const was = pool.map((x) => Math.exp(x.tm.rating * 0.3 + wobble(`pfut:${x.tm.abbr}:${x.pl.name}`, t - DAY, 2 * DAY) * 0.35) * (x.w / Math.exp(x.tm.rating * 0.3 + wobble(`pfut:${x.tm.abbr}:${x.pl.name}`, t, 2 * DAY) * 0.35)));
      const sw = sum(pool.map((x) => x.w)), sv = sum(was);
      const outcomes = pool
        .map((x, i) => {
          const ch = x.w / sw;
          const q = Math.min(0.95, ch * 1.2 + 0.003);
          const dec = Math.max(1.01, Math.round((1 / q) * 100) / 100);
          const num = String(1 + Math.floor(rng(`num:${x.tm.abbr}:${x.pl.name}`)() * 98));
          return { id: `ply:${slugOf(x.pl.name)}`, label: x.pl.name, price: american(dec), dec, chance: ch, team: teamOut(x.tm), player: { num, pos: x.pl.pos }, move: ch - was[i]! / sv };
        })
        .sort((a, b) => b.chance - a.chance)
        .slice(0, 40);
      return [fu, { id: `pfut-${l.id}`, sport: l.sport, league: l.id, leagueName: l.name, name: title, suspended: false, outcomes }];
    });
  }

  /** live games, then everything starting in the next week, plus games that finished in the last few hours */
  fixtures(opts: { sport?: string; league?: string; hours?: number } = {}): FeedFixture[] {
    const t = this.now();
    const ahead = (opts.hours ?? 24 * 7) * 3_600_000;
    return gamesBetween(t - 8 * 3_600_000, t + ahead)
      .filter((g) => (!opts.sport || g.league.sport === opts.sport) && (!opts.league || g.league.id === opts.league))
      .map((g) => {
        const f = fixtureOf(g, t);
        if (f.status === 'upcoming' && g.start - t < 3 * DAY) f.spark = Array.from({ length: 12 }, (_, i) => linesAt(g, t - (11 - i) * 30 * 60_000, 0, { home: 0, away: 0 }).win[0]!);
        else if (f.status === 'live') {
          const m = MODELS[g.league.sport];
          f.spark = Array.from({ length: 12 }, (_, i) => {
            const at = g.start + ((t - g.start) * i) / 11;
            const ck = gameClock(m, g.league.sport, g.start, at);
            return i === 11 ? f.chance[0]! : linesAt(g, at, ck.f, scoreAt(g, ck.f)).win[0]!;
          });
        }
        return f;
      })
      .filter((f) => f.status !== 'final' || t - f.start < 8 * 3_600_000);
  }

  fixture(id: string): FeedFixture | null {
    const g = gameOf(id);
    return g ? fixtureOf(g, this.now()) : null;
  }

  /** a game's page: every market in groups, form, meetings and stats */
  detail(id: string): FeedDetail | null {
    const g = gameOf(id);
    return g ? detailOf(g, this.now()) : null;
  }

  /** the chance chart: each side's chance over the last day before kick-off, then through the game */
  history(id: string): FeedHistory[] {
    const g = gameOf(id);
    if (!g) return [];
    const t = this.now(), m = MODELS[g.league.sport];
    const out: FeedHistory[] = [];
    const end = Math.min(t, g.start + lengthOf(m));
    for (let s = Math.min(g.start, t) - DAY; s < Math.min(end, g.start, t); s += 15 * 60_000) out.push({ t: s, p: linesAt(g, s, 0, { home: 0, away: 0 }).win });
    for (let s = g.start; s <= end; s += 2 * 60_000) {
      const c = gameClock(m, g.league.sport, g.start, s);
      out.push({ t: s, p: c.f >= 1 ? fixtureOf(g, s + 60_000).chance : linesAt(g, s, c.f, scoreAt(g, c.f)).win });
    }
    out.push({ t, p: fixtureOf(g, t).chance });
    return out;
  }
}

/** how a pick finished, from the final score: won, lost or push (stake back) */
export function settlePick(f: FeedFixture, market: MarketId, side: string, line?: number): 'won' | 'lost' | 'push' | null {
  if (f.status !== 'final') return null;
  if (!f.score) {
    // a fight has no score: the winner is the side whose chance ended at 100%. Its other markets (method, rounds)
    // have no result in the feed, so they're voided (stake back) rather than left open for ever
    const homeWon = (f.chance[0] ?? 0) > (f.chance[1] ?? 0);
    if (market === 'ml') return (side === 'h') === homeWon ? 'won' : 'lost';
    return 'push';
  }
  const { home: h, away: a } = f.score;
  const res = (x: number) => (x > 0 ? 'won' : x < 0 ? 'lost' : 'push');
  switch (market) {
    case 'ml':
      return res(side === 'h' ? h - a : a - h);
    case '1x2':
      return (side === 'h' && h > a) || (side === 'a' && a > h) || (side === 'd' && h === a) ? 'won' : 'lost';
    case 'spread':
      return res((side === 'h' ? h - a : a - h) + (line ?? 0));
    case 'total':
      return res(side === 'o' ? h + a - (line ?? 0) : (line ?? 0) - (h + a));
    case 'btts':
      return (h > 0 && a > 0) === (side === 'y') ? 'won' : 'lost';
  }
  // the page's extra markets: the kind is the market id's stem
  const kind = /^as/.test(market) ? 'alt_spread' : /^at/.test(market) ? 'alt_total' : market;
  switch (kind) {
    case 'alt_spread':
      return res((side === 'h' ? h - a : a - h) + (line ?? 0));
    case 'alt_total':
      return res(side === 'o' ? h + a - (line ?? 0) : (line ?? 0) - (h + a));
    case 'tth':
    case 'tta': {
      const own = kind === 'tth' ? h : a;
      return res(side === 'o' ? own - (line ?? 0) : (line ?? 0) - own);
    }
    case 'dc':
      return (side === '1x' && h >= a) || (side === '12' && h !== a) || (side === 'x2' && a >= h) ? 'won' : 'lost';
    case 'dnb':
      return h === a ? 'push' : res(side === 'h' ? h - a : a - h);
    case 'cs':
      return side === `${h}-${a}` ? 'won' : 'lost';
    case 'prop':
      break;
    case 'h1':
    case 'h1t': {
      if (!f.half) return null;
      const { home: x, away: y } = f.half;
      if (kind === 'h1t') return res(side === 'o' ? x + y - (line ?? 0) : (line ?? 0) - (x + y));
      return side === 'd' ? (x === y ? 'won' : 'lost') : x === y && f.sport !== 'soccer' ? 'push' : res(side === 'h' ? x - y : y - x);
    }
  }
  // the extra markets (corners, cards, periods, players): the sim draws each one's result once the game is final
  const roll = (k: string) => (rng(`settle:${f.id}:${k}`)() * 1000) | 0;
  if (/^pp\d+_\d+_/.test(market) && (side === 'o' || side === 'u')) return (roll(market.split('_').slice(0, 2).join('_')) % 2 === 0) === (side === 'o') ? 'won' : 'lost';
  if (/^(cor|crd|q1t|p1t|f5t|pts|py_|k_)/.test(market) && (side === 'o' || side === 'u')) return (roll(market.replace(/[\d_]+$/, '')) % 2 === 0) === (side === 'o') ? 'won' : 'lost';
  if (/^(red|r1|btts)$/.test(market)) return (roll(market) % 100 < (market === 'red' ? 13 : 50)) === (side === 'y') ? 'won' : 'lost';
  if (/^(ags|atd)$/.test(market)) return roll(`${market}:${side}`) % 100 < 22 ? 'won' : 'lost';
  if (market === 'fgs') return roll('fgs') % 13 === Number(side.slice(1)) ? 'won' : 'lost';
  if (/^(cmost|cmore|q1|r20|fts|p1|f5)$/.test(market)) {
    const sides = ['h', 'a', 'd'];
    return sides[roll(market) % 3] === side ? 'won' : 'lost';
  }
  return null;
}

export { LEAGUES, SPORTS } from './sportsTeams.js';
