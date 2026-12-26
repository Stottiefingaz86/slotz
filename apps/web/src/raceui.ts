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
  /** claim yesterday's prize straight from the banner (balance, confetti); rejects with a message */
  claimRace(btn: HTMLElement): Promise<void>;
  /** the house foil (crimp, seal, sheen) and the pointer light that drives it */
  foil: string;
  foilLight(el: HTMLElement | null): void;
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
  setInterval(() => !document.hidden && void load(), 30_000);
  document.addEventListener('visibilitychange', () => !document.hidden && void load());
  setInterval(tick, 1000);
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-race]')) {
      e.preventDefault();
      void open();
    }
    const cb = t.closest<HTMLButtonElement>('[data-race-claim]');
    if (cb && !cb.disabled) {
      e.preventDefault();
      cb.disabled = true;
      cb.textContent = 'Claiming…';
      void c
        .claimRace(cb)
        .then(() => {
          // the banner says so in place; everywhere else it goes on the next draw
          const box = cb.closest<HTMLElement>('.rc-claim');
          if (box) box.innerHTML = `<span>${c.svg('gift')}<span>Claimed: <b>${box.dataset.prize ?? 'your prize'}</b> is in your balance.</span></span>`;
          if (race) race.yesterday.claimed = true;
          if (full) full.yesterday.claimed = true;
          setTimeout(() => c.changed(), 2500);
        })
        .catch((er: unknown) => {
          cb.disabled = false;
          cb.textContent = 'Claim';
          const box = cb.closest<HTMLElement>('.rc-claim');
          box?.querySelector('.rc-err')?.remove();
          box?.insertAdjacentHTML('beforeend', `<p class="rc-err" role="alert">${c.esc(er instanceof Error ? er.message.replace(/^[A-Z_]+:\s*/, '') : 'That didn’t work. Try again.')}</p>`);
        });
    }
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
  const sub = !r ? 'Daily race' : r.me.rank ? `${ord(r.me.rank)} · ${short(r.me.wageredUsd)} wagered` : 'Your first bet enters you';
  const left = r ? parts(r.endsAt - Date.now()) : null;
  return `<button class="sn-mission sn-race" data-race data-tip="Daily Race" aria-label="Daily Race">
    <span class="snm-icw"><span class="snm-ic foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="snm-flag" aria-hidden="true"></i></span>${r?.yesterday.prizeUsd && !r.yesterday.claimed ? '<b class="snm-dot">1</b>' : ''}</span>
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
    ${r.yesterday.prizeUsd && !r.yesterday.claimed ? `<div class="rc-claim" data-prize="${usd(r.yesterday.prizeUsd)}"><span>${c.svg('gift')}<span>You finished <b>${ord(r.yesterday.rank)}</b> in yesterday’s race and won <b>${usd(r.yesterday.prizeUsd)}</b>.</span></span><button data-race-claim>Claim</button></div>` : ''}`;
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

/** the popup's hero: the house foil popup art (as VIP Match and the free spins popups), the race art, the pool
 * large, and a glass strip with the clock and how far through the day we are */
function hero(r: Race) {
  const p = parts(r.endsAt - Date.now());
  const done = Math.min(1, Math.max(0, 1 - (r.endsAt - Date.now()) / (r.endsAt - r.startsAt)));
  // the race flag, big, in holo foil (as the mission ticket and the tournaments trophy)
  const ink = c.svg('races', 'x').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, '#000');
  const flag = `<i class="rc3-flag" aria-hidden="true" style="--m:url('data:image/svg+xml,${encodeURIComponent(ink)}')"><b></b></i>`;
  return `<div class="ob-spins-art ob-foil rc3-art"><img src="art/banners/race.jpg" alt=""><i class="ob-art-fade" aria-hidden="true"></i>${c.foil}${flag}
    <div class="ob-art-c"><span class="ob-sticker">Daily Race</span><b class="vmx-big rc3-big">${usd0(r.poolUsd)}</b>
      <div class="rc3-strip"><span class="rc3-clock"><small>Ends in</small><b><span data-rc-h>${pad(p.h)}</span>:<span data-rc-m>${pad(p.m)}</span>:<span data-rc-s>${pad(p.s)}</span></b></span>
        <span class="rc3-how"><button type="button" data-rc-how aria-expanded="false">${c.svg('info')}How it works</button>
          <span class="rc3-tip" role="tooltip"><b>How the race works</b><ul>
            <li>Every real-money bet on any game counts, at its value in US dollars.</li>
            <li>The more you wager today, the higher you climb.</li>
            <li>The top ${r.paid} share ${usd0(r.poolUsd)}: higher places win more.</li>
            <li>The race runs 00:00 to 24:00 UTC, then starts again.</li>
            <li>Prizes wait in Rewards the next day, ready to claim.</li>
          </ul></span></span></div></div>
  </div>`;
}
/** you: place, prize and wager, and exactly what it takes to move up */
function you(r: Race) {
  const me = r.me;
  const above = me.rank > 1 ? r.board.find((x) => x.rank === me.rank - 1) : undefined;
  const below = me.rank === 1 ? r.board.find((x) => x.rank === 2) : undefined;
  let goal = '';
  let pct = 0;
  if (!c.signedIn()) goal = 'Sign in and play: every real-money bet counts.';
  else if (!me.rank) goal = `Your first bet on any game puts you on the board. ${usd0(r.cutUsd)} wagered today makes the top ${r.paid}.`;
  else if (me.rank === 1) {
    goal = below ? `You’re leading by <b>${usd(me.wageredUsd - below.wageredUsd)}</b>. Keep playing to hold 1st.` : 'You’re leading. Keep playing to hold 1st.';
    pct = 1;
  } else if (me.rank > r.paid) {
    const gap = r.cutUsd - me.wageredUsd + 0.01;
    goal = `Wager <b>${usd(gap)}</b> more to reach the top ${r.paid} and a prize.`;
    pct = r.cutUsd ? me.wageredUsd / r.cutUsd : 0;
  } else if (above) {
    const gap = above.wageredUsd - me.wageredUsd + 0.01;
    goal = `Wager <b>${usd(gap)}</b> more to pass ${c.esc(above.name)} into ${ord(me.rank - 1)} (<b>${usd(prize(r, me.rank - 1))}</b>).`;
    pct = above.wageredUsd ? me.wageredUsd / above.wageredUsd : 0;
  }
  return `<div class="rc3-you">
      <div class="rc3-rank${me.rank && me.rank <= 3 ? ` r${me.rank}` : ''}"><small>Your place</small><b>${me.rank ? ord(me.rank) : '—'}</b></div>
      <div class="rc3-stat"><small>Prize now</small><b>${me.prizeUsd ? usd(me.prizeUsd) : '$0.00'}</b></div>
      <div class="rc3-stat"><small>Wagered</small><b>${usd(me.wageredUsd)}</b></div>
    </div>
    <div class="rc3-goal">${pct ? `<span class="rc3-bar"><i style="width:${Math.round(Math.min(1, pct) * 100)}%"></i></span>` : ''}<p>${goal}</p></div>
    ${r.yesterday.prizeUsd && !r.yesterday.claimed ? `<div class="rc-claim" data-prize="${usd(r.yesterday.prizeUsd)}"><span>${c.svg('gift')}<span>You finished <b>${ord(r.yesterday.rank)}</b> in yesterday’s race and won <b>${usd(r.yesterday.prizeUsd)}</b>.</span></span><button data-race-claim>Claim</button></div>` : ''}`;
}
/** the top three, as a podium: who's there now and what the place pays */
function podium(r: Race) {
  const spot = (k: number) => {
    const x = r.board.find((y) => y.rank === k);
    return `<div class="rc3-pd p${k}${x?.mine ? ' mine' : ''}"><span class="rc3-medal foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><em>${k}</em></span>
      <b>${x ? c.esc(x.name) : 'Open'}</b><small>${x ? `${usd0(x.wageredUsd)} wagered` : 'Nobody yet'}</small><strong>${usd0(prize(r, k))}</strong></div>`;
  };
  return `<div class="rc3-podium">${spot(2)}${spot(1)}${spot(3)}</div>`;
}
/** the leaderboard as one ranked table: every paid place from 1st, who holds it (or an open seat) and what it pays;
 *  your row pinned underneath while you're out of view */
function table(r: Race, from: number, n: number) {
  const rows: string[] = [];
  for (let k = from + 1; k <= Math.min(from + n, r.paid); k++) {
    const x = r.board.find((y) => y.rank === k);
    const medal = k <= 3 ? ` m${k}` : '';
    rows.push(`<li class="${x?.mine ? 'mine' : ''}${x ? '' : ' open'}"><span class="rc4-r${medal}"><em>${k}</em></span><b>${x ? c.esc(x.mine ? 'You' : x.name) : 'Open seat'}</b><span class="rc4-w">${x ? usd(x.wageredUsd) : '—'}</span><span class="rc4-z">${usd(x?.prizeUsd || prize(r, k))}</span></li>`);
  }
  return `<div class="rc4-card"><div class="rc4-cols"><span>#</span><span>Player</span><span>Wagered</span><span>Prize</span></div><ol class="rc4-list">${rows.join('')}</ol></div>`;
}
/** the board below the podium (4th down), your row pinned while you're out of view */
function rest(r: Race, n: number) {
  const list = r.board.filter((x) => x.rank > 3).slice(0, n);
  const row = (x: Row, cls = '') => `<li class="${x.mine ? 'mine' : ''} ${cls}"><span class="rc3-n">${x.rank || '—'}</span><b>${c.esc(x.mine ? 'You' : x.name)}${x.mine && x.name !== 'You' ? ` <em class="rc-you">${c.esc(x.name)}</em>` : ''}</b><span class="rc3-w">${usd(x.wageredUsd)}</span><span class="rc3-z">${x.prizeUsd ? usd(x.prizeUsd) : '—'}</span></li>`;
  const meIn = r.me.rank <= 3 || list.some((x) => x.mine);
  const rows = list.map((x) => row(x)).join('');
  const empty = !list.length ? `<li class="rc3-empty">Places 4 to ${r.paid} are open: ${usd0(prize(r, 4))} for 4th down to ${usd(prize(r, r.paid))} for ${ord(r.paid)}.</li>` : '';
  return `<ol class="rc3-list">${rows}${empty}${!meIn && c.signedIn() ? row({ ...r.me, name: 'You', mine: true }, 'stick') : ''}</ol>`;
}
export async function open() {
  if (!race) await load();
  const r0 = race;
  if (!r0) return;
  const PER = 10;
  let pg = 0;
  let deep: Race | null = null;
  const pages = (r: Race) => Math.ceil(r.paid / PER);
  const lbHtml = (r: Race) => {
    const n = pages(r);
    return `<div class="rc3-lbh"><b>Leaderboard</b><span class="rc4-chips"><em>Top ${r.paid} paid</em></span></div>
      <div data-rc-scroll>${table(deep ?? r, pg * PER, PER)}</div>
      <div class="mb-pager rc5-pager"><span>Places ${pg * PER + 1}–${Math.min(r.paid, pg * PER + PER)}</span><button type="button" data-rc-pg="${pg - 1}" aria-label="Higher places" ${pg === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><b>${pg + 1} / ${n}</b><button type="button" data-rc-pg="${pg + 1}" aria-label="Lower places" ${pg >= n - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
  };
  const { panel } = c.modal(`<div class="ob-spins vmx rc3">${hero(r0)}<div class="rc3-body">${claimLine(r0)}<div data-rc-lbw>${lbHtml(r0)}</div>${ticket(r0)}</div></div>`, { sheet: true });
  panel.classList.add('ob-panel', 'ob-panel-spins', 'rc3-panel');
  c.foilLight(panel.querySelector<HTMLElement>('.ob-foil'));
  panel.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const how = panel.querySelector<HTMLElement>('.rc3-how');
    if (t.closest('[data-rc-how]') && how) {
      const open = how.classList.toggle('open');
      how.querySelector('button')!.setAttribute('aria-expanded', String(open));
      return;
    }
    if (how && !t.closest('.rc3-tip')) how.classList.remove('open');
    const b = t.closest<HTMLButtonElement>('[data-rc-pg]');
    if (!b || b.disabled) return;
    const r = race ?? r0;
    pg = Math.max(0, Math.min(pages(r) - 1, Number(b.dataset.rcPg)));
    // the first page comes with the race; later pages need the full top places, fetched once
    if (!deep && (pg + 1) * PER > r.board.length) {
      try {
        deep = await c.call<Race>('race', { rows: r.paid });
      } catch {
        /* keep what we have */
      }
    }
    const w = panel.querySelector<HTMLElement>('[data-rc-lbw]');
    if (w) w.innerHTML = lbHtml(deep ?? race ?? r0);
  });
}

/** yesterday's prize, if it's waiting */
function claimLine(r: Race) {
  return r.yesterday.prizeUsd && !r.yesterday.claimed ? `<div class="rc-claim" data-prize="${usd(r.yesterday.prizeUsd)}"><span>${c.svg('gift')}<span>You finished <b>${ord(r.yesterday.rank)}</b> in yesterday’s race and won <b>${usd(r.yesterday.prizeUsd)}</b>.</span></span><button data-race-claim>Claim</button></div>` : '';
}
/** you, always in view at the foot of the popup: a white holo ticket with your place, wager, prize and what's next */
function ticket(r: Race) {
  const me = r.me;
  let goal = '';
  if (!c.signedIn()) goal = 'Sign in and play: every real-money bet counts.';
  else if (!me.rank) goal = `Your first bet puts you on the board. ${usd0(r.cutUsd)} wagered makes the top ${r.paid}.`;
  else if (me.rank === 1) goal = 'You’re leading. Keep playing to hold 1st.';
  else if (me.rank > r.paid) goal = `Wager ${usd(r.cutUsd - me.wageredUsd + 0.01)} more to reach the top ${r.paid}.`;
  else {
    const above = r.board.find((x) => x.rank === me.rank - 1);
    goal = above ? `Wager ${usd(above.wageredUsd - me.wageredUsd + 0.01)} more to pass ${c.esc(above.name)}.` : 'You’re in the money. Keep playing to climb.';
  }
  if (!c.signedIn())
    return `<div class="rc5-tix out"><i class="rc5-holo" aria-hidden="true"></i>
    <div class="rc5-stub"><small>Your place</small><b>—</b></div>
    <div class="rc5-main"><b class="rc5-t">Join the race</b></div>
    <div class="rc5-acts"><button class="rc5-reg" data-signin="up">Register</button><button class="rc5-in" data-signin="in">Log in</button></div>
  </div>`;
  return `<div class="rc5-tix"><i class="rc5-holo" aria-hidden="true"></i>
    <div class="rc5-stub"><small>Your place</small><b>${me.rank ? ord(me.rank) : '—'}</b></div>
    <div class="rc5-main"><div class="rc5-nums"><span><small>Wagered</small><b>${usd(me.wageredUsd)}</b></span><span><small>Prize now</small><b>${me.prizeUsd ? usd(me.prizeUsd) : '$0.00'}</b></span></div><p>${goal}</p></div>
  </div>`;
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
