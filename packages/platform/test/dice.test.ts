import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { diceChance, diceChanceFor, diceChanceOf, diceInt, diceMultiplier, diceRoll, diceRollK, diceRtp, diceValid, diceValidRange, diceWins, diceWinsRange, type DiceMode } from '../src/dice.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const DICE: GameEntry = {
  id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'you choose',
  maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(DICE);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'dice', currency: 'USDT' });
  return { p, s: sessionId };
}

describe('dice maths', () => {
  it('chance, multiplier and target agree, and no target returns more than 99%', () => {
    expect(diceChance(50.5, true)).toBe(49.5);
    expect(diceMultiplier(49.5)).toBe(2);
    expect(diceMultiplier(98)).toBe(1.0102);
    expect(diceMultiplier(0.01)).toBe(9900);
    expect(diceChanceFor(2)).toBe(49.5);
    for (let c = 1; c <= 9800; c += 7) {
      const chance = c / 100;
      for (const over of [true, false]) {
        const t = over ? 100 - chance : chance;
        const rtp = diceRtp(Math.round(t * 100) / 100, over);
        expect(rtp).toBeLessThanOrEqual(0.99 + 1e-12);
        expect(rtp).toBeGreaterThan(0.9898);
      }
    }
  });
  it('the win chance is exact over all 10,000 rolls', () => {
    for (const [t, over] of [[50.5, true], [2, true], [99.99, true], [0.01, false], [98, false], [37.25, false]] as const) {
      let wins = 0;
      for (let k = 0; k < 10000; k++) if (diceWins(k / 100, t, over)) wins++;
      expect(wins / 100).toBeCloseTo(diceChance(t, over), 10);
    }
  });
  it('rolls are uniform over 0.00–99.99 and deterministic', async () => {
    const hist = new Array(10).fill(0);
    for (let i = 0; i < 5000; i++) hist[Math.floor(diceRoll(await diceInt('s', 'c', i)) / 10)]++;
    for (const h of hist) expect(Math.abs(h / 5000 - 0.1)).toBeLessThan(0.02);
    expect(diceRollK(0)).toBe(0);
    expect(diceRollK(2 ** 32 - 1)).toBe(9999);
    expect(await diceInt('s', 'c', 7)).toBe(await diceInt('s', 'c', 7));
  });
  it('accepts only targets with 0.01%–98% win chance, in 0.01 steps', () => {
    expect(diceValid(50.5, true)).toBe(true);
    expect(diceValid(2, true)).toBe(true);
    expect(diceValid(1.99, true)).toBe(false);
    expect(diceValid(98, false)).toBe(true);
    expect(diceValid(98.01, false)).toBe(false);
    expect(diceValid(0, false)).toBe(false);
    expect(diceValid(50.555, true)).toBe(false);
    expect(diceValid(50, 'over' as never)).toBe(false);
  });
});

describe('dice rolls', () => {
  it('settles each roll at once and pays the multiplier on a win', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 60; i++) {
      const over = i % 2 === 0;
      const r = await p.diceBet(s, { bet: 1 * MICRO, target: over ? 50.5 : 49.5, over });
      const win = diceWins(r.roll, over ? 50.5 : 49.5, over);
      expect(r.x).toBe(win ? 2 : 0);
      expect(r.win).toBe(win ? 2 * MICRO : 0);
      bal += r.win - 1 * MICRO;
      expect(r.balance).toBe(bal);
    }
  });
  it('refuses targets it does not offer', async () => {
    const { p, s } = await setup();
    await expect(p.diceBet(s, { bet: 1 * MICRO, target: 99.995, over: true })).rejects.toThrow();
    await expect(p.diceBet(s, { bet: 1 * MICRO, target: 1, over: true })).rejects.toThrow();
    await expect(p.diceBet(s, { bet: 1 * MICRO, target: 99, over: false })).rejects.toThrow();
  });
  it('verifies a roll after the seed is revealed, through dispatch, and rebuilds it for replay', async () => {
    const { p, s } = await setup();
    const r = (await dispatch(p, 'game', 'diceBet', { session: s, bet: 2 * MICRO, target: 75, over: true })) as { roundId: string; roll: number; x: number };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; roll: number; diceX: number; won: boolean; revealed: boolean };
    expect(v.ok).toBe(true);
    expect(v.revealed).toBe(true);
    expect(v.roll).toBe(r.roll);
    expect(v.diceX).toBe(3.96);
    expect(v.won).toBe(r.x > 0);
    const rec = (await p.roundRecord(r.roundId)) as { kind: string; roll: number; mode: string; points: number[] };
    expect(rec).toMatchObject({ kind: 'dice', roll: r.roll, mode: 'over', points: [75] });
  });
});

describe('dice range types', () => {
  const cases: [DiceMode, number[]][] = [['between', [25.25, 74.75]], ['outside', [24.75, 75.25]], ['double', [10, 34.75, 60, 84.75]], ['double', [10, 30, 30, 50]], ['under', [0.01]], ['over', [2]]];
  it('the win chance is exactly the share of the 10,000 rolls that win', () => {
    for (const [mode, pts] of cases) {
      let wins = 0;
      for (let k = 0; k < 10000; k++) if (diceWinsRange(k / 100, mode, pts)) wins++;
      expect(wins / 100).toBeCloseTo(diceChanceOf(mode, pts), 10);
      expect(diceValidRange(mode, pts)).toBe(true);
    }
    expect(diceChanceOf('between', [25.25, 74.75])).toBe(49.5);
    expect(diceChanceOf('double', [10, 34.75, 60, 84.75])).toBe(49.5);
  });
  it('refuses unordered points, the wrong count, and chances outside 0.01%–98%', () => {
    expect(diceValidRange('between', [60, 40])).toBe(false);
    expect(diceValidRange('between', [40])).toBe(false);
    expect(diceValidRange('outside', [50, 50.01])).toBe(false);
    expect(diceValidRange('double', [10, 30, 20, 40])).toBe(false);
    expect(diceValidRange('double', [1, 50, 50, 99.99])).toBe(false);
    expect(diceValidRange('sideways', [50])).toBe(false);
  });
  it('settles and verifies a between, an outside and a double roll', async () => {
    const { p, s } = await setup();
    for (const [mode, points] of cases.slice(0, 3)) {
      const r = (await dispatch(p, 'game', 'diceBet', { session: s, bet: 1 * MICRO, mode, points })) as { roundId: string; roll: number; x: number };
      expect(r.x).toBe(diceWinsRange(r.roll, mode, points) ? diceMultiplier(diceChanceOf(mode, points)) : 0);
      await p.rotateSeed(s);
      const v = (await p.verify(r.roundId)) as { ok: boolean; won: boolean };
      expect(v.ok).toBe(true);
      expect(v.won).toBe(r.x > 0);
    }
  });
});

describe('free bets on dice', () => {
  it('a bet of exactly the free bet value is on the casino, one used each time', async () => {
    const store = new MemoryStore();
    const p = new Platform({ store, books: new DemoBookSource() });
    await p.upsertGame(DICE);
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 10 * MICRO }, 'test');
    await p.grantFreeRounds(HOUSE, { playerId: 'bob', campaignId: 'welcome', gameIds: ['dice'], currency: 'USDT', bet: 0.2 * MICRO, count: 2, expiresInDays: 7 }, 'test');
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'dice', currency: 'USDT', mode: 'real' } as never);
    const before = await p.playerBalance(`${HOUSE}:bob`, 'USDT');
    const r = await p.diceBet(sessionId, { bet: 0.2 * MICRO, target: 50, over: true });
    expect(r.balance - before).toBe(r.win);
    await p.diceBet(sessionId, { bet: 0.2 * MICRO, target: 50, over: true });
    const r3 = await p.diceBet(sessionId, { bet: 0.2 * MICRO, target: 50, over: true });
    // the third one is paid for: both free bets are used
    const grants = await p.store.list('freeRounds', {});
    expect(grants[0]!.status).toBe('used');
    expect(r3.balance).toBeLessThan(10 * MICRO + 10 * MICRO);
  });
});

describe('a player checks their own round (My Bets)', () => {
  it('shows the round and its proof to its player only; the server seed only after rotating', async () => {
    const { p, s } = await setup();
    const r = (await dispatch(p, 'game', 'diceBet', { session: s, bet: 2 * MICRO, target: 75, over: true })) as { roundId: string };
    const mine = (await dispatch(p, 'lobby', 'myRound', { playerId: 'bob', roundId: r.roundId })) as { round: { gameId: string }; record: { kind: string; ok: boolean }; fair: { serverSeed: string | null; verified: boolean; serverSeedHash: string } };
    expect(mine.round.gameId).toBe('dice');
    expect(mine.record.kind).toBe('dice');
    expect(mine.fair.serverSeed).toBeNull();
    expect(mine.fair.serverSeedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(mine)).not.toMatch(/email|ip"/);
    await expect(dispatch(p, 'lobby', 'myRound', { playerId: 'eve', roundId: r.roundId })).rejects.toThrow(/round/);
    await p.rotateSeed(s);
    const after = (await dispatch(p, 'lobby', 'myRound', { playerId: 'bob', roundId: r.roundId })) as { fair: { serverSeed: string | null; verified: boolean } };
    expect(after.fair.serverSeed).toMatch(/^[0-9a-f]+$/);
    expect(after.fair.verified).toBe(true);
  });
});

describe('play limits', () => {
  it('stops bets past a wager limit staff set, and a player can lower theirs at once but raises wait', async () => {
    const { p, s } = await setup();
    const id = `${HOUSE}:bob`;
    await expect(p.setStaffLimits(id, { wager: { day: 5 } }, '', 'boss')).rejects.toThrow(/Say why/);
    await p.setStaffLimits(id, { wager: { day: 5 } }, 'Affordability check', 'boss');
    for (let i = 0; i < 2; i++) await dispatch(p, 'game', 'diceBet', { session: s, bet: 2 * MICRO, target: 50.5, over: true });
    await new Promise((r) => setTimeout(r, 50));
    expect((await p.rgStatus(id)).used.wager.day).toBe(4);
    await expect(dispatch(p, 'game', 'diceBet', { session: s, bet: 2 * MICRO, target: 50.5, over: true })).rejects.toThrow(/daily wager limit of \$5/);
    await p.setStaffLimits(id, {}, 'Lifted after review', 'boss');
    const low = await p.setMyLimits(HOUSE, 'bob', { loss: { week: 100 } });
    expect(low.waits).toBe(false);
    expect(low.effective.loss?.week).toBe(100);
    const up = await p.setMyLimits(HOUSE, 'bob', { loss: { week: 500 } });
    expect(up.waits).toBe(true);
    expect(up.effective.loss?.week).toBe(100);
  });
});
