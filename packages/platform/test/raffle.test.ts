import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { hmacHex, sha256Hex } from '../src/crypto.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT: GameEntry = {
  id: 'g1', name: 'Test Slot', studio: 'Slotzi', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 1000,
  rtpVariants: { '96': 0.96 }, bonusBuyCost: 50, url: 'games/g1/', releasedAt: '2026-12-01', status: 'live', description: 'test',
};

async function setup(o: { testTools?: boolean } = {}) {
  // Wednesday 16 Dec: the week's draw is Sunday 20 Dec at 20:00 UTC (draw #1)
  const clock = { t: Date.parse('2026-12-16T10:00:00Z') };
  const b = new DemoBookSource();
  b.add('g1', '96', { base: { cost: 1, rtp: 0, books: [{ id: 1, payout: 0, tags: [], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b, now: () => clock.t, testTools: o.testTools });
  await p.upsertGame(SLOT);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
  const bet = async (id: string, n: number) => {
    const s = await p.createSession({ operatorId: HOUSE, playerId: id, gameId: 'g1', currency: 'USDT' });
    for (let i = 0; i < n; i++) await p.play(s.sessionId, { mode: 'base', bet: MICRO });
  };
  const bal = (id: string) => p.playerBalance(`${HOUSE}:${id}`, 'USDT');
  // a ticket for every $1, 2 winners sharing $100
  const pr = await p.promos();
  await p.updatePromos({ welcome: { ...pr.welcome, enabled: false }, raffle: { ...pr.raffle, perTicketUsd: 1, winners: 2, prizeUsd: 100 } }, 'boss');
  return { p, clock, bet, bal };
}

describe('weekly raffle', () => {
  it('numbers the week, gives a ticket per $ wagered and one free, draws on time and pays the winning tickets', async () => {
    const { p, clock, bet, bal } = await setup();
    const slot = p.raffleSlot(await p.promos(), clock.t);
    expect(new Date(slot.drawAt).toISOString()).toBe('2026-12-20T20:00:00.000Z');
    expect(slot.no).toBe(1);

    await bet('a', 3);
    const a1 = (await p.raffleInfo(HOUSE, 'a')) as { draw: { no: number; sold: number; serverSeedHash: string; eachUsd: number }; me: { tickets: number[]; fresh: number[]; toNextUsd: number } };
    expect(a1.draw).toMatchObject({ no: 1, sold: 3, eachUsd: 50 });
    expect(a1.me.tickets).toEqual([1, 2, 3]);
    expect(a1.me.fresh).toEqual([1, 2, 3]);
    await p.raffleSeen(HOUSE, 'a', 3);
    expect(((await p.raffleInfo(HOUSE, 'a')) as typeof a1).me.fresh).toEqual([]);

    // the free ticket: an account with a confirmed email, once a week
    await bet('b', 0);
    const pb = (await p.store.get('players', `${HOUSE}:b`))!;
    await expect(p.raffleClaimFree(HOUSE, 'b')).rejects.toThrow(/account/);
    await p.store.put('players', { ...pb, email: 'b@x.dev', verified: false });
    await expect(p.raffleClaimFree(HOUSE, 'b')).rejects.toThrow(/Confirm/);
    await p.store.put('players', { ...pb, email: 'b@x.dev', verified: true });
    expect((await p.raffleClaimFree(HOUSE, 'b')).tickets).toEqual([4]);
    await expect(p.raffleClaimFree(HOUSE, 'b')).rejects.toThrow(/already/);

    // c plays but never opens the raffle: their tickets are handed out at the draw
    await bet('c', 2);
    const before = { a: await bal('a'), b: await bal('b'), c: await bal('c') };

    // five minutes to go: ticket holders get a note
    clock.t = Date.parse('2026-12-20T19:56:00Z');
    expect((await p.drawRaffles(true)).called).toBe(1);
    const notes = await p.store.list('messages', { where: { playerId: `${HOUSE}:a` } as never });
    expect(notes.some((m) => (m as { title: string }).title.includes('5 minutes'))).toBe(true);

    clock.t = Date.parse('2026-12-20T20:00:01Z');
    expect((await p.drawRaffles(true)).drawn).toBe(1);
    const d = (await p.store.get('raffles', `${HOUSE}:raffle-2026-12-20`))!;
    expect(d.status).toBe('drawn');
    expect(d.sold).toBe(6);
    expect(d.players).toBe(3);
    expect((await p.store.get('raffleEntries', `${d.id}:${HOUSE}:c`))!.tickets).toEqual([5, 6]);
    // provably fair: the seed matches the hash shown all week; winners are the lowest HMACs
    expect(await sha256Hex(d.serverSeed)).toBe(a1.draw.serverSeedHash);
    const keys = await Promise.all([1, 2, 3, 4, 5, 6].map(async (t) => ({ t, k: await hmacHex(d.serverSeed, `${d.id}:${t}`) })));
    keys.sort((x, y) => (x.k < y.k ? -1 : 1));
    expect(d.results!.map((x) => x.ticket)).toEqual(keys.slice(0, 2).map((x) => x.t));
    const owner = (t: number) => (t <= 3 ? 'a' : t === 4 ? 'b' : 'c');
    const won: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (const x of d.results!) {
      expect(x.amountUsd).toBe(50);
      expect(x.paid).toBe(true);
      won[owner(x.ticket)]! += 50;
    }
    for (const id of ['a', 'b', 'c'] as const) expect(await bal(id)).toBe(before[id] + won[id]! * MICRO);
    // drawn once only
    expect((await p.drawRaffles(true)).drawn).toBe(0);

    // the next week is open; last week's winners are shown by name, never the account id
    const after = (await p.raffleInfo(HOUSE, 'a')) as { draw: { no: number; sold: number }; last: { no: number; results: { name: string }[] }[]; lastMine: number[] };
    expect(after.draw).toMatchObject({ no: 2, sold: 0 });
    expect(after.last[0]!.no).toBe(1);
    expect(after.last[0]!.results.every((x) => !x.name.includes(':'))).toBe(true);
    expect(after.lastMine).toEqual([1, 2, 3]);
  });

  it('follows the settings while a draw is open and stops when switched off', async () => {
    const { p, bet } = await setup();
    await bet('a', 5);
    const pr = await p.promos();
    await p.updatePromos({ raffle: { ...pr.raffle, perTicketUsd: 2, maxTickets: 1 } }, 'boss');
    const i = (await p.raffleInfo(HOUSE, 'a')) as { me: { tickets: number[]; capped: boolean } };
    expect(i.me.tickets).toEqual([1]);
    expect(i.me.capped).toBe(true);
    await p.updatePromos({ raffle: { ...pr.raffle, enabled: false } }, 'boss');
    expect(((await p.raffleInfo(HOUSE, 'a')) as { enabled: boolean; me?: unknown }).me).toBeUndefined();
    await expect(p.updatePromos({ raffle: { ...pr.raffle, drawDow: 9 } }, 'boss')).rejects.toThrow(/draw day/);
  });

  it('a local test server can draw early; the next draw then opens with its own id', async () => {
    const off = await setup();
    await expect(off.p.raffleTestDraw(0, 'boss')).rejects.toThrow(/local test server/);
    const { p, bet } = await setup({ testTools: true });
    await bet('a', 2);
    await p.raffleInfo(HOUSE, 'a');
    await p.raffleTestDraw(0, 'boss');
    const d = (await p.store.get('raffles', `${HOUSE}:raffle-2026-12-20`))!;
    expect(d.status).toBe('drawn');
    expect(d.results!.length).toBe(2);
    const next = (await p.raffleInfo(HOUSE, 'a')) as { draw: { id: string; no: number; sold: number } };
    expect(next.draw.id).toBe(`${HOUSE}:raffle-2026-12-20-2`);
    expect(next.draw.no).toBe(2);
  });
  it('a new draw time moves the open draw, keeping its tickets and its number', async () => {
    const { p, clock, bet } = await setup();
    await bet('a', 2);
    type Info = { draw: { id: string; no: number; drawAt: number; sold: number } };
    const before = ((await p.raffleInfo(HOUSE, 'a')) as Info).draw;
    expect(new Date(before.drawAt).toISOString()).toBe('2026-12-20T20:00:00.000Z');
    const pr = await p.promos();
    await p.updatePromos({ raffle: { ...pr.raffle, drawHour: 19 } }, 'boss');
    const after = ((await p.raffleInfo(HOUSE, 'a')) as Info).draw;
    expect(new Date(after.drawAt).toISOString()).toBe('2026-12-20T19:00:00.000Z');
    expect([after.id, after.no, after.sold]).toEqual([before.id, before.no, before.sold]);
    // to the minute: 19:25 UTC
    await p.updatePromos({ raffle: { ...(await p.promos()).raffle, drawHour: 19, drawMinute: 25 } }, 'boss');
    expect(new Date(((await p.raffleInfo(HOUSE, 'a')) as Info).draw.drawAt).toISOString()).toBe('2026-12-20T19:25:00.000Z');
    await p.updatePromos({ raffle: { ...(await p.promos()).raffle, drawMinute: 0 } }, 'boss');
    await expect(p.updatePromos({ raffle: { ...(await p.promos()).raffle, drawMinute: 60 } }, 'boss')).rejects.toThrow(/minute/);
    // it then draws at the new time, not the old one
    clock.t = Date.parse('2026-12-20T19:00:05Z');
    await p.drawRaffles(true);
    expect((await p.store.get('raffles', before.id))!.status).toBe('drawn');
  });
  it('marks the hour-before email once, and still draws on time', async () => {
    const { p, clock, bet } = await setup();
    await bet('a', 2);
    await p.raffleInfo(HOUSE, 'a');
    const id = `${HOUSE}:raffle-2026-12-20`;
    clock.t = Date.parse('2026-12-20T18:30:00Z');
    await p.drawRaffles(true);
    expect((await p.store.get('raffles', id))!.soonAt).toBeUndefined();
    clock.t = Date.parse('2026-12-20T19:00:30Z');
    await p.drawRaffles(true);
    const rem = (await p.store.get('raffles', id))!;
    const at = rem.soonAt;
    expect(at).toBe(clock.t);
    // one ticket holder told (a note in their bell); no email here, as this test has no mailer
    expect([rem.soonHolders, rem.soonSent]).toEqual([1, 0]);
    const inbox = (await p.inbox(HOUSE, 'a', 0)) as { rows: { title: string; link?: string }[] };
    expect(inbox.rows.some((m) => m.title === 'Raffle #1 draws in 1 hour' && m.link === 'view:raffle')).toBe(true);
    clock.t += 60_000;
    await p.drawRaffles(true);
    expect((await p.store.get('raffles', id))!.soonAt).toBe(at);
    clock.t = Date.parse('2026-12-20T20:00:01Z');
    await p.drawRaffles(true);
    expect((await p.store.get('raffles', id))!.status).toBe('drawn');
  });
});
