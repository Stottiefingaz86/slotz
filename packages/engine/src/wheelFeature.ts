import { gsap } from 'gsap';
import { type Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { Arcs, type P } from './arcs.js';
import { wait, type Board, type Pos } from './board.js';
import type { EventBus, GameEvents } from './bus.js';
import type { Camera } from './camera.js';
import type { Banner, MoneyFormat, WinCounter } from './hud.js';
import { LevelMeter } from './meter.js';
import type { WheelFeature } from './player.js';
import type { SpeedPreset } from './presets.js';
import { symbolColor } from './symbolArt.js';
import { PrizeWheel, WHEEL_SKINS, type WheelSkin } from './wheel.js';

export interface WheelInfo {
  tiers: { id: WheelSkin; minBolts: number; values: number[] }[];
  bolt: { symbolId: string };
  coins: { symbols: string[] };
}

/**
 * Presentation for wheel games, choreographed after the genre leader:
 *  - the wheel never leaves its slot: half of it hides behind the reels' frame
 *    (right edge in landscape, top edge in portrait) and it idles slowly;
 *  - bolts crackle into the pointer, the level meter materialises beside the
 *    reels, the frame trim and wheel re-skin per tier (white silhouette pop);
 *  - for the spin the camera creeps in on reels + wheel together while the
 *    reels dim, the wheel teases to a stop, the value lifts off and flies to
 *    the win plate, then everything eases back.
 */
export function createWheelFeature(d: {
  world: Container;
  board: Board;
  camera: Camera;
  counter: WinCounter;
  banner: Banner;
  bus: EventBus<GameEvents>;
  glowTex: Texture;
  info: WheelInfo;
  speed: () => SpeedPreset;
  fmt: MoneyFormat;
  setMode: (m: 'base' | 'freeSpins') => void;
  strike: () => void;
  pool: string[];
  /** the game title: it gives way to the meter during the feature */
  title?: Container;
  /** symbol art, for the surge cover */
  symbolTex?: (id: string) => Texture;
  /** painted rim: texture, opening radius as a fraction of the outer radius, angle of its fixed ornaments */
  rimArt?: { tex: Texture; inner: number; mark?: number };
  /** painted emblem for the hub */
  hubArt?: Texture;
  pointerArt?: { tex: Texture; tip: [number, number] };
  /** power bar art: winged crest for its ends, Greek-key strip for its rails */
  meterArt?: { cap?: Texture; band?: Texture; corner?: { tex: Texture; anchor: [number, number]; arm?: number } };
}) {
  const { board, camera, counter, banner, bus, info } = d;
  const tiers = info.tiers;
  const radius = board.pixelHeight * 0.48;
  const wheel = new PrizeWheel(radius, 0, d.glowTex, () => bus.emit('wheelTick', {}));
  if (d.rimArt) wheel.setRimArt(d.rimArt.tex, d.rimArt.inner, d.rimArt.mark);
  if (d.hubArt) wheel.setHubEmblem(d.hubArt);
  if (d.pointerArt) wheel.setPointerArt(d.pointerArt.tex, d.pointerArt.tip);
  wheel.setTier(tiers[0]!.id, tiers[0]!.values);
  d.world.addChildAt(wheel, Math.max(0, d.world.getChildIndex(board)));

  // trim around the reels that takes the tier's colour, and a dimmer for the spin
  const trim = new Graphics();
  const dim = new Graphics().rect(-8, -8, board.pixelWidth + 16, board.pixelHeight + 16).fill({ color: 0x05030a });
  dim.alpha = 0;
  board.addChild(trim, dim);
  const drawTrim = (skin: WheelSkin | 'base') => {
    const c = skin === 'base' ? 0x3fa7d8 : WHEEL_SKINS[skin].glow;
    const w = board.pixelWidth;
    const h = board.pixelHeight;
    trim.clear();
    // base game: no trim, the painted frame is the border; bonus: a soft glow in the tier colour
    if (skin === 'base') return;
    trim
      .rect(-8, -8, w + 16, h + 16).stroke({ color: c, width: 24, alpha: 0.14 })
      .rect(-4, -4, w + 8, h + 8).stroke({ color: c, width: 8, alpha: 0.3 });
    // faint cell gridlines in the tier colour
    for (let c2 = 1; c2 < board.cols; c2++) trim.moveTo(c2 * board.cellSize, 0).lineTo(c2 * board.cellSize, h).stroke({ color: c, width: 3, alpha: 0.55 });
    for (let r = 1; r < board.rows; r++) trim.moveTo(0, r * board.cellSize).lineTo(w, r * board.cellSize).stroke({ color: c, width: 3, alpha: 0.55 });
  };
  drawTrim('base');

  const arcs = new Arcs();
  d.world.addChild(arcs);

  let meter = new LevelMeter(board.pixelHeight * 0.94, tiers, 'vertical', 9, d.meterArt?.cap, d.meterArt?.band, d.meterArt?.corner);
  meter.alpha = 0;
  d.world.addChildAt(meter, Math.max(0, d.world.children.indexOf(board)));

  let count = 0;
  const tierFor = (n: number) => {
    let t: (typeof tiers)[number] | undefined;
    for (const x of tiers) if (n >= x.minBolts) t = x;
    return t;
  };
  const k = () => Math.max(0.5, d.speed().celebrationScale);

  // ------------------------------------------------------------- geometry
  let mode: 'portrait' | 'landscape' = 'landscape';
  let home = { board: { x: 0, y: 0, s: 1 }, wheel: { x: 0, y: 0, s: 1 }, counter: { x: 0, y: 0 } };
  let isOut = false;
  const bs = () => board.scale.x;
  const cellW = (p: Pos): P => ({ x: board.x + board.cellX(p.col) * bs(), y: board.y + board.cellY(p.row) * bs() });
  const boardRect = () => ({ x: board.x, y: board.y, w: board.pixelWidth * bs(), h: board.pixelHeight * bs() });
  const tip = () => wheel.pointerTip(0.97);
  /** the point the camera leans toward for the spin: between reels and wheel */
  const focus = () => {
    const r = boardRect();
    return mode === 'landscape' ? { x: (r.x + wheel.x + wheel.radius * wheel.scale.x) / 2, y: r.y + r.h / 2 } : { x: r.x + r.w / 2, y: (wheel.y - wheel.radius * wheel.scale.y + r.y + r.h) / 2 - r.h * 0.12 };
  };

  const placeMeter = () => {
    const r = boardRect();
    const s = bs();
    meter.scale.set(s);
    // clear of the board's gold corner brackets: the wings are the widest part
    // the case tucks a few pixels under the reel frame, like a cabinet piece
    const tuck = 8;
    const fo = board.frameOuter;
    if (mode === 'landscape') meter.position.set(r.x - (fo - tuck + meter.thickness / 2) * s, r.y + (r.h - meter.length * s) / 2);
    else {
      // phones: the bar sits under the frame and the win under the bar
      meter.position.set(r.x + (r.w - meter.length * s) / 2, r.y + r.h + (fo - tuck) * s);
      if (count > 0) counter.y = meter.y + meter.thickness * (1 + meter.reach) * meter.scale.y + 50;
    }
  };

  /** the meter flies in from outside and bangs into the frame: the reels jolt, sparks fly along the seam */
  const slamMeter = () => {
    const s = bs();
    const end = { x: meter.x, y: meter.y };
    const land = mode === 'landscape';
    const far = 170 * s;
    const start = land ? { x: end.x - far, y: end.y } : { x: end.x, y: end.y + far };
    meter.materialise();
    gsap.killTweensOf(meter);
    meter.position.set(start.x, start.y);
    // its resting size (materialise starts it small; the squash below brings it home)
    const sc = s;
    const tl = gsap.timeline();
    // accelerate into the frame
    tl.to(meter, { x: end.x + (land ? 6 * s : 0), y: end.y - (land ? 0 : 6 * s), duration: 0.2, ease: 'power4.in' });
    tl.call(() => {
      camera.shake(0.45);
      camera.punch(0.03);
      // the reels take the hit
      const bx = home.board.x;
      const by = home.board.y;
      gsap.fromTo(board, land ? { x: bx + 16 * s } : { y: by - 16 * s }, land ? { x: bx, duration: 0.6, ease: 'elastic.out(1.2, 0.3)' } : { y: by, duration: 0.6, ease: 'elastic.out(1.2, 0.3)' });
      // squash against the frame
      gsap.killTweensOf(meter.scale);
      gsap.fromTo(meter.scale, land ? { x: sc * 0.86, y: sc * 1.04 } : { x: sc * 1.04, y: sc * 0.86 }, { x: sc, y: sc, duration: 0.5, ease: 'elastic.out(1.3, 0.35)' });
      // sparks and dust along the seam
      const r = boardRect();
      for (let i = 0; i < 6; i++) {
        const f = (i + 0.5) / 6;
        const wpt = land ? { x: r.x - 6 * s, y: r.y + r.h * f } : { x: r.x + r.w * f, y: r.y + r.h + 6 * s };
        const lp = board.toLocal(wpt, d.world);
        board.fx.sparkle(lp.x, lp.y, 0xffd27a, 2, board.cellSize * 0.12, 0.7);
        board.fx.motes(lp.x, lp.y, 0xffc060, 3, 420, 0.8);
        if (i % 2 === 0) board.fx.dust(lp.x, lp.y, 0.6);
      }
      board.fx.bloom(...(() => { const lp = board.toLocal(land ? { x: r.x, y: r.y + r.h / 2 } : { x: r.x + r.w / 2, y: r.y + r.h }, d.world); return [lp.x, lp.y] as const; })(), 0xffe0a0, 1.6, 0.8);
    });
    // rebound off the frame and settle
    tl.to(meter, { x: end.x - (land ? 14 * s : 0), y: end.y + (land ? 0 : 14 * s), duration: 0.12, ease: 'power2.out' });
    tl.to(meter, { x: end.x, y: end.y, duration: 0.45, ease: 'bounce.out' });
  };

  const titleFade = (on: boolean) => d.title && gsap.to(d.title, { alpha: on ? 1 : 0, duration: 0.35 });

  // ------------------------------------------------------------- effects
  /** crackle along the outside of the frame (top and bottom edges) */
  const frameCrackle = (color = 0x9fe3ff) => {
    const r = boardRect();
    const edge = Math.random() < 0.5 ? r.y - 6 : r.y + r.h + 6;
    const a = r.x + r.w * (0.05 + Math.random() * 0.3);
    const b = r.x + r.w * (0.6 + Math.random() * 0.35);
    arcs.crawl([{ x: a, y: edge }, { x: (a + b) / 2, y: edge }, { x: b, y: edge }], { color, life: 0.45, width: 3.5, jag: 0.04 });
  };
  /** gold bars along the grid lines between a bolt and its locked neighbours */
  const linkBolt = (p: Pos, held: Pos[]) => {
    for (const q of held) {
      if (Math.abs(q.col - p.col) + Math.abs(q.row - p.row) !== 1) continue;
      arcs.beam(cellW(p), cellW(q), { color: 0xffc23d, width: 5 * bs(), life: 0.7, grow: 0.15 });
    }
  };
  /** every locked bolt bridges to its neighbours: the whole grid lights as a lattice */
  const lattice = (held: Pos[]) => {
    held.forEach((p, i) => gsap.delayedCall(i * 0.05, () => linkBolt(p, held)));
  };
  const dimBoard = (on: boolean, dur = 0.8) => gsap.to(dim, { alpha: on ? 0.5 : 0, duration: dur, ease: 'power2.inOut' });
  const zoomIn = (dur: number) => {
    // the wheel is out; the camera leans toward it and keeps creeping in
    const r = boardRect();
    const f = mode === 'landscape' ? { x: (r.x + r.w / 2 + wheel.x) / 2, y: wheel.y } : { x: wheel.x, y: (wheel.y + r.y + r.h / 2) / 2 };
    if (mode === 'landscape') {
      // lean no further than keeps the power bar's wings on screen at the deepest zoom
      // (the camera moves content by (x - W/2)*0.35 and scales by z about the point)
      const W = 1920, z = 1.05, margin = 24;
      const left = meter.x - meter.thickness * (0.5 + meter.reach) * meter.scale.x;
      f.x = Math.min(f.x, (0.65 * (W / 2) + z * left - margin) / (z - 0.35));
    }
    camera.push(f.x, f.y, 1.02, 1.1);
    return gsap.delayedCall(1.1, () => camera.push(f.x, f.y, 1.05, Math.max(1, dur - 1.1)));
  };

  const skin = (id: WheelSkin) => {
    drawTrim(id);
    gsap.fromTo(trim, { alpha: 0.2 }, { alpha: 1, duration: 0.5 });
  };

  /**
   * The wheel comes out for its spin: the reels step aside (left in landscape,
   * down in portrait) and the wheel slides clear of the frame and grows.
   */
  /**
   * Bolts strain the wheel: each one shoves it a little further out from behind the
   * reels, it trembles under the load, and sinks back if the power runs out.
   */
  let strain = 0;
  let strainTl: gsap.core.Timeline | null = null;
  const strainOut = () => {
    if (isOut) return;
    strain = Math.min(strain + 1, 4);
    bus.emit('wheelStrain', { strain });
    const R = radius * home.wheel.s;
    const push = R * (0.035 + 0.03 * strain);
    const out = mode === 'landscape' ? { x: home.wheel.x + push, y: home.wheel.y } : { x: home.wheel.x, y: home.wheel.y - push };
    const ax = mode === 'landscape' ? 'x' : 'y';
    const amp = R * 0.008 * (1 + strain * 0.5);
    strainTl?.kill();
    const tl = gsap.timeline();
    strainTl = tl;
    // shove, then shudder against the frame
    tl.to(wheel, { x: out.x, y: out.y, duration: 0.22, ease: 'power3.out' });
    tl.to(wheel.scale, { x: home.wheel.s * 1.03, y: home.wheel.s * 1.03, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, 0);
    for (let i = 0; i < 6; i++) tl.to(wheel, { [ax]: (ax === 'x' ? out.x : out.y) + (i % 2 ? -amp : amp) * (1 - i / 7), duration: 0.045, ease: 'sine.inOut' });
    tl.to(wheel, { x: out.x, y: out.y, duration: 0.05 });
    // not enough power yet: it slowly sinks back home
    tl.to(wheel, { x: home.wheel.x, y: home.wheel.y, duration: 0.9, ease: 'power2.inOut', delay: 0.9, onComplete: () => { strain = 0; } });
  };

  const comeOut = (on: boolean, dur = 0.9) => {
    if (on) bus.emit('wheelOpen', {});
    strainTl?.kill();
    strainTl = null;
    strain = 0;
    if (on === isOut) return Promise.resolve();
    isOut = on;
    const R = radius * home.wheel.s;
    let b = home.board;
    let w = { x: home.wheel.x, y: home.wheel.y, s: home.wheel.s };
    let c = home.counter;
    if (on && mode === 'landscape') {
      const k = 1.08;
      const shift = 250;
      b = { x: home.board.x - shift, y: home.board.y, s: home.board.s };
      c = { x: home.counter.x - shift, y: home.counter.y };
      w = { x: 1920 - R * k - 80, y: home.wheel.y, s: home.wheel.s * k };
    } else if (on) {
      // phones: the reels shrink in place (bottom edge fixed) so the wheel can rise above them
      const k = 1.1;
      const shrink = 0.8;
      const W = board.pixelWidth * home.board.s;
      const H = board.pixelHeight * home.board.s;
      b = { x: home.board.x + (W * (1 - shrink)) / 2, y: home.board.y + H * (1 - shrink), s: home.board.s };
      c = { x: counter.x, y: counter.y };
      w = { x: home.wheel.x, y: b.y - R * k * 0.05, s: home.wheel.s * k };
    }
    const bScale = on && mode === 'portrait' ? home.board.s * 0.8 : home.board.s;
    gsap.killTweensOf([board, board.scale, wheel, wheel.scale, counter]);
    const ease = on ? 'power3.inOut' : 'power2.inOut';
    gsap.to(board.scale, { x: bScale, y: bScale, duration: dur, ease });
    gsap.to(board, { x: b.x, y: b.y, duration: dur, ease, onUpdate: placeMeter });
    gsap.to(counter, { x: c.x, y: c.y, duration: dur, ease });
    gsap.to(wheel.scale, { x: w.s, y: w.s, duration: dur, ease: on ? 'back.out(1.4)' : ease });
    return new Promise<void>((res) => gsap.to(wheel, { x: w.x, y: w.y, duration: dur, ease: on ? 'back.out(1.2)' : ease, onComplete: res }));
  };

  const finish = async () => {
    bus.emit('featureEnd', { totalX: 0 });
    board.clearCrosses();
    board.exitHold();
    meter.hide();
    titleFade(true);
    d.setMode('base');
    drawTrim('base');
    count = 0;
    dimBoard(false, 0.6);
    camera.release(0.9);
    await comeOut(false, 0.8);
  };

  // ------------------------------------------------------------- base-game life
  /** a bolt lands with weight: it slams, the reels jolt, and it crackles into the pointer */
  bus.on('symbolLanded', ({ col, row, symbol }) => {
    if (symbol !== info.bolt.symbolId || count > 0) return;
    const p = { col, row };
    const v = board.viewAt(p);
    if (v) gsap.fromTo(v.scale, { x: 1.38, y: 1.38 }, { x: 1, y: 1, duration: 0.5, ease: 'bounce.out' });
    camera.shake(0.22);
    if (!isOut) gsap.fromTo(board, { y: home.board.y + 12 }, { y: home.board.y, duration: 0.5, ease: 'elastic.out(1.1, 0.35)' });
    const c = cellW(p);
    const rr = board.cellSize * bs() * 0.55;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      arcs.zap(c, { x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr }, { life: 0.3, width: 3, branches: 1, grow: 0.06 });
    }
    board.fx.bloom(board.cellX(col), board.cellY(row), 0x9fe3ff, 0.9, 0.6);
    arcs.zap(c, tip, { life: 0.5, width: 4.5, branches: 2, grow: 0.12 });
    bus.emit('boltToWheel', {});
    gsap.delayedCall(0.12, () => {
      wheel.flarePointer(0.8);
      strainOut();
    });
  });

  /** winning lines are joined by electricity, cell to cell (only skulls feed the wheel) */
  board.lineFx = (positions) => {
    const pts = positions.map(cellW);
    arcs.crawl(pts, { color: 0x7fd4ff, life: 1.4, width: 9, jag: 0.08 });
    arcs.crawl(pts, { color: 0xbfeaff, life: 1.2, width: 4, jag: 0.16 });
    arcs.crawl(pts, { color: 0xffffff, life: 0.9, width: 2.5, jag: 0.2 });
    // each winning symbol crackles as the line reaches it
    const rr = board.cellSize * bs() * 0.4;
    positions.forEach((p, i) =>
      gsap.delayedCall(i * 0.07, () => {
        board.fx.bloom(board.cellX(p.col), board.cellY(p.row), 0x9fe3ff, 0.8, 0.7);
        const c = cellW(p);
        for (let j = 0; j < 3; j++) {
          const a = Math.random() * Math.PI * 2;
          const b = a + 1.2 + Math.random() * 1.6;
          arcs.zap({ x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr }, { x: c.x + Math.cos(b) * rr, y: c.y + Math.sin(b) * rr }, { life: 0.5 + Math.random() * 0.3, width: 2.5, branches: 1, grow: 0.05 });
        }
      }),
    );
  };

  const feature: WheelFeature = {
    thresholds: tiers.map((t) => t.minBolts),

    async start(bolts, random) {
      count = bolts.length;
      board.pulse(bolts);
      for (const p of bolts) board.fx.burst(board.cellX(p.col), board.cellY(p.row), 0xffd23f, 0.9);
      camera.shake(0.3);
      if (random) {
        // a strike charges a lone bolt
        await wait(0.3);
        d.strike();
        await banner.show('CHARGED', 'BOLT RESPIN', 0.8);
      }
      // each bolt crackles into the pointer; the pointer flares as they arrive
      bolts.forEach((p, i) =>
        gsap.delayedCall(i * 0.12, () => {
          arcs.zap(cellW(p), tip, { life: 0.55, width: 5, branches: 2, grow: 0.14 });
          bus.emit('boltToWheel', {});
          gsap.delayedCall(0.14, () => wheel.flarePointer(0.8));
        }),
      );
      await wait(0.45 + bolts.length * 0.12);
      wheel.flarePointer(1.4);
      d.strike();
      camera.punch(0.04);
      // one more arc out to where the meter forms, which materialises from white
      bus.emit('featureTrigger', { spins: 0 });
      titleFade(false);
      d.setMode('freeSpins');
      placeMeter();
      meter.set(count, false);
      arcs.zap(cellW(bolts[0]!), () => meter.centre, { life: 0.5, width: 5, branches: 2, grow: 0.12 });
      await wait(0.2);
      slamMeter();
      const t = tierFor(count) ?? tiers[0]!;
      if (wheel.skin !== t.id) wheel.setTier(t.id, t.values, true);
      skin(t.id);
      // the machine leans in a touch for the feature
      await board.enterRespin(bolts);
      lattice(bolts);
      counter.setSpins(null);
    },

    async respin(landed, missed, total, _tier, tense) {
      if (Math.random() < 0.6) frameCrackle();
      await board.respinCells(landed, missed, info.bolt.symbolId, d.pool, d.speed(), {
        tense,
        onBolt: (p?: Pos) => {
          count++;
          meter.set(count);
          bus.emit('meterFill', { step: count });
          camera.shake(0.12);
          bus.emit('coinLand', { cell: info.bolt.symbolId });
          if (p) {
            linkBolt(p, board.heldCoins().map((h) => h.pos));
            arcs.zap(cellW(p), tip, { life: 0.4, width: 3.5, branches: 1, grow: 0.1 });
            bus.emit('boltToWheel', {});
            gsap.delayedCall(0.1, () => wheel.flarePointer(0.6));
          }
          frameCrackle(0xffd23f);
          const before = tierFor(count - 1);
          const now = tierFor(count);
          if (now && now.id !== before?.id) {
            // tier up: a strike in the sky, the wheel blows out white and comes back re-skinned
            bus.emit('tierUp', { tier: now.id });
            d.strike();
            camera.punch(0.05);
            camera.shake(0.25);
            wheel.setTier(now.id, now.values, true);
            skin(now.id);
            void banner.show(WHEEL_SKINS[now.id].name, 'WHEEL UNLOCKED', 0.5, false);
          }
        },
      });
      count = total;
      meter.set(count, false);
    },

    async end(total, tier) {
      if (!tier) {
        await banner.show('SO CLOSE', `${total} BOLT${total === 1 ? '' : 'S'}`, 0.7);
        await finish();
        return;
      }
      // the lattice lights, every bolt fires into the pointer
      const held = board.heldCoins().map((h) => h.pos);
      lattice(held);
      await wait(0.5);
      held.forEach((p, i) =>
        gsap.delayedCall(i * 0.06, () => arcs.zap(cellW(p), tip, { life: 0.5, width: 4, branches: 1, grow: 0.12, color: 0xffe08a })),
      );
      await wait(0.3 + held.length * 0.06);
      wheel.flarePointer(1.6);
      d.strike();
      camera.shake(0.3);
      await wait(0.3);
    },

    async spin(tier, segments, index, value, before) {
      wheel.setTier(tier as WheelSkin, segments);
      const dur = 7.2 * Math.min(1, k() + 0.2);
      dimBoard(true);
      wheel.idleSpeed = 0.6;
      d.strike();
      await comeOut(true);
      const creep = zoomIn(dur + 1);
      await wait(0.2);
      await wheel.spinTo(index, { duration: dur });
      bus.emit('wheelStop', { value });
      creep.kill();
      wheel.highlight(index);
      wheel.flarePointer(1.5);
      camera.shake(0.3);
      camera.punch(0.05);
      bus.emit('winShow', { amountX: value, tumble: 0 });
      await flyValue(index);
      bus.emit('valueSlam', {});
      counter.countTo(before + value, 0.9, 'TOTAL WIN');
      counter.pulse(1.2);
      wheel.idleSpeed = 0.12;
      await finish();
      await banner.show(`${WHEEL_SKINS[tier as WheelSkin].name} WHEEL`, d.fmt(value), 1.0);
    },

    async coins(coins, total, before) {
      d.strike();
      camera.shake(0.4);
      await banner.show('GOLD RUSH', 'EVERY ANIMAL TURNS TO GOLD', 0.9);
      // flip every animal into a coin, in a wave
      const order = [...coins].sort((a, b) => a.pos.col + a.pos.row - (b.pos.col + b.pos.row));
      for (const c of order) {
        const v = board.viewAt(c.pos);
        if (!v) continue;
        gsap.timeline()
          .to(v.scale, { x: 0, duration: 0.14, ease: 'power2.in' })
          .call(() => {
            v.setCell(`C:${c.value}`);
            board.fx.bloom(v.x, v.y, 0xffc23d, 0.9, 0.8);
            board.fx.sparkle(v.x, v.y, 0xffe08a, 4, board.cellSize * 0.5);
          })
          .to(v.scale, { x: 1, duration: 0.3, ease: 'back.out(3)' });
        await wait(0.12 * k());
      }
      await wait(0.6);
      // count them into the plate
      let run = before;
      for (const c of order) {
        run += c.value;
        const target = run;
        board.pulse([c.pos]);
        bus.emit('coinCount', {});
        board.fx.energy(board.cellX(c.pos.col), board.cellY(c.pos.row), symbolColor(`C:${c.value}`), 2, board.energyTarget!, () => {
          counter.countTo(target, 0.2, 'TOTAL WIN');
          counter.pulse(0.6);
        }, 0.45);
        await wait(0.16 * k());
      }
      await wait(0.7);
      await banner.show('GOLD RUSH', d.fmt(total), 1.0);
    },

    async max(segments, index, value, before) {
      for (let i = 0; i < 3; i++) {
        d.strike();
        camera.shake(0.3);
        frameCrackle();
        await wait(0.22);
      }
      // a giant bolt covers the reels
      const cover = surgeCover();
      await wait(0.5);
      await banner.show('STORM SURGE', 'ALL OR NOTHING', 0.9, false);
      d.setMode('freeSpins');
      titleFade(false);
      wheel.setTier('max', segments, true);
      skin('max');
      arcs.zap({ x: board.x + boardRect().w / 2, y: board.y + boardRect().h / 2 }, tip, { life: 0.6, width: 6, branches: 3, color: 0xffd23f });
      await wait(0.7);
      const dur = 8;
      dimBoard(true);
      await comeOut(true);
      const creep = zoomIn(dur + 1);
      await wait(0.2);
      await wheel.spinTo(index, { duration: dur });
      bus.emit('wheelStop', { value });
      creep.kill();
      if (value > 0) {
        wheel.highlight(index);
        wheel.flarePointer(2);
        d.strike();
        camera.shake(0.8);
        await flyValue(index);
        bus.emit('valueSlam', {});
        counter.countTo(before + value, 1.2, 'TOTAL WIN');
      } else {
        camera.shake(0.2);
        await banner.show('SO CLOSE', 'THE STORM PASSES', 0.9);
      }
      gsap.to(cover, { alpha: 0, duration: 0.5, onComplete: () => cover.destroy({ children: true }) });
      await finish();
      if (value > 0) await banner.show('SURGE', d.fmt(value), 1.4);
    },
  };

  /** the winning number lifts off the wheel, swells and flies to the win plate */
  const flyValue = async (index: number) => {
    const t = wheel.liftValue(index);
    d.world.addChild(t);
    const s = t.scale.x;
    const to = { x: counter.x, y: counter.y };
    await new Promise<void>((res) =>
      gsap.timeline({ onComplete: res })
        .to(t.scale, { x: s * 2.4, y: s * 2.4, duration: 0.45, ease: 'back.out(2)' })
        .to(t, { rotation: 0, duration: 0.45 }, 0)
        .to(t, { x: (t.x + to.x) / 2, y: Math.min(t.y, to.y) - 40, duration: 0.45, ease: 'power2.out' }, 0)
        .to(t, { x: to.x, y: to.y, duration: 0.5, ease: 'power2.in' }, 0.6)
        .to(t.scale, { x: s * 1.2, y: s * 1.2, duration: 0.5, ease: 'power2.in' }, 0.6)
        .call(() => {
          board.fx.bloom((to.x - board.x) / bs(), (to.y - board.y) / bs(), 0xffd76a, 1.4, 1);
          counter.pulse(1.4);
        })
        .to(t, { alpha: 0, duration: 0.2 }),
    );
    t.destroy();
  };

  /** the surge: one giant bolt over the whole grid (until the spin is done) */
  const surgeCover = () => {
    const c = new Graphics().rect(0, 0, board.pixelWidth, board.pixelHeight).fill({ color: 0x14080a, alpha: 0.92 });
    const tex = d.symbolTex?.(info.bolt.symbolId);
    if (tex) {
      const sp = new Sprite(tex);
      sp.anchor.set(0.5);
      sp.position.set(board.pixelWidth / 2, board.pixelHeight / 2);
      const fit = (Math.min(board.pixelWidth, board.pixelHeight) * 0.94) / Math.max(tex.width, tex.height);
      sp.scale.set(fit);
      c.addChild(sp);
      gsap.fromTo(sp.scale, { x: fit * 0.3, y: fit * 0.3 }, { x: fit, y: fit, duration: 0.6, ease: 'back.out(2)' });
    }
    board.addChildAt(c, board.getChildIndex(trim));
    gsap.fromTo(c, { alpha: 0 }, { alpha: 1, duration: 0.25 });
    board.fx.bloom(board.pixelWidth / 2, board.pixelHeight / 2, 0xffd23f, 2, 1.2);
    return c;
  };

  /** the game has placed the reels: tuck the wheel behind them, meter beside them */
  const layout = (m: 'portrait' | 'landscape') => {
    strainTl?.kill();
    strainTl = null;
    strain = 0;
    mode = m;
    const r = boardRect();
    const s = bs();
    if (m === 'landscape') {
      wheel.scale.set(s);
      wheel.setPointerAngle(0);
      // about a third of the wheel shows past the frame's right edge, the size of the reels
      // the hub sits right at the frame edge: half the wheel and all its numbers show
      wheel.position.set(r.x + r.w + radius * s * 0.06, r.y + r.h / 2);
    } else {
      wheel.scale.set(s * 0.78);
      wheel.setPointerAngle(-Math.PI / 2);
      // the top half of the wheel rises over the frame, its hub behind the ribbon
      wheel.position.set(r.x + r.w / 2, r.y - 30);
    }
    home = { board: { x: board.x, y: board.y, s: board.scale.x }, wheel: { x: wheel.x, y: wheel.y, s: wheel.scale.x }, counter: { x: counter.x, y: counter.y } };
    const want = m === 'landscape' ? 'vertical' : 'horizontal';
    if (meter.orientation !== want) {
      const a = meter.alpha;
      const n = meter.count;
      meter.destroy({ children: true });
      meter = new LevelMeter(want === 'vertical' ? board.pixelHeight * 0.94 : board.pixelWidth * 0.9, tiers, want, 9, d.meterArt?.cap, d.meterArt?.band, d.meterArt?.corner);
      meter.alpha = a;
      meter.set(n, false);
      d.world.addChildAt(meter, Math.max(0, d.world.children.indexOf(board)));
    }
    placeMeter();
  };

  /** new round: back to the first tier */
  const reset = () => {
    if (wheel.skin !== tiers[0]!.id) wheel.setTier(tiers[0]!.id, tiers[0]!.values, true);
    wheel.clearHighlight();
    arcs.clear();
  };

  return { feature, layout, reset, wheel, get meter() { return meter; } };
}
