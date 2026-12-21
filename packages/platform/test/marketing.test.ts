import { describe, expect, it } from 'vitest';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { channelOf } from '../src/channels.js';
import type { Visitor } from '../src/types.js';

const DAY = 86_400_000;
async function setup(now: () => number) {
  const p = new Platform({ store: new MemoryStore(), now, publicUrl: 'https://raw.test/' } as never);
  await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
  await p.updateSettings({ testDeposits: true }, 'test');
  const sent: { to: string; subject: string; html: string }[] = [];
  p.setMailer(async (to, subject, _text, extra) => void sent.push({ to, subject, html: String((extra as { html?: string } | undefined)?.html ?? '') }));
  const mk = async (email: string) => {
    const r = await p.registerPlayer('house', { email, password: 'Correct-Horse-91' });
    await p.store.put('players', { ...(await p.store.get('players', `house:${r.playerId}`))!, verified: true });
    return r.playerId;
  };
  return { p, sent, mk };
}

describe('channels', () => {
  it('places a visit by its link, campaign or the site that sent it', () => {
    expect(channelOf('campaign:x').label).toBe('X');
    expect(channelOf('campaign:twitter').key).toBe('x');
    expect(channelOf('t.co', 't.co').label).toBe('X');
    expect(channelOf('l.instagram.com', 'l.instagram.com').label).toBe('Instagram');
    expect(channelOf('google.com', 'google.com').key).toBe('search');
    expect(channelOf('refer-a-friend').label).toBe('Refer-A-Friend');
    expect(channelOf('affiliate:bob').key).toBe('affiliates');
    expect(channelOf('direct').key).toBe('direct');
    expect(channelOf('someblog.net', 'someblog.net').label).toBe('someblog.net');
  });
});

describe('tracked links', () => {
  it('make a short code, count real clicks (not link previews), and send the visitor on with the link on the address', async () => {
    const now = Date.UTC(2026, 11, 21, 9);
    const { p } = await setup(() => now);
    await expect(p.saveLink({ name: '', channel: 'x', dest: '/' }, 'boss')).rejects.toThrow(/Name/);
    await expect(p.saveLink({ name: 'Bad', channel: 'myspace', dest: '/' }, 'boss')).rejects.toThrow(/posted/);
    await expect(p.saveLink({ name: 'Away', channel: 'x', dest: '//evil.example' }, 'boss')).rejects.toThrow(/page of the site/);
    const l = await p.saveLink({ name: 'Xmas tweet', channel: 'x', dest: 'https://rawcasino.io/casino/originals' }, 'boss');
    expect(l.id).toMatch(/^[a-z2-9]{6}$/);
    expect(l.dest).toBe('/casino/originals');
    const custom = await p.saveLink({ name: 'Bio', channel: 'instagram', dest: '/', code: 'Insta-Bio' }, 'boss');
    expect(custom.id).toBe('insta-bio');
    await expect(p.saveLink({ name: 'Again', channel: 'instagram', dest: '/', code: 'insta-bio' }, 'boss')).rejects.toThrow(/taken/);
    const r = await p.linkClick(l.id.toUpperCase(), { ua: 'Mozilla/5.0 (iPhone)' });
    expect(r.to).toBe(`/casino/originals?utm_source=x&utm_medium=link&utm_campaign=${l.id}`);
    await p.linkClick(l.id, { ua: 'Twitterbot/1.0' });
    expect((await p.store.get('links', l.id))!.clicks).toBe(1);
    expect((await p.linkClick('nope', {})).to).toBe('/');
  });

  it('credit visits, sign-ups, first deposits and money to the link and its channel, and set spend against them', async () => {
    const now = Date.UTC(2026, 11, 21, 9);
    const { p, mk } = await setup(() => now);
    const l = await p.saveLink({ name: 'Xmas tweet', channel: 'x', dest: '/' }, 'boss');
    await p.linkClick(l.id, { ua: 'Mozilla/5.0' });
    await p.linkClick(l.id, { ua: 'Mozilla/5.0' });
    // two visitors from the link: one signs up and deposits $100; one from Instagram's own link-out; one direct
    await p.land({ device: 'dev-a' }, { source: 'campaign:x', campaign: l.id });
    await p.land({ device: 'dev-b' }, { source: 'campaign:x', campaign: l.id });
    await p.land({ device: 'dev-c' }, { source: 'l.instagram.com', referrer: 'l.instagram.com' });
    await p.land({ device: 'dev-d' }, { source: 'direct' });
    const ann = await mk('ann@raw.test');
    const va = (await p.store.get('visitors', 'dev-a')) as Visitor;
    await p.store.put('visitors', { ...va, signupAt: now, playerId: `house:${ann}` });
    await p.testDeposit('house', ann, 'USDT', 100);
    await p.addSpend({ channel: 'x', linkId: l.id, amountUsd: 40, note: 'Promoted tweet' }, 'boss');
    await expect(p.addSpend({ channel: 'x', amountUsd: 0 }, 'boss')).rejects.toThrow(/spent/);
    const r = await p.trafficReport({ days: 30 });
    const x = r.channels.find((c) => c.key === 'x')!;
    expect(x).toMatchObject({ label: 'X', clicks: 2, visitors: 2, signups: 1, ftds: 1, depositsUsd: 100, spendUsd: 40, cpaUsd: 40 });
    expect(r.channels.find((c) => c.key === 'instagram')).toMatchObject({ visitors: 1, signups: 0 });
    expect(r.channels.find((c) => c.key === 'direct')).toMatchObject({ visitors: 1 });
    const lr = r.links.find((k) => k.id === l.id)!;
    expect(lr).toMatchObject({ name: 'Xmas tweet', clicks: 2, visitors: 2, signups: 1, ftds: 1, depositsUsd: 100, spendUsd: 40 });
    expect(r.totals).toMatchObject({ visitors: 4, signups: 1, ftds: 1, spendUsd: 40 });
  });
});

describe('email tracking', () => {
  it('counts opens and clicks, sends clicks only to our own site, and shows what the player did after opening', async () => {
    let now = Date.UTC(2026, 11, 21, 9);
    const { p, sent, mk } = await setup(() => now);
    const ann = await mk('ann@raw.test');
    const pl = (await p.store.get('players', `house:${ann}`))!;
    sent.length = 0;
    expect(await p.sendTemplate('ann@raw.test', 'tour-won', { tour: 'Blackjack Evenings', rank: '1', prize: '30.00' }, { player: pl })).toBe(true);
    const mails = await p.store.list('mails', { limit: 10 });
    expect(mails).toHaveLength(1);
    const m = mails[0]!;
    // the button goes through our counter; the open pixel is in
    expect(sent[0]!.html).toContain(`https://raw.test/api/email/c/${m.id}?u=`);
    expect(sent[0]!.html).toContain(`https://raw.test/api/email/o/${m.id}.gif`);
    now += 60_000;
    await p.mailOpened(m.id);
    await p.mailOpened(m.id);
    const click = await p.mailClicked(m.id, 'https://raw.test/promotions/tournaments');
    expect(click.to).toBe(`/promotions/tournaments?utm_source=email&utm_medium=email&utm_campaign=tour-won&em=${m.id}`);
    // never anywhere else
    expect((await p.mailClicked(m.id, 'https://evil.example/steal')).to).toMatch(/^\/\?utm_source=email/);
    const saved = (await p.store.get('mails', m.id))!;
    expect(saved).toMatchObject({ opens: 2, clicks: 2 });
    expect(saved.openAt).toBe(now);
    // after opening: a deposit
    now += 3_600_000;
    await p.testDeposit('house', ann, 'USDT', 50);
    const r = await p.emailResults({ days: 30 });
    expect(r.totals).toMatchObject({ sent: 1, opened: 1, clicked: 1, deposited: 1, depositsUsd: 50 });
    expect(r.templates[0]).toMatchObject({ template: 'tour-won', name: 'Tournament prize', openRate: 1, clickRate: 1, depositsUsd: 50 });
    expect(r.sends[0]!.after).toMatchObject({ deposits: 1, depositsUsd: 50 });
    // the timeline has it
    const tl = await p.playerTimeline(`house:${ann}`, { group: 'Messages' });
    const types = tl.rows.map((x) => x.e?.type);
    expect(types).toContain('email.opened');
    expect(types).toContain('email.clicked');
    expect(types).toContain('email.sent');
    // a deposit 8 days after opening isn't credited to the email
    now += 8 * DAY;
    await p.testDeposit('house', ann, 'USDT', 500);
    expect((await p.emailResults({ days: 30 })).totals.depositsUsd).toBe(50);
  });
});

describe('refer-a-friend results', () => {
  it('lists referrers with their friends, the friends’ money, and commission earned and paid', async () => {
    const now = Date.UTC(2026, 11, 21, 9);
    const { p, mk } = await setup(() => now);
    await p.updateSettings({ demoReferrals: false }, 'test');
    const ann = await mk('ann@raw.test');
    const bob = await mk('bob@raw.test');
    const cat = await mk('cat@raw.test');
    for (const f of [bob, cat]) {
      const fp = (await p.store.get('players', `house:${f}`))!;
      await p.store.put('players', { ...fp, referredBy: `house:${ann}`, referredAt: now });
    }
    await p.testDeposit('house', bob, 'USDT', 80);
    const r = await p.referralReport();
    expect(r.totals).toMatchObject({ referrers: 1, friends: 2, deposited: 1, depositsUsd: 80 });
    expect(r.referrers[0]).toMatchObject({ id: `house:${ann}`, friends: 2, deposited: 1, depositsUsd: 80 });
    expect(r.friends).toHaveLength(2);
  });
});

describe('sports waitlist', () => {
  it('counts players who asked to hear when Sports opens; a visitor without an account is asked to sign up', async () => {
    const now = Date.UTC(2026, 11, 21, 9);
    const { p, mk } = await setup(() => now);
    const ann = await mk('ann@raw.test');
    expect(await p.sportsInfo('house', ann)).toEqual({ waiting: 0, me: false });
    expect(await p.sportsNotify('house', ann)).toEqual({ waiting: 1, me: true });
    expect(await p.sportsNotify('house', ann)).toEqual({ waiting: 1, me: true });
    await p.land({ device: 'g1' }, { source: 'direct' });
    await p.store.put('players', { id: 'house:guest-x', operatorId: 'house', externalId: 'guest-x', currency: 'USDT', createdAt: now } as never);
    await expect(p.sportsNotify('house', 'guest-x')).rejects.toThrow(/Sign up/);
    const tl = await p.playerTimeline(`house:${ann}`, {});
    expect(tl.rows.some((r) => r.e?.type === 'sports.notify')).toBe(true);
    const wl = await p.sportsWaitlist();
    expect(wl.total).toBe(1);
    expect(wl.today).toBe(1);
    expect(wl.players[0]).toMatchObject({ id: `house:${ann}`, email: 'ann@raw.test' });
    expect(wl.byDay).toHaveLength(30);
    // visitors: pages looked at, demo games, sign-up attempts (failures with the reason) — Insights → Visitors
    await p.land({ device: 'v1', country: 'US' }, { source: 'x' });
    await p.visitPage({ device: 'v1' }, { view: 'sports' });
    await p.visitPage({ device: 'v1' }, { view: 'sports' });
    await p.visitPage({ device: 'v1' }, { game: 'coinflip' });
    await p.visitSignupTry({ device: 'v1' }, false, 'Ann@Raw.test', 'an account with that email already exists');
    const vl = await p.visitorsList({ days: 7, show: 'failed' });
    expect(vl.rows).toHaveLength(1);
    expect(vl.rows[0]).toMatchObject({ country: 'US', failed: 1, triedEmails: ['ann@raw.test'], demoGames: ['coinflip'], pages: [{ page: 'sports', n: 2 }] });
    expect(vl.totals.failed).toBe(1);
  });
});
