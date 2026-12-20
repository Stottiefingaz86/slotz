import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

/** a stand-in for Twilio Verify: remembers the last code "texted" to each number */
function fakeTwilio() {
  const codes = new Map<string, string>();
  return {
    codes,
    sms: {
      async send(to: string) {
        if (to.endsWith('0000')) return { ok: false, error: 'Invalid parameter To' };
        codes.set(to, String(100000 + Math.floor(Math.random() * 899999)));
        return { ok: true };
      },
      async check(to: string, code: string) {
        return codes.get(to) === code;
      },
    },
  };
}

async function setup() {
  const clock = { t: Date.parse('2026-12-20T12:00:00Z') };
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), now: () => clock.t });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
  await p.updatePromos({ welcome: { ...(await p.promos()).welcome, enabled: false }, phone: { enabled: true, amountUsd: 2 } }, 'test');
  const r = await p.registerPlayer(HOUSE, { email: 'sam@raw.test', password: 'longenough1' });
  return { p, clock, id: r.playerId };
}

describe('text-message codes (Twilio Verify)', () => {
  it('without a provider, a number saves straight away as before', async () => {
    const { p, id } = await setup();
    const r = await p.setMyPhone(HOUSE, id, '+34', '600 123 456');
    expect(r).toMatchObject({ phone: '+34 •••• 3456', verified: false });
  });

  it('confirms a number by code before saving it, and only then pays the gift', async () => {
    const { p, clock, id } = await setup();
    const t = fakeTwilio();
    p.setSms(t.sms);
    const r = await p.setMyPhone(HOUSE, id, '+34', '600123456');
    expect(r).toMatchObject({ phone: null, pending: '+34 •••• 3456', giftUsd: 0 });
    await expect(p.verifyMyPhone(HOUSE, id, '000000')).rejects.toThrow(/didn’t match/);
    // too soon for another text
    await expect(p.resendPhoneCode(HOUSE, id)).rejects.toThrow(/30 seconds/);
    clock.t += 31_000;
    await p.resendPhoneCode(HOUSE, id);
    const ok = await p.verifyMyPhone(HOUSE, id, t.codes.get('+34600123456')!);
    expect(ok).toMatchObject({ phone: '+34 •••• 3456', verified: true, giftUsd: 2 });
    expect(await p.myPhone(HOUSE, id)).toMatchObject({ verified: true, pending: null, sms: true });
    // a number the provider refuses says so
    clock.t += 31_000;
    await expect(p.setMyPhone(HOUSE, id, '+34', '600120000')).rejects.toThrow(/couldn’t text/);
  });

  it('turns on sign-in codes by text, then asks for one at sign-in', async () => {
    const { p, clock, id } = await setup();
    const t = fakeTwilio();
    p.setSms(t.sms);
    await p.setMyPhone(HOUSE, id, '+44', '7700900123');
    await p.verifyMyPhone(HOUSE, id, t.codes.get('+447700900123')!);
    clock.t += 31_000;
    const step1 = await p.setMySmsTfa(HOUSE, id, true);
    expect(step1).toMatchObject({ sent: '+44 •••• 0123', on: false });
    expect(await p.setMySmsTfa(HOUSE, id, true, t.codes.get('+447700900123')!)).toEqual({ on: true });
    clock.t += 31_000;
    // sign-in: the password is right, a code goes out, and the right code gets in
    await expect(dispatch(p, 'lobby', 'login', { email: 'sam@raw.test', password: 'longenough1' })).rejects.toThrow(/texted a code to \+44 •••• 0123/);
    await expect(dispatch(p, 'lobby', 'login', { email: 'sam@raw.test', password: 'longenough1', code: '111111' })).rejects.toThrow(/didn’t match/);
    const ok = (await dispatch(p, 'lobby', 'login', { email: 'sam@raw.test', password: 'longenough1', code: t.codes.get('+447700900123') })) as { playerToken?: string };
    expect(ok.playerToken).toBeTruthy();
  });

  it('caps texts at 5 an hour', async () => {
    const { p, clock, id } = await setup();
    p.setSms(fakeTwilio().sms);
    await p.setMyPhone(HOUSE, id, '+34', '611111111');
    for (let i = 0; i < 4; i++) {
      clock.t += 31_000;
      await p.resendPhoneCode(HOUSE, id);
    }
    clock.t += 31_000;
    await expect(p.resendPhoneCode(HOUSE, id)).rejects.toThrow(/5 codes this hour/);
  });
});
