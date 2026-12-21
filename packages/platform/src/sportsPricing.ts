/**
 * Sports bet pricing, shared by the betslip (in the browser) and the server (which re-prices every bet it takes),
 * so a slip and the bet it places always agree.
 *
 * Prices are American odds (-150, +120). A pick from one game joins the others from that game as a same game
 * parlay: the book takes a little off each extra leg, because legs from one game go together. Parlay Boost lifts
 * the winnings of a parlay with three or more legs at -200 or longer.
 */
export type PricedPick = { fid: string; price: number };

/** American odds as a decimal multiplier: -150 → 1.667, +120 → 2.2 */
export const decOf = (american: number) => (american > 0 ? 1 + american / 100 : 1 + 100 / -american);

/** Parlay Boost by number of qualifying legs: 3 legs ×1.05 up to 12 legs ×1.50 */
export const BOOST_AT: [number, number][] = [[3, 1.05], [4, 1.1], [5, 1.15], [6, 1.2], [7, 1.25], [8, 1.3], [9, 1.35], [10, 1.4], [11, 1.45], [12, 1.5]];
/** legs shorter than this don't count toward the boost */
export const BOOST_MIN = -200;
export const boostFor = (n: number) => [...BOOST_AT].reverse().find(([k]) => n >= k)?.[1] ?? 1;
export const boostLegsOf = (ps: PricedPick[]) => ps.filter((p) => p.price >= BOOST_MIN).length;

/** what the book keeps off each extra leg from the same game */
export const SGP_CUT = 0.93;
export function groupsOf<T extends PricedPick>(ps: T[]): T[][] {
  const by = new Map<string, T[]>();
  for (const p of ps) by.set(p.fid, [...(by.get(p.fid) ?? []), p]);
  return [...by.values()];
}
/**
 * Same game parlay pricing from OpticOdds' parlay pricer, per game: how a sportsbook's same game parlay compares with
 * its legs multiplied (`f`, 1 or less: legs that go together pay less), for the `n` legs it priced. A game without
 * one (or with a different number of legs now, after a push) takes the flat SGP_CUT per extra leg.
 */
export type SgpFactors = Record<string, { n: number; f: number }>;
export const groupDec = (g: PricedPick[], sgp?: SgpFactors) => {
  if (g.length === 1) return decOf(g[0]!.price);
  const prod = g.reduce((a, p) => a * decOf(p.price), 1);
  const x = sgp?.[g[0]!.fid];
  return Math.max(1.01, prod * (x && x.n === g.length ? x.f : SGP_CUT ** (g.length - 1)));
};
/** the picks' combined decimal price, before any boost */
export const legsDec = (ps: PricedPick[], sgp?: SgpFactors) => groupsOf(ps).reduce((a, g) => a * groupDec(g, sgp), 1);
/** a parlay's decimal price with Parlay Boost on the winnings (a single is just its price) */
export function parlayDecOf(ps: PricedPick[], sgp?: SgpFactors) {
  const d = legsDec(ps, sgp);
  if (ps.length < 2) return { dec: d, boost: 1 };
  const boost = boostFor(boostLegsOf(ps));
  return { dec: 1 + (d - 1) * boost, boost };
}
/** the share of a bet's value the book pays to settle it early */
export const CASH_KEEP = 0.95;
/**
 * Cash out: stake × price × the chance every leg still to play comes in (from each leg's price now), less 5%.
 * `now` is each unsettled leg's current American price; settled winners and pushes count as certain.
 */
export function cashValueOf(stake: number, dec: number, now: number[]) {
  const p = now.reduce((a, x) => a / decOf(x), 1);
  return Math.max(0.01, Math.round(stake * dec * p * CASH_KEEP * 100) / 100);
}
