import type { PlayerEvent, PlayerProfile } from './types.js';

/**
 * The CRM's view of players: one stream of events (what each player did) and a profile per player
 * kept current from it. Segments, triggers and an outside CRM (Optimove) all read from here.
 * Amounts in events and profiles are in USD.
 */
export const EVENT_TYPES = {
  'account.registered': { group: 'Account', label: 'Registered' },
  'account.verified': { group: 'Account', label: 'Email confirmed' },
  'account.login': { group: 'Account', label: 'Signed in' },
  'account.newDevice': { group: 'Account', label: 'Signed in on a new device' },
  'account.security': { group: 'Account', label: 'Security changed' },
  'account.sharedDevice': { group: 'Account', label: 'Shares a device with another account' },
  'account.kyc': { group: 'Account', label: 'KYC changed' },
  'deposit.pending': { group: 'Money', label: 'Deposit on its way' },
  'deposit.made': { group: 'Money', label: 'Deposit' },
  'withdraw.requested': { group: 'Money', label: 'Asked to withdraw' },
  'withdraw.sent': { group: 'Money', label: 'Withdrawal sent' },
  'withdraw.rejected': { group: 'Money', label: 'Withdrawal rejected' },
  'game.opened': { group: 'Play', label: 'Opened a game' },
  'round.settled': { group: 'Play', label: 'Round played' },
  'win.big': { group: 'Play', label: 'Big win' },
  'freespins.granted': { group: 'Play', label: 'Free spins given' },
  'freespins.finished': { group: 'Play', label: 'Free spins finished' },
  'pack.opened': { group: 'Play', label: 'Booster pack opened' },
  'tour.joined': { group: 'Play', label: 'Joined a tournament' },
  'tour.rebuy': { group: 'Play', label: 'Tournament rebuy' },
  'tour.finished': { group: 'Play', label: 'Tournament finished' },
  'vip.levelup': { group: 'Loyalty', label: 'VIP level up' },
  'reward.claimed': { group: 'Loyalty', label: 'Reward claimed' },
  'mission.claimed': { group: 'Loyalty', label: 'Mission claimed' },
  'rain.joined': { group: 'Loyalty', label: 'Joined a rain' },
  'rain.won': { group: 'Loyalty', label: 'Won in a rain' },
  'raffle.won': { group: 'Loyalty', label: 'Won in the raffle' },
  'referral.joined': { group: 'Social', label: 'Joined through a referral' },
  'chat.spend': { group: 'Social', label: 'Sent a rain or tip' },
  'page.viewed': { group: 'Lobby', label: 'Page viewed' },
  'game.clicked': { group: 'Lobby', label: 'Game tile clicked' },
  'promo.clicked': { group: 'Lobby', label: 'Promotion clicked' },
  'email.sent': { group: 'Messages', label: 'Email sent' },
  'sports.notify': { group: 'Lobby', label: 'Asked to hear when Sports opens' },
  'email.opened': { group: 'Messages', label: 'Email opened' },
  'email.clicked': { group: 'Messages', label: 'Email clicked' },
  'promo.redeemed': { group: 'Loyalty', label: 'Promo code used' },
  'tip.sent': { group: 'Money', label: 'Sent a tip' },
  'tip.received': { group: 'Money', label: 'Got a tip' },
  'rg.break': { group: 'Account', label: 'Took a break' },
  'rg.breakEnded': { group: 'Account', label: 'Ended a break early' },
} as const;
export type EventType = keyof typeof EVENT_TYPES;

/** events the lobby page may send for itself (everything else is recorded by the platform as it happens) */
export const CLIENT_EVENTS: EventType[] = ['page.viewed', 'game.clicked', 'promo.clicked'];

/** how long the event stream keeps events (profiles keep their totals for good) */
export const EVENT_DAYS = 90;

/** a client-sent event's data: a few short plain fields, nothing else */
export function cleanClientData(d: unknown): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!d || typeof d !== 'object') return out;
  for (const [k, v] of Object.entries(d as Record<string, unknown>).slice(0, 6)) {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,23}$/.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, 80);
  }
  return out;
}

export function emptyProfile(e: Pick<PlayerEvent, 'operatorId' | 'playerId' | 'at'>): PlayerProfile {
  return {
    id: e.playerId,
    operatorId: e.operatorId,
    playerId: e.playerId,
    lastActiveAt: e.at,
    logins: 0,
    deposits: { count: 0, usd: 0 },
    play: { rounds: 0, stakeUsd: 0, wonUsd: 0, freeRounds: 0, bestX: 0 },
    vipWagerUsd: 0,
    vipLevel: 0,
    bonusUsd: 0,
    bonusBy: {},
    byGame: {},
    gamesOpened: 0,
    updatedAt: e.at,
  };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const cents = (v: number) => Math.round(v * 100) / 100;

/**
 * Fold one event into a profile (in place). `vipX` is how many times a round counts towards VIP (Originals more).
 * Lobby events only touch last-active; money and play events move the totals.
 */
export function applyEvent(p: PlayerProfile, e: PlayerEvent, vipX = 1) {
  const d = e.data ?? {};
  p.lastActiveAt = Math.max(p.lastActiveAt, e.at);
  p.updatedAt = e.at;
  switch (e.type) {
    case 'account.registered':
      p.registeredAt = e.at;
      if (d.source) p.source = String(d.source);
      break;
    case 'account.login':
      p.logins++;
      p.lastLoginAt = e.at;
      break;
    case 'deposit.made': {
      const usd = num(d.amountUsd);
      p.deposits.count++;
      p.deposits.usd = cents(p.deposits.usd + usd);
      p.deposits.firstAt ??= e.at;
      p.deposits.lastAt = e.at;
      p.deposits.lastUsd = usd;
      break;
    }
    case 'game.opened':
      p.gamesOpened++;
      break;
    case 'round.settled': {
      const stake = num(d.stakeUsd);
      const won = num(d.winUsd);
      const g = String(d.gameId ?? '');
      p.play.rounds++;
      p.play.wonUsd = cents(p.play.wonUsd + won);
      p.play.bestX = Math.max(p.play.bestX, num(d.payoutX));
      p.play.lastAt = e.at;
      if (!d.free) p.play.firstAt ??= e.at;
      if (d.free) p.play.freeRounds++;
      else {
        p.play.stakeUsd = cents(p.play.stakeUsd + stake);
        p.vipWagerUsd = cents(p.vipWagerUsd + stake * vipX);
        const bg = (p.byGame[g] ??= { rounds: 0, stakeUsd: 0 });
        bg.rounds++;
        bg.stakeUsd = cents(bg.stakeUsd + stake);
      }
      break;
    }
    case 'vip.levelup':
      p.vipLevel = Math.max(p.vipLevel, num(d.index));
      break;
    case 'reward.claimed':
    case 'mission.claimed':
    case 'rain.won':
    case 'raffle.won': {
      const usd = num(d.amountUsd);
      if (usd <= 0) break;
      const k = e.type === 'reward.claimed' ? String(d.rewardId ?? 'reward') : e.type === 'mission.claimed' ? 'mission' : e.type === 'raffle.won' ? 'raffle' : 'rain';
      p.bonusUsd = cents(p.bonusUsd + usd);
      p.bonusBy[k] = cents((p.bonusBy[k] ?? 0) + usd);
      break;
    }
    case 'referral.joined':
      if (d.referrer) p.referrer = String(d.referrer);
      break;
  }
  return p;
}

/** what staff and segments read off a profile: averages, net revenue, favourite games */
export function profileView(p: PlayerProfile, now: number) {
  const paid = p.play.rounds - p.play.freeRounds;
  const fav = Object.entries(p.byGame)
    .sort((a, b) => b[1].stakeUsd - a[1].stakeUsd || b[1].rounds - a[1].rounds)
    .slice(0, 3)
    .map(([gameId, v]) => ({ gameId, ...v }));
  const ggrUsd = cents(p.play.stakeUsd - p.play.wonUsd);
  return {
    ...p,
    avgBetUsd: paid > 0 ? cents(p.play.stakeUsd / paid) : 0,
    ggrUsd,
    ngrUsd: cents(ggrUsd - p.bonusUsd),
    favouriteGames: fav,
    daysSinceActive: Math.floor((now - p.lastActiveAt) / 86_400_000),
    daysSinceDeposit: p.deposits.lastAt ? Math.floor((now - p.deposits.lastAt) / 86_400_000) : null,
  };
}
