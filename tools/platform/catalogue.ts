/**
 * Builds the games catalogue (apps/web/public/catalogue.json) from each game's
 * maths output (client/public/demo.json) and its meta.json.
 *   npx tsx tools/platform/catalogue.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GameEntry } from '../../packages/platform/src/types.js';

/** art URL stamped with a hash of the file, so an updated picture is never served stale from cache */
function artUrl(id: string, file: string) {
  const p = join(root, 'apps/web/public/art', id, file);
  if (!existsSync(p)) return undefined;
  return `art/${id}/${file}?v=${createHash('md5').update(readFileSync(p)).digest('hex').slice(0, 8)}`;
}

const root = join(import.meta.dirname, '../..');
const out: GameEntry[] = [];
for (const id of readdirSync(join(root, 'games'))) {
  const demo = join(root, 'games', id, 'client/public/demo.json');
  const metaPath = join(root, 'games', id, 'meta.json');
  if (!existsSync(metaPath)) continue;
  if (!existsSync(demo)) {
    // originals (crash, dice…): no books; the meta carries the maths summary
    const m = JSON.parse(readFileSync(metaPath, 'utf8'));
    if (!m.original) continue;
    out.push({
      id, name: m.name, studio: m.studio ?? 'Raw Studio', mechanic: m.original.mechanic, tags: m.tags ?? [], grid: '—',
      volatility: m.original.volatility ?? 'variable', maxWinX: m.original.maxWinX, rtpVariants: { '96': m.original.rtp }, rtpRange: m.original.rtpRange, modes: [],
      url: `games/${id}/`, thumb: artUrl(id, 'thumb.jpg'), tile: (artUrl(id, 'tile.webp') ?? artUrl(id, 'tile.png')), promo: artUrl(id, 'promo.jpg'),
      releasedAt: m.releasedAt, status: m.status ?? 'live', description: m.description ?? '', spotlight: m.spotlight,
    });
    continue;
  }
  const d = JSON.parse(readFileSync(demo, 'utf8'));
  const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
  const info = d.info ?? {};
  const base = d.modes.base.rtp as number;
  out.push({
    id,
    name: meta.name ?? d.game.name,
    studio: meta.studio ?? 'Raw Studio',
    mechanic: d.game.mechanic ?? info.mechanic ?? 'scatterPaysTumble',
    tags: meta.tags ?? [],
    grid: `${d.game.cols}×${d.game.rows}`,
    volatility: info.volatility ?? 'high',
    maxWinX: d.game.maxWin,
    // games with a free collector bonus: the base books carry only part of the return
    rtpVariants: { '96': Math.round((info.rtpTotal ?? base) * 10000) / 10000 },
    collector: info.collector ? { capacity: info.collector.capacity, mode: info.collector.mode } : undefined,
    bonusBuyCost: d.game.bonusBuyCost,
    modes: Object.keys(d.modes ?? {}),
    hitRate: info.hitRate,
    featureOdds: info.featureOdds,
    url: `games/${id}/`,
    thumb: artUrl(id, 'thumb.jpg'),
    card: artUrl(id, 'card.png'),
    tile: (artUrl(id, 'tile.webp') ?? artUrl(id, 'tile.png')),
    hero: artUrl(id, 'hero.jpg'),
    banner: artUrl(id, 'banner.png'),
    promo: artUrl(id, 'promo.jpg'),
    releasedAt: meta.releasedAt,
    spotlight: meta.spotlight,
    status: meta.status ?? 'live',
    description: meta.description ?? '',
  });
}
writeFileSync(join(root, 'apps/web/public/catalogue.json'), JSON.stringify(out, null, 2));
console.log(`catalogue: ${out.map((g) => g.id).join(', ')}`);
