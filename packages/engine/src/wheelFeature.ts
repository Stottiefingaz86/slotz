import { gsap } from 'gsap';
import type { Container, Texture } from 'pixi.js';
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
 * Presentation for wheel games: bolts lock and respin with a level meter at
 * the side, the prize wheel re-skins as tiers are reached, bolts charge the
 * wheel, the camera turns to it and it spins. Also the coin rush and the
 * all-or-nothing surge wheel.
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
}) {
  const { board, camera, counter, banner, bus, info } = d;
  const tiers = info.tiers;
  const radius = board.pixelHeight * 0.62;
  const wheel = new PrizeWheel(radius, Math.PI, d.glowTex, () => bus.emit('wheelTick', {}));
  wheel.setTier(tiers[0]!.id, tiers[0]!.values);
  const meter = new LevelMeter(board.pixelHeight * 0.96, tiers);
  meter.alpha = 0;
  // the wheel sits behind the reels' frame edge; the meter beside the reels
  d.world.addChildAt(wheel, Math.max(0, d.world.getChildIndex(board)));
  d.world.addChild(meter);
  let count = 0;
  const tierFor = (n: number) => {
    let t: (typeof tiers)[number] | undefined;
    for (const x of tiers) if (n >= x.minBolts) t = x;
    return t;
  };
  const k = () => Math.max(0.5, d.speed().celebrationScale);

  /** wheel centre in board-local coordinates (for energy trails) */
  const wheelInBoard = () => ({ x: (wheel.x - board.x) / board.scale.x, y: (wheel.y - board.y) / board.scale.y });

  const showMeter = (on: boolean) => {
    gsap.to(meter, { alpha: on ? 1 : 0, duration: 0.4 });
    gsap.fromTo(meter.scale, { x: on ? 0.6 : meter.scale.x }, { x: board.scale.x, duration: 0.45, ease: on ? 'back.out(2)' : 'power2.in' });
  };

  const finish = async () => {
    board.clearCrosses();
    board.exitHold();
    showMeter(false);
    camera.release(0.6);
    d.setMode('base');
    count = 0;
    await wait(0.2);
  };

  const feature: WheelFeature = {
    thresholds: tiers.map((t) => t.minBolts),

    async start(bolts, random) {
      count = bolts.length;
      board.pulse(bolts);
      for (const p of bolts) board.fx.burst(board.cellX(p.col), board.cellY(p.row), 0xffd23f, 0.9);
      d.strike();
      camera.shake(0.35);
      camera.punch(0.05);
      if (random) {
        // a strike charges a lone bolt
        await wait(0.3);
        d.strike();
        await banner.show('CHARGED', 'BOLT RESPIN', 0.8);
      }
      bus.emit('featureTrigger', { spins: 0 });
      d.setMode('freeSpins');
      meter.set(count, false);
      showMeter(true);
      const t = tierFor(count) ?? tiers[0]!;
      wheel.setTier(t.id, t.values, true);
      await board.enterRespin(bolts);
      counter.setSpins(null);
    },

    async respin(landed, missed, total, _tier, tense) {
      await board.respinCells(landed, missed, info.bolt.symbolId, d.pool, d.speed(), {
        tense,
        onBolt: () => {
          count++;
          meter.set(count);
          camera.shake(0.14);
          bus.emit('coinLand', { cell: info.bolt.symbolId });
          const before = tierFor(count - 1);
          const now = tierFor(count);
          if (now && now.id !== before?.id) {
            // tier up: the wheel transforms
            d.strike();
            camera.punch(0.04);
            wheel.setTier(now.id, now.values, true);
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
      // every bolt charges the wheel
      const held = board.heldCoins();
      held.forEach(({ pos }, i) =>
        gsap.delayedCall(i * 0.07, () => board.fx.energy(board.cellX(pos.col), board.cellY(pos.row), 0xffd23f, 2, wheelInBoard, undefined, 0.55)),
      );
      await wait(0.7 + held.length * 0.07);
      d.strike();
      camera.push(wheel.x - radius * 0.35, wheel.y, 1.1, 0.7);
      await wait(0.5);
    },

    async spin(tier, segments, index, value, before) {
      wheel.setTier(tier as WheelSkin, segments);
      await wheel.spinTo(index, { duration: 6.2 * Math.min(1, k() + 0.2) });
      wheel.highlight(index);
      camera.shake(0.3);
      bus.emit('winShow', { amountX: value, tumble: 0 });
      counter.countTo(before + value, 0.9, 'TOTAL WIN');
      counter.pulse(1.2);
      await banner.show(`${WHEEL_SKINS[tier as WheelSkin].name} WHEEL`, d.fmt(value), 1.2);
      await finish();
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
        await wait(0.25);
      }
      await banner.show('STORM SURGE', 'ALL OR NOTHING', 1.0);
      d.setMode('freeSpins');
      wheel.setTier('max', segments, true);
      camera.push(wheel.x - radius * 0.35, wheel.y, 1.1, 0.7);
      await wait(0.6);
      await wheel.spinTo(index, { duration: 7.5 });
      if (value > 0) {
        wheel.highlight(index);
        d.strike();
        camera.shake(0.8);
        counter.countTo(before + value, 1.2, 'TOTAL WIN');
        await banner.show('SURGE', d.fmt(value), 1.6);
      } else await banner.show('SO CLOSE', 'THE STORM PASSES', 0.9);
      await finish();
      const first = tiers[0]!;
      wheel.setTier(first.id, first.values, true);
    },
  };

  /** place wheel and meter around the board for the current layout */
  const layout = (mode: 'portrait' | 'landscape') => {
    const s = board.scale.x;
    const bw = board.pixelWidth * s;
    const bh = board.pixelHeight * s;
    meter.scale.set(s);
    meter.position.set(board.x - 44 * s, board.y + bh * 0.02);
    wheel.scale.set(s);
    // clear of the frame so the pointer shows, the far side runs off screen
    wheel.position.set(board.x + bw + radius * s * 1.04 + 8, board.y + bh / 2);
    void mode;
  };

  /** new round: back to the first tier */
  const reset = () => {
    if (wheel.skin !== tiers[0]!.id) wheel.setTier(tiers[0]!.id, tiers[0]!.values, true);
    wheel.clearHighlight();
  };

  return { feature, layout, reset, wheel, meter };
}
