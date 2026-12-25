import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { chickenLadder, chickenSurvival, CHICKEN_DIFFICULTIES, chickenLanes } from '../src/chicken.js';
import { crashFromInt } from '../src/crash.js';
import { diceMultiplier, diceRtpOf } from '../src/dice.js';
import { HOUSE } from '../src/dispatch.js';
import { ORIGINAL_RTPS } from '../src/originalRtp.js';
import { Platform } from '../src/platform.js';
import { PLINKO_RISKS, PLINKO_TABLES, plinkoRtp, plinkoTable } from '../src/plinko.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';
import { WHEEL_RISKS, WHEEL_SEGMENTS, WHEEL_TABLES, wheelRtp, wheelTable } from '../src/wheel.js';

const game = (id: string, mechanic: string): GameEntry => ({
  id, name: id[0]!.toUpperCase() + id.slice(1), studio: 'Raw', mechanic, tags: ['originals'], grid: '—', volatility: 'variable',
  maxWinX: 10_000, rtpVariants: { '96': 0.99 }, url: `games/${id}/`, releasedAt: '2026-12-14', status: 'live', description: 'test',
});

describe('Originals RTP setting: the maths', () => {
  it('every Plinko and Wheel table at every setting returns at most the setting, and no more than 0.6 points under it', () => {
    for (const rtp of ORIGINAL_RTPS) {
      for (const risk of PLINKO_RISKS)
        for (let rows = 8; rows <= 16; rows++) {
          const r = plinkoRtp(risk, rows, rtp);
          expect(r).toBeLessThanOrEqual(rtp + 1e-9);
          expect(r).toBeGreaterThan(rtp - 0.006);
          const t = plinkoTable(risk, rows, rtp);
          expect([...t].reverse()).toEqual(t);
        }
      for (const risk of WHEEL_RISKS)
        for (const seg of WHEEL_SEGMENTS) {
          const r = wheelRtp(risk, seg, rtp);
          expect(r).toBeLessThanOrEqual(rtp + 1e-9);
          expect(r).toBeGreaterThan(rtp - 0.006);
        }
    }
    // 99% is the original tables, untouched
    expect(plinkoTable('high', 16, 0.99)).toBe(PLINKO_TABLES.high[16]);
    expect(wheelTable('low', 10, 0.99)).toBe(WHEEL_TABLES.low[10]);
    expect(plinkoTable('high', 16, 0.97)[0]).toBeLessThan(1000);
  });

  it('Dice, Crash and Chicken pay the setting', () => {
    expect(diceMultiplier(50, 0.97)).toBe(1.94);
    expect(diceMultiplier(50)).toBe(1.98);
    expect(diceRtpOf('under', [50], 0.95)).toBeCloseTo(0.95, 4);
    // crash: P(crash ≥ x) = rtp / x, read off the integer the seed gives
    const n = Math.floor(2 ** 32 / 2); // the middle draw
    expect(crashFromInt(n, 0.97)).toBeLessThan(crashFromInt(n));
    for (const d of CHICKEN_DIFFICULTIES)
      for (let k = 1; k <= chickenLanes(d); k++) expect(chickenLadder(d, 0.96)[k - 1]! * chickenSurvival(d, k)).toBeLessThanOrEqual(0.96 + 1e-9);
  });
});

describe('Originals RTP setting: the platform', () => {
  async function setup() {
    const store = new MemoryStore();
    const p = new Platform({ store, books: new DemoBookSource() });
    for (const [id, m] of [['plinko', 'plinko'], ['dice', 'dice'], ['wheel', 'wheel'], ['roulette', 'roulette']] as const) await p.upsertGame(game(id, m));
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
    const sess = async (g: string) => (await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: g, currency: 'USDT' })).sessionId;
    return { p, sess, store };
  }

  it('only the five Originals take a setting, and only 94–99%', async () => {
    const { p } = await setup();
    await expect(p.setOperatorGame(HOUSE, 'roulette', { originalRtp: 0.97 }, 'boss')).rejects.toThrow(/can't be changed/);
    await expect(p.setOperatorGame(HOUSE, 'plinko', { originalRtp: 0.9 }, 'boss')).rejects.toThrow(/94%/);
    await p.setOperatorGame(HOUSE, 'plinko', { originalRtp: 0.97 }, 'boss');
  });

  it('a bet pays at the setting, keeps it on the round, and checks out against it after a seed reveal', async () => {
    const { p, sess } = await setup();
    await p.setOperatorGame(HOUSE, 'plinko', { originalRtp: 0.96 }, 'boss');
    await p.setOperatorGame(HOUSE, 'dice', { originalRtp: 0.97 }, 'boss');
    const sp = await sess('plinko');
    expect(((await p.authenticate(sp)) as { originalRtp: number }).originalRtp).toBe(0.96);
    const r = await p.plinkoBet(sp, { bet: 1 * MICRO, risk: 'high', rows: 12 });
    expect(r.x).toBe(plinkoTable('high', 12, 0.96)[r.bucket]);
    const sd = await sess('dice');
    const d = await p.diceBet(sd, { bet: 1 * MICRO, mode: 'under', points: [50] });
    expect(d.x === 0 || d.x === 1.94).toBe(true);
    const round = await p.round(d.roundId);
    expect(round.tags).toContain('rtp:97');
    // the setting moves on; the round keeps what it was played at
    await p.setOperatorGame(HOUSE, 'dice', { originalRtp: 0.99 }, 'boss');
    const v = (await p.verify(d.roundId)) as { diceX: number };
    expect(v.diceX).toBe(1.94);
  });

  it('over many bets the casino keeps what it set (Dice at 96%, 30,000 rolls)', async () => {
    const { p, sess } = await setup();
    await p.setOperatorGame(HOUSE, 'dice', { originalRtp: 0.96 }, 'boss');
    const s = await sess('dice');
    let staked = 0, won = 0;
    for (let i = 0; i < 30_000; i++) {
      const r = await p.diceBet(s, { bet: 0.1 * MICRO, mode: 'under', points: [50] });
      staked += 0.1 * MICRO;
      won += r.win;
    }
    // 1.92× on a coin flip: sd of the mean over 30k flips ≈ 0.55%, so ±2%
    expect(Math.abs(won / staked - 0.96)).toBeLessThan(0.02);
  }, 60_000);

  it('demo can pay its own RTP: demo sessions use it and are told the real-money RTP; real money is untouched; never Crash', async () => {
    const { p } = await setup();
    await p.upsertGame(game('crash', 'crash'));
    await p.setOperatorGame(HOUSE, 'dice', { originalRtp: 0.96, demoRtp: 0.99 }, 'boss');
    const fun = (await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'dice', currency: 'USDT', mode: 'fun' } as never)).sessionId;
    const real = (await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'dice', currency: 'USDT' })).sessionId;
    const af = (await p.authenticate(fun)) as { originalRtp: number; realRtp?: number };
    const ar = (await p.authenticate(real)) as { originalRtp: number; realRtp?: number };
    expect(af.originalRtp).toBe(0.99);
    expect(af.realRtp).toBe(0.96);
    expect(ar.originalRtp).toBe(0.96);
    expect(ar.realRtp).toBeUndefined();
    const df = await p.diceBet(fun, { bet: 1 * MICRO, mode: 'under', points: [50] });
    expect(df.x === 0 || df.x === 1.98).toBe(true);
    const dr = await p.diceBet(real, { bet: 1 * MICRO, mode: 'under', points: [50] });
    expect(dr.x === 0 || dr.x === 1.92).toBe(true);
    await expect(p.setOperatorGame(HOUSE, 'crash', { demoRtp: 0.99 }, 'boss')).rejects.toThrow(/one RTP/);
    await expect(p.setOperatorGame(HOUSE, 'roulette', { demoRtp: 0.99 }, 'boss')).rejects.toThrow(/one RTP/);
    await expect(p.setOperatorGame(HOUSE, 'dice', { demoRtp: 0.9 }, 'boss')).rejects.toThrow(/94%/);
    // back to the same as real money
    await p.setOperatorGame(HOUSE, 'dice', { demoRtp: null }, 'boss');
    expect(((await p.authenticate(fun)) as { originalRtp: number }).originalRtp).toBe(0.96);
  });
});
