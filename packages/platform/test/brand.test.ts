import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { brandVars, contrast, DEFAULT_BRAND, resolveBrand, validateBrand } from '../src/brand.js';
import { HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO, type GameEntry } from '../src/types.js';

const SLOT: GameEntry = {
  id: 'g1', name: 'Test Slot', studio: 'Slotzi', mechanic: 'ways', tags: [], grid: '5x4', volatility: 'high', maxWinX: 1000,
  rtpVariants: { '96': 0.96 }, url: 'games/g1/', releasedAt: '2026-12-01', status: 'live', description: 'test',
};

async function setup() {
  const b = new DemoBookSource();
  b.add('g1', '96', { base: { cost: 1, rtp: 2, books: [{ id: 2, payout: 2, tags: ['win'], events: [] }], weights: [1] } });
  const p = new Platform({ store: new MemoryStore(), books: b });
  await p.upsertGame(SLOT);
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
  await p.createOperator({ id: 'luna', name: 'Luna', currencies: ['USDT'], funBalance: 1000 * MICRO }, 'test');
  return p;
}

describe('white-label brand', () => {
  it('derives a light accent and readable button text from one colour', () => {
    const dark = resolveBrand({ accent: '#1a1a6e' });
    expect(dark.ink).toBe('#ffffff');
    const light = resolveBrand({ accent: '#ffe14d' });
    expect(light.ink).toBe('#0d0c12');
    expect(contrast(light.accent, light.ink!)).toBeGreaterThan(4.5);
    expect(brandVars(resolveBrand({ accent: '#9333ea' }))['--brand-rgb']).toBe('147, 51, 234');
    expect(resolveBrand({}).name).toBe(DEFAULT_BRAND.name);
  });

  it('rejects bad input', () => {
    expect(() => validateBrand({ accent: 'purple' }, true)).toThrow();
    expect(() => validateBrand({ logo: 'javascript:alert(1)' }, true)).toThrow();
    expect(() => validateBrand({ name: 'x'.repeat(41) }, true)).toThrow();
    expect(() => validateBrand({ logo: 'data:image/png;base64,' + 'A'.repeat(800_000) }, true)).toThrow();
    expect(() => validateBrand({ logo: 'brand/raw-studio.png', accent: '#9333EA' }, true)).not.toThrow();
  });

  it('changes the platform brand, and lets one casino override it in the games', async () => {
    const p = await setup();
    await p.updateBrand('platform', { name: 'Raw Studio', logo: 'brand/raw-studio.png', accent: '#9333ea' }, 'test');
    expect((await p.brand()).name).toBe('Raw Studio');
    expect((await p.settings()).studioName).toBe('Raw Studio');

    await p.updateBrand('luna', { accent: '#10b981', name: 'Luna Casino' }, 'test');
    const luna = await p.brand('luna');
    expect(luna.accent).toBe('#10b981');
    expect(luna.logo).toBe('brand/raw-studio.png'); // not overridden: platform logo
    expect((await p.brand(HOUSE)).accent).toBe('#9333ea');

    // the game gets its casino's brand when it authenticates
    const { sessionId } = await p.createSession({ operatorId: 'luna', playerId: 'ann', gameId: 'g1', currency: 'USDT' });
    const auth = await p.authenticate(sessionId);
    expect(auth.brand.name).toBe('Luna Casino');
    expect(auth.brand.accent).toBe('#10b981');

    // clearing the override falls back to the platform brand
    await p.updateBrand('luna', {}, 'test');
    expect((await p.brand('luna')).name).toBe('Raw Studio');
  });
});
