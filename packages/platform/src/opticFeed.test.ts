import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OpticFeed } from './opticFeed.js';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';
import { decOf } from './sportsPricing.js';

// real OpticOdds answers (NBA, 21 Dec 2026), trimmed: 12 games, and one game's Pinnacle lines plus some DraftKings props
const FX = JSON.parse(readFileSync(new URL('./__fixtures__/optic-nba-fixtures.json', import.meta.url), 'utf8')).data as Record<string, any>[];
const ODDS = JSON.parse(readFileSync(new URL('./__fixtures__/optic-nba-odds.json', import.meta.url), 'utf8')).data[0] as Record<string, any>;
const GAME = ODDS.id as string; // Knicks @ Cavaliers

/** a pretend OpticOdds: the sample files for every game (each game gets the sample game's odds), a grader we control */
function fakeOptic(grades: Record<string, string> = {}, results: Record<string, any> = {}) {
  const calls: string[] = [];
  const get = async (path: string, params: [string, string][]) => {
    calls.push(path);
    const p = (k: string) => params.filter(([x]) => x === k).map(([, v]) => v);
    if (path === '/leagues') return [];
    if (path === '/fixtures/active') return p('league')[0] === 'nba' ? FX : [];
    if (path === '/fixtures/odds') return p('fixture_id').map((id) => ({ ...ODDS, id, odds: ODDS.odds.filter((o: any) => !p('market').length || p('market').includes(o.market_id)) }));
    if (path === '/fixtures/results') return p('fixture_id').map((id) => results[id]).filter(Boolean);
    if (path === '/grader/odds') return [{ result: grades[`${p('market')[0]}|${p('name')[0]}`] ?? 'Pending' }];
    return [];
  };
  return { get, calls };
}

describe('the OpticOdds feed', () => {
  it('turns OpticOdds games and Pinnacle prices into our board: teams with logos, the three main lines, our margin', async () => {
    const now = Date.parse('2026-12-21T15:00:00Z');
    const o = fakeOptic();
    const feed = new OpticFeed(o.get, () => now);
    await feed.sync();
    const f = feed.fixture(GAME)!;
    expect(f).toBeTruthy();
    expect(f.league).toBe('nba');
    expect(f.home.name).toBe('Cleveland Cavaliers');
    expect(f.away.abbr).toBe('NYK');
    expect(f.home.logo).toMatch(/^https:\/\/cdn\.opticodds\.com\/team-logos\//);
    expect(f.status).toBe('upcoming');
    expect(f.markets.map((m) => m.id)).toEqual(['ml', 'spread', 'total']);
    const ml = f.markets[0]!;
    expect(ml.outcomes.map((x) => x.id)).toEqual(['ml:h', 'ml:a']);
    // Pinnacle had CLE -118 / NYK +105; ours carries a 4.5% margin instead of theirs
    const over = ml.outcomes.reduce((a, x) => a + 1 / decOf(x.price), 0);
    expect(over).toBeGreaterThan(1.03);
    expect(over).toBeLessThan(1.06);
    expect(f.chance[0]! + f.chance[1]!).toBeCloseTo(1, 5);
    expect(f.chance[0]).toBeGreaterThan(f.chance[1]!); // the Cavaliers are favourites
    // every pick knows its OpticOdds name, for the grader
    expect(JSON.parse(ml.outcomes[0]!.ref!)).toMatchObject({ m: 'Moneyline', n: 'Cleveland Cavaliers' });
    const spread = f.markets[1]!;
    expect(spread.outcomes[0]!.line).toBe(-(spread.outcomes[1]!.line ?? 0));
    expect(feed.fixtures().length).toBeGreaterThan(5);
  });

  it('a game page has every market: alternate lines, quarters and halves, team totals, player props', async () => {
    const now = Date.parse('2026-12-21T15:00:00Z');
    const o = fakeOptic();
    const feed = new OpticFeed(o.get, () => now);
    await feed.sync();
    feed.detail(GAME); // asks for the full markets…
    await feed.sync(); // …which the next pass fetches
    const d = feed.detail(GAME)!;
    const names = d.groups.map((g) => g.name);
    expect(names).toEqual(expect.arrayContaining(['Popular', 'Lines', 'Quarters', 'Team totals', 'Player props']));
    const props = d.groups.find((g) => g.id === 'props')!.markets;
    expect(props.some((m) => /Donovan Mitchell/.test(m.name))).toBe(true);
    const ids = new Set<string>();
    for (const g of d.groups) for (const m of g.markets) for (const x of m.outcomes) {
      expect(x.id.split(':').length).toBe(2);
      expect(x.id).not.toContain('|');
      if (g.id !== 'popular') expect(ids.has(x.id)).toBe(false);
      ids.add(x.id);
    }
  });

  it('places a real-balance bet on an OpticOdds price and settles it from the grader', async () => {
    let now = Date.parse('2026-12-21T15:00:00Z');
    const grades: Record<string, string> = {};
    const results: Record<string, any> = {};
    const o = fakeOptic(grades, results);
    const fetchFake = (async (url: string) => {
      const u = new URL(url);
      const params = [...u.searchParams.entries()] as [string, string][];
      const data = await o.get(u.pathname.replace('/api/v3', ''), params);
      return new Response(JSON.stringify({ data: u.pathname.endsWith('/grader/odds') ? data[0] : data }), { status: 200 });
    }) as unknown as typeof fetch;
    const p = new Platform({ store: new MemoryStore(), now: () => now, fetch: fetchFake, opticOdds: { key: 'test-key' } } as never);
    await p.createOperator({ id: 'house', name: 'House', walletMode: 'internal', currencies: ['USDT'] } as never, 'test');
    const r = await p.registerPlayer('house', { email: 'tester@raw.test', password: 'Testpass!2345xy', name: 'tester', currency: 'USDT', test: true }, 'o');
    await p.adjustBalance(`house:${r.playerId}`, 'USDT', 100e6, 'x', 'o');
    const start = (await p.playerBalance(`house:${r.playerId}`, 'USDT')) as unknown as number;
    await p.runJob('sports');
    const board = await p.sportsBoard();
    expect(board.source).toBe('optic');
    const f = board.fixtures.find((x) => x.id === GAME)!;
    const pick = f.markets[0]!.outcomes[0]!;
    const placed = await p.sportsPlace('house', r.playerId, { stake: 10, accept: 'any', legs: [{ fid: GAME, mid: 'ml', side: 'h', price: pick.price }] });
    expect(placed.placed).toBe(true);
    // a player prop from the game page
    p.sportsEvent(GAME);
    await p.runJob('sports');
    const ev = await p.sportsEvent(GAME);
    const prop = ev.detail!.groups.find((g) => g.id === 'props')!.markets[0]!;
    const [pmid, pside] = prop.outcomes[0]!.id.split(':');
    const placed2 = await p.sportsPlace('house', r.playerId, { stake: 5, accept: 'any', legs: [{ fid: GAME, mid: pmid, side: pside, price: prop.outcomes[0]!.price }] });
    expect(placed2.placed).toBe(true);
    expect((await p.playerBalance(`house:${r.playerId}`, 'USDT')) as unknown as number).toBe(start - 15e6);
    // the game ends; the grader says the moneyline won and the prop lost
    now = Date.parse('2026-12-22T04:00:00Z');
    results[GAME] = { fixture: { id: GAME, status: 'completed', is_live: false }, scores: { home: { total: 112 }, away: { total: 104 } } };
    const pr = JSON.parse(prop.outcomes[0]!.ref!);
    grades[`Moneyline|Cleveland Cavaliers`] = 'Won';
    grades[`${pr.m}|${pr.n}`] = 'Lost';
    await p.runJob('sports');
    const mine = await p.sportsMyBets('house', r.playerId);
    const ml = mine.find((b) => b.legs[0]!.mid === 'ml')!;
    const pb = mine.find((b) => b.legs[0]!.mid === pmid)!;
    expect(ml.status).toBe('won');
    expect(pb.status).toBe('lost');
    expect((await p.playerBalance(`house:${r.playerId}`, 'USDT')) as unknown as number).toBe(start - 15e6 + Math.round(10e6 * decOf(placed.placed ? placed.bet.legs[0]!.price : 0)));
  });
});
