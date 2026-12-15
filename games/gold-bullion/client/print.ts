/**
 * Gold Bullion: the printed ticket for the match-3 scratch card. Same ticket, foil and latex as
 * Emerald Fortune (shared helpers), in black and gold: vault-door guilloche, cream panels in flat
 * gold frames, nine gold bars stamped with prizes and a vault bonus.
 */
import {
  FONT_CAP, FONT_NUM, H, PERF_Y, W, brushStamp, canvas, contourInto, framePath, guilloche, latexTexture, money, prng, punch, rr, shapePath,
  type Area, type Shape,
} from '../../emerald-fortune/client/print.js';

export { W, H, PERF_Y, brushStamp, canvas, latexTexture, money, punch, shapePath, type Area, type Shape };

const NAVY = '#1c1407';
const RED = '#9a6a08';
const GOLD = '#f2c230';
/** the ticket's inks: black stock, gold guilloche, flat gold frames, cream panels, black tabs */
const T = {
  stock: ['#14100a', '#231a0c', '#17120a', '#0a0805'], ray: ['rgba(255,214,120,.05)', 'rgba(0,0,0,.08)'], glow: 'rgba(255,196,80,.24)', gu: ['#e9c46a', '#fff0b0'], weave: 'rgba(240,200,110,.06)',
  frame: GOLD, panel: '#fbf6e4', well: '#f3ead0', tab: '#0d0a05', tabEdge: GOLD, tabInk: GOLD, ink: NAVY,
  foot: '#f7ebc8', footDim: 'rgba(247,235,200,.8)', pill: GOLD, pillInk: '#140f06', ribbon: GOLD, ribbonEnd: '#6b4a0c', ribbonInk: '#140f06', seal: '#4a3407', multInk: RED,
} as const;

// ------------------------------------------------------------------ layout
export const BAR_PANEL = { x: 28, y: 280, w: 544, h: 456 };
export const VAULT_PANEL = { x: 28, y: 756, w: 544, h: 112 };
const VAULT = { x: VAULT_PANEL.x + VAULT_PANEL.w - 16 - 262, y: VAULT_PANEL.y + 24, w: 262, h: 74 };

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

/** a gold bar, printed flat in three tones, centred on (cx, cy) */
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

// ------------------------------------------------------------------ the logo
const LOGO = { y1: 112, y2: 182 };
function logoText(c: CanvasRenderingContext2D, mode: 'base' | 'mask' | 'cut') {
  c.save();
  c.textAlign = 'center';
  const lines: [string, number, number][] = [['GOLD', LOGO.y1, 96], ['BULLION', LOGO.y2, 70]];
  for (const [s, y, size] of lines) {
    c.font = `${size}px ${FONT_NUM}`;
    c.save();
    c.translate(W / 2, y);
    c.rotate(-0.03);
    if (mode === 'mask') {
      c.fillStyle = '#fff';
      c.fillText(s, 0, 0);
    } else if (mode === 'cut') {
      c.lineJoin = 'round';
      c.lineWidth = 18;
      c.strokeStyle = '#000';
      c.strokeText(s, 0, 0);
      c.fillStyle = '#000';
      for (let i = 1; i < 12; i += 2) c.fillText(s, 0, i);
    } else {
      c.fillStyle = 'rgba(0,0,0,.55)';
      c.filter = 'blur(6px)';
      c.fillText(s, 3, 12);
      c.filter = 'none';
      for (let i = 9; i > 0; i--) {
        c.fillStyle = i > 6 ? '#000' : '#3a2806';
        c.fillText(s, 0, i);
      }
      c.lineJoin = 'round';
      c.strokeStyle = GOLD;
      c.lineWidth = 12;
      c.strokeText(s, 0, 0);
      c.strokeStyle = '#3a2806';
      c.lineWidth = 4.5;
      c.strokeText(s, 0, 0);
      const ch = c.createLinearGradient(0, -size * 0.78, 0, 4);
      ch.addColorStop(0, '#fff7d6');
      ch.addColorStop(0.42, '#ffd75e');
      ch.addColorStop(0.5, '#b07a10');
      ch.addColorStop(0.56, '#ffe48a');
      ch.addColorStop(1, '#fff2bf');
      c.fillStyle = ch;
      c.fillText(s, 0, 0);
    }
    c.restore();
  }
  c.restore();
}

const SEAL = { cx: 522, cy: 206, r: 46 };
function sealPath(c: CanvasRenderingContext2D, grow = 0) {
  c.beginPath();
  const n = 22;
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = (i % 2 ? SEAL.r - 4 : SEAL.r) + grow;
    c.lineTo(SEAL.cx + Math.cos(a) * r, SEAL.cy + Math.sin(a) * r);
  }
  c.closePath();
}
function sealText(c: CanvasRenderingContext2D, color: string) {
  c.save();
  c.translate(SEAL.cx, SEAL.cy);
  c.rotate(0.14);
  c.textAlign = 'center';
  c.fillStyle = color;
  c.font = `800 13px ${FONT_CAP}`;
  c.fillText('TOP PRIZE', 0, -13);
  c.font = `20px ${FONT_NUM}`;
  c.fillText('10,000×', 0, 10);
  c.font = `800 12px ${FONT_CAP}`;
  c.fillText('YOUR STAKE', 0, 27);
  c.restore();
}

// ------------------------------------------------------------------ the card
export interface PrintSpec {
  bars: number[];
  vault: { key: boolean; prize: number };
  stake: number;
  cur: string;
  odds: string;
  brand?: HTMLImageElement;
  seed: number;
}

export function printCard(k: HTMLCanvasElement, sc: number, p: PrintSpec) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  const rnd = prng(p.seed);
  void rnd;
  c.save();
  rr(c, 0, 0, W, H, 6);
  c.clip();
  // card stock: black, a gold burst behind the logo, security guilloche and weave
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, T.stock[0]);
  bg.addColorStop(0.28, T.stock[1]);
  bg.addColorStop(0.62, T.stock[2]);
  bg.addColorStop(1, T.stock[3]);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, 150);
  for (let i = 0; i < 36; i++) {
    c.rotate((Math.PI * 2) / 36);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-22, -620);
    c.lineTo(22, -620);
    c.closePath();
    c.fillStyle = T.ray[i % 2 ? 0 : 1];
    c.fill();
  }
  c.restore();
  const glow = c.createRadialGradient(W / 2, 150, 10, W / 2, 150, 330);
  glow.addColorStop(0, T.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, 520);
  guilloche(c, W / 2, 150, 300, 37, 82, 0.13, T.gu[0], 0.6);
  guilloche(c, W / 2, 150, 210, 23, 60, 0.1, T.gu[1], 0.6);
  for (let y = 420; y < H; y += 9) {
    c.beginPath();
    for (let x = -10; x <= W + 10; x += 6) c.lineTo(x, y + Math.sin(x / 38 + y / 50) * 4);
    c.strokeStyle = T.weave;
    c.lineWidth = 0.8;
    c.stroke();
  }

  // silver foil frame
  c.save();
  framePath(c, 0, 0, W, PERF_Y, 6, 9);
  const fr = c.createLinearGradient(0, 0, W, PERF_Y);
  fr.addColorStop(0, '#f2f5f7');
  fr.addColorStop(0.3, '#9aa6ae');
  fr.addColorStop(0.55, '#e9eef1');
  fr.addColorStop(0.8, '#8f9ba3');
  fr.addColorStop(1, '#eef2f4');
  c.fillStyle = fr;
  c.fill('evenodd');
  c.restore();

  // brand
  if (p.brand?.naturalWidth) {
    const bw2 = 74, bh = (bw2 * p.brand.naturalHeight) / p.brand.naturalWidth;
    c.save();
    rr(c, 20, 20, bw2 + 16, bh + 12, 8);
    c.fillStyle = '#fff';
    c.fill();
    c.filter = 'brightness(0) saturate(100%)';
    c.globalAlpha = 0.85;
    c.drawImage(p.brand, 28, 26, bw2, bh);
    c.restore();
  }
  logoText(c, 'base');
  // ribbon
  c.save();
  c.translate(W / 2 - 24, 222);
  c.rotate(-0.02);
  const rw = 300, rh = 36;
  c.fillStyle = T.ribbonEnd;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * (rw / 2 - 10), -rh / 2 + 8);
    c.lineTo(s * (rw / 2 + 26), -rh / 2 + 8);
    c.lineTo(s * (rw / 2 + 14), 4 + 8);
    c.lineTo(s * (rw / 2 + 26), rh / 2 + 8);
    c.lineTo(s * (rw / 2 - 10), rh / 2 + 8);
    c.closePath();
    c.fill();
  }
  rr(c, -rw / 2, -rh / 2, rw, rh, 6);
  c.fillStyle = T.ribbon;
  c.fill();
  c.textAlign = 'center';
  c.font = `24px ${FONT_NUM}`;
  c.fillStyle = T.ribbonInk;
  c.fillText('WIN UP TO 10,000×', 0, 9);
  c.restore();
  // seal
  c.save();
  sealPath(c, 3);
  c.fillStyle = T.seal;
  c.fill();
  c.restore();
  sealPath(c);
  c.fillStyle = '#d9dee2';
  c.fill();
  sealText(c, NAVY);

  // ---------------------------------------------------------------- panels
  const panel = (x: number, y: number, w: number, h: number, title: string) => {
    c.save();
    rr(c, x, y, w, h, 16);
    c.fillStyle = T.frame;
    c.fill();
    rr(c, x + 4, y + 4, w - 8, h - 8, 12);
    c.fillStyle = T.panel;
    c.fill();
    c.restore();
    c.save();
    c.font = `18px ${FONT_NUM}`;
    const tw = c.measureText(title).width + 30;
    rr(c, x + 16, y - 12, tw, 30, 9);
    c.fillStyle = T.tab;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = T.tabEdge;
    c.stroke();
    c.fillStyle = T.tabInk;
    c.fillText(title, x + 31, y + 10);
    c.restore();
  };
  panel(BAR_PANEL.x, BAR_PANEL.y, BAR_PANEL.w, BAR_PANEL.h, 'MATCH 3 TO WIN');
  panel(VAULT_PANEL.x, VAULT_PANEL.y, VAULT_PANEL.w, VAULT_PANEL.h, 'VAULT BONUS');
  c.save();
  c.fillStyle = T.ink;
  c.textAlign = 'left';
  keyIcon(c, VAULT_PANEL.x + 46, VAULT_PANEL.y + 62, 30, RED);
  c.font = `800 19px ${FONT_CAP}`;
  c.fillText('FIND A KEY,', VAULT_PANEL.x + 92, VAULT_PANEL.y + 56);
  c.fillText('WIN THE PRIZE', VAULT_PANEL.x + 92, VAULT_PANEL.y + 78);
  c.restore();

  // under the latex: the bars
  const A = areas();
  for (let i = 0; i < 9; i++) {
    const a = A[i]!.shape as Extract<Shape, { kind: 'rect' }>;
    c.save();
    rr(c, a.x, a.y, a.w, a.h, a.r);
    c.fillStyle = '#fff';
    c.fill();
    c.clip();
    goldBar(c, a.x + a.w / 2, a.y + a.h * 0.36, a.w * 0.72);
    c.fillStyle = T.ink;
    c.textAlign = 'center';
    c.font = `30px ${FONT_NUM}`;
    fitText(c, money(p.bars[i]! * p.stake, p.cur), a.x + a.w / 2, a.y + a.h - 16, a.w - 16);
    c.restore();
    c.save();
    rr(c, a.x + 0.5, a.y + 0.5, a.w - 1, a.h - 1, a.r);
    c.strokeStyle = 'rgba(28,20,7,.25)';
    c.stroke();
    c.restore();
  }
  // under the latex: the vault
  {
    const a = A[9]!.shape as Extract<Shape, { kind: 'rect' }>;
    c.save();
    rr(c, a.x, a.y, a.w, a.h, a.r);
    c.fillStyle = '#fff';
    c.fill();
    if (p.vault.key) keyIcon(c, a.x + 52, a.y + a.h / 2, 30, RED);
    else lockIcon(c, a.x + 46, a.y + a.h / 2 - 10, 36, '#6b7077');
    c.fillStyle = p.vault.key ? T.ink : '#6b7077';
    c.textAlign = 'center';
    c.font = `800 13px ${FONT_CAP}`;
    c.fillText(p.vault.key ? 'KEY' : 'LOCKED', a.x + 46, a.y + a.h - 8);
    c.font = `32px ${FONT_NUM}`;
    fitText(c, money(p.vault.prize * p.stake, p.cur), a.x + a.w / 2 + 40, a.y + a.h / 2 + 12, a.w - 110);
    c.restore();
  }

  // ---------------------------------------------------------------- rules and odds
  c.save();
  c.textAlign = 'left';
  c.fillStyle = T.foot;
  c.font = `800 17px ${FONT_CAP}`;
  c.fillText('Find 3 matching prizes on the bars to win that prize.', 30, 900);
  c.fillText('Find a KEY in the vault to win the prize shown.', 30, 920);
  rr(c, 30, 934, 232, 36, 18);
  c.fillStyle = T.pill;
  c.fill();
  c.fillStyle = T.pillInk;
  c.font = `19px ${FONT_NUM}`;
  c.textAlign = 'center';
  c.fillText('10 CHANCES TO WIN!', 146, 959);
  c.textAlign = 'right';
  c.font = `800 15px ${FONT_CAP}`;
  c.fillStyle = T.footDim;
  c.fillText('ODDS OF WINNING', W - 30, 945);
  c.font = `22px ${FONT_NUM}`;
  c.fillStyle = T.foot;
  c.fillText(`1 IN ${p.odds}`, W - 30, 969);
  c.restore();

  c.restore(); // card clip
  c.save();
  rr(c, 0.6, 0.6, W - 1.2, H - 1.2, 6);
  c.strokeStyle = 'rgba(255,255,255,.35)';
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
  punch(c);
}

/** the latex coating over the scratch areas */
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
    const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,.14)');
    c.fillStyle = g;
    c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    c.fillStyle = 'rgba(45,50,58,.5)';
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
    c.strokeStyle = 'rgba(40,44,50,.4)';
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  }
}

/** frame, logo face and seal in full foil; latent topographic lines on the red banner */
export function holoMask(sc: number, part: 'frame' | 'topoA' | 'topoB') {
  const k = canvas(W * sc, H * sc);
  const c = k.getContext('2d')!;
  if (part === 'frame') {
    c.setTransform(sc, 0, 0, sc, 0, 0);
    c.fillStyle = '#fff';
    framePath(c, 0, 0, W, PERF_Y, 6, 9);
    c.fill('evenodd');
    logoText(c, 'mask');
    sealPath(c);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    sealText(c, '#000');
    c.globalCompositeOperation = 'source-over';
    punch(c);
    return k;
  }
  contourInto(c, k.width, k.height, sc, part === 'topoA' ? 211 : 733, part === 'topoA' ? 200 : 140, part === 'topoA' ? 22 : 30);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const P of [BAR_PANEL, VAULT_PANEL]) {
    rr(c, P.x - 2, P.y - 14, P.w + 4, P.h + 16, 16);
    c.fill();
  }
  rr(c, 28, 932, 236, 40, 20);
  c.fill();
  rr(c, 18, 18, 104, 56, 10);
  c.fill();
  c.save();
  c.translate(W / 2 - 24, 222);
  c.rotate(-0.02);
  c.fillRect(-182, -22, 364, 50);
  c.restore();
  logoText(c, 'cut');
  sealPath(c, 4);
  c.fill();
  c.restore();
  punch(c);
  return k;
}
