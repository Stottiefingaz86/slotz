import { describe, expect, it } from 'vitest';
import {
  BJ_CARDS, PP_PAYS, T21_PAYS, basicStrategy, bjAct, bjDeal, bjReplay, bjShoe, handTotal, legalActions, pairKind, shoeTicket, t21Kind, type BjAction,
} from '../src/blackjack.js';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

/** card code from a name like 'As', 'Th', '9d', 'Kc' */
const C = (n: string) => 'A23456789TJQK'.indexOf(n[0]!) + 13 * 'shdc'.indexOf(n[1]!);
/** a shoe that deals these cards first (p, d, p, d, then in order), the rest in deck order */
const rig = (...names: string[]) => [...names.map(C), ...Array.from({ length: BJ_CARDS - names.length }, (_, i) => i % 52)];

describe('blackjack rules', () => {
  it('totals hard and soft hands', () => {
    expect(handTotal([C('As'), C('6h')])).toMatchObject({ total: 17, soft: true });
    expect(handTotal([C('As'), C('6h'), C('9d')])).toMatchObject({ total: 16, soft: false });
    expect(handTotal([C('As'), C('Ah'), C('9d')])).toMatchObject({ total: 21, soft: true });
  });

  it('pays a natural 3:2 at once, and pushes it against a dealer natural', () => {
    let g = bjDeal(rig('As', '9h', 'Kd', '8c'), 100);
    expect(g.phase).toBe('done');
    expect(g.hands[0]!.result).toBe('blackjack');
    expect(g.returned).toBe(250);
    g = bjDeal(rig('As', 'Kh', 'Kd', 'Ac'), 100);
    expect(g.hands[0]!.result).toBe('push');
    expect(g.returned).toBe(100);
  });

  it('offers insurance on an ace, then peeks', () => {
    const g = bjDeal(rig('Ts', 'Ah', '9d', 'Kc'), 100);
    expect(g.phase).toBe('insurance');
    expect(legalActions(g)).toEqual(['insurance', 'noInsurance']);
    bjAct(rig('Ts', 'Ah', '9d', 'Kc'), g, 'insurance');
    expect(g.phase).toBe('done');
    expect(g.hands[0]!.result).toBe('lose');
    expect(g.staked).toBe(150);
    expect(g.returned).toBe(150); // insurance 50 pays 2:1
  });

  it('dealer stands on soft 17 and the player wins with 18', () => {
    const shoe = rig('Ts', 'As', '8h', '6c');
    const g = bjDeal(shoe, 100);
    bjAct(shoe, g, 'noInsurance');
    bjAct(shoe, g, 'stand');
    expect(handTotal(g.dealer).total).toBe(17);
    expect(g.dealer.length).toBe(2);
    expect(g.hands[0]!.result).toBe('win');
    expect(g.returned).toBe(200);
  });

  it('doubles for one card at twice the stake', () => {
    const shoe = rig('6s', 'Th', '5d', '7c', 'Ts', '9h');
    const g = bjDeal(shoe, 100);
    expect(legalActions(g)).toContain('double');
    bjAct(shoe, g, 'double');
    expect(g.hands[0]!.cards.length).toBe(3);
    expect(g.staked).toBe(200);
    expect(handTotal(g.hands[0]!.cards).total).toBe(21);
    expect(g.hands[0]!.result).toBe('win'); // dealer 17 + 9 = 26 bust? dealer 17 stands
    expect(g.returned).toBe(400);
  });

  it('splits once; split aces take one card each and 21 is not a blackjack', () => {
    const shoe = rig('As', '9h', 'Ad', '7c', 'Ks', 'Kh');
    const g = bjDeal(shoe, 100);
    expect(legalActions(g)).toContain('split');
    bjAct(shoe, g, 'split');
    expect(g.hands.length).toBe(2);
    expect(g.phase).toBe('done');
    expect(g.hands.map((h) => h.result)).toEqual(['win', 'win']);
    expect(g.returned).toBe(400);
    expect(g.staked).toBe(200);
  });

  it('pays the side bets on the first cards', () => {
    expect(pairKind(C('8s'), C('8s'))).toBe('perfect');
    expect(pairKind(C('8h'), C('8d'))).toBe('coloured');
    expect(pairKind(C('8h'), C('8c'))).toBe('mixed');
    expect(t21Kind(C('7h'), C('7h'), C('7h'))).toBe('suitedTrips');
    expect(t21Kind(C('Qh'), C('Kh'), C('Ah'))).toBe('straightFlush');
    expect(t21Kind(C('7h'), C('7s'), C('7d'))).toBe('trips');
    expect(t21Kind(C('2h'), C('3s'), C('Ad'))).toBe('straight');
    expect(t21Kind(C('2h'), C('9h'), C('Kh'))).toBe('flush');
    expect(t21Kind(C('Kh'), C('As'), C('2d'))).toBe(null);
    const g = bjDeal(rig('8s', '8h', '8s', 'Tc'), 100, 10, 10);
    expect(g.side.pp!.kind).toBe('perfect');
    expect(g.side.pp!.win).toBe(10 * (PP_PAYS.perfect + 1));
    expect(g.side.t21!.kind).toBe('trips');
    expect(g.side.t21!.win).toBe(10 * (T21_PAYS.trips + 1));
  });

  it('shuffles the same shoe from the same seeds, and a new one per nonce', async () => {
    const a = await bjShoe('server', 'client', 1);
    const b = await bjShoe('server', 'client', 1);
    const c = await bjShoe('server', 'client', 2);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect([...a].sort((x, y) => x - y)).toEqual(Array.from({ length: BJ_CARDS }, (_, i) => Math.floor(i / 8)));
  });

  it('the rules engine returns 99.5% with basic strategy, like the C simulator', () => {
    // fast seeded shuffles (xorshift) so the engine itself can be checked over many hands
    let x = 0x9e3779b9;
    const rnd = () => ((x ^= x << 13), (x ^= x >>> 17), (x ^= x << 5), (x >>> 0) / 2 ** 32);
    const base = Array.from({ length: BJ_CARDS }, (_, i) => i % 52);
    let back = 0;
    const N = 300_000;
    for (let n = 0; n < N; n++) {
      const shoe = base.slice();
      for (let i = 0; i < 40; i++) {
        const j = i + Math.floor(rnd() * (BJ_CARDS - i));
        [shoe[i], shoe[j]] = [shoe[j]!, shoe[i]!];
      }
      const g = bjDeal(shoe, 1000);
      let a: BjAction | null;
      while ((a = basicStrategy(g))) bjAct(shoe, g, a);
      back += g.returned - (g.staked - 1000);
    }
    // sd ≈ 1.15 / √300k ≈ 0.21%: the C run (3bn hands) says 99.51%
    expect(back / (N * 1000)).toBeGreaterThan(0.9951 - 0.0075);
    expect(back / (N * 1000)).toBeLessThan(0.9951 + 0.0075);
  }, 60_000);
});

const BJ: GameEntry = {
  id: 'blackjack', name: 'Blackjack', studio: 'Slotzi', mechanic: 'blackjack', tags: ['originals'], grid: '—', volatility: 'low',
  maxWinX: 135, rtpVariants: { '96': 0.9951 }, url: 'games/blackjack/', releasedAt: '2026-12-15', status: 'live', description: 'test',
};
async function setup(mode: 'fun' | 'real' = 'fun') {
  const store = new MemoryStore();
  const p = new Platform({ store, books: new DemoBookSource() });
  await p.upsertGame(BJ);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'test');
  const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: 'bob', gameId: 'blackjack', currency: 'USDT', mode } as never);
  return { p, s: sessionId, store };
}

describe('blackjack on the platform', () => {
  it('plays hands to the end, keeps the balance straight and verifies each one', async () => {
    const { p, s } = await setup();
    let bal = (await p.bjState(s)).balance!;
    for (let i = 0; i < 40; i++) {
      let v = await p.bjStart(s, { bet: 1 * MICRO, pp: 0.1 * MICRO, t21: 0.1 * MICRO });
      expect(v.dealer[1] === null || v.status === 'done').toBe(true);
      while (v.status === 'open') {
        const a = basicStrategy(v as never) ?? 'stand';
        v = await p.bjAct(s, a);
      }
      expect(v.balance).toBe(bal - v.staked + v.returned);
      bal = v.balance!;
      const check = await p.verify(v.roundId);
      expect(check.ok).toBe(true);
    }
  });

  it('refuses moves that are not allowed, a second hand, and side bets over the main bet', async () => {
    const { p, s } = await setup();
    await expect(p.bjStart(s, { bet: 1 * MICRO, pp: 2 * MICRO })).rejects.toThrow(/side bet/);
    let v = await p.bjStart(s, { bet: 1 * MICRO });
    if (v.status === 'open') {
      await expect(p.bjStart(s, { bet: 1 * MICRO })).rejects.toThrow(/in progress/);
      if (!v.actions.includes('split')) await expect(p.bjAct(s, 'split')).rejects.toThrow(/not allowed/);
      await expect(p.rotateSeed(s)).rejects.toThrow(/finish the hand/);
      while (v.status === 'open') v = await p.bjAct(s, v.actions.includes('stand') ? 'stand' : 'noInsurance');
    }
    await expect(p.bjAct(s, 'hit')).rejects.toThrow(/no hand/);
  });

  it('is reachable through dispatch', async () => {
    const { p, s } = await setup();
    const v = (await dispatch(p, 'game', 'bjStart', { session: s, bet: String(MICRO) })) as { roundId: string };
    expect(v.roundId).toMatch(/^rnd_/);
  });

  it('replays a round from its actions', async () => {
    const shoe = await bjShoe('x', 'y', 3);
    const g = bjDeal(shoe, 100);
    let a: BjAction | null;
    while ((a = basicStrategy(g))) bjAct(shoe, g, a);
    const r = bjReplay(shoe, 100, 0, 0, g.actions);
    expect(r.returned).toBe(g.returned);
    expect(shoeTicket(shoe)).toBe(shoeTicket(await bjShoe('x', 'y', 3)));
  });
});
