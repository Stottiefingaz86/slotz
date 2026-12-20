import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { COIN_MAX, COIN_MAX_X, coinChance, coinFaces, coinflipInt, coinHits, coinMinK, coinMultiplier, coinRtpOf, coinValid, coinWays } from '../src/coinflip.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const COIN: GameEntry = {
  id: 'coinflip', name: 'Coin Flip', studio: 'Raw Originals', mechanic: 'coinflip', tags: ['originals'], grid: '—', volatility: 'you choose',
  maxWinX: COIN_MAX_X, rtpVariants: { '99': 0.99 }, url: 'games/coinflip/', releasedAt: '2026-12-20', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(COIN);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'coinflip', currency: 'USDT' });
  return { p, s: sessionId };
}

describe('coin flip maths', () => {
  it('pays 1.98× on one coin and RTP ÷ chance on every choice, never more than the RTP', () => {
    expect(coinMultiplier(1, 1)).toBe(1.98);
    expect(coinMultiplier(8, 8)).toBe(253.44);
    expect(coinMultiplier(10, 8)).toBe(18.1028);
    expect(coinMultiplier(11, 10)).toBe(168.96);
    expect(COIN_MAX_X).toBe(1038090.24);
    for (let n = 1; n <= COIN_MAX; n++) {
      for (let k = coinMinK(n); k <= n; k++) {
        for (const rtp of [0.99, 0.97, 0.94]) {
          const r = coinRtpOf(n, k, rtp);
          expect(r).toBeLessThanOrEqual(rtp + 1e-12);
          expect(r).toBeGreaterThan(rtp - 0.0001);
          if (k >= coinMinK(n, rtp)) expect(coinMultiplier(n, k, rtp)).toBeGreaterThanOrEqual(1.0102);
        }
      }
    }
  });
  it('counts the winning outcomes exactly', () => {
    for (const [n, k] of [[1, 1], [3, 2], [6, 4], [10, 8]] as const) {
      let wins = 0;
      for (let m = 0; m < 2 ** n; m++) {
        let h = 0;
        for (let i = 0; i < n; i++) h += (m >> i) & 1;
        if (h >= k) wins++;
      }
      expect(wins).toBe(coinWays(n, k));
      expect(coinChance(n, k)).toBe(wins / 2 ** n);
    }
  });
  it('offers 1 up to 5 coins and raises the least as the coins go up, keeping every chance at 98% or under', () => {
    expect([1, 2, 5, 6, 10, 20].map(coinMinK)).toEqual([1, 1, 1, 2, 3, 6]);
    for (let n = 1; n <= COIN_MAX; n++) expect(coinChance(n, coinMinK(n))).toBeLessThanOrEqual(0.98);
    expect(coinValid('heads', 1, 1)).toBe(true);
    expect(coinValid('tails', 20, 20)).toBe(true);
    expect(coinValid('heads', 6, 1)).toBe(false);
    expect(coinValid('heads', 21, 21)).toBe(false);
    expect(coinValid('heads', 3, 4)).toBe(false);
    expect(coinValid('edge', 1, 1)).toBe(false);
    expect(coinValid('heads', 2.5, 1)).toBe(false);
    // a lower RTP keeps every win above 1.0102×: one of five coins wins 96.9%, so at 94% it isn't offered
    expect(coinValid('heads', 5, 1, 0.94)).toBe(false);
    expect(coinMinK(5, 0.94)).toBe(2);
  });
  it('every coin is a fair, independent 50/50 and the same seeds give the same coins', async () => {
    const heads = new Array(20).fill(0);
    let both = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const f = coinFaces(await coinflipInt('s', 'c', i), 20);
      f.forEach((h, j) => (heads[j] += h ? 1 : 0));
      if (f[0] && f[1]) both++;
    }
    for (const h of heads) expect(Math.abs(h / N - 0.5)).toBeLessThan(0.035);
    expect(Math.abs(both / N - 0.25)).toBeLessThan(0.03);
    expect(await coinflipInt('s', 'c', 9)).toBe(await coinflipInt('s', 'c', 9));
    expect(coinFaces(2 ** 31, 2)).toEqual([true, false]);
    expect(coinHits(2 ** 31, 2, 'tails')).toBe(1);
  });
});

describe('coin flip rounds', () => {
  it('settles each flip at once and pays the multiplier when enough coins land on the side', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 'tails' : 'heads', coins = 1 + (i % 6), atLeast = coinMinK(coins);
      const r = await p.coinflipBet(s, { bet: 1 * MICRO, side, coins, atLeast });
      expect(r.faces).toHaveLength(coins);
      expect(r.hits).toBe([...r.faces].filter((f) => f === (side === 'heads' ? 'H' : 'T')).length);
      const x = r.hits >= atLeast ? coinMultiplier(coins, atLeast) : 0;
      expect(r.x).toBe(x);
      expect(r.win).toBe(Math.round(x * MICRO));
      bal += r.win - 1 * MICRO;
      expect(r.balance).toBe(bal);
    }
  });
  it('refuses choices it does not offer', async () => {
    const { p, s } = await setup();
    await expect(p.coinflipBet(s, { bet: 1 * MICRO, side: 'heads', coins: 10, atLeast: 1 })).rejects.toThrow();
    await expect(p.coinflipBet(s, { bet: 1 * MICRO, side: 'heads', coins: 0, atLeast: 0 })).rejects.toThrow();
    await expect(p.coinflipBet(s, { bet: 1 * MICRO, side: 'side' as never, coins: 1, atLeast: 1 })).rejects.toThrow();
  });
  it('verifies a flip after the seed is revealed, through dispatch, and rebuilds it for replay', async () => {
    const { p, s } = await setup();
    const r = (await dispatch(p, 'game', 'coinflipBet', { session: s, bet: 2 * MICRO, side: 'tails', coins: 10, atLeast: 6 })) as { roundId: string; faces: string; hits: number; x: number };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; faces: string; coinX: number; won: boolean; revealed: boolean };
    expect(v).toMatchObject({ ok: true, revealed: true, faces: r.faces, coinX: coinMultiplier(10, 6), won: r.x > 0 });
    const rec = await p.roundRecord(r.roundId);
    expect(rec).toMatchObject({ kind: 'coinflip', side: 'tails', coins: 10, atLeast: 6, faces: r.faces, hits: r.hits });
  });
});
