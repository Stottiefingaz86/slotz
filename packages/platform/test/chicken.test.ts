import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { CHICKEN_CARS, CHICKEN_DIFFICULTIES, carIn, chickenCars, chickenLanes, chickenMultiplier, chickenSurvival } from '../src/chicken.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const CHICKEN: GameEntry = {
  id: 'chicken', name: 'Chicken', studio: 'Slotmaker', mechanic: 'chicken', tags: ['originals'], grid: '—', volatility: 'variable',
  maxWinX: 3_300_000, rtpVariants: { '96': 0.99 }, url: 'games/chicken/', releasedAt: '2026-12-14', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(CHICKEN);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'chicken', currency: 'USDT' });
  return { p, s: sessionId, store };
}
const peekCars = async (store: MemoryStore, s: string) => (await store.get('sessions', s))!.chicken!.cars;

describe('chicken maths', () => {
  it('every cash-out point returns at most 99% and within 1% of it', () => {
    for (const d of CHICKEN_DIFFICULTIES)
      for (let k = 1; k <= chickenLanes(d); k++) {
        const ev = chickenSurvival(d, k) * chickenMultiplier(d, k);
        expect(ev).toBeLessThanOrEqual(0.99 + 1e-9);
        expect(ev).toBeGreaterThan(0.98);
      }
    expect(chickenLanes('easy')).toBe(24);
    expect(chickenLanes('daredevil')).toBe(15);
    expect(chickenMultiplier('easy', 24)).toBe(24.75);
  });
  it('places exactly M distinct cars, uniformly, deterministically', async () => {
    const hits = new Array(25).fill(0);
    for (let n = 0; n < 2000; n++) {
      const mask = await chickenCars('s', 'c', n, 'hard');
      let count = 0;
      for (let i = 0; i < 25; i++) if (carIn(mask, i)) { count++; hits[i]++; }
      expect(count).toBe(CHICKEN_CARS.hard);
    }
    for (const h of hits) expect(Math.abs(h / 2000 - 5 / 25)).toBeLessThan(0.04);
    expect(await chickenCars('a', 'b', 9, 'medium')).toBe(await chickenCars('a', 'b', 9, 'medium'));
  });
});

describe('chicken crossings', () => {
  it('cashes out at the multiplier for the lanes crossed', async () => {
    const { p, s, store } = await setup();
    // find a round whose first two lanes are clear
    for (let i = 0; i < 50; i++) {
      const r = await p.chickenStart(s, { bet: 10 * MICRO, difficulty: 'medium' });
      const cars = await peekCars(store, s);
      if (carIn(cars, 0) || carIn(cars, 1)) {
        // walk into the car to close this one
        let st = await p.chickenStep(s);
        while (st.status === 'open') st = await p.chickenStep(s);
        continue;
      }
      expect(r.balance).toBeLessThan(1000 * MICRO + 1);
      await p.chickenStep(s);
      await p.chickenStep(s);
      const before = (await p.chickenState(s)).balance as number;
      const c = await p.chickenCashout(s);
      expect(c.status).toBe('cashed');
      expect(c.x).toBe(chickenMultiplier('medium', 2));
      expect(c.balance).toBe(before + Math.round(10 * MICRO * chickenMultiplier('medium', 2)));
      expect(c.cars!.length).toBeGreaterThan(0);
      return;
    }
    throw new Error('no clear start found');
  });
  it('a car ends the crossing; the far side pays the top multiplier automatically', async () => {
    const { p, s, store } = await setup();
    await p.chickenStart(s, { bet: 1 * MICRO, difficulty: 'easy' });
    const cars = await peekCars(store, s);
    let st = await p.chickenStep(s);
    let lane = 0;
    while (st.status === 'open') { lane++; st = await p.chickenStep(s); }
    const carLane = [...Array(25).keys()].find((i) => carIn(cars, i))!;
    if (carLane < 24) {
      expect(st.status).toBe('hit');
      expect(st.win).toBe(0);
    } else {
      expect(st.status).toBe('crossed');
      expect(st.x).toBe(24.75);
    }
    void lane;
  });
  it('one crossing at a time, no cash-out at lane 0, no seed rotation mid-crossing', async () => {
    const { p, s } = await setup();
    await p.chickenStart(s, { bet: 1 * MICRO, difficulty: 'hard' });
    await expect(p.chickenStart(s, { bet: 1 * MICRO, difficulty: 'hard' })).rejects.toThrow(/in progress/);
    await expect(p.chickenCashout(s)).rejects.toThrow(/at least one/);
    await expect(p.rotateSeed(s)).rejects.toThrow(/finish/);
    await expect(p.chickenStart(s, { bet: 1 * MICRO, difficulty: 'wild' as never })).rejects.toThrow();
  });
  it('verifies a crossing after the seed is revealed, through dispatch', async () => {
    const { p, s } = await setup();
    const r = (await dispatch(p, 'game', 'chickenStart', { session: s, bet: 2 * MICRO, difficulty: 'daredevil' })) as { roundId: string };
    let st = (await dispatch(p, 'game', 'chickenStep', { session: s })) as { status: string };
    while (st.status === 'open') st = (await dispatch(p, 'game', 'chickenStep', { session: s })) as { status: string };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; revealed: boolean; cars: number[] };
    expect(v.ok).toBe(true);
    expect(v.revealed).toBe(true);
    expect(v.cars.length).toBeGreaterThan(0);
  });
});
