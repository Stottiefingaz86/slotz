/**
 * Lobby content, managed in the back office (Lobby content page): the banners on Home and on Casino,
 * and the Casino page's carousels (which rows, their order, their games).
 * Stored on the platform settings as `content`. Unset parts fall back to the launch layout.
 */
import { PlatformError } from './types.js';

/** the spotlight badges a banner can carry (the lobby's foil stickers) */
export const BADGES = ['', 'game-of-the-week', 'hot', 'popular', 'new'] as const;
export type Badge = (typeof BADGES)[number];

export type Banner =
  | { id: string; on: boolean; kind: 'game'; gameId: string; badge?: Badge }
  /** a banner of its own: art, words and where it leads (`game:<id>`, `view:<name>` or an https link) */
  | { id: string; on: boolean; kind: 'custom'; title: string; sub: string; image: string; cta: string; link: string; badge?: Badge };

/** where a carousel's games come from: a list the lobby keeps up to date, or games picked by hand */
export const ROW_SOURCES = ['originals', 'slots', 'scratch', 'trending', 'new', 'bonus-buy', 'top10', 'wagered', 'ggr', 'packs', 'manual'] as const;
export type RowSource = (typeof ROW_SOURCES)[number];
/** how a carousel looks: standard tiles, Top 10 (big foil rank numbers beside the first ten), or big tiles. More can join this list */
export const ROW_STYLES = ['standard', 'top10', 'big'] as const;
export type RowStyle = (typeof ROW_STYLES)[number];
export interface Row {
  id: string;
  on: boolean;
  title: string;
  icon: string;
  source: RowSource;
  /** the look; unset is standard (a Top 10 source on its own is shown as Top 10) */
  style?: RowStyle;
  /** manual rows: the games, in order */
  games?: string[];
}

/** the site footer: a line about us, link columns and the small print. A link goes to a lobby page (its path), Live Support (`support`) or an https address */
export interface FooterLink {
  label: string;
  to: string;
}
export interface Footer {
  blurb: string;
  cols: { title: string; links: FooterLink[] }[];
  note: string;
}

export interface Content {
  /** null: automatic (games with promo art, by spotlight, newest first, scratch cards last) */
  homeBanners: Banner[] | null;
  casinoBanners: Banner[] | null;
  casinoRows: Row[];
  /** null: the launch footer */
  footer: Footer | null;
  /** the big block at the top of Home for visitors; null: the launch hero */
  hero?: Hero | null;
  /** Home below the hero, top to bottom: fixed blocks and carousels; unset is the launch order */
  homeSections?: HomeSection[] | null;
  /** the activity feed under the carousels (live bets, big wins, race board); unset is shown */
  feed?: { on: boolean };
  /** What's new: announcements shown once to each player as a pop-up (newest first) */
  news?: News[];
}

/** who a What's new pop-up is for */
export const NEWS_AUDIENCES = ['all', 'players', 'visitors'] as const;
export type NewsAudience = (typeof NEWS_AUDIENCES)[number];
/** a What's new announcement: art, a headline, a few words and where its button leads */
export interface News {
  id: string;
  on: boolean;
  title: string;
  body: string;
  image: string;
  cta: string;
  link: string;
  audience: NewsAudience;
  /** when it was published (newest shows first) */
  at: number;
}

/** Home's hero: a small line above, the headline (a new line where you press Enter), the text, the button and the art.
 *  {race} in the text becomes the Daily Race pool, so it stays right when the pool changes */
/** the fixed blocks Home can show (a carousel is a Row of its own) */
export const HOME_BLOCKS = ['categories', 'continue', 'themes', 'vip', 'rewards', 'sportsEvents', 'sportsParlays'] as const;
export type HomeBlock = (typeof HOME_BLOCKS)[number];
export type HomeSection = { kind: 'block'; id: HomeBlock; on: boolean } | { kind: 'row'; row: Row };
export const DEFAULT_HOME: HomeSection[] = [
  { kind: 'block', id: 'categories', on: true },
  { kind: 'block', id: 'continue', on: true },
  { kind: 'row', row: { id: 'home-trending', on: true, title: 'Trending Games', icon: 'spark', source: 'trending' } },
  { kind: 'block', id: 'sportsEvents', on: true },
  { kind: 'row', row: { id: 'home-originals', on: true, title: 'Raw Originals', icon: 'originals', source: 'originals' } },
  { kind: 'block', id: 'sportsParlays', on: true },
  { kind: 'block', id: 'themes', on: true },
  { kind: 'block', id: 'vip', on: true },
  { kind: 'block', id: 'rewards', on: true },
];
/** a Home order saved before the sports blocks existed gets them in their places: trending games under Trending Games,
 *  parlays above Themes (turn one off in the back office to hide it; it stays in the list) */
export function withSportsBlocks(secs: HomeSection[]): HomeSection[] {
  const out = [...secs];
  const has = (id: HomeBlock) => out.some((x) => x.kind === 'block' && x.id === id);
  if (!has('sportsEvents')) {
    const i = out.findIndex((x) => x.kind === 'row' && x.row.source === 'trending');
    out.splice(i >= 0 ? i + 1 : Math.min(out.length, 2), 0, { kind: 'block', id: 'sportsEvents', on: true });
  }
  if (!has('sportsParlays')) {
    const i = out.findIndex((x) => x.kind === 'block' && x.id === 'themes');
    out.splice(i >= 0 ? i : out.length, 0, { kind: 'block', id: 'sportsParlays', on: true });
  }
  return out;
}

export interface Hero {
  kicker: string;
  title: string;
  text: string;
  cta: string;
  image: string;
}
export const DEFAULT_HERO: Hero = { kicker: '', title: 'Every wager\nmatters.', text: 'Our own Originals, rakeback on every bet and a {race} race every day. Play free, or sign up and play for real.', cta: 'Register', image: '' };

export const DEFAULT_FOOTER: Footer = {
  blurb: 'Slots, Originals and scratch cards made by Raw Studio, with rakeback on every bet and cash rewards with no wagering.',
  cols: [
    { title: 'Casino', links: [{ label: 'Casino Lobby', to: 'casino' }, { label: 'Slots', to: 'casino/slots' }, { label: 'Originals', to: 'casino/originals' }, { label: 'Scratch Cards', to: 'casino/scratch-cards' }, { label: 'New Releases', to: 'casino/new-releases' }] },
    { title: 'Promotions', links: [{ label: 'All Promotions', to: 'promotions' }, { label: 'VIP Club', to: 'vip-club' }, { label: 'Booster Packs', to: 'booster-packs' }, { label: 'Tournaments', to: 'promotions/tournaments' }, { label: 'Refer a Friend', to: 'refer-a-friend' }] },
    { title: 'Support', links: [{ label: 'Live Support', to: 'support' }, { label: 'Provably Fair', to: 'guides/provably-fair' }, { label: 'Responsible Gambling', to: 'guides/responsible-gambling' }, { label: 'Help & Guides', to: 'guides' }] },
    { title: 'About', links: [{ label: 'How VIP Works', to: 'guides/vip-club' }, { label: 'What is RTP?', to: 'guides/what-is-rtp' }, { label: 'Terms of Service', to: 'guides/terms' }, { label: 'Privacy Policy', to: 'guides/privacy' }] },
  ],
  note: 'Play responsibly. Every round can be checked from its seeds.',
};

export const DEFAULT_ROWS: Row[] = [
  { id: 'originals', on: true, title: 'Originals', icon: 'originals', source: 'originals' },
  { id: 'slots', on: true, title: 'Slots', icon: 'slots', source: 'slots' },
  { id: 'scratch', on: true, title: 'Scratch Cards', icon: 'scratch', source: 'scratch' },
  { id: 'packs', on: true, title: 'Booster Packs', icon: 'buy', source: 'packs' },
  { id: 'top10', on: true, title: 'Top 10', icon: 'trophy', source: 'top10' },
];

export const DEFAULT_CONTENT: Content = { homeBanners: null, casinoBanners: null, casinoRows: DEFAULT_ROWS, footer: null };

export function mergeContent(stored?: Partial<Content>): Content {
  return {
    homeBanners: stored?.homeBanners === undefined ? null : stored.homeBanners,
    casinoBanners: stored?.casinoBanners === undefined ? null : stored.casinoBanners,
    casinoRows: stored?.casinoRows?.length ? stored.casinoRows : DEFAULT_ROWS,
    footer: stored?.footer ?? null,
    hero: stored?.hero ?? null,
    feed: stored?.feed ?? { on: true },
    homeSections: stored?.homeSections?.length ? stored.homeSections : null,
    news: stored?.news ?? [],
  };
}

const ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const text = (v: unknown, max: number, what: string, required = true) => {
  if (typeof v !== 'string' || v.length > max || (required && !v.trim())) throw new PlatformError('BAD_REQUEST', `${what}: ${required ? 'required, ' : ''}up to ${max} characters`);
};
/** where a custom banner leads: a game, a lobby page, or an https address */
export function validLink(link: string, gameIds: Set<string>) {
  if (link.startsWith('game:')) return gameIds.has(link.slice(5));
  if (link.startsWith('view:')) return /^[a-z0-9-]{1,40}$/.test(link.slice(5));
  return /^https:\/\/[^\s"'<>]+$/.test(link);
}

export function validateContent(c: Content, gameIds: Set<string>): Content {
  const bad = (m: string): never => {
    throw new PlatformError('BAD_REQUEST', m);
  };
  const seen = new Set<string>();
  const banners = (list: Banner[] | null, where: string) => {
    if (list === null) return;
    if (!Array.isArray(list) || list.length > 30) bad(`${where}: up to 30 banners`);
    for (const b of list) {
      if (!ID.test(b.id)) bad(`${where}: bad banner id`);
      if (typeof b.on !== 'boolean') bad(`${where}: banner on/off`);
      if (b.badge !== undefined && !BADGES.includes(b.badge)) bad(`${where}: unknown badge`);
      if (b.kind === 'game') {
        if (!gameIds.has(b.gameId)) bad(`${where}: game ${b.gameId} not found`);
      } else if (b.kind === 'custom') {
        text(b.title, 60, 'Banner title');
        text(b.sub, 120, 'Banner text', false);
        text(b.cta, 24, 'Button label');
        if (!/^(https:\/\/|\/|media\/|art\/|packs\/)[^\s"'<>]*$/.test(b.image)) bad('Banner image: pick one from the media library or use an https address');
        if (!validLink(b.link, gameIds)) bad('Banner link: a game, a lobby page or an https address');
      } else bad(`${where}: unknown banner type`);
    }
  };
  banners(c.homeBanners, 'Home banners');
  banners(c.casinoBanners, 'Casino banners');
  if (!Array.isArray(c.casinoRows) || !c.casinoRows.length || c.casinoRows.length > 30) bad('Casino: 1 to 30 carousels');
  for (const r of c.casinoRows) {
    if (!ID.test(r.id) || seen.has(r.id)) bad('Casino: every carousel needs its own id');
    seen.add(r.id);
    if (typeof r.on !== 'boolean') bad('Carousel on/off');
    text(r.title, 40, 'Carousel title');
    text(r.icon, 30, 'Carousel icon');
    if (!ROW_SOURCES.includes(r.source)) bad('Carousel: unknown source');
    if (r.style !== undefined && !ROW_STYLES.includes(r.style)) bad('Carousel: unknown style');
    if (r.source === 'manual') {
      if (!Array.isArray(r.games) || !r.games.length || r.games.length > 60) bad(`${r.title}: pick 1 to 60 games`);
      for (const g of r.games ?? []) if (!gameIds.has(g)) bad(`${r.title}: game ${g} not found`);
    }
  }
  if (c.homeSections) {
    if (!Array.isArray(c.homeSections) || c.homeSections.length > 30) bad('Home: up to 30 sections');
    const ids = new Set<string>();
    for (const sct of c.homeSections) {
      if (sct.kind === 'block') {
        if (!HOME_BLOCKS.includes(sct.id) || typeof sct.on !== 'boolean') bad('Home: unknown block');
      } else if (sct.kind === 'row') {
        const r = sct.row;
        if (!ID.test(r.id) || ids.has(r.id)) bad('Home: every carousel needs its own id');
        ids.add(r.id);
        text(r.title, 40, 'Home carousel title');
        text(r.icon, 30, 'Home carousel icon');
        if (!ROW_SOURCES.includes(r.source)) bad('Home carousel: unknown source');
        if (r.style !== undefined && !ROW_STYLES.includes(r.style)) bad('Home carousel: unknown style');
        if (r.source === 'manual') {
          if (!Array.isArray(r.games) || !r.games.length || r.games.length > 60) bad(`${r.title}: pick 1 to 60 games`);
          for (const g of r.games ?? []) if (!gameIds.has(g)) bad(`${r.title}: game ${g} not found`);
        }
      } else bad('Home: unknown section');
    }
  }
  if (c.feed !== undefined && (typeof c.feed !== 'object' || typeof c.feed.on !== 'boolean')) bad('Activity feed: on or off');
  if (c.news !== undefined) {
    if (!Array.isArray(c.news) || c.news.length > 20) bad("What's new: up to 20 announcements");
    const ids = new Set<string>();
    c.news = c.news.map((n) => {
      if (!ID.test(n.id) || ids.has(n.id)) bad("What's new: every announcement needs its own id");
      ids.add(n.id);
      if (typeof n.on !== 'boolean') bad("What's new: on or off");
      text(n.title, 60, "What's new: headline");
      text(n.body, 240, "What's new: text");
      text(n.cta, 24, "What's new: button");
      if (!/^(https:\/\/|\/|media\/|art\/|packs\/)[^\s"'<>]*$/.test(n.image)) bad("What's new image: pick one from the list or use an https address");
      if (!validLink(n.link, gameIds)) bad("What's new: the button leads to a game, a lobby page or an https address");
      if (!NEWS_AUDIENCES.includes(n.audience)) bad("What's new: who it's for");
      if (!Number.isFinite(n.at) || n.at <= 0) bad("What's new: published date");
      return { id: n.id, on: n.on, title: n.title, body: n.body, image: n.image, cta: n.cta, link: n.link, audience: n.audience, at: n.at };
    });
  }
  if (c.hero) {
    const h = c.hero;
    text(h.kicker, 40, 'Hero: small line', false);
    text(h.title, 80, 'Hero: headline');
    text(h.text, 240, 'Hero: text', false);
    text(h.cta, 24, 'Hero: button');
    if (h.image && !/^(https:\/\/|\/|media\/|art\/|packs\/)[^\s"'<>]*$/.test(h.image)) bad('Hero image: pick one from the media library or use an https address');
    c.hero = { kicker: h.kicker, title: h.title, text: h.text, cta: h.cta, image: h.image };
  }
  if (c.footer !== null && c.footer !== undefined) {
    const f = c.footer;
    text(f.blurb, 220, 'Footer: about line', false);
    text(f.note, 160, 'Footer: small print', false);
    if (!Array.isArray(f.cols) || f.cols.length > 5) bad('Footer: up to 5 columns');
    for (const col of f.cols) {
      text(col.title, 30, 'Footer column title');
      if (!Array.isArray(col.links) || col.links.length > 8) bad(`${col.title}: up to 8 links`);
      for (const l of col.links) {
        text(l.label, 40, 'Footer link');
        // a lobby page path, Live Support, or an https address: nothing else (no scripts, no other schemes)
        if (!(l.to === 'support' || /^[a-z0-9][a-z0-9/-]{0,60}$/.test(l.to) || /^https:\/\/[^\s"'<>]{1,200}$/.test(l.to))) bad(`Footer link "${l.label}": a lobby page, support, or an https address`);
      }
    }
  }
  return c;
}
