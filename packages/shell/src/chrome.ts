/**
 * GameChrome: the slots' top bar and menu for games that don't run on the slot engine
 * (scratch cards, originals). Same markup, styles and settings as the Shell, so every game
 * has the same header: [home | menu | sound] on the left, clock and balance on the right,
 * and one menu sheet with Paytable, Rules, Settings, History and Fairness.
 * The game supplies each tab's content; settings (sound, music, reduced motion) are shared
 * with the slots through the same stored keys.
 */
import { coin, icons } from './icons.js';
import { css } from './styles.js';

export type ChromeTab = 'paytable' | 'rules' | 'settings' | 'history' | 'fair';
export interface ChromeSettings {
  sound: boolean;
  music: boolean;
  reducedMotion: boolean;
}
export interface ChromeOptions {
  name: string;
  /** one line under the name in the menu, e.g. "RTP 92% · Max win 10,000×" */
  subtitle?: string;
  currency: string;
  onHome: () => void;
  /** tab contents (HTML); the game wires any controls in onRender */
  paytable: () => string;
  rules: () => string;
  history: () => string;
  fair: () => string;
  onRender?: (tab: ChromeTab, body: HTMLElement) => void;
  onSettings?: (s: ChromeSettings) => void;
  /** CSS token overrides applied after the shared styles */
  theme?: Record<string, string>;
}

const TABS: [ChromeTab, string, 'book' | 'info' | 'gear' | 'clock' | 'shield'][] = [
  ['paytable', 'Paytable', 'book'],
  ['rules', 'Rules', 'info'],
  ['settings', 'Settings', 'gear'],
  ['history', 'History', 'clock'],
  ['fair', 'Fairness', 'shield'],
];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(`sm.${k}`);
      return v === null ? d : (JSON.parse(v) as T);
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(`sm.${k}`, JSON.stringify(v));
    } catch {
      /* storage unavailable */
    }
  },
};

export class GameChrome {
  readonly root = document.createElement('div');
  private q = <T extends HTMLElement = HTMLElement>(sel: string) => this.root.querySelector(sel) as T;
  private tab: ChromeTab = 'paytable';
  private isOpen = false;
  readonly settings: ChromeSettings = {
    sound: store.get('sound', true),
    music: store.get('music', true),
    reducedMotion: store.get('reducedMotion', false),
  };
  private shown: number | null = null;
  private raf = 0;

  constructor(private o: ChromeOptions) {}

  private pegged() {
    return /^(USD|USDT|USDC)$/i.test(this.o.currency);
  }
  cash(x: number) {
    const n = x.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return this.pegged() ? `$${n}` : `${n}<small>${esc(this.o.currency)}</small>`;
  }

  mount() {
    if (!document.getElementById('sm-css')) {
      const style = document.createElement('style');
      style.id = 'sm-css';
      style.textContent = css;
      document.head.appendChild(style);
    }
    if (this.o.theme) for (const [k, v] of Object.entries(this.o.theme)) document.documentElement.style.setProperty(k, v);
    this.root.className = 'sm sm-chrome';
    this.root.innerHTML = `
      <div class="sm-top">
        <div class="sm-group sm-glass">
          <button class="sm-ib" data-c="home" aria-label="Home">${icons.home}</button><span class="sep"></span>
          <button class="sm-ib" data-c="menu" aria-label="Menu, paytable and rules">${icons.menu}</button><span class="sep"></span>
          <button class="sm-ib" data-c="sound" aria-label="Sound"></button>
        </div>
        <div class="sm-right">
          <span class="sm-clock sm-num" data-c-v="clock" aria-label="Time"></span>
          <div class="sm-balance sm-glass" role="status" aria-label="Balance">${this.pegged() ? '' : `<span class="coin" title="${esc(this.o.currency)}">${coin(this.o.currency)}</span>`}<b class="sm-num" data-c-v="balance">—</b></div>
        </div>
      </div>
      <div class="sm-scrim" data-c="close"></div>
      <section class="sm-sheet" data-c-sheet role="dialog" aria-label="Menu">
        <div class="grab"></div>
        <header><div><h2>${esc(this.o.name)}</h2>${this.o.subtitle ? `<div class="sub">${esc(this.o.subtitle)}</div>` : ''}</div><button class="sm-ib" data-c="close" aria-label="Close">${icons.close}</button></header>
        <nav class="sm-seg" role="tablist">${TABS.map(([t, label, icon]) => `<button class="sm-tab" role="tab" data-c-tab="${t}">${icons[icon]}<span>${label}</span></button>`).join('')}</nav>
        <div class="sm-body" data-c-v="tab"></div>
      </section>
      <div class="sm-toast sm-glass" role="status" aria-live="polite"></div>`;
    document.body.appendChild(this.root);
    this.root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-c],[data-c-tab]');
      if (!el) return;
      if (el.dataset.cTab) return this.openMenu(el.dataset.cTab as ChromeTab);
      const a = el.dataset.c!;
      if (a === 'home') this.o.onHome();
      else if (a === 'menu') this.openMenu();
      else if (a === 'sound') this.set('sound', !this.settings.sound);
      else if (a === 'close') this.close();
      else if (a.startsWith('set:')) this.set(a.slice(4) as keyof ChromeSettings, !this.settings[a.slice(4) as keyof ChromeSettings]);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.close();
    });
    this.apply();
    const clock = this.q('[data-c-v=clock]');
    const tick = () => {
      clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    tick();
  }

  get menuOpen() {
    return this.isOpen;
  }
  openMenu(tab: ChromeTab = this.tab) {
    this.tab = tab;
    this.isOpen = true;
    this.render();
    this.q('[data-c-sheet]').classList.add('open');
    this.q('.sm-scrim').classList.add('open');
  }
  close() {
    this.isOpen = false;
    this.q('[data-c-sheet]').classList.remove('open');
    this.q('.sm-scrim').classList.remove('open');
  }
  /** re-render the open tab (after the game's data changed) */
  render() {
    this.root.querySelectorAll<HTMLElement>('.sm-tab').forEach((el) => el.classList.toggle('on', el.dataset.cTab === this.tab));
    const body = this.q('[data-c-v=tab]');
    body.scrollTop = 0;
    body.innerHTML =
      this.tab === 'paytable' ? this.o.paytable() : this.tab === 'rules' ? this.o.rules() : this.tab === 'history' ? this.o.history() : this.tab === 'fair' ? this.o.fair() : this.settingsHtml();
    this.o.onRender?.(this.tab, body);
  }
  private settingsHtml() {
    const row = (k: keyof ChromeSettings, icon: keyof typeof icons, title: string, sub: string) =>
      `<div class="sm-row"><span class="ico">${icons[icon]}</span><span class="txt">${title}<small>${sub}</small></span><button class="sm-sw" role="switch" aria-checked="${this.settings[k]}" data-c="set:${k}" aria-label="${title}"></button></div>`;
    return `<h3>Audio</h3><div class="sm-list">${row('sound', 'soundOn', 'Sound effects', 'Scratching, reveals and wins')}${row('music', 'music', 'Music', 'Background soundtrack')}</div>
      <h3>Play</h3><div class="sm-list">${row('reducedMotion', 'motion', 'Reduced motion', 'Calmer effects')}</div>`;
  }
  private set(k: keyof ChromeSettings, v: boolean) {
    this.settings[k] = v;
    store.set(k, v);
    this.apply();
    if (this.isOpen && this.tab === 'settings') this.render();
  }
  private apply() {
    const b = this.q('[data-c=sound]');
    b.innerHTML = this.settings.sound ? icons.soundOn : icons.soundOff;
    b.setAttribute('aria-pressed', String(this.settings.sound));
    this.o.onSettings?.(this.settings);
  }

  /** balance in currency units; wins count up with the slots' green flash, stakes snap down */
  balance(v: number) {
    const el = this.q('[data-c-v=balance]');
    cancelAnimationFrame(this.raf);
    const from = this.shown;
    this.shown = v;
    if (from === null || v <= from) {
      el.innerHTML = this.cash(v);
      return;
    }
    const pill = this.q('.sm-balance');
    pill.classList.remove('up');
    void pill.offsetWidth;
    pill.classList.add('up');
    const t0 = performance.now();
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / 900);
      el.innerHTML = this.cash(from + (v - from) * (1 - Math.pow(1 - u, 3)));
      if (u < 1) this.raf = requestAnimationFrame(step);
    };
    step();
  }
  toast(msg: string) {
    const t = this.q('.sm-toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout((t as unknown as { _h: number })._h);
    (t as unknown as { _h: number })._h = window.setTimeout(() => t.classList.remove('show'), 2200);
  }
}
