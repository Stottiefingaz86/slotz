import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';
import { settlePick } from './sportsSim.js';
import { decOf } from './sportsPricing.js';

const M = 1_000_000;

/** a house operator, a test player with $500 and a clock we move by hand */
async function setup() {
  let now = Date.UTC(2026, 11, 21, 15);
  const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
  const op = await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
  void op;
  const r = await p.registerPlayer('house', { email: 'tester@raw.test', password: 'Testpass!2345xy', name: 'tester', currency: 'USDT', test: true }, 'owner@raw.test');
  const pid = `house:${r.playerId}`;
  await p.adjustBalance(pid, 'USDT', 500 * M, 'test account opening balance', 'owner@raw.test');
  return { p, ext: r.playerId, pid, tick: (ms: number) => (now += ms), at: () => now };
}
const bal = async (p: Platform, ext: string) => (await p.playerBalance(`house:${ext}`, 'USDT')) as unknown as number;

describe('sports bets on the real wallet', () => {
  it('open to everyone by default; closed in the back office, only test accounts can bet', async () => {
    let now = Date.UTC(2026, 11, 21, 15);
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
    const r = await p.registerPlayer('house', { email: 'plain@raw.test', password: 'Testpass!2345xy', name: 'plain', currency: 'USDT', test: false }, 'owner@raw.test');
    expect((await p.sportsAccess('house', r.playerId)).real).toBe(true);
    await p.setSportsRules({ open: false }, 'owner@raw.test');
    expect((await p.sportsAccess('house', r.playerId)).real).toBe(false);
    await expect(p.sportsPlace('house', r.playerId, { stake: 5, legs: [{ fid: 'x', mid: 'ml', side: 'h', price: 100 }] })).rejects.toThrow(/opens soon/);
    void now;
  });

  it('refuses a bet that could pay more than the most one bet can pay', async () => {
    const { p, ext } = await setup();
    await p.setSportsRules({ maxPayoutUsd: 100 }, 'owner@raw.test');
    const f = (await p.sportsBoard()).fixtures.find((x) => x.status === 'upcoming' && x.markets.some((m) => m.id === 'ml'))!;
    const o = f.markets.find((m) => m.id === 'ml')!.outcomes[0]!;
    await expect(p.sportsPlace('house', ext, { currency: 'USDT', stake: 99, accept: 'any', legs: [{ fid: f.id, mid: 'ml', side: o.id.split(':')[1], price: o.price }] })).rejects.toThrow(/most one bet can pay is \$100/);
  });

  it('places, then settles every bet as its game finishes: winners paid stake × price, losers nothing', async () => {
    const { p, ext, tick } = await setup();
    const start = await bal(p, ext);
    expect(start).toBeGreaterThan(0);
    const board = await p.sportsBoard();
    const games = board.fixtures.filter((f) => f.status === 'upcoming' && f.markets.some((m) => m.id === 'ml')).slice(0, 6);
    const placed: { id: string; fid: string; side: string; price: number }[] = [];
    for (const f of games) {
      const o = f.markets.find((m) => m.id === 'ml')!.outcomes[0]!;
      const r = await p.sportsPlace('house', ext, { currency: 'USDT', stake: 10, accept: 'any', legs: [{ fid: f.id, mid: 'ml', side: o.id.split(':')[1], price: o.price }] });
      expect(r.placed).toBe(true);
      if (r.placed) placed.push({ id: r.bet.id, fid: f.id, side: o.id.split(':')[1]!, price: r.bet.legs[0]!.price });
    }
    expect(await bal(p, ext)).toBe(start - 60 * M);
    // run the clock past every game's end, settling as we go
    for (let i = 0; i < 24 * 8; i++) {
      tick(30 * 60_000);
      await p.sportsSettle();
    }
    const mine = await p.sportsMyBets('house', ext);
    expect(mine.every((b) => b.status !== 'open')).toBe(true);
    let expected = start - 60 * M;
    for (const b of mine) {
      const pl = placed.find((x) => x.id === b.id)!;
      const f = (p as unknown as { sportsFeedNow(): { fixture(id: string): never } }).sportsFeedNow().fixture(pl.fid);
      const r = settlePick(f, 'ml', pl.side);
      expect(b.status).toBe(r === 'won' ? 'won' : r === 'push' ? 'push' : 'lost');
      const pay = r === 'won' ? Math.round(10 * M * decOf(pl.price)) : r === 'push' ? 10 * M : 0;
      expect(Math.round(b.paid * M)).toBe(pay);
      expected += pay;
    }
    expect(await bal(p, ext)).toBe(expected);
    // and they count as wagers, like casino bets
    expect(await p.wageredUsd(`house:${ext}`)).toBeCloseTo(60, 5);
  });

  it('cash out pays the value shown, closes the bet, and refuses a stale value', async () => {
    const { p, ext } = await setup();
    const start = await bal(p, ext);
    const f = (await p.sportsBoard()).fixtures.find((x) => x.status === 'upcoming' && x.markets.some((m) => m.id === 'ml' && !m.suspended))!;
    const o = f.markets.find((m) => m.id === 'ml')!.outcomes[1]!;
    const r = await p.sportsPlace('house', ext, { currency: 'USDT', stake: 20, accept: 'any', legs: [{ fid: f.id, mid: 'ml', side: o.id.split(':')[1], price: o.price }] });
    if (!r.placed) throw new Error('not placed');
    const fair = Math.max(0.01, Math.round(20 * r.bet.dec * (1 / decOf(o.price)) * 0.95 * 100) / 100);
    const stale = await p.sportsCashout('house', ext, r.bet.id, fair + 1);
    expect(stale.cashed).toBe(false);
    const done = await p.sportsCashout('house', ext, r.bet.id, fair);
    expect(done.cashed).toBe(true);
    expect(await bal(p, ext)).toBe(start - 20 * M + Math.round(fair * M));
    await expect(p.sportsCashout('house', ext, r.bet.id, fair)).rejects.toThrow(/settled/);
  });

  it('names the picks it can’t take, so the slip can mark them', async () => {
    const { p, ext } = await setup();
    const f = (await p.sportsBoard()).fixtures.find((x) => x.status === 'upcoming' && x.markets.some((m) => m.id === 'ml'))!;
    const o = f.markets.find((m) => m.id === 'ml')!.outcomes[0]!;
    const r = await p.sportsPlace('house', ext, { currency: 'USDT', stake: 5, accept: 'any', legs: [{ fid: f.id, mid: 'ml', side: o.id.split(':')[1], price: o.price }, { fid: f.id, mid: 'nope', side: 'x', price: 100 }, { fid: 'gone-game', mid: 'ml', side: 'h', price: 100 }] });
    expect(r.placed).toBe(false);
    if (!r.placed) expect((r as { gone?: { mid: string; why: string }[] }).gone?.map((g) => g.why)).toEqual(['offer', 'gone']);
  });

  it('takes an outright (the slip names its market "future")', async () => {
    const { p, ext } = await setup();
    const fu = (await p.sportsBoard()).futures![0]!;
    const o = fu.outcomes[0]!;
    const r = await p.sportsPlace('house', ext, { currency: 'USDT', stake: 5, accept: 'any', legs: [{ fid: fu.id, mid: 'future', side: o.id.split(':')[1], price: o.price }] });
    expect(r.placed).toBe(true);
  });
});
