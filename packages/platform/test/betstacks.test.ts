import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const G = (id: string, mechanic: string): GameEntry => ({
  id, name: id, studio: 'Raw Originals', mechanic, tags: ['originals'], grid: '—', volatility: 'variable', maxWinX: 10_000,
  rtpVariants: { '96': 0.99 }, url: `games/${id}/`, releasedAt: '2026-12-14', status: 'live', description: 'test',
});

async function setup() {
  let t = Date.UTC(2026, 11, 21, 15);
  const clock = { now: () => t, add: (ms: number) => (t += ms) };
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource(), now: clock.now });
  for (const [id, m] of [['coinflip', 'coinflip'], ['roulette', 'roulette'], ['blackjack', 'blackjack']] as const) await p.upsertGame(G(id, m));
  await p.createOperator({ id: HOUSE, name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
  const r = await p.registerPlayer(HOUSE, { email: 'st@raw.test', password: 'Testpass!2345xy', name: 'stacker', currency: 'USDT', test: true }, 'o');
  await p.adjustBalance(`${HOUSE}:${r.playerId}`, 'USDT', 500 * MICRO, 'open', 'o');
  return { p, store, clock, ext: r.playerId };
}

describe('Bet Stacks', () => {
  it('stacks picks on the team a player backs, and offers casino free bets claimed once a day', async () => {
    const { p, store, clock, ext } = await setup();
    const f = (await p.sportsBoard()).fixtures.find((x) => x.status === 'upcoming' && x.markets.some((m) => m.id === 'ml'))!;
    const o = f.markets.find((m) => m.id === 'ml')!.outcomes.find((x) => x.id.endsWith(':a'))!;
    await p.sportsPlace(HOUSE, ext, { currency: 'USDT', stake: 5, legs: [{ fid: f.id, mid: 'ml', side: 'a', price: o.price }] });
    const s = await p.betStack(HOUSE, ext);
    expect(s.picks.length).toBeGreaterThan(0);
    // their team's games come first, on their team
    const first = s.picks[0]!;
    expect(first.why).toBe('Your team');
    const ff = (await p.sportsBoard()).fixtures.find((x) => x.id === first.fid)!;
    expect([ff.home.name, ff.away.name]).toContain(f.away.name);
    expect(s.casino).toHaveLength(2);
    expect(s.casino.every((c) => ['coinflip', 'roulette', 'blackjack'].includes(c.gameId) && c.count === 10 && !c.claimed)).toBe(true);
    const got = await p.betStackClaim(HOUSE, ext, s.casino[0]!.id);
    expect(got.count).toBe(10);
    const g = (await store.get('freeRounds', got.grantId))!;
    expect(g).toMatchObject({ campaignId: 'bet-stacks', total: 10, gameIds: [s.casino[0]!.gameId] });
    // one a day: the second card can't be claimed, and the next stack says so
    await expect(p.betStackClaim(HOUSE, ext, s.casino[1]!.id)).rejects.toThrow(/today/);
    expect((await p.betStack(HOUSE, ext)).casino.every((c) => c.claimed || !c.count)).toBe(true);
    clock.add(25 * 3_600_000);
    // the next day: the game they had free bets on comes back as just the game, the others with an offer
    let s3 = await p.betStack(HOUSE, ext);
    for (let i = 0; i < 20 && !s3.casino.some((c) => c.gameId === got.gameId); i++) s3 = await p.betStack(HOUSE, ext);
    const same = s3.casino.find((c) => c.gameId === got.gameId)!;
    expect(same.id).toBeUndefined();
    expect(same.count).toBeUndefined();
    const other = s3.casino.find((c) => c.gameId !== got.gameId)!;
    expect(other.id).toBeTruthy();
    expect(other.claimed).toBeFalsy();
    // an offer can't be claimed by someone else
    const b = await p.registerPlayer(HOUSE, { email: 'b9@raw.test', password: 'Testpass!2345xy', name: 'bee', currency: 'USDT', test: true }, 'o');
    await expect(p.betStackClaim(HOUSE, b.playerId, other.id!)).rejects.toThrow(/gone/);
  });

  it('plays a Blackjack free bet hand: no stake taken, hit or stand only, the win paid', async () => {
    const { p, store, ext } = await setup();
    const g = await p.grantFreeRounds(HOUSE, { playerId: ext, campaignId: 'bet-stacks', gameIds: ['blackjack'], currency: 'USDT', bet: 1 * MICRO, count: 3 }, 'test');
    const sid = (await p.createSession({ operatorId: HOUSE, playerId: ext, gameId: 'blackjack', currency: 'USDT' })).sessionId;
    const before = (await p.playerBalance(`${HOUSE}:${ext}`, 'USDT')) as unknown as number;
    let v = (await p.bjStart(sid, { bet: 1 * MICRO, pp: MICRO, freeRoundId: g.id })) as { status: string; actions: string[]; free?: boolean; balance: number };
    expect(v.free).toBe(true);
    if (v.status === 'open') {
      expect(v.actions.every((a) => a === 'hit' || a === 'stand')).toBe(true);
      await expect(p.bjAct(sid, 'double')).rejects.toThrow();
      v = (await p.bjAct(sid, 'stand')) as typeof v;
    }
    expect(v.status).toBe('done');
    const r = (await store.list('rounds', {})).find((x) => x.freeRound?.grantId === g.id)!;
    expect(r.stake).toBe(1 * MICRO);
    const after = (await p.playerBalance(`${HOUSE}:${ext}`, 'USDT')) as unknown as number;
    expect(after).toBe(before + r.win);
    expect((await store.get('freeRounds', g.id))!).toMatchObject({ used: 1, won: r.win });
  });
});

describe('new feature announcements', () => {
  it('tells everyone once in the bell, and emails only when asked', async () => {
    const { p, ext } = await setup();
    const before = (await p.inbox(HOUSE, ext, 0)).rows;
    expect(before.some((m) => m.id === 'feature-bet-stacks')).toBe(false);
    const r = await p.announceFeature('bet-stacks', 'chris@test', {});
    expect(r.told).toBe(true);
    const after = (await p.inbox(HOUSE, ext, 0)).rows;
    expect(after.find((m) => m.id === 'feature-bet-stacks')?.link).toBe('view:betstacks');
    // a second press does nothing new
    expect((await p.announceFeature('bet-stacks', 'chris@test', {})).told).toBe(false);
    const v = await p.featuresView();
    expect(v.find((f) => f.id === 'bet-stacks')?.toldAt).toBeTruthy();
  });
});

describe('Bet Stacks for someone new', () => {
  it('leads with games they opened, then their country, and never more than three from one league', async () => {
    const { p, ext } = await setup();
    const fx = (await p.sportsBoard()).fixtures.filter((f) => f.status !== 'final' && f.markets.some((m) => m.id === 'ml' || m.id === '1x2'));
    const opened = fx[fx.length - 1]!;
    const s = await p.betStack(HOUSE, ext, { seen: [opened.id] });
    expect(s.picks[0]!.fid).toBe(opened.id);
    expect(s.picks[0]!.why).toBe('You looked at this');
    const per = new Map<string, number>();
    const byId = new Map(fx.map((f) => [f.id, f]));
    for (const k of s.picks) per.set(byId.get(k.fid)!.league, (per.get(byId.get(k.fid)!.league) ?? 0) + 1);
    expect(Math.max(...per.values())).toBeLessThanOrEqual(3);
    expect(s.picks.length).toBeGreaterThan(3);
  });
  it('never shows the same game twice, and waits an hour after a stack is finished', async () => {
    const { p, clock, ext } = await setup();
    const a = await p.betStack(HOUSE, ext);
    const b = await p.betStack(HOUSE, ext);
    expect(a.picks.length).toBeGreaterThan(0);
    const seen = new Set(a.picks.map((x) => x.fid));
    expect(b.picks.some((x) => seen.has(x.fid))).toBe(false);
    const { nextAt } = await p.betStackDone(HOUSE, ext);
    const wait = await p.betStack(HOUSE, ext);
    expect(wait.picks).toHaveLength(0);
    expect((wait as { nextAt?: number }).nextAt).toBe(nextAt);
    clock.add(3_600_000 + 1000);
    const c = await p.betStack(HOUSE, ext);
    expect((c as { nextAt?: number }).nextAt).toBeUndefined();
    expect(c.picks.some((x) => seen.has(x.fid) || b.picks.some((y) => y.fid === x.fid))).toBe(false);
  });
  it('is in every player’s bell from launch by itself (no button needed), for two weeks', async () => {
    const { p, clock, ext } = await setup();
    clock.add(Date.UTC(2026, 11, 23, 12) - Date.UTC(2026, 11, 21, 15));
    expect((await p.inbox(HOUSE, ext, 0)).rows.some((m) => m.id === 'feature-bet-stacks')).toBe(true);
    clock.add(15 * 86_400_000);
    expect((await p.inbox(HOUSE, ext, 0)).rows.some((m) => m.id === 'feature-bet-stacks')).toBe(false);
  });
});
