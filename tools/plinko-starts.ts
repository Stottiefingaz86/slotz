/**
 * Finds, for every board size and bucket, a few real (unsteered) drops that land there.
 * The client normally finds a fresh one at bet time; these are its backstop.
 *   npx tsx tools/plinko-starts.ts
 */
import { writeFileSync } from 'node:fs';
import { run } from '../games/plinko/client/sim.js';

let seed = 20261214;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const out: Record<number, [number, number][][]> = {};
for (let rows = 8; rows <= 16; rows++) {
  const per: [number, number][][] = Array.from({ length: rows + 1 }, () => []);
  for (let i = 0; i < 400000 && per.some((p) => p.length < 6); i++) {
    const x = +((rnd() - 0.5) * 0.3).toFixed(6), vx = +((rnd() - 0.5) * 0.6).toFixed(6);
    const r = run(rows, { x, vx, tilt: 0 });
    if (r.ok && per[r.bucket]!.length < 6) per[r.bucket]!.push([x, vx]);
  }
  out[rows] = per;
  console.log(rows, per.map((p) => p.length).join(' '));
}
writeFileSync(new URL('../games/plinko/client/starts.json', import.meta.url), JSON.stringify(out));
