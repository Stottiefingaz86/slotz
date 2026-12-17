import { describe, expect, it } from 'vitest';
import { checkCode } from '../src/totp.js';

describe('totp', () => {
  // RFC 6238 test secret "12345678901234567890" (SHA-1): 94287082 at T=59s, so 287082 for six digits
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  it('accepts the RFC code and rejects others', async () => {
    expect(await checkCode(secret, '287082', 59_000)).toBe(true);
    expect(await checkCode(secret, '287 082', 59_000)).toBe(true);
    expect(await checkCode(secret, '287083', 59_000)).toBe(false);
    expect(await checkCode(secret, '28708', 59_000)).toBe(false);
  });
});
