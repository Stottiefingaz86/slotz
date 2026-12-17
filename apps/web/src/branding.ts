/**
 * Back office: Branding. The white-label look of the whole platform (lobby, back
 * office, games), and per-casino overrides for the games, with a live preview.
 */
import { BRAND_PRESETS, DEFAULT_BRAND, applyBrand, brandVars, contrast, resolveBrand, type Brand } from '../../../packages/platform/src/brand.js';
import type { Ctx } from './devmedia.js';
import { $, errMsg, esc, toast } from './ui.js';

type View = { platform: Brand; override: Partial<Brand> | null; resolved: Brand };

/** logos from the site root are shown relative to the back office */
const src = (s?: string) => (!s ? '' : /^(data:|https?:)/.test(s) ? s : `../${s}`);

/** Read an image file as a data URL, scaled down so it stays small (SVG kept as is). */
async function readImage(file: File, maxW: number): Promise<string> {
  if (!/^image\/(png|webp|svg\+xml|jpeg)$/.test(file.type)) throw new Error('Use a PNG, WebP, SVG or JPEG');
  const url = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
  if (file.type === 'image/svg+xml') return url;
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('Could not read the image'));
    i.src = url;
  });
  // trim transparent margins, then fit the width
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext('2d')!;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let [l, t, r, b] = [c.width, c.height, -1, -1];
  for (let y = 0; y < c.height; y += 2)
    for (let px = 0; px < c.width; px += 2)
      if (d[(y * c.width + px) * 4 + 3]! > 40) {
        if (px < l) l = px;
        if (px > r) r = px;
        if (y < t) t = y;
        if (y > b) b = y;
      }
  if (r < 0) [l, t, r, b] = [0, 0, c.width - 1, c.height - 1];
  const pad = Math.round(Math.max(r - l, b - t) * 0.03);
  [l, t, r, b] = [Math.max(0, l - pad), Math.max(0, t - pad), Math.min(c.width - 1, r + pad), Math.min(c.height - 1, b + pad)];
  const w = r - l + 1;
  const h = b - t + 1;
  const k = Math.min(1, maxW / w);
  const o = document.createElement('canvas');
  o.width = Math.round(w * k);
  o.height = Math.round(h * k);
  o.getContext('2d')!.drawImage(c, l, t, w, h, 0, 0, o.width, o.height);
  return o.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9);
}

let scope = 'platform';

export async function brandingPage(c: Ctx) {
  c.title('Branding');
  const ops = c.operators();
  const view = await c.call<View>('brand', { scope });
  const isPlatform = scope === 'platform';
  const edit = c.can('settings:write');
  // what the form edits: the full platform brand, or only the fields an operator overrides
  const draft: Partial<Brand> = isPlatform ? { ...view.resolved } : { ...(view.override ?? {}) };
  const base = view.platform;
  const dis = edit ? '' : 'disabled';

  c.page(`
    <div class="page-h"><p class="muted">Make the platform yours: name, logo and accent colour carry through the lobby, the back office and every game’s buttons, loading screen and free-spins counter. Each casino can have its own look in the games.</p>
      <select data-bscope aria-label="What to brand"><option value="platform" ${isPlatform ? 'selected' : ''}>Whole platform</option>${ops.map((o) => `<option value="${esc(o.id)}" ${o.id === scope ? 'selected' : ''}>Games for ${esc(o.name)}</option>`).join('')}</select></div>
    <section class="brand-grid">
      <form class="card form" data-bform>
        <div class="card-h"><h2>${isPlatform ? 'Platform brand' : `${esc(ops.find((o) => o.id === scope)?.name ?? scope)} in the games`}</h2>${isPlatform ? '' : '<span class="muted small">Empty fields use the platform brand</span>'}</div>
        <label>Name<input name="name" maxlength="40" value="${esc(draft.name ?? '')}" placeholder="${esc(base.name)}" ${dis}></label>
        <div class="logo-row">
          <div class="logo-field"><span>Logo <small>header, loading screens, Powered by</small></span>
            <div class="logo-drop" data-drop="logo"><img data-prev="logo" src="${esc(src(draft.logo ?? base.logo))}" alt=""><input type="file" accept="image/png,image/webp,image/svg+xml,image/jpeg" data-file="logo" ${dis}></div>
            ${isPlatform ? '' : draft.logo ? '<button type="button" class="lnk small" data-clear="logo">Use the platform logo</button>' : ''}</div>
          <div class="logo-field sm"><span>Lockup <small>tab icon, card backs, coins</small></span>
            <div class="logo-drop" data-drop="mark"><img data-prev="mark" src="${esc(src(draft.mark ?? base.mark ?? base.logo))}" alt=""><input type="file" accept="image/png,image/webp,image/svg+xml,image/jpeg" data-file="mark" ${dis}></div></div>
        </div>
        <label>Accent colour
          <div class="color-row"><input type="color" name="accentPick" value="${esc(draft.accent ?? base.accent)}" ${dis}><input name="accent" value="${esc(draft.accent ?? '')}" placeholder="${esc(base.accent)}" pattern="#[0-9a-fA-F]{6}" ${dis}></div>
        </label>
        <div class="presets">${BRAND_PRESETS.map((p) => `<button type="button" data-preset="${p.accent}" title="${p.name}" style="--c:${p.accent}" ${dis}><i></i>${p.name}</button>`).join('')}</div>
        <div class="trio2">
          <label>Light accent <small>text on dark</small><div class="color-row"><input type="color" name="accent2Pick" value="${esc(resolveBrand(draft, base).accent2!)}" ${dis}><input name="accent2" value="${esc(isPlatform ? '' : draft.accent2 ?? '')}" placeholder="auto" ${dis}></div></label>
          <label>Button text<select name="ink" ${dis}><option value="">Auto (best contrast)</option><option value="#ffffff" ${draft.ink === '#ffffff' && !isPlatform ? 'selected' : ''}>White</option><option value="#0d0c12" ${draft.ink === '#0d0c12' && !isPlatform ? 'selected' : ''}>Black</option></select></label>
        </div>
        <label class="switch"><input type="checkbox" name="poweredBy" ${(draft.poweredBy ?? base.poweredBy) ? 'checked' : ''} ${dis}><span>Show “Powered by” with the logo on game loading screens</span></label>
        <p class="contrast" data-contrast></p>
        ${edit ? `<div class="row-btns"><button class="btn gold sm">Save ${isPlatform ? 'brand' : 'override'}</button>${isPlatform ? '<button type="button" class="btn ghost sm" data-reset>Reset to Raw Casino</button>' : '<button type="button" class="btn ghost sm" data-reset>Clear override</button>'}</div>` : ''}
      </form>
      <div class="card brand-preview" data-preview>
        <div class="card-h"><h2>Preview</h2><span class="muted small">Updates as you edit</span></div>
        <div class="pv-lobby">
          <div class="pv-bar"><img data-pv-logo alt=""><span class="pv-search">Search <b data-pv-name></b></span><span class="pv-wallet"><b>$5,000.00</b><i>Wallet</i></span></div>
          <div class="pv-tiles"><span></span><span></span><span></span><span class="on"></span></div>
        </div>
        <div class="pv-row">
          <div class="pv-game">
            <div class="pv-boot"><b>CRASH</b><img data-pv-logo alt=""><small>Originals</small><div class="pv-barload"><i></i></div></div>
          </div>
          <div class="pv-controls">
            <button type="button" class="pv-cta">Place bet</button>
            <div class="pv-seg"><span class="on">Manual</span><span>Auto</span></div>
            <div class="pv-free"><em>FREE SPINS</em> 8 left · <span>won $3.00</span></div>
            <div class="pv-toggle"><i></i> Turbo</div>
            <div class="pv-powered"><span>Powered by</span><img data-pv-logo alt=""></div>
          </div>
        </div>
      </div>
    </section>`);

  const form = $<HTMLFormElement>('[data-bform]');
  const preview = $('[data-preview]');

  /** the brand as the form describes it right now */
  const current = (): Partial<Brand> => {
    const f = new FormData(form);
    const val = (k: string) => String(f.get(k) ?? '').trim();
    const out: Partial<Brand> = { ...draft };
    out.name = val('name') || (isPlatform ? base.name : undefined);
    out.accent = val('accent') || (isPlatform ? base.accent : undefined);
    out.accent2 = val('accent2') || undefined;
    out.ink = val('ink') || undefined;
    out.poweredBy = form.querySelector<HTMLInputElement>('[name=poweredBy]')!.checked;
    if (!isPlatform && out.poweredBy === base.poweredBy && draft.poweredBy === undefined) delete out.poweredBy;
    return out;
  };

  const paint = () => {
    const b = resolveBrand(current(), base);
    for (const [k, v] of Object.entries(brandVars(b))) preview.style.setProperty(k, v);
    preview.querySelectorAll<HTMLImageElement>('[data-pv-logo]').forEach((i) => (i.src = src(b.logo)));
    preview.querySelectorAll<HTMLImageElement>('[data-pv-mark]').forEach((i) => (i.src = src(b.mark ?? b.logo)));
    preview.querySelector('[data-pv-name]')!.textContent = b.name;
    preview.querySelector<HTMLElement>('.pv-powered')!.style.display = b.poweredBy ? '' : 'none';
    const ratio = contrast(b.accent, b.ink!);
    const dark = contrast(b.accent2!, '#0f0f17');
    const ok = ratio >= 4.5 && dark >= 4.5;
    $('[data-contrast]').innerHTML = `<span class="${ok ? 'ok' : 'warn'}">${ok ? '✓' : '!'}</span> Button text ${ratio.toFixed(1)}:1 · light accent on dark ${dark.toFixed(1)}:1 ${ok ? '<span class="muted">readable</span>' : '<span class="muted">aim for 4.5:1 or more on both</span>'}`;
    const pick = form.querySelector<HTMLInputElement>('[name=accent2Pick]')!;
    if (!String(new FormData(form).get('accent2') ?? '')) pick.value = b.accent2!;
  };

  form.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'accentPick') form.querySelector<HTMLInputElement>('[name=accent]')!.value = t.value;
    if (t.name === 'accent2Pick') form.querySelector<HTMLInputElement>('[name=accent2]')!.value = t.value;
    if (t.name === 'accent' && /^#[0-9a-f]{6}$/i.test(t.value)) form.querySelector<HTMLInputElement>('[name=accentPick]')!.value = t.value;
    paint();
  });
  form.addEventListener('change', async (e) => {
    const t = e.target as HTMLInputElement;
    const k = t.dataset.file as 'logo' | 'mark' | undefined;
    if (!k || !t.files?.[0]) return paint();
    try {
      draft[k] = await readImage(t.files[0], k === 'logo' ? 900 : 256);
      form.querySelector<HTMLImageElement>(`[data-prev=${k}]`)!.src = draft[k]!;
      paint();
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  form.addEventListener('click', (e) => {
    const p = (e.target as HTMLElement).closest<HTMLElement>('[data-preset]');
    if (p) {
      form.querySelector<HTMLInputElement>('[name=accent]')!.value = p.dataset.preset!;
      form.querySelector<HTMLInputElement>('[name=accentPick]')!.value = p.dataset.preset!;
      form.querySelector<HTMLInputElement>('[name=accent2]')!.value = '';
      paint();
    }
    const clr = (e.target as HTMLElement).closest<HTMLElement>('[data-clear]');
    if (clr) {
      delete draft[clr.dataset.clear as 'logo'];
      form.querySelector<HTMLImageElement>(`[data-prev=${clr.dataset.clear}]`)!.src = src(base.logo);
      clr.remove();
      paint();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const saved = await c.call<Brand>('updateBrand', { scope, brand: current() });
      if (isPlatform) applyBrand(saved, '../');
      toast(isPlatform ? 'Brand saved: the lobby and games take it on their next load' : 'Saved: games for this casino use it from their next launch', 'ok');
      void brandingPage(c);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-reset]')?.addEventListener('click', async () => {
    try {
      const saved = await c.call<Brand>('updateBrand', { scope, brand: isPlatform ? DEFAULT_BRAND : {} });
      if (isPlatform) applyBrand(saved, '../');
      toast(isPlatform ? 'Back to Raw Casino' : 'Override cleared', 'ok');
      void brandingPage(c);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  $('[data-bscope]').addEventListener('change', (e) => {
    scope = (e.target as HTMLSelectElement).value;
    void brandingPage(c);
  });
  paint();
}
