/**
 * Recorded sounds shared by every game (bet buttons and the like), from the lobby's sfx/shared folder.
 * Files are fetched straight away and decoded once audio is unlocked by the first tap; a sound whose file
 * is missing simply stays silent. The game header's sound switch turns them on and off (setOn).
 */
type Name = 'bet_up' | 'bet_down' | 'panel_open' | 'panel_close' | 'error' | 'balance_win' | 'pack_crinkle' | 'pack_start' | 'pack_tear' | 'pack_reel_start' | 'pack_reel_tick' | 'pack_reel_tension' | 'pack_land' | 'prize_epic' | 'prize_legendary' | 'rain_make' | 'rain_join' | 'rain_start' | 'rain_alert' | 'rain_win' | 'count_loop' | 'count_end' | 'coin_land' | 'nugget_fly' | 'nugget_land';
const NAMES: Name[] = ['bet_up', 'bet_down', 'panel_open', 'panel_close', 'error', 'balance_win', 'pack_crinkle', 'pack_start', 'pack_tear', 'pack_reel_start', 'pack_reel_tick', 'pack_reel_tension', 'pack_land', 'prize_epic', 'prize_legendary', 'rain_make', 'rain_join', 'rain_start', 'rain_alert', 'rain_win', 'count_loop', 'count_end', 'coin_land', 'nugget_fly', 'nugget_land'];

// games live at <lobby>/games/<id>/, the lobby at <lobby>/
const base = () => new URL(location.pathname.includes('/games/') ? '../../sfx/shared/' : 'sfx/shared/', document.baseURI).href;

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

// every game needs these; the lobby asks for the pack sounds itself (preload)
const COMMON: Name[] = ['panel_open', 'panel_close', 'error'];

function load(names: Name[]) {
  for (const n of names) {
    if (raw.has(n)) continue;
    const p = fetch(base() + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    raw.set(n, p);
    if (ctx) decode(n, p);
  }
}

function decode(n: Name, p: Promise<ArrayBuffer | null>) {
  void p.then(async (ab) => {
    if (!ab || !ctx) return;
    try {
      buf.set(n, await ctx.decodeAudioData(ab.slice(0)));
    } catch {
      /* not a sound we can play */
    }
  });
}

function unlock() {
  if (ctx) return void ctx.resume();
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  for (const [n, p] of raw) decode(n, p);
}

if (typeof window !== 'undefined') {
  load(COMMON);
  // phones only let audio start when a touch ends (pointerup, touchend, click); a touch starting doesn't count
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}

export const sfx = {
  /** fetch these now so they play instantly later */
  preload(names: Name[] = NAMES) {
    load(names);
  },
  setOn(v: boolean) {
    on = v;
  },
  /** rate: playback speed (pitch); gain: 0–1 */
  play(name: Name, o: { rate?: number; gain?: number } = {}): ((fade?: number) => void) | undefined {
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
    // a handle to fade it out early (for loops like the money counter)
    const c = ctx;
    return (fade = 0.12) => {
      try {
        g.gain.setTargetAtTime(0, c.currentTime, fade / 3);
        src.stop(c.currentTime + fade);
      } catch {
        /* already stopped */
      }
    };
  },
  /** length of a loaded sound in seconds (0 if it isn't loaded) */
  duration(name: Name) {
    return buf.get(name)?.duration ?? 0;
  },
  /** a bet step: silent for now (Chris, 16 Dec: the bet sounds are out in every game); the calls stay so a
   *  new take can come back in one place */
  bet(_up: boolean, _pos = 0.5) {
    /* no sound */
  },
};
