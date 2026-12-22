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
 *      JOBS=off (run background jobs on another instance), MOCK_OPERATOR=off (production),
 *      SITE_STAGE=beta|live (beta: a sign-up code shows on screen if its email didn't send, and the Demo/Beta switch;
 *      live: neither: one real site, codes only by email)
 *
 * Background jobs: payment retry (15 s), webhook delivery (5 s), interrupted-round recovery (30 s),
 * reconciliation (hourly), audit/ledger chain verification (every 6 h).
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch, HOUSE, type Scope } from '../../../packages/platform/src/dispatch.js';
import { hmacHex, safeEqual } from '../../../packages/platform/src/crypto.js';
import { Platform, type JobName } from '../../../packages/platform/src/platform.js';
import { operatorApi } from '../../../packages/platform/src/operatorApi.js';
import { MICRO, PlatformError, type GameEntry } from '../../../packages/platform/src/types.js';
import { SeamlessWallet } from '../../../packages/platform/src/wallet.js';
import { BuildBookSource } from './books.js';
import { SqliteStore } from './sqlite.js';
import { PgStore } from './postgres.js';
import type { Store } from '../../../packages/platform/src/store.js';
import { report, reportJob } from './monitor.js';
import { serverStats, track } from './metrics.js';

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
  // TLS to the database. The driver reads ?sslmode= from the address itself and then insists on a certificate chain
  // it can verify, which Supabase's pooler (signed by Supabase's own CA) fails: so the mode is taken out of the
  // address and set here. With DATABASE_CA (Supabase → Database settings → SSL certificate) the chain is verified;
  // without it the connection is still encrypted, the certificate just isn't checked.
  const wantsTls = /[?&]sslmode=(require|verify-ca|verify-full|prefer)/.test(DATABASE_URL);
  const dbUrl = DATABASE_URL.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
  const ca = process.env.DATABASE_CA?.replace(/\\n/g, '\n');
  const pool = new pg.Pool({ connectionString: dbUrl, max: Number(process.env.PG_POOL ?? 20), ssl: wantsTls ? (ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false }) : undefined });
  store = await new PgStore(pool).init();
} else store = new SqliteStore(join(DATA_DIR, 'rgs.sqlite'));
const books = new BuildBookSource(GAMES_DIR, join(DATA_DIR, 'books-cache'));
// account calls from the lobby carry the player's session key; SESSION_SECRET signs them (one is kept in settings if unset)
const list = (v?: string) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const platform = new Platform({
  store, books, seamless: new SeamlessWallet(), launchBase: PUBLIC_URL, publicUrl: PUBLIC_URL, playerAuth: true, sessionSecret: process.env.SESSION_SECRET || undefined,
  // new passwords are checked against public breaches (Have I Been Pwned, k-anonymity); BREACH_CHECK=off to skip
  breachCheck: process.env.BREACH_CHECK !== 'off',
  // passkeys: the site's domain and the pages allowed to use them, e.g. WEBAUTHN_RP_ID=rawcasino.com, WEBAUTHN_ORIGINS=https://rawcasino.com
  webauthn: { rpId: process.env.WEBAUTHN_RP_ID || undefined, origins: list(process.env.WEBAUTHN_ORIGINS) },
  // staff must use a second factor (2-step code or passkey); STAFF_MFA=off only for a local test server
  requireStaffMfa: process.env.STAFF_MFA !== 'off',
  // TEST_TOOLS=on: a local preview server only (e.g. the back office can draw the raffle now)
  testTools: process.env.TEST_TOOLS === 'on' && process.env.NODE_ENV !== 'production',
  // Raw Sports data: OPTICODDS_API_KEY on Render (Environment). Unset, Sports stays a coming-soon page
  // OPTICODDS_STREAM=off: no live streams (polling only)
  // OPTICODDS_SOURCE=copilot: prices from your Copilot configs; unset: Pinnacle's lines with our margin, props from DraftKings
  opticOdds: { key: process.env.OPTICODDS_API_KEY || undefined, base: process.env.OPTICODDS_BASE || undefined, source: process.env.OPTICODDS_SOURCE || undefined, noStream: process.env.OPTICODDS_STREAM === 'off' },
});
platform.setServerStats(serverStats);
platform.setBotCheck(!!process.env.TURNSTILE_SECRET);
/**
 * New alerts go out to the channels set in Home → Alerts: Slack and Mattermost by incoming webhook, email groups through
 * the email provider (Resend, when RESEND_API_KEY is set on Render; MAIL_FROM is the sender for player emails). Sent in the background with a short timeout, so a
 * slow channel never holds up the casino; failures are reported to Sentry and dropped.
 */
const SITE_URL = (process.env.PUBLIC_URL ?? '').replace(/\/$/, '');
const MAIL_FROM_ALERTS = process.env.MAIL_FROM ?? 'Raw Casino alerts <alerts@rawcasino.com>';
platform.setNotifier((a, channels) => {
  const icon = a.level === 'critical' ? '🔴' : a.level === 'warning' ? '🟠' : '⚪';
  const link = SITE_URL ? `${SITE_URL}/admin/${a.link}` : '';
  const text = `${icon} *${a.title}*\n${a.detail}${link ? `\n<${link}|Open in the back office>` : ''}`;
  for (const c of channels) {
    const send = async () => {
      const ctl = AbortSignal.timeout(8_000);
      if (c.kind === 'email') {
        const key = process.env.RESEND_API_KEY;
        if (!key) return;
        await fetch('https://api.resend.com/emails', {
          method: 'POST', signal: ctl, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: process.env.ALERTS_FROM ?? MAIL_FROM_ALERTS, to: c.target.split(/,\s*/), subject: `${icon} ${a.title}`, text: `${a.title}\n\n${a.detail}${link ? `\n\n${link}` : ''}` }),
        });
      } else {
        // Slack and Mattermost take the same incoming-webhook message; redirects are refused so a webhook can't be bounced elsewhere
        const r = await fetch(c.target, { method: 'POST', signal: ctl, redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, username: 'Raw Casino', ...(c.kind === 'mattermost' ? { icon_emoji: ':rotating_light:' } : {}) }) });
        if (!r.ok) throw new Error(`${c.kind} webhook ${r.status}`);
      }
    };
    void send().catch((e) => report(e, { where: 'alert channel', kind: c.kind, name: c.name }));
  }
});

/**
 * Player emails (Marketing → Emails). Two ways out, set only in Render's environment:
 * - SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS, optional SMTP_PORT): any mail server, e.g. a Gmail account with an app
 *   password (smtp.gmail.com, 465). Good for a beta: Gmail sends as that account and caps at ~500 a day.
 * - Resend (RESEND_API_KEY): for real traffic, from a domain verified in Resend.
 * MAIL_FROM is the sender, e.g. Raw Casino <hello@mail.rawcasino.com>. A provider's refusal comes back to the platform,
 * which raises a back-office alert with the reason.
 */
const MAIL_FROM = process.env.MAIL_FROM ?? process.env.ALERTS_FROM ?? 'Raw Casino <hello@rawcasino.com>';
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  const nodemailer = (await import('nodemailer')).default;
  const port = Number(process.env.SMTP_PORT ?? 465);
  const smtp = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 10_000, socketTimeout: 15_000 });
  platform.setMailer(async (to, subject, text, extra) => {
    try {
      await smtp.sendMail({ from: process.env.MAIL_FROM ?? `Raw Casino <${process.env.SMTP_USER}>`, to, subject, text, html: extra?.html, headers: extra?.headers });
      return { ok: true };
    } catch (e) {
      report(e, { where: 'player email (smtp)', tag: extra?.tag });
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }, { from: process.env.MAIL_FROM ?? process.env.SMTP_USER });
} else if (process.env.RESEND_API_KEY) {
  platform.setMailer(async (to, subject, text, extra) => {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8_000), headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, text, ...(extra?.html ? { html: extra.html } : {}), ...(extra?.headers ? { headers: extra.headers } : {}), ...(extra?.tag ? { tags: [{ name: 'email', value: extra.tag.replace(/[^\w-]/g, '_') }] } : {}) }),
    });
    if (r.ok) return { ok: true };
    const why = await r.json().then((j: { message?: string }) => j.message ?? '').catch(() => '');
    report(new Error(`email ${r.status}`), { where: 'player email', tag: extra?.tag });
    return { ok: false, error: `${r.status}${why ? `: ${why}` : ''}` };
  }, { from: MAIL_FROM });
}

/**
 * Text-message codes (verifying a mobile number, 2-step sign-in by text, withdrawals): Twilio Verify, set only in
 * Render's environment: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SID (the Verify service, "VA…").
 * Twilio makes, sends and checks each code; nothing about it is stored here. Without the keys, codes can't be texted
 * (a local test server shows them on screen instead).
 */
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SID) {
  const auth = 'Basic ' + Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
  const base = `https://verify.twilio.com/v2/Services/${encodeURIComponent(process.env.TWILIO_VERIFY_SID)}`;
  const post = (path: string, form: Record<string, string>) =>
    fetch(`${base}/${path}`, { method: 'POST', signal: AbortSignal.timeout(10_000), headers: { authorization: auth, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) });
  platform.setSms({
    async send(to) {
      try {
        const r = await post('Verifications', { To: to, Channel: 'sms' });
        if (r.ok) return { ok: true };
        const j = (await r.json().catch(() => ({}))) as { message?: string; code?: number };
        report(new Error(`sms ${r.status}`), { where: 'sms send', code: j.code });
        // Twilio's own words for a bad or unsupported number; nothing internal goes back to the player
        return { ok: false, error: r.status === 400 && j.message ? j.message.replace(/\s*https?:\S+/g, '').slice(0, 120) : undefined };
      } catch (e) {
        report(e, { where: 'sms send' });
        return { ok: false };
      }
    },
    async check(to, code) {
      try {
        const r = await post('VerificationCheck', { To: to, Code: code });
        if (!r.ok) return false;
        const j = (await r.json()) as { status?: string };
        return j.status === 'approved';
      } catch (e) {
        report(e, { where: 'sms check' });
        return false;
      }
    },
  });
}

// ------------------------------------------------------------------ bootstrap

async function bootstrap() {
  // PAR sheets: shipped with the web build (par/par.json), served to operators on GET /v1/par and /v1/games/{id}/par
  const parPath = [join(WEB_DIR, 'par', 'par.json'), join(here, '../../web/public/par/par.json')].find(existsSync);
  if (parPath) {
    try {
      platform.setParSheets(JSON.parse(readFileSync(parPath, 'utf8')));
    } catch (e) {
      console.warn('PAR sheets not loaded:', (e as Error).message);
    }
  }
  // catalogue: shipped with the web build
  const catPath = [join(WEB_DIR, 'catalogue.json'), join(here, '../../web/public/catalogue.json')].find(existsSync);
  if (catPath) for (const g of JSON.parse(readFileSync(catPath, 'utf8')) as GameEntry[]) {
    const prev = await store.get('games', g.id);
    // keep back-office edits (status, tags) over the shipped defaults
    await platform.upsertGame(prev ? { ...g, status: prev.status, tags: prev.tags, description: prev.description } : g);
  }
  // the house: fun play still gets 5,000 play money, but a real account opens at $0 (money only comes in as a deposit)
  if (!(await store.get('operators', HOUSE)))
    await platform.createOperator({ id: HOUSE, name: 'Slotzi Lobby', currencies: ['USDT'], funBalance: 5000 * MICRO, openingBalance: 0, limits: { minBet: 0.1 * MICRO, maxBet: 1000 * MICRO, maxWinX: 0, maxWin: 250_000 * MICRO } }, 'system');
  // the Beta (SITE_STAGE=beta, the default): no email service or cashier yet, so sign-up codes show on screen
  // (when no email is connected); no simulated tournaments. SITE_STAGE=live turns codes on screen off.
  const stage = process.env.SITE_STAGE ?? 'beta';
  const st = await platform.settings();
  // no test deposits on either: until a cashier is connected, players ask for cash (Money → Cash requests)
  // and no made-up Refer-A-Friend friends: commission comes from real referrals only
  const want = stage === 'live' ? { showOtp: false, testDeposits: false, demoTournaments: false, demoReferrals: false } : { showOtp: true, testDeposits: false, demoTournaments: false, demoReferrals: false };
  if (st.showOtp !== want.showOtp || st.testDeposits !== want.testDeposits || st.demoTournaments !== want.demoTournaments || st.demoReferrals !== false) await platform.updateSettings(want, 'system');
  const unlinked = await platform.unlinkDemoFriends();
  if (unlinked) console.log(`[referrals] took ${unlinked} made-up demo friends off Refer-A-Friend`);
  if (MOCK && !(await store.get('operators', 'mock')))
    await platform.createOperator({ id: 'mock', name: 'Mock Operator (wallet test)', walletMode: 'seamless', walletUrl: `${PUBLIC_URL}mock-operator/wallet`, currencies: ['USDT'] }, 'system');
  if ((await store.count('admins')) === 0) {
    // on a public server the owner's password must come from the host's secret settings, never a default
    if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
      console.error('No back office accounts yet: set ADMIN_EMAIL and ADMIN_PASSWORD on the host, then restart.');
      process.exit(1);
    }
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
        if (!r.ok) {
          console.error(`[job ${name}] failed`, JSON.stringify(r.result).slice(0, 400));
          reportJob(name, r.result);
        }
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
  every('webhooks', 5_000, 3_000);
  every('recovery', 30_000, 5_000);
  every('reconcile', 3600_000, 60_000);
  every('verify', 6 * 3600_000, 120_000);
  every('events', 6 * 3600_000, 300_000);
  every('payments', 3_000, 2_000);
  every('rain', 2_000, 1_000);
  every('alerts', 120_000, 30_000);
  every('summary', 600_000, 60_000);
  every('reminders', 60_000, 20_000);
  every('sports', 15_000, 10_000);
}

// ------------------------------------------------------------------ http helpers

/** sent with every response: no sniffing, no framing by other sites, HTTPS only once served over HTTPS */
const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  ...(PUBLIC_URL.startsWith('https://') ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
};
const json = (res: ServerResponse, status: number, body: unknown) => {
  // API answers are data only: nothing in them can run or be framed
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...SECURITY_HEADERS, 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'cross-origin-resource-policy': 'same-site' });
  res.end(JSON.stringify(body));
};

// ------------------------------------------------------------------ request checks

/** the request came through the site on Vercel (its proxy leaves these marks) */
const viaVercel = (req: IncomingMessage) => !!(req.headers['x-vercel-id'] || req.headers['x-vercel-forwarded-for'] || req.headers['x-vercel-deployment-url'] || req.headers['x-raw-country']);
/** who's asking, for sessions, new-device alerts and passkeys */
const metaOf = (req: IncomingMessage) => ({
  ip: ip(req),
  ua: String(req.headers['user-agent'] ?? '').slice(0, 300),
  // where the player is: from the site's Vercel middleware (it sees the player), else Vercel's own header, else the
  // host in front of us, but only when the request didn't come through Vercel (then that's Vercel's location, not theirs)
  country: String(req.headers['x-raw-country'] ?? req.headers['x-vercel-ip-country'] ?? (viaVercel(req) ? '' : req.headers['cf-ipcountry']) ?? '').slice(0, 2).toUpperCase() || undefined,
  device: String(req.headers['x-device'] ?? '').replace(/[^\w-]/g, '').slice(0, 64) || undefined,
  tz: String(req.headers['x-tz'] ?? '').replace(/[^\w/+-]/g, '').slice(0, 40) || undefined,
  city: (() => {
    try {
      return decodeURIComponent(String(req.headers['x-raw-city'] ?? req.headers['x-vercel-ip-city'] ?? (viaVercel(req) ? '' : req.headers['cf-ipcity']) ?? '')).slice(0, 60) || undefined;
    } catch {
      return undefined;
    }
  })(),
  region: String(req.headers['x-raw-region'] ?? req.headers['x-vercel-ip-country-region'] ?? (viaVercel(req) ? '' : req.headers['cf-region-code']) ?? '').slice(0, 20) || undefined,
  origin: String(req.headers.origin ?? '') || undefined,
});

/** the back office only answers these addresses, when set: ADMIN_IP_ALLOW=81.34.1.2,10.0.0.0/8 */
const ADMIN_ALLOW = list(process.env.ADMIN_IP_ALLOW);
const v4 = (a: string) => a.replace(/^::ffff:/, '').split('.').reduce((n, x) => (n << 8) + (Number(x) & 255), 0) >>> 0;
const inRange = (addr: string, rule: string) => {
  const [base, bits] = rule.split('/');
  if (!bits) return addr.replace(/^::ffff:/, '') === base;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(addr.replace(/^::ffff:/, ''))) return false;
  const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (v4(addr) & mask) === (v4(base!) & mask);
};
const adminAllowed = (addr: string) => !ADMIN_ALLOW.length || ADMIN_ALLOW.some((r) => inRange(addr, r));

/**
 * Bot check on sign-up and sign-in (Cloudflare Turnstile), when TURNSTILE_SECRET is set: the page sends the widget's
 * token in X-Turnstile and Cloudflare confirms a person solved it. TURNSTILE_SITE_KEY is handed to the page by /api/config.
 */
const TURNSTILE = process.env.TURNSTILE_SECRET;
const BOT_CHECKED = new Set(['lobby/register', 'lobby/login', 'admin/login']);
async function humanCheck(req: IncomingMessage, route: string) {
  if (!TURNSTILE || !BOT_CHECKED.has(route)) return;
  const token = String(req.headers['x-turnstile'] ?? '');
  if (!token) throw new PlatformError('FORBIDDEN', 'Please complete the check that you’re not a robot');
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: TURNSTILE, response: token, remoteip: ip(req) }) })
    .then((x) => x.json() as Promise<{ success?: boolean }>)
    .catch(() => ({ success: false }));
  if (!r.success) throw new PlatformError('FORBIDDEN', 'The robot check didn’t pass: please try again');
}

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
  TFA_REQUIRED: 401,
  MAINTENANCE: 503,
  REAUTH_REQUIRED: 401,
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
  // signing in and up, email codes and 2FA: slow per address (accounts also lock after 8 wrong passwords or codes)
  [/^\/api\/lobby\/(login|register|resendCode|finishSignup|tfa|changePassword|signOutOthers|passkey\w*|requestPasswordReset|resetWithCode|resetPassword|affLogin|affAcceptInvite|affRequestReset|affResetWithCode)$/, 0.2, 10],
  [/^\/api\/admin\/passkey\w*$/, 0.2, 10],
  [/^\/api\/admin\/tfa$/, 0.2, 10],
  // chat: the platform also holds each player to one message every 2 s; this stops floods before they reach it
  [/^\/api\/lobby\/chatPost$/, 1, 5],
  [/^\/api\/lobby\/(land|visitStep)$/, 0.1, 6],
  [/^\/api\/lobby\/chatReport$/, 0.1, 5],
  [/^\/api\/game\//, 20, 60],
  [/^\/api\//, 10, 40],
  [/^\/v1\//, 50, 200],
];

const fail = (res: ServerResponse, e: unknown) => {
  if (e instanceof PlatformError && e.code === 'RATE_LIMITED') return json(res, 429, { error: 'RATE_LIMITED', message: e.message === 'RATE_LIMITED' ? 'Too many requests. Wait a moment and try again.' : e.message });
  if (e instanceof PlatformError) return json(res, STATUS[e.code] ?? 400, { error: e.code, message: e.message });
  console.error(e);
  report(e);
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

/**
 * The visitor's address for rate limits. X-Forwarded-For can be typed by anyone, so only the entries our own proxies
 * appended are trusted: PROXY_HOPS is how many sit in front (Vercel's rewrite + Render's load balancer = 2).
 */
const HOPS = Math.max(0, Number(process.env.PROXY_HOPS ?? 0));
const ip = (req: IncomingMessage) => {
  const chain = String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (HOPS && chain.length >= HOPS) return chain[chain.length - HOPS]!;
  return req.socket.remoteAddress ?? '';
};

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
  // a lobby address (casino/slots, a game, a guide) with no page of its own: the lobby opens it
  if (!existsSync(file) && /^\/(casino|sports|promotions|vip-club|booster-packs|refer-a-friend|guides|favourites|recent|my-bets|transactions|settings)(\/|$)/.test(p) && !extname(p)) file = join(WEB_DIR, 'index.html');
  if (!existsSync(file)) return json(res, 404, { error: 'NOT_FOUND' });
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': /\/assets\//.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache', ...SECURITY_HEADERS });
  createReadStream(file).pipe(res);
}

// ------------------------------------------------------------------ operator API (signed)

async function operatorRoute(req: IncomingMessage, res: ServerResponse, url: URL) {
  const bodyless = req.method === 'GET' || req.method === 'DELETE';
  const raw = bodyless ? url.pathname + url.search : await body(req);
  const op = await platform.verifyOperator(String(req.headers['x-operator-id'] ?? ''), String(req.headers['x-timestamp'] ?? ''), String(req.headers['x-signature'] ?? ''), raw, ip(req));
  let parsed: Record<string, unknown> = {};
  if (!bodyless && raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new PlatformError('BAD_REQUEST', 'body is not JSON');
    }
  }
  return json(res, 200, await operatorApi(platform, op, { method: req.method ?? 'GET', path: url.pathname, query: url.searchParams, body: parsed }));
}

// ------------------------------------------------------------------ mock operator webhook receiver (integration testing)

const mockHooks: { at: number; event: string; delivery: string; ok: boolean }[] = [];
async function mockWebhook(req: IncomingMessage, res: ServerResponse) {
  const raw = await body(req);
  const op = await platform.operator(String(req.headers['x-operator-id'] ?? 'mock'));
  const ok = safeEqual(await hmacHex(op.secret, `${req.headers['x-timestamp']}.${raw}`), String(req.headers['x-signature'] ?? ''));
  mockHooks.unshift({ at: Date.now(), event: String(req.headers['x-slotzi-event'] ?? ''), delivery: String(req.headers['x-slotzi-delivery'] ?? ''), ok });
  mockHooks.length = Math.min(mockHooks.length, 50);
  return json(res, ok ? 200 : 401, { received: ok });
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

const MAIL_KIND = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS ? 'smtp' : process.env.RESEND_API_KEY ? 'resend' : null;

/** the unsubscribe page: plain, in the house colours, no scripts */
/** a 1×1 transparent GIF: the open pixel in a tracked email */
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

async function unsubRoute(req: IncomingMessage, res: ServerResponse, url: URL) {
  const t = url.searchParams.get('t') ?? '';
  const page = (title: string, text: string, form = '') => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
    res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="robots" content="noindex"></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0e1318;color:#f0f2f4;font:16px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><main style="max-width:420px;margin:24px;padding:32px;background:#191f24;border:1px solid #2a333b;border-radius:16px"><img src="${SITE_URL}/brand/raw-casino-logo.png" width="78" height="48" alt="Raw Casino" style="display:block;margin-bottom:20px"><h1 style="margin:0 0 8px;font-size:22px">${title}</h1><p style="margin:0;color:#abbdcb">${text}</p>${form}<p style="margin:24px 0 0;font-size:13px;color:#7a8f9e">You can change which emails you get any time in <a href="${SITE_URL}/settings" style="color:#abbdcb">Settings</a>.</p></main></body></html>`);
  };
  const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  try {
    if (req.method === 'POST') {
      const r = await platform.unsubscribe(t);
      return page('You’re unsubscribed', `You won’t get ${esc(r.label.toLowerCase())} emails from us any more. Emails about your account and money still come through.`);
    }
    const r = await platform.unsubInfo(t);
    if (r.off) return page('Already off', `You don’t get ${esc(r.label.toLowerCase())} emails from us.`);
    return page(`Turn off ${esc(r.label.toLowerCase())} emails?`, 'We’ll stop sending these. Emails about your account and money still come through.', `<form method="post" action="/api/email/unsub?t=${encodeURIComponent(t)}" style="margin-top:24px"><button style="height:46px;padding:0 22px;border:0;border-radius:10px;background:#7b5cff;color:#fff;font:700 15px/1 inherit;cursor:pointer">Turn them off</button></form>`);
  } catch {
    return page('That link has expired', 'Open Settings on the site to choose which emails you get.');
  }
}

// ------------------------------------------------------------------ router

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  // Site health: count every API call, its status and how long it took (health checks excluded)
  if (url.pathname !== '/api/health' && url.pathname !== '/api/ready') {
    const t0 = performance.now();
    res.on('finish', () => track(res.statusCode, performance.now() - t0, url.pathname));
  }
  try {
    if (url.pathname === '/api/health' || url.pathname === '/v1/health') return json(res, 200, { ok: true, service: 'slotzi-rgs', store: store.kind, stage: process.env.SITE_STAGE === 'live' ? 'live' : 'beta', mail: MAIL_KIND, uptimeSec: Math.round((Date.now() - STARTED) / 1000), time: Date.now() });
    // readiness for the load balancer: the database answers
    if (url.pathname === '/api/ready') {
      await store.count('settings');
      return json(res, 200, { ok: true });
    }
    for (const [re, perSec, burst] of LIMITS)
      if (re.test(url.pathname)) {
        if (!allow(`${ip(req)}|${re.source}`, perSec, burst)) throw new PlatformError('RATE_LIMITED');
        break;
      }
    if (url.pathname.startsWith('/v1/')) return await operatorRoute(req, res, url);
    // what the page needs to know before signing in (the bot-check widget's public key)
    if (url.pathname === '/api/config') return json(res, 200, { turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || null });
    // the "turn these emails off" link in a player email: a page that asks first (link checkers open links), and
    // the inbox's own one-click Unsubscribe (a POST)
    if (url.pathname === '/api/email/unsub') return await unsubRoute(req, res, url);
    // a tracked email: the open pixel, and the button on its way to the site (Marketing → Emails → Results)
    const eo = /^\/api\/email\/o\/([\w-]{4,40})(?:\.gif)?$/.exec(url.pathname);
    if (eo && req.method === 'GET') {
      await platform.mailOpened(eo[1]!).catch(() => undefined);
      res.writeHead(200, { 'content-type': 'image/gif', 'cache-control': 'no-store, no-cache, must-revalidate, private', 'content-length': PIXEL.length });
      return res.end(PIXEL);
    }
    const ec = /^\/api\/email\/c\/([\w-]{4,40})$/.exec(url.pathname);
    if (ec && req.method === 'GET') {
      const r = await platform.mailClicked(ec[1]!, url.searchParams.get('u') ?? '/').catch(() => ({ to: '/' }));
      res.writeHead(302, { location: `${SITE_URL}${r.to}`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      return res.end();
    }
    // a tracked link from a post or bio (rawcasino.io/go/<code>, which the site passes here): count it, send them on
    const go = /^\/(?:api\/)?go\/([\w-]{1,40})\/?$/.exec(url.pathname);
    if (go && req.method === 'GET') {
      const r = await platform.linkClick(go[1]!, metaOf(req)).catch(() => ({ to: '/' }));
      res.writeHead(302, { location: `${SITE_URL}${r.to}`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      return res.end();
    }
    // where the server thinks you are, and why (no addresses): for checking country detection
    if (url.pathname === '/api/whereami') {
      const m = metaOf(req);
      return json(res, 200, { country: m.country ?? null, region: m.region ?? null, city: m.city ?? null, viaVercel: viaVercel(req), from: req.headers['x-raw-country'] ? 'site middleware' : req.headers['x-vercel-ip-country'] ? 'vercel header' : m.country ? 'host (cloudflare)' : 'none: falls back to the browser time zone' });
    }
    const m = /^\/api\/(game|lobby|admin)\/(\w+)$/.exec(url.pathname);
    if (m && req.method === 'POST') {
      if (m[1] === 'admin' && !adminAllowed(ip(req))) throw new PlatformError('FORBIDDEN', 'the back office isn’t available from this network');
      // a public server is set up from the host's settings (ADMIN_EMAIL/ADMIN_PASSWORD), never from a web form
      if (m[1] === 'admin' && process.env.NODE_ENV === 'production' && (m[2] === 'setupOwner' || m[2] === 'needsSetup')) return m[2] === 'needsSetup' ? json(res, 200, { data: { setup: false } }) : json(res, 403, { error: 'FORBIDDEN', message: 'set up the owner from the host settings' });
      await humanCheck(req, `${m[1]}/${m[2]}`);
      const args = JSON.parse((await body(req)) || '{}');
      // staff sign in with a Bearer token; players carry their session key in X-Player-Token
      const token = m[1] === 'admin' ? (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || undefined : String(req.headers['x-player-token'] ?? '') || undefined;
      const data = await dispatch(platform, m[1] as Scope, m[2]!, args, token, metaOf(req));
      return json(res, 200, { data });
    }
    const w = /^\/mock-operator\/wallet\/(balance|debit|credit|rollback)$/.exec(url.pathname);
    if (w && req.method === 'POST' && MOCK) return await mockWallet(req, res, w[1]!);
    if (url.pathname === '/mock-operator/webhook' && req.method === 'POST' && MOCK) return await mockWebhook(req, res);
    if (url.pathname === '/mock-operator/webhook' && req.method === 'GET' && MOCK) return json(res, 200, { received: mockHooks });
    if (req.method === 'GET') return serveStatic(req, res, url.pathname);
    return json(res, 404, { error: 'NOT_FOUND' });
  } catch (e) {
    return fail(res, e);
  }
});

process.on('unhandledRejection', (e) => { console.error('unhandled rejection', e); report(e, { kind: 'unhandledRejection' }); });

await bootstrap();
server.listen(PORT, () => console.log(`slotmaker rgs on ${PUBLIC_URL}  (web: ${WEB_DIR})`));
