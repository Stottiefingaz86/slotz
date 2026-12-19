/**
 * Puts the brand loader into the <head> of every page (lobby, back office, games) and tags
 * the studio logos with data-brand-logo, so a white-label brand shows before first paint.
 * Idempotent: run it after adding a game.   npx tsx tools/platform/brand-head.ts
 */
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND_HEAD_SCRIPT, brandVars, resolveBrand, type Brand } from '../../packages/platform/src/brand.js';

const root = join(import.meta.dirname, '../..');
// the brand the build ships with: the demo seed's (the back office can change it later)
const seedFile = join(root, 'apps/web/public/seed.json');
const seeded = existsSync(seedFile) ? (JSON.parse(readFileSync(seedFile, 'utf8')) as { settings?: { brand?: Partial<Brand> }[] }).settings?.[0]?.brand : undefined;
const def = resolveBrand(seeded ?? {});
/** the default brand as a page at `up` (path back to the site root) sees it */
const fallback = (up: string) => {
  const abs = (p?: string) => (!p ? undefined : /^(data:|https?:)/.test(p) ? p : up + p);
  return { vars: brandVars(def), name: def.name, logo: abs(def.logo)!, mark: abs(def.mark ?? def.logo), poweredBy: def.poweredBy };
};
const pages: [string, string[], string][] = [
  [join(root, 'apps/web/index.html'), ['sz.brand'], './'],
  [join(root, 'apps/web/admin/index.html'), ['sz.brand'], '../'],
  [join(root, 'apps/web/partners/index.html'), ['sz.brand'], '../'],
  ...readdirSync(join(root, 'games'))
    .map((g) => join(root, 'games', g, 'client/index.html'))
    .filter(existsSync)
    .map((p) => [p, ['sz.brand.game', 'sz.brand'], '../../'] as [string, string[], string]),
];
const STYLE = '<style data-brand-head>.no-powered .powered{display:none!important}</style>';
let n = 0;
for (const [file, keys, up] of pages) {
  let html = readFileSync(file, 'utf8');
  const before = html;
  html = html.replace(/<style data-brand-head>[\s\S]*?<\/style>\s*/g, '').replace(/<script data-brand-head>[\s\S]*?<\/script>\s*/g, '');
  // after <meta charset> (it must stay in the first 1024 bytes), else straight after <head>
  const at = /<meta charset[^>]*>\s*/i.test(html) ? /(<meta charset[^>]*>\s*)/i : /(<head[^>]*>\s*)/;
  html = html.replace(at, `$1${STYLE}\n    ${BRAND_HEAD_SCRIPT(keys, def.name === 'Slotzi' ? undefined : fallback(up))}\n    `);
  // the studio logo wherever a page shows it
  html = html.replace(/<img((?:(?!data-brand-logo)[^>])*?)src="(\.\/art\/slotzi\.png|\.\/brand\/slotzi\.png)"/g, '<img$1data-brand-logo src="$2"');
  if (html !== before) {
    writeFileSync(file, html);
    n++;
  }
}
console.log(`brand loader in ${n} of ${pages.length} pages (default brand: ${def.name})`);
