import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry, type Player } from '../src/types.js';

const SLOT = (id: string): GameEntry => ({ id, name: id, studio: 'Raw Studio', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000, rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test' });

async function setup(realSite: boolean) {
  const b = new DemoBookSource();
  b.add('thunder-wheel', '96', { base: { cost: 1, rtp: 1, books: [{ id: 1, payout: 1, tags: [], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b });
  await p.upsertGame(SLOT('thunder-wheel'));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  if (realSite) await p.updateSettings({ demoReferrals: false }, 'test');
  return p;
}
const demoSpins = async (p: Platform, who: string, n: number) => {
  const s = (await p.createSession({ operatorId: HOUSE, playerId: who, gameId: 'thunder-wheel', currency: 'USDT', mode: 'fun' } as never)) as { sessionId: string };
  for (let i = 0; i < n; i++) await p.play(s.sessionId, { mode: 'base', bet: 10 * MICRO });
};

describe('refer-a-friend commission', () => {
  it('never comes from demo play: no made-up friends on the Real Site, and a friend’s demo spins earn nothing', async () => {
    const p = await setup(true);
    await demoSpins(p, 'guest-abc123', 5);
    const r = await p.registerPlayer(HOUSE, { email: 'realone@raw.test', password: 'longenough1' });
    const ref = await p.referrals(HOUSE, r.playerId, 'USDT');
    expect(ref.friends).toHaveLength(0);
    expect(ref.availableUsd).toBe(0);
    // a real referred friend who only plays demo: still nothing
    const f = await p.registerPlayer(HOUSE, { email: 'friend@raw.test', password: 'longenough1' });
    const fp = await p.player(`${HOUSE}:${f.playerId}`);
    await p.store.put('players', { ...fp, referredBy: `${HOUSE}:${r.playerId}`, referredAt: Date.now() } as Player);
    await demoSpins(p, f.playerId, 5);
    expect(await p.wageredUsd(`${HOUSE}:${f.playerId}`)).toBe(0);
    expect((await p.referrals(HOUSE, r.playerId, 'USDT')).availableUsd).toBe(0);
  });
  it('takes back demo friends that were already attached', async () => {
    const p = await setup(false);
    await demoSpins(p, 'guest-abc123', 1);
    const r = await p.registerPlayer(HOUSE, { email: 'realone@raw.test', password: 'longenough1' });
    // the demo house still attaches seeded guests as friends (with no real wagers it finds none here, so attach by hand)
    const g = await p.player(`${HOUSE}:guest-abc123`);
    await p.store.put('players', { ...g, referredBy: `${HOUSE}:${r.playerId}`, referredAt: g.createdAt } as Player);
    expect(await p.unlinkDemoFriends()).toBe(1);
    expect((await p.player(`${HOUSE}:guest-abc123`)).referredBy).toBeUndefined();
  });
});
