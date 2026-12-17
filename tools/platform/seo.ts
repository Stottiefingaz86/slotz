/**
 * Search engines: writes a real HTML page for every public lobby address (casino/slots, a game, a guide …),
 * each with its own title, description, canonical link, share card and the page's copy for crawlers that
 * don't run scripts, plus sitemap.xml and robots.txt. The lobby itself takes over once its script runs.
 *
 * Copy comes from the launch defaults in packages/platform/src/seo.ts. Changes made in the back office show
 * in the lobby straight away; for the pre-built pages, the build reads them when SEO_JSON points at an export
 * (Sanity later: a publish webhook triggers a rebuild).
 *
 * Usage: npx tsx tools/platform/seo.ts [distDir]   (run after csp.ts; SITE_URL sets the public address)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRIVATE_VIEWS, ROUTES, mergeSeo, pageSeo, plain, renderText, slugify, type SeoPage } from '../../packages/platform/src/seo.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dist = resolve(process.argv[2] ?? join(root, 'apps/web/dist'));
const seo = mergeSeo(process.env.SEO_JSON && existsSync(process.env.SEO_JSON) ? JSON.parse(readFileSync(process.env.SEO_JSON, 'utf8')) : undefined);
const site = (process.env.SITE_URL || seo.siteUrl || 'https://slotzi.vercel.app').replace(/\/+$/, '');
const BRAND = process.env.BRAND_NAME || 'Raw Casino';
const fill = (s: string) => s.replace(/\{brand\}/g, BRAND);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// what an earlier run added comes out first, so running it twice changes nothing
const shell = readFileSync(join(dist, 'index.html'), 'utf8')
  .replace(/<(meta|link)[^>]* data-pre[^>]*>\s*/g, '')
  .replace(/\s*<noscript data-pre>[\s\S]*?<\/noscript>/g, '')
  .replace(/<title[^>]*>/, '<title>');
type Game = { id: string; name: string; studio: string; tags: string[]; description?: string; status: string; rtpRange?: [number, number]; tile?: string; promo?: string };
const games = (JSON.parse(readFileSync(join(dist, 'catalogue.json'), 'utf8')) as Game[]).filter((g) => g.status === 'live');

/** the shell with this page's head and its copy (for crawlers without scripts) */
function page(path: string, m: SeoPage, opts: { image?: string; noindex?: boolean; links?: [string, string][] } = {}) {
  const url = `${site}/${path}`;
  const head = [
    `<title data-pre>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" data-pre>`,
    `<link rel="canonical" href="${esc(url)}" data-pre>`,
    `<meta name="robots" content="${opts.noindex ? 'noindex, follow' : 'index, follow'}" data-pre>`,
    `<meta property="og:type" content="website" data-pre>`,
    `<meta property="og:site_name" content="${esc(BRAND)}" data-pre>`,
    `<meta property="og:title" content="${esc(m.title)}" data-pre>`,
    `<meta property="og:description" content="${esc(m.description)}" data-pre>`,
    `<meta property="og:url" content="${esc(url)}" data-pre>`,
    opts.image ? `<meta property="og:image" content="${esc(`${site}/${opts.image.replace(/^\.?\//, '')}`)}" data-pre>` : '',
    `<meta name="twitter:card" content="${opts.image ? 'summary_large_image' : 'summary'}" data-pre>`,
  ]
    .filter(Boolean)
    .join('\n    ');
  const links = (opts.links ?? []).map(([p, l]) => `<li><a href="/${esc(p)}">${esc(l)}</a></li>`).join('');
  const body = `<noscript data-pre><main class="seo-pre"><h1>${esc(m.heading || m.title)}</h1>${renderText(m.body)}${links ? `<ul>${links}</ul>` : ''}</main></noscript>`;
  return shell
    .replace(/<title>[\s\S]*?<\/title>/, head)
    .replace(/<meta name="description"[^>]*>\s*/g, '')
    .replace(/<div id="app"><\/div>/, `<div id="app"></div>\n    ${body}`);
}
const write = (path: string, html: string) => {
  const file = path ? join(dist, path, 'index.html') : join(dist, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

const urls: { loc: string; pri: string }[] = [];
const nav: [string, string][] = ROUTES.filter((r) => r.path && !PRIVATE_VIEWS.has(r.view)).map((r) => [r.path, r.label]);
// the pages
for (const r of ROUTES) {
  const m = pageSeo(seo, r.view, BRAND) ?? { title: `${r.label} | ${BRAND}`, description: `${r.label} at ${BRAND}.`, heading: r.label, body: '' };
  const priv = PRIVATE_VIEWS.has(r.view);
  write(r.path, page(r.path, m, { noindex: priv, links: r.view === 'start' || r.view === 'home' ? nav : undefined }));
  if (!priv) urls.push({ loc: r.path, pri: r.view === 'start' ? '1.0' : r.path.split('/').length === 1 ? '0.8' : '0.7' });
}
// the games
const kindOf = (g: Game) => (g.tags.includes('originals') ? 'Original' : g.tags.includes('scratch') ? 'Scratch card' : 'Slot');
for (const g of games) {
  const path = `casino/games/${slugify(g.name) || g.id}`;
  const kind = kindOf(g);
  const rtp = g.rtpRange ? `${(g.rtpRange[1] * 100).toFixed(2).replace(/\.?0+$/, '')}%` : '96%';
  const over = pageSeo(seo, `game-${g.id}`, BRAND);
  const auto: SeoPage = {
    title: `${g.name} by ${g.studio} | Play ${kind} online at ${BRAND}`,
    description: `Play ${g.name}, a ${kind.toLowerCase()} by ${g.studio} with ${rtp} RTP. ${plain(g.description ?? '')}`.slice(0, 158),
    heading: g.name,
    body: `${g.description ?? ''}\n\n**${g.name}** is a ${kind.toLowerCase()} by ${g.studio} with an RTP of ${rtp}. Play it in demo first, then for real money.`,
  };
  const m = over ? { ...auto, ...Object.fromEntries(Object.entries(over).filter(([, v]) => v)) } : auto;
  write(path, page(path, m, { image: g.promo ?? g.tile }));
  urls.push({ loc: path, pri: '0.6' });
}
// the guides
for (const gd of seo.guides.filter((x) => x.published)) {
  const path = `guides/${gd.slug}`;
  write(path, page(path, { title: `${fill(gd.title)} | ${BRAND}`, description: fill(gd.description), heading: fill(gd.title), body: fill(gd.body) }));
  urls.push({ loc: path, pri: '0.5' });
}
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(`${site}/${u.loc}`)}</loc><lastmod>${today}</lastmod><priority>${u.pri}</priority></url>`).join('\n')}\n</urlset>\n`,
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /favourites\nDisallow: /recent\nDisallow: /my-bets\nDisallow: /transactions\nDisallow: /settings\n\nSitemap: ${site}/sitemap.xml\n`);
console.log(`seo: ${urls.length} pages in the sitemap, site ${site}`);
