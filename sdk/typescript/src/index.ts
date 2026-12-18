/**
 * Slotzi operator SDK for TypeScript / JavaScript (Node 18+, Deno, Bun, edge runtimes).
 * No dependencies: it uses the platform's fetch and Web Crypto.
 *
 *   const slotzi = new SlotziClient({ baseUrl, operatorId, secret });
 *   const { launchUrl } = await slotzi.sessions.create({ playerId: '88123', gameId: 'thunder-wheel', currency: 'USDT' });
 *
 * Money is always integer micros: 1_000_000 = 1.00 of the currency (see toMicros / fromMicros).
 */

// ------------------------------------------------------------------ types

export type Micros = number;
export type PlayMode = 'real' | 'fun';

export interface SlotziOptions {
  /** e.g. https://rgs.slotzi.io */
  baseUrl: string;
  /** your operator id, from the Slotzi back office (Developers) */
  operatorId: string;
  /** your signing secret: keep it on your server, never in a browser */
  secret: string;
  /** request timeout in ms (default 15000) */
  timeoutMs?: number;
  /** custom fetch (tests, proxies) */
  fetch?: typeof fetch;
}

export interface Session { sessionId: string; launchUrl: string; expiresAt: number }
export interface Game { id: string; name: string; mechanic: string; rtp: number; maxWinX: number; volatility: string; bonusBuy?: boolean; thumb?: string; [k: string]: unknown }
export interface Round {
  id: string; gameId: string; mode: string; playMode: string; currency: string; bet: Micros; stake: Micros; win: Micros; payoutX: number;
  bookId: number; serverSeedHash: string; clientSeed: string; nonce: number; ticket: number; status: string; createdAt: number; playerId?: string;
  resolution?: { action: 'completed' | 'voided' | 'resumed'; by: string; at: number; reason?: string }; freeRound?: { grantId: string; campaignId: string };
}
export interface DailyRow { day: string; gameId: string; currency: string; rounds: number; stake: Micros; win: Micros; expected: Micros; features: number; bonusBuys: number; players: number; bigWins: number }
export interface Settlement { seq: number; at: number; txId: string; roundId?: string; playerId: string; type: 'bet' | 'win' | 'rollback' | 'deposit' | 'adjust'; amount: Micros; currency: string; status: 'ok' | 'pending' | 'failed'; balanceAfter?: Micros }
export interface Transaction { txId: string; roundId?: string; playerId: string; type: string; amount: Micros; currency: string; status: string; refTxId?: string; promo?: Promo; createdAt: number }
export interface Totals { bets: number; bet: Micros; wins: number; win: Micros; rollbacks: number; rollback: Micros; net: Micros }
export interface ReconDiff { txId: string; problem: 'missingAtOperator' | 'missingAtUs' | 'amountMismatch' | 'typeMismatch'; ours?: Micros; theirs?: Micros }
export interface Promo { grantId: string; campaignId: string }
export interface FreeRoundGrant {
  id: string; operatorId: string; playerId: string; campaignId: string; gameIds: string[]; currency: string; bet: Micros; total: number; used: number; won: Micros;
  expiresAt: number; status: 'active' | 'used' | 'expired' | 'cancelled'; createdAt: number; createdBy: string; externalRef?: string;
}
export interface GrantInput { playerId: string; campaignId: string; gameIds: string[]; currency: string; bet: Micros; count: number; expiresInDays?: number; expiresAt?: number; externalRef?: string }
export interface Webhook { url: string; events: string[] }
export interface Delivery { id: string; event: string; status: 'pending' | 'delivered' | 'failed'; attempts: number; createdAt: number; deliveredAt?: number; responseStatus?: number; lastError?: string }

export type WebhookEventName =
  | 'round.settled' | 'round.resolved' | 'win.big'
  | 'freerounds.granted' | 'freerounds.used' | 'freerounds.completed' | 'freerounds.expired' | 'freerounds.cancelled'
  | 'payment.review' | 'test.ping';

export interface WebhookEvent<T = Record<string, unknown>> { id: string; event: WebhookEventName; createdAt: number; data: T }

/** An error answered by the RGS: `code` is one of the documented codes (INSUFFICIENT_FUNDS, LIMIT_EXCEEDED, BAD_SIGNATURE…). */
export class SlotziError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
    this.name = 'SlotziError';
  }
}

// ------------------------------------------------------------------ helpers

export const toMicros = (amount: number): Micros => Math.round(amount * 1_000_000);
export const fromMicros = (micros: Micros) => micros / 1_000_000;

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** hex(HMAC_SHA256(secret, message)) */
export async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/** constant-time string compare */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

type Headers_ = Headers | Record<string, string | string[] | undefined>;
const header = (h: Headers_, name: string) => {
  if (typeof (h as Headers).get === 'function') return (h as Headers).get(name) ?? '';
  const v = (h as Record<string, string | string[] | undefined>)[name] ?? (h as Record<string, string | string[] | undefined>)[name.toLowerCase()];
  return Array.isArray(v) ? v[0] ?? '' : v ?? '';
};

/**
 * Check a request Slotzi sent you (a webhook, or a seamless-wallet call) and return its parsed body.
 * Pass the RAW body text exactly as received. Throws if the signature is wrong or the timestamp is stale.
 */
export async function verifySignature<T = unknown>(secret: string, headers: Headers_, rawBody: string, toleranceMs = 5 * 60_000): Promise<T> {
  const ts = header(headers, 'x-timestamp');
  const sig = header(headers, 'x-signature');
  if (!ts || !sig) throw new SlotziError('BAD_SIGNATURE', 'missing X-Timestamp or X-Signature', 401);
  if (Math.abs(Date.now() - Number(ts)) > toleranceMs) throw new SlotziError('BAD_SIGNATURE', 'stale timestamp', 401);
  if (!same(await hmac(secret, `${ts}.${rawBody}`), sig)) throw new SlotziError('BAD_SIGNATURE', 'signature does not match', 401);
  return JSON.parse(rawBody) as T;
}

/** Verify and parse a webhook delivery. Use event.id to ignore a delivery you already processed. */
export const verifyWebhook = <T = Record<string, unknown>>(secret: string, headers: Headers_, rawBody: string, toleranceMs?: number) =>
  verifySignature<WebhookEvent<T>>(secret, headers, rawBody, toleranceMs);

/** A seamless-wallet call from Slotzi to your /balance, /debit, /credit or /rollback endpoint. */
export interface WalletRequest { txId?: string; roundId?: string; gameId?: string; sessionId?: string; playerId: string; currency: string; amount?: Micros; type?: 'bet' | 'win' | 'rollback'; refTxId?: string; promo?: Promo }
/** Verify and parse a seamless-wallet call. Answer `{ balance }` (micros) or `{ error: 'INSUFFICIENT_FUNDS' }`. */
export const verifyWalletRequest = (secret: string, headers: Headers_, rawBody: string, toleranceMs?: number) => verifySignature<WalletRequest>(secret, headers, rawBody, toleranceMs);

// ------------------------------------------------------------------ client

/** a pack on sale, with every prize it can hold */
export interface Pack {
  id: string; name: string; label: string; blurb: string; art: string; color: string; price: Micros; currency: string; rtp: number; top: Micros; sellBack: number;
  prizes: { id: string; gameId: string; gameName: string; kind: 'spins' | 'bonus'; mode: string; count: number; bet: Micros; value: Micros; chance: number; tier: number; title: string }[];
}

/** one opened pack: the prize, its value and the fairness data */
export interface PackPrize {
  id: string; packId: string; packName: string; gameId: string; title: string; tier: number; chance: number; currency: string; value: Micros; sellValue: Micros;
  status: 'unclaimed' | 'redeemed' | 'sold';
  prize: { id: string; gameId: string; kind: 'spins' | 'bonus'; mode: string; count: number; bet: Micros };
  serverSeed: string; serverSeedHash: string; clientSeed: string; nonce: number; ticket: number; createdAt: number;
}

export class SlotziClient {
  private base: string;
  private f: typeof fetch;

  constructor(private o: SlotziOptions) {
    if (!o.baseUrl || !o.operatorId || !o.secret) throw new Error('SlotziClient needs baseUrl, operatorId and secret');
    this.base = o.baseUrl.replace(/\/+$/, '');
    this.f = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  }

  /** Any signed call. GET/DELETE sign the path and query; POST/PUT sign the JSON body. */
  async request<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, opts: { query?: Record<string, string | number | undefined>; body?: unknown } = {}): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== '') qs.set(k, String(v));
    const q = qs.toString();
    const target = path + (q ? `?${q}` : '');
    const bodyless = method === 'GET' || method === 'DELETE';
    const payload = bodyless ? target : JSON.stringify(opts.body ?? {});
    const ts = String(Date.now());
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), this.o.timeoutMs ?? 15_000);
    let res: Response;
    try {
      res = await this.f(this.base + target, {
        method,
        headers: { 'content-type': 'application/json', 'x-operator-id': this.o.operatorId, 'x-timestamp': ts, 'x-signature': await hmac(this.o.secret, `${ts}.${payload}`) },
        body: bodyless ? undefined : payload,
        signal: ctl.signal,
      });
    } catch (e) {
      throw new SlotziError('NETWORK', e instanceof Error ? e.message : String(e), 0);
    } finally {
      clearTimeout(timer);
    }
    const out = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    if (!res.ok || out.error) throw new SlotziError(out.error ?? `HTTP_${res.status}`, out.message ?? out.error ?? res.statusText, res.status);
    return out as T;
  }

  /** Launch games. */
  readonly sessions = {
    create: (input: { playerId: string; gameId: string; currency: string; mode?: PlayMode; lobbyUrl?: string; country?: string }) => this.request<Session>('POST', '/v1/sessions', { body: input }),
  };

  readonly games = {
    list: async () => (await this.request<{ games: Game[] }>('GET', '/v1/games')).games,
  };

  /** The maths: each game's PAR sheet, the same as the back office's PAR library. */
  readonly par = {
    /** one line per game and mode: declared and exact RTP, hit rate, volatility, simulation result */
    list: () => this.request<{ generatedAt: string | null; games: { id: string; name: string; kind?: string; maxWinX?: number; modes: { mode: string; declaredRtp?: number; rtp?: number; hitRate?: number; volatility?: string; simulated?: number; pass?: boolean }[] }[] }>('GET', '/v1/par'),
    /** the full sheet for one game, mode by mode */
    get: async (gameId: string) => (await this.request<{ par: Record<string, unknown> & { id: string; name: string; modes: unknown[] } }>('GET', `/v1/games/${encodeURIComponent(gameId)}/par`)).par,
  };

  readonly rounds = {
    /** a round, a replay link and its provably fair check */
    get: (roundId: string) => this.request<{ round: Round; replayUrl: string; verify: { ok: boolean; reason?: string } }>('GET', `/v1/rounds/${encodeURIComponent(roundId)}`),
    forPlayer: async (playerId: string, limit = 50) => (await this.request<{ rounds: Round[] }>('GET', `/v1/players/${encodeURIComponent(playerId)}/rounds`, { query: { limit } })).rounds,
  };

  readonly reports = {
    daily: async (from: string, to: string) => (await this.request<{ rows: DailyRow[] }>('GET', '/v1/reports/daily', { query: { from, to } })).rows,
  };

  /** The live feed of money movements. Keep `next` and call again. */
  readonly settlements = {
    since: (after = 0, limit = 500) => this.request<{ settlements: Settlement[]; next: number; more: boolean }>('GET', '/v1/settlements', { query: { after, limit } }),
    /**
     * Every settlement after `after`, page by page.
     *   for await (const s of slotzi.settlements.stream(cursor)) { …; cursor = s.seq }
     */
    stream: (after = 0, limit = 500): AsyncIterable<Settlement> => {
      const self = this;
      return {
        async *[Symbol.asyncIterator]() {
          let cursor = after;
          for (;;) {
            const page = await self.settlements.since(cursor, limit);
            yield* page.settlements;
            cursor = page.next;
            if (!page.more) return;
          }
        },
      };
    },
  };

  readonly transactions = {
    /** every transaction of a UTC day, all pages */
    forDay: async (day: string) => {
      const all: Transaction[] = [];
      for (let offset: number | null = 0; offset !== null; ) {
        const page: { transactions: Transaction[]; next: number | null } = await this.request('GET', '/v1/transactions', { query: { day, offset, limit: 5000 } });
        all.push(...page.transactions);
        offset = page.next;
      }
      return all;
    },
  };

  readonly reconciliation = {
    send: (day: string, transactions: { txId: string; type?: string; amount: Micros; currency?: string }[]) =>
      this.request<{ status: string; diffs: ReconDiff[]; totals: Record<string, Totals>; theirTotals?: Record<string, Totals> }>('POST', '/v1/reconciliation', { body: { day, transactions } }),
    get: (day: string) => this.request<{ status: string; totals: Record<string, Totals>; pending: number; unfinished: number; diffs: ReconDiff[]; runAt: number }>('GET', '/v1/reconciliation', { query: { day } }),
  };

  readonly freeRounds = {
    grant: async (input: GrantInput) => (await this.request<{ grant: FreeRoundGrant }>('POST', '/v1/freerounds', { body: input })).grant,
    list: async (filter: { playerId?: string; campaignId?: string; status?: FreeRoundGrant['status'] } = {}) => (await this.request<{ grants: FreeRoundGrant[] }>('GET', '/v1/freerounds', { query: filter })).grants,
    cancel: async (grantId: string) => (await this.request<{ grant: FreeRoundGrant }>('DELETE', `/v1/freerounds/${encodeURIComponent(grantId)}`)).grant,
  };

  readonly packs = {
    list: async (currency: string) => (await this.request<{ packs: Pack[] }>('GET', '/v1/packs', { query: { currency } })).packs,
    /** charge the player in your wallet first */
    open: async (packId: string, input: { playerId: string; currency: string; qty?: number }) => (await this.request<{ opens: PackPrize[] }>('POST', `/v1/packs/${encodeURIComponent(packId)}/open`, { body: input })).opens,
    redeem: async (openId: string, playerId: string) => this.request<{ gameId: string; grant: FreeRoundGrant }>('POST', `/v1/packs/prizes/${encodeURIComponent(openId)}/redeem`, { body: { playerId } }),
    /** then credit the returned amount to the player */
    sell: async (openId: string, playerId: string) => (await this.request<{ amount: Micros }>('POST', `/v1/packs/prizes/${encodeURIComponent(openId)}/sell`, { body: { playerId } })).amount,
  };

  readonly webhook = {
    get: async () => (await this.request<{ webhook: Webhook | null }>('GET', '/v1/webhook')).webhook,
    set: async (url: string, events: (WebhookEventName | '*')[] = ['*']) => (await this.request<{ webhook: Webhook | null }>('PUT', '/v1/webhook', { body: { url, events } })).webhook,
    test: async () => (await this.request<{ delivery: Delivery }>('POST', '/v1/webhook/test', { body: {} })).delivery,
    deliveries: async (limit = 100) => (await this.request<{ deliveries: Delivery[] }>('GET', '/v1/webhook/deliveries', { query: { limit } })).deliveries,
    resend: async (deliveryId: string) => (await this.request<{ delivery: Delivery }>('POST', `/v1/webhook/deliveries/${encodeURIComponent(deliveryId)}/resend`, { body: {} })).delivery,
  };
}
