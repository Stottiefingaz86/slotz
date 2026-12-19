import { describe, expect, it } from 'vitest';
import { boostRunning, boostWindow } from './platform.js';

const H = 3_600_000, D = 24 * H;
const from = Date.UTC(2026, 11, 26, 20), to = from + H;

describe('boost windows', () => {
  it('a one-off: its own window, then nothing', () => {
    expect(boostWindow({ from, to }, from - D)).toEqual({ startsAt: from, endsAt: to });
    expect(boostWindow({ from, to }, from + 30 * 60_000)).toEqual({ startsAt: from, endsAt: to });
    expect(boostWindow({ from, to }, to + 1)).toBeNull();
  });
  it('weekly: the next week once this one is over', () => {
    expect(boostWindow({ from, to, repeat: 'weekly' }, to + 1)).toEqual({ startsAt: from + 7 * D, endsAt: to + 7 * D });
  });
  it('every two weeks: skips the week in between', () => {
    const b = { from, to, repeat: 'biweekly' as const };
    expect(boostRunning(b, from + 7 * D + 60_000)).toBe(false);
    expect(boostRunning(b, from + 14 * D + 60_000)).toBe(true);
    expect(boostWindow(b, to + 1)).toEqual({ startsAt: from + 14 * D, endsAt: to + 14 * D });
  });
  it('stops after its last day', () => {
    expect(boostWindow({ from, to, repeat: 'daily', until: from + 2 * D }, from + 2 * D + 2 * H)).toBeNull();
  });
});

import { Platform } from './platform.js';
import { MemoryStore } from './store.js';

describe('supercharge announcements', () => {
  it('announce each window once: an alert, and emails only to opted-in confirmed players', async () => {
    let now = Date.UTC(2026, 11, 26, 19);
    const mails: string[] = [];
    const p = new Platform({ store: new MemoryStore(), now: () => now } as never);
    (p as unknown as { sendMail: (to: string) => Promise<boolean> }).sendMail = async (to: string) => (mails.push(to), true);
    await p.saveLevelBoost({ name: 'Saturday Rakeback Hour', kind: 'rakeback', x: 2, from: now + 3_600_000, to: now + 7_200_000, minTier: 0 }, 'owner@raw.test');
    expect((await p.boostAnnouncements()).started).toBe(0);
    now += 3_600_000 + 60_000;
    expect((await p.boostAnnouncements()).started).toBe(1);
    expect((await p.boostAnnouncements()).started).toBe(0);
    expect(mails).toEqual([]); // no players with confirmed emails here
  });
});
