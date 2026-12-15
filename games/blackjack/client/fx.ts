/**
 * Light on the felt: two canvases in stage pixels (one under the cards, one over them), additive.
 *  - ambient: slow, faint bokeh motes drifting over the felt so the table never looks dead
 *  - the ember: a flame-like orb that hovers under the hand being played (the Crash flame's cousin)
 *  - trails: soft light motes shed by a card in flight
 *  - kisses: a short glow where a card lands
 *  - bursts: orbs thrown out of a winning hand, falling and fading
 *  - blooms: a wide, slow light (blackjack, big wins)
 */

type Mote = { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; hue: string; front: boolean; g: number; drag: number; tw: number; k?: number };
type Bloom = { x: number; y: number; r: number; life: number; age: number; hue: string; a: number; front: boolean };
type Amb = { x: number; y: number; r: number; a: number; vx: number; vy: number; ph: number };

/** a glow sprite per colour, drawn once (radial gradient on a small canvas) */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(hue: string) {
  let c = sprites.get(hue);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, `rgba(${hue},1)`);
  grd.addColorStop(0.18, `rgba(${hue},.55)`);
  grd.addColorStop(0.45, `rgba(${hue},.14)`);
  grd.addColorStop(1, `rgba(${hue},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  sprites.set(hue, c);
  return c;
}

export const HUE = {
  ember: '255,196,110',
  white: '255,244,226',
  gold: '255,206,92',
  green: '86,236,150',
  blue: '120,170,255',
  red: '255,92,92',
  cyan: '120,230,255',
};

export class Fx {
  private back: CanvasRenderingContext2D;
  private front: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private motes: Mote[] = [];
  private blooms: Bloom[] = [];
  private amb: Amb[] = [];
  private last = performance.now();
  private t = 0;
  calm = false;
  /** the ember: where it is, where it is going, how visible */
  private ember = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0, hue: HUE.ember, w: 60 };

  constructor(private cb: HTMLCanvasElement, private cf: HTMLCanvasElement) {
    this.back = cb.getContext('2d')!;
    this.front = cf.getContext('2d')!;
    requestAnimationFrame(this.frame);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [this.cb, this.cf]) {
      c.width = Math.round(w * this.dpr);
      c.height = Math.round(h * this.dpr);
    }
    const n = Math.round(Math.min(26, (w * h) / 26000));
    this.amb = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 18 + Math.random() * 46, a: 0.02 + Math.random() * 0.035,
      vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 5, ph: Math.random() * 6.28,
    }));
  }

  // ------------------------------------------------------------------ the ember (active hand)
  emberTo(x: number, y: number, width: number, snap = false) {
    const e = this.ember;
    e.tx = x;
    e.ty = y;
    e.w = width;
    e.ta = 1;
    if (snap || e.a < 0.05) {
      e.x = x;
      e.y = y;
    }
  }
  emberOff() {
    this.ember.ta = 0;
  }

  // ------------------------------------------------------------------ one-shots
  /** light shed by a card in flight (call every frame of the flight) */
  trail(x: number, y: number, hue = HUE.white) {
    if (this.calm) return;
    // a soft comet: a wide faint glow on the felt, plus a few fine hot motes that linger and drift
    this.motes.push({ x, y, vx: 0, vy: 0, r: 26, life: 0.28, age: 0, hue, front: false, g: 0, drag: 0, tw: 0, k: 0.22 });
    for (let i = 0; i < 3; i++)
      this.motes.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24 - 8, r: 1.6 + Math.random() * 2.4, life: 0.35 + Math.random() * 0.45, age: 0, hue, front: true, g: -10, drag: 2, tw: Math.random() * 6, k: 0.9 });
  }
  /** a card touching down */
  land(x: number, y: number, hue = HUE.white, size = 1) {
    this.blooms.push({ x, y, r: 110 * size, life: 0.55, age: 0, hue, a: 0.32, front: false });
    if (this.calm) return;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 70;
      this.motes.push({ x: x + Math.cos(a) * 20 * size, y: y + Math.sin(a) * 14 * size, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 10, r: 2.5 + Math.random() * 3.5, life: 0.4 + Math.random() * 0.35, age: 0, hue, front: true, g: 40, drag: 3, tw: 0 });
    }
  }
  /** orbs thrown out of a hand */
  burst(x: number, y: number, hue = HUE.gold, count = 40, power = 1) {
    if (this.calm) count = Math.round(count / 4);
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const v = (160 + Math.random() * 360) * power;
      this.motes.push({
        x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: 3 + Math.random() * 8, life: 0.9 + Math.random() * 0.9, age: 0, hue: Math.random() < 0.25 ? HUE.white : hue, front: true, g: 420, drag: 1.4, tw: Math.random() * 6,
      });
    }
  }
  /** slow rising embers (a hand glowing after a win) */
  rise(x: number, y: number, hue = HUE.gold, count = 14, spread = 80) {
    if (this.calm) return;
    for (let i = 0; i < count; i++)
      this.motes.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 16, vy: -30 - Math.random() * 60, r: 2 + Math.random() * 5, life: 1.2 + Math.random() * 1.2, age: 0, hue, front: true, g: -6, drag: 0.6, tw: Math.random() * 6 });
  }
  bloom(x: number, y: number, r: number, hue = HUE.gold, a = 0.5, life = 1.2, front = false) {
    this.blooms.push({ x, y, r, life, age: 0, hue, a, front });
  }

  // ------------------------------------------------------------------ frame
  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    this.draw(dt);
    requestAnimationFrame(this.frame);
  };

  private draw(dt: number) {
    const { back: b, front: f, dpr } = this;
    for (const g of [b, f]) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, this.w, this.h);
      g.globalCompositeOperation = 'lighter';
    }
    // ambient bokeh
    if (!this.calm)
      for (const m of this.amb) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -60) { m.y = this.h + 60; m.x = Math.random() * this.w; }
        if (m.x < -60) m.x = this.w + 60;
        if (m.x > this.w + 60) m.x = -60;
        const a = m.a * (0.6 + 0.4 * Math.sin(this.t * 0.7 + m.ph));
        b.globalAlpha = a;
        b.drawImage(sprite(HUE.white), m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      }
    // blooms
    this.blooms = this.blooms.filter((o) => (o.age += dt) < o.life);
    for (const o of this.blooms) {
      const u = o.age / o.life;
      const k = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
      const g = o.front ? f : b;
      g.globalAlpha = o.a * k * k;
      const r = o.r * (0.8 + 0.3 * u);
      g.drawImage(sprite(o.hue), o.x - r, o.y - r * 0.7, r * 2, r * 1.4);
    }
    // the ember
    this.drawEmber(dt);
    // motes
    this.motes = this.motes.filter((m) => (m.age += dt) < m.life);
    if (this.motes.length > 900) this.motes.splice(0, this.motes.length - 900);
    for (const m of this.motes) {
      const k = Math.exp(-m.drag * dt);
      m.vx *= k;
      m.vy = m.vy * k + m.g * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const u = m.age / m.life;
      let a = u < 0.1 ? u / 0.1 : 1 - (u - 0.1) / 0.9;
      if (m.tw) a *= 0.7 + 0.3 * Math.sin(this.t * 14 + m.tw);
      if (m.k !== undefined) a *= m.k;
      const g = m.front ? f : b;
      g.globalAlpha = Math.max(0, a);
      const r = m.r * (1 - 0.4 * u) * 2.4;
      g.drawImage(sprite(m.hue), m.x - r, m.y - r, r * 2, r * 2);
      // a hot core on the bigger orbs
      if (m.r > 4 && m.r < 20) {
        g.globalAlpha = Math.max(0, a) * 0.8;
        const c = r * 0.35;
        g.drawImage(sprite(HUE.white), m.x - c, m.y - c, c * 2, c * 2);
      }
    }
    for (const g of [b, f]) {
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }

  private drawEmber(dt: number) {
    const e = this.ember;
    const k = 1 - Math.exp(-dt * 7);
    e.x += (e.tx - e.x) * k;
    e.y += (e.ty - e.y) * k;
    e.a += (e.ta - e.a) * (1 - Math.exp(-dt * 5));
    if (e.a < 0.01) return;
    const { back: b, front: f, t } = this;
    // a wide pool of warm light on the felt under the hand
    b.globalAlpha = 0.22 * e.a;
    const pw = e.w * 1.5;
    b.drawImage(sprite(e.hue), e.x - pw, e.y - pw * 0.28, pw * 2, pw * 0.56);
    // the flame: a flickering core with a soft halo, gently bobbing
    const fl = this.calm ? 1 : 0.82 + 0.1 * Math.sin(t * 11) + 0.08 * Math.sin(t * 17.3 + 1.3);
    const bob = this.calm ? 0 : Math.sin(t * 2.2) * 2.5;
    const x = e.x, y = e.y + bob;
    f.globalAlpha = 0.5 * e.a * fl;
    f.drawImage(sprite(e.hue), x - 46, y - 40, 92, 80);
    f.globalAlpha = 0.95 * e.a * fl;
    f.drawImage(sprite(HUE.white), x - 13, y - 13, 26, 26);
    // a lick of flame above the core
    if (!this.calm) {
      f.globalAlpha = 0.45 * e.a;
      f.drawImage(sprite(e.hue), x - 9 + Math.sin(t * 9) * 2, y - 24 - fl * 4, 18, 30);
    }
    // motes circling it
    for (let i = 0; i < 5; i++) {
      const a = t * (1.1 + i * 0.13) + (i * Math.PI * 2) / 5;
      const rx = 26 + (i % 2) * 8;
      const mx = x + Math.cos(a) * rx;
      const my = y + Math.sin(a) * rx * 0.32 - 2;
      const front = Math.sin(a) > 0;
      const g = front ? f : b;
      g.globalAlpha = (front ? 0.85 : 0.4) * e.a;
      g.drawImage(sprite(e.hue), mx - 5, my - 5, 10, 10);
    }
    // embers rising off it now and then
    if (!this.calm && Math.random() < dt * 6 * e.a)
      this.motes.push({ x: x + (Math.random() - 0.5) * 10, y: y - 6, vx: (Math.random() - 0.5) * 14, vy: -26 - Math.random() * 26, r: 1.6 + Math.random() * 2, life: 0.8 + Math.random() * 0.6, age: 0, hue: e.hue, front: true, g: -4, drag: 0.8, tw: Math.random() * 6 });
  }
}
