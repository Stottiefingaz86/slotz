import { describe, expect, it } from 'vitest';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { DEFAULT_PROMOS } from '../src/promos.js';
import { MICRO } from '../src/types.js';

async function setup() {
  const p = new Platform({ store: new MemoryStore(), books: { table: async () => undefined } as never });
  await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], openingBalance: 0 }, 'test');
  await p.upsertGame({ id: 'thunder-wheel', name: 'Power Monger', status: 'live', tags: ['slots'] } as never);
  await p.upsertGame({ id: 'lantern-lode', name: 'Lantern Lode', status: 'live', tags: ['slots'] } as never);
  return p;
}

describe('promotions & VIP settings', () => {
  it('starts at the launch figures', async () => {
    const p = await setup();
    expect(await p.promos()).toEqual(DEFAULT_PROMOS);
  });

  it('a changed welcome offer is what new depositors get', async () => {
    const p = await setup();
    await p.updatePromos({ welcome: { ...DEFAULT_PROMOS.welcome, gameId: 'lantern-lode', count: 25, minUsd: 10 } }, 'owner@raw.test');
    const w = await p.welcomeOffer('house', 'nobody');
    expect(w).toMatchObject({ gameId: 'lantern-lode', count: 25, minUsd: 10, gameName: 'Lantern Lode', eligible: true });
  });

  it('switching the welcome offer off makes nobody eligible', async () => {
    const p = await setup();
    await p.updatePromos({ welcome: { ...DEFAULT_PROMOS.welcome, enabled: false } }, 'owner@raw.test');
    expect((await p.welcomeOffer('house', 'nobody')).eligible).toBe(false);
  });

  it('rewards, rakeback, race and rain follow the settings', async () => {
    const p = await setup();
    await p.updatePromos({ rewards: { ...DEFAULT_PROMOS.rewards, dailyBonus: 7 }, tiers: { ...DEFAULT_PROMOS.tiers, none: { rakeback: 0.01, levelUp: 0 } }, race: { poolUsd: 50_000, paid: 50 }, rain: { everyMin: 30, poolUsd: 80, seats: 20 } }, 'owner@raw.test');
    const rw = await p.rewards('house', 'p1', 'USDT');
    expect(rw.find((r) => r.id === 'daily-bonus')!.amount).toBe(7 * MICRO);
    expect(rw.find((r) => r.id === 'rakeback')!.rate).toBe(0.01);
    const race = await p.race('house', 'p1', 'USDT');
    expect(race).toMatchObject({ name: '$50k Race', poolUsd: 50_000, paid: 50 });
    const rain = await p.rainInfo();
    expect(rain.poolUsd).toBe(80);
    expect(rain.next - rain.startsAt).toBe(30 * 60_000);
  });

  it('refuses values that would break the casino, and audits changes', async () => {
    const p = await setup();
    await expect(p.updatePromos({ refRate: 0.5 }, 'x')).rejects.toThrow(/Referral rate/);
    await expect(p.updatePromos({ race: { poolUsd: 1000, paid: 0 } }, 'x')).rejects.toThrow(/paid places/);
    await expect(p.updatePromos({ welcome: { ...DEFAULT_PROMOS.welcome, gameId: 'nope' } }, 'x')).rejects.toThrow(/game not found/);
    await p.updatePromos({ originalsX: 3 }, 'owner@raw.test');
    const log = await p.store.list('audit', { where: { action: 'promos.update' } as never });
    expect(log.length).toBe(1);
    expect((log[0] as { detail: Record<string, unknown> }).detail).toHaveProperty('originalsX');
  });
});
