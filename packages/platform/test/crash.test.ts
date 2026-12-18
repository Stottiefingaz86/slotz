import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { AFTER_MS, BETTING_MS, crashFromInt, crashPoint, multAt, timeTo } from '../src/crash.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const CRASH: GameEntry = {
  id: 'crash', name: 'Crash', studio: 'Slotmaker', mechanic: 'crash', tags: ['originals'], grid: '—', volatility: 'variable',
  maxWinX: 1_000_000, rtpVariants: { '96': 0.99 }, url: 'games/crash/', releasedAt: '2026-12-14', status: 'live', description: 'test',
};

async function setup() {
  let t = 1_800_000_000_000;
  const clock = { now: () => t, add: (ms: number) => (t += ms) };
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource(), now: clock.now });
  await p.upsertGame(CRASH);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'crash', currency: 'USDT' });
  return { p, s: sessionId, clock, store };
}

/** run rounds until one crashes at or above `min` (and below `max`) */
async function roundWhere(p: Platform, s: string, clock: { add: (ms: number) => number }, min: number, max = Infinity) {
  for (let i = 0; i < 500; i++) {
    const r = await p.crashNext(s);
    const st = (await (p as unknown as { store: MemoryStore }).store.get('sessions', s))!.crash!;
    if (st.crashX >= min && st.crashX < max) return { r, crashX: st.crashX };
    clock.add(BETTING_MS + timeTo(st.crashX) + AFTER_MS);
    await p.crashResult(s);
  }
  throw new Error('no such round');
}

describe('crash maths', () => {
  it('returns 99% at any cash-out target', () => {
    // exact over the whole 32-bit space, sampled on a fine even grid
    const N = 400_000;
    for (const target of [1.01, 1.5, 2, 5, 10, 100]) {
      let hits = 0;
      for (let i = 0; i < N; i++) if (crashFromInt(Math.floor(((i + 0.5) / N) * 2 ** 32)) >= target) hits++;
      expect((hits / N) * target).toBeCloseTo(0.99, 2);
    }
  });
  it('floors at 1.00×, caps at 1,000,000×, and is deterministic from the seeds', async () => {
    expect(crashFromInt(2 ** 32 - 1)).toBe(1);
    expect(crashFromInt(0)).toBe(1_000_000);
    expect(await crashPoint('server', 'client', 7)).toBe(await crashPoint('server', 'client', 7));
    expect(multAt(timeTo(2))).toBeCloseTo(2, 1);
  });
});

describe('crash rounds', () => {
  it('pays a manual cash-out at the multiplier on the platform clock', async () => {
    const { p, s, clock } = await setup();
    const { crashX } = await roundWhere(p, s, clock, 3);
    const b = await p.crashBet(s, { bet: 10 * MICRO });
    expect(b.balance).toBe(990 * MICRO);
    expect(b.crashX).toBeUndefined(); // hidden until it happens
    clock.add(BETTING_MS + timeTo(2) + 1);
    const c = await p.crashCashout(s);
    expect(c.bet!.cashedX).toBe(2);
    expect(c.balance).toBe(1010 * MICRO);
    clock.add(timeTo(crashX));
    const r = await p.crashResult(s);
    expect(r.crashX).toBe(crashX);
    expect(r.balance).toBe(1010 * MICRO);
  });

  it('pays auto cash-out at its exact target and loses a bet the round outran', async () => {
    const { p, s, clock } = await setup();
    let { crashX } = await roundWhere(p, s, clock, 2.5);
    await p.crashBet(s, { bet: 10 * MICRO, auto: 2.5 });
    clock.add(BETTING_MS + timeTo(crashX) + 1);
    expect((await p.crashResult(s)).balance).toBe(1015 * MICRO);
    clock.add(AFTER_MS);
    ({ crashX } = await roundWhere(p, s, clock, 1, 1.5));
    await p.crashBet(s, { bet: 10 * MICRO, auto: 2 });
    clock.add(BETTING_MS + timeTo(crashX) + 1);
    const late = await p.crashCashout(s);
    expect(late.lost).toBe(true);
    expect((await p.crashResult(s)).balance).toBe(1005 * MICRO);
  });

  it('refunds a cancelled bet, refuses bets after take-off and seed reveals mid-round', async () => {
    const { p, s, clock } = await setup();
    await p.crashNext(s);
    await p.crashBet(s, { bet: 5 * MICRO });
    expect((await p.crashCancel(s)).balance).toBe(1000 * MICRO);
    clock.add(BETTING_MS + 1);
    await expect(p.crashBet(s, { bet: 5 * MICRO })).rejects.toThrow(/closed/);
    const st = (await (p as unknown as { store: MemoryStore }).store.get('sessions', s))!.crash!;
    if (st.crashX > 1.05) await expect(p.rotateSeed(s)).rejects.toThrow(/wait/);
  });

  it('records verifiable rounds through the game API', async () => {
    const { p, s, clock } = await setup();
    const { crashX } = await roundWhere(p, s, clock, 1.2);
    await dispatch(p, 'game', 'crashBet', { session: s, bet: 1 * MICRO, auto: 1.1 });
    clock.add(BETTING_MS + timeTo(crashX) + 1);
    await dispatch(p, 'game', 'crashResult', { session: s });
    const [round] = await p.history(s, 1);
    expect(round!.payoutX).toBe(1.1);
    await p.rotateSeed(s);
    const v = await p.verify(round!.id);
    expect(v.ok).toBe(true);
    expect((v as { crashX?: number }).crashX).toBe(crashX);
  });
});

describe('shared rounds', () => {
  it('puts every player in the same round, shows their bets, and lists the last round after it crashes', async () => {
    const { p, s, clock } = await setup();
    const { sessionId: s2 } = await p.createSession({ operatorId: HOUSE, playerId: 'amy', gameId: 'crash', currency: 'USDT' });
    const { crashX } = await roundWhere(p, s, clock, 1.5);
    const a = (await p.crashNext(s2)) as { round: number };
    const b = (await p.crashNext(s)) as { round: number };
    expect(a.round).toBe(b.round);
    await p.crashBet(s, { bet: 10 * MICRO, auto: 1.2 });
    await p.crashBet(s2, { bet: 5 * MICRO });
    const live = (await p.crashLive(s2)) as { players: { name: string; me: boolean }[] };
    expect(live.players.length).toBe(2);
    expect(live.players.filter((x) => x.me).length).toBe(1);
    clock.add(BETTING_MS + timeTo(crashX) + AFTER_MS + 10);
    await p.crashResult(s);
    await p.crashResult(s2);
    const next = (await p.crashNext(s)) as { round: number; last: { no: number; crashX: number; players: { cashedX?: number; lost?: boolean }[] } };
    expect(next.round).toBe(b.round + 1);
    expect(next.last.no).toBe(b.round);
    expect(next.last.crashX).toBe(crashX);
    expect(next.last.players.length).toBe(2);
    expect(next.last.players[0]!.cashedX).toBe(1.2);
    expect(next.last.players[1]!.lost).toBe(true);
  });
});
