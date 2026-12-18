/**
 * Craps: shared maths for the platform (which rolls and settles) and the client (which lays out the
 * table, knows what may be placed, and re-checks every roll after a seed reveal).
 *
 * Dice: HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}`); bytes 0–3 and 4–7 as two 32-bit numbers
 * n, each die = ⌊n × 6 / 2³²⌋ + 1.
 *
 * The table carries over between rolls: bets stay up until they resolve. Each roll is one round: it
 * debits what was newly put on the table, pays what resolved (plus anything taken down) and keeps the rest.
 *
 * Bets (key → what a win pays, to 1):
 *   pass / dontpass        1:1      contract once a point is on (pass can't come down; don't pass can)
 *   passodds / dontodds    true odds behind the line, only with a point on (pass odds ≤ 3-4-5×, don't ≤ 6×)
 *   come / dontcome        1:1      like pass/don't pass, placed with a point on; travel to come:N / dc:N
 *   come:N / dc:N          1:1      a travelled come/don't come bet (not placed directly)
 *   place:N (4 5 6 8 9 10) 9:5, 7:5, 7:6   stays up after a win; off on the come-out roll
 *   hard:N (4 6 8 10)      7:1 for hard 4 and 10, 9:1 for hard 6 and 8; loses to 7 or the easy way; off on the come-out
 *   field                  one roll: 3 4 9 10 11 pay 1:1, 2 pays 2:1, 12 pays 3:1
 *   any7 4:1 · anycraps 7:1 · two 30:1 · three 15:1 · yo (11) 15:1 · twelve 30:1     one roll
 */
import { hmacBytes } from './crypto.js';

export const CRAPS_RTP = 0.9859; // the pass line; every bet is listed with its own edge in the rules
export const CRAPS_POINTS = [4, 5, 6, 8, 9, 10] as const;
export const HARD_NUMS = [4, 6, 8, 10] as const;
export const PLACE_PAYS: Record<number, number> = { 4: 9 / 5, 5: 7 / 5, 6: 7 / 6, 8: 7 / 6, 9: 7 / 5, 10: 9 / 5 };
export const HARD_PAYS: Record<number, number> = { 4: 7, 6: 9, 8: 9, 10: 7 };
/** true odds behind the line: pass side, to 1 (the don't side is the inverse) */
export const ODDS_PAYS: Record<number, number> = { 4: 2, 5: 3 / 2, 6: 6 / 5, 8: 6 / 5, 9: 3 / 2, 10: 2 };
export const ODDS_MAX: Record<number, number> = { 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 };
export const DONT_ODDS_MAX = 6;
export const PROPS: Record<string, { pays: number; wins: (s: number) => boolean; label: string }> = {
  any7: { pays: 4, wins: (s) => s === 7, label: 'Any 7' },
  anycraps: { pays: 7, wins: (s) => s === 2 || s === 3 || s === 12, label: 'Any craps' },
  two: { pays: 30, wins: (s) => s === 2, label: '2' },
  three: { pays: 15, wins: (s) => s === 3, label: '3' },
  yo: { pays: 15, wins: (s) => s === 11, label: '11' },
  twelve: { pays: 30, wins: (s) => s === 12, label: '12' },
};
export const CRAPS_MAX_BETS = 40;

export type CrapsTable = Record<string, number>;
export type CrapsState = { point: number; bets: CrapsTable };

const isPoint = (n: number) => (CRAPS_POINTS as readonly number[]).includes(n);
/** keys a player may place (come:N / dc:N only arrive by travelling) */
export function crapsKeyOk(key: string) {
  if (['pass', 'dontpass', 'passodds', 'dontodds', 'come', 'dontcome', 'field'].includes(key) || key in PROPS) return true;
  const [k, n] = key.split(':');
  const x = Number(n);
  if (k === 'place') return isPoint(x);
  if (k === 'hard') return (HARD_NUMS as readonly number[]).includes(x);
  if (k === 'come' || k === 'dc') return isPoint(x);
  return false;
}
/** a bet the player may take down (or lower) between rolls */
export function crapsRemovable(key: string, point: number) {
  if (key === 'pass') return point === 0;
  if (key.startsWith('come:')) return false;
  if (key === 'come' || key === 'dontcome') return true; // not yet travelled: nothing has happened to it
  return true;
}

/**
 * Check a requested table against the current one. Returns what goes on (debit) and comes off (refund),
 * or an error message.
 */
export function crapsChange(cur: CrapsState, want: CrapsTable): { add: number; refund: number } | { error: string } {
  const keys = new Set([...Object.keys(cur.bets), ...Object.keys(want)]);
  if (Object.keys(want).filter((k) => want[k]! > 0).length > CRAPS_MAX_BETS) return { error: 'too many bets' };
  let add = 0, refund = 0;
  for (const k of keys) {
    const have = cur.bets[k] ?? 0, w = Math.round(want[k] ?? 0);
    if (!Number.isFinite(w) || w < 0) return { error: 'bad amount' };
    if (w === have) continue;
    if (!crapsKeyOk(k)) return { error: `not a bet: ${k}` };
    if (w > have) {
      if ((k.startsWith('come:') || k.startsWith('dc:'))) return { error: 'come points move there on their own' };
      if ((k === 'pass' || k === 'dontpass') && cur.point) return { error: 'the line is closed while a point is on' };
      if ((k === 'come' || k === 'dontcome') && !cur.point) return { error: 'come bets open once a point is set' };
      add += w - have;
    } else {
      if (!crapsRemovable(k, cur.point)) return { error: `${k} can't come down` };
      refund += have - w;
    }
  }
  // odds sit behind a line bet, only with a point on, up to the table's multiple
  const pass = want.pass ?? 0, dp = want.dontpass ?? 0, po = want.passodds ?? 0, dpo = want.dontodds ?? 0;
  if (po > 0 && (!cur.point || !pass || po > pass * ODDS_MAX[cur.point]! + 0.5)) return { error: 'pass odds need a point and a pass bet (up to 3-4-5×)' };
  if (dpo > 0 && (!cur.point || !dp || dpo > dp * DONT_ODDS_MAX + 0.5)) return { error: `don't pass odds need a point and a don't pass bet (up to ${DONT_ODDS_MAX}×)` };
  return { add, refund };
}

export async function crapsDice(serverSeed: string, clientSeed: string, nonce: number): Promise<[number, number]> {
  const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}`);
  const n = (i: number) => ((h[i]! << 24) | (h[i + 1]! << 16) | (h[i + 2]! << 8) | h[i + 3]!) >>> 0;
  return [Math.floor((n(0) * 6) / 2 ** 32) + 1, Math.floor((n(4) * 6) / 2 ** 32) + 1];
}

export type CrapsEvent = { key: string; result: 'win' | 'lose' | 'push' | 'move'; paid: number; to?: string };
/**
 * Settle one roll. `paid` per bet is what goes back to the player: stake + winnings for a bet that comes
 * down, winnings alone for one that stays up (place, hardways). Returns the table after the roll.
 */
export function crapsRoll(state: CrapsState, dice: [number, number]) {
  const [a, b] = dice;
  const s = a + b, hard = a === b, pt = state.point;
  const bets: CrapsTable = { ...state.bets };
  const events: CrapsEvent[] = [];
  const win = (key: string, ratio: number, stays = false) => {
    const st = bets[key]!;
    const paid = Math.floor(st * ratio) + (stays ? 0 : st);
    events.push({ key, result: 'win', paid });
    if (!stays) delete bets[key];
  };
  const lose = (key: string) => {
    events.push({ key, result: 'lose', paid: 0 });
    delete bets[key];
  };
  const push = (key: string) => {
    events.push({ key, result: 'push', paid: bets[key]! });
    delete bets[key];
  };
  const has = (k: string) => (bets[k] ?? 0) > 0;
  let point = pt;

  // one-roll bets
  if (has('field')) {
    if (s === 2) win('field', 2);
    else if (s === 12) win('field', 3);
    else if ([3, 4, 9, 10, 11].includes(s)) win('field', 1);
    else lose('field');
  }
  for (const [k, p] of Object.entries(PROPS)) if (has(k)) (p.wins(s) ? win(k, p.pays) : lose(k));

  // travelled come / don't come points
  for (const n of CRAPS_POINTS) {
    if (has(`come:${n}`)) {
      if (s === n) win(`come:${n}`, 1);
      else if (s === 7) lose(`come:${n}`);
    }
    if (has(`dc:${n}`)) {
      if (s === 7) win(`dc:${n}`, 1);
      else if (s === n) lose(`dc:${n}`);
    }
  }

  if (!pt) {
    // the come-out roll: place bets and hardways are off
    if (has('pass')) {
      if (s === 7 || s === 11) win('pass', 1);
      else if (s === 2 || s === 3 || s === 12) lose('pass');
    }
    if (has('dontpass')) {
      if (s === 2 || s === 3) win('dontpass', 1);
      else if (s === 7 || s === 11) lose('dontpass');
      // 12 is a push: the bet just stays
    }
    if (isPoint(s)) point = s;
  } else {
    // a fresh come / don't come bet behaves like a come-out roll of its own, then travels
    if (has('come')) {
      if (s === 7 || s === 11) win('come', 1);
      else if (s === 2 || s === 3 || s === 12) lose('come');
      else {
        bets[`come:${s}`] = (bets[`come:${s}`] ?? 0) + bets.come!;
        events.push({ key: 'come', result: 'move', paid: 0, to: `come:${s}` });
        delete bets.come;
      }
    }
    if (has('dontcome')) {
      if (s === 2 || s === 3) win('dontcome', 1);
      else if (s === 7 || s === 11) lose('dontcome');
      else if (s !== 12) {
        bets[`dc:${s}`] = (bets[`dc:${s}`] ?? 0) + bets.dontcome!;
        events.push({ key: 'dontcome', result: 'move', paid: 0, to: `dc:${s}` });
        delete bets.dontcome;
      }
    }
    for (const n of CRAPS_POINTS) {
      if (has(`place:${n}`)) {
        if (s === n) win(`place:${n}`, PLACE_PAYS[n]!, true);
        else if (s === 7) lose(`place:${n}`);
      }
    }
    for (const n of HARD_NUMS) {
      if (has(`hard:${n}`)) {
        if (s === n && hard) win(`hard:${n}`, HARD_PAYS[n]!, true);
        else if (s === n || s === 7) lose(`hard:${n}`);
      }
    }
    if (s === pt) {
      if (has('pass')) win('pass', 1);
      if (has('passodds')) win('passodds', ODDS_PAYS[pt]!);
      if (has('dontpass')) lose('dontpass');
      if (has('dontodds')) lose('dontodds');
      point = 0;
    } else if (s === 7) {
      if (has('pass')) lose('pass');
      if (has('passodds')) lose('passodds');
      if (has('dontpass')) win('dontpass', 1);
      if (has('dontodds')) win('dontodds', 1 / ODDS_PAYS[pt]!);
      point = 0;
    }
  }
  // odds with no line bet left (it can't happen through play, but never leave money orphaned)
  for (const [o, line] of [['passodds', 'pass'], ['dontodds', 'dontpass']] as const) if (has(o) && !has(line) && !point) push(o);
  const paid = events.reduce((t, e) => t + e.paid, 0);
  return { sum: s, hard, point, bets, events, paid };
}

export const crapsTableTag = (t: CrapsTable) =>
  Object.entries(t)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${k}=${Math.round(v)}`)
    .join(',');
export const crapsTableFromTag = (s: string): CrapsTable =>
  Object.fromEntries((s ? s.split(',') : []).map((p) => {
    const [k, v] = p.split('=') as [string, string];
    return [k, Number(v)];
  }));
export const crapsTotal = (t: CrapsTable) => Object.values(t).reduce((a, b) => a + (b > 0 ? b : 0), 0);
