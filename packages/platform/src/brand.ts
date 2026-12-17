/**
 * White-label branding: one name, logo and accent colour that the lobby, the back
 * office and the games all take. The platform has one brand; each operator can
 * override it for the games launched on its casino.
 *
 * Pages apply the cached brand from a tiny inline script in their <head> before
 * anything paints (no flash of the default logo), then refresh it from the server.
 */
import { PlatformError } from './types.js';

export interface Brand {
  /** shown in titles, alt text and the lobby ("Search Raw Studio") */
  name: string;
  /** wide logo for light-on-dark use: a site-root path (brand/x.png) or a data: URL */
  logo: string;
  /** small square mark (favicon-like, card backs); falls back to the logo */
  mark?: string;
  /** main accent: buttons, toggles, highlights */
  accent: string;
  /** lighter accent for text on dark (derived from accent when missing) */
  accent2?: string;
  /** text on accent buttons (black or white, chosen for contrast when missing) */
  ink?: string;
  /** show "Powered by <logo>" on game loading screens */
  poweredBy: boolean;
}

export const DEFAULT_BRAND: Brand = { name: 'Raw Casino', logo: 'brand/raw-casino-logo.png', mark: 'brand/raw-casino-rc.png', accent: '#8500fd', accent2: '#bc73fe', ink: '#ffffff', poweredBy: true };

/** Ready-made accents for the branding page (no yellow or gold) */
export const BRAND_PRESETS: { name: string; accent: string }[] = [
  { name: 'Violet', accent: '#7c5cff' },
  { name: 'Orchid', accent: '#9333ea' },
  { name: 'Emerald', accent: '#10b981' },
  { name: 'Ocean', accent: '#2f7bff' },
  { name: 'Crimson', accent: '#ef4466' },
  { name: 'Tangerine', accent: '#ff7a1a' },
  { name: 'Teal', accent: '#14b8a6' },
  { name: 'Rose', accent: '#ec4899' },
];

// ------------------------------------------------------------------ colour maths

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const hex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, t: number) => hex(rgb(a).map((v, i) => v + (rgb(b)[i]! - v) * t));

/** WCAG relative luminance */
function lum(h: string) {
  const [r, g, b] = rgb(h).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** Fill in derived colours: a lighter tint for text on dark, and black or white button text. */
export function resolveBrand(b: Partial<Brand> | undefined, base: Brand = DEFAULT_BRAND): Brand {
  const out: Brand = { ...base, ...Object.fromEntries(Object.entries(b ?? {}).filter(([, v]) => v !== undefined && v !== '')) } as Brand;
  const accent = HEX.test(out.accent) ? out.accent.toLowerCase() : base.accent;
  // a colour changed without its derived ones re-derives them
  const derived = b?.accent && b.accent !== base.accent;
  out.accent = accent;
  out.accent2 = b?.accent2 && HEX.test(b.accent2) ? b.accent2 : derived || !out.accent2 ? mix(accent, '#ffffff', 0.45) : out.accent2;
  out.ink = b?.ink && HEX.test(b.ink) ? b.ink : derived || !out.ink ? (contrast(accent, '#ffffff') >= 3 ? '#ffffff' : '#0d0c12') : out.ink;
  return out;
}

/** The CSS custom properties every page and game reads. */
export function brandVars(b: Brand): Record<string, string> {
  const r = resolveBrand(b);
  return {
    '--brand': r.accent,
    '--brand-2': r.accent2!,
    '--brand-ink': r.ink!,
    '--brand-rgb': rgb(r.accent).join(', '),
    '--brand-hi': mix(r.accent, '#ffffff', 0.12),
    '--brand-lo': mix(r.accent, '#000000', 0.14),
    '--brand-deep': mix(r.accent, '#0d0c12', 0.6),
  };
}

/** Check a brand (or an operator's override) before it is saved. */
export function validateBrand(b: Partial<Brand>, partial = false): Partial<Brand> {
  const out: Partial<Brand> = {};
  if (b.name !== undefined) {
    const n = String(b.name).trim();
    if (!partial && !n) throw new PlatformError('BAD_REQUEST', 'brand name is required');
    if (n.length > 40) throw new PlatformError('BAD_REQUEST', 'brand name: 40 characters at most');
    if (n) out.name = n;
  }
  for (const k of ['logo', 'mark'] as const) {
    const v = b[k];
    if (v === undefined || v === '') continue;
    const s = String(v);
    const ok = /^data:image\/(png|webp|svg\+xml|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s) || /^brand\/[\w.-]+\.(png|webp|svg|jpg)$/.test(s);
    if (!ok) throw new PlatformError('BAD_REQUEST', `${k}: a PNG, WebP, SVG or JPEG image`);
    if (s.length > 700_000) throw new PlatformError('BAD_REQUEST', `${k}: keep it under 500 KB`);
    out[k] = s;
  }
  for (const k of ['accent', 'accent2', 'ink'] as const) {
    const v = b[k];
    if (v === undefined || v === '') continue;
    if (!HEX.test(String(v))) throw new PlatformError('BAD_REQUEST', `${k}: a colour like #9333ea`);
    out[k] = String(v).toLowerCase();
  }
  if (b.poweredBy !== undefined) out.poweredBy = !!b.poweredBy;
  if (!partial && !out.accent) throw new PlatformError('BAD_REQUEST', 'accent colour is required');
  return out;
}

// ------------------------------------------------------------------ applying it in a page

/** localStorage keys: the platform brand, and the one games were last launched with */
export const BRAND_KEY = 'sz.brand';
export const GAME_BRAND_KEY = 'sz.brand.game';

const abs = (src: string | undefined, root: string) => (!src ? undefined : /^(data:|https?:)/.test(src) ? src : new URL(src, root).href);

/**
 * Apply a brand to this page now and remember it for the next load.
 * `root` is the site root relative to this page ('./', '../', '../../').
 */
export function applyBrand(b: Brand, root: string, scope: 'site' | 'game' = 'site') {
  if (typeof document === 'undefined') return;
  const r = resolveBrand(b);
  const siteRoot = new URL(root, document.baseURI).href;
  const cached = { name: r.name, logo: abs(r.logo, siteRoot), mark: abs(r.mark ?? r.logo, siteRoot), poweredBy: r.poweredBy, vars: brandVars(r) };
  try {
    localStorage.setItem(scope === 'game' ? GAME_BRAND_KEY : BRAND_KEY, JSON.stringify(cached));
  } catch {
    /* storage blocked: the page still updates */
  }
  const st = document.documentElement.style;
  for (const [k, v] of Object.entries(cached.vars)) st.setProperty(k, v);
  document.documentElement.classList.toggle('no-powered', !r.poweredBy);
  document.querySelectorAll<HTMLImageElement>('img[data-brand-logo]').forEach((img) => {
    const src = img.dataset.brandLogo === 'mark' ? cached.mark : cached.logo;
    if (src && img.src !== src) img.src = src;
    img.alt = r.name;
  });
  document.querySelectorAll<HTMLElement>('[data-brand-name]').forEach((el) => (el.textContent = r.name));
  // the tab icon is the brand mark
  let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!icon) {
    icon = document.createElement('link');
    icon.rel = 'icon';
    document.head.appendChild(icon);
  }
  if (cached.mark) icon.href = cached.mark;
  if (document.title.includes('Slotzi') && r.name !== 'Slotzi') document.title = document.title.replaceAll('Slotzi', r.name);
}

/**
 * The inline <head> script every page carries (kept in sync by tools/platform/brand-head.ts):
 * paints the cached brand before first paint and swaps logos as the page is parsed.
 */
/** `fallback` is the build-time default brand (already resolved for this page), used until the RGS has sent one */
export const BRAND_HEAD_SCRIPT = (keys: string[], fallback?: { vars: Record<string, string>; name: string; logo: string; mark?: string; poweredBy: boolean }) =>
  `<script data-brand-head>(function(){try{var b=null,k=${JSON.stringify(keys)};for(var i=0;i<k.length&&!b;i++)b=JSON.parse(localStorage.getItem(k[i])||'null');b=b||${fallback ? JSON.stringify(fallback) : 'null'};if(!b)return;window.__brand=b;var d=document.documentElement;for(var v in b.vars)d.style.setProperty(v,b.vars[v]);if(!b.poweredBy)d.classList.add('no-powered');if(b.name&&document.title)document.title=document.title.split('Slotzi').join(b.name);var sw=function(n){if(!n.querySelectorAll)return;var l=[].slice.call(n.querySelectorAll('img[data-brand-logo]'));if(n.matches&&n.matches('img[data-brand-logo]'))l.push(n);l.forEach(function(m){var s=m.getAttribute('data-brand-logo')==='mark'?b.mark:b.logo;if(s&&m.getAttribute('src')!==s){m.setAttribute('src',s);m.alt=b.name}})};new MutationObserver(function(r){r.forEach(function(x){x.addedNodes.forEach(sw)})}).observe(d,{childList:true,subtree:true});document.addEventListener('DOMContentLoaded',function(){sw(document);var ic=document.querySelector('link[rel=icon]');if(!ic){ic=document.createElement('link');ic.rel='icon';document.head.appendChild(ic)}if(b.mark)ic.href=b.mark})}catch(e){}})()</script>`;

/** the lockup the page head applied (cached brand, or the build default) */
export const brandMarkUrl = () => (typeof window === 'undefined' ? undefined : (window as { __brand?: { mark?: string } }).__brand?.mark);

/**
 * The brand lockup struck in gold, for coins and chips: the mark's shape filled with a gold
 * face, a light upper-left edge and a dark lower-right edge, like the original coin glyph.
 * Falls back to `fallback` (the stock glyph) when there is no mark or it will not load.
 */
export async function goldMark(fallback: string, src = brandMarkUrl()): Promise<HTMLImageElement> {
  const load = (s: string) =>
    new Promise<HTMLImageElement>((res) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => res(i);
      i.src = s;
    });
  if (!src) return load(fallback);
  const m = await load(src);
  if (!m.naturalWidth) return load(fallback);
  // trim the mark to its ink
  const S = 256;
  const k = S / Math.max(m.naturalWidth, m.naturalHeight);
  const c0 = document.createElement('canvas');
  c0.width = Math.round(m.naturalWidth * k);
  c0.height = Math.round(m.naturalHeight * k);
  const x0 = c0.getContext('2d', { willReadFrequently: true })!;
  x0.drawImage(m, 0, 0, c0.width, c0.height);
  const d = x0.getImageData(0, 0, c0.width, c0.height).data;
  let [l, t, r, b] = [c0.width, c0.height, -1, -1];
  for (let y = 0; y < c0.height; y++)
    for (let x = 0; x < c0.width; x++)
      if (d[(y * c0.width + x) * 4 + 3]! > 30) {
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
  if (r < 0) return load(fallback);
  const w = r - l + 1;
  const h = b - t + 1;
  const e = Math.max(2, Math.round(Math.max(w, h) * 0.022)); // edge depth
  const out = document.createElement('canvas');
  out.width = w + e * 3;
  out.height = h + e * 3;
  const x = out.getContext('2d')!;
  /** the mark's silhouette filled with `fill`, at offset dx,dy */
  const layer = (fill: string | CanvasGradient, dx: number, dy: number) => {
    const c = document.createElement('canvas');
    c.width = out.width;
    c.height = out.height;
    const g = c.getContext('2d')!;
    g.drawImage(c0, l, t, w, h, e + dx, e + dy, w, h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = fill;
    g.fillRect(0, 0, c.width, c.height);
    x.drawImage(c, 0, 0);
  };
  layer('#7a4a0e', e, e * 1.3); // the struck edge, lower right
  layer('#ffe3a3', -e * 0.45, -e * 0.45); // the lit rim, upper left
  const face = x.createLinearGradient(0, e, 0, e + h);
  face.addColorStop(0, '#f0b440');
  face.addColorStop(0.55, '#de9a22');
  face.addColorStop(1, '#c97f14');
  layer(face, 0, 0);
  return load(out.toDataURL('image/png'));
}
