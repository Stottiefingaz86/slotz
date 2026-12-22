import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

const M = 1_000_000, D = 86_400_000;
const day = (t: number) => new Date(t).toISOString().slice(0, 10);

describe('why NGR and GGR moved', () => {
  it('sets both periods side by side: GGR, the maths, bonus by type and NGR', async () => {
    const now = Date.UTC(2026, 11, 22, 12);
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    const stat = (t: number, gameId: string, stake: number, win: number, expected: number) =>
      p.store.put('stats', { id: `${day(t)}|house|${gameId}|USD`, day: day(t), operatorId: 'house', gameId, currency: 'USD', rounds: 100, stake: stake * M, win: win * M, expected: expected * M, features: 0, bonusBuys: 0, players: ['house:a', 'house:b'], bigWins: 0 } as never);
    // this week: $1,000 bet, $900 won (the maths expected $960), so GGR $100 against $40 expected: the house ran lucky
    await stat(now - 1 * D, 'power-monger', 600, 520, 576);
    await stat(now - 2 * D, 'blackjack', 400, 380, 384);
    // the week before: $800 bet, $700 won
    await stat(now - 9 * D, 'power-monger', 800, 700, 768);
    const bonus = (t: number, note: string, usd: number, playerId = 'house:a') =>
      p.store.put('txs', { id: `${note}${t}`, operatorId: 'house', playerId, type: 'adjust', amount: usd * M, currency: 'USD', status: 'ok', createdAt: t, note } as never);
    await bonus(now - 1 * D, 'rain:pot', 150);
    await bonus(now - 2 * D, 'reward:rakeback', 20, 'house:b');
    await bonus(now - 9 * D, 'reward:rakeback', 30);
    const r = await p.revenueWhy(7);
    expect(r.cur).toMatchObject({ stake: 1000, win: 900, ggr: 100, expGgr: 40, bonus: 170, ngr: -70 });
    expect(r.prev).toMatchObject({ stake: 800, ggr: 100, bonus: 30, ngr: 70 });
    // rain is the cost that moved; rakeback fell
    expect(r.bonusTypes[0]).toMatchObject({ type: 'rain', cur: 150, prev: 0 });
    expect(r.bonusTypes.find((x) => x.type === 'rakeback')).toMatchObject({ cur: 20, prev: 30 });
    // games in both periods
    expect(r.games.find((g) => g.gameId === 'power-monger')).toMatchObject({ stake: 600, ggr: 80, prevStake: 800, prevGgr: 100 });
    expect(r.games.find((g) => g.gameId === 'blackjack')).toMatchObject({ ggr: 20, prevGgr: 0 });
  });
});
