import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { ROULETTE_RED, ROULETTE_WHEEL, rouletteCovers, rouletteInt, roulettePays, roulettePocket, rouletteReturn, rouletteValid } from '../src/roulette.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const ROULETTE: GameEntry = {
  id: 'roulette', name: 'Roulette', studio: 'Raw Originals', mechanic: 'roulette', tags: ['originals'], grid: '—', volatility: 'you choose',
  maxWinX: 36, rtpVariants: { '96': 36 / 37 }, url: 'games/roulette/', releasedAt: '2026-12-18', status: 'live', description: 'test',
};
async function setup() {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(ROULETTE);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'roulette', currency: 'USDT' });
  return { p, s: sessionId };
}
/** every legal key on the table */
function allKeys() {
  const keys = ['basket', 'red', 'black', 'odd', 'even', 'low', 'high', 'trio:1', 'trio:2'];
  for (let n = 0; n <= 36; n++) keys.push(`n:${n}`);
  for (let a = 0; a <= 36; a++) for (let b = a + 1; b <= 36; b++) if (rouletteCovers(`split:${a}-${b}`)) keys.push(`split:${a}-${b}`);
  for (let s = 1; s <= 12; s++) keys.push(`street:${s}`);
  for (let a = 1; a <= 36; a++) if (rouletteCovers(`corner:${a}`)) keys.push(`corner:${a}`);
  for (let s = 1; s <= 11; s++) keys.push(`line:${s}`);
  for (let d = 1; d <= 3; d++) keys.push(`dozen:${d}`, `col:${d}`);
  return keys;
}

describe('roulette maths', () => {
  it('a European wheel: 37 pockets, 18 red, each once', () => {
    expect(new Set(ROULETTE_WHEEL).size).toBe(37);
    expect(ROULETTE_RED.size).toBe(18);
  });
  it('the table has the right count of every bet', () => {
    const keys = allKeys();
    const count = (p: string) => keys.filter((k) => k.startsWith(p)).length;
    expect(count('n:')).toBe(37);
    expect(count('split:')).toBe(60); // 57 between numbers + 0-1, 0-2, 0-3
    expect(count('corner:')).toBe(22);
    expect(count('street:')).toBe(12);
    expect(count('line:')).toBe(11);
  });
  it('every bet returns exactly 36/37 over the 37 pockets', () => {
    for (const key of allKeys()) {
      let ret = 0;
      for (let x = 0; x <= 36; x++) ret += rouletteReturn([{ key, amount: 1 }], x);
      expect(ret / 37).toBeCloseTo(36 / 37, 12);
    }
    expect(roulettePays('n:17')).toBe(36);
    expect(roulettePays('split:17-20')).toBe(18);
    expect(roulettePays('corner:16')).toBe(9);
    expect(roulettePays('red')).toBe(2);
  });
  it('refuses bets that are not on the table', () => {
    for (const key of ['n:37', 'split:3-4', 'split:1-3', 'split:0-4', 'corner:3', 'corner:33', 'street:13', 'line:12', 'dozen:4', 'col:0', 'green', 'red:1', 'basket:1'])
      expect(rouletteCovers(key)).toBeNull();
    expect(rouletteValid([{ key: 'red', amount: 1 }, { key: 'red', amount: 1 }])).toBe(false);
    expect(rouletteValid([{ key: 'red', amount: 0 }])).toBe(false);
    expect(rouletteValid([])).toBe(false);
  });
  it('pockets are uniform over 0–36 and deterministic', async () => {
    const hist = new Array(37).fill(0);
    for (let i = 0; i < 7400; i++) hist[roulettePocket(await rouletteInt('s', 'c', i))]++;
    for (const h of hist) expect(Math.abs(h / 7400 - 1 / 37)).toBeLessThan(0.012);
    expect(roulettePocket(0)).toBe(0);
    expect(roulettePocket(2 ** 32 - 1)).toBe(36);
  });
});

describe('roulette rounds', () => {
  it('settles a table of chips in one spin and pays what each winning chip returns', async () => {
    const { p, s } = await setup();
    let bal = 1000 * MICRO;
    const bets = [{ key: 'n:17', amount: 1 * MICRO }, { key: 'red', amount: 2 * MICRO }, { key: 'dozen:3', amount: 1 * MICRO }];
    for (let i = 0; i < 40; i++) {
      const r = await p.rouletteBet(s, { bets });
      const win = rouletteReturn(bets, r.pocket);
      expect(r.win).toBe(Math.round(win));
      bal += r.win - 4 * MICRO;
      expect(r.balance).toBe(bal);
    }
  });
  it('refuses a table with an illegal bet', async () => {
    const { p, s } = await setup();
    await expect(p.rouletteBet(s, { bets: [{ key: 'split:3-4', amount: MICRO }] })).rejects.toThrow();
  });
  it('verifies a spin after the seed is revealed, through dispatch, and rebuilds it for replay', async () => {
    const { p, s } = await setup();
    const bets = [{ key: 'black', amount: 2 * MICRO }, { key: 'n:0', amount: MICRO }];
    const r = (await dispatch(p, 'game', 'rouletteBet', { session: s, bets })) as { roundId: string; pocket: number; x: number };
    await p.rotateSeed(s);
    const v = (await p.verify(r.roundId)) as { ok: boolean; pocket: number; rouletteX: number; revealed: boolean };
    expect(v.ok).toBe(true);
    expect(v.revealed).toBe(true);
    expect(v.pocket).toBe(r.pocket);
    expect(v.rouletteX).toBeCloseTo(r.x, 10);
    const rec = (await p.roundRecord(r.roundId)) as { kind: string; pocket: number; bets: unknown[] };
    expect(rec).toMatchObject({ kind: 'roulette', pocket: r.pocket, bets });
  });
});
