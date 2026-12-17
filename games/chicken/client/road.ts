/**
 * Chicken road renderer (canvas 2D, side-scrolling, top-down road).
 *
 * World x is measured in lanes: the start pavement is x < 0, lane i spans [i, i + 1), the far kerb
 * and the golden egg sit past the last lane. Cars drive down the lanes. The camera follows the
 * chicken to the right. Everything the player is told (safe lane, hit, cash-out) is already settled
 * by the platform; this only plays it out.
 */

export type Sprites = {
  idle?: HTMLImageElement; hop?: HTMLImageElement; ko?: HTMLImageElement; egg?: HTMLImageElement; mark?: HTMLImageElement; brand?: HTMLImageElement;
  cars: HTMLImageElement[];
};
type Car = { lane: number; y: number; v: number; img: number; killer?: boolean; stopAt?: number; parkedAt?: number; vMax?: number; dark?: number; braked?: boolean };
type Puff = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; kind: 'feather' | 'coin' | 'spark'; spin: number };

const ROAD = '#1a1f27', PAVE = '#252c36', PAVE_GAP = '#1d232b', KERB = '#323a46', COVER = '#252c37', COVER_LIP = '#1a1e26';
/** a soft, blurred contact shadow (radial falloff instead of a hard ellipse) */
function softShadow(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: number) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.6, `rgba(0,0,0,${a * 0.55})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, rx, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
const BARRIER_DROP = 230;
const ok = (im?: HTMLImageElement) => !!im && im.naturalWidth > 0;
export const fmtX = (x: number) => (x >= 1000 ? Math.round(x).toLocaleString('en-US') : x >= 100 ? x.toFixed(1) : x.toFixed(2)) + '×';

export class Road {
  /** sound cues: hop, land, coin (arg = lanes crossed), barrier, car (a car passes; arg = lane distance), brake, hit */
  sfx: (k: string, near?: number) => void = () => undefined;
  private c: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private insetTop = 0;
  private insetBottom = 0;
  private sprites: Sprites = { cars: [] };
  private ladder: number[] = [];
  /** lanes crossed (chicken sits in lane `lane - 1`, or on the pavement at 0) */
  private lane = 0;
  private chickX = -0.55;
  private hop: { from: number; to: number; t0: number; dur: number } | null = null;
  private state: 'idle' | 'hit' | 'won' | 'cashed' = 'idle';
  private stateAt = 0;
  private camX = -1.4;
  private cars: Car[] = [];
  private puffs: Puff[] = [];
  private barriers = new Map<number, number>();
  /** dust kicked up where a barrier slams down (world x in lanes, so it stays put while the camera pans) */
  private smoke: { wx: number; y: number; vx: number; vy: number; r: number; grow: number; life: number; max: number; a: number }[] = [];
  private landed = new Set<number>();
  /** lanes whose cover has turned into a coin, and when */
  private coins = new Map<number, number>();
  private revealed: number[] = [];
  private shake = 0;
  private nextAmbient = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.update(now, dt);
      this.draw(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setInsets(top: number, bottom: number) {
    this.insetTop = top;
    this.insetBottom = bottom;
  }
  /** each car sprite blacked out: what a car looks like once it has stopped at a barrier, lights off */
  private darkCars: HTMLCanvasElement[] = [];
  /** the brand wordmark pressed into the barrier's top face */
  private engraved?: HTMLCanvasElement;
  setSprites(s: Sprites) {
    this.sprites = s;
    if (ok(s.brand)) {
      const im = s.brand!;
      const cv = document.createElement('canvas');
      cv.width = im.naturalWidth;
      cv.height = im.naturalHeight + 4;
      const x = cv.getContext('2d')!;
      // light lip under a darker groove reads as cut into the stone
      x.drawImage(im, 0, 3);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = 'rgba(255,255,255,0.55)';
      x.fillRect(0, 0, cv.width, cv.height);
      x.globalCompositeOperation = 'source-over';
      const t = document.createElement('canvas');
      t.width = im.naturalWidth;
      t.height = im.naturalHeight;
      const y = t.getContext('2d')!;
      y.drawImage(im, 0, 0);
      y.globalCompositeOperation = 'source-in';
      y.fillStyle = '#7d8596';
      y.fillRect(0, 0, t.width, t.height);
      x.drawImage(t, 0, 0);
      this.engraved = cv;
    }
    this.darkCars = s.cars.map((im) => {
      const cv = document.createElement('canvas');
      cv.width = im.naturalWidth;
      cv.height = im.naturalHeight;
      const x = cv.getContext('2d')!;
      x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, cv.width, cv.height);
      const a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        // grey it down to the road's night blue-black, keeping just enough shading to read the shape
        const l = (a[i]! * 0.3 + a[i + 1]! * 0.59 + a[i + 2]! * 0.11) / 255;
        const k = 0.16 + l * 0.22;
        a[i] = 24 + k * 120;
        a[i + 1] = 28 + k * 128;
        a[i + 2] = 38 + k * 150;
      }
      x.putImageData(d, 0, 0);
      return cv;
    });
  }
  /** a fresh road for a difficulty (ladder = multiplier per lane) */
  reset(ladder: number[]) {
    this.ladder = ladder;
    this.lane = 0;
    this.chickX = -0.55;
    this.hop = null;
    this.state = 'idle';
    this.barriers.clear();
    this.landed.clear();
    this.coins.clear();
    this.revealed = [];
    this.cars = this.cars.filter((c) => !c.killer);
    for (const c of this.cars) c.parkedAt = undefined;
  }
  get busy() {
    return !!this.hop || this.cars.some((c) => c.killer);
  }
  get lanesCrossed() {
    return this.lane;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  private geo() {
    const top = this.insetTop, bottom = this.insetBottom;
    const usable = this.h - top - bottom;
    const lw = Math.max(64, Math.min(usable * 0.36, this.w / (this.w < 600 ? 3.3 : 5.2), 170));
    return { lw, groundY: top + usable * 0.56, top, bottom };
  }

  /**
   * hop into the next lane. `outcome` is what the platform settled: 'safe', 'hit' (a car is in that
   * lane) or 'cross' (safe, and it was the last lane). Resolves when the hop (and any crash) has played.
   */
  step(outcome: 'safe' | 'hit' | 'cross'): Promise<void> {
    const to = this.lane;
    const dur = 520;
    this.sfx('hop');
    if (to > 0) {
      this.coins.set(to - 1, performance.now() + dur * 0.2);
      setTimeout(() => this.sfx('coin', to), dur * 0.2);
    }
    this.hop = { from: this.chickX, to: to + 0.5, t0: performance.now(), dur };
    // nothing cosmetic drives through the lane being entered
    this.cars = this.cars.filter((c) => c.killer || c.lane !== to);
    if (outcome === 'hit') {
      // the car is timed to arrive just as the chicken lands
      const g = this.geo();
      const carH = g.lw * 1.25;
      const startY = -carH - 20;
      const travel = g.groundY - startY;
      const arrive = (dur + 60) / 1000;
      this.cars.push({ lane: to, y: startY, v: travel / arrive, img: Math.floor(Math.random() * Math.max(1, this.sprites.cars.length)), killer: true });
    }
    return new Promise((resolve) => {
      const end = performance.now() + dur + (outcome === 'hit' ? 900 : 40);
      const tick = () => (performance.now() >= end ? resolve() : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
      setTimeout(() => {
        if (outcome !== 'hit') {
          this.sfx('land');
          this.lane = to + 1;
          this.barriers.set(to, performance.now());
          if (outcome === 'cross') this.finish('won');
        }
      }, dur);
    });
  }

  /** the crossing ended: show where the cars were */
  reveal(carLanes: number[]) {
    this.revealed = carLanes;
  }
  finish(kind: 'cashed' | 'won') {
    this.state = kind;
    if (this.lane > 0 && !this.coins.has(this.lane - 1)) this.coins.set(this.lane - 1, performance.now());
    this.stateAt = performance.now();
    const g = this.geo();
    const sx = (this.chickX - this.camX) * g.lw;
    const n = kind === 'won' ? 70 : 34;
    if (!this.reduced)
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const v = g.lw * (3 + Math.random() * 4);
        this.puffs.push({ x: sx, y: g.groundY - g.lw * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1 + Math.random() * 0.8, size: g.lw * (0.06 + Math.random() * 0.05), kind: Math.random() < 0.75 ? 'coin' : 'spark', spin: Math.random() * 6 });
      }
  }

  private hit(now: number) {
    this.sfx('hit');
    this.state = 'hit';
    this.stateAt = now;
    this.shake = 1;
    if (this.reduced) this.shake = 0;
    const g = this.geo();
    const sx = (this.chickX - this.camX) * g.lw;
    if (!this.reduced)
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = g.lw * (1 + Math.random() * 2.5);
        this.puffs.push({ x: sx, y: g.groundY - g.lw * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - g.lw, life: 0, max: 1.2 + Math.random() * 1, size: g.lw * (0.07 + Math.random() * 0.05), kind: 'feather', spin: Math.random() * 6 });
      }
  }

  // ------------------------------------------------------------------ update
  private update(now: number, dt: number) {
    const g = this.geo();
    if (this.hop) {
      const u = Math.min(1, (now - this.hop.t0) / this.hop.dur);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.chickX = this.hop.from + (this.hop.to - this.hop.from) * e;
      if (u >= 1) this.hop = null;
    }
    // camera: keep the chicken about a third of the way in
    const visible = this.w / g.lw;
    const want = Math.max(-1.5, this.chickX - visible * 0.32);
    const maxCam = Math.max(-1.5, this.ladder.length + 2 - visible);
    const target = Math.min(want, maxCam);
    this.camX += (target - this.camX) * Math.min(1, dt * 6);
    // cars
    for (const car of this.cars) {
      const want = car.parkedAt !== undefined ? 1 : 0;
      car.dark = (car.dark ?? 0) + (want - (car.dark ?? 0)) * Math.min(1, dt * 5);
      if (!car.killer && this.barriers.has(car.lane)) {
        const carH = this.carH(car);
        if (car.parkedAt !== undefined) continue;
        const stop = this.barrierY() - g.lw * 0.4 - carH - g.lw * 0.05; // bumper stops just short of the block
        if (car.y < stop) {
          const left = stop - car.y;
          car.v = Math.min(car.v, Math.max(g.lw * 0.6, left * 3.2));
          car.y = Math.min(stop, car.y + car.v * dt);
          if (car.y >= stop - 0.5 && car.parkedAt === undefined) car.parkedAt = now;
          if (!car.braked && left < g.lw * 2) {
            car.braked = true;
            this.sfx('brake');
          }
          continue;
        }
        // already past the block when it dropped: keep driving
      }
      if (car.vMax && car.v < car.vMax) car.v = Math.min(car.vMax, car.v + g.lw * 6 * dt);
      car.y += car.v * dt;
      if (car.killer && this.state !== 'hit' && car.y + g.lw * 0.6 >= g.groundY - g.lw * 0.1) this.hit(now);
    }
    this.cars = this.cars.filter((c) => c.y < this.h + g.lw * 2);
    // traffic: any visible lane but the one the chicken hops into next; a barred lane keeps one parked car
    if (now > this.nextAmbient && this.sprites.cars.length) {
      this.nextAmbient = now + 320 + Math.random() * 620;
      const first = Math.max(0, Math.floor(this.camX));
      const last = Math.min(this.ladder.length - 1, Math.floor(this.camX + visible) + 1);
      if (last >= first) {
        const lane = first + Math.floor(Math.random() * (last - first + 1));
        const barred = this.barriers.has(lane);
        const busy = barred ? this.cars.some((c) => c.lane === lane) : this.cars.some((c) => c.lane === lane && c.y < g.lw * 1.2);
        if (lane !== this.lane && !busy && !(this.hop && lane === this.lane - 1))
          { const v = g.lw * (5 + Math.random() * 4); this.cars.push({ lane, y: -g.lw * 1.6, v, vMax: v, img: Math.floor(Math.random() * this.sprites.cars.length) }); this.sfx('car', Math.abs(lane - this.chickX)); }
      }
    }
    for (const [lane, at] of this.barriers) {
      if (now - at >= BARRIER_DROP && !this.landed.has(lane)) {
        this.landed.add(lane);
        this.sfx('barrier');
        if (!this.reduced) this.shake = Math.max(this.shake, 0.45);
        const y = this.barrierY();
        const n = this.reduced ? 4 : 14;
        for (let k = 0; k < n; k++) {
          const side = k % 2 ? 1 : -1;
          const sp = 0.25 + Math.random() * 0.9;
          this.smoke.push({ wx: lane + 0.5 + side * (0.18 + Math.random() * 0.22), y: y - Math.random() * g.lw * 0.08, vx: side * sp, vy: -g.lw * (0.05 + Math.random() * 0.25), r: g.lw * (0.07 + Math.random() * 0.07), grow: g.lw * (0.18 + Math.random() * 0.2), life: 0, max: 0.7 + Math.random() * 0.6, a: 0.28 + Math.random() * 0.18 });
        }
      }
    }
    this.smoke = this.smoke.filter((p) => p.life < p.max);
    for (const p of this.smoke) {
      p.life += dt;
      p.wx += p.vx * dt;
      p.vx *= Math.pow(0.12, dt);
      p.y += p.vy * dt;
      p.vy *= Math.pow(0.3, dt);
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
    // particles
    this.puffs = this.puffs.filter((p) => p.life < p.max);
    for (const p of this.puffs) {
      p.life += dt;
      if (p.kind === 'feather') {
        p.vy += g.lw * 1.2 * dt;
        p.vx *= 0.96;
        p.vy *= 0.97;
      } else p.vy += g.lw * 9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // ------------------------------------------------------------------ draw
  // One tonal night palette, flat shapes, nothing louder than the next lane and the chicken.
  private draw(now: number) {
    const c = this.c;
    const g = this.geo();
    const { lw, groundY } = g;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.shake > 0) {
      const sh = this.shake * lw * 0.035;
      c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    }
    const X = (wx: number) => (wx - this.camX) * lw;
    const n = this.ladder.length;
    c.fillStyle = ROAD;
    c.fillRect(-20, -20, this.w + 40, this.h + 40);

    // pavements either side of the road, with lamps on the start side
    this.pavement(X(-4), X(0), 'right', now);
    this.pavement(X(n), X(n + 4), 'left', now);

    // lane dividers: thin, quiet dashes
    c.strokeStyle = 'rgba(255,255,255,0.09)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    const dash = lw * 0.2;
    c.setLineDash([dash, dash * 1.25]);
    for (let i = 1; i < n; i++) {
      const x = Math.round(X(i)) + 0.5;
      if (x < -10 || x > this.w + 10) continue;
      c.lineDashOffset = -groundY % (dash * 2.25);
      c.beginPath();
      c.moveTo(x, -10);
      c.lineTo(x, this.h + 10);
      c.stroke();
    }
    c.setLineDash([]);

    for (let i = 0; i < n; i++) {
      const x = X(i + 0.5);
      if (x < -lw || x > this.w + lw) continue;
      this.cover(i, x, groundY, lw, now);
    }
    this.egg(X(n + 0.75), groundY, lw, now);
    for (const car of this.cars) this.car(car, X(car.lane + 0.5), lw);
    for (const [lane, at] of this.barriers) this.barrier(X(lane + 0.5), this.barrierY(), lw, (now - at) / BARRIER_DROP);
    for (const p of this.smoke) {
      const u = p.life / p.max;
      const r = p.r + p.grow * (1 - Math.pow(1 - u, 2));
      const sx = X(p.wx);
      const gr = c.createRadialGradient(sx, p.y, 0, sx, p.y, r);
      gr.addColorStop(0, `rgba(196,202,214,${p.a * (1 - u)})`);
      gr.addColorStop(0.55, `rgba(170,178,192,${p.a * 0.5 * (1 - u)})`);
      gr.addColorStop(1, 'rgba(160,168,182,0)');
      c.fillStyle = gr;
      c.beginPath();
      c.arc(sx, p.y, r, 0, Math.PI * 2);
      c.fill();
    }
    this.chicken(X(this.chickX), groundY, lw, now);

    for (const p of this.puffs) {
      c.globalAlpha = Math.min(1, (1 - p.life / p.max) * 1.6);
      if (p.kind === 'feather') {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.spin + p.life * 3);
        c.fillStyle = '#f6f1e7';
        c.beginPath();
        c.ellipse(0, 0, p.size * 1.3, p.size * 0.42, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      } else if (p.kind === 'coin') {
        const sq = Math.abs(Math.cos(p.spin + p.life * 9));
        c.fillStyle = '#ffc53d';
        c.beginPath();
        c.ellipse(p.x, p.y, p.size, p.size * Math.max(0.15, sq), 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(255,246,196,0.8)';
        c.beginPath();
        c.ellipse(p.x - p.size * 0.25, p.y - p.size * 0.25 * sq, p.size * 0.35, p.size * 0.35 * Math.max(0.15, sq), 0, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = '#fff3c9';
        c.beginPath();
        c.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  /** a pavement band from x0 to x1: large flat slabs, a kerb on the road side */
  private pavement(x0: number, x1: number, kerbSide: 'left' | 'right', now: number) {
    const c = this.c;
    if (x1 < -10 || x0 > this.w + 10) return;
    const lw = this.geo().lw;
    c.fillStyle = PAVE_GAP;
    c.fillRect(x0, -20, x1 - x0, this.h + 40);
    const slab = lw * 0.5, gap = Math.max(2, lw * 0.028);
    c.fillStyle = PAVE;
    const kx = kerbSide === 'right' ? x1 : x0;
    for (let col = 0; ; col++) {
      const sx = kerbSide === 'right' ? kx - lw * 0.08 - (col + 1) * slab : kx + lw * 0.08 + col * slab;
      if (sx + slab < x0 - slab || sx > x1 + slab || col > 12) break;
      for (let y = -slab + ((col % 2) * slab) / 2; y < this.h + slab; y += slab) {
        c.beginPath();
        c.roundRect(sx + gap / 2, y + gap / 2, slab - gap, slab - gap, gap * 1.5);
        c.fill();
      }
    }
    // kerb: a lighter strip along the road edge
    const kw = lw * 0.08;
    c.fillStyle = KERB;
    c.fillRect(kerbSide === 'right' ? kx - kw : kx, -20, kw, this.h + 40);
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.fillRect(kerbSide === 'right' ? kx - kw : kx + kw - 2, -20, 2, this.h + 40);
    if (kerbSide === 'right') {
      const g = this.geo();
      this.grate(x1 - lw * 0.08, g.groundY - lw * 0.95, lw);
      this.grate(x1 - lw * 0.08, g.groundY + lw * 1.25, lw);
      this.bench(x1 - lw * 1.15, g.groundY - lw * 1.45, lw);
      this.tree(x1 - lw * 1.05, g.groundY + lw * 1.35, lw, now);
      this.lamp(x1 - lw * 0.42, g.groundY - lw * 1.55, lw, now);
      this.lamp(x1 - lw * 0.42, g.groundY + lw * 0.75, lw, now + 900);
    }
  }


  private grate(x: number, y: number, lw: number) {
    const c = this.c;
    const w = lw * 0.16, h = lw * 0.42;
    c.fillStyle = '#14181e';
    c.beginPath();
    c.roundRect(x - w, y - h / 2, w, h, 3);
    c.fill();
    c.fillStyle = '#2b323d';
    for (let k = 1; k < 6; k++) c.fillRect(x - w + 3, y - h / 2 + (k * h) / 6 - 1, w - 6, 2);
  }

  /** a park bench seen from above: three slats on two legs */
  private bench(x: number, y: number, lw: number) {
    const c = this.c;
    const w = lw * 0.3, h = lw * 0.82;
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.roundRect(x - w / 2 + 4, y - h / 2 + 6, w, h, 6);
    c.fill();
    c.fillStyle = '#3b4350';
    c.fillRect(x - w / 2 - 3, y - h * 0.38, w + 6, h * 0.06);
    c.fillRect(x - w / 2 - 3, y + h * 0.32, w + 6, h * 0.06);
    c.fillStyle = '#5b4636';
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.roundRect(x - w / 2 + (k * w) / 3 + 2, y - h / 2, w / 3 - 4, h, 4);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let k = 0; k < 3; k++) c.fillRect(x - w / 2 + (k * w) / 3 + 4, y - h / 2 + 3, 2, h - 6);
  }

  /** a round tree canopy, gently swaying */
  private tree(x: number, y: number, lw: number, now: number) {
    const c = this.c;
    const r = lw * 0.62;
    const sway = Math.sin(now / 1800) * lw * 0.015;
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath();
    c.arc(x + lw * 0.08, y + lw * 0.1, r, 0, Math.PI * 2);
    c.fill();
    const blobs = 9;
    for (const [rr, col] of [[1, '#24493a'], [0.8, '#2d5a46'], [0.55, '#367055']] as const) {
      c.fillStyle = col;
      c.beginPath();
      for (let k = 0; k < blobs; k++) {
        const a = (k / blobs) * Math.PI * 2;
        c.moveTo(x + sway + Math.cos(a) * r * rr * 0.72 + r * rr * 0.36, y + Math.sin(a) * r * rr * 0.72);
        c.arc(x + sway + Math.cos(a) * r * rr * 0.72, y + Math.sin(a) * r * rr * 0.72, r * rr * 0.36, 0, Math.PI * 2);
      }
      c.arc(x + sway, y, r * rr * 0.75, 0, Math.PI * 2);
      c.fill();
    }
  }

  /** a street lamp seen from above: a warm pool of light and a small bright head */
  private lamp(x: number, y: number, lw: number, now: number) {
    const c = this.c;
    if (x < -lw * 2 || x > this.w + lw * 2) return;
    const flick = 0.92 + 0.08 * Math.sin(now / 900);
    const pool = c.createRadialGradient(x, y, 0, x, y, lw * 1.1);
    pool.addColorStop(0, `rgba(255,196,110,${0.16 * flick})`);
    pool.addColorStop(1, 'rgba(255,196,110,0)');
    c.fillStyle = pool;
    c.fillRect(x - lw * 1.1, y - lw * 1.1, lw * 2.2, lw * 2.2);
    c.fillStyle = '#3a4250';
    c.beginPath();
    c.arc(x, y, lw * 0.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffe2a8';
    c.shadowColor = 'rgba(255,200,110,0.9)';
    c.shadowBlur = lw * 0.2;
    c.beginPath();
    c.arc(x, y, lw * 0.055, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
  }

  /** the manhole cover for lane i: quiet ahead, amber ring for the next lane, green once crossed, red where a car was */
  private cover(i: number, x: number, y: number, lw: number, now: number) {
    const c = this.c;
    const r = lw * 0.25;
        const next = i === this.lane && this.state === 'idle';
    const car = this.revealed.includes(i);
    const pulse = next ? 0.5 + 0.5 * Math.sin(now / 320) : 0;
    const coinAt = this.coins.get(i);
    if (coinAt !== undefined) return this.coin(x, y, r, now - coinAt);
    c.save();
    const face = car ? '#3a2027' : COVER;
    const lip = car ? '#24141a' : COVER_LIP;
    // raised lip: the same disc a little lower and darker gives the cover its thickness
    softShadow(c, x, y + r * 0.22, r * 1.35, r * 1.15, 0.22);
    c.fillStyle = lip;
    c.beginPath();
    c.arc(x, y + r * 0.07, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = face;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = Math.max(1.5, r * 0.045);
    c.strokeStyle = car ? 'rgba(255,107,107,0.4)' : 'rgba(255,255,255,0.06)';
    c.stroke();
    // dashed grip ring and a recessed centre
    c.save();
    c.strokeStyle = car ? 'rgba(255,140,140,0.22)' : 'rgba(255,255,255,0.08)';
    c.lineWidth = Math.max(1.5, r * 0.06);
    c.setLineDash([r * 0.16, r * 0.1]);
    c.beginPath();
    c.arc(x, y, r * 0.84, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    c.fillStyle = 'rgba(0,0,0,0.14)';
    c.beginPath();
    c.arc(x, y, r * 0.7, 0, Math.PI * 2);
    c.fill();
    if (next) {
      const t = now / 1000;
      // breathing halo
      const halo = c.createRadialGradient(x, y, r * 0.9, x, y, r * 1.55);
      halo.addColorStop(0, `rgba(47,123,255,${0.1 + 0.06 * pulse})`);
      halo.addColorStop(1, 'rgba(47,123,255,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(x, y, r * 1.55, 0, Math.PI * 2);
      c.fill();
      // faint track
      c.lineWidth = Math.max(1.5, r * 0.05);
      c.strokeStyle = 'rgba(120,165,255,0.16)';
      c.beginPath();
      c.arc(x, y, r * 1.02, 0, Math.PI * 2);
      c.stroke();
      // two comet arcs chasing round the rim
      for (const off of [0, Math.PI]) {
        const a0 = t * 2.4 + off;
        const len = Math.PI * 0.62;
        const steps = 14;
        c.lineCap = 'round';
        for (let k = 0; k < steps; k++) {
          const f = k / steps;
          c.strokeStyle = `rgba(130,175,255,${0.05 + 0.7 * f * f})`;
          c.lineWidth = Math.max(1.5, r * (0.035 + 0.04 * f));
          c.beginPath();
          c.arc(x, y, r * 1.02, a0 + len * f, a0 + len * (f + 1 / steps) + 0.01);
          c.stroke();
        }
        c.save();
        c.shadowColor = 'rgba(110,160,255,0.9)';
        c.shadowBlur = r * 0.35;
        c.fillStyle = '#d6e4ff';
        c.beginPath();
        c.arc(x + Math.cos(a0 + len) * r * 1.02, y + Math.sin(a0 + len) * r * 1.02, Math.max(1.5, r * 0.05), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
    if (i === this.lane - 1 && !this.hop && this.state !== 'hit') {
      c.restore();
      return;
    }
    const label = fmtX(this.ladder[i] ?? 0);
    const fs = Math.min(r * 0.4, (r * 1.45) / Math.max(4, label.length) * 1.75);
    c.font = `800 ${fs}px "Outfit Variable", Outfit, system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = car ? '#ff9b9b' : next ? '#ffffff' : 'rgba(255,255,255,0.7)';
    c.fillText(label, x, y + fs * 0.04);
    c.restore();
  }


  /** a gold coin where a cover was: pops in, then rests */
  private coin(x: number, y: number, r: number, age: number) {
    const c = this.c;
    if (age < 0) return;
    const u = Math.min(1, age / 380);
    const s = u < 1 ? 0.6 + 0.4 * (1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)) : 1;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    softShadow(c, 0, r * 0.24, r * 1.35, r * 1.15, 0.24);
    c.fillStyle = '#c98516';
    c.beginPath();
    c.arc(0, r * 0.07, r, 0, Math.PI * 2);
    c.fill();
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#ffe08a');
    g.addColorStop(0.55, '#ffc23d');
    g.addColorStop(1, '#f0a019');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(160,92,8,0.55)';
    c.lineWidth = Math.max(1.5, r * 0.06);
    c.beginPath();
    c.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    c.stroke();
    c.save();
    c.setLineDash([r * 0.12, r * 0.1]);
    c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath();
    c.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    // embossed brand mark
    const S = this.sprites.mark;
    if (ok(S)) {
      const h = r * 1.12, w = (h * S!.naturalWidth) / S!.naturalHeight;
      c.drawImage(S!, -w / 2 + r * 0.02, -h / 2 + r * 0.02, w, h);
    }
    // sheen
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.ellipse(-r * 0.38, -r * 0.42, r * 0.22, r * 0.1, -0.7, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  /** a concrete barrier block drops into a lane once the chicken is safely in it; cars stop behind it */
  private barrier(x: number, bottom: number, lw: number, u: number) {
    const c = this.c;
    const w = lw * 0.8, h = lw * 0.4, front = h * 0.3;
    // falls like a stone: accelerates the whole way down (no easing out), then a short heavy settle
    let dy: number, sq = 1;
    if (u < 1) dy = -(1 - u * u) * lw * 1.1;
    else {
      const t = Math.min(1, (u - 1) * BARRIER_DROP / 160);
      dy = Math.sin(t * Math.PI) * -lw * 0.025 * (1 - t);
      sq = 1 - 0.06 * Math.sin(t * Math.PI) * (1 - t);
    }
    c.save();
    c.globalAlpha = Math.min(1, u * 4);
    c.translate(x, bottom + dy);
    c.scale(1 + (1 - sq) * 0.5, sq);
    // shadow
    softShadow(c, 0, front * 0.15, w * 0.62, front * 1.1, 0.26);
    // front face
    c.fillStyle = '#8b93a2';
    c.beginPath();
    c.roundRect(-w / 2, -front, w, front, [0, 0, 6, 6]);
    c.fill();
    // top face: a trapezoid with soft corners
    const top = -front - (h - front);
    const inset = w * 0.08;
    c.fillStyle = '#c7ccd6';
    c.beginPath();
    c.moveTo(-w / 2, -front);
    c.lineTo(-w / 2 + inset, top + 6);
    c.quadraticCurveTo(-w / 2 + inset + 2, top, -w / 2 + inset + 10, top);
    c.lineTo(w / 2 - inset - 10, top);
    c.quadraticCurveTo(w / 2 - inset - 2, top, w / 2 - inset, top + 6);
    c.lineTo(w / 2, -front);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(-w / 2 + inset + 8, top + 2, w - inset * 2 - 16, 2);
    if (this.engraved) {
      const eh = (h - front) * 0.5, ew = (eh * this.engraved.width) / this.engraved.height;
      c.globalAlpha = Math.min(1, u * 4) * 0.8;
      c.drawImage(this.engraved, -ew / 2, top + (h - front - eh) / 2, ew, eh);
      c.globalAlpha = Math.min(1, u * 4);
    }
    // hairline cracks and an amber reflector strip
    c.strokeStyle = 'rgba(70,78,92,0.35)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-w * 0.3, -front);
    c.lineTo(-w * 0.26, -front - h * 0.14);
    c.lineTo(-w * 0.21, -front - h * 0.1);
    c.moveTo(w * 0.18, -front);
    c.lineTo(w * 0.22, -front - h * 0.18);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.beginPath();
    c.roundRect(-w * 0.22, -front * 0.68, w * 0.44, front * 0.32, front * 0.16);
    c.fill();
    c.restore();
  }

  private carH(car: Car) {
    const im = this.sprites.cars[car.img];
    const w = this.geo().lw * 0.56;
    return ok(im) ? (w * im!.naturalHeight) / im!.naturalWidth : w * 1.9;
  }

  /** the bottom edge of the barriers (cars park just above it) */
  private barrierY() {
    const g = this.geo();
    return g.groundY - g.lw * 0.5;
  }

  private car(car: Car, x: number, lw: number) {
    const c = this.c;
    const off = car.dark ?? 0;
    const im = this.sprites.cars[car.img];
    const w = lw * 0.56;
    if (ok(im)) {
      const h = (w * im!.naturalHeight) / im!.naturalWidth;
      // headlight wash on the road ahead, kept faint
      c.save();
      const by = car.y + h * 0.95;
      const beam = c.createLinearGradient(0, by, 0, by + lw * 0.8);
      beam.addColorStop(0, `rgba(255,238,200,${0.1 * (1 - off)})`);
      beam.addColorStop(1, 'rgba(255,238,200,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(x - w * 0.38, by);
      c.lineTo(x + w * 0.38, by);
      c.lineTo(x + w * 0.55, by + lw * 0.8);
      c.lineTo(x - w * 0.55, by + lw * 0.8);
      c.closePath();
      c.fill();
      c.shadowColor = 'rgba(0,0,0,0.32)';
      c.shadowBlur = lw * 0.16;
      c.shadowOffsetY = lw * 0.03;
      c.drawImage(im!, x - w / 2, car.y, w, h);
      const dark = this.darkCars[car.img];
      if (off > 0 && dark) {
        c.shadowColor = 'transparent';
        c.globalAlpha = off;
        c.drawImage(dark, x - w / 2, car.y, w, h);
        c.globalAlpha = 1;
      }
      c.restore();
    } else {
      c.fillStyle = ['#e5484d', '#f5c518', '#14b8a6', '#e8e8e8'][car.img % 4]!;
      c.beginPath();
      c.roundRect(x - w / 2, car.y, w, w * 1.9, w * 0.25);
      c.fill();
    }
  }

  private nextBlink = performance.now() + 1800;
  private dust: { x: number; t0: number }[] = [];

  private chicken(x: number, groundY: number, lw: number, now: number) {
    const c = this.c;
    const size = lw * 0.84;
    const feet = groundY + lw * 0.12;
    let img = this.sprites.idle;
    let lift = 0, sx = 1, sy = 1;
    if (this.hop) {
      // crouch 0-18%, flight 18-82% (stretched on the way up), land 82-100% (squash)
      const u = Math.min(1, (now - this.hop.t0) / this.hop.dur);
      if (u < 0.18) {
        const k = Math.sin((u / 0.18) * Math.PI * 0.5);
        sy = 1 - 0.14 * k;
        sx = 1 + 0.1 * k;
      } else if (u < 0.82) {
        const f = (u - 0.18) / 0.64;
        lift = Math.sin(f * Math.PI) * lw * 0.55;
        img = this.sprites.hop ?? img;
        const st = Math.cos(f * Math.PI) * 0.08;
        sy = 1 + st;
        sx = 1 - st * 0.6;
      } else {
        const k = Math.sin(((u - 0.82) / 0.18) * Math.PI);
        sy = 1 - 0.12 * k;
        sx = 1 + 0.08 * k;
        if (!this.dust.length || now - this.dust[this.dust.length - 1]!.t0 > 300) this.dust.push({ x, t0: now });
      }
    } else if (this.state === 'hit') {
      img = this.sprites.ko ?? img;
    } else if (this.state === 'won' || this.state === 'cashed') {
      const t = (now - this.stateAt) / 1000;
      if (t < 1.4) {
        const b = Math.abs(Math.sin(t * 6.5)) * Math.max(0, 1 - t / 1.4);
        lift = b * lw * 0.22;
        if (b > 0.15) img = this.sprites.hop ?? img;
      }
    } else {
      sy = 1 + 0.012 * Math.sin(now / 420);
    }
    // landing dust
    this.dust = this.dust.filter((d) => now - d.t0 < 420);
    for (const d of this.dust) {
      const u = (now - d.t0) / 420;
      c.fillStyle = `rgba(200,210,225,${0.22 * (1 - u)})`;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(d.x + side * lw * (0.18 + u * 0.22), feet - lw * 0.02 - u * lw * 0.05, lw * 0.07 * (1 + u), lw * 0.035 * (1 + u), 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    // shadow shrinks as the chicken rises
    const sh = 1 - lift / (lw * 1.1);
    softShadow(c, x, feet, size * 0.42 * sh, size * 0.11 * sh, 0.3 * sh + 0.06);
    if (!ok(img)) {
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, feet - size * 0.45 - lift, size * 0.3, 0, Math.PI * 2);
      c.fill();
      return;
    }
    const ko = this.state === 'hit' && img === this.sprites.ko;
    const ih = ko ? size * 0.6 : size;
    const iw = (ih * img!.naturalWidth) / img!.naturalHeight;
    c.save();
    c.translate(x, feet - lift);
    c.scale(sx, sy);
    c.drawImage(img!, -iw / 2, -ih, iw, ih);
    // blink: an eyelid sweeps over the eye of the idle pose every few seconds
    if (img === this.sprites.idle) {
      if (now > this.nextBlink + 150) this.nextBlink = now + 2200 + Math.random() * 2600;
      const bt = now - this.nextBlink;
      if (bt >= 0 && bt < 150) {
        const close = Math.sin((bt / 150) * Math.PI);
        const k = ih / 640;
        const ex = -iw / 2 + 337 * k, ey = -ih + 187 * k, rx = 30 * k, ry = 33 * k;
        c.save();
        c.beginPath();
        c.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
        c.clip();
        c.fillStyle = '#f3f0ea';
        c.fillRect(ex - rx, ey - ry, rx * 2, ry * 2 * close);
        c.restore();
        if (close > 0.7) {
          c.strokeStyle = 'rgba(60,40,30,0.85)';
          c.lineWidth = Math.max(1.2, 3 * k);
          c.lineCap = 'round';
          c.beginPath();
          c.arc(ex, ey - ry * 0.35, rx * 0.95, Math.PI * 0.2, Math.PI * 0.8);
          c.stroke();
        }
      }
    }
    c.restore();
  }

  private egg(x: number, y: number, lw: number, now: number) {
    const c = this.c;
    if (x < -lw * 2 || x > this.w + lw * 2) return;
    const won = this.state === 'won';
    const glow = 0.5 + 0.5 * Math.sin(now / 500) + (won ? 1 : 0);
    if (ok(this.sprites.egg)) {
      const im = this.sprites.egg!;
      const h = lw * 0.9, w = (h * im.naturalWidth) / im.naturalHeight;
      c.save();
      c.shadowColor = `rgba(255,200,60,${0.25 + 0.2 * glow})`;
      c.shadowBlur = lw * 0.35;
      c.drawImage(im, x - w / 2, y + lw * 0.3 - h, w, h);
      c.restore();
      return;
    }
    c.save();
    c.translate(x, y - lw * 0.32);
    c.shadowColor = `rgba(255,200,60,${0.4 + 0.3 * glow})`;
    c.shadowBlur = lw * 0.5;
    const gr = c.createRadialGradient(-lw * 0.08, -lw * 0.12, lw * 0.02, 0, 0, lw * 0.34);
    gr.addColorStop(0, '#fff6c4');
    gr.addColorStop(0.5, '#ffcb3d');
    gr.addColorStop(1, '#b47800');
    c.fillStyle = gr;
    c.beginPath();
    c.ellipse(0, 0, lw * 0.22, lw * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}
