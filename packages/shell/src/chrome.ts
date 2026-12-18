/**
 * GameChrome: the slots' top bar and menu for games that don't run on the slot engine
 * (scratch cards, originals). Same markup, styles and settings as the Shell, so every game
 * has the same header: [home | menu | sound] on the left, balance on the right,
 * and one menu sheet with Paytable, Rules, Settings, History and Fairness.
 * The game supplies each tab's content; settings (sound, music, reduced motion) are shared
 * with the slots through the same stored keys.
 */
import { chainScroll } from './scrollChain.js';
import { sfx } from './sfx.js';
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
  /** false for a game with no sound: no sound button, no Audio settings */
  audio?: boolean;
  /** the Sound effects line under Settings (default: scratch cards') */
  soundSub?: string;
  /** the slots' bottom bar: bet pill, turbo, spin, autoplay */
  bar?: ChromeBar;
  /** put the top bar inside this element (a game's own frame) instead of floating over the page */
  inline?: HTMLElement;
}
export interface ChromeBar {
  /** bet levels in currency units */
  bets: number[];
  betIndex: number;
  onBet: (index: number) => void;
  onSpin: () => void;
  onTurbo?: () => void;
  /** autoplay: start with this many rounds (Infinity = until stopped) */
  onAuto: (rounds: number) => void;
  onStopAuto: () => void;
  autoLabel?: string;
  /** the play button's icon and label, when the game isn't a spin (a scratch card buys a ticket) */
  playIcon?: string;
  playLabel?: string;
}
/** what the spin button shows */
export type SpinState = { icon: 'spin' | 'reveal'; busy?: boolean; autoLeft?: number | null; disabled?: boolean };
/** a ticket with notched sides and a tear line: buy a scratch card */
export const TICKET_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 6h16v3.2a2.8 2.8 0 0 0 0 5.6V18H4v-3.2a2.8 2.8 0 0 0 0-5.6z"/><path d="M14.5 7.5v1.6M14.5 11.2v1.6M14.5 14.9v1.6" stroke-linecap="round"/></svg>';
const REVEAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 14l5-5M7 18l9-9M12 19l6-6"/></svg>';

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
  private q = <T extends HTMLElement = HTMLElement>(sel: string) => (this.root.querySelector(sel) ?? this.o.inline?.querySelector(sel)) as T;
  private tab: ChromeTab = 'paytable';
  private isOpen = false;
  readonly settings: ChromeSettings = {
    sound: store.get('sound', true),
    music: store.get('music', true),
    reducedMotion: store.get('reducedMotion', false),
  };
  private shown: number | null = null;
  private locked = false;
  private autoLeft: number | null = null;
  private autoPick = 25;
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
    this.root.className = `sm sm-chrome${this.o.audio === false ? ' noaudio' : ''}`;
    this.root.innerHTML = `
      <div class="sm-top">
        <div class="sm-group sm-glass">
          ${window.parent !== window ? '' : `<button class="sm-ib" data-c="home" aria-label="Home">${icons.home}</button><span class="sep"></span>`}
          <button class="sm-ib" data-c="menu" aria-label="Menu, paytable and rules">${icons.menu}</button><span class="sep"></span>
          <button class="sm-ib" data-c="sound" aria-label="Sound"></button>
        </div>
        <div class="sm-right">
          <div class="sm-balance sm-glass" role="status" aria-label="Balance">${this.pegged() ? '' : `<span class="coin" title="${esc(this.o.currency)}">${coin(this.o.currency)}</span>`}<b class="sm-num" data-c-v="balance">—</b></div>
        </div>
      </div>
      ${this.o.bar ? `<div class="sm-bar"><div class="sm-bar-in nobuy">
        <div class="sm-pill sm-bet sm-glass bet">
          <button class="sm-step" data-c="betDown" aria-label="Lower bet">${icons.minus}</button>
          <button class="t" data-c="bet" aria-label="Choose bet"><span class="sm-label">Bet</span><b class="sm-num" data-c-v="bet">—</b></button>
          <button class="sm-step" data-c="betUp" aria-label="Raise bet">${icons.plus}</button>
        </div>
        <div class="sm-ctrls">
          <button class="sm-round sm-glass" data-c="turbo" aria-label="Speed">${icons.bolt}<span class="lvl"><i></i><i></i></span></button>
          <button class="sm-spin" data-c="spin" aria-label="${esc(this.o.bar?.playLabel ?? 'Play')}">${this.o.bar?.playIcon ?? icons.spin}</button>
          <button class="sm-round sm-glass" data-c="auto" aria-label="Autoplay">${icons.auto}</button>
        </div>
      </div></div>` : ''}
      <div class="sm-scrim" data-c="close"></div>
      <section class="sm-sheet small" data-c-small="bet" role="dialog" aria-label="Bet">
        <div class="grab"></div>
        <header><div><h2>Bet</h2><div class="sub">Per card</div></div><button class="sm-ib" data-c="close" aria-label="Close">${icons.close}</button></header>
        <div class="sm-body">
          <div class="sm-betnow"><button class="sm-step" data-c="betDown" aria-label="Lower bet">${icons.minus}</button><div class="v"><span class="sm-label">Current bet</span><b class="sm-num" data-c-v="betNow"></b></div><button class="sm-step" data-c="betUp" aria-label="Raise bet">${icons.plus}</button></div>
          <div class="sm-chips" data-c-v="bets"></div>
          <button class="sm-cta" data-c="close">Done</button>
        </div>
      </section>
      <section class="sm-sheet small" data-c-small="auto" role="dialog" aria-label="Autoplay">
        <div class="grab"></div>
        <header><div><h2>Autoplay</h2><div class="sub">Stops when you tap the button again</div></div><button class="sm-ib" data-c="close" aria-label="Close">${icons.close}</button></header>
        <div class="sm-body"><h3>${esc(this.o.bar?.autoLabel ?? 'Rounds')}</h3><div class="sm-chips seg" data-c-v="autoChips"></div><button class="sm-cta" data-c="autoStart">Start autoplay</button></div>
      </section>
      <section class="sm-sheet" data-c-sheet role="dialog" aria-label="Menu">
        <div class="grab"></div>
        <header><div><h2>${esc(this.o.name)}</h2>${this.o.subtitle ? `<div class="sub">${esc(this.o.subtitle)}</div>` : ''}</div><button class="sm-ib" data-c="close" aria-label="Close">${icons.close}</button></header>
        <nav class="sm-seg" role="tablist">${TABS.map(([t, label, icon]) => `<button class="sm-tab" role="tab" data-c-tab="${t}">${icons[icon]}<span>${label}</span></button>`).join('')}</nav>
        <div class="sm-body" data-c-v="tab"></div>
      </section>
      <div class="sm-toast sm-glass" role="status" aria-live="polite"></div>`;
    document.documentElement.classList.toggle('sm-emb', window.parent !== window);
    chainScroll((t) => !!t.closest('.card, canvas'));
    document.body.appendChild(this.root);
    if (this.o.inline) {
      const top = this.q('.sm-top');
      top.classList.add('sm-inline', 'sm');
      this.o.inline.appendChild(top);
      // its buttons live outside the root now: route their clicks through it
      top.addEventListener('click', (e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
        if (!el) return;
        e.stopPropagation();
        this.root.dispatchEvent(new CustomEvent('chrome-click', { detail: el }));
      });
    }
    const onClick = (el: HTMLElement | null) => {
      if (!el) return;
      if (el.dataset.cTab) return this.openMenu(el.dataset.cTab as ChromeTab);
      const a = el.dataset.c!;
      const bar = this.o.bar;
      if (bar && a === 'spin') return this.autoLeft !== null ? bar.onStopAuto() : bar.onSpin();
      if (bar && (a === 'betUp' || a === 'betDown')) {
        if (this.locked || this.freeBet !== undefined) return;
        const i = Math.max(0, Math.min(bar.bets.length - 1, bar.betIndex + (a === 'betUp' ? 1 : -1)));
        return this.pickBet(i);
      }
      if (bar && a === 'bet') return this.locked || this.freeBet !== undefined ? undefined : this.small('bet');
      if (bar && a.startsWith('betAt:') && this.freeBet === undefined) return this.pickBet(Number(a.slice(6)));
      if (bar && a === 'turbo') return bar.onTurbo?.();
      if (bar && a === 'auto') return this.autoLeft !== null ? bar.onStopAuto() : this.locked ? undefined : this.small('auto');
      if (bar && a.startsWith('autoN:')) {
        this.autoPick = a.slice(6) === 'inf' ? Infinity : Number(a.slice(6));
        return this.renderAuto();
      }
      if (bar && a === 'autoStart') {
        this.close();
        return bar.onAuto(this.autoPick);
      }
      if (a === 'home') this.o.onHome();
      else if (a === 'menu') this.openMenu();
      else if (a === 'sound') this.mute();
      else if (a === 'close') this.close();
      else if (a.startsWith('set:')) this.set(a.slice(4) as keyof ChromeSettings, !this.settings[a.slice(4) as keyof ChromeSettings]);
    };
    this.root.addEventListener('click', (e) => onClick((e.target as HTMLElement).closest<HTMLElement>('[data-c],[data-c-tab]')));
    this.root.addEventListener('chrome-click', (e) => onClick((e as CustomEvent<HTMLElement>).detail));
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.close();
    });
    this.apply();
    if (this.o.bar) this.setBet(this.o.bar.betIndex);
  }

  get menuOpen() {
    return this.isOpen || !!this.root.querySelector('[data-c-small].open');
  }
  private small(which: 'bet' | 'auto') {
    if (!this.anyOpen()) sfx.play('panel_open');
    this.close(true);
    if (which === 'bet') this.renderBets();
    else this.renderAuto();
    this.q(`[data-c-small=${which}]`).classList.add('open');
    this.q('.sm-scrim').classList.add('open');
  }
  private pickBet(i: number) {
    const bar = this.o.bar!;
    if (i !== bar.betIndex) sfx.bet(i > bar.betIndex, i / Math.max(1, bar.bets.length - 1));
    bar.betIndex = i;
    bar.onBet(i);
    this.setBet(i);
    if (this.q('[data-c-small=bet]').classList.contains('open')) this.renderBets();
  }
  private renderBets() {
    const bar = this.o.bar!;
    this.q('[data-c-v=betNow]').innerHTML = this.cash(bar.bets[bar.betIndex]!);
    this.q('[data-c-v=bets]').innerHTML = bar.bets.map((b, i) => `<button class="sm-chip ${i === bar.betIndex ? 'on' : ''}" data-c="betAt:${i}">${this.pegged() ? '$' : ''}${b.toFixed(2)}</button>`).join('');
  }
  private renderAuto() {
    this.q('[data-c-v=autoChips]').innerHTML = [10, 25, 50, 100, 500, Infinity]
      .map((n) => `<button class="sm-chip ${this.autoPick === n ? 'on' : ''}" data-c="autoN:${n === Infinity ? 'inf' : n}">${n === Infinity ? '∞' : n}</button>`)
      .join('');
  }
  /** show the chosen bet */
  setBet(i: number) {
    const bar = this.o.bar;
    if (!bar) return;
    bar.betIndex = i;
    this.q('[data-c-v=bet]').innerHTML = this.cash(bar.bets[i]!);
  }
  /** operator free spins: the bet shows the grant's bet and is locked until they're used (undefined: back to normal) */
  setFreeBet(x?: number) {
    this.freeBet = x;
    const bar = this.o.bar;
    if (bar) this.q('[data-c-v=bet]').innerHTML = this.cash(x ?? bar.bets[bar.betIndex]!);
    this.setLocked(this.locked);
  }
  private freeBet?: number;
  /** bet and autoplay can't change while a round is in play */
  setLocked(on: boolean) {
    this.locked = on;
    const lock = on || this.freeBet !== undefined;
    this.root.querySelectorAll<HTMLButtonElement>('[data-c=betUp],[data-c=betDown],[data-c=bet]').forEach((b) => (b.disabled = lock));
  }
  /** turbo level 0, 1 or 2: lights the dots */
  setTurbo(level: number) {
    const b = this.q('[data-c=turbo]');
    b.classList.toggle('on', level > 0);
    b.querySelectorAll('.lvl i').forEach((d, i) => d.classList.toggle('f', i < level));
  }
  /** the spin button: icon, busy ring, autoplay count */
  setSpin(st: SpinState) {
    const b = this.q<HTMLButtonElement>('[data-c=spin]');
    this.autoLeft = st.autoLeft ?? null;
    b.classList.toggle('busy', !!st.busy);
    b.classList.toggle('auto', this.autoLeft !== null);
    b.disabled = !!st.disabled;
    b.innerHTML = this.autoLeft !== null ? `${icons.stop}<span class="count">${this.autoLeft === Infinity ? '∞' : this.autoLeft}</span>` : st.icon === 'reveal' ? REVEAL_ICON : this.o.bar?.playIcon ?? icons.spin;
    b.setAttribute('aria-label', this.autoLeft !== null ? 'Stop autoplay' : st.icon === 'reveal' ? 'Reveal all' : this.o.bar?.playLabel ?? 'Play');
    this.q('[data-c=auto]').classList.toggle('on', this.autoLeft !== null);
  }
  /** height the bottom bar takes from the bottom of the screen */
  barInset() {
    const bar = this.root.querySelector('.sm-bar');
    return bar ? Math.max(0, innerHeight - bar.getBoundingClientRect().top) : 0;
  }
  topInset() {
    return this.q('.sm-top').getBoundingClientRect().bottom;
  }
  private anyOpen() {
    return this.isOpen || !!this.root.querySelector('[data-c-small].open');
  }
  openMenu(tab: ChromeTab = this.tab) {
    if (!this.anyOpen()) sfx.play('panel_open');
    else this.root.querySelectorAll('[data-c-small].open').forEach((el) => el.classList.remove('open'));
    this.tab = tab;
    this.isOpen = true;
    this.render();
    this.q('[data-c-sheet]').classList.add('open');
    this.q('.sm-scrim').classList.add('open');
  }
  close(quiet = false) {
    if (!quiet && this.anyOpen()) sfx.play('panel_close');
    this.isOpen = false;
    this.root.querySelectorAll('[data-c-small].open').forEach((el) => el.classList.remove('open'));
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
    const audio = this.o.audio === false ? '' : `<h3>Audio</h3><div class="sm-list">${row('sound', 'soundOn', 'Sound effects', this.o.soundSub ?? 'Scratching, reveals and wins')}${row('music', 'music', 'Music', 'Background soundtrack')}</div>`;
    return `${audio}
      <h3>Play</h3><div class="sm-list">${row('reducedMotion', 'motion', 'Reduced motion', 'Calmer effects')}</div>`;
  }
  /** the speaker in the top bar is a master switch: anything playing → all off; all off → all on */
  private mute() {
    const on = !(this.settings.sound || this.settings.music);
    for (const k of ['sound', 'music'] as const) {
      this.settings[k] = on;
      store.set(k, on);
    }
    this.apply();
    if (this.isOpen && this.tab === 'settings') this.render();
  }
  private set(k: keyof ChromeSettings, v: boolean) {
    this.settings[k] = v;
    store.set(k, v);
    this.apply();
    if (this.isOpen && this.tab === 'settings') this.render();
  }
  private apply() {
    const b = this.q('[data-c=sound]');
    const any = this.settings.sound || this.settings.music;
    b.innerHTML = any ? icons.soundOn : icons.soundOff;
    b.setAttribute('aria-pressed', String(any));
    sfx.setOn(this.settings.sound);
    this.o.onSettings?.(this.settings);
  }

  /** balance in currency units; wins count up with the slots' green flash, stakes snap down */
  balance(v: number, fun?: boolean) {
    const el = this.q('[data-c-v=balance]');
    if (fun !== undefined) this.q('.sm-balance').classList.toggle('fun', fun);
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
