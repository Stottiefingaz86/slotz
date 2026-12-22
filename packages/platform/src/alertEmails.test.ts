import { describe, expect, it } from 'vitest';
import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

const tick = () => new Promise((r) => setTimeout(r, 15));

describe('alert emails', () => {
  it('every new alert emails the owner, through the site mailer; a burst is capped with one summary', async () => {
    const now = Date.UTC(2026, 11, 22, 14);
    const p = new Platform({ store: new MemoryStore(), now: () => now, publicUrl: 'https://rawcasino.io/' } as never);
    await p.store.put('admins', { id: 'a1', email: 'Chris@Raw.test', name: 'Chris', role: 'owner', passwordHash: 'x', salt: 'y' } as never);
    await p.store.put('admins', { id: 'a2', email: 'agent@raw.test', name: 'Agent', role: 'support', passwordHash: 'x', salt: 'y' } as never);
    const sent: { to: string; subject: string; text: string }[] = [];
    p.setMailer(async (to, subject, text) => (sent.push({ to, subject, text }), { ok: true }));
    await p.raiseAlert({ id: 'errors', rule: 'errors', level: 'critical', area: 'System', title: '1.4% of requests failing', detail: '4 errors', link: '#/health' });
    await tick();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'chris@raw.test', subject: '🔴 1.4% of requests failing' });
    expect(sent[0]!.text).toContain('https://rawcasino.io/admin/#/health');
    // the same alert again isn't news: no second email
    await p.raiseAlert({ id: 'errors', rule: 'errors', level: 'critical', area: 'System', title: '1.4% of requests failing', detail: '5 errors', link: '#/health' });
    await tick();
    expect(sent).toHaveLength(1);
    // "emails aren't sending" isn't emailed
    await p.raiseAlert({ id: 'mf', rule: 'mail.failed', level: 'critical', area: 'System', title: 'Player emails aren’t sending', detail: '' });
    await tick();
    expect(sent).toHaveLength(1);
    // a burst: 20 an hour, then one summary
    for (let i = 0; i < 30; i++) await p.raiseAlert({ id: `bigwin:${i}`, rule: 'bigwin', level: 'info', area: 'Players', title: `Big win ${i}`, detail: '' });
    await tick();
    expect(sent.filter((x) => x.subject.startsWith('⚪'))).toHaveLength(19);
    expect(sent.filter((x) => x.subject === 'More alerts in the back office')).toHaveLength(1);
  });
});
