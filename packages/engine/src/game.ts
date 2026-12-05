import { gsap } from 'gsap';
import { Application, Container, FillGradient, Graphics, Text } from 'pixi.js';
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

/** Mobile-first portrait design space; landscape letterboxes around it. */
export const DESIGN = { w: 1080, h: 1920 };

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

  private bg = new Graphics();
  private bgFs = new Graphics();
  private root = new Container();
  private player!: BookPlayer;

  constructor(private opts: GameOptions) {
    this.currency = opts.currency ?? 'USDT';
    this.betLevels = opts.betLevels ?? [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
    this.betIndex = 2;
    this.balance = opts.startBalance ?? 1000;
  }

  get bet() { return this.betLevels[this.betIndex]!; }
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
    const { w: W, h: H } = DESIGN;
    const ticker = this.app.ticker;
    const assets = new SymbolArt(this.app.renderer);
    const fxTex = new FxTextures(this.app.renderer);

    // full-screen background (redrawn on resize) + free-spins palette
    this.bgFs.alpha = 0;
    const ambient = new Particles(ticker);
    this.app.stage.addChild(this.bg, this.bgFs, ambient, this.root);
    setInterval(() => ambient.drift(this.app.screen.width, this.app.screen.height, assets.glow(), this.bgFs.alpha > 0.5 ? 0xff7ab8 : 0x9f7bff), 220);

    const camera = new Camera(ticker, W, H);
    this.root.addChild(camera);
    const world = camera.content;

    const title = new Text({ text: this.opts.title, style: style(66, 0xffd54f, 0x3a0a00) });
    title.anchor.set(0.5);
    title.position.set(W / 2, 150);
    gsap.to(title.scale, { x: 1.03, y: 1.03, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    world.addChild(title);

    const boardFx = new Fx(ticker, fxTex);
    const board = new Board(ticker, assets, boardFx, this.opts.data.game.cols, this.opts.data.game.rows, 172);
    board.position.set((W - board.pixelWidth) / 2, 440);
    world.addChild(board);

    const counter = new WinCounter(this.fmtX);
    counter.position.set(W / 2, 330);
    world.addChild(counter);

    const fsLabel = new Text({ text: '', style: style(54, 0xffffff) });
    fsLabel.anchor.set(0.5, 0);
    fsLabel.position.set(W / 2, board.y + board.pixelHeight + 50);
    world.addChild(fsLabel);

    const flyLayer = new Container();
    world.addChild(flyLayer);

    const banner = new Banner(W, H);
    const overlayFx = new Fx(ticker, fxTex);
    const bigWin = new BigWin(W, H, overlayFx, this.fmtX);
    this.root.addChild(banner, bigWin, overlayFx);

    this.rgs = new LocalRgs(this.opts.data);
    await this.rgs.init();

    const flyWin = (from: { x: number; y: number }, amountX: number) =>
      new Promise<void>((resolve) => {
        const t = new Text({ text: this.fmtX(amountX), style: style(46, 0xffffff) });
        t.anchor.set(0.5);
        t.position.set(board.x + from.x, board.y + from.y);
        flyLayer.addChild(t);
        const tl = gsap.timeline({
          onComplete: () => {
            t.destroy();
            boardFx.burst(counter.x - board.x, counter.y + 40 - board.y, 0xffd54f, 0.25);
            resolve();
          },
        });
        tl.fromTo(t.scale, { x: 0.2, y: 0.2 }, { x: 1.2, y: 1.2, duration: 0.25, ease: 'back.out(3)' })
          .to(t, { x: counter.x, duration: 0.5, ease: 'power1.inOut' }, 0.45)
          .to(t, { y: counter.y + 40, duration: 0.5, ease: 'back.in(1.4)' }, 0.45)
          .to(t.scale, { x: 0.5, y: 0.5, duration: 0.5 }, 0.45)
          .to(t, { alpha: 0, duration: 0.12 }, 0.85);
      });

    this.player = new BookPlayer({
      board,
      camera,
      counter,
      banner,
      bigWin,
      bus: this.bus,
      speed: () => this.speed,
      fmt: this.fmtX,
      scatterId: 'S',
      triggerCount: 4,
      retriggerCount: 3,
      setMode: (m) => gsap.to(this.bgFs, { alpha: m === 'freeSpins' ? 1 : 0, duration: 0.8 }),
      setSpinsLeft: (n) => {
        fsLabel.text = n === null ? '' : `FREE SPINS  ${n}`;
        if (n !== null) gsap.fromTo(fsLabel.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(3)' });
      },
      flyWin,
      boardFocus: () => ({ x: W / 2, y: board.y + board.pixelHeight / 2 }),
    });

    this.layout();
    window.addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe(this.opts.host);

    const intro = this.opts.data.modes.base.books.find((b) => b.payout === 0) ?? this.opts.data.modes.base.books[0]!;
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
    const s = Math.min(sw / DESIGN.w, sh / DESIGN.h);
    this.root.scale.set(s);
    this.root.position.set((sw - DESIGN.w * s) / 2, Math.max(0, (sh - DESIGN.h * s) / 2));
  }

  async spin(mode: 'base' | 'bonusBuy' = 'base') {
    if (this.busy) return;
    const cost = mode === 'bonusBuy' ? (this.opts.data.modes.bonusBuy?.cost ?? 100) : 1;
    const price = cost * this.bet;
    if (price > this.balance + 1e-9) {
      this.bus.emit('balance', { balance: this.balance });
      return;
    }
    this.busy = true;
    this.balance -= price;
    this.bus.emit('balance', { balance: this.balance });
    this.bus.emit('roundStart', { bet: this.bet, mode });
    try {
      const { book } = await this.rgs.play(mode, this.force);
      const payoutX = await this.player.play(book);
      this.balance += payoutX * this.bet;
      this.bus.emit('balance', { balance: this.balance });
    } finally {
      this.busy = false;
    }
  }
}
