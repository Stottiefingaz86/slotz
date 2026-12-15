/**
 * Demo data for the browser platform (apps/web/public/seed.json):
 * operators, players, admin accounts and 30 days of activity sampled from the
 * games' real lookup tables. The latest rounds are genuine provably fair picks
 * (verifiable, replayable). Everything is marked as demo data in the back office.
 *   npx tsx tools/platform/seed.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeTable, rowAt, type ModeTable } from '../../packages/platform/src/books.js';
import { fairInt, hashPassword, randomHex, sha256Hex } from '../../packages/platform/src/crypto.js';
import { dayOf } from '../../packages/platform/src/platform.js';
import { BOOKLESS_MECHANICS, MICRO, type AdminUser, type AuditEntry, type DailyStat, type GameEntry, type Operator, type Player, type Round, type SeedPair, type Settings, type Tx, type Account } from '../../packages/platform/src/types.js';

const root = join(import.meta.dirname, '../..');
const catalogue = JSON.parse(readFileSync(join(root, 'apps/web/public/catalogue.json'), 'utf8')) as GameEntry[];
const NOW = Date.now();
const DAY = 86_400_000;

// deterministic randomness so rebuilds don't churn the file
// mulberry32: a proper 32-bit PRNG (Math.imul keeps it exact)
let s = Number(process.env.SEED ?? 0x2f6b1a3) >>> 0;
const rnd = () => {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]!;
const logn = (median: number, spread: number) => median * Math.exp((rnd() + rnd() + rnd() - 1.5) * spread);

const tables = new Map<string, { base: ModeTable; bonusBuy?: ModeTable }>();
for (const g of catalogue) {
  if (BOOKLESS_MECHANICS.includes(g.mechanic)) continue; // originals and scratch cards have no books (demo history below covers slots only)
  const d = JSON.parse(readFileSync(join(root, 'games', g.id, 'client/public/demo.json'), 'utf8'));
  const t = (m: { cost: number; rtp: number; books: { id: number; payout: number; tags: string[] }[]; weights: number[] }) =>
    makeTable(m.cost, m.rtp, m.books.map((b, i) => ({ id: b.id, weight: m.weights[i]!, payout: b.payout, tags: b.tags })));
  tables.set(g.id, { base: t(d.modes.base), bonusBuy: d.modes.bonusBuy ? t(d.modes.bonusBuy) : undefined });
}
// 62 bits of randomness: a single 31-bit draw can't reach the rare (big-win) rows of a 2^48 table
const sample = (t: ModeTable) => rowAt(t, Math.min(t.total - 1, Math.floor((rnd() + rnd() / 2 ** 32) * t.total)));

const ops: Operator[] = [
  { id: 'house', name: 'Slotzi Lobby', status: 'active', walletMode: 'internal', apiKey: 'pk_' + randomHex(12), secret: 'sk_' + randomHex(24), ipAllow: [], currencies: ['USDT', 'BTC', 'ETH', 'LTC', 'SOL', 'DOGE', 'BCH', 'XRP', 'TRX', 'USDC'], limits: { minBet: 0.1 * MICRO, maxBet: 100 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO }, games: {}, funBalance: 5000 * MICRO, createdAt: NOW - 40 * DAY },
  { id: 'northstar', name: 'Northstar Casino', status: 'active', walletMode: 'seamless', walletUrl: 'https://wallet.northstar.example/slotzi', apiKey: 'pk_' + randomHex(12), secret: 'sk_' + randomHex(24), ipAllow: ['203.0.113.10', '203.0.113.11'], currencies: ['USDT', 'BTC'], limits: { minBet: 0.1 * MICRO, maxBet: 200 * MICRO, maxWinX: 0, maxWin: 500_000 * MICRO }, games: { proto: { enabled: false, rtpVariant: '96', bonusBuy: true } }, funBalance: 1000 * MICRO, createdAt: NOW - 34 * DAY },
  { id: 'lunar', name: 'Lunar Bets', status: 'active', walletMode: 'seamless', walletUrl: 'https://api.lunarbets.example/rgs/wallet', apiKey: 'pk_' + randomHex(12), secret: 'sk_' + randomHex(24), ipAllow: ['198.51.100.24'], currencies: ['USDT', 'ETH', 'SOL'], limits: { minBet: 0.2 * MICRO, maxBet: 100 * MICRO, maxWinX: 5000, maxWin: 100_000 * MICRO }, games: { proto: { enabled: false, rtpVariant: '96', bonusBuy: true }, 'thunder-herd': { enabled: true, rtpVariant: '96', bonusBuy: false } }, funBalance: 1000 * MICRO, createdAt: NOW - 21 * DAY },
];
const opVolume: Record<string, number> = { house: 900, northstar: 5200, lunar: 2600 };
const countries = ['BR', 'CA', 'DE', 'JP', 'TR', 'AR', 'MX', 'NZ', 'FI', 'IN', 'PH', 'CL'];

// fixed USD rates for demo reporting
const settings: Settings & { seedVersion: number; seededAt: number } = {
  id: 'global',
  fxToUsd: { USD: 1, USDT: 1, USDC: 1, EUR: 1.08, BTC: 95000, ETH: 3400, SOL: 180, LTC: 90 },
  bigWinX: 50,
  studioName: 'Slotzi',
  // bump whenever seeded accounts, operators or games change: browsers keep their demo data until this changes
  seedVersion: 8,
  seededAt: NOW,
};
// typical stakes per currency, in that currency
const betMedian: Record<string, number> = { USDT: 1, USDC: 1, BTC: 0.00001, ETH: 0.0003, SOL: 0.006 };

const players: Player[] = [];
for (const op of ops) {
  const n = Math.round(opVolume[op.id]! / 9);
  for (let i = 0; i < n; i++) {
    const ext = op.id === 'house' ? `guest-${randomHex(3)}` : `${op.id.slice(0, 2)}${100000 + Math.floor(rnd() * 899999)}`;
    const created = NOW - Math.floor(rnd() * 30 * DAY);
    players.push({ id: `${op.id}:${ext}`, operatorId: op.id, externalId: ext, currency: pick(op.currencies.slice(0, 2)), country: pick(countries), createdAt: created, lastSeenAt: created + Math.floor(rnd() * (NOW - created)) });
  }
}
const byOp = new Map(ops.map((o) => [o.id, players.filter((p) => p.operatorId === o.id)]));

const stats = new Map<string, DailyStat>();
const set = settings;
function addStat(r: Pick<Round, 'operatorId' | 'gameId' | 'currency' | 'stake' | 'win' | 'payoutX' | 'mode' | 'tags' | 'playerId' | 'createdAt'>, rtp: number) {
  const day = dayOf(r.createdAt);
  const id = `${day}|${r.operatorId}|${r.gameId}|${r.currency}`;
  const st = stats.get(id) ?? { id, day, operatorId: r.operatorId, gameId: r.gameId, currency: r.currency, rounds: 0, stake: 0, win: 0, expected: 0, features: 0, bonusBuys: 0, players: [], bigWins: 0 };
  st.rounds++;
  st.stake += r.stake;
  st.win += r.win;
  st.expected += Math.round(r.stake * rtp);
  if (r.tags.some((t) => t !== 'win' && t !== 'base')) st.features++;
  if (r.mode !== 'base') st.bonusBuys++;
  if (r.payoutX >= set.bigWinX) st.bigWins++;
  if (!st.players.includes(r.playerId) && st.players.length < 5000) st.players.push(r.playerId);
  stats.set(id, st);
}

const gamesFor = (op: Operator) => catalogue.filter((g) => tables.has(g.id) && (op.games[g.id]?.enabled ?? true) && (g.status === 'live' || op.id === 'house'));

// ------------------------------------------------------------------ 30 days of aggregate activity
for (let d = 29; d >= 2; d--) {
  const dayStart = Date.parse(dayOf(NOW - d * DAY) + 'T00:00:00Z');
  const ramp = 0.55 + 0.45 * ((29 - d) / 27); // growth over the month
  const weekend = [0, 6].includes(new Date(dayStart).getUTCDay()) ? 1.25 : 1;
  for (const op of ops) {
    if (op.createdAt > dayStart + DAY) continue;
    const pool = byOp.get(op.id)!;
    const n = Math.round(opVolume[op.id]! * ramp * weekend * (0.85 + rnd() * 0.3));
    for (let i = 0; i < n; i++) {
      const g = pick(gamesFor(op));
      const t = tables.get(g.id)!;
      const p = pick(pool);
      const buy = !!t.bonusBuy && (op.games[g.id]?.bonusBuy ?? true) && rnd() < 0.012;
      const table = buy ? t.bonusBuy! : t.base;
      const row = sample(table);
      const bet = Math.max(op.limits.minBet / MICRO / set.fxToUsd[p.currency]!, logn(betMedian[p.currency]!, 0.7));
      const stake = Math.round(bet * MICRO * table.cost);
      const cap = op.limits.maxWinX || g.maxWinX;
      const payoutX = Math.min(row.payout, cap);
      addStat({ operatorId: op.id, gameId: g.id, currency: p.currency, stake, win: Math.round(bet * MICRO * payoutX), payoutX, mode: buy ? 'bonusBuy' : 'base', tags: row.tags, playerId: p.id, createdAt: dayStart + Math.floor(rnd() * DAY) }, table.rtp);
    }
  }
}

// ------------------------------------------------------------------ last 2 days: real, verifiable rounds
const rounds: Round[] = [];
const txs: Tx[] = [];
const seeds = new Map<string, SeedPair>();
const recentStart = NOW - 2 * DAY;
for (const op of ops) {
  const pool = byOp.get(op.id)!.slice(0, op.id === 'house' ? 40 : 80);
  const n = Math.round(opVolume[op.id]! * 0.22);
  for (let i = 0; i < n; i++) {
    const g = pick(gamesFor(op));
    const t = tables.get(g.id)!;
    const p = pick(pool);
    const buy = !!t.bonusBuy && (op.games[g.id]?.bonusBuy ?? true) && rnd() < 0.02;
    const table = buy ? t.bonusBuy! : t.base;
    const sid = `${p.id}|${g.id}`;
    let seed = seeds.get(sid);
    if (!seed) {
      const ss = randomHex(32);
      seed = { id: sid, serverSeed: ss, serverSeedHash: await sha256Hex(ss), clientSeed: randomHex(8), nonce: 0, revealed: [] };
      seeds.set(sid, seed);
    }
    seed.nonce++;
    const ticket = await fairInt(table.total, seed.serverSeed, seed.clientSeed, seed.nonce);
    const row = rowAt(table, ticket);
    const bet = Math.round(Math.max(op.limits.minBet / MICRO / settings.fxToUsd[p.currency]!, logn(betMedian[p.currency]!, 1.0)) * MICRO);
    const cap = op.limits.maxWinX || g.maxWinX;
    const payoutX = Math.min(row.payout, cap);
    const createdAt = recentStart + Math.floor((i / n) * 2 * DAY);
    const r: Round = {
      id: 'rnd_' + randomHex(12),
      operatorId: op.id,
      playerId: p.id,
      sessionId: 'ses_' + randomHex(8),
      gameId: g.id,
      mode: buy ? 'bonusBuy' : 'base',
      playMode: 'real',
      currency: p.currency,
      bet,
      stake: Math.round(bet * table.cost),
      win: Math.round(bet * payoutX),
      payoutX,
      bookId: row.id,
      rtpVariant: '96',
      serverSeedHash: seed.serverSeedHash,
      clientSeed: seed.clientSeed,
      nonce: seed.nonce,
      ticket,
      status: 'closed',
      tags: row.tags,
      createdAt,
      closedAt: createdAt + 4000,
    };
    rounds.push(r);
    addStat(r, table.rtp);
    txs.push({ id: `${r.id}:bet`, roundId: r.id, operatorId: op.id, playerId: p.id, type: 'bet', amount: r.stake, currency: r.currency, status: 'ok', createdAt });
    if (r.win > 0) txs.push({ id: `${r.id}:win`, roundId: r.id, operatorId: op.id, playerId: p.id, type: 'win', amount: r.win, currency: r.currency, status: 'ok', createdAt: createdAt + 3900 });
  }
}
// two wallet incidents to show how they surface
for (const r of rounds.filter((x) => x.operatorId === 'lunar' && x.win > 0).slice(-2)) {
  r.status = 'debited';
  r.error = 'WIN_PENDING';
  const t = txs.find((x) => x.id === `${r.id}:win`)!;
  t.status = 'pending';
  t.error = 'WALLET_ERROR: HTTP 503';
}

// house players have internal balances
const accounts: Account[] = byOp.get('house')!.map((p) => ({ id: `${p.id}|${p.currency}`, playerId: p.id, operatorId: 'house', currency: p.currency, balance: Math.round(logn(250, 1) * MICRO) }));

async function admin(email: string, name: string, role: AdminUser['role'], password: string, ago: number): Promise<AdminUser> {
  const { hash, salt } = await hashPassword(password);
  return { id: 'adm_' + randomHex(6), email, name, role, passwordHash: hash, salt, createdAt: NOW - ago * DAY, lastLoginAt: NOW - Math.floor(rnd() * 3 * DAY) };
}
const admins = [
  await admin('owner@slotzi.dev', 'Chris', 'owner', 'demo', 40),
  await admin('finance@slotzi.dev', 'Finance', 'finance', 'demo', 30),
  await admin('support@slotzi.dev', 'Support', 'support', 'demo', 25),
  await admin('viewer@slotzi.dev', 'Viewer', 'viewer', 'demo', 10),
];

const audit: AuditEntry[] = [
  { id: 'au_1', at: NOW - 34 * DAY, actor: 'owner@slotzi.dev', action: 'operator.create', target: 'northstar', detail: { name: 'Northstar Casino', walletMode: 'seamless' } },
  { id: 'au_2', at: NOW - 21 * DAY, actor: 'owner@slotzi.dev', action: 'operator.create', target: 'lunar', detail: { name: 'Lunar Bets', walletMode: 'seamless' } },
  { id: 'au_3', at: NOW - 21 * DAY + 3600_000, actor: 'owner@slotzi.dev', action: 'operator.game', target: 'lunar/thunder-herd', detail: { bonusBuy: false } },
  { id: 'au_4', at: NOW - 12 * DAY, actor: 'owner@slotzi.dev', action: 'operator.update', target: 'lunar', detail: { limits: { minBet: 200000, maxBet: 100000000, maxWinX: 5000 } } },
  { id: 'au_5', at: NOW - 3 * DAY, actor: 'support@slotzi.dev', action: 'player.block', target: byOp.get('northstar')![3]!.id },
  { id: 'au_6', at: NOW - 1 * DAY, actor: 'owner@slotzi.dev', action: 'game.update', target: 'thunder-herd', detail: { status: 'live' } },
];
byOp.get('northstar')![3]!.blocked = true;

const out = {
  version: settings.seedVersion,
  settings: [settings],
  games: catalogue,
  operators: ops,
  players,
  accounts,
  stats: [...stats.values()],
  rounds,
  txs,
  seeds: [...seeds.values()],
  admins,
  audit,
};
writeFileSync(join(root, 'apps/web/public/seed.json'), JSON.stringify(out));
console.log(`seed: ${players.length} players, ${stats.size} daily rows, ${rounds.length} rounds, ${(JSON.stringify(out).length / 1e6).toFixed(1)} MB`);
