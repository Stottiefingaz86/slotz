import { describe, expect, it } from 'vitest';
import { Platform } from '../src/platform.js';
import { MemoryStore } from '../src/store.js';

const DAY = 86_400_000;
async function setup(now: () => number) {
  const p = new Platform({ store: new MemoryStore(), now, publicUrl: 'https://raw.test/' } as never);
  await p.createOperator({ id: 'house', name: 'House', currencies: ['USDT'], funBalance: 0, openingBalance: 0, limits: { minBet: 100_000, maxBet: 1e9, maxWinX: 0, maxWin: 1e12 } } as never, 'test');
  const sent: { to: string; subject: string }[] = [];
  p.setMailer(async (to, subject) => void sent.push({ to, subject }));
  const mk = async (email: string, verified = true) => {
    const r = await p.registerPlayer('house', { email, password: 'Correct-Horse-91' });
    await p.store.put('players', { ...(await p.store.get('players', `house:${r.playerId}`))!, verified });
    return r.playerId;
  };
  return { p, sent, mk };
}
const game = (id: string, name: string, releasedAt: string) => ({ id, name, studio: 'Raw Originals', mechanic: 'dice', tags: ['originals'], grid: '', volatility: 'low', maxWinX: 9900, rtpVariants: { '99': 0.99 }, url: '', status: 'live', releasedAt, description: `${name} is new. Second line.`, promo: `art/${id}/promo.jpg` });

describe('game launches', () => {
  it('announce a newly live game once (bell, check-in, email), and record older games quietly', async () => {
    let now = Date.UTC(2026, 11, 21, 9);
    const { p, sent, mk } = await setup(() => now);
    const a = await mk('a@raw.test');
    await mk('b@raw.test', false);
    const c = await mk('c@raw.test');
    const pc = (await p.store.get('players', `house:${c}`))!;
    await p.store.put('players', { ...pc, mailPrefs: { ...(pc.mailPrefs ?? {}), news: false } } as never);
    sent.length = 0; // sign-up emails
    await p.upsertGame(game('dice', 'Dice', '2026-11-01') as never);
    await p.upsertGame(game('coinflip', 'Coin Flip', '2026-12-20') as never);
    const r = await p.gameLaunches();
    expect(r).toMatchObject({ launched: 1, told: 1, emailed: 1 });
    expect(sent.map((x) => x.to)).toEqual(['a@raw.test']);
    expect(sent[0]!.subject).toBe('New on Raw Casino: Coin Flip');
    // once only
    expect((await p.gameLaunches()).launched).toBe(0);
    expect(sent.length).toBe(1);
    const v = await p.launchesView();
    expect(v.rows.find((x) => x.gameId === 'coinflip')).toMatchObject({ emailed: 1, quiet: false });
    expect(v.rows.find((x) => x.gameId === 'dice')).toMatchObject({ quiet: true });
    // the bell: one note for the launch (not the old game), opening the game
    const inbox = await p.inbox('house', a, now - DAY);
    expect(inbox.rows.map((x) => x.title)).toEqual(['New game: Coin Flip']);
    expect(inbox.rows[0]).toMatchObject({ link: 'game:coinflip', kind: 'release' });
    // the check-in: new since the last visit, even though the release date is earlier that day
    now += 3_600_000;
    const ci = await p.checkIn('house', a, 'USDT', now - 2 * 3_600_000);
    expect(ci.happened.games).toEqual(['coinflip']);
    // a player who joins after the launch doesn't get the note
    const late = await mk('late@raw.test');
    expect((await p.inbox('house', late, 0)).rows.filter((x) => x.kind === 'release')).toEqual([]);
  });
  it('lets staff turn the email off, then send it by hand; and announce a quiet game', async () => {
    const now = Date.UTC(2026, 11, 21, 9);
    const { p, sent, mk } = await setup(() => now);
    await mk('a@raw.test');
    sent.length = 0;
    await p.saveLaunchPrefs({ email: false }, 'mk@raw.test');
    await p.upsertGame(game('coinflip', 'Coin Flip', '2026-12-21') as never);
    await p.gameLaunches();
    expect(sent.length).toBe(0);
    expect((await p.launchesView()).rows[0]).toMatchObject({ gameId: 'coinflip', toldAt: now });
    await p.announceLaunch('coinflip', 'mk@raw.test', { email: true });
    expect(sent.length).toBe(1);
    await p.announceLaunch('coinflip', 'mk@raw.test', { email: true });
    expect(sent.length).toBe(1);
    // an old game, recorded quietly, announced by staff
    await p.upsertGame(game('dice', 'Dice', '2026-10-01') as never);
    await p.gameLaunches();
    expect((await p.launchesView()).rows.find((x) => x.gameId === 'dice')).toMatchObject({ quiet: true });
    await p.announceLaunch('dice', 'mk@raw.test');
    expect((await p.launchesView()).rows.find((x) => x.gameId === 'dice')).toMatchObject({ quiet: false, toldAt: now, at: now });
    await expect(p.announceLaunch('nope', 'mk@raw.test')).rejects.toThrow(/live/);
  });
});
