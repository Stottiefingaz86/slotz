import type { BookEvent } from '../../math/src/types.js';
import { wait, type Board, type Pos } from './board.js';
import type { EventBus, GameEvents } from './bus.js';
import type { Camera } from './camera.js';
import type { BigWin, Banner, MoneyFormat, WinCounter } from './hud.js';
import { symbolColor } from './symbolArt.js';
import { WIN_TIERS, tierFor, type SpeedPreset } from './presets.js';

export interface PlayerContext {
  board: Board;
  camera: Camera;
  counter: WinCounter;
  banner: Banner;
  bigWin: BigWin;
  bus: EventBus<GameEvents>;
  speed: () => SpeedPreset;
  fmt: MoneyFormat;
  /** symbol that counts toward the feature trigger (scatter, coin…) */
  isTrigger: (cell: string) => boolean;
  /** draw energy beams between trigger symbols as they land */
  linkTriggers: boolean;
  triggerCount: number;
  retriggerCount: number;
  setMode: (mode: 'base' | 'freeSpins') => void;
  setSpinsLeft: (n: number | null, caption?: string) => void;
  /** x-bet value of a jackpot name (mini, minor, major) */
  jackpot: (name: string) => number;
  /** light up a jackpot plaque */
  onJackpot?: (tier: string) => void;
  /** a lightning strike in the sky */
  strike?: () => void;
  /** pin an amount tag to a board-local point; returns a dismiss function */
  winTag: (from: { x: number; y: number }, amountX: number, color: number) => () => void;
  /** board centre in camera space (for anticipation pushes) */
  boardFocus: () => { x: number; y: number };
  /** wheel games: bolt respin, meter and prize wheel */
  wheel?: WheelFeature;
}

export interface WheelFeature {
  start(bolts: Pos[], random: boolean): Promise<void>;
  respin(landed: Pos[], missed: Pos[], count: number, tier: string | null, tense: boolean): Promise<void>;
  end(count: number, tier: string | null): Promise<void>;
  spin(tier: string, segments: number[], index: number, value: number, totalBefore: number): Promise<void>;
  coins(coins: { pos: Pos; value: number }[], total: number, totalBefore: number): Promise<void>;
  max(segments: number[], index: number, value: number, totalBefore: number): Promise<void>;
  /** bolt-count thresholds of the tiers, for tension on the last respin cell */
  thresholds: number[];
}

/**
 * Replays a pre-simulated book as presentation. The book is the single source
 * of truth: the player never decides outcomes, it only animates events.
 */
export class BookPlayer {
  constructor(private ctx: PlayerContext) {}

  async play(book: { id: number; payout: number; events: unknown[] }): Promise<number> {
    const { board, counter, banner, bus, camera } = this.ctx;
    let total = 0;
    let spinWin = 0;
    let spinsLeft = 0;
    let inFS = false;
    counter.set(0);

    const events = book.events as BookEvent[];
    let hwTotal = 0;
    for (let ei = 0; ei < events.length; ei++) {
      const e = events[ei]!;
      const speed = this.ctx.speed();
      switch (e.type) {
        case 'reveal': {
          spinWin = 0;
          if (e.mode === 'freeSpins') {
            spinsLeft--;
            this.ctx.setSpinsLeft(spinsLeft);
          }
          bus.emit('reveal', { mode: e.mode, spin: e.spin });
          const need = inFS ? this.ctx.retriggerCount : this.ctx.triggerCount;
          const antFrom = this.anticipationColumn(e.grid, need);
          const landedScatters: Pos[] = [];
          let pushed = false;
          await board.drop(
            e.grid,
            speed,
            {
              onLand: (col, row, cell, impact) => {
                bus.emit('symbolLanded', { col, row, symbol: cell });
                if (this.ctx.isTrigger(cell)) {
                  landedScatters.push({ col, row });
                  board.pulse([{ col, row }]);
                  board.fx.bloom(board.cellX(col), board.cellY(row), 0xffb300, 0.7 + landedScatters.length * 0.12, 0.9);
                  board.fx.sparkle(board.cellX(col), board.cellY(row), 0xffd36e, 3 + landedScatters.length, board.cellSize * 0.5);
                  camera.shake(0.12 + landedScatters.length * 0.06);
                  if (this.ctx.linkTriggers && landedScatters.length >= 2) board.linkScatters(landedScatters);
                } else if (impact > 7000 && row === board.rows - 1) camera.shake(0.04);
              },
              onAnticipate: () => {
                if (pushed) return;
                pushed = true;
                bus.emit('anticipate', {});
                const f = this.ctx.boardFocus();
                camera.push(f.x, f.y + 40, 1.06, 0.5);
              },
            },
            antFrom,
          );
          bus.emit('reelsStopped', {});
          if (pushed) {
            camera.release(0.45);
            if (landedScatters.length >= need) camera.punch(0.05);
          }
          break;
        }
        case 'winInfo': {
          const positions: Pos[] = e.wins.flatMap((w) => w.positions);
          const step = e.wins.reduce((a, w) => a + w.payout, 0);
          spinWin += step;
          bus.emit('winShow', { amountX: step, tumble: e.tumble });
          const show = board.showWin(positions, speed);
          // line games: lightning runs along each winning line, one after another
          const lines = board.lineFx
            ? (async () => {
                await wait(0.12);
                for (const w of e.wins) {
                  const path = [...w.positions].sort((a, b) => a.col - b.col);
                  board.drawLine(path, symbolColor(board.viewAt(path[0]!)?.cell ?? ''));
                  await wait(0.4);
                }
                await wait(0.3);
              })()
            : null;
          this.tags = e.wins.map((w) => {
            const cell = board.viewAt(w.positions[0]!)?.cell ?? '';
            return this.ctx.winTag(board.centroid(w.positions), w.payout, symbolColor(cell));
          });
          await show;
          if (lines) await lines;
          this.pending = { value: total + spinWin, label: inFS ? 'TOTAL WIN' : 'WIN' };
          this.lastStep = step;
          if (events[ei + 1]?.type !== 'tumble') {
            // ways games: wins stay on the reels and their energy flies to the plate
            const pend = this.pending;
            this.pending = null;
            let counted = false;
            const count = () => {
              if (counted || !pend) return;
              counted = true;
              const coins = board.winFlight === 'coins';
              counter.countTo(pend.value, (coins ? 0.45 : 0.4) * Math.max(0.5, speed.celebrationScale), pend.label);
              counter.pulse(Math.min(1.4, 0.6 + Math.log10(1 + step) * 0.5));
            };
            board.onEnergyArrive = count;
            board.onCoinLand = () => {
              counter.pulse(0.35);
              bus.emit('coinHit', {});
            };
            if (board.winFlight === 'coins') bus.emit('coinsFly', {});
            board.sendEnergy(positions);
            for (const d of this.tags) d();
            this.tags = [];
            await wait((board.winFlight === 'coins' ? 1.25 : 0.55) * Math.max(0.6, speed.celebrationScale));
            count();
            board.clearHighlight();
            board.undim();
          }
          break;
        }
        case 'wildExpand':
          bus.emit('wildExpand', { cols: e.cols.length });
          this.ctx.strike?.();
          camera.shake(0.15);
          await board.expandWilds(e.cols, e.grid, speed);
          break;
        case 'holdWinTrigger': {
          const pos = e.coins.map((c) => c.pos);
          board.pulse(pos);
          for (const p of pos) board.fx.burst(board.cellX(p.col), board.cellY(p.row), 0xffc23d, 0.9);
          camera.shake(0.4);
          camera.punch(0.06);
          await wait(0.9);
          bus.emit('featureTrigger', { spins: e.respins });
          this.ctx.setMode('freeSpins');
          this.ctx.strike?.();
          await banner.show('HOLD & WIN', `${e.respins} RESPINS`, 1.0);
          await board.enterHold(pos);
          hwTotal = e.coins.reduce((a, c) => a + c.value, 0);
          this.ctx.setSpinsLeft(e.respins, 'RESPINS');
          counter.set(total, 'TOTAL WIN');
          break;
        }
        case 'holdWinRespin': {
          if (!e.landed.length) this.ctx.setSpinsLeft(e.respinsLeft, 'RESPINS');
          await board.respin(e.landed, speed, (cell) => {
            camera.shake(0.08);
            bus.emit('coinLand', { cell });
            const jp = cell.slice(2);
            if (jp === 'mini' || jp === 'minor' || jp === 'major') bus.emit('jackpot', { tier: jp });
            if (jp === 'mini' || jp === 'minor' || jp === 'major') this.ctx.onJackpot?.(jp);
            if (jp === 'minor' || jp === 'major') void banner.show(jp.toUpperCase(), '', 0.35, false);
          });
          hwTotal += e.landed.reduce((a, l) => a + l.value, 0);
          if (e.landed.length) {
            this.ctx.setSpinsLeft(e.respinsLeft, 'RESPINS');
            counter.pulse(0.5);
          }
          break;
        }
        case 'holdWinCollect':
          bus.emit('collect', {});
          camera.shake(0.25);
          await board.collect(e.pos, e.value, speed);
          hwTotal += e.value;
          break;
        case 'holdWinGrand':
          bus.emit('jackpot', { tier: 'grand' });
          this.ctx.onJackpot?.('grand');
          this.ctx.strike?.();
          camera.shake(0.8);
          camera.punch(0.08);
          await banner.show('GRAND', this.ctx.fmt(e.amount), 1.4);
          break;
        case 'holdWinEnd': {
          // count every coin into the plate, top-left first
          this.ctx.setSpinsLeft(null);
          const coins = board.heldCoins();
          const per = Math.min(0.16, 2.4 / Math.max(1, coins.length)) * Math.max(0.5, speed.celebrationScale);
          let run = total;
          for (const { pos, view } of coins) {
            const cell = view.cell;
            const v = cell.startsWith('K:') ? Number(cell.slice(2)) : cell === 'C:mini' || cell === 'C:minor' || cell === 'C:major' ? this.ctx.jackpot(cell.slice(2)) : Number(cell.slice(2));
            run += v;
            const target = run;
            board.pulse([pos]);
            bus.emit('coinCount', {});
            board.fx.energy(board.cellX(pos.col), board.cellY(pos.row), symbolColor(cell), 2, board.energyTarget!, () => {
              counter.countTo(target, 0.2, 'TOTAL WIN');
              counter.pulse(0.6);
            }, 0.45);
            await wait(per);
          }
          await wait(0.6);
          total += e.total;
          counter.set(total, 'TOTAL WIN');
          board.exitHold();
          bus.emit('featureEnd', { totalX: e.total });
          await banner.show('HOLD & WIN', this.ctx.fmt(e.total), 1.0);
          this.ctx.setMode('base');
          void hwTotal;
          break;
        }
        case 'tumble': {
          bus.emit('tumble', { removed: e.removed.length });
          const intensity = Math.min(1.2, 0.3 + Math.log10(1 + this.lastStep) * 0.5);
          if (intensity > 0.8) camera.shake(0.12);
          const pend = this.pending;
          this.pending = null;
          let counted = false;
          const count = () => {
            if (counted || !pend) return;
            counted = true;
            counter.countTo(pend.value, 0.4 * Math.max(0.5, speed.celebrationScale), pend.label);
            counter.pulse(Math.min(1.4, 0.6 + intensity * 0.5));
          };
          board.onEnergyArrive = count;
          for (const d of this.tags) d();
          this.tags = [];
          await board.tumble(e.removed, e.fill, speed, intensity);
          setTimeout(count, 200);
          break;
        }
        case 'multipliers':
          board.pulse(e.values.map((v) => v.pos));
          for (const v of e.values) {
            board.fx.bloom(board.cellX(v.pos.col), board.cellY(v.pos.row), 0xff7ad9, 0.9, 0.9);
            board.fx.sparkle(board.cellX(v.pos.col), board.cellY(v.pos.row), 0xffb8f0, 4, board.cellSize * 0.5);
          }
          camera.shake(0.12);
          await wait(0.6 * Math.max(0.4, speed.celebrationScale));
          break;
        case 'applyMultiplier':
          bus.emit('multiplierApply', { multiplier: e.multiplier, totalX: e.total });
          camera.punch(0.06);
          camera.shake(0.35);
          await banner.show(`x${e.multiplier}`, this.ctx.fmt(e.total), 0.55 * speed.celebrationScale + 0.15, false);
          spinWin = e.total;
          counter.countTo(total + spinWin, 0.5, 'TOTAL WIN');
          break;
        case 'scatterPay':
          total += e.payout;
          board.pulse(e.positions);
          counter.countTo(total + spinWin, 0.4);
          break;
        case 'freeSpinTrigger':
          total += spinWin;
          spinWin = 0;
          board.linkScatters(e.positions);
          board.pulse(e.positions);
          for (const p of e.positions) board.fx.burst(board.cellX(p.col), board.cellY(p.row), 0xffc400, 1.1);
          camera.shake(0.45);
          camera.punch(0.07);
          await wait(1.1);
          inFS = true;
          spinsLeft = e.spins;
          bus.emit('featureTrigger', { spins: e.spins });
          this.ctx.setMode('freeSpins');
          await banner.show('FREE SPINS', `${e.spins} SPINS`, 1.2);
          board.clearHighlight();
          this.ctx.setSpinsLeft(spinsLeft);
          counter.set(total, 'TOTAL WIN');
          break;
        case 'freeSpinRetrigger':
          spinsLeft += e.added;
          bus.emit('featureRetrigger', { added: e.added });
          camera.shake(0.4);
          await banner.show(`+${e.added}`, 'EXTRA SPINS', 0.8);
          this.ctx.setSpinsLeft(spinsLeft);
          break;
        case 'boltTrigger':
          await this.ctx.wheel?.start(e.bolts, e.random);
          break;
        case 'boltRespin': {
          const w = this.ctx.wheel;
          if (!w) break;
          const open = e.landed.length + e.missed.length;
          const before = e.count - e.landed.length;
          const tense = w.thresholds.some((t) => t > before && t <= before + open);
          await w.respin(e.landed, e.missed, e.count, e.tier, tense);
          break;
        }
        case 'boltEnd':
          await this.ctx.wheel?.end(e.count, e.tier);
          break;
        case 'wheelSpin':
          await this.ctx.wheel?.spin(e.tier, e.segments, e.index, e.value, total);
          total += e.value;
          counter.set(total, 'TOTAL WIN');
          break;
        case 'coinsTrigger':
          await this.ctx.wheel?.coins(e.coins, e.total, total);
          total += e.total;
          counter.set(total, 'TOTAL WIN');
          break;
        case 'maxWheel':
          await this.ctx.wheel?.max(e.segments, e.index, e.value, total);
          total += e.value;
          counter.set(total, 'TOTAL WIN');
          break;
        case 'setTotalWin':
          total = e.amount;
          spinWin = 0;
          counter.set(total, 'TOTAL WIN');
          break;
        case 'freeSpinEnd':
          bus.emit('featureEnd', { totalX: e.totalWin });
          this.ctx.setSpinsLeft(null);
          await banner.show('FEATURE WIN', this.ctx.fmt(total), 1.2);
          this.ctx.setMode('base');
          inFS = false;
          break;
        case 'maxWinCapped':
          camera.shake(1);
          await banner.show('MAX WIN', 'REACHED', 1.5);
          break;
        case 'finalWin': {
          total = e.amount;
          for (const d of this.tags) d();
          this.tags = [];
          board.clearHighlight();
          const tier = tierFor(total);
          if (tier.label) {
            const climb = WIN_TIERS.filter((t) => t.label && t.minX <= total);
            bus.emit('bigWinScreen', { on: true });
            await this.ctx.bigWin.play(climb, total, speed, (t, stepSeconds, next) => {
              bus.emit('winTier', { tier: t.id, amountX: total, stepSeconds, next: next?.id });
              camera.shake(0.3 + t.intensity * 0.5);
              camera.punch(0.03 + t.intensity * 0.04);
            });
            bus.emit('bigWinScreen', { on: false });
          }
          counter.set(total, 'WIN');
          bus.emit('roundEnd', { payoutX: total, bookId: book.id });
          return total;
        }
      }
    }
    return total;
  }

  private lastStep = 0;
  private pending: { value: number; label: string } | null = null;
  private tags: (() => void)[] = [];

  /** First column to slow down when the feature is one scatter away. */
  private anticipationColumn(grid: string[][], need: number): number {
    let seen = 0;
    for (let c = 0; c < grid.length - 1; c++) {
      seen += grid[c]!.filter((x) => this.ctx.isTrigger(x)).length;
      if (seen >= need - 1) return c + 1;
    }
    return -1;
  }
}
