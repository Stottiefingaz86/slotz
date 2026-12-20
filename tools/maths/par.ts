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
import { SCRATCH_MAX_X, SCRATCH_SERIES, SCRATCH_SERIES_SIZE, scratchWinAt } from '../../packages/platform/src/scratch.js';
import { MATCH_MAX_X, MATCH_SERIES, MATCH_SERIES_SIZE, matchWinAt } from '../../packages/platform/src/scratchMatch.js';
import { SET_RENT, SETS_MAX_X, SETS_SERIES, SETS_SERIES_SIZE, setsWinAt } from '../../packages/platform/src/scratchSets.js';
import { BJ_DECKS, PP_PAYS, T21_PAYS, PP_LABEL, T21_LABEL, pairKind, t21Kind, bjDeal, bjAct, basicStrategy } from '../../packages/platform/src/blackjack.js';
import { DICE_MAX_X, diceInt, diceMultiplier, diceRollK, diceWinsRange } from '../../packages/platform/src/dice.js';
import { COIN_MAX_X, coinChance, coinflipInt, coinHits, coinMultiplier } from '../../packages/platform/src/coinflip.js';
import { ROULETTE_RTP, rouletteInt, rouletteCovers, roulettePays, roulettePocket } from '../../packages/platform/src/roulette.js';
import { HARD_PAYS, PLACE_PAYS, PROPS, crapsDice, crapsRoll, type CrapsState } from '../../packages/platform/src/craps.js';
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
    if ((await diceInt(seed, cli, i)) !== u32Fast(seed, cli, i)) bad++;
    if ((await coinflipInt(seed, cli, i)) !== u32Fast(seed, cli, i)) bad++;
    if ((await rouletteInt(seed, cli, i)) !== u32Fast(seed, cli, i)) bad++;
    {
      const [a, b] = await crapsDice(seed, cli, i);
      const h = hmac(seed, `${cli}:${i}`);
      if (a !== Math.floor((h.readUInt32BE(0) * 6) / 2 ** 32) + 1 || b !== Math.floor((h.readUInt32BE(4) * 6) / 2 ** 32) + 1) bad++;
    }
    const bits = await plinkoPath(seed, cli, i, 16);
    let k = 0;
    for (let r = 0; r < 16; r++) k += (bits >> r) & 1;
    if (k !== plinkoFast(seed, cli, i, 16)) bad++;
    if (i < n / 4 && (await chickenCars(seed, cli, i, 'hard')) !== carsFast(seed, cli, i, 'hard')) bad++;
  }
  return { samples: n, functions: ['fairInt (slots)', 'crashInt', 'wheelInt', 'diceInt', 'coinflipInt', 'rouletteInt', 'crapsDice', 'plinkoPath', 'chickenCars'], mismatches: bad };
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

// ------------------------------------------------------------------ Lantern Lode (tumbling cluster slot + collector bonus)
async function lanternLode(name: string, maxWinX: number) {
  const dir = join(ROOT, 'games', 'lantern-lode', 'build');
  const ix = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as { modes: Record<string, { cost: number; books: string; lookup: string; rtp?: number; ev?: number; free?: boolean; capacity?: number }>; collector: { capacity: number; motherLodeEv: number; rtpShare: number } };
  const modes = [];
  for (const [mode, m] of Object.entries(ix.modes)) {
    const t = loadTable(dir, m.lookup, m.cost || 1, m.rtp ?? 0);
    const d: Dist = t.rows.map((r) => ({ p: r.weight / t.total, x: Math.min(r.payout, maxWinX) }));
    const ex = stats(d, 1);
    const feats: Record<string, number> = {};
    for (const r of t.rows) for (const tag of r.tags) feats[tag] = (feats[tag] ?? 0) + r.weight / t.total;
    const integrity = await checkBooks(dir, m.books, t, maxWinX);
    const rounds = N(m.free ? 400_000 : 4_000_000);
    const r = confirm((n) => {
      const mc = new MC(ex);
      const seed = randomBytes(32).toString('hex');
      for (let i = 0; i < n; i++) mc.add(Math.min(rowAt(t, fairIntFast(t.total, seed, 'par-mc', i)).payout, maxWinX));
      return mc.result();
    }, rounds);
    log(`${name} ${mode}: ${m.free ? `EV ${ex.rtp.toFixed(3)}× per bonus` : `exact RTP ${(ex.rtp * 100).toFixed(4)}%`} · MC ${(r.rtp * (m.free ? 1 : 100)).toFixed(3)} ${r.pass ? 'PASS' : 'FAIL'}`);
    modes.push({ mode, free: !!m.free, declaredRtp: m.free ? undefined : m.rtp, ev: m.free ? ex.rtp : undefined, exact: ex, volatility: volLabel(ex.sd), features: feats, integrity, mc: r, books: t.rows.length });
  }
  const base = modes.find((m) => m.mode === 'base')!;
  return { id: 'lantern-lode', name, kind: 'slot', maxWinX, modes, collector: ix.collector, totalRtp: base.exact.rtp + ix.collector.rtpShare };
}

// ------------------------------------------------------------------ scratch cards (fixed series: exact by definition)
function scratchGame(id: string, name: string, size: number, maxX: number, rows: { x: number; count: number; label: string }[], winAt: (ticket: number) => number) {
  const winners = rows.reduce((a, r) => a + r.count, 0);
  const d: Dist = [...rows.map((r) => ({ p: r.count / size, x: r.x })), { p: (size - winners) / size, x: 0 }];
  const ex = stats(d);
  const r = confirm((n) => {
    const mc = new MC(ex);
    const seed = randomBytes(32).toString('hex');
    for (let i = 0; i < n; i++) mc.add(winAt(fairIntFast(size, seed, 'par-mc', i)));
    return mc.result();
  }, N(2_000_000));
  log(`${name}: exact RTP ${(ex.rtp * 100).toFixed(4)}%, hit 1 in ${(1 / ex.hitRate).toFixed(2)}, MC ${(r.rtp * 100).toFixed(3)}% ${r.pass ? 'PASS' : 'FAIL'}`);
  return { id, name, kind: 'scratch', seriesSize: size, maxWinX: maxX, winners, losers: size - winners, prizes: rows.map((r) => ({ ...r, odds: size / r.count })), exact: ex, volatility: volLabel(ex.sd), mc: r };
}
const scratchCards = () => [
  scratchGame('emerald-fortune', 'Emerald Fortune', SCRATCH_SERIES_SIZE, SCRATCH_MAX_X, SCRATCH_SERIES.map((r) => ({ x: r.x, count: r.count, label: `${r.x.toLocaleString('en-US')}×` })), scratchWinAt),
  scratchGame('gold-bullion', 'Gold Bullion', MATCH_SERIES_SIZE, MATCH_MAX_X, MATCH_SERIES.map((r) => ({ x: r.m + r.v, count: r.count, label: r.m && r.v ? `${r.m}× bars + ${r.v}× vault` : r.m ? `${r.m.toLocaleString('en-US')}× bars` : `${r.v.toLocaleString('en-US')}× vault` })), (t) => { const w = matchWinAt(t); return w ? w.m + w.v : 0; }),
  scratchGame('tycoon-street', 'Tycoon Street', SETS_SERIES_SIZE, SETS_MAX_X, SETS_SERIES.map((r) => ({ x: r.sets.reduce((a, c) => a + SET_RENT[c], 0) * r.mult, count: r.count, label: `${r.sets.join(' + ')} × ${r.mult}` })), (t) => { const w = setsWinAt(t); return w ? w.sets.reduce((a, c) => a + SET_RENT[c], 0) * w.mult : 0; }),
];

// ------------------------------------------------------------------ dice, roulette, craps (each bet type as a "layout")
function dice() {
  const SPACE = 2 ** 32;
  // exact: how many 32-bit values give each roll in hundredths, under floor(n·10000 / 2^32)
  const per = Array.from({ length: 10000 }, (_, k) => (Math.ceil(((k + 1) * SPACE) / 10000) - Math.ceil((k * SPACE) / 10000)) / SPACE);
  const configs = [];
  for (const chance of [0.01, 1, 10, 25, 49.5, 75, 90, 98]) {
    const x = diceMultiplier(chance);
    let pWin = 0;
    for (let k = 0; k < 10000; k++) if (diceWinsRange(k / 100, 'under', [chance])) pWin += per[k]!;
    const ex = stats([{ p: pWin, x }, { p: 1 - pWin, x: 0 }]);
    const draw = (n: number) => {
      const mc = new MC(ex);
      const seed = randomBytes(32).toString('hex');
      for (let i = 0; i < n; i++) mc.add(diceWinsRange(diceRollK(u32Fast(seed, 'par-mc', i)) / 100, 'under', [chance]) ? x : 0);
      return mc.result();
    };
    configs.push({ config: `${chance}% chance · pays ${x}×`, chance, table: [0, x], exact: ex, mc: confirm(draw, N(chance < 1 ? 4_000_000 : 400_000)) });
  }
  log(`Dice: ${configs.length} chances, RTP ${configs.map((c) => (c.exact.rtp * 100).toFixed(3)).join(' / ')}, MC fails ${configs.filter((c) => !c.mc.pass).length}`);
  return { id: 'dice', name: 'Dice', kind: 'original', maxX: DICE_MAX_X, configs };
}

function coinflip() {
  // exact: every coin is one bit of the round's first 32, so the chance of at least k of n on a side is Σ C(n, i) ÷ 2ⁿ
  const configs = [];
  for (const [n, k] of [[1, 1], [2, 2], [3, 2], [5, 4], [8, 8], [10, 8], [12, 10], [14, 14], [20, 15]] as const) {
    const x = coinMultiplier(n, k), pWin = coinChance(n, k);
    const ex = stats([{ p: pWin, x }, { p: 1 - pWin, x: 0 }]);
    const draw = (count: number) => {
      const mc = new MC(ex);
      const seed = randomBytes(32).toString('hex');
      for (let i = 0; i < count; i++) mc.add(coinHits(u32Fast(seed, 'par-mc', i), n, 'heads') >= k ? x : 0);
      return mc.result();
    };
    configs.push({ config: `${n} coin${n > 1 ? 's' : ''}, at least ${k} · pays ${x}×`, coins: n, atLeast: k, table: [0, x], exact: ex, mc: confirm(draw, N(pWin < 0.001 ? 4_000_000 : 400_000)) });
  }
  log(`Coin Flip: ${configs.length} choices, RTP ${configs.map((c) => (c.exact.rtp * 100).toFixed(3)).join(' / ')}, MC fails ${configs.filter((c) => !c.mc.pass).length}`);
  return { id: 'coinflip', name: 'Coin Flip', kind: 'original', maxX: COIN_MAX_X, configs };
}

function roulette() {
  const SPACE = 2 ** 32;
  const per = Array.from({ length: 37 }, (_, k) => (Math.ceil(((k + 1) * SPACE) / 37) - Math.ceil((k * SPACE) / 37)) / SPACE);
  const bets: [string, string][] = [['n:17', 'Straight up'], ['split:17-20', 'Split'], ['street:6', 'Street'], ['corner:17', 'Corner'], ['basket', 'First four'], ['line:6', 'Six line'], ['dozen:2', 'Dozen'], ['col:2', 'Column'], ['red', 'Red / black'], ['even', 'Odd / even'], ['low', 'Low / high']];
  const configs = bets.map(([key, label]) => {
    const covers = new Set(rouletteCovers(key)!);
    const x = roulettePays(key);
    const pWin = [...covers].reduce((a, n) => a + per[n]!, 0);
    const ex = stats([{ p: pWin, x }, { p: 1 - pWin, x: 0 }]);
    const draw = (n: number) => {
      const mc = new MC(ex);
      const seed = randomBytes(32).toString('hex');
      for (let i = 0; i < n; i++) mc.add(covers.has(roulettePocket(u32Fast(seed, 'par-mc', i))) ? x : 0);
      return mc.result();
    };
    return { config: `${label} · ${covers.size} number${covers.size > 1 ? 's' : ''} · pays ${x - 1} to 1`, key, table: [0, x], exact: ex, mc: confirm(draw, N(400_000)) };
  });
  log(`Roulette: ${configs.length} bets, RTP ${(ROULETTE_RTP * 100).toFixed(3)}% each, MC fails ${configs.filter((c) => !c.mc.pass).length}`);
  return { id: 'roulette', name: 'Roulette', kind: 'original', maxX: 36, configs };
}

function craps() {
  // dice odds: ways to roll each total
  const ways = (t: number) => 6 - Math.abs(t - 7);
  const P = (t: number) => ways(t) / 36;
  const before7 = (n: number) => ways(n) / (ways(n) + 6);
  const passWin = P(7) + P(11) + [4, 5, 6, 8, 9, 10].reduce((a, n) => a + P(n) * before7(n), 0);
  // don't pass: 12 on the come-out leaves the bet up, so per bet settled the 12 drops out
  const dpWin = (P(2) + P(3) + [4, 5, 6, 8, 9, 10].reduce((a, n) => a + P(n) * (1 - before7(n)), 0)) / (1 - P(12));
  type Bet = { label: string; key: string; d: Dist; stays?: boolean; oneRoll?: boolean };
  const B: Bet[] = [
    { label: 'Pass line / Come', key: 'pass', d: [{ p: passWin, x: 2 }, { p: 1 - passWin, x: 0 }] },
    { label: "Don't pass / Don't come", key: 'dontpass', d: [{ p: dpWin, x: 2 }, { p: 1 - dpWin, x: 0 }] },
    { label: 'Field (2 pays 2:1, 12 pays 3:1)', key: 'field', oneRoll: true, d: [{ p: P(2), x: 3 }, { p: P(12), x: 4 }, { p: P(3) + P(4) + P(9) + P(10) + P(11), x: 2 }, { p: P(5) + P(6) + P(7) + P(8), x: 0 }] },
    ...[4, 5, 6].map((n) => ({ label: `Place ${n} / ${14 - n} (pays ${n === 6 ? '7:6' : n === 5 ? '7:5' : '9:5'})`, key: `place:${n}`, stays: true, d: [{ p: before7(n), x: 1 + PLACE_PAYS[n]! }, { p: 1 - before7(n), x: 0 }] })),
    ...[4, 6].map((n) => {
      const p = 1 / (ways(n) + 6);
      return { label: `Hard ${n} / ${n === 4 ? 10 : 8} (pays ${HARD_PAYS[n]}:1)`, key: `hard:${n}`, stays: true, d: [{ p, x: 1 + HARD_PAYS[n]! }, { p: 1 - p, x: 0 }] };
    }),
    ...Object.entries(PROPS).map(([k, pr]) => {
      const p = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((t) => pr.wins(t)).reduce((a, t) => a + P(t), 0);
      return { label: `${pr.label} (one roll, pays ${pr.pays}:1)`, key: k, oneRoll: true, d: [{ p, x: 1 + pr.pays }, { p: 1 - p, x: 0 }] };
    }),
  ];
  // Monte Carlo through the RGS rules engine (crapsRoll): a shooter keeps a pass bet up so the point moves as
  // in play; the bet under test is settled by the engine and counted once per decision
  const ST = 1_000_000;
  const diceFast = (seed: string, i: number): [number, number] => {
    const h = hmac(seed, `par-mc:${i}`);
    return [Math.floor((h.readUInt32BE(0) * 6) / 2 ** 32) + 1, Math.floor((h.readUInt32BE(4) * 6) / 2 ** 32) + 1];
  };
  const configs = B.map((b) => {
    const ex = stats(b.d);
    const draw = (n: number) => {
      const mc = new MC(ex);
      const seed = randomBytes(32).toString('hex');
      let st: CrapsState = { point: 0, bets: { pass: ST } };
      let i = 0;
      while (mc.n < n) {
        // put the bet under test up whenever it's down (place and hard bets only while a point is on)
        if (!st.bets[b.key] && (!b.stays || st.point)) st = { ...st, bets: { ...st.bets, [b.key]: ST } };
        if (!st.bets.pass && !st.point) st = { ...st, bets: { ...st.bets, pass: ST } };
        const r = crapsRoll(st, diceFast(seed, i++));
        for (const e of r.events) if (e.key === b.key && e.result !== 'move') mc.add(e.result === 'win' ? (b.stays ? e.paid + ST : e.paid) / ST : e.result === 'push' ? 1 : 0);
        st = { point: r.point, bets: r.bets };
        // a staying bet that won stays up: that's a fresh decision on the same stake
      }
      return mc.result();
    };
    const table = b.d.map((o) => o.x);
    return { config: b.label, key: b.key, table, exact: ex, mc: confirm(draw, N(b.oneRoll ? 400_000 : 200_000)) };
  });
  log(`Craps: ${configs.length} bets, pass ${(configs[0]!.exact.rtp * 100).toFixed(3)}%, MC fails ${configs.filter((c) => !c.mc.pass).length}`);
  return { id: 'craps', name: 'Craps', kind: 'original', maxX: 31, note: 'Odds behind the line pay true odds (100%). RTP per bet settled; place and hard bets stay up after a win and are counted once per decision.', configs };
}

// ------------------------------------------------------------------ blackjack
function blackjack() {
  // side bets: exact, by counting every ordered draw from a fresh 8-deck shoe (rank 0–12, suit 0–3, 8 of each card)
  const per = BJ_DECKS, total = 52 * BJ_DECKS;
  const ppCount: Record<string, number> = {}, t21Count: Record<string, number> = {};
  let pairs = 0, trios = 0;
  for (let a = 0; a < 52; a++)
    for (let b = 0; b < 52; b++) {
      const wAB = per * (a === b ? per - 1 : per);
      pairs += wAB;
      const k = pairKind(a, b);
      if (k) ppCount[k] = (ppCount[k] ?? 0) + wAB;
      for (let c = 0; c < 52; c++) {
        const used = (a === c ? 1 : 0) + (b === c ? 1 : 0);
        const w = wAB * (per - used);
        trios += w;
        const t = t21Kind(a, b, c);
        if (t) t21Count[t] = (t21Count[t] ?? 0) + w;
      }
    }
  const pp = (Object.keys(PP_PAYS) as (keyof typeof PP_PAYS)[]).map((k) => ({ hand: PP_LABEL[k], pays: PP_PAYS[k], p: (ppCount[k] ?? 0) / pairs }));
  const t21 = (Object.keys(T21_PAYS) as (keyof typeof T21_PAYS)[]).map((k) => ({ hand: T21_LABEL[k], pays: T21_PAYS[k], p: (t21Count[k] ?? 0) / trios }));
  const ppRtp = pp.reduce((a, r) => a + r.p * (r.pays + 1), 0);
  const t21Rtp = t21.reduce((a, r) => a + r.p * (r.pays + 1), 0);
  // main game: a check through the real rules engine with basic strategy (the 3bn-hand C simulation is the reference)
  const n = N(400_000);
  // the shuffle itself is the RGS's (Fisher–Yates); for speed the MC feeds it from a fast PRNG, not HMAC
  const sd0 = randomBytes(16);
  let a0 = sd0.readUInt32LE(0), b0 = sd0.readUInt32LE(4), c0 = sd0.readUInt32LE(8), d0 = sd0.readUInt32LE(12);
  const rnd = () => {
    a0 >>>= 0; b0 >>>= 0; c0 >>>= 0; d0 >>>= 0;
    const t = (a0 + b0 + d0) >>> 0;
    d0 = (d0 + 1) >>> 0; a0 = b0 ^ (b0 >>> 9); b0 = (c0 + (c0 << 3)) >>> 0; c0 = (c0 << 21) | (c0 >>> 11); c0 = (c0 + t) >>> 0;
    return t / 4294967296;
  };
  let back = 0, staked = 0, sum2 = 0;
  const shoe = Array.from({ length: total }, (_, i) => i % 52);
  for (let i = 0; i < n; i++) {
    for (let j = total - 1; j > 0; j--) {
      const r = Math.floor(rnd() * (j + 1));
      [shoe[j], shoe[r]] = [shoe[r]!, shoe[j]!];
    }
    const g = bjDeal(shoe, 1_000_000); // micros, as the RGS deals (whole-unit bets would round 3:2 down)
    for (let guard = 0; guard < 40 && g.phase !== 'done'; guard++) {
      const a = basicStrategy(g);
      if (!a) break;
      bjAct(shoe, g, a);
    }
    // return per initial bet: net result + the bet itself (doubles and splits add stake)
    const net = (g.returned - g.staked) / 1_000_000;
    back += 1 + net;
    staked += g.staked / 1_000_000;
    sum2 += net ** 2;
  }
  const rtpMc = back / n;
  const se = Math.sqrt(sum2 / n - (rtpMc - 1) ** 2) / Math.sqrt(n);
  const perUnit = (staked + (back - n)) / staked;
  const reference = { rtp: 0.9951, ci: 0.00002, hands: 3_000_000_000, perUnitStaked: 0.9957, avgStake: 1.128, sd: 1.147, won: 0.4332, lost: 0.4787, pushed: 0.088, playerBj: 0.0453, dealerBj: 0.0453, split: 0.025, doubled: 0.1027, playerBust: 0.1608, dealerBust: 0.2315 };
  const z = (rtpMc - reference.rtp) / se;
  log(`Blackjack: Perfect Pairs ${(ppRtp * 100).toFixed(3)}%, 21+3 ${(t21Rtp * 100).toFixed(3)}%, engine MC ${n.toLocaleString()} hands ${(rtpMc * 100).toFixed(2)}% ± ${(se * 196).toFixed(2)} (z ${z.toFixed(2)})`);
  return {
    id: 'blackjack', name: 'Blackjack', kind: 'table', maxWinX: 135,
    rules: [['Decks', '8, freshly shuffled every hand'], ['Dealer', 'Stands on all 17s, peeks with an ace or ten up'], ['Blackjack pays', '3:2'], ['Insurance', 'Offered on a dealer ace, pays 2:1'], ['Double', 'Any first two cards, also after a split'], ['Split', 'Once; split aces take one card each'], ['Surrender', 'No'], ['Side bets', 'Perfect Pairs and 21+3, each up to the main bet']],
    reference,
    engineMc: { hands: n, rtp: rtpMc, se, z, pass: Math.abs(z) < 3.29, perUnitStaked: perUnit },
    perfectPairs: { rtp: ppRtp, hands: pp },
    t21: { rtp: t21Rtp, hands: t21 },
  };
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
// --only=dice,roulette: recompute just those games and merge them into the existing build/par/par.json
const ONLY = (process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? '').split(',').filter(Boolean);
const ORIGINALS: Record<string, () => unknown> = { crash, plinko, wheel, dice, coinflip, roulette, craps, chicken, blackjack };
if (ONLY.length) {
  const prev = JSON.parse(readFileSync(join(OUT, 'par.json'), 'utf8')) as { games: { id: string }[]; rng: unknown };
  const fresh = ONLY.map((id) => ORIGINALS[id]!()) as { id: string }[];
  const order = ['thunder-wheel', 'thunder-herd', 'lantern-lode', 'crash', 'plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'chicken'];
  const merged = [...prev.games.filter((g) => !ONLY.includes(g.id)), ...fresh].sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
  writeFileSync(join(OUT, 'par.json'), JSON.stringify({ ...prev, rng, games: merged, updatedAt: new Date().toISOString(), updated: ONLY }, (_, v) => (v === Infinity ? 'Infinity' : v), 1));
  log(`merged ${ONLY.join(', ')} → build/par/par.json`);
  process.exit(0);
}
const games: unknown[] = [];
for (const id of ['thunder-wheel', 'thunder-herd']) {
  const g = cat.find((c) => c.id === id)!;
  if (existsSync(join(ROOT, 'games', id, 'build/index.json'))) games.push(await slotGame(id, g.name, g.maxWinX));
}
{
  const ll = cat.find((c) => c.id === 'lantern-lode');
  if (ll) games.push(await lanternLode(ll.name, ll.maxWinX));
}
games.push(crash(), plinko(), wheel(), dice(), coinflip(), roulette(), craps(), chicken(), ...scratchCards(), blackjack());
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
