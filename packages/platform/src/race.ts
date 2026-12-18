/**
 * The Daily Race: a leaderboard of who wagers the most in a UTC day. The top 250 share the prize pool,
 * more for higher places; yesterday's prize waits in Rewards until claimed.
 *
 * Like tournaments, the demo adds a simulated field of other racers so the board has a shape; each racer's
 * day total is fixed by the date and grows through the day.
 */

export const RACE = { name: '$25k Race', poolUsd: 25_000, paid: 250 } as const;
const DAY = 86_400_000;

/** share of the pool by place: 1/rank, normalised over the paid places (1st ≈ 19%, 100th ≈ 0.2%) */
const harmonic = (n: number) => Array.from({ length: n }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);
export function racePrize(rank: number, poolUsd: number = RACE.poolUsd, paid: number = RACE.paid) {
  if (rank < 1 || rank > paid) return 0;
  return Math.floor(((poolUsd / harmonic(paid)) * (1 / rank)) * 100) / 100;
}

export const raceDay = (t: number) => new Date(t).toISOString().slice(0, 10);
export const raceStart = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const raceEnd = (day: string) => raceStart(day) + DAY;

const NAMES = ['lucky_lemur', 'spinwizard', 'NeonNomad', 'reelqueen', 'CashCowboy', 'midnightminer', 'goldfinch', 'TurboTom', 'pixelpanda', 'quietbluff', 'jackpotjules', 'risingtide', 'mr_multiplier', 'ByteBandit', 'velvetvault', 'saltyseven', 'nova_x', 'thunderhoof', 'Ruby_R', 'lanternlad', 'crashtest', 'mintcondition', 'BigBlindBen', 'hopefulhal', 'sol_surfer', 'DegenDan', 'kiwi_kate', 'amberwave', 'hexhunter', 'zenreels', 'whale_watch', 'highroll_hugo'];

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** the demo's other racers on `day`, with what each has wagered by `now` (USD) */
export function raceField(day: string, now: number) {
  const r = rng(hash(`race-${day}`));
  const start = raceStart(day);
  const progress = Math.min(1, Math.max(0, (now - start) / DAY));
  const out: { name: string; wageredUsd: number }[] = [];
  for (let i = 0; i < 420; i++) {
    const u = r(), v = r();
    const z = Math.sqrt(-2 * Math.log(u || 1e-9)) * Math.cos(2 * Math.PI * v);
    // a long tail: most wager a few hundred, a handful tens of thousands
    const final = Math.exp(z * 1.55 + 6.1);
    const pace = 0.7 + r() * 0.6;
    const startAt = r() * 0.5; // some start later in the day
    const p = Math.min(1, Math.max(0, (progress - startAt) / (1 - startAt)));
    const name = `${NAMES[Math.floor(r() * NAMES.length)]}${r() < 0.5 ? Math.floor(r() * 900 + 100) : ''}`;
    const wageredUsd = Math.round(final * Math.pow(p, pace) * 100) / 100;
    if (wageredUsd > 0) out.push({ name, wageredUsd });
  }
  return out;
}
