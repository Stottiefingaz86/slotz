/**
 * Isomorphic crypto on WebCrypto (browsers and Node 20+), so the same core runs
 * on the server and in the browser demo.
 */
const enc = new TextEncoder();
const subtle = globalThis.crypto.subtle;
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export const randomHex = (bytes = 32) => hex(globalThis.crypto.getRandomValues(new Uint8Array(bytes)));
export const randomId = (prefix = '') => prefix + randomHex(10);

export async function sha256Hex(s: string) {
  return hex(await subtle.digest('SHA-256', enc.encode(s)));
}

const keyCache = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string) {
  let k = keyCache.get(secret);
  if (!k) {
    k = subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    if (keyCache.size > 500) keyCache.clear();
    keyCache.set(secret, k);
  }
  return k;
}

export async function hmacBytes(secret: string, msg: string) {
  return new Uint8Array(await subtle.sign('HMAC', await hmacKey(secret), enc.encode(msg)));
}

export async function hmacHex(secret: string, msg: string) {
  return hex(await hmacBytes(secret, msg));
}

/** constant-time string compare */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** PBKDF2-SHA256 work factor for new passwords (OWASP 2023+); older hashes were made with LEGACY_ITER and are upgraded at the next sign-in */
export const PW_ITER = 600_000;
export const LEGACY_ITER = 120_000;
export async function hashPassword(password: string, salt = randomHex(16), iterations = PW_ITER) {
  const base = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations }, base, 256);
  return { hash: hex(bits), salt, iter: iterations };
}
/** check a password against a stored hash (any work factor); `upgrade` says it should be re-hashed at today's */
export async function verifyPassword(password: string, rec: { passwordHash?: string; salt?: string; pwIter?: number }) {
  if (!rec.passwordHash || !rec.salt) return { ok: false, upgrade: false };
  const iter = rec.pwIter ?? LEGACY_ITER;
  const { hash } = await hashPassword(password, rec.salt, iter);
  const ok = safeEqual(hash, rec.passwordHash);
  return { ok, upgrade: ok && iter < PW_ITER };
}

const MAX = 2 ** 48;

/**
 * Provably fair integer in [0, total): HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`),
 * 48-bit chunks with rejection sampling. Identical to the maths SDK and the game client.
 */
export async function fairInt(total: number, serverSeed: string, clientSeed: string, nonce: number): Promise<number> {
  if (!Number.isSafeInteger(total) || total <= 0 || total > MAX) throw new Error(`bad total ${total}`);
  const limit = Math.floor(MAX / total) * total;
  for (let cursor = 0; cursor < 1000; cursor++) {
    const h = await hmacBytes(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
    const v = new DataView(h.buffer);
    for (let off = 0; off + 6 <= h.byteLength; off += 6) {
      const n = v.getUint16(off) * 2 ** 32 + v.getUint32(off + 2);
      if (n < limit) return n % total;
    }
  }
  throw new Error('fairInt exhausted');
}
