/**
 * The bet ticker: what traders watch as sports bets come in.
 *
 * Built for volume (hundreds of thousands of bets a day): everything here is kept up to date as each bet lands or
 * settles, so a trader's screen asking "what's new since #12,345" costs the same at 10 bets an hour or 100 a second.
 *  - the last RING bets, each with a sequence number (screens poll with the last one they saw);
 *  - open liability by pick and by game (what the book pays if it happens), kept as bets open and close;
 *  - a 60-minute rate (bets and money per minute);
 *  - short windows per pick, to spot steam (many players or a lot of money on one side at once);
 *  - running figures per player (settled bets, return, how often they beat the market move);
 *  - alerts, deduplicated (one row per player or pick, with a count), newest first.
 *
 * One server instance sees the bets it places. With several instances, feed `add`/`settle` from a shared stream
 * (Postgres LISTEN/NOTIFY or Redis) so every instance's ticker sees every bet.
 */

export type TickLevel = 'info' | 'watch' | 'alert';
export interface TickFlag { code: 'big' | 'jump' | 'new' | 'max' | 'sharp' | 'steam' | 'beat' | 'live'; text: string; level: TickLevel }
export interface TickLeg { fid: string; mid: string; side: string; match: string; label: string; market: string; sport: string; start: number; dec: number; live: boolean }
export interface TickBet {
  seq: number;
  id: string;
  at: number;
  playerId: string;
  player: string;
  stakeUsd: number;
  /** what the book loses if it wins (payout less stake) */
  liabUsd: number;
  dec: number;
  legs: TickLeg[];
  status: 'open' | 'won' | 'lost' | 'push' | 'cashout' | 'void';
  paidUsd?: number;
  flags: TickFlag[];
}
export interface TickAlert { key: string; at: number; firstAt: number; count: number; level: TickLevel; code: TickFlag['code'] | 'exposure'; title: string; detail: string; playerId?: string; fid?: string }
export interface TickerRules {
  /** a single bet this big is flagged ($); five times this is an alert */
  bigUsd: number;
  /** a new account (under 48 hours) betting this much ($) */
  newUsd: number;
  /** steam: this many different players, or this much money, on one pick within 10 minutes */
  steamPlayers: number;
  steamUsd: number;
  /** a game whose open liability passes this ($) */
  exposureUsd: number;
  /** sharp: at least this many settled bets returning this much over the stake (0.08 = +8%) */
  sharpBets: number;
  sharpRoi: number;
}
export const TICKER_DEFAULTS: TickerRules = { bigUsd: 1000, newUsd: 250, steamPlayers: 5, steamUsd: 2500, exposureUsd: 10_000, sharpBets: 20, sharpRoi: 0.08 };

/** what the platform knows about the player when a bet lands */
export interface TickContext { player: string; accountAgeMs: number; maxStakeUsd: number }

interface PlayerStats { bets: number; stakeSum: number; settled: number; settledStake: number; returned: number; beatChecked: number; beat: number }
interface Expo { key: string; fid: string; match: string; label: string; market: string; sport: string; start: number; singles: number; parlays: number; stake: number; bets: number }
interface GameExpo { fid: string; match: string; sport: string; start: number; liab: number; stake: number; bets: number; step: number }

const RING = 5000;
const MIN = 60_000;
const STEAM_WINDOW = 10 * MIN;
const NEW_ACCOUNT = 48 * 3600_000;

export class SportsTicker {
  rules: TickerRules = { ...TICKER_DEFAULTS };
  private seq = 0;
  private ring: TickBet[] = [];
  private byId = new Map<string, TickBet>();
  private players = new Map<string, PlayerStats>();
  private expo = new Map<string, Expo>();
  private games = new Map<string, GameExpo>();
  private steam = new Map<string, { at: number; usd: number; player: string }[]>();
  private steamQuiet = new Map<string, number>();
  /** per minute (epoch minute → bets, usd), last 60 */
  private rate = new Map<number, { n: number; usd: number }>();
  private alerts = new Map<string, TickAlert>();
  /** open bets the ticker carries liability for (so a settle can take it off once) */
  private open = new Map<string, { liabUsd: number; stakeUsd: number; legs: TickLeg[]; single: boolean }>();
  private openLiab = 0;
  private openStake = 0;

  constructor(private now: () => number = Date.now) {}

  get lastSeq() {
    return this.seq;
  }

  /** seed a player's figures from their history (once, when first seen), so flags work from the first bet after a restart */
  seedPlayer(id: string, s: Partial<PlayerStats>) {
    if (!this.players.has(id)) this.players.set(id, { bets: 0, stakeSum: 0, settled: 0, settledStake: 0, returned: 0, beatChecked: 0, beat: 0, ...s });
  }
  knows(id: string) {
    return this.players.has(id);
  }

  /** a bet already in the book at start-up: back on the ticker (no flags, no alerts), its liability if still open */
  restore(b: Omit<TickBet, 'seq' | 'flags'>, onTicker: boolean) {
    if (onTicker && !this.byId.has(b.id)) this.push({ ...b, seq: ++this.seq, flags: [] });
    this.carry(b, true);
  }

  /** a bet that just landed: flag it, add its liability, raise any alerts. Returns the ticker row. */
  add(b: Omit<TickBet, 'seq' | 'flags'>, ctx: TickContext): TickBet {
    const r = this.rules, at = b.at;
    const ps = this.stats(b.playerId);
    const flags: TickFlag[] = [];
    const avg = ps.bets >= 5 ? ps.stakeSum / ps.bets : 0;
    if (b.stakeUsd >= r.bigUsd) flags.push({ code: 'big', text: `Big bet ${usd0(b.stakeUsd)}`, level: b.stakeUsd >= r.bigUsd * 5 ? 'alert' : 'watch' });
    else if (avg > 0 && b.stakeUsd >= avg * 10 && b.stakeUsd >= r.bigUsd / 10) flags.push({ code: 'jump', text: `${Math.round(b.stakeUsd / avg)}× their usual stake`, level: 'watch' });
    if (ctx.accountAgeMs < NEW_ACCOUNT && b.stakeUsd >= r.newUsd) flags.push({ code: 'new', text: `New account (${ageText(ctx.accountAgeMs)})`, level: 'watch' });
    if (ctx.maxStakeUsd > 0 && b.stakeUsd >= ctx.maxStakeUsd * 0.95) flags.push({ code: 'max', text: 'At their stake limit', level: 'watch' });
    const roi = ps.settledStake > 0 ? (ps.returned - ps.settledStake) / ps.settledStake : 0;
    if (ps.settled >= r.sharpBets && roi >= r.sharpRoi) flags.push({ code: 'sharp', text: `Sharp: +${Math.round(roi * 100)}% over ${ps.settled} bets`, level: 'alert' });
    else if (ps.beatChecked >= 10 && ps.beat / ps.beatChecked >= 0.6) flags.push({ code: 'sharp', text: `Beats the market ${Math.round((ps.beat / ps.beatChecked) * 100)}% of the time`, level: 'alert' });
    if (b.legs.some((l) => l.live)) flags.push({ code: 'live', text: 'In play', level: 'info' });
    // steam: many players or a lot of money on one pick in 10 minutes
    for (const l of b.legs) {
      const k = legKey(l);
      const w = (this.steam.get(k) ?? []).filter((x) => x.at > at - STEAM_WINDOW);
      w.push({ at, usd: b.stakeUsd, player: b.playerId });
      this.steam.set(k, w);
      const players = new Set(w.map((x) => x.player)).size, money = w.reduce((a, x) => a + x.usd, 0);
      // once when a pick crosses the line, then quiet for 10 minutes (the trader has seen it)
      if ((players >= r.steamPlayers || money >= r.steamUsd) && at >= (this.steamQuiet.get(k) ?? 0)) {
        this.steamQuiet.set(k, at + STEAM_WINDOW);
        if (!flags.some((f) => f.code === 'steam')) flags.push({ code: 'steam', text: `Steam: ${players} players, ${usd0(money)}`, level: 'watch' });
        this.alert({ key: `steam:${k}`, at, level: 'watch', code: 'steam', title: `Steam on ${l.label}`, detail: `${l.match} · ${l.market}: ${players} players, ${usd0(money)} in the last 10 minutes`, fid: l.fid });
      }
    }
    const row: TickBet = { ...b, seq: ++this.seq, flags };
    this.push(row);
    ps.bets += 1;
    ps.stakeSum += b.stakeUsd;
    const m = Math.floor(at / MIN), cur = this.rate.get(m) ?? { n: 0, usd: 0 };
    this.rate.set(m, { n: cur.n + 1, usd: cur.usd + b.stakeUsd });
    for (const k of this.rate.keys()) if (k < m - 60) this.rate.delete(k);
    this.carry(b);
    // alerts: the strongest flag about the player (one row per player and kind)
    for (const f of flags) {
      if (f.code === 'live' || f.code === 'steam') continue;
      if (f.level === 'info') continue;
      this.alert({ key: `${f.code}:${b.playerId}`, at, level: f.level, code: f.code, title: `${ctx.player}: ${f.text}`, detail: `${usd(b.stakeUsd)} on ${legsText(b.legs)} at ${b.dec.toFixed(2)}`, playerId: b.playerId });
    }
    return row;
  }

  /** a bet closed: take its liability off and count the result in the player's figures */
  settle(id: string, status: TickBet['status'], paidUsd: number) {
    const o = this.open.get(id);
    if (o) {
      this.open.delete(id);
      this.openLiab -= o.liabUsd;
      this.openStake -= o.stakeUsd;
      for (const l of o.legs) {
        const e = this.expo.get(legKey(l));
        if (e) {
          if (o.single) e.singles -= o.liabUsd;
          else e.parlays -= o.liabUsd;
          e.stake -= o.stakeUsd;
          e.bets -= 1;
          if (e.bets <= 0) this.expo.delete(e.key);
        }
      }
      for (const fid of new Set(o.legs.map((l) => l.fid))) {
        const g = this.games.get(fid);
        if (g) {
          g.liab -= o.liabUsd;
          g.stake -= o.stakeUsd;
          g.bets -= 1;
          if (g.bets <= 0) this.games.delete(fid);
        }
      }
    }
    const row = this.byId.get(id);
    if (row) {
      row.status = status;
      row.paidUsd = paidUsd;
      if (status !== 'void' && status !== 'push') {
        const ps = this.stats(row.playerId);
        ps.settled += 1;
        ps.settledStake += row.stakeUsd;
        ps.returned += paidUsd;
      }
    }
  }

  /** an open bet's price check: did the market move the way the player bet (they took a better price than it is now)? */
  priceCheck(id: string, beat: boolean, text?: string) {
    const row = this.byId.get(id);
    if (!row || row.flags.some((f) => f.code === 'beat')) return;
    const ps = this.stats(row.playerId);
    ps.beatChecked += 1;
    if (beat) {
      ps.beat += 1;
      row.flags.push({ code: 'beat', text: text ?? 'Beat the market move', level: 'watch' });
    }
  }
  /** open bets placed within `ms` that haven't had a price check yet (newest first, at most n) */
  toPriceCheck(ms: number, n: number) {
    const since = this.now() - ms, out: TickBet[] = [];
    for (let i = this.ring.length - 1; i >= 0 && out.length < n; i--) {
      const b = this.ring[i]!;
      if (b.at < since) break;
      if (b.status === 'open' && !b.flags.some((f) => f.code === 'beat') && !this.checked.has(b.id)) out.push(b);
    }
    return out;
  }
  private checked = new Set<string>();
  markChecked(id: string) {
    this.checked.add(id);
    if (this.checked.size > RING * 2) this.checked = new Set([...this.checked].slice(-RING));
  }

  /** what a trader's screen asks for: new bets since `since` (filtered, newest first, at most `limit`), and the overview */
  view(q: { since?: number; limit?: number; minUsd?: number; flagged?: boolean; sport?: string; player?: string } = {}) {
    const limit = Math.max(1, Math.min(200, q.limit ?? 80));
    const since = q.since ?? 0;
    const want = (b: TickBet) =>
      b.seq > since &&
      (!q.minUsd || b.stakeUsd >= q.minUsd) &&
      (!q.flagged || b.flags.some((f) => f.level !== 'info')) &&
      (!q.sport || b.legs.some((l) => l.sport === q.sport)) &&
      (!q.player || b.player.toLowerCase().includes(q.player.toLowerCase()) || b.playerId === q.player);
    const bets: TickBet[] = [];
    let matched = 0;
    for (let i = this.ring.length - 1; i >= 0; i--) {
      const b = this.ring[i]!;
      if (b.seq <= since) break;
      if (!want(b)) continue;
      matched++;
      if (bets.length < limit) bets.push(b);
    }
    const nowM = Math.floor(this.now() / MIN);
    const perMin: { n: number; usd: number }[] = [];
    for (let m = nowM - 59; m <= nowM; m++) perMin.push(this.rate.get(m) ?? { n: 0, usd: 0 });
    const last5 = perMin.slice(-5);
    // each open bet once (a parlay spans several games but is one liability)
    const liability = this.openLiab, openStake = this.openStake;
    return {
      seq: this.seq,
      bets,
      /** matched the filters but not sent (more came in than the screen shows) */
      more: Math.max(0, matched - bets.length),
      rate: { betsPerMin: last5.reduce((a, x) => a + x.n, 0) / 5, usdPerMin: last5.reduce((a, x) => a + x.usd, 0) / 5, perMin },
      open: { bets: this.open.size, liability: round2(liability), stake: round2(openStake) },
      games: [...this.games.values()].sort((a, b) => b.liab - a.liab).slice(0, 10).map((g) => ({ ...g, liab: round2(g.liab), stake: round2(g.stake), over: g.liab >= this.rules.exposureUsd })),
      picks: [...this.expo.values()].sort((a, b) => b.singles + b.parlays - (a.singles + a.parlays)).slice(0, 12).map((e) => ({ ...e, singles: round2(e.singles), parlays: round2(e.parlays), stake: round2(e.stake) })),
      alerts: [...this.alerts.values()].sort((a, b) => b.at - a.at).slice(0, 40),
      rules: this.rules,
    };
  }

  private stats(id: string) {
    let s = this.players.get(id);
    if (!s) this.players.set(id, (s = { bets: 0, stakeSum: 0, settled: 0, settledStake: 0, returned: 0, beatChecked: 0, beat: 0 }));
    return s;
  }
  private push(row: TickBet) {
    this.ring.push(row);
    this.byId.set(row.id, row);
    if (this.ring.length > RING) {
      const old = this.ring.splice(0, this.ring.length - RING);
      for (const o of old) this.byId.delete(o.id);
    }
  }
  private carry(b: Omit<TickBet, 'seq' | 'flags'>, quiet = false) {
    if (b.status !== 'open' || this.open.has(b.id)) return;
    const single = b.legs.length === 1;
    this.open.set(b.id, { liabUsd: b.liabUsd, stakeUsd: b.stakeUsd, legs: b.legs, single });
    this.openLiab += b.liabUsd;
    this.openStake += b.stakeUsd;
    for (const l of b.legs) {
      const k = legKey(l);
      const e = this.expo.get(k) ?? { key: k, fid: l.fid, match: l.match, label: l.label, market: l.market, sport: l.sport, start: l.start, singles: 0, parlays: 0, stake: 0, bets: 0 };
      if (single) e.singles += b.liabUsd;
      else e.parlays += b.liabUsd;
      e.stake += b.stakeUsd;
      e.bets += 1;
      this.expo.set(k, e);
    }
    for (const l of uniqueBy(b.legs, (x) => x.fid)) {
      const g = this.games.get(l.fid) ?? { fid: l.fid, match: l.match, sport: l.sport, start: l.start, liab: 0, stake: 0, bets: 0, step: 0 };
      g.liab += b.liabUsd;
      g.stake += b.stakeUsd;
      g.bets += 1;
      this.games.set(l.fid, g);
      // at 1×, 2×, 3×… the line, not on every bet
      const step = Math.floor(g.liab / this.rules.exposureUsd);
      if (step > g.step) {
        g.step = step;
        if (quiet) continue;
        this.alert({ key: `exposure:${l.fid}`, at: b.at, level: g.liab >= this.rules.exposureUsd * 2 ? 'alert' : 'watch', code: 'exposure', title: `Liability on ${l.match}`, detail: `${usd0(g.liab)} if the worst result lands, on ${g.bets} open bets`, fid: l.fid });
      }
    }
  }
  private alert(a: Omit<TickAlert, 'count' | 'firstAt'>) {
    const cur = this.alerts.get(a.key);
    if (cur) this.alerts.set(a.key, { ...cur, ...a, level: rank(a.level) > rank(cur.level) ? a.level : cur.level, count: cur.count + 1, firstAt: cur.firstAt });
    else this.alerts.set(a.key, { ...a, count: 1, firstAt: a.at });
    if (this.alerts.size > 400) {
      const oldest = [...this.alerts.values()].sort((x, y) => x.at - y.at).slice(0, this.alerts.size - 300);
      for (const o of oldest) this.alerts.delete(o.key);
    }
  }
}

const rank = (l: TickLevel) => (l === 'alert' ? 2 : l === 'watch' ? 1 : 0);
const legKey = (l: { fid: string; mid: string; side: string }) => `${l.fid}|${l.mid}:${l.side}`;
const round2 = (n: number) => Math.round(n * 100) / 100;
const usd = (n: number) => `$${n >= 10_000 ? Math.round(n).toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const usd0 = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const ageText = (ms: number) => (ms < 3600_000 ? `${Math.max(1, Math.round(ms / 60_000))} min old` : `${Math.round(ms / 3600_000)} h old`);
const legsText = (legs: TickLeg[]) => (legs.length === 1 ? `${legs[0]!.label} (${legs[0]!.match})` : `a ${legs.length}-leg parlay`);
function uniqueBy<T>(xs: T[], k: (x: T) => string) {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(k(x)) ? false : (seen.add(k(x)), true)));
}
