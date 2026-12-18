import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

describe('usernames', () => {
  it('are unique whatever the case, validated, and sign-up picks a free one', async () => {
    const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource() });
    await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO } as never, 'test');
    const a = await p.registerPlayer(HOUSE, { email: 'stottie@raw.test', password: 'longenough1' });
    const b = await p.registerPlayer(HOUSE, { email: 'stottie@other.test', password: 'longenough1' });
    expect(a.name).toBe('stottie');
    expect(b.name).not.toBe('stottie');
    expect(b.name).toMatch(/^stottie\d+$/);
    await expect(p.setPlayerName(HOUSE, b.playerId, 'STOTTIE')).rejects.toThrow(/taken/);
    await expect(p.setPlayerName(HOUSE, b.playerId, 'ab')).rejects.toThrow(/3 to 20/);
    await expect(p.setPlayerName(HOUSE, b.playerId, 'Support')).rejects.toThrow(/reserved/);
    expect(await p.setPlayerName(HOUSE, b.playerId, 'StottieFingaz')).toEqual({ name: 'StottieFingaz' });
    // keeping your own name (in another case) is fine
    expect(await p.setPlayerName(HOUSE, b.playerId, 'stottiefingaz')).toEqual({ name: 'stottiefingaz' });
    expect(await dispatch(p, 'lobby', 'nameFree', { playerId: a.playerId, name: 'StottieFINGAZ' })).toEqual({ free: false });
    expect(await dispatch(p, 'lobby', 'nameFree', { playerId: b.playerId, name: 'StottieFINGAZ' })).toEqual({ free: true });
  });
});
