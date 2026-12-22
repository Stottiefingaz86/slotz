import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

const M = 1_000_000;
const STAFF = 'risk@raw.test';

/** a house operator and a real (not test) player with $5,000, so the house's own limits apply */
async function setup() {
  const now = Date.UTC(2026, 11, 21, 15);
  const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
  await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
  const r = await p.registerPlayer('house', { email: 'sharp@raw.test', password: 'Testpass!2345xy', name: 'sharp', currency: 'USDT', test: true }, 'owner@raw.test');
  const pid = `house:${r.playerId}`;
  await p.adjustBalance(pid, 'USDT', 5_000 * M, 'opening balance', 'owner@raw.test');
  const board = await p.sportsBoard();
  const ups = board.fixtures.filter((f) => f.status === 'upcoming' && f.markets.some((m) => m.id === 'ml'));
  const leg = (i = 0) => {
    const f = ups[i]!;
    const o = f.markets.find((m) => m.id === 'ml')!.outcomes[0]!;
    return { fid: f.id, mid: 'ml', side: o.id.split(':')[1]!, price: o.price };
  };
  const live = board.fixtures.find((f) => f.status === 'live' && f.markets.some((m) => m.id === 'ml' && !m.suspended));
  const liveLeg = live ? (() => { const o = live.markets.find((m) => m.id === 'ml')!.outcomes[0]!; return { fid: live.id, mid: 'ml', side: o.id.split(':')[1]!, price: o.price }; })() : null;
  const bet = (stake: number, legs = [leg()]) => p.sportsPlace('house', r.playerId, { currency: 'USDT', stake, accept: 'any', legs });
  return { p, ext: r.playerId, pid, leg, liveLeg, bet };
}

describe('sportsbook limits per player', () => {
  it('the house stake range applies to everyone, and can be set for Sports alone', async () => {
    const { p, bet } = await setup();
    const r = await p.sportsRules();
    expect(r.stakesSet).toBe(false);
    await expect(bet(r.maxStakeUsd + 1)).rejects.toThrow(/most you can stake/);
    await p.setSportsRules({ minStakeUsd: 1, maxStakeUsd: 50 }, 'owner@raw.test');
    await expect(bet(0.5)).rejects.toThrow(/smallest stake is 1 USDT/);
    await expect(bet(51)).rejects.toThrow(/most you can stake on this bet is 50 USDT/);
    expect((await bet(50)).placed).toBe(true);
    await expect(p.setSportsRules({ minStakeUsd: 60 }, 'owner@raw.test')).rejects.toThrow(/below the largest/);
  });

  it('a stake factor and a player max narrow what one player can stake; the slip is told their max', async () => {
    const { p, ext, pid, bet } = await setup();
    await p.setSportsRules({ maxStakeUsd: 1_000 }, 'owner@raw.test');
    await p.setSportsLimits(pid, { status: 'limited', factor: 0.1, reason: 'Sharp: beats the closing line' }, STAFF);
    expect((await p.sportsMyLimits('house', ext)).maxStake).toBe(100);
    await expect(bet(101)).rejects.toThrow(/most you can stake on this bet is 100 USDT/);
    expect((await bet(100)).placed).toBe(true);
    // a player max below the factor wins
    await p.setSportsLimits(pid, { status: 'limited', factor: 0.1, maxStakeUsd: 25, reason: 'Sharp' }, STAFF);
    expect((await p.sportsMyLimits('house', ext)).maxStake).toBe(25);
    await expect(bet(26)).rejects.toThrow(/25 USDT/);
    // and a smallest stake for them
    await p.setSportsLimits(pid, { status: 'limited', minStakeUsd: 10, reason: 'Bonus abuse: many tiny bets' }, STAFF);
    await expect(bet(5)).rejects.toThrow(/smallest stake is 10 USDT/);
    expect((await bet(10)).placed).toBe(true);
  });

  it('a player cap on payout is lower than the house cap', async () => {
    const { p, pid, bet, leg } = await setup();
    await p.setSportsLimits(pid, { status: 'limited', maxPayoutUsd: 50, reason: 'Cap winnings' }, STAFF);
    await expect(bet(100, [leg(0)])).rejects.toThrow(/most one bet can pay is \$50/);
  });

  it('no parlays and no live betting, each on its own', async () => {
    const { p, pid, bet, leg, liveLeg } = await setup();
    await p.setSportsLimits(pid, { status: 'limited', noParlays: true, reason: 'Correlated parlays' }, STAFF);
    await expect(bet(5, [leg(0), leg(1)])).rejects.toThrow(/Parlays aren’t available/);
    expect((await bet(5, [leg(0)])).placed).toBe(true);
    expect(liveLeg).toBeTruthy();
    if (liveLeg) {
      await p.setSportsLimits(pid, { status: 'limited', noLive: true, reason: 'Courtsiding' }, STAFF);
      await expect(bet(5, [liveLeg])).rejects.toThrow(/Live betting isn’t available/);
      expect((await bet(5, [leg(0)])).placed).toBe(true);
    }
  });

  it('blocked stops all sports betting; clearing it restores normal limits; the list and audit follow', async () => {
    const { p, ext, pid, bet } = await setup();
    await expect(p.setSportsLimits(pid, { status: 'blocked' }, STAFF)).rejects.toThrow(/Say why/);
    await p.setSportsLimits(pid, { status: 'blocked', reason: 'Arbing across books' }, STAFF);
    await expect(bet(5)).rejects.toThrow(/isn’t available on your account/);
    expect((await p.sportsMyLimits('house', ext)).blocked).toBe(true);
    const list = await p.sportsLimitedPlayers();
    expect(list.map((x) => x.id)).toEqual([pid]);
    expect(list[0]!.limits).toMatchObject({ status: 'blocked', reason: 'Arbing across books', by: STAFF });
    await p.setSportsLimits(pid, null, STAFF);
    expect((await bet(5)).placed).toBe(true);
    expect(await p.sportsLimitedPlayers()).toEqual([]);
  });
});
