import { describe, expect, it } from 'vitest';
import { SportsTicker, type TickLeg } from '../src/sportsTicker.js';

const leg = (fid: string, side = 'h', dec = 2): TickLeg => ({ fid, mid: 'ml', side, match: `Game ${fid}`, label: side === 'h' ? 'Home' : 'Away', market: 'Moneyline', sport: 'soccer', start: 0, dec, live: false });
let n = 0;
const bet = (player: string, stakeUsd: number, legs: TickLeg[], at: number) => {
  const dec = legs.reduce((a, l) => a * l.dec, 1);
  return { id: `b${++n}`, at, playerId: player, player, stakeUsd, liabUsd: stakeUsd * (dec - 1), dec, legs, status: 'open' as const };
};
const ctx = (player: string, ageH = 1000, maxStakeUsd = 10_000) => ({ player, accountAgeMs: ageH * 3600_000, maxStakeUsd });

describe('bet ticker', () => {
  it('flags big bets, new accounts and bets at the player’s limit, and raises one alert per player', () => {
    let now = 1_000_000;
    const t = new SportsTicker(() => now);
    const a = t.add(bet('ann', 1500, [leg('f1')], now), ctx('ann'));
    expect(a.flags.map((f) => f.code)).toEqual(['big']);
    const b = t.add(bet('bob', 300, [leg('f2')], now), ctx('bob', 2));
    expect(b.flags.map((f) => f.code)).toContain('new');
    const c = t.add(bet('cat', 100, [leg('f3')], now), ctx('cat', 1000, 100));
    expect(c.flags.map((f) => f.code)).toContain('max');
    now += 1000;
    t.add(bet('ann', 2000, [leg('f4')], now), ctx('ann'));
    const big = t.view().alerts.filter((x) => x.code === 'big');
    expect(big).toHaveLength(1);
    expect(big[0]!.count).toBe(2);
  });

  it('spots steam: many players on one pick within 10 minutes', () => {
    const now = 5_000_000;
    const t = new SportsTicker(() => now);
    for (const p of ['p1', 'p2', 'p3', 'p4']) expect(t.add(bet(p, 20, [leg('g', 'a')], now), ctx(p)).flags.some((f) => f.code === 'steam')).toBe(false);
    const fifth = t.add(bet('p5', 20, [leg('g', 'a')], now), ctx('p5'));
    expect(fifth.flags.some((f) => f.code === 'steam')).toBe(true);
    expect(t.view().alerts.some((x) => x.code === 'steam')).toBe(true);
  });

  it('keeps open liability by game and pick, and takes it off when bets settle', () => {
    const now = 9_000_000;
    const t = new SportsTicker(() => now);
    const s = t.add(bet('a', 100, [leg('x', 'h', 3)], now), ctx('a'));
    t.add(bet('b', 50, [leg('x', 'h', 2), leg('y', 'a', 2)], now), ctx('b'));
    let v = t.view();
    expect(v.open.bets).toBe(2);
    expect(v.open.liability).toBe(200 + 150);
    expect(v.games.find((g) => g.fid === 'x')!.liab).toBe(350);
    const pick = v.picks.find((p) => p.key === 'x|ml:h')!;
    expect(pick.singles).toBe(200);
    expect(pick.parlays).toBe(150);
    t.settle(s.id, 'lost', 0);
    v = t.view();
    expect(v.open.bets).toBe(1);
    expect(v.games.find((g) => g.fid === 'x')!.liab).toBe(150);
  });

  it('flags a game over the liability line once, as one alert', () => {
    const now = 1e7;
    const t = new SportsTicker(() => now);
    t.rules = { ...t.rules, exposureUsd: 1000 };
    t.add(bet('a', 600, [leg('z', 'h', 2)], now), ctx('a'));
    t.add(bet('b', 600, [leg('z', 'h', 2)], now), ctx('b'));
    const ex = t.view().alerts.filter((x) => x.code === 'exposure');
    expect(ex).toHaveLength(1);
    expect(t.view().games[0]!.over).toBe(true);
  });

  it('calls a player sharp from their record, and from beating the market', () => {
    const now = 2e7;
    const t = new SportsTicker(() => now);
    t.seedPlayer('pro', { bets: 30, stakeSum: 3000, settled: 25, settledStake: 2500, returned: 2800 });
    expect(t.add(bet('pro', 100, [leg('m')], now), ctx('pro')).flags.some((f) => f.code === 'sharp')).toBe(true);
    t.seedPlayer('eye', { beatChecked: 12, beat: 9 });
    expect(t.add(bet('eye', 100, [leg('m2')], now), ctx('eye')).flags.find((f) => f.code === 'sharp')!.text).toMatch(/Beats the market 75%/);
  });

  it('sends only what’s new, newest first, at most the limit, and says how many more there were', () => {
    const now = 3e7;
    const t = new SportsTicker(() => now);
    for (let i = 0; i < 300; i++) t.add(bet('p' + (i % 40), 5 + i, [leg('q' + i)], now), ctx('p' + (i % 40)));
    const v = t.view({ limit: 50 });
    expect(v.bets).toHaveLength(50);
    expect(v.bets[0]!.seq).toBe(300);
    expect(v.more).toBe(250);
    const next = t.view({ since: v.seq });
    expect(next.bets).toHaveLength(0);
    expect(t.view({ minUsd: 300 }).bets.every((b) => b.stakeUsd >= 300)).toBe(true);
    expect(v.rate.betsPerMin).toBeCloseTo(60, 5);
  });

  it('stays bounded under volume: 100,000 bets keep the ticker at 5,000 rows and the view fast', () => {
    let now = 4e7;
    const t = new SportsTicker(() => now);
    const t0 = performance.now();
    for (let i = 0; i < 100_000; i++) {
      now += 50;
      const b = t.add(bet('p' + (i % 5000), 10, [leg('f' + (i % 300), i % 2 ? 'h' : 'a')], now), ctx('p' + (i % 5000)));
      if (i % 3 === 0) t.settle(b.id, 'lost', 0);
    }
    const added = performance.now() - t0;
    const v0 = performance.now();
    const v = t.view({ since: t.lastSeq - 1000, limit: 80 });
    const viewed = performance.now() - v0;
    expect(v.bets).toHaveLength(80);
    expect(added).toBeLessThan(15_000);
    expect(viewed).toBeLessThan(250);
  }, 30_000);
});

describe('bet ticker through the platform', () => {
  it('serves an empty ticker, and saves alert thresholds into the ticker at once', async () => {
    const { Platform } = await import('../src/platform.js');
    const { MemoryStore } = await import('../src/store.js');
    const { DemoBookSource } = await import('../src/books.js');
    const { HOUSE } = await import('../src/dispatch.js');
    const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource() });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
    const v = await p.sportsTicker({});
    expect(v.bets).toEqual([]);
    expect(v.open.bets).toBe(0);
    await p.setSportsRules({ ticker: { bigUsd: 500, sharpRoi: 0.1 } }, 'boss');
    expect((await p.sportsRules()).ticker.bigUsd).toBe(500);
    expect(p.ticker.rules.bigUsd).toBe(500);
    expect(p.ticker.rules.sharpRoi).toBe(0.1);
    await expect(p.setSportsRules({ ticker: { steamPlayers: 1 } }, 'boss')).rejects.toThrow(/2 to 1000/);
  });
});
