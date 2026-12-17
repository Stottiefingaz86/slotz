/** Two-factor codes (RFC 6238 TOTP, SHA-1, 6 digits, 30 s): checked by the server for accounts, and usable in the browser */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function newSecret(bytes = 20) {
  const b = globalThis.crypto.getRandomValues(new Uint8Array(bytes));
  let bits = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}

function fromB32(s: string) {
  let bits = '';
  for (const ch of s.replace(/=+$/, '').toUpperCase()) {
    const v = B32.indexOf(ch);
    if (v < 0) continue;
    bits += v.toString(2).padStart(5, '0');
  }
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}

/** the code for one 30-second step (exported for tests and tools) */
export async function codeAt(secret: string, step: number) {
  const key = await globalThis.crypto.subtle.importKey('raw', fromB32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, step);
  new DataView(msg).setUint32(0, Math.floor(step / 2 ** 32));
  const h = new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', key, msg));
  const o = h[h.length - 1]! & 15;
  const n = ((h[o]! & 127) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!;
  return String(n % 1_000_000).padStart(6, '0');
}

/** true when the code matches now, or one step either side (clock drift) */
export async function checkCode(secret: string, code: string, at = Date.now()) {
  const c = code.replace(/\D/g, '');
  if (c.length !== 6) return false;
  const step = Math.floor(at / 30_000);
  for (const d of [0, -1, 1]) if ((await codeAt(secret, step + d)) === c) return true;
  return false;
}

export const otpauth = (secret: string, account: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
