import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT = (id: string): GameEntry => ({
  id, name: id, studio: 'Raw Studio', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000,
  rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test',
});

async function setup(clock: { t: number }) {
  const b = new DemoBookSource();
  b.add('thunder-wheel', '96', { base: { cost: 1, rtp: 0.5, books: [{ id: 1, payout: 0.5, tags: [], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b, now: () => clock.t });
  await p.upsertGame(SLOT('thunder-wheel'));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updateSettings({ testDeposits: true, showOtp: true }, 'test');
  return p;
}

describe('live: who is on the site, and the money today', () => {
  it('shows a player while their page pings, with where they are and how the visit is going, then drops them', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 50);
    await dispatch(p, 'lobby', 'ping', { playerId: r.playerId, data: { view: 'slots', device: 'phone' } });
    clock.t += 30_000;
    const s = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    for (let i = 0; i < 4; i++) await p.play(s.sessionId, { mode: 'base', bet: 2 * MICRO });
    await dispatch(p, 'lobby', 'ping', { playerId: r.playerId, data: { view: 'slots', gameId: 'thunder-wheel', device: 'phone' } });
    let live = await p.liveNow();
    expect(live.players).toHaveLength(1);
    const w = live.players[0]!;
    expect(w).toMatchObject({ gameId: 'thunder-wheel', device: 'phone', since: Date.parse('2026-12-18T10:00:00Z') });
    expect(w.visit).toEqual({ rounds: 4, stakeUsd: 8, winUsd: 4 });
    expect(w.last?.type).toBe('round.settled');
    // the ping never goes into the event stream
    expect((await p.events({ playerId: `${HOUSE}:${r.playerId}` })).some((e) => (e.type as string) === 'ping')).toBe(false);
    // gone for three minutes: no longer on the site
    clock.t += 180_000;
    live = await p.liveNow();
    expect(live.players).toHaveLength(0);
    // unknown players are ignored
    expect(await dispatch(p, 'lobby', 'ping', { playerId: 'nobody', data: {} })).toEqual({ ok: false });
  });

  it('counts everyone on, and pages, searches and sorts the list without reading every player', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await p.registerPlayer(HOUSE, { email: `p${i}@raw.test`, password: 'longenough1' });
      ids.push(r.playerId);
      await p.testDeposit(HOUSE, r.playerId, 'USDT', 50);
      await dispatch(p, 'lobby', 'ping', { playerId: r.playerId, data: { view: i % 2 ? 'slots' : 'promos', gameId: i < 3 ? 'thunder-wheel' : undefined, device: i < 4 ? 'phone' : 'desktop' } });
    }
    // the fourth player bets the most this visit
    const s = await p.createSession({ operatorId: HOUSE, playerId: ids[3]!, gameId: 'thunder-wheel', currency: 'USDT' });
    for (let i = 0; i < 3; i++) await p.play(s.sessionId, { mode: 'base', bet: 5 * MICRO });
    const live = await p.liveNow({ limit: 3 });
    expect(live.counts).toMatchObject({ all: 7, playing: 3, browsing: 4, phone: 4, desktop: 3, accounts: 7, stakeUsd: 15 });
    expect(live.total).toBe(7);
    expect(live.players).toHaveLength(3);
    expect(live.players[0]!.visit).toEqual({ rounds: 3, stakeUsd: 15, winUsd: 7.5 });
    expect(live.games).toEqual([['thunder-wheel', 3]]);
    const page2 = await p.liveNow({ limit: 3, offset: 3 });
    expect(page2.players.map((x) => x.id)).not.toContain(live.players[0]!.id);
    expect((await p.liveNow({ filter: 'playing' })).total).toBe(3);
    expect((await p.liveNow({ filter: 'phone' })).total).toBe(4);
    const name = live.players[1]!.name;
    expect((await p.liveNow({ q: name.slice(0, 6) })).players.map((x) => x.name)).toContain(name);
  });

  it('adds up today so far against the same point yesterday, and the last hour a minute at a time', async () => {
    const clock = { t: Date.parse('2026-12-17T09:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'bob@raw.test', password: 'longenough1' });
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 100);
    const s1 = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    await p.play(s1.sessionId, { mode: 'base', bet: 10 * MICRO }); // yesterday: $10 staked, $5 back
    clock.t = Date.parse('2026-12-18T09:30:00Z');
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 40);
    const s2 = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    for (let i = 0; i < 3; i++) await p.play(s2.sessionId, { mode: 'base', bet: 4 * MICRO }); // today: $12 staked, $6 back
    clock.t += 60_000;
    const m = await p.liveMoney();
    expect(m.today).toMatchObject({ stake: 12, win: 6, ggr: 6, deposits: 40, depositCount: 1, players: 1, rounds: 3 });
    expect(m.yesterday).toMatchObject({ stake: 10, ggr: 5, deposits: 100, depositCount: 1 });
    expect(m.today.ngr).toBeCloseTo(m.today.ggr - m.today.bonuses, 2);
    expect(m.minutes).toHaveLength(60);
    expect(m.minutes.reduce((a, x) => a + x.ggr, 0)).toBe(6);
    expect(m.minutes.at(-2)!.rounds).toBe(3);
  });
});

describe('game ranks for lobby rows', () => {
  it('orders games by 7-day turnover and by GGR, and gives out ids only', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    await p.upsertGame(SLOT('other'));
    const now = '2026-12-18';
    await p.store.put('stats', { id: `${now}|house|thunder-wheel|USDT`, day: now, operatorId: 'house', gameId: 'thunder-wheel', currency: 'USDT', rounds: 10, stake: 1000 * MICRO, win: 990 * MICRO, expected: 0, features: 0, bonusBuys: 0, players: [], bigWins: 0 });
    await p.store.put('stats', { id: `${now}|house|other|USDT`, day: now, operatorId: 'house', gameId: 'other', currency: 'USDT', rounds: 10, stake: 200 * MICRO, win: 100 * MICRO, expected: 0, features: 0, bonusBuys: 0, players: [], bigWins: 0 });
    const r = await dispatch(p, 'lobby', 'gameRanks', {});
    expect(r).toEqual({ wagered: ['thunder-wheel', 'other'], ggr: ['other', 'thunder-wheel'] });
  });
});

describe('PAR sheets on the operator API', () => {
  it('serves a game’s sheet and the summary, only for games the operator has', async () => {
    const { operatorApi } = await import('../src/operatorApi.js');
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    p.setParSheets({ generatedAt: '2026-12-17', games: [
      { id: 'thunder-wheel', name: 'Power Monger', kind: 'slot', maxWinX: 5000, modes: [{ mode: 'base', declaredRtp: 0.96, exact: { rtp: 0.96, hitRate: 0.2886 }, volatility: 'very high', mc: { rounds: 4_000_000, pass: true } }] },
      { id: 'not-mine', name: 'Other', modes: [] },
    ] });
    const op = await p.operator(HOUSE);
    const one = (await operatorApi(p, op, { method: 'GET', path: '/v1/games/thunder-wheel/par', query: new URLSearchParams() })) as { par: { name: string; generatedAt: string } };
    expect(one.par).toMatchObject({ name: 'Power Monger', generatedAt: '2026-12-17' });
    const all = (await operatorApi(p, op, { method: 'GET', path: '/v1/par', query: new URLSearchParams() })) as { games: { id: string; modes: { rtp: number; pass: boolean }[] }[] };
    expect(all.games.map((g) => g.id)).toEqual(['thunder-wheel']);
    expect(all.games[0]!.modes[0]).toMatchObject({ rtp: 0.96, pass: true });
    await expect(operatorApi(p, op, { method: 'GET', path: '/v1/games/not-mine/par', query: new URLSearchParams() })).rejects.toThrow();
  });
});

describe('staff refunds', () => {
  it('gives a bet back once, logged, and shows who shares a device in Player 360', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'cat@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await p.testDeposit(HOUSE, r.playerId, 'USDT', 20);
    const s = await p.createSession({ operatorId: HOUSE, playerId: r.playerId, gameId: 'thunder-wheel', currency: 'USDT' });
    await p.play(s.sessionId, { mode: 'base', bet: 4 * MICRO });
    const before = await p.playerBalance(id);
    const d = await p.player360(id);
    const bet = d.txs.find((t) => t.type === 'bet')!;
    await expect(p.refundTx(id, bet.id, '', 'staff@raw.test')).rejects.toThrow(/why/);
    await p.refundTx(id, bet.id, 'game froze', 'staff@raw.test');
    expect(await p.playerBalance(id)).toBe(before + 4 * MICRO);
    await expect(p.refundTx(id, bet.id, 'again', 'staff@raw.test')).rejects.toThrow(/Already refunded/);
    const after = await p.player360(id);
    expect(after.refunded).toContain(bet.id);
    expect(after.flags).toMatchObject({ sharedDevice: false, rainPaused: false, sharedWith: [] });
    expect(after.audit.some((a) => a.action === 'wallet.refund')).toBe(true);
  });
});
