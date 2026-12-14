/**
 * Wallet test harness: runs the checks an operator's seamless wallet must pass before go-live,
 * against their real endpoint, with their real signing secret. It moves only tiny amounts and
 * reverses what it can, so it is safe to point at a staging wallet with a funded test player.
 *
 * Every check is pass / warn / fail. A fail blocks go-live (money could be lost or double-paid);
 * a warn is something we strongly advise fixing.
 */
import { hmacHex, randomHex } from './crypto.js';

export type CheckStatus = 'pass' | 'warn' | 'fail';
export interface CheckResult {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
  ms?: number;
}
export interface WalletCheckInput {
  walletUrl: string;
  operatorId: string;
  secret: string;
  /** a funded test player on the operator's side */
  playerId: string;
  currency: string;
  /** amount to move per check, micros (default 0.01) */
  amount?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}
export interface WalletCheckReport {
  ok: boolean;
  passed: number;
  warned: number;
  failed: number;
  results: CheckResult[];
  startedAt: number;
  ms: number;
}

type Reply = { status: number; body: { balance?: number; error?: string }; ms: number; timedOut?: boolean };

export async function walletCheck(input: WalletCheckInput): Promise<WalletCheckReport> {
  const f = input.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const base = input.walletUrl.replace(/\/$/, '');
  const amt = input.amount ?? 10_000;
  const timeout = input.timeoutMs ?? 8000;
  const run = randomHex(4);
  const results: CheckResult[] = [];
  const startedAt = Date.now();
  const add = (id: string, name: string, status: CheckStatus, detail: string, ms?: number) => results.push({ id, name, status, detail, ms });

  async function call(path: string, body: Record<string, unknown>, opts: { badSig?: boolean; ageMs?: number } = {}): Promise<Reply> {
    const json = JSON.stringify(body);
    const ts = String(Date.now() - (opts.ageMs ?? 0));
    const sig = opts.badSig ? 'f'.repeat(64) : await hmacHex(input.secret, `${ts}.${json}`);
    const t0 = Date.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await f(`${base}/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-operator-id': input.operatorId, 'x-timestamp': ts, 'x-signature': sig, 'x-request-id': `check-${run}-${randomHex(3)}` },
        body: json,
        signal: ctl.signal,
      });
      const out = (await res.json().catch(() => ({}))) as Reply['body'];
      return { status: res.status, body: out, ms: Date.now() - t0 };
    } catch {
      return { status: 0, body: {}, ms: Date.now() - t0, timedOut: true };
    } finally {
      clearTimeout(timer);
    }
  }
  const tx = (k: string) => ({ txId: `chk-${run}-${k}`, roundId: `chk-${run}-${k}-r`, gameId: 'wallet-check', sessionId: `chk-${run}` });
  const who = { playerId: input.playerId, currency: input.currency };
  const bal = (r: Reply) => (typeof r.body.balance === 'number' ? r.body.balance : undefined);
  const fmt = (m?: number) => (m === undefined ? '—' : (m / 1e6).toFixed(6).replace(/0+$/, '').replace(/\.$/, ''));
  const latencies: number[] = [];
  const timed = async (path: string, body: Record<string, unknown>, opts?: Parameters<typeof call>[2]) => {
    const r = await call(path, body, opts);
    latencies.push(r.ms);
    return r;
  };
  const current = async () => bal(await timed('balance', who));

  // 1. reachability and balance shape
  const b0r = await timed('balance', who);
  const b0 = bal(b0r);
  if (b0r.timedOut) {
    add('reach', 'Wallet reachable', 'fail', `No reply from ${base}/balance within ${timeout} ms`);
    return finish();
  }
  if (b0 === undefined) {
    add('reach', 'Wallet reachable', 'fail', `balance replied HTTP ${b0r.status} ${JSON.stringify(b0r.body).slice(0, 120)}; expected { balance: micros }`);
    return finish();
  }
  add('reach', 'Balance call', 'pass', `HTTP ${b0r.status}, balance ${fmt(b0)} ${input.currency}`, b0r.ms);
  add('micros', 'Balance in integer micros', Number.isInteger(b0) && b0 >= 0 ? 'pass' : 'fail', Number.isInteger(b0) ? 'integer, non-negative' : `got ${b0}: amounts must be integer micro-units (1,000,000 = 1.00)`);
  if (b0 < amt * 4) {
    add('funds', 'Test player funded', 'fail', `Test player holds ${fmt(b0)}; fund it with at least ${fmt(amt * 4)} ${input.currency} and run again`);
    return finish();
  }

  // 2. security
  const bad = await timed('balance', who, { badSig: true });
  add('sig', 'Rejects a bad signature', bal(bad) === undefined ? 'pass' : 'fail', bal(bad) === undefined ? `refused (HTTP ${bad.status})` : 'answered a request with a forged signature: anyone could move money');
  const stale = await timed('balance', who, { ageMs: 10 * 60_000 });
  add('stale', 'Rejects stale timestamps', bal(stale) === undefined ? 'pass' : 'warn', bal(stale) === undefined ? `refused a 10-minute-old request (HTTP ${stale.status})` : 'accepted a request signed 10 minutes ago; refuse anything older than ~5 minutes to stop replays');

  // 3. debit and its idempotency
  const d1 = await timed('debit', { ...who, ...tx('d1'), amount: amt, type: 'bet' });
  const b1 = bal(d1);
  add('debit', 'Debit (bet)', b1 === b0 - amt ? 'pass' : 'fail', b1 === b0 - amt ? `${fmt(b0)} → ${fmt(b1)}` : `expected ${fmt(b0 - amt)}, got ${fmt(b1)} ${d1.body.error ?? ''}`, d1.ms);
  const d1b = await timed('debit', { ...who, ...tx('d1'), amount: amt, type: 'bet' });
  const after = await current();
  add('debit-idem', 'Debit is idempotent on txId', after === b1 ? 'pass' : 'fail', after === b1 ? `retry returned ${fmt(bal(d1b))}, no second charge` : `a retried bet charged the player again (${fmt(b1)} → ${fmt(after)})`);

  // 4. credit and its idempotency
  const c1 = await timed('credit', { ...who, ...tx('c1'), amount: amt * 2, type: 'win' });
  const b2 = bal(c1);
  add('credit', 'Credit (win)', b2 === (after ?? 0) + amt * 2 ? 'pass' : 'fail', `${fmt(after)} → ${fmt(b2)} ${c1.body.error ?? ''}`, c1.ms);
  await timed('credit', { ...who, ...tx('c1'), amount: amt * 2, type: 'win' });
  const b2b = await current();
  add('credit-idem', 'Credit is idempotent on txId', b2b === b2 ? 'pass' : 'fail', b2b === b2 ? 'retried win paid once' : `a retried win paid twice (${fmt(b2)} → ${fmt(b2b)})`);

  // 5. rollback of a real debit, idempotent
  const d2 = await timed('debit', { ...who, ...tx('d2'), amount: amt, type: 'bet' });
  const b3 = bal(d2);
  const rb = await timed('rollback', { ...who, ...tx('rb2'), amount: amt, type: 'rollback', refTxId: tx('d2').txId });
  const b4 = bal(rb);
  add('rollback', 'Rollback refunds the bet', b3 !== undefined && b4 === b3 + amt ? 'pass' : 'fail', `${fmt(b3)} → ${fmt(b4)} ${rb.body.error ?? ''}`, rb.ms);
  await timed('rollback', { ...who, ...tx('rb2'), amount: amt, type: 'rollback', refTxId: tx('d2').txId });
  const b4b = await current();
  add('rollback-idem', 'Rollback is idempotent', b4b === b4 ? 'pass' : 'fail', b4b === b4 ? 'retried rollback refunded once' : `refunded twice (${fmt(b4)} → ${fmt(b4b)})`);

  // 6. rollback of a bet the wallet never took must not create money
  const ghost = await timed('rollback', { ...who, ...tx('rb-ghost'), amount: amt, type: 'rollback', refTxId: `chk-${run}-never-sent` });
  const b5 = await current();
  add('rollback-ghost', 'Rollback of an unknown bet pays nothing', b5 === b4b ? 'pass' : 'fail', b5 === b4b ? `acknowledged without paying (${ghost.body.error ?? 'balance ' + fmt(bal(ghost))})` : `refunded a bet it never took (${fmt(b4b)} → ${fmt(b5)}): a timed-out bet would be paid back twice`);

  // 7. insufficient funds
  const big = await timed('debit', { ...who, ...tx('big'), amount: (b5 ?? 0) + 1_000_000, type: 'bet' });
  const b6 = await current();
  add('nsf', 'Refuses a bet above the balance', big.body.error === 'INSUFFICIENT_FUNDS' && b6 === b5 ? 'pass' : bal(big) === undefined && b6 === b5 ? 'warn' : 'fail',
    big.body.error === 'INSUFFICIENT_FUNDS' ? 'INSUFFICIENT_FUNDS, balance unchanged' : bal(big) === undefined ? `refused, but with "${big.body.error ?? 'HTTP ' + big.status}"; use the code INSUFFICIENT_FUNDS so the game can say so` : 'accepted a bet larger than the balance');

  // 8. precision
  const odd = 123_457;
  const dp = await timed('debit', { ...who, ...tx('odd'), amount: odd, type: 'bet' });
  const b7 = bal(dp);
  add('precision', 'Keeps 6-decimal precision', b7 === (b6 ?? 0) - odd ? 'pass' : 'fail', b7 === (b6 ?? 0) - odd ? 'a 0.123457 bet moved exactly 0.123457' : `0.123457 bet moved ${fmt((b6 ?? 0) - (b7 ?? 0))}: rounding loses money on crypto stakes`);
  await timed('rollback', { ...who, ...tx('odd-rb'), amount: odd, type: 'rollback', refTxId: tx('odd').txId });

  // 9. unknown player
  const ghostP = await timed('balance', { playerId: `no-such-player-${run}`, currency: input.currency });
  add('unknown-player', 'Rejects an unknown player', bal(ghostP) === undefined ? 'pass' : 'warn', bal(ghostP) === undefined ? `refused (${ghostP.body.error ?? 'HTTP ' + ghostP.status})` : 'returned a balance for a player that does not exist; reply INVALID_SESSION');

  // 10. latency
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
  add('latency', 'Response time', p95 <= 500 ? 'pass' : p95 <= 1500 ? 'warn' : 'fail', `p95 ${p95} ms over ${latencies.length} calls (aim for under 500 ms; bets time out at 8 s)`);

  // leave the test player where we found them (net: −amt +2·amt −odd +odd = +amt from the win)
  await timed('debit', { ...who, ...tx('restore'), amount: amt, type: 'bet' });

  return finish();

  function finish(): WalletCheckReport {
    const passed = results.filter((r) => r.status === 'pass').length;
    const warned = results.filter((r) => r.status === 'warn').length;
    const failed = results.filter((r) => r.status === 'fail').length;
    return { ok: failed === 0, passed, warned, failed, results, startedAt, ms: Date.now() - startedAt };
  }
}
