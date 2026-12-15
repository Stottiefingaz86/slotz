/**
 * Blackjack: shared rules for the platform (which deals and settles) and the client (which draws the
 * table and re-checks every hand after a seed reveal).
 *
 * Rules: 8 decks, freshly shuffled for every hand. Dealer stands on all 17s and peeks for blackjack
 * with an ace or a ten showing (insurance is offered first on an ace). Blackjack pays 3:2, insurance
 * 2:1. Double on any first two cards, also after a split. One split (no re-split); split aces take one
 * card each; 21 on a split hand is not a blackjack. No surrender.
 * Return with basic strategy: 99.51% (3 billion simulated hands, tools/math/blackjack/sim.c).
 *
 * Side bets on the first cards: Perfect Pairs (player's two cards) and 21+3 (player's two + dealer's
 * up card). Exact returns for 8 decks: 95.90% and 96.30% (tools/math/blackjack/PAR.md).
 *
 * Shoe: the 416 cards in deck order (8 × 52), Fisher–Yates shuffled from the last card down; each
 * swap index is uniform below i+1, taken from HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`)
 * in 48-bit chunks with rejection. Cards are dealt from the top: player, dealer, player, dealer (hole),
 * then in order as the hand is played. The order is fixed before the first card is seen.
 */
import { hmacBytes } from './crypto.js';

export const BJ_DECKS = 8;
export const BJ_CARDS = 52 * BJ_DECKS;
/** return to player with basic strategy, main bet */
export const BJ_RTP = 0.9951;
export const PP_RTP = 0.959;
export const T21_RTP = 0.963;
/** the most a round can return, as a multiple of the main bet (split + double both hands, side bets at the main bet) */
export const BJ_MAX_X = 8 + 26 + 101;

/** card code 0…51: rank = code % 13 (0 = ace … 12 = king), suit = ⌊code / 13⌋ (♠ ♥ ♦ ♣) */
export const rankOf = (c: number) => c % 13;
export const suitOf = (c: number) => Math.floor(c / 13);
export const redCard = (c: number) => suitOf(c) === 1 || suitOf(c) === 2;
/** blackjack value: ace 1, faces 10 */
export const valueOf = (c: number) => Math.min(10, rankOf(c) + 1);
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['♠', '♥', '♦', '♣'];
export const cardName = (c: number) => RANKS[rankOf(c)]! + SUITS[suitOf(c)]!;

export function handTotal(cards: number[]) {
  let t = 0;
  let ace = false;
  for (const c of cards) {
    const v = valueOf(c);
    t += v;
    if (v === 1) ace = true;
  }
  const soft = ace && t + 10 <= 21;
  return { total: soft ? t + 10 : t, soft, low: t };
}
export const isBlackjack = (cards: number[]) => cards.length === 2 && handTotal(cards).total === 21;

// ------------------------------------------------------------------ shoe
export async function bjShoe(serverSeed: string, clientSeed: string, nonce: number): Promise<number[]> {
  const shoe = Array.from({ length: BJ_CARDS }, (_, i) => i % 52);
  const MAX = 2 ** 48;
  let cursor = 0;
  let buf: Uint8Array | null = null;
  let off = 0;
  const next48 = async () => {
    if (!buf || off + 6 > buf.byteLength) {
      buf = await hmacBytes(serverSeed, `${clientSeed}:${nonce}:${cursor++}`);
      off = 0;
    }
    const v = new DataView(buf.buffer, buf.byteOffset);
    const n = v.getUint16(off) * 2 ** 32 + v.getUint32(off + 2);
    off += 6;
    return n;
  };
  for (let i = BJ_CARDS - 1; i > 0; i--) {
    const m = i + 1;
    const limit = Math.floor(MAX / m) * m;
    let n = await next48();
    while (n >= limit) n = await next48();
    const j = n % m;
    const t = shoe[i]!;
    shoe[i] = shoe[j]!;
    shoe[j] = t;
  }
  return shoe;
}

/** 32-bit fingerprint of a shoe order (FNV-1a), kept on the round so a verify can match it */
export function shoeTicket(shoe: number[]) {
  let h = 0x811c9dc5;
  for (const c of shoe) {
    h ^= c;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// ------------------------------------------------------------------ side bets
export type PairKind = 'perfect' | 'coloured' | 'mixed';
export type T21Kind = 'suitedTrips' | 'straightFlush' | 'trips' | 'straight' | 'flush';
export const PP_PAYS: Record<PairKind, number> = { perfect: 25, coloured: 12, mixed: 6 };
export const T21_PAYS: Record<T21Kind, number> = { suitedTrips: 100, straightFlush: 40, trips: 30, straight: 10, flush: 5 };
export const PP_LABEL: Record<PairKind, string> = { perfect: 'Perfect Pair', coloured: 'Coloured Pair', mixed: 'Mixed Pair' };
export const T21_LABEL: Record<T21Kind, string> = { suitedTrips: 'Suited Trips', straightFlush: 'Straight Flush', trips: 'Three of a Kind', straight: 'Straight', flush: 'Flush' };

export function pairKind(a: number, b: number): PairKind | null {
  if (rankOf(a) !== rankOf(b)) return null;
  if (a === b) return 'perfect';
  return redCard(a) === redCard(b) ? 'coloured' : 'mixed';
}

export function t21Kind(a: number, b: number, c: number): T21Kind | null {
  const r = [rankOf(a), rankOf(b), rankOf(c)].sort((x, y) => x - y);
  const flush = suitOf(a) === suitOf(b) && suitOf(b) === suitOf(c);
  const trips = r[0] === r[2];
  const straight = new Set(r).size === 3 && (r[2]! - r[0]! === 2 || (r[0] === 0 && r[1] === 11 && r[2] === 12));
  if (trips && flush) return 'suitedTrips';
  if (straight && flush) return 'straightFlush';
  if (trips) return 'trips';
  if (straight) return 'straight';
  if (flush) return 'flush';
  return null;
}

// ------------------------------------------------------------------ the hand
export type BjAction = 'hit' | 'stand' | 'double' | 'split' | 'insurance' | 'noInsurance';
export type HandResult = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

export interface BjHand {
  cards: number[];
  /** stake on this hand (micros) */
  bet: number;
  doubled?: boolean;
  /** from a split */
  split?: boolean;
  done?: boolean;
  result?: HandResult;
  /** returned on this hand, stake included (micros) */
  win?: number;
}

export interface BjSide {
  bet: number;
  kind?: PairKind | T21Kind | null;
  /** pays to 1 */
  x?: number;
  /** returned, stake included */
  win?: number;
}

export interface BjGame {
  /** the shoe position of the next card */
  next: number;
  bet: number;
  hands: BjHand[];
  active: number;
  dealer: number[];
  phase: 'insurance' | 'player' | 'done';
  insurance?: { bet: number; win?: number };
  side: { pp?: BjSide; t21?: BjSide };
  /** cards in the order they left the shoe, with where they went (h0, h1, d) */
  log: string[];
  /** actions taken, in order */
  actions: BjAction[];
  /** everything staked so far and everything returned (micros) */
  staked: number;
  returned: number;
  /** the dealer showed blackjack (peek) */
  dealerBj?: boolean;
}

export function bjDeal(shoe: number[], bet: number, pp = 0, t21 = 0): BjGame {
  const g: BjGame = { next: 0, bet, hands: [{ cards: [], bet }], active: 0, dealer: [], phase: 'player', side: {}, log: [], actions: [], staked: bet + pp + t21, returned: 0 };
  const take = (to: string) => {
    const c = shoe[g.next++]!;
    g.log.push(to);
    return c;
  };
  g.hands[0]!.cards.push(take('h0'));
  g.dealer.push(take('d'));
  g.hands[0]!.cards.push(take('h0'));
  g.dealer.push(take('d'));
  const [p0, p1] = g.hands[0]!.cards as [number, number];
  if (pp > 0) {
    const kind = pairKind(p0, p1);
    const x = kind ? PP_PAYS[kind] : 0;
    g.side.pp = { bet: pp, kind, x, win: kind ? pp * (x + 1) : 0 };
  }
  if (t21 > 0) {
    const kind = t21Kind(p0, p1, g.dealer[0]!);
    const x = kind ? T21_PAYS[kind] : 0;
    g.side.t21 = { bet: t21, kind, x, win: kind ? t21 * (x + 1) : 0 };
  }
  g.returned += (g.side.pp?.win ?? 0) + (g.side.t21?.win ?? 0);
  if (valueOf(g.dealer[0]!) === 1) g.phase = 'insurance';
  else peek(shoe, g);
  return g;
}

/** with an ace or ten up the dealer checks for blackjack; a player blackjack settles at once */
function peek(shoe: number[], g: BjGame) {
  g.phase = 'player';
  const up = valueOf(g.dealer[0]!);
  const dealerBj = (up === 1 || up === 10) && isBlackjack(g.dealer);
  const playerBj = isBlackjack(g.hands[0]!.cards);
  if (dealerBj || playerBj) {
    g.dealerBj = dealerBj;
    g.hands[0]!.done = true;
    settle(shoe, g);
  }
}

export function canDouble(g: BjGame) {
  const h = g.hands[g.active];
  return g.phase === 'player' && !!h && h.cards.length === 2 && !h.done && !(h.split && valueOf(h.cards[0]!) === 1);
}
export function canSplit(g: BjGame) {
  const h = g.hands[0]!;
  return g.phase === 'player' && g.hands.length === 1 && h.cards.length === 2 && !h.done && valueOf(h.cards[0]!) === valueOf(h.cards[1]!);
}
export function legalActions(g: BjGame): BjAction[] {
  if (g.phase === 'insurance') return ['insurance', 'noInsurance'];
  if (g.phase !== 'player') return [];
  const a: BjAction[] = ['hit', 'stand'];
  if (canDouble(g)) a.push('double');
  if (canSplit(g)) a.push('split');
  return a;
}
/** what an action costs on top of the stake so far (micros) */
export function actionCost(g: BjGame, a: BjAction) {
  if (a === 'double') return g.hands[g.active]!.bet;
  if (a === 'split') return g.bet;
  if (a === 'insurance') return Math.floor(g.bet / 2);
  return 0;
}

/** play one action; returns false if it is not allowed now. Mutates g. */
export function bjAct(shoe: number[], g: BjGame, a: BjAction): boolean {
  if (!legalActions(g).includes(a)) return false;
  g.actions.push(a);
  if (a === 'insurance' || a === 'noInsurance') {
    if (a === 'insurance') {
      const b = actionCost(g, a);
      g.insurance = { bet: b };
      g.staked += b;
    }
    peek(shoe, g);
    if (g.insurance && g.phase === 'done') {
      // settled already in peek → settle() paid insurance
    }
    return true;
  }
  const h = g.hands[g.active]!;
  const take = () => {
    const c = shoe[g.next++]!;
    g.log.push('h' + g.active);
    return c;
  };
  if (a === 'hit') {
    h.cards.push(take());
    if (handTotal(h.cards).total >= 21) h.done = true;
  } else if (a === 'stand') {
    h.done = true;
  } else if (a === 'double') {
    g.staked += h.bet;
    h.bet *= 2;
    h.doubled = true;
    h.cards.push(take());
    h.done = true;
  } else if (a === 'split') {
    g.staked += g.bet;
    const second: BjHand = { cards: [h.cards.pop()!], bet: g.bet, split: true };
    h.split = true;
    g.hands.push(second);
    const aces = valueOf(h.cards[0]!) === 1;
    h.cards.push(take());
    g.active = 1;
    second.cards.push(take());
    g.active = 0;
    if (aces) {
      h.done = true;
      second.done = true;
    } else {
      if (handTotal(h.cards).total === 21) h.done = true;
      if (handTotal(second.cards).total === 21) second.done = true;
    }
  }
  advance(shoe, g);
  return true;
}

function advance(shoe: number[], g: BjGame) {
  while (g.active < g.hands.length && g.hands[g.active]!.done) g.active++;
  if (g.active >= g.hands.length) {
    g.active = g.hands.length - 1;
    dealerPlays(shoe, g);
    settle(shoe, g);
  }
}

function dealerPlays(shoe: number[], g: BjGame) {
  const live = g.hands.some((h) => handTotal(h.cards).total <= 21);
  if (!live) return;
  while (handTotal(g.dealer).total < 17) {
    g.dealer.push(shoe[g.next++]!);
    g.log.push('d');
  }
}

function settle(_shoe: number[], g: BjGame) {
  const d = handTotal(g.dealer).total;
  const dBj = isBlackjack(g.dealer);
  for (const h of g.hands) {
    const p = handTotal(h.cards).total;
    const natural = !h.split && isBlackjack(h.cards);
    let r: HandResult;
    if (natural && dBj) r = 'push';
    else if (natural) r = 'blackjack';
    else if (dBj) r = 'lose';
    else if (p > 21) r = 'bust';
    else if (d > 21 || p > d) r = 'win';
    else if (p === d) r = 'push';
    else r = 'lose';
    h.result = r;
    h.done = true;
    h.win = r === 'blackjack' ? Math.floor(h.bet * 2.5) : r === 'win' ? h.bet * 2 : r === 'push' ? h.bet : 0;
    g.returned += h.win;
  }
  if (g.insurance) {
    g.insurance.win = dBj ? g.insurance.bet * 3 : 0;
    g.returned += g.insurance.win;
  }
  g.phase = 'done';
}

/** replay a whole round from the shoe and the actions (verification) */
export function bjReplay(shoe: number[], bet: number, pp: number, t21: number, actions: BjAction[]) {
  const g = bjDeal(shoe, bet, pp, t21);
  for (const a of actions) if (!bjAct(shoe, g, a)) break;
  return g;
}

/**
 * What the table shows the player: the hole card stays hidden (null) until the dealer plays,
 * and no shoe positions leave the server.
 */
export function bjPublic(g: BjGame) {
  const reveal = g.phase === 'done';
  return {
    bet: g.bet,
    phase: g.phase,
    active: g.active,
    hands: g.hands.map((h) => ({ cards: h.cards, bet: h.bet, doubled: !!h.doubled, split: !!h.split, done: !!h.done, result: h.result, win: h.win, total: handTotal(h.cards) })),
    dealer: reveal ? g.dealer : [g.dealer[0]!, null],
    dealerTotal: reveal ? handTotal(g.dealer) : handTotal([g.dealer[0]!]),
    insurance: g.insurance,
    side: g.side,
    actions: legalActions(g),
    staked: g.staked,
    returned: g.returned,
    dealerBj: !!g.dealerBj,
  };
}
export type BjPublic = ReturnType<typeof bjPublic>;

// ------------------------------------------------------------------ basic strategy (the "hint")
/** the basic-strategy play for these rules (also what the simulator uses) */
export function basicStrategy(g: BjGame | BjPublic): BjAction | null {
  if (g.phase === 'insurance') return 'noInsurance';
  if (g.phase !== 'player') return null;
  const h = g.hands[g.active]!;
  const up = valueOf(g.dealer[0]!);
  const u = up === 1 ? 11 : up;
  const legal = 'next' in g ? legalActions(g) : g.actions;
  const may = (a: BjAction) => legal.includes(a);
  if (may('split')) {
    const v = valueOf(h.cards[0]!);
    if (v === 1 || v === 8) return 'split';
    if (v === 9 && ((u >= 2 && u <= 6) || u === 8 || u === 9)) return 'split';
    if (v === 7 && u <= 7) return 'split';
    if (v === 6 && u <= 6) return 'split';
    if (v === 4 && (u === 5 || u === 6)) return 'split';
    if ((v === 2 || v === 3) && u <= 7) return 'split';
  }
  const t = handTotal(h.cards);
  let a: 'H' | 'S' | 'D' | 'Ds';
  if (t.soft) {
    const o = t.total - 11;
    if (o >= 8) a = 'S';
    else if (o === 7) a = u >= 3 && u <= 6 ? 'Ds' : u <= 8 ? 'S' : 'H';
    else if (o === 6) a = u >= 3 && u <= 6 ? 'D' : 'H';
    else if (o === 4 || o === 5) a = u >= 4 && u <= 6 ? 'D' : 'H';
    else a = u === 5 || u === 6 ? 'D' : 'H';
  } else {
    const x = t.total;
    if (x >= 17) a = 'S';
    else if (x >= 13) a = u <= 6 ? 'S' : 'H';
    else if (x === 12) a = u >= 4 && u <= 6 ? 'S' : 'H';
    else if (x === 11) a = u <= 10 ? 'D' : 'H';
    else if (x === 10) a = u <= 9 ? 'D' : 'H';
    else if (x === 9) a = u >= 3 && u <= 6 ? 'D' : 'H';
    else a = 'H';
  }
  if (a === 'D') return may('double') ? 'double' : 'hit';
  if (a === 'Ds') return may('double') ? 'double' : 'stand';
  return a === 'S' ? 'stand' : 'hit';
}
