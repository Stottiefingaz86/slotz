import { ROULETTE_RTP } from '../src/roulette.js';
import { SCRATCH_RTP } from '../src/scratch.js';
import { MATCH_RTP } from '../src/scratchMatch.js';
import { SETS_RTP } from '../src/scratchSets.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { HOUSE } from '../src/dispatch.js';
import { DEFAULT_PACKS, MODE_EV, packStats } from '../src/packs.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const root = join(import.meta.dirname, '../../..');

/** the average payout of a game mode, from its shipped lookup table */
function lookupEv(gameId: string, mode: string) {
  const rows = readFileSync(join(root, 'games', gameId, 'build', `lookup_${mode}.csv`), 'utf8').trim().split('\n').slice(1);
  let w = 0;
  let s = 0;
  for (const r of rows) {
    const [, weight, payout] = r.split(',');
    w += Number(weight);
    s += Number(weight) * Number(payout);
  }
  return s / w;
}

const SLOT = (id: string): GameEntry => ({
  id, name: id === 'thunder-wheel' ? 'Power Monger' : 'Lantern Lode', studio: 'Slotzi', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 5000,
  rtpVariants: { '96': 0.96 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test', bonusBuyCost: 30,
});

async function setup() {
  const b = new DemoBookSource();
  const book = (payout: number) => ({ cost: 1, rtp: payout, books: [{ id: 1, payout, tags: [], events: [] }], weights: [1] });
  b.add('thunder-wheel', '96', { base: book(2), bonusBuy: { ...book(30), cost: 30 }, buyCoins: { ...book(60), cost: 68 }, buyCharged: { ...book(80), cost: 90 }, buySurge: { ...book(900), cost: 1000 } });
  b.add('lantern-lode', '96', { base: book(1), motherLode: { ...book(70), cost: 0 } });
  const p = new Platform({ store: new MemoryStore(), books: b });
  await p.upsertGame(SLOT('thunder-wheel'));
  await p.upsertGame(SLOT('lantern-lode'));
  for (const [id, mechanic] of [['dice', 'dice'], ['plinko', 'plinko'], ['wheel', 'wheel'], ['crash', 'crash'], ['chicken', 'chicken'], ['roulette', 'roulette'], ['gold-bullion', 'scratch'], ['emerald-fortune', 'scratch'], ['tycoon-street', 'scratch']])
    await p.upsertGame({ ...SLOT('thunder-wheel'), id, name: id, mechanic, url: `games/${id}/`, bonusBuyCost: undefined } as GameEntry);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, limits: { minBet: 0.1 * MICRO, maxBet: 1000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.createOperator({ id: 'ext', name: 'Ext', currencies: ['USDT'], walletMode: 'seamless', walletUrl: 'https://wallet.example', limits: { minBet: 0.1 * MICRO, maxBet: 1000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } } as never, 'test');
  return p;
}

describe('booster packs', () => {
  it('values prizes with the real average payout of each game mode', () => {
    // slots: their books; Originals: their standard RTP; scratch cards: their card series
    const fixed: Record<string, number> = { dice: 0.99, plinko: 0.99, wheel: 0.99, crash: 0.99, chicken: 0.99, roulette: ROULETTE_RTP, 'gold-bullion': MATCH_RTP, 'emerald-fortune': SCRATCH_RTP, 'tycoon-street': SETS_RTP };
    for (const [game, modes] of Object.entries(MODE_EV))
      for (const [mode, ev] of Object.entries(modes)) expect(game in fixed ? fixed[game]! : lookupEv(game, mode), `${game} ${mode}`).toBeCloseTo(ev, 2);
  });

  it('ships packs that return about 95% of their price', () => {
    for (const p of DEFAULT_PACKS) {
      const st = packStats(p);
      expect(st.rtp, p.id).toBeGreaterThan(0.94);
      expect(st.rtp, p.id).toBeLessThan(0.96);
      expect(st.prizes.some((x) => x.tier === 1 || x.tier === 2), p.id).toBe(true);
    }
  });

  it('charges, opens fairly, and lets a prize be redeemed once', async () => {
    const p = await setup();
    await p.adjustBalance(`${HOUSE}:ann`, 'USDT', 100 * MICRO, 'test', 'test').catch(async () => {
      await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'thunder-wheel', currency: 'USDT' });
      return p.adjustBalance(`${HOUSE}:ann`, 'USDT', 100 * MICRO, 'test', 'test');
    });
    const before = await p.playerBalance(`${HOUSE}:ann`, 'USDT');
    const r = await p.openPacks(HOUSE, 'ann', 'USDT', 'power-monger', 3, { charge: true });
    expect(r.opens).toHaveLength(3);
    expect(r.balance).toBe(before - 60 * MICRO);
    // the pick can be checked from the revealed seed
    const { fairInt } = await import('../src/crypto.js');
    const o = r.opens[0]!;
    const total = DEFAULT_PACKS.find((x) => x.id === 'power-monger')!.prizes.reduce((s, x) => s + x.weight, 0);
    expect(await fairInt(total, o.serverSeed, o.clientSeed, o.nonce)).toBe(o.ticket);

    const inv = await p.packInventory(HOUSE, 'ann');
    expect(inv.filter((x) => x.status === 'unclaimed')).toHaveLength(3);
    const red = await p.redeemPack(HOUSE, 'ann', o.id);
    expect(red.grant.gameIds).toEqual(['thunder-wheel']);
    expect(red.grant.total).toBe(o.prize.count);
    expect(red.grant.mode ?? 'base').toBe(o.prize.mode);
    await expect(p.redeemPack(HOUSE, 'ann', o.id)).rejects.toThrow(/already redeemed/);
    // someone else's prize is not yours
    await expect(p.redeemPack(HOUSE, 'bob', r.opens[1]!.id)).rejects.toThrow(/pack prize/);
  });

  it('refuses to open without the money, and sells a prize back', async () => {
    const p = await setup();
    await p.createSession({ operatorId: HOUSE, playerId: 'cat', gameId: 'thunder-wheel', currency: 'USDT' });
    const bal = await p.playerBalance(`${HOUSE}:cat`, 'USDT');
    await expect(p.openPacks(HOUSE, 'cat', 'USDT', 'mega-bonus', 10, { charge: true })).rejects.toThrow(/INSUFFICIENT_FUNDS/);
    expect(await p.playerBalance(`${HOUSE}:cat`, 'USDT')).toBe(bal);
    const r = await p.openPacks(HOUSE, 'cat', 'USDT', 'starter', 1, { charge: true });
    const o = r.opens[0]!;
    const s = await p.sellPack(HOUSE, 'cat', o.id);
    expect(s.amount).toBe(Math.round(o.value * 0.8));
    expect(s.balance).toBe(r.balance! + s.amount);
    await expect(p.sellPack(HOUSE, 'cat', o.id)).rejects.toThrow(/already sold/);
  });

  it('a prize waiting behind free spins under way stays in Your prizes and can still be sold', async () => {
    const p = await setup();
    const ses = await p.createSession({ operatorId: HOUSE, playerId: 'kit', gameId: 'thunder-wheel', currency: 'USDT' });
    const dep = await p.grantFreeRounds(HOUSE, { playerId: 'kit', campaignId: 'welcome', gameIds: ['thunder-wheel', 'lantern-lode'], currency: 'USDT', bet: 0.2 * MICRO, count: 50, externalRef: 'w' }, 'test');
    await p.play(ses.sessionId, { mode: 'base', bet: MICRO, freeRoundId: dep.id });
    const r = await p.openPacks(HOUSE, 'kit', 'USDT', 'power-monger', 2, { charge: true });
    const [o, o2] = r.opens as [typeof r.opens[0], typeof r.opens[0]];
    const red = await p.redeemPack(HOUSE, 'kit', o.id);
    expect((await p.packInventory(HOUSE, 'kit')).find((x) => x.id === o.id)).toMatchObject({ status: 'redeemed', waiting: true, queued: true, started: false });
    // it waits in Your prizes; the free spins list marks it as a pack set (shown there only as Your prizes)
    expect((await p.myFreeSpins(HOUSE, 'kit')).filter((f) => !f.pack).map((f) => f.id)).toEqual([dep.id]);
    const before = await p.playerBalance(`${HOUSE}:kit`, 'USDT');
    const s = await p.sellPack(HOUSE, 'kit', o.id);
    expect(s.balance).toBe(before + o.sellValue);
    expect((await p.store.get('freeRounds', red.grant.id))!.status).toBe('cancelled');
    await expect(p.sellPack(HOUSE, 'kit', o.id)).rejects.toThrow(/already sold/);
    // once a spin of it has been played it's free spins in play, no longer a prize to sell
    await p.cancelFreeRounds(dep.id, 'test');
    const red2 = await p.redeemPack(HOUSE, 'kit', o2.id);
    const s2 = await p.createSession({ operatorId: HOUSE, playerId: 'kit', gameId: o2.prize.gameId, currency: 'USDT' });
    await p.play(s2.sessionId, { mode: (red2.grant.mode ?? 'base') as never, bet: MICRO, freeRoundId: red2.grant.id });
    // part played: still in Your prizes (with what's left) until every spin is used, but no longer sellable
    const after = (await p.packInventory(HOUSE, 'kit')).find((x) => x.id === o2.id);
    if (o2.prize.count > 1) expect(after).toMatchObject({ waiting: true, started: true, left: o2.prize.count - 1 });
    else expect(after?.waiting).toBe(false); // a single bonus round: played, done
    await expect(p.sellPack(HOUSE, 'kit', o2.id)).rejects.toThrow(/already redeemed/);
  });

  it('demo opens charge and keep nothing', async () => {
    const p = await setup();
    await p.createSession({ operatorId: HOUSE, playerId: 'dee', gameId: 'thunder-wheel', currency: 'USDT' });
    const bal = await p.playerBalance(`${HOUSE}:dee`, 'USDT');
    const r = await p.openPacks(HOUSE, 'dee', 'USDT', 'bonus-buy', 1, { charge: true, demo: true });
    expect(r.opens[0]!.demo).toBe(true);
    expect(await p.playerBalance(`${HOUSE}:dee`, 'USDT')).toBe(bal);
    expect(await p.packInventory(HOUSE, 'dee')).toHaveLength(0);
  });

  it('a redeemed bonus round plays free, once, in its own mode only', async () => {
    const p = await setup();
    await p.createSession({ operatorId: HOUSE, playerId: 'eve', gameId: 'thunder-wheel', currency: 'USDT' });
    const g = await p.grantFreeRounds(HOUSE, { playerId: 'eve', campaignId: 'pack-test', gameIds: ['thunder-wheel'], currency: 'USDT', bet: MICRO, count: 1, mode: 'buySurge' }, 'test');
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'eve', gameId: 'thunder-wheel', currency: 'USDT' });
    const auth = await p.authenticate(sessionId);
    expect(auth.freeRounds[0]!.mode).toBe('buySurge');
    const bal = auth.balance;
    await expect(p.play(sessionId, { mode: 'base', bet: MICRO, freeRoundId: g.id })).rejects.toThrow(/not valid here/);
    const r = await p.play(sessionId, { mode: 'buySurge', bet: MICRO, freeRoundId: g.id });
    expect(r.round.stake).toBe(0);
    expect(r.balance).toBe(bal + r.round.win);
    expect(r.freeRound!.remaining).toBe(0);
    await expect(p.play(sessionId, { mode: 'buySurge', bet: MICRO, freeRoundId: g.id })).rejects.toThrow(/no free spins left/);
    // a collector bonus (Gold Rush) can be granted too
    const gr = await p.grantFreeRounds(HOUSE, { playerId: 'eve', campaignId: 'pack-test', gameIds: ['lantern-lode'], currency: 'USDT', bet: MICRO, count: 1, mode: 'motherLode' }, 'test');
    expect(gr.mode).toBe('motherLode');
    await expect(p.grantFreeRounds(HOUSE, { playerId: 'eve', campaignId: 'x', gameIds: ['lantern-lode'], currency: 'USDT', bet: MICRO, count: 1, mode: 'nope' }, 'test')).rejects.toThrow(/no nope bonus/);
  });

  it('operators with their own wallet open without being charged here', async () => {
    const p = await setup();
    const r = await p.openPacks('ext', 'zed', 'USDT', 'starter', 2, { charge: false });
    expect(r.opens.every((o) => o.price === 0)).toBe(true);
    await expect(p.openPacks('ext', 'zed', 'USDT', 'starter', 1, { charge: true })).rejects.toThrow(/charges for packs itself/);
    const s = await p.sellPack('ext', 'zed', r.opens[0]!.id);
    expect(s.balance).toBeUndefined();
    expect(s.amount).toBeGreaterThan(0);
  });

  it('back office edits keep a pack valid', async () => {
    const p = await setup();
    const next = await p.updatePack('starter', { price: 6 * MICRO, status: 'hidden' }, 'admin');
    expect(next.price).toBe(6 * MICRO);
    expect((await p.packs()).some((x) => x.id === 'starter')).toBe(false);
    await expect(p.updatePack('starter', { prizes: [] }, 'admin')).rejects.toThrow(/at least one prize/);
    const rep = await p.packReport();
    expect(rep.find((x) => x.pack.id === 'starter')!.pack.price).toBe(6 * MICRO);
  });
});
