import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { PgStore } from '../../../apps/server/src/postgres.js';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MICRO } from '../src/types.js';

describe('weekly raffle on Postgres', () => {
  it('loads signed out and signed in, hands out tickets and draws', async () => {
    const clock = { t: Date.parse('2026-12-16T10:00:00Z') };
    const store = new PgStore(new PGlite() as never);
    await store.init();
    const b = new DemoBookSource();
    b.add('g1', '96', { base: { cost: 1, rtp: 0, books: [{ id: 1, payout: 0, tags: [], events: [] }], weights: [1] } });
    const p = new Platform({ store, books: b, now: () => clock.t });
    await p.upsertGame({ id: 'g1', name: 'Test Slot', studio: 'S', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 1000, rtpVariants: { '96': 0.96 }, url: 'games/g1/', releasedAt: '2026-12-01', status: 'live', description: 't' } as never);
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
    const pr = await p.promos();
    await p.updatePromos({ welcome: { ...pr.welcome, enabled: false }, raffle: { ...pr.raffle, perTicketUsd: 1, winners: 2, prizeUsd: 100 } }, 'boss');
    const out = (await p.raffleInfo(HOUSE)) as { enabled: boolean; draw: { no: number } };
    expect(out.enabled).toBe(true);
    const s = await p.createSession({ operatorId: HOUSE, playerId: 'a', gameId: 'g1', currency: 'USDT' });
    for (let i = 0; i < 3; i++) await p.play(s.sessionId, { mode: 'base', bet: MICRO });
    const me = (await p.raffleInfo(HOUSE, 'a')) as { me: { tickets: number[] } };
    expect(me.me.tickets.length).toBe(3);
    await p.raffleInfo(HOUSE, 'a');
    await p.raffleList(10);
    await p.raffleNow(HOUSE);
    clock.t = Date.parse('2026-12-20T19:01:00Z');
    await p.drawRaffles(true);
    clock.t = Date.parse('2026-12-20T20:00:01Z');
    await p.drawRaffles(true);
    const after = (await p.raffleInfo(HOUSE, 'a')) as { last: { status: string; results: unknown[] }[]; draw: { no: number } };
    expect(after.last[0]!.status).toBe('drawn');
    expect(after.draw.no).toBe(2);
  }, 60_000);
});
