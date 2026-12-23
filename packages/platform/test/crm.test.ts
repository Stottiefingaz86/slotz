import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { applyEvent, cleanClientData, emptyProfile, profileView } from '../src/crm.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry, type PlayerEvent } from '../src/types.js';

const SLOT = (id: string, studio = 'Slotzi'): GameEntry => ({
  id, name: id, studio, mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000,
  rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test',
});
/** let the round listeners (webhooks and the CRM) finish */
const settle = () => new Promise((r) => setTimeout(r, 30));

async function setup() {
  const b = new DemoBookSource();
  const book = (payout: number) => ({ cost: 1, rtp: payout, books: [{ id: 1, payout, tags: [], events: [] }], weights: [1] });
  b.add('thunder-wheel', '96', { base: book(2) });
  b.add('lantern-lode', '96', { base: book(0) });
  const p = new Platform({ store: new MemoryStore(), books: b });
  await p.upsertGame(SLOT('thunder-wheel'));
  await p.upsertGame(SLOT('lantern-lode', 'Other Studio'));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updateSettings({ testDeposits: true, showOtp: true }, 'test');
  return p;
}
const types = async (p: Platform, playerId: string) => (await p.events({ playerId })).map((e) => e.type).reverse();

describe('event stream', () => {
  it('records sign-up, confirmation, deposit, a game opened and rounds, oldest to newest', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await p.finishSignup(HOUSE, r.playerId, 'ann_1', String(r.testCode));
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 50);
    const s = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    await p.play(s.sessionId, { mode: 'base', bet: 1 * MICRO });
    await settle();
    const t = await types(p, id);
    expect(t.slice(0, 4)).toEqual(['account.registered', 'account.verified', 'deposit.made', 'freespins.granted']);
    expect(t).toContain('game.opened');
    expect(t).toContain('round.settled');
    const dep = (await p.events({ playerId: id, type: 'deposit.made' }))[0]!;
    expect(dep.data).toMatchObject({ amountUsd: 50, first: true });
  });

  it('keeps a profile: deposits, wager, wins, average bet, favourite games, net revenue', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'bob@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 100);
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 25);
    const tw = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    for (let i = 0; i < 3; i++) await p.play(tw.sessionId, { mode: 'base', bet: 2 * MICRO });
    const ll = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'lantern-lode', currency: 'USDT' });
    await p.play(ll.sessionId, { mode: 'base', bet: 1 * MICRO });
    await settle();
    const prof = await p.profile(id);
    expect(prof.deposits).toMatchObject({ count: 2, usd: 125, lastUsd: 25 });
    expect(prof.play.rounds).toBe(4);
    expect(prof.play.stakeUsd).toBe(7);
    expect(prof.play.wonUsd).toBe(12); // 3 × 2× on $2
    expect(prof.avgBetUsd).toBe(1.75);
    expect(prof.favouriteGames[0]).toMatchObject({ gameId: 'thunder-wheel', rounds: 3, stakeUsd: 6 });
    expect(prof.ggrUsd).toBe(-5);
    // Originals (our studio) count double towards VIP; the other studio's game once
    expect(prof.vipWagerUsd).toBe(13);
    expect(prof.logins).toBe(0);
    await p.loginPlayer(HOUSE, 'bob@raw.test', 'longenough1');
    expect((await p.profile(id)).logins).toBe(1);
  });

  it('a profile rebuilt from history matches the one kept live', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'cy@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 40);
    const s = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    for (let i = 0; i < 4; i++) await p.play(s.sessionId, { mode: 'base', bet: 1 * MICRO });
    await settle();
    const live = await p.profile(id);
    const rebuilt = await p.rebuildProfile(id, 'test');
    // totals match (timestamps can differ by a millisecond between a record and its event)
    expect({ ...rebuilt.deposits, firstAt: 0, lastAt: 0 }).toEqual({ ...live.deposits, firstAt: 0, lastAt: 0 });
    expect({ ...rebuilt.play, firstAt: 0, lastAt: 0 }).toEqual({ ...live.play, firstAt: 0, lastAt: 0 });
    expect(Math.abs((rebuilt.play.firstAt ?? 0) - (live.play.firstAt ?? 0))).toBeLessThan(1000);
    for (const k of ['vipWagerUsd', 'byGame', 'gamesOpened', 'registeredAt'] as const) expect(rebuilt[k]).toEqual(live[k]);
  });

  it('announces a VIP level reached as its own event', async () => {
    const p = await setup();
    await p.adjustBalance(`${HOUSE}:vip`, 'USDT', 0, 'x', 'test').catch(() => undefined);
    const s = await p.createSession({ operatorId: HOUSE, playerId: 'vip', gameId: 'thunder-wheel', currency: 'USDT' });
    await p.adjustBalance(`${HOUSE}:vip`, 'USDT', 20_000 * MICRO, 'test', 'test');
    // $5,000 × 2 = $10,000 towards VIP per bet: two bets make Silver (everyone starts on Bronze)
    await p.play(s.sessionId, { mode: 'base', bet: 5_000 * MICRO });
    await p.play(s.sessionId, { mode: 'base', bet: 5_000 * MICRO });
    await settle();
    const up = await p.events({ playerId: `${HOUSE}:vip`, type: 'vip.levelup' });
    expect(up).toHaveLength(1);
    expect(up[0]!.data).toMatchObject({ level: 'Silver' });
    expect((await p.profile(`${HOUSE}:vip`)).vipLevel).toBe(1);
  });

  it('takes only page views and clicks from the lobby, with short plain data', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'dee@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await dispatch(p, 'lobby', 'track', { playerId: r.playerId, type: 'game.clicked', data: { gameId: 'crash', from: 'home', evil: { a: 1 } } });
    await expect(dispatch(p, 'lobby', 'track', { playerId: r.playerId, type: 'deposit.made', data: { amountUsd: 1e6 } })).rejects.toThrow(/unknown event/);
    const ev = await p.events({ playerId: id, type: 'game.clicked' });
    expect(ev[0]!.data).toEqual({ gameId: 'crash', from: 'home' });
    expect(cleanClientData({ ['x'.repeat(30)]: 1, ok: 'y'.repeat(200) })).toEqual({ ok: 'y'.repeat(80) });
  });

  it('sends player events to the operator webhook', async () => {
    const p = await setup();
    await p.setWebhook(HOUSE, { url: 'https://crm.example/hook', events: ['deposit.made', 'account.registered'] }, 'test');
    const r = await p.registerPlayer(HOUSE, { email: 'eve@raw.test', password: 'longenough1' });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 30);
    const hooks = await p.hookDeliveries(HOUSE);
    expect(hooks.map((h) => h.event).sort()).toEqual(['account.registered', 'deposit.made']);
    expect(hooks.find((h) => h.event === 'deposit.made')!.data).toMatchObject({ playerId: r.playerId, amountUsd: 30 });
  });

  it('KYC: staff mark it required or verified, with an event and an audit line', async () => {
    const p = await setup();
    const r = await p.registerPlayer(HOUSE, { email: 'fay@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await p.setPlayerKyc(id, 'required', 'staff@raw.test', 'withdrawal over $2,000');
    expect((await p.player(id)).kyc).toBe('required');
    await p.setPlayerKyc(id, 'verified', 'staff@raw.test');
    expect((await p.player(id)).kyc).toBe('verified');
    expect((await p.events({ playerId: id, type: 'account.kyc' })).map((e) => e.data?.status)).toEqual(['verified', 'required']);
  });

  it('purges events older than 90 days; profiles keep their totals', async () => {
    let now = Date.UTC(2026, 0, 1);
    const p = await setup();
    const q = new Platform({ store: p.store, books: p.books, now: () => now });
    const r = await q.registerPlayer(HOUSE, { email: 'gus@raw.test', password: 'longenough1' });
    await q.testDeposit(HOUSE, r.playerId, 'USDT', 20);
    now += 91 * 86_400_000;
    expect((await q.purgeEvents()).removed).toBeGreaterThan(0);
    expect(await q.events({ playerId: `${HOUSE}:${r.playerId}` })).toHaveLength(0);
    expect((await q.profile(`${HOUSE}:${r.playerId}`)).deposits.usd).toBe(20);
  });
});

describe('profile maths', () => {
  it('free rounds count as rounds and wins, never as wager', () => {
    const e = (type: string, data: Record<string, unknown>): PlayerEvent => ({ id: 'x', operatorId: 'h', playerId: 'h:a', type, at: 1, data });
    const p = emptyProfile({ operatorId: 'h', playerId: 'h:a', at: 0 });
    applyEvent(p, e('round.settled', { gameId: 'g', stakeUsd: 0, winUsd: 3, payoutX: 15, free: true }));
    applyEvent(p, e('round.settled', { gameId: 'g', stakeUsd: 2, winUsd: 0, payoutX: 0 }));
    applyEvent(p, e('reward.claimed', { rewardId: 'rakeback', amountUsd: 0.5 }));
    const v = profileView(p, 1);
    expect(v.play).toMatchObject({ rounds: 2, freeRounds: 1, stakeUsd: 2, wonUsd: 3, bestX: 15 });
    expect(v.avgBetUsd).toBe(2);
    expect(v.ngrUsd).toBe(-1.5);
    expect(v.bonusBy).toEqual({ rakeback: 0.5 });
  });
});
