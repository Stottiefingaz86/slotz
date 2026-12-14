/**
 * Free Plinko ball physics: no steering. A ball under gravity collides with circular pins
 * (impulse response with restitution and surface friction) and falls wherever the bounces take it.
 *
 * Deterministic by construction: only + − × ÷ and Math.sqrt on doubles, fixed time step, no
 * randomness inside. The same start conditions give the same flight in every browser, so a start
 * found offline to land in bucket k lands in bucket k when the client replays it.
 *
 * Units: 1 = pin spacing; row i's pins sit at y = i, x = j − (i + 2) / 2.
 */

export const BALL_R = 0.22;
export const PEG_R = 0.12;
const CONTACT = BALL_R + PEG_R;
export const G = 115;
const REST = 0.48; // restitution along the contact normal
const SURF = 0.86; // tangential speed kept on a strike (surface friction)
const AIR = 0.35; // linear drag per second
const STEP = 1 / 480;
const MAX_STEPS = 480 * 9;
export const SPAWN_Y = -0.85;
export const landY = (rows: number) => rows - 1 + 0.6;

export type Start = { x: number; vx: number; tilt: number };
export type Run = { bucket: number; ok: boolean; t: number; xs?: Float32Array; ys?: Float32Array; hits?: { t: number; row: number; peg: number }[] };

/** run one drop; `record` keeps positions every 1/240 s and pin strikes */
export function run(rows: number, s: Start, record = false): Run {
  let x = s.x, y = SPAWN_Y, vx = s.vx, vy = 0.4;
  const xs: number[] = [], ys: number[] = [];
  const hits: { t: number; row: number; peg: number }[] = [];
  const lastHit: number[] = [];
  const end = landY(rows);
  for (let k = 0; k < MAX_STEPS; k++) {
    vx += s.tilt * STEP;
    vy += G * STEP;
    const drag = 1 - AIR * STEP;
    vx *= drag;
    vy *= drag;
    x += vx * STEP;
    y += vy * STEP;
    // pins near the ball
    const r0 = Math.max(0, Math.floor(y - CONTACT)), r1 = Math.min(rows - 1, Math.floor(y + CONTACT) + 1);
    for (let row = r0; row <= r1; row++) {
      const half = (row + 2) / 2;
      const jc = Math.floor(x + half + 0.5);
      for (let j = jc - 1; j <= jc + 1; j++) {
        if (j < 0 || j > row + 2) continue;
        const dx = x - (j - half), dy = y - row;
        const d2 = dx * dx + dy * dy;
        if (d2 >= CONTACT * CONTACT) continue;
        const d = Math.sqrt(d2) || 1e-9;
        const nx = dx / d, ny = dy / d;
        x = j - half + nx * CONTACT;
        y = row + ny * CONTACT;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          const tx = -ny, ty = nx;
          const vt = (vx * tx + vy * ty) * SURF;
          const vn2 = -vn * REST;
          vx = nx * vn2 + tx * vt;
          vy = ny * vn2 + ty * vt;
          const key = row * 32 + j;
          const t = k * STEP;
          if (record && t - (lastHit[key] ?? -1) > 0.05) hits.push({ t, row, peg: j });
          lastHit[key] = t;
        }
      }
    }
    // left the pin field sideways: not a usable drop
    const rowNow = Math.max(0, Math.min(rows - 1, y));
    if (Math.abs(x) > (rowNow + 2) / 2 + 0.6) return { bucket: -1, ok: false, t: k * STEP };
    if (record && (k & 1) === 0) {
      xs.push(x);
      ys.push(y);
    }
    if (y >= end) {
      const bucket = Math.floor(x + rows / 2 + 0.5);
      const ok = bucket >= 0 && bucket <= rows;
      return { bucket, ok, t: k * STEP, ...(record ? { xs: Float32Array.from(xs), ys: Float32Array.from(ys), hits } : {}) };
    }
  }
  return { bucket: -1, ok: false, t: MAX_STEPS * STEP };
}
