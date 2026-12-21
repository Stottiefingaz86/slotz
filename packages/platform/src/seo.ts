/**
 * SEO: every lobby page has its own address, title, description and a block of copy above the footer
 * (Stake's "See more" block), plus guide pages the blocks link to. Managed in the back office (Site → SEO);
 * Sanity can replace the store later with the same shape. `{brand}` in any text becomes the casino's name.
 *
 * The same module renders the text (a small, safe Markdown: headings, paragraphs, lists, bold and links)
 * for the lobby and for the build step that writes a real HTML page per address for search engines.
 */
import { PlatformError } from './types.js';
import { DEFAULT_GUIDES, DEFAULT_PAGES } from './seoCopy.js';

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
  { view: 'sports', path: 'sports', label: 'Sports' },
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
  // the sportsbook's own pages: the view is the address (sports/live, sports/football/nfl, sports/event/<id>)
  if (view.startsWith('sports/')) return view;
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
  if (/^sports\/[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(p) || /^sports\/event\/[A-Za-z0-9-]+$/.test(p)) return { view: p };
  m = /^guides\/([a-z0-9-]+)$/.exec(p);
  if (m) return { view: `guide-${m[1]}` };
  return null;
}

export { DEFAULT_GUIDES, DEFAULT_PAGES, gameSeo, type SeoGame } from './seoCopy.js';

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
