import { hmacHex } from './crypto.js';
import type { Store } from './store.js';
import { PlatformError, type Micros, type Operator, type Player } from './types.js';

/** One wallet movement request; `txId` is stable across retries (operators must be idempotent). */
export interface WalletCall {
  txId: string;
  roundId: string;
  gameId: string;
  sessionId: string;
  currency: string;
  amount: Micros;
  type: 'bet' | 'win' | 'rollback';
  /** for rollback: the tx being reversed */
  refTxId?: string;
  /** a win paid on an operator-granted free spin: lets the operator apply its bonus rules */
  promo?: { grantId: string; campaignId: string };
}

export interface Wallet {
  balance(op: Operator, player: Player, currency: string): Promise<Micros>;
  debit(op: Operator, player: Player, call: WalletCall): Promise<Micros>;
  credit(op: Operator, player: Player, call: WalletCall): Promise<Micros>;
  rollback(op: Operator, player: Player, call: WalletCall): Promise<Micros>;
}

/**
 * Ledger wallet kept by the platform: for operators on transfer/internal wallets
 * and for our own demo casino. Idempotent on txId.
 */
export class InternalWallet implements Wallet {
  constructor(private store: Store) {}

  /**
   * Changes to one account, queued one after another. A balance change is read → add → write, and the callers lock
   * different things (a game session, a sports bet, a claim), so without this two at once on the same account (two game
   * tabs, a spin while a bet settles) could both read the old balance and one change would be lost. This queue is per
   * server process: running several servers on one database needs the change done in one SQL statement instead
   * (docs/architecture/17-scaling-and-internal-services.md).
   */
  private queue = new Map<string, Promise<unknown>>();
  private serial<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.queue.get(id) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    const tail = run.catch(() => undefined);
    this.queue.set(id, tail);
    void tail.then(() => {
      if (this.queue.get(id) === tail) this.queue.delete(id);
    });
    return run;
  }

  private acctId(p: Player, cur: string) {
    return `${p.id}|${cur}`;
  }

  private async read(op: Operator, p: Player, cur: string) {
    const a = await this.store.get('accounts', this.acctId(p, cur));
    if (a) return a.balance;
    // new players on internal wallets start with the operator's demo float
    const open = op.openingBalance ?? op.funBalance;
    await this.store.put('accounts', { id: this.acctId(p, cur), playerId: p.id, operatorId: op.id, currency: cur, balance: open });
    return open;
  }

  balance(op: Operator, p: Player, cur: string) {
    return this.serial(this.acctId(p, cur), () => this.read(op, p, cur));
  }

  private move(op: Operator, p: Player, c: WalletCall, sign: 1 | -1) {
    return this.serial(this.acctId(p, c.currency), async () => {
      const done = await this.store.get('txs', c.txId);
      if (done?.status === 'ok') return done.balanceAfter ?? (await this.read(op, p, c.currency));
      const bal = await this.read(op, p, c.currency);
      const next = bal + sign * c.amount;
      if (next < 0) throw new PlatformError('INSUFFICIENT_FUNDS');
      await this.store.put('accounts', { id: this.acctId(p, c.currency), playerId: p.id, operatorId: op.id, currency: c.currency, balance: next });
      return next;
    });
  }

  debit(op: Operator, p: Player, c: WalletCall) {
    return this.move(op, p, c, -1);
  }
  credit(op: Operator, p: Player, c: WalletCall) {
    return this.move(op, p, c, 1);
  }
  rollback(op: Operator, p: Player, c: WalletCall) {
    return this.move(op, p, c, 1);
  }

  /**
   * A balance change outside a round (deposit, withdrawal, staff change, tip, reward, entry fee). Like a bet, it never
   * takes the balance below zero: it's refused, so what's recorded is always exactly what moved. (It used to stop at
   * zero, so a bet landing between a caller's balance check and this change could make a tip take less than it gave.)
   */
  adjust(op: Operator, p: Player, currency: string, amount: Micros) {
    return this.serial(this.acctId(p, currency), async () => {
      const bal = await this.read(op, p, currency);
      const next = bal + amount;
      if (next < 0) throw new PlatformError('INSUFFICIENT_FUNDS', 'That’s more than the balance');
      await this.store.put('accounts', { id: this.acctId(p, currency), playerId: p.id, operatorId: op.id, currency, balance: next });
      return next;
    });
  }
}

/**
 * Seamless wallet: the operator holds the money; we call their endpoints.
 * POST {walletUrl}/{balance|debit|credit|rollback}, JSON body, headers
 * X-Operator-Id, X-Timestamp, X-Signature = HMAC_SHA256(secret, `${timestamp}.${body}`).
 * Response: { balance: micros } or { error: CODE }.
 */
export class SeamlessWallet implements Wallet {
  constructor(private fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis), private timeoutMs = 8000) {}

  private async call(op: Operator, path: string, body: Record<string, unknown>, retries = 0): Promise<Micros> {
    if (!op.walletUrl) throw new PlatformError('WALLET_ERROR', 'operator has no wallet URL');
    const json = JSON.stringify(body);
    const ts = String(Date.now());
    const sig = await hmacHex(op.secret, `${ts}.${json}`);
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), this.timeoutMs);
        const res = await this.fetchImpl(`${op.walletUrl.replace(/\/$/, '')}/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-operator-id': op.id, 'x-timestamp': ts, 'x-signature': sig, 'x-request-id': `${body.txId ?? 'bal'}-${attempt}` },
          body: json,
          signal: ctl.signal,
        });
        clearTimeout(timer);
        const out = (await res.json().catch(() => ({}))) as { balance?: number; error?: string };
        if (out.error === 'INSUFFICIENT_FUNDS') throw new PlatformError('INSUFFICIENT_FUNDS');
        if (out.error === 'INVALID_SESSION') throw new PlatformError('INVALID_SESSION');
        if (out.error === 'LIMIT_EXCEEDED') throw new PlatformError('LIMIT_EXCEEDED');
        if (!res.ok || typeof out.balance !== 'number') throw new PlatformError('WALLET_ERROR', out.error ?? `HTTP ${res.status}`);
        return out.balance;
      } catch (e) {
        lastErr = e;
        if (e instanceof PlatformError && e.code !== 'WALLET_ERROR') throw e;
        if (attempt < retries) await new Promise((r) => setTimeout(r, 200 * 2 ** attempt));
      }
    }
    throw lastErr instanceof PlatformError ? lastErr : new PlatformError('WALLET_ERROR', String(lastErr));
  }

  balance(op: Operator, p: Player, currency: string) {
    return this.call(op, 'balance', { playerId: p.externalId, currency });
  }
  debit(op: Operator, p: Player, c: WalletCall) {
    // a bet is not retried: on timeout the round is rolled back instead
    return this.call(op, 'debit', { ...c, playerId: p.externalId });
  }
  credit(op: Operator, p: Player, c: WalletCall) {
    // wins and rollbacks are retried until acknowledged
    return this.call(op, 'credit', { ...c, playerId: p.externalId }, 4);
  }
  rollback(op: Operator, p: Player, c: WalletCall) {
    return this.call(op, 'rollback', { ...c, playerId: p.externalId }, 4);
  }
}
