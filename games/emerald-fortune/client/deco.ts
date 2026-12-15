/**
 * The shared print format for every Slotzi scratch card (set by Gold Bullion): engraved Cinzel type,
 * Art Deco frames with cut corners and diamond markers, centred and widely spaced headings, an
 * emblem and a scroll round the name, a ticked medallion for the top prize, security waves and a
 * verification word under the latex, and topographic lines etched into the latex. Each card brings
 * its own inks.
 */
import { H, W, canvas, contourInto, rr, shapePath, type Shape } from './print.js';

export const SERIF = 'Cinzel, "Outfit Variable", serif';
export const SANS = '"Outfit Variable", sans-serif';

/** a card's inks */
export interface Inks {
  /** ornament and type ink */
  ink: string;
  /** the lit lip of stamped ink (below it) and its shadow (above it) */
  hi: string;
  lo: string;
  /** title fill: top → bottom of the letters (foil stamping) */
  title: [string, string];
  /** under the latex: cell fill stops, security waves, the printed ink */
  cell: string[];
  wave: string;
  cellInk: string;
  cellDim: string;
  /** small print on the stock */
  body: string;
  /** contour lines etched into the latex */
  latexTopo: string;
}

type Ctx = CanvasRenderingContext2D & { letterSpacing: string };
/** text with letter spacing, kept centred when centre-aligned */
export function spaced(c: CanvasRenderingContext2D, txt: string, x: number, y: number, font: string, track: number) {
  c.font = font;
  (c as Ctx).letterSpacing = `${track}px`;
  c.fillText(txt, x + (c.textAlign === 'center' ? track / 2 : 0), y);
  (c as Ctx).letterSpacing = '0px';
}
export function spacedWidth(c: CanvasRenderingContext2D, txt: string, font: string, track: number) {
  c.font = font;
  (c as Ctx).letterSpacing = `${track}px`;
  const w = c.measureText(txt).width;
  (c as Ctx).letterSpacing = '0px';
  return w;
}
/** stamped ink: a lit lip below, a shadow above, then the ink */
export function stamp(c: CanvasRenderingContext2D, k: Inks, draw: () => void) {
  c.save();
  c.fillStyle = k.hi;
  c.strokeStyle = k.hi;
  c.translate(0, 1.2);
  draw();
  c.translate(0, -2);
  c.fillStyle = k.lo;
  c.strokeStyle = k.lo;
  draw();
  c.translate(0, 0.8);
  c.fillStyle = k.ink;
  c.strokeStyle = k.ink;
  draw();
  c.restore();
}
export function lozenge(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r * 0.7, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r * 0.7, y);
  c.closePath();
  c.fill();
}
/** an Art Deco frame: two hairlines with cut corners */
export function decoFrame(c: CanvasRenderingContext2D, ink: string, x: number, y: number, w: number, h: number, step: number, lw: number) {
  const path = (i: number) => {
    const s = step + i * 0.6;
    c.beginPath();
    c.moveTo(x + s, y + i);
    c.lineTo(x + w - s, y + i);
    c.lineTo(x + w - i, y + s);
    c.lineTo(x + w - i, y + h - s);
    c.lineTo(x + w - s, y + h - i);
    c.lineTo(x + s, y + h - i);
    c.lineTo(x + i, y + h - s);
    c.lineTo(x + i, y + s);
    c.closePath();
  };
  c.save();
  c.strokeStyle = ink;
  c.lineWidth = lw;
  path(0);
  c.stroke();
  c.lineWidth = lw * 0.5;
  path(5);
  c.stroke();
  c.restore();
}
/** a centred, spaced heading with a diamond either side */
export function heading(c: CanvasRenderingContext2D, k: Inks, txt: string, cx: number, y: number, size = 13) {
  const f = `700 ${size}px ${SERIF}`;
  c.save();
  c.textAlign = 'center';
  stamp(c, k, () => spaced(c, txt, cx, y, f, 4));
  const tw = spacedWidth(c, txt, f, 4);
  c.fillStyle = k.ink;
  lozenge(c, cx - tw / 2 - 14, y - size * 0.36, 3.5);
  lozenge(c, cx + tw / 2 + 14, y - size * 0.36, 3.5);
  c.restore();
}
/** the scroll under a card's name */
export function flourish(c: CanvasRenderingContext2D, k: Inks, y: number) {
  stamp(c, k, () => {
    c.lineWidth = 1.1;
    c.lineCap = 'round';
    for (const d of [-1, 1]) {
      c.beginPath();
      c.moveTo(W / 2 + d * 10, y);
      c.bezierCurveTo(W / 2 + d * 40, y - 10, W / 2 + d * 70, y + 10, W / 2 + d * 112, y);
      c.stroke();
      c.beginPath();
      c.arc(W / 2 + d * 118, y - 2, 5, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(W / 2 + d * 46, y - 3);
      c.bezierCurveTo(W / 2 + d * 58, y - 14, W / 2 + d * 76, y - 12, W / 2 + d * 80, y - 5);
      c.stroke();
    }
    lozenge(c, W / 2, y, 4);
  });
}
/** the card's name: a large word over a small, widely spaced one */
export const NAME = { y1: 178, y2: 214 };
export function nameText(c: CanvasRenderingContext2D, k: Inks | null, big: string, small: string, mode: 'base' | 'mask' | 'cut', bigSize = 84) {
  c.save();
  c.textAlign = 'center';
  const track = Math.max(8, 28 - Math.max(0, big.length - 4) * 5);
  const lines: [string, number, string, number][] = [[big, NAME.y1, `700 ${bigSize}px ${SERIF}`, track], [small, NAME.y2, `600 25px ${SERIF}`, 30]];
  for (const [t, y, f, tr] of lines) {
    const draw = () => spaced(c, t, W / 2, y, f, tr);
    if (mode === 'base' && k) {
      c.fillStyle = k.hi;
      c.save();
      c.translate(0, 1.6);
      draw();
      c.restore();
      const lg = c.createLinearGradient(0, y - 70, 0, y);
      lg.addColorStop(0, k.title[0]);
      lg.addColorStop(1, k.title[1]);
      c.fillStyle = lg;
      draw();
    } else {
      c.fillStyle = mode === 'mask' ? '#fff' : '#000';
      draw();
    }
  }
  c.restore();
}
/** the win line under the name */
export function winLine(c: CanvasRenderingContext2D, k: Inks, y: number) {
  c.save();
  c.fillStyle = k.ink;
  c.textAlign = 'center';
  stamp(c, k, () => spaced(c, 'WIN UP TO 10,000× YOUR STAKE', W / 2, y, `700 14px ${SERIF}`, 3.5));
  c.fillStyle = k.ink;
  c.fillRect(46, y - 5, 74, 1);
  c.fillRect(W - 120, y - 5, 74, 1);
  lozenge(c, 42, y - 4.5, 4);
  lozenge(c, W - 42, y - 4.5, 4);
  c.restore();
}
/** the top-prize medallion */
export const SEAL = { cx: 518, cy: 74, r: 38 };
export function sealPath(c: CanvasRenderingContext2D, grow = 0) {
  c.beginPath();
  c.arc(SEAL.cx, SEAL.cy, SEAL.r + grow, 0, Math.PI * 2);
}
export function seal(c: CanvasRenderingContext2D, color: string) {
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 1.4;
  sealPath(c);
  c.stroke();
  c.lineWidth = 0.6;
  sealPath(c, -5);
  c.stroke();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    c.beginPath();
    c.moveTo(SEAL.cx + Math.cos(a) * (SEAL.r - 1.5), SEAL.cy + Math.sin(a) * (SEAL.r - 1.5));
    c.lineTo(SEAL.cx + Math.cos(a) * (SEAL.r - 4), SEAL.cy + Math.sin(a) * (SEAL.r - 4));
    c.stroke();
  }
  c.textAlign = 'center';
  spaced(c, 'TOP PRIZE', SEAL.cx, SEAL.cy - 10, `700 8px ${SERIF}`, 1.6);
  spaced(c, '10,000×', SEAL.cx, SEAL.cy + 8, `900 15px ${SERIF}`, 0.4);
  spaced(c, 'STAKE', SEAL.cx, SEAL.cy + 21, `700 8px ${SERIF}`, 2);
  c.restore();
}
/** a fine sunburst of engraved rays behind the name */
export function sunburst(c: CanvasRenderingContext2D, color: string) {
  c.save();
  c.beginPath();
  c.rect(24, 24, W - 48, 250);
  c.clip();
  c.strokeStyle = color;
  c.lineWidth = 0.7;
  for (let i = 0; i <= 60; i++) {
    const a = Math.PI + (i / 60) * Math.PI;
    c.beginPath();
    c.moveTo(W / 2 + Math.cos(a) * 60, 250 + Math.sin(a) * 60);
    c.lineTo(W / 2 + Math.cos(a) * 520, 250 + Math.sin(a) * 520);
    c.stroke();
  }
  c.restore();
}
/** the polished bevel at the card's edge */
export function bevel(c: CanvasRenderingContext2D, stops: string[]) {
  const g = c.createLinearGradient(0, 0, W, H);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.save();
  c.strokeStyle = g;
  c.lineWidth = 9;
  rr(c, 2.5, 2.5, W - 5, H - 5, 8);
  c.stroke();
  c.restore();
}
/** the brand, as a one-colour mark */
export function brandMark(c: CanvasRenderingContext2D, img: HTMLImageElement | undefined, light: boolean) {
  if (!img?.naturalWidth) return;
  const bw = 70, bh = (bw * img.naturalHeight) / img.naturalWidth;
  c.save();
  c.filter = light ? 'brightness(0) invert(1)' : 'brightness(0) saturate(100%)';
  c.globalAlpha = light ? 0.85 : 0.78;
  c.drawImage(img, 40, 44, bw, bh);
  c.restore();
}
/** under the latex: the cell's fill and its security waves (rect or circle) */
export function securityCell(c: CanvasRenderingContext2D, k: Inks, s: Shape) {
  const b = s.kind === 'rect' ? { x: s.x, y: s.y, w: s.w, h: s.h } : { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 };
  c.save();
  shapePath(c, s);
  const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
  k.cell.forEach((col, i) => g.addColorStop(i / (k.cell.length - 1), col));
  c.fillStyle = g;
  c.fill();
  c.clip();
  c.lineWidth = 0.6;
  c.strokeStyle = k.wave;
  for (let yy = b.y - 6; yy < b.y + b.h + 6; yy += 5) {
    c.beginPath();
    for (let xx = b.x - 4; xx <= b.x + b.w + 4; xx += 4) c.lineTo(xx, yy + Math.sin(xx / 9 + yy / 13) * 2.2);
    c.stroke();
  }
  c.restore();
  c.save();
  if (s.kind === 'rect') rr(c, s.x + 3, s.y + 3, s.w - 6, s.h - 6, Math.max(2, s.r - 2));
  else {
    c.beginPath();
    c.arc(s.cx, s.cy, s.r - 3, 0, Math.PI * 2);
  }
  c.strokeStyle = k.cellDim;
  c.lineWidth = 0.7;
  c.stroke();
  c.restore();
}
/** the short verification word printed under a prize, as on a real ticket */
export function prizeWord(x: number) {
  return ({ 1: 'ONE', 2: 'TWO', 3: 'THREE', 4: 'FOUR', 5: 'FIVE', 10: 'TEN', 15: 'FIFTN', 20: 'TWNTY', 25: 'TWFIV', 30: 'THRTY', 50: 'FIFTY', 100: 'HUNDR', 200: 'TWHND', 250: 'TWFTY', 500: 'FVHND', 1000: 'THSND', 10000: 'TNTHS' } as Record<number, string>)[x] ?? String(x);
}
/** the footer: two rule lines, a framed "chances" plaque, and the odds */
export function footer(c: CanvasRenderingContext2D, k: Inks, rules: [string, string], chances: string, odds: string) {
  c.save();
  c.textAlign = 'left';
  c.fillStyle = k.body;
  c.font = `500 14px ${SANS}`;
  c.fillText(rules[0], 36, 902);
  c.fillText(rules[1], 36, 921);
  decoFrame(c, k.ink, 36, 934, 228, 36, 7, 1.1);
  c.textAlign = 'center';
  stamp(c, k, () => spaced(c, chances, 150, 957, `700 12px ${SERIF}`, 2.5));
  c.textAlign = 'right';
  c.fillStyle = k.ink;
  spaced(c, 'ODDS OF WINNING', W - 36, 944, `700 9px ${SERIF}`, 2);
  stamp(c, k, () => spaced(c, `1 IN ${odds}`, W - 36, 968, `900 20px ${SERIF}`, 1));
  c.restore();
}
/** topographic contour lines for the latex, in one ink, made once per scale and colour */
const topoCache = new Map<string, HTMLCanvasElement>();
export function latexTopo(sc: number, color: string) {
  const key = `${sc}:${color}`;
  const hit = topoCache.get(key);
  if (hit) return hit;
  const k = canvas(Math.round(W * sc), Math.round(H * sc));
  const c = k.getContext('2d')!;
  contourInto(c, k.width, k.height, sc, 517, 80, 16);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, k.width, k.height);
  topoCache.set(key, k);
  return k;
}
