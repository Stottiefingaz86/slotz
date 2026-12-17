/** skeletons: the shape of a page in soft shimmering blocks while its data loads */
export function skel(kind: 'account' | 'refer' | 'vip' | 'missions') {
  const b = (cls: string) => `<i class="sk ${cls}"></i>`;
  const rows = (n: number) => `<div class="sk-tbl">${Array.from({ length: n }, () => `<div class="sk-row">${b('sk-av')}${b('sk-l w40')}${b('sk-l w15')}${b('sk-l w12 r')}${b('sk-l w12 r')}</div>`).join('')}</div>`;
  const stats = `<div class="sk-stats">${b('sk-card')}${b('sk-card')}${b('sk-card')}${b('sk-card')}</div>`;
  if (kind === 'account') return `<div class="sk-wrap" aria-busy="true" aria-label="Loading"><div class="sk-tabs">${b('sk-pill')}${b('sk-pill')}${b('sk-pill')}${b('sk-pill')}</div>${stats}${rows(7)}</div>`;
  if (kind === 'refer') return `<div class="sk-wrap" aria-busy="true" aria-label="Loading">${b('sk-banner')}${stats}${b('sk-h')}${rows(5)}</div>`;
  if (kind === 'vip') return `<div class="sk-wrap" aria-busy="true" aria-label="Loading">${b('sk-banner tall')}<div class="sk-stats">${b('sk-card tall')}${b('sk-card tall')}${b('sk-card tall')}${b('sk-card tall')}</div>${b('sk-h')}<div class="sk-ladder">${Array.from({ length: 6 }, () => b('sk-tier')).join('')}</div></div>`;
  return `<div class="sk-wrap" aria-busy="true" aria-label="Loading">${b('sk-h')}<div class="sk-tix">${Array.from({ length: 6 }, () => b('sk-ticket')).join('')}${b('sk-ticket big')}</div></div>`;
}
