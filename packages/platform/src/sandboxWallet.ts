/**
 * Sandbox seamless wallets that speak our wallet protocol, for operators to compare against and for
 * the back office to demo the wallet check without a real endpoint.
 *
 *  - `reference`: what a correct wallet does (signature + timestamp check, idempotent on txId,
 *     rollback only of a bet it took, INSUFFICIENT_FUNDS, INVALID_SESSION for unknown players).
 *  - `naive`: the classic integration mistakes (no replay protection, no idempotency, refunds any rollback).
 *
 * Exposed as a fetch implementation for URLs `sandbox://reference` and `sandbox://naive`.
 */
import { hmacHex, safeEqual } from './crypto.js';

type Kind = 'reference' | 'naive';
interface State {
  balances: Map<string, number>;
  txs: Map<string, { balance: number; kind: string; amount: number; rolledBack?: boolean }>;
}
const states = new Map<string, State>();
const KNOWN = /^(test|player|p-|demo)/i;

function state(kind: Kind, op: string) {
  const k = `${kind}|${op}`;
  let s = states.get(k);
  if (!s) states.set(k, (s = { balances: new Map(), txs: new Map() }));
  return s;
}

export async function sandboxWalletReply(kind: Kind, secrets: (opId: string) => string | undefined, action: string, headers: Record<string, string>, raw: string): Promise<{ status: number; body: object }> {
  const opId = headers['x-operator-id'] ?? '';
  const secret = secrets(opId);
  const ts = headers['x-timestamp'] ?? '';
  if (!secret || !safeEqual(await hmacHex(secret, `${ts}.${raw}`), headers['x-signature'] ?? '')) return { status: 401, body: { error: 'BAD_SIGNATURE' } };
  if (kind === 'reference' && Math.abs(Date.now() - Number(ts)) > 5 * 60_000) return { status: 401, body: { error: 'STALE_REQUEST' } };
  const b = JSON.parse(raw || '{}') as { playerId: string; currency: string; amount?: number; txId?: string; refTxId?: string };
  const s = state(kind, opId);
  if (kind === 'reference' && !KNOWN.test(b.playerId ?? '')) return { status: 200, body: { error: 'INVALID_SESSION' } };
  const key = `${b.playerId}|${b.currency}`;
  const bal = s.balances.get(key) ?? 500_000_000;
  if (action === 'balance') return { status: 200, body: { balance: bal } };
  const amount = Math.round(b.amount ?? 0);
  if (!(amount >= 0)) return { status: 200, body: { error: 'BAD_REQUEST' } };
  if (kind === 'reference' && b.txId && s.txs.has(b.txId)) return { status: 200, body: { balance: s.txs.get(b.txId)!.balance } };
  let next = bal;
  if (action === 'debit') {
    if (bal < amount) return { status: 200, body: { error: 'INSUFFICIENT_FUNDS' } };
    next = bal - amount;
  } else if (action === 'credit') next = bal + amount;
  else if (action === 'rollback') {
    if (kind === 'reference') {
      const ref = b.refTxId ? s.txs.get(b.refTxId) : undefined;
      // only a bet we actually took, and only once
      if (ref && ref.kind === 'debit' && !ref.rolledBack) {
        next = bal + ref.amount;
        ref.rolledBack = true;
      }
    } else next = bal + amount;
  } else return { status: 404, body: { error: 'NOT_FOUND' } };
  s.balances.set(key, next);
  if (b.txId) s.txs.set(b.txId, { balance: next, kind: action, amount });
  return { status: 200, body: { balance: next } };
}

/** fetch() for sandbox://reference/... and sandbox://naive/...; anything else goes to the real fetch */
export function sandboxFetch(secrets: (opId: string) => string | undefined, real: typeof fetch = globalThis.fetch?.bind(globalThis)): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const m = /^sandbox:\/\/(reference|naive)\/(\w+)$/.exec(url);
    if (!m) return real(input, init);
    const h: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => (h[k.toLowerCase()] = v));
    const r = await sandboxWalletReply(m[1] as Kind, secrets, m[2]!, h, String(init?.body ?? ''));
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}
