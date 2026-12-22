/**
 * Unpack every game's books into a folder at build time (Dockerfile), so a freshly deployed server starts with them
 * ready: no player's first spin waits while the server unpacks tens of megabytes, and no unpacking after each restart.
 *   npx tsx tools/platform/unpack-books.ts <games dir> <cache dir>
 */
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BuildBookSource } from '../../apps/server/src/books.js';

const gamesDir = resolve(process.argv[2] ?? 'games');
const cacheDir = resolve(process.argv[3] ?? 'books-cache');
const games = readdirSync(gamesDir).filter((g) => existsSync(join(gamesDir, g, 'build', 'index.json')));
const t = Date.now();
await new BuildBookSource(gamesDir, cacheDir).warm(games);
console.log(`[books] unpacked ${games.length} games (${games.join(', ')}) into ${cacheDir} in ${Math.round((Date.now() - t) / 1000)}s`);
