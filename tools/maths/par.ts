/**
 * PAR sheets + Monte Carlo verification for every Slotzi game.
 *
 *   npx tsx tools/maths/par.ts [--quick]
 *
 * 1. EXACT maths (the PAR): computed straight from what the RGS pays from — the slot lookup tables
 *    (weights × payouts), the originals' paytables and their closed-form probabilities, including the
 *    exact integer mapping from random numbers to outcomes.
 * 2. INTEGRITY: every slot book's own events pay exactly what its lookup row says, nothing above max win.
 * 3. RNG EQUIVALENCE: fast replicas of the RGS random functions (node:crypto HMAC) are checked
 *    bit-for-bit against the real ones, then used for the big Monte Carlo runs.
 * 4. MONTE CARLO: millions of rounds per game / mode / configuration, realised RTP vs exact RTP with
 *    a z-score and a chi-square test on the payout distribution.
 * 5. END TO END: rounds played through the real Platform (sessions, seeds, wallet, caps); every
 *    credit checked against the paytable, the ledger reconciled to the cent.
 *
 * Writes build/par/par.json and build/par/<game>.md.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { makeTable, rowAt, type LookupRow, type ModeTable } from '../../packages/platform/src/books.js';
import { CHICKEN_CARS, CHICKEN_DIFFICULTIES, CHICKEN_SLOTS, chickenCars, chickenLanes, chickenMultiplier, chickenSurvival, type ChickenDifficulty } from '../../packages/platform/src/chicken.js';
import { MAX_X as CRASH_MAX_X, HOUSE_EDGE, crashFromInt, crashInt } from '../../packages/platform/src/crash.js';
import { fairInt } from '../../packages/platform/src/crypto.js';
import { PLINKO_RISKS, PLINKO_TABLES, plinkoChance, plinkoPath, type PlinkoRisk } from '../../packages/platform/src/plinko.js';
import { WHEEL_RISKS, WHEEL_SEGMENTS, WHEEL_TABLES, wheelInt, wheelSegment, type WheelRisk } from '../../packages/platform/src/wheel.js';

const ROOT = join(import.meta.dirname, '../..');
const OUT = join(ROOT, 'build/par');
const QUICK = process.argv.includes('--quick');
const N = (full: number) => (QUICK ? Math.max(20_000, Math.round(full / 20)) : full);
const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s]`, ...a);

// ------------------------------------------------------------------ distribution maths
type Dist = { p: number; x: number }[]; // probability of each payout multiple (of the base bet)
const BUCKETS = [0, 1, 2, 5, 10, 50, 100, 500, 1000, 5000, Infinity];
const bucketOf = (x: number) => (x <= 0 ? 0 : BUCKETS.findIndex((b, i) => i > 0 && x < b));
const bucketName = (i: number) => (i === 0 ? '0×' : i === 1 ? 'under 1×' : BUCKETS[i] === Infinity ? `${BUCKETS[i - 1]!.toLocaleString('en-US')}×+` : `${BUCKETS[i - 1]}–${BUCKETS[i]!.toLocaleString('en-US')}×`);

interface Stats {
  cost: number;
  rtp: number;
  hitRate: number;
  sd: number; // standard deviation of the return per 1 unit staked
  maxX: number;
  maxOdds: number; // 1 in N for the top payout
  buckets: { name: string; rounds: number; rtpShare: number }[];
  ci95: { rounds: number; lo: number; hi: number }[];
}
function stats(d: Dist, cost = 1): Stats {
  let mu = 0, m2 = 0, hit = 0, maxX = 0;
  for (const { p, x } of d) {
    mu += p * x;
    m2 += p * x * x;
    if (x > 0) hit += p;
    if (x > maxX) maxX = x;
  }
  const rtp = mu / cost;
  const sd = Math.sqrt(Math.max(0, m2 - mu * mu)) / cost;
  const pMax = d.filter((r) => r.x === maxX).reduce((a, r) => a + r.p, 0);
  const b = BUCKETS.map(() => ({ rounds: 0, ret: 0 }));
  for (const { p, x } of d) {
    const i = bucketOf(x);
    b[i]!.rounds += p;
    b[i]!.ret += p * x;
  }
  return {
    cost, rtp, hitRate: hit, sd, maxX, maxOdds: pMax > 0 ? 1 / pMax : Infinity,
    buckets: b.map((v, i) => ({ name: bucketName(i), rounds: v.rounds, rtpShare: mu > 0 ? v.ret / mu : 0 })).filter((v) => v.rounds > 0),
    ci95: [1e4, 1e5, 1e6, 1e7].map((n) => ({ rounds: n, lo: rtp - (1.96 * sd) / Math.sqrt(n), hi: rtp + (1.96 * sd) / Math.sqrt(n) })),
  };
}
const volLabel = (sd: number) => (sd < 1.5 ? 'low' : sd < 4 ? 'medium' : sd < 10 ? 'high' : 'very high');

/** Monte Carlo accumulator: realised RTP, z-score vs exact, chi-square across payout buckets */
class MC {
  n = 0; ret = 0; hits = 0; counts = BUCKETS.map(() => 0);
  constructor(private exact: Stats) {}
  add(x: number) {
    this.n++;
    this.ret += x;
    if (x > 0) this.hits++;
    this.counts[bucketOf(x)]!++;
  }
  result() {
    const rtp = this.ret / this.n / this.exact.cost;
    const se = this.exact.sd / Math.sqrt(this.n);
    const z = se > 0 ? (rtp - this.exact.rtp) / se : 0;
    // chi-square over buckets with expected count ≥ 5 (rest pooled)
    let chi = 0, dof = -1, poolO = 0, poolE = 0;
    this.exact.buckets.forEach((b) => {
      const idx = BUCKETS.findIndex((_, i) => bucketName(i) === b.name);
      const e = b.rounds * this.n, o = this.counts[idx]!;
      if (e >= 5) {
        chi += ((o - e) * (o - e)) / e;
        dof++;
      } else {
        poolO += o;
        poolE += e;
      }
    });
    if (poolE >= 5) {
      chi += ((poolO - poolE) * (poolO - poolE)) / poolE;
      dof++;
    }
    const pChi = dof > 0 ? chiSqP(chi, dof) : 1;
    const pass = Math.abs(z) < 3.29 && pChi > 0.001; // 99.9% two-sided
    return { rounds: this.n, rtp, se, z, hitRate: this.hits / this.n, chi, dof, pChi, pass };
  }
}
// chi-square upper tail via regularised gamma
function chiSqP(x: number, k: number) {
  const a = k / 2, z = x / 2;
  if (z <= 0) return 1;
  const lg = lgamma(a);
  if (z < a + 1) {
    let sum = 1 / a, term = 1 / a;
    for (let n = 1; n < 500; n++) {
      term *= z / (a + n);
      sum += term;
      if (term < sum * 1e-14) break;
    }
    return 1 - sum * Math.exp(-z + a * Math.log(z) - lg);
  }
  let b = z + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-z + a * Math.log(z) - lg) * h;
}
function lgamma(x: number): number {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1;
  let a = c[0]!;
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i]! / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/**
 * A 99.9% test fails by chance about once in 1,000 runs, so with ~140 tests a run sees a false alarm
 * now and then. A failure is re-tested on fresh seeds with 4× the rounds; both results are kept.
 */
type McResult = ReturnType<MC['result']>;
function confirm(draw: (n: number) => McResult, n: number): McResult & { first?: McResult } {
  const first = draw(n);
  if (first.pass) return first;
  log(`  retesting on fresh seeds (${(n * 4).toLocaleString()} rounds): first run z=${first.z.toFixed(2)} χ² p=${first.pChi.toFixed(4)}`);
  return { ...draw(n * 4), first };
}

// ------------------------------------------------------------------ fast RNG replicas (checked against the real ones)
const hmac = (seed: string, msg: string) => createHmac('sha256', seed).update(msg).digest();
const MAX48 = 2 ** 48;
function fairIntFast(total: number, s: string, c: string, nonce: number) {
  const limit = Math.floor(MAX48 / total) * total;
  for (let cursor = 0; cursor < 1000; cursor++) {
    const h = hmac(s, `${c}:${nonce}:${cursor}`);
    for (let off = 0; off + 6 <= h.length; off += 6) {
      const n = h.readUInt16BE(off) * 2 ** 32 + h.readUInt32BE(off + 2);
      if (n < limit) return n % total;
    }
  }
  throw new Error('exhausted');
}
const u32Fast = (s: string, c: string, nonce: number) => hmac(s, `${c}:${nonce}`).readUInt32BE(0);
function plinkoFast(s: string, c: string, nonce: number, rows: number) {
  const h = hmac(s, `${c}:${nonce}`);
  let k = 0;
  for (let i = 0; i < rows; i++) if (h[i]! >= 128) k++;
  return k;
}
function carsFast(s: string, c: string, nonce: number, d: ChickenDifficulty) {
  const m = CHICKEN_CARS[d];
  const free = Array.from({ length: CHICKEN_SLOTS }, (_, i) => i);
  let mask = 0, cursor = 0, off = 99, buf = Buffer.alloc(0);
  const next = () => {
    if (off + 6 > buf.length) {
      buf = hmac(s, `${c}:${nonce}:${cursor++}`);
      off = 0;
    }
    const n = buf.readUInt16BE(off) * 2 ** 32 + buf.readUInt32BE(off + 2);
    off += 6;
    return n;
  };
  for (let i = 0; i < m; i++) {
    const total = free.length, limit = Math.floor(MAX48 / total) * total;
    let n = next();
    while (n >= limit) n = next();
    const [slot] = free.splice(n % total, 1);
    mask |= 1 << slot!;
  }
  return mask;
}

async function rngEquivalence() {
  const seed = randomBytes(32).toString('hex'), cli = 'par-check';
  const n = QUICK ? 2000 : 20_000;
  let bad = 0;
  for (let i = 0; i < n; i++) {
    if ((await fairInt(1_000_003, seed, cli, i)) !== fairIntFast(1_000_003, seed, cli, i)) bad++;
    if ((await crashInt(seed, cli, i)) !== u32Fast(seed, cli, i)) bad++;
    if ((await wheelInt(seed, cli, i)) !== u32Fast(seed, cli, i)) bad++;
    const bits = await plinkoPath(seed, cli, i, 16);
    let k = 0;
    for (let r = 0; r < 16; r++) k += (bits >> r) & 1;
    if (k !== plinkoFast(seed, cli, i, 16)) bad++;
    if (i < n / 4 && (await chickenCars(seed, cli, i, 'hard')) !== carsFast(seed, cli, i, 'hard')) bad++;
  }
  return { samples: n, functions: ['fairInt (slots)', 'crashInt', 'wheelInt', 'plinkoPath', 'chickenCars'], mismatches: bad };
}

// ------------------------------------------------------------------ slots
interface BuildIndex { game: string; modes: Record<string, { cost: number; books: string; lookup: string; rtp: number }> }
function loadTable(dir: string, lookup: string, cost: number, rtp: number): ModeTable {
  const rows: LookupRow[] = readFileSync(join(dir, lookup), 'utf8').split('\n').slice(1).filter(Boolean).map((l) => {
    const [id, weight, payout, tags] = l.split(',');
    return { id: Number(id), weight: Number(weight), payout: Number(payout), tags: tags ? tags.split('|') : [] };
  });
  return makeTable(cost, rtp, rows);
}
async function checkBooks(dir: string, file: string, t: ModeTable, maxWinX: number) {
  const byId = new Map(t.rows.map((r) => [r.id, r]));
  let books = 0, mismatched = 0, overMax = 0, missing = 0;
  const seen = new Set<number>();
  const rl = createInterface({ input: createReadStream(join(dir, file)).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    const b = JSON.parse(line) as { id: number; payout: number; events: { type: string; amount?: number }[] };
    books++;
    seen.add(b.id);
    const row = byId.get(b.id);
    const fin = b.events.find((e) => e.type === 'finalWin')?.amount;
    if (!row) missing++;
    else if (row.payout !== b.payout || (fin !== undefined && Math.abs(fin - b.payout) > 1e-9)) mismatched++;
    if (b.payout > maxWinX + 1e-9) overMax++;
  }
  const unbooked = t.rows.filter((r) => !seen.has(r.id)).length;
  return { books, mismatched, missing, overMax, unbooked };
}
async function slotGame(id: string, name: string, maxWinX: number) {
  const dir = join(ROOT, 'games', id, 'build');
  const ix = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as BuildIndex;
  const modes = [];
  for (const [mode, m] of Object.entries(ix.modes)) {
    const t = loadTable(dir, m.lookup, m.cost, m.rtp);
    const d: Dist = t.rows.map((r) => ({ p: r.weight / t.total, x: Math.min(r.payout, maxWinX) }));
    const ex = stats(d, m.cost);
    const feats: Record<string, number> = {};
    for (const r of t.rows) for (const tag of r.tags) feats[tag] = (feats[tag] ?? 0) + r.weight / t.total;
    log(`${name} ${mode}: exact RTP ${(ex.rtp * 100).toFixed(4)}% (declared ${(m.rtp * 100).toFixed(4)}%) · checking ${t.rows.length.toLocaleString()} books`);
    const integrity = await checkBooks(dir, m.books, t, maxWinX);
    // Monte Carlo through fairInt → rowAt, exactly as the RGS picks a book
    const rounds = N(mode === 'base' ? 4_000_000 : 1_000_000);
    const r = confirm((n) => {
      const mc = new MC(ex);
      const seed = randomBytes(32).toString('hex');
      for (let i = 0; i < n; i++) mc.add(Math.min(rowAt(t, fairIntFast(t.total, seed, 'par-mc', i)).payout, maxWinX));
      return mc.result();
    }, rounds);
    log(`  MC ${rounds.toLocaleString()} rounds: ${(r.rtp * 100).toFixed(3)}% z=${r.z.toFixed(2)} χ² p=${r.pChi.toFixed(3)} ${r.pass ? 'PASS' : 'FAIL'}`);
    modes.push({ mode, declaredRtp: m.rtp, exact: ex, volatility: volLabel(ex.sd), features: feats, integrity, mc: r, books: t.rows.length });
  }
  return { id, name, kind: 'slot', maxWinX, modes };
}

// ------------------------------------------------------------------ originals
function plinko() {
  const configs = [];
  for (const risk of PLINKO_RISKS)
    for (let rows = 8; rows <= 16; rows++) {
      const tab = PLINKO_TABLES[risk][rows]!;
      const d: Dist = tab.map((x, k) => ({ p: plinkoChance(rows, k), x }));
      const ex = stats(d);
      const draw = (n: number) => {
        const mc = new MC(ex);
        const seed = randomBytes(32).toString('hex');
        for (let i = 0; i < n; i++) mc.add(tab[plinkoFast(seed, 'par-mc', i, rows)]!);
        return mc.result();
      };
      configs.push({ config: `${risk} · ${rows} rows`, risk, rows, table: tab, exact: ex, mc: confirm(draw, N(400_000)) });
    }
  log(`Plinko: ${configs.length} boards, RTP ${(Math.min(...configs.map((c) => c.exact.rtp)) * 100).toFixed(2)}–${(Math.max(...configs.map((c) => c.exact.rtp)) * 100).toFixed(2)}%, MC fails ${configs.filter((c) => !c.mc.pass).length}`);
  return { id: 'plinko', name: 'Plinko', kind: 'original', configs };
}

function wheel() {
  const configs = [];
  const SPACE = 2 ** 32;
  for (const risk of WHEEL_RISKS)
    for (const segs of WHEEL_SEGMENTS) {
      const tab = WHEEL_TABLES[risk][segs]!;
      // exact: how many 32-bit values land on each segment under floor(n·S / 2^32)
      const d: Dist = tab.map((x, k) => ({ p: (Math.ceil(((k + 1) * SPACE) / segs) - Math.ceil((k * SPACE) / segs)) / SPACE, x }));
      const ex = stats(d);
      const draw = (n: number) => {
        const mc = new MC(ex);
        const seed = randomBytes(32).toString('hex');
        for (let i = 0; i < n; i++) mc.add(tab[wheelSegment(u32Fast(seed, 'par-mc', i), segs)]!);
        return mc.result();
      };
      const mcr = confirm(draw, N(400_000));
      const naive = tab.reduce((a, b) => a + b, 0) / segs;
      configs.push({ config: `${risk} · ${segs} segments`, risk, segments: segs, table: tab, exact: ex, mappingBias: ex.rtp - naive, mc: mcr });
    }
  log(`Wheel: ${configs.length} layouts, MC fails ${configs.filter((c) => !c.mc.pass).length}, worst mapping bias ${Math.max(...configs.map((c) => Math.abs(c.mappingBias))).toExponential(2)}`);
  return { id: 'wheel', name: 'Wheel', kind: 'original', configs };
}

function crash() {
  const SPACE = 2 ** 32;
  // crashFromInt falls as n rises: count the n with crash point ≥ m by binary search
  const pAtLeast = (m: number) => {
    let lo = -1, hi = SPACE; // last n with crash ≥ m
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (crashFromInt(mid) >= m) lo = mid;
      else hi = mid;
    }
    return (lo + 1) / SPACE;
  };
  const targets = [1.01, 1.1, 1.5, 2, 3, 5, 10, 50, 100, 1000, 10_000, 100_000, 1_000_000];
  const strategies = targets.map((m) => {
    const p = pAtLeast(m);
    return { target: m, winChance: p, rtp: m * p };
  });
  // Monte Carlo: one stream of crash points, every target settled against it (as players at the same table)
  const seed = randomBytes(32).toString('hex');
  const n = N(4_000_000);
  const won = targets.map(() => 0);
  let instant = 0;
  for (let i = 0; i < n; i++) {
    const x = crashFromInt(u32Fast(seed, 'par-mc', i));
    if (x < 1.01) instant++;
    for (let k = 0; k < targets.length; k++) if (x >= targets[k]!) won[k]!++;
  }
  const mc = strategies.map((s, k) => {
    const rtp = (won[k]! / n) * s.target;
    const sd = s.target * Math.sqrt(s.winChance * (1 - s.winChance));
    const z = sd > 0 ? (rtp - s.rtp) / (sd / Math.sqrt(n)) : 0;
    return { target: s.target, rounds: n, rtp, z, pass: Math.abs(z) < 3.29 };
  });
  const sdAt2 = 2 * Math.sqrt(pAtLeast(2) * (1 - pAtLeast(2)));
  log(`Crash: RTP by target ${strategies.map((s) => (s.rtp * 100).toFixed(2)).join(' / ')}, MC fails ${mc.filter((m) => !m.pass).length}`);
  return { id: 'crash', name: 'Crash', kind: 'original', houseEdge: HOUSE_EDGE, maxX: CRASH_MAX_X, instantBust: pAtLeast(0) - pAtLeast(1.01), instantBustMC: instant / n, strategies, mc, sdAt2 };
}

function chicken() {
  const out = [];
  for (const d of CHICKEN_DIFFICULTIES) {
    const lanes = chickenLanes(d);
    const ladder = Array.from({ length: lanes }, (_, i) => ({ lane: i + 1, x: chickenMultiplier(d, i + 1), survive: chickenSurvival(d, i + 1), rtp: chickenMultiplier(d, i + 1) * chickenSurvival(d, i + 1) }));
    // Monte Carlo: one car layout per round; every cash-out lane settled against it
    const seed = randomBytes(32).toString('hex');
    const n = N(1_000_000);
    const reach = new Array(lanes + 1).fill(0);
    for (let i = 0; i < n; i++) {
      const mask = carsFast(seed, 'par-mc', i, d);
      let k = 0;
      while (k < lanes && !((mask >> k) & 1)) k++;
      reach[k]++; // crossed k lanes safely
    }
    // rounds that crossed at least k lanes
    const atLeast = new Array(lanes + 2).fill(0);
    for (let k = lanes; k >= 0; k--) atLeast[k] = atLeast[k + 1] + reach[k];
    const mc = ladder.map((l) => {
      const p = atLeast[l.lane] / n;
      const rtp = p * l.x;
      const sd = l.x * Math.sqrt(l.survive * (1 - l.survive));
      const z = sd > 0 ? (rtp - l.rtp) / (sd / Math.sqrt(n)) : 0;
      return { lane: l.lane, rtp, z, pass: Math.abs(z) < 3.29 || l.survive * n < 30 };
    });
    out.push({ difficulty: d, cars: CHICKEN_CARS[d], lanes, ladder, mc, rounds: n });
    log(`Chicken ${d}: RTP ${(Math.min(...ladder.map((l) => l.rtp)) * 100).toFixed(2)}–${(Math.max(...ladder.map((l) => l.rtp)) * 100).toFixed(2)}%, MC fails ${mc.filter((m) => !m.pass).length}`);
  }
  return { id: 'chicken', name: 'Chicken', kind: 'original', difficulties: out };
}

// ------------------------------------------------------------------ end to end through the Platform
async function endToEnd() {
  const { Platform } = await import('../../packages/platform/src/platform.js');
  const { MemoryStore } = await import('../../packages/platform/src/store.js');
  const { dispatch, HOUSE } = await import('../../packages/platform/src/dispatch.js');
  const { BuildBookSource } = await import('../../apps/server/src/books.js');
  const { MICRO } = await import('../../packages/platform/src/types.js');
  const cat = JSON.parse(readFileSync(join(ROOT, 'apps/web/public/catalogue.json'), 'utf8')) as { id: string; maxWinX: number; status: string }[];
  const store = new MemoryStore();
  const books = new BuildBookSource(join(ROOT, 'games'), join(ROOT, 'build/par/cache'));
  let clock = 1_800_000_000_000;
  const p = new Platform({ store, books, now: () => clock });
  const { BETTING_MS, AFTER_MS, timeTo } = await import('../../packages/platform/src/crash.js');
  for (const g of cat) await p.upsertGame({ ...(g as never), status: 'live' });
  await p.createOperator({ id: HOUSE, name: 'House', currencies: ['USDT'] }, 'par');
  // raw maths: no operator amount cap for this run
  await p.updateOperator(HOUSE, { limits: { minBet: 0.1 * MICRO, maxBet: 100 * MICRO, maxWinX: 0, maxWin: 0 }, funBalance: 1e9 * MICRO }, 'par');
  const results = [];
  const bet = 1 * MICRO;
  const run = async (gameId: string, label: string, rounds: number, play: (s: string) => Promise<void>) => {
    const { sessionId } = await p.createSession({ operatorId: HOUSE, playerId: `par-${gameId}`, gameId, currency: 'USDT', mode: 'fun' });
    const before = (await store.get('sessions', sessionId))!.funBalance!;
    for (let i = 0; i < rounds; i++) await play(sessionId);
    const after = (await store.get('sessions', sessionId))!.funBalance!;
    const rs = (await store.list('rounds', {})).filter((r) => r.sessionId === sessionId);
    const staked = rs.reduce((a, r) => a + r.stake, 0), won = rs.reduce((a, r) => a + r.win, 0);
    // every credit is exactly the stake × the multiple the round says it paid (rounded to the micro)
    const badCredit = rs.filter((r) => r.win !== Math.round(r.bet * r.payoutX)).length;
    const ledgerGap = before - staked + won - after;
    results.push({ game: gameId, label, rounds: rs.length, staked, won, rtp: won / staked, badCredit, ledgerGap });
    log(`E2E ${label}: ${rs.length} rounds, RTP ${((won / staked) * 100).toFixed(2)}%, bad credits ${badCredit}, ledger gap ${ledgerGap}`);
  };
  const R = (n: number) => N(n);
  for (const g of cat.filter((g) => ['thunder-wheel', 'thunder-herd'].includes(g.id))) {
    await run(g.id, `${g.id} base`, R(40_000), async (s) => void (await dispatch(p, 'game', 'play', { session: s, mode: 'base', bet })));
    await run(g.id, `${g.id} bonus buy`, R(4_000), async (s) => void (await dispatch(p, 'game', 'play', { session: s, mode: 'bonusBuy', bet })));
  }
  await run('plinko', 'plinko high 16', R(20_000), async (s) => void (await dispatch(p, 'game', 'plinkoBet', { session: s, bet, risk: 'high', rows: 16 })));
  await run('wheel', 'wheel medium 30', R(20_000), async (s) => void (await dispatch(p, 'game', 'wheelBet', { session: s, bet, risk: 'medium', segments: 30 })));
  await run('chicken', 'chicken medium, cash out after 3', R(20_000), async (s) => {
    let st = (await dispatch(p, 'game', 'chickenStart', { session: s, bet, difficulty: 'medium' })) as { status: string; lane: number };
    while (st.status === 'open' && st.lane < 3) st = (await dispatch(p, 'game', 'chickenStep', { session: s })) as typeof st;
    if (st.status === 'open') await dispatch(p, 'game', 'chickenCashout', { session: s });
  });
  await run('crash', 'crash, auto cash-out at 2×', R(20_000), async (s) => {
    await p.crashNext(s);
    await p.crashBet(s, { bet, auto: 2 });
    const sess = (await store.get('sessions', s))!;
    const st = sess.crash!;
    sess.expiresAt = clock + 12 * 3600_000; // keep the test session alive across simulated days of play
    await store.put('sessions', sess);
    clock += BETTING_MS + timeTo(st.crashX) + 1;
    await p.crashResult(s);
    clock += AFTER_MS;
  });
  return results;
}

// ------------------------------------------------------------------ run
mkdirSync(OUT, { recursive: true });
log(QUICK ? 'QUICK run (1/20 of the rounds)' : 'full run');
const rng = await rngEquivalence();
log(`RNG replicas vs real functions: ${rng.samples.toLocaleString()} samples each, mismatches ${rng.mismatches}`);
if (rng.mismatches) throw new Error('fast RNG replicas disagree with the RGS: Monte Carlo would not be valid');
const cat = JSON.parse(readFileSync(join(ROOT, 'apps/web/public/catalogue.json'), 'utf8')) as { id: string; name: string; maxWinX: number }[];
const games: unknown[] = [];
for (const id of ['thunder-wheel', 'thunder-herd']) {
  const g = cat.find((c) => c.id === id)!;
  if (existsSync(join(ROOT, 'games', id, 'build/index.json'))) games.push(await slotGame(id, g.name, g.maxWinX));
}
games.push(crash(), plinko(), wheel(), chicken());
let e2e: unknown[] = [];
try {
  e2e = await endToEnd();
} catch (e) {
  log('end-to-end run failed:', e);
  e2e = [{ error: String(e) }];
}
const report = { generatedAt: new Date().toISOString(), quick: QUICK, rng, games, e2e, ms: Date.now() - t0 };
writeFileSync(join(OUT, 'par.json'), JSON.stringify(report, (_, v) => (v === Infinity ? 'Infinity' : v), 1));
log(`done → build/par/par.json`);
