import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

async function setup() {
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource() });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0 }, 'test');
  await p.updateSettings({ testDeposits: true }, 'test');
  return p;
}

describe('removing a team member', () => {
  it('deletes the account and its sign-ins, never the owner or yourself, and keeps it in the audit log', async () => {
    const p = await setup();
    const owner = await p.createAdmin({ email: 'owner@raw.test', name: 'Owner', role: 'owner', password: 'k3-river-lamp-7' }, 'test');
    const kurt = await p.createAdmin({ email: 'kurt@raw.test', name: 'Kurt', role: 'viewer', password: 'k3-river-lamp-8' }, 'test');
    const me = { id: owner.id, email: owner.email };
    await expect(p.removeAdmin(owner.id, me)).rejects.toThrow(/yourself/);
    const other = await p.createAdmin({ email: 'boss2@raw.test', name: 'Boss', role: 'owner', password: 'k3-river-lamp-9' }, 'test');
    await expect(p.removeAdmin(other.id, me)).rejects.toThrow(/owner/);
    await p.removeAdmin(kurt.id, me);
    expect((await p.admins()).map((a) => a.email)).not.toContain('kurt@raw.test');
    const log = (await p.store.list('audit', { limit: 50 })) as { action: string; target: string }[];
    expect(log.some((a) => a.action === 'admin.remove' && a.target === 'kurt@raw.test')).toBe(true);
  });
});

describe('deleting a player', () => {
  it('is refused while they have money, then erases them and takes them off the players list', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'test1@raw.test', password: 'longenough1' });
    await p.registerPlayer(HOUSE, { email: 'keep@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 50);
    await expect(p.deletePlayer(id, 'test account', 'boss')).rejects.toThrow(/balance/);
    await expect(p.deletePlayer(id, '', 'boss')).rejects.toThrow(/why/i);
    await p.adjustBalance(id, 'USDT', -50 * MICRO, 'clear test money', 'boss');
    await p.deletePlayer(id, 'test account', 'boss');
    const after = await p.player(id);
    expect(after.deletedAt).toBeGreaterThan(0);
    expect(after.email).toBeUndefined();
    expect(after.blocked).toBe(true);
    const log = (await p.store.list('audit', { limit: 50 })) as { action: string; target: string }[];
    expect(log.some((a) => a.action === 'player.delete' && a.target === id)).toBe(true);
    // and the back office no longer lists them
    await p.createAdmin({ email: 'owner@raw.test', name: 'Owner', role: 'owner', password: 'k3-river-lamp-7' }, 'test');
    const { token } = (await dispatch(p, 'admin', 'login', { email: 'owner@raw.test', password: 'k3-river-lamp-7' })) as { token: string };
    const list = (await dispatch(p, 'admin', 'players', { accountsOnly: true }, token)) as { rows: { id: string }[] };
    expect(list.rows.length).toBe(1);
    expect(list.rows.map((x) => x.id)).not.toContain(id);
  });
});

describe('deleting a test account with money left', () => {
  it('takes the test balance back in the same step when asked; a real player must be paid out first', async () => {
    const p = await setup();
    const t = await p.registerPlayer(HOUSE, { email: 'tester@raw.test', password: 'longenough1' });
    const tid = `${HOUSE}:${t.playerId}`;
    await p.store.put('players', { ...(await p.player(tid)), test: true });
    await p.testDeposit(HOUSE, t.playerId, 'USDT', 25);
    await expect(p.deletePlayer(tid, 'test account', 'boss')).rejects.toThrow(/test balance/);
    await p.deletePlayer(tid, 'test account', 'boss', { takeBackTest: true });
    expect((await p.player(tid)).deletedAt).toBeTruthy();
    const txs = (await p.store.list('txs', { where: { playerId: tid } as never, limit: 10 })) as { amount: number; note?: string }[];
    expect(txs.some((x) => x.amount === -25 * MICRO && /taken back before deleting/.test(x.note ?? ''))).toBe(true);
    // a real player's money is never taken by the delete button
    const r = await p.registerPlayer(HOUSE, { email: 'real@raw.test', password: 'longenough1' });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 25);
    await expect(p.deletePlayer(`${HOUSE}:${r.playerId}`, 'asked to close', 'boss', { takeBackTest: true })).rejects.toThrow(/pay it out/);
  });
});

describe('saving the same username again', () => {
  it('records nothing (the site re-saves the name on load)', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'namer@raw.test', password: 'longenough1' });
    await p.setPlayerName(HOUSE, r.playerId, 'ace_one');
    await p.setPlayerName(HOUSE, r.playerId, 'ace_one');
    await p.setPlayerName(HOUSE, r.playerId, 'ace_one');
    const log = (await p.store.list('audit', { limit: 50 })) as { action: string }[];
    expect(log.filter((a) => a.action === 'player.rename')).toHaveLength(1);
  });
});
