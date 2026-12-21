/**
 * A team's colour from its logo: the most common strong colour in the picture (not white, black or grey).
 * Used for teams we have no colours for (college mostly), so their glow and bars match their badge.
 * Reads 8-bit PNGs (RGB, RGBA, palette, grey), not interlaced; anything else gives null.
 */
/** zlib inflate with the platform's own DecompressionStream (Node 18+ and browsers), no Node imports */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate');
  const out = new Response(new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}
const u32 = (b: Uint8Array, o: number) => ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));

type Px = (i: number) => [number, number, number, number];

async function decodePng(b: Uint8Array): Promise<{ w: number; h: number; px: Px } | null> {
  if (b.length < 33 || u32(b, 0) !== 0x89504e47) return null;
  let off = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0;
  let pal: number[][] = [];
  let trns: number[] = [];
  const idat: Uint8Array[] = [];
  while (off + 8 <= b.length) {
    const len = u32(b, off), kind = ascii(b, off + 4, 4), d = b.subarray(off + 8, off + 8 + len);
    if (kind === 'IHDR') {
      w = u32(d, 0);
      h = u32(d, 4);
      depth = d[8]!;
      type = d[9]!;
      inter = d[12]!;
    } else if (kind === 'PLTE') pal = Array.from({ length: len / 3 }, (_, i) => [d[i * 3]!, d[i * 3 + 1]!, d[i * 3 + 2]!]);
    else if (kind === 'tRNS') trns = [...d];
    else if (kind === 'IDAT') idat.push(d);
    else if (kind === 'IEND') break;
    off += 12 + len;
  }
  const ch = type === 6 ? 4 : type === 2 ? 3 : type === 4 ? 2 : type === 0 || type === 3 ? 1 : 0;
  if (!w || !h || depth !== 8 || inter !== 0 || !ch || w * h > 4_000_000) return null;
  const all = new Uint8Array(idat.reduce((a, x) => a + x.length, 0));
  let at = 0;
  for (const x of idat) {
    all.set(x, at);
    at += x.length;
  }
  const raw = await inflate(all);
  const stride = w * ch;
  if (raw.length < h * (stride + 1)) return null;
  const out = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!;
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[y * stride + x - ch]! : 0;
      const up = y ? out[(y - 1) * stride + x]! : 0;
      const c = y && x >= ch ? out[(y - 1) * stride + x - ch]! : 0;
      let v = src[x]!;
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) {
        const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      out[y * stride + x] = v & 255;
    }
  }
  const px: Px = (i) => {
    const o = i * ch;
    if (type === 6) return [out[o]!, out[o + 1]!, out[o + 2]!, out[o + 3]!];
    if (type === 2) return [out[o]!, out[o + 1]!, out[o + 2]!, 255];
    if (type === 4) return [out[o]!, out[o]!, out[o]!, out[o + 1]!];
    if (type === 0) return [out[o]!, out[o]!, out[o]!, 255];
    const p = pal[out[o]!] ?? [0, 0, 0];
    return [p[0]!, p[1]!, p[2]!, trns[out[o]!] ?? 255];
  };
  return { w, h, px };
}

/** the logo's strongest common colour as #rrggbb, or null (a grey logo, or a picture we can't read) */
export async function logoColor(png: Uint8Array): Promise<string | null> {
  let img: Awaited<ReturnType<typeof decodePng>>;
  try {
    img = await decodePng(png);
  } catch {
    return null;
  }
  if (!img) return null;
  const bins = Array.from({ length: 24 }, () => ({ n: 0, r: 0, g: 0, b: 0 }));
  const step = Math.max(1, Math.floor((img.w * img.h) / 40_000));
  for (let i = 0; i < img.w * img.h; i += step) {
    const [r, g, b, a] = img.px(i);
    if (a < 200) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510;
    const s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
    if (s < 0.3 || l < 0.08 || l > 0.88) continue;
    let hue = 0;
    if (mx === r) hue = ((g - b) / (mx - mn) + 6) % 6;
    else if (mx === g) hue = (b - r) / (mx - mn) + 2;
    else hue = (r - g) / (mx - mn) + 4;
    const k = Math.floor((hue / 6) * 24) % 24;
    // stronger colours count for more, so a thin bright outline doesn't lose to a big dull fill
    const wgt = s;
    bins[k]!.n += wgt;
    bins[k]!.r += r * wgt;
    bins[k]!.g += g * wgt;
    bins[k]!.b += b * wgt;
  }
  const top = bins.reduce((a, x) => (x.n > a.n ? x : a));
  const total = bins.reduce((a, x) => a + x.n, 0);
  if (!top.n || top.n < total * 0.08) return null;
  const hex = (v: number) => Math.round(v / top.n).toString(16).padStart(2, '0');
  return `#${hex(top.r)}${hex(top.g)}${hex(top.b)}`;
}
