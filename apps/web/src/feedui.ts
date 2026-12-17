/**
 * The activity feed at the foot of every page: My Bets, All Bets, High Rollers and the Race Leaderboard.
 * Live while it's on screen (a new bet slides in at the top); hovering it pauses the feed and counts what's waiting.
 */

type Bet = { id: string; gameId: string; user: string; hidden: boolean; mine: boolean; tier: number; at: number; currency: string; bet: number; x: number; payout: number; betUsd: number; demo: boolean };
type RaceRow = { rank: number; name: string; mine: boolean; wageredUsd: number; prizeUsd: number };
type Game = { id: string; name: string; thumb?: string };

export interface FeedCtx {
  call<T>(method: string, args?: Record<string, unknown>): Promise<T>;
  esc(s: string): string;
  svg(name: string, cls?: string): string;
  game(id: string): Game | undefined;
  coin(cur: string): string;
  medal(tier: number): string;
  race(): { board: RaceRow[] } | null;
  ghost(): boolean;
  signedIn(): boolean;
  play(id: string): void;
}

let c: FeedCtx;
let tab: 'mine' | 'all' | 'high' | 'race' = 'all';
let rows = 10;
let shown: Bet[] = [];
let waiting: Bet[] = [];
let paused = false;
let visible = false;
let timer = 0;

export function initFeed(ctx: FeedCtx, host: HTMLElement) {
  c = ctx;
  host.className = 'af';
  host.innerHTML = frame();
  host.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-af-tab]');
    if (b) {
      tab = b.dataset.afTab as typeof tab;
      host.querySelectorAll('[data-af-tab]').forEach((x) => x.classList.toggle('on', x === b));
      shown = [];
      waiting = [];
      return void pull(host, true);
    }
    const r = t.closest<HTMLElement>('[data-af-rows]');
    if (r) {
      host.querySelector('[data-af-menu]')?.toggleAttribute('hidden');
      return;
    }
    const n = t.closest<HTMLElement>('[data-af-n]');
    if (n) {
      rows = Number(n.dataset.afN);
      host.querySelector('[data-af-rows] b')!.textContent = String(rows);
      host.querySelector('[data-af-menu]')?.setAttribute('hidden', '');
      return void pull(host, true);
    }
    if (!t.closest('[data-af-menu]')) host.querySelector('[data-af-menu]')?.setAttribute('hidden', '');
    const g = t.closest<HTMLElement>('[data-af-game]');
    if (g) c.play(g.dataset.afGame!);
  });
  // hovering the table pauses it; leaving lets the waiting bets in
  const body = host.querySelector<HTMLElement>('[data-af-body]')!;
  body.addEventListener('mouseenter', () => (paused = tab === 'all' || tab === 'high'));
  body.addEventListener('mouseleave', () => {
    paused = false;
    if (waiting.length) {
      shown = [...waiting, ...shown].slice(0, rows);
      waiting = [];
      draw(host, new Set());
    }
  });
  // only live while on screen
  new IntersectionObserver((es) => {
    visible = es.some((x) => x.isIntersecting);
    if (visible) void pull(host, !shown.length);
  }).observe(host);
  timer = window.setInterval(() => visible && void pull(host, false), 2200);
}

function frame() {
  const tabs: [typeof tab, string][] = [['mine', 'My Bets'], ['all', 'All Bets'], ['high', 'High Rollers'], ['race', 'Race Leaderboard']];
  return `<div class="af-h"><div class="af-tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" class="${k === tab ? 'on' : ''}" data-af-tab="${k}">${n}</button>`).join('')}</div>
    <div class="af-rows"><button data-af-rows aria-haspopup="listbox"><b>${rows}</b>${c.svg('chev', 'ic af-chev')}</button><div class="af-menu" data-af-menu hidden>${[10, 20, 30].map((n) => `<button data-af-n="${n}">${n}</button>`).join('')}</div></div></div>
    <div class="af-body" data-af-body></div>`;
}

async function pull(host: HTMLElement, fresh: boolean) {
  if (tab === 'race') return drawRace(host);
  if (tab === 'mine' && !c.signedIn()) {
    host.querySelector('[data-af-body]')!.innerHTML = `<p class="af-empty">Sign in to see your bets here.</p>`;
    return;
  }
  try {
    const list = await c.call<Bet[]>('feed', { kind: tab, limit: rows });
    if (fresh || !shown.length) {
      shown = list;
      waiting = [];
      return draw(host, new Set());
    }
    const known = new Set([...shown, ...waiting].map((b) => b.id));
    const fresh2 = list.filter((b) => !known.has(b.id));
    if (!fresh2.length) return;
    if (paused) {
      waiting = [...fresh2, ...waiting];
      return drawPause(host);
    }
    shown = [...fresh2, ...shown].slice(0, rows);
    draw(host, new Set(fresh2.map((b) => b.id)));
  } catch {
    /* next tick */
  }
}

const crypto = new Set(['BTC', 'ETH', 'SOL', 'LTC']);
function money(m: number, cur: string) {
  const v = Math.abs(m) / 1_000_000;
  const s = crypto.has(cur) ? v.toFixed(8) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sym = cur === 'USD' || cur === 'USDT' || cur === 'USDC' ? '$' : cur === 'EUR' ? '€' : '';
  return `${m < 0 ? '−' : ''}${sym}${s}`;
}
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function draw(host: HTMLElement, fresh: Set<string>) {
  const body = host.querySelector<HTMLElement>('[data-af-body]')!;
  if (!shown.length) {
    body.innerHTML = `<p class="af-empty">${tab === 'mine' ? 'Your bets show up here as you play.' : 'No bets yet.'}</p>`;
    return;
  }
  const ghost = c.ghost();
  body.innerHTML = `<table class="af-tb"><thead><tr><th>Game</th><th>User</th><th>Time</th><th>Bet amount</th><th>Multiplier</th><th>Payout</th></tr></thead><tbody>${shown
    .map((b) => {
      const g = c.game(b.gameId);
      const hidden = b.hidden || (b.mine && ghost && tab !== 'mine');
      const user = hidden ? `<span class="af-u hid">${c.svg('eye')}Hidden</span>` : `<span class="af-u">${c.medal(b.tier)}${c.esc(b.user)}</span>`;
      return `<tr class="${fresh.has(b.id) ? 'new' : ''}${b.mine ? ' mine' : ''}">
        <td><button class="af-g" data-af-game="${c.esc(b.gameId)}">${g?.thumb ? `<img src="${c.esc(g.thumb)}" alt="">` : ''}<span>${c.esc(g?.name ?? b.gameId)}</span></button></td>
        <td>${user}</td>
        <td class="af-t">${time(b.at)}</td>
        <td class="af-m">${money(b.bet, b.currency)}${c.coin(b.currency)}</td>
        <td class="af-x">${b.x.toFixed(2)}×</td>
        <td class="af-m ${b.payout > 0 ? 'up' : ''}">${money(b.payout, b.currency)}${c.coin(b.currency)}</td>
      </tr>`;
    })
    .join('')}</tbody></table>${waiting.length ? '' : ''}`;
  drawPause(host);
}
function drawPause(host: HTMLElement) {
  const body = host.querySelector<HTMLElement>('[data-af-body]')!;
  let bar = body.querySelector<HTMLElement>('.af-pause');
  if (!paused || !waiting.length) return bar?.remove();
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'af-pause';
    body.appendChild(bar);
  }
  bar.innerHTML = `${c.svg('pause')}Feed paused · ${waiting.length} new bet${waiting.length === 1 ? '' : 's'}`;
}
function drawRace(host: HTMLElement) {
  const r = c.race();
  const body = host.querySelector<HTMLElement>('[data-af-body]')!;
  if (!r) {
    body.innerHTML = `<p class="af-empty">The race board is loading.</p>`;
    return;
  }
  const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  body.innerHTML = `<table class="af-tb race"><thead><tr><th>Rank</th><th>User</th><th>Wagered</th><th>Prize</th></tr></thead><tbody>${r.board
    .slice(0, rows)
    .map((x) => `<tr class="${x.mine ? 'mine' : ''}"><td><span class="tb-rank r${Math.min(x.rank, 4)}">${x.rank}</span></td><td><span class="af-u">${c.medal(Math.max(0, 6 - Math.ceil(x.rank / 3)))}${c.esc(x.name)}</span></td><td class="af-m">${usd(x.wageredUsd)}</td><td class="af-m up">${usd(x.prizeUsd)}</td></tr>`)
    .join('')}</tbody></table>`;
}
export function stopFeed() {
  clearInterval(timer);
}
