import { gsap } from 'gsap';
import { Container, Graphics } from 'pixi.js';

export type P = { x: number; y: number };
type PointSrc = P | (() => P);
const get = (p: PointSrc) => (typeof p === 'function' ? p() : p);

interface Item {
  g: Graphics;
  pts: () => P[];
  age: number;
  life: number;
  color: number;
  width: number;
  jag: number;
  flicker: number;
  next: number;
  branches: number;
  straight: boolean;
  grow: number;
}

/**
 * Electric arcs and energy beams drawn in code. Arcs re-randomise their
 * zig-zag a dozen times a second so they crackle; beams are straight glowing
 * bars that flare and fade. Lives in world space, above the reels.
 */
export class Arcs extends Container {
  private items: Item[] = [];

  constructor() {
    super();
    this.blendMode = 'add';
    gsap.ticker.add(this.tick);
  }

  /** a crackling arc between two points (either may move) */
  zap(from: PointSrc, to: PointSrc, o: { color?: number; life?: number; width?: number; jag?: number; branches?: number; grow?: number } = {}) {
    this.add(() => [get(from), get(to)], { ...o, straight: false });
  }

  /** a crackling arc running along a polyline (frame edges) */
  crawl(path: P[], o: { color?: number; life?: number; width?: number; jag?: number } = {}) {
    this.add(() => path, { jag: 0.05, ...o, straight: false, branches: 0 });
  }

  /** a straight energy bar (bolts linking along grid lines) */
  beam(from: P, to: P, o: { color?: number; life?: number; width?: number; grow?: number } = {}) {
    this.add(() => [from, to], { ...o, straight: true, branches: 0 });
  }

  private add(pts: () => P[], o: { color?: number; life?: number; width?: number; jag?: number; branches?: number; straight: boolean; grow?: number }) {
    const g = new Graphics();
    this.addChild(g);
    this.items.push({
      g,
      pts,
      age: 0,
      life: o.life ?? 0.5,
      color: o.color ?? 0x9fe3ff,
      width: o.width ?? 6,
      jag: o.jag ?? 0.14,
      flicker: 0.07,
      next: 0,
      branches: o.branches ?? 1,
      straight: o.straight,
      grow: o.grow ?? 0.12,
    });
  }

  private tick = (_t: number, dtMs: number) => {
    const dt = Math.min(0.05, dtMs / 1000);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      it.age += dt;
      if (it.age >= it.life) {
        it.g.destroy();
        this.items.splice(i, 1);
        continue;
      }
      // grow in fast, hold, fade out over the last 40%
      const k = it.age / it.life;
      const reach = Math.min(1, it.age / Math.max(0.01, it.grow));
      const alpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      it.g.alpha = alpha;
      if (it.straight) {
        this.drawBeam(it, reach);
        continue;
      }
      it.next -= dt;
      if (it.next > 0 && reach >= 1) continue;
      it.next = it.flicker;
      this.drawArc(it, reach);
    }
  };

  private drawBeam(it: Item, reach: number) {
    const [a, b] = it.pts() as [P, P];
    const x = a.x + (b.x - a.x) * reach;
    const y = a.y + (b.y - a.y) * reach;
    const pulse = 1 + Math.sin(it.age * 40) * 0.15;
    const w = it.width * pulse;
    it.g.clear()
      .moveTo(a.x, a.y).lineTo(x, y).stroke({ color: it.color, width: w * 5, alpha: 0.18, cap: 'round' })
      .moveTo(a.x, a.y).lineTo(x, y).stroke({ color: it.color, width: w * 2, alpha: 0.6, cap: 'round' })
      .moveTo(a.x, a.y).lineTo(x, y).stroke({ color: 0xffffff, width: w * 0.7, alpha: 1, cap: 'round' });
  }

  private drawArc(it: Item, reach: number) {
    const src = it.pts();
    // build the full route, then cut it at `reach`
    const route: P[] = [];
    for (let s = 0; s < src.length - 1; s++) {
      const seg = jagged(src[s]!, src[s + 1]!, it.jag, 6);
      route.push(...(s ? seg.slice(1) : seg));
    }
    const n = Math.max(2, Math.ceil(route.length * reach));
    const pts = route.slice(0, n);
    const g = it.g.clear();
    const stroke = (w: number, color: number, alpha: number) => {
      g.moveTo(pts[0]!.x, pts[0]!.y);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
      g.stroke({ color, width: w, alpha, join: 'round', cap: 'round' });
    };
    stroke(it.width * 4.5, it.color, 0.16);
    stroke(it.width * 1.8, it.color, 0.75);
    stroke(it.width * 0.6, 0xffffff, 1);
    // forks
    for (let b = 0; b < it.branches; b++) {
      if (Math.random() < 0.4 || pts.length < 6) continue;
      const i0 = 2 + Math.floor(Math.random() * (pts.length - 4));
      const p0 = pts[i0]!;
      const dir = Math.atan2(pts[i0 + 1]!.y - p0.y, pts[i0 + 1]!.x - p0.x) + (Math.random() - 0.5) * 1.6;
      const len = dist(src[0]!, src[src.length - 1]!) * (0.12 + Math.random() * 0.18);
      const fork = jagged(p0, { x: p0.x + Math.cos(dir) * len, y: p0.y + Math.sin(dir) * len }, 0.2, 5);
      g.moveTo(fork[0]!.x, fork[0]!.y);
      for (let i = 1; i < fork.length; i++) g.lineTo(fork[i]!.x, fork[i]!.y);
      g.stroke({ color: it.color, width: it.width * 0.9, alpha: 0.7, cap: 'round' });
    }
  }

  clear() {
    for (const it of this.items) it.g.destroy();
    this.items.length = 0;
  }

  override destroy(o?: Parameters<Container['destroy']>[0]) {
    gsap.ticker.remove(this.tick);
    super.destroy(o);
  }
}

function dist(a: P, b: P) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** midpoint displacement: a lightning-like zig-zag from a to b */
export function jagged(a: P, b: P, jag: number, depth: number): P[] {
  let pts = [a, b];
  let amp = dist(a, b) * jag;
  for (let d = 0; d < depth; d++) {
    const next: P[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i]!;
      const q = pts[i + 1]!;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const l = Math.hypot(dx, dy) || 1;
      const off = (Math.random() - 0.5) * 2 * amp;
      next.push({ x: (p.x + q.x) / 2 + (-dy / l) * off, y: (p.y + q.y) / 2 + (dx / l) * off }, q);
    }
    pts = next;
    amp *= 0.55;
  }
  return pts;
}
