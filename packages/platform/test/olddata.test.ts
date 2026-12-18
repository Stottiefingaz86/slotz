import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

describe('data saved before Unranked went away', () => {
  it('still loads VIP, missions and rewards', async () => {
    const store = new MemoryStore();
    const p = new Platform({ store, books: new DemoBookSource() });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO } as never, 'test');
    const reg = await p.registerPlayer(HOUSE, { email: 'old@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${reg.playerId}`;
    const pl = (await store.get('players', id))!;
    await store.put('players', { ...pl, missionWeek: { week: 1, tier: 'none' }, vipPaid: 1 } as never);
    // promos saved by the back office with the old tier key
    await p.updatePromos({ tiers: { none: { rakeback: 0.005, levelUp: 0 } } } as never, 'owner').catch((e) => console.log('updatePromos', e.message));
    for (const m of ['vip', 'missions', 'rewards', 'race', 'welcomeOffer', 'myBets']) {
      const r = await dispatch(p, 'lobby', m, { playerId: reg.playerId, currency: 'USDT' }).catch((e) => ({ err: String(e?.stack ?? e).slice(0, 400) }));
      expect((r as { err?: string }).err, m).toBeUndefined();
    }
  });
});
