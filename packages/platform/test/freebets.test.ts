import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { AFTER_MS, BETTING_MS, timeTo } from '../src/crash.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const G = (id: string, mechanic: string, maxWinX = 10_000): GameEntry => ({
  id, name: id, studio: 'Raw Originals', mechanic, tags: ['originals'], grid: '—', volatility: 'variable', maxWinX,
  rtpVariants: { '96': 0.99 }, url: `games/${id}/`, releasedAt: '2026-12-14', status: 'live', description: 'test',
});

async function setup() {
  let t = 1_800_000_000_000;
  const clock = { now: () => t, add: (ms: number) => (t += ms) };
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource(), now: clock.now });
  for (const [id, m] of [['dice', 'dice'], ['crash', 'crash'], ['chicken', 'chicken'], ['roulette', 'roulette'], ['emerald-fortune', 'scratch']] as const)
    await p.upsertGame(G(id, m, m === 'crash' ? 1_000_000 : 10_000));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const sess = async (gameId: string) => (await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId, currency: 'USDT' })).sessionId;
  const grant = (gameId: string, bet: number, count: number) =>
    p.grantFreeRounds(HOUSE, { playerId: 'bob', campaignId: 'pack-originals', gameIds: [gameId], currency: 'USDT', bet: bet * MICRO, count, expiresInDays: 30 }, 'test');
  const bal = async () => (await p.playerBalance(`${HOUSE}:bob`, 'USDT')) as unknown as number;
  return { p, clock, store, sess, grant, bal };
}

describe('free bets on Originals and scratch cards (booster packs)', () => {
  it('plays a dice free bet on the casino, one per bet, and refuses one too many', async () => {
    const { p, store, sess, grant } = await setup();
    const s = await sess('dice');
    const g = await grant('dice', 0.5, 3);
    let won = 0;
    let balance = 0;
    for (let i = 0; i < 3; i++) {
      const r = await p.diceBet(s, { bet: 0.5 * MICRO, mode: 'under', points: [50], freeRoundId: g.id });
      won += r.win;
      balance = r.balance;
    }
    // nothing was taken: the opening 1,000 plus whatever the free bets won
    expect(balance).toBe(1000 * MICRO + won);
    const after = (await store.get('freeRounds', g.id))!;
    expect(after).toMatchObject({ used: 3, status: 'used', won });
    await expect(p.diceBet(s, { bet: 0.5 * MICRO, mode: 'under', points: [50], freeRoundId: g.id })).rejects.toThrow(/used|expired/);
    const rounds = await store.list('rounds', {});
    expect(rounds.filter((r) => r.freeRound?.grantId === g.id)).toHaveLength(3);
  });

  it('keeps a free bet at its own value', async () => {
    const { p, sess, grant } = await setup();
    const s = await sess('dice');
    const g = await grant('dice', 0.5, 2);
    await expect(p.diceBet(s, { bet: 5 * MICRO, mode: 'under', points: [50], freeRoundId: g.id })).rejects.toThrow(/own value/);
  });

  it('takes a roulette free bet as chips worth exactly its value, spread however the player likes', async () => {
    const { p, store, sess, grant } = await setup();
    const s = await sess('roulette');
    const g = await grant('roulette', 1, 1);
    const r = await p.rouletteBet(s, { bets: [{ key: 'red', amount: 0.5 * MICRO }, { key: 'n:17', amount: 0.5 * MICRO }], freeRoundId: g.id });
    expect(r.balance).toBe(1000 * MICRO + r.win);
    expect((await store.get('freeRounds', g.id))!.status).toBe('used');
  });

  it('buys a free scratch card', async () => {
    const { p, sess, grant } = await setup();
    const s = await sess('emerald-fortune');
    const g = await grant('emerald-fortune', 1, 2);
    const r = await p.scratchBet(s, { bet: 1 * MICRO, freeRoundId: g.id });
    expect(r.balance).toBe(1000 * MICRO + r.win);
  });

  it('places a Crash free bet, pays its cash-out and gives it back if cancelled', async () => {
    const { p, store, clock, sess, grant } = await setup();
    const s = await sess('crash');
    const g = await grant('crash', 2, 2);
    // find a round that flies past 2×
    let crashX = 0;
    for (let i = 0; i < 500; i++) {
      await p.crashNext(s);
      crashX = (await store.get('sessions', s))!.crash!.crashX;
      if (crashX >= 3) break;
      clock.add(BETTING_MS + timeTo(crashX) + AFTER_MS);
      await p.crashResult(s);
    }
    const b = await p.crashBet(s, { bet: 2 * MICRO, freeRoundId: g.id });
    expect(b.balance).toBe(1000 * MICRO);
    clock.add(BETTING_MS + timeTo(2) + 1);
    const c = await p.crashCashout(s);
    expect(c.balance).toBe(1000 * MICRO + 4 * MICRO);
    expect((await store.get('freeRounds', g.id))!).toMatchObject({ used: 1, won: 4 * MICRO });
    clock.add(timeTo(crashX));
    await p.crashResult(s);
    // the next round: placed, then cancelled before take-off
    clock.add(AFTER_MS);
    await p.crashNext(s);
    await p.crashBet(s, { bet: 2 * MICRO, freeRoundId: g.id });
    expect((await store.get('freeRounds', g.id))!.used).toBe(2);
    const x = await p.crashCancel(s);
    expect(x.balance).toBe(1004 * MICRO);
    expect((await store.get('freeRounds', g.id))!).toMatchObject({ used: 1, status: 'active' });
  });

  it('starts a Chicken crossing as a free bet and pays its cash-out', async () => {
    const { p, store, sess, grant } = await setup();
    const s = await sess('chicken');
    const g = await grant('chicken', 1, 5);
    // a crossing that survives the first lane, then cash out
    for (let i = 0; i < 5; i++) {
      const start = await p.chickenStart(s, { bet: 1 * MICRO, difficulty: 'easy', freeRoundId: g.id });
      expect(start.balance).toBeGreaterThanOrEqual(1000 * MICRO);
      const st = await p.chickenStep(s);
      if (st.status !== 'open') continue;
      const before = st.balance ?? 0;
      const c = await p.chickenCashout(s);
      expect(c.win).toBeGreaterThan(0);
      expect(c.balance).toBe((before || 1000 * MICRO) + c.win!);
      const fr = (await store.get('freeRounds', g.id))!;
      expect(fr.won).toBeGreaterThanOrEqual(c.win!);
      return;
    }
    throw new Error('every crossing hit on lane one');
  });

  it('refuses free bets in demo play', async () => {
    const { p, grant } = await setup();
    const g = await grant('dice', 0.5, 1);
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'dice', currency: 'USDT', mode: 'fun' } as never);
    await expect(p.diceBet(sessionId, { bet: 0.5 * MICRO, mode: 'under', points: [50], freeRoundId: g.id })).rejects.toThrow(/real-money/);
  });
});
