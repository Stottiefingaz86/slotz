/**
 * Tournaments: scheduled competitions on one game or a set of games.
 *
 *  - Cash entry: pay the entry fee from your balance, get a stack of tournament credits.
 *  - Freeroll: free to enter, same stack of credits.
 *
 * You play the tournament's games with the credits (a fun-play session whose balance is the stack),
 * and the leaderboard ranks entrants by how much they made: credits now minus the starting stack.
 * When the tournament ends the top 10 split the prize pool in real money.
 *
 * The schedule is a pure function of the clock, like chat rain, so every server agrees on it
 * without a table: each template repeats every `every` ms, `offset` into the UTC day.
 */

export type TourKind = 'cash' | 'freeroll';
export type TourState = 'upcoming' | 'live' | 'finished';

export interface TourTemplate {
  key: string;
  name: string;
  kind: TourKind;
  /** game ids you can play in it */
  games: string[];
  entryUsd: number;
  /** guaranteed prize pool; cash pools grow past it with entries (90% of fees) */
  guaranteeUsd: number;
  /** starting stack of credits */
  credits: number;
  every: number;
  length: number;
  /** registration opens this long before the start */
  regOpen: number;
  /** first start, ms into the UTC day */
  offset: number;
  /** the game whose art fronts the card */
  art: string;
  /** simulated field size in the demo (other entrants), min and max */
  field: [number, number];
  /** how many times one player may rebuy after running out of credits (cash tournaments; 0 = none) */
  rebuys: number;
  /**
   * Set by date (the back office's calendar): the first start (epoch ms), how it repeats, and the last day a run may
   * start. With these, `offset` is the first start and `every` the gap; a one-off runs once. Templates without them
   * (the launch schedule) run on the old "every N hours from an hour of the UTC day" timetable.
   */
  startAt?: number;
  repeat?: 'none' | 'daily' | 'weekly' | 'biweekly' | 'hours';
  until?: number;
  /** tell every player before it starts (an email ~30 minutes before, a notice on the site); unset: yes for
   *  tournaments that run at most twice a day, so the every-few-hours ones don't flood inboxes */
  announce?: boolean;
}
/** whether a tournament is announced to everyone before it starts */
export const announces = (t: Pick<TourTemplate, 'announce' | 'every'>) => t.announce ?? t.every >= 12 * 60 * 60_000;

const MIN = 60_000;
const H = 60 * MIN;
const ORIGINALS = ['crash', 'plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'chicken', 'blackjack'];

export const TOURS: TourTemplate[] = [
  { key: 'hourly-freeroll', name: 'Hourly Freeroll', kind: 'freeroll', games: ['thunder-wheel', 'lantern-lode'], entryUsd: 0, guaranteeUsd: 25, credits: 500, every: 2 * H, length: 1 * H, regOpen: 1 * H, offset: 0, art: 'lantern-lode', field: [160, 260], rebuys: 0 },
  { key: 'power-sprint', name: 'Power Monger Sprint', kind: 'cash', games: ['thunder-wheel'], entryUsd: 5, guaranteeUsd: 150, credits: 1000, every: 3 * H, length: 90 * MIN, regOpen: 90 * MIN, offset: 30 * MIN, art: 'thunder-wheel', field: [40, 80], rebuys: 2 },
  { key: 'lantern-showdown', name: 'Lantern Lode Showdown', kind: 'cash', games: ['lantern-lode'], entryUsd: 10, guaranteeUsd: 300, credits: 1000, every: 6 * H, length: 3 * H, regOpen: 3 * H, offset: 1 * H, art: 'lantern-lode', field: [30, 60], rebuys: 2 },
  { key: 'originals-cup', name: 'Originals Cup', kind: 'cash', games: ORIGINALS, entryUsd: 2, guaranteeUsd: 60, credits: 500, every: 4 * H, length: 2 * H, regOpen: 2 * H, offset: 2 * H, art: 'crash', field: [50, 90], rebuys: 3 },
  { key: 'daily-freeroll', name: 'Daily Freeroll', kind: 'freeroll', games: ['thunder-wheel', 'lantern-lode', ...ORIGINALS], entryUsd: 0, guaranteeUsd: 100, credits: 1000, every: 24 * H, length: 4 * H, regOpen: 20 * H, offset: 18 * H, art: 'thunder-wheel', field: [500, 800], rebuys: 0 },
];

/** share of the pool for 1st..10th */
/** the schedule as launched; the back office can replace it (Marketing → Tournaments) */
export const DEFAULT_TOURS: TourTemplate[] = TOURS.map((t) => ({ ...t, games: [...t.games], field: [...t.field] as [number, number] }));
let applied = '';
/** use the tournaments set in the back office (or the launch schedule when none are set) */
export function setTourTemplates(list: TourTemplate[] | undefined) {
  const next = list?.length ? list : DEFAULT_TOURS;
  const sig = JSON.stringify(next);
  if (sig === applied) return;
  applied = sig;
  TOURS.splice(0, TOURS.length, ...next.map((t) => ({ ...t, games: [...t.games], field: [...t.field] as [number, number] })));
}

export const PAYOUT = [0.3, 0.18, 0.12, 0.09, 0.07, 0.06, 0.05, 0.045, 0.045, 0.04];
/** registration closes this long before the end */
export const LATE_REG_CLOSE = 10 * MIN;

export interface TourInstance {
  id: string;
  key: string;
  name: string;
  kind: TourKind;
  games: string[];
  entryUsd: number;
  guaranteeUsd: number;
  credits: number;
  art: string;
  startsAt: number;
  endsAt: number;
  regOpensAt: number;
  regClosesAt: number;
  state: TourState;
  rebuys: number;
  /** announced to every player before it starts (see TourTemplate.announce) */
  announce: boolean;
}

function instance(t: TourTemplate, slot: number, now: number): TourInstance {
  const startsAt = t.offset + slot * t.every;
  const endsAt = startsAt + t.length;
  return {
    id: `${t.key}-${slot}`,
    key: t.key,
    name: t.name,
    kind: t.kind,
    games: t.games,
    entryUsd: t.entryUsd,
    guaranteeUsd: t.guaranteeUsd,
    credits: t.credits,
    art: t.art,
    rebuys: t.rebuys,
    announce: announces(t),
    startsAt,
    endsAt,
    regOpensAt: startsAt - t.regOpen,
    regClosesAt: endsAt - LATE_REG_CLOSE,
    state: now < startsAt ? 'upcoming' : now < endsAt ? 'live' : 'finished',
  };
}

/** what the lobby shows: for each template the one running or next up, the one after, and the last one that finished */
/** a dated tournament's run exists: not before its first start, not after its last day, once for a one-off */
function validSlot(t: TourTemplate, slot: number) {
  if (t.startAt === undefined) return true;
  if (slot < 0) return false;
  if (t.repeat === 'none') return slot === 0;
  return t.until === undefined || t.offset + slot * t.every <= t.until;
}
export function schedule(now: number): TourInstance[] {
  const out: TourInstance[] = [];
  for (const t of TOURS) {
    // a dated tournament that hasn't started yet: its first run, upcoming
    if (t.startAt !== undefined && now < t.offset) {
      out.push(instance(t, 0, now));
      continue;
    }
    const k = Math.floor((now - t.offset) / t.every);
    const cur = instance(t, k, now);
    // k's run may already be over (gap before the next start): then the next one is "current"
    const slots = cur.state === 'finished' ? [k, k + 1] : [k - 1, k, k + 1];
    for (const sl of slots) if (validSlot(t, sl)) out.push(sl === k ? cur : instance(t, sl, now));
  }
  return out;
}

export function tourById(id: string, now: number): TourInstance | undefined {
  const m = /^(.+)-(\d+)$/.exec(id);
  if (!m) return undefined;
  const t = TOURS.find((x) => x.key === m[1]);
  return t && validSlot(t, Number(m[2])) ? instance(t, Number(m[2]), now) : undefined;
}

export function template(key: string) {
  return TOURS.find((t) => t.key === key);
}

/** prize pool in USD: the guarantee, or 90% of entry fees once they pass it */
/** the pool: cash pools grow past the guarantee with 90% of every buy-in (entries and rebuys) */
export function poolUsd(t: TourInstance, entrants: number, rebuys = 0) {
  return t.kind === 'cash' ? Math.max(t.guaranteeUsd, Math.floor((entrants + rebuys) * t.entryUsd * 0.9)) : t.guaranteeUsd;
}

export function prizeFor(rank: number, pool: number) {
  const s = PAYOUT[rank - 1];
  return s ? Math.floor(pool * s * 100) / 100 : 0;
}

// ------------------------------------------------------------------ simulated field (demo)

const BOT_NAMES = ['lucky_lemur', 'spinwizard', 'NeonNomad', 'reelqueen', 'CashCowboy', 'midnightminer', 'goldfinch', 'TurboTom', 'pixelpanda', 'quietbluff', 'jackpotjules', 'risingtide', 'mr_multiplier', 'ByteBandit', 'velvetvault', 'saltyseven', 'nova_x', 'thunderhoof', 'Ruby_R', 'lanternlad', 'crashtest', 'mintcondition', 'BigBlindBen', 'hopefulhal', 'sol_surfer', 'DegenDan', 'kiwi_kate', 'amberwave', 'hexhunter', 'zenreels'];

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

export interface FieldEntry {
  name: string;
  /** credits won or lost so far */
  profit: number;
  joinedAt: number;
}

/**
 * The other entrants in the demo: how many have registered by `now`, and how each is doing.
 * Each one's final result is fixed by the tournament id; the live figure grows towards it as the clock runs,
 * with a little wobble, so the board moves while you watch.
 */
export function field(t: TourInstance, now: number): FieldEntry[] {
  const tpl = template(t.key);
  if (!tpl) return [];
  const r = rng(hash(t.id));
  const size = Math.round(tpl.field[0] + r() * (tpl.field[1] - tpl.field[0]));
  const regSpan = Math.max(1, t.regClosesAt - t.regOpensAt);
  const progress = Math.min(1, Math.max(0, (now - t.startsAt) / (t.endsAt - t.startsAt)));
  const out: FieldEntry[] = [];
  for (let i = 0; i < size; i++) {
    // registrations bunch up just before the start
    const joinedAt = t.regOpensAt + Math.pow(r(), 0.45) * regSpan * 0.92;
    const u = r(), v = r();
    // most finish down a little, a few run hot: a skewed spread around zero, in credits
    const z = Math.sqrt(-2 * Math.log(u || 1e-9)) * Math.cos(2 * Math.PI * v);
    const final = Math.round(t.credits * (Math.exp(z * 0.75 - 0.18) - 1) * 100) / 100;
    const name = `${BOT_NAMES[Math.floor(r() * BOT_NAMES.length)]}${r() < 0.45 ? Math.floor(r() * 90 + 10) : ''}`;
    const wobble = Math.sin(now / 47_000 + i * 1.7) * t.credits * 0.02 * (1 - progress);
    if (joinedAt > now) continue;
    const played = Math.min(1, Math.max(0, (now - Math.max(joinedAt, t.startsAt)) / (t.endsAt - Math.max(joinedAt, t.startsAt))));
    const profit = t.state === 'upcoming' ? 0 : Math.round((final * Math.pow(played, 0.85) + (t.state === 'live' ? wobble : 0)) * 100) / 100;
    out.push({ name, profit, joinedAt });
  }
  return out;
}

/** a stack below this share of the starting credits can't keep playing: the player is out (and may rebuy) */
export const BUST_SHARE = 0.01;
