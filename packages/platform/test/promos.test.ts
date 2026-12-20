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
    await p.updatePromos({ rewards: { ...DEFAULT_PROMOS.rewards, dailyBonus: 7 }, tiers: { ...DEFAULT_PROMOS.tiers, bronze: { rakeback: 0.01, levelUp: 0 } }, race: { poolUsd: 50_000, paid: 50 }, rain: { ...DEFAULT_PROMOS.rain, everyMin: 30, poolUsd: 80, seats: 20 }, rainPot: { ...DEFAULT_PROMOS.rainPot, enabled: false } }, 'owner@raw.test');
    const rw = await p.rewards('house', 'p1', 'USDT');
    // no daily cash rewards any more, whatever the old settings say
    expect(rw.find((r) => r.id === 'daily-bonus')).toBeUndefined();
    expect(rw.find((r) => r.id === 'rakeback')!.rate).toBe(0.01);
    const race = await p.race('house', 'p1', 'USDT');
    expect(race).toMatchObject({ name: '$50k Race', poolUsd: 50_000, paid: 50 });
    const rain = (await p.rainInfo()) as { house: { potUsd: number; next: number; opensAt: number; seats: number } };
    expect(rain.house.potUsd).toBe(80);
    expect(rain.house.seats).toBe(20);
    expect(rain.house.next - rain.house.opensAt).toBe(30 * 60_000);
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

describe('weekly and monthly bonuses follow wagering', () => {
  it('pay a share of the period’s wager, capped', async () => {
    const p = await setup();
    await p.updatePromos({ rewards: { ...DEFAULT_PROMOS.rewards, weeklyPct: 0.01, weeklyCap: 15 } }, 'owner@raw.test');
    await p.rewards('house', 'p1', 'USDT'); // creates the player
    const now = Date.now();
    for (const [i, usd] of [800, 400].entries())
      await p.store.put('txs', { id: `t${i}`, operatorId: 'house', playerId: 'house:p1', type: 'bet', amount: usd * MICRO, currency: 'USDT', status: 'ok', createdAt: now - 1000 + i } as never);
    const wk = (await p.rewards('house', 'p1', 'USDT')).find((r) => r.id === 'weekly-bonus')!;
    expect(wk.amount).toBe(12 * MICRO); // 1% of $1,200
    await p.store.put('txs', { id: 't9', operatorId: 'house', playerId: 'house:p1', type: 'bet', amount: 1000 * MICRO, currency: 'USDT', status: 'ok', createdAt: now - 500 } as never);
    const wk2 = (await p.rewards('house', 'p1', 'USDT')).find((r) => r.id === 'weekly-bonus')!;
    expect(wk2.amount).toBe(15 * MICRO); // capped
  });
});

describe('lobby content', () => {
  it('starts at the launch layout and keeps edits', async () => {
    const p = await setup();
    const c0 = await p.content();
    expect(c0.homeBanners).toBeNull();
    expect(c0.casinoRows.map((r) => r.id)).toEqual(['originals', 'slots', 'scratch', 'packs', 'top10']);
    await p.updateContent({ casinoRows: [{ id: 'picks', on: true, title: 'Chris picks', icon: 'fire', source: 'manual', games: ['lantern-lode', 'thunder-wheel'] }, ...c0.casinoRows], homeBanners: [{ id: 'b1', on: true, kind: 'custom', title: 'Raw Rewards', sub: 'Rakeback on every bet', image: 'media/hero/raw-sting.jpg', cta: 'See rewards', link: 'view:promos' }] }, 'owner@raw.test');
    const c1 = await p.content();
    expect(c1.casinoRows[0]).toMatchObject({ id: 'picks', games: ['lantern-lode', 'thunder-wheel'] });
    expect(c1.homeBanners?.[0]).toMatchObject({ kind: 'custom', link: 'view:promos' });
    expect(c1.casinoBanners).toBeNull();
  });
  it('refuses broken content', async () => {
    const p = await setup();
    const rows = (await p.content()).casinoRows;
    await expect(p.updateContent({ casinoRows: [{ id: 'x', on: true, title: 'X', icon: 'fire', source: 'manual', games: ['nope'] }] }, 'x')).rejects.toThrow(/not found/);
    await expect(p.updateContent({ casinoRows: [...rows, { ...rows[0]! }] }, 'x')).rejects.toThrow(/own id/);
    await expect(p.updateContent({ homeBanners: [{ id: 'b', on: true, kind: 'custom', title: 'Hi', sub: '', image: 'javascript:alert(1)', cta: 'Go', link: 'view:promos' }] }, 'x')).rejects.toThrow(/image/);
    await expect(p.updateContent({ homeBanners: [{ id: 'b', on: true, kind: 'custom', title: 'Hi', sub: '', image: 'media/a.jpg', cta: 'Go', link: 'http://evil.test' }] }, 'x')).rejects.toThrow(/link/);
  });
});
