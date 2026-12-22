/**
 * Welcome back: a check-in when a player signs in, or comes back after a while. Three tabs:
 * - Today: what they can claim, where they stand in today's race, their raffle tickets, today's mission, unread notes.
 * - Since you left: a raffle drawn (and what they won), yesterday's race, tips in, new games, notes since.
 * - For you: their last games and a few picked for them.
 * Everything comes from one call (lobby.checkIn); each row leads to its page.
 */
type Res = {
  name: string;
  since: number;
  vip: { level: string; tier: string; next: string | null; progress: number; rakeback: number };
  race: { name: string; poolUsd: number; paid: number; racers: number; endsAt: number; cutUsd: number; rank: number; wageredUsd: number; prizeUsd: number; yesterday: { rank?: number; prizeUsd?: number } | null } | null;
  raffle: { no: number; drawAt: number; prizeUsd: number; tickets: number; canClaimFree: boolean; toNextUsd: number } | null;
  mission: { title: string; have: number; need: number; unit: 'usd' | 'count'; state: string; gameId: string | null; reward: { type: 'cash'; usd: number } | { type: 'spins'; count: number; gameName: string } } | null;
  claim: { id: string; name: string; usd: number }[];
  claimUsd: number;
  happened: { draws: { no: number; winners: number; prizeUsd: number; won: number }[]; tips: { from: string; amountUsd: number; at: number }[]; games: string[]; tours?: { name: string; rank: number; prizeUsd: number; at: number }[] };
};
type Game = { id: string; name: string; thumb?: string; tile?: string };
/** a sports bet as My Bets gets it (dollars): only what Since you left needs */
type SportsBet = { id: string; stake: number; paid: number; dec: number; status: 'open' | 'won' | 'lost' | 'push' | 'cashout'; settledAt?: number; legs: { label: string; line?: number; mid: string; fid: string }[] };
type Note = { id: string; kind?: string; title: string; body: string; at: number; go?: string };
// each notification wears the icon of what it's about, not a bell for everything
const NOTE_ICON: Record<string, string> = { raffle: 'ticket', promo: 'promos', level: 'crown', deposit: 'wallet', rain: 'coin', friend: 'refer', race: 'races', account: 'shield', spins: 'slots', team: 'users' };
export interface CheckInCtx {
  call<T>(method: string, args?: Record<string, unknown>): Promise<T>;
  esc: (s: string) => string;
  svg: (k: string) => string;
  badge: (tier: string) => string;
  modal: (html: string, o?: { wide?: boolean; sheet?: boolean; onClose?: () => void }) => { panel: HTMLElement; close: () => void };
  /** the player's account key, for per-account memory on this device */
  who: () => string;
  signedIn: () => boolean;
  /** a game or another pop-up is open: wait */
  busy: () => boolean;
  games: () => Game[];
  recent: () => string[];
  picks: () => string[];
  notesSince: (t: number) => Note[];
  unread: () => number;
  /** Bet Stacks: open on this site, and when the next stack is ready (0: now) */
  stacks?: () => { on: boolean; readyAt: number; opened: boolean };
  /** do what a lobby link with this attribute does (data-view="raffle", data-rewards, data-play="crash"…) */
  act: (attr: string, value?: string) => void;
}

let c: CheckInCtx;
let openNow = false;
const AWAY_MS = 6 * 3_600_000; // away this long counts as coming back
const AGAIN_MS = 12 * 3_600_000; // and the check-in shows at most this often
const key = (k: string) => `slotzi.ci.${k}:${c.who()}`;
const get = (k: string) => {
  try {
    return Number(localStorage.getItem(key(k)) || 0);
  } catch {
    return 0;
  }
};
const set = (k: string, v: number) => {
  try {
    localStorage.setItem(key(k), String(v));
  } catch {
    /* private mode */
  }
};

export function initCheckIn(ctx: CheckInCtx) {
  c = ctx;
  // while the page is open, remember the time: the next visit's "since you left" starts here
  const beat = () => c.signedIn() && document.visibilityState === 'visible' && set('active', Date.now());
  setInterval(beat, 60_000);
  addEventListener('pagehide', beat);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && beat());
}

/** a page load while signed in: show it if they've been away a while and haven't seen it lately */
export function checkInOnLoad() {
  if (!c?.signedIn()) return;
  const last = get('active');
  const shown = get('shown');
  const now = Date.now();
  if (last && now - last < AWAY_MS) return void set('active', now);
  if (shown && now - shown < AGAIN_MS) return void set('active', now);
  void showCheckIn(last || now - 86_400_000, 2600);
}
/** straight after signing in */
export function checkInAfterSignIn() {
  if (!c?.signedIn()) return;
  void showCheckIn(get('active') || Date.now() - 86_400_000, 700);
}

const usd = (n: number, cents = n % 1 !== 0 && Math.abs(n) < 1000) => `$${n.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
const short = (n: number) => (n >= 1000 ? `$${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k` : usd(n));
const left = (t: number) => {
  const m = Math.max(0, Math.round((t - Date.now()) / 60_000));
  return m < 60 ? `${m}m` : m < 48 * 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)} days`;
};
const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60_000));
  return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`;
};
const awayFor = (t: number) => {
  const h = Math.round((Date.now() - t) / 3_600_000);
  return h < 24 ? `${Math.max(1, h)} hour${h === 1 ? '' : 's'}` : `${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? '' : 's'}`;
};
const ord = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] ?? ['th', 'st', 'nd', 'rd'][n % 100] ?? 'th'}`;

/** from the bell: the check-in again, from the same "since" as the last one */
export function openCheckIn() {
  if (!c?.signedIn()) return;
  void showCheckIn(get('since') || Date.now() - 86_400_000, 0, true);
}

/** the sports bets graded while they were away (none if the sportsbook can't be reached: the welcome never waits on it) */
async function sportsGraded(since: number): Promise<SportsBet[]> {
  try {
    const list = await Promise.race([c.call<SportsBet[]>('sportsMyBets', {}), new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    return (Array.isArray(list) ? list : []).filter((b) => b.status !== 'open' && (b.settledAt ?? 0) >= since).sort((a, b) => (b.settledAt ?? 0) - (a.settledAt ?? 0));
  } catch {
    return [];
  }
}
const betTitle = (b: SportsBet) => {
  if (b.legs.length > 1) return new Set(b.legs.map((l) => l.fid)).size === 1 ? `${b.legs.length}-leg same game parlay` : `${b.legs.length}-leg parlay`;
  const l = b.legs[0];
  if (!l) return 'Your bet';
  const ln = l.line === undefined ? '' : /total|^at|tt|h1t/.test(l.mid) ? ` ${l.line}` : ` ${l.line > 0 ? '+' : ''}${l.line}`;
  return l.label + ln;
};
async function showCheckIn(since: number, delay: number, asked = false) {
  if (openNow) return;
  openNow = true;
  await new Promise((r) => setTimeout(r, delay));
  // one pop-up at a time: wait for the game or the other pop-up to close (unless they asked for it)
  for (let i = 0; !asked && i < 120 && c.busy(); i++) await new Promise((r) => setTimeout(r, 2000));
  let d: Res | undefined;
  let graded: SportsBet[] = [];
  // a slow or redeploying server shouldn't lose the welcome: try again a few times
  for (let i = 0; i < 4 && !d; i++) {
    try {
      [d, graded] = await Promise.all([c.call<Res>('checkIn', { since }), graded.length ? Promise.resolve(graded) : sportsGraded(since)]);
    } catch {
      if (i < 3) await new Promise((r) => setTimeout(r, 15_000 * (i + 1)));
    }
    if (!c.signedIn()) break;
  }
  if (!d) return void (openNow = false);
  if (!c.signedIn() || (!asked && c.busy())) return void (openNow = false);
  if (!asked) {
    set('shown', Date.now());
    set('since', since);
  }
  set('active', Date.now());
  render(d, since, graded);
}

function render(d: Res, since: number, graded: SportsBet[] = []) {
  const { esc, svg } = c;
  const notes = c.notesSince(since);
  const unread = c.unread();
  const games = c.games();
  const byId = (id: string) => games.find((g) => g.id === id);
  const art = (g?: Game) => (g ? `<img src="${esc(g.thumb ?? g.tile ?? '')}" alt="" loading="lazy">` : '');
  const first = (d.name || 'there').split(/[\s_.]/)[0]!;

  // ---------------------------------------------------------------- Today
  // each row's picture: a foil plate with what it is stamped in holographic foil (For You's style), one look for all
  const stamp = (icon: string) => {
    const raw = svg(icon).replace(/class="[^"]*"/, '').replace(/currentColor/g, '#000').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return `url("data:image/svg+xml,${encodeURIComponent(raw)}")`;
  };
  const row = (o: { icon: string; foil: string; kicker: string; title: string; sub: string; right?: string; act: string; val?: string; tone?: string; bar?: number }) =>
    `<button type="button" class="ci-row${o.tone ? ` ${o.tone}` : ''}" data-ci-go="${esc(o.act)}"${o.val !== undefined ? ` data-ci-val="${esc(o.val)}"` : ''}>
      <span class="ci-art"><span class="fy-plate foil t-${o.foil}"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="fy-stamp" style='--m:${stamp(o.icon)}' aria-hidden="true"></i></span></span>
      <span class="ci-t"><small>${o.kicker}</small><b>${o.title}</b><em>${o.sub}</em>${o.bar !== undefined ? `<i class="ci-bar"><i style="width:${Math.round(Math.min(1, Math.max(0, o.bar)) * 100)}%"></i></i>` : ''}</span>
      ${o.right ? `<span class="ci-r">${o.right}</span>` : ''}
      <span class="ci-chev" aria-hidden="true">${svg('chev')}</span></button>`;
  const rows: string[] = [];
  // Bet Stacks first while it's new: their stack is ready, or when the next one is
  const st = c.stacks?.();
  if (st?.on) {
    const isNew = Date.now() < BET_STACKS_OPENED + 14 * 86_400_000;
    rows.push(st.readyAt
      ? row({ icon: 'betstacks', foil: 'diamond', kicker: `Bet Stacks${isNew ? ' · New' : ''}`, title: `Your next stack is ready in ${left(st.readyAt)}`, sub: 'New picks every time, each boosted +15%', act: 'data-sb-stack' })
      : row({ icon: 'betstacks', foil: 'diamond', kicker: `Bet Stacks${isNew ? ' · New' : ''}`, title: 'Your stack is ready', sub: 'Picks made for you, each boosted +15%', right: '<span class="ci-cta">Open</span>', act: 'data-sb-stack', tone: 'hot' }));
  }
  rows.push(
    d.claimUsd > 0
      ? row({ icon: 'gift', foil: 'gold', kicker: 'Ready to claim', title: `${usd(d.claimUsd, true)} waiting for you`, sub: d.claim.map((x) => esc(x.name)).join(' · '), right: '<span class="ci-cta">Claim</span>', act: 'data-rewards', tone: 'hot' })
      : row({ icon: 'gift', foil: 'gold', kicker: 'Rewards', title: 'Nothing to claim yet', sub: `${+(d.vip.rakeback * 100).toFixed(2)}% back on every bet`, act: 'data-rewards' }),
  );
  if (d.race)
    rows.push(row({
      icon: 'races', foil: 'diamond', kicker: `${esc(d.race.name)} · ends in ${left(d.race.endsAt)}`,
      title: d.race.rank ? `You’re ${ord(d.race.rank)} of ${d.race.racers.toLocaleString('en-US')}` : 'You’re not on the board yet',
      sub: d.race.rank ? `${usd(d.race.wageredUsd)} wagered today${d.race.prizeUsd ? ` · on course for ${usd(d.race.prizeUsd, true)}` : d.race.cutUsd ? ` · ${usd(Math.max(0, d.race.cutUsd - d.race.wageredUsd))} more to reach the prizes` : ''}` : `The top ${d.race.paid} share ${short(d.race.poolUsd)}. Every bet counts.`,
      right: d.race.rank ? `<span class="ci-rank">#${d.race.rank}</span>` : '', act: 'data-view', val: 'races',
    }));
  if (d.raffle)
    rows.push(row({
      icon: 'ticket', foil: 'silver', kicker: `Weekly Raffle #${d.raffle.no} · draws in ${left(d.raffle.drawAt)}`,
      title: d.raffle.tickets ? `${d.raffle.tickets} ticket${d.raffle.tickets === 1 ? '' : 's'} in the draw` : d.raffle.canClaimFree ? 'Your free ticket is waiting' : 'No tickets yet this week',
      sub: d.raffle.canClaimFree ? (d.raffle.tickets ? 'Your free ticket for the week is waiting too' : 'Claim it and you’re in the draw') : d.raffle.toNextUsd ? `${usd(d.raffle.toNextUsd, true)} more wagered for your next ticket` : `${short(d.raffle.prizeUsd)} shared by the winning tickets`,
      right: d.raffle.canClaimFree ? '<span class="ci-cta">Get it</span>' : d.raffle.tickets ? `<span class="ci-num">${d.raffle.tickets}</span>` : '', act: 'data-view', val: 'raffle',
    }));
  if (d.mission) {
    const m = d.mission;
    const prog = m.unit === 'usd' ? `${usd(m.have, true)} of ${usd(m.need, true)}` : `${m.have} of ${m.need}`;
    const reward = m.reward.type === 'cash' ? usd(m.reward.usd, true) : `${m.reward.count} free spins on ${esc(m.reward.gameName)}`;
    rows.push(row({
      icon: 'target', foil: 'platinum', kicker: 'Today’s mission',
      title: m.state === 'ready' ? 'Done: your reward is ready' : m.state === 'claimed' ? 'Done and claimed' : esc(m.title),
      sub: m.state === 'ready' || m.state === 'claimed' ? `You earned ${reward}` : `${prog} · wins ${reward}`,
      bar: m.state === 'claimed' || m.state === 'ready' ? 1 : m.have / Math.max(1, m.need), right: m.state === 'ready' ? '<span class="ci-cta">Claim</span>' : '', act: 'data-missions', tone: m.state === 'ready' ? 'hot' : '',
    }));
  }
  const today = `<div class="ci-list">${rows.join('')}</div>
    ${unread ? `<button type="button" class="ci-notes" data-ci-go="data-notes">${svg('bell')}<span><b>${unread} unread notification${unread === 1 ? '' : 's'}</b>${notes[0] ? `<small>${esc(notes[0].title)}</small>` : ''}</span><em>Open</em></button>` : ''}`;

  // ---------------------------------------------------------------- Since you left
  const items: { at: number; html: string; act?: string; val?: string }[] = [];
  // site news: anyone last here before the sportsbook opened hears about it first
  // new features: in Since you left until they've tried it (for its first two weeks)
  const stk = c.stacks?.();
  if (stk?.on && !stk.opened && Date.now() < BET_STACKS_OPENED + 14 * 86_400_000)
    items.push({ at: Date.now() + 1, act: 'data-sb-stack', html: `<span class="ci-dot win">${svg('betstacks')}</span><span><b>New: Bet Stacks</b><small>Picks made for you, each boosted +15%, plus free bets on our games</small></span>` });
  if (since < SPORTS_OPENED)
    items.push({ at: Date.now(), act: 'data-view', val: 'sports', html: `<span class="ci-dot win">${svg('sports')}</span><span><b>We launched a sportsbook</b><small>NFL, NBA, NHL, soccer and more, with live prices and same game parlays. Your sports bets count toward rakeback, races and raffles</small></span>` });
  for (const dr of d.happened.draws)
    items.push({ at: Date.now() - 1, act: 'data-view', val: 'raffle', html: `<span class="ci-dot ${dr.won ? 'win' : ''}">${svg('ticket')}</span><span><b>Raffle #${dr.no} was drawn</b><small>${dr.won ? `You won ${usd(dr.won, true)}. It’s in your balance.` : `${dr.winners} tickets shared ${short(dr.prizeUsd)}. Watch the replay.`}</small></span>` });
  const y = d.race?.yesterday;
  if (y && y.rank && Date.now() - since > 3_600_000)
    items.push({ at: Date.now() - 2, act: 'data-view', val: 'races', html: `<span class="ci-dot ${y.prizeUsd ? 'win' : ''}">${svg('races')}</span><span><b>Yesterday’s race: ${ord(y.rank)}</b><small>${y.prizeUsd ? `You won ${usd(y.prizeUsd, true)}` : 'Outside the prizes this time'}</small></span>` });
  // tournaments they played that finished while they were away: where they came, and the prize if they won one
  for (const t of d.happened.tours ?? [])
    items.push({ at: t.at, act: 'data-view', val: 'tournaments', html: `<span class="ci-dot ${t.prizeUsd ? 'win' : ''}">${svg('trophy')}</span><span><b>${t.prizeUsd ? `You won ${usd(t.prizeUsd, true)} in ${esc(t.name)}` : `${esc(t.name)}: you finished ${ord(t.rank)}`}</b><small>${t.prizeUsd ? `Finished ${ord(t.rank)}. It’s in your balance.` : 'The top 10 share the pool. See the next one'}</small></span>` });
  // sports bets graded while they were away: winners one by one (up to three), then the rest in one line
  const wins = graded.filter((b) => b.status === 'won');
  for (const b of wins.slice(0, 3))
    items.push({ at: b.settledAt ?? Date.now(), act: 'data-view', val: 'sports/my-bets', html: `<span class="ci-dot win">${svg('check')}</span><span><b>${esc(betTitle(b))} won ${usd(b.paid - b.stake, true)}</b><small>${usd(b.paid, true)} paid to your balance at ${b.dec >= 2 ? `+${Math.round((b.dec - 1) * 100)}` : `-${Math.round(100 / (b.dec - 1))}`}</small></span>` });
  const rest = graded.filter((b) => !wins.slice(0, 3).includes(b));
  if (rest.length === 1) {
    const b = rest[0]!;
    const what = b.status === 'lost' ? `lost. Stake ${usd(b.stake, true)}` : b.status === 'cashout' ? `cashed out for ${usd(b.paid, true)}` : b.status === 'push' ? `pushed: ${usd(b.stake, true)} back` : `won ${usd(b.paid - b.stake, true)}`;
    items.push({ at: b.settledAt ?? Date.now(), act: 'data-view', val: 'sports/my-bets', html: `<span class="ci-dot ${b.status === 'won' ? 'win' : ''}">${svg('bets')}</span><span><b>${esc(betTitle(b))}</b><small>Graded while you were away: ${what}</small></span>` });
  } else if (rest.length > 1) {
    const back = rest.reduce((a, b) => a + (b.status === 'lost' ? 0 : b.paid), 0);
    const count = (k: SportsBet['status'], w: string) => { const n = rest.filter((b) => b.status === k).length; return n ? `${n} ${w}` : ''; };
    const parts = [count('won', 'won'), count('lost', 'lost'), count('cashout', 'cashed out'), count('push', 'pushed')].filter(Boolean).join(', ');
    items.push({ at: rest[0]!.settledAt ?? Date.now(), act: 'data-view', val: 'sports/my-bets', html: `<span class="ci-dot ${back ? 'win' : ''}">${svg('bets')}</span><span><b>${wins.length ? `${rest.length} more sports bets graded` : `${rest.length} sports bets graded`}</b><small>${parts}${back ? `. ${usd(back, true)} back to your balance` : ''}. See them in My Bets</small></span>` });
  }
  for (const t of d.happened.tips) items.push({ at: t.at, html: `<span class="ci-dot win">${svg('gift')}</span><span><b>${esc(t.from)} tipped you ${usd(t.amountUsd, true)}</b><small>${ago(t.at)}</small></span>` });
  for (const id of d.happened.games.slice(0, 4)) {
    const g = byId(id);
    if (g) items.push({ at: Date.now() - 3, act: 'data-play', val: id, html: `<span class="ci-dot img">${art(g)}</span><span><b>New game: ${esc(g.name)}</b><small>Out while you were away. Tap to play</small></span>` });
  }
  // a new game's bell note is the same news as the "New" line above: show it once
  // a tournament result's bell note is the same news as its line above: show it once
  // and a new feature's bell note is the same as its line here: show it once
  for (const n of notes.filter((x) => !x.id.startsWith('launch-') && !x.id.startsWith('feature-') && x.kind !== 'tour').slice(0, 6)) {
    const m = /^(data-[\w-]+)(?:="([^"]*)")?$/.exec(n.go ?? '');
    items.push({ at: n.at, act: m ? m[1] : 'data-notes', val: m ? m[2] : undefined, html: `${m?.[1] === 'data-play' && byId(m[2] ?? '') ? `<span class="ci-dot img">${art(byId(m[2] ?? '')!)}</span>` : `<span class="ci-dot k-${esc(n.kind ?? 'note')}">${svg(NOTE_ICON[n.id.startsWith('raffle-') ? 'raffle' : n.kind ?? ''] ?? 'bell')}</span>`}<span><b>${esc(n.title)}</b><small>${esc(n.body)}</small></span>` });
  }
  const since2 = items.length
    ? `<ul class="ci-feed">${items.map((x) => `<li><button type="button" ${x.act ? `data-ci-go="${esc(x.act)}"` : ''} ${x.val ? `data-ci-val="${esc(x.val)}"` : ''}>${x.html}</button></li>`).join('')}</ul>`
    : `<div class="ci-empty">${svg('spark')}<b>All quiet</b><small>Nothing new since your last visit.</small></div>`;

  // ---------------------------------------------------------------- For you
  const tile = (g?: Game) => (g ? `<button type="button" class="ci-tile" data-ci-go="data-play" data-ci-val="${esc(g.id)}" aria-label="Play ${esc(g.name)}">${art(g)}<span>${esc(g.name)}</span></button>` : '');
  const recent = c.recent().map(byId).filter(Boolean).slice(0, 3) as Game[];
  const picks = c.picks().map(byId).filter((g): g is Game => !!g && !recent.includes(g)).slice(0, 6 - recent.length);
  const forYou = `${recent.length ? `<h4 class="ci-h">Jump back in</h4><div class="ci-tiles">${recent.map(tile).join('')}</div>` : ''}
    <h4 class="ci-h">Picked for you</h4><div class="ci-tiles">${picks.map(tile).join('')}</div>`;

  const lev = d.vip;
  const { panel, close } = c.modal(
    `<div class="ci" data-ci>
      <header class="ci-head">
        <span class="ci-medal">${c.badge(lev.tier)}</span>
        <div class="ci-hi"><small>Welcome back${Date.now() - since > 3_600_000 ? ` · away ${awayFor(since)}` : ''}</small><h2>${esc(first)}</h2>
          <div class="ci-lv"><b>${esc(lev.level)}</b>${lev.next ? `<i class="ci-bar"><i style="width:${Math.round(lev.progress * 100)}%"></i></i><span>${Math.round(lev.progress * 100)}% to ${esc(lev.next)}</span>` : '<span>Top level</span>'}</div></div>
      </header>
      <div class="ci-tabs" role="tablist">
        <button role="tab" class="on" aria-selected="true" data-ci-tab="today">Today</button>
        <button role="tab" aria-selected="false" data-ci-tab="since">Since you left${items.length ? `<em>${items.length}</em>` : ''}</button>
        <button role="tab" aria-selected="false" data-ci-tab="you">For you</button>
      </div>
      <div class="ci-body">
        <section data-ci-pane="today">${today}</section>
        <section data-ci-pane="since" hidden>${since2}</section>
        <section data-ci-pane="you" hidden>${forYou}</section>
      </div>
      <div class="ci-foot"><button type="button" class="ci-go" data-ci-close>Let’s play</button></div>
    </div>`,
    { onClose: () => (openNow = false) },
  );
  panel.classList.add('lo-panel', 'ci-panel');
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const tab = t.closest<HTMLElement>('[data-ci-tab]');
    if (tab) {
      panel.querySelectorAll<HTMLElement>('[data-ci-tab]').forEach((b) => {
        b.classList.toggle('on', b === tab);
        b.setAttribute('aria-selected', String(b === tab));
      });
      panel.querySelectorAll<HTMLElement>('[data-ci-pane]').forEach((p) => (p.hidden = p.dataset.ciPane !== tab.dataset.ciTab));
      return;
    }
    if (t.closest('[data-ci-close]')) return close();
    const go = t.closest<HTMLElement>('[data-ci-go]');
    if (go) {
      close();
      c.act(go.dataset.ciGo!, go.dataset.ciVal);
    }
  });
}
/** when Bet Stacks went live: in Since you left for anyone last here before it, and marked New on Today for two weeks */
const BET_STACKS_OPENED = Date.parse('2026-12-22T22:00:00Z');
/** when Sports opened to everyone: shown in Since you left to anyone last here before it */
const SPORTS_OPENED = Date.parse('2026-12-21T15:00:00Z');
