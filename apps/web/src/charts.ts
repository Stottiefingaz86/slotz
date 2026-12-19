/**
 * Minimal SVG charts for the back office (dark surface).
 * Thin marks, 4px rounded data ends, recessive grid, one axis, hover tooltips.
 * Colours validated for the dark surface (#0f0f17): positive #9b7bff, negative #ff5c7a.
 */
const NS = 'http://www.w3.org/2000/svg';
export const C = { pos: '#9b7bff', neg: '#ff5c7a', ref: '#8b8aa3', grid: 'rgba(255,255,255,0.05)', axis: '#6b6b80' };

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

function niceTicks(min: number, max: number, n = 4) {
  // nothing to show yet (all equal): a plain 0–4 scale rather than quarter steps like 0.25 on a count
  if (min === max) max = min + 4;
  const span = max - min;
  const step0 = Math.pow(10, Math.floor(Math.log10(span / n)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * step0).find((s) => span / s <= n) ?? step0 * 10;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v / step) * step);
  return out;
}

function tooltip(host: HTMLElement) {
  let t = host.querySelector<HTMLElement>('.tt');
  if (!t) {
    t = document.createElement('div');
    t.className = 'tt';
    host.appendChild(t);
  }
  return {
    show(x: number, y: number, rows: { label: string; value: string; color?: string; dash?: boolean }[], title: string) {
      t!.replaceChildren();
      const h = document.createElement('div');
      h.className = 'tt-h';
      h.textContent = title;
      t!.appendChild(h);
      for (const r of rows) {
        const row = document.createElement('div');
        row.className = 'tt-r';
        const key = document.createElement('i');
        if (r.color) key.style.borderTop = `2px ${r.dash ? 'dashed' : 'solid'} ${r.color}`;
        const v = document.createElement('b');
        v.textContent = r.value;
        const l = document.createElement('span');
        l.textContent = r.label;
        row.append(key, v, l);
        t!.appendChild(row);
      }
      t!.style.opacity = '1';
      const w = host.clientWidth;
      const tw = t!.offsetWidth;
      t!.style.left = `${Math.min(w - tw - 4, Math.max(4, x + 14))}px`;
      t!.style.top = `${Math.max(0, y - 10)}px`;
    },
    hide() {
      t!.style.opacity = '0';
    },
  };
}

/**
 * Vertical bars around a zero baseline; negative values use the second pole.
 * Each bar is its own hover target (bigger than the painted mark).
 */
export function barChart(host: HTMLElement, data: { label: string; value: number; sub?: string }[], o: { fmt: (v: number) => string; axisFmt?: (v: number) => string; height?: number; name: string }) {
  const draw = () => {
    host.querySelector('svg')?.remove();
    const W = Math.max(280, host.clientWidth);
    const H = o.height ?? 220;
    const m = { l: 52, r: 8, t: 10, b: 24 };
    const vals = data.map((d) => d.value);
    const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals));
    const lo = ticks[0]!;
    const hi = ticks[ticks.length - 1]!;
    const y = (v: number) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo || 1));
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': o.name });
    for (const t of ticks) {
      el('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: t === 0 ? 'rgba(160,190,255,0.22)' : C.grid }, svg);
      const tx = el('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'ax' }, svg);
      tx.textContent = (o.axisFmt ?? o.fmt)(t);
    }
    const n = data.length;
    const slot = (W - m.l - m.r) / n;
    const bw = Math.max(2, Math.min(28, slot - 2));
    const tt = tooltip(host);
    data.forEach((d, i) => {
      const x = m.l + i * slot + (slot - bw) / 2;
      const y0 = y(0);
      const y1 = y(d.value);
      const top = Math.min(y0, y1);
      const h = Math.max(1, Math.abs(y1 - y0));
      const r = Math.min(4, bw / 2, h);
      const pos = d.value >= 0;
      // rounded only at the data end, square on the baseline
      const path = pos
        ? `M${x},${y0} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${y0} Z`
        : `M${x},${y0} V${top + h - r} Q${x},${top + h} ${x + r},${top + h} H${x + bw - r} Q${x + bw},${top + h} ${x + bw},${top + h - r} V${y0} Z`;
      const bar = el('path', { d: path, fill: pos ? C.pos : C.neg, class: 'bar' }, svg);
      const hit = el('rect', { x: m.l + i * slot, y: m.t, width: slot, height: H - m.t - m.b, fill: 'transparent', tabindex: 0 }, svg);
      const show = () => {
        bar.classList.add('hot');
        tt.show(m.l + i * slot + slot / 2, top, [{ label: o.name, value: o.fmt(d.value), color: pos ? C.pos : C.neg }, ...(d.sub ? [{ label: '', value: d.sub }] : [])], d.label);
      };
      const hide = () => {
        bar.classList.remove('hot');
        tt.hide();
      };
      hit.addEventListener('pointerenter', show);
      hit.addEventListener('focus', show);
      hit.addEventListener('pointerleave', hide);
      hit.addEventListener('blur', hide);
    });
    // sparse x labels
    const every = Math.ceil(n / Math.max(2, Math.floor((W - m.l) / 70)));
    data.forEach((d, i) => {
      // the last label always shows; a regular one too close to it is dropped so they never overlap
      if (i !== n - 1 && (i % every !== 0 || n - 1 - i < every * 0.6)) return;
      const t = el('text', { x: m.l + i * slot + slot / 2, y: H - 6, 'text-anchor': 'middle', class: 'ax' }, svg);
      t.textContent = d.label;
    });
    host.prepend(svg);
  };
  draw();
  new ResizeObserver(() => draw()).observe(host);
}

/** Lines over shared x labels, with a crosshair that snaps to the nearest x and lists every series. */
export function lineChart(host: HTMLElement, labels: string[], series: { name: string; values: (number | null)[]; color: string; dashed?: boolean }[], o: { fmt: (v: number) => string; height?: number; name: string; pad?: number }) {
  const draw = () => {
    host.querySelector('svg')?.remove();
    const W = Math.max(280, host.clientWidth);
    const H = o.height ?? 220;
    const m = { l: 52, r: 10, t: 12, b: 24 };
    const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
    const pad = o.pad ?? 0;
    const ticks = niceTicks(Math.min(...all) - pad, Math.max(...all) + pad);
    const lo = ticks[0]!;
    const hi = ticks[ticks.length - 1]!;
    const n = labels.length;
    const x = (i: number) => m.l + ((W - m.l - m.r) * i) / Math.max(1, n - 1);
    const y = (v: number) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo || 1));
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': o.name });
    for (const t of ticks) {
      el('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: C.grid }, svg);
      const tx = el('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'ax' }, svg);
      tx.textContent = o.fmt(t);
    }
    for (const s of series) {
      let d = '';
      s.values.forEach((v, i) => {
        if (v == null) return;
        d += `${d && s.values[i - 1] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      });
      el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(s.dashed ? { 'stroke-dasharray': '5 5' } : {}) }, svg);
    }
    const every = Math.ceil(n / Math.max(2, Math.floor((W - m.l) / 70)));
    labels.forEach((l, i) => {
      // the last label always shows; a regular one too close to it is dropped so they never overlap
      if (i !== n - 1 && (i % every !== 0 || n - 1 - i < every * 0.6)) return;
      const t = el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle', class: 'ax' }, svg);
      t.textContent = l;
    });
    const cross = el('line', { y1: m.t, y2: H - m.b, stroke: 'rgba(200,215,255,0.35)', opacity: 0 }, svg);
    const dots = series.map((s) => el('circle', { r: 4, fill: s.color, stroke: '#0f0f17', 'stroke-width': 2, opacity: 0 }, svg));
    const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
    const tt = tooltip(host);
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / (W - m.l - m.r)) * (n - 1))));
      cross.setAttribute('x1', String(x(i)));
      cross.setAttribute('x2', String(x(i)));
      cross.setAttribute('opacity', '1');
      series.forEach((s, k) => {
        const v = s.values[i];
        dots[k]!.setAttribute('opacity', v == null ? '0' : '1');
        if (v != null) {
          dots[k]!.setAttribute('cx', String(x(i)));
          dots[k]!.setAttribute('cy', String(y(v)));
        }
      });
      tt.show(x(i), m.t, series.map((s) => ({ label: s.name, value: s.values[i] == null ? '—' : o.fmt(s.values[i]!), color: s.color, dash: s.dashed })), labels[i]!);
    });
    hit.addEventListener('pointerleave', () => {
      cross.setAttribute('opacity', '0');
      dots.forEach((d) => d.setAttribute('opacity', '0'));
      tt.hide();
    });
    host.prepend(svg);
  };
  draw();
  new ResizeObserver(() => draw()).observe(host);
}
