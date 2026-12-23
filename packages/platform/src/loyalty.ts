/**
 * Loyalty: VIP levels (by lifetime wager) and weekly missions (one a day, Sunday's chest
 * on top). Pure rules here; the Platform reads rounds and claims and calls these.
 *
 * One level per tier, by lifetime wager: Bronze, Silver, Gold, Platinum, Diamond, Black, Obsidian.
 * Benchmarks: Winna (tiers by lifetime wager, perks table), Rainbet (daily
 * calendar rewards, advent tiers that unlock as you play), Whale.io (daily missions).
 */

export type TierId = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'black' | 'obsidian';

export interface Tier {
  id: TierId;
  name: string;
  /** USD wagered to reach the tier (one level each) */
  mins: number[];
  /** share of every bet paid back as rakeback */
  rakeback: number;
  /** cash paid on reaching the tier (USD) */
  levelUp: number;
  /** missions: how much harder the targets are and how much bigger the rewards */
  missionTarget: number;
  missionReward: number;
}

export const TIERS: Tier[] = [
  { id: 'bronze', name: 'Bronze', mins: [0], rakeback: 0.006, levelUp: 0, missionTarget: 2, missionReward: 2 },
  { id: 'silver', name: 'Silver', mins: [20_000], rakeback: 0.007, levelUp: 50, missionTarget: 5, missionReward: 4 },
  { id: 'gold', name: 'Gold', mins: [100_000], rakeback: 0.008, levelUp: 250, missionTarget: 12, missionReward: 10 },
  { id: 'platinum', name: 'Platinum', mins: [500_000], rakeback: 0.009, levelUp: 1_000, missionTarget: 30, missionReward: 25 },
  { id: 'diamond', name: 'Diamond', mins: [3_000_000], rakeback: 0.01, levelUp: 5_000, missionTarget: 80, missionReward: 60 },
  { id: 'black', name: 'Black', mins: [10_000_000], rakeback: 0.011, levelUp: 15_000, missionTarget: 120, missionReward: 100 },
  { id: 'obsidian', name: 'Obsidian', mins: [25_000_000], rakeback: 0.012, levelUp: 30_000, missionTarget: 200, missionReward: 150 },
];

/** what each tier opens, for the VIP Club table (a perk opens at its tier and stays on above it) */
export const PERKS: { name: string; from: TierId }[] = [
  { name: 'Daily missions', from: 'bronze' },
  { name: 'Monthly bonus', from: 'bronze' },
  { name: 'Weekly boost', from: 'silver' },
  { name: 'Weekly free spins', from: 'gold' },
  { name: 'Reloads', from: 'platinum' },
  { name: 'Personal VIP host', from: 'platinum' },
  { name: 'Exclusive events', from: 'diamond' },
  { name: 'Higher limits', from: 'black' },
  { name: 'Bespoke rewards', from: 'obsidian' },
];

export interface Level {
  /** 0 = unranked, then one per tier */
  index: number;
  tier: TierId;
  /** 1 for a tier's level (0 when unranked) */
  sub: number;
  name: string;
  min: number;
}

export const LEVELS: Level[] = TIERS.flatMap((t) =>
  t.id === 'none' ? [{ index: 0, tier: t.id, sub: 0, name: t.name, min: 0 }] : t.mins.map((min, i) => ({ index: 0, tier: t.id, sub: i + 1, name: t.mins.length > 1 ? `${t.name} ${i + 1}` : t.name, min })),
).map((l, i) => ({ ...l, index: i }));

/**
 * The lifetime wager for each tier comes from the back office (Promotions → VIP levels); the platform applies it here
 * whenever it reads the promotions, so every level check uses the current thresholds.
 */
export function setTierMins(mins: Partial<Record<TierId, number>>) {
  for (const l of LEVELS) {
    const m = mins[l.tier];
    if (typeof m === 'number' && Number.isFinite(m) && l.sub === 1) l.min = m;
  }
}

/** a tier by id; the old 'Unranked' ('none', from before everyone started on Bronze) reads as Bronze */
export const tierOf = (id: TierId) => TIERS.find((t) => t.id === id) ?? TIERS[0]!;
export const tierIndex = (id: TierId) => Math.max(0, TIERS.findIndex((t) => t.id === id));

/** the level reached with this much wagered (USD) */
export function levelFor(wageredUsd: number): Level {
  let lv = LEVELS[0]!;
  for (const l of LEVELS) if (wageredUsd >= l.min) lv = l;
  return lv;
}

/** level-up cash owed for the levels after `paidTo` up to and including `to` (USD) */
export function levelUpOwed(paidTo: number, to: number, levelUpOf: (tier: TierId) => number = (t) => tierOf(t).levelUp) {
  let usd = 0;
  for (const l of LEVELS) if (l.index > paidTo && l.index <= to) usd += levelUpOf(l.tier);
  return usd;
}

// ------------------------------------------------------------------ missions

export const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** 1970-01-05 was a Monday: weeks run Monday 00:00 to Sunday 24:00 UTC */
const MONDAY = 4 * DAY;
export const weekOf = (t: number) => Math.floor((t - MONDAY) / WEEK);
export const weekStart = (week: number) => MONDAY + week * WEEK;
export const dayOfWeek = (t: number) => Math.floor(((t - MONDAY) % WEEK) / DAY);

/** what a mission counts, over the rounds of its own day */
export type MissionKind =
  | { type: 'wager'; usd: number; gameId?: string; kind?: GameKind }
  | { type: 'rounds'; count: number; gameId?: string; kind?: GameKind }
  | { type: 'winX'; x: number; kind?: GameKind; gameId?: string }
  | { type: 'wins'; count: number; minX: number; gameId: string }
  | { type: 'games'; count: number }
  | { type: 'pack'; count: number }
  | { type: 'week'; count: number }
  /** add a mobile number to the account (done once, counts whichever day it's claimed) */
  | { type: 'mobile' }
  /** sports bets placed that day: any, an underdog (+120 or longer to win), a 3+ leg parlay, or in play */
  | { type: 'sbets'; count: number; pick?: SportsPick }
  /** bets on this many different sports that day */
  | { type: 'ssports'; count: number };

export type SportsPick = 'any' | 'underdog' | 'parlay' | 'live';
/** a sports bet, for mission progress (counted on the day it was placed) */
export interface SportFact {
  at: number;
  stakeUsd: number;
  legs: number;
  live: boolean;
  underdog: boolean;
  sports: string[];
}
/** weeks from Monday 28 December 2026 carry one sports mission among the six (only where Sports is open). Earlier
 *  weeks keep the plan players already had */
export const SPORTS_MISSIONS_FROM_WEEK = Math.floor((Date.UTC(2026, 11, 28) - 4 * 86_400_000) / (7 * 86_400_000));

export type GameKind = 'slots' | 'originals' | 'scratch' | 'sports';

/** a spins reward that plays on any slot that takes free spins */
export const ANY_SLOT = 'any';

export type MissionReward = { type: 'cash'; usd: number } | { type: 'spins'; gameId: string; count: number; betUsd: number };

export interface MissionDef {
  day: number;
  title: string;
  /** game the mission points at (the "Play" button opens it) */
  gameId?: string;
  goal: MissionKind;
  reward: MissionReward;
}

export interface GameInfo {
  id: string;
  name: string;
  kind: GameKind;
  /** free spins can be granted on it (slots with books) */
  spins: boolean;
}

/** what a round looked like, for mission progress */
export interface RoundFact {
  gameId: string;
  kind: GameKind;
  stakeUsd: number;
  payoutX: number;
  at: number;
}

/** a repeatable shuffle: the same week always gets the same missions */
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const money = (usd: number) => `$${usd.toLocaleString('en', { maximumFractionDigits: 2 })}`;
export const nice = (n: number) => {
  if (n < 1) return Math.max(0.1, Math.round(n * 10) / 10);
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.max(1, Math.round(n / p) * p);
};

/**
 * The week's seven missions for a tier. Monday to Saturday draw from a pool so weeks feel
 * different; Sunday is always the chest (finish four of the six to open it). Targets and
 * rewards scale with the tier, so a Diamond's Tuesday is a bigger job for a bigger prize.
 */
export function weekPlan(week: number, tier: TierId, games: GameInfo[], o: { sports?: boolean } = {}): MissionDef[] {
  const t = tierOf(tier);
  const ti = tierIndex(tier);
  const r = rng(week + 7919);
  const pick = <T>(xs: T[]) => xs[Math.floor(r() * xs.length)]!;
  const slots = games.filter((g) => g.kind === 'slots');
  const originals = games.filter((g) => g.kind === 'originals');
  const scratch = games.filter((g) => g.kind === 'scratch');
  const spinGames = games.filter((g) => g.spins);
  const cash = (base: number): MissionReward => ({ type: 'cash', usd: nice(base * t.missionReward) });
  const spins = (count: number): MissionReward => {
    // free spins play on any of our slots (the player picks); the draw stays so each week's plan is unchanged
    const g = spinGames.length ? pick(spinGames) : undefined;
    return g ? { type: 'spins', gameId: ANY_SLOT, count, betUsd: Math.max(0.2, nice(0.2 * t.missionReward)) } : cash(count / 5);
  };
  const T = t.missionTarget;

  type Make = () => Omit<MissionDef, 'day'> | null;
  const pool: Make[] = [
    () => ({ title: `Wager ${money(nice(50 * T))} on any game`, goal: { type: 'wager', usd: nice(50 * T) }, reward: cash(2) }),
    () => {
      const g = slots.length ? pick(slots) : null;
      return g && { title: `Wager ${money(nice(30 * T))} on ${g.name}`, gameId: g.id, goal: { type: 'wager', usd: nice(30 * T), gameId: g.id }, reward: spins(10) };
    },
    () => (originals.length ? { title: `Play ${20 + ti * 5} rounds of Originals`, gameId: pick(originals).id, goal: { type: 'rounds', count: 20 + ti * 5, kind: 'originals' }, reward: cash(2) } : null),
    () => {
      const x = [10, 15, 20, 25, 40, 60, 100][ti]!;
      return slots.length ? { title: `Land a ${x}× win on any slot`, gameId: pick(slots).id, goal: { type: 'winX', x, kind: 'slots' }, reward: cash(4) } : null;
    },
    () => {
      const g = originals.find((o) => o.id === 'crash') ?? originals.find((o) => o.id === 'chicken') ?? null;
      return g && { title: `Cash out at 2× or more ${5 + ti} times in ${g.name}`, gameId: g.id, goal: { type: 'wins', count: 5 + ti, minX: 2, gameId: g.id }, reward: cash(3) };
    },
    () => {
      const g = originals.find((o) => o.id === 'blackjack') ?? null;
      return g && { title: `Win ${5 + ti} hands of Blackjack`, gameId: g.id, goal: { type: 'wins', count: 5 + ti, minX: 1.01, gameId: g.id }, reward: cash(3) };
    },
    () => (scratch.length ? { title: `Scratch ${10 + ti * 2} cards`, gameId: pick(scratch).id, goal: { type: 'rounds', count: 10 + ti * 2, kind: 'scratch' }, reward: spins(10) } : null),
    () => ({ title: `Play ${3 + Math.min(3, ti)} different games`, goal: { type: 'games', count: 3 + Math.min(3, ti) }, reward: cash(2) }),
    () => ({ title: 'Open a booster pack', goal: { type: 'pack', count: 1 }, reward: cash(2) }),
  ];
  const order = pool.map((_, i) => i).sort(() => r() - 0.5);
  const out: MissionDef[] = [];
  // mostly casino: one of the six days is a sports mission (weeks from 28 Dec 2026, where Sports is open)
  const sportsDay = o.sports && week >= SPORTS_MISSIONS_FROM_WEEK ? Math.floor(rng(week + 104729)() * 6) : -1;
  const sportsPool: Omit<MissionDef, 'day'>[] = [
    { title: 'Back an underdog at +120 or longer', goal: { type: 'sbets', count: 1, pick: 'underdog' }, reward: cash(2) },
    { title: 'Place a 3-leg parlay', goal: { type: 'sbets', count: 1, pick: 'parlay' }, reward: cash(2) },
    { title: `Place ${3 + Math.min(2, ti)} live bets`, goal: { type: 'sbets', count: 3 + Math.min(2, ti), pick: 'live' }, reward: cash(3) },
    { title: 'Bet on 2 different sports', goal: { type: 'ssports', count: 2 }, reward: cash(2) },
    { title: `Place ${5 + ti} sports bets`, goal: { type: 'sbets', count: 5 + ti, pick: 'any' }, reward: cash(3) },
  ];
  const sportsMission = sportsDay >= 0 ? sportsPool[Math.floor(rng(week + 15485863)() * sportsPool.length)]! : null;
  for (const i of order) {
    if (out.length === 6) break;
    if (out.length === sportsDay && sportsMission) {
      out.push({ ...sportsMission, day: out.length });
      if (out.length === 6) break;
    }
    const m = pool[i]!();
    if (m) out.push({ ...m, day: out.length });
  }
  if (out.length === sportsDay && sportsMission && out.length < 6) out.push({ ...sportsMission, day: out.length });
  while (out.length < 6) out.push({ day: out.length, title: `Wager ${money(nice(40 * T))} on any game`, goal: { type: 'wager', usd: nice(40 * T) }, reward: cash(2) });
  out.push({ day: 6, title: 'Weekly chest: finish 4 of this week’s missions', goal: { type: 'week', count: 4 }, reward: cash(25) });
  return out;
}

/** how far a mission has got, from the rounds of its day (and the week's other missions for Sunday) */
export function progressOf(m: MissionDef, rounds: RoundFact[], packsOpened: number, weekDone: number, hasPhone = false, bets: SportFact[] = []): { have: number; need: number } {
  const g = m.goal;
  const on = (f: RoundFact, gameId?: string, kind?: GameKind) => (!gameId || f.gameId === gameId) && (!kind || f.kind === kind);
  switch (g.type) {
    case 'wager':
      return { have: rounds.filter((f) => on(f, g.gameId, g.kind)).reduce((a, f) => a + f.stakeUsd, 0), need: g.usd };
    case 'rounds':
      return { have: rounds.filter((f) => on(f, g.gameId, g.kind)).length, need: g.count };
    case 'winX':
      return { have: rounds.some((f) => on(f, g.gameId, g.kind) && f.payoutX >= g.x) ? 1 : 0, need: 1 };
    case 'wins':
      return { have: rounds.filter((f) => f.gameId === g.gameId && f.payoutX >= g.minX).length, need: g.count };
    case 'games':
      return { have: new Set(rounds.map((f) => f.gameId)).size, need: g.count };
    case 'pack':
      return { have: packsOpened, need: g.count };
    case 'week':
      return { have: weekDone, need: g.count };
    case 'mobile':
      return { have: hasPhone ? 1 : 0, need: 1 };
    case 'sbets': {
      const ok = (b: SportFact) => (g.pick === 'underdog' ? b.underdog : g.pick === 'parlay' ? b.legs >= 3 : g.pick === 'live' ? b.live : true);
      return { have: bets.filter(ok).length, need: g.count };
    }
    case 'ssports':
      return { have: new Set(bets.flatMap((b) => b.sports)).size, need: g.count };
  }
}

/**
 * Planning missions once: staff set a day at Bronze, and every other tier gets the same mission scaled by its
 * multipliers (bigger wager targets, a few more rounds, bigger rewards). Any tier can still be set by hand.
 */
export type MissionScale = { target: number; count: number; reward: number };
export const DEFAULT_MISSION_SCALE: Record<string, MissionScale> = {
  bronze: { target: 1, count: 1, reward: 1 },
  silver: { target: 2.5, count: 1.25, reward: 2 },
  gold: { target: 6, count: 1.5, reward: 5 },
  platinum: { target: 15, count: 1.75, reward: 12 },
  diamond: { target: 40, count: 2, reward: 30 },
  black: { target: 60, count: 2.25, reward: 50 },
  obsidian: { target: 100, count: 2.5, reward: 75 },
};
/** a mission's goal in words, for the title players see */
export function missionWords(g: MissionKind, gameName: (id: string) => string) {
  const on = (x: { gameId?: string; kind?: GameKind }) => (x.gameId ? ` on ${gameName(x.gameId)}` : x.kind ? ` on ${x.kind === 'originals' ? 'Originals' : x.kind === 'scratch' ? 'scratch cards' : 'any slot'}` : ' on any game');
  switch (g.type) {
    case 'wager': return `Wager ${money(g.usd)}${on(g)}`;
    case 'rounds': return `Play ${g.count} rounds${on(g)}`;
    case 'winX': return `Land a ${g.x}× win${on(g)}`;
    case 'wins': return `Win ${g.count} times at ${g.minX}× or more on ${gameName(g.gameId)}`;
    case 'games': return `Play ${g.count} different games`;
    case 'pack': return g.count === 1 ? 'Open a booster pack' : `Open ${g.count} booster packs`;
    case 'week': return `Weekly chest: finish ${g.count} of this week’s missions`;
    case 'mobile': return 'Add your mobile number';
    case 'sbets': return g.pick === 'underdog' ? (g.count === 1 ? 'Back an underdog at +120 or longer' : `Back ${g.count} underdogs at +120 or longer`) : g.pick === 'parlay' ? (g.count === 1 ? 'Place a 3-leg parlay' : `Place ${g.count} parlays of 3 legs or more`) : g.pick === 'live' ? `Place ${g.count} live ${g.count === 1 ? 'bet' : 'bets'}` : `Place ${g.count} sports ${g.count === 1 ? 'bet' : 'bets'}`;
    case 'ssports': return `Bet on ${g.count} different sports`;
  }
}
/** a Bronze mission sized for another tier: targets and rewards multiplied, rounded to tidy numbers */
export function scaleMission(m: MissionDef, sc: MissionScale, gameName: (id: string) => string): MissionDef {
  const g = m.goal;
  const cnt = (n: number) => Math.max(1, Math.round(n * sc.count));
  const goal: MissionKind =
    g.type === 'wager' ? { ...g, usd: nice(g.usd * sc.target) }
    : g.type === 'rounds' ? { ...g, count: cnt(g.count) }
    : g.type === 'wins' ? { ...g, count: cnt(g.count) }
    // sports: more bets for higher tiers, but one underdog or one parlay stays one
    : g.type === 'sbets' && (g.pick === 'any' || g.pick === 'live' || !g.pick) ? { ...g, count: cnt(g.count) }
    : g;
  const r = m.reward;
  const reward: MissionReward = r.type === 'cash' ? { type: 'cash', usd: nice(r.usd * sc.reward) } : { ...r, betUsd: Math.max(0.1, nice(r.betUsd * sc.reward)) };
  return { ...m, goal, reward, title: missionWords(goal, gameName) };
}
