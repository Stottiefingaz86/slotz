import { DemoBookSource, type BookSource, type DemoModeData } from './books.js';
import { dispatch, HOUSE, type Scope } from './dispatch.js';
import { IdbStore } from './idb.js';
import { Platform } from './platform.js';
import { MemoryStore, type Store } from './store.js';
import { GENESIS, chainHash } from './chain.js';
import { applyBrand, type Brand } from './brand.js';
import { PlatformError, type Coll, type Collections, type GameEntry, type Mode } from './types.js';

/** How our web apps talk to the platform: the real server, or the in-browser demo. */
export interface PlatformClient {
  readonly kind: 'server' | 'browser';
  call<T = any>(scope: Scope, method: string, args?: Record<string, unknown>): Promise<T>;
  token?: string;
}

/** a game connecting takes the brand of the casino it was launched for */
function withBrand(scope: string, method: string, data: unknown, base: string) {
  const b = (data as { brand?: Brand } | null)?.brand;
  if (b && scope === 'game' && method === 'authenticate') applyBrand(b, base, 'game');
  return data;
}

/** the signed-in player's session key (server only): the server works out who's playing from it, never from the page */
const PT_KEY = 'slotzi.pt';
export const playerToken = () => {
  try {
    return globalThis.localStorage?.getItem(PT_KEY) ?? '';
  } catch {
    return '';
  }
};
export function setPlayerToken(t: string | null) {
  try {
    if (t) globalThis.localStorage?.setItem(PT_KEY, t);
    else globalThis.localStorage?.removeItem(PT_KEY);
  } catch {
    /* private mode: this tab only */
  }
}

/** the robot check's token (Cloudflare Turnstile), sent once with the next sign-in or sign-up */
let human: string | null = null;
export const setHumanToken = (t: string | null) => (human = t);

/** a random id this browser keeps, so the casino can tell a new device from a known one (and spot shared devices) */
export function deviceId() {
  try {
    let d = globalThis.localStorage?.getItem('slotzi.device');
    if (!d) {
      d = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      globalThis.localStorage?.setItem('slotzi.device', d);
    }
    return d;
  } catch {
    return '';
  }
}

export class HttpClient implements PlatformClient {
  readonly kind = 'server' as const;
  token?: string;
  constructor(private base: string) {}
  async call<T>(scope: Scope, method: string, args: Record<string, unknown> = {}) {
    const pt = scope === 'admin' ? '' : playerToken();
    const res = await fetch(`${this.base}api/${scope}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-device': deviceId(), ...(browserTz() ? { 'x-tz': browserTz()! } : {}), ...(human ? { 'x-turnstile': human } : {}), ...(this.token && scope === 'admin' ? { authorization: `Bearer ${this.token}` } : {}), ...(pt ? { 'x-player-token': pt } : {}) },
      body: JSON.stringify(args),
    });
    const out = await res.json().catch(() => ({ error: 'BAD_RESPONSE' }));
    // an expired or signed-out key: forget it, so the lobby shows the player signed out rather than failing every call
    if (res.status === 401 && pt && scope === 'lobby' && out.error === 'UNAUTHORIZED') {
      setPlayerToken(null);
      globalThis.dispatchEvent?.(new Event('slotzi:signed-out'));
    }
    if (!res.ok || out.error) throw new PlatformError(out.error ?? 'WALLET_ERROR', out.message ?? out.error);
    // signing in or up hands back a session key: keep it
    if (scope === 'lobby' && out.data && typeof out.data.playerToken === 'string') setPlayerToken(out.data.playerToken);
    return withBrand(scope, method, out.data, this.base) as T;
  }
}

export class LocalClient implements PlatformClient {
  readonly kind = 'browser' as const;
  token?: string;
  constructor(readonly platform: Platform, private base = '') {}
  async call<T>(scope: Scope, method: string, args: Record<string, unknown> = {}) {
    // structuredClone keeps the in-process demo honest (no shared object references)
    const meta = { origin: globalThis.location?.origin, ua: globalThis.navigator?.userAgent, device: deviceId(), tz: browserTz() };
    const tok = scope === 'admin' ? this.token : playerToken() || undefined;
    const out = structuredClone(await dispatch(this.platform, scope, method, args, tok, meta)) as { playerToken?: unknown };
    // the browser Beta keeps its session key too, so sessions and devices work the same as on the server
    if (scope === 'lobby' && out && typeof out.playerToken === 'string') setPlayerToken(out.playerToken);
    return withBrand(scope, method, out, this.base) as T;
  }
}

/**
 * Loads a game's maths on demand from its client folder (games/<id>/demo.json).
 * Used by the browser demo; the server reads the full books from the build.
 */
export class FetchBookSource implements BookSource {
  private inner = new DemoBookSource();
  private loading = new Map<string, Promise<void>>();
  constructor(private base: string, private store: Store) {}

  private async ensure(gameId: string) {
    if (this.inner.has(gameId)) return;
    let p = this.loading.get(gameId);
    if (!p) {
      p = (async () => {
        const g = await this.store.get('games', gameId);
        const dir = (g?.url ?? `games/${gameId}/`).replace(/index\.html.*$/, '').replace(/\?.*$/, '');
        const res = await fetch(`${this.base}${dir.replace(/\/?$/, '/')}demo.json`);
        if (!res.ok) throw new PlatformError('NOT_FOUND', `maths for ${gameId}`);
        const d = (await res.json()) as { modes: Partial<Record<Mode, DemoModeData>> };
        const variant = Object.keys(g?.rtpVariants ?? { '96': 0.96 })[0]!;
        this.inner.add(gameId, variant, d.modes);
      })();
      this.loading.set(gameId, p);
    }
    await p;
  }

  /** register maths already in memory (the game page has its own demo.json) */
  add(gameId: string, variant: string, modes: Partial<Record<Mode, DemoModeData>>) {
    this.inner.add(gameId, variant, modes);
  }

  async table(gameId: string, mode: Mode, variant: string) {
    await this.ensure(gameId);
    return this.inner.table(gameId, mode, variant);
  }
  async book(gameId: string, mode: Mode, variant: string, id: number) {
    await this.ensure(gameId);
    return this.inner.book(gameId, mode, variant, id);
  }
}

export type SeedData = Partial<{ [C in Coll]: Collections[C][] }> & { version: number };

let shared: Promise<PlatformClient> | undefined;
/** the browser's time zone (for a country guess when the host can't tell) */
const browserTz = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
};

/** Beta, the Real Site (its own empty database: real accounts, real activity only; the default) or Demo (seeded, simulated crowd).
 *  Chosen in My Account; the lobby, the games and the back office all follow it (same browser). */
export type SiteMode = 'demo' | 'real';
// Beta (the Real Site) is the default; the seeded demo is what you switch to
export const siteMode = (): SiteMode => {
  try {
    return globalThis.localStorage?.getItem('slotzi.site') === 'demo' ? 'demo' : 'real';
  } catch {
    return 'real';
  }
};
/** a small banner while the site waits for its server to come back (a deploy or restart), so nothing looks lost */
function serverWait(on: boolean) {
  const d = globalThis.document;
  if (!d?.body) return;
  let el = d.getElementById('server-wait');
  if (!on) return void el?.remove();
  if (el) return;
  el = d.createElement('div');
  el.id = 'server-wait';
  el.setAttribute('role', 'status');
  el.textContent = 'Connecting to Raw Casino… the site is updating, this takes a moment.';
  el.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:99999;padding:10px 16px;border-radius:12px;background:#22272e;color:#e8ecf0;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)';
  d.body.appendChild(el);
}
/** the live site (SITE_STAGE=live, or any deployed address): no Demo, no Beta label */
let liveSite = false;
export const isLiveSite = () => liveSite;
export function setSiteMode(m: SiteMode) {
  try {
    globalThis.localStorage?.setItem('slotzi.site', m);
  } catch {
    /* private mode: stays demo */
  }
}

/**
 * Connect to the platform. `base` is the site root relative to the page
 * ('' for the lobby, '../' for the back office, '../../' for a game).
 * Uses the server when one answers /api/health, otherwise runs the platform in
 * this browser on IndexedDB, seeded once from seed.json.
 */
export function connect(base: string, opts: { maths?: { gameId: string; variant: string; modes: Partial<Record<Mode, DemoModeData>> } } = {}): Promise<PlatformClient> {
  shared ??= (async () => {
    const rgsOnly = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_RGS_ONLY === '1';
    // the demo is a full, busy casino that lives in this browser: it never uses the shared server (the Beta does).
    // A live site has no demo: its server says so, and everyone is on the real site.
    // a deployed site (rawcasino.io, its Vercel address) is live whatever stage the server is on: no Demo there, and it
    // never falls back to an empty copy in the browser while the server restarts (that looked like everything was reset):
    // it waits for the server instead. Only a computer running it locally keeps the Demo/Beta switch.
    const host = globalThis.location?.hostname ?? '';
    const local = !host || /^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)/.test(host) || host.endsWith('.local');
    const health = async (ms: number) => {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), ms);
      try {
        const res = await fetch(`${base}api/health`, { signal: ctl.signal });
        return res.ok ? ((await res.json()) as { ok?: boolean; stage?: string }) : null;
      } catch {
        return null;
      } finally {
        clearTimeout(t);
      }
    };
    if (!local) {
      liveSite = true;
      if (siteMode() === 'demo') setSiteMode('real');
      // a server mid-restart (a deploy, a cold start): keep asking for up to a minute and a half, saying so on screen
      for (let i = 0; i < 18; i++) {
        if ((await health(i ? 6000 : 4000))?.ok) break;
        if (i === 0) serverWait(true);
        await new Promise((r) => setTimeout(r, 2500));
      }
      serverWait(false);
      return new HttpClient(base);
    }
    {
      const h = await health(siteMode() === 'demo' ? 800 : 1500);
      if (h?.ok && h.stage === 'live') {
        liveSite = true;
        if (siteMode() === 'demo') setSiteMode('real');
        return new HttpClient(base);
      }
      if (!rgsOnly && siteMode() === 'demo') return browserPlatform(base, opts);
      if (h?.ok) return new HttpClient(base);
    }
    if (!rgsOnly && siteMode() === 'demo') return browserPlatform(base, opts);
    // a production build (VITE_RGS_ONLY=1) never runs the platform in the browser:
    // outcomes and money only ever come from the RGS
    if (rgsOnly) throw new PlatformError('WALLET_ERROR', 'The game server is unreachable. Please try again in a moment.');
    return browserPlatform(base, opts);
  })();
  return shared;
}

/** the platform running in this browser on IndexedDB: the demo, and the Beta until a shared server answers */
async function browserPlatform(base: string, opts: { maths?: { gameId: string; variant: string; modes: Partial<Record<Mode, DemoModeData>> } }): Promise<PlatformClient> {
  {
    const real = siteMode() === 'real';
    let store: Store;
    let idb: IdbStore | undefined;
    try {
      idb = await IdbStore.open(real ? 'slotmaker-real' : undefined);
      store = idb;
    } catch {
      store = new MemoryStore();
    }
    const seedRes = await fetch(`${base}seed.json`).catch(() => undefined);
    const seed = seedRes?.ok ? ((await seedRes.json()) as SeedData) : undefined;
    const have = await store.get('settings', 'global');
    const stamp = (have as unknown as { seedVersion?: number } | undefined)?.seedVersion;
    // the Real Site takes nothing from the demo seed but the house itself (games come from the catalogue below):
    // no demo players, rounds, staff or operators. New players open at $0; test balances come from the back office
    if (real && !(await store.get('operators', HOUSE))) {
      const house = (seed?.operators as unknown as { id: string }[] | undefined)?.find((o) => o.id === HOUSE);
      if (house) await store.put('operators', { ...(house as object), openingBalance: 0, createdAt: Date.now() } as never);
      // the site's own settings (brand, rates, limits) carry over; the demo's markers don't
      const set = (seed?.settings?.[0] ?? undefined) as unknown as Record<string, unknown> | undefined;
      if (set && !have) {
        const { seededAt: _a, seedVersion: _b, ...keep } = set;
        await store.put('settings', { ...keep, id: 'global', demoTournaments: false, showOtp: true, testDeposits: false } as never);
      }
    }
    if (seed && !real && stamp !== seed.version) {
      if (rebase(seed)) await rechain(seed);
      if (idb) {
        await idb.clear();
        await idb.load(seed);
      } else for (const [c, rows] of Object.entries(seed)) if (Array.isArray(rows)) for (const r of rows) await store.put(c as Coll, r as never);
    }
    // the shipped catalogue always wins for what a game is (art, maths, url); status and
    // other back-office edits stay as the operator left them
    const shipped = (seed as unknown as { games?: GameEntry[] } | undefined)?.games;
    if (shipped)
      for (const g of shipped) {
        const cur = (await store.get('games', g.id)) as GameEntry | undefined;
        if (!cur) {
          await store.put('games', { ...g, shippedStatus: g.status, shippedName: g.name, shippedDescription: g.description } as GameEntry);
          continue;
        }
        // back-office edits stay, unless the studio itself changed that game's status since
        const shippedBefore = (cur as GameEntry & { shippedStatus?: string }).shippedStatus;
        const status = shippedBefore !== undefined && shippedBefore === g.status ? cur.status : g.status;
        // name/description: keep only what an operator actually edited (differs from what we shipped last time)
        const c = cur as GameEntry & { shippedName?: string; shippedDescription?: string };
        const name = c.shippedName !== undefined && cur.name !== c.shippedName ? cur.name : g.name;
        const description = c.shippedDescription !== undefined && cur.description !== c.shippedDescription ? cur.description : g.description;
        const keep = { status, tags: cur.tags, description, name, shippedStatus: g.status, shippedName: g.name, shippedDescription: g.description };
        const next = { ...cur, ...g, ...keep };
        if (JSON.stringify(next) !== JSON.stringify(cur)) await store.put('games', next);
      }
    const books = new FetchBookSource(base, store);
    if (opts.maths) books.add(opts.maths.gameId, opts.maths.variant, opts.maths.modes);
    const platform = new Platform({ store, books, launchBase: base });
    // the PAR sheets shipped with the build, for the API console's GET /v1/par and /v1/games/{id}/par
    void fetch(`${base}par/par.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f) => f && platform.setParSheets(f))
      .catch(() => undefined);
    // Real Site: no simulated players anywhere (feed, playing counts, races, tournaments)
    // (no email service or cashier in a browser: sign-up codes show on screen, and players ask for cash, like the Beta server)
    if (real) {
      const st = await platform.settings();
      if (st.demoTournaments !== false || !st.showOtp || st.testDeposits || st.demoReferrals !== false) await platform.updateSettings({ demoTournaments: false, showOtp: true, testDeposits: false, demoReferrals: false }, 'system');
    }
    if (idb && !real) void idb.prune();
    return new LocalClient(platform, base);
  }
}

/** Move seeded demo activity so its last day is today. */
function rebase(seed: SeedData) {
  const DAY = 86_400_000;
  const settings = (seed.settings?.[0] ?? {}) as { seededAt?: number };
  if (!settings.seededAt) return 0;
  const days = Math.floor(Date.now() / DAY) - Math.floor(settings.seededAt / DAY);
  if (days <= 0) return 0;
  const dt = days * DAY;
  const shiftDay = (d: string) => new Date(Date.parse(d + 'T00:00:00Z') + dt).toISOString().slice(0, 10);
  for (const rows of Object.values(seed)) {
    if (!Array.isArray(rows)) continue;
    for (const r of rows as unknown as Record<string, unknown>[]) {
      for (const k of ['createdAt', 'closedAt', 'at', 'lastSeenAt', 'lastLoginAt', 'seededAt', 'expiresAt', 'nextAttemptAt', 'runAt', 'receivedAt', 'deliveredAt']) if (typeof r[k] === 'number') r[k] = (r[k] as number) + dt;
      if (typeof r.day === 'string') {
        const old = r.day;
        r.day = shiftDay(old);
        if (typeof r.id === 'string' && r.id.startsWith(old)) r.id = (r.day as string) + r.id.slice(old.length);
        if (typeof r.id === 'string' && r.id.endsWith('|' + old)) r.id = r.id.slice(0, -old.length) + r.day;
      }
    }
  }
  return dt;
}

/** The demo seed's chains, re-linked after its timestamps were moved to today (their content changed). */
async function rechain(seed: SeedData) {
  const heads = ((seed as unknown as { heads?: { id: string; seq: number; hash: string; at: number; detail?: unknown }[] }).heads ??= []);
  for (const chain of ['audit', 'ledger'] as const) {
    const rows = ((seed as unknown as Record<string, { seq?: number; prev?: string; hash?: string }[] | undefined>)[chain] ?? []).filter((r) => r.seq !== undefined).sort((a, b) => a.seq! - b.seq!);
    let prev = GENESIS;
    for (const r of rows) {
      r.prev = prev;
      r.hash = await chainHash(prev, r as Record<string, unknown>);
      prev = r.hash;
    }
    const h = heads.find((x) => x.id === chain);
    if (h) h.hash = prev;
  }
}

export const fmtMoney = (micros: number, currency = 'USDT', dp = 2) =>
  `${(micros / 1_000_000).toLocaleString('en', { minimumFractionDigits: dp, maximumFractionDigits: dp })} ${currency}`;
