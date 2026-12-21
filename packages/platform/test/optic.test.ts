import { describe, expect, it } from 'vitest';
import { OpticOdds } from '../src/optic.js';

describe('OpticOdds client', () => {
  it('sends the key as X-Api-Key and reads leagues and active fixtures', async () => {
    const calls: { url: string; key: string | null }[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      calls.push({ url, key: new Headers(init?.headers).get('X-Api-Key') });
      const data = url.includes('/leagues')
        ? [{ id: 'nfl', name: 'NFL' }, { id: 'ncaaf', name: 'NCAAF' }]
        : [{ id: 'F1', start_date: '2026-12-27T18:00:00Z', home_competitors: [{ name: 'Buffalo Bills' }], away_competitors: [{ name: 'Kansas City Chiefs' }], league: { id: 'nfl', name: 'NFL' }, status: 'unplayed', is_live: false, has_odds: true }];
      return new Response(JSON.stringify({ data }), { status: 200 });
    }) as unknown as typeof fetch;
    const o = new OpticOdds('k-123', fake, 'https://x.test/api/v3');
    expect(o.configured).toBe(true);
    expect(await o.leagues('football')).toEqual([{ id: 'nfl', name: 'NFL' }, { id: 'ncaaf', name: 'NCAAF' }]);
    const f = await o.activeFixtures('football', 'NFL');
    expect(f[0]).toEqual({ id: 'F1', start: '2026-12-27T18:00:00Z', home: 'Buffalo Bills', away: 'Kansas City Chiefs', league: 'NFL', status: 'unplayed', live: false, hasOdds: true });
    expect(calls[1]!.url).toBe('https://x.test/api/v3/fixtures/active?sport=football&league=NFL');
    expect(calls.every((c) => c.key === 'k-123')).toBe(true);
  });
  it('says plainly when the key is missing or refused', async () => {
    await expect(new OpticOdds(undefined).leagues('football')).rejects.toThrow(/OPTICODDS_API_KEY/);
    const refuse = (async () => new Response('no', { status: 401 })) as unknown as typeof fetch;
    await expect(new OpticOdds('bad', refuse).leagues('football')).rejects.toThrow(/refused the key/);
  });
});
