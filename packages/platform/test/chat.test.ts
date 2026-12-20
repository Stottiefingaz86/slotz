import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { DEFAULT_CHAT_RULES, cleanChat, moderateChat, screenChat, type ChatState } from '../src/chat.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

const say = (t: string) => screenChat(t);

describe('chat safety', () => {
  it('lets ordinary chat through, including casino talk and studio names', () => {
    for (const t of ['gl everyone', 'nice win! 1,500,000 on power monger', 'hacksaw gaming is cooking', 'rojo o negro?', 'this game feels rigged lol', 'nice win. me next', 'just hit 250x @luckyone', 'who caught the last rain?'])
      expect(say(t).verdict, t).toBe('ok');
  });

  it('bleeps swearing, even disguised', () => {
    expect(say('this is fucking crazy').text).toBe('this is f****** crazy');
    expect(say('sh1t game').verdict).toBe('mask');
    expect(say('que mierda').verdict).toBe('mask');
  });

  it('blocks hate, threats and self-harm baiting, spaced out or in look-alikes', () => {
    for (const t of ['n i g g e r', 'f@gg0t', 'kys', 'go kill yourself', 'i will find you', 'you r3tard'])
      expect(say(t).verdict, t).toBe('block');
  });

  it('blocks links, contact details, wallet addresses and scam lines', () => {
    for (const t of ['play at win-big.com', 'go to freecash dot io', 'join t.me/pumps', 'dm me for signals', 'my email is a.b@gmail.com', 'call +44 7700 900123', 'send to 0x52908400098527886E0F7030069857D2E4169EE7', 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8 is my wallet', 'double your btc now', 'support here, send your seed phrase', 'add me on telegram', 'd.m me on tele gram'])
      expect(say(t).verdict, t).toBe('block');
  });

  it('tidies invisible characters, character spam and shouting', () => {
    expect(cleanChat('he\u200Bllo')).toBe('hello');
    expect(cleanChat('nooooooooo')).toBe('nooo');
    expect(cleanChat('THIS GAME IS AMAZING TODAY')).toBe('this game is amazing today');
  });

  it('slows spam down like Twitch, and mutes for longer each time', () => {
    let st: ChatState = {};
    let t = 1_000_000;
    const send = (text: string, gap = 2_100) => {
      t += gap;
      const v = moderateChat(text, st, t);
      st = v.state;
      return v;
    };
    expect(send('hi').ok).toBe(true);
    expect(send('too fast', 500)).toMatchObject({ ok: false, kind: 'slow' });
    expect(send('hi')).toMatchObject({ ok: false, kind: 'spam' });
    for (let i = 0; i < 5; i++) expect(send(`msg ${i}`).ok).toBe(true);
    // a 7th in 20 seconds: muted for a minute
    const m = send('one more');
    expect(m).toMatchObject({ ok: false, kind: 'muted' });
    expect(m.ok === false && m.reason).toMatch(/1 minute/);
    expect(send('still here?', 30_000)).toMatchObject({ ok: false, kind: 'muted' });
    expect(send('back', 40_000).ok).toBe(true);
    // two rule breaks: the next mute is longer (5 minutes)
    expect(send('dm me')).toMatchObject({ ok: false, kind: 'blocked' });
    const m2 = send('add me on telegram');
    expect(m2.ok === false && m2.reason).toMatch(/5 minutes/);
  });
});

describe('chat on the platform', () => {
  it('posts, bleeps, blocks, mutes, takes reports and shows staff what happened', async () => {
    const clock = { t: Date.now() };
    const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), sessionSecret: 'x'.repeat(24), now: () => clock.t });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 5000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
    const say = async (t: string) => {
      clock.t += 3000;
      return p.chatPost(HOUSE, 'ana', 'USDT', t);
    };
    expect(await say('gl all')).toMatchObject({ ok: true, text: 'gl all' });
    expect(await say('well shit')).toMatchObject({ ok: true, text: 'well s***', masked: true });
    expect(await say('claim free spins at spinz dot io')).toMatchObject({ ok: false, kind: 'blocked' });
    expect(await say('dm me on telegram')).toMatchObject({ ok: false, kind: 'muted' });
    expect(await say('sorry')).toMatchObject({ ok: false, kind: 'muted' });
    clock.t += 61_000;
    expect(await say('sorry')).toMatchObject({ ok: true });

    // staff mute, then lift it
    await p.chatMutePlayer(`${HOUSE}:ana`, 60, 'spamming links', 'mod@raw.test');
    expect(await say('hello?')).toMatchObject({ ok: false, kind: 'muted' });
    await p.chatMutePlayer(`${HOUSE}:ana`, 0, '', 'mod@raw.test');
    expect(await say('thanks mods')).toMatchObject({ ok: true });

    // staff's own words, and a report
    await p.updatePromos({ welcome: { ...(await p.promos()).welcome, enabled: false }, chat: { ...(await p.promos()).chat, blocked: ['rivalcasino'], masked: ['dang'] } }, 'test');
    expect(await say('dang it')).toMatchObject({ ok: true, text: 'd*** it' });
    expect(await say('go to rival casino')).toMatchObject({ ok: false, kind: 'blocked' });
    await p.chatReport(HOUSE, 'ben', 'ana', 'go to rival casino', 'scam');
    const s = await p.chatSafety();
    expect(s.counts).toMatchObject({ reports: 1, blocked: 2 });
    expect(s.mutes.map((m) => m.action)).toEqual(expect.arrayContaining(['chat.autoMute', 'chat.mute', 'chat.unmute']));
    await expect(p.updatePromos({ chat: { ...(await p.promos()).chat, minGapSec: 999 } }, 'test')).rejects.toThrow(/between/);
  });
});

import { pageSeo, renderText, routeOf, pathOf, mergeSeo, validateSeo } from '../src/seo.js';
describe('seo', () => {
  it('maps addresses to pages and back', () => {
    expect(routeOf('casino/slots')).toEqual({ view: 'slots' });
    expect(routeOf('/casino/games/power-monger/')).toEqual({ game: 'power-monger' });
    expect(routeOf('guides/what-is-rtp')).toEqual({ view: 'guide-what-is-rtp' });
    expect(routeOf('index.html')).toEqual({ view: 'start' });
    expect(routeOf('nope')).toBeNull();
    expect(pathOf('scratch')).toBe('casino/scratch-cards');
    expect(pathOf('theme-gems')).toBe('casino/themes/gems');
  });
  it('renders the text safely and fills the brand', () => {
    const h = renderText('## Hi\n<script>x</script> **bold** [slots](/casino/slots) [bad](javascript:alert(1)) [out](https://ex.com)', { base: '/' });
    expect(h).toContain('<h2>Hi</h2>');
    expect(h).toContain('&lt;script&gt;');
    expect(h).toContain('<a href="/casino/slots" data-href="casino/slots">slots</a>');
    expect(h).not.toContain('javascript:');
    expect(h).toContain('rel="noopener nofollow"');
    expect(pageSeo(mergeSeo(), 'slots', 'Raw Casino')!.title).toBe('Online Slots: Play Raw Studio Slots | Raw Casino');
  });
  it('checks what staff save', () => {
    expect(() => validateSeo({ ...mergeSeo(), siteUrl: 'http://x.com/path' })).toThrow(/Site address/);
    expect(() => validateSeo({ ...mergeSeo(), guides: [{ slug: 'Bad Slug', title: 't', description: '', body: '', updatedAt: 1, published: true }] })).toThrow(/Guide address/);
  });
});

describe('emoji and staff-allowed messages', () => {
  it('lets a message of just emoji through, and still blocks 1488', () => {
    for (const t of ['❤️', '😂😂', '🔥']) expect(screenChat(t).verdict).toBe('ok');
    expect(screenChat('1488').verdict).toBe('block');
  });
  it('always lets through a message staff allowed', () => {
    expect(screenChat('dm me').verdict).toBe('block');
    expect(screenChat('dm me', { ...DEFAULT_CHAT_RULES, extraAllowed: ['dm me'] }).verdict).toBe('ok');
  });
});

describe('who is online in chat', () => {
  it('lists signed-in players with a username, highest level first, and counts the rest as visitors', async () => {
    const clock = { t: Date.now() };
    const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), sessionSecret: 'x'.repeat(24), now: () => clock.t });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 5000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'test');
    for (const id of ['ana', 'bo', 'cy']) await p.chatPost(HOUSE, id, 'USDT', 'hi').catch(() => undefined);
    const put = async (id: string, name: string | undefined, vipLevel: number) => {
      const pl = (await p.store.get('players', `${HOUSE}:${id}`)) as Record<string, unknown>;
      await p.store.put('players', { ...pl, id: `${HOUSE}:${id}`, operatorId: HOUSE, externalId: id, ...(name ? { name } : {}) });
      await p.store.put('profiles', { ...((await p.store.get('profiles', `${HOUSE}:${id}`)) ?? {}), id: `${HOUSE}:${id}`, vipLevel });
    };
    await put('ana', 'ana_spins', 1);
    await put('bo', 'BoHigh', 9);
    await put('cy', undefined, 4);
    await p.chatFeed(HOUSE, 'en', 0, 'v-ana', 'ana');
    await p.chatFeed(HOUSE, 'en', 0, 'v-bo', 'bo');
    await p.chatFeed(HOUSE, 'en', 0, 'v-cy', 'cy');
    await p.chatFeed(HOUSE, 'en', 0, 'v-guest');
    const r = await p.chatOnline(HOUSE);
    expect(r.online).toBe(4);
    expect(r.players.map((x) => x.name)).toEqual(['BoHigh', 'ana_spins']);
    expect(r.players[0]!.levelName).toBeTruthy();
    expect(r.more).toBe(2);
    // a minute later, nobody's looking
    clock.t += 61_000;
    await p.chatFeed(HOUSE, 'en', 0, 'v-ana', 'ana');
    const later = await p.chatOnline(HOUSE);
    expect(later.players.map((x) => x.name)).toEqual(['ana_spins']);
    expect(later.more).toBe(0);
  });
});
