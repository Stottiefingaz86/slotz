/**
 * Recorded sounds shared by every game (bet buttons and the like), from the lobby's sfx/shared folder.
 * Files are fetched straight away and decoded once audio is unlocked by the first tap; a sound whose file
 * is missing simply stays silent. The game header's sound switch turns them on and off (setOn).
 */
type Name = 'bet_up' | 'bet_down' | 'panel_open' | 'panel_close' | 'error' | 'balance_win' | 'pack_crinkle' | 'pack_start' | 'pack_tear' | 'pack_reel_start' | 'pack_reel_tick' | 'pack_land' | 'prize_common' | 'prize_rare' | 'prize_epic' | 'prize_legendary';
const NAMES: Name[] = ['bet_up', 'bet_down', 'panel_open', 'panel_close', 'error', 'balance_win', 'pack_crinkle', 'pack_start', 'pack_tear', 'pack_reel_start', 'pack_reel_tick', 'pack_land', 'prize_common', 'prize_rare', 'prize_epic', 'prize_legendary'];

// games live at <lobby>/games/<id>/, the lobby at <lobby>/
const base = () => new URL(location.pathname.includes('/games/') ? '../../sfx/shared/' : 'sfx/shared/', location.href).href;

let ctx: AudioContext | null = null;
// the game header's sound switch, remembered across games and the lobby
let on = (() => {
  try {
    return localStorage.getItem('sm.sound') !== 'false';
  } catch {
    return true;
  }
})();
const raw = new Map<Name, Promise<ArrayBuffer | null>>();
const buf = new Map<Name, AudioBuffer>();

function load() {
  if (raw.size) return;
  for (const n of NAMES) raw.set(n, fetch(base() + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
}

function unlock() {
  if (ctx) return void ctx.resume();
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  for (const [n, p] of raw) {
    void p.then(async (ab) => {
      if (!ab || !ctx) return;
      try {
        buf.set(n, await ctx.decodeAudioData(ab.slice(0)));
      } catch {
        /* not a sound we can play */
      }
    });
  }
}

if (typeof window !== 'undefined') {
  load();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}

export const sfx = {
  setOn(v: boolean) {
    on = v;
  },
  /** rate: playback speed (pitch); gain: 0–1 */
  play(name: Name, o: { rate?: number; gain?: number } = {}) {
    if (!on || !ctx) return;
    const b = buf.get(name);
    if (!b) return;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = o.rate ?? 1;
    const g = ctx.createGain();
    g.gain.value = o.gain ?? 1;
    src.connect(g).connect(ctx.destination);
    src.start();
  },
  /** a bet step: up or down, pitched a little higher the higher the bet (pos 0–1) */
  bet(up: boolean, pos = 0.5) {
    this.play(up ? 'bet_up' : 'bet_down', { rate: 0.94 + Math.max(0, Math.min(1, pos)) * 0.16 });
  },
};
