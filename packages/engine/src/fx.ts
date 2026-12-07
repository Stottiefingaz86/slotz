import { Container, Graphics, Sprite, Texture, Ticker, type Renderer } from 'pixi.js';

/**
 * Light-based effects, one ticker, fully pooled. No debris: everything is
 * soft light, so wins read as clean energy instead of explosions.
 *  - bloom:   soft additive glow that swells and fades
 *  - twinkle: 4-point star glints that sparkle in place
 *  - mote:    small glowing dots that drift with drag
 *  - energy:  glowing orbs that curve into a target (the win plate)
 *  - coin:    physics coins for big-win celebrations
 */

type Kind = 'bloom' | 'twinkle' | 'mote' | 'energy' | 'coin' | 'streak' | 'coinFly';

interface Item {
  s: Sprite;
  kind: Kind;
  t: number;
  life: number;
  vx: number;
  vy: number;
  vr: number;
  g: number;
  drag: number;
  s0: number;
  s1: number;
  a0: number;
  floor?: number;
  // energy path
  p0?: { x: number; y: number };
  p1?: { x: number; y: number };
  to?: () => { x: number; y: number };
  done?: () => void;
  px?: number;
  py?: number;
}

const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return Texture.from(c);
};

const radial = (size: number, stops: [number, number][]) =>
  canvasTex(size, size, (c) => {
    const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  });

export class FxTextures {
  /** wide soft glow (also used by ambient particles) */
  glow: Texture;
  /** tight bright dot with halo */
  core: Texture;
  /** 4-point glint */
  star: Texture;
  /** diagonal light band for shine sweeps */
  band: Texture;
  coin: Texture;
  /** ring of flame tongues licking outward (fire orb corona) */
  flameRing: Texture;

  constructor(r: Renderer) {
    this.glow = radial(128, [[0, 1], [0.18, 0.75], [0.45, 0.22], [0.75, 0.05], [1, 0]]);
    this.core = radial(64, [[0, 1], [0.16, 1], [0.32, 0.45], [0.6, 0.1], [1, 0]]);
    this.star = canvasTex(128, 128, (c) => {
      const ray = (horiz: boolean) => {
        const g = horiz ? c.createLinearGradient(0, 64, 128, 64) : c.createLinearGradient(64, 0, 64, 128);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,1)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.beginPath();
        if (horiz) c.ellipse(64, 64, 64, 4, 0, 0, Math.PI * 2);
        else c.ellipse(64, 64, 4, 64, 0, 0, Math.PI * 2);
        c.fill();
      };
      ray(true);
      ray(false);
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 22);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    this.band = canvasTex(96, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 96, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.58, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 96, 256);
    });
    const coin = new Graphics();
    coin.circle(28, 28, 26).fill(0xd99a00).circle(28, 26, 24).fill(0xffd54f).circle(28, 26, 15).stroke({ color: 0xfff6c2, width: 4 }).ellipse(20, 16, 8, 4).fill({ color: 0xffffff, alpha: 0.7 });
    this.coin = r.generateTexture({ target: coin, resolution: 1, antialias: true });
    // a corona of flame tongues: teardrops licking outward from a ring, hot inside, fading out
    this.flameRing = canvasTex(512, 512, (c) => {
      const C = 256;
      c.globalCompositeOperation = 'lighter';
      const tongues = 26;
      for (let i = 0; i < tongues; i++) {
        const a = (i / tongues) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
        const r0 = 150;
        const len = 55 + Math.random() * 60;
        const wd = 20 + Math.random() * 16;
        c.save();
        c.translate(C, C);
        c.rotate(a);
        const g = c.createLinearGradient(r0 - 20, 0, r0 + len, 0);
        g.addColorStop(0, 'rgba(255,220,140,0.0)');
        g.addColorStop(0.15, 'rgba(255,200,90,0.55)');
        g.addColorStop(0.5, 'rgba(255,120,30,0.45)');
        g.addColorStop(1, 'rgba(200,40,0,0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(r0 - 20, -wd);
        c.quadraticCurveTo(r0 + len * 0.55, -wd * 0.9, r0 + len, (Math.random() - 0.5) * 8);
        c.quadraticCurveTo(r0 + len * 0.55, wd * 0.9, r0 - 20, wd);
        c.closePath();
        c.fill();
        c.restore();
      }
      // hot inner band the tongues grow from
      const rg = c.createRadialGradient(C, C, 120, C, C, 190);
      rg.addColorStop(0, 'rgba(255,170,60,0)');
      rg.addColorStop(0.45, 'rgba(255,190,80,0.35)');
      rg.addColorStop(1, 'rgba(255,90,10,0)');
      c.fillStyle = rg;
      c.fillRect(0, 0, 512, 512);
    });
    coin.destroy();
  }
}

/** Blend a colour toward white (0 = colour, 1 = white). */
export const lighten = (c: number, k: number) => {
  const ch = (s: number) => {
    const v = (c >> s) & 0xff;
    return Math.round(v + (255 - v) * k) << s;
  };
  return ch(16) | ch(8) | ch(0);
};

export class Fx extends Container {
  private items: Item[] = [];
  private pool: Sprite[] = [];
  timeScale = 1;

  constructor(ticker: Ticker, readonly tex: FxTextures) {
    super();
    ticker.add((t) => this.update(Math.min(0.05, t.deltaMS / 1000) * this.timeScale));
  }

  private take(tex: Texture, add = true, tint = 0xffffff): Sprite {
    const s = this.pool.pop() ?? new Sprite();
    s.texture = tex;
    s.anchor.set(0.5);
    s.tint = tint;
    s.alpha = 0;
    s.rotation = 0;
    s.scale.set(0);
    s.visible = true;
    s.blendMode = add ? 'add' : 'normal';
    this.addChild(s);
    return s;
  }

  private push(i: Partial<Item> & Pick<Item, 's' | 'kind' | 'life'>) {
    this.items.push({ t: 0, vx: 0, vy: 0, vr: 0, g: 0, drag: 0, s0: 1, s1: 1, a0: 1, ...i });
  }

  /** Soft swelling glow with a bright white core. */
  bloom(x: number, y: number, color: number, size = 1, alpha = 1) {
    const a = this.take(this.tex.glow, true, color);
    a.position.set(x, y);
    this.push({ s: a, kind: 'bloom', life: 0.45, s0: 0.8 * size, s1: 3.2 * size, a0: 0.6 * alpha });
    // a warm core in the hit's own colour (no white flash)
    const b = this.take(this.tex.glow, true, lighten(color, 0.35));
    b.position.set(x, y);
    this.push({ s: b, kind: 'bloom', life: 0.22, s0: 0.5 * size, s1: 1.4 * size, a0: 0.35 * alpha });
  }

  /** Star glints that sparkle within `radius` of a point. */
  sparkle(x: number, y: number, color: number, count: number, radius: number, size = 1) {
    for (let i = 0; i < count; i++) {
      const s = this.take(this.tex.star, true, i % 3 === 0 ? color : lighten(color, 0.7));
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      s.position.set(x + Math.cos(a) * d, y + Math.sin(a) * d);
      const sc = (0.35 + Math.random() * 0.45) * size;
      this.push({ s, kind: 'twinkle', life: 0.5 + Math.random() * 0.4, t: -Math.random() * 0.25, vy: -30 - Math.random() * 40, vr: (Math.random() - 0.5) * 2, s0: sc, s1: sc });
    }
  }

  /** A rising ember: drifts up, wavers, fades. */
  ember(x: number, y: number, color: number, size = 1) {
    const s = this.take(this.tex.core, true, color);
    s.position.set(x, y);
    const sc = (0.12 + Math.random() * 0.16) * size;
    this.push({ s, kind: 'mote', life: 0.6 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 40 * size, vy: -(40 + Math.random() * 60) * size, drag: 0.6, g: -90 * size, vr: 0, s0: sc, s1: sc * 0.2 });
  }

  /** Glowing dots thrown outward that slow down and fade. */
  motes(x: number, y: number, color: number, count: number, speed = 520, size = 1) {
    for (let i = 0; i < count; i++) {
      const s = this.take(this.tex.core, true, i % 2 ? color : lighten(color, 0.6));
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.75);
      s.position.set(x, y);
      const sc = (0.25 + Math.random() * 0.35) * size;
      this.push({ s, kind: 'mote', life: 0.45 + Math.random() * 0.35, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 5, g: -40, s0: sc, s1: sc * 0.3 });
    }
  }

  /**
   * Energy orbs that leave a point, arc outward and curve into `to()` (read
   * every frame, so the target can move). `onArrive` fires once, on the first.
   */
  energy(x: number, y: number, color: number, count: number, to: () => { x: number; y: number }, onArrive?: () => void, dur = 0.6) {
    let fired = false;
    const once = () => {
      if (fired) return;
      fired = true;
      onArrive?.();
    };
    for (let i = 0; i < count; i++) {
      const s = this.take(this.tex.core, true, i % 3 === 0 ? 0xffffff : lighten(color, 0.35));
      const a = Math.random() * Math.PI * 2;
      const r = 90 + Math.random() * 150;
      s.position.set(x, y);
      const sc = 0.5 + Math.random() * 0.35;
      this.push({
        s,
        kind: 'energy',
        life: dur * (0.85 + Math.random() * 0.35),
        t: -i * 0.018,
        p0: { x, y },
        p1: { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r - 80 },
        to,
        done: once,
        px: x,
        py: y,
        s0: sc,
        s1: sc * 0.6,
      });
    }
  }

  /** Gold coins pop up off a symbol, flip, and drop into a target (the win plate). */
  coinFly(x: number, y: number, count: number, to: () => { x: number; y: number }, onArrive?: () => void, onEach?: () => void, dur = 0.85, size = 1) {
    let fired = false;
    for (let i = 0; i < count; i++) {
      const s = this.take(this.tex.coin, false);
      const sc = (0.75 + Math.random() * 0.4) * size;
      const sx = x + (Math.random() - 0.5) * 70 * size;
      const sy = y + (Math.random() - 0.5) * 40 * size;
      s.position.set(sx, sy);
      this.push({
        s,
        kind: 'coinFly',
        life: dur * (0.9 + Math.random() * 0.25),
        t: -i * 0.07 - Math.random() * 0.04,
        p0: { x: sx, y: sy },
        // pops up and a little outward before falling in
        p1: { x: sx + (Math.random() - 0.5) * 260 * size, y: sy - (220 + Math.random() * 160) * size },
        to,
        done: () => {
          const p = to();
          this.bloom(p.x, p.y, 0xffd23f, 0.35 * size, 0.6);
          onEach?.();
          if (!fired) {
            fired = true;
            onArrive?.();
          }
        },
        s0: sc,
        s1: sc * 0.7,
        vr: 9 + Math.random() * 6,
      });
    }
  }

  /** General purpose soft burst: bloom + glints + motes. Intensity 0–2. */
  burst(x: number, y: number, color: number, intensity = 0.5) {
    const k = Math.max(0.15, intensity);
    this.bloom(x, y, color, 0.55 + k * 0.45, Math.min(1, 0.5 + k * 0.5));
    this.sparkle(x, y, color, Math.round(3 + k * 6), 60 + k * 70, 0.8 + k * 0.4);
    this.motes(x, y, color, Math.round(4 + k * 10), 380 + k * 420, 0.8 + k * 0.3);
  }

  /** Small dust puff on hard landings. */
  dust(x: number, y: number, power: number) {
    const n = Math.round(2 + power * 3);
    for (let i = 0; i < n; i++) {
      const s = this.take(this.tex.glow, true, 0xc9b8ff);
      s.position.set(x + (Math.random() - 0.5) * 90, y);
      this.push({ s, kind: 'mote', life: 0.35, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 120, drag: 3, s0: 0.3 * (0.6 + power), s1: 0.7 * (0.6 + power), a0: 0.35 });
    }
  }

  /** Physics coin shower that bounces on `floor`. */
  coins(x: number, y: number, count: number, floor: number, spread = 1100, opts: { bias?: number; lift?: number } = {}) {
    const bias = opts.bias ?? 0;
    const lift = opts.lift ?? 1;
    for (let i = 0; i < count; i++) {
      const s = this.take(this.tex.coin, false);
      s.position.set(x + (Math.random() - 0.5) * 120, y);
      const sc = 0.9 + Math.random() * 0.9;
      this.push({ s, kind: 'coin', life: 2.6 + Math.random(), t: -Math.random() * 0.9, vx: bias + (Math.random() - 0.5) * spread, vy: -(1500 + Math.random() * 1100) * lift, vr: (Math.random() - 0.5) * 8, g: 3200, drag: 0.15, s0: sc, s1: sc, floor });
    }
  }

  /** Vertical motion-blur streak (anticipation streams). */
  streak(x: number, y: number, tex: Texture, vy: number, height: number, alpha = 0.55) {
    const s = this.take(tex, true);
    s.position.set(x, y);
    this.push({ s, kind: 'streak', life: height / vy, vy, s0: 0.8, s1: 0.8, a0: alpha });
  }

  clear() {
    for (const it of this.items) {
      this.removeChild(it.s);
      this.pool.push(it.s);
    }
    this.items.length = 0;
  }

  private update(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      it.t += dt;
      if (it.t < 0) {
        it.s.visible = false;
        continue;
      }
      it.s.visible = true;
      const k = it.t / it.life;
      if (k >= 1) {
        it.done?.();
        this.removeChild(it.s);
        this.pool.push(it.s);
        this.items.splice(i, 1);
        continue;
      }
      if (it.kind === 'energy') {
        const e = k * k * (3 - 2 * k) * 0.35 + k * k * 0.65; // slow out, fast in
        const p2 = it.to!();
        const u = 1 - e;
        const x = u * u * it.p0!.x + 2 * u * e * it.p1!.x + e * e * p2.x;
        const y = u * u * it.p0!.y + 2 * u * e * it.p1!.y + e * e * p2.y;
        const dx = x - it.px!;
        const dy = y - it.py!;
        const v = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
        it.s.position.set(x, y);
        it.s.rotation = Math.atan2(dy, dx);
        const sc = it.s0 + (it.s1 - it.s0) * k;
        it.s.scale.set(sc * (1 + Math.min(3.5, v / 900)), sc);
        it.s.alpha = Math.min(1, it.t * 12);
        it.px = x;
        it.py = y;
        continue;
      }
      if (it.kind === 'coinFly') {
        // up and over, accelerating down into the plate (gravity-like ease in)
        const e = k * k;
        const p2 = it.to!();
        const u = 1 - e;
        const x = u * u * it.p0!.x + 2 * u * e * it.p1!.x + e * e * p2.x;
        const y = u * u * it.p0!.y + 2 * u * e * it.p1!.y + e * e * p2.y;
        it.s.position.set(x, y);
        const sc = it.s0 + (it.s1 - it.s0) * k;
        it.s.scale.set(sc * Math.abs(Math.cos(it.t * it.vr)), sc);
        it.s.rotation = Math.sin(it.t * 3) * 0.2;
        it.s.alpha = Math.min(1, it.t * 14) * (k > 0.92 ? (1 - k) / 0.08 : 1);
        continue;
      }
      it.vy += it.g * dt;
      it.vx *= Math.max(0, 1 - it.drag * dt);
      it.vy *= Math.max(0, 1 - it.drag * dt * 0.8);
      it.s.x += it.vx * dt;
      it.s.y += it.vy * dt;
      it.s.rotation += it.vr * dt;
      switch (it.kind) {
        case 'bloom':
          it.s.scale.set(it.s0 + (it.s1 - it.s0) * easeOut(k));
          it.s.alpha = it.a0 * (1 - k) * (1 - k);
          break;
        case 'twinkle': {
          const tw = Math.sin(Math.PI * k);
          it.s.scale.set(it.s0 * (0.2 + tw));
          it.s.alpha = tw;
          break;
        }
        case 'mote':
          it.s.scale.set(it.s0 + (it.s1 - it.s0) * k);
          it.s.alpha = it.a0 * (1 - k);
          break;
        case 'streak':
          it.s.scale.set(0.8, 2.2);
          it.s.alpha = it.a0;
          break;
        case 'coin':
          if (it.floor !== undefined && it.s.y > it.floor && it.vy > 0) {
            it.s.y = it.floor;
            it.vy *= -0.42;
            it.vx *= 0.7;
          }
          it.s.scale.set(it.s0 * Math.abs(Math.cos(it.t * 10 + it.s0 * 7)), it.s0);
          it.s.alpha = k > 0.8 ? (1 - k) / 0.2 : 1;
          break;
      }
    }
  }
}

const easeOut = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k);
