// PixiJS without eval: the pages run under a strict Content Security Policy (no 'unsafe-eval')
import 'pixi.js/unsafe-eval';
import { gsap } from 'gsap';
import { Application, Assets, Container, FillGradient, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { SoundKit, type SoundTheme } from './audio.js';
import { createWheelFeature, type WheelInfo } from './wheelFeature.js';
import { Rain, StormBackdrop, type BackdropPalette } from './backdrop.js';
import { Board, SymbolView } from './board.js';
import { JackpotBar, type JackpotTier } from './jackpots.js';
import { EventBus, type GameEvents } from './bus.js';
import { Camera } from './camera.js';
import { Fx, FxTextures } from './fx.js';
import { Banner, BigWin, FONT, WinCounter, WinTag, fonts, style } from './hud.js';
import { LocalRgs, type DemoData, type ForceOption, type ResumeRound, type RgsLike } from './localRgs.js';
import { Particles } from './particles.js';
import { BookPlayer } from './player.js';
import { SPEEDS, type SpeedPreset } from './presets.js';
import { SymbolArt, setSymbolColors } from './symbolArt.js';

export type LayoutMode = 'portrait' | 'landscape';

/**
 * Two scene layouts. Portrait is the mobile-first default; landscape is used
 * whenever the screen is wider than it is tall (desktop, phone on its side).
 * `safe` is the design-space area kept clear for the GUI shell's bars.
 */
/** Short money label for coins: 2.5 → "2.50", 1234 → "1.2K". */
export function compactMoney(x: number) {
  if (x >= 1e6) return `${+(x / 1e6).toFixed(x >= 1e7 ? 0 : 1)}M`;
  if (x >= 1e4) return `${+(x / 1e3).toFixed(x >= 1e5 ? 0 : 1)}K`;
  if (x >= 1000) return x.toLocaleString('en', { maximumFractionDigits: 0 });
  return x.toLocaleString('en', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export const LAYOUTS = {
  /** contentTop/Bottom: the vertical band holding logo, win counter and board */
  portrait: { w: 1080, h: 1920, contentTop: 190, contentBottom: 1340 },
  landscape: { w: 1920, h: 1080, contentTop: 110, contentBottom: 1010 },
} as const;

export interface GameOptions {
  host: HTMLElement;
  data: DemoData;
  title: string;
  currency?: string;
  betLevels?: number[];
  startBalance?: number;
  /** scene colours: base and feature background gradients (top, bottom), ambient particle tints */
  palette?: { bg: [number, number]; bgFeature: [number, number]; ambient: [number, number]; title?: number };
  /** animated storm scene instead of the flat gradient */
  backdrop?: BackdropPalette;
  /** procedural sound; false to switch off */
  sound?: Partial<SoundTheme> | false;
  /** painted art (URLs); anything missing falls back to the procedural placeholders */
  art?: { /** symbol ids painted as full tiles (drawn edge to edge) */ tiles?: string[]; /** per-symbol scale inside the cell (overrides the defaults) */ fit?: Record<string, number>; /** glow colours matching the painted art */ colors?: Record<string, number>; symbols?: Record<string, string>; logo?: string; background?: string; backgroundPortrait?: string; frame?: string; frameInset?: { x: number; y: number }; reels?: string; frameBeam?: string; frameCorner?: string; frameCrest?: string; /** repeat the beam at its own proportions instead of stretching it */ frameTile?: boolean; /** carved stone frame drawn in code (matches the wheel's stone rim) */ frameStone?: boolean; /** painted strip run round the inside of the stone frame */ frameBand?: string; /** slim gilded frame (gold bar, blue channel, stepped corner brackets) */ frameGilded?: boolean; /** painted corner bracket for the gilded frame (drawn for the top-left; mirrored), its inside corner as fractions of the image, and its arm thickness in image pixels */ frameOrnament?: string; frameOrnamentAnchor?: [number, number]; frameOrnamentArm?: number; /** symbol ids that glint while idle (gems) */ sparkle?: string[]; /** premium symbols whose frames catch a light sweep while idle */ shine?: string[]; /** symbols wrapped in a fire orb */ aura?: string[]; /** painted prize-wheel rim (transparent centre), its opening as a fraction of the outer radius, and where its fixed ornaments sit (radians) */ wheelRim?: string; wheelRimInner?: number; wheelRimMark?: number; /** painted emblem for the wheel hub */ wheelHub?: string; /** hero art behind the big-win screen */ bigWinHero?: string; /** power bar: crest for its ends and a gold strip for its rails */ meterCap?: string; meterBand?: string; /** the power bar's corner ornament (drawn for the top-left), its inside corner and arm thickness in image pixels; defaults to the frame ornament */ meterCorner?: string; meterCornerAnchor?: [number, number]; meterCornerArm?: number; /** painted ticker (drawn pointing down) and its tip as fractions of the image */ wheelPointer?: string; wheelPointerTip?: [number, number] };
  /** display font family for coin values, jackpots and headlines (must be loaded by the page) */
  displayFont?: string;
  /** face for win amounts and big-win headlines */
  numberFont?: string;
  /** round server: defaults to the in-browser demo maths; pass the platform client for real sessions */
  rgs?: RgsLike;
  /** how coin and jackpot values read: multiples of the bet (Booming style) or money */
  coinValues?: 'multiplier' | 'money';
  /** how the base reels spin: falling stacks (default) or classic reel strips */
  spinStyle?: 'drop' | 'reels';
  /** how wins travel to the win plate */
  winFlight?: 'energy' | 'coins';
}

const DEFAULT_PALETTE = { bg: [0x2a0b5c, 0x07021a], bgFeature: [0x6b0f3a, 0x12021a], ambient: [0x9f7bff, 0xff7ab8] } as const;

export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly app = new Application();
  rgs!: RgsLike;
  /** set when the game is replaying a recorded round */
  replay?: { bet: number; mode: string };
  balance: number;
  betIndex: number;
  readonly betLevels: number[];
  currency: string;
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
    if (this.backdrop) {
      this.backdrop.calm = v;
      this.backdrop.rain.visible = !v;
    }
    if (this.frontRain) this.frontRain.visible = !v;
  }

  private bg = new Graphics();
  private backdrop?: StormBackdrop;
  private paintedBg = false;
  private halo?: Sprite;
  /** wheel games: prize wheel, meter and feature controller */
  private wheel?: ReturnType<typeof createWheelFeature>;
  /** synthesised sound effects and soundtrack */
  sound?: SoundKit;
  private haloFlash?: Sprite;
  private frontRain?: Rain;
  private bgFs = new Graphics();
  private root = new Container();
  private player!: BookPlayer;
  private assets!: SymbolArt;
  private scene!: {
    camera: Camera;
    board: Board;
    title: Text;
    counter: WinCounter;
    jackpots?: JackpotBar;
    logo?: Sprite;
    banner: Banner;
    bigWin: BigWin;
  };

  constructor(private opts: GameOptions) {
    this.currency = opts.currency ?? 'USDT';
    this.betLevels = opts.betLevels ?? [0.2, 0.4, 1, 2, 5, 10, 20, 50, 100];
    this.betIndex = 2;
    this.balance = opts.startBalance ?? 1000;
  }

  /** operator free spins in play: their bet is fixed by the grant, so the bet can't change until they're used */
  get freeBet(): number | undefined { return this.rgs?.freeRound?.('base')?.bet; }
  get bet() { return this.freeBet ?? this.betLevels[this.betIndex]!; }
  /** fun play: play money, the balance is labelled Fun */
  fun = false;

  /** select an exact bet (adds it to the levels if missing), e.g. for replays */
  forceBet(x: number) {
    let i = this.betLevels.findIndex((b) => Math.abs(b - x) < 1e-9);
    if (i < 0) {
      this.betLevels.push(x);
      this.betLevels.sort((a, b) => a - b);
      i = this.betLevels.indexOf(x);
    }
    this.betIndex = i;
  }
  get data() { return this.opts.data; }
  /** decimals for money (more for BTC/ETH ladders) */
  moneyDp = 2;
  money = (x: number) => {
    const n = x.toLocaleString('en', { minimumFractionDigits: this.moneyDp, maximumFractionDigits: this.moneyDp });
    // dollar-pegged currencies read as plain dollars
    return /^(USD|USDT|USDC)$/i.test(this.currency) ? `$${n}` : `${n} ${this.currency}`;
  };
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
    if (this.opts.sound !== false) this.sound = new SoundKit(this.bus, this.opts.sound || {});
    const ambient = new Particles(ticker);
    this.app.stage.addChild(this.bg, this.bgFs);
    if (this.opts.backdrop) {
      this.backdrop = new StormBackdrop(ticker, assets.glow(), this.opts.backdrop);
      this.app.stage.addChild(this.backdrop);
    }
    this.app.stage.addChild(ambient, this.root);
    if (this.opts.backdrop) {
      // a few big close drops in front of everything
      this.frontRain = new Rain(ticker, 60, [0.9, 1.3], 0.45);
      this.app.stage.addChild(this.frontRain);
    }
    // painted art overrides (AI art drops in here)
    const art = this.opts.art;
    const load = async (url?: string) => {
      if (!url) return undefined;
      const t = (await Assets.load(url).catch(() => undefined)) as Texture | undefined;
      document.dispatchEvent(new CustomEvent('sm:load'));
      // painted art is drawn well below its source size: mipmaps keep edges smooth instead of shimmering
      if (t) {
        t.source.autoGenerateMipmaps = true;
        t.source.style.mipmapFilter = 'linear';
        t.source.updateMipmaps();
      }
      return t;
    };
    if (art?.symbols) for (const [id, url] of Object.entries(art.symbols)) { const t = await load(url); if (t) assets.override(id, t); }
    const bgTex = await load(art?.background);
    const bgTall = await load(art?.backgroundPortrait);
    // a painted scene replaces the soft bokeh and shows through the reel glass
    this.paintedBg = !!bgTex;
    if (bgTex) Board.frame.glass = this.data.game.mechanic === 'wheelRespin' ? 0.97 : art?.frameBeam ? 0.45 : 0.8;
    const tiles = new Set(art?.tiles ?? []);
    if (art?.colors) setSymbolColors(art.colors);
    SymbolView.fit = (c) => (art?.fit?.[c] ?? (tiles.has(c) ? 0.97 : /^L\d/.test(c) ? 0.8 : /^H\d/.test(c) ? 0.97 : 0.94));
    if (bgTex && this.backdrop) this.backdrop.setPainted(bgTex, bgTall);
    const logoTex = await load(art?.logo);
    setInterval(() => {
      if (!this.reducedMotion && !this.paintedBg) ambient.drift(this.app.screen.width, this.app.screen.height, assets.glow(), this.bgFs.alpha > 0.5 ? (this.opts.palette ?? DEFAULT_PALETTE).ambient[1] : (this.opts.palette ?? DEFAULT_PALETTE).ambient[0]);
    }, 220);

    const camera = new Camera(ticker, LAYOUTS.portrait.w, LAYOUTS.portrait.h);
    this.root.addChild(camera);
    const world = camera.content;

    const boardFx = new Fx(ticker, fxTex);
    if (this.opts.displayFont) fonts.display = `${this.opts.displayFont}, ${FONT}`;
    if (this.opts.numberFont) fonts.numbers = `${this.opts.numberFont}, ${fonts.display}`;
    const ways = this.data.info?.mechanic === 'waysHoldWin';
    const cell = this.data.game.cols <= 5 ? 200 : 172;
    const board = new Board(ticker, assets, boardFx, this.data.game.cols, this.data.game.rows, cell);
    if (this.sound) this.sound.reels = this.data.game.cols;
    SymbolView.fmt = this.opts.coinValues === 'money' ? (x) => compactMoney(x * this.bet) : (x) => `${compactMoney(x)}×`;
    const paying = this.data.info?.symbols.filter((s) => s.role === 'low' || s.role === 'high').map((s) => s.id);
    if (paying?.length) board.streamIds = paying;
    board.spinStyle = this.opts.spinStyle ?? 'drop';
    board.winFlight = this.opts.winFlight ?? 'energy';
    board.sparkleIds = new Set(art?.sparkle ?? []);
    board.shineIds = new Set(art?.shine ?? []);
    board.auraIds = new Set(art?.aura ?? []);
    const reelTex = await load(art?.reels);
    if (reelTex) board.setReelArt(reelTex);
    const frameTex = await load(art?.frame);
    if (frameTex) board.setFrameArt(frameTex, art?.frameInset);
    const beamTex = await load(art?.frameBeam);
    if (art?.frameGilded) board.setGildedFrame({ cornerArt: await load(art?.frameOrnament), cornerAnchor: art?.frameOrnamentAnchor, cornerArm: art?.frameOrnamentArm });
    else if (art?.frameStone) board.setStoneFrame({ band: await load(art?.frameBand) });
    else if (beamTex) board.setBeamFrame(beamTex, { corner: await load(art?.frameCorner), crest: await load(art?.frameCrest), tile: art?.frameTile, thickness: art?.frameTile ? Math.round(cell * 0.4) : undefined });
    // stage lighting: a cool glow behind the reels and a slow light sweep across them
    if (this.opts.backdrop) {
      const halo = new Sprite(fxTex.glow);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.tint = this.opts.backdrop.bolt;
      halo.alpha = 0.55;
      world.addChild(halo);
      gsap.to(halo, { alpha: 0.35, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
      this.halo = halo;
      // lightning lights up the reels: a cold flash behind the board on every strike
      const flash = new Sprite(fxTex.glow);
      flash.anchor.set(0.5);
      flash.blendMode = 'add';
      flash.tint = 0xdff4ff;
      flash.alpha = 0;
      world.addChild(flash);
      this.haloFlash = flash;
      if (this.backdrop)
        this.backdrop.onStrike = (_x, power) => {
          gsap.killTweensOf(flash);
          gsap.timeline().set(flash, { alpha: 0.95 * power }).to(flash, { alpha: 0.3 * power, duration: 0.06 }).to(flash, { alpha: 0.75 * power, duration: 0.05 }).to(flash, { alpha: 0, duration: 0.9, ease: 'power2.out' });
          this.bus.emit('strike', { power });
        };
    }
    world.addChild(board);
    {
      const sweep = new Sprite(fxTex.band);
      sweep.anchor.set(0.5);
      sweep.blendMode = 'add';
      sweep.rotation = 0.35;
      sweep.alpha = 0.16;
      sweep.height = board.pixelHeight * 1.8;
      sweep.width = board.cellSize * 1.6;
      const clip = new Graphics().rect(0, 0, board.pixelWidth, board.pixelHeight).fill(0xffffff);
      board.addChild(clip, sweep);
      sweep.mask = clip;
      sweep.y = board.pixelHeight / 2;
      gsap.fromTo(sweep, { x: -board.cellSize * 2 }, { x: board.pixelWidth + board.cellSize * 2, duration: 2.2, ease: 'power1.inOut', repeat: -1, repeatDelay: 5 });
    }

    const title = new Text({ text: this.opts.title, style: style(76, this.opts.palette?.title ?? 0xffd36e, 0x2a0a00, { letterSpacing: 2 }) });
    title.anchor.set(0.5);
    let logo: Sprite | undefined;
    if (logoTex) {
      logo = new Sprite(logoTex);
      logo.anchor.set(0.5);
      title.visible = false;
      world.addChild(logo);
    }
    gsap.to(title.scale, { x: 1.03, y: 1.03, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    world.addChild(title);

    const jp = this.data.info?.jackpots;
    const jackpots = jp ? new JackpotBar(jp, fxTex.glow, (x) => `${x.toLocaleString('en')}×`) : undefined;
    if (jackpots) world.addChild(jackpots);
    const maxWin = this.data.info?.maxWin;
    const counter = new WinCounter(this.fmtX, fxTex.glow, maxWin ? `WIN UP TO ${maxWin.toLocaleString('en')}×` : '');
    counter.onCount = (seconds) => this.bus.emit('countUp', { seconds });
    world.addChild(counter);
    const tagLayer = new Container();
    world.addChild(tagLayer);
    // win energy lands on the plate's amount, converted into board space every frame
    board.energyTarget = () => {
      const t = counter.target;
      return { x: (t.x - board.x) / board.scale.x, y: (t.y - board.y) / board.scale.y };
    };

    const banner = new Banner(LAYOUTS.portrait.w, LAYOUTS.portrait.h);
    const overlayFx = new Fx(ticker, fxTex);
    const bigWin = new BigWin(LAYOUTS.portrait.w, LAYOUTS.portrait.h, overlayFx, this.fmtX);
    bigWin.onLand = () => this.bus.emit('bigWinLand', {});
    const heroTex = await load(art?.bigWinHero);
    if (heroTex) bigWin.setHero(heroTex);
    bigWin.backdrop = camera;
    this.root.addChild(banner, bigWin, overlayFx);
    this.scene = { camera, board, title, counter, banner, bigWin, jackpots, logo };

    this.rgs = this.opts.rgs ?? new LocalRgs(this.data);
    const start = await this.rgs.init();
    if (start) {
      if (start.balance !== undefined) this.balance = start.balance;
      if (start.currency) this.currency = start.currency;
      if (start.fun) this.fun = true;
      if (start.betLevels?.length) {
        this.betLevels.splice(0, this.betLevels.length, ...start.betLevels);
        // the platform ladder runs 0.1, 0.2, 0.4, 0.6, 1 … (USD-equivalent): start at about 1
        this.betIndex = Math.min(this.betLevels.length - 1, 4);
        const min = Math.min(...this.betLevels);
        this.moneyDp = Math.max(2, Math.min(8, Math.ceil(-Math.log10(min)) + 1));
      }
      // operator free spins: show their bet on the bet control
      const free = this.rgs.freeRound?.();
      if (free) this.forceBet(free.bet);
      // a free bonus round (e.g. from a booster pack): the next spin plays it, at no cost
      if (free?.mode && free.mode !== 'base' && this.data.modes[free.mode]) {
        this.pendingBonus = free.mode;
        setTimeout(() => this.bus.emit('notice', { message: 'Your free bonus round is starting.' }), 600);
      }
      if (start.resume) {
        this.pendingResume = start.resume;
        // the shell's notice bar is up once the intro is gone
        setTimeout(() => this.bus.emit('notice', { message: 'Your last bonus round was interrupted. Its win is already paid. Press spin to watch the rest.' }), 1500);
      }
      if (start.replay) {
        this.replay = start.replay;
        this.forceBet(start.replay.bet);
        this.balance = Math.max(this.balance, start.replay.bet * (this.data.modes[start.replay.mode]?.cost ?? this.data.modes.bonusBuy?.cost ?? 100));
      }
    }

    const toWorld = (p: { x: number; y: number }) => ({ x: board.x + p.x * board.scale.x, y: board.y + p.y * board.scale.y });
    const winTag = (from: { x: number; y: number }, amountX: number, color: number) => {
      const tag = new WinTag(this.fmtX(amountX), color);
      const w = toWorld(from);
      tag.position.set(w.x, w.y);
      tag.scale.set(board.scale.x * 0.6);
      tag.alpha = 0;
      tagLayer.addChild(tag);
      const s = board.scale.x;
      gsap.to(tag, { alpha: 1, duration: 0.15, delay: 0.12 });
      gsap.to(tag.scale, { x: s, y: s, duration: 0.4, delay: 0.12, ease: 'back.out(2.6)' });
      return () => {
        gsap.killTweensOf([tag, tag.scale]);
        gsap.to(tag, { y: tag.y - 50, alpha: 0, duration: 0.35, ease: 'power2.in', onComplete: () => tag.destroy({ children: true }) });
      };
    };

    const info = this.data.info;
    const wheelGame = this.data.game.mechanic === 'wheelRespin';
    const winfo = info as unknown as WheelInfo | undefined;
    const setMode = (m: 'base' | 'freeSpins') => {
      gsap.to(this.bgFs, { alpha: m === 'freeSpins' ? 1 : 0, duration: 0.8 });
      this.backdrop?.setFeature(m === 'freeSpins');
    };
    const rimTex = wheelGame ? await load(art?.wheelRim) : undefined;
    const hubTex = wheelGame ? await load(art?.wheelHub) : undefined;
    const pointerTex = wheelGame ? await load(art?.wheelPointer) : undefined;
    const meterCapTex = wheelGame ? await load(art?.meterCap) : undefined;
    const meterBandTex = wheelGame ? await load(art?.meterBand) : undefined;
    const meterCornerTex = wheelGame ? await load(art?.meterCorner ?? (art?.frameGilded ? art?.frameOrnament : undefined)) : undefined;
    this.wheel = wheelGame && winfo
      ? createWheelFeature({
          world,
          board,
          camera,
          counter,
          banner,
          bus: this.bus,
          glowTex: fxTex.glow,
          info: winfo,
          speed: () => this.speed,
          fmt: this.fmtX,
          setMode,
          strike: () => this.backdrop?.strike(),
          title: logo ?? title,
          symbolTex: (id) => this.assets.get(id),
          rimArt: rimTex ? { tex: rimTex, inner: art?.wheelRimInner ?? 0.66, mark: art?.wheelRimMark } : undefined,
          hubArt: hubTex,
          pointerArt: pointerTex ? { tex: pointerTex, tip: art?.wheelPointerTip ?? [0.5, 1] } : undefined,
          meterArt: { cap: meterCapTex, band: meterBandTex, corner: meterCornerTex ? (art?.meterCorner ? { tex: meterCornerTex, anchor: art.meterCornerAnchor ?? [0.5, 0.5], arm: art.meterCornerArm } : { tex: meterCornerTex, anchor: art?.frameOrnamentAnchor ?? [0.41, 0.374], arm: art?.frameOrnamentArm }) : undefined },
          pool: (info?.symbols ?? []).filter((x) => x.role === 'high' || x.role === 'low').map((x) => x.id),
        })
      : undefined;
    if (this.wheel) this.bus.on('roundStart', () => this.wheel!.reset());
    this.player = new BookPlayer({
      board,
      camera,
      counter,
      banner,
      bigWin,
      bus: this.bus,
      speed: () => this.speed,
      fmt: this.fmtX,
      isTrigger: wheelGame ? (c) => c === (winfo?.bolt.symbolId ?? 'B') : ways ? (c) => c.startsWith('C:') : (c) => c === (info?.scatter?.symbolId ?? 'S'),
      linkTriggers: !ways,
      triggerCount: wheelGame ? 3 : ways ? info?.holdWin?.triggerCount ?? 6 : info?.scatter?.triggerCount ?? 4,
      wheel: this.wheel?.feature,
      retriggerCount: info?.scatter?.retriggerCount ?? 3,
      jackpot: (n) => (info?.jackpots as Record<string, number> | undefined)?.[n] ?? 0,
      setMode,
      onJackpot: (t) => jackpots?.hit(t as JackpotTier),
      strike: () => this.backdrop?.strike(),
      setSpinsLeft: (n, caption) => counter.setSpins(n, caption),
      winTag,
      boardFocus: () => ({ x: board.x + (board.pixelWidth * board.scale.x) / 2, y: board.y + (board.pixelHeight * board.scale.y) / 2 }),
    });

    this.layout();
    window.addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe(this.opts.host);

  }

  private revealing?: Promise<void>;
  /** the opening drop of symbols; the shell calls it once its intro screen is dismissed (spin waits for it) */
  reveal() {
    if (!this.revealing) {
      const intro = this.data.modes.base.books.find((b) => b.payout === 0) ?? this.data.modes.base.books[0]!;
      const first = (intro.events as { type: string; grid?: string[][] }[]).find((e) => e.type === 'reveal');
      this.revealing = first?.grid ? this.scene.board.drop(first.grid, this.speed) : Promise.resolve();
      // a free bonus round waiting (e.g. from a booster pack) starts on its own once the board is in
      if (this.pendingBonus) void this.revealing.then(() => setTimeout(() => void this.spin(), 650));
    }
    return this.revealing;
  }

  private layout() {
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    const grad = (a: number, b: number) =>
      new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: a }, { offset: 1, color: b }], textureSpace: 'local' });
    const pal = this.opts.palette ?? DEFAULT_PALETTE;
    this.bg.clear().rect(0, 0, sw, sh).fill(grad(pal.bg[0], pal.bg[1]));
    this.bgFs.clear().rect(0, 0, sw, sh).fill(grad(pal.bgFeature[0], pal.bgFeature[1]));

    const mode: LayoutMode = sw / sh > 1.1 ? 'landscape' : 'portrait';
    const L = LAYOUTS[mode];
    const { camera, board, title, counter, banner, bigWin, jackpots, logo } = this.scene;
    this.backdrop?.resize(sw, sh);
    this.frontRain?.resize(sw, sh);
    if (mode !== this.laidOut) {
      this.laidOut = mode;
      this.mode = mode;
      camera.setSize(L.w, L.h);
      banner.resize(L.w, L.h);
      bigWin.resize(L.w, L.h);
      if (this.wheel) {
        // reels left of centre, the prize wheel half off the right edge, meter beside the reels
        if (mode === 'landscape') {
          // reels a little left of centre, half the wheel showing past their right edge,
          // the title column on the left (the meter takes its place in the feature),
          // the win ribbon across the bottom of the frame
          const bh = 690;
          const sc = bh / board.pixelHeight;
          board.scale.set(sc);
          board.position.set(595, 118);
          title.position.set(265, 400);
          title.style.fontSize = 56;
          if (title.width / title.scale.x > 380) title.style.fontSize = Math.floor(56 * (380 / (title.width / title.scale.x)));
          counter.position.set(595 + (board.pixelWidth * sc) / 2, 118 + bh + 104);
          counter.configure('row', 600, { ribbon: true });
          (logo ?? title).renderable = true;
        } else {
          // the top half of the wheel rises over the reels, the win ribbon across its hub,
          // the meter as a bar under the reels; no title (as on phones in the genre)
          const bw = 860;
          const sc = bw / board.pixelWidth;
          board.scale.set(sc);
          board.position.set((L.w - bw) / 2, 560);
          // the win sits under the reels, just above the controls
          counter.position.set(L.w / 2, 560 + board.pixelHeight * sc + 112);
          counter.configure('row', 640, { ribbon: true });
          (logo ?? title).renderable = false;
        }
        this.wheel.layout(mode);
      } else if (mode === 'portrait' && jackpots) {
        // logo, jackpot plaques, reels, then the win plate under the reels
        // a painted frame adds posts on both sides, so the reels shrink a little to keep it on screen
        const bs = this.opts.art?.frameBeam ? 0.9 : 1;
        board.scale.set(bs);
        board.position.set((L.w - board.pixelWidth * bs) / 2, this.opts.art?.frameCrest ? 590 : this.opts.art?.frameBeam ? 478 : 452);
        title.position.set(L.w / 2, 222);
        title.style.fontSize = 74;
        if (title.width / title.scale.x > L.w - 120) title.style.fontSize = Math.floor(74 * ((L.w - 120) / (title.width / title.scale.x)));
        jackpots.position.set(L.w / 2, 348);
        jackpots.layout('row', board.pixelWidth + 20);
        counter.position.set(L.w / 2, board.y + board.pixelHeight * bs + (this.opts.art?.frameBeam ? 145 : 100));
        counter.configure('row', 560);
      } else if (mode === 'portrait') {
        board.scale.set(1);
        board.position.set((L.w - board.pixelWidth) / 2, 460);
        title.position.set(L.w / 2, 250);
        title.style.fontSize = 76;
        if (title.width / title.scale.x > L.w - 120) title.style.fontSize = Math.floor(76 * ((L.w - 120) / (title.width / title.scale.x)));
        counter.position.set(L.w / 2, 368);
        counter.configure('row', 560);
      } else {
        const crest = !!this.opts.art?.frameCrest;
        const bh = crest ? 690 : this.opts.art?.frameBeam ? 740 : 790;
        const sc = bh / board.pixelHeight;
        board.scale.set(sc);
        board.position.set((L.w - board.pixelWidth * sc) / 2, crest ? 250 : this.opts.art?.frameBeam ? 180 : 140);
        const side = (L.w - board.pixelWidth * sc) / 2;
        title.position.set(side / 2, jackpots ? 250 : 520);
        title.style.fontSize = 64;
        if (jackpots) {
          jackpots.position.set(side / 2, 620);
          jackpots.layout('stack', Math.min(400, side - 70));
        }
        // long names shrink to fit the side column
        if (title.width / title.scale.x > side - 60) title.style.fontSize = Math.floor(64 * ((side - 60) / (title.width / title.scale.x)));
        counter.position.set(L.w - side / 2, 520);
        counter.configure('stack', Math.min(420, side - 48));
      }
      this.bus.emit('layout', { mode });
    }
    if (this.halo) {
      this.halo.position.set(board.x + (board.pixelWidth * board.scale.x) / 2, board.y + (board.pixelHeight * board.scale.y) / 2);
      this.halo.width = board.pixelWidth * board.scale.x * 1.9;
      this.halo.height = board.pixelHeight * board.scale.y * 1.7;
      if (this.haloFlash) {
        this.haloFlash.position.copyFrom(this.halo.position);
        this.haloFlash.width = this.halo.width * 1.1;
        this.haloFlash.height = this.halo.height * 1.1;
      }
    }
    if (logo) {
      logo.position.copyFrom(title.position);
      if (mode === 'portrait' && jackpots) logo.y = 180;
      const maxW = this.wheel ? (mode === 'portrait' ? 640 : 400) : mode === 'portrait' ? 760 : (L.w - board.pixelWidth * board.scale.x) / 2 - 60;
      logo.scale.set(Math.min(maxW / logo.texture.width, (mode === 'portrait' ? (jackpots ? 210 : 220) : 300) / logo.texture.height));
    }
    // fit the content band into the space between the shell's bars
    const L2 = this.wheel && mode === 'portrait' ? { ...L, contentTop: 100, contentBottom: board.y + board.pixelHeight * board.scale.y + 330 } : jackpots && mode === 'portrait' ? { ...L, contentTop: logo ? 70 : 160, contentBottom: board.y + board.pixelHeight * board.scale.y + (this.opts.art?.frameBeam ? 220 : 172) } : L;
    const availH = Math.max(100, sh - this.insets.top - this.insets.bottom);
    const contentH = L2.contentBottom - L2.contentTop;
    const s = Math.min(sw / L.w, availH / contentH);
    this.root.scale.set(s);
    this.root.position.set((sw - L.w * s) / 2, this.insets.top + (availH - contentH * s) / 2 - L2.contentTop * s);
    bigWin.setView((sh - this.root.y) / s);
  }

  /** PNG data URL of a symbol (paytable, history). */
  async symbolImage(cell: string): Promise<string> {
    const sp = new Sprite(this.assets.get(cell));
    const url = await this.app.renderer.extract.base64({ target: sp, format: 'png' });
    sp.destroy();
    return url;
  }

  /** a feature round interrupted last time: shown on the next spin press, already paid */
  private pendingResume?: ResumeRound;

  private async playResume(r: ResumeRound) {
    this.busy = true;
    this.pendingResume = undefined;
    // the win was paid when the round was played; show the balance without it while the bonus
    // replays, then let it land at the end like any other win
    const paid = this.balance;
    const win = r.win ?? r.book.payout * r.bet;
    try {
      this.balance = Math.max(0, paid - win);
      this.bus.emit('balance', { balance: this.balance });
      this.bus.emit('roundStart', { bet: r.bet, mode: r.mode });
      const payoutX = await this.player.play(r.book);
      this.balance = paid;
      this.bus.emit('balance', { balance: this.balance });
      this.bus.emit('roundResult', { time: Date.now(), mode: r.mode, bet: r.bet, cost: 0, payoutX, win: payoutX * r.bet, bookId: r.book.id, nonce: 0, forced: false });
      await this.rgs.seen?.(r.roundId);
    } finally {
      this.balance = paid;
      this.busy = false;
    }
    return null;
  }

  /** a granted free bonus round waiting to be played */
  pendingBonus?: string;

  async spin(mode: string = 'base'): Promise<number | null> {
    if (this.busy) return null;
    if (this.pendingResume) return this.playResume(this.pendingResume);
    if (this.pendingBonus) {
      if (this.rgs.freeRound?.(this.pendingBonus)) mode = this.pendingBonus;
      else this.pendingBonus = undefined;
    }
    const cost = mode === 'base' ? 1 : (this.data.modes[mode]?.cost ?? this.data.modes.bonusBuy?.cost ?? 100);
    // operator free spins (or a free bonus round): the grant fixes the bet and it costs nothing
    const free = this.rgs.freeRound?.(mode);
    const bet = free ? free.bet : this.bet;
    const price = free ? 0 : cost * bet;
    if (price > this.balance + 1e-9) {
      this.bus.emit('balance', { balance: this.balance });
      return null;
    }
    this.busy = true;
    await this.reveal();
    this.balance -= price;
    this.bus.emit('balance', { balance: this.balance });
    this.bus.emit('roundStart', { bet, mode });
    // the storm answers the spin
    if (this.backdrop && !this._calm && Math.random() < 0.8) {
      this.backdrop.strike();
      if (Math.random() < 0.35) gsap.delayedCall(0.2 + Math.random() * 0.3, () => this.backdrop?.strike(undefined, 0.7));
      this.backdrop.holdOff(1.6);
    }
    let res: Awaited<ReturnType<RgsLike['play']>>;
    // the reels start moving on the press; the server's answer lands them (base spins: buys open with their own intro)
    const pre = mode === 'base';
    if (pre) this.scene.board.prespin(this.speed);
    try {
      res = await this.rgs.play(mode, this.force, bet);
    } catch (e) {
      // the round never started: the board as it was, the stake back on screen, and why
      if (pre) void this.scene.board.abortPrespin(this.speed);
      this.balance += price;
      this.bus.emit('balance', { balance: this.balance });
      this.bus.emit('notice', { message: friendlyError(e) });
      this.busy = false;
      return null;
    }
    try {
      const { book, record } = res;
      const payoutX = await this.player.play(book);
      if (res.feature && res.roundId) void this.rgs.seen?.(res.roundId);
      const win = payoutX * bet;
      this.balance = res.balance ?? this.balance + win;
      this.bus.emit('balance', { balance: this.balance });
      this.bus.emit('roundResult', { time: Date.now(), mode, bet, cost, payoutX, win, bookId: book.id, nonce: record.nonce, forced: record.forced });
      return win;
    } finally {
      this.busy = false;
    }
  }
}

function friendlyError(e: unknown) {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    INSUFFICIENT_FUNDS: 'Not enough balance for this bet',
    LIMIT_EXCEEDED: 'Bet is outside the allowed limits',
    INVALID_SESSION: 'Your session has ended. Reopen the game from the lobby',
    GAME_DISABLED: 'This game is unavailable right now',
    PLAYER_BLOCKED: 'Your account cannot play right now',
    OPERATOR_SUSPENDED: 'Play is paused by the casino',
    WALLET_ERROR: 'Connection problem with the wallet. Your balance is safe',
  };
  return map[code] ?? (e instanceof Error ? e.message : 'Something went wrong');
}
