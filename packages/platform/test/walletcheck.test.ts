import { describe, expect, it } from 'vitest';
import { sandboxFetch } from '../src/sandboxWallet.js';
import { walletCheck } from '../src/walletCheck.js';

const secrets = (id: string) => (id === 'op1' ? 'sk_test_secret' : undefined);
const base = { operatorId: 'op1', secret: 'sk_test_secret', playerId: 'test-player-1', currency: 'USDT', fetchImpl: sandboxFetch(secrets) };

describe('wallet test harness', () => {
  it('a correct wallet passes every check', async () => {
    const r = await walletCheck({ ...base, walletUrl: 'sandbox://reference' });
    const bad = r.results.filter((x) => x.status !== 'pass');
    expect(bad, JSON.stringify(bad)).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.passed).toBeGreaterThanOrEqual(14);
  });

  it('catches the classic mistakes: replays, double charges, ghost refunds', async () => {
    const r = await walletCheck({ ...base, playerId: 'test-player-2', walletUrl: 'sandbox://naive' });
    const st = Object.fromEntries(r.results.map((x) => [x.id, x.status]));
    expect(r.ok).toBe(false);
    expect(st['debit-idem']).toBe('fail');
    expect(st['credit-idem']).toBe('fail');
    expect(st['rollback-ghost']).toBe('fail');
    expect(st['stale']).toBe('warn');
    expect(st['sig']).toBe('pass');
  });

  it('a wrong secret is reported as unreachable / refused, not as passing', async () => {
    const r = await walletCheck({ ...base, secret: 'wrong', walletUrl: 'sandbox://reference' });
    expect(r.ok).toBe(false);
    expect(r.results[0]!.status).toBe('fail');
  });
});
