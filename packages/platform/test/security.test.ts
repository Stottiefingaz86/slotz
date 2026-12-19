import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { hashPassword, LEGACY_ITER, PW_ITER } from '../src/crypto.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { codeAt } from '../src/totp.js';
import { MICRO, type Player } from '../src/types.js';

/** the server's platform: account calls need the player's session key */
async function server() {
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), playerAuth: true, sessionSecret: 'test-secret-0123456789' });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 5000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updateSettings({ testDeposits: true, showOtp: true }, 'test');
  return p;
}
type Reg = { playerId: string; playerToken: string };
const reg = (p: Platform, email: string) => dispatch(p, 'lobby', 'register', { email, password: 'longenough1' }) as Promise<Reg>;
const nowCode = async (secret: string) => codeAt(secret, Math.floor(Date.now() / 30_000));

describe('player sessions on the server', () => {
  it('pins every call to the signed-in account, whatever playerId the page sends', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    const bob = await reg(p, 'bob@raw.test');
    await dispatch(p, 'lobby', 'testDeposit', { playerId: bob.playerId, amountUsd: 50 }, bob.playerToken);
    // Ann tries to deposit for Bob, then read Bob's transactions: both land on her own account
    await dispatch(p, 'lobby', 'testDeposit', { playerId: bob.playerId, amountUsd: 20 }, ann.playerToken);
    const annTx = (await dispatch(p, 'lobby', 'myTransactions', { playerId: bob.playerId }, ann.playerToken)) as { amount: number }[];
    expect(annTx.map((t) => t.amount)).toEqual([20 * MICRO]);
    expect(await p.playerBalance(`${HOUSE}:${bob.playerId}`, 'USDT')).toBe(50 * MICRO);
  });

  it('refuses an account without its key, and real money for guests', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    await expect(dispatch(p, 'lobby', 'rewards', { playerId: ann.playerId })).rejects.toThrow(/sign in again/);
    await expect(dispatch(p, 'lobby', 'rewards', { playerId: ann.playerId }, 'pt.forged.' + '0'.repeat(64))).rejects.toThrow(/sign in again/);
    await expect(dispatch(p, 'lobby', 'testDeposit', { playerId: 'guest-abc', amountUsd: 50 })).rejects.toThrow(/Sign in/);
    await expect(dispatch(p, 'lobby', 'launch', { playerId: 'guest-abc', gameId: 'thunder-wheel', mode: 'real' })).rejects.toThrow(/Sign in/);
    // public reads still work for anyone
    await dispatch(p, 'lobby', 'content', {});
    await dispatch(p, 'lobby', 'playing', {});
  });

  it('signing out everywhere kills every key', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    await dispatch(p, 'lobby', 'logout', { playerId: ann.playerId }, ann.playerToken);
    await expect(dispatch(p, 'lobby', 'testDeposit', { amountUsd: 5 }, ann.playerToken)).rejects.toThrow(/Sign in/);
    const back = (await dispatch(p, 'lobby', 'login', { email: 'ann@raw.test', password: 'longenough1' })) as Reg;
    expect(back.playerToken).toMatch(/^pt\./);
  });
});

describe('sign-in protection', () => {
  it('locks an account after 8 wrong passwords', async () => {
    const p = await server();
    await reg(p, 'ann@raw.test');
    for (let i = 0; i < 8; i++) await expect(p.loginPlayer(HOUSE, 'ann@raw.test', 'wrong-pass1')).rejects.toThrow(/wrong email or password/);
    await expect(p.loginPlayer(HOUSE, 'ann@raw.test', 'longenough1')).rejects.toThrow(/Too many tries/);
  });

  it('two-factor: the server checks the code at sign-in', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    const b = (await dispatch(p, 'lobby', 'tfa', { action: 'begin' }, ann.playerToken)) as { secret: string; otpauth: string };
    expect(b.otpauth).toMatch(/^otpauth:\/\/totp\//);
    await expect(dispatch(p, 'lobby', 'tfa', { action: 'confirm', code: '000000' }, ann.playerToken)).rejects.toThrow(/didn’t match/);
    await dispatch(p, 'lobby', 'tfa', { action: 'confirm', code: await nowCode(b.secret) }, ann.playerToken);
    await expect(dispatch(p, 'lobby', 'login', { email: 'ann@raw.test', password: 'longenough1' })).rejects.toMatchObject({ code: 'TFA_REQUIRED' });
    const ok = (await dispatch(p, 'lobby', 'login', { email: 'ann@raw.test', password: 'longenough1', code: await nowCode(b.secret) })) as Reg;
    expect(ok.playerToken).toBeTruthy();
    // the secret never leaves the server
    const rows = (await dispatch(p, 'admin', 'players', {}, (await staff(p)).token)) as { rows: Record<string, unknown>[] };
    expect(JSON.stringify(rows)).not.toContain(b.secret);
  });

  it('staff two-factor, and the session secret never reaches the back office', async () => {
    const p = await server();
    const s = await staff(p);
    const b = (await dispatch(p, 'admin', 'tfa', { action: 'begin' }, s.token)) as { secret: string };
    await dispatch(p, 'admin', 'tfa', { action: 'confirm', code: await nowCode(b.secret) }, s.token);
    await expect(dispatch(p, 'admin', 'login', { email: 'owner@raw.test', password: 'k3-river-lamp-7' })).rejects.toMatchObject({ code: 'TFA_REQUIRED' });
    const again = (await dispatch(p, 'admin', 'login', { email: 'owner@raw.test', password: 'k3-river-lamp-7', code: await nowCode(b.secret) })) as { token: string; user: { tfa: boolean } };
    expect(again.user.tfa).toBe(true);
    await reg(p, 'ann@raw.test'); // makes the platform keep a session secret in settings
    const p2 = new Platform({ store: (p as unknown as { store: MemoryStore }).store, books: new DemoBookSource(), playerAuth: true });
    await p2.playerToken({ id: 'house:x', operatorId: HOUSE, externalId: 'x', currency: 'USDT', createdAt: 0, lastSeenAt: 0 } as Player);
    const set = (await dispatch(p2, 'admin', 'settings', {}, again.token)) as Record<string, unknown>;
    expect(set).not.toHaveProperty('sessionSecret');
  });

  it('old password hashes still sign in, and are upgraded', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    const pl = (await p.store.get('players', `${HOUSE}:${ann.playerId}`))!;
    const old = await hashPassword('longenough1', 'saltsalt', LEGACY_ITER);
    await p.store.put('players', { ...pl, passwordHash: old.hash, salt: old.salt, pwIter: undefined });
    await p.loginPlayer(HOUSE, 'ann@raw.test', 'longenough1');
    expect((await p.store.get('players', `${HOUSE}:${ann.playerId}`))!.pwIter).toBe(PW_ITER);
  });
});

async function staff(p: Platform) {
  if (!(await p.store.list('admins', { where: { email: 'owner@raw.test' } as never })).length) await p.createAdmin({ email: 'owner@raw.test', name: 'Owner', role: 'owner', password: 'k3-river-lamp-7' }, 'test');
  return (await dispatch(p, 'admin', 'login', { email: 'owner@raw.test', password: 'k3-river-lamp-7' })) as { token: string };
}

describe('Player 360', () => {
  it('adds up money, play and bonuses, and keeps notes, tags and history', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    const id = `${HOUSE}:${ann.playerId}`;
    await dispatch(p, 'lobby', 'testDeposit', { amountUsd: 50 }, ann.playerToken);
    await p.adjustBalance(id, 'USDT', 5 * MICRO, 'reward:daily-bonus', 'rewards');
    await p.adjustBalance(id, 'USDT', 10 * MICRO, 'Goodwill, ticket #12', 'support@raw.test');
    await p.addPlayerNote(id, 'Asked about withdrawals', 'support@raw.test');
    await p.setPlayerTags(id, ['High Roller', 'vip-watch', 'bad tag!'], 'support@raw.test');
    const s = await staff(p);
    const d = (await dispatch(p, 'admin', 'player360', { id }, s.token)) as Awaited<ReturnType<Platform['player360']>>;
    expect(d.money).toMatchObject({ deposits: 50 * MICRO, depositCount: 1, bonuses: 5 * MICRO, staffAdjust: 10 * MICRO });
    expect(d.money.bonusBy).toEqual({ 'daily-bonus': 5 * MICRO });
    expect(d.player.tags).toEqual(['high-roller', 'vip-watch']);
    expect(d.player.notes?.[0]?.text).toBe('Asked about withdrawals');
    expect(d.audit.map((a) => a.action)).toEqual(expect.arrayContaining(['player.register', 'wallet.testDeposit', 'wallet.adjust', 'player.note', 'player.tags']));
    expect(JSON.stringify(d)).not.toMatch(/passwordHash|"salt"/);
  });

  it('support actions: block signs out, unlock, remove 2FA', async () => {
    const p = await server();
    const ann = await reg(p, 'ann@raw.test');
    const id = `${HOUSE}:${ann.playerId}`;
    await p.setPlayerBlocked(id, true, 'support@raw.test', 'self-exclusion');
    await expect(dispatch(p, 'lobby', 'testDeposit', { amountUsd: 5 }, ann.playerToken)).rejects.toThrow(/Sign in/);
    await p.setPlayerBlocked(id, false, 'support@raw.test');
    for (let i = 0; i < 8; i++) await p.loginPlayer(HOUSE, 'ann@raw.test', 'nope-nope1').catch(() => undefined);
    await expect(p.loginPlayer(HOUSE, 'ann@raw.test', 'longenough1')).rejects.toThrow(/Too many/);
    await p.playerSupport(id, 'unlock', 'support@raw.test');
    const back = await p.loginPlayer(HOUSE, 'ann@raw.test', 'longenough1');
    const b = await p.playerTfa(id, 'begin');
    await p.playerTfa(id, 'confirm', await codeAt((b as { secret: string }).secret, Math.floor(Date.now() / 30_000)));
    await p.playerSupport(id, 'resetTfa', 'support@raw.test');
    expect((await p.player(id)).tfaSecret).toBeUndefined();
    await expect(dispatch(p, 'lobby', 'testDeposit', { amountUsd: 5 }, back.playerToken)).rejects.toThrow(/Sign in/);
  });
});

describe('sign-in attacks and staff networks', () => {
  it('blocks a network trying many accounts, and only that network', async () => {
    const p = await server();
    await reg(p, 'ann@raw.test');
    const bad = { ip: '203.0.113.9' };
    for (let i = 0; i < 6; i++) await expect(p.loginPlayer(HOUSE, `x${i}@raw.test`, 'wrongwrong1', undefined, bad)).rejects.toThrow(/wrong email or password/);
    // the right password from that network is refused now; another network still gets in
    await expect(p.loginPlayer(HOUSE, 'ann@raw.test', 'longenough1', undefined, bad)).rejects.toThrow(/too many failed sign-ins/);
    await expect(p.loginPlayer(HOUSE, 'ann@raw.test', 'longenough1', undefined, { ip: '198.51.100.4' })).resolves.toBeTruthy();
  });

  it('lets staff sign in only from allowed networks, and never locks out the person setting it', async () => {
    const p = await server();
    await p.setupOwner({ email: 'boss@raw.test', name: 'Boss', password: 'longenough-pass1' });
    await expect(p.updateSecurity({ staffIps: ['10.0.0.1'] }, 'boss@raw.test', { ip: '192.0.2.7' })).rejects.toThrow(/lock yourself out/);
    await p.updateSecurity({ staffIps: ['192.0.2.*'] }, 'boss@raw.test', { ip: '192.0.2.7' });
    await expect(p.login('boss@raw.test', 'longenough-pass1', undefined, { ip: '198.51.100.4' })).rejects.toThrow(/this network/);
    await expect(p.login('boss@raw.test', 'longenough-pass1', undefined, { ip: '192.0.2.50' })).resolves.toBeTruthy();
  });
});
