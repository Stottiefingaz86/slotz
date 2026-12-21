/**
 * Recorded sound for games that don't run on the slot engine (Lantern Lode, the originals, scratch cards):
 * music loops that cross-fade, an ambience loop, one-shot effects and effect loops.
 * Files are fetched at once and decoded on the first tap; a missing file just stays silent.
 * Short effects can ship packed in one file (sfx/pack.mp3 + pack.json, made by tools/audio/pack.py):
 * each named sound is cut back out of it after decoding, so a game costs a handful of requests, not dozens.
 * Follows the header's switches: setSfx / setMusic (GameChrome's onSettings), starting from the saved ones.
 */
import { trimLoop } from './trimLoop.js';
import { icons } from './icons.js';
import { sfx } from './sfx.js';

type Opt = { rate?: number; gain?: number };
const isLoop = (k: string) => k.startsWith('music_') || k === 'amb' || k.endsWith('_loop');

const saved = (k: string) => {
  try {
    return localStorage.getItem(`sm.${k}`) !== 'false';
  } catch {
    return true;
  }
};

export class GameAudio {
  private ctx?: AudioContext;
  private sfxBus?: GainNode;
  private musicBus?: GainNode;
  private raw = new Map<string, Promise<ArrayBuffer | null>>();
  private buf = new Map<string, AudioBuffer>();
  sfxOn = saved('sound');
  musicOn = saved('music');
  private current?: { key: string; src: AudioBufferSourceNode; g: GainNode };
  private wanted?: string;
  private loops = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();

  /** files: name → url (relative to the game's page). Music names start with "music_", the ambience is "amb". */
  private ready: Promise<void>;
  private pack?: { raw: Promise<ArrayBuffer | null>; index: Record<string, [number, number]> };

  constructor(files: Record<string, string>, private levels: { sfx: number; music: number; amb?: number } = { sfx: 0.9, music: 0.45 }, packUrl = './sfx/pack') {
    const get = (url: string) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    this.ready = fetch(`${packUrl}.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, [number, number]>>) : null))
      .catch(() => null)
      .then((index) => {
        // the pack file is asked for by its index's fingerprint: a browser's old copy, cut by a new index, plays the
        // wrong slices (half a sound, or another sound entirely)
        if (index) this.pack = { raw: get(`${packUrl}.mp3?v=${fingerprint(JSON.stringify(index))}`), index };
        for (const [k, url] of Object.entries(files)) if (!index?.[k]) this.raw.set(k, get(url));
      });
    const unlock = () => this.start();
    // phones only let audio start when a touch ends (pointerup, touchend, click); a touch starting doesn't count
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private start() {
    if (this.ctx) return void this.ctx.resume();
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus.connect(ctx.destination);
    this.musicBus.connect(ctx.destination);
    this.apply();
    void this.ready.then(() => this.decode(ctx));
  }

  private decode(ctx: AudioContext) {
    if (this.pack) {
      const { raw, index } = this.pack;
      void raw.then(async (ab) => {
        if (!ab) return;
        try {
          const all = await ctx.decodeAudioData(ab.slice(0));
          // each sound sits in silence; cut it back out with a few ms either side
          const sr = all.sampleRate;
          for (const [k, [at, dur]] of Object.entries(index)) {
            const a = Math.max(0, Math.floor((at - 0.03) * sr));
            const b = Math.min(all.length, Math.ceil((at + dur + 0.03) * sr));
            const out = ctx.createBuffer(all.numberOfChannels, Math.max(1, b - a), sr);
            for (let c = 0; c < all.numberOfChannels; c++) out.copyToChannel(all.getChannelData(c).subarray(a, b), c);
            this.buf.set(k, out);
          }
        } catch {
          /* not a pack we can play */
        }
      });
    }
    for (const [k, p] of this.raw) {
      void p.then(async (ab) => {
        if (!ab || !this.ctx) return;
        try {
          const b = await this.ctx.decodeAudioData(ab.slice(0));
          this.buf.set(k, isLoop(k) ? trimLoop(this.ctx, b) : b);
          if (k === 'amb') this.loop('amb', this.levels.amb ?? 1, true);
          if (k === this.wanted) this.song(k);
        } catch {
          /* not a sound we can play */
        }
      });
    }
  }

  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus!.gain.setTargetAtTime(this.sfxOn ? this.levels.sfx : 0, t, 0.05);
    this.musicBus!.gain.setTargetAtTime(this.musicOn ? this.levels.music : 0, t, 0.3);
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    this.apply();
  }
  setMusic(on: boolean) {
    this.musicOn = on;
    this.apply();
  }

  has(name: string) {
    return this.buf.has(name);
  }

  /** a one-shot effect */
  play(name: string, o: Opt = {}) {
    const b = this.buf.get(name);
    if (!b || !this.ctx || !this.sfxOn) return;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = o.rate ?? 1;
    const g = this.ctx.createGain();
    g.gain.value = o.gain ?? 1;
    src.connect(g).connect(this.sfxBus!);
    src.start();
  }

  /** an effect that runs until stop() (reels rolling, a riser); loop: repeat it */
  loop(name: string, gain = 1, loop = true) {
    const b = this.buf.get(name);
    if (!b || !this.ctx || this.loops.has(name)) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.loop = loop;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + (name === 'amb' ? 3 : 0.08));
    src.connect(g).connect(this.sfxBus!);
    src.start(t);
    if (!loop) src.onended = () => this.loops.get(name)?.src === src && this.loops.delete(name);
    this.loops.set(name, { src, g });
  }

  /** glide a running loop's pitch to `rate` over `seconds` (a count-up climbing as it goes) */
  bend(name: string, rate: number, seconds: number) {
    const l = this.loops.get(name);
    if (!l || !this.ctx) return;
    const t = this.ctx.currentTime;
    const p = l.src.playbackRate;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(rate, t + Math.max(0.05, seconds));
  }

  stop(name: string, fade = 0.15) {
    const l = this.loops.get(name);
    if (!l || !this.ctx) return;
    const t = this.ctx.currentTime;
    l.g.gain.cancelScheduledValues(t);
    l.g.gain.setValueAtTime(l.g.gain.value, t);
    l.g.gain.linearRampToValueAtTime(0, t + fade);
    l.src.stop(t + fade + 0.05);
    this.loops.delete(name);
  }

  /** cross-fade to a music loop (waits for it to load) */
  song(key: string) {
    this.wanted = key;
    const b = this.buf.get(key);
    if (!b || !this.ctx || this.current?.key === key) return;
    const t = this.ctx.currentTime;
    const old = this.current;
    if (old) {
      old.g.gain.cancelScheduledValues(t);
      old.g.gain.setValueAtTime(old.g.gain.value, t);
      old.g.gain.linearRampToValueAtTime(0, t + 1.2);
      old.src.stop(t + 1.3);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + (old ? 1.2 : 2.5));
    src.connect(g).connect(this.musicBus!);
    src.start(t);
    this.current = { key, src, g };
  }
}

/**
 * A speaker button for games without the shared top bar (Plinko, Wheel): a master switch for effects and
 * music together, saved like the shared bar's switches so every game agrees.
 */
export function speaker(btn: HTMLElement, audio: GameAudio) {
  const save = (on: boolean) => {
    try {
      localStorage.setItem('sm.sound', String(on));
      localStorage.setItem('sm.music', String(on));
    } catch {
      /* storage unavailable */
    }
  };
  const paint = () => {
    const on = audio.sfxOn || audio.musicOn;
    btn.innerHTML = `<span class="ic">${on ? icons.soundOn : icons.soundOff}</span>`;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Sound off' : 'Sound on');
  };
  btn.addEventListener('click', () => {
    const on = !(audio.sfxOn || audio.musicOn);
    audio.setSfx(on);
    audio.setMusic(on);
    sfx.setOn(on);
    save(on);
    paint();
  });
  paint();
}

/** a short, stable fingerprint of a text (FNV-1a) */
function fingerprint(t: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
