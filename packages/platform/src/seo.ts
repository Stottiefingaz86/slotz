/**
 * SEO: every lobby page has its own address, title, description and a block of copy above the footer
 * (Stake's "See more" block), plus guide pages the blocks link to. Managed in the back office (Site → SEO);
 * Sanity can replace the store later with the same shape. `{brand}` in any text becomes the casino's name.
 *
 * The same module renders the text (a small, safe Markdown: headings, paragraphs, lists, bold and links)
 * for the lobby and for the build step that writes a real HTML page per address for search engines.
 */
import { PlatformError } from './types.js';

export interface SeoPage {
  /** the browser tab and search result title */
  title: string;
  /** the search result description, 50–160 characters */
  description: string;
  /** the block above the footer */
  heading: string;
  body: string;
}
export interface Guide {
  slug: string;
  title: string;
  description: string;
  body: string;
  /** when it was last changed (shown on the page) */
  updatedAt: number;
  published: boolean;
}
export interface Social {
  id: 'x' | 'instagram' | 'telegram' | 'discord' | 'youtube' | 'tiktok';
  url: string;
}
export interface Seo {
  /** the site's public address, for canonical links and the sitemap, e.g. https://rawcasino.com */
  siteUrl: string;
  pages: Record<string, Partial<SeoPage>>;
  guides: Guide[];
  socials: Social[];
}

/** the lobby's pages and their addresses (relative to the site root); a game is casino/games/<slug> */
export const ROUTES: { view: string; path: string; label: string }[] = [
  { view: 'start', path: '', label: 'Home' },
  { view: 'home', path: 'casino', label: 'Casino' },
  { view: 'trending', path: 'casino/trending', label: 'Trending Games' },
  { view: 'slots', path: 'casino/slots', label: 'Slots' },
  { view: 'originals', path: 'casino/originals', label: 'Originals' },
  { view: 'scratch', path: 'casino/scratch-cards', label: 'Scratch Cards' },
  { view: 'new', path: 'casino/new-releases', label: 'New Releases' },
  { view: 'bonus-buy', path: 'casino/bonus-buy', label: 'Bonus Buy' },
  { view: 'wheel', path: 'casino/wheel-games', label: 'Wheel Games' },
  { view: 'tumble', path: 'casino/tumbles', label: 'Tumbles' },
  { view: 'tourneys', path: 'casino/tournaments', label: 'Tournaments' },
  { view: 'promos', path: 'promotions', label: 'Promotions' },
  { view: 'tournaments', path: 'promotions/tournaments', label: 'Tournaments' },
  { view: 'challenges', path: 'promotions/challenges', label: 'Challenges' },
  { view: 'raffle', path: 'promotions/raffle', label: 'Weekly Raffle' },
  { view: 'vip', path: 'vip-club', label: 'VIP Club' },
  { view: 'packs', path: 'booster-packs', label: 'Booster Packs' },
  { view: 'refer', path: 'refer-a-friend', label: 'Refer a Friend' },
  { view: 'guides', path: 'guides', label: 'Guides' },
  { view: 'favourites', path: 'favourites', label: 'Favourites' },
  { view: 'recent', path: 'recent', label: 'Continue Playing' },
  { view: 'bets', path: 'my-bets', label: 'My Bets' },
  { view: 'txs', path: 'transactions', label: 'Transactions' },
  { view: 'settings', path: 'settings', label: 'Settings' },
];
/** account pages: real addresses, but kept out of search results */
export const PRIVATE_VIEWS = new Set(['favourites', 'recent', 'bets', 'txs', 'settings']);
/** the first part of every lobby address (the site's own files live elsewhere) */
export const ROUTE_ROOTS = [...new Set(ROUTES.map((r) => r.path.split('/')[0]).filter(Boolean))];

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

/** the address for a view: theme-<key> → casino/themes/<key>, guide-<slug> → guides/<slug> */
export function pathOf(view: string) {
  if (view.startsWith('theme-')) return `casino/themes/${view.slice(6)}`;
  if (view.startsWith('guide-')) return `guides/${view.slice(6)}`;
  return ROUTES.find((r) => r.view === view)?.path ?? '';
}
/** the view at an address, or a game's slug; null when it's not a lobby address */
export function routeOf(path: string): { view: string } | { game: string } | null {
  const p = path.replace(/^\/+|\/+$/g, '').replace(/(^|\/)index\.html$/, '');
  const hit = ROUTES.find((r) => r.path === p);
  if (hit) return { view: hit.view };
  let m = /^casino\/games\/([a-z0-9-]+)$/.exec(p);
  if (m) return { game: m[1]! };
  m = /^casino\/themes\/([a-z0-9-]+)$/.exec(p);
  if (m) return { view: `theme-${m[1]}` };
  m = /^guides\/([a-z0-9-]+)$/.exec(p);
  if (m) return { view: `guide-${m[1]}` };
  return null;
}

const DAY = Date.UTC(2026, 11, 17);
export const DEFAULT_GUIDES: Guide[] = [
  {
    slug: 'what-is-rtp',
    title: 'What is RTP? Return to player explained',
    description: 'What return to player means on slots and Originals, how it’s measured, and why a 96% game doesn’t pay back 96% of every session.',
    updatedAt: DAY,
    published: true,
    body: `RTP, or **return to player**, is the share of all money staked on a game that it pays back as wins over a very long run. A slot with 96% RTP pays back $96 for every $100 staked, averaged over millions of rounds.

## What RTP doesn’t tell you
RTP is an average across every player and every round. In one session you can win far more or lose more than the RTP suggests; that spread is called **volatility**. High-volatility slots pay less often but bigger; low-volatility games pay small wins often.

## RTP at {brand}
- Our [slots](/casino/slots) run at 96% RTP.
- Our [Originals](/casino/originals) like Crash, Plinko and Blackjack run at about 99%, the highest in the lobby.
- Every game shows its RTP in its info panel before you play.

## How we check it
Each game’s maths is simulated over hundreds of millions of rounds before launch, and every round you play can be checked afterwards. See [how provably fair works](/guides/provably-fair).`,
  },
  {
    slug: 'provably-fair',
    title: 'How provably fair works',
    description: 'Every round at {brand} can be checked: how server seeds, client seeds and nonces prove a result wasn’t changed after you bet.',
    updatedAt: DAY,
    published: true,
    body: `Provably fair means you can check that a round’s result was fixed before you placed your bet, and not changed afterwards.

## The three parts
- **Server seed**: a secret random value we choose. You see its hash (a fingerprint) before you play.
- **Client seed**: a value from your side. You can change it any time.
- **Nonce**: a counter that goes up by one with every bet.

The result of each round comes from combining all three. When you rotate your seed, we reveal the old server seed so you can check that it matches the hash you saw, and recompute every result.

## Check a round yourself
- Open a game’s menu and choose **Fairness** to see the server seed’s hash and set your own client seed.
- Play as normal.
- Choose **Reveal seed**: the old server seed is shown and every round you played with it is re-checked in your browser.

You can also open any bet in [My Bets](/my-bets) to see its seeds. It’s the same method crypto casino originals use (HMAC-SHA256), applied to full video slots too: our [Originals](/casino/originals) and every slot round we serve.`,
  },
  {
    slug: 'vip-club',
    title: 'The {brand} VIP Club explained',
    description: 'How VIP levels work at {brand}: rakeback on every bet, level-up cash, weekly and monthly bonuses, and what Originals add.',
    updatedAt: DAY,
    published: true,
    body: `Every bet counts towards your VIP level, from your first spin. There’s nothing to join.

## The tiers
Bronze, Silver, Gold, Platinum, Diamond, Black and Obsidian. Each new tier pays a one-off **level-up cash** reward, straight to your balance.

## What you get
- **Rakeback** on every bet, growing with your tier. Claim it any time from Rewards.
- **Weekly and monthly bonuses** worked out from how much you played.
- Bets on our [Originals](/casino/originals) count double towards your progress.

All rewards are paid as cash: no bonus balance and no wagering requirements. Open the [VIP Club](/vip-club) to see where you are.`,
  },
  {
    slug: 'booster-packs',
    title: 'Booster packs: how they work',
    description: 'Open a booster pack at {brand} for bonus rounds on our slots. What’s inside, how prizes work, and how to sell a prize back.',
    updatedAt: DAY,
    published: true,
    body: `A booster pack holds a prize: free spins or a bonus round on one of our slots, sometimes something much bigger.

## Opening a pack
Pick a pack in [Booster Packs](/booster-packs), open it, and the prize goes to **Your prizes**. Play it whenever you like.

## Selling a prize
Don’t fancy the game? Sell the prize back for cash before your first spin.

## Free spins one set at a time
If you already have free spins running on that game, they finish first; your pack’s spins start straight after.`,
  },
  {
    slug: 'responsible-gambling',
    title: 'Playing responsibly',
    description: 'Simple ways to keep play fun at {brand}: set a budget, take breaks, and where to get help if gambling stops being fun.',
    updatedAt: DAY,
    published: true,
    body: `Gambling should be entertainment, never a way to make money or solve problems.

## Keep it fun
- Decide what you can afford to lose before you play, and stop when it’s gone.
- Take regular breaks, and don’t chase losses.
- Don’t play when you’re upset, tired or have been drinking.

## Getting help
If gambling stops being fun, talk to our support team any time, and reach out to an organisation such as [GamCare](https://www.gamcare.org.uk) or [Gamblers Anonymous](https://www.gamblersanonymous.org). You must be 18 or over to play.`,
  },
  {
    slug: 'terms',
    title: 'Terms of Service',
    description: 'The terms that apply when you play at {brand}.',
    updatedAt: DAY,
    published: true,
    body: `Our full terms of service are being finalised and will be published here.

Until then, please contact our support team for the current terms before you deposit. You must be 18 or over to play.`,
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    description: 'How {brand} collects, uses and protects your personal data.',
    updatedAt: DAY,
    published: true,
    body: `Our full privacy policy is being finalised and will be published here.

We only collect what we need to run your account, keep it safe and meet our legal duties, and we never sell your data. For any question about your data, contact our support team.`,
  },
];

/** the launch copy for each page; staff override any part in the back office */
export const DEFAULT_PAGES: Record<string, SeoPage> = {
  start: {
    title: '{brand}: Online Casino, Slots and Originals',
    description: 'Play slots, provably fair Originals and scratch cards at {brand}. Cash rakeback on every bet, daily races and a VIP Club with no wagering.',
    heading: 'Online casino where every bet counts',
    body: `{brand} is an online casino built around our own games: [slots](/casino/slots) from Raw Studio, provably fair [Originals](/casino/originals) and instant-win [scratch cards](/casino/scratch-cards).

## Rewards on every bet
Every wager earns **rakeback**, counts towards the daily race and moves you up the [VIP Club](/vip-club). Rewards are paid as cash, with no wagering requirements.

## Fair, and you can check it
Every round can be checked from its seeds. Read [how provably fair works](/guides/provably-fair) and [what RTP means](/guides/what-is-rtp).`,
  },
  home: {
    title: 'Casino Games: Slots, Originals and Scratch Cards | {brand}',
    description: 'Browse every casino game at {brand}: slots, provably fair Originals, scratch cards, new releases and bonus buy games. Play in demo first.',
    heading: 'Casino games at {brand}',
    body: `Our casino lobby brings together every game we make. Start with the [slots](/casino/slots), try the 99% RTP [Originals](/casino/originals), or scratch a [card](/casino/scratch-cards).

## Try before you play
Every game has a demo mode: play with credits first, then switch to real money when you’re ready.

## New games every week
We release new games all the time. See the latest in [New Releases](/casino/new-releases).`,
  },
  slots: {
    title: 'Online Slots | {brand}',
    description: 'Play online slots from Raw Studio at {brand}: big bonus rounds, bonus buy features and 96% RTP. Demo play available on every slot.',
    heading: 'Online slots',
    body: `Our slots are made in-house by Raw Studio, each with its own bonus feature: wheels, walking wilds, cluster pays and more.

## Bonus buy
Many slots let you buy straight into the bonus round. See them all in [Bonus Buy](/casino/bonus-buy).

## RTP and volatility
Our slots run at 96% RTP. Read [what RTP means](/guides/what-is-rtp) to understand how it works over time.`,
  },
  originals: {
    title: 'Originals: Crash, Plinko, Blackjack and more | {brand}',
    description: 'Provably fair Originals at {brand}: Crash, Plinko, Wheel, Chicken and Blackjack with about 99% RTP. Bets count double towards VIP.',
    heading: '{brand} Originals',
    body: `Originals are our own fast games: **Crash**, **Plinko**, **Wheel**, **Chicken** and **Blackjack**. They have the highest RTP in the lobby, around 99%.

## Provably fair
Every Original round can be checked. Read [how provably fair works](/guides/provably-fair).

## Double VIP progress
Bets on Originals count twice towards your [VIP level](/vip-club).`,
  },
  scratch: {
    title: 'Online Scratch Cards | {brand}',
    description: 'Instant-win scratch cards at {brand}: Emerald Fortune, Tycoon Street and Gold Bullion, with wins up to 10,000x. Built for phones.',
    heading: 'Scratch cards',
    body: `Scratch a card and see if you’ve won, in seconds. Our scratch cards pay up to 10,000x your stake and are made for playing on your phone.

Each card shows how it pays before you buy, and every result can be checked.`,
  },
  trending: { title: 'Trending Casino Games | {brand}', description: 'The games everyone is playing right now at {brand}: this week’s Game of the Week, the hottest slots and Originals.', heading: 'Trending games', body: 'What players are on right now, led by the Game of the Week. Try any of them in demo first.' },
  new: { title: 'New Casino Games | {brand}', description: 'The newest games at {brand}: fresh slots, Originals and scratch cards released by Raw Studio. Play the latest releases first.', heading: 'New releases', body: 'The latest games from Raw Studio, newest first. We add new games every week.' },
  'bonus-buy': { title: 'Bonus Buy Slots | {brand}', description: 'Slots where you can buy straight into the bonus round at {brand}. See the price, the feature and the RTP before you buy.', heading: 'Bonus buy slots', body: 'Skip the wait and buy straight into the bonus round. The price and RTP are shown before you buy.' },
  'hold-and-win': { title: 'Hold and Win Slots | {brand}', description: 'Hold and win slots at {brand}: collect cash symbols, respin and fill the screen for the biggest prizes.', heading: 'Hold & win slots', body: 'Land cash symbols to start respins; every new symbol resets the count. Fill the screen for the top prize.' },
  jackpots: { title: 'Jackpot Games | {brand}', description: 'Jackpot slots and games at {brand}, with fixed and growing prizes on every spin.', heading: 'Jackpot games', body: 'Games with jackpot prizes on top of their normal wins.' },
  wheel: { title: 'Wheel Games | {brand}', description: 'Wheel games at {brand}: spin for multipliers on our Wheel Original and slots with wheel bonus rounds.', heading: 'Wheel games', body: 'Spin the wheel: our provably fair [Wheel](/casino/originals) and slots with wheel bonus rounds.' },
  tourneys: { title: 'Casino Tournaments | {brand}', description: 'Live and upcoming casino tournaments at {brand}: freerolls and cash entries, everyone starts level and the top 10 by profit share the pool.', heading: 'Casino tournaments', body: 'Join a tournament, play its games on tournament credits and climb the board. Freerolls cost nothing to enter.' },
  tumble: { title: 'Tumble Slots | {brand}', description: 'Tumble and cascade slots at {brand}: winning symbols vanish and new ones drop in for chains of wins.', heading: 'Tumble slots', body: 'Winning symbols disappear and new ones fall in, so one spin can win again and again.' },
  promos: { title: 'Casino Promotions | {brand}', description: 'Promotions at {brand}: daily races, tournaments, challenges, rain in chat and booster packs. All rewards paid in cash.', heading: 'Promotions', body: 'Daily races, tournaments, challenges and chat rain, with every reward paid as cash. Read about the [VIP Club](/guides/vip-club) for rewards on every bet.' },
  tournaments: { title: 'Casino Tournaments | {brand}', description: 'Join slot and Originals tournaments at {brand}: everyone starts level, the top 10 by profit share the prize pool.', heading: 'Tournaments', body: 'Everyone starts with the same stack. The top 10 by profit share the prize pool.' },
  challenges: { title: 'Casino Challenges | {brand}', description: 'Be first to hit the target multiplier on a game at {brand} and win the challenge prize.', heading: 'Challenges', body: 'Hit the target multiplier on the game first and the prize is yours.' },
  raffle: { title: 'Weekly Raffle | {brand}', description: 'The {brand} Weekly Raffle: a free ticket every week, more tickets as you play, and golden tickets drawn every week for cash prizes.', heading: 'Weekly Raffle', body: 'One free ticket a week and more as you play. Golden tickets are drawn every week and paid in cash.' },
  vip: { title: 'VIP Club: Rakeback and Level-up Cash | {brand}', description: 'The {brand} VIP Club: rakeback on every bet, level-up cash, weekly and monthly bonuses. Cash rewards with no wagering.', heading: 'The VIP Club', body: 'Every bet moves you up. Read the full guide: [the VIP Club explained](/guides/vip-club).' },
  packs: { title: 'Booster Packs | {brand}', description: 'Open booster packs at {brand} for free spins and bonus rounds on our slots. Sell a prize back if you prefer cash.', heading: 'Booster packs', body: 'Open a pack for bonus rounds on our slots. Read [how booster packs work](/guides/booster-packs).' },
  refer: { title: 'Refer a Friend | {brand}', description: 'Invite friends to {brand} and earn commission on what they play, paid in cash.', heading: 'Refer a friend', body: 'Share your link and earn a share of what your friends play, paid to your balance.' },
  guides: { title: 'Casino Guides | {brand}', description: 'Guides from {brand}: RTP, provably fair, the VIP Club, booster packs and playing responsibly.', heading: 'Guides', body: 'Everything you need to know about how our games and rewards work.' },
};

export const DEFAULT_SEO: Seo = { siteUrl: '', pages: {}, guides: DEFAULT_GUIDES, socials: [] };

/** a page's copy: staff changes over the launch copy, with the brand filled in */
export function pageSeo(seo: Seo, key: string, brand: string): SeoPage | null {
  const base = DEFAULT_PAGES[key];
  const over = seo.pages[key];
  if (!base && !over) return null;
  const pick = (k: keyof SeoPage) => (over?.[k]?.trim() ? over[k]! : base?.[k] ?? '');
  const fill = (s: string) => s.replace(/\{brand\}/g, brand);
  return { title: fill(pick('title')), description: fill(pick('description')), heading: fill(pick('heading')), body: fill(pick('body')) };
}

export function mergeSeo(stored?: Partial<Seo>): Seo {
  return {
    siteUrl: stored?.siteUrl ?? '',
    pages: stored?.pages ?? {},
    guides: stored?.guides?.length ? stored.guides : DEFAULT_GUIDES,
    socials: stored?.socials ?? [],
  };
}

const SOCIALS = ['x', 'instagram', 'telegram', 'discord', 'youtube', 'tiktok'];
export function validateSeo(s: Seo): Seo {
  const bad = (m: string): never => {
    throw new PlatformError('BAD_REQUEST', m);
  };
  const str = (v: unknown, max: number, what: string) => {
    if (typeof v !== 'string' || v.length > max) bad(`${what}: up to ${max} characters`);
  };
  str(s.siteUrl, 200, 'Site address');
  if (s.siteUrl && !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s.siteUrl)) bad('Site address: like https://rawcasino.com, with no path');
  if (typeof s.pages !== 'object' || !s.pages || Object.keys(s.pages).length > 300) bad('pages');
  for (const [k, p] of Object.entries(s.pages)) {
    if (!/^[a-z0-9:-]{1,80}$/.test(k)) bad(`page ${k}`);
    str(p.title ?? '', 90, 'Title');
    str(p.description ?? '', 200, 'Description');
    str(p.heading ?? '', 120, 'Heading');
    str(p.body ?? '', 20_000, 'Text');
  }
  if (!Array.isArray(s.guides) || s.guides.length > 200) bad('guides: up to 200');
  const slugs = new Set<string>();
  for (const g of s.guides) {
    if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(g.slug)) bad(`Guide address “${g.slug}”: lower-case letters, numbers and dashes`);
    if (slugs.has(g.slug)) bad(`Two guides use the address ${g.slug}`);
    slugs.add(g.slug);
    str(g.title, 120, 'Guide title');
    if (!g.title.trim()) bad('Guide title is required');
    str(g.description, 200, 'Guide description');
    str(g.body, 50_000, 'Guide text');
    if (typeof g.published !== 'boolean' || !Number.isFinite(g.updatedAt)) bad('guide');
  }
  if (!Array.isArray(s.socials) || s.socials.length > 10) bad('socials');
  for (const x of s.socials) {
    if (!SOCIALS.includes(x.id)) bad(`social ${x.id}`);
    if (x.url && !/^https:\/\/[^\s"'<>]+$/.test(x.url)) bad(`${x.id} link must start with https://`);
  }
  return s;
}

// ------------------------------------------------------------------ text
const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/**
 * The small Markdown the SEO text uses, as safe HTML: everything is escaped first, then ## and ### headings,
 * - lists, **bold** and [links](/path or https://…). Site links get `data-href` so the lobby opens them in place.
 */
export function renderText(md: string, opts: { base?: string } = {}) {
  const inline = (s: string) =>
    escHtml(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, t: string, u: string) => {
        if (/^\/[a-z0-9/#?=&.-]*$/i.test(u)) return `<a href="${(opts.base ?? '/') + u.slice(1)}" data-href="${u.slice(1)}">${t}</a>`;
        if (/^https:\/\/[^\s"'<>]+$/.test(u)) return `<a href="${u}" target="_blank" rel="noopener nofollow">${t}</a>`;
        return t;
      });
  const out: string[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    if (list.length) out.push(`<ul>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`);
    para = [];
    list = [];
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      out.push(`<h${h[1]!.length}>${inline(h[2]!)}</h${h[1]!.length}>`);
      continue;
    }
    const li = /^[-*]\s+(.*)$/.exec(line);
    if (li) {
      if (para.length) {
        out.push(`<p>${inline(para.join(' '))}</p>`);
        para = [];
      }
      list.push(li[1]!);
      continue;
    }
    if (list.length) flush();
    para.push(line);
  }
  flush();
  return out.join('');
}
/** plain text (for descriptions made from a game's info) */
export const plain = (md: string) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#*]/g, '').replace(/\s+/g, ' ').trim();
