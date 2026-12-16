/** Typed event bus: the only channel between game logic, views, audio and UI. */
type Handler<T> = (payload: T) => void;

export class EventBus<Events extends Record<string, unknown>> {
  private handlers = new Map<keyof Events, Set<Handler<never>>>();

  on<K extends keyof Events>(type: K, fn: Handler<Events[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(fn as Handler<never>);
    return () => set!.delete(fn as Handler<never>);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    // one listener failing (a sound, an effect) must never stop the others or the round that emitted it
    this.handlers.get(type)?.forEach((fn) => {
      try {
        (fn as Handler<Events[K]>)(payload);
      } catch (e) {
        console.error(`[bus] ${String(type)} listener failed`, e);
      }
    });
  }
}

/** Events every game emits. Audio, analytics and UI subscribe to these. */
export interface GameEvents extends Record<string, unknown> {
  roundStart: { bet: number; mode: string };
  reveal: { mode: 'base' | 'freeSpins'; spin: number };
  /** every reel of a reveal has stopped */
  reelsStopped: Record<string, never>;
  /** the last reels slow down because the feature is one symbol away */
  anticipate: Record<string, never>;
  /** win coins leave the symbols for the win box */
  coinsFly: Record<string, never>;
  /** a skull fires a bolt at the wheel */
  boltToWheel: Record<string, never>;
  /** the wheel pushes out but there isn't enough power yet (1–4: how hard) */
  wheelStrain: { strain: number };
  /** the wheel slides out for the feature */
  wheelOpen: Record<string, never>;
  /** a power slot lights in the feature meter (1, 2, 3 …) */
  meterFill: { step: number };
  /** the feature wheel steps up a tier */
  tierUp: { tier: string };
  /** the feature wheel comes to rest */
  wheelStop: { value: number };
  /** the wheel's prize lands in the win counter */
  valueSlam: Record<string, never>;
  /** one win coin reaches the win box */
  coinHit: Record<string, never>;
  /** the win amount starts rolling up, for this long */
  countUp: { seconds: number };
  symbolLanded: { col: number; row: number; symbol: string };
  winShow: { amountX: number; tumble: number };
  tumble: { removed: number };
  multiplierApply: { multiplier: number; totalX: number };
  featureTrigger: { spins: number };
  featureRetrigger: { added: number };
  featureEnd: { totalX: number };
  /** a big-win tier shows; stepSeconds until the next one (next) if there is one */
  winTier: { tier: string; amountX: number; stepSeconds?: number; next?: string };
  /** the big-win screen opens (on) and closes */
  bigWinScreen: { on: boolean };
  /** the big win's final amount lands */
  bigWinLand: Record<string, never>;
  roundEnd: { payoutX: number; bookId: number };
  balance: { balance: number };
  strike: { power: number };
  notice: { message: string };
  wheelTick: Record<string, never>;
  wildExpand: { cols: number };
  coinLand: { cell: string };
  coinCount: Record<string, never>;
  collect: Record<string, never>;
  jackpot: { tier: string };
  layout: { mode: 'portrait' | 'landscape' };
  roundResult: { time: number; mode: string; bet: number; cost: number; payoutX: number; win: number; bookId: number; nonce: number; forced: boolean };
}
