import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { checkPasswordRules, deviceLabel, isBreachedPassword, isCommonPassword, isDisposableEmail, maskIp } from '../src/security.js';
import { MemoryStore } from '../src/store.js';
import { codeAt } from '../src/totp.js';
import { MICRO } from '../src/types.js';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const at = (device: string, ua = MAC, country = 'ES') => ({ device, ua, country, ip: '81.34.12.9', origin: 'https://raw.test' });

async function server(opts: { requireStaffMfa?: boolean; clock?: { t: number } } = {}) {
  const clock = opts.clock ?? { t: Date.now() };
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), playerAuth: true, sessionSecret: 'test-secret-0123456789', requireStaffMfa: opts.requireStaffMfa, now: () => clock.t });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 5000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updateSettings({ showOtp: true }, 'test');
  return { p, clock };
}
type Reg = { playerId: string; playerToken: string; pwBreached?: boolean };
const PW = 'quiet-harbour-27';

describe('password and email rules', () => {
  it('turns away common, short and email-based passwords, and throwaway inboxes', async () => {
    expect(isCommonPassword('Password123')).toBe(true);
    expect(isCommonPassword('qwerty123!')).toBe(true);
    expect(isCommonPassword('casino2026')).toBe(true);
    expect(isCommonPassword('chris1986!', 'chris@raw.test')).toBe(true);
    expect(isCommonPassword(PW)).toBe(false);
    expect(() => checkPasswordRules('short1')).toThrow(/10 characters/);
    expect(() => checkPasswordRules('letmein12345')).toThrow(/too easy/);
    expect(isDisposableEmail('bot@mailinator.com')).toBe(true);
    expect(isDisposableEmail('chris@gmail.com')).toBe(false);
    const { p } = await server();
    await expect(dispatch(p, 'lobby', 'register', { email: 'bot@yopmail.com', password: PW })).rejects.toThrow(/throwaway/);
    await expect(dispatch(p, 'lobby', 'register', { email: 'x@raw.test', password: 'password123!' })).rejects.toThrow(/too easy/);
    expect(deviceLabel(MAC)).toBe('Chrome on Mac');
    expect(deviceLabel(PHONE)).toBe('Safari on iPhone');
    expect(maskIp('81.34.12.9')).toBe('81.34.x.x');
  });

  it('checks Have I Been Pwned with only a 5-character hash prefix, and fails open', async () => {
    let asked = '';
    // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    const fake = (async (url: string) => {
      asked = url;
      return new Response('1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\n0000000000000000000000000000000000A:0');
    }) as unknown as typeof fetch;
    expect(await isBreachedPassword('password', fake)).toBe(true);
    expect(asked).toBe('https://api.pwnedpasswords.com/range/5BAA6');
    expect(await isBreachedPassword('not-in-the-list-9', fake)).toBe(false);
    const down = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await isBreachedPassword('password', down)).toBe(false);
  });
});

describe('sessions, devices and step-up', () => {
  it('lists where the account is signed in, alerts on a new device, and signs devices out', async () => {
    const { p } = await server();
    const r = (await dispatch(p, 'lobby', 'register', { email: 'ann@raw.test', password: PW }, undefined, at('dev-mac'))) as Reg;
    const phone = (await dispatch(p, 'lobby', 'login', { email: 'ann@raw.test', password: PW }, undefined, at('dev-phone', PHONE, 'PT'))) as Reg;
    const info = (await dispatch(p, 'lobby', 'security', { playerId: r.playerId }, phone.playerToken)) as { sessions: { id: string; device: string; current: boolean; country?: string }[]; alerts: { text: string }[] };
    expect(info.sessions.map((s) => [s.device, s.current])).toEqual([['Safari on iPhone', true], ['Chrome on Mac', false]]);
    expect(info.alerts.at(-1)!.text).toBe('New sign-in on Safari on iPhone in PT (81.34.x.x)');
    // the phone signs the Mac out: its key stops working at once
    const mac = info.sessions.find((s) => !s.current)!;
    await dispatch(p, 'lobby', 'revokeSession', { playerId: r.playerId, sessionId: mac.id }, phone.playerToken);
    await expect(dispatch(p, 'lobby', 'security', { playerId: r.playerId }, r.playerToken)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    // log out ends this device only
    const again = (await dispatch(p, 'lobby', 'login', { email: 'ann@raw.test', password: PW }, undefined, at('dev-mac'))) as Reg;
    await dispatch(p, 'lobby', 'logout', { playerId: r.playerId }, phone.playerToken);
    await expect(dispatch(p, 'lobby', 'security', { playerId: r.playerId }, phone.playerToken)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await dispatch(p, 'lobby', 'security', { playerId: r.playerId }, again.playerToken)).toBeTruthy();
  });

  it('asks for the password again before sensitive changes, and a wrong one never signs the page out', async () => {
    const { p } = await server();
    const r = (await dispatch(p, 'lobby', 'register', { email: 'bo@raw.test', password: PW }, undefined, at('d1'))) as Reg;
    const other = (await dispatch(p, 'lobby', 'login', { email: 'bo@raw.test', password: PW }, undefined, at('d2'))) as Reg;
    await expect(dispatch(p, 'lobby', 'changePassword', { playerId: r.playerId, next: 'new-lantern-55' }, r.playerToken)).rejects.toMatchObject({ code: 'REAUTH_REQUIRED' });
    await expect(dispatch(p, 'lobby', 'changePassword', { playerId: r.playerId, password: 'wrong-guess-1', next: 'new-lantern-55' }, r.playerToken)).rejects.toMatchObject({ code: 'REAUTH_REQUIRED' });
    // the session still works after a wrong guess
    expect(await dispatch(p, 'lobby', 'security', { playerId: r.playerId }, r.playerToken)).toBeTruthy();
    await expect(dispatch(p, 'lobby', 'changePassword', { playerId: r.playerId, password: PW, next: 'qwerty12345' }, r.playerToken)).rejects.toThrow(/too easy/);
    const ch = (await dispatch(p, 'lobby', 'changePassword', { playerId: r.playerId, password: PW, next: 'new-lantern-55' }, r.playerToken, at('d1'))) as { playerToken: string };
    // every other device is out, this one carries on with its new key
    await expect(dispatch(p, 'lobby', 'security', { playerId: r.playerId }, other.playerToken)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(dispatch(p, 'lobby', 'security', { playerId: r.playerId }, r.playerToken)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    const info = (await dispatch(p, 'lobby', 'security', { playerId: r.playerId }, ch.playerToken)) as { sessions: unknown[] };
    expect(info.sessions).toHaveLength(1);
    await expect(dispatch(p, 'lobby', 'login', { email: 'bo@raw.test', password: PW })).rejects.toThrow(/wrong email or password/);
    expect(await dispatch(p, 'lobby', 'login', { email: 'bo@raw.test', password: 'new-lantern-55' })).toBeTruthy();
    // 2-step off: the password as well as the code
    const b = (await dispatch(p, 'lobby', 'tfa', { playerId: r.playerId, action: 'begin' }, ch.playerToken)) as { secret: string };
    await dispatch(p, 'lobby', 'tfa', { playerId: r.playerId, action: 'confirm', code: await codeAt(b.secret, Math.floor(Date.now() / 30_000)) }, ch.playerToken);
    await expect(dispatch(p, 'lobby', 'tfa', { playerId: r.playerId, action: 'off', code: await codeAt(b.secret, Math.floor(Date.now() / 30_000)), password: 'nope-nope-1' }, ch.playerToken)).rejects.toMatchObject({ code: 'REAUTH_REQUIRED' });
  });

  it('gives an unknown email the same answer as a wrong password', async () => {
    const { p } = await server();
    await dispatch(p, 'lobby', 'register', { email: 'cy@raw.test', password: PW });
    const a = await dispatch(p, 'lobby', 'login', { email: 'cy@raw.test', password: 'wrong-guess-1' }).catch((e) => e.message);
    const b = await dispatch(p, 'lobby', 'login', { email: 'nobody@raw.test', password: 'wrong-guess-1' }).catch((e) => e.message);
    expect(a).toBe(b);
  });

  it('tags accounts that share a device, and keeps them out of rain', async () => {
    const { p } = await server();
    const a = (await dispatch(p, 'lobby', 'register', { email: 'farm1@raw.test', password: PW }, undefined, at('same-box'))) as Reg;
    const b = (await dispatch(p, 'lobby', 'register', { email: 'farm2@raw.test', password: PW }, undefined, at('same-box'))) as Reg;
    for (const r of [a, b]) expect((await p.store.get('players', `${HOUSE}:${r.playerId}`))!.tags).toContain('shared-device');
    const info = (await dispatch(p, 'lobby', 'rainInfo', { playerId: b.playerId }, b.playerToken)) as { eligible: boolean; why?: string };
    expect(info.eligible).toBe(false);
  });
});

describe('back office', () => {
  it('makes staff set up a second factor, and ends idle sessions', async () => {
    const clock = { t: Date.now() };
    const { p } = await server({ requireStaffMfa: true, clock });
    await p.createAdmin({ email: 'ops@raw.test', name: 'Ops', role: 'owner', password: 'k3-river-lamp-7' }, 'system');
    const s = (await dispatch(p, 'admin', 'login', { email: 'ops@raw.test', password: 'k3-river-lamp-7' })) as { token: string; mustSetupMfa?: boolean };
    expect(s.mustSetupMfa).toBe(true);
    await expect(dispatch(p, 'admin', 'players', {}, s.token)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const me = (await dispatch(p, 'admin', 'me', {}, s.token)) as { limited: boolean };
    expect(me.limited).toBe(true);
    const b = (await dispatch(p, 'admin', 'tfa', { action: 'begin' }, s.token)) as { secret: string };
    await dispatch(p, 'admin', 'tfa', { action: 'confirm', code: await codeAt(b.secret, Math.floor(clock.t / 30_000)) }, s.token);
    // set up: the same session opens up
    expect(await dispatch(p, 'admin', 'players', {}, s.token)).toBeTruthy();
    // with only one factor it can't be removed
    await expect(dispatch(p, 'admin', 'tfa', { action: 'off', code: await codeAt(b.secret, Math.floor(clock.t / 30_000)) }, s.token)).rejects.toThrow(/second factor/);
    // an hour without use ends the session
    clock.t += 61 * 60_000;
    await expect(dispatch(p, 'admin', 'me', {}, s.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('staff made in the back office get the password rules', async () => {
    const { p } = await server();
    await expect(p.createAdmin({ email: 'new@raw.test', name: 'N', role: 'viewer', password: 'password1' }, 'owner@raw.test')).rejects.toThrow();
  });

  it('passkey challenges are signed, single-use, time-limited and tied to their account', async () => {
    const { p, clock } = await server();
    const opts = (await p.passkeyLoginOptions({ origin: 'https://raw.test' })) as { challenge: string; rpId: string };
    expect(opts.rpId).toBe('raw.test');
    const check = (c: string, who = '') => (p as unknown as { pkCheck: (c: string, w: string) => Promise<boolean> }).pkCheck(c, who);
    expect(await check(opts.challenge, 'player:someone')).toBe(false);
    expect(await check(opts.challenge)).toBe(true);
    expect(await check(opts.challenge)).toBe(false);
    const later = (await p.passkeyLoginOptions({ origin: 'https://raw.test' })) as { challenge: string };
    clock.t += 6 * 60_000;
    expect(await check(later.challenge)).toBe(false);
    // a tampered challenge
    const forged = Buffer.from(Buffer.from(later.challenge, 'base64url').toString().replace(/\.[^.]+$/, '.' + 'f'.repeat(32))).toString('base64url');
    expect(await check(forged)).toBe(false);
    // a page we don't list can't use passkeys
    const strict = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), sessionSecret: 'x'.repeat(24), webauthn: { rpId: 'raw.test', origins: ['https://raw.test'] } });
    await expect(strict.passkeyLoginOptions({ origin: 'https://evil.test' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('shared devices', () => {
  it('lists them for staff, and Looks fine clears the flag for good', async () => {
    const { p } = await server();
    const a = (await dispatch(p, 'lobby', 'register', { email: 'sd1@raw.test', password: PW, name: 'sd1' }, undefined, at('dev-x'))) as Reg;
    const b = (await dispatch(p, 'lobby', 'register', { email: 'sd2@raw.test', password: PW, name: 'sd2' }, undefined, at('dev-x'))) as Reg;
    const groups = await p.sharedDevices();
    expect(groups).toHaveLength(1);
    expect(groups[0]!.players.map((x) => x.flagged)).toEqual([true, true]);
    await p.clearSharedDevice(groups[0]!.players.map((x) => x.id), 'owner@raw.test');
    // signing in again on the same device doesn't flag them again
    await dispatch(p, 'lobby', 'login', { email: 'sd1@raw.test', password: PW }, undefined, at('dev-x'));
    for (const r of [a, b]) expect((await p.store.get('players', `${HOUSE}:${r.playerId}`))!.tags).not.toContain('shared-device');
    expect(await p.sharedDevices()).toHaveLength(0);
  });
});
