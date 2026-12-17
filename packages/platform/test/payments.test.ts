import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT: GameEntry = { id: 'thunder-wheel', name: 'Power Monger', studio: 'Slotzi', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000, rtpVariants: { '96': 0.96 }, url: 'games/thunder-wheel/', releasedAt: '2026-12-01', status: 'live', description: 'test' };

async function setup() {
  const clock = { t: Date.UTC(2026, 11, 17, 12) };
  const b = new DemoBookSource();
  b.add('thunder-wheel', '96', { base: { cost: 1, rtp: 0, books: [{ id: 1, payout: 0, tags: [], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b, now: () => clock.t });
  await p.upsertGame(SLOT);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updateSettings({ testDeposits: true, showOtp: true }, 'test');
  const r = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
  return { p, clock, ext: r.playerId, id: `${HOUSE}:${r.playerId}` };
}

describe('deposits on their way', () => {
  it('crypto: pending until the network confirms it enough times, then credited once', async () => {
    const { p, clock, ext, id } = await setup();
    const d = await p.startDeposit(HOUSE, ext, 'USDT', { amountUsd: 50, coin: 'USDT', network: 'TRX' });
    expect(d).toMatchObject({ status: 'pending', needed: 20, confirmations: 0, method: 'crypto' });
    expect(await p.playerBalance(id)).toBe(0);
    clock.t += 10_000; // half the confirmations
    const mid = (await p.myPayments(HOUSE, ext)).payments[0]!;
    expect(mid.status).toBe('pending');
    expect(mid.confirmations).toBe(10);
    expect(await p.playerBalance(id)).toBe(0);
    clock.t += 15_000;
    const done = (await p.myPayments(HOUSE, ext)).payments[0]!;
    expect(done).toMatchObject({ status: 'completed', confirmations: 20, first: true });
    expect(done.welcome?.count).toBe(50); // first deposit of $20+: the welcome spins
    expect(await p.playerBalance(id)).toBe(50 * MICRO);
    // settling again credits nothing more
    await p.settlePayments();
    await p.confirmPayment(d.id, 99);
    expect(await p.playerBalance(id)).toBe(50 * MICRO);
    const ev = (await p.events({ playerId: id })).map((e) => e.type);
    expect(ev).toContain('deposit.pending');
    expect(ev).toContain('deposit.made');
  });

  it('card: waits for the bank, then lands', async () => {
    const { p, clock, ext, id } = await setup();
    await p.startDeposit(HOUSE, ext, 'USDT', { amountUsd: 30, method: 'card' });
    clock.t += 3_000;
    expect((await p.myPayments(HOUSE, ext)).payments[0]!.status).toBe('pending');
    clock.t += 4_000;
    expect((await p.myPayments(HOUSE, ext)).payments[0]!.status).toBe('completed');
    expect(await p.playerBalance(id)).toBe(30 * MICRO);
  });

  it('the server sweep credits deposits even when nobody is looking', async () => {
    const { p, clock, ext, id } = await setup();
    await p.startDeposit(HOUSE, ext, 'USDT', { amountUsd: 25, coin: 'BTC', network: 'BTC' });
    clock.t += 9_000;
    expect((await p.runJob('payments')).result).toMatchObject({ completed: 1 });
    expect(await p.playerBalance(id)).toBe(25 * MICRO);
  });

  it('refuses a deposit without a network, and from the page only for a signed-in account', async () => {
    const { p, ext } = await setup();
    await expect(p.startDeposit(HOUSE, ext, 'USDT', { amountUsd: 20, coin: 'USDT', network: 'NOPE' })).rejects.toThrow(/network/);
    const q = new Platform({ store: p.store, books: p.books, playerAuth: true, sessionSecret: 'x'.repeat(24) });
    await expect(dispatch(q, 'lobby', 'deposit', { playerId: ext, amountUsd: 20 })).rejects.toThrow(/sign in/i);
  });
});
