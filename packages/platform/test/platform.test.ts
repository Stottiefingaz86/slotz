import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { fairInt, hmacHex, sha256Hex } from '../src/crypto.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, PlatformError, type GameEntry } from '../src/types.js';
import type { Wallet } from '../src/wallet.js';

const GAME: GameEntry = {
  id: 'g1',
  name: 'Test Game',
  studio: 'Slotmaker',
  mechanic: 'ways',
  tags: ['new'],
  grid: '5x4',
  volatility: 'high',
  maxWinX: 1000,
  rtpVariants: { '96': 0.96 },
  bonusBuyCost: 50,
  url: 'games/g1/',
  releasedAt: '2026-12-01',
  status: 'live',
  description: 'test',
};

/** weights: 50% lose, 40% 2×, 10% 1.6× → RTP 0.96 */
function books() {
  const b = new DemoBookSource();
  b.add('g1', '96', {
    base: {
      cost: 1,
      rtp: 0.96,
      books: [
        { id: 1, payout: 0, tags: [], events: [{ e: 'lose' }] },
        { id: 2, payout: 2, tags: ['win'], events: [{ e: 'win2' }] },
        { id: 3, payout: 1.6, tags: ['win'], events: [{ e: 'win16' }] },
      ],
      weights: [50, 40, 10],
    },
    bonusBuy: { cost: 50, rtp: 0.96, books: [{ id: 9, payout: 48, tags: ['holdWin'], events: [] }], weights: [1] },
  });
  return b;
}

async function setup(opts: { seamless?: Wallet; now?: () => number } = {}) {
  const store = new MemoryStore();
  const p = new Platform({ store, books: books(), seamless: opts.seamless, now: opts.now });
  await p.upsertGame(GAME);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT', 'BTC'] }, 'test');
  return p;
}

describe('platform', () => {
  it('launches, plays and settles a round on the internal wallet', async () => {
    const p = await setup();
    const { sessionId, launchUrl } = await p.createSession({ operatorId: HOUSE, playerId: 'alice', gameId: 'g1', currency: 'USDT' });
    expect(launchUrl).toContain(`session=${sessionId}`);
    const auth = await p.authenticate(sessionId);
    expect(auth.balance).toBe(1000 * MICRO);
    expect(auth.fairness.serverSeedHash).toHaveLength(64);
    const r = await p.play(sessionId, { mode: 'base', bet: 1 * MICRO });
    expect(r.balance).toBe(1000 * MICRO - MICRO + r.round.win);
    expect(r.round.status).toBe('closed');
    expect(r.book).toBeDefined();
    const txs = await p.roundTxs(r.round.id);
    expect(txs.map((t) => t.type)).toEqual(r.round.win > 0 ? ['bet', 'win'] : ['bet']);
  });

  it('charges the bonus buy price and rejects bets outside limits', async () => {
    const p = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'g1', currency: 'USDT' });
    const r = await p.play(sessionId, { mode: 'bonusBuy', bet: 2 * MICRO });
    expect(r.round.stake).toBe(100 * MICRO);
    expect(r.round.win).toBe(96 * MICRO);
    await expect(p.play(sessionId, { mode: 'base', bet: 500 * MICRO })).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED' });
    await expect(p.play(sessionId, { mode: 'base', bet: 0.01 * MICRO })).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED' });
  });

  it('refuses to play with insufficient funds and marks the round failed', async () => {
    const p = await setup();
    await p.updateOperator(HOUSE, { funBalance: 1 * MICRO }, 'test');
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'carol', gameId: 'g1', currency: 'USDT' });
    await expect(p.play(sessionId, { mode: 'base', bet: 5 * MICRO })).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
    const [round] = await p.rounds({});
    expect(round!.status).toBe('failed');
  });

  it('picks books provably fairly and verifies after rotation', async () => {
    const p = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'dave', gameId: 'g1', currency: 'USDT' });
    const plays = [];
    for (let i = 0; i < 5; i++) plays.push(await p.play(sessionId, { mode: 'base', bet: MICRO }));
    const { revealed } = await p.rotateSeed(sessionId);
    expect(await sha256Hex(revealed.serverSeed)).toBe(revealed.serverSeedHash);
    for (const pl of plays) {
      const ticket = await fairInt(100, revealed.serverSeed, pl.round.clientSeed, pl.round.nonce);
      const expectId = ticket < 50 ? 1 : ticket < 90 ? 2 : 3;
      expect(pl.round.bookId).toBe(expectId);
      const v = await p.verify(pl.round.id);
      expect(v.ok).toBe(true);
      expect(v.revealed).toBe(true);
    }
  });

  it('rolls up daily stats and reports GGR in USD', async () => {
    const day = Date.parse('2026-12-01T12:00:00Z');
    const p = await setup({ now: () => day });
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'erin', gameId: 'g1', currency: 'USDT' });
    let stake = 0;
    let win = 0;
    for (let i = 0; i < 20; i++) {
      const r = await p.play(sessionId, { mode: 'base', bet: MICRO });
      stake += r.round.stake;
      win += r.round.win;
    }
    const s = await p.summary({ from: '2026-12-01', to: '2026-12-01' });
    expect(s.totals.rounds).toBe(20);
    expect(s.totals.stake).toBe(stake);
    expect(s.totals.ggr).toBe(stake - win);
    expect(s.totals.players).toBe(1);
    expect(s.byGame[0]!.gameId).toBe('g1');
  });

  it('fun mode uses a session balance and stays out of reports', async () => {
    const p = await setup();
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'fun1', gameId: 'g1', currency: 'USDT', mode: 'fun' });
    const r = await p.play(sessionId, { mode: 'base', bet: MICRO });
    expect(r.balance).toBe(1000 * MICRO - MICRO + r.round.win);
    const s = await p.summary({ from: '2000-01-01', to: '2100-01-01' });
    expect(s.totals.rounds).toBe(0);
  });

  it('seamless wallet: rolls back when the debit fails, keeps wins pending until paid', async () => {
    let failDebit = true;
    let failCredit = true;
    let balance = 100 * MICRO;
    const seen: string[] = [];
    const w: Wallet = {
      balance: async () => balance,
      debit: async (_o, _p, c) => {
        seen.push(c.type);
        if (failDebit) throw new PlatformError('WALLET_ERROR', 'timeout');
        balance -= c.amount;
        return balance;
      },
      credit: async (_o, _p, c) => {
        if (failCredit) throw new PlatformError('WALLET_ERROR', 'down');
        balance += c.amount;
        return balance;
      },
      rollback: async (_o, _p, c) => {
        seen.push('rollback:' + c.refTxId);
        return balance;
      },
    };
    const p = await setup({ seamless: w });
    await p.createOperator({ id: 'op2', name: 'Op Two', walletMode: 'seamless', walletUrl: 'https://wallet.test' }, 'test');
    const { sessionId } = await p.createSession({ operatorId: 'op2', playerId: 'x', gameId: 'g1', currency: 'USDT' });
    await expect(p.play(sessionId, { mode: 'base', bet: MICRO })).rejects.toMatchObject({ code: 'WALLET_ERROR' });
    const [r1] = await p.rounds({});
    expect(r1!.status).toBe('rolledBack');
    expect(seen[1]).toBe(`rollback:${r1!.id}:bet`);

    failDebit = false;
    // force a win book: bonus buy always pays 48×
    await expect(p.play(sessionId, { mode: 'bonusBuy', bet: MICRO })).rejects.toMatchObject({ code: 'WALLET_ERROR' });
    const pending = await p.store.list('txs', { where: { status: 'pending' } });
    expect(pending).toHaveLength(1);
    failCredit = false;
    const res = await p.retryPending({ force: true });
    expect(res.paid).toBe(1);
    const r2 = await p.round(pending[0]!.roundId!);
    expect(r2.status).toBe('closed');
    expect(balance).toBe(100 * MICRO - 50 * MICRO + 48 * MICRO);
  });

  it('verifies operator request signatures and rejects stale ones', async () => {
    const now = 1_800_000_000_000;
    const p = await setup({ now: () => now });
    const op = await p.operator(HOUSE);
    const body = JSON.stringify({ hello: 1 });
    const sig = await hmacHex(op.secret, `${now}.${body}`);
    await expect(p.verifyOperator(HOUSE, String(now), sig, body)).resolves.toMatchObject({ id: HOUSE });
    await expect(p.verifyOperator(HOUSE, String(now), sig, body + ' ')).rejects.toMatchObject({ code: 'BAD_SIGNATURE' });
    await expect(p.verifyOperator(HOUSE, String(now - 10 * 60_000), await hmacHex(op.secret, `${now - 10 * 60_000}.${body}`), body)).rejects.toMatchObject({ code: 'BAD_SIGNATURE' });
  });

  it('admin auth with roles, and every change is audited', async () => {
    const p = await setup();
    await p.createAdmin({ email: 'Owner@x.io', name: 'Owner', role: 'owner', password: 'pw-1' }, 'system');
    await p.createAdmin({ email: 'view@x.io', name: 'Viewer', role: 'viewer', password: 'pw-2' }, 'system');
    await expect(p.login('owner@x.io', 'wrong')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    const { token } = await p.login('owner@x.io', 'pw-1');
    const v = await p.login('view@x.io', 'pw-2');
    await dispatch(p, 'admin', 'updateGame', { id: 'g1', patch: { status: 'disabled' } }, token);
    await expect(dispatch(p, 'admin', 'updateGame', { id: 'g1', patch: { status: 'live' } }, v.token)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(dispatch(p, 'admin', 'games', {}, 'nope')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    const audit = (await dispatch(p, 'admin', 'audit', {}, token)) as { action: string }[];
    expect(audit.map((a) => a.action)).toContain('game.update');
    // disabled game cannot launch
    await expect(p.createSession({ operatorId: HOUSE, playerId: 'z', gameId: 'g1', currency: 'USDT' })).rejects.toMatchObject({ code: 'GAME_DISABLED' });
    // operator secrets are masked for viewers
    const op = (await dispatch(p, 'admin', 'operator', { id: HOUSE }, v.token)) as { secret: string };
    expect(op.secret).toContain('…');
  });
});
