/**
 * The demo's live bets: a stream of other players' bets, fixed by the clock (every 1.5 s may carry one),
 * so every visitor sees the same feed without anything stored. High rollers have their own, slower stream.
 * Real rounds are merged in by the platform; this only fills the room.
 */
const NAMES = ['lucky_lemur', 'spinwizard', 'NeonNomad', 'reelqueen', 'CashCowboy', 'midnightminer', 'goldfinch', 'TurboTom', 'pixelpanda', 'quietbluff', 'jackpotjules', 'risingtide', 'mr_multiplier', 'ByteBandit', 'velvetvault', 'saltyseven', 'nova_x', 'thunderhoof', 'Ruby_R', 'lanternlad', 'crashtest', 'mintcondition', 'BigBlindBen', 'hopefulhal', 'sol_surfer', 'DegenDan', 'kiwi_kate', 'amberwave', 'hexhunter', 'zenreels', 'whale_watch', 'highroll_hugo'];
const CURS: [string, number][] = [['USDT', 34], ['USD', 18], ['BTC', 14], ['ETH', 12], ['SOL', 10], ['LTC', 6], ['USDC', 6]];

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
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

export interface FeedBet {
  id: string;
  gameId: string;
  user: string;
  hidden: boolean;
  /** a stand-in VIP tier for the medal */
  tier: number;
  at: number;
  currency: string;
  betUsd: number;
  x: number;
  sim: true;
}

/** the simulated bets between `from` and `to`; `high` is the high-roller stream */
export function feedStream(games: string[], from: number, to: number, high = false): FeedBet[] {
  if (!games.length) return [];
  const step = high ? 7_000 : 1_500;
  const out: FeedBet[] = [];
  for (let k = Math.floor(to / step); k * step >= from; k--) {
    const r = rng(hash(`${high ? 'hr' : 'feed'}-${k}`));
    if (r() > (high ? 0.85 : 0.8)) continue;
    const gameId = games[Math.floor(r() * games.length)]!;
    const hidden = r() < 0.28;
    const user = `${NAMES[Math.floor(r() * NAMES.length)]}${r() < 0.5 ? Math.floor(r() * 900 + 100) : ''}`;
    let pick = r() * 100;
    let currency = 'USDT';
    for (const [c, w] of CURS) if ((pick -= w) < 0) {
      currency = c;
      break;
    }
    // stakes: a few dollars typically, a long tail; high rollers start around $100
    const betUsd = high ? Math.round(Math.exp(gauss(r) * 0.8 + 5.4) * 100) / 100 + 100 : Math.max(0.1, Math.round(Math.exp(gauss(r) * 1.25 + 1.6) * 100) / 100);
    const u = r();
    // most rounds lose, some return a little, a few land big
    const x = u < 0.56 ? 0 : u < 0.86 ? Math.round((0.2 + r() * 1.9) * 100) / 100 : u < 0.985 ? Math.round((2 + Math.pow(r(), 2) * 18) * 100) / 100 : Math.round((20 + Math.pow(r(), 3) * 480) * 100) / 100;
    out.push({ id: `sim-${high ? 'h' : 'f'}${k}`, gameId, user, hidden, tier: Math.floor(r() * (high ? 4 : 6)) + (high ? 3 : 0), at: k * step + Math.floor(r() * step * 0.8), currency, betUsd, x, sim: true });
  }
  return out;
}
