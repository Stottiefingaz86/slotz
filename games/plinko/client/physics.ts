/**
 * Real ball physics for Plinko, steered to a result that is already settled.
 *
 * Units: 1 = peg spacing; row i's pegs sit at y = i, x = j − (i + 2) / 2. The ball falls under
 * gravity, collides with every peg it touches (restitution + friction), and carries its speed
 * from row to row. A soft lateral pull aims it at the peg it must hit next, slightly off-centre
 * on the side it has to go, so the bounce itself sends it the right way; after the last row it
 * is guided into its bucket. The whole flight is simulated once at drop time and then replayed.
 */

export const BALL_R = 0.24;
export const PEG_R = 0.125;
const G = 380; // gravity, units / s² (≈ 8–9 rows a second on 16 rows, like the reference games)
const E: [number, number] = [0.42, 0.58]; // restitution along the contact normal, varies per hit
const FRICTION = 0.85; // tangential speed kept on a hit
const DT = 1 / 240;
const MAX_T = 9;
const CONTACT = BALL_R + PEG_R;

export type Flight = {
  /** positions every DT seconds */
  xs: Float32Array;
  ys: Float32Array;
  /** peg hits: time (s), row, peg index */
  hits: { t: number; row: number; peg: number }[];
  duration: number;
  bucket: number;
  /** how far the free flight ended from the bucket centre (corrected over the last frames) */
  settle: number;
};

export const pegX = (row: number, j: number) => j - (row + 2) / 2;

/**
 * The ball falls under gravity and really collides with pegs: speed carries over from row to row
 * and each hit loses energy. Only the sideways speed out of a hit is chosen: enough to carry the
 * ball, on its new arc, onto the next peg of its settled path (struck slightly off-centre on the
 * side it must go). After the last row it is carried into its bucket.
 */
export function simulate(dirs: number[], rnd: () => number = Math.random): Flight {
  const n = dirs.length;
  const target: { x: number; y: number; row: number; j: number }[] = [];
  let r = 0;
  for (let i = 0; i < n; i++) {
    const j = r + 1;
    const off = (dirs[i] ? 1 : -1) * (0.05 + rnd() * 0.17);
    target.push({ x: pegX(i, j) + off, y: i - Math.sqrt(CONTACT * CONTACT - off * off), row: i, j });
    r += dirs[i]!;
  }
  const bucket = r;
  const landY = n - 1 + 0.62;
  target.push({ x: bucket - n / 2 + (rnd() - 0.5) * 0.16, y: landY, row: n, j: -1 });

  let x = (rnd() - 0.5) * 0.05;
  let y = -0.85;
  let vy = 0.6 + rnd() * 0.5;
  let expect = 0;
  /** sideways speed that lands the ball on target k from here, given its current vertical speed */
  const aim = (k: number) => {
    const tg = target[k]!;
    const dy = tg.y - y;
    const T = dy > 0 ? (-vy + Math.sqrt(vy * vy + 2 * G * dy)) / G : 0.05;
    return (tg.x - x) / Math.max(0.05, T);
  };
  let vx = aim(0);
  const xs: number[] = [];
  const ys: number[] = [];
  const hits: Flight['hits'] = [];
  const lastHit = new Map<string, number>();
  let t = 0;

  while (t < MAX_T) {
    vy += G * DT;
    x += vx * DT;
    y += vy * DT;

    const r0 = Math.max(0, Math.floor(y) - 1), r1 = Math.min(n - 1, Math.ceil(y) + 1);
    for (let row = r0; row <= r1; row++) {
      const jc = Math.round(x + (row + 2) / 2);
      for (let j = Math.max(0, jc - 1); j <= Math.min(row + 2, jc + 1); j++) {
        const px = pegX(row, j), py = row;
        const dx = x - px, dy = y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 >= CONTACT * CONTACT) continue;
        const d = Math.sqrt(d2) || 1e-6;
        const nx = dx / d, ny = dy / d;
        x = px + nx * CONTACT;
        y = py + ny * CONTACT;
        const vn = vx * nx + vy * ny;
        if (vn >= 0) continue;
        // a real bounce: lose speed along the normal, keep most along the surface
        const tx = -ny, ty = nx;
        const vt = vx * tx + vy * ty;
        const e = E[0] + rnd() * (E[1] - E[0]);
        vx = nx * (-vn * e) + tx * vt * FRICTION;
        vy = ny * (-vn * e) + ty * vt * FRICTION;
        if (row === target[expect]?.row && j === target[expect]!.j) expect++;
        // steer the sideways part of the rebound onto the next peg of the path (or the bucket)
        vx = aim(Math.min(expect, n));
        const key = `${row}:${j}`;
        if (t - (lastHit.get(key) ?? -1) > 0.06) {
          hits.push({ t, row, peg: j });
          lastHit.set(key, t);
        }
      }
    }
    xs.push(x);
    ys.push(y);
    t += DT;
    if (y >= landY) break;
  }
  const m = xs.length;
  const err = bucket - n / 2 - xs[m - 1]!;
  const tail = Math.min(m, 24);
  if (Math.abs(err) > 0.3) for (let i = 0; i < tail; i++) xs[m - tail + i]! += (err - Math.sign(err) * 0.3) * ((i + 1) / tail) ** 2;
  return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), hits, duration: t, bucket, settle: err };
}

/** position at time t (s), linearly interpolated */
export function sample(f: Flight, t: number) {
  const u = Math.max(0, t / DT);
  const i = Math.min(f.xs.length - 1, Math.floor(u));
  const j = Math.min(f.xs.length - 1, i + 1);
  const a = u - i;
  return { x: f.xs[i]! + (f.xs[j]! - f.xs[i]!) * a, y: f.ys[i]! + (f.ys[j]! - f.ys[i]!) * a, done: t >= f.duration };
}
