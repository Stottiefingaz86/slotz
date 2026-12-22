import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

const M = 1_000_000;
describe('sharing a sports bet in chat', () => {
  it('keeps the card in the room for everyone, built from the real bet; others can’t share it', async () => {
    let now = Date.UTC(2026, 11, 21, 15);
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
    const a = await p.registerPlayer('house', { email: 'a@raw.test', password: 'Testpass!2345xy', name: 'alice', currency: 'USDT', test: true }, 'o');
    const b = await p.registerPlayer('house', { email: 'b@raw.test', password: 'Testpass!2345xy', name: 'bob', currency: 'USDT', test: true }, 'o');
    await p.adjustBalance(`house:${a.playerId}`, 'USDT', 100 * M, 'open', 'o');
    const f = (await p.sportsBoard()).fixtures.find((x) => x.status === 'upcoming' && x.markets.some((m) => m.id === 'ml'))!;
    const o = f.markets.find((m) => m.id === 'ml')!.outcomes[0]!;
    const r = await p.sportsPlace('house', a.playerId, { currency: 'USDT', stake: 10, accept: 'any', legs: [{ fid: f.id, mid: 'ml', side: o.id.split(':')[1], price: o.price }] });
    expect(r.placed).toBe(true);
    const betId = r.placed ? r.bet.id : '';
    await expect(p.chatShareBet('house', b.playerId, betId)).rejects.toThrow(/isn’t yours/);
    await p.chatShareBet('house', a.playerId, betId);
    await expect(p.chatShareBet('house', a.playerId, betId)).rejects.toThrow(/few seconds/);
    now += 11_000;
    const feed = await p.chatFeed('house', 'en');
    const line = feed.lines.find((l) => (l as { bet?: unknown }).bet) as { name: string; bet: { id: string; stake: number; tail: string; legs: string[] } };
    expect(line.name).toBeTruthy();
    expect(line.bet).toMatchObject({ id: betId, stake: 10 });
    expect(line.bet.tail).toBe(`${f.id}|ml:${o.id.split(':')[1]}`);
    expect(line.bet.legs.length).toBe(1);
  });
  it('a shared win and level stay in the room (built from the real round and level)', async () => {
    let now = Date.UTC(2026, 11, 21, 15);
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
    const a = await p.registerPlayer('house', { email: 'w@raw.test', password: 'Testpass!2345xy', name: 'winner', currency: 'USDT', test: true }, 'o');
    const b = await p.registerPlayer('house', { email: 'x@raw.test', password: 'Testpass!2345xy', name: 'other', currency: 'USDT', test: true }, 'o');
    const round = { id: 'r_win1', playerId: `house:${a.playerId}`, operatorId: 'house', gameId: 'coinflip', currency: 'USDT', bet: 1 * M, cost: 1 * M, win: 25 * M, payoutX: 25, at: now, playMode: 'real' };
    await p.store.put('rounds', round as never);
    await expect(p.chatShareWin('house', b.playerId, 'r_win1')).rejects.toThrow(/isn’t yours/);
    await p.chatShareWin('house', a.playerId, 'r_win1');
    now += 11_000;
    await p.chatShareLevel('house', a.playerId);
    now += 11_000;
    const feed = await p.chatFeed('house', 'en');
    const w = feed.lines.find((l) => (l as { win?: unknown }).win) as unknown as { win: { x: number; win: number; bet: number } };
    expect(w.win).toMatchObject({ x: 25, win: 25, bet: 1 });
    expect(feed.lines.some((l) => (l as { level?: unknown }).level)).toBe(true);
  });
});
