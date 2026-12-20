/**
 * Promotions and VIP settings, editable in the back office (Promotions page).
 * Stored on the platform settings as `promos`; anything not set falls back to these defaults,
 * which are the figures the casino launched with. All amounts are USD and all bonuses pay cash.
 */
import { TIERS, type TierId } from './loyalty.js';
import { PlatformError } from './types.js';

export interface Promos {
  /** the welcome offer: free spins granted with a first deposit of at least minUsd */
  welcome: { enabled: boolean; gameId: string; count: number; betUsd: number; minUsd: number; days: number };
  /** the timed cash bonuses in Rewards: daily ones are fixed USD; weekly and monthly pay a share of what was wagered in the period, up to a cap */
  rewards: { dailyBonus: number; dailyReload: number; weeklyPct: number; weeklyCap: number; monthlyPct: number; monthlyCap: number };
  /** per VIP tier: share of every bet paid back as rakeback, and the cash paid for each level reached in the tier */
  /** per tier: rakeback, level-up cash, and the lifetime wager (USD) that reaches it */
  tiers: Record<TierId, { rakeback: number; levelUp: number; min?: number }>;
  /** the Daily Race: pool shared by the top `paid` places */
  race: { poolUsd: number; paid: number };
  /** chat rain, free: every `everyMin` minutes, open to join for `windowSec`, then up to `seats` random winners share the pool equally.
   *  Who can join: players who wagered in the last 24 hours (`activeOnly`) with a verified email (`verifiedOnly`) */
  /** `oneAccountPerDevice`: accounts that share a device with another account sit out rains until staff clear them (bonus abuse) */
  /** the free Chat Rain on a timer (`enabled` false turns it off; unset means on) */
  rain: { enabled?: boolean; everyMin: number; poolUsd: number; seats: number; windowSec: number; activeOnly: boolean; verifiedOnly: boolean; oneAccountPerDevice: boolean };
  /** Rain Pot, paid entry: the casino seeds the pot, every entry adds `entryUsd` to it, and `winPct` of entrants win an equal share */
  /**
   * The Weekly Raffle: one free ticket a week, one more for every `perTicketUsd` wagered. Drawn weekly on `drawDow`
   * (0 Sunday … 6 Saturday) at `drawHour`:`drawMinute` (UTC); `winners` tickets share `prizeUsd` equally. `maxTickets` caps
   * wagered tickets a player can hold in one draw (0: no cap).
   */
  raffle: { enabled: boolean; prizeUsd: number; winners: number; perTicketUsd: number; freeTicket: boolean; drawDow: number; drawHour: number; /** minutes past the hour, 0–59 (unset in older settings: on the hour) */ drawMinute: number; maxTickets: number };
  /** `atMin`: minutes past its interval that the pot opens (30 = half past the hour), so it sits between the free rains */
  rainPot: { enabled: boolean; everyMin: number; atMin: number; windowMin: number; entryUsd: number; seedUsd: number; winPct: number; maxWinners: number };
  /** chat safety: spam limits, who may chat, and staff's own blocked (never shown) and bleeped (f***) words */
  chat: { enabled: boolean; minGapSec: number; burst: number; burstSec: number; maxLen: number; needVerified: boolean; needWager: boolean; blocked: string[]; masked: string[]; allowed: string[] };
  /** Refer-A-Friend: share of a referred friend's wager paid as commission */
  refRate: number;
  /** Originals count this many times towards VIP progress */
  originalsX: number;
  /** a cash gift for adding a mobile number (once per account); 0 or off: no gift, the number is still asked for */
  phone: { enabled: boolean; amountUsd: number };
}

export const DEFAULT_PROMOS: Promos = {
  welcome: { enabled: true, gameId: 'thunder-wheel', count: 50, betUsd: 0.2, minUsd: 20, days: 7 },
  rewards: { dailyBonus: 0, dailyReload: 0, weeklyPct: 0.001, weeklyCap: 1_000, monthlyPct: 0.001, monthlyCap: 5_000 },
  tiers: Object.fromEntries(TIERS.map((t) => [t.id, { rakeback: t.rakeback, levelUp: t.levelUp, min: t.mins[0] }])) as Promos['tiers'],
  race: { poolUsd: 25_000, paid: 250 },
  rain: { enabled: true, everyMin: 15, poolUsd: 50, seats: 40, windowSec: 60, activeOnly: true, verifiedOnly: true, oneAccountPerDevice: true },
  raffle: { enabled: true, prizeUsd: 1000, winners: 10, perTicketUsd: 500, freeTicket: true, drawDow: 0, drawHour: 20, drawMinute: 0, maxTickets: 0 },
  rainPot: { enabled: true, everyMin: 60, atMin: 30, windowMin: 10, entryUsd: 1, seedUsd: 100, winPct: 0.2, maxWinners: 200 },
  chat: { enabled: true, minGapSec: 2, burst: 6, burstSec: 20, maxLen: 160, needVerified: true, needWager: false, blocked: [], masked: [], allowed: [] },
  refRate: 0.003,
  originalsX: 2,
  phone: { enabled: true, amountUsd: 2 },
};

/** stored settings over the defaults, one section at a time */
export function mergePromos(stored?: Partial<Promos>): Promos {
  const s = stored ?? {};
  const tiers = { ...DEFAULT_PROMOS.tiers };
  for (const [id, v] of Object.entries(s.tiers ?? {})) if (id in tiers) tiers[id as TierId] = { ...tiers[id as TierId], ...v };
  return {
    welcome: { ...DEFAULT_PROMOS.welcome, ...s.welcome },
    rewards: { ...DEFAULT_PROMOS.rewards, ...s.rewards },
    tiers,
    race: { ...DEFAULT_PROMOS.race, ...s.race },
    rain: { ...DEFAULT_PROMOS.rain, ...s.rain },
    rainPot: { ...DEFAULT_PROMOS.rainPot, ...s.rainPot },
    raffle: { ...DEFAULT_PROMOS.raffle, ...s.raffle },
    chat: { ...DEFAULT_PROMOS.chat, ...s.chat },
    refRate: s.refRate ?? DEFAULT_PROMOS.refRate,
    originalsX: s.originalsX ?? DEFAULT_PROMOS.originalsX,
    phone: { ...DEFAULT_PROMOS.phone, ...s.phone },
  };
}

/** a race name from its pool: "$25k Race", "$1M Race" */
export function raceName(poolUsd: number) {
  const k = poolUsd >= 1e6 ? `${+(poolUsd / 1e6).toFixed(1)}M` : poolUsd >= 1000 ? `${+(poolUsd / 1000).toFixed(1)}k` : String(Math.round(poolUsd));
  return `$${k} Race`;
}

/** reject values that would break the casino or its maths; returns the merged result */
export function validatePromos(p: Promos): Promos {
  const bad = (what: string): never => {
    throw new PlatformError('BAD_REQUEST', what);
  };
  const num = (v: unknown, lo: number, hi: number, what: string) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) bad(`${what} must be between ${lo} and ${hi}`);
  };
  if (typeof p.phone.enabled !== 'boolean') bad('mobile gift on/off');
  num(p.phone.amountUsd, 0, 100, 'Mobile number gift');
  const w = p.welcome;
  if (typeof w.enabled !== 'boolean') bad('welcome on/off');
  if (typeof w.gameId !== 'string' || !w.gameId) bad('welcome game');
  num(w.count, 1, 500, 'Welcome spins');
  num(w.betUsd, 0.01, 100, 'Welcome spin value');
  num(w.minUsd, 0, 100_000, 'Welcome minimum deposit');
  num(w.days, 1, 90, 'Welcome expiry days');
  num(p.rewards.dailyBonus, 0, 10_000, 'Daily Bonus');
  num(p.rewards.dailyReload, 0, 10_000, 'Daily Reload');
  num(p.rewards.weeklyPct, 0, 0.05, 'Weekly Bonus %');
  num(p.rewards.weeklyCap, 0, 1_000_000, 'Weekly Bonus cap');
  num(p.rewards.monthlyPct, 0, 0.05, 'Monthly Bonus %');
  num(p.rewards.monthlyCap, 0, 1_000_000, 'Monthly Bonus cap');
  p.rewards = { dailyBonus: p.rewards.dailyBonus, dailyReload: p.rewards.dailyReload, weeklyPct: p.rewards.weeklyPct, weeklyCap: p.rewards.weeklyCap, monthlyPct: p.rewards.monthlyPct, monthlyCap: p.rewards.monthlyCap };
  for (const [id, t] of Object.entries(p.tiers)) {
    num(t.rakeback, 0, 0.05, `${id} rakeback`);
    num(t.levelUp, 0, 1_000_000, `${id} level-up bonus`);
    if (t.min !== undefined) num(t.min, 0, 10_000_000_000, `${id} lifetime wager`);
  }
  // each tier needs more lifetime wager than the one below; the first starts at 0
  let prevMin = -1;
  for (const t of TIERS) {
    const m = p.tiers[t.id]?.min ?? t.mins[0]!;
    if (t.id === 'bronze' && m !== 0) bad('Bronze starts at $0');
    if (m <= prevMin) bad(`${t.name} must need more lifetime wager than the tier below it`);
    prevMin = m;
  }
  num(p.race.poolUsd, 0, 10_000_000, 'Race pool');
  num(p.race.paid, 1, 500, 'Race paid places');
  if (!Number.isInteger(p.race.paid)) bad('Race paid places must be a whole number');
  num(p.rain.everyMin, 5, 1440, 'Rain interval');
  num(p.rain.poolUsd, 0, 100_000, 'Rain pool');
  num(p.rain.seats, 1, 500, 'Rain winners');
  num(p.rain.windowSec, 15, 600, 'Rain join time (seconds)');
  if (typeof p.rain.activeOnly !== 'boolean' || typeof p.rain.verifiedOnly !== 'boolean' || typeof p.rain.oneAccountPerDevice !== 'boolean') bad('Rain eligibility');
  const rf = p.raffle;
  if (typeof rf.enabled !== 'boolean' || typeof rf.freeTicket !== 'boolean') bad('Raffle on/off');
  num(rf.prizeUsd, 0, 10_000_000, 'Raffle prize pool');
  num(rf.winners, 1, 1000, 'Raffle winners');
  num(rf.perTicketUsd, 1, 1_000_000, 'Raffle wager per ticket');
  num(rf.drawDow, 0, 6, 'Raffle draw day');
  num(rf.drawHour, 0, 23, 'Raffle draw hour');
  num(rf.drawMinute, 0, 59, 'Raffle draw minute');
  num(rf.maxTickets, 0, 100_000, 'Raffle ticket cap');
  if (![rf.winners, rf.drawDow, rf.drawHour, rf.drawMinute, rf.maxTickets].every(Number.isInteger)) bad('Raffle winners, draw day, time and cap must be whole numbers');
  const rp = p.rainPot;
  if (typeof rp.enabled !== 'boolean') bad('Rain Pot on/off');
  num(rp.everyMin, 15, 1440, 'Rain Pot interval');
  num(rp.windowMin, 1, 60, 'Rain Pot join time (minutes)');
  if (rp.windowMin * 60_000 >= rp.everyMin * 60_000) bad('Rain Pot join time must be shorter than its interval');
  num(rp.entryUsd, 0.1, 1000, 'Rain Pot entry');
  num(rp.seedUsd, 0, 1_000_000, 'Rain Pot seed');
  num(rp.winPct, 0.01, 1, 'Rain Pot share of entrants who win');
  num(rp.maxWinners, 1, 5000, 'Rain Pot most winners');
  num(rp.atMin, 0, rp.everyMin - 1, 'Rain Pot opening minute');
  if (!Number.isInteger(rp.atMin)) bad('Rain Pot opening minute must be a whole number');
  num(p.refRate, 0, 0.05, 'Referral rate');
  num(p.originalsX, 1, 10, 'Originals VIP multiplier');
  const ch = p.chat;
  num(ch.minGapSec, 0, 60, 'Seconds between messages');
  num(ch.burst, 2, 50, 'Messages in a burst');
  num(ch.burstSec, 5, 300, 'Burst window');
  num(ch.maxLen, 20, 500, 'Message length');
  const words = (v: unknown, what: string) => {
    if (!Array.isArray(v) || v.length > 500 || v.some((w) => typeof w !== 'string' || w.length > 40)) bad(`${what}: up to 500 words, 40 characters each`);
  };
  words(ch.blocked, 'Blocked words');
  words(ch.masked, 'Bleeped words');
  ch.blocked = [...new Set(ch.blocked.map((w) => w.trim().toLowerCase()).filter(Boolean))];
  ch.masked = [...new Set(ch.masked.map((w) => w.trim().toLowerCase()).filter(Boolean))];
  ch.allowed = Array.isArray(ch.allowed) ? [...new Set(ch.allowed.map((w) => String(w).trim().toLowerCase().slice(0, 160)).filter(Boolean))].slice(0, 500) : [];
  return p;
}
