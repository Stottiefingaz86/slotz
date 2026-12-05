import { gsap } from 'gsap';
import { Application, Container, FillGradient, Graphics, Sprite, Text } from 'pixi.js';
import { Board } from './board.js';
import { EventBus, type GameEvents } from './bus.js';
import { Camera } from './camera.js';
import { Fx, FxTextures } from './fx.js';
import { Banner, BigWin, WinCounter, style } from './hud.js';
import { LocalRgs, type DemoData, type ForceOption } from './localRgs.js';
import { Particles } from './particles.js';
import { BookPlayer } from './player.js';
import { SPEEDS, type SpeedPreset } from './presets.js';
import { SymbolArt } from './symbolArt.js';

export type LayoutMode = 'portrait' | 'landscape';

/**
 * Two scene layouts. Portrait is the mobile-first default; landscape is used
 * whenever the screen is wider than it is tall (desktop, phone on its side).
 * `safe` is the design-space area kept clear for the GUI shell's bars.
 */
export const LAYOUTS = {
  /** contentTop/Bottom: the vertical band holding logo, win counter and board */
  portrait: { w: 1080, h: 1920, contentTop: 190, contentBottom: 1340 },
  landscape: { w: 1920, h: 1080, contentTop: 90, contentBottom: 940 },
} as const;

export interface GameOptions {
  host: HTMLElement;
  data: DemoData;
  title: string;
  currency?: string;
  betLevels?: number[];
  startBalance?: number;
}

export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly app = new Application();
  rgs!: LocalRgs;
  balance: number;
  betIndex: number;
  readonly betLevels: number[];
  readonly currency: string;
  speed: SpeedPreset = SPEEDS.normal;
  busy = false;
  force: ForceOption = 'none';
  mode: LayoutMode = 'portrait';
  private laidOut: LayoutMode | null = null;
  /** screen space (CSS px) taken by the GUI shell's top and bottom bars */
  private insets = { top: 0, bottom: 0 };

  setInsets(top: number, bottom: number) {
    this.insets = { top, bottom };
    if (this.scene) this.layout();
  }
  private _calm = false;
  get reducedMotion() { return this._calm; }
  set reducedMotion(v: boolean) {
    this._calm = v;
    if (this.scene) this.scene.camera.calm = v;
  }

  private bg = new Graphics();
  private bgFs = new Graphics();
  private root = new Container();
  private player!: BookPlayer;
  private assets!: SymbolArt;
  private scene!: {
    camera: Camera;
    board: Board;
    title: Text;
    counter: WinCounter;
    fsLabel: Text;
    banner: Banner;
    bigWin: BigWin;
  };

  constructor(private opts: GameOptions) {
    this.currency = opts.currency ?? 'USDT';
    this.betLevels = opts.betLevels ?? [0.2, 0.4, 1, 2, 5, 10, 20, 50, 100];
    this.betIndex = 2;
    this.balance = opts.startBalance ?? 1000;
  }

  get bet() { return this.betLevels[this.betIndex]!; }
  get data() { return this.opts.data; }
  money = (x: number) => `${x.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${this.currency}`;
  private fmtX = (betMultiple: number) => this.money(betMultiple * this.bet);

  async init() {
    const params = new URLSearchParams(location.search);
    await this.app.init({
      resizeTo: this.opts.host,
      antialias: true,
      background: 0x07021a,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      preference: params.get('renderer') === 'webgpu' ? 'webgpu' : 'webgl',
    });
    this.opts.host.appendChild(this.app.canvas);
    const ticker = this.app.ticker;
    this.assets = new SymbolArt(this.app.renderer);
    const assets = this.assets;
    const fxTex = new FxTextures(this.app.renderer);

    this.bgFs.alpha = 0;
    const ambient = new Particles(ticker);
    this.app.stage.addChild(this.bg, this.bgFs, ambient, this.root);
    setInterval(() => {
      if (!this.reducedMotion) ambient.drift(this.app.screen.width, this.app.screen.height, assets.glow(), this.bgFs.alpha > 0.5 ? 0xff7ab8 : 0x9f7bff);
    }, 220);

    const camera = new Camera(ticker, LAYOUTS.portrait.w, LAYOUTS.portrait.h);
    this.root.addChild(camera);
    const world = camera.content;

    const boardFx = new Fx(ticker, fxTex);
    const board = new Board(ticker, assets, boardFx, this.data.game.cols, this.data.game.rows, 172);
    world.addChild(board);

    const title = new Text({ text: this.opts.title, style: style(72, 0xffd54f, 0x3a0a00) });
    title.anchor.set(0.5);
    gsap.to(title.scale, { x: 1.03, y: 1.03, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    world.addChild(title);

    const counter = new WinCounter(this.fmtX);
    world.addChild(counter);
    const fsLabel = new Text({ text: '', style: style(54, 0xffffff) });
    fsLabel.anchor.set(0.5);
    world.addChild(fsLabel);
    const flyLayer = new Container();
    world.addChild(flyLayer);

    const banner = new Banner(LAYOUTS.portrait.w, LAYOUTS.portrait.h);
    const overlayFx = new Fx(ticker, fxTex);
    const bigWin = new BigWin(LAYOUTS.portrait.w, LAYOUTS.portrait.h, overlayFx, this.fmtX);
    this.root.addChild(banner, bigWin, overlayFx);
    this.scene = { camera, board, title, counter, fsLabel, banner, bigWin };

    this.rgs = new LocalRgs(this.data);
    await this.rgs.init();

    const toWorld = (p: { x: number; y: number }) => ({ x: board.x + p.x * board.scale.x, y: board.y + p.y * board.scale.y });
    const flyWin = (from: { x: number; y: number }, amountX: number) =>
      new Promise<void>((resolve) => {
        const t = new Text({ text: this.fmtX(amountX), style: style(46, 0xffffff) });
        t.anchor.set(0.5);
        const w = toWorld(from);
        t.position.set(w.x, w.y);
        flyLayer.addChild(t);
        const tx = counter.x;
        const ty = counter.y + 40;
        gsap.timeline({
          onComplete: () => {
            t.destroy();
            boardFx.burst((tx - board.x) / board.scale.x, (ty - board.y) / board.scale.y, 0xffd54f, 0.25);
            resolve();
          },
        })
          .fromTo(t.scale, { x: 0.2, y: 0.2 }, { x: 1.2, y: 1.2, duration: 0.25, ease: 'back.out(3)' })
          .to(t, { x: tx, duration: 0.5, ease: 'power1.inOut' }, 0.45)
          .to(t, { y: ty, duration: 0.5, ease: 'back.in(1.4)' }, 0.45)
          .to(t.scale, { x: 0.5, y: 0.5, duration: 0.5 }, 0.45)
          .to(t, { alpha: 0, duration: 0.12 }, 0.85);
      });

    const info = this.data.info;
    this.player = new BookPlayer({
      board,
      camera,
      counter,
      banner,
      bigWin,
      bus: this.bus,
      speed: () => this.speed,
      fmt: this.fmtX,
      scatterId: info?.scatter.symbolId ?? 'S',
      triggerCount: info?.scatter.triggerCount ?? 4,
      retriggerCount: info?.scatter.retriggerCount ?? 3,
      setMode: (m) => gsap.to(this.bgFs, { alpha: m === 'freeSpins' ? 1 : 0, duration: 0.8 }),
      setSpinsLeft: (n) => {
        fsLabel.text = n === null ? '' : `FREE SPINS\n${n}`;
        if (n !== null) gsap.fromTo(fsLabel.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(3)' });
      },
      flyWin,
      boardFocus: () => ({ x: board.x + (board.pixelWidth * board.scale.x) / 2, y: board.y + (board.pixelHeight * board.scale.y) / 2 }),
    });

    this.layout();
    window.addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe(this.opts.host);

    const intro = this.data.modes.base.books.find((b) => b.payout === 0) ?? this.data.modes.base.books[0]!;
    const first = (intro.events as { type: string; grid?: string[][] }[]).find((e) => e.type === 'reveal');
    if (first?.grid) await board.drop(first.grid, this.speed);
  }

  private layout() {
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    const grad = (a: number, b: number) =>
      new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: a }, { offset: 1, color: b }], textureSpace: 'local' });
    this.bg.clear().rect(0, 0, sw, sh).fill(grad(0x2a0b5c, 0x07021a));
    this.bgFs.clear().rect(0, 0, sw, sh).fill(grad(0x6b0f3a, 0x12021a));

    const mode: LayoutMode = sw / sh > 1.1 ? 'landscape' : 'portrait';
    const L = LAYOUTS[mode];
    const { camera, board, title, counter, fsLabel, banner, bigWin } = this.scene;
    if (mode !== this.laidOut) {
      this.laidOut = mode;
      this.mode = mode;
      camera.setSize(L.w, L.h);
      banner.resize(L.w, L.h);
      bigWin.resize(L.w, L.h);
      if (mode === 'portrait') {
        board.scale.set(1);
        board.position.set((L.w - board.pixelWidth) / 2, 460);
        title.position.set(L.w / 2, 245);
        title.style.fontSize = 72;
        counter.position.set(L.w / 2, 360);
        fsLabel.position.set(L.w - 150, 360);
        fsLabel.style.fontSize = 40;
      } else {
        const bh = 790;
        const sc = bh / board.pixelHeight;
        board.scale.set(sc);
        board.position.set((L.w - board.pixelWidth * sc) / 2, 140);
        title.position.set(L.w / 2, 140);
        title.style.fontSize = 64;
        const sideX = (L.w - board.pixelWidth * sc) / 4;
        counter.position.set(sideX, L.h / 2 - 80);
        fsLabel.position.set(L.w - sideX, L.h / 2 - 30);
        fsLabel.style.fontSize = 54;
      }
      this.bus.emit('layout', { mode });
    }
    // fit the content band into the space between the shell's bars
    const availH = Math.max(100, sh - this.insets.top - this.insets.bottom);
    const contentH = L.contentBottom - L.contentTop;
    const s = Math.min(sw / L.w, availH / contentH);
    this.root.scale.set(s);
    this.root.position.set((sw - L.w * s) / 2, this.insets.top + (availH - contentH * s) / 2 - L.contentTop * s);
  }

  /** PNG data URL of a symbol (paytable, history). */
  async symbolImage(cell: string): Promise<string> {
    const sp = new Sprite(this.assets.get(cell));
    const url = await this.app.renderer.extract.base64({ target: sp, format: 'png' });
    sp.destroy();
    return url;
  }

  async spin(mode: 'base' | 'bonusBuy' = 'base'): Promise<number | null> {
    if (this.busy) return null;
    const cost = mode === 'bonusBuy' ? (this.data.modes.bonusBuy?.cost ?? 100) : 1;
    const bet = this.bet;
    const price = cost * bet;
    if (price > this.balance + 1e-9) {
      this.bus.emit('balance', { balance: this.balance });
      return null;
    }
    this.busy = true;
    this.balance -= price;
    this.bus.emit('balance', { balance: this.balance });
    this.bus.emit('roundStart', { bet, mode });
    try {
      const { book, record } = await this.rgs.play(mode, this.force);
      const payoutX = await this.player.play(book);
      const win = payoutX * bet;
      this.balance += win;
      this.bus.emit('balance', { balance: this.balance });
      this.bus.emit('roundResult', { time: Date.now(), mode, bet, cost, payoutX, win, bookId: book.id, nonce: record.nonce, forced: record.forced });
      return win;
    } finally {
      this.busy = false;
    }
  }
}
