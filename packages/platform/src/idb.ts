import { matches, sortPage, SORT_KEY, type ListQuery, type Store } from './store.js';
import type { Coll, Collections } from './types.js';

const COLLS: Coll[] = ['operators', 'games', 'players', 'sessions', 'seeds', 'rounds', 'txs', 'accounts', 'stats', 'admins', 'adminSessions', 'audit', 'settings', 'ledger', 'heads', 'recons', 'freeRounds', 'hooks', 'packs', 'packOpens', 'tourEntries', 'events', 'profiles', 'payments', 'rains', 'creds', 'devices', 'messages', 'alerts', 'raffles', 'raffleEntries'];
/**
 * Collections added after games shipped live in a second database. Every game page carries its own copy of
 * this store and opens the main database at version 4; raising that version would lock the shipped games out
 * (a page can't open a database at a lower version than it has). So the main database stays at 4, and new
 * collections go here, which only the pages that know about them ever open.
 */
const SIDE: Coll[] = ['tourEntries'];
/** the CRM's event stream and player profiles: a third database, for the same reason (no version bumps on the others) */
const CRM: Coll[] = ['events', 'profiles'];
/** payments (deposits on their way): a database of their own, for the same reason */
const PAY: Coll[] = ['payments'];
/** chat rains: their own database too */
const RAIN: Coll[] = ['rains'];
/** passkeys and devices seen: their own database too */
const SEC: Coll[] = ['creds', 'devices'];
/** staff messages to players: their own database too */
const MSG: Coll[] = ['messages'];
/** alerts: their own database too */
const ALR: Coll[] = ['alerts'];
/** visitors (landing to playing): their own database too */
const VIS: Coll[] = ['visitors', 'affLogins'];
/** player experience (chat mood, survey answers): their own database too */
const CX: Coll[] = ['cxSignals', 'surveyAnswers'];
/** players asking for cash while no cashier is connected: their own database too */
const CASH: Coll[] = ['cashRequests'];
/** community chat messages: their own database too */
const CHAT: Coll[] = ['chatLines'];
/** the Weekly Raffle: its own database too */
const RAF: Coll[] = ['raffles', 'raffleEntries'];
/** marketing: tracked links, spend and email sends: their own database too */
const MKT: Coll[] = ['links', 'spend', 'mails'];
const MAIN = COLLS.filter((c) => !SIDE.includes(c) && !CRM.includes(c) && !PAY.includes(c) && !RAIN.includes(c) && !SEC.includes(c) && !MSG.includes(c) && !ALR.includes(c) && !VIS.includes(c) && !CX.includes(c) && !CASH.includes(c) && !CHAT.includes(c) && !RAF.includes(c) && !MKT.includes(c));

/**
 * IndexedDB store for the in-browser platform demo. Every page of the demo
 * (lobby, game, back office) shares it, so a spin in the game shows up in the
 * back office. Falls back to memory if IndexedDB is unavailable.
 */
export class IdbStore implements Store {
  readonly kind = 'indexeddb';
  private db!: IDBDatabase;
  private side!: IDBDatabase;
  private crm!: IDBDatabase;
  private pay!: IDBDatabase;
  private rain!: IDBDatabase;
  private sec!: IDBDatabase;
  private msg!: IDBDatabase;
  private alr!: IDBDatabase;
  private vis!: IDBDatabase;
  private cx!: IDBDatabase;
  private cash!: IDBDatabase;
  private chat!: IDBDatabase;
  private raf!: IDBDatabase;
  private mkt!: IDBDatabase;
  private dbFor(c: Coll) {
    return SIDE.includes(c) ? this.side : CRM.includes(c) ? this.crm : PAY.includes(c) ? this.pay : RAIN.includes(c) ? this.rain : SEC.includes(c) ? this.sec : MSG.includes(c) ? this.msg : ALR.includes(c) ? this.alr : VIS.includes(c) ? this.vis : CX.includes(c) ? this.cx : CASH.includes(c) ? this.cash : CHAT.includes(c) ? this.chat : RAF.includes(c) ? this.raf : MKT.includes(c) ? this.mkt : this.db;
  }
  constructor(private name = 'slotmaker-platform') {}

  static async open(name?: string) {
    const s = new IdbStore(name);
    s.db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(s.name, 4);
      r.onupgradeneeded = () => {
        for (const c of MAIN) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.side = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-x`, 1);
      r.onupgradeneeded = () => {
        for (const c of SIDE) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.crm = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-crm`, 1);
      r.onupgradeneeded = () => {
        for (const c of CRM) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.pay = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-pay`, 1);
      r.onupgradeneeded = () => {
        for (const c of PAY) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.sec = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-sec`, 1);
      r.onupgradeneeded = () => {
        for (const c of SEC) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.msg = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-msg`, 1);
      r.onupgradeneeded = () => {
        for (const c of MSG) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.alr = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-alert`, 1);
      r.onupgradeneeded = () => {
        for (const c of ALR) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.vis = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-visit`, 1);
      r.onupgradeneeded = () => {
        for (const c of VIS) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.cx = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-cx`, 1);
      r.onupgradeneeded = () => {
        for (const c of CX) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.mkt = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-marketing`, 1);
      r.onupgradeneeded = () => {
        for (const c of MKT) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.raf = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-raffle`, 1);
      r.onupgradeneeded = () => {
        for (const c of RAF) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.chat = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-chat`, 1);
      r.onupgradeneeded = () => {
        for (const c of CHAT) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.cash = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-cash`, 1);
      r.onupgradeneeded = () => {
        for (const c of CASH) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    s.rain = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(`${s.name}-rain`, 1);
      r.onupgradeneeded = () => {
        for (const c of RAIN) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB blocked'));
    });
    return s;
  }

  private req<T>(c: Coll, mode: IDBTransactionMode, fn: (os: IDBObjectStore) => IDBRequest<T>) {
    return new Promise<T>((res, rej) => {
      const t = this.dbFor(c).transaction(c, mode);
      const r = fn(t.objectStore(c));
      t.oncomplete = () => res(r.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }

  async get<C extends Coll>(c: C, id: string) {
    return (await this.req(c, 'readonly', (os) => os.get(id))) as Collections[C] | undefined;
  }
  async put<C extends Coll>(c: C, v: Collections[C]) {
    await this.req(c, 'readwrite', (os) => os.put(v));
  }
  async del(c: Coll, id: string) {
    await this.req(c, 'readwrite', (os) => os.delete(id));
  }
  async list<C extends Coll>(c: C, q?: ListQuery<Collections[C]>) {
    const all = (await this.req(c, 'readonly', (os) => os.getAll())) as Collections[C][];
    const key = SORT_KEY[c];
    return sortPage(
      all.filter((v) => matches(v, q, key)),
      q,
      key,
    );
  }
  async count(c: Coll, q?: ListQuery<unknown>) {
    if (!q) return this.req(c, 'readonly', (os) => os.count());
    return (await this.list(c, q as never)).length;
  }

  /** bulk load (seeding) in one transaction per collection */
  async load(data: Partial<{ [C in Coll]: Collections[C][] }>) {
    for (const [c, rows] of Object.entries(data) as [Coll, unknown[]][]) {
      if (!Array.isArray(rows) || !COLLS.includes(c)) continue;
      await new Promise<void>((res, rej) => {
        const t = this.dbFor(c).transaction(c, 'readwrite');
        const os = t.objectStore(c);
        for (const r of rows) os.put(r);
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
      });
    }
  }

  async clear() {
    for (const c of COLLS) await this.req(c, 'readwrite', (os) => os.clear());
  }

  /** keep the demo database small: drop the oldest rounds and txs */
  async prune(maxRounds = 20_000, maxEvents = 5_000) {
    const ne = await this.count('events');
    if (ne > maxEvents) for (const e of await this.list('events', { desc: false, limit: ne - maxEvents })) await this.del('events', e.id);
    const n = await this.count('rounds');
    if (n <= maxRounds) return;
    const old = await this.list('rounds', { desc: false, limit: n - maxRounds });
    for (const r of old) {
      await this.del('rounds', r.id);
      for (const s of ['bet', 'win', 'rb']) await this.del('txs', `${r.id}:${s}`);
    }
  }
}
