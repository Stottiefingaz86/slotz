import { describe, expect, it } from 'vitest';
import { DemoBookSource } from '../src/books.js';
import { dispatch, HOUSE } from '../src/dispatch.js';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';
import { MICRO } from '../src/types.js';

async function setup(clock: { t: number }) {
  const p = new Platform({ store: new MemoryStore(), books: new DemoBookSource(), now: () => clock.t });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'], funBalance: 1000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 5000 * MICRO, maxWinX: 10000 } } as never);
  return p;
}

describe('staff messages to players', () => {
  it('delivers an on-site message to the player once, records the email as queued, and audits it', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'ann@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    const m = await p.sendMessage(id, { title: 'Hello', body: 'Free spins are waiting', link: 'game:thunder-wheel', channels: ['site', 'email'] }, 'staff@raw.test');
    expect(m.email).toEqual({ to: 'ann@raw.test', status: 'queued' });
    const got = (await dispatch(p, 'lobby', 'inbox', { playerId: r.playerId, since: 0 })) as { rows: { id: string; title: string; link?: string }[] };
    expect(got.rows).toHaveLength(1);
    expect(got.rows[0]).toMatchObject({ title: 'Hello', link: 'game:thunder-wheel' });
    // already got it: nothing new after that time
    const again = (await dispatch(p, 'lobby', 'inbox', { playerId: r.playerId, since: m.at })) as { rows: unknown[] };
    expect(again.rows).toHaveLength(0);
    // email-only messages never show on the site
    clock.t += 1000;
    await p.sendMessage(id, { title: 'Mail', body: 'Just email', channels: ['email'] }, 'staff@raw.test');
    expect(((await dispatch(p, 'lobby', 'inbox', { playerId: r.playerId, since: m.at })) as { rows: unknown[] }).rows).toHaveLength(0);
    expect((await p.playerMessages(id)).map((x) => x.title)).toEqual(['Mail', 'Hello']);
    const audit = await p.store.list('audit', {});
    expect(audit.filter((a) => a.action === 'player.message')).toHaveLength(2);
  });

  it('refuses empty messages and links that are not a page, a game or https', async () => {
    const clock = { t: Date.parse('2026-12-18T10:00:00Z') };
    const p = await setup(clock);
    const r = await p.registerPlayer(HOUSE, { email: 'bo@raw.test', password: 'longenough1' });
    const id = `${HOUSE}:${r.playerId}`;
    await expect(p.sendMessage(id, { title: '', body: 'x' }, 's')).rejects.toThrow(/title/);
    await expect(p.sendMessage(id, { title: 'x', body: 'y', link: 'javascript:alert(1)' }, 's')).rejects.toThrow(/Link/);
    await expect(p.sendMessage(id, { title: 'x', body: 'y', channels: [] }, 's')).rejects.toThrow(/at least one/);
  });
});
