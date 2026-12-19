import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

const ADDR = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE';
async function setup() {
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource() });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updateSettings({ testDeposits: true, showOtp: true }, 'test');
  const r = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
  ext = r.playerId;
  const pl = (await p.store.get('players', `${HOUSE}:${ext}`))!;
  await p.store.put('players', { ...pl, verified: true });
  await p.testDeposit(HOUSE, ext, 'USDT', 2_000);
  return p;
}
let ext = '';
const bal = (p: Platform) => p.playerBalance(`${HOUSE}:${ext}`, 'USDT');

describe('withdrawals', () => {
  it('holds the money, then sends it on approval', async () => {
    const p = await setup();
    const r = await p.requestWithdrawal(HOUSE, ext, 'USDT', { amountUsd: 100, address: ADDR });
    expect(await bal(p)).toBe(1_900 * MICRO);
    expect(r.withdrawal.status).toBe('pending');
    const list = await p.withdrawalsList({ status: 'pending' });
    expect(list.rows[0]!.flags).toContain('First withdrawal');
    expect(list.rows[0]!.flags).toContain('Played less than their last deposit');
    const w = await p.approveWithdrawal(r.withdrawal.id, 'fin@raw.test');
    expect(w.status).toBe('completed');
    await expect(p.requestWithdrawal(HOUSE, ext, 'USDT', { amountUsd: 5_000, address: ADDR })).rejects.toThrow(/more than your balance/);
  });

  it('needs two different staff from the limit up, and a reject gives the money back', async () => {
    const p = await setup();
    const big = await p.requestWithdrawal(HOUSE, ext, 'USDT', { amountUsd: 1_500, address: ADDR });
    expect((await p.approveWithdrawal(big.withdrawal.id, 'a@raw.test')).status).toBe('pending');
    await expect(p.approveWithdrawal(big.withdrawal.id, 'a@raw.test')).rejects.toThrow(/second person/);
    expect((await p.approveWithdrawal(big.withdrawal.id, 'b@raw.test')).status).toBe('completed');
    const small = await p.requestWithdrawal(HOUSE, ext, 'USDT', { amountUsd: 50, address: ADDR });
    await expect(p.rejectWithdrawal(small.withdrawal.id, '', 'a@raw.test')).rejects.toThrow(/Say why/);
    await p.rejectWithdrawal(small.withdrawal.id, 'Wrong network', 'a@raw.test');
    expect(await bal(p)).toBe(500 * MICRO);
    const owe = await p.liability();
    expect(owe.balancesUsd).toBe(500);
  });

  it('lets the player cancel until someone approves it', async () => {
    const p = await setup();
    const r = await p.requestWithdrawal(HOUSE, ext, 'USDT', { amountUsd: 40, address: ADDR });
    await p.cancelWithdrawal(HOUSE, ext, r.withdrawal.id);
    expect(await bal(p)).toBe(2_000 * MICRO);
    const pl = await p.profitLoss(Date.now() - 86_400_000, Date.now());
    expect(pl.total.deposits).toBe(2_000);
  });
});

describe('VIP levels set by staff', () => {
  it('uses the lifetime wager set in the back office, and a VIP Match level stands', async () => {
    const p = await setup();
    const pr = await p.promos();
    await p.updatePromos({ welcome: { ...pr.welcome, enabled: false }, tiers: { ...pr.tiers, silver: { ...pr.tiers.silver, min: 1_000 } } } as never, 'test');
    await expect(p.updatePromos({ welcome: { ...pr.welcome, enabled: false }, tiers: { ...pr.tiers, gold: { ...pr.tiers.gold, min: 500 } } } as never, 'test')).rejects.toThrow(/more lifetime wager/);
    const id = `${HOUSE}:${ext}`;
    await expect(p.setVipLevel(id, 3, '', 'boss')).rejects.toThrow(/Say why/);
    const r = await p.setVipLevel(id, 3, 'VIP Match: Platinum elsewhere', 'boss');
    expect(r.name).toBe('Platinum');
    const p360 = (await p.player360(id)) as { vip: { level: string } };
    expect(p360.vip.level).toBe('Platinum');
  });
});

describe('site status', () => {
  it('maintenance closes play and money but not the lobby’s pages; a notice shows only in its window', async () => {
    const p = await setup();
    await p.updateSite({ maintenance: { on: true, title: '', message: '' } }, 'boss');
    await expect(dispatch(p, 'lobby', 'withdraw', { playerId: ext, amountUsd: 20, address: ADDR })).rejects.toThrow(/maintenance/);
    expect((await dispatch(p, 'lobby', 'siteStatus', {})) as { maintenance: unknown }).toMatchObject({ maintenance: { title: 'We’ll be right back' } });
    await p.updateSite({ maintenance: { on: false, title: '', message: '' }, notice: { on: true, text: 'Down Tuesday 2am', tone: 'warning', startsAt: Date.now() + 3_600_000 } }, 'boss');
    expect((await p.siteStatus()).notice).toBeNull();
    await p.updateSite({ notice: { on: true, text: 'Down Tuesday 2am', tone: 'warning' } }, 'boss');
    expect((await p.siteStatus()).notice?.text).toBe('Down Tuesday 2am');
  });
});

describe('who can play a game', () => {
  it('blocks by country and VIP level, and a game can close for maintenance', async () => {
    const p = await setup();
    await p.upsertGame({ id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'x', maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 't' });
    await p.setOperatorGame(HOUSE, 'dice', { blockedCountries: ['gb'], minVipLevel: 2 }, 'boss');
    await expect(p.createSession({ operatorId: HOUSE, playerId: ext, gameId: 'dice', currency: 'USDT', country: 'GB' } as never)).rejects.toThrow(/country/);
    await expect(p.createSession({ operatorId: HOUSE, playerId: ext, gameId: 'dice', currency: 'USDT', country: 'ES' } as never)).rejects.toThrow(/opens at Gold/);
    await p.setVipLevel(`${HOUSE}:${ext}`, 2, 'VIP Match', 'boss');
    await expect(p.createSession({ operatorId: HOUSE, playerId: ext, gameId: 'dice', currency: 'USDT', country: 'ES' } as never)).resolves.toBeTruthy();
    await p.setOperatorGame(HOUSE, 'dice', { maintenance: true }, 'boss');
    await expect(p.createSession({ operatorId: HOUSE, playerId: ext, gameId: 'dice', currency: 'USDT' } as never)).rejects.toThrow(/maintenance/);
  });
});

describe('affiliates', () => {
  it('tracks clicks, sign-ups and first deposits, and works out commission', async () => {
    const p = await setup();
    await p.saveAffiliate({ code: 'Streamer', name: 'Slot Streamer', deal: 'hybrid', revsharePct: 30, cpaUsd: 50, cpaMinUsd: 20 }, 'boss');
    await expect(p.saveAffiliate({ code: 'bad code!', name: 'x' }, 'boss')).rejects.toThrow(/Code/);
    await p.affiliateClick('streamer');
    const r = await p.registerPlayer(HOUSE, { email: 'bob@raw.test', password: 'longenough1', affiliate: 'streamer' });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 100);
    const rep = await p.affiliateReport(Date.now() - 86_400_000, Date.now() + 1000);
    const row = rep.rows.find((x) => x.code === 'streamer')!;
    expect(row).toMatchObject({ clicks: 1, signups: 1, ftds: 1, cpaFtds: 1, depositsUsd: 100 });
    expect(row.commissionUsd).toBe(50);
    expect(rep.sources.affiliate).toBe(1);
  });
});
