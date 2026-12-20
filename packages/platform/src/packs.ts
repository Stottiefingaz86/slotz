/**
 * Booster packs: a player buys a pack, opens it (provably fair) and gets one prize: free
 * spins on a slot, free bets on an Original, free scratch cards, or a bonus round ready to play. Redeeming the prize grants it and opens
 * the game with it switched on; a prize the player does not want can be sold back.
 *
 * Prize values are what the prize returns on average: spins × bet × the game's average
 * payout per spin, or bet × the average payout of that bonus. A pack's RTP is the weighted
 * average prize value over its price.
 */
import type { Micros } from './types.js';

export const MICRO = 1_000_000;

/** average payout, in bets, of each game mode a pack can award (checked against the books by tests) */
export const MODE_EV: Record<string, Record<string, number>> = {
  'thunder-wheel': { base: 0.96, bonusBuy: 28.86, buyCoins: 65.416, buyCharged: 86.58, buySurge: 962 },
  'lantern-lode': { base: 0.917, motherLode: 77.178 },
  // Originals at their standard RTP (the casino can set them lower in Games → Originals RTP) and the scratch card series
  dice: { base: 0.99 },
  plinko: { base: 0.99 },
  wheel: { base: 0.99 },
  crash: { base: 0.99 },
  chicken: { base: 0.99 },
  roulette: { base: 36 / 37 },
  'gold-bullion': { base: 0.92 },
  'emerald-fortune': { base: 0.92 },
  'tycoon-street': { base: 0.92 },
};

/** what a game's free rounds are called: spins on a slot, bets on an Original, cards on a scratch card */
export const FREE_WORD: Record<string, 'spins' | 'bets' | 'cards'> = {
  dice: 'bets', plinko: 'bets', wheel: 'bets', crash: 'bets', chicken: 'bets', roulette: 'bets',
  'gold-bullion': 'cards', 'emerald-fortune': 'cards', 'tycoon-street': 'cards',
};
export const freeWord = (gameId: string) => FREE_WORD[gameId] ?? 'spins';
const Cap = (w: string) => w[0]!.toUpperCase() + w.slice(1);

/** what each bonus costs to buy, in bets (Gold Rush can't be bought: it's worth its average win) */
export const MODE_COST: Record<string, Record<string, number>> = {
  'thunder-wheel': { bonusBuy: 30, buyCoins: 68, buyCharged: 90, buySurge: 1000 },
};

/** what a bonus round is called to players */
export const MODE_NAME: Record<string, Record<string, string>> = {
  'thunder-wheel': { bonusBuy: 'Bonus Buy', buyCoins: 'Coin Bonus', buyCharged: 'Charged Bonus', buySurge: 'Surge Bonus' },
  'lantern-lode': { motherLode: 'Gold Rush' },
};

export interface PackPrize {
  /** unique within its pack */
  id: string;
  gameId: string;
  kind: 'spins' | 'bonus';
  /** 'base' for spins, the bonus mode for a bonus round */
  mode: string;
  /** spins, or 1 for a bonus round */
  count: number;
  /** bet per spin or bonus, USD micros */
  bet: Micros;
  weight: number;
}

export interface Pack {
  id: string;
  name: string;
  /** strip under the art: FREE SPINS PACK / BONUS PACK */
  label: string;
  /** one line for the shop */
  blurb: string;
  /** USD micros */
  price: Micros;
  /** painted front, relative to the site root */
  art: string;
  /** strip and glow colour */
  color: string;
  /** share of a prize's value paid when the player sells it back */
  sellBack: number;
  status: 'live' | 'hidden';
  sort: number;
  prizes: PackPrize[];
  updatedAt?: number;
}

/** what a player got from one pack */
export interface PackOpen {
  id: string;
  operatorId: string;
  playerId: string;
  packId: string;
  packName: string;
  prize: PackPrize;
  /** the prize as players read it */
  title: string;
  tier: number;
  /** chance of this prize, 0..1 */
  chance: number;
  currency: string;
  /** what was paid, in the currency (0 for an operator-charged or demo open) */
  price: Micros;
  /** average return of the prize, in the currency */
  value: Micros;
  /** what the prize would cost to buy (spins × bet, or the bonus buy price), in the currency */
  worth?: Micros;
  /** paid if sold back, in the currency */
  sellValue: Micros;
  status: 'unclaimed' | 'redeemed' | 'sold';
  grantId?: string;
  /** provably fair: the pick is fairInt(total weight, serverSeed, clientSeed, nonce) */
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  ticket: number;
  createdAt: number;
  closedAt?: number;
}

const usd = (n: number) => Math.round(n * MICRO);
let n = 0;
const S = (gameId: string, count: number, bet: number, weight: number): PackPrize => ({ id: `p${++n}`, gameId, kind: 'spins', mode: 'base', count, bet: usd(bet), weight });
const B = (gameId: string, mode: string, bet: number, weight: number): PackPrize => ({ id: `p${++n}`, gameId, kind: 'bonus', mode, count: 1, bet: usd(bet), weight });
const PM = 'thunder-wheel';
const LL = 'lantern-lode';
const ids = (list: PackPrize[]) => list.map((p, i) => ({ ...p, id: `p${i + 1}` }));

/** the packs the studio ships; the back office can change price, odds and status */
export const DEFAULT_PACKS: Pack[] = [
  {
    id: 'starter', name: 'Starter', label: 'FREE PLAY PACK', blurb: 'A bit of everything: free spins, free bets, scratch cards and bonus rounds.', price: usd(5),
    art: 'packs/starter.jpg', color: '#14b8a6', sellBack: 0.8, status: 'live', sort: 1,
    prizes: ids([
      S(PM, 5, 0.1, 17943), S(LL, 5, 0.1, 18345), S('dice', 5, 0.2, 12638), S('plinko', 10, 0.2, 9036), S('gold-bullion', 5, 0.5, 8403), S(PM, 20, 0.2, 6557),
      S('chicken', 10, 0.5, 5798), B(PM, 'bonusBuy', 0.2, 5383), B(LL, 'motherLode', 0.1, 4677), S('crash', 10, 1, 4145), S('tycoon-street', 10, 2, 3071),
      B(PM, 'bonusBuy', 1, 2470), B(LL, 'motherLode', 1, 1534),
    ]),
  },
  {
    id: 'originals', name: 'Originals', label: 'FREE BETS PACK', blurb: 'Free bets on Chicken, Crash, Dice, Plinko, Wheel and Roulette.', price: usd(10),
    art: 'packs/originals.jpg', color: '#3b82f6', sellBack: 0.8, status: 'live', sort: 2,
    prizes: ids([
      S('dice', 10, 0.2, 23438), S('plinko', 10, 0.2, 23438), S('chicken', 10, 0.5, 12207), S('crash', 10, 0.5, 12207), S('wheel', 20, 0.5, 7452), S('roulette', 10, 1, 7545),
      S('dice', 20, 1, 4550), S('plinko', 25, 1, 3881), S('crash', 10, 5, 2370), S('chicken', 20, 5, 1447), S('roulette', 10, 10, 1465),
    ]),
  },
  {
    id: 'scratch', name: 'Scratch Cards', label: 'FREE CARDS PACK', blurb: 'Free cards on Gold Bullion, Emerald Fortune and Tycoon Street.', price: usd(10),
    art: 'packs/scratch.jpg', color: '#f2c230', sellBack: 0.8, status: 'live', sort: 3,
    prizes: ids([
      S('emerald-fortune', 5, 0.5, 26871), S('gold-bullion', 5, 0.5, 26871), S('tycoon-street', 10, 0.5, 15993), S('emerald-fortune', 10, 1, 9519), S('gold-bullion', 10, 1, 9519),
      S('tycoon-street', 5, 4, 5665), S('gold-bullion', 10, 5, 2853), S('emerald-fortune', 10, 10, 1698), S('tycoon-street', 20, 10, 1011),
    ]),
  },
  {
    id: 'power-monger', name: 'Power Monger', label: 'FREE SPINS PACK', blurb: 'Free spins and every Power Monger bonus, up to the Surge.', price: usd(20),
    art: 'packs/power-monger.jpg', color: '#8b5cf6', sellBack: 0.8, status: 'live', sort: 4,
    prizes: ids([S(PM, 10, 0.2, 38260), S(PM, 20, 0.2, 24130), S(PM, 20, 0.5, 13119), S(PM, 25, 1, 7133), S(PM, 50, 1, 4499), B(PM, 'bonusBuy', 1, 6310), B(PM, 'buyCoins', 1, 3662), B(PM, 'buyCharged', 2, 1917), B(PM, 'buySurge', 0.5, 972)]),
  },
  {
    id: 'lantern-lode', name: 'Lantern Lode', label: 'FREE SPINS PACK', blurb: 'Free spins and Gold Rush bonuses in the gem mine.', price: usd(20),
    art: 'packs/lantern-lode.jpg', color: '#10b981', sellBack: 0.8, status: 'live', sort: 5,
    prizes: ids([S(LL, 10, 0.2, 33130), S(LL, 20, 0.2, 22682), S(LL, 20, 0.5, 13745), S(LL, 25, 1, 8330), S(LL, 50, 1, 5703), B(LL, 'motherLode', 0.2, 10340), B(LL, 'motherLode', 1, 4290), B(LL, 'motherLode', 5, 1780)]),
  },
  {
    id: 'bonus-buy', name: 'Bonus Buy', label: 'BONUS PACK', blurb: 'Every prize is a bonus round, ready to play.', price: usd(50),
    art: 'packs/bonus-buy.jpg', color: '#ec4899', sellBack: 0.8, status: 'live', sort: 6,
    prizes: ids([B(PM, 'bonusBuy', 0.5, 26732), B(LL, 'motherLode', 0.2, 25290), B(PM, 'bonusBuy', 1, 15115), B(LL, 'motherLode', 0.5, 11902), B(PM, 'buyCoins', 1, 7710), B(PM, 'buyCharged', 1, 6122), B(LL, 'motherLode', 2, 3805), B(PM, 'buyCharged', 3, 2480), B(PM, 'buySurge', 1, 845)]),
  },
  {
    id: 'mega-bonus', name: 'Mega Bonus', label: 'BONUS PACK', blurb: 'Big-bet bonus rounds, up to a $5 Surge.', price: usd(350),
    art: 'packs/mega-bonus.jpg', color: '#f43f5e', sellBack: 0.8, status: 'live', sort: 7,
    prizes: ids([B(PM, 'bonusBuy', 5, 27663), B(LL, 'motherLode', 2, 25915), B(PM, 'buyCoins', 4, 15538), B(LL, 'motherLode', 4, 13238), B(PM, 'buyCharged', 5, 9539), B(PM, 'buySurge', 1, 4400), B(LL, 'motherLode', 20, 2783), B(PM, 'buySurge', 5, 925)]),
  },
];

/** average return of a prize in USD micros, or NaN if the game mode is unknown */
export function prizeValue(p: PackPrize): Micros {
  const ev = MODE_EV[p.gameId]?.[p.mode];
  return ev === undefined ? NaN : Math.round(p.count * p.bet * ev);
}

/** what a prize is worth to a player: the price of those spins or of that bonus buy, USD micros */
export function prizeWorth(p: PackPrize): Micros {
  if (p.kind === 'spins') return p.count * p.bet;
  const cost = MODE_COST[p.gameId]?.[p.mode];
  return cost ? p.count * p.bet * cost : prizeValue(p);
}

export const modeName = (gameId: string, mode: string) => MODE_NAME[gameId]?.[mode] ?? 'Bonus';

const money = (m: Micros, sym = '$') => `${sym}${(m / MICRO).toFixed(m % MICRO === 0 && m >= 10 * MICRO ? 0 : 2)}`;

/** "20 × $0.50 Free Spins" / "10 × $1.00 Free Bets" / "Gold Rush at $1.00" (game name added by the caller) */
export function prizeTitle(p: PackPrize, gameName: string) {
  return p.kind === 'spins' ? `${p.count} × ${money(p.bet)} Free ${Cap(freeWord(p.gameId))}: ${gameName}` : `${modeName(p.gameId, p.mode)} at ${money(p.bet)}: ${gameName}`;
}

/** tier 1 is the rarest, most valuable band: by value against the pack price */
export function prizeTier(p: PackPrize, price: Micros) {
  const r = prizeValue(p) / price;
  return r >= 5 ? 1 : r >= 1.5 ? 2 : r >= 0.5 ? 3 : 4;
}

/** RTP, hit chances and values of a pack, for the shop and the back office */
export function packStats(pack: Pack) {
  const total = pack.prizes.reduce((s, p) => s + p.weight, 0);
  const prizes = pack.prizes.map((p) => ({ ...p, value: prizeValue(p), worth: prizeWorth(p), chance: total ? p.weight / total : 0, tier: prizeTier(p, pack.price) }));
  const ev = prizes.reduce((s, p) => s + p.value * p.chance, 0);
  return { total, prizes, ev: Math.round(ev), rtp: pack.price ? ev / pack.price : 0, top: Math.max(0, ...prizes.map((p) => p.worth)) };
}

export function validatePack(p: Pack) {
  if (!/^[a-z0-9-]{2,40}$/.test(p.id)) throw new Error('id: a-z, 0-9 and dashes');
  if (!p.name?.trim() || p.name.length > 40) throw new Error('name: 1 to 40 characters');
  if (!(p.price > 0)) throw new Error('price must be above zero');
  if (!(p.sellBack >= 0 && p.sellBack <= 1)) throw new Error('sell back: 0% to 100%');
  if (!p.prizes.length) throw new Error('a pack needs at least one prize');
  for (const x of p.prizes) {
    if (!(x.weight >= 0 && Number.isInteger(x.weight))) throw new Error('weights: whole numbers, 0 or more');
    if (!(x.count >= 1 && x.count <= 1000)) throw new Error('spins: 1 to 1000');
    if (!(x.bet > 0)) throw new Error('bet must be above zero');
    if (Number.isNaN(prizeValue(x))) throw new Error(`${x.gameId} ${x.mode}: not a game mode packs can award`);
  }
  if (!p.prizes.some((x) => x.weight > 0)) throw new Error('at least one prize needs a weight');
}
