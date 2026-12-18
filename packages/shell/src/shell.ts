import { chainScroll } from './scrollChain.js';
import { sfx } from './sfx.js';
import type { Game } from '../../engine/src/game.js';
import { SPEEDS } from '../../engine/src/presets.js';
import { coin, icons } from './icons.js';
import { css } from './styles.js';

export interface ShellOptions {
  /** where the home button goes (operator lobby) */
  lobbyUrl?: string;
  /** home button handler (takes priority over lobbyUrl), e.g. close the lobby overlay */
  onHome?: () => void;
  /** skip the intro splash (replays) */
  noIntro?: boolean;
  /** CSS token overrides, e.g. { '--sm-accent': '#ff6a1a' } */
  theme?: Record<string, string>;
  /** show the review-mode picker (design gates only, never for players) */
  review?: boolean;
  /** feature intro screen before the first spin (default on) */
  intro?: boolean;
  /** game logo image for the intro screen (falls back to the name as text) */
  logo?: string;
}

type Round = { time: number; mode: string; bet: number; cost: number; payoutX: number; win: number; nonce: number; forced: boolean };
type Sheet = 'menu' | 'bet' | 'auto' | 'buy';
type Tab = 'paytable' | 'rules' | 'settings' | 'history' | 'fair';

const TABS: [Tab, string, 'book' | 'info' | 'gear' | 'clock' | 'shield'][] = [
  ['paytable', 'Paytable', 'book'],
  ['rules', 'Rules', 'info'],
  ['settings', 'Settings', 'gear'],
  ['history', 'History', 'clock'],
  ['fair', 'Fairness', 'shield'],
];
/** 'BOLT RESPIN' / 'Bolt Respin' → 'Bolt respin' */
const sentence = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : t);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem(`sm.${k}`); return v === null ? d : (JSON.parse(v) as T); } catch { return d; }
  },
  set(k: string, v: unknown) {
    try { localStorage.setItem(`sm.${k}`, JSON.stringify(v)); } catch { /* storage unavailable */ }
  },
};

/**
 * The standard GUI shell: identical in every game. Top bar (home, menu, sound,
 * balance), bottom bar (buy bonus, bet, turbo, spin, autoplay) and one menu
 * with paytable, rules, settings, history and provably fair.
 */
export class Shell {
  private root = document.createElement('div');
  private q = <T extends HTMLElement = HTMLElement>(sel: string) => this.root.querySelector(sel) as T;
  private history: Round[] = [];
  private tab: Tab = 'paytable';
  private openSheet: Sheet | null = null;
  private symbolImgs = new Map<string, string>();
  private renderId = 0;
  private settings = {
    sound: store.get('sound', true),
    music: store.get('music', true),
    reducedMotion: store.get('reducedMotion', false),
    leftHanded: store.get('leftHanded', false),
    spaceToSpin: store.get('spaceToSpin', true),
  };
  private auto = { left: 0, total: 0, stopOnFeature: true, winStopX: 0, lossLimit: 0, startBalance: 0, featureHit: false };
  private autoChoice = { rounds: 25, stopOnFeature: true, winStopX: 0, lossLimit: 0 };

  constructor(private game: Game, private opts: ShellOptions = {}) {}

  mount() {
    // free spins switched on or off from their pill: the bet unlocks (or locks back to the free spin's bet)
    if (typeof window !== 'undefined') window.addEventListener('sz-free', () => this.refresh());
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    if (this.opts.theme) for (const [k, v] of Object.entries(this.opts.theme)) document.documentElement.style.setProperty(k, v);
    this.root.className = 'sm';
    this.root.innerHTML = this.template();
    document.documentElement.classList.toggle('sm-emb', window.parent !== window);
    chainScroll();
    document.body.appendChild(this.root);
    this.bind();
    this.applySettings();
    this.refresh();
    this.startClock();
    // tell the engine how much screen the bars use, so the game fits between them
    const measure = () => {
      const top = this.q('.sm-top').getBoundingClientRect().height;
      const bar = this.q('.sm-bar').getBoundingClientRect();
      this.game.setInsets(top, Math.max(0, window.innerHeight - bar.top - 10));
    };
    new ResizeObserver(measure).observe(this.q('.sm-bar'));
    window.addEventListener('resize', measure);
    measure();
    // a free bonus waiting (from a booster pack) skips the intro: the game opens straight into it
    if (this.opts.intro !== false && !this.opts.noIntro && !this.game.pendingBonus && !store.get(`introSkip.${this.game.data.game.id}`, false)) this.showIntro();
    else void this.game.reveal();
    // the loading screen fades away over the intro (or the opening drop)
    const boot = document.getElementById('boot');
    if (boot) {
      boot.classList.add('done');
      setTimeout(() => boot.remove(), 450);
    }
    // bake paytable images in the background so the menu opens instantly
    const info = this.game.data.info;
    if (info) {
      const extra = info.mechanic === 'waysHoldWin' ? ['C:5', 'K:0', 'C:mini', 'C:minor', 'C:major'] : info.mechanic === 'wheelRespin' ? ['C:25'] : ['M:25'];
      void Promise.all([...info.symbols.filter((x) => x.role !== 'coin').map((x) => this.img(x.id)), ...extra.map((x) => this.img(x))]);
    }
    const g = this.game;
    g.bus.on('balance', () => this.refresh());
    g.bus.on('notice', ({ message }) => this.toast(message));
    g.bus.on('roundStart', () => this.refresh());
    g.bus.on('featureTrigger', () => (this.auto.featureHit = true));
    g.bus.on('roundResult', (r) => {
      this.lastWin = r.win;
      queueMicrotask(() => this.refresh());
      this.history.unshift(r);
      if (this.history.length > 200) this.history.pop();
      if (this.openSheet === 'menu' && this.tab === 'history') this.renderTab();
    });
  }

  // ------------------------------------------------------------------ template

  private template() {
    const buyCost = this.game.data.modes.bonusBuy?.cost ?? (this.buys().length ? 1 : undefined);
    return `
      <div class="sm-top">
        <div class="sm-group sm-glass">
          ${window.parent !== window ? '' : `<button class="sm-ib" data-a="home" aria-label="Home">${icons.home}</button><span class="sep"></span>`}
          <button class="sm-ib" data-a="menu" aria-label="Menu, paytable and rules">${icons.menu}</button><span class="sep"></span>
          <button class="sm-ib" data-a="sound" aria-label="Sound"></button>
        </div>
        <div class="sm-right">
          <div class="sm-balance sm-glass" role="status" aria-label="Balance">${this.pegged() ? '' : `<span class="coin" title="${esc(this.game.currency)}">${coin(this.game.currency)}</span>`}<b class="sm-num" data-v="balance">—</b></div>
        </div>
      </div>
      ${this.opts.review ? `<select class="sm-review" data-a="review" aria-label="Review mode">
          <option value="none">Review: off (fair)</option><option value="win">Review: any win</option>
          <option value="bigWin">Review: big win</option><option value="freeSpins">Review: free spins</option><option value="best">Review: best</option>
        </select>` : ''}
      <div class="sm-bar"><div class="sm-bar-in ${buyCost ? '' : 'nobuy'}">
        ${buyCost ? `<button class="sm-pill sm-buy sm-glass buy" data-a="buy"><span class="ic">${icons.gift}</span><span class="t"><span class="sm-label">Buy</span><b class="sm-num" data-v="buy">—</b></span></button>` : ''}
        <div class="sm-pill sm-bet sm-glass bet">
          <button class="sm-step" data-a="betDown" aria-label="Lower bet">${icons.minus}</button>
          <button class="t" data-a="bet" aria-label="Choose bet"><span class="sm-label">Bet</span><b class="sm-num" data-v="bet">—</b></button>
          <button class="sm-step" data-a="betUp" aria-label="Raise bet">${icons.plus}</button>
        </div>
        <div class="sm-ctrls">
          <button class="sm-round sm-glass" data-a="turbo" aria-label="Speed">${icons.bolt}<span class="lvl"><i></i><i></i></span></button>
          <button class="sm-spin" data-a="spin" aria-label="Spin">${icons.spin}</button>
          <button class="sm-round sm-glass" data-a="auto" aria-label="Autoplay">${icons.auto}</button>
        </div>
      </div></div>
      <div class="sm-scrim" data-a="close"></div>
      <section class="sm-sheet" data-sheet="menu" role="dialog" aria-label="Menu">
        <div class="grab"></div>
        <header><div><h2>${esc(this.game.data.game.name)}</h2>${this.subtitle()}</div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
        <nav class="sm-seg" role="tablist">
          ${TABS.map(([t, label, icon]) => `<button class="sm-tab" role="tab" data-tab="${t}">${icons[icon]}<span>${label}</span></button>`).join('')}
        </nav>
        <div class="sm-body" data-v="tab"></div>
      </section>
      <section class="sm-sheet small" data-sheet="bet" role="dialog" aria-label="Bet">
        <div class="grab"></div>
        <header><div><h2>Bet</h2><div class="sub">Per spin</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
        <div class="sm-body">
          <div class="sm-betnow"><button class="sm-step" data-a="betDown" aria-label="Lower bet">${icons.minus}</button><div class="v"><span class="sm-label">Current bet</span><b class="sm-num" data-v="betNow"></b></div><button class="sm-step" data-a="betUp" aria-label="Raise bet">${icons.plus}</button></div>
          <div class="sm-chips" data-v="bets"></div>
          <button class="sm-cta" data-a="close">Done</button>
        </div>
      </section>
      <section class="sm-sheet small" data-sheet="auto" role="dialog" aria-label="Autoplay">
        <div class="grab"></div>
        <header><div><h2>Autoplay</h2><div class="sub">Stops early on any limit you set</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
        <div class="sm-body" data-v="autoBody"></div>
      </section>
      <section class="sm-sheet small" data-sheet="buy" role="dialog" aria-label="Buy bonus">
        <div class="grab"></div>
        <header><div><h2>Buy free spins</h2><div class="sub">Go straight to the bonus</div></div><button class="sm-ib" data-a="close" aria-label="Close">${icons.close}</button></header>
        <div class="sm-body"><div class="sm-buycard" data-v="buyText"></div><button class="sm-cta" data-a="buyConfirm">Buy bonus</button><button class="sm-ghost" data-a="close">Cancel</button></div>
      </section>
      <div class="sm-toast sm-glass" role="status" aria-live="polite"></div>`;
  }

  /** Splash that sells the features before the first spin; built from the game's maths info. */
  private showIntro() {
    const info = this.game.data.info;
    if (!info) return;
    // images fill in as they bake, so the splash appears instantly
    const pics = (ids: string[]) => ids.map((id) => `<img data-cell="${esc(id)}" alt="">`).join('');
    let cards: { art: string; title: string; text: string }[];
    if (info.mechanic === 'wheelRespin') {
      const t = info.tiers!;
      const top = (id: string) => Math.max(...(t.find((x) => x.id === id)?.values ?? [0])).toLocaleString('en');
      const b = info.bolt!.symbolId;
      cards = [
        { art: pics([b, b, b]), title: 'Bolt respin', text: '3 or more bolts lock in place and respin. Every new bolt keeps it going.' },
        { art: pics([b]), title: 'Storm · Thunder · Tempest', text: `More bolts unlock a bigger wheel: up to ${top('super')}×, ${top('mega')}× and ${top('ultra')}×.` },
        { art: pics(['C:25', 'H1', 'C:25']), title: 'Gold Rush', text: 'Fill all 9 spots with heroes and every one turns into a gold coin.' },
      ];
    } else if (info.mechanic === 'waysHoldWin') {
      const jp = info.jackpots!;
      const hw = info.holdWin!;
      cards = [
        { art: pics(['C:5', 'C:5', 'C:5']), title: 'Hold &amp; Win', text: `${hw.triggerCount}+ coins lock in place for ${hw.respins} respins. Every new coin resets them.` },
        { art: pics(['C:mini', 'C:minor', 'C:major']), title: `Grand ${jp.grand.toLocaleString('en')}×`, text: `Land Mini, Minor and Major coins. Fill all ${this.game.data.game.cols * this.game.data.game.rows} spots for the Grand.` },
        { art: pics([info.wild!.symbolId, 'K:0']), title: 'Wilds &amp; Stampede', text: 'The wild charges its whole reel. The Stampede coin collects every coin on the board.' },
      ];
    } else {
      cards = [
        { art: pics(['H1', 'H2', 'H3']), title: 'Tumbles', text: `${info.minCount}+ matching symbols anywhere win, then fall away for new ones.` },
        { art: pics([info.scatter!.symbolId]), title: 'Free spins', text: `${info.scatter!.triggerCount}+ scatters award ${info.scatter!.awardSpins} free spins.` },
        { art: pics(['M:25']), title: `Up to ${info.multipliers!.max}×`, text: 'Multipliers in free spins add up and multiply the win.' },
      ];
    }
    const el = document.createElement('div');
    el.className = 'sm-intro';
    el.innerHTML = `<div class="in">
        ${this.opts.logo ? `<img class="logo" src="${esc(this.opts.logo)}" alt="${esc(this.game.data.game.name)}">` : `<div class="brand">${esc(this.game.data.game.name)}</div>`}
        <div class="tag">Win up to ${info.maxWin.toLocaleString('en')}× your bet</div>
        <div class="cards">${cards.map((c) => `<div class="card"><div class="art">${c.art}</div><div><b>${c.title}</b><p>${c.text}</p></div></div>`).join('')}</div>
        <button class="sm-cta play" data-a="introPlay">Play</button>
        <label class="skip"><input type="checkbox" data-v="introSkip"> Don't show this again</label>
      </div>`;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    el.querySelectorAll<HTMLImageElement>('img[data-cell]').forEach((im) => void this.img(im.dataset.cell!).then((u) => (im.src = u)));
    el.querySelector('[data-a=introPlay]')!.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if ((el.querySelector('[data-v=introSkip]') as HTMLInputElement).checked) store.set(`introSkip.${this.game.data.game.id}`, true);
      el.classList.remove('show');
      setTimeout(() => el.remove(), 400);
      // the reels drop in as the intro clears
      setTimeout(() => void this.game.reveal(), 180);
    });
  }

  private subtitle() {
    const info = this.game.data.info;
    if (!info) return '';
    return `<div class="sub">RTP ${(info.rtp.base * 100).toFixed(2)}% · Max win ${info.maxWin.toLocaleString('en')}× · ${esc(info.volatility[0]!.toUpperCase() + info.volatility.slice(1))} volatility</div>`;
  }

  // ------------------------------------------------------------------ behaviour

  private bind() {
    this.root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-tab],[data-bet],[data-ap]');
      if (!el) return;
      if (el.dataset.a !== 'spin' && el.dataset.a !== 'betUp' && el.dataset.a !== 'betDown' && !el.dataset.bet) this.game.sound?.click();
      if (el.dataset.tab) return this.setTab(el.dataset.tab as Tab);
      if (el.dataset.bet) {
        if (this.game.freeBet !== undefined) return;
        const to = Number(el.dataset.bet);
        if (to !== this.game.betIndex) sfx.bet(to > this.game.betIndex, to / Math.max(1, this.game.betLevels.length - 1));
        this.game.betIndex = to;
        this.refresh();
        return this.renderBets();
      }
      if (el.dataset.ap) return this.setAutoChoice(el.dataset.ap, el.dataset.val!);
      switch (el.dataset.a) {
        case 'home':
          if (this.opts.onHome) this.opts.onHome();
          else if (this.opts.lobbyUrl) location.href = this.opts.lobbyUrl;
          else this.toast('Lobby link is set by the operator');
          break;
        case 'menu': this.open('menu'); break;
        case 'sound': {
          // the speaker in the top bar is a master switch: anything playing → all off; all off → all on
          const on = !(this.settings.sound || this.settings.music);
          this.settings.music = on;
          store.set('music', on);
          this.setSetting('sound', on);
          break;
        }
        case 'bet': if (!this.game.busy && this.game.freeBet === undefined) this.open('bet'); break;
        case 'betUp': case 'betDown': {
          if (this.game.busy || this.auto.left || this.game.freeBet !== undefined) break;
          const n = this.game.betIndex + (el.dataset.a === 'betUp' ? 1 : -1);
          const to = Math.max(0, Math.min(this.game.betLevels.length - 1, n));
          if (to !== this.game.betIndex) sfx.bet(to > this.game.betIndex, to / Math.max(1, this.game.betLevels.length - 1));
          this.game.betIndex = to;
          this.refresh();
          if (this.openSheet === 'bet') this.renderBets();
          break;
        }
        case 'buy': if (!this.game.busy && !this.auto.left && this.game.freeBet === undefined) this.open('buy'); break;
        case 'buyConfirm': this.close(); void this.play('bonusBuy'); break;
        case 'buyPick': {
          const id = el.dataset.buy!;
          const b = this.buys().find((x) => x.id === id);
          if (!b) break;
          // big buys ask twice
          if (b.cost >= 200 && this.pendingBuy !== id) {
            this.pendingBuy = id;
            void this.renderBuy();
            break;
          }
          this.pendingBuy = '';
          this.close();
          void this.play(id);
          break;
        }
        case 'turbo': this.cycleSpeed(); break;
        case 'spin': this.onSpin(); break;
        case 'auto': this.auto.left ? this.stopAuto() : this.open('auto'); break;
        case 'autoStart': this.close(); void this.startAuto(); break;
        case 'close': this.close(); break;
        case 'reveal': void this.revealSeed(); break;
        default:
          if (el.dataset.a?.startsWith('set:')) {
            const k = el.dataset.a.slice(4) as keyof typeof this.settings;
            this.setSetting(k, !this.settings[k]);
          }
      }
    });
    this.root.addEventListener('change', (e) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement;
      if (t.dataset.a === 'review') this.game.force = t.value as never;
      if (t.dataset.a === 'clientSeed') this.game.rgs.clientSeed = t.value.trim() || 'seed';
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') return this.close();
      const tag = (e.target as HTMLElement).tagName;
      if (e.code === 'Space' && this.settings.spaceToSpin && !this.openSheet && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'BUTTON') {
        e.preventDefault();
        this.onSpin();
      }
    });
  }

  private open(s: Sheet) {
    if (!this.openSheet) sfx.play('panel_open');
    this.close(true);
    this.openSheet = s;
    if (s === 'menu') this.renderTab();
    if (s === 'bet') this.renderBets();
    if (s === 'auto') this.renderAuto();
    if (s === 'buy') void this.renderBuy();
    this.q(`[data-sheet=${s}]`).classList.add('open');
    this.q('.sm-scrim').classList.add('open');
  }

  private close(quiet = false) {
    if (this.openSheet && !quiet) sfx.play('panel_close');
    this.openSheet = null;
    this.pendingBuy = '';
    this.root.querySelectorAll('.sm-sheet.open').forEach((el) => el.classList.remove('open'));
    this.q('.sm-scrim').classList.remove('open');
  }

  private toast(msg: string) {
    const t = this.q('.sm-toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout((t as unknown as { _h: number })._h);
    (t as unknown as { _h: number })._h = window.setTimeout(() => t.classList.remove('show'), 2200);
  }

  private onSpin() {
    if (this.auto.left) return this.stopAuto();
    void this.play('base');
  }

  private async play(mode: string) {
    if (this.game.busy) return null;
    const cost = mode === 'base' ? 1 : (this.game.data.modes[mode]?.cost ?? this.game.data.modes.bonusBuy?.cost ?? 100);
    if (cost * this.game.bet > this.game.balance + 1e-9) {
      sfx.play('error');
      this.toast('Not enough balance for this bet');
      return null;
    }
    const p = this.game.spin(mode);
    this.refresh();
    const r = await p;
    this.refresh();
    return r;
  }

  private cycleSpeed() {
    const order = ['normal', 'turbo', 'superTurbo'] as const;
    const next = order[(order.indexOf(this.game.speed.id) + 1) % order.length]!;
    this.game.speed = SPEEDS[next];
    this.toast({ normal: 'Normal speed', turbo: 'Turbo', superTurbo: 'Super turbo' }[next]);
    this.refresh();
  }

  // ------------------------------------------------------------------ autoplay

  private async startAuto() {
    const c = this.autoChoice;
    Object.assign(this.auto, { left: c.rounds, total: c.rounds, stopOnFeature: c.stopOnFeature, winStopX: c.winStopX, lossLimit: c.lossLimit, startBalance: this.game.balance });
    this.refresh();
    while (this.auto.left > 0) {
      this.auto.featureHit = false;
      const win = await this.play('base');
      if (win === null) break;
      if (this.auto.left !== Infinity) this.auto.left--;
      if (this.auto.stopOnFeature && this.auto.featureHit) { this.toast('Autoplay stopped: free spins'); break; }
      if (this.auto.winStopX && win >= this.auto.winStopX * this.game.bet) { this.toast(`Autoplay stopped: win over ${this.auto.winStopX}x`); break; }
      if (this.auto.lossLimit && this.auto.startBalance - this.game.balance >= this.auto.lossLimit * this.game.bet) { this.toast('Autoplay stopped: loss limit'); break; }
      this.refresh();
      await new Promise((r) => setTimeout(r, 120));
    }
    this.auto.left = 0;
    this.refresh();
  }

  private stopAuto() {
    this.auto.left = 0;
    this.toast('Autoplay stops after this round');
    this.refresh();
  }

  private setAutoChoice(k: string, v: string) {
    const c = this.autoChoice;
    if (k === 'rounds') c.rounds = v === 'inf' ? Infinity : Number(v);
    if (k === 'feature') c.stopOnFeature = !c.stopOnFeature;
    if (k === 'win') c.winStopX = Number(v);
    if (k === 'loss') c.lossLimit = Number(v);
    this.renderAuto();
  }

  private renderAuto() {
    const c = this.autoChoice;
    const chip = (k: string, v: string | number, label: string, on: boolean) => `<button class="sm-chip ${on ? 'on' : ''}" data-ap="${k}" data-val="${v}">${label}</button>`;
    this.q('[data-v=autoBody]').innerHTML = `
      <h3>Spins</h3>
      <div class="sm-chips seg">${[10, 25, 50, 100, 500].map((n) => chip('rounds', n, String(n), c.rounds === n)).join('')}${chip('rounds', 'inf', '∞', c.rounds === Infinity)}</div>
      <h3>Stop if a single win is at least</h3>
      <div class="sm-chips seg">${[0, 50, 100, 500].map((n) => chip('win', n, n ? `${n}×` : 'Off', c.winStopX === n)).join('')}</div>
      <h3>Stop if losses reach (× bet)</h3>
      <div class="sm-chips seg">${[0, 20, 50, 100].map((n) => chip('loss', n, n ? `${n}×` : 'Off', c.lossLimit === n)).join('')}</div>
      <h3>Features</h3><div class="sm-list"><div class="sm-row"><span class="txt">Stop when a feature triggers</span><button class="sm-sw" role="switch" aria-checked="${c.stopOnFeature}" data-ap="feature" data-val="1" aria-label="Stop when a feature triggers"></button></div></div>
      <button class="sm-cta" data-a="autoStart">Start autoplay</button>`;
  }

  // ------------------------------------------------------------------ bet

  private pendingBuy = '';
  private lastWin = 0;

  /** the game's buys: several for wheel games, otherwise the one bonus buy */
  private buys() {
    const list = this.game.data.info?.buys;
    if (list?.length) return list.filter((b) => this.game.data.modes[b.id]);
    const c = this.game.data.modes.bonusBuy?.cost;
    return c ? [{ id: 'bonusBuy', name: 'Bonus buy', desc: '', cost: c, kind: undefined as string | undefined }] : [];
  }

  private async renderBuy() {
    const info = this.game.data.info;
    const list = this.buys();
    if (list.length > 1) {
      const art = async (kind?: string) => {
        if (kind === 'coins') return `<img src="${await this.img('C:25')}" alt="">`;
        if (kind === 'surge') return `<span class="sm-buyart surge">${icons.bolt}</span>`;
        return `<img src="${await this.img(info!.bolt!.symbolId)}" alt="">`;
      };
      const cards = await Promise.all(
        list.map(async (b, i) => {
          const pending = this.pendingBuy === b.id;
          return `<div class="sm-buyopt k${i}${pending ? ' pending' : ''}">
            <div class="art">${await art(b.kind)}${b.kind === 'bolts' && i > 0 ? '<span class="plus">×2</span>' : ''}</div>
            <b class="name">${esc(sentence(b.name))}</b>
            <p>${esc(b.desc)}</p>
            <div class="foot"><span class="price sm-num">${esc(this.game.money(b.cost * this.game.bet))}</span>
            <button class="sm-buybtn" data-a="buyPick" data-buy="${esc(b.id)}">${pending ? 'Confirm' : 'Buy'}</button></div>
          </div>`;
        }),
      );
      this.q('[data-sheet=buy] h2').textContent = 'Buy features';
      this.q('[data-sheet=buy] .sub').textContent = `Prices at your ${this.game.money(this.game.bet)} bet`;
      this.q('[data-sheet=buy] .sm-body').innerHTML = `<div class="sm-buys">${cards.join('')}</div>`;
      return;
    }
    const price = this.game.money((this.game.data.modes.bonusBuy?.cost ?? 100) * this.game.bet);
    const hw = info?.mechanic === 'waysHoldWin';
    const wh = info?.mechanic === 'wheelRespin';
    const img = info ? `<img src="${await this.img(wh ? info.bolt!.symbolId : hw ? 'C:5' : info.scatter!.symbolId)}" alt="">` : '';
    const what = wh ? `Bolt respin with ${info!.bolt!.buyStartBolts} bolts` : hw ? `Hold &amp; Win with ${info!.holdWin!.buyStartCoins} coins` : `${info?.scatter?.awardSpins ?? 10} free spins with multipliers`;
    this.q('[data-v=buyText]').innerHTML = `${img}<div><span class="sm-label">${what}</span><b class="sm-num">${esc(price)}</b></div>`;
  }

  private renderBets() {
    this.q('[data-v=betNow]').innerHTML = this.cash(this.game.bet);
    this.q('[data-v=bets]').innerHTML = this.game.betLevels
      .map((b, i) => `<button class="sm-chip ${i === this.game.betIndex ? 'on' : ''}" data-bet="${i}">${this.pegged() ? '$' : ''}${b.toFixed(2)}</button>`)
      .join('');
  }

  // ------------------------------------------------------------------ menu tabs

  private setTab(t: Tab) {
    this.tab = t;
    this.renderTab();
  }

  private async renderTab() {
    this.root.querySelectorAll('.sm-tab').forEach((el) => el.classList.toggle('on', (el as HTMLElement).dataset.tab === this.tab));
    const body = this.q('[data-v=tab]');
    body.scrollTop = 0;
    const id = ++this.renderId;
    switch (this.tab) {
      case 'paytable': {
        const html = await this.paytableHtml();
        if (id === this.renderId) body.innerHTML = html;
        break;
      }
      case 'rules': body.innerHTML = this.rulesHtml(); break;
      case 'settings': body.innerHTML = this.settingsHtml(); break;
      case 'history': body.innerHTML = this.historyHtml(); break;
      case 'fair': body.innerHTML = this.fairHtml(); break;
    }
  }

  private async img(cell: string) {
    let u = this.symbolImgs.get(cell);
    if (!u) this.symbolImgs.set(cell, (u = await this.game.symbolImage(cell)));
    return u;
  }

  private async paytableHtml() {
    const info = this.game.data.info;
    if (!info) return '<p>Paytable not available.</p>';
    const bet = this.game.bet;
    const m = (x: number) => (x * bet).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const paying = info.symbols.filter((s) => s.pays);
    const cards = await Promise.all(
      paying.map(async (s) => {
        const keys = Object.keys(s.pays!).map(Number).sort((a, b) => b - a);
        const rows = keys
          .map((k, i) => {
            const label = i === 0 ? `${k}+` : `${k}–${keys[i - 1]! - 1}`;
            return `<li><span>${label}</span>${m(s.pays![String(k)]!)}</li>`;
          })
          .join('');
        return `<div class="sm-sym"><img src="${await this.img(s.id)}" alt="${s.id}"><ul>${rows}</ul></div>`;
      }),
    );
    if (info.mechanic === 'wheelRespin') {
      const t = info.tiers!;
      const names: Record<string, string> = { super: 'Storm', mega: 'Lightning', ultra: 'Tempest' };
      const tierRows = t
        .map((x, i) => {
          const to = (t[i + 1]?.minBolts ?? 10) - 1;
          const vals = [...new Set(x.values)].sort((a, b) => a - b).map((v) => `${v.toLocaleString('en')}×`).join(' · ');
          return `<li><span>${names[x.id]} wheel <small>${x.minBolts}${to > x.minBolts ? `–${to}` : ''} bolts</small></span>${vals}</li>`;
        })
        .join('');
      return `
      <h3>Features</h3>
      <div class="sm-feature"><img src="${await this.img(info.bolt!.symbolId)}" alt="Bolt"><p><b>Bolt respin</b>3 or more bolts start a respin; 1 or 2 can start it at random. Bolts lock in place and the other spots respin. A respin that lands at least one new bolt goes again; the first one that lands none ends it.</p></div>
      <div class="sm-feature"><img src="${await this.img(info.bolt!.symbolId)}" alt="Wheel"><p><b>The wheel</b>At the end of the respin, the number of bolts picks the wheel, which spins once and pays its multiplier.</p></div>
      <ul class="sm-tiers">${tierRows}</ul>
      <div class="sm-feature"><img src="${await this.img('C:25')}" alt="Gold coin"><p><b>Gold Rush</b>When all 9 spots show heroes, each turns into a gold coin worth ${Math.min(...info.coins!.values)}× to ${Math.max(...info.coins!.values).toLocaleString('en')}×. All coins are added up; line wins on that spin still pay.</p></div>
      <div class="sm-feature"><img src="${await this.img(info.bolt!.symbolId)}" alt="Surge"><p><b>Storm Surge</b>Very rarely the storm breaks on any spin and spins the Surge wheel: ${info.maxWheel!.prize.toLocaleString('en')}× or nothing.</p></div>
      <h3>Symbols</h3>
      <p class="lead">3 of a kind on a line, for your bet of ${this.game.money(bet)}. ${info.lines!.length} lines, all active; wins on different lines add up.</p>
      <div class="sm-pay">${(await Promise.all(paying.map(async (s) => `<div class="sm-sym"><img src="${await this.img(s.id)}" alt="${s.id}"><ul><li><span>3×</span>${m(s.pays!['3']!)}</li></ul></div>`))).join('')}</div>`;
    }
    if (info.mechanic === 'waysHoldWin') {
      const jp = info.jackpots!;
      const hw = info.holdWin!;
      const ways = this.game.data.game.rows ** this.game.data.game.cols;
      return `
      <h3>Features</h3>
      <div class="sm-feature"><img src="${await this.img(info.wild!.symbolId)}" alt="Wild"><p><b>Thunder Buffalo wild</b>Lands on reels 2, 3 and 4 and expands to fill the whole reel. Substitutes for every symbol except coins.</p></div>
      <div class="sm-feature"><img src="${await this.img('C:5')}" alt="Coin"><p><b>Hold &amp; Win</b>${hw.triggerCount} or more coins trigger ${hw.respins} respins. Coins lock in place and every new coin resets the respins to ${hw.respins}. When the respins run out, every coin pays its value.</p></div>
      <div class="sm-feature"><img src="${await this.img('K:0')}" alt="Stampede coin"><p><b>Stampede coin</b>Lands only in Hold &amp; Win. It collects the value of every other coin on the board and keeps it.</p></div>
      <h3>Jackpots</h3>
      <div class="sm-pay">
        ${(await Promise.all((['mini', 'minor', 'major'] as const).map(async (k) => `<div class="sm-sym"><img src="${await this.img(`C:${k}`)}" alt="${k}"><ul><li><span>${k.toUpperCase()}</span>${m(jp[k])}</li></ul></div>`))).join('')}
        <div class="sm-sym"><img src="${await this.img('C:5')}" alt="Grand"><ul><li><span>GRAND</span>${m(jp.grand)}</li><li><span>fill all ${this.game.data.game.cols * this.game.data.game.rows}</span></li></ul></div>
      </div>
      <h3>Symbols</h3>
      <p class="lead">Pays per way for your bet of ${this.game.money(bet)}. ${ways.toLocaleString('en')} ways: matching symbols on adjacent reels from the left, in any row.</p>
      <div class="sm-pay">${(await Promise.all(paying.map(async (s) => {
        const keys = Object.keys(s.pays!).map(Number).sort((a, b) => b - a);
        return `<div class="sm-sym"><img src="${await this.img(s.id)}" alt="${s.id}"><ul>${keys.map((k) => `<li><span>${k} reels</span>${m(s.pays![String(k)]!)}</li>`).join('')}</ul></div>`;
      }))).join('')}</div>`;
    }
    const sc = info.scatter!;
    const scPays = Object.entries(sc.pays).map(([k, v]) => `${k}× pays ${m(v)}`).join(', ');
    return `
      <h3>Features</h3>
      <div class="sm-feature"><img src="${await this.img(sc.symbolId)}" alt="Scatter"><p><b>Bonus scatter</b>${sc.triggerCount} or more trigger ${sc.awardSpins} free spins. ${sc.retriggerCount}+ during free spins add ${sc.retriggerSpins} more. ${scPays}.</p></div>
      <div class="sm-feature"><img src="${await this.img('M:25')}" alt="Multiplier"><p><b>Multipliers</b>During free spins, multiplier symbols from ${info.multipliers!.min}× to ${info.multipliers!.max}× can land. After all tumbles, they add together and multiply that spin's win.</p></div>
      <h3>Symbols</h3>
      <p class="lead">Pays for your bet of ${this.game.money(bet)}. Symbols pay anywhere when ${info.minCount} or more land.</p>
      <div class="sm-pay">${cards.join('')}</div>`;
  }

  private rulesHtml() {
    const info = this.game.data.info;
    const g = this.game.data.game;
    if (!info) return '<p>Rules not available.</p>';
    const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
    const facts = (feature: string) => `
      <div class="sm-facts">
        <div class="sm-fact"><span class="sm-label">RTP</span><b>${pct(info.rtp.base)}</b></div>
        <div class="sm-fact"><span class="sm-label">Max win</span><b>${info.maxWin.toLocaleString('en')}×</b></div>
        <div class="sm-fact"><span class="sm-label">Volatility</span><b style="text-transform:capitalize">${esc(info.volatility)}</b></div>
        <div class="sm-fact"><span class="sm-label">${feature}</span><b>1 in ${info.featureOdds.toLocaleString('en')}</b></div>
      </div>`;
    const tail = `
      <p><b>Max win.</b> A round's total win is capped at ${info.maxWin.toLocaleString('en')}× the bet; the round ends when it is reached.</p>
      <h3>Fairness and maths</h3>
      <p>Every round is chosen from pre-simulated outcomes using a provably fair draw you can verify (see Provably fair). The theoretical RTP is ${pct(info.rtp.base)}; about ${(info.hitRate * 100).toFixed(0)}% of spins return a win.</p>
      <p>Malfunction voids all pays and plays. Wins are shown in the currency of your account.</p>`;
    if (info.mechanic === 'wheelRespin') {
      const t = info.tiers!;
      const name: Record<string, string> = { super: 'Storm', mega: 'Lightning', ultra: 'Tempest' };
      const tiersTxt = t
        .map((x, i) => {
          const to = (t[i + 1]?.minBolts ?? 10) - 1;
          return `${x.minBolts}${to > x.minBolts ? `–${to}` : ''} bolts spin the ${name[x.id]} wheel (${Math.min(...x.values).toLocaleString('en')}×–${Math.max(...x.values).toLocaleString('en')}×)`;
        })
        .join('; ');
      return `${facts('Bolt respin')}
      <h3>How to play</h3>
      <p>The game is played on a ${g.cols}×${g.rows} grid with ${info.lines!.length} fixed lines. Three matching symbols on a line, from left to right, win the amount in the paytable. Wins on different lines add up. Bolts do not pay on lines.</p>
      <p><b>Bolt respin.</b> Landing 3 or more bolts starts the respin; landing 1 or 2 can start it at random. Bolts lock in place and every other spot respins. Each respin that lands at least one new bolt is followed by another; the respin ends after one that lands none. If fewer than 3 bolts are locked at the end, no wheel is spun.</p>
      <p><b>The wheel.</b> ${tiersTxt}. The wheel spins once; the multiplier it stops on is paid on your bet.</p>
      <p><b>Gold Rush.</b> When every spot shows an animal symbol, each one becomes a gold coin worth ${Math.min(...info.coins!.values)}× to ${Math.max(...info.coins!.values).toLocaleString('en')}× the bet, and all coins are paid together. Line wins on that spin are paid as well.</p>
      <p><b>Storm Surge.</b> On any base spin, a rare surge can spin the all-or-nothing Surge wheel, which pays ${info.maxWheel!.prize.toLocaleString('en')}× the bet or nothing.</p>
      ${(this.buys().length > 1 ? `<p><b>Buy features.</b> ${this.buys().map((b) => `${esc(b.name)} (${b.cost}× the bet): ${esc(b.desc)} RTP ${pct(info.rtp[b.id] ?? info.rtp.base)}.`).join(' ')}</p>` : info.rtp.bonusBuy !== undefined ? `<p><b>Buy bonus.</b> A bolt respin starting with ${info.bolt!.buyStartBolts} bolts can be bought for ${g.bonusBuyCost}× the bet. RTP when buying: ${pct(info.rtp.bonusBuy)}.</p>` : '')}
      ${tail}`;
    }
    if (info.mechanic === 'waysHoldWin') {
      const hw = info.holdWin!;
      const jp = info.jackpots!;
      return `${facts('Hold & Win')}
      <h3>How to play</h3>
      <p>The game is played on ${g.cols} reels and ${g.rows} rows with ${(g.rows ** g.cols).toLocaleString('en')} ways. A win needs matching symbols on adjacent reels starting from the leftmost, in any row. The pay is the symbol's value per way times the number of ways it forms; wins on different symbols add up.</p>
      <p><b>Wild.</b> The Thunder Buffalo wild lands on reels 2–4, expands to fill its reel and substitutes for every symbol except coins.</p>
      <p><b>Hold &amp; Win.</b> ${hw.triggerCount} or more coins anywhere trigger ${hw.respins} respins. Coins stay locked; any new coin resets the respins to ${hw.respins}. Cash coins show their prize at your bet. Jackpot coins pay Mini ${jp.mini}×, Minor ${jp.minor}× or Major ${jp.major}× the bet. The Stampede coin collects the value of every other coin on the board. Filling all ${g.cols * g.rows} positions also awards the Grand jackpot of ${jp.grand.toLocaleString('en')}× the bet. Jackpots are fixed multiples of the bet.</p>
      ${info.rtp.bonusBuy !== undefined ? `<p><b>Buy bonus.</b> Hold &amp; Win starting with ${hw.buyStartCoins} coins can be bought for ${g.bonusBuyCost}× the bet. RTP when buying: ${pct(info.rtp.bonusBuy)}.</p>` : ''}
      ${tail}`;
    }
    return `
      <div class="sm-facts">
        <div class="sm-fact"><span class="sm-label">RTP</span><b>${pct(info.rtp.base)}</b></div>
        <div class="sm-fact"><span class="sm-label">Max win</span><b>${info.maxWin.toLocaleString('en')}×</b></div>
        <div class="sm-fact"><span class="sm-label">Volatility</span><b style="text-transform:capitalize">${esc(info.volatility)}</b></div>
        <div class="sm-fact"><span class="sm-label">Free spins</span><b>1 in ${info.featureOdds.toLocaleString('en')}</b></div>
      </div>
      <h3>How to play</h3>
      <p>The game is played on a ${g.cols}×${g.rows} grid. Any ${info.minCount} or more matching symbols anywhere on the grid win, as shown in the paytable.</p>
      <p><b>Tumble.</b> Winning symbols are removed and the symbols above fall into place, with new symbols dropping in from the top. This repeats while new wins form.</p>
      <p><b>Free spins.</b> ${info.scatter!.triggerCount} or more bonus scatters award ${info.scatter!.awardSpins} free spins; ${info.scatter!.retriggerCount} or more during the feature add ${info.scatter!.retriggerSpins}. Multiplier symbols (${info.multipliers!.min}×–${info.multipliers!.max}×) land only in free spins; their total multiplies the spin's tumble win.</p>
      ${info.rtp.bonusBuy !== undefined ? `<p><b>Buy bonus.</b> Free spins can be bought for ${g.bonusBuyCost}× the bet. RTP when buying: ${pct(info.rtp.bonusBuy)}.</p>` : ''}
      <p><b>Max win.</b> A round's total win is capped at ${info.maxWin.toLocaleString('en')}× the bet; the round ends when it is reached.</p>
      <h3>Fairness and maths</h3>
      <p>Every round is chosen from pre-simulated outcomes using a provably fair draw you can verify (see Provably fair). The theoretical RTP is ${pct(info.rtp.base)}; about ${(info.hitRate * 100).toFixed(0)}% of spins return a win.</p>
      <p>Malfunction voids all pays and plays. Wins are shown in the currency of your account.</p>`;
  }

  private settingsHtml() {
    const row = (k: keyof typeof this.settings, icon: keyof typeof icons, title: string, sub: string) =>
      `<div class="sm-row"><span class="ico">${icons[icon]}</span><span class="txt">${title}<small>${sub}</small></span><button class="sm-sw" role="switch" aria-checked="${this.settings[k]}" data-a="set:${k}" aria-label="${title}"></button></div>`;
    return `<h3>Audio</h3><div class="sm-list">${row('sound', 'soundOn', 'Sound effects', 'Reels, wins and features')}${row('music', 'music', 'Music', 'Background soundtrack')}</div>
      <h3>Play</h3><div class="sm-list">${row('reducedMotion', 'motion', 'Reduced motion', 'Calmer effects, no camera shake')}${row('leftHanded', 'hand', 'Left-handed mode', 'Mirror the spin controls')}${row('spaceToSpin', 'keyboard', 'Space bar to spin', 'Desktop keyboards')}</div>`;
  }

  private historyHtml() {
    if (!this.history.length) return '<div class="sm-empty">No rounds yet this session.</div>';
    const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `<div class="sm-hist">${this.history
      .map(
        (r) => `<div class="sm-h"><span>${t(r.time)}${r.mode !== 'base' ? '<span class="sm-tag buy">BUY</span>' : ''}${r.forced ? '<span class="sm-tag">REVIEW</span>' : ''}</span>
        <span class="w ${r.win > 0 ? 'pos' : ''} sm-num">${r.win > 0 ? '+' : ''}${this.game.money(r.win)}</span>
        <span class="meta">Bet ${this.game.money(r.bet * r.cost)} · round #${r.nonce}</span><span class="meta sm-num">${r.payoutX.toFixed(2)}×</span></div>`,
      )
      .join('')}</div>`;
  }

  private fairHtml() {
    const rgs = this.game.rgs;
    return `
      <p>Before you play, the server commits to a secret seed by showing its hash. Each round's outcome comes from that seed, your client seed and the round number. Reveal the seed at any time to check every round.</p>
      <span class="sm-label">Server seed hash</span><code>${rgs.serverSeedHash}</code>
      <span class="sm-label">Your client seed</span><input type="text" data-a="clientSeed" value="${esc(rgs.clientSeed)}" spellcheck="false" autocomplete="off">
      <span class="sm-label">Rounds on this seed</span><code>${rgs.history.length}</code>
      <button class="sm-cta" data-a="reveal">Reveal seed and verify my rounds</button>
      <div data-v="fairResult" style="margin-top:12px"></div>`;
  }

  private async revealSeed() {
    const rgs = this.game.rgs;
    const { revealed, revealedHash, rounds } = await rgs.rotate();
    const res = await rgs.verify(revealed, revealedHash, rounds);
    const skipped = rounds.filter((r) => r.forced).length;
    this.renderTab();
    const out = this.q('[data-v=fairResult]');
    out.className = res.ok ? 'ok' : 'bad';
    out.innerHTML = res.ok
      ? `<b>✓ ${res.checked} round${res.checked === 1 ? '' : 's'} verified.</b><span class="sm-label">Revealed seed</span><code>${revealed}</code>${skipped ? `<p>${skipped} review-mode round(s) skipped.</p>` : ''}<p>A new seed is now committed.</p>`
      : `<b>✗ ${esc(res.reason ?? 'Verification failed')}</b>`;
  }

  // ------------------------------------------------------------------ settings + refresh

  private setSetting(k: keyof typeof this.settings, v: boolean) {
    this.settings[k] = v;
    store.set(k, v);
    this.applySettings();
    if (this.openSheet === 'menu' && this.tab === 'settings') this.renderTab();
  }

  private applySettings() {
    const any = this.settings.sound || this.settings.music;
    this.q('[data-a=sound]').innerHTML = any ? icons.soundOn : icons.soundOff;
    this.q('[data-a=sound]').setAttribute('aria-pressed', String(any));
    this.root.classList.toggle('left', this.settings.leftHanded);
    this.game.reducedMotion = this.settings.reducedMotion;
    sfx.setOn(this.settings.sound);
    if (this.game.sound) {
      this.game.sound.sfx = this.settings.sound;
      this.game.sound.music = this.settings.music;
    }
  }

  private shownBalance: number | null = null;
  private balanceAnim = 0;

  /** Plain number next to the coin; wins count up with a green flash, stakes snap down. */
  /** dollar-pegged currencies show as plain $ */
  private pegged() {
    return /^(USD|USDT|USDC)$/i.test(this.game.currency);
  }

  /** short money: $ for dollar-pegged currencies, else the code after the number */
  private cash(x: number) {
    const n = x.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return this.pegged() ? `$${n}` : `${n}<small>${esc(this.game.currency)}</small>`;
  }

  /** local time in the top bar (a responsible-gaming staple), ticking each minute */
  private startClock() {
    const el = this.root.querySelector<HTMLElement>('[data-v=clock]');
    if (!el) return;
    const tick = () => {
      el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    tick();
  }

  private rolls: Record<string, { v: number; raf: number }> = {};

  /** numbers roll to their new value instead of jumping */
  private roll(el: HTMLElement, key: string, to: number) {
    const r = (this.rolls[key] ??= { v: NaN, raf: 0 });
    if (r.v === to) return;
    const from = r.v;
    r.v = to;
    cancelAnimationFrame(r.raf);
    if (Number.isNaN(from) || this.settings.reducedMotion) {
      el.innerHTML = this.cash(to);
      return;
    }
    const t0 = performance.now();
    const dur = 320;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      el.innerHTML = this.cash(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) r.raf = requestAnimationFrame(step);
    };
    r.raf = requestAnimationFrame(step);
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  private showBalance(to: number) {
    const el = this.q('[data-v=balance]');
    this.q('.sm-balance').classList.toggle('fun', this.game.fun);
    const fmt = (x: number) => (this.pegged() ? '$' : '') + x.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const from = this.shownBalance;
    this.shownBalance = to;
    cancelAnimationFrame(this.balanceAnim);
    if (from === null || to <= from || this.settings.reducedMotion) {
      el.textContent = fmt(to);
      return;
    }
    const box = this.q('.sm-balance');
    box.classList.remove('up');
    void box.offsetWidth;
    box.classList.add('up');
    const t0 = performance.now();
    const dur = 600;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) this.balanceAnim = requestAnimationFrame(step);
    };
    this.balanceAnim = requestAnimationFrame(step);
  }

  private refresh() {
    const g = this.game;
    const busy = g.busy;
    this.showBalance(g.balance);
    this.roll(this.q('[data-v=bet]'), 'bet', g.bet);

    const buy = this.root.querySelector<HTMLElement>('[data-v=buy]');
    if (buy) {
      const costs = this.buys().map((b) => b.cost);
      this.roll(buy, 'buy', (costs.length ? Math.min(...costs) : 100) * g.bet);
    }
    const spin = this.q<HTMLButtonElement>('[data-a=spin]');
    spin.classList.toggle('busy', busy && !this.auto.left);
    spin.classList.toggle('auto', this.auto.left > 0);
    spin.innerHTML = this.auto.left > 0 ? `${icons.stop}<span class="count">${this.auto.left === Infinity ? '∞' : this.auto.left}</span>` : icons.spin;
    spin.setAttribute('aria-label', this.auto.left ? 'Stop autoplay' : 'Spin');
    const lvl = ['normal', 'turbo', 'superTurbo'].indexOf(g.speed.id);
    const turbo = this.q('[data-a=turbo]');
    turbo.classList.toggle('on', lvl > 0);
    turbo.querySelectorAll('.lvl i').forEach((el, i) => el.classList.toggle('f', i < lvl));
    this.q('[data-a=auto]').classList.toggle('on', this.auto.left > 0);
    this.root.querySelectorAll<HTMLButtonElement>('.sm-bar [data-a=bet], .sm-bar [data-a=buy], .sm-bar [data-a=betUp], .sm-bar [data-a=betDown]').forEach((b) => (b.disabled = busy || this.auto.left > 0 || g.freeBet !== undefined));
    this.root.querySelector('.sm-bar')?.classList.toggle('free-lock', g.freeBet !== undefined);
    const bd = this.q<HTMLButtonElement>('.sm-bar [data-a=betDown]');
    const bu = this.q<HTMLButtonElement>('.sm-bar [data-a=betUp]');
    if (!bd.disabled) bd.disabled = g.betIndex === 0;
    if (!bu.disabled) bu.disabled = g.betIndex === g.betLevels.length - 1;
  }
}
