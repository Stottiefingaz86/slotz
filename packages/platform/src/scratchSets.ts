/**
 * Scratch card type "sets" (Tycoon Street): a property board game card.
 *   - 12 title-deed panels, each one street from one of 8 colour sets (3 streets per set).
 *   - Find all 3 streets of a colour: win that set's rent. Several sets add up.
 *   - The RENT MULTIPLIER panel multiplies the whole win (1×, 2×, 3×, 5× or 10×).
 *
 * Same method as the numbers card: the win (sets + multiplier) is drawn first from a fixed series
 * of 10,000,000 cards, then the card is printed to pay exactly that. setsPay() reads the printed
 * card by the rules; tests check it always equals the drawn win. RTP 92.00% exactly, 1 in 3.13 wins.
 */
import { SeedStream } from './scratch.js';

export const SET_COLOURS = ['brown', 'lightblue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkblue'] as const;
export type SetColour = (typeof SET_COLOURS)[number];
/** a complete set's rent, × stake */
export const SET_RENT: Record<SetColour, number> = { brown: 1, lightblue: 2, pink: 3, orange: 5, red: 10, yellow: 25, green: 100, darkblue: 1000 };
export const SET_MULTIPLIERS = [1, 2, 3, 5, 10] as const;
export const SETS_PANELS = 12;
export const SETS_SERIES_SIZE = 10_000_000;
export const SETS_MAX_X = 10000;

/** every winning card in a series of 10,000,000: which sets complete, the multiplier, how many cards */
export const SETS_SERIES: { sets: SetColour[]; mult: number; count: number }[] = [
  { sets: ['darkblue'], mult: 10, count: 2 },
  { sets: ['darkblue'], mult: 5, count: 4 },
  { sets: ['darkblue'], mult: 2, count: 15 },
  { sets: ['darkblue'], mult: 1, count: 80 },
  { sets: ['green'], mult: 5, count: 60 },
  { sets: ['green', 'yellow'], mult: 2, count: 150 },
  { sets: ['green'], mult: 2, count: 300 },
  { sets: ['yellow'], mult: 5, count: 600 },
  { sets: ['green'], mult: 1, count: 1_500 },
  { sets: ['yellow'], mult: 2, count: 3_000 },
  { sets: ['red', 'orange'], mult: 2, count: 4_000 },
  { sets: ['red'], mult: 3, count: 6_000 },
  { sets: ['yellow'], mult: 1, count: 12_000 },
  { sets: ['brown', 'orange'], mult: 2, count: 15_000 },
  { sets: ['orange'], mult: 2, count: 40_000 },
  { sets: ['red'], mult: 1, count: 70_000 },
  { sets: ['pink'], mult: 2, count: 80_000 },
  { sets: ['lightblue'], mult: 3, count: 60_000 },
  { sets: ['orange'], mult: 1, count: 220_000 },
  { sets: ['brown', 'lightblue'], mult: 1, count: 150_000 },
  { sets: ['pink'], mult: 1, count: 400_000 },
  { sets: ['brown'], mult: 2, count: 250_000 },
  { sets: ['lightblue'], mult: 1, count: 700_000 },
  { sets: ['brown'], mult: 1, count: 1_177_500 },
];
const rowX = (r: { sets: SetColour[]; mult: number }) => r.sets.reduce((a, s) => a + SET_RENT[s], 0) * r.mult;
const WINNERS = SETS_SERIES.reduce((a, r) => a + r.count, 0);
export const SETS_LOSERS = SETS_SERIES_SIZE - WINNERS;
export const SETS_RTP = SETS_SERIES.reduce((a, r) => a + r.count * rowX(r), 0) / SETS_SERIES_SIZE;
export const SETS_HIT = WINNERS / SETS_SERIES_SIZE;

/** invented street names, three per colour set (no names from any real board game) */
export const STREETS: Record<SetColour, [string, string, string]> = {
  brown: ['Cobble Lane', 'Mill Row', 'Tanner Way'],
  lightblue: ['Harbour View', 'Gull Street', 'Pier Road'],
  pink: ['Rose Court', 'Peony Walk', 'Blossom Row'],
  orange: ['Amber Street', 'Copper Hill', 'Saffron Road'],
  red: ['Crimson Avenue', 'Ruby Square', 'Scarlet Place'],
  yellow: ['Golden Mile', 'Sunflower Drive', 'Honey Lane'],
  green: ['Emerald Park', 'Ivy Gardens', 'Willow Crescent'],
  darkblue: ['Sapphire Heights', 'Royal Terrace', 'Midnight Plaza'],
};

export interface SetsPanel {
  colour: SetColour;
  /** 0–2: which of the colour's three streets */
  street: number;
}
export interface SetsCard {
  type: 'sets';
  panels: SetsPanel[];
  mult: number;
  /** the drawn win, × stake */
  x: number;
  ticket: number;
}

export function setsWinAt(ticket: number) {
  let r = ticket;
  for (const row of SETS_SERIES) {
    if (r < row.count) return row;
    r -= row.count;
  }
  return null;
}

/** Print the card for (serverSeed, clientSeed, nonce). forceTicket: tests only. */
export async function setsCard(serverSeed: string, clientSeed: string, nonce: number, forceTicket?: number): Promise<SetsCard> {
  const rng = new SeedStream(serverSeed, clientSeed, nonce);
  const drawn = await rng.below(SETS_SERIES_SIZE);
  const ticket = forceTicket ?? drawn;
  const row = setsWinAt(ticket);
  const winSets = row?.sets ?? [];
  const panels: SetsPanel[] = [];
  // winning sets: all three streets
  for (const s of winSets) for (let i = 0; i < 3; i++) panels.push({ colour: s, street: i });
  // the rest: at most two streets of any other colour; big sets often show two (a near miss)
  const others = SET_COLOURS.filter((c) => !winSets.includes(c));
  const left = SETS_PANELS - panels.length;
  const count = new Map<SetColour, number>();
  const weights = others.map((c) => ({ brown: 8, lightblue: 8, pink: 7, orange: 7, red: 6, yellow: 6, green: 6, darkblue: 7 })[c]);
  for (let i = 0; i < left; i++) {
    const ok = others.filter((c) => (count.get(c) ?? 0) < 2);
    const c = await rng.weighted(ok, ok.map((o) => weights[others.indexOf(o)]!));
    count.set(c, (count.get(c) ?? 0) + 1);
  }
  for (const [c, n] of count) {
    const streets = await rng.shuffle([0, 1, 2]);
    for (let i = 0; i < n; i++) panels.push({ colour: c, street: streets[i]! });
  }
  await rng.shuffle(panels);
  // multiplier: the drawn one on winners; any value on losers (they pay nothing)
  const mult = row ? row.mult : await rng.weighted([...SET_MULTIPLIERS], [40, 25, 15, 12, 8]);
  return { type: 'sets', panels, mult, x: row ? rowX(row) : 0, ticket };
}

/** Read a printed card by the rules: complete sets × multiplier. */
export function setsPay(card: Pick<SetsCard, 'panels' | 'mult'>) {
  const n = new Map<SetColour, Set<number>>();
  for (const p of card.panels) {
    if (!n.has(p.colour)) n.set(p.colour, new Set());
    n.get(p.colour)!.add(p.street);
  }
  const sets = SET_COLOURS.filter((c) => (n.get(c)?.size ?? 0) === 3);
  const rent = sets.reduce((a, s) => a + SET_RENT[s], 0);
  return { x: rent * card.mult, sets, rent };
}
