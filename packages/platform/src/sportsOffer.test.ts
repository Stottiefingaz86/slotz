import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';
import { decOf } from './sportsPricing.js';

const M = 1_000_000;
async function setup() {
  const clock = { now: Date.UTC(2026, 11, 21, 15) };
  const p = new Platform({ store: new MemoryStore(), now: () => clock.now } as never);
  await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
  const r = await p.registerPlayer('house', { email: 'o@raw.test', password: 'Testpass!2345xy', name: 'offer', currency: 'USDT', test: true }, 'o');
  await p.adjustBalance(`house:${r.playerId}`, 'USDT', 500 * M, 'open', 'o');
  const fx = (await p.sportsBoard()).fixtures.filter((x) => x.status === 'upcoming' && x.markets.some((m) => m.id === 'ml'));
  // a pick at normal odds (3.00 or less), and a long shot if the board has one
  const pick = (ok: (d: number) => boolean) => {
    for (const f of fx) for (const o of f.markets.find((m) => m.id === 'ml')!.outcomes) if (ok(decOf(o.price))) return { f, o };
    return undefined;
  };
  const { f, o } = pick((d) => d <= 3)!;
  return { p, ext: r.playerId, clock, f, o, side: o.id.split(':')[1]!, long: pick((d) => d > 3 && d <= 10) };
}
describe('More picks boosts', () => {
  it('a boosted price for 12 seconds, one chance; the bet is placed at it, capped, and the boost is used up', async () => {
    const { p, ext, clock, f, o, side } = await setup();
    const { offer } = await p.sportsOffer('house', ext, { fid: f.id, mid: 'ml', side });
    expect(offer).toBeTruthy();
    expect(decOf(offer!.price) - 1).toBeCloseTo((decOf(o.price) - 1) * 1.15, 1);
    clock.now += 10_000;
    await p.sportsOfferAccept('house', ext, offer!.id);
    // over the boosted stake cap
    await expect(p.sportsPlace('house', ext, { currency: 'USDT', stake: 60, legs: [{ fid: f.id, mid: 'ml', side, price: offer!.price, offer: offer!.id }] })).rejects.toThrow(/boosted pick is 50/);
    const r = await p.sportsPlace('house', ext, { currency: 'USDT', stake: 20, legs: [{ fid: f.id, mid: 'ml', side, price: offer!.price, offer: offer!.id }] });
    expect(r.placed).toBe(true);
    if (r.placed) expect(r.bet.legs[0]!.price).toBe(offer!.price);
    // used up: can't be placed twice
    await expect(p.sportsPlace('house', ext, { currency: 'USDT', stake: 20, legs: [{ fid: f.id, mid: 'ml', side, price: offer!.price, offer: offer!.id }] })).rejects.toThrow(/boost has gone/);
  });
  it('too late after 12 seconds; someone else’s offer can’t be used', async () => {
    const { p, ext, clock, f, side } = await setup();
    const { offer } = await p.sportsOffer('house', ext, { fid: f.id, mid: 'ml', side });
    clock.now += 14_000;
    await expect(p.sportsOfferAccept('house', ext, offer!.id)).rejects.toThrow(/Too late/);
    const b = await p.registerPlayer('house', { email: 'b2@raw.test', password: 'Testpass!2345xy', name: 'bee', currency: 'USDT', test: true }, 'o');
    const { offer: o2 } = await p.sportsOffer('house', ext, { fid: f.id, mid: 'ml', side });
    await expect(p.sportsOfferAccept('house', b.playerId, o2!.id)).rejects.toThrow(/gone/);
  });
  it('long shots get a smaller boost and a lower cap; boosts stop after the day’s limit; all set in the back office', async () => {
    const { p, ext, f, side, long } = await setup();
    expect(long).toBeTruthy();
    if (long) {
      const { offer } = await p.sportsOffer('house', ext, { fid: long.f.id, mid: 'ml', side: long.o.id.split(':')[1] });
      expect(offer!.boost).toBe(0.1);
      expect(offer!.maxStake).toBe(25);
    }
    await p.setSportsRules({ offerBoost: 0.2, offerDailyMax: 1 }, 'owner@raw.test');
    const { offer } = await p.sportsOffer('house', ext, { fid: f.id, mid: 'ml', side });
    expect(offer!.boost).toBe(0.2);
    await p.sportsOfferAccept('house', ext, offer!.id);
    await p.sportsPlace('house', ext, { currency: 'USDT', stake: 5, legs: [{ fid: f.id, mid: 'ml', side, price: offer!.price, offer: offer!.id }] });
    // one boosted bet a day: the next pick is at its normal price
    expect((await p.sportsOffer('house', ext, { fid: f.id, mid: 'ml', side })).offer).toBeNull();
    await expect(p.setSportsRules({ offerBoost: 3 }, 'owner@raw.test')).rejects.toThrow(/Boost/);
  });
});
