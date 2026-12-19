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
    const r = await dispatch(p, 'lobby', 'register', { email: 'Ann@Example.com', password: 'longenough1' }) as { playerId: string; name: string; verified: boolean };
    expect(r.verified).toBe(false);
    expect(r.playerId).toMatch(/^u-/);
    expect(r.name).toBe('ann');
    await expect(dispatch(p, 'lobby', 'register', { email: 'ann@example.com', password: 'another-one1' })).rejects.toThrow(/already exists/);
    await expect(dispatch(p, 'lobby', 'login', { email: 'ann@example.com', password: 'wrong-pass' })).rejects.toThrow();
    const back = await dispatch(p, 'lobby', 'login', { email: ' ANN@example.com ', password: 'longenough1' }) as { playerId: string };
    expect(back.playerId).toBe(r.playerId);
  });

  it('rejects a bad email and a short password', async () => {
    const p = await setup(0);
    await expect(dispatch(p, 'lobby', 'register', { email: 'nope', password: 'longenough1' })).rejects.toThrow(/valid email/);
    await expect(dispatch(p, 'lobby', 'register', { email: 'a@b.co', password: 'short' })).rejects.toThrow(/10 characters/);
    await expect(dispatch(p, 'lobby', 'register', { email: 'a@b.co', password: 'nonumbershere' })).rejects.toThrow(/letter and a number/);
    await expect(dispatch(p, 'lobby', 'register', { email: 'a@b.c', password: 'longenough1' })).rejects.toThrow(/valid email/);
  });

  it('opens a new real-site player at the operator opening balance (0), not the demo float', async () => {
    const p = await setup(0);
    const r = await dispatch(p, 'lobby', 'register', { email: 'zero@example.com', password: 'longenough1' }) as { playerId: string };
    expect(await p.playerBalance(`${HOUSE}:${r.playerId}`)).toBe(0);
  });

  it('sets up the owner once, makes test accounts with a logged opening balance, and never shows password hashes', async () => {
    const p = await setup(0);
    expect(await dispatch(p, 'admin', 'needsSetup')).toEqual({ setup: true });
    const { token } = await dispatch(p, 'admin', 'setupOwner', { name: 'Chris', email: 'owner@raw.test', password: 'k3-river-lamp-7' }) as { token: string };
    expect(await dispatch(p, 'admin', 'needsSetup')).toEqual({ setup: false });
    await expect(dispatch(p, 'admin', 'setupOwner', { name: 'X', email: 'x@raw.test', password: 'zz-another-pass9' })).rejects.toThrow(/already set up/);
    const t = await dispatch(p, 'admin', 'createTestPlayer', { email: 'tester@raw.test', password: 'tq-pine-4410x', name: 'tester-1', currency: 'USDT', balance: 250 * MICRO }, token) as { id: string };
    expect(await p.playerBalance(t.id)).toBe(250 * MICRO);
    const list = await dispatch(p, 'admin', 'players', {}, token) as { rows: Record<string, unknown>[] };
    expect(list.rows[0]!.test).toBe(true);
    expect(list.rows[0]!.passwordHash).toBeUndefined();
    expect(list.rows[0]!.salt).toBeUndefined();
    const one = await dispatch(p, 'admin', 'player', { id: t.id }, token) as { player: Record<string, unknown> };
    expect(one.player.passwordHash).toBeUndefined();
    // the test account signs in on the site
    const r = await dispatch(p, 'lobby', 'login', { email: 'tester@raw.test', password: 'tq-pine-4410x' }) as { playerId: string };
    expect(`${HOUSE}:${r.playerId}`).toBe(t.id);
  });

  it('confirms sign-up with the emailed code and a unique username; the code shows on screen only in test mode', async () => {
    const p = await setup(0);
    const quiet = await dispatch(p, 'lobby', 'register', { email: 'q@raw.test', password: 'longenough1' }) as { testCode?: string; verified: boolean };
    expect(quiet.verified).toBe(false);
    expect(quiet.testCode).toBeUndefined(); // a real site emails it; never in the response
    await p.updateSettings({ showOtp: true }, 'test');
    const r = await dispatch(p, 'lobby', 'register', { email: 'bo@raw.test', password: 'longenough1' }) as { playerId: string; testCode: string };
    expect(r.testCode).toMatch(/^\d{6}$/);
    await expect(dispatch(p, 'lobby', 'finishSignup', { playerId: r.playerId, username: 'bobby', code: '000000' === r.testCode ? '111111' : '000000' })).rejects.toThrow(/isn’t right/);
    await expect(dispatch(p, 'lobby', 'finishSignup', { playerId: r.playerId, username: 'no spaces', code: r.testCode })).rejects.toThrow(/username/);
    const ok = await dispatch(p, 'lobby', 'finishSignup', { playerId: r.playerId, username: 'Bo_99', code: r.testCode }) as { name: string };
    expect(ok.name).toBe('Bo_99');
    // the next sign-up can't take the same username
    const r2 = await dispatch(p, 'lobby', 'register', { email: 'cy@raw.test', password: 'longenough1' }) as { playerId: string; testCode: string };
    await expect(dispatch(p, 'lobby', 'finishSignup', { playerId: r2.playerId, username: 'bo_99', code: r2.testCode })).rejects.toThrow(/taken/);
    // an unconfirmed account logging in gets a fresh code to finish with
    const back = await dispatch(p, 'lobby', 'login', { email: 'cy@raw.test', password: 'longenough1' }) as { verified: boolean; testCode: string };
    expect(back.verified).toBe(false);
    expect(back.testCode).not.toBe(r2.testCode);
  });

  it('takes test deposits only where the site allows them, and marks the first one (FTD)', async () => {
    const p = await setup(0);
    const r = await dispatch(p, 'lobby', 'register', { email: 'dee@raw.test', password: 'longenough1' }) as { playerId: string };
    await expect(dispatch(p, 'lobby', 'testDeposit', { playerId: r.playerId, amountUsd: 50 })).rejects.toThrow(/cashier/);
    await p.updateSettings({ testDeposits: true }, 'test');
    const d1 = await dispatch(p, 'lobby', 'testDeposit', { playerId: r.playerId, amountUsd: 50 }) as { balance: number; first: boolean };
    expect(d1).toMatchObject({ balance: 50 * MICRO, first: true });
    const d2 = await dispatch(p, 'lobby', 'testDeposit', { playerId: r.playerId, amountUsd: 20 }) as { first: boolean };
    expect(d2.first).toBe(false);
    const txs = await dispatch(p, 'lobby', 'myTransactions', { playerId: r.playerId }) as { type: string }[];
    expect(txs.filter((t) => t.type === 'deposit')).toHaveLength(2);
    expect((await p.player(`${HOUSE}:${r.playerId}`)).firstDepositAt).toBeGreaterThan(0);
  });

  it('keeps the timed bonuses locked on a new account until its first deposit, then on their normal clock', async () => {
    const p = await setup(0);
    await p.updateSettings({ testDeposits: true }, 'test');
    const r = await dispatch(p, 'lobby', 'register', { email: 'new@raw.test', password: 'longenough1' }) as { playerId: string };
    const before = await dispatch(p, 'lobby', 'rewards', { playerId: r.playerId }) as { id: string; amount: number; locked?: string }[];
    expect(before.find((x) => x.id === 'weekly-bonus')).toMatchObject({ amount: 0, locked: 'deposit' });
    expect(before.some((x) => x.id === 'daily-bonus' || x.id === 'daily-reload')).toBe(false);
    await expect(dispatch(p, 'lobby', 'claim', { playerId: r.playerId, rewardId: 'monthly-bonus' })).rejects.toThrow(/not ready/);
    await dispatch(p, 'lobby', 'testDeposit', { playerId: r.playerId, amountUsd: 20 });
    const after = await dispatch(p, 'lobby', 'rewards', { playerId: r.playerId }) as { id: string; readyAt: number; locked?: string }[];
    const weekly = after.find((x) => x.id === 'weekly-bonus')!;
    expect(weekly.locked).toBeUndefined();
    expect(weekly.readyAt).toBeGreaterThan(Date.now() + 6 * 24 * 3600_000); // a week after the deposit
  });

  it('counts each player once, on the game they played last', async () => {
    const p = await setup(0);
    await p.updateSettings({ demoTournaments: false }, 'test');
    for (const id of ['a', 'b', 'c']) await p.upsertGame({ id, name: id, studio: 'Raw Studio', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 100, rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: '' } as never);
    const t = Date.now();
    const round = (id: string, gameId: string, playerId: string, at: number) => p.store.put('rounds', { id, gameId, playerId, createdAt: at, operatorId: HOUSE, status: 'closed' } as never);
    await round('r1', 'a', `${HOUSE}:me`, t - 60_000);
    await round('r2', 'b', `${HOUSE}:me`, t - 30_000);
    await round('r3', 'c', `${HOUSE}:me`, t - 5_000);
    const r = await p.playing();
    expect(r.games).toMatchObject({ a: 0, b: 0, c: 1 });
    expect(r.total).toBe(1);
  });
});
