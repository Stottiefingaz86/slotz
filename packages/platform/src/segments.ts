/**
 * Segments: saved groups of players, built from rules on what we know about each one (their account and their
 * behaviour profile). Campaigns, free spins and missions are aimed at a segment. Rules are checked here, in one
 * place, so the back office's live count and the campaigns that use a segment always agree.
 */
import type { Player, PlayerProfile } from './types.js';

export type SegField =
  | 'vipLevel' | 'country' | 'depositsUsd' | 'depositCount' | 'lastDepositDays' | 'lastActiveDays' | 'joinedDays'
  | 'wageredUsd' | 'ngrUsd' | 'source' | 'affiliate' | 'hasPhone' | 'verified' | 'tag' | 'stage';
export type SegOp = 'gte' | 'lte' | 'eq' | 'in' | 'notIn' | 'is' | 'isNot';
export interface SegRule { field: SegField; op: SegOp; value: string | number | boolean | string[] }
export interface Segment { id: string; name: string; match: 'all' | 'any'; rules: SegRule[]; createdAt: number; by: string; updatedAt?: number; /** where it's listed: VIP levels, Lifecycle, Value… (staff-made ones have none) */ group?: string; /** what it's for, shown under the name */ note?: string }

/** every field staff can build a rule on: its label, kind (what the value is) and the ways to compare it */
/** where a player is in their life with us; the churn detector and campaigns use these */
export type Stage = 'new' | 'active' | 'atRisk' | 'lapsed' | 'dormant' | 'noDeposit';
export const STAGES: Record<Stage, { label: string; blurb: string }> = {
  new: { label: 'New', blurb: 'Signed up in the last 7 days and deposited' },
  active: { label: 'Active', blurb: 'Playing at their usual pace' },
  atRisk: { label: 'Churning', blurb: 'Quiet for much longer than usual for them, under 30 days' },
  lapsed: { label: 'Lapsed', blurb: '30 to 89 days without playing' },
  dormant: { label: 'Dormant', blurb: '90 days or more without playing' },
  noDeposit: { label: 'Never deposited', blurb: 'Signed up 3+ days ago and never deposited' },
};
const DAY = 86_400_000;
/** a player's stage, how many days they've been quiet and their usual gap between visits (days) */
export function lifecycle(p: Player, prof: PlayerProfile | undefined, now: number): { stage: Stage; quiet: number; gap: number | null } {
  const first = prof?.registeredAt ?? p.createdAt ?? now;
  const last = Math.max(prof?.lastActiveAt ?? 0, p.lastSeenAt ?? 0, prof?.play.lastAt ?? 0) || first;
  const quiet = Math.max(0, Math.floor((now - last) / DAY));
  const joined = Math.floor((now - first) / DAY);
  const visits = prof?.logins ?? 0;
  // their usual gap: the time they've been with us spread over their visits (a daily player has a gap of about 1)
  const gap = visits >= 3 ? Math.max(1, (last - first) / DAY / (visits - 1)) : null;
  const deposited = (prof?.deposits.count ?? 0) > 0;
  let stage: Stage;
  if (quiet >= 90) stage = 'dormant';
  else if (quiet >= 30) stage = 'lapsed';
  else if (!deposited && joined >= 3) stage = 'noDeposit';
  else if (quiet >= Math.max(4, gap ? gap * 2.5 : 7)) stage = 'atRisk';
  else if (joined < 7) stage = 'new';
  else stage = 'active';
  return { stage, quiet, gap: gap == null ? null : Math.round(gap * 10) / 10 };
}

export const SEG_FIELDS: Record<SegField, { label: string; kind: 'number' | 'money' | 'days' | 'countries' | 'choice' | 'bool' | 'text' | 'level'; ops: SegOp[]; choices?: string[] }> = {
  vipLevel: { label: 'VIP level', kind: 'level', ops: ['gte', 'lte', 'eq'] },
  country: { label: 'Country', kind: 'countries', ops: ['in', 'notIn'] },
  depositsUsd: { label: 'Total deposited', kind: 'money', ops: ['gte', 'lte'] },
  depositCount: { label: 'Number of deposits', kind: 'number', ops: ['gte', 'lte', 'eq'] },
  lastDepositDays: { label: 'Days since last deposit', kind: 'days', ops: ['gte', 'lte'] },
  lastActiveDays: { label: 'Days since last played or visited', kind: 'days', ops: ['gte', 'lte'] },
  joinedDays: { label: 'Days since signing up', kind: 'days', ops: ['gte', 'lte'] },
  wageredUsd: { label: 'Total wagered', kind: 'money', ops: ['gte', 'lte'] },
  ngrUsd: { label: 'Net revenue from them', kind: 'money', ops: ['gte', 'lte'] },
  source: { label: 'Came from', kind: 'choice', ops: ['is', 'isNot'], choices: ['affiliate', 'referral', 'direct'] },
  affiliate: { label: 'Affiliate ID', kind: 'text', ops: ['is', 'isNot'] },
  hasPhone: { label: 'Has a mobile number', kind: 'bool', ops: ['is'] },
  verified: { label: 'Email confirmed', kind: 'bool', ops: ['is'] },
  tag: { label: 'Has the tag', kind: 'text', ops: ['is', 'isNot'] },
  stage: { label: 'Stage', kind: 'choice', ops: ['is', 'isNot'], choices: ['new', 'active', 'atRisk', 'lapsed', 'dormant', 'noDeposit'] },
};

/** the facts a rule is checked against, for one player */
export function segFacts(p: Player, prof: PlayerProfile | undefined, now: number) {
  const days = (t?: number) => (t ? Math.floor((now - t) / 86_400_000) : Infinity);
  return {
    vipLevel: prof?.vipLevel ?? 0,
    country: (p.country ?? prof?.country ?? '').toUpperCase(),
    depositsUsd: prof?.deposits.usd ?? 0,
    depositCount: prof?.deposits.count ?? 0,
    lastDepositDays: days(prof?.deposits.lastAt),
    lastActiveDays: days(Math.max(prof?.lastActiveAt ?? 0, p.lastSeenAt ?? 0) || undefined),
    joinedDays: days(prof?.registeredAt ?? p.createdAt),
    wageredUsd: prof?.play.stakeUsd ?? 0,
    ngrUsd: prof ? prof.play.stakeUsd - prof.play.wonUsd - prof.bonusUsd : 0,
    source: p.affiliate ? 'affiliate' : p.referredBy ? 'referral' : 'direct',
    affiliate: p.affiliate ?? '',
    hasPhone: !!p.phone,
    verified: !!p.verified,
    tag: (p.tags ?? []).map((t) => t.toLowerCase()),
    stage: lifecycle(p, prof, now).stage,
  } as Record<SegField, number | string | boolean | string[]>;
}

/** does this player match the segment */
export function segMatch(seg: Pick<Segment, 'match' | 'rules'>, facts: ReturnType<typeof segFacts>) {
  if (!seg.rules.length) return true;
  const test = (r: SegRule) => {
    const v = facts[r.field];
    switch (r.op) {
      case 'gte': return Number(v) >= Number(r.value);
      case 'lte': return Number(v) <= Number(r.value);
      case 'eq': return Number(v) === Number(r.value);
      case 'in': return (r.value as string[]).includes(String(v));
      case 'notIn': return !(r.value as string[]).includes(String(v));
      case 'is': return Array.isArray(v) ? v.includes(String(r.value).toLowerCase()) : typeof v === 'boolean' ? v === (r.value === true || r.value === 'true') : String(v).toLowerCase() === String(r.value).toLowerCase();
      case 'isNot': return Array.isArray(v) ? !v.includes(String(r.value).toLowerCase()) : String(v).toLowerCase() !== String(r.value).toLowerCase();
    }
  };
  return seg.match === 'any' ? seg.rules.some(test) : seg.rules.every(test);
}

/** rules as typed in the back office, checked; anything unknown is refused with a plain reason */
export function cleanRules(input: unknown): SegRule[] {
  const list = Array.isArray(input) ? input.slice(0, 20) : [];
  return list.map((r, i) => {
    const x = (r ?? {}) as Record<string, unknown>;
    const f = SEG_FIELDS[x.field as SegField];
    if (!f) throw new Error(`Rule ${i + 1}: pick what to check`);
    const op = x.op as SegOp;
    if (!f.ops.includes(op)) throw new Error(`Rule ${i + 1}: that comparison doesn’t fit ${f.label.toLowerCase()}`);
    let value: SegRule['value'];
    if (f.kind === 'countries') value = (Array.isArray(x.value) ? x.value : String(x.value ?? '').split(/[\s,]+/)).map((c) => String(c).trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 250);
    else if (f.kind === 'bool') value = x.value === true || x.value === 'true';
    else if (f.kind === 'text' || f.kind === 'choice') {
      value = String(x.value ?? '').trim().slice(0, 60);
      if (!value) throw new Error(`Rule ${i + 1}: fill in ${f.label.toLowerCase()}`);
      if (f.choices && !f.choices.includes(value)) throw new Error(`Rule ${i + 1}: pick one of the options`);
    } else {
      value = Number(x.value);
      if (!Number.isFinite(value) || value < 0) throw new Error(`Rule ${i + 1}: ${f.label.toLowerCase()} needs a number of 0 or more`);
    }
    if (Array.isArray(value) && !value.length) throw new Error(`Rule ${i + 1}: choose at least one country`);
    return { field: x.field as SegField, op, value };
  });
}

/** a rule in words, for lists: "VIP level at least Gold", "Country in GB, IE" */
export function ruleText(r: SegRule, levelName: (i: number) => string) {
  const f = SEG_FIELDS[r.field];
  const opWord: Record<SegOp, string> = { gte: 'at least', lte: 'at most', eq: 'exactly', in: 'is', notIn: 'is not', is: 'is', isNot: 'is not' };
  const v = f.kind === 'level' ? levelName(Number(r.value)) : f.kind === 'money' ? `$${Number(r.value).toLocaleString('en-US')}` : Array.isArray(r.value) ? r.value.join(', ') : f.kind === 'bool' ? (r.value ? 'yes' : 'no') : r.field === 'stage' ? STAGES[r.value as Stage]?.label ?? String(r.value) : String(r.value);
  return `${f.label} ${opWord[r.op]} ${v}`;
}

/** the VIP tiers, lowest first (level 0 is Bronze, where every player starts) */
export const VIP_NAMES = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Black', 'Obsidian'];

type Starter = { group: string; name: string; note: string; match?: 'all' | 'any'; rules: SegRule[] };
const r = (field: SegField, op: SegOp, value: SegRule['value']): SegRule => ({ field, op, value });
/**
 * The segments a casino needs from day one, so staff don't have to build them: one per VIP level, each lifecycle
 * stage, value bands, deposit habits, where players came from and missing contact details. Added once (and any
 * that were deleted can be added back from the Segments page).
 */
export const STARTER_SEGMENTS: Starter[] = [
  ...VIP_NAMES.map((n, i) => ({ group: 'VIP levels', name: `VIP ${n}`, note: `Players at ${n} right now`, rules: [r('vipLevel', 'eq', i)] })),
  { group: 'VIP levels', name: 'VIP Gold and up', note: 'Gold and every level above it', rules: [r('vipLevel', 'gte', 2)] },
  { group: 'VIP levels', name: 'VIP Diamond and up', note: 'Your top tiers: give them bigger rewards', rules: [r('vipLevel', 'gte', 4)] },
  { group: 'VIP levels', name: 'Below Gold', note: 'Bronze and Silver: keep their rewards small', rules: [r('vipLevel', 'lte', 1)] },

  { group: 'Lifecycle', name: 'New players', note: STAGES.new.blurb, rules: [r('stage', 'is', 'new')] },
  { group: 'Lifecycle', name: 'Active players', note: STAGES.active.blurb, rules: [r('stage', 'is', 'active')] },
  { group: 'Lifecycle', name: 'Churning players', note: STAGES.atRisk.blurb, rules: [r('stage', 'is', 'atRisk')] },
  { group: 'Lifecycle', name: 'Lapsed players', note: STAGES.lapsed.blurb, rules: [r('stage', 'is', 'lapsed')] },
  { group: 'Lifecycle', name: 'Dormant players', note: STAGES.dormant.blurb, rules: [r('stage', 'is', 'dormant')] },
  { group: 'Lifecycle', name: 'Never deposited players', note: STAGES.noDeposit.blurb, rules: [r('stage', 'is', 'noDeposit')] },
  { group: 'Lifecycle', name: 'Lapsed VIPs', note: 'Gold and up, 30 to 89 days without playing', rules: [r('stage', 'is', 'lapsed'), r('vipLevel', 'gte', 2)] },
  { group: 'Lifecycle', name: 'Churning high value', note: 'Deposited $1,000+ and quiet for longer than usual', rules: [r('stage', 'is', 'atRisk'), r('depositsUsd', 'gte', 1000)] },

  { group: 'Activity', name: 'Played today', note: 'Played or visited today', rules: [r('lastActiveDays', 'lte', 0)] },
  { group: 'Activity', name: 'Active this week', note: 'Played or visited in the last 7 days', rules: [r('lastActiveDays', 'lte', 7)] },
  { group: 'Activity', name: 'Signed up this week', note: 'Joined in the last 7 days', rules: [r('joinedDays', 'lte', 7)] },
  { group: 'Activity', name: 'Signed up this month', note: 'Joined in the last 30 days', rules: [r('joinedDays', 'lte', 30)] },

  { group: 'Deposits', name: 'Signed up, no deposit yet', note: 'Every account that has never deposited', rules: [r('depositCount', 'eq', 0)] },
  { group: 'Deposits', name: 'One deposit only', note: 'Made a first deposit but never a second', rules: [r('depositCount', 'eq', 1)] },
  { group: 'Deposits', name: 'New depositors, no second deposit', note: 'One deposit, joined in the last 14 days: the second-deposit push', rules: [r('depositCount', 'eq', 1), r('joinedDays', 'lte', 14)] },
  { group: 'Deposits', name: 'Repeat depositors', note: 'Three deposits or more', rules: [r('depositCount', 'gte', 3)] },
  { group: 'Deposits', name: 'Deposited this week', note: 'A deposit in the last 7 days', rules: [r('lastDepositDays', 'lte', 7)] },
  { group: 'Deposits', name: 'No deposit in 30 days', note: 'Depositors whose last deposit was 30+ days ago', rules: [r('depositCount', 'gte', 1), r('lastDepositDays', 'gte', 30)] },

  { group: 'Value', name: 'Whales', note: 'Deposited $10,000 or more in total', rules: [r('depositsUsd', 'gte', 10000)] },
  { group: 'Value', name: 'High value', note: 'Deposited $1,000 or more in total', rules: [r('depositsUsd', 'gte', 1000)] },
  { group: 'Value', name: 'Mid value', note: 'Deposited $100 to $999 in total', rules: [r('depositsUsd', 'gte', 100), r('depositsUsd', 'lte', 999)] },
  { group: 'Value', name: 'Low value', note: 'Deposited, but under $100 in total', rules: [r('depositCount', 'gte', 1), r('depositsUsd', 'lte', 99)] },
  { group: 'Value', name: 'Top revenue', note: 'Brought in $1,000+ net revenue', rules: [r('ngrUsd', 'gte', 1000)] },
  { group: 'Value', name: 'Big wagerers', note: 'Wagered $50,000 or more in total', rules: [r('wageredUsd', 'gte', 50000)] },

  { group: 'Acquisition', name: 'From affiliates', note: 'Signed up through an affiliate link', rules: [r('source', 'is', 'affiliate')] },
  { group: 'Acquisition', name: 'Referred by a friend', note: 'Signed up through Refer-a-Friend', rules: [r('source', 'is', 'referral')] },
  { group: 'Acquisition', name: 'Direct sign-ups', note: 'Came straight to the site', rules: [r('source', 'is', 'direct')] },

  { group: 'Contact', name: 'No mobile number', note: 'Who to ask for a mobile (and the mobile gift)', rules: [r('hasPhone', 'is', false)] },
  { group: 'Contact', name: 'Depositors without a mobile', note: 'Paying players we can’t text yet', rules: [r('depositCount', 'gte', 1), r('hasPhone', 'is', false)] },
  { group: 'Contact', name: 'Email not confirmed', note: 'Haven’t confirmed their email address', rules: [r('verified', 'is', false)] },
];
