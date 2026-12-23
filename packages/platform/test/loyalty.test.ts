import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { LEVELS, levelFor, levelUpOwed, weekPlan, weekOf, dayOfWeek, weekStart, tierOf, tierIndex, progressOf, SPORTS_MISSIONS_FROM_WEEK } from '../src/loyalty.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT = (id: string, name: string, tags: string[] = []): GameEntry => ({
  id, name, studio: 'Slotzi', mechanic: 'ways', tags, grid: '5x4', volatility: 'high', maxWinX: 5000,
  rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test',
});

// Wednesday 16 Dec 2026, 12:00 UTC
const WED = Date.UTC(2026, 11, 16, 12);

async function setup(now: () => number) {
  const b = new DemoBookSource();
  const book = (payout: number) => ({ cost: 1, rtp: payout, books: [{ id: 1, payout, tags: [], events: [] }], weights: [1] });
  b.add('thunder-wheel', '96', { base: book(0) });
  b.add('lantern-lode', '96', { base: book(30) });
  const p = new Platform({ store: new MemoryStore(), books: b, now });
  await p.upsertGame(SLOT('thunder-wheel', 'Power Monger'));
  await p.upsertGame(SLOT('lantern-lode', 'Lantern Lode'));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  const s = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'thunder-wheel', currency: 'USDT' });
  await p.adjustBalance(`${HOUSE}:ann`, 'USDT', 100_000 * MICRO, 'test', 'test');
  return { p, token: s.sessionId };
}

describe('VIP levels', () => {
  it('climbs one level per tier by lifetime wager, Black after Diamond', () => {
    // everyone starts on Bronze
    expect(LEVELS.map((l) => l.name)).toEqual(['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Black', 'Obsidian']);
    expect(levelFor(0).name).toBe('Bronze');
    expect(levelFor(999).name).toBe('Bronze');
    expect(levelFor(19_999).name).toBe('Bronze');
    expect(levelFor(20_000).name).toBe('Silver');
    expect(levelFor(10_000_000).name).toBe('Black');
    expect(levelFor(100_000_000).name).toBe('Obsidian');
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i]!.min).toBeGreaterThan(LEVELS[i - 1]!.min);
    expect(levelUpOwed(0, 2)).toBe(300); // Silver $50 + Gold $250
  });

  it('pays the level-up bonus once and raises rakeback', async () => {
    const t = { now: WED };
    const { p, token } = await setup(() => t.now);
    expect((await p.vip(HOUSE, 'ann', 'USDT')).level.name).toBe('Bronze');
    for (let i = 0; i < 10; i++) await p.play(token, { mode: "base", bet: 1_000 * MICRO });
    const vip = await p.vip(HOUSE, 'ann', 'USDT');
    // our own games (Originals) count double towards VIP: $10,000 wagered is $20,000 of progress
    expect(vip.plainWageredUsd).toBe(10_000);
    expect(vip.wageredUsd).toBe(20_000);
    expect(vip.level.name).toBe('Silver');
    expect(vip.rakeback).toBeGreaterThan(0.006);
    const rw = await p.rewards(HOUSE, 'ann', 'USDT');
    expect(rw.find((r) => r.id === 'level-up')!.amount).toBe(50 * MICRO);
    await p.claimReward(HOUSE, 'ann', 'USDT', 'level-up');
    expect((await p.rewards(HOUSE, 'ann', 'USDT')).find((r) => r.id === 'level-up')!.amount).toBe(0);
  });
});

describe('weekly missions', () => {
  it('from 28 Dec, one of the six is a sports mission (only with Sports open); earlier weeks are unchanged', () => {
    const games = [{ id: 'thunder-wheel', name: 'Power Monger', kind: 'slots' as const, spins: true }, { id: 'crash', name: 'Crash', kind: 'originals' as const, spins: false }, { id: 'blackjack', name: 'Blackjack', kind: 'originals' as const, spins: false }];
    const sporty = (xs: ReturnType<typeof weekPlan>) => xs.filter((m) => m.goal.type === 'sbets' || m.goal.type === 'ssports').length;
    const before = SPORTS_MISSIONS_FROM_WEEK - 1;
    expect(weekPlan(before, 'bronze', games, { sports: true })).toEqual(weekPlan(before, 'bronze', games));
    for (let w = SPORTS_MISSIONS_FROM_WEEK; w < SPORTS_MISSIONS_FROM_WEEK + 12; w++) {
      const plan = weekPlan(w, 'gold', games, { sports: true });
      expect(plan).toHaveLength(7);
      expect(sporty(plan)).toBe(1);
      expect(sporty(weekPlan(w, 'gold', games))).toBe(0);
    }
    // progress: underdogs, parlays, live bets, different sports
    const day = (pick: 'underdog' | 'parlay' | 'live' | 'any', count = 1) => ({ day: 0, title: '', goal: { type: 'sbets' as const, count, pick }, reward: { type: 'cash' as const, usd: 1 } });
    const bets = [
      { at: 1, stakeUsd: 5, legs: 1, live: false, underdog: true, sports: ['NBA'] },
      { at: 2, stakeUsd: 5, legs: 3, live: true, underdog: false, sports: ['NFL', 'NBA'] },
    ];
    expect(progressOf(day('underdog'), [], 0, 0, false, bets).have).toBe(1);
    expect(progressOf(day('parlay'), [], 0, 0, false, bets).have).toBe(1);
    expect(progressOf(day('live'), [], 0, 0, false, bets).have).toBe(1);
    expect(progressOf(day('any', 5), [], 0, 0, false, bets)).toEqual({ have: 2, need: 5 });
    expect(progressOf({ day: 0, title: '', goal: { type: 'ssports', count: 2 }, reward: { type: 'cash', usd: 1 } }, [], 0, 0, false, bets).have).toBe(2);
  });
  it('has the same seven missions all week, Sunday is the chest', () => {
    const games = [{ id: 'thunder-wheel', name: 'Power Monger', kind: 'slots' as const, spins: true }, { id: 'crash', name: 'Crash', kind: 'originals' as const, spins: false }];
    const a = weekPlan(weekOf(WED), 'bronze', games);
    expect(a).toHaveLength(7);
    expect(a[6]!.goal.type).toBe('week');
    expect(weekPlan(weekOf(WED), 'bronze', games)).toEqual(a);
    // a higher tier gets the same kinds of jobs, bigger
    const gold = weekPlan(weekOf(WED), 'gold', games);
    const cash = (m: (typeof a)[number]) => (m.reward.type === 'cash' ? m.reward.usd : 0);
    expect(cash(gold[6]!)).toBeGreaterThan(cash(a[6]!));
  });

  it('counts today, misses past days, locks future ones, and pays once', async () => {
    expect(dayOfWeek(WED)).toBe(2);
    expect(weekStart(weekOf(WED))).toBe(Date.UTC(2026, 11, 14));
    const t = { now: WED };
    const { p, token } = await setup(() => t.now);
    let m = await p.missions(HOUSE, 'ann', 'USDT');
    expect(m.days.map((d) => d.state)).toEqual(['missed', 'missed', 'active', 'locked', 'locked', 'locked', 'locked']);
    // play enough to finish today's mission, whatever it is
    for (let i = 0; i < 40; i++) await p.play(token, { mode: 'base', bet: 50 * MICRO });
    m = await p.missions(HOUSE, 'ann', 'USDT');
    const today = m.days[2]!;
    if (today.state === 'ready') {
      const r = await p.claimMission(HOUSE, 'ann', 'USDT', 2);
      expect(r.day).toBe(2);
      await expect(p.claimMission(HOUSE, 'ann', 'USDT', 2)).rejects.toThrow(/already claimed/);
      expect((await p.missions(HOUSE, 'ann', 'USDT')).days[2]!.state).toBe('claimed');
    }
    await expect(p.claimMission(HOUSE, 'ann', 'USDT', 4)).rejects.toThrow(/not finished/);
    // the tier is fixed for the week even after levelling up mid-week
    expect(m.tier.id).toBe('bronze');
  });
});

describe('refer-a-friend', () => {
  it('links a friend by code, pays commission on their bets through Rewards, once', async () => {
    const { p } = await setup(() => WED);
    const code = (await p.referrals(HOUSE, 'ann', 'USDT')).code;
    expect(code).toMatch(/^[A-Z2-9]{7}$/);
    expect((await p.applyReferral(HOUSE, 'bob', 'USDT', code)).linked).toBe(true);
    expect((await p.applyReferral(HOUSE, 'bob', 'USDT', code)).linked).toBe(false);
    expect((await p.applyReferral(HOUSE, 'ann', 'USDT', code)).linked).toBe(false);
    const s = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'thunder-wheel', currency: 'USDT' });
    await p.adjustBalance(`${HOUSE}:bob`, 'USDT', 10_000 * MICRO, 'test', 'test');
    for (let i = 0; i < 10; i++) await p.play(s.sessionId, { mode: 'base', bet: 100 * MICRO });
    const r = await p.referrals(HOUSE, 'ann', 'USDT');
    expect(r.friends).toHaveLength(1);
    expect(r.friends[0]!.wageredUsd).toBe(1000);
    expect(r.availableUsd).toBeCloseTo(3, 5);
    const rw = (await p.rewards(HOUSE, 'ann', 'USDT')).find((x) => x.id === 'commission')!;
    expect(rw.amount).toBe(3 * MICRO);
    await p.claimReward(HOUSE, 'ann', 'USDT', 'commission');
    expect((await p.referrals(HOUSE, 'ann', 'USDT')).availableUsd).toBe(0);
    expect((await p.rewards(HOUSE, 'ann', 'USDT')).find((x) => x.id === 'commission')!.amount).toBe(0);
  });
});

describe('chat money', () => {
  it('chat spending checks the balance (rain itself: rain.test.ts)', async () => {
    const now = 15 * 60_000 * 1000 + 5_000;
    const { p } = await setup(() => now);
    await p.adjustBalance(`${HOUSE}:ann`, 'USDT', 10 * MICRO, 'test', 'test');
    const s = await p.chatSpend(HOUSE, 'ann', 'USDT', 'rain', 5, 'chat');
    expect(s.amount).toBe(5 * MICRO);
    await expect(p.chatSpend(HOUSE, 'ann', 'USDT', 'tip', 1001, 'bob')).rejects.toThrow();
    await expect(p.chatSpend(HOUSE, 'ann', 'USDT', 'tip', 0.5, 'bob')).rejects.toThrow();
  });
});

describe('Unranked is gone', () => {
  it("reads a week saved with the old 'none' tier as Bronze", () => {
    expect(tierOf('none').id).toBe('bronze');
    expect(tierIndex('none')).toBe(0);
    const games = [{ id: 'thunder-wheel', name: 'Power Monger', kind: 'slots' as const, spins: true }];
    expect(weekPlan(weekOf(WED), 'none', games)).toEqual(weekPlan(weekOf(WED), 'bronze', games));
  });
});
