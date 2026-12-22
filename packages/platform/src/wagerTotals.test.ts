import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

const M = 1_000_000;
describe('lifetime wager kept as a running total', () => {
  it('always equals a full recount, as time moves on and rounds keep coming', async () => {
    let now = Date.UTC(2026, 11, 1, 12);
    const store = new MemoryStore();
    const p = new Platform({ store, now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
    const pid = 'house:w1';
    let n = 0;
    const statuses = ['closed', 'closed', 'closed', 'failed', 'rolledBack', 'closed'] as const;
    const add = async (k: number) => {
      for (let i = 0; i < k; i++) {
        n++;
        await store.put('rounds', { id: `r${n}`, operatorId: 'house', playerId: pid, sessionId: 's', gameId: n % 3 ? 'thunder-wheel' : 'dice', mode: 'base', playMode: n % 7 ? 'real' : 'fun', currency: 'USDT', bet: M, stake: (1 + (n % 5)) * M, win: 0, payoutX: 0, bookId: 0, rtpVariant: '96', serverSeedHash: '', clientSeed: '', nonce: n, ticket: 0, status: statuses[n % statuses.length], createdAt: now - 1000 + i, ...(n % 11 === 0 ? { freeRound: 'fr' } : {}), ...(n % 13 === 0 ? { tournamentId: 't' } : {}) } as never);
      }
    };
    const full = async () => {
      const rs = (await store.list('rounds', { where: { playerId: pid, playMode: 'real' } as never, desc: false })) as { status: string; stake: number; freeRound?: string; tournamentId?: string }[];
      return rs.reduce((a, r) => a + (r.status === 'closed' && !r.freeRound && !r.tournamentId ? r.stake / M : 0), 0);
    };
    for (let step = 0; step < 40; step++) {
      await add(1 + (step % 4));
      now += (step % 3) * 7 * 60_000;
      expect(await p.wageredUsd(pid)).toBeCloseTo(await full(), 6);
    }
    // a late status change on a recent round is still seen (it hasn't been remembered yet)
    await store.put('rounds', { ...(await store.get('rounds', `r${n}`))!, status: 'closed' } as never);
    expect(await p.wageredUsd(pid)).toBeCloseTo(await full(), 6);
    expect(await p.vipWagerUsd(pid)).toBeGreaterThan(0);
  });
});
