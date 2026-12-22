import { describe, expect, it } from 'vitest';
import { EMAILS, renderEmail } from './emails.js';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

describe('email templates', () => {
  it('every email renders from its sample: no leftover {{variables}}, a subject, html and text', () => {
    for (const d of EMAILS) {
      const r = renderEmail(d, d.sample, { site: 'https://raw.test', unsubUrl: 'https://raw.test/u' });
      expect(r.subject, d.id).not.toMatch(/\{\{|\}\}/);
      expect(r.html.split('</style>')[1], d.id).not.toMatch(/\{\{|\}\}/);
      expect(r.text, d.id).not.toMatch(/\{\{|\}\}/);
      expect(r.subject.length, d.id).toBeGreaterThan(5);
      expect(r.html).toContain('https://raw.test/brand/raw-casino-logo.png');
    }
  });
  it('leaves out lines whose details are missing, and escapes what players typed', () => {
    const d = EMAILS.find((x) => x.id === 'deposit')!;
    const r = renderEmail(d, { amount: '20.00', method: '<b>x</b>', when: 'now', welcomeLine: '' }, { site: '' });
    expect(r.text).not.toContain('welcome gift');
    expect(r.html).toContain('&lt;b&gt;x&lt;/b&gt;');
  });
  it('codes show in full; marketing emails carry a turn-off link, account emails don’t', () => {
    const code = renderEmail(EMAILS.find((x) => x.id === 'signup-code')!, { code: '482 913' }, { site: 'https://raw.test', unsubUrl: 'https://raw.test/u' });
    expect(code.subject).toBe('482 913 is your Raw Casino code');
    expect(code.html).toContain('482913');
    expect(code.html).not.toContain('Turn these off');
    const promo = renderEmail(EMAILS.find((x) => x.id === 'series-rewards')!, {}, { site: 'https://raw.test', unsubUrl: 'https://raw.test/u' });
    expect(promo.html).toContain('https://raw.test/u');
  });
});

describe('sending', () => {
  const setup = async () => {
    let now = Date.UTC(2026, 11, 20, 12);
    const sent: { to: string; subject: string; tag?: string; html?: string }[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now, publicUrl: 'https://raw.test/', sessionSecret: 's3cret' } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    p.setMailer(async (to, subject, _t, x) => void sent.push({ to, subject, tag: x?.tag, html: x?.html }));
    return { p, sent, tick: (ms: number) => (now += ms) };
  };
  it('sign-up sends the branded code email', async () => {
    const { p, sent } = await setup();
    await p.registerPlayer('house', { email: 'new@raw.test', password: 'Correct-Horse-91' });
    expect(sent.map((s) => s.tag)).toEqual(['signup-code']);
    expect(sent[0]!.html).toContain('Confirm your email');
  });
  it('reminds unconfirmed sign-ups after an hour with a fresh code, once per step', async () => {
    const { p, sent, tick } = await setup();
    await p.registerPlayer('house', { email: 'slow@raw.test', password: 'Correct-Horse-91' });
    sent.length = 0;
    tick(61 * 60_000);
    expect((await p.lifecycleMail(true)).nudged).toBe(1);
    expect((await p.lifecycleMail(true)).nudged).toBe(0);
    expect(sent.map((s) => s.tag)).toEqual(['verify-reminder']);
  });
  it('a provider refusal raises a back-office alert with its reason', async () => {
    const { p } = await setup();
    p.setMailer(async () => ({ ok: false, error: '403: testing domain restriction' }));
    await p.registerPlayer('house', { email: 'x@raw.test', password: 'Correct-Horse-91' });
    const alerts = (await p.store.list('alerts', {})) as { title: string; detail: string }[];
    expect(alerts.some((a) => a.title.includes('aren’t sending') && a.detail.includes('403'))).toBe(true);
  });
  it('the turn-off link turns that kind of email off, and only with a valid signature', async () => {
    const { p, sent } = await setup();
    const r = await p.registerPlayer('house', { email: 'u@raw.test', password: 'Correct-Horse-91' });
    const pl = (await p.store.get('players', `house:${r.playerId}`))!;
    await p.store.put('players', { ...pl, verified: true });
    await p.sendTemplate('u@raw.test', 'series-rewards', {}, { player: { ...pl, verified: true } });
    const link = /https:\/\/raw\.test\/api\/email\/unsub\?t=([^"&]+)/.exec(sent.at(-1)!.html!)![1]!;
    const t = link.replace(/&amp;/g, '&');
    expect((await p.unsubInfo(t)).off).toBe(false);
    await p.unsubscribe(t);
    expect((await p.myMailPrefs('house', r.playerId)).news).toBe(false);
    await expect(p.unsubscribe(t.slice(0, -2) + 'zz')).rejects.toThrow(/valid/);
    sent.length = 0;
    expect(await p.sendTemplate('u@raw.test', 'series-rewards', {}, { player: (await p.store.get('players', `house:${r.playerId}`))! })).toBe(false);
  });
  it('staff can switch an email off and change its words', async () => {
    const { p, sent } = await setup();
    await p.saveEmail('signup-code', { on: false, subject: 'Your code: {{code}}' }, 'owner@raw.test');
    await p.registerPlayer('house', { email: 'w@raw.test', password: 'Correct-Horse-91' });
    // codes can't be switched off; the new subject is used
    expect(sent.map((s) => s.subject)).toEqual([expect.stringMatching(/^Your code: \d{3} \d{3}$/)]);
    await p.saveEmail('series-rewards', { on: false }, 'owner@raw.test');
    expect((await p.emailTemplates()).emails.find((e) => e.id === 'series-rewards')!.on).toBe(false);
  });
});

describe('cash requests (no cashier yet)', () => {
  const setup = async () => {
    let now = Date.UTC(2026, 11, 20, 12);
    const sent: string[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now, publicUrl: 'https://raw.test/', sessionSecret: 's3cret' } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    p.setMailer(async (_to, _s, _t, x) => void sent.push(x?.tag ?? ''));
    const r = await p.registerPlayer('house', { email: 'cash@raw.test', password: 'Correct-Horse-91' });
    return { p, sent, ext: r.playerId, tick: (ms: number) => (now += ms) };
  };
  it('manual: an alert for staff, then the cash goes in like a deposit (FTD) with an email', async () => {
    const { p, sent, ext } = await setup();
    await p.saveCashRequestSettings({ mode: 'manual' }, 'owner@raw.test');
    const { request } = await p.requestCash('house', ext);
    expect(request.status).toBe('pending');
    await expect(p.requestCash('house', ext)).rejects.toThrow(/already asked/);
    const alerts = (await p.store.list('alerts', {})) as { rule: string; status: string }[];
    expect(alerts.some((a) => a.rule === 'cash.request' && a.status === 'open')).toBe(true);
    expect((await p.cashRequestCount()).pending).toBe(1);
    await p.giveCash(request.id, 50, 'owner@raw.test');
    expect(await p.playerBalance(`house:${ext}`, 'USDT')).toBe(50_000_000);
    expect((await p.store.get('players', `house:${ext}`))!.firstDepositAt).toBeTruthy();
    expect(sent).toContain('cash-given');
    expect(sent).not.toContain('deposit');
    expect(((await p.store.list('alerts', {})) as { rule: string; status: string }[]).find((a) => a.rule === 'cash.request')!.status).toBe('done');
    expect((await p.myCashRequest('house', ext)).nextAt).toBeGreaterThan(0);
  });
  it('automatic by default; switching to automatic pays anyone still waiting', async () => {
    const { p, ext } = await setup();
    expect((await p.cashRequestSettings()).mode).toBe('auto');
    await p.saveCashRequestSettings({ mode: 'manual' }, 'owner@raw.test');
    expect((await p.requestCash('house', ext)).request.status).toBe('pending');
    await p.saveCashRequestSettings({ mode: 'auto' }, 'owner@raw.test');
    expect((await p.cashRequestCount()).pending).toBe(0);
    expect(await p.playerBalance(`house:${ext}`, 'USDT')).toBe(100_000_000);
    expect(((await p.store.list('alerts', {})) as { rule: string; status: string }[]).find((a) => a.rule === 'cash.request')!.status).toBe('done');
  });
  it('auto: the set amount goes straight in; asking again waits for the gap', async () => {
    const { p, ext, tick } = await setup();
    await p.saveCashRequestSettings({ mode: 'auto', amountUsd: 100, everyHours: 24 }, 'owner@raw.test');
    expect((await p.requestCash('house', ext)).request.status).toBe('given');
    expect(await p.playerBalance(`house:${ext}`, 'USDT')).toBe(100_000_000);
    await expect(p.requestCash('house', ext)).rejects.toThrow(/ask again/);
    tick(25 * 3_600_000);
    expect((await p.requestCash('house', ext)).request.status).toBe('given');
  });
});

describe('tournament announcements', () => {
  it('a one-off tournament is announced to every player ~30 minutes before (once), joined or not told twice', async () => {
    let now = Date.UTC(2026, 11, 20, 19, 0);
    const sent: string[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now, publicUrl: 'https://raw.test/' } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    await p.upsertGame({ id: 'blackjack', name: 'Blackjack', studio: 'x', mechanic: 'blackjack', tags: [], grid: '', volatility: 'low', maxWinX: 3, rtpVariants: { '99': 0.99 }, url: '', status: 'live' } as never);
    p.setMailer(async (_to, _s, _t, x) => void sent.push(x?.tag ?? ''));
    const r = await p.registerPlayer('house', { email: 'bj@raw.test', password: 'Correct-Horse-91' });
    const pl = (await p.store.get('players', `house:${r.playerId}`))!;
    await p.store.put('players', { ...pl, verified: true });
    const start = now + 30 * 60_000;
    await p.saveTours([{ key: 'bj-evening', name: 'Blackjack Evening', kind: 'cash', games: ['blackjack'], entryUsd: 5, guaranteeUsd: 100, credits: 1000, every: 0, length: 2 * 3_600_000, regOpen: 3_600_000, offset: start, art: 'blackjack', field: [0, 0], rebuys: 0, startAt: start, repeat: 'none' } as never], 'owner@raw.test');
    sent.length = 0;
    await p.tourReminders();
    await p.tourReminders();
    expect(sent.filter((t) => t === 'tour-open')).toHaveLength(1);
  });
});

describe('refer a friend invites', () => {
  it('checks the address, emails the friend once, and refuses your own email', async () => {
    const now = Date.UTC(2026, 11, 20, 12);
    const sent: { to: string; tag: string }[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now, publicUrl: 'https://raw.test/' } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    p.setMailer(async (to, _s, _t, x) => void sent.push({ to, tag: x?.tag ?? '' }));
    const r = await p.registerPlayer('house', { email: 'me@raw.test', password: 'Correct-Horse-91', name: 'chris' });
    const pl = (await p.store.get('players', `house:${r.playerId}`))!;
    await p.store.put('players', { ...pl, verified: true });
    await p.registerPlayer('house', { email: 'taken@raw.test', password: 'Correct-Horse-91' });
    const inv = (e: string) => p.referralInvite('house', r.playerId, 'USDT', e);
    await expect(inv('ME@raw.test')).rejects.toThrow(/your own email/);
    await expect(inv('nope')).rejects.toThrow(/valid email/);
    await expect(inv('taken@raw.test')).rejects.toThrow(/already has an account/);
    sent.length = 0;
    const ok = await inv('friend@gmail.com');
    expect(ok.sent).toBe(true);
    expect(sent).toEqual([{ to: 'friend@gmail.com', tag: 'refer-invite' }]);
    await expect(inv('friend@gmail.com')).rejects.toThrow(/already invited/);
    expect((await p.referrals('house', r.playerId, 'USDT')).invites[0]?.email).toBe('friend@gmail.com');
  });
});

describe('beta feedback survey', () => {
  it('opens on demand, never pops up, can be sent again after an hour, and lands in Surveys', async () => {
    let now = Date.UTC(2026, 11, 20, 12);
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    const r = await p.registerPlayer('house', { email: 'fb@raw.test', password: 'Correct-Horse-91', name: 'fb' });
    const sv = await p.feedbackSurvey('house', r.playerId);
    expect(sv.questions.length).toBe(3);
    expect(await p.mySurvey('house', r.playerId)).toBeNull();
    await p.answerSurvey('house', r.playerId, sv.id, { q1: 4, q3: 'love the slots' });
    await expect(p.answerSurvey('house', r.playerId, sv.id, { q1: 5 })).rejects.toThrow(/in an hour/);
    now += 3_700_000;
    await p.answerSurvey('house', r.playerId, sv.id, { q1: 5 });
    expect((await p.store.list('surveyAnswers', {})).length).toBe(2);
    expect(((await p.settings()).surveys ?? []).some((x) => x.id === sv.id)).toBe(true);
  });
});

describe('take a break', () => {
  it('is kept on the account, stops deposits and play, ends early with an emailed code or by staff, and is logged', async () => {
    let now = Date.UTC(2026, 11, 20, 12);
    const mails: { to: string; text: string; tag: string }[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    p.setMailer(async (to, _s, text, x) => void mails.push({ to, text, tag: x?.tag ?? '' }));
    const r = await p.registerPlayer('house', { email: 'brk@raw.test', password: 'Correct-Horse-91', name: 'brk' });
    const id = `house:${r.playerId}`;
    await p.store.put('players', { ...(await p.store.get('players', id))!, verified: true });
    await p.takeBreak('house', r.playerId, 1);
    expect((await p.myBreak('house', r.playerId))?.until).toBe(now + 86_400_000);
    await expect(p.requestCash('house', r.playerId)).rejects.toThrow(/on a break/);
    // the player ends it with the emailed code
    await p.breakUnlockCode('house', r.playerId);
    const code = mails.find((m) => m.tag === 'break-unlock')!.text.match(/(\d{3})\D{0,3}(\d{3})/)!.slice(1).join('');
    await expect(p.breakUnlock('house', r.playerId, '000000')).rejects.toThrow(/isn’t right/);
    await p.breakUnlock('house', r.playerId, code);
    expect(await p.myBreak('house', r.playerId)).toBeNull();
    // staff end one, with a reason
    await p.takeBreak('house', r.playerId, 7);
    await expect(p.endBreak(id, '', 'staff@raw.test')).rejects.toThrow(/say why/);
    await p.endBreak(id, 'took it by mistake (phone call)', 'staff@raw.test');
    expect(await p.myBreak('house', r.playerId)).toBeNull();
    const log = (await p.store.list('audit', {})).map((a) => (a as { action: string }).action);
    expect(log.filter((a) => a === 'player.break')).toHaveLength(2);
    expect(log.filter((a) => a === 'player.breakEnded')).toHaveLength(2);
  });
});

describe('withdrawals while no cashier is connected', () => {
  it('are closed by default and refused, and open with the switch', async () => {
    const p = new Platform({ store: new MemoryStore() } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    const r = await p.registerPlayer('house', { email: 'wd@raw.test', password: 'Correct-Horse-91', name: 'wd' });
    await expect(p.requestWithdrawal('house', r.playerId, 'USDT', { amountUsd: 20, address: 'TXYZ' })).rejects.toThrow(/cashier goes live/);
    expect((await p.myCashRequest('house', r.playerId)).withdrawalsOff).toBe(true);
    await p.saveCashRequestSettings({ withdrawalsOff: false }, 'owner');
    expect((await p.myCashRequest('house', r.playerId)).withdrawalsOff).toBe(false);
  });
});

describe('promo codes', () => {
  it('unlock cash or free spins once per player, respect limits and windows, and refuse wrong codes', async () => {
    let now = Date.UTC(2026, 11, 20, 12);
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    await p.upsertGame({ id: 'dice', name: 'Dice', studio: 'x', mechanic: 'dice', tags: ['originals'], grid: '', volatility: 'low', maxWinX: 99, rtpVariants: { '99': 0.99 }, url: '', status: 'live' } as never);
    const mk = async (email: string) => {
      const r = await p.registerPlayer('house', { email, password: 'Correct-Horse-91' });
      await p.store.put('players', { ...(await p.store.get('players', `house:${r.playerId}`))!, verified: true });
      return r.playerId;
    };
    const a = await mk('a@raw.test'), b = await mk('b@raw.test');
    await p.savePromoCode({ code: 'xmas10', reward: { kind: 'cash', usd: 10 }, maxUses: 1 }, 'mk@raw.test');
    await p.savePromoCode({ code: 'SPIN20', reward: { kind: 'spins', gameId: 'dice', count: 20, betUsd: 0.2, days: 7 }, maxUses: 0, endsAt: now + 3_600_000 }, 'mk@raw.test');
    await expect(p.savePromoCode({ code: 'XMAS10', reward: { kind: 'cash', usd: 5 } }, 'mk')).rejects.toThrow(/already a code/);
    expect((await p.redeemCode('house', a, ' xmas10 ')).what).toBe('$10.00 cash');
    expect(await p.playerBalance(`house:${a}`, 'USDT')).toBe(10_000_000);
    await expect(p.redeemCode('house', a, 'XMAS10')).rejects.toThrow(/fully used|already used/);
    await expect(p.redeemCode('house', b, 'XMAS10')).rejects.toThrow(/fully used/);
    await expect(p.redeemCode('house', b, 'NOPE')).rejects.toThrow(/isn’t a valid code/);
    expect((await p.redeemCode('house', b, 'spin20')).what).toBe('20 free bets on Dice');
    await expect(p.redeemCode('house', b, 'SPIN20')).rejects.toThrow(/already used/);
    now += 2 * 3_600_000;
    await expect(p.redeemCode('house', a, 'SPIN20')).rejects.toThrow(/expired/);
    const codes = await p.promoCodes();
    expect(codes.find((x) => x.code === 'XMAS10')?.uses).toBe(1);
    expect(codes.find((x) => x.code === 'XMAS10')?.cashUsd).toBe(10);
  });
});

describe('invite links', () => {
  it('carry the referral code and a token that fills in the friend’s email, and mark the invite opened', async () => {
    const now = Date.UTC(2026, 11, 20, 12);
    const mails: { to: string; html: string }[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now, publicUrl: 'https://raw.test/' } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    p.setMailer(async (to, _s, _t, x) => void mails.push({ to, html: x?.html ?? '' }));
    const r = await p.registerPlayer('house', { email: 'host@raw.test', password: 'Correct-Horse-91', name: 'host' });
    await p.store.put('players', { ...(await p.store.get('players', `house:${r.playerId}`))!, verified: true });
    await p.referralInvite('house', r.playerId, 'USDT', 'pal@gmail.com');
    const link = mails.find((m) => m.to === 'pal@gmail.com')!.html.match(/https:\/\/raw\.test\/\?r=([A-Za-z0-9]+)&(?:amp;)?inv=([a-f0-9]+)/)!;
    expect(link[1]).toBe((await p.referrals('house', r.playerId, 'USDT')).code);
    expect(await p.inviteInfo(link[2]!)).toEqual({ email: 'pal@gmail.com', registered: false });
    expect((await p.referrals('house', r.playerId, 'USDT')).invites[0]?.openedAt).toBe(now);
    expect(await p.inviteInfo('deadbeef')).toBeNull();
  });
});

describe('tips, rain and mentions', () => {
  it('tips need a confirmed email and a mobile, move the money, note and email the receiver; rain splits between chatters; @mentions notify', async () => {
    const now = Date.UTC(2026, 11, 20, 12);
    const mails: { to: string; tag: string }[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
    p.setMailer(async (to, _s, _t, x) => void mails.push({ to, tag: x?.tag ?? '' }));
    const mk = async (name: string) => {
      const r = await p.registerPlayer('house', { email: `${name}@raw.test`, password: 'Correct-Horse-91', name });
      await p.store.put('players', { ...(await p.store.get('players', `house:${r.playerId}`))!, verified: true });
      return r.playerId;
    };
    const a = await mk('alice'), b = await mk('bob'), c = await mk('cara');
    await p.adjustBalance(`house:${a}`, 'USDT', 100_000_000, 'seed', 'test');
    await expect(p.sendTip('house', a, 'bob', 10)).rejects.toThrow(/mobile number/);
    await p.store.put('players', { ...(await p.store.get('players', `house:${a}`))!, phone: '+34600000000' });
    await expect(p.sendTip('house', a, 'alice', 10)).rejects.toThrow(/tip yourself/);
    await expect(p.sendTip('house', a, 'nobody', 10)).rejects.toThrow(/no player called/);
    await expect(p.sendTip('house', a, 'bob', 0.5)).rejects.toThrow(/smallest tip/);
    const t = await p.sendTip('house', a, '@Bob', 10);
    expect(t.to).toBe('bob');
    expect(await p.playerBalance(`house:${a}`, 'USDT')).toBe(90_000_000);
    expect(await p.playerBalance(`house:${b}`, 'USDT')).toBe(10_000_000);
    expect((await p.inbox('house', b, 0)).rows[0]?.title).toBe('alice tipped you $10.00');
    expect(mails.some((m) => m.to === 'bob@raw.test' && m.tag === 'tip-received')).toBe(true);
    // rain: only players who chatted in the room lately
    await expect(p.chatRain('house', a, 'en', 20, 10)).rejects.toThrow(/Nobody else has chatted/);
    await p.chatPost('house', b, 'USDT', 'hello all', 'en');
    await p.chatPost('house', c, 'USDT', '@alice nice one', 'en');
    await new Promise((r) => setTimeout(r, 50));
    expect((await p.inbox('house', a, 0)).rows.some((m) => m.title === 'cara mentioned you in the chat')).toBe(true);
    expect(mails.some((m) => m.to === 'alice@raw.test' && m.tag === 'chat-mention')).toBe(true);
    const rain = await p.chatRain('house', a, 'en', 20, 10);
    expect(rain.players).toBe(2);
    expect(rain.eachUsd).toBe(10);
    expect(await p.playerBalance(`house:${a}`, 'USDT')).toBe(70_000_000);
    expect(await p.playerBalance(`house:${c}`, 'USDT')).toBe(10_000_000);
    const feed = await p.chatFeed('house', 'en');
    expect(feed.lines.at(-1)?.rain?.names.sort()).toEqual(['bob', 'cara']);
    // the daily cap counts tips and rain together
    await p.adjustBalance(`house:${a}`, 'USDT', 1_000_000_000, 'seed', 'test');
    await expect(p.sendTip('house', a, 'bob', 480)).rejects.toThrow(/capped at \$500 a day/);
  });
});
