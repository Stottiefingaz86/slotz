import type { BookEvent } from '../../math/src/types.js';
import { wait, type Board, type Pos } from './board.js';
import type { EventBus, GameEvents } from './bus.js';
import type { Camera } from './camera.js';
import type { BigWin, Banner, MoneyFormat, WinCounter } from './hud.js';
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
  scatterId: string;
  triggerCount: number;
  retriggerCount: number;
  setMode: (mode: 'base' | 'freeSpins') => void;
  setSpinsLeft: (n: number | null) => void;
  /** fly a win amount from a board-local point into the counter */
  flyWin: (from: { x: number; y: number }, amountX: number) => Promise<void>;
  /** board centre in camera space (for anticipation pushes) */
  boardFocus: () => { x: number; y: number };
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

    for (const raw of book.events) {
      const e = raw as BookEvent;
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
                if (cell === this.ctx.scatterId) {
                  landedScatters.push({ col, row });
                  board.pulse([{ col, row }]);
                  board.fx.burst(board.cellX(col), board.cellY(row), 0xffb300, 0.35 + landedScatters.length * 0.12);
                  camera.shake(0.12 + landedScatters.length * 0.06);
                  if (landedScatters.length >= 2) board.linkScatters(landedScatters);
                } else if (impact > 7000 && row === board.rows - 1) camera.shake(0.04);
              },
              onAnticipate: () => {
                if (pushed) return;
                pushed = true;
                const f = this.ctx.boardFocus();
                camera.push(f.x, f.y + 40, 1.06, 0.5);
              },
            },
            antFrom,
          );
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
          // each winning symbol group flies its amount to the counter
          for (const w of e.wins) {
            void this.ctx.flyWin(board.centroid(w.positions), w.payout).then(() => {});
          }
          await show;
          counter.countTo(total + spinWin, 0.3, inFS ? 'TOTAL WIN' : 'WIN');
          this.lastStep = step;
          break;
        }
        case 'tumble': {
          bus.emit('tumble', { removed: e.removed.length });
          const intensity = Math.min(1.2, 0.3 + Math.log10(1 + this.lastStep) * 0.5);
          if (intensity > 0.7) camera.shake(0.18);
          await board.tumble(e.removed, e.fill, speed, intensity);
          break;
        }
        case 'multipliers':
          board.pulse(e.values.map((v) => v.pos));
          for (const v of e.values) board.fx.burst(board.cellX(v.pos.col), board.cellY(v.pos.row), 0xff80ff, 0.6);
          camera.shake(0.2);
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
          camera.shake(0.6);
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
          board.clearHighlight();
          const tier = tierFor(total);
          if (tier.label) {
            const climb = WIN_TIERS.filter((t) => t.label && t.minX <= total);
            await this.ctx.bigWin.play(climb, total, speed, (t) => {
              bus.emit('winTier', { tier: t.id, amountX: total });
              camera.shake(0.3 + t.intensity * 0.5);
              camera.punch(0.03 + t.intensity * 0.04);
            });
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

  /** First column to slow down when the feature is one scatter away. */
  private anticipationColumn(grid: string[][], need: number): number {
    let seen = 0;
    for (let c = 0; c < grid.length - 1; c++) {
      seen += grid[c]!.filter((x) => x === this.ctx.scatterId).length;
      if (seen >= need - 1) return c + 1;
    }
    return -1;
  }
}
