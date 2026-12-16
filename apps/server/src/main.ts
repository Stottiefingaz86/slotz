/**
 * Slotzi RGS server.
 *
 *   Operator API (signed):   /v1/*            HMAC-SHA256, see docs/operator-api.md
 *   Our web apps (RPC):      /api/{game|lobby|admin}/{method}
 *   Mock operator wallet:    /mock-operator/wallet/*   (integration testing)
 *   Static:                  lobby, back office, games (the web build)
 *
 * Env: PORT (8080), DATA_DIR (./data), WEB_DIR (../web/dist), GAMES_DIR (../../games),
 *      ADMIN_EMAIL / ADMIN_PASSWORD (first owner account), PUBLIC_URL (launch URLs),
 *      DATABASE_URL (Postgres; SQLite in DATA_DIR when unset),
 *      JOBS=off (run background jobs on another instance), MOCK_OPERATOR=off (production)
 *
 * Background jobs: payment retry (15 s), interrupted-round recovery (30 s),
 * reconciliation (hourly), audit/ledger chain verification (every 6 h).
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch, HOUSE, type Scope } from '../../../packages/platform/src/dispatch.js';
import { hmacHex, safeEqual } from '../../../packages/platform/src/crypto.js';
import { Platform, publicRound, type JobName } from '../../../packages/platform/src/platform.js';
import { MICRO, PlatformError, type GameEntry, type Round } from '../../../packages/platform/src/types.js';
import { SeamlessWallet } from '../../../packages/platform/src/wallet.js';
import { BuildBookSource } from './books.js';
import { SqliteStore } from './sqlite.js';
import { PgStore } from './postgres.js';
import type { Store } from '../../../packages/platform/src/store.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT ?? 8080);
const DATA_DIR = resolve(process.env.DATA_DIR ?? join(here, '../data'));
const WEB_DIR = resolve(process.env.WEB_DIR ?? join(here, '../../web/dist'));
const GAMES_DIR = resolve(process.env.GAMES_DIR ?? join(here, '../../../games'));
const PUBLIC_URL = (process.env.PUBLIC_URL ?? `http://localhost:${PORT}/`).replace(/\/?$/, '/');

mkdirSync(DATA_DIR, { recursive: true });
const DATABASE_URL = process.env.DATABASE_URL;
const MOCK = process.env.MOCK_OPERATOR !== 'off';
const STARTED = Date.now();
let store: Store;
if (DATABASE_URL) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: Number(process.env.PG_POOL ?? 20), ssl: /sslmode=require/.test(DATABASE_URL) ? { rejectUnauthorized: false } : undefined });
  store = await new PgStore(pool).init();
} else store = new SqliteStore(join(DATA_DIR, 'rgs.sqlite'));
const books = new BuildBookSource(GAMES_DIR, join(DATA_DIR, 'books-cache'));
const platform = new Platform({ store, books, seamless: new SeamlessWallet(), launchBase: PUBLIC_URL });

// ------------------------------------------------------------------ bootstrap

async function bootstrap() {
  // catalogue: shipped with the web build
  const catPath = [join(WEB_DIR, 'catalogue.json'), join(here, '../../web/public/catalogue.json')].find(existsSync);
  if (catPath) for (const g of JSON.parse(readFileSync(catPath, 'utf8')) as GameEntry[]) {
    const prev = await store.get('games', g.id);
    // keep back-office edits (status, tags) over the shipped defaults
    await platform.upsertGame(prev ? { ...g, status: prev.status, tags: prev.tags, description: prev.description } : g);
  }
  if (!(await store.get('operators', HOUSE)))
    await platform.createOperator({ id: HOUSE, name: 'Slotzi Lobby', currencies: ['USDT'], funBalance: 5000 * MICRO, limits: { minBet: 0.1 * MICRO, maxBet: 1000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'system');
  if (MOCK && !(await store.get('operators', 'mock')))
    await platform.createOperator({ id: 'mock', name: 'Mock Operator (wallet test)', walletMode: 'seamless', walletUrl: `${PUBLIC_URL}mock-operator/wallet`, currencies: ['USDT'] }, 'system');
  if ((await store.count('admins')) === 0) {
    const email = process.env.ADMIN_EMAIL ?? 'admin@slotmaker.dev';
    const password = process.env.ADMIN_PASSWORD ?? 'change-me-now';
    await platform.createAdmin({ email, name: 'Owner', role: 'owner', password }, 'system');
    console.log(`created owner account ${email}${process.env.ADMIN_PASSWORD ? '' : ' (password: change-me-now; set ADMIN_PASSWORD)'}`);
  }
  if (process.env.JOBS !== 'off') startJobs();
  void books.warm((await platform.games()).map((g) => g.id));
}

/** One runner per job: a slow run is never overlapped by the next tick. */
function startJobs() {
  const every = (name: JobName, ms: number, firstIn = ms) => {
    let busy = false;
    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await platform.runJob(name);
        if (!r.ok) console.error(`[job ${name}] failed`, JSON.stringify(r.result).slice(0, 400));
      } finally {
        busy = false;
      }
    };
    setTimeout(() => {
      void tick();
      setInterval(() => void tick(), ms);
    }, firstIn);
  };
  every('retry', 15_000);
  every('recovery', 30_000, 5_000);
  every('reconcile', 3600_000, 60_000);
  every('verify', 6 * 3600_000, 120_000);
}

// ------------------------------------------------------------------ http helpers

const json = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

const STATUS: Record<string, number> = {
  INVALID_SESSION: 401,
  UNAUTHORIZED: 401,
  BAD_SIGNATURE: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INSUFFICIENT_FUNDS: 402,
  LIMIT_EXCEEDED: 422,
  GAME_DISABLED: 423,
  PLAYER_BLOCKED: 423,
  OPERATOR_SUSPENDED: 423,
  BAD_REQUEST: 400,
  WALLET_ERROR: 502,
  RATE_LIMITED: 429,
};

// ------------------------------------------------------------------ rate limits (per IP, token bucket)

const buckets = new Map<string, { tokens: number; at: number }>();
function allow(key: string, perSec: number, burst: number) {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: burst, at: now };
  b.tokens = Math.min(burst, b.tokens + ((now - b.at) / 1000) * perSec);
  b.at = now;
  buckets.set(key, b);
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}
setInterval(() => {
  const old = Date.now() - 600_000;
  for (const [k, b] of buckets) if (b.at < old) buckets.delete(k);
}, 600_000).unref();

const LIMITS: [RegExp, number, number][] = [
  [/^\/api\/admin\/login$/, 0.2, 8], // 8 tries, then one every 5 s
  [/^\/api\/game\//, 20, 60],
  [/^\/api\//, 10, 40],
  [/^\/v1\//, 50, 200],
];

const fail = (res: ServerResponse, e: unknown) => {
  if (e instanceof PlatformError && (e.code as string) === 'RATE_LIMITED') return json(res, 429, { error: 'RATE_LIMITED', message: 'too many requests' });
  if (e instanceof PlatformError) return json(res, STATUS[e.code] ?? 400, { error: e.code, message: e.message });
  console.error(e);
  return json(res, 500, { error: 'INTERNAL', message: 'internal error' });
};

async function body(req: IncomingMessage, max = 1 << 20): Promise<string> {
  const chunks: Buffer[] = [];
  let n = 0;
  for await (const c of req) {
    n += (c as Buffer).length;
    if (n > max) throw new PlatformError('BAD_REQUEST', 'body too large');
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const ip = (req: IncomingMessage) => (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ?? req.socket.remoteAddress ?? '';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webp': 'image/webp',
};

function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
  let p = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '');
  let file = join(WEB_DIR, p);
  if (!file.startsWith(WEB_DIR)) return json(res, 403, { error: 'FORBIDDEN' });
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return json(res, 404, { error: 'NOT_FOUND' });
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': /\/assets\//.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache' });
  createReadStream(file).pipe(res);
}

// ------------------------------------------------------------------ operator API (signed)

async function operatorApi(req: IncomingMessage, res: ServerResponse, url: URL) {
  const raw = req.method === 'GET' || req.method === 'DELETE' ? url.pathname + url.search : await body(req);
  const op = await platform.verifyOperator(String(req.headers['x-operator-id'] ?? ''), String(req.headers['x-timestamp'] ?? ''), String(req.headers['x-signature'] ?? ''), raw, ip(req));
  const p = url.pathname;
  if (req.method === 'POST' && p === '/v1/sessions') {
    const b = JSON.parse(raw || '{}');
    return json(res, 200, await platform.createSession({ operatorId: op.id, playerId: String(b.playerId), gameId: b.gameId, currency: b.currency, mode: b.mode, country: b.country, lobbyUrl: b.lobbyUrl }));
  }
  if (req.method === 'GET' && p === '/v1/games') return json(res, 200, { games: await platform.catalogue(op.id) });
  let m = /^\/v1\/rounds\/([\w-]+)$/.exec(p);
  if (req.method === 'GET' && m) {
    const r = await platform.round(m[1]!);
    if (r.operatorId !== op.id) throw new PlatformError('NOT_FOUND', 'round');
    return json(res, 200, { round: publicRound(r), replayUrl: (await platform.replaySession(r.id)).launchUrl, verify: await platform.verify(r.id) });
  }
  m = /^\/v1\/players\/([^/]+)\/rounds$/.exec(p);
  if (req.method === 'GET' && m) {
    const rows = await platform.rounds({ where: { playerId: `${op.id}:${decodeURIComponent(m[1]!)}` } as Partial<Round>, limit: Math.min(200, Number(url.searchParams.get('limit') ?? 50)) });
    return json(res, 200, { rounds: rows.map(publicRound) });
  }
  if (req.method === 'GET' && p === '/v1/reports/daily') {
    const from = url.searchParams.get('from') ?? '';
    const to = url.searchParams.get('to') ?? '';
    return json(res, 200, { rows: (await platform.dailyRows({ from, to, operatorId: op.id })).map(({ players, ...r }) => ({ ...r, players: players.length })) });
  }
  // free spins: grant, list, cancel
  if (req.method === 'POST' && p === '/v1/freerounds') {
    const b = JSON.parse(raw || '{}');
    return json(res, 200, { grant: await platform.grantFreeRounds(op.id, b, `operator:${op.id}`) });
  }
  if (req.method === 'GET' && p === '/v1/freerounds') {
    const pid = url.searchParams.get('playerId');
    const rows = await platform.freeRoundGrants({ operatorId: op.id, playerId: pid ? `${op.id}:${pid}` : undefined, campaignId: url.searchParams.get('campaignId') ?? undefined, limit: 500 });
    return json(res, 200, { grants: rows });
  }
  m = /^\/v1\/freerounds\/([\w-]+)$/.exec(p);
  if (req.method === 'DELETE' && m) return json(res, 200, { grant: await platform.cancelFreeRounds(m[1]!, `operator:${op.id}`, op.id) });
  // reconciliation: pull our ledger, push theirs, read the result
  if (req.method === 'GET' && p === '/v1/transactions') {
    return json(res, 200, await platform.operatorTxs(op.id, url.searchParams.get('day') ?? '', Number(url.searchParams.get('offset') ?? 0), Number(url.searchParams.get('limit') ?? 1000)));
  }
  if (req.method === 'POST' && p === '/v1/reconciliation') {
    const b = JSON.parse(raw || '{}');
    const r = await platform.reconcileImport(op.id, String(b.day ?? ''), b.transactions ?? [], `operator:${op.id}`);
    return json(res, 200, { status: r.status, diffs: r.diffs, totals: r.totals, theirTotals: r.operatorReport?.totals });
  }
  if (req.method === 'GET' && p === '/v1/reconciliation') {
    const r = await platform.recon(`${op.id}|${url.searchParams.get('day') ?? ''}`);
    return json(res, 200, { status: r.status, totals: r.totals, pending: r.pending, unfinished: r.unfinished, diffs: r.diffs ?? [], runAt: r.runAt });
  }
  throw new PlatformError('NOT_FOUND', p);
}

// ------------------------------------------------------------------ mock operator wallet

const mockBalances = new Map<string, number>();
const mockTx = new Map<string, number>();
async function mockWallet(req: IncomingMessage, res: ServerResponse, action: string) {
  const raw = await body(req);
  const op = await platform.operator('mock');
  const ts = String(req.headers['x-timestamp'] ?? '');
  if (!safeEqual(await hmacHex(op.secret, `${ts}.${raw}`), String(req.headers['x-signature'] ?? ''))) return json(res, 401, { error: 'BAD_SIGNATURE' });
  const b = JSON.parse(raw) as { playerId: string; amount?: number; txId?: string };
  const bal = mockBalances.get(b.playerId) ?? 500 * MICRO;
  if (action === 'balance') return json(res, 200, { balance: bal });
  if (b.txId && mockTx.has(b.txId)) return json(res, 200, { balance: mockTx.get(b.txId) });
  const next = action === 'debit' ? bal - b.amount! : bal + b.amount!;
  if (next < 0) return json(res, 200, { error: 'INSUFFICIENT_FUNDS' });
  mockBalances.set(b.playerId, next);
  if (b.txId) mockTx.set(b.txId, next);
  return json(res, 200, { balance: next });
}

// ------------------------------------------------------------------ router

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  try {
    if (url.pathname === '/api/health' || url.pathname === '/v1/health') return json(res, 200, { ok: true, service: 'slotzi-rgs', store: store.kind, uptimeSec: Math.round((Date.now() - STARTED) / 1000), time: Date.now() });
    // readiness for the load balancer: the database answers
    if (url.pathname === '/api/ready') {
      await store.count('settings');
      return json(res, 200, { ok: true });
    }
    for (const [re, perSec, burst] of LIMITS)
      if (re.test(url.pathname)) {
        if (!allow(`${ip(req)}|${re.source}`, perSec, burst)) throw new PlatformError('RATE_LIMITED' as never);
        break;
      }
    if (url.pathname.startsWith('/v1/')) return await operatorApi(req, res, url);
    const m = /^\/api\/(game|lobby|admin)\/(\w+)$/.exec(url.pathname);
    if (m && req.method === 'POST') {
      const args = JSON.parse((await body(req)) || '{}');
      const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || undefined;
      const data = await dispatch(platform, m[1] as Scope, m[2]!, args, token);
      return json(res, 200, { data });
    }
    const w = /^\/mock-operator\/wallet\/(balance|debit|credit|rollback)$/.exec(url.pathname);
    if (w && req.method === 'POST' && MOCK) return await mockWallet(req, res, w[1]!);
    if (req.method === 'GET') return serveStatic(req, res, url.pathname);
    return json(res, 404, { error: 'NOT_FOUND' });
  } catch (e) {
    return fail(res, e);
  }
});

await bootstrap();
server.listen(PORT, () => console.log(`slotmaker rgs on ${PUBLIC_URL}  (web: ${WEB_DIR})`));
