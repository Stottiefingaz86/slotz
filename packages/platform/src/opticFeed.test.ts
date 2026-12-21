import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OpticFeed, thinHist } from './opticFeed.js';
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

  it('saves a light copy of a long history: first and newest points kept, the rest sampled', () => {
    const h = Array.from({ length: 1500 }, (_, i) => ({ t: i * 1000, p: [0.123456 + i / 1e5, 0.876544 - i / 1e5] }));
    const out = thinHist(h);
    expect(out.length).toBeLessThanOrEqual(300);
    expect(out[0]!.t).toBe(0);
    expect(out[out.length - 1]!.t).toBe(1499 * 1000);
    expect(out.every((x, i) => i === 0 || x.t > out[i - 1]!.t)).toBe(true);
    expect(out[0]!.p[0]).toBe(0.1235);
    expect(thinHist(h.slice(0, 10)).length).toBe(10);
  });
  it('keeps each game\'s price history across a restart (Top movers and the charts)', async () => {
    let now = Date.parse('2026-12-21T15:00:00Z');
    const o = fakeOptic();
    const saved = new Map<string, any[]>();
    const keep = { load: async () => [...saved].map(([id, h]) => ({ id, h })), save: async (id: string, h: any[]) => void saved.set(id, h.slice()) };
    const a = new OpticFeed(o.get, () => now, undefined, { keep });
    await a.sync();
    expect(saved.get(GAME)?.length).toBe(1);
    // a deploy: a new server reads it back, and the game's move is measured from before the restart
    now += 5 * 60_000;
    const b = new OpticFeed(o.get, () => now, undefined, { keep });
    await b.sync();
    expect(b.history(GAME).length).toBeGreaterThanOrEqual(2);
    expect(b.fixture(GAME)!.move).toBeDefined();
    expect(b.history(GAME)[0]!.t).toBe(Date.parse('2026-12-21T15:00:00Z'));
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

describe('live streams', () => {
  it('a price from the odds stream moves the board at once; a locked one comes off', async () => {
    const t = Date.parse(FX[0].start_date) - 3_600_000;
    const { get } = fakeOptic();
    const feed = new OpticFeed(get, () => t);
    await feed.sync();
    const f0 = feed.fixture(GAME)!;
    const ml0 = f0.markets.find((m) => m.id === 'ml')!;
    const home = ODDS.odds.find((o: any) => o.sportsbook === 'Pinnacle' && o.market_id === 'moneyline' && o.name === ODDS.home_team_display)!;
    // the stream: home moneyline jumps (field names as the stream docs show, market_id only inside the offer id)
    const { market_id: _m, ...rest } = home;
    void _m;
    feed.onStream('odds', { data: [{ ...rest, fixture_id: GAME, price: -400 }], entry_id: '1', type: 'odds' });
    const ml1 = feed.fixture(GAME)!.markets.find((m) => m.id === 'ml')!;
    expect(ml1.outcomes[0]!.chance).toBeGreaterThan(ml0.outcomes[0]!.chance);
    feed.onStream('locked-odds', { data: [{ ...rest, fixture_id: GAME }], entry_id: '2', type: 'locked-odds' });
    expect(feed.fixture(GAME)!.markets.find((m) => m.id === 'ml')!.suspended).toBe(true);
    feed.onStream('odds', { data: [{ ...rest, fixture_id: GAME, price: -300 }], entry_id: '3', type: 'odds' });
    expect(feed.fixture(GAME)!.markets.find((m) => m.id === 'ml')!.suspended).toBe(false);
  });

  it('the results stream sets the live score', async () => {
    const t = Date.parse(FX[0].start_date) + 3_600_000;
    const { get } = fakeOptic();
    const feed = new OpticFeed(get, () => t);
    await feed.sync();
    feed.onStream('fixture-results', { data: { fixture_id: GAME, is_live: true, score: { fixture: { id: GAME, status: 'live', is_live: true }, scores: { home: { total: 61 }, away: { total: 58 } }, in_play: { period: '3', clock: '7:41' } } }, entry_id: '9' });
    const f = feed.fixture(GAME)!;
    expect(f.status).toBe('live');
    expect(f.score).toEqual({ home: 61, away: 58 });
  });
});

describe('futures', () => {
  it('shows a league’s headline futures, favourites first, and grades them with the futures grader', async () => {
    const t = Date.parse(FX[0].start_date) - 3_600_000;
    const { get: base } = fakeOptic();
    const asked: string[] = [];
    const get = async (path: string, params: [string, string][]) => {
      asked.push(path);
      if (path === '/futures') return params.some(([k, v]) => k === 'league' && v === 'nba') ? [{ id: 'type_championship_winner-sport_basketball-league_nba', name: 'Championship Winner', league: { id: 'nba', name: 'NBA' }, tournament: { id: 'nba_2026' }, future_type: 'TEAM' }, { id: 'x-coach', name: 'Coach of the Year odd one', league: { id: 'nba' } }] : [];
      if (path === '/futures/odds')
        return [{ id: 'type_championship_winner-sport_basketball-league_nba', name: 'Championship Winner', league: { id: 'nba' }, odds: [
          { id: 'a', sportsbook: 'DraftKings', market: 'Championship Winner', name: 'Cleveland Cavaliers', selection: 'Cleveland Cavaliers', normalized_selection: 'cleveland_cavaliers', price: 450 },
          { id: 'b', sportsbook: 'DraftKings', market: 'Championship Winner', name: 'Oklahoma City Thunder', selection: 'Oklahoma City Thunder', normalized_selection: 'oklahoma_city_thunder', price: 250 },
          { id: 'c', sportsbook: 'DraftKings', market: 'Championship Winner', name: 'New York Knicks', selection: 'New York Knicks', normalized_selection: 'new_york_knicks', price: 900 },
          { id: 'd', sportsbook: 'DraftKings', market: 'Championship Winner', name: 'New York Knicks /// Cleveland Cavaliers', selection: 'New York Knicks /// Cleveland Cavaliers', normalized_selection: 'nyk_cle', price: 2500 },
        ] }];
      if (path === '/grader/futures') return [{ result: params.some(([k, v]) => k === 'name' && v === 'Oklahoma City Thunder') ? 'Won' : 'Pending' }];
      return base(path, params);
    };
    const feed = new OpticFeed(get, () => t);
    await feed.sync();
    await feed.extrasDone();
    const fu = feed.futures();
    expect(fu).toHaveLength(1);
    expect(fu[0]!.outcomes.map((o) => o.label)).toEqual(['Oklahoma City Thunder', 'Cleveland Cavaliers', 'New York Knicks', 'New York Knicks /// Cleveland Cavaliers']);
    // an exacta: both teams, each with its own logo
    const ex = fu[0]!.outcomes[3]!;
    expect([ex.team.name, ex.pair?.name]).toEqual(['New York Knicks', 'Cleveland Cavaliers']);
    expect(ex.team.logo && ex.pair?.logo).toBeTruthy();
    expect(fu[0]!.outcomes[1]!.team.logo).toBeTruthy(); // the logo from the games on the board
    expect(await feed.grade(fu[0]!.id, fu[0]!.outcomes[0]!.ref!)).toBe('won');
    expect(await feed.grade(fu[0]!.id, fu[0]!.outcomes[1]!.ref!)).toBe(null);
  });
});

describe('same game parlays', () => {
  it('prices a same game parlay from the parlay pricer: its price against its legs multiplied', async () => {
    const { get } = fakeOptic();
    const sent: unknown[] = [];
    const post = async (_path: string, body: unknown) => {
      sent.push(body);
      return { data: { DraftKings: { error: null, missing_entries: null, legs: [{ price: -110 }, { price: -110 }], price: 220 } } };
    };
    const feed = new OpticFeed(get, () => Date.parse(FX[0].start_date) - 3_600_000, undefined, { post });
    const refs = [JSON.stringify({ m: 'Moneyline', n: 'Cleveland Cavaliers' }), JSON.stringify({ m: 'Total Points', n: 'Over 221.5' })];
    const f = await feed.sgpFactor(GAME, refs);
    // -110 × -110 = 3.645; +220 = 3.2 → 0.878
    expect(f).toBeCloseTo(3.2 / (decOf(-110) * decOf(-110)), 3);
    expect((sent[0] as { entries: unknown[] }).entries).toHaveLength(2);
    // asked again within 30 seconds: the same answer, no second call
    await feed.sgpFactor(GAME, [...refs].reverse());
    expect(sent).toHaveLength(1);
    // a pricer that can't price them: null (the flat cut is used)
    const feed2 = new OpticFeed(get, () => 0, undefined, { post: async () => ({ data: { DraftKings: { error: 'Cannot be combined into a parlay on the sportsbook.', price: null } } }) });
    expect(await feed2.sgpFactor(GAME, refs)).toBe(null);
  });
});

describe('lines that drop out for a moment', () => {
  it('a market missing from one answer stays on the page, paused, instead of vanishing', async () => {
    let t = Date.parse(FX[0].start_date) - 3_600_000;
    let thin = false;
    const { get: base } = fakeOptic();
    const get = async (path: string, params: [string, string][]) => {
      const rows = await base(path, params);
      // the second full answer has only the moneyline
      if (thin && path === '/fixtures/odds' && !params.some(([k]) => k === 'market')) return rows.map((r: any) => ({ ...r, odds: r.odds.filter((o: any) => o.market_id === 'moneyline') }));
      return rows;
    };
    const feed = new OpticFeed(get, () => t);
    await feed.sync();
    feed.detail(GAME);
    await feed.sync();
    const n0 = feed.detail(GAME)!.groups.reduce((a, g) => a + g.markets.length, 0);
    thin = true;
    t += 120_000;
    feed.detail(GAME);
    await feed.sync();
    const d = feed.detail(GAME)!;
    expect(d.groups.reduce((a, g) => a + g.markets.length, 0)).toBe(n0);
    expect(d.groups.find((g) => g.id === 'props')!.markets.every((m) => m.suspended)).toBe(true);
  });
});
