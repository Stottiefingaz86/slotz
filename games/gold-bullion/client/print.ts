/**
 * Gold Bullion: the printed ticket for the match-3 scratch card. Same ticket, foil and latex as
 * Emerald Fortune (shared helpers), in black and gold: vault-door guilloche, cream panels in flat
 * gold frames, nine gold bars stamped with prizes and a vault bonus.
 */
import {
  FONT_CAP, H, PERF_Y, W, brushStamp, canvas, contourInto, guilloche, latexTexture, money, punch, rr, shapePath,
  type Area, type Shape,
} from '../../emerald-fortune/client/print.js';

export { W, H, PERF_Y, brushStamp, canvas, latexTexture, money, punch, shapePath, type Area, type Shape };

const RED = '#9a6a08';

// ------------------------------------------------------------------ layout
export const BAR_PANEL = { x: 28, y: 280, w: 544, h: 456 };
export const VAULT_PANEL = { x: 28, y: 756, w: 544, h: 112 };
const VAULT = { x: VAULT_PANEL.x + VAULT_PANEL.w - 18 - 262, y: VAULT_PANEL.y + 36, w: 262, h: 62 };

/** "reveal all" order: the bars row by row, then the vault */
export const REVEAL_GROUPS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9]];

export function areas(): Area[] {
  const out: Area[] = [];
  const gx = BAR_PANEL.x + 16, gy = BAR_PANEL.y + 34, gw = BAR_PANEL.w - 32, gap = 10;
  const cw = (gw - gap * 2) / 3, ch = (BAR_PANEL.h - 34 - 16 - gap * 2) / 3;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const x = gx + c * (cw + gap), y = gy + r * (ch + gap);
      out.push({ id: 'b' + (r * 3 + c), shape: { kind: 'rect', x, y, w: cw, h: ch, r: 10 }, box: { x, y, w: cw, h: ch } });
    }
  out.push({ id: 'v', shape: { kind: 'rect', x: VAULT.x, y: VAULT.y, w: VAULT.w, h: VAULT.h, r: 10 }, box: { ...VAULT } });
  return out;
}

/** draw an image fitted into a w×h box centred on (cx, cy) */
function fitImage(c: CanvasRenderingContext2D, im: HTMLImageElement, cx: number, cy: number, w: number, h: number) {
  const k = Math.min(w / im.naturalWidth, h / im.naturalHeight);
  const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
  c.drawImage(im, cx - dw / 2, cy - dh / 2, dw, dh);
}

/** a gold bar, printed flat in three tones, centred on (cx, cy) (fallback before the painted art loads) */
function goldBar(c: CanvasRenderingContext2D, cx: number, cy: number, w: number) {
  const h = w * 0.42, t = w * 0.16, k = w * 0.12;
  c.save();
  c.translate(cx - w / 2, cy - h / 2);
  c.lineJoin = 'round';
  c.lineWidth = 2;
  c.strokeStyle = '#5a3c06';
  // top face
  c.beginPath();
  c.moveTo(k, 0); c.lineTo(w - k, 0); c.lineTo(w, t); c.lineTo(0, t); c.closePath();
  c.fillStyle = '#ffe28a';
  c.fill(); c.stroke();
  // front face
  c.beginPath();
  c.moveTo(0, t); c.lineTo(w, t); c.lineTo(w - k * 0.35, h); c.lineTo(k * 0.35, h); c.closePath();
  c.fillStyle = '#f2b829';
  c.fill(); c.stroke();
  // a stamp line on the front
  c.strokeStyle = 'rgba(90,60,6,.55)';
  c.lineWidth = 1.2;
  rr(c, w * 0.18, t + (h - t) * 0.22, w * 0.64, (h - t) * 0.56, 3);
  c.stroke();
  c.fillStyle = 'rgba(90,60,6,.8)';
  c.font = `800 ${Math.round(w * 0.085)}px ${FONT_CAP}`;
  c.textAlign = 'center';
  c.fillText('999.9 FINE GOLD', w / 2, t + (h - t) * 0.62);
  c.restore();
}

/** the vault key, printed */
function keyIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = col;
  c.strokeStyle = col;
  c.beginPath();
  c.arc(-s * 0.55, 0, s * 0.42, 0, Math.PI * 2);
  c.arc(-s * 0.55, 0, s * 0.18, 0, Math.PI * 2, true);
  c.fill('evenodd');
  c.fillRect(-s * 0.16, -s * 0.09, s * 1.16, s * 0.18);
  c.fillRect(s * 0.62, 0, s * 0.13, s * 0.32);
  c.fillRect(s * 0.86, 0, s * 0.13, s * 0.24);
  c.restore();
}
/** a padlock, printed */
function lockIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = col;
  c.lineWidth = s * 0.16;
  c.beginPath();
  c.arc(0, -s * 0.15, s * 0.34, Math.PI, 0);
  c.lineTo(s * 0.34, s * 0.05);
  c.moveTo(-s * 0.34, -s * 0.15);
  c.lineTo(-s * 0.34, s * 0.05);
  c.stroke();
  rr(c, -s * 0.55, 0, s * 1.1, s * 0.78, s * 0.12);
  c.fillStyle = col;
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(0, s * 0.32, s * 0.1, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** fit a string into a width by condensing it */
function fitText(c: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number) {
  const m = c.measureText(s).width;
  if (m <= maxW) return c.fillText(s, x, y);
  c.save();
  c.translate(x, y);
  c.scale(maxW / m, 1);
  c.fillText(s, 0, 0);
  c.restore();
}

// ------------------------------------------------------------------ type and ornament
const LUX = '"Outfit Variable", sans-serif';
const SERIF = 'Cinzel, "Outfit Variable", serif';
/** dark bronze ink, debossed into the leaf */
const INK = '#2b1903';
/** gold leaf under the latex: a paler, flatter gold than the polished card */
const LEAF = '#f3e4c2';
type Ctx = CanvasRenderingContext2D & { letterSpacing: string };
function spaced(c: CanvasRenderingContext2D, txt: string, x: number, y: number, font: string, track: number) {
  c.font = font;
  (c as Ctx).letterSpacing = `${track}px`;
  c.fillText(txt, x + (c.textAlign === 'center' ? track / 2 : 0), y);
  (c as Ctx).letterSpacing = '0px';
}
/** debossed ink: a light edge below, a dark edge above, then the ink */
function deboss(c: CanvasRenderingContext2D, draw: () => void, ink = INK) {
  c.save();
  c.fillStyle = 'rgba(255,246,214,.75)';
  c.translate(0, 1.2);
  draw();
  c.translate(0, -2);
  c.fillStyle = 'rgba(70,44,4,.35)';
  draw();
  c.translate(0, 0.8);
  c.fillStyle = ink;
  draw();
  c.restore();
}
/** the short verification word printed under a prize, as on a real ticket */
function caption(x: number) {
  return ({ 1: 'ONE', 2: 'TWO', 3: 'THREE', 4: 'FOUR', 5: 'FIVE', 10: 'TEN', 20: 'TWNTY', 25: 'TWFIV', 50: 'FIFTY', 100: 'HUNDR', 200: 'TWHND', 500: 'FVHND', 1000: 'THSND', 10000: 'TNTHS' } as Record<number, string>)[x] ?? String(x);
}
/** a small diamond */
function lozenge(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.7, y); c.closePath();
  c.fill();
}
/** an Art Deco frame: two hairlines with cut corners */
function decoFrame(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number, lw: number) {
  const path = (i: number) => {
    const s = step + i * 0.6;
    c.beginPath();
    c.moveTo(x + s, y + i); c.lineTo(x + w - s, y + i); c.lineTo(x + w - i, y + s); c.lineTo(x + w - i, y + h - s);
    c.lineTo(x + w - s, y + h - i); c.lineTo(x + s, y + h - i); c.lineTo(x + i, y + h - s); c.lineTo(x + i, y + s); c.closePath();
  };
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  path(0);
  c.stroke();
  c.lineWidth = lw * 0.5;
  path(5);
  c.stroke();
  c.restore();
}
/** the hallmark: an ingot outline stamped 999.9 FINE GOLD */
function hallmark(c: CanvasRenderingContext2D) {
  const cx = W / 2, cy = 74, w = 96, h = 44;
  const ingot = (inset: number) => {
    c.beginPath();
    c.moveTo(cx - w / 2 + 12 + inset, cy - h / 2 + inset);
    c.lineTo(cx + w / 2 - 12 - inset, cy - h / 2 + inset);
    c.lineTo(cx + w / 2 - inset, cy + h / 2 - inset);
    c.lineTo(cx - w / 2 + inset, cy + h / 2 - inset);
    c.closePath();
  };
  deboss(c, () => {
    c.lineWidth = 1.4;
    ingot(0);
    c.stroke();
    c.lineWidth = 0.6;
    ingot(4);
    c.stroke();
  });
  c.textAlign = 'center';
  deboss(c, () => spaced(c, '999.9', cx, cy + 4, `700 15px ${SERIF}`, 1.5));
  deboss(c, () => spaced(c, 'FINE GOLD', cx, cy + 15, `700 6.5px ${SERIF}`, 1.6));
}
/** the scroll under the name, like an engraved flourish */
function flourish(c: CanvasRenderingContext2D, y: number) {
  deboss(c, () => {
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
function logoText(c: CanvasRenderingContext2D, mode: 'base' | 'mask' | 'cut') {
  c.save();
  c.textAlign = 'center';
  const lines: [string, number, string, number][] = [['GOLD', 178, `700 84px ${SERIF}`, 28], ['BULLION', 214, `600 25px ${SERIF}`, 30]];
  for (const [t, y, f, tr] of lines) {
    if (mode === 'base') {
      // stamped into the metal: a dark gold cut with a lit lower lip
      const draw = () => spaced(c, t, W / 2, y, f, tr);
      c.fillStyle = 'rgba(255,244,206,.85)';
      c.save(); c.translate(0, 1.4); draw(); c.restore();
      const lg = c.createLinearGradient(0, y - 70, 0, y);
      lg.addColorStop(0, '#4a2e06');
      lg.addColorStop(1, '#7a4f10');
      c.fillStyle = lg;
      draw();
    } else {
      c.fillStyle = mode === 'mask' ? '#fff' : '#000';
      spaced(c, t, W / 2, y, f, tr);
    }
  }
  c.restore();
}

const SEAL = { cx: 518, cy: 74, r: 38 };
function sealPath(c: CanvasRenderingContext2D, grow = 0) {
  c.beginPath();
  c.arc(SEAL.cx, SEAL.cy, SEAL.r + grow, 0, Math.PI * 2);
}
function sealText(c: CanvasRenderingContext2D, color: string) {
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 1.4;
  sealPath(c);
  c.stroke();
  c.lineWidth = 0.6;
  sealPath(c, -5);
  c.stroke();
  // fine ticks round the medallion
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

// ------------------------------------------------------------------ the card
export interface PrintSpec {
  bars: number[];
  vault: { key: boolean; prize: number };
  /** the painted symbols */
  art?: { bar: HTMLImageElement };
  stake: number;
  cur: string;
  odds: string;
  brand?: HTMLImageElement;
  seed: number;
}

export function printCard(k: HTMLCanvasElement, sc: number, p: PrintSpec) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  c.save();
  rr(c, 0, 0, W, H, 6);
  c.clip();
  // gold leaf: warm, even, softly burnished, never blown out
  const g = c.createLinearGradient(0, 0, W * 0.75, H);
  g.addColorStop(0, '#7a4f12');
  g.addColorStop(0.12, '#c08a2c');
  g.addColorStop(0.24, '#f6dc9a');
  g.addColorStop(0.31, '#d9a441');
  g.addColorStop(0.46, '#8c5a16');
  g.addColorStop(0.6, '#c89236');
  g.addColorStop(0.7, '#f3d48a');
  g.addColorStop(0.8, '#b57d25');
  g.addColorStop(1, '#6e460f');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // a broad environment reflection across the middle, as polished metal shows
  const rf = c.createLinearGradient(0, 300, 0, 760);
  rf.addColorStop(0, 'rgba(60,36,6,0)');
  rf.addColorStop(0.5, 'rgba(60,36,6,.22)');
  rf.addColorStop(1, 'rgba(60,36,6,0)');
  c.fillStyle = rf;
  c.fillRect(0, 0, W, H);
  // the leaf's beaten grain
  for (let y = 0; y < H; y += 3) {
    c.fillStyle = y % 6 ? 'rgba(255,240,200,.05)' : 'rgba(110,72,10,.05)';
    c.fillRect(0, y, W, 1);
  }
  // Art Deco sunburst behind the name: fine engraved rays from below the logo
  c.save();
  c.beginPath();
  c.rect(24, 24, W - 48, 250);
  c.clip();
  c.strokeStyle = 'rgba(90,58,8,.22)';
  c.lineWidth = 0.7;
  for (let i = 0; i <= 60; i++) {
    const a = Math.PI + (i / 60) * Math.PI;
    c.beginPath();
    c.moveTo(W / 2 + Math.cos(a) * 60, 250 + Math.sin(a) * 60);
    c.lineTo(W / 2 + Math.cos(a) * 520, 250 + Math.sin(a) * 520);
    c.stroke();
  }
  c.restore();
  // the polished bevel at the card's edge
  {
    const bv = c.createLinearGradient(0, 0, W, H);
    bv.addColorStop(0, '#fff0bf');
    bv.addColorStop(0.3, '#7a4e10');
    bv.addColorStop(0.55, '#3b2405');
    bv.addColorStop(0.8, '#a6741f');
    bv.addColorStop(1, '#fbe2a0');
    c.strokeStyle = bv;
    c.lineWidth = 9;
    rr(c, 2.5, 2.5, W - 5, H - 5, 8);
    c.stroke();
  }
  // engraved deco border round the whole card
  decoFrame(c, 16, 16, W - 32, H - 32, 14, 1.4);

  // brand, debossed
  if (p.brand?.naturalWidth) {
    const bw2 = 70, bh = (bw2 * p.brand.naturalHeight) / p.brand.naturalWidth;
    // a black silhouette of the brand, made by compositing (iOS Safari ignores canvas filters)
    const sil = document.createElement('canvas');
    sil.width = Math.ceil(bw2 * 2);
    sil.height = Math.ceil(bh * 2);
    const sc = sil.getContext('2d')!;
    sc.drawImage(p.brand, 0, 0, sil.width, sil.height);
    sc.globalCompositeOperation = 'source-in';
    sc.fillStyle = '#000';
    sc.fillRect(0, 0, sil.width, sil.height);
    c.save();
    c.globalAlpha = 0.78;
    c.drawImage(sil, 40, 44, bw2, bh);
    c.restore();
  }
  hallmark(c);
  logoText(c, 'base');
  flourish(c, 234);
  sealText(c, INK);
  // the win line, between rules and diamonds
  c.save();
  c.fillStyle = INK;
  c.textAlign = 'center';
  deboss(c, () => spaced(c, 'WIN UP TO 10,000× YOUR STAKE', W / 2, 266, `700 14px ${SERIF}`, 3.5));
  c.fillRect(46, 261, 74, 1);
  c.fillRect(W - 120, 261, 74, 1);
  lozenge(c, 42, 261.5, 4);
  lozenge(c, W - 42, 261.5, 4);
  c.restore();

  // ---------------------------------------------------------------- engraved panels
  const panel = (P: { x: number; y: number; w: number; h: number }, title: string) => {
    decoFrame(c, P.x, P.y, P.w, P.h, 10, 1.2);
    c.save();
    c.fillStyle = INK;
    c.textAlign = 'center';
    deboss(c, () => spaced(c, title, P.x + P.w / 2, P.y + 25, `700 13px ${SERIF}`, 4));
    c.font = `700 13px ${SERIF}`;
    (c as Ctx).letterSpacing = '4px';
    const tw = c.measureText(title).width;
    (c as Ctx).letterSpacing = '0px';
    lozenge(c, P.x + P.w / 2 - tw / 2 - 14, P.y + 20.5, 3.5);
    lozenge(c, P.x + P.w / 2 + tw / 2 + 14, P.y + 20.5, 3.5);
    c.restore();
  };
  panel(BAR_PANEL, 'MATCH THREE PRIZES TO WIN');
  panel(VAULT_PANEL, 'THE VAULT');
  c.save();
  c.fillStyle = INK;
  c.textAlign = 'left';
  deboss(c, () => {
    spaced(c, 'FIND THE KEY,', VAULT_PANEL.x + 28, VAULT_PANEL.y + 66, `700 15px ${SERIF}`, 1.5);
    spaced(c, 'WIN THE PRIZE', VAULT_PANEL.x + 28, VAULT_PANEL.y + 88, `700 15px ${SERIF}`, 1.5);
  });
  c.restore();

  // under the latex: the bars, on flat leaf
  const A = areas();
  // under the latex: gold, with the fine security waves real tickets print there
  const cell = (a: Extract<Shape, { kind: 'rect' }>) => {
    rr(c, a.x, a.y, a.w, a.h, a.r);
    const cg = c.createLinearGradient(a.x, a.y, a.x + a.w, a.y + a.h);
    cg.addColorStop(0, '#ecc66c');
    cg.addColorStop(0.45, '#d29c3c');
    cg.addColorStop(0.7, '#e7bb5e');
    cg.addColorStop(1, '#c48c30');
    c.fillStyle = cg;
    c.fill();
    c.save();
    c.clip();
    c.lineWidth = 0.6;
    for (let yy = a.y - 6; yy < a.y + a.h + 6; yy += 5) {
      c.beginPath();
      for (let xx = a.x - 4; xx <= a.x + a.w + 4; xx += 4) c.lineTo(xx, yy + Math.sin(xx / 9 + yy / 13) * 2.2);
      c.strokeStyle = 'rgba(120,52,24,.26)';
      c.stroke();
    }
    c.restore();
    rr(c, a.x + 3, a.y + 3, a.w - 6, a.h - 6, a.r - 2);
    c.strokeStyle = 'rgba(90,58,8,.5)';
    c.lineWidth = 0.7;
    c.stroke();
  };
  for (let i = 0; i < 9; i++) {
    const a = A[i]!.shape as Extract<Shape, { kind: 'rect' }>;
    c.save();
    cell(a);
    c.clip();
    if (p.art?.bar.naturalWidth) fitImage(c, p.art.bar, a.x + a.w / 2, a.y + a.h * 0.34, a.w * 0.7, a.h * 0.46);
    else goldBar(c, a.x + a.w / 2, a.y + a.h * 0.34, a.w * 0.7);
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.font = `900 26px ${SERIF}`;
    fitText(c, money(p.bars[i]! * p.stake, p.cur), a.x + a.w / 2, a.y + a.h - 24, a.w - 16);
    spaced(c, caption(p.bars[i]!), a.x + a.w / 2, a.y + a.h - 9, `700 9px ${SERIF}`, 2);
    c.restore();
  }
  // under the latex: the vault answers in words, engraved
  {
    const a = A[9]!.shape as Extract<Shape, { kind: 'rect' }>;
    c.save();
    cell(a);
    c.textAlign = 'center';
    c.fillStyle = p.vault.key ? INK : 'rgba(58,38,5,.5)';
    spaced(c, p.vault.key ? 'KEY' : 'LOCKED', a.x + 62, a.y + a.h / 2 + 5, `900 ${p.vault.key ? 20 : 15}px ${SERIF}`, 2);
    c.fillRect(a.x + 118, a.y + 16, 0.8, a.h - 32);
    c.font = `900 27px ${SERIF}`;
    fitText(c, money(p.vault.prize * p.stake, p.cur), a.x + 118 + (a.w - 118) / 2, a.y + a.h / 2 + 10, a.w - 136);
    c.restore();
  }

  // ---------------------------------------------------------------- rules and odds
  c.save();
  c.textAlign = 'left';
  c.fillStyle = INK;
  c.font = `500 14px ${LUX}`;
  c.fillText('Find three matching prizes on the bars to win that prize.', 36, 902);
  c.fillText('Find the KEY in the vault to win the prize shown.', 36, 921);
  decoFrame(c, 36, 934, 228, 36, 7, 1.1);
  c.textAlign = 'center';
  deboss(c, () => spaced(c, '10 CHANCES TO WIN', 150, 957, `700 12px ${SERIF}`, 2.5));
  c.textAlign = 'right';
  spaced(c, 'ODDS OF WINNING', W - 36, 944, `700 9px ${SERIF}`, 2);
  deboss(c, () => spaced(c, `1 IN ${p.odds}`, W - 36, 968, `900 20px ${SERIF}`, 1));
  c.restore();

  c.restore(); // card clip
  punch(c);
}

/** the latex coating over the scratch areas */
let latexTopo: { sc: number; k: HTMLCanvasElement } | null = null;
/** topographic contour lines for the latex, in dark gold, made once per scale */
function topoForLatex(sc: number) {
  if (latexTopo?.sc === sc) return latexTopo.k;
  const k = canvas(Math.round(W * sc), Math.round(H * sc));
  const c = k.getContext('2d')!;
  contourInto(c, k.width, k.height, sc, 517, 80, 16);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#5a3606';
  c.fillRect(0, 0, k.width, k.height);
  latexTopo = { sc, k };
  return k;
}
export function printLatex(k: HTMLCanvasElement, sc: number, tex: HTMLCanvasElement, flip: boolean) {
  const c = k.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, k.width, k.height);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  for (const a of areas()) {
    c.save();
    shapePath(c, a.shape, 1.5);
    c.clip();
    c.save();
    if (flip) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    c.drawImage(tex, 0, 0, W, H);
    c.restore();
    const b = a.box;
    c.globalCompositeOperation = 'color';
    c.fillStyle = '#b8801f';
    c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    c.globalCompositeOperation = 'multiply';
    const mg = c.createLinearGradient(b.x, b.y, b.x + b.w * 0.6, b.y + b.h);
    mg.addColorStop(0, '#f6dc9c');
    mg.addColorStop(0.35, '#c99234');
    mg.addColorStop(0.55, '#e9c06a');
    mg.addColorStop(1, '#a8741f');
    c.fillStyle = mg;
    c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 0.14;
    c.drawImage(topoForLatex(sc), 0, 0, W, H);
    c.globalAlpha = 1;
    const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,.14)');
    c.fillStyle = g;
    c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    c.fillStyle = 'rgba(70,42,6,.5)';
    c.textAlign = 'center';
    if (a.shape.kind === 'circle') {
      c.font = `800 17px ${FONT_CAP}`;
      c.fillText('SCRATCH', a.shape.cx, a.shape.cy + 6);
    } else {
      c.font = `800 16px ${FONT_CAP}`;
      c.fillText('SCRATCH', b.x + b.w / 2, b.y + b.h / 2 + 4);
    }
    c.restore();
    c.save();
    shapePath(c, a.shape, 1);
    c.strokeStyle = 'rgba(70,42,6,.5)';
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  }
}

/** the foil shimmer runs over all of the gold, never over the black ink */
function cutInk(c: CanvasRenderingContext2D) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  logoText(c, 'cut');
  for (const a of areas()) {
    shapePath(c, a.shape, 2);
    c.fill();
  }
  c.restore();
}
export function holoMask(sc: number, part: 'frame' | 'topoA' | 'topoB') {
  const k = canvas(W * sc, H * sc);
  const c = k.getContext('2d')!;
  if (part === 'frame') {
    c.setTransform(sc, 0, 0, sc, 0, 0);
    c.fillStyle = '#fff';
    rr(c, 0, 0, W, H, 6);
    c.fill();
    cutInk(c);
    punch(c);
    return k;
  }
  contourInto(c, k.width, k.height, sc, part === 'topoA' ? 211 : 733, part === 'topoA' ? 200 : 140, part === 'topoA' ? 22 : 30);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  cutInk(c);
  punch(c);
  return k;
}
