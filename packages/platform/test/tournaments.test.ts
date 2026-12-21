import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { PAYOUT, field, poolUsd, schedule, tourById } from '../src/tournaments.js';
import { racePrize } from '../src/race.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT = (id: string): GameEntry => ({
  id, name: id, studio: 'Raw Studio', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000,
  rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test',
});

async function setup(now: () => number, demoField = false) {
  const b = new DemoBookSource();
  const book = (payout: number) => ({ cost: 1, rtp: payout, books: [{ id: 1, payout, tags: [], events: [] }], weights: [1] });
  b.add('thunder-wheel', '96', { base: book(3) }); // every spin pays 3×: an easy winner
  b.add('lantern-lode', '96', { base: book(0) });
  const p = new Platform({ store: new MemoryStore(), books: b, now });
  await p.upsertGame(SLOT('thunder-wheel'));
  await p.upsertGame(SLOT('lantern-lode'));
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'thunder-wheel', currency: 'USDT' });
  await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'thunder-wheel', currency: 'USDT' });
  await p.adjustBalance(`${HOUSE}:ann`, 'USDT', 100 * MICRO, 'test', 'test');
  await p.adjustBalance(`${HOUSE}:bob`, 'USDT', 100 * MICRO, 'test', 'test');
  if (!demoField) await p.updateSettings({ demoTournaments: false }, 'test');
  return p;
}

describe('tournament schedule', () => {
  it('always has one running or next up per template, with a pool and payouts that add up', () => {
    const now = Date.UTC(2026, 11, 17, 9, 10);
    const s = schedule(now);
    expect(s.some((t) => t.state === 'live')).toBe(true);
    for (const t of s) expect(tourById(t.id, now)?.startsAt).toBe(t.startsAt);
    expect(PAYOUT.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    const cash = s.find((t) => t.kind === 'cash')!;
    expect(poolUsd(cash, 1)).toBe(cash.guaranteeUsd);
    expect(poolUsd(cash, 1000)).toBe(Math.floor(1000 * cash.entryUsd * 0.9));
  });
  it('the demo field is the same for everyone at the same moment', () => {
    const now = Date.UTC(2026, 11, 17, 9, 10);
    const t = schedule(now).find((x) => x.state === 'live')!;
    expect(field(t, now)).toEqual(field(t, now));
    expect(field(t, now).length).toBeGreaterThan(10);
  });
});

describe('tournaments', () => {
  it('cash entry buys a stack; play moves the board; the winner is paid at the end', async () => {
    // Power Monger Sprint runs 00:30-02:00 UTC every 3 hours; this is 00:40
    let now = Date.UTC(2026, 11, 17, 0, 40);
    const p = await setup(() => now);
    const t = (await p.tournaments(HOUSE, 'ann', 'USDT')).find((x) => x.key === 'power-sprint' && x.state === 'live')!;
    expect(t).toBeTruthy();
    const j = await p.tournamentJoin(HOUSE, 'ann', 'USDT', t.id);
    expect(j.balance).toBe(1095 * MICRO); // $1,000 starting balance + $100, less the $5 fee
    await expect(p.tournamentJoin(HOUSE, 'ann', 'USDT', t.id)).rejects.toThrow();
    await p.tournamentJoin(HOUSE, 'bob', 'USDT', t.id);
    await expect(p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'lantern-lode')).rejects.toThrow(); // not in this tournament
    const s = await p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'thunder-wheel');
    expect(s.credits).toBe(1000);
    for (let i = 0; i < 3; i++) await p.play(s.sessionId, { mode: 'base', bet: 10 * MICRO }); // +20 each
    // relaunching moves the stack to the new session; the old one stops working
    const s2 = await p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'thunder-wheel');
    expect(s2.credits).toBe(1060);
    await expect(p.play(s.sessionId, { mode: 'base', bet: 10 * MICRO })).rejects.toThrow();
    // credits never touch the real balance
    expect((await p.vip(HOUSE, 'ann', 'USDT')).wageredUsd).toBe(0);
    const live = await p.tournament(HOUSE, 'ann', 'USDT', t.id);
    expect(live.board[0]!.name).toBe('You');
    expect(live.me!.profit).toBe(60);
    // after the end: ann wins 30% of the $150 guarantee, once
    now = Date.UTC(2026, 11, 17, 2, 5);
    await expect(p.play(s2.sessionId, { mode: 'base', bet: 10 * MICRO })).rejects.toThrow();
    const done = await p.tournament(HOUSE, 'ann', 'USDT', t.id);
    expect(done.state).toBe('finished');
    expect(done.me!.settledPrizeUsd).toBe(45);
    await p.tournament(HOUSE, 'ann', 'USDT', t.id);
    const txs = await p.myTransactions(HOUSE, 'ann');
    expect(txs.filter((x) => x.note === `tournament-prize:${t.id}`)).toHaveLength(1);
  });
  it('pays the prize by itself once it ends, tells the winner, and shows on their timeline', async () => {
    let now = Date.UTC(2026, 11, 17, 0, 40);
    const p = await setup(() => now);
    const t = (await p.tournaments(HOUSE, 'ann', 'USDT')).find((x) => x.key === 'power-sprint' && x.state === 'live')!;
    await p.tournamentJoin(HOUSE, 'ann', 'USDT', t.id);
    await p.tournamentJoin(HOUSE, 'bob', 'USDT', t.id);
    const s = await p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'thunder-wheel');
    for (let i = 0; i < 3; i++) await p.play(s.sessionId, { mode: 'base', bet: 10 * MICRO });
    // it ends while everyone is away: nobody opens the page, the reminders job settles it
    now = Date.UTC(2026, 11, 17, 2, 5);
    const job = (await p.runJob('reminders')) as { result?: { settled?: number } };
    expect(job.result?.settled ?? 0).toBeGreaterThanOrEqual(1);
    const txs = await p.myTransactions(HOUSE, 'ann');
    const prize = txs.find((x) => x.note === `tournament-prize:${t.id}`)!;
    expect(prize.label).toBe('Tournament prize');
    expect(prize.detail).toBe(t.name);
    // running again pays nothing more
    await p.runJob('reminders');
    expect((await p.myTransactions(HOUSE, 'ann')).filter((x) => x.note === `tournament-prize:${t.id}`)).toHaveLength(1);
    // the bell: a win for ann, a finish for bob
    const inbox = (await p.inbox(HOUSE, 'ann', 0)).rows;
    expect(inbox.some((m) => m.kind === 'tour' && /You won \$45\.00/.test(m.title))).toBe(true);
    expect((await p.inbox(HOUSE, 'bob', 0)).rows.some((m) => m.kind === 'tour')).toBe(true);
    // Player 360: the entry, the finish and the prize money are all on the timeline, findable by name
    const tl = await p.playerTimeline(`${HOUSE}:ann`, { q: t.name });
    const labels = tl.rows.map((r) => r.e?.type ?? r.label);
    expect(labels).toContain('tour.joined');
    expect(labels).toContain('tour.finished');
    expect(labels).toContain('Tournament prize');
    expect(labels).toContain('Tournament entry');
    expect(labels).toContain('Notification');
    // rounds stay out unless asked for
    expect(tl.rows.some((r) => r.e?.type === 'round.settled')).toBe(false);
    const p360 = await p.player360(`${HOUSE}:ann`);
    expect(p360.tours[0]).toMatchObject({ id: t.id, rank: 1, prizeUsd: 45 });
    expect(p360.moneyTxs.some((x) => x.label === 'Tournament entry')).toBe(true);
  });
  it('rebuys: only when out of credits, limited, paid, and fair on the board', async () => {
    const now = Date.UTC(2026, 11, 17, 0, 40);
    const p = await setup(() => now);
    const t = (await p.tournaments(HOUSE, 'ann', 'USDT')).find((x) => x.key === 'power-sprint' && x.state === 'live')!;
    expect(t.rebuys).toBe(2);
    await p.tournamentJoin(HOUSE, 'ann', 'USDT', t.id);
    const s = await p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'thunder-wheel');
    await expect(p.tournamentRebuy(HOUSE, 'ann', 'USDT', t.id)).rejects.toThrow(); // still has credits
    // bust the stack
    const store = (p as unknown as { store: { get(c: string, id: string): Promise<{ funBalance: number }>; put(c: string, v: unknown): Promise<void> } }).store;
    const bust = async (id: string) => store.put('sessions', { ...(await store.get('sessions', id)), funBalance: 0 });
    await bust(s.sessionId);
    const out = await p.tournament(HOUSE, 'ann', 'USDT', t.id);
    expect(out.me!.out).toBe(true);
    expect(out.me!.canRebuy).toBe(true);
    const before = (await p.tournaments(HOUSE, 'ann', 'USDT')).find((x) => x.id === t.id)!.poolUsd;
    const r = await p.tournamentRebuy(HOUSE, 'ann', 'USDT', t.id);
    expect(r.credits).toBe(1000);
    expect(r.rebuysLeft).toBe(1);
    expect(r.balance).toBe(1090 * MICRO); // two $5 buy-ins
    const after = await p.tournament(HOUSE, 'ann', 'USDT', t.id);
    expect(after.me!.profit).toBe(-1000); // 1,000 credits now against 2,000 received
    expect(after.poolUsd).toBeGreaterThanOrEqual(before);
    // the second and last rebuy, then no more
    const s2 = await p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'thunder-wheel');
    await bust(s2.sessionId);
    await p.tournamentRebuy(HOUSE, 'ann', 'USDT', t.id);
    const s3 = await p.tournamentLaunch(HOUSE, 'ann', 'USDT', t.id, 'thunder-wheel');
    await bust(s3.sessionId);
    const last = await p.tournament(HOUSE, 'ann', 'USDT', t.id);
    expect(last.me!.canRebuy).toBe(false);
    await expect(p.tournamentRebuy(HOUSE, 'ann', 'USDT', t.id)).rejects.toThrow();
  });
  it('freerolls are free', async () => {
    const now = Date.UTC(2026, 11, 17, 0, 20); // Hourly Freeroll 00:00-01:00
    const p = await setup(() => now);
    const t = (await p.tournaments(HOUSE, 'ann', 'USDT')).find((x) => x.key === 'hourly-freeroll' && x.state === 'live')!;
    const j = await p.tournamentJoin(HOUSE, 'ann', 'USDT', t.id);
    expect(j.balance).toBeUndefined();
    expect(j.credits).toBe(500);
  });
});

describe('daily race', () => {
  it('ranks by the day’s wager; yesterday’s prize is claimed once from Rewards', async () => {
    let now = Date.UTC(2026, 11, 16, 15);
    const p = await setup(() => now);
    const s = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'lantern-lode', currency: 'USDT' });
    for (let i = 0; i < 4; i++) await p.play(s.sessionId, { mode: 'base', bet: 5 * MICRO });
    const r = await p.race(HOUSE, 'ann', 'USDT');
    expect(r.me.wageredUsd).toBe(20);
    expect(r.me.rank).toBe(1); // no simulated field in this test
    expect(r.board[0]!.name).toBe('You');
    expect(racePrize(1)).toBeGreaterThan(racePrize(2));
    expect(racePrize(251)).toBe(0);
    let total = 0;
    for (let k = 1; k <= 250; k++) total += racePrize(k);
    expect(total).toBeLessThanOrEqual(25_000);
    expect(total).toBeGreaterThan(24_990);
    // next day: yesterday's 1st place prize waits in Rewards
    now += 86_400_000;
    const rw = (await p.rewards(HOUSE, 'ann', 'USDT')).find((x) => x.id === 'race')!;
    expect(rw.amount).toBe(Math.round(racePrize(1) * MICRO));
    await p.claimReward(HOUSE, 'ann', 'USDT', 'race');
    expect((await p.rewards(HOUSE, 'ann', 'USDT')).find((x) => x.id === 'race')!.amount).toBe(0);
    await expect(p.claimReward(HOUSE, 'ann', 'USDT', 'race')).rejects.toThrow();
  });
});

describe('activity feed', () => {
  it('shows real-money rounds to everyone, your own in My Bets, big ones in High Rollers', async () => {
    let now = Date.UTC(2026, 11, 16, 15);
    const p = await setup(() => now);
    const s = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'thunder-wheel', currency: 'USDT' });
    await p.play(s.sessionId, { mode: 'base', bet: 2 * MICRO });
    now += 1000;
    await p.play(s.sessionId, { mode: 'base', bet: 150 * MICRO });
    now += 1000;
    const fun = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'thunder-wheel', currency: 'USDT', mode: 'fun' });
    await p.play(fun.sessionId, { mode: 'base', bet: 1 * MICRO });
    const all = await p.feed(HOUSE, 'bob', 'all', 10);
    expect(all).toHaveLength(2); // the fun round isn't in everyone's feed
    expect(all[0]!.user).toBe('ann');
    expect(all[0]!.payout).toBe(300 * MICRO); // 3× on 150: +300 net
    expect(await p.feed(HOUSE, 'bob', 'high', 10)).toHaveLength(1);
    const mine = await p.feed(HOUSE, 'ann', 'mine', 10);
    expect(mine).toHaveLength(3);
    expect(mine[0]!.user).toBe('You');
  });
});

describe('players list views', () => {
  it('sorts winners, players having a hard time, and the most valuable', async () => {
    const now = Date.UTC(2026, 11, 17, 0, 40);
    const p = await setup(() => now);
    // ann wins on every spin; bob loses on every spin
    const a = await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'thunder-wheel', currency: 'USDT', playMode: 'real' } as never);
    const b = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'lantern-lode', currency: 'USDT', playMode: 'real' } as never);
    for (let i = 0; i < 3; i++) {
      await p.play((a as { sessionId: string }).sessionId, { mode: 'base', bet: 5 * MICRO });
      await p.play((b as { sessionId: string }).sessionId, { mode: 'base', bet: 20 * MICRO });
    }
    const win = await p.playersBoard({ view: 'winning' });
    expect(win.rows.map((r) => r.player.externalId)).toEqual(['ann']);
    const hard = await p.playersBoard({ view: 'struggling' });
    expect(hard.rows[0]!.player.externalId).toBe('bob');
    expect(hard.rows[0]!.stats.lost7Usd).toBe(60);
    expect(hard.rows[0]!.stats.trend.reduce((x, y) => x + y, 0)).toBe(60);
    // a small loss isn't a heavy one
    expect(hard.rows.map((r) => r.player.externalId)).not.toContain('ann');
    const val = await p.playersBoard({ view: 'valuable' });
    expect(val.rows[0]!.player.externalId).toBe('bob');
    expect(val.counts.recent).toBe(2);
  });
});
