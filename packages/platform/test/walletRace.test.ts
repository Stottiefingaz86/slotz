import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry, type Tx } from '../src/types.js';

const DICE: GameEntry = { id: 'dice', name: 'Dice', studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '—', volatility: 'you choose', maxWinX: 9900, rtpVariants: { '96': 0.99 }, url: 'games/dice/', releasedAt: '2026-12-18', status: 'live', description: 'test' };

/** a store that answers after a short random wait, like a real database, so overlapping calls really overlap */
function slowStore() {
  const mem = new MemoryStore();
  const wait = () => new Promise((r) => setTimeout(r, Math.random() * 3));
  return new Proxy(mem, {
    get(t, k) {
      const v = (t as unknown as Record<string | symbol, unknown>)[k];
      if (typeof v !== 'function' || !['get', 'put', 'list', 'count'].includes(String(k))) return v;
      return async (...a: unknown[]) => {
        await wait();
        const out = await (v as (...x: unknown[]) => unknown).apply(t, a);
        await wait();
        return out;
      };
    },
  }) as MemoryStore;
}

describe('one balance, many things at once', () => {
  it('bets from two game tabs at the same time never lose a balance change', async () => {
    const store = slowStore();
    const p = new Platform({ store, books: new DemoBookSource() });
    await p.upsertGame(DICE);
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], openingBalance: 1000 * MICRO } as never, 'test');
    const pid = `${HOUSE}:bob`;
    const tab = async () => (await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'dice', currency: 'USDT', mode: 'real' } as never)).sessionId;
    const [a, b] = [await tab(), await tab()];
    const bet = (s: string) => dispatch(p, 'game', 'diceBet', { session: s, bet: 1 * MICRO, target: 50.5, over: true });
    const jobs: Promise<unknown>[] = [];
    for (let i = 0; i < 40; i++) jobs.push(bet(a), bet(b));
    await Promise.all(jobs);
    const txs = (await store.list('txs', { where: { playerId: pid } as Partial<Tx> })) as Tx[];
    const moved = txs.filter((t) => t.status === 'ok').reduce((s, t) => s + (t.type === 'bet' ? -t.amount : t.amount), 0);
    expect(txs.filter((t) => t.type === 'bet')).toHaveLength(80);
    expect(await p.playerBalance(pid, 'USDT')).toBe(1000 * MICRO + moved);
  });
});

describe('the ledger has every money movement', () => {
  it('deposits and staff balance changes are in the hash-chained ledger, and the chain still checks', async () => {
    const store = new MemoryStore();
    const p = new Platform({ store, books: new DemoBookSource() });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], openingBalance: 0 } as never, 'test');
    await p.updateSettings({ testDeposits: true } as never, 'test');
    await p.upsertGame(DICE);
    await p.createSession({ operatorId: HOUSE, playerId: 'ann', gameId: 'dice', currency: 'USDT', mode: 'real' } as never);
    const pid = `${HOUSE}:ann`;
    await p.testDeposit(HOUSE, 'ann', 'USDT', 40);
    await p.adjustBalance(pid, 'USDT', 5 * MICRO, 'goodwill', 'staff@test');
    const txs = (await store.list('txs', { where: { playerId: pid } as Partial<Tx> })) as Tx[];
    const ledger = (await store.list('ledger', { where: { playerId: pid } as never })) as { txId: string; type: string }[];
    for (const t of txs) expect(ledger.some((e) => e.txId === t.id)).toBe(true);
    expect(ledger.map((e) => e.type).sort()).toEqual(expect.arrayContaining(['adjust', 'deposit']));
    expect((await p.verifyChain('ledger')).ok).toBe(true);
    expect(await p.playerBalance(pid, 'USDT')).toBe(45 * MICRO);
  });
});

describe('spending outside a round never takes more than the balance', () => {
  it('a bet landing between a tip’s balance check and its change: the tip is refused, nothing is made', async () => {
    const { InternalWallet } = await import('../src/wallet.js');
    for (let run = 0; run < 20; run++) {
      const store = slowStore();
      const w = new InternalWallet(store);
      const op = { id: HOUSE, openingBalance: 10 * MICRO } as never;
      const pl = { id: `${HOUSE}:cat` } as never;
      await w.balance(op, pl, 'USDT');
      // the tip's caller saw $10 and went ahead; a $5 bet lands just before its change
      const bet = w.debit(op, pl, { txId: `r${run}:bet`, roundId: `r${run}`, gameId: 'dice', sessionId: 's', currency: 'USDT', amount: 5 * MICRO, type: 'bet' }).then(() => 5 * MICRO, () => 0);
      const tip = w.adjust(op, pl, 'USDT', -10 * MICRO).then(() => 10 * MICRO, () => 0);
      const [took, bet5] = await Promise.all([tip, bet]);
      const left = await w.balance(op, pl, 'USDT');
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left).toBe(10 * MICRO - took - bet5);
      expect(took + bet5).toBeLessThanOrEqual(10 * MICRO);
    }
  });
});
