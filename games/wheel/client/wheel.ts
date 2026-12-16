/**
 * Wheel renderer (canvas 2D).
 *
 * A dark glass hub inside a coloured ring of segments, a metal rim with studs on every segment
 * border and a ring of chase lights, and a pointer at the top that flicks as each stud passes it.
 * A spin eases out over a few turns and settles on the settled segment (anywhere inside it, so
 * stops don't look staged), with a tiny overshoot and roll-back like a real heavy wheel.
 */

export const segColor = (x: number): [number, number, number] =>
  x <= 0 ? [36, 50, 70]
  : x < 1.25 ? [91, 140, 255]
  : x < 1.4 ? [34, 211, 238]
  : x < 1.6 ? [52, 211, 153]
  : x < 1.8 ? [163, 230, 53]
  : x < 2.5 ? [250, 204, 21]
  : x < 9 ? [251, 146, 60]
  : [244, 63, 94];
export const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a: number[], b: number[], u: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * u));
export const fmtX = (x: number) => (x >= 10 ? x.toFixed(1) : x.toFixed(2)).replace(/\.?0+$/, '') + '×';

type Spin = { from: number; to: number; t0: number; dur: number; seg: number; x: number; label: string; done: (seg: number) => void; p: number };
type Coin = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; spin: number; glow: boolean };

const TAU = Math.PI * 2;

/** scan from the centre of a cut-out ring image to its first solid pixel: inner radius / half-width */
function ringInner(img: HTMLImageElement) {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, size, size);
  const rows = [size / 2, size / 2 - 40, size / 2 + 40];
  let best = 0.86;
  for (const y of rows) {
    const d = c.getImageData(size / 2, y, size / 2, 1).data;
    for (let x = 0; x < size / 2; x++) if (d[x * 4 + 3]! > 160) { best = Math.min(best, Math.max(0.5, x / (size / 2))); break; }
  }
  return best;
}

function sprite(size: number, draw: (c: CanvasRenderingContext2D, r: number) => void) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size / 2);
  return cv;
}

export class WheelView {
  private c: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private insetTop = 0;
  private insetBottom = 0;
  private table: number[] = [];
  /** wheel angle (radians); segment 0 starts at the top and runs clockwise */
  private angle = 0;
  private spin: Spin | null = null;
  private result: { seg: number; x: number; at: number; label: string } | null = null;
  private flap = 0;
  /** where the segments end (px), so the pointer can reach into them */
  private bandOut = 0;
  private flapV = 0;
  private lastBorder = 0;
  private coins: Coin[] = [];
  private layoutAt = -1e9;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** onTick fires on every stud that passes the pointer, with how far through the spin it is (0 → 1) */
  onTick: ((progress: number) => void) | null = null;
  /** painted pieces (optional): each falls back to code when missing */
  private art: { rim?: HTMLImageElement; rimIn?: number; hub?: HTMLImageElement; pointer?: HTMLImageElement; backdrop?: HTMLImageElement } = {};

  /** the studio logo shown in the hub while the wheel turns */
  private logo?: HTMLImageElement;
  private logoA = 0;
  private logoT = 0;
  setLogo(im: HTMLImageElement) {
    if (im.naturalWidth > 0) this.logo = im;
  }

  setArt(a: { rim?: HTMLImageElement; hub?: HTMLImageElement; pointer?: HTMLImageElement; backdrop?: HTMLImageElement }) {
    const ok = (im?: HTMLImageElement) => (im && im.naturalWidth ? im : undefined);
    this.art = { rim: ok(a.rim), hub: ok(a.hub), pointer: ok(a.pointer), backdrop: ok(a.backdrop) };
    // where the painted rim's opening starts, as a share of the image's half-width
    if (this.art.rim) this.art.rimIn = ringInner(this.art.rim);
  }

  private glowSpr = sprite(128, (c, r) => {
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,244,214,0.85)');
    g.addColorStop(0.55, 'rgba(255,210,120,0.22)');
    g.addColorStop(1, 'rgba(255,190,80,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, r * 2, r * 2);
  });
  private coinSpr = sprite(64, (c, r) => {
    const g = c.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r);
    g.addColorStop(0, '#fff6c4');
    g.addColorStop(0.5, '#ffd23a');
    g.addColorStop(0.9, '#c97a00');
    g.addColorStop(1, 'rgba(160,90,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(r, r, r * 0.95, 0, TAU);
    c.fill();
  });

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    const loop = () => {
      this.draw(performance.now());
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setInsets(top: number, bottom: number) {
    this.insetTop = top;
    this.insetBottom = bottom;
  }
  setTable(t: number[]) {
    const changed = t.length !== this.table.length || t.some((v, i) => v !== this.table[i]);
    this.table = t;
    if (changed) {
      this.layoutAt = performance.now();
      this.result = null;
    }
  }
  get spinning() {
    return !!this.spin;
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
    const top = this.insetTop + 8, bottom = this.insetBottom + 8;
    const avail = Math.min(this.w * 0.94, this.h - top - bottom);
    const R = Math.max(40, avail / 2 - 4);
    return { cx: this.w / 2, cy: top + (this.h - top - bottom) / 2 + R * 0.03, R };
  }

  /** spin to segment `seg` (already settled); `fast` for autobet */
  spinTo(seg: number, x: number, fast: boolean, done: (seg: number) => void, label = '') {
    const n = this.table.length;
    const segA = TAU / n;
    // where inside the segment to stop: anywhere but the outer 12% on each side
    const inside = (0.12 + Math.random() * 0.76) * segA;
    // the pointer is at the top (angle 0 in wheel terms); segment k spans [k·a, (k+1)·a) clockwise,
    // so the wheel must end turned back by k·a + inside
    const base = -(seg * segA + inside);
    const turns = fast ? 3 : 4 + Math.floor(Math.random() * 2);
    let to = base - turns * TAU;
    while (to > this.angle - turns * TAU) to -= TAU;
    while (to < this.angle - (turns + 1) * TAU) to += TAU;
    this.result = null;
    this.spin = { from: this.angle, to, t0: performance.now(), dur: fast ? 1900 : 5200, seg, x, label, done, p: fast ? 2.4 : 2.8 };
  }

  /**
   * ease-out with a long crawl and no overshoot: 1 − (1 − u)^p. With p ≈ 2.8 over ~5 s the wheel
   * covers its last two segments or so in the final second, ticking ever slower, then stops dead.
   */
  private ease(u: number, p: number) {
    return u >= 1 ? 1 : 1 - Math.pow(1 - u, p);
  }

  private burst(cx: number, cy: number, R: number, big: boolean) {
    if (this.reduced) return;
    const n = big ? 60 : 26;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const v = R * (big ? 3.6 : 2.6) * (0.5 + Math.random());
      this.coins.push({ x: cx, y: cy - R * 0.05, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.1 + Math.random() * 0.8, size: R * (0.035 + Math.random() * 0.035), spin: Math.random() * 6, glow: Math.random() < 0.3 });
    }
  }

  // ------------------------------------------------------------------ drawing
  private draw(now: number) {
    const c = this.c;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    const g = this.geo();
    const n = this.table.length || 10;
    const segA = TAU / n;

    // advance the spin
    if (this.spin) {
      const s = this.spin;
      const u = Math.min(1, (now - s.t0) / s.dur);
      this.angle = s.from + (s.to - s.from) * this.ease(u, s.p);
      if (u >= 1) {
        this.angle = s.to;
        this.spin = null;
        this.result = { seg: s.seg, x: s.x, at: now, label: s.label };
        if (s.x >= 2) this.burst(g.cx, g.cy, g.R, s.x >= 5);
        s.done(s.seg);
      }
    }
    // pointer flicks on each stud passing under it
    const border = Math.floor(-this.angle / segA);
    if (border !== this.lastBorder) {
      const dir = border > this.lastBorder ? 1 : -1;
      this.lastBorder = border;
      this.flapV += dir * 7;
      this.onTick?.(this.spin ? Math.min(1, (performance.now() - this.spin.t0) / this.spin.dur) : 1);
    }
    this.flapV += (-this.flap * 260 - this.flapV * 16) / 60;
    this.flap = Math.max(-0.5, Math.min(0.5, this.flap + this.flapV / 60));

    this.backdrop(g, now);
    this.modernWheel(g, n, segA, now);
    this.modernPointer(g);
    this.coinsDraw();
  }

  private backdrop(g: ReturnType<WheelView['geo']>, now: number) {
    const c = this.c, w = this.w, h = this.h, m = Math.max(w, h);
    if (this.art.backdrop) {
      const im = this.art.backdrop;
      const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      c.drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
      const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, m * 0.75);
      v.addColorStop(0, 'rgba(8,4,20,0.15)');
      v.addColorStop(1, 'rgba(6,3,16,0.6)');
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
      return;
    }
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d1726');
    bg.addColorStop(0.55, '#0a121e');
    bg.addColorStop(1, '#070c15');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    const t = now / 1000;
    const field = (x: number, y: number, rx: number, ry: number, col: string) => {
      c.save();
      c.translate(x, y);
      c.scale(1, ry / rx);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    };
    c.globalCompositeOperation = 'lighter';
    // soft colour washes drifting slowly behind the wheel
    field(w * (0.2 + 0.04 * Math.sin(t * 0.12)), h * (0.18 + 0.03 * Math.cos(t * 0.1)), m * 0.5, m * 0.36, 'rgba(32,212,138,0.10)');
    field(w * (0.84 + 0.03 * Math.cos(t * 0.09)), h * (0.3 + 0.04 * Math.sin(t * 0.13)), m * 0.46, m * 0.4, 'rgba(56,140,255,0.11)');
    field(w * (0.6 + 0.05 * Math.sin(t * 0.07)), h * 1.02, m * 0.55, m * 0.25, 'rgba(244,63,94,0.06)');
    // the win colour pools behind the wheel after a stop
    const res = this.result;
    const k = res ? Math.max(0, 1 - (now - res.at) / 1800) : 0;
    const col = res && res.x > 0 ? segColor(res.x) : [56, 140, 255];
    field(g.cx, g.cy, g.R * 1.5, g.R * 1.5, rgb(col, 0.07 + (res && res.x > 0 ? 0.22 * k : 0)));
    c.globalCompositeOperation = 'source-over';
    const vig = c.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.35, w / 2, h * 0.5, m * 0.8);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,2,12,0.55)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);
  }

  private wheel(g: ReturnType<WheelView['geo']>, n: number, segA: number, now: number) {
    const c = this.c;
    const { cx, cy, R } = g;
    // game-show proportions: segments run from a small hub out to a heavy rim
    // with a painted rim the segments run to (and just under) its measured opening
    const rimIn = this.art.rim ? R * Math.min(0.9, (this.art.rimIn ?? 0.86) + 0.012) : R * 0.86;
    const bandOut = rimIn, bandIn = R * 0.25, hub = R * (this.art.rim ? 0.25 : 0.27);
    this.bandOut = bandOut;
    const appear = Math.min(1, (now - this.layoutAt) / 450);
    const res = this.result;
    const since = res ? (now - res.at) / 1000 : 9;
    const spinning = !!this.spin;
    const font = (wt: number, px: number) => `${wt} ${px}px "Outfit Variable", Outfit, system-ui, sans-serif`;

    // shadow under the wheel
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)';
    c.shadowBlur = R * 0.2;
    c.shadowOffsetY = R * 0.06;
    c.fillStyle = '#1a0d33';
    c.beginPath();
    c.arc(cx, cy, R * 0.98, 0, TAU);
    c.fill();
    c.restore();

    // ---- segments (turn with the wheel): glossy candy wedges, value printed on each
    c.save();
    c.translate(cx, cy);
    c.rotate(this.angle);
    const showText = n <= 30;
    for (let k = 0; k < n; k++) {
      const x = this.table[k] ?? 0;
      const a0 = k * segA - Math.PI / 2, a1 = a0 + segA;
      const col = segColor(x);
      const win = res && res.seg === k && !spinning;
      const pulse = win ? 0.5 + 0.5 * Math.cos(Math.min(since, 3) * 6) : 0;
      const grad = c.createRadialGradient(0, 0, bandIn, 0, 0, bandOut);
      grad.addColorStop(0, rgb(mix(col, [10, 4, 30], 0.55)));
      grad.addColorStop(0.55, rgb(mix(col, [255, 255, 255], 0.04 + 0.35 * pulse)));
      grad.addColorStop(0.9, rgb(mix(col, [255, 255, 255], 0.22 + 0.4 * pulse)));
      grad.addColorStop(1, rgb(mix(col, [40, 10, 60], 0.35)));
      c.globalAlpha = appear;
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(Math.cos(a0) * bandIn, Math.sin(a0) * bandIn);
      c.arc(0, 0, bandOut, a0, a1);
      c.arc(0, 0, bandIn, a1, a0, true);
      c.closePath();
      c.fill();
      // bevel: light on the leading edge, shade on the trailing edge
      c.strokeStyle = 'rgba(255,255,255,0.16)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(Math.cos(a0 + 0.004) * bandIn, Math.sin(a0 + 0.004) * bandIn);
      c.lineTo(Math.cos(a0 + 0.004) * bandOut, Math.sin(a0 + 0.004) * bandOut);
      c.stroke();
      if (win) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = rgb(col, 0.25 + 0.25 * pulse);
        c.beginPath();
        c.arc(0, 0, bandOut, a0, a1);
        c.arc(0, 0, bandIn, a1, a0, true);
        c.closePath();
        c.fill();
        c.restore();
      }
      if (showText && x > 0) {
        // value reads from the rim towards the centre, like a game-show wheel
        const mid = a0 + segA / 2;
        const rText = bandOut - R * 0.06;
        const size = Math.min(R * 0.085, segA * rText * 0.62);
        c.save();
        c.rotate(mid);
        c.translate(rText, 0);
        c.rotate(Math.PI / 2);
        c.rotate(Math.PI);
        c.font = font(800, size);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const label = x > 0 ? fmtX(x) : '0×';
        c.lineWidth = Math.max(2, size * 0.18);
        c.strokeStyle = 'rgba(20,6,40,0.55)';
        c.save();
        c.rotate(-Math.PI / 2);
        c.textAlign = 'left';
        c.strokeText(label, 0, 0);
        c.fillStyle = x > 0 ? '#ffffff' : 'rgba(255,255,255,0.6)';
        c.fillText(label, 0, 0);
        c.restore();
        c.restore();
      }
    }
    c.globalAlpha = 1;
    // gold separators and studs at the rim
    for (let k = 0; k < n; k++) {
      const a = k * segA - Math.PI / 2;
      const gl = c.createLinearGradient(Math.cos(a) * bandIn, Math.sin(a) * bandIn, Math.cos(a) * bandOut, Math.sin(a) * bandOut);
      gl.addColorStop(0, 'rgba(180,130,40,0.5)');
      gl.addColorStop(1, 'rgba(255,225,140,0.95)');
      c.strokeStyle = gl;
      c.lineWidth = Math.max(1, R * (n > 30 ? 0.005 : 0.008));
      c.beginPath();
      c.moveTo(Math.cos(a) * bandIn, Math.sin(a) * bandIn);
      c.lineTo(Math.cos(a) * bandOut, Math.sin(a) * bandOut);
      c.stroke();
      const sr = Math.max(1.8, R * (n > 30 ? 0.013 : 0.018));
      const sx = Math.cos(a) * (bandOut - sr * 1.2), sy = Math.sin(a) * (bandOut - sr * 1.2);
      const sg = c.createRadialGradient(sx - sr * 0.35, sy - sr * 0.35, 0, sx, sy, sr);
      sg.addColorStop(0, '#fffbe6');
      sg.addColorStop(0.5, '#ffd36a');
      sg.addColorStop(1, '#9a6512');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(sx, sy, sr, 0, TAU);
      c.fill();
    }
    c.restore();
    // a fixed light from above across the segments
    const gloss = c.createLinearGradient(cx, cy - bandOut, cx, cy + bandOut);
    gloss.addColorStop(0, 'rgba(255,255,255,0.14)');
    gloss.addColorStop(0.5, 'rgba(255,255,255,0)');
    gloss.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = gloss;
    c.beginPath();
    c.arc(cx, cy, bandOut, 0, TAU);
    c.fill();

    // ---- rim: painted if supplied, otherwise gold and violet enamel with bulbs
    if (this.art.rim) {
      c.drawImage(this.art.rim, cx - R, cy - R, R * 2, R * 2);
    } else {
      const gold = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      gold.addColorStop(0, '#fff1b8');
      gold.addColorStop(0.25, '#d9a23a');
      gold.addColorStop(0.5, '#fff6d0');
      gold.addColorStop(0.75, '#b07a1e');
      gold.addColorStop(1, '#ffe39a');
      c.fillStyle = gold;
      c.beginPath();
      c.arc(cx, cy, R, 0, TAU);
      c.arc(cx, cy, rimIn, 0, TAU, true);
      c.fill();
      // violet enamel channel holding the bulbs
      const ch0 = rimIn + (R - rimIn) * 0.22, ch1 = R - (R - rimIn) * 0.22;
      const en = c.createRadialGradient(cx, cy, ch0, cx, cy, ch1);
      en.addColorStop(0, '#2a0f55');
      en.addColorStop(0.5, '#5a2aa8');
      en.addColorStop(1, '#2a0f55');
      c.fillStyle = en;
      c.beginPath();
      c.arc(cx, cy, ch1, 0, TAU);
      c.arc(cx, cy, ch0, 0, TAU, true);
      c.fill();
      c.strokeStyle = 'rgba(80,40,0,0.5)';
      c.lineWidth = 1;
      for (const rr of [R - 0.5, rimIn + 0.5]) {
        c.beginPath();
        c.arc(cx, cy, rr, 0, TAU);
        c.stroke();
      }
      const bulbs = 32;
      const winCol = res ? segColor(res.x) : null;
      for (let i = 0; i < bulbs; i++) {
        const a = (i / bulbs) * TAU - Math.PI / 2;
        const rr = (ch0 + ch1) / 2;
        const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr;
        let on: number;
        if (spinning) on = (i + Math.floor(now / 60)) % 3 === 0 ? 1 : 0.25;
        else if (winCol && since < 2.4) on = (Math.floor(since * 8) + i) % 2 === 0 ? 1 : 0.3;
        else on = 0.55 + 0.35 * Math.sin(now / 700 + i * 0.9);
        const col = winCol && since < 2.4 ? mix(winCol, [255, 255, 255], 0.3) : [255, 236, 170];
        const r = (ch1 - ch0) * 0.34;
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = on * 0.8;
        const gr = r * 4.5;
        c.drawImage(this.glowSpr, bx - gr, by - gr, gr * 2, gr * 2);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        const bg = c.createRadialGradient(bx - r * 0.3, by - r * 0.3, 0, bx, by, r);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(1, rgb(mix(col, [120, 60, 20], 1 - on), 1));
        c.fillStyle = bg;
        c.beginPath();
        c.arc(bx, by, r, 0, TAU);
        c.fill();
      }
    }
    // a soft light sweep around the rim while spinning
    if (spinning) {
      const a = (now / 300) % TAU;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.translate(cx, cy);
      c.rotate(a);
      const sw = c.createLinearGradient(-R, 0, R, 0);
      sw.addColorStop(0.45, 'rgba(255,255,255,0)');
      sw.addColorStop(0.5, 'rgba(255,240,200,0.12)');
      sw.addColorStop(0.55, 'rgba(255,255,255,0)');
      c.fillStyle = sw;
      c.beginPath();
      c.arc(0, 0, R, 0, TAU);
      c.fill();
      c.restore();
    }

    // ---- hub: painted cap if supplied, otherwise a gold bezel round dark glass; the result on top
    if (this.art.hub) {
      const hs = hub * 1.18;
      c.drawImage(this.art.hub, cx - hs, cy - hs, hs * 2, hs * 2);
    } else {
      const bez = c.createLinearGradient(cx - hub, cy - hub, cx + hub, cy + hub);
      bez.addColorStop(0, '#fff1b8');
      bez.addColorStop(0.5, '#c48d2c');
      bez.addColorStop(1, '#ffe39a');
      c.fillStyle = bez;
      c.beginPath();
      c.arc(cx, cy, hub, 0, TAU);
      c.fill();
      const hg = c.createRadialGradient(cx, cy - hub * 0.45, hub * 0.05, cx, cy, hub * 0.88);
      hg.addColorStop(0, '#4a2a8e');
      hg.addColorStop(1, '#140828');
      c.fillStyle = hg;
      c.beginPath();
      c.arc(cx, cy, hub * 0.88, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.1)';
      c.beginPath();
      c.ellipse(cx, cy - hub * 0.42, hub * 0.55, hub * 0.22, 0, 0, TAU);
      c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (res && !spinning) {
      const pop = since < 0.35 ? 0.6 + 0.4 * Math.sin((since / 0.35) * Math.PI * 0.5) * 1.08 : 1;
      const col = segColor(res.x);
      c.save();
      c.translate(cx, cy);
      c.scale(pop, pop);
      const size = hub * (fmtX(res.x).length > 4 ? 0.48 : 0.6);
      c.font = font(800, size);
      c.shadowColor = rgb(col, 0.8);
      c.shadowBlur = res.x > 0 ? hub * 0.3 : 0;
      c.fillStyle = res.x > 0 ? rgb(mix(col, [255, 255, 255], 0.35)) : 'rgba(255,255,255,0.6)';
      c.fillText(fmtX(res.x), 0, res.label ? -hub * 0.14 : 0);
      if (res.label) {
        const u = Math.min(1, Math.max(0, (since - 0.15) / 0.5));
        c.shadowBlur = 0;
        c.globalAlpha = u;
        c.font = font(700, hub * 0.22);
        c.fillStyle = '#4ade80';
        c.fillText(res.label, 0, hub * 0.34 + (1 - u) * hub * 0.06);
        c.globalAlpha = 1;
      }
      c.restore();
    } else {
      c.font = font(800, hub * 0.32);
      c.fillStyle = 'rgba(255,236,170,0.55)';
      c.fillText(spinning ? '' : 'SPIN', cx, cy);
    }
  }

  private pointer(g: ReturnType<WheelView['geo']>) {
    const c = this.c;
    const { cx, cy, R } = g;
    const py = cy - R * (this.art.pointer ? 1.08 : 1.02);
    c.save();
    c.translate(cx, py);
    c.rotate(this.flap);
    if (this.art.pointer) {
      // pivot on the gem (13% down the image); the tip reaches just into the segments
      const pivot = 0.13;
      const h = Math.max(R * 0.42, (R * 1.08 - this.bandOut + R * 0.03) / (1 - pivot)), w = (h * this.art.pointer.naturalWidth) / this.art.pointer.naturalHeight;
      c.shadowColor = 'rgba(0,0,0,0.55)';
      c.shadowBlur = R * 0.04;
      c.shadowOffsetY = R * 0.015;
      c.drawImage(this.art.pointer, -w / 2, -h * pivot, w, h);
      c.restore();
      return;
    }
    const len = Math.max(R * 0.22, R * 1.02 - this.bandOut + R * 0.04), wid = R * 0.13;
    c.shadowColor = 'rgba(0,0,0,0.55)';
    c.shadowBlur = R * 0.05;
    c.shadowOffsetY = R * 0.02;
    const pg = c.createLinearGradient(-wid / 2, 0, wid / 2, 0);
    pg.addColorStop(0, '#b07a1e');
    pg.addColorStop(0.45, '#fff3c4');
    pg.addColorStop(1, '#c48d2c');
    c.fillStyle = pg;
    c.beginPath();
    c.moveTo(-wid / 2, -wid * 0.1);
    c.quadraticCurveTo(-wid / 2, -wid * 0.6, 0, -wid * 0.6);
    c.quadraticCurveTo(wid / 2, -wid * 0.6, wid / 2, -wid * 0.1);
    c.lineTo(0, len);
    c.closePath();
    c.fill();
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    // pink gem
    const gr = wid * 0.24;
    const gg = c.createRadialGradient(-gr * 0.3, -wid * 0.18 - gr * 0.3, 0, 0, -wid * 0.18, gr);
    gg.addColorStop(0, '#ffe0f0');
    gg.addColorStop(0.5, '#ff4fa0');
    gg.addColorStop(1, '#8a1050');
    c.fillStyle = gg;
    c.beginPath();
    c.arc(0, -wid * 0.18, gr, 0, TAU);
    c.fill();
    c.restore();
  }

  /**
   * Refined wheel: a thick ring of crisp segments with fine gaps and a bevel, a dark glass centre
   * with the result, a thin outer track. The win colour lights the ring and the room.
   */
  private modernWheel(g: ReturnType<WheelView['geo']>, n: number, segA: number, now: number) {
    const c = this.c;
    const { cx, cy, R } = g;
    const outer = R * 0.965, inner = R * 0.7, track = R;
    this.bandOut = outer;
    const appear = Math.min(1, (now - this.layoutAt) / 450);
    const res = this.result;
    const since = res ? (now - res.at) / 1000 : 9;
    const spinning = !!this.spin;
    const font = (wt: number, px: number) => `${wt} ${px}px "Outfit Variable", Outfit, system-ui, sans-serif`;
    const winCol = res && !spinning && res.x > 0 ? segColor(res.x) : null;
    const glow = winCol ? Math.max(0, 1 - since / 2.2) : 0;

    // outer track: a dark band with a hairline highlight, lit in the win colour
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)';
    c.shadowBlur = R * 0.12;
    c.shadowOffsetY = R * 0.03;
    c.fillStyle = '#0e1724';
    c.beginPath();
    c.arc(cx, cy, track, 0, TAU);
    c.fill();
    c.restore();
    if (winCol && glow > 0) {
      c.save();
      c.shadowColor = rgb(winCol, 0.9 * glow);
      c.shadowBlur = R * 0.22 * glow;
      c.strokeStyle = rgb(winCol, 0.85 * glow);
      c.lineWidth = Math.max(2, R * 0.012);
      c.beginPath();
      c.arc(cx, cy, track - R * 0.006, 0, TAU);
      c.stroke();
      c.restore();
    }
    const tr = c.createLinearGradient(cx, cy - track, cx, cy + track);
    tr.addColorStop(0, 'rgba(255,255,255,0.22)');
    tr.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    tr.addColorStop(1, 'rgba(255,255,255,0.12)');
    c.strokeStyle = tr;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cy, track - 0.5, 0, TAU);
    c.stroke();

    // segments
    c.save();
    c.translate(cx, cy);
    c.rotate(this.angle);
    const gap = Math.max(1.5, R * 0.006);
    for (let k = 0; k < n; k++) {
      const x = this.table[k] ?? 0;
      const a0 = k * segA - Math.PI / 2, a1 = a0 + segA;
      const col = segColor(x);
      const win = res && res.seg === k && !spinning;
      const pulse = win ? 0.5 + 0.5 * Math.cos(Math.min(since, 3) * 6) : 0;
      const dim = res && !spinning && !win && since < 2.2 ? 0.35 * Math.max(0, 1 - since / 2.2) : 0;
      const go = gap / outer, gi = gap / inner;
      const path = () => {
        c.beginPath();
        c.arc(0, 0, outer, a0 + go, a1 - go);
        c.arc(0, 0, inner, a1 - gi, a0 + gi, true);
        c.closePath();
      };
      const base = mix(col, [8, 12, 22], dim);
      c.globalAlpha = appear;
      c.fillStyle = rgb(mix(base, [255, 255, 255], 0.28 * pulse));
      // soft glow in the segment's own colour (paying segments only)
      if (x > 0) {
        c.shadowColor = rgb(col, 0.6 + 0.35 * pulse);
        c.shadowBlur = R * (0.06 + 0.08 * pulse);
      }
      path();
      c.fill();
      c.shadowBlur = 0;
      if (win) {
        c.save();
        c.shadowColor = rgb(col, 0.95);
        c.shadowBlur = R * 0.1;
        c.strokeStyle = rgb(mix(col, [255, 255, 255], 0.55));
        c.lineWidth = Math.max(2, R * 0.008);
        path();
        c.stroke();
        c.restore();
      }
    }
    c.globalAlpha = 1;
    c.restore();
    // centre: dark glass with a soft inner shadow and a fine ring
    const hub = inner - R * 0.03;
    c.fillStyle = '#0b1320';
    c.beginPath();
    c.arc(cx, cy, hub, 0, TAU);
    c.fill();
    // a soft glow ring just inside the segments (win colour after a stop)
    const ringCol = winCol && glow > 0 ? winCol : [56, 189, 248];
    const ringA = winCol && glow > 0 ? 0.25 + 0.5 * glow : 0.14;
    const rg = c.createRadialGradient(cx, cy, hub * 0.72, cx, cy, hub);
    rg.addColorStop(0, rgb(ringCol, 0));
    rg.addColorStop(1, rgb(ringCol, ringA));
    c.fillStyle = rg;
    c.beginPath();
    c.arc(cx, cy, hub, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.08)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cy, hub - 0.5, 0, TAU);
    c.stroke();
    if (winCol && glow > 0) {
      const wg = c.createRadialGradient(cx, cy, 0, cx, cy, hub);
      wg.addColorStop(0, rgb(winCol, 0.22 * glow));
      wg.addColorStop(1, rgb(winCol, 0));
      c.fillStyle = wg;
      c.beginPath();
      c.arc(cx, cy, hub, 0, TAU);
      c.fill();
    }
    // fine ticks just inside the ring, turning with the wheel
    c.save();
    c.translate(cx, cy);
    c.rotate(this.angle);
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.lineWidth = 1;
    for (let k = 0; k < n; k++) {
      const a = k * segA - Math.PI / 2 + segA / 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * (hub - R * 0.035), Math.sin(a) * (hub - R * 0.035));
      c.lineTo(Math.cos(a) * (hub - R * 0.012), Math.sin(a) * (hub - R * 0.012));
      c.stroke();
    }
    c.restore();

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (res && !spinning) {
      const pop = since < 0.35 ? 0.7 + 0.3 * Math.sin((since / 0.35) * Math.PI * 0.5) * 1.06 : 1;
      const col = segColor(res.x);
      c.save();
      c.translate(cx, cy);
      c.scale(pop, pop);
      c.font = font(800, hub * 0.42);
      c.shadowColor = rgb(col, 0.8);
      c.shadowBlur = res.x > 0 ? hub * 0.22 : 0;
      c.fillStyle = res.x > 0 ? rgb(mix(col, [255, 255, 255], 0.15)) : 'rgba(255,255,255,0.5)';
      c.fillText(fmtX(res.x), 0, res.label ? -hub * 0.1 : 0);
      if (res.label) {
        const u = Math.min(1, Math.max(0, (since - 0.15) / 0.5));
        c.globalAlpha = u;
        c.shadowBlur = 0;
        c.font = font(600, hub * 0.13);
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.fillText(res.label, 0, hub * 0.28 + (1 - u) * hub * 0.05);
        c.globalAlpha = 1;
      }
      c.restore();
    } else if (!spinning && this.logoA < 0.02) {
      c.font = font(500, hub * 0.1);
      c.fillStyle = 'rgba(220,232,255,0.4)';
      c.fillText('PLACE A BET', cx, cy);
    }
    // logo: eases in as the spin starts, out as the result lands
    const dt = this.logoT ? Math.min(0.05, (now - this.logoT) / 1000) : 0;
    this.logoT = now;
    this.logoA += ((spinning ? 1 : 0) - this.logoA) * Math.min(1, dt * (spinning ? 5 : 16));
    if (this.logo && this.logoA > 0.01) {
      const e = this.logoA;
      const w = hub * 1.05 * (0.86 + 0.14 * e);
      const h = (w * this.logo.naturalHeight) / this.logo.naturalWidth;
      const breathe = spinning ? 0.9 + 0.1 * Math.sin(now / 380) : 1;
      c.save();
      c.globalAlpha = e * 0.92 * breathe;
      c.shadowColor = 'rgba(140,180,255,0.35)';
      c.shadowBlur = hub * 0.18;
      c.drawImage(this.logo, cx - w / 2, cy - h / 2 + (1 - e) * hub * 0.06, w, h);
      c.restore();
    }
  }

  /**
   * The marker: a small rounded triangle above the ring, its tip just into the segments. It glows in
   * the colour of the segment under it, and tips over as each edge passes.
   */
  private modernPointer(g: ReturnType<WheelView['geo']>) {
    const c = this.c;
    const { cx, cy, R } = g;
    const n = this.table.length || 10;
    const segA = TAU / n;
    const under = Math.floor((((-this.angle) % TAU) + TAU) % TAU / segA) % n;
    const col = segColor(this.table[under] ?? 0);
    const w = R * 0.14, h = R * 0.12, r = w * 0.16;
    const tipY = cy - this.bandOut + R * 0.035;
    c.save();
    c.translate(cx, tipY - h);
    c.rotate(this.flap * 0.6);
    // rounded triangle pointing down
    const pts: [number, number][] = [[-w / 2, 0], [w / 2, 0], [0, h]];
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const [x0, y0] = pts[i]!, [x1, y1] = pts[(i + 1) % 3]!, [x2, y2] = pts[(i + 2) % 3]!;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (i === 0) c.moveTo(mx, my);
      c.arcTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2, r);
    }
    c.closePath();
    c.shadowColor = rgb(col, 0.9);
    c.shadowBlur = R * 0.06;
    c.fillStyle = '#ffffff';
    c.fill();
    c.shadowBlur = 0;
    // a tint of the segment colour at the tip
    const tint = c.createLinearGradient(0, 0, 0, h);
    tint.addColorStop(0.35, rgb(col, 0));
    tint.addColorStop(1, rgb(col, 0.55));
    c.fillStyle = tint;
    c.fill();
    c.restore();
  }

  private coinsDraw() {
    const c = this.c;
    const dt = 1 / 60;
    this.coins = this.coins.filter((p) => p.life < p.max);
    for (const p of this.coins) {
      p.life += dt;
      p.vy += 1400 * dt * (p.size / 10);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      c.globalAlpha = Math.min(1, (1 - p.life / p.max) * 1.5);
      if (p.glow) {
        c.globalCompositeOperation = 'lighter';
        const r = p.size * 2;
        c.drawImage(this.glowSpr, p.x - r, p.y - r, r * 2, r * 2);
        c.globalCompositeOperation = 'source-over';
      } else {
        const sq = Math.abs(Math.cos(p.spin + p.life * 9));
        c.drawImage(this.coinSpr, p.x - p.size, p.y - p.size * sq, p.size * 2, p.size * 2 * Math.max(0.15, sq));
      }
    }
    c.globalAlpha = 1;
  }
}
