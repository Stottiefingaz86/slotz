import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { PgStore } from '../../../apps/server/src/postgres.js';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore, type Store } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';
import type { Wallet } from '../src/wallet.js';

const SLOT: GameEntry = {
  id: 'g1', name: 'Test Slot', studio: 'Slotzi', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 1000,
  rtpVariants: { '96': 0.96 }, bonusBuyCost: 50, url: 'games/g1/', releasedAt: '2026-12-01', status: 'live', description: 'test',
};
const BJ: GameEntry = {
  id: 'blackjack', name: 'Blackjack', studio: 'Slotzi', mechanic: 'blackjack', tags: [], grid: '—', volatility: 'low', maxWinX: 135,
  rtpVariants: { '96': 0.9951 }, url: 'games/blackjack/', releasedAt: '2026-12-15', status: 'live', description: 'test',
};
const CHICKEN: GameEntry = { ...BJ, id: 'chicken', name: 'Chicken', mechanic: 'chicken', maxWinX: 1000, rtpVariants: { '96': 0.97 }, url: 'games/chicken/' };

function books(winEvery = false) {
  const b = new DemoBookSource();
  b.add('g1', '96', {
    base: winEvery
      ? { cost: 1, rtp: 2, books: [{ id: 2, payout: 2, tags: ['win'], events: [] }], weights: [1] }
      : {
          cost: 1,
          rtp: 0.96,
          books: [
            { id: 1, payout: 0, tags: [], events: [] },
            { id: 2, payout: 2, tags: ['win'], events: [] },
            { id: 3, payout: 1.6, tags: ['freeSpins'], events: [] },
          ],
          weights: [50, 40, 10],
        },
    bonusBuy: { cost: 50, rtp: 0.96, books: [{ id: 9, payout: 48, tags: ['holdWin'], events: [] }], weights: [1] },
  });
  return b;
}

async function setup(opts: { store?: Store; seamless?: Wallet; clock?: { t: number }; winEvery?: boolean } = {}) {
  const clock = opts.clock ?? { t: Date.parse('2026-12-16T10:00:00Z') };
  const p = new Platform({ store: opts.store ?? new MemoryStore(), books: books(opts.winEvery), seamless: opts.seamless, now: () => clock.t });
  for (const g of [SLOT, BJ, CHICKEN]) await p.upsertGame(g);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
  return { p, clock };
}

describe('hash-chained audit and ledger', () => {
  it('chains every money movement and admin action, and finds a tampered entry', async () => {
    const { p } = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'alice', gameId: 'g1', currency: 'USDT' });
    for (let i = 0; i < 6; i++) await p.play(sessionId, { mode: 'base', bet: MICRO });
    await p.updateSettings({ bigWinX: 40 }, 'ops@slotzi');
    const ledger = await p.verifyChain('ledger');
    const audit = await p.verifyChain('audit');
    expect(ledger.ok).toBe(true);
    expect(ledger.checked).toBeGreaterThanOrEqual(6);
    expect(audit.ok).toBe(true);
    // someone edits a past amount directly in the database
    const [e] = await p.store.list('ledger', { desc: false, limit: 1 });
    await p.store.put('ledger', { ...e!, amount: e!.amount + 1 });
    const again = await p.verifyChain('ledger');
    expect(again.ok).toBe(false);
    expect(again.brokenAt).toMatchObject({ seq: 1, problem: 'hash' });
  });
});

describe('interrupted rounds', () => {
  it('a relaunch resumes a blackjack hand left mid-way, then recovery stands it after the policy time', async () => {
    const { p, clock } = await setup();
    const a = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'blackjack', currency: 'USDT' });
    let hand: { status?: string; roundId?: string } = {};
    // deal until the hand needs a decision (no instant blackjack)
    for (let i = 0; i < 20; i++) {
      hand = (await p.bjStart(a.sessionId, { bet: MICRO })) as typeof hand;
      if (hand.status !== 'done') break;
    }
    expect(hand.status).not.toBe('done');
    const b = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'blackjack', currency: 'USDT' });
    const resumed = (await p.bjState(b.sessionId)) as { status: string };
    expect(resumed.status).not.toBe('none');
    await expect(p.bjState(a.sessionId)).resolves.toMatchObject({ status: 'none' });

    // the player never comes back
    expect((await p.recoverRounds()).waiting).toBe(1);
    clock.t += 25 * 3600_000;
    const sweep = await p.recoverRounds();
    expect(sweep.completed).toBe(1);
    // the test clock stands still, so find the hand by what happened to it rather than by time
    const r = (await p.rounds({ where: { gameId: 'blackjack' } as never })).find((x) => x.resolution?.action === 'completed');
    expect(r!.status).toBe('closed');
    expect(r!.resolution).toMatchObject({ action: 'completed', by: 'system:recovery' });
    expect((await p.store.list('audit', {})).some((x) => x.action === 'round.complete' && x.target === r!.id)).toBe(true);
  });

  it('void refunds every stake of an unfinished crossing', async () => {
    const { p } = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'cara', gameId: 'chicken', currency: 'USDT' });
    const before = (await p.authenticate(sessionId)).balance;
    await p.chickenStart(sessionId, { bet: 5 * MICRO, difficulty: 'easy' });
    const [r] = await p.rounds({ where: { gameId: 'chicken' } as never });
    const res = await p.resolveRound(r!.id, 'void', 'support@slotzi', 'player complaint');
    expect(res.round.status).toBe('voided');
    expect((await p.authenticate(sessionId)).balance).toBe(before);
    const txs = await p.roundTxs(r!.id);
    expect(txs.map((t) => t.type).sort()).toEqual(['bet', 'rollback']);
  });

  it('repairs a slot round whose win never reached the wallet', async () => {
    let failCredit = true;
    let balance = 100 * MICRO;
    const w: Wallet = {
      balance: async () => balance,
      debit: async (_o, _p, c) => (balance -= c.amount),
      credit: async (_o, _p, c) => {
        if (failCredit) throw new Error('timeout');
        return (balance += c.amount);
      },
      rollback: async (_o, _p, c) => (balance += c.amount),
    };
    const { p, clock } = await setup({ seamless: w, winEvery: true });
    await p.createOperator({ id: 'op2', name: 'Op Two', walletMode: 'seamless', walletUrl: 'https://w.test', currencies: ['USDT'] }, 'test');
    const { sessionId } = await p.createSession({ operatorId: 'op2', playerId: 'x', gameId: 'g1', currency: 'USDT' });
    await expect(p.play(sessionId, { mode: 'base', bet: MICRO })).rejects.toMatchObject({ code: 'WALLET_ERROR' });
    const [pend] = await p.store.list('txs', { where: { status: 'pending' } as never });
    expect(pend!.attempts).toBe(1);
    // too early: the retry job backs off
    expect((await p.retryPending()).due).toBe(0);
    failCredit = false;
    clock.t += 20_000;
    expect((await p.retryPending()).paid).toBe(1);
    expect(balance).toBe(101 * MICRO);
    expect((await p.round(pend!.roundId!)).status).toBe('closed');
  });
});

describe('free spins', () => {
  it('grants spins, plays them at no cost, pays wins tagged with the campaign, and expires the rest', async () => {
    const { p, clock } = await setup({ winEvery: true });
    const g = await p.grantFreeRounds(HOUSE, { playerId: 'dana', campaignId: 'welcome-dec', gameIds: ['g1'], currency: 'USDT', bet: 2 * MICRO, count: 3, expiresInDays: 2, externalRef: 'promo-1' }, 'crm');
    // the operator retried the same grant
    expect((await p.grantFreeRounds(HOUSE, { playerId: 'dana', campaignId: 'welcome-dec', gameIds: ['g1'], currency: 'USDT', bet: 2 * MICRO, count: 3, externalRef: 'promo-1' }, 'crm')).id).toBe(g.id);
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'dana', gameId: 'g1', currency: 'USDT' });
    const auth = await p.authenticate(sessionId);
    expect(auth.freeRounds).toHaveLength(1);
    expect(auth.freeRounds[0]).toMatchObject({ remaining: 3, bet: 2 * MICRO });
    const start = auth.balance;
    const res = await p.play(sessionId, { mode: 'base', bet: 50 * MICRO, freeRoundId: g.id });
    expect(res.round.stake).toBe(0);
    expect(res.round.bet).toBe(2 * MICRO);
    expect(res.balance).toBe(start + 4 * MICRO);
    const win = (await p.roundTxs(res.round.id)).find((t) => t.type === 'win');
    expect(win!.promo).toEqual({ grantId: g.id, campaignId: 'welcome-dec' });
    expect(await p.store.get('freeRounds', g.id)).toMatchObject({ used: 1, won: 4 * MICRO, status: 'active' });
    await expect(p.play(sessionId, { mode: 'bonusBuy', bet: MICRO, freeRoundId: g.id })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    clock.t += 3 * 86_400_000;
    await expect(p.play(sessionId, { mode: 'base', bet: MICRO, freeRoundId: g.id })).rejects.toMatchObject({ code: 'INVALID_SESSION' });
    expect((await p.recoverRounds()).expiredGrants).toBe(1);
    const [c] = await p.freeRoundCampaigns(HOUSE);
    expect(c).toMatchObject({ campaignId: 'welcome-dec', spins: 3, used: 1, won: 4 * MICRO, players: 1, active: 0 });
  });

  it('plays one set at a time: the chosen set first, a set under way always finishes first', async () => {
    const { p, clock } = await setup();
    const grant = (ref: string, bet: number, days: number) =>
      p.grantFreeRounds(HOUSE, { playerId: 'fay', campaignId: ref, gameIds: ['g1'], currency: 'USDT', bet: bet * MICRO, count: 3, expiresInDays: days, externalRef: ref }, 'crm');
    const deposit = await grant('deposit', 0.2, 2);
    clock.t += 1000;
    const pack = await grant('pack', 0.5, 30);
    // nothing started: the set the player pressed Play on comes first, else the one that expires soonest
    const s1 = await p.createSession({ operatorId: HOUSE, playerId: 'fay', gameId: 'g1', currency: 'USDT', freeRoundId: pack.id });
    expect((await p.authenticate(s1.sessionId)).freeRounds.map((f) => f.id)).toEqual([pack.id, deposit.id]);
    const s0 = await p.createSession({ operatorId: HOUSE, playerId: 'fay', gameId: 'g1', currency: 'USDT' });
    expect((await p.authenticate(s0.sessionId)).freeRounds.map((f) => f.id)).toEqual([deposit.id, pack.id]);
    // one deposit spin played: that set is under way, so it leads even when the pack set is chosen
    await p.play(s0.sessionId, { mode: 'base', bet: MICRO, freeRoundId: deposit.id });
    const s2 = await p.createSession({ operatorId: HOUSE, playerId: 'fay', gameId: 'g1', currency: 'USDT', freeRoundId: pack.id });
    expect((await p.authenticate(s2.sessionId)).freeRounds.map((f) => f.id)).toEqual([deposit.id, pack.id]);
    await expect(p.play(s2.sessionId, { mode: 'base', bet: MICRO, freeRoundId: pack.id })).rejects.toThrow(/finish your current free spins/);
    const mine = await p.myFreeSpins(HOUSE, 'fay');
    expect(mine.map((f) => [f.id, f.started, f.queued])).toEqual([[deposit.id, true, false], [pack.id, false, true]]);
    // deposit set finished: the pack set plays
    await p.play(s2.sessionId, { mode: 'base', bet: MICRO, freeRoundId: deposit.id });
    await p.play(s2.sessionId, { mode: 'base', bet: MICRO, freeRoundId: deposit.id });
    const r = await p.play(s2.sessionId, { mode: 'base', bet: MICRO, freeRoundId: pack.id });
    expect(r.round.bet).toBe(0.5 * MICRO);
    expect((await p.myFreeSpins(HOUSE, 'fay')).map((f) => [f.id, f.queued])).toEqual([[pack.id, false]]);
  });

  it('replays an unseen feature round on the next launch', async () => {
    const { p } = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'eve', gameId: 'g1', currency: 'USDT' });
    const res = await p.play(sessionId, { mode: 'bonusBuy', bet: MICRO });
    const again = await p.createSession({ operatorId: HOUSE, playerId: 'eve', gameId: 'g1', currency: 'USDT' });
    expect((await p.authenticate(again.sessionId)).resume?.round.id).toBe(res.round.id);
    await p.seen(again.sessionId, res.round.id);
    expect((await p.authenticate(again.sessionId)).resume).toBeUndefined();
  });
});

describe('reconciliation', () => {
  it('balances a clean day and pinpoints the operator report differences', async () => {
    const { p } = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'finn', gameId: 'g1', currency: 'USDT' });
    for (let i = 0; i < 8; i++) await p.play(sessionId, { mode: 'base', bet: MICRO });
    const rec = await p.reconcile(HOUSE, '2026-12-16', 'finance@slotzi');
    expect(rec.status).toBe('clean');
    expect(rec.totals.USDT!.bets).toBe(8);
    expect(rec.totals.USDT!.net).toBe(rec.totals.USDT!.bet - rec.totals.USDT!.win);
    const ours = (await p.operatorTxs(HOUSE, '2026-12-16')).transactions.filter((t) => t.status === 'ok');
    const report = ours.map((t) => ({ txId: t.txId, type: t.type, amount: t.amount, currency: t.currency }));
    report[0]!.amount += 1;
    report.pop();
    report.push({ txId: 'ghost', type: 'win', amount: 5, currency: 'USDT' });
    const out = await p.reconcileImport(HOUSE, '2026-12-16', report, 'finance@slotzi');
    expect(out.status).toBe('mismatch');
    expect(out.diffs!.map((d) => d.problem).sort()).toEqual(['amountMismatch', 'missingAtOperator', 'missingAtUs']);
  });

  it('runs jobs and reports health through the back-office RPC', async () => {
    const { p } = await setup();
    await p.createAdmin({ email: 'o@x.dev', name: 'O', role: 'owner', password: 'Zz-quiet-rook-9' }, 'test');
    const { token } = (await p.login('o@x.dev', 'Zz-quiet-rook-9')) as { token: string };
    await dispatch(p, 'admin', 'runJob', { name: 'verify' }, token);
    const h = (await dispatch(p, 'admin', 'rgsHealth', {}, token)) as Awaited<ReturnType<Platform['rgsHealth']>>;
    expect(h.jobs.find((j) => j.name === 'verify')).toMatchObject({ ok: true, runs: 1 });
    expect(h.chains.map((c) => c.chain)).toEqual(['audit', 'ledger']);
  });
});

describe('postgres store', () => {
  it('runs rounds, free spins and both chains on Postgres', async () => {
    const store = await new PgStore(new PGlite()).init();
    const { p } = await setup({ store });
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'gus', gameId: 'g1', currency: 'USDT' });
    for (let i = 0; i < 5; i++) await p.play(sessionId, { mode: 'base', bet: MICRO });
    const g = await p.grantFreeRounds(HOUSE, { playerId: 'gus', campaignId: 'vip', gameIds: ['g1'], currency: 'USDT', bet: MICRO, count: 2 }, 'crm');
    await p.play(sessionId, { mode: 'base', bet: MICRO, freeRoundId: g.id });
    expect(await p.store.count('rounds', { where: { playerId: `${HOUSE}:gus` } })).toBe(6);
    expect((await p.rounds({ where: { playerId: `${HOUSE}:gus`, playMode: 'real' } as never, limit: 3 })).length).toBe(3);
    expect((await p.verifyChain('ledger')).ok).toBe(true);
    expect((await p.verifyChain('audit')).ok).toBe(true);
    expect((await p.reconcile(HOUSE, '2026-12-16')).totals.USDT!.bets).toBe(5);
    // the ledger is append-only in the database itself
    const [e] = await p.store.list('ledger', { limit: 1 });
    await expect(p.store.put('ledger', { ...e!, amount: 1 })).rejects.toThrow();
  });
});
