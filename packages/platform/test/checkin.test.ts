import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT = (id: string, releasedAt: string): GameEntry => ({
  id, name: id, studio: 'Raw Studio', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000,
  rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt, status: 'live', description: 'test',
});

async function setup(clock: { t: number }) {
  const b = new DemoBookSource();
  b.add('thunder-wheel', '96', { base: { cost: 1, rtp: 0.5, books: [{ id: 1, payout: 0.5, tags: [], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b, now: () => clock.t });
  await p.upsertGame(SLOT('thunder-wheel', '2026-11-01'));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } } as never);
  await p.updateSettings({ testDeposits: true, showOtp: true }, 'test');
  return p;
}

describe('welcome-back check-in', () => {
  it('sums up where the player stands and what changed since their last visit', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 50);
    const s = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    for (let i = 0; i < 3; i++) await p.play(s.sessionId, { mode: 'base', bet: 2 * MICRO });
    const left = clock.t;
    // a new game lands while they're away
    clock.t += 8 * 3_600_000;
    await p.upsertGame(SLOT('fresh-one', new Date(clock.t - 3_600_000).toISOString()));
    const ci = (await dispatch(p, 'lobby', 'checkIn', { playerId: r.playerId, currency: 'USDT', since: left })) as Awaited<ReturnType<Platform['checkIn']>>;
    expect(ci.since).toBe(left);
    expect(ci.vip.level).toBeTruthy();
    expect(ci.happened.games).toEqual(['fresh-one']);
    expect(ci.claimUsd).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(ci.happened.tips)).toBe(true);
    // nothing about other players, and never an account id in place of a name
    expect(JSON.stringify(ci)).not.toContain('ann@raw.test');
  });

  it('never looks back more than 30 days, and a missing or future "since" means the last day', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'bo@raw.test', password: 'longenough1' });
    const old = await p.checkIn(HOUSE, r.playerId, 'USDT', clock.t - 90 * 86_400_000);
    expect(old.since).toBe(clock.t - 30 * 86_400_000);
    const none = await p.checkIn(HOUSE, r.playerId, 'USDT', 0);
    expect(none.since).toBe(clock.t - 86_400_000);
    const ahead = await p.checkIn(HOUSE, r.playerId, 'USDT', clock.t + 1000);
    expect(ahead.since).toBe(clock.t - 86_400_000);
  });

  it('is for signed-in accounts only', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    await expect(dispatch(p, 'lobby', 'checkIn', { currency: 'USDT', since: 0 })).rejects.toThrow();
  });
});
