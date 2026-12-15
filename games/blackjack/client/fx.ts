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
  ember: '236,240,250',
  white: '246,248,252',
  gold: '214,255,230',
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
  /** light behind a card in flight: a smooth tapered streak (one per card), with the odd fine spark */
  trail(x: number, y: number, hue = HUE.white, key: object = this) {
    let st = this.streaks.get(key);
    if (!st) this.streaks.set(key, (st = { hue, pts: [] }));
    st.pts.push({ x, y, t: this.t });
    if (!this.calm && Math.random() < 0.18)
      this.motes.push({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 1.4 + Math.random() * 1.6, life: 0.35 + Math.random() * 0.3, age: 0, hue, front: true, g: 0, drag: 3, tw: 0, k: 0.8 });
  }
  private streaks = new Map<object, { hue: string; pts: { x: number; y: number; t: number }[] }>();
  private drawStreaks() {
    const LIFE = 0.3;
    const g = this.back;
    for (const [key, st] of this.streaks) {
      st.pts = st.pts.filter((p) => this.t - p.t < LIFE);
      if (st.pts.length < 2) {
        if (!st.pts.length) this.streaks.delete(key);
        continue;
      }
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // a soft wide glow, then a thin bright core, both tapering to nothing at the tail
      for (const [w, a] of [[46, 0.13], [22, 0.26], [7, 0.75]] as const) {
        for (let i = 1; i < st.pts.length; i++) {
          const p0 = st.pts[i - 1]!, p1 = st.pts[i]!;
          const u = 1 - (this.t - p1.t) / LIFE;
          g.globalAlpha = a * u * u;
          g.strokeStyle = `rgb(${st.hue})`;
          g.lineWidth = w * (0.25 + 0.75 * u);
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.stroke();
        }
      }
    }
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
    // ambient bokeh: switched off (the felt stays still; light only comes with the play)
    if (false as boolean)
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
    // card streaks and the active-hand light
    if (!this.calm) this.drawStreaks();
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
    // a soft pool of warm light on the felt under the hand being played (split hands only)
    const b = this.back;
    const pw = e.w * 1.25;
    b.globalAlpha = 0.2 * e.a;
    b.drawImage(sprite(e.hue), e.x - pw, e.y - pw * 0.5, pw * 2, pw);
  }
}
