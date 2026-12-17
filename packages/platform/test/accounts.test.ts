import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

async function setup(openingBalance?: number) {
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource() });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 5000 * MICRO, openingBalance, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  return p;
}

describe('casino accounts (Real Site)', () => {
  it('registers, refuses a second account on the same email, and signs in only with the right password', async () => {
    const p = await setup(0);
    const r = await dispatch(p, 'lobby', 'register', { email: 'Ann@Example.com', password: 'longenough' }) as { playerId: string; name: string };
    expect(r.playerId).toMatch(/^u-/);
    expect(r.name).toBe('ann');
    await expect(dispatch(p, 'lobby', 'register', { email: 'ann@example.com', password: 'another-one' })).rejects.toThrow(/already exists/);
    await expect(dispatch(p, 'lobby', 'login', { email: 'ann@example.com', password: 'wrong-pass' })).rejects.toThrow();
    const back = await dispatch(p, 'lobby', 'login', { email: ' ANN@example.com ', password: 'longenough' }) as { playerId: string };
    expect(back.playerId).toBe(r.playerId);
  });

  it('rejects a bad email and a short password', async () => {
    const p = await setup(0);
    await expect(dispatch(p, 'lobby', 'register', { email: 'nope', password: 'longenough' })).rejects.toThrow(/valid email/);
    await expect(dispatch(p, 'lobby', 'register', { email: 'a@b.co', password: 'short' })).rejects.toThrow(/8 characters/);
  });

  it('opens a new real-site player at the operator opening balance (0), not the demo float', async () => {
    const p = await setup(0);
    const r = await dispatch(p, 'lobby', 'register', { email: 'zero@example.com', password: 'longenough' }) as { playerId: string };
    expect(await p.playerBalance(`${HOUSE}:${r.playerId}`)).toBe(0);
  });

  it('sets up the owner once, makes test accounts with a logged opening balance, and never shows password hashes', async () => {
    const p = await setup(0);
    expect(await dispatch(p, 'admin', 'needsSetup')).toEqual({ setup: true });
    const { token } = await dispatch(p, 'admin', 'setupOwner', { name: 'Chris', email: 'owner@raw.test', password: 'owner-pass-1' }) as { token: string };
    expect(await dispatch(p, 'admin', 'needsSetup')).toEqual({ setup: false });
    await expect(dispatch(p, 'admin', 'setupOwner', { name: 'X', email: 'x@raw.test', password: 'another-pass' })).rejects.toThrow(/already set up/);
    const t = await dispatch(p, 'admin', 'createTestPlayer', { email: 'tester@raw.test', password: 'tester-pass', name: 'tester-1', currency: 'USDT', balance: 250 * MICRO }, token) as { id: string };
    expect(await p.playerBalance(t.id)).toBe(250 * MICRO);
    const list = await dispatch(p, 'admin', 'players', {}, token) as { rows: Record<string, unknown>[] };
    expect(list.rows[0]!.test).toBe(true);
    expect(list.rows[0]!.passwordHash).toBeUndefined();
    expect(list.rows[0]!.salt).toBeUndefined();
    const one = await dispatch(p, 'admin', 'player', { id: t.id }, token) as { player: Record<string, unknown> };
    expect(one.player.passwordHash).toBeUndefined();
    // the test account signs in on the site
    const r = await dispatch(p, 'lobby', 'login', { email: 'tester@raw.test', password: 'tester-pass' }) as { playerId: string };
    expect(`${HOUSE}:${r.playerId}`).toBe(t.id);
  });
});
