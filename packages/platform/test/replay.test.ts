import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { BETTING_MS, timeTo } from '../src/crash.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const G = (id: string, mechanic: string): GameEntry => ({
  id, name: id, studio: 'Raw Originals', mechanic, tags: ['originals'], grid: '—', volatility: 'variable', maxWinX: 10000,
  rtpVariants: { '96': 0.99 }, url: `games/${id}/`, releasedAt: '2026-12-01', status: 'live', description: 'test',
});
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';

describe('replay: every round can be watched back, with who played it', () => {
  it('rebuilds Originals and scratch cards from the seeds, and keeps where the game was opened from', async () => {
    let t = 1_800_000_000_000;
    const store = new MemoryStore();
    const p = new Platform({ store, books: new DemoBookSource(), now: () => t });
    for (const [id, m] of [['plinko', 'plinko'], ['wheel', 'wheel'], ['crash', 'crash'], ['chicken', 'chicken'], ['blackjack', 'blackjack'], ['emerald-fortune', 'scratch'], ['gold-bullion', 'scratch'], ['tycoon-street', 'scratch']])
      await p.upsertGame(G(id, m));
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO } as never, 'test');
    const reg = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
    await p.updateSettings({ testDeposits: true }, 'test');
    await p.testDeposit(HOUSE, reg.playerId, 'USDT', 500);
    const meta = { ip: '81.34.12.9', ua: UA, country: 'ES', city: 'Madrid', region: 'MD', device: 'dev1' };
    const open = async (gameId: string) => {
      const l = (await dispatch(p, 'lobby', 'launch', { gameId, playerId: reg.playerId, currency: 'USDT', tz: 'Europe/Madrid', lang: 'es-ES', screen: '393×852' }, undefined, meta)) as { launchUrl: string };
      return new URL(l.launchUrl, 'https://x').searchParams.get('session')!;
    };
    const bet = 1 * MICRO;
    await p.plinkoBet(await open('plinko'), { bet, risk: 'high', rows: 12 });
    await p.wheelBet(await open('wheel'), { bet, risk: 'medium', segments: 20 });
    for (const g of ['emerald-fortune', 'gold-bullion', 'tycoon-street']) await p.scratchBet(await open(g), { bet });
    const ck = await open('chicken');
    await p.chickenStart(ck, { bet, difficulty: 'easy' });
    for (let i = 0; i < 3; i++) {
      const st = (await p.chickenStep(ck)) as { status?: string };
      if (st.status && st.status !== 'open') break;
    }
    await p.chickenCashout(ck).catch(() => undefined);
    const bj = await open('blackjack');
    const b = (await p.bjStart(bj, { bet })) as { phase?: string; game?: { phase: string } };
    if ((b.game?.phase ?? b.phase) === 'insurance') await p.bjAct(bj, 'noInsurance');
    await p.bjAct(bj, 'stand').catch(() => undefined);
    const cr = await open('crash');
    for (let i = 0; i < 300; i++) {
      await p.crashNext(cr);
      const x = (await store.get('sessions', cr))!.crash!.crashX;
      if (x >= 2) {
        await p.crashBet(cr, { bet, auto: 1.5 });
        t += BETTING_MS + timeTo(x) + 1;
        await p.crashResult(cr);
        break;
      }
      t += 60_000;
    }
    const rounds = (await store.list('rounds', {})).filter((r) => r.status === 'settled' || r.status === 'closed' || r.win >= 0);
    const kinds = new Set<string>();
    for (const r of rounds) {
      const rec = (await p.roundRecord(r.id)) as { kind: string; ok: boolean };
      expect(rec.ok, `${r.gameId} ${JSON.stringify(rec)}`).toBe(true);
      kinds.add(rec.kind);
      const ctx = await p.roundContext(r.id);
      expect(ctx.where).toMatchObject({ from: 'session', ip: '81.34.12.9', city: 'Madrid', country: 'ES', kind: 'Phone', model: 'iPhone', os: 'iOS 18.2', browser: 'Safari 18.2', tz: 'Europe/Madrid' });
      expect(ctx.player?.email).toBe('ann@raw.test');
    }
    expect([...kinds].sort()).toEqual(['blackjack', 'chicken', 'crash', 'plinko', 'scratch', 'wheel']);
    if (process.env.DUMP_REPLAY) {
      const all: Record<string, unknown[]> = {};
      for (const c of ['rounds', 'seeds', 'sessions', 'players', 'txs'] as const) all[c] = await store.list(c, {});
      writeFileSync(process.env.DUMP_REPLAY, JSON.stringify(all));
    }
  });
});

describe('bonus cost', () => {
  it('adds up cash bonuses by type and free spins at what they paid, against GGR', async () => {
    const t = 1_800_000_000_000;
    const store = new MemoryStore();
    const p = new Platform({ store, books: new DemoBookSource(), now: () => t });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO } as never, 'test');
    const reg = await p.registerPlayer(HOUSE, { email: 'cost@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${reg.playerId}`;
    const tx = (n: number, note: string, amount: number) => store.put('txs', { id: `tx${n}`, operatorId: HOUSE, playerId: id, currency: 'USDT', type: 'adjust', amount, note, status: 'ok', createdAt: t - 1000 } as never);
    await tx(1, 'reward:rakeback', 12 * MICRO);
    await tx(2, 'reward:rakeback', 3 * MICRO);
    await tx(3, 'race:2026-12-17', 50 * MICRO);
    await tx(4, 'tip:from friend', 5 * MICRO);
    const r = await p.bonusReport(t - 86_400_000, t);
    expect(r.cashUsd).toBe(65);
    expect(r.byType.find((x) => x.type === 'rakeback')).toMatchObject({ usd: 15, claims: 2, players: 1 });
    expect(r.byType.some((x) => x.type === 'tip')).toBe(false);
    expect(r.totalUsd).toBe(65);
  });
});
