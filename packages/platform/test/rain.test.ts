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

async function setup() {
  // 10:00:05 UTC: the house rain (every 15 min) and the Rain Pot (hourly) both opened at 10:00
  const clock = { t: Date.parse('2026-12-16T10:00:05Z') };
  const b = new DemoBookSource();
  b.add('g1', '96', { base: { cost: 1, rtp: 0, books: [{ id: 1, payout: 0, tags: [], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b, now: () => clock.t });
  await p.upsertGame(SLOT);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
  /** a player who has bet today, so they can join */
  const active = async (id: string) => {
    const s = await p.createSession({ operatorId: HOUSE, playerId: id, gameId: 'g1', currency: 'USDT' });
    await p.play(s.sessionId, { mode: 'base', bet: MICRO });
  };
  const bal = (id: string) => p.playerBalance(`${HOUSE}:${id}`, 'USDT');
  return { p, clock, active, bal };
}

describe('rain', () => {
  it('spreads the rains: the pot at half past, and no free rain while it runs or 5 minutes either side', async () => {
    const { p, clock } = await setup();
    const at = (iso: string) => {
      clock.t = Date.parse(iso);
      return p.rainInfo(HOUSE) as Promise<{ house: { open: boolean; opensAt: number; next: number }; pot: { open: boolean; opensAt: number; closesAt: number; next: number } }>;
    };
    const t = (ms: number) => new Date(ms).toISOString().slice(11, 16);
    const a = await at('2026-12-16T10:15:20Z');
    expect(a.house.open).toBe(true);
    expect(a.pot.open).toBe(false);
    expect(t(a.pot.next)).toBe('10:30');
    // 10:30 would clash with the pot: the free rain after 10:15 is 10:45
    expect(t(a.house.next)).toBe('10:45');
    const b = await at('2026-12-16T10:31:00Z');
    expect(b.pot.open).toBe(true);
    expect(t(b.pot.closesAt)).toBe('10:40');
    expect(b.house.open).toBe(false);
    expect(t(b.house.next)).toBe('10:45');
  });

  it('joining pays nothing; when the timer ends random winners share the pool equally', async () => {
    const { p, clock, active, bal } = await setup();
    const players = ['a', 'b', 'c', 'd', 'e'];
    for (const id of players) await active(id);
    const info = (await p.rainInfo(HOUSE, 'a')) as { house: { id: string; open: boolean; potUsd: number; serverSeedHash: string } };
    expect(info.house).toMatchObject({ open: true, potUsd: 50 });
    const before = Object.fromEntries(await Promise.all(players.map(async (id) => [id, await bal(id)])));
    for (const id of players) await p.rainJoin(HOUSE, id, 'USDT', info.house.id);
    // in, but nothing paid yet
    for (const id of players) expect(await bal(id)).toBe(before[id]);
    await expect(p.rainJoin(HOUSE, 'a', 'USDT', info.house.id)).rejects.toThrow(/already in/);
    // fewer seats than entrants: only some win
    const r = (await p.store.get('rains', info.house.id))!;
    await p.store.put('rains', { ...r, seats: 2 });
    clock.t += 60_000;
    expect((await p.drawRains()).drawn).toBe(1);
    const drawn = (await p.store.get('rains', info.house.id))!;
    expect(drawn.status).toBe('drawn');
    expect(drawn.winners).toHaveLength(2);
    expect(drawn.eachUsd).toBe(25);
    const paid = players.filter((id) => drawn.winners!.some((w) => w.playerId === `${HOUSE}:${id}`));
    for (const id of players) expect(await bal(id)).toBe(before[id] + (paid.includes(id) ? 25 * MICRO : 0));
    // provably fair: the seed matches the hash shown while open, and the winners are the lowest HMACs
    expect(await sha256Hex(drawn.serverSeed)).toBe(info.house.serverSeedHash);
    const keys = await Promise.all(players.map(async (id) => ({ id: `${HOUSE}:${id}`, k: await hmacHex(drawn.serverSeed, `${drawn.id}:${HOUSE}:${id}`) })));
    keys.sort((x, y) => (x.k < y.k ? -1 : 1));
    expect(drawn.winners!.map((w) => w.playerId)).toEqual(keys.slice(0, 2).map((x) => x.id));
    // closed: no more joining, and each player sees how it went
    await expect(p.rainJoin(HOUSE, 'a', 'USDT', info.house.id)).rejects.toThrow();
    const after = (await p.rainInfo(HOUSE, paid[0])) as { last: { id: string; wonUsd: number; serverSeed?: string }[] };
    expect(after.last.find((x) => x.id === drawn.id)).toMatchObject({ wonUsd: 25, serverSeed: drawn.serverSeed });
  });

  it('the Rain Pot takes an entry, grows with every one, and pays a share of entrants', async () => {
    const { p, clock, active, bal } = await setup();
    // the pot opens at half past the hour
    clock.t = Date.parse('2026-12-16T10:30:05Z');
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    for (const id of ids) await active(id);
    const info = (await p.rainInfo(HOUSE)) as { pot: { id: string; potUsd: number; entryUsd: number } };
    expect(info.pot).toMatchObject({ potUsd: 100, entryUsd: 1 });
    const start = await bal('p0');
    for (const id of ids) await p.rainJoin(HOUSE, id, 'USDT', info.pot.id);
    expect(await bal('p0')).toBe(start - MICRO);
    expect(((await p.rainInfo(HOUSE)) as { pot: { potUsd: number; entrants: number } }).pot).toMatchObject({ potUsd: 110, entrants: 10 });
    // open for 10 minutes
    clock.t += 9 * 60_000;
    expect((await p.drawRains()).drawn).toBe(0); // still open; and no free rain at 10:30, it would crowd the pot
    clock.t += 60_000;
    await p.drawRains();
    const r = (await p.store.get('rains', info.pot.id))!;
    // 20% of 10 entrants win: 2 winners, $55 each
    expect(r).toMatchObject({ status: 'drawn', potUsd: 110, eachUsd: 55 });
    expect(r.winners).toHaveLength(2);
    // not enough balance to enter: refused, nothing taken
    clock.t = Date.parse('2026-12-16T11:30:05Z');
    await active('broke');
    const pot2 = ((await p.rainInfo(HOUSE)) as { pot: { id: string } }).pot.id;
    await p.adjustBalance(`${HOUSE}:broke`, 'USDT', -(await bal('broke')), 'test', 'test');
    await expect(p.rainJoin(HOUSE, 'broke', 'USDT', pot2)).rejects.toThrow(/INSUFFICIENT|balance/);
    expect((await p.store.get('rains', pot2))!.entrants).toHaveLength(0);
  });

  it('only players who bet today, with a confirmed email, can join; staff can start a rain', async () => {
    const { p, clock, active } = await setup();
    const id = ((await p.rainInfo(HOUSE)) as { house: { id: string } }).house.id;
    await p.createSession({ operatorId: HOUSE, playerId: 'idle', gameId: 'g1', currency: 'USDT' });
    await expect(p.rainJoin(HOUSE, 'idle', 'USDT', id)).rejects.toThrow(/real-money bet/);
    await active('unverified');
    const u = (await p.store.get('players', `${HOUSE}:unverified`))!;
    await p.store.put('players', { ...u, email: 'x@y.z', verified: false });
    await expect(p.rainJoin(HOUSE, 'unverified', 'USDT', id)).rejects.toThrow(/Confirm your email/);
    // a staff rain: open now, drawn when its timer ends
    const r = await p.startRain({ poolUsd: 20, seats: 5, windowSec: 30 }, 'ops@raw');
    await active('vip');
    await p.rainJoin(HOUSE, 'vip', 'USDT', r.id);
    clock.t += 31_000;
    await p.drawRains();
    expect(await p.store.get('rains', r.id)).toMatchObject({ status: 'drawn', eachUsd: 20 });
    // a rain nobody joined is drawn with no winners
    clock.t += 60_000;
    await p.drawRains();
    const empty = (await p.rainList()).find((x) => x.kind === 'house');
    expect(empty).toMatchObject({ status: 'drawn', winners: [] });
  });
});
