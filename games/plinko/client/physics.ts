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
/** gravity in board units (1 = pin spacing) per s² */
const G = 150;
/** share of the falling speed kept as an upward pop on each pin strike (varies per strike) */
const E: [number, number] = [0.4, 0.55];
/** chance of a little extra tap on the same pin before the ball rolls off it */
const DOUBLE_TAP = 0.25;
const DT = 1 / 240;
const CONTACT = BALL_R + PEG_R;

export type Flight = {
  /** positions every DT seconds */
  xs: Float32Array;
  ys: Float32Array;
  /** pin strikes: time (s), row, pin index */
  hits: { t: number; row: number; peg: number }[];
  duration: number;
  bucket: number;
  settle: number;
};

export const pegX = (row: number, j: number) => j - (row + 2) / 2;

/**
 * Ballistic flight with real impacts. Between pins the ball follows a gravity parabola. On each pin
 * it strikes near the top, slightly off-centre on the side it has to go: the strike kills most of
 * its falling speed and it pops up a little (restitution 0.4–0.55), then gravity takes it down onto
 * the next pin of its settled path. Speed builds as it falls and is lost at every strike, so the
 * rhythm is fall — tap — pop — fall. Sometimes it taps the same pin twice before rolling off.
 */
export function simulate(dirs: number[], rnd: () => number = Math.random): Flight {
  const n = dirs.length;
  // contact points (ball centre at the moment of each strike)
  type C = { x: number; y: number; row: number; j: number; small?: boolean };
  const contacts: C[] = [];
  const onPin = (row: number, j: number, off: number): C => ({ x: pegX(row, j) + off, y: row - Math.sqrt(CONTACT * CONTACT - off * off), row, j });
  let r = 0;
  for (let i = 0; i < n; i++) {
    const j = r + 1;
    const side = dirs[i] ? 1 : -1;
    // where the ball changes direction it must strike close to the top on both pins, or it would
    // have too little room to drop past the pin it just left
    const turning = (i > 0 && dirs[i - 1] !== dirs[i]) || (i + 1 < n && dirs[i + 1] !== dirs[i]);
    const span = turning ? 0.04 : 0.09;
    if (!turning && rnd() < DOUBLE_TAP) {
      contacts.push({ ...onPin(i, j, side * (0.01 + rnd() * 0.04)), small: true });
      contacts.push(onPin(i, j, side * (0.1 + rnd() * 0.05)));
    } else contacts.push(onPin(i, j, side * (0.02 + rnd() * span)));
    r += dirs[i]!;
  }
  const bucket = r;
  const landY = n - 1 + 0.62;
  contacts.push({ x: bucket - n / 2 + (rnd() - 0.5) * 0.14, y: landY, row: n, j: -1 });

  const xs: number[] = [];
  const ys: number[] = [];
  const hits: Flight['hits'] = [];
  let t = 0;
  // start: released just above the top pins with a little downward speed
  let x = contacts[0]!.x + (rnd() - 0.5) * 0.04;
  let y = -0.85;
  let vy = 0.5 + rnd() * 0.5;
  let clock = 0; // time already sampled up to
  /** closest the arc from (x, y) with vertical speed v0 to c comes to any pin (centre distance) */
  const gap = (v0: number, c: C) => {
    const dy = c.y - y;
    const T = (-v0 + Math.sqrt(Math.max(0, v0 * v0 + 2 * G * dy))) / G;
    const vx = (c.x - x) / Math.max(T, 1e-3);
    let min = 9;
    for (let s2 = 1; s2 < 40; s2++) {
      const u = (T * s2) / 40;
      const px = x + vx * u, py = y + v0 * u + 0.5 * G * u * u;
      const r0 = Math.max(0, Math.floor(py) - 1), r1 = Math.min(n - 1, Math.ceil(py) + 1);
      for (let row = r0; row <= r1; row++)
        for (let j = 0; j < row + 3; j++) min = Math.min(min, Math.hypot(px - pegX(row, j), py - row));
    }
    return min;
  };
  const flyTo = (c: C) => {
    // a pop that would clip a pin gets a little more lift (or a little less): the nearest clean arc
    if (gap(vy, c) < CONTACT - 0.004) {
      let best = vy, bestGap = -1;
      for (const dv of [-0.4, 0.4, -0.8, 0.8, -1.2, -1.6, -2.2, -3, -4]) {
        const g2 = gap(vy + dv, c);
        if (g2 >= CONTACT - 0.004) { best = vy + dv; bestGap = 9; break; }
        if (g2 > bestGap) { bestGap = g2; best = vy + dv; }
      }
      vy = best;
    }
    const dy = c.y - y;
    const T = (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * dy))) / G;
    const vx = (c.x - x) / Math.max(T, 1e-3);
    const t0 = t;
    while (clock <= t0 + T) {
      const u = clock - t0;
      xs.push(x + vx * u);
      ys.push(y + vy * u + 0.5 * G * u * u);
      clock += DT;
    }
    const vIn = vy + G * T;
    t = t0 + T;
    x = c.x;
    y = c.y;
    return vIn;
  };
  for (let k = 0; k < contacts.length; k++) {
    const c = contacts[k]!;
    const vIn = flyTo(c);
    if (c.row >= n) break;
    hits.push({ t, row: c.row, peg: c.j });
    // the strike: falling speed mostly lost, a little pop back up
    const e = c.small ? 0.18 + rnd() * 0.1 : E[0] + rnd() * (E[1] - E[0]);
    vy = -vIn * e;
  }
  xs.push(x);
  ys.push(y);
  return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), hits, duration: t, bucket, settle: 0 };
}

/** position at time t (s), linearly interpolated */
export function sample(f: Flight, t: number) {
  const u = Math.max(0, t / DT);
  const i = Math.min(f.xs.length - 1, Math.floor(u));
  const j = Math.min(f.xs.length - 1, i + 1);
  const a = u - i;
  return { x: f.xs[i]! + (f.xs[j]! - f.xs[i]!) * a, y: f.ys[i]! + (f.ys[j]! - f.ys[i]!) * a, done: t >= f.duration };
}
