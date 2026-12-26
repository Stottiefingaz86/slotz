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
  // withdrawals start closed (no cashier yet): these tests are about how they work once open
  await p.saveCashRequestSettings({ withdrawalsOff: false }, 'test');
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

describe('VIP keep targets', () => {
  it('keeps the level while the target is met, and moves the player to the fallback when it isn’t', async () => {
    const p = await setup();
    const id = `${HOUSE}:${ext}`;
    let t = Date.now();
    (p as unknown as { now: () => number }).now = () => t;
    await expect(p.setVipLevel(id, 5, 'VIP Match: Black', 'boss', { wagerUsd: 10_000, days: 7, fallback: 5 })).rejects.toThrow(/below/);
    const r = await p.setVipLevel(id, 5, 'VIP Match: Black elsewhere', 'boss', { wagerUsd: 10_000, days: 7, fallback: 2 });
    expect(r.keep).toMatchObject({ level: 5, fallback: 2, days: 7 });
    // still inside the week: nothing happens
    t += 3 * 86_400_000;
    expect(await p.vipReview()).toMatchObject({ checked: 1, kept: 0, moved: 0 });
    // the week ends with nothing wagered: down to Gold, by itself
    t += 5 * 86_400_000;
    expect(await p.vipReview()).toMatchObject({ moved: 1 });
    const p360 = (await p.player360(id)) as { vip: { level: string } };
    expect(p360.vip.level).toBe('Gold');
    expect((await p.store.get('players', id))!.vipKeep).toBeUndefined();
    expect((await p.settings()).vipWatch ?? []).not.toContain(id);
    // setting it again without a target clears any watch
    await p.setVipLevel(id, 4, 'VIP Match again', 'boss');
    expect((await p.store.get('players', id))!.vipKeep).toBeUndefined();
  });
});

describe('staff sign-in', () => {
  it('changes their own email and password only with the current password', async () => {
    const p = await setup();
    const u = await p.createAdmin({ email: 'boss@raw.test', name: 'Boss', role: 'owner', password: 'old-password-1' }, 'setup');
    await expect(p.updateMyLogin(u.id, undefined, { current: 'wrong', email: 'new@raw.test' })).rejects.toThrow(/wrong/);
    await p.updateMyLogin(u.id, undefined, { current: 'old-password-1', email: 'New@Raw.test', password: 'a-new-long-pass-9' });
    await expect(p.login('boss@raw.test', 'a-new-long-pass-9')).rejects.toThrow();
    expect((await p.login('new@raw.test', 'a-new-long-pass-9')).user.email).toBe('new@raw.test');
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
    await p.saveAffiliate({ code: 'Streamer', name: 'Slot Streamer', email: 'ss@aff.test', deal: 'hybrid', revsharePct: 30, cpaUsd: 50, cpaMinUsd: 20 }, 'boss');
    await expect(p.saveAffiliate({ code: 'bad code!', name: 'x', email: 'x@aff.test' }, 'boss')).rejects.toThrow(/ID/);
    await expect(p.saveAffiliate({ name: 'No email' }, 'boss')).rejects.toThrow(/email/);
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

describe('partner area', () => {
  it('generates an ID, invites the affiliate, and shows them their own figures and players without names', async () => {
    const p = await setup();
    const a = await p.saveAffiliate({ name: 'Big Streams', email: 'Boss@Streams.test', company: 'Streams Ltd', media: [{ label: 'Twitch', url: 'twitch.tv/bigstreams' }, { label: 'bad', url: 'javascript:alert(1)' }] }, 'boss');
    expect(a.code).toMatch(/^[a-z2-9]{8}$/);
    expect(a.media).toEqual([{ label: 'Twitch', url: 'https://twitch.tv/bigstreams' }]);
    const inv = await p.affiliateInvite(a.code, 'boss');
    await expect(p.affLogin('boss@streams.test', 'whatever-pass-1')).rejects.toThrow(/wrong/);
    const { affToken } = await p.affAcceptInvite(inv.token, 'partner-pass-123');
    await expect(p.affAcceptInvite(inv.token, 'partner-pass-123')).rejects.toThrow(/expired/);
    const r = await p.registerPlayer(HOUSE, { email: 'pat@raw.test', password: 'longenough1', affiliate: a.code });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 50);
    const view = await p.affPortal(affToken, 30);
    expect(view.affiliate.code).toBe(a.code);
    expect(view.stats).toMatchObject({ signups: 1, ftds: 1 });
    expect(view.players).toHaveLength(1);
    expect(JSON.stringify(view.players)).not.toMatch(/pat@raw|u-/);
    const signed = await p.affLogin('boss@streams.test', 'partner-pass-123');
    expect(signed.affToken).toMatch(/^af\./);
    const upd = await p.affUpdate(affToken, { payout: { method: 'crypto', currency: 'usdt', details: 'TXYZ' }, deal: 'cpa', revsharePct: 60 } as never);
    expect(upd.payout).toEqual({ method: 'crypto', currency: 'USDT', details: 'TXYZ' });
    expect(upd.deal).toBe('revshare');
    await expect(p.affPortal('af.bogus.00', 30)).rejects.toThrow(/sign in/);
  });
});

describe('alerts', () => {
  it('raises a big-deposit alert that one staff member can mark done for everyone', async () => {
    const p = await setup();
    await p.testDeposit(HOUSE, ext, 'USDT', 6_000);
    const a = await p.alerts();
    const big = a.alerts.find((x) => x.id.startsWith('bigdep:'));
    expect(big?.title).toMatch(/Large deposit: \$6,000/);
    await p.alertDone(big!.id, 'boss');
    expect((await p.alerts()).alerts.some((x) => x.id === big!.id)).toBe(false);
    const sum = await p.dailySummary(new Date().toISOString().slice(0, 10));
    expect(sum.deposits).toBe(8_000);
  });
});

describe('compliance', () => {
  it('blocks a country, asks for new terms, exports and erases a player', async () => {
    const p = await setup();
    await p.updateSite({ blockedCountries: ['us'] } as never, 'boss');
    await expect(dispatch(p, 'lobby', 'payments', { playerId: ext }, undefined, { country: 'US' })).rejects.toThrow(/country/);
    expect(((await dispatch(p, 'lobby', 'siteStatus', { playerId: ext }, undefined, { country: 'US' })) as { blocked: boolean }).blocked).toBe(true);
    await p.updateSite({ termsVersion: 2 } as never, 'boss');
    expect(((await dispatch(p, 'lobby', 'siteStatus', { playerId: ext })) as { needTerms: boolean }).needTerms).toBe(true);
    await p.acceptTerms(HOUSE, ext);
    expect(((await dispatch(p, 'lobby', 'siteStatus', { playerId: ext })) as { needTerms: boolean }).needTerms).toBe(false);
    const id = `${HOUSE}:${ext}`;
    const data = (await p.exportPlayer(id, 'boss')) as { account: Record<string, unknown> };
    expect(data.account.email).toBe('ann@raw.test');
    expect(data.account.passwordHash).toBeUndefined();
    await expect(p.erasePlayer(id, 'asked', 'boss')).rejects.toThrow(/balance/);
    await p.adjustBalance(id, 'USDT', -2_000 * MICRO, 'pay out', 'boss');
    await p.erasePlayer(id, 'asked by email', 'boss');
    const after = await p.player(id);
    expect(after.email).toBeUndefined();
    expect(after.blocked).toBe(true);
  });
});

describe('tournament schedule', () => {
  it('runs what the back office set', async () => {
    const p = await setup();
    await p.upsertGame({ id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'x', maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 't' });
    const H = 3_600_000;
    await p.saveTours([{ key: 'dice-dash', name: 'Dice Dash', kind: 'freeroll', games: ['dice'], entryUsd: 0, guaranteeUsd: 50, credits: 500, every: 2 * H, length: H, regOpen: H, offset: 0, art: 'dice', field: [0, 0], rebuys: 0 }] as never, 'boss');
    const list = (await p.tournaments(HOUSE, ext, 'USDT')) as { name: string }[];
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((t) => t.name === 'Dice Dash')).toBe(true);
    await p.saveTours([] as never, 'boss');
  });
});

describe('second approval', () => {
  it('a big balance change waits for someone else', async () => {
    const p = await setup();
    const id = `${HOUSE}:${ext}`;
    expect((await p.requestAdjust(id, 'USDT', 100 * MICRO, 'goodwill', 'a@raw.test')).done).toBe(true);
    const r = await p.requestAdjust(id, 'USDT', 1_000 * MICRO, 'VIP gift', 'a@raw.test');
    expect(r.done).toBe(false);
    await expect(p.decideApproval(r.pending!.id, true, 'a@raw.test')).rejects.toThrow(/Someone else/);
    await p.decideApproval(r.pending!.id, true, 'b@raw.test');
    expect(await p.playerBalance(id, 'USDT')).toBe(3_100 * MICRO);
  });
});

describe('alerts at scale', () => {
  it('raises one alert per player per rule per day and counts repeats; channels keep webhooks secret', async () => {
    const p = await setup();
    const rules = await p.alertRules();
    await p.updateAlertRules({ ...rules, depositsPerHour: 2 }, 'boss');
    for (let i = 0; i < 4; i++) await p.testDeposit(HOUSE, ext, 'USDT', 50);
    const a = await p.alerts({ area: 'Players' });
    const rg = a.alerts.filter((x) => x.rule === 'rgdep');
    expect(rg.length).toBe(1);
    expect(rg[0]!.count).toBeGreaterThanOrEqual(2);
    await expect(p.saveAlertChannel({ kind: 'slack', name: '#ops', target: 'http://10.0.0.1/hook', levels: ['critical'] }, 'boss')).rejects.toThrow(/webhook/);
    const c = await p.saveAlertChannel({ kind: 'slack', name: '#ops', target: 'https://hooks.slack.com/services/T000/B000/abcdefghijkl', levels: ['critical', 'warning'] }, 'boss');
    expect(c!.target).not.toContain('abcdefgh');
    const sent: string[] = [];
    p.setNotifier((al, ch) => sent.push(`${ch[0]!.name}:${al.rule}`));
    await p.testDeposit(HOUSE, ext, 'USDT', 9_000);
    await new Promise((r) => setTimeout(r, 20));
    expect(sent).toContain('#ops:bigdep');
  });
});

describe('forgot password', () => {
  it('sends a code by email, answers the same for unknown emails, and the code sets a new password', async () => {
    const p = await setup();
    const sent: { to: string; text: string }[] = [];
    p.setMailer(async (to, _s, text) => void sent.push({ to, text }));
    expect(await p.requestPasswordReset(HOUSE, 'nobody@raw.test')).toEqual({ ok: true });
    expect(sent).toHaveLength(0);
    expect(await p.requestPasswordReset(HOUSE, 'ANN@raw.test')).toEqual({ ok: true });
    expect(sent[0]!.to).toBe('ann@raw.test');
    const code = /(\d{6})/.exec(sent[0]!.text)![1]!;
    const wrong = code === '000000' ? '111111' : '000000';
    await expect(p.resetWithCode(HOUSE, 'ann@raw.test', wrong, 'brand-new-pass-7')).rejects.toThrow(/wrong or has expired/);
    await p.resetWithCode(HOUSE, 'ann@raw.test', code, 'brand-new-pass-7');
    await expect(p.resetWithCode(HOUSE, 'ann@raw.test', code, 'another-pass-77')).rejects.toThrow(/wrong or has expired/);
    expect((await dispatch(p, 'lobby', 'login', { email: 'ann@raw.test', password: 'brand-new-pass-7' })) as { playerId: string }).toMatchObject({ playerId: ext });
  });
});

describe('gifts from Player 360', () => {
  it('gives cash as a bonus (with a note) and free spins on a game', async () => {
    const p = await setup();
    const id = `${HOUSE}:${ext}`;
    await expect(p.giftPlayer(id, { kind: 'cash', amountUsd: 25 }, 'boss')).rejects.toThrow(/note/);
    const r = await p.giftPlayer(id, { kind: 'cash', amountUsd: 25, note: 'Sorry for the wait' }, 'boss');
    expect(r).toMatchObject({ kind: 'cash', done: true });
    expect(await bal(p)).toBe(2_025 * MICRO);
    await p.upsertGame({ id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'x', maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 't' });
    const s = await p.giftPlayer(id, { kind: 'spins', gameIds: ['dice'], count: 10, betUsd: 1, note: 'Birthday' }, 'boss');
    expect(s.kind).toBe('spins');
    expect((s as { grant: { total: number; campaignId: string } }).grant).toMatchObject({ total: 10, campaignId: 'gift' });
  });
});

describe('mobile number', () => {
  it('pays the mobile gift once, and a number can only be on one account', async () => {
    const p = await setup();
    expect(await p.myPhone(HOUSE, ext)).toMatchObject({ phone: null, giftUsd: 2, sms: false });
    await expect(p.setMyPhone(HOUSE, ext, '+34', '12')).rejects.toThrow(/doesn’t look right/);
    const r = await p.setMyPhone(HOUSE, ext, '+34', '600 123 456');
    expect(r.giftUsd).toBe(2);
    expect(await bal(p)).toBe(2_002 * MICRO);
    expect((await p.setMyPhone(HOUSE, ext, '+34', '600 123 457')).giftUsd).toBe(0);
    const other = await p.registerPlayer(HOUSE, { email: 'zed@raw.test', password: 'longenough1' });
    await expect(p.setMyPhone(HOUSE, other.playerId, '+34', '600 123 457')).rejects.toThrow(/another account/);
  });
});

describe('segments and campaigns', () => {
  it('counts a segment, gives a second-deposit bonus once, sends a one-off to a segment', async () => {
    const p = await setup();
    await new Promise((r) => setTimeout(r, 30));
    const seg = await p.saveSegment({ name: 'Depositors', match: 'all', rules: [{ field: 'depositCount', op: 'gte', value: 1 }] }, 'boss');
    await expect(p.saveSegment({ name: 'Bad', rules: [{ field: 'vipLevel', op: 'in', value: 1 }] }, 'boss')).rejects.toThrow(/comparison/);
    const prev = await p.segmentPreview({ match: 'all', rules: seg.rules });
    expect(prev.count).toBe(1);
    await expect(p.saveCampaign({ name: 'Match', kind: 'deposit', depositNo: 2, reward: { type: 'cash', pct: 50, capUsd: 100 } }, 'boss')).rejects.toThrow(/matches/);
    const c = await p.saveCampaign({ name: 'Second deposit $50', kind: 'deposit', depositNo: 2, minUsd: 20, segmentId: seg.id, reward: { type: 'cash', usd: 50 } }, 'boss');
    expect(c.status).toBe('active');
    await p.testDeposit(HOUSE, ext, 'USDT', 100);
    await new Promise((r) => setTimeout(r, 30));
    expect(await bal(p)).toBe(2_150 * MICRO);
    await p.testDeposit(HOUSE, ext, 'USDT', 100);
    await new Promise((r) => setTimeout(r, 30));
    expect(await bal(p)).toBe(2_250 * MICRO);
    const now = await p.saveCampaign({ name: 'Christmas gift', kind: 'now', segmentId: seg.id, reward: { type: 'cash', usd: 5 } }, 'boss');
    const sent = await p.sendCampaign(now.id, 'boss');
    expect(sent.given).toBe(1);
    expect((await p.sendCampaign(now.id, 'boss').catch(() => ({ given: 0 }))).given).toBe(0);
    const res = await p.campaignResults(c.id);
    expect(res.players).toBe(1);
    expect(res.campaign.stats.cashUsd).toBe(50);
  });
  it('sorts players into stages and judges churn by their own pace', async () => {
    const { lifecycle } = await import('../src/segments.js');
    const D = 86_400_000, now = Date.UTC(2026, 11, 19);
    const p = { createdAt: now - 60 * D } as never;
    const prof = (over: object) => ({ registeredAt: now - 60 * D, lastActiveAt: now, logins: 60, deposits: { count: 3, usd: 300 }, play: { lastAt: now }, ...over }) as never;
    expect(lifecycle(p, prof({ lastActiveAt: now - 5 * D, play: {} }), now).stage).toBe('atRisk'); // daily player, quiet 5 days
    expect(lifecycle(p, prof({ lastActiveAt: now - 5 * D, logins: 6, play: {} }), now).stage).toBe('active'); // weekly player
    expect(lifecycle(p, prof({ lastActiveAt: now - 40 * D, play: {} }), now).stage).toBe('lapsed');
    expect(lifecycle(p, prof({ lastActiveAt: now - 95 * D, play: {} }), now).stage).toBe('dormant');
    expect(lifecycle(p, prof({ deposits: { count: 0, usd: 0 } }), now).stage).toBe('noDeposit');
    const plat = await setup();
    const rep = await plat.churnReport();
    expect(rep.total).toBe(1);
    const seg = await plat.stageSegment('atRisk', 'boss');
    expect((await plat.stageSegment('atRisk', 'boss')).id).toBe(seg.id);
    expect(seg.name).toBe('Churning players');
  });
  it('adds the standard segments once, and only missing ones after that', async () => {
    const p = await setup();
    const first = await p.segmentsWithCounts();
    expect(first.segments.some((x) => x.name === 'VIP Gold' && x.group === 'VIP levels')).toBe(true);
    expect(first.segments.some((x) => x.name === 'Churning players')).toBe(true);
    const n = first.segments.length;
    expect((await p.seedSegments('boss')).added).toBe(0);
    await p.deleteSegment(first.segments.find((x) => x.name === 'Whales')!.id, 'boss');
    expect((await p.segmentsWithCounts()).segments.length).toBe(n - 1); // not added back by itself
    expect((await p.seedSegments('boss')).added).toBe(1);
    expect((await p.stageSegment('lapsed', 'boss')).name).toBe('Lapsed players');
  });
  it('runs a survey: sent to a segment, answered once, rewarded, scored', async () => {
    const p = await setup();
    const sv = await p.saveSurvey({ title: 'How are we doing?', rewardUsd: 2, questions: [
      { id: 'n', type: 'nps', text: 'Would you recommend us?', required: true },
      { id: 'r', type: 'rating', text: 'Rate the games', required: true },
      { id: 'c', type: 'choice', text: 'What do you play most?', choices: ['Slots', 'Originals'], required: true },
      { id: 't', type: 'text', text: 'Anything else?', required: false },
    ] } as never, 'boss');
    expect(await p.mySurvey(HOUSE, ext)).toBeNull(); // still a draft
    await expect(p.setSurveyStatus(sv.id, 'live', 'marketer', false)).rejects.toThrow(/owner or admin/); // it pays
    await p.setSurveyStatus(sv.id, 'live', 'boss', true);
    await expect(p.saveSurvey({ ...sv, title: 'x' }, 'boss')).rejects.toThrow(/can’t be changed/);
    expect((await p.mySurvey(HOUSE, ext))?.id).toBe(sv.id);
    await expect(p.answerSurvey(HOUSE, ext, sv.id, { n: 11 })).rejects.toThrow(/0 to 10/);
    const before = await bal(p);
    const res = await p.answerSurvey(HOUSE, ext, sv.id, { n: 10, r: 4, c: 'Slots', t: 'love the fast payouts' });
    expect(res.rewardUsd).toBe(2);
    expect(await bal(p)).toBe(before + 2 * MICRO);
    await expect(p.answerSurvey(HOUSE, ext, sv.id, { n: 9, r: 5, c: 'Slots' })).rejects.toThrow(/already/);
    expect(await p.mySurvey(HOUSE, ext)).toBeNull();
    const out = await p.surveyResults(sv.id);
    expect(out.answers).toBe(1);
    expect((out.questions[0] as { nps: number }).nps).toBe(100);
    expect((out.questions[3] as { avgMood: number }).avgMood).toBeGreaterThan(0);
    const cx = await p.cxReport(30);
    expect(cx.nps).toBe(100);
    expect(cx.csat).toBe(1);
    expect(cx.happiness).toBe(100);
  });
  it('scores chat messages for Player experience', async () => {
    const p = await setup();
    const sent = await p.chatPost(HOUSE, ext, 'USD', 'this site is rigged, withdrawals never pay');
    expect(sent.ok).toBe(true);
    const cx = await p.cxReport(7);
    expect(cx.chat.messages).toBe(1);
    expect(cx.chat.neg).toBe(1);
    expect(cx.topics.find((t) => t.key === 'payments')!.mentions).toBe(1);
  });
  it('keeps surveys from being used for phishing, and only lets the players they’re for answer', async () => {
    const p = await setup();
    const q = (text: string, choices?: string[]) => ({ title: 'Quick check', questions: [{ id: 'a', type: choices ? 'choice' : 'text', text, choices, required: true }] }) as never;
    await expect(p.saveSurvey(q('Please confirm your password to continue'), 'boss')).rejects.toThrow(/passwords/);
    await expect(p.saveSurvey(q('Enter your seed phrase to verify your account'), 'boss')).rejects.toThrow();
    await expect(p.saveSurvey(q('Claim your bonus at raw-casino-bonus.net'), 'boss')).rejects.toThrow(/Links/);
    await expect(p.saveSurvey(q('Which is best?', ['Slots', 'Email support@evil.io']), 'boss')).rejects.toThrow(/Question 1, answer/);
    await expect(p.saveSurvey(q('Send 0.1 BTC to this wallet to unlock your reward'), 'boss')).rejects.toThrow();
    await expect(p.saveSurvey({ title: 'x', rewardUsd: 500, questions: [{ id: 'a', type: 'rating', text: 'Rate us', required: true }] } as never, 'boss')).rejects.toThrow(/\$50/);
    // aimed at a segment the player isn't in: they can't answer it, even straight through the API
    const seg = await p.saveSegment({ name: 'Whales only', rules: [{ field: 'depositsUsd', op: 'gte', value: 100000 }] }, 'boss');
    const sv = await p.saveSurvey({ title: 'For whales', segmentId: seg.id, questions: [{ id: 'r', type: 'rating', text: 'Rate us', required: true }] } as never, 'boss');
    await p.setSurveyStatus(sv.id, 'live', 'boss', true);
    expect(await p.mySurvey(HOUSE, ext)).toBeNull();
    await expect(p.answerSurvey(HOUSE, ext, sv.id, { r: 5 })).rejects.toThrow(/isn’t for this account/);
    // sending it raised an alert, so a send nobody expected is seen
    const alerts = await p.store.list('alerts', { limit: 50 });
    expect(alerts.some((a) => a.rule === 'surveySent' && a.title.includes('For whales'))).toBe(true);
  });
  it('asks follow-ups only when their answer was given, and can thank players with free spins', async () => {
    const p = await setup();
    await p.upsertGame({ id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'x', maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 't' });
    const sv = await p.saveSurvey({ title: 'Deep dive', rewardSpins: { gameId: 'dice', count: 10, betUsd: 0.2, days: 7 }, questions: [
      { id: 'bad', type: 'choice', text: 'Had a bad experience?', choices: ['Yes', 'No'], required: true },
      { id: 'what', type: 'text', text: 'What happened?', required: true, showIf: { q: 'bad', is: 'Yes' } },
      { id: 'trust', type: 'rating', text: 'How much do you trust us?', required: true, topic: 'trust' },
    ] } as never, 'boss');
    expect(sv.questions[1]!.showIf).toEqual({ q: 'bad', is: 'Yes' });
    await expect(p.saveSurvey({ title: 'x', questions: [{ id: 'a', type: 'text', text: 'Why?', required: true, showIf: { q: 'nope', is: 'Yes' } }] } as never, 'boss')).rejects.toThrow(/follows up/);
    await p.setSurveyStatus(sv.id, 'live', 'boss', true);
    // "No": the follow-up isn't asked, so it isn't required
    const r = await p.answerSurvey(HOUSE, ext, sv.id, { bad: 'No', trust: 4 });
    expect(r.spins).toBe(10);
    const out = await p.surveyResults(sv.id);
    expect(out.questions[1]!.n).toBe(0);
    const cx = await p.cxReport(30);
    expect(cx.drivers.find((d) => d.key === 'trust')?.avg).toBe(4);
    expect(cx.basis.enough).toBe(false); // one answer is an early read
  });
});

describe('dated tournaments', () => {
  it('runs from a start date, repeats daily, and stops after the last day', async () => {
    const { setTourTemplates, schedule, tourById } = await import('../src/tournaments.js');
    const H = 3_600_000, D = 24 * H;
    const start = Date.UTC(2027, 0, 10, 20);
    setTourTemplates([{ key: 'bj', name: 'Blackjack Evening', kind: 'cash', games: ['blackjack'], entryUsd: 10, guaranteeUsd: 500, credits: 1000, every: D, length: 2 * H, regOpen: 2 * H, offset: start, art: 'blackjack', field: [0, 0], rebuys: 2, startAt: start, repeat: 'daily', until: start + 2 * D + H }]);
    // before the first start: only the first run, upcoming
    const before = schedule(start - 5 * D);
    expect(before.map((t) => t.id)).toEqual(['bj-0']);
    expect(before[0]!.startsAt).toBe(start);
    // during the second run
    expect(schedule(start + D + H).find((t) => t.state === 'live')?.id).toBe('bj-1');
    // the last run is the third day; nothing after
    expect(tourById('bj-2', start)).toBeTruthy();
    expect(tourById('bj-3', start)).toBeUndefined();
    expect(schedule(start + 10 * D).every((t) => t.state === 'finished')).toBe(true);
    // a one-off runs once
    setTourTemplates([{ key: 'xmas', name: 'Christmas Special', kind: 'freeroll', games: ['dice'], entryUsd: 0, guaranteeUsd: 100, credits: 500, every: 100 * 365 * D, length: 3 * H, regOpen: H, offset: start, art: 'dice', field: [0, 0], rebuys: 0, startAt: start, repeat: 'none' }]);
    expect(schedule(start + H).map((t) => t.id)).toEqual(['xmas-0']);
    setTourTemplates(undefined);
  });
});

describe('missions calendar, held survey rewards, tournament reminders', () => {
  it('plans a date at Bronze, scales it for every tier, takes a hand-set tier, and counts the mobile mission', async () => {
    const p = await setup();
    const today = new Date(Date.now()).toISOString().slice(0, 10);
    // links are checked on a weekday (Sunday is the chest day, which checks its missions first)
    const weekday = new Date(Date.now() + (new Date(Date.now()).getUTCDay() === 0 ? 86_400_000 : 0)).toISOString().slice(0, 10);
    await expect(p.saveMissionDate({ date: weekday, base: { title: 'Visit raw-bonus.net', goal: { type: 'mobile' }, reward: { type: 'cash', usd: 5 } } as never }, 'boss')).rejects.toThrow(/Links/);
    const sunday = new Date(Date.now()).getUTCDay() === 0;
    const goal = sunday ? { type: 'week', count: 3 } : { type: 'wager', usd: 20, kind: 'slots' };
    const month = await p.saveMissionDate({ date: today, base: { title: '', goal, reward: { type: 'cash', usd: 5 } } as never, overrides: { obsidian: { title: 'Obsidian special', goal: sunday ? { type: 'week', count: 2 } : { type: 'wager', usd: 5000, kind: 'slots' }, reward: { type: 'cash', usd: 900 } } as never } }, 'boss');
    const d = month.days.find((x) => x.date === today)!;
    expect(d.tiers.bronze).toMatchObject({ source: 'planned', reward: { usd: 5 } });
    expect(d.tiers.silver).toMatchObject({ source: 'scaled', reward: { usd: 10 } });
    if (!sunday) expect((d.tiers.gold!.goal as { usd: number }).usd).toBe(120);
    expect(d.tiers.obsidian).toMatchObject({ source: 'set', title: 'Obsidian special', reward: { usd: 900 } });
    // the player (Bronze) sees the planned mission
    const m = await p.missions(HOUSE, ext, 'USDT');
    const mine = m.days.find((x) => new Date(x.date).toISOString().slice(0, 10) === today)!;
    expect(mine.reward).toMatchObject({ usd: 5 });
    // the mobile mission counts once a number is on the account
    if (!sunday) {
      await p.saveMissionDate({ date: today, base: { title: 'Add your mobile number', goal: { type: 'mobile' }, reward: { type: 'cash', usd: 5 } } as never }, 'boss');
      expect((await p.missions(HOUSE, ext, 'USDT')).days.find((x) => x.title === 'Add your mobile number')!.have).toBe(0);
      await p.setMyPhone(HOUSE, ext, '+34', '600123456');
      expect((await p.missions(HOUSE, ext, 'USDT')).days.find((x) => x.title === 'Add your mobile number')!.have).toBe(1);
    }
    const reset = await p.saveMissionDate({ date: today, base: null }, 'boss');
    expect(reset.days.find((x) => x.date === today)!.tiers.bronze!.source).toBe('auto');
    // the tier multipliers can be changed
    const sc = await p.saveMissionScale({ silver: { target: 3, count: 1.5, reward: 2.5 }, gold: { target: 6, count: 1.5, reward: 5 }, platinum: { target: 15, count: 1.75, reward: 12 }, diamond: { target: 40, count: 2, reward: 30 }, black: { target: 60, count: 2.25, reward: 50 }, obsidian: { target: 100, count: 2.5, reward: 75 } }, 'boss');
    expect(sc.silver).toEqual({ target: 3, count: 1.5, reward: 2.5 });
  });
  it('holds a survey thank-you until the email is confirmed', async () => {
    const p = await setup();
    const pl = (await p.store.get('players', `${HOUSE}:${ext}`))!;
    await p.store.put('players', { ...pl, verified: false });
    const sv = await p.saveSurvey({ title: 'Quick one', rewardUsd: 3, questions: [{ id: 'r', type: 'rating', text: 'Rate us', required: true }] } as never, 'boss');
    await p.setSurveyStatus(sv.id, 'live', 'boss', true);
    expect((await p.mySurvey(HOUSE, ext))?.rewardNote).toBe('confirm');
    const before = await bal(p);
    const r = await p.answerSurvey(HOUSE, ext, sv.id, { r: 5 });
    expect(r.held).toBe('confirm');
    expect(await bal(p)).toBe(before);
    // confirming the email pays it
    await (p as unknown as { payHeldRewards: (id: string) => Promise<void> }).payHeldRewards(`${HOUSE}:${ext}`);
    expect(await bal(p)).toBe(before + 3 * MICRO);
  });
  it('emails joined players about 10 minutes before a tournament, once', async () => {
    let now = Date.UTC(2027, 0, 10, 19, 49);
    const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), now: () => now } as never);
    const sent: string[] = [];
    p.setMailer(async (to, subject) => void sent.push(`${to}|${subject}`));
    const { setTourTemplates, schedule } = await import('../src/tournaments.js');
    const start = Date.UTC(2027, 0, 10, 20);
    setTourTemplates([{ key: 'bj', name: 'Blackjack Evening', kind: 'freeroll', games: ['dice'], entryUsd: 0, guaranteeUsd: 100, credits: 1000, every: 86_400_000, length: 7_200_000, regOpen: 7_200_000, offset: start, art: 'dice', field: [0, 0], rebuys: 0, startAt: start, repeat: 'daily' }]);
    const t = schedule(now)[0]!;
    await p.store.put('players', { id: 'house:ann', operatorId: 'house', externalId: 'ann', currency: 'USDT', createdAt: now, email: 'ann@raw.test', verified: true } as never);
    await p.store.put('tourEntries', { id: `${t.id}|house:ann`, tourId: t.id, playerId: 'house:ann', name: 'ann', currency: 'USDT', paidUsd: 0, start: 0, credits: 0, joinedAt: now } as never);
    expect((await p.tourReminders()).sent).toBe(1);
    expect(sent[0]).toContain('Blackjack Evening starts in 11 minutes');
    now += 60_000;
    expect((await p.tourReminders()).sent).toBe(0);
    setTourTemplates(undefined);
  });
});

describe('audience', () => {
  it('records town, time on site and where a visit ended from the heartbeat', async () => {
    let now = Date.UTC(2027, 1, 1, 12);
    const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), now: () => now } as never);
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
    await p.store.put('players', { id: 'house:ann', operatorId: 'house', externalId: 'ann', currency: 'USDT', createdAt: now, country: 'ES' } as never);
    const meta = { city: 'Madrid', region: 'MD', country: 'ES' };
    await p.ping('house', 'ann', { view: 'casino' }, meta);
    now += 60_000;
    await p.ping('house', 'ann', { view: 'casino', gameId: 'dice' }, meta);
    now += 120_000;
    await p.ping('house', 'ann', { view: 'casino', gameId: 'dice' }, meta);
    now += 30 * 60_000; // away: the next beat starts a new visit, closing the last one in Dice
    await p.ping('house', 'ann', { view: 'lobby' }, meta);
    const a = await p.audience(7);
    expect(a.where.cities[0]).toMatchObject({ city: 'Madrid', region: 'MD', country: 'ES' });
    expect(a.time.areas.find((x) => x.label === 'In games')?.minutes).toBe(2);
    expect(a.visits.exits[0]?.label).toBe('In a game');
  });
});

describe('boosts and deep dives', () => {
  it('repeats weekly, limits progress boosts to chosen games, and opens any stat', async () => {
    const { boostRunning } = await import('../src/platform.js');
    const sat = Date.UTC(2027, 0, 2, 20); // a Saturday, 20:00 UTC
    const b = { from: sat, to: sat + 3_600_000, repeat: 'weekly' as const, until: sat + 14 * 86_400_000 };
    expect(boostRunning(b, sat + 30 * 60_000)).toBe(true);
    expect(boostRunning(b, sat + 2 * 3_600_000)).toBe(false);
    expect(boostRunning(b, sat + 7 * 86_400_000 + 60_000)).toBe(true); // next Saturday
    expect(boostRunning(b, sat + 21 * 86_400_000 + 60_000)).toBe(false); // after the last day
    const p = await setup();
    await p.upsertGame({ id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'x', maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 't' });
    const saved = await p.saveLevelBoost({ name: 'Dice night', kind: 'progress', x: 10, from: sat, to: sat + 3_600_000, games: ['dice', 'nope'], repeat: 'weekly' }, 'boss');
    expect(saved.games).toEqual(['dice']);
    await expect(p.saveLevelBoost({ name: 'Too long', kind: 'rakeback', x: 2, from: sat, to: sat + 2 * 86_400_000, repeat: 'daily' }, 'boss')).rejects.toThrow(/before the next one/);
    const rb = await p.saveLevelBoost({ name: 'Saturday rakeback hour', kind: 'rakeback', x: 2, from: sat, to: sat + 3_600_000, repeat: 'weekly', games: ['dice'] }, 'boss');
    expect(rb.games).toBeUndefined();
    // only one rakeback boost at a time: a daily one would clash with the Saturday hour; a VIP progress one at the same time is fine
    await expect(p.saveLevelBoost({ name: 'Daily rakeback', kind: 'rakeback', x: 1.5, from: sat - 86_400_000 + 1_800_000, to: sat - 86_400_000 + 5_400_000, repeat: 'daily' }, 'boss')).rejects.toThrow(/Only one rakeback boost/);
    await expect(p.saveLevelBoost({ name: 'Sunday rakeback', kind: 'rakeback', x: 3, from: sat + 86_400_000, to: sat + 86_400_000 + 3_600_000 }, 'boss')).resolves.toBeTruthy();
    await expect(p.saveLevelBoost({ ...rb, x: 3 }, 'boss')).resolves.toBeTruthy(); // editing itself is not a clash
    const dd = await p.deepDive('avgDeposit', 30);
    expect(dd.label).toBe('Average deposit');
    expect(dd.series.length).toBe(30);
    expect(dd.splits.vip!.length).toBeGreaterThan(0);
    expect(dd.dist?.length).toBeGreaterThan(0);
    await expect(p.deepDive('nope', 30)).rejects.toThrow(/Unknown/);
  });
});
