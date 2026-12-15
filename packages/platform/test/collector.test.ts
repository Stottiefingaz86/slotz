import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const GAME: GameEntry = {
  id: 'll', name: 'Lantern Lode', studio: 'Slotzi', mechanic: 'clusterLanterns', tags: [], grid: '8×8', volatility: 'high', maxWinX: 20000,
  rtpVariants: { '96': 0.96 }, modes: ['base', 'motherLode'], collector: { capacity: 3, mode: 'motherLode' },
  url: 'games/ll/', releasedAt: '2026-12-15', status: 'live', description: 'test',
};

async function setup() {
  const b = new DemoBookSource();
  b.add('ll', '96', {
    // every base round lands one nugget and pays nothing
    base: { cost: 1, rtp: 0, books: [{ id: 1, payout: 0, tags: ['nuggets:1'], events: [] }], weights: [1] },
    motherLode: { cost: 0, rtp: 50, books: [{ id: 7, payout: 50, tags: ['motherLode', 'freeSpins'], events: [] }], weights: [1] },
  });
  const store = new MemoryStore();
  const p = new Platform({ store, books: b });
  await p.upsertGame(GAME);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  return p;
}

describe('collector (mine cart)', () => {
  it('fills across rounds and sessions, then plays the bonus free and pays it', async () => {
    const p = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'kim', gameId: 'll', currency: 'USDT' });
    expect((await p.authenticate(sessionId)).cart).toEqual({ count: 0, capacity: 3 });
    const r1 = await p.play(sessionId, { mode: 'base', bet: 2 * MICRO });
    expect(r1.cart).toMatchObject({ count: 1, added: 1, full: false });
    // a new session keeps the cart
    const s2 = (await p.createSession({ operatorId: HOUSE, playerId: 'kim', gameId: 'll', currency: 'USDT' })).sessionId;
    expect((await p.authenticate(s2)).cart).toEqual({ count: 1, capacity: 3 });
    await p.play(s2, { mode: 'base', bet: 2 * MICRO });
    const r3 = await p.play(s2, { mode: 'base', bet: 2 * MICRO });
    expect(r3.cart).toMatchObject({ count: 0, full: true });
    expect(r3.bonus).toBeDefined();
    expect(r3.bonus!.round.stake).toBe(0);
    expect(r3.bonus!.round.win).toBe(100 * MICRO);
    // three stakes of 2, one free bonus paying 50× the bet
    expect(r3.balance).toBe(1000 * MICRO - 6 * MICRO + 100 * MICRO);
  });
  it('never lets a client buy the collector bonus', async () => {
    const p = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'kim', gameId: 'll', currency: 'USDT' });
    await expect(p.play(sessionId, { mode: 'motherLode', bet: MICRO })).rejects.toThrow();
  });
});
