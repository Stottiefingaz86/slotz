/**
 * The Daily Race in the lobby: the side-nav widget, the popup (clock, your place, prize and wager, the board),
 * the Races page, and the card the home page shows. Everything reads one `race` call from the platform.
 */

type Row = { rank: number; name: string; mine: boolean; wageredUsd: number; prizeUsd: number };
export type Race = {
  name: string;
  poolUsd: number;
  paid: number;
  startsAt: number;
  endsAt: number;
  racers: number;
  board: Row[];
  cutUsd: number;
  me: Row;
  yesterday: { day: string; rank: number; prizeUsd: number; claimed: boolean };
};
export interface RaceCtx {
  call<T>(method: string, args?: Record<string, unknown>): Promise<T>;
  esc(s: string): string;
  svg(name: string, cls?: string): string;
  modal(html: string, opts?: { wide?: boolean; sheet?: boolean; onClose?: () => void }): { panel: HTMLElement; close: () => void };
  openRewards(): void;
  signedIn(): boolean;
  /** re-draw whatever shows the race (nav, page) */
  changed(): void;
}

let c: RaceCtx;
let race: Race | null = null;
let full: Race | null = null;
let loading: Promise<void> | null = null;

export function initRace(ctx: RaceCtx) {
  c = ctx;
  void load();
  // the board moves as people play: refresh every half minute, and the clocks every second
  setInterval(() => void load(), 30_000);
  setInterval(tick, 1000);
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-race]')) {
      e.preventDefault();
      void open();
    }
    if (t.closest('[data-race-claim]')) c.openRewards();
  });
}
export async function load() {
  if (loading) return loading;
  loading = c
    .call<Race>('race', { rows: 30 })
    .then((r) => {
      race = r;
      c.changed();
    })
    .catch(() => undefined)
    .finally(() => (loading = null));
  return loading;
}
export const current = () => race;

const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const usd0 = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const short = (n: number) => (n >= 1000 ? `$${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k` : usd0(n));
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const pad = (n: number) => String(n).padStart(2, '0');
function tick() {
  if (!race) return;
  const left = race.endsAt - Date.now();
  if (left <= 0) {
    race = null;
    void load();
    return;
  }
  const p = parts(left);
  document.querySelectorAll<HTMLElement>('[data-rc-h]').forEach((el) => (el.textContent = pad(p.h)));
  document.querySelectorAll<HTMLElement>('[data-rc-m]').forEach((el) => (el.textContent = pad(p.m)));
  document.querySelectorAll<HTMLElement>('[data-rc-s]').forEach((el) => (el.textContent = pad(p.s)));
  document.querySelectorAll<HTMLElement>('[data-rc-left]').forEach((el) => (el.textContent = p.h ? `${p.h}h ${pad(p.m)}m` : `${p.m}m ${pad(p.s)}s`));
  const done = 1 - left / (race.endsAt - race.startsAt);
  document.querySelectorAll<HTMLElement>('[data-rc-ring]').forEach((el) => el.style.setProperty('--p', String(done)));
}

// ------------------------------------------------------------------ side nav widget
/** sits with Daily Missions and the VIP Club at the foot of the side nav */
export function navCard() {
  const r = race;
  const sub = !r ? 'Top 100 share $25k' : r.me.rank ? `${ord(r.me.rank)} · ${short(r.me.wageredUsd)} wagered` : 'Your first bet enters you';
  const left = r ? parts(r.endsAt - Date.now()) : null;
  return `<button class="sn-mission sn-race" data-race data-tip="Daily Race" aria-label="Daily Race">
    <span class="snm-ic foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="snm-flag" aria-hidden="true"></i>${r?.yesterday.prizeUsd && !r.yesterday.claimed ? '<b class="snm-dot">1</b>' : ''}</span>
    <span class="snm-t"><b>${c.esc(r?.name ?? '$25k Race')}</b><small>${c.esc(sub)}</small><span class="snm-clock">${c.svg('recent')}<em data-rc-left>${left ? (left.h ? `${left.h}h ${pad(left.m)}m` : `${left.m}m ${pad(left.s)}s`) : ''}</em> left</span></span>
  </button>`;
}

// ------------------------------------------------------------------ the popup and the page share their parts
function head(r: Race) {
  // Stake's structure, our finish: a plain title row, then one holographic medal as the centrepiece
  return `<div class="rc-hd">${c.svg('races')}<b>${c.esc(r.name)}</b></div>
    <div class="rc-medal"><span class="rc-plate foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="rc-flag" aria-hidden="true"></i></span></div>`;
}
const about = (r: Race) =>
  `<p class="rc-about"><b>Every wager matters.</b> Race to the top of today’s leaderboard: the more you play, the higher you climb. The top ${r.paid} share ${usd0(r.poolUsd)} at midnight UTC, and your prize waits in Rewards.</p>`;
function clock(r: Race) {
  const p = parts(r.endsAt - Date.now());
  return `<div class="rc-clock" aria-label="Time left"><div><b data-rc-h>${pad(p.h)}</b><small>Hours</small></div><div><b data-rc-m>${pad(p.m)}</b><small>Minutes</small></div><div><b data-rc-s>${pad(p.s)}</b><small>Seconds</small></div></div>`;
}
function mine(r: Race) {
  const me = r.me;
  const gap = r.cutUsd - me.wageredUsd;
  const line = !c.signedIn()
    ? 'Sign in and play: every real-money bet counts.'
    : me.rank && me.rank <= r.paid
      ? `You’re in the money. Keep playing to hold ${ord(me.rank)} or climb higher.`
      : me.rank && gap > 0
        ? `You’re ${ord(me.rank)}. Wager <b>${usd(gap + 0.01)}</b> more today to reach the top ${r.paid}.`
        : !me.rank
        ? `Everyone’s in: your first bet on any game puts you on the board. ${usd0(r.cutUsd)} wagered today makes the top ${r.paid}.`
        : 'Everyone’s in: your first bet on any game puts you on the board.';
  return `<div class="rc-me"><div><small>Your position</small><b>${me.rank ? ord(me.rank) : '—'}</b></div><div><small>Your current prize</small><b>${me.prizeUsd ? usd(me.prizeUsd) : '$0.00'}</b></div><div><small>Your wagered</small><b>${usd(me.wageredUsd)}</b></div></div>
    <p class="rc-line">${line}</p>
    ${r.yesterday.prizeUsd && !r.yesterday.claimed ? `<div class="rc-claim"><span>${c.svg('gift')}You finished <b>${ord(r.yesterday.rank)}</b> yesterday: <b>${usd(r.yesterday.prizeUsd)}</b> is waiting in Rewards.</span><button data-race-claim>Claim</button></div>` : ''}`;
}
function board(r: Race, n = 10) {
  const rows = r.board
    .slice(0, n)
    .map((x) => `<tr class="${x.mine ? 'mine' : ''}"><td><span class="tb-rank r${Math.min(x.rank, 4)}">${x.rank}</span></td><td class="tb-n">${c.esc(x.name)}</td><td>${usd(x.wageredUsd)}</td><td class="tb-z">${usd(x.prizeUsd)}</td></tr>`)
    .join('');
  const me = r.me.rank && !r.board.slice(0, n).some((x) => x.mine) ? `<tr class="mine gap"><td><span class="tb-rank r4">${r.me.rank}</span></td><td class="tb-n">You</td><td>${usd(r.me.wageredUsd)}</td><td class="tb-z">${r.me.prizeUsd ? usd(r.me.prizeUsd) : '—'}</td></tr>` : '';
  return `<table class="tb rc-tb"><thead><tr><th>Rank</th><th>Player</th><th>Wagered</th><th>Prize</th></tr></thead><tbody>${rows}${me}</tbody></table>`;
}
const fine = (r: Race) =>
  `<p class="ts-fine">Every real-money bet on any game counts, at its value in US dollars. The race runs from 00:00 to 24:00 UTC; the top ${r.paid} share ${usd0(r.poolUsd)}, more for higher places, and prizes wait in Rewards the next day.</p>`;

/** the board in the popup: the first n rows, your row pinned to the bottom while you're out of view */
function board2(r: Race, n: number) {
  const list = r.board.slice(0, n);
  const rows = list.map((x) => `<tr class="${x.mine ? 'mine' : ''}"><td><span class="tb-rank r${Math.min(x.rank, 4)}">${x.rank}</span></td><td class="tb-n">${c.esc(x.name)}${x.mine ? ' <em class="rc-you">You</em>' : ''}</td><td>${usd(x.wageredUsd)}</td><td class="tb-z">${x.prizeUsd ? usd(x.prizeUsd) : '—'}</td></tr>`).join('');
  const meIn = list.some((x) => x.mine);
  const me = !meIn ? `<tr class="mine stick"><td><span class="tb-rank r4">${r.me.rank || '—'}</span></td><td class="tb-n">You</td><td>${usd(r.me.wageredUsd)}</td><td class="tb-z">${r.me.prizeUsd ? usd(r.me.prizeUsd) : '—'}</td></tr>` : '';
  return `<table class="tb rc-tb"><thead><tr><th>Rank</th><th>Player</th><th>Wagered</th><th>Prize</th></tr></thead><tbody>${rows}${me}</tbody></table>`;
}
export async function open() {
  if (!race) await load();
  const r0 = race;
  if (!r0) return;
  // one tall page: the race at a glance, then the top 10 right below it (your row pinned), and Show more
  let shown = 10;
  let deep: Race | null = null;
  const lbHtml = (r: Race) => {
    const max = Math.min(r.paid, deep ? deep.board.length : r.board.length + 1000);
    return `<div class="rc2-lbh"><b>Leaderboard</b><small>${r.racers.toLocaleString('en-US')} racing today · top ${r.paid} paid</small></div>
      <div class="rc2-scroll" data-rc-scroll>${board2(deep ?? r, shown)}</div>
      ${shown < max ? `<button class="rc2-more" data-rc-more>Show more${c.svg('chev', 'ic rc2-dn')}</button>` : ''}`;
  };
  const summary = `${head(r0)}${clock(r0)}${mine(r0)}<p class="rc-about"><b>Every wager matters.</b> The top ${r0.paid} share ${usd0(r0.poolUsd)} at midnight UTC; prizes wait in Rewards.</p>`;
  // phones: a bottom sheet like every other popup; wider screens: the centred card
  const { panel } = c.modal(`<div class="rc rc-pop rc2"><div class="rc2-sum">${summary}</div><div class="rc2-lb" data-rc-lbw>${lbHtml(r0)}</div></div>`, { sheet: true });
  panel.classList.add('rc-panel', 'rc-tall');
  panel.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest('[data-rc-more]')) return;
    const sc = panel.querySelector<HTMLElement>('[data-rc-scroll]');
    const top = sc?.scrollTop ?? 0;
    shown += 20;
    if (!deep && shown > (race ?? r0).board.length) {
      try {
        deep = await c.call<Race>('race', { rows: 100 });
      } catch {
        /* keep what we have */
      }
    }
    const w = panel.querySelector<HTMLElement>('[data-rc-lbw]');
    if (w) w.innerHTML = lbHtml(deep ?? race ?? r0);
    const sc2 = panel.querySelector<HTMLElement>('[data-rc-scroll]');
    if (sc2) sc2.scrollTop = top + 220;
  });
}

/** the Races page: the race at full size, the top 100 and how prizes fall */
export function page() {
  if (!full) {
    void c.call<Race>('race', { rows: 100 }).then((r) => {
      full = r;
      c.changed();
    });
    return `<section class="tp"><div class="tp-h"><h1>Races</h1></div><div class="pl-tsk">${'<i></i>'.repeat(6)}</div></section>`;
  }
  const r = full;
  setTimeout(() => (full = null), 15_000); // the next visit (or refresh) fetches a fresh board
  const pz = [1, 2, 3, 4, 5, 10, 25, 50, 100];
  return `<section class="tp rp">
    <div class="rp-grid">
      <div class="rc rp-main">${head(r)}${clock(r)}${mine(r)}${about(r)}</div>
      <aside class="rp-side"><h3 class="ts-h">Prizes</h3><ol class="ts-pz">${pz.map((k) => `<li><span>${ord(k)}</span><b>${usd(prize(r, k))}</b></li>`).join('')}</ol>${fine(r)}</aside>
    </div>
    <h3 class="ts-h">Leaderboard <small>Top ${r.board.length} of ${r.racers.toLocaleString('en-US')}</small></h3>${board(r, 100)}
  </section>`;
}
function prize(r: Race, rank: number) {
  const row = r.board.find((x) => x.rank === rank);
  if (row) return row.prizeUsd;
  // 1/rank of the pool, normalised over the paid places (as the platform pays it)
  let h = 0;
  for (let i = 1; i <= r.paid; i++) h += 1 / i;
  return Math.floor((r.poolUsd / h / rank) * 100) / 100;
}

/** the home page's race card: our brand look, a purple foil pack (crimped edge, holo sheen, the clock on a sticker) */
export function homeCard() {
  const r = race;
  if (!r) return '';
  const left = parts(r.endsAt - Date.now());
  const top = r.board.slice(0, 3);
  return `<div class="rh4" data-race role="button" tabindex="0"><i class="lv4-glare" aria-hidden="true"></i>
    <div class="rh4-top"><span class="rh4-t"><small><i class="rc-flag" aria-hidden="true"></i>Daily race</small><b>${c.esc(r.name)}</b></span>
      <span class="rh4-clock"><small>Ends in</small><b data-rc-left>${left.h ? `${left.h}h ${pad(left.m)}m` : `${left.m}m ${pad(left.s)}s`}</b></span></div>
    <div class="rh4-mid">
      <div class="rh4-pool"><small>Prize pool</small><b>${usd0(r.poolUsd)}</b><em>Shared by the top ${r.paid}, every day</em></div>
      <ol class="rh4-lb">${top.map((x) => `<li><span class="rh4-r r${x.rank}">${x.rank}</span><b>${c.esc(x.name)}</b><em>${usd0(x.wageredUsd)}</em></li>`).join('')}</ol>
    </div>
    <div class="rh4-me"><span>${r.me.rank ? `You’re <b>${ord(r.me.rank)}</b> · ${usd(r.me.wageredUsd)} wagered${r.me.prizeUsd ? ` · <b>${usd(r.me.prizeUsd)}</b> prize` : ''}` : 'Your first bet on any game enters you'}</span><span class="rh4-go">Leaderboard${c.svg('chev')}</span></div>
  </div>`;
}
