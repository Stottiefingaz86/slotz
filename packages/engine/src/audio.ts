import type { EventBus, GameEvents } from './bus.js';
import { trimLoop } from './trimLoop.js';

/**
 * Procedural sound: every effect and the soundtrack are synthesised with Web Audio,
 * so a game ships with no audio files. Listens to the game bus only.
 * Starts on the first user gesture (browser autoplay rules).
 */
export interface SoundTheme {
  /** soundtrack tempo */
  bpm: number;
  /** chord roots (MIDI) for the pad, one per two bars */
  chords: number[][];
  /** rain ambience under everything */
  rain: boolean;
  /** the feature symbol (its landing gets its own cue) */
  boltSymbol?: string;
  /** recorded sounds by cue name (see SoundCue); a cue with a file plays it instead of the synth */
  samples?: Partial<Record<SoundCue, string>>;
  /** false: play recorded sounds only (no synthesised effects, soundtrack or rain) */
  synth?: boolean;
  /** recorded music loops: base game, feature, big win */
  music?: Partial<Record<MusicKey, string>>;
  /** recorded ambience loop, under everything (follows the sound-effects switch) */
  ambience?: string;
  /** how loud the ambience loop sits (0–1, default 0.55) */
  ambienceLevel?: number;
}

export type MusicKey = 'base' | 'feature' | 'bigwin';

/** every moment the game can make a sound for */
export type SoundCue =
  | 'click'
  | 'spinStart'
  | 'reelSpin'
  | 'coinFly'
  | 'boltToWheel'
  | 'wheelStrain'
  | 'wheelOpen'
  | 'meterFill'
  | 'tierUp'
  | 'wheelTick'
  | 'wheelStop'
  | 'prizeSmall'
  | 'prizeBig'
  | 'valueSlam'
  | 'bigWinStart'
  | 'tierMega'
  | 'tierEpic'
  | 'riser'
  | 'coinShower'
  | 'bigWinEnd'
  | 'coinHit'
  | 'countLoop'
  | 'countEnd'
  | 'anticipation'
  | 'reelStop'
  | 'boltLand'
  | 'boltLand2'
  | 'boltLand3'
  | 'coinLand'
  | 'lineWin'
  | 'lineWinBig'
  | 'bigWin'
  | 'featureTrigger'
  | 'featureEnd'
  | 'thunder'
  | 'zap'
  | 'countTick'
  | 'jackpot'
  | 'collect';

const STORM: SoundTheme = {
  bpm: 84,
  // A minor, F, C, G, voiced low
  chords: [
    [45, 52, 57, 60],
    [41, 48, 53, 57],
    [48, 52, 55, 60],
    [43, 50, 55, 59],
  ],
  rain: true,
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class SoundKit {
  private ctx?: AudioContext;
  private out!: GainNode;
  private sfxBus!: GainNode;
  private ambBus!: GainNode;
  private musicBus!: GainNode;
  private verb!: ConvolverNode;
  private verbSend!: GainNode;
  private noise!: AudioBuffer;
  private _sfx = true;
  private _music = true;
  private feature = false;
  private landedCols = new Set<number>();
  /** how many reels the board has (the game sets it): the spin loop steps down as each one stops */
  reels = 5;
  private coins = 0;
  private step = 0;
  private nextNote = 0;
  private timer?: number;
  private theme: SoundTheme;

  constructor(bus: EventBus<GameEvents>, theme: Partial<SoundTheme> = {}) {
    this.theme = { ...STORM, ...theme };
    const unlock = () => this.start();
    // phones only let audio start when a touch ends (pointerup, touchend, click); a touch starting doesn't count
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });

    if (this.theme.samples) this.loadSamples(this.theme.samples);
    if (this.theme.ambience) this.ambRaw = fetch(this.theme.ambience).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    for (const [k, url] of Object.entries(this.theme.music ?? {}) as [MusicKey, string][]) {
      this.musicRaw.set(k, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    }
    const cue = (name: SoundCue, synth: () => void, o?: { gain?: number; rate?: number }) => {
      if (!this.ready()) return;
      if (this.play(name, o)) return;
      if (this.theme.synth !== false) synth();
    };
    bus.on('roundStart', () => cue('spinStart', () => this.spinStart()));
    bus.on('reveal', () => {
      this.landedCols.clear();
      this.coins = 0;
      this.bolts = 0;
      // the strips pull back for ~0.16 s before they let go: the whirr starts as they do
      clearTimeout(this.spinTimer);
      this.spinTimer = setTimeout(() => this.loopStart('reelSpin', 0.8), 140);
    });
    bus.on('reelsStopped', () => {
      this.loopStop('reelSpin');
      this.loopStop('anticipation');
    });
    let lastBolt = 0;
    bus.on('boltToWheel', () => {
      const now = performance.now();
      if (now - lastBolt < 70) return;
      lastBolt = now;
      cue('boltToWheel', () => this.zap(), { rate: 0.95 + Math.random() * 0.1 });
    });
    // the harder it strains, the deeper and louder the grind
    bus.on('wheelStrain', ({ strain }) => cue('wheelStrain', () => undefined, { rate: 1.06 - strain * 0.04, gain: 0.7 + strain * 0.08 }));
    bus.on('wheelOpen', () => cue('wheelOpen', () => undefined));
    // each power slot a semitone higher than the last, up to an octave
    bus.on('meterFill', ({ step }) => cue('meterFill', () => undefined, { rate: Math.pow(2, Math.min(step - 1, 12) / 12) }));
    bus.on('tierUp', () => cue('tierUp', () => undefined));
    bus.on('valueSlam', () => cue('valueSlam', () => undefined));
    // the clunk, then the prize: a bigger sting for 20× the bet and up
    bus.on('wheelStop', ({ value }) => {
      cue('wheelStop', () => undefined);
      if (value > 0) window.setTimeout(() => cue(value >= 20 ? 'prizeBig' : 'prizeSmall', () => undefined), 140);
    });
    // a click per peg: the wheel slowing down slows the clicks down by itself
    let lastPeg = 0;
    bus.on('wheelTick', () => {
      const now = performance.now();
      if (now - lastPeg < 28) return;
      lastPeg = now;
      cue('wheelTick', () => undefined, { rate: 0.97 + Math.random() * 0.06, gain: 0.8 });
    });
    bus.on('coinsFly', () => cue('coinFly', () => undefined, { gain: 0.6 }));
    // coins hitting the win box: never closer than 55 ms, each a little different
    let lastHit = 0;
    bus.on('coinHit', () => {
      const now = performance.now();
      if (now - lastHit < 55) return;
      lastHit = now;
      cue('coinHit', () => undefined, { rate: 0.94 + Math.random() * 0.14, gain: 0.3 + Math.random() * 0.15 });
    });
    // the roll-up: the ticking loop rises in pitch as the amount climbs, then a ding
    bus.on('countUp', ({ seconds }) => this.countUp(seconds));
    // a rising build while the last reels hang; cut when they stop
    bus.on('anticipate', () => this.loopStart('anticipation', 1, false));
    bus.on('symbolLanded', ({ col, symbol }) => {
      if (!this.landedCols.has(col)) {
        this.landedCols.add(col);
        // the whirr thins out reel by reel and is gone the moment the last one lands
        const left = Math.max(0, this.reels - this.landedCols.size);
        if (left === 0) this.loopStop('reelSpin', 0.06);
        else this.loopGain('reelSpin', 0.8 * (0.35 + 0.65 * (left / this.reels)), 0.08);
        // each reel a hair different, so a run of stops never sounds like a loop
        cue('reelStop', () => this.reelStop(col), { rate: 0.97 + Math.random() * 0.06, gain: 0.9 + Math.random() * 0.1 });
      }
      // each skull in a spin lands a little higher than the last
      // (its own recording for the 2nd and 3rd if there is one, else the first one pitched up)
      if (symbol === this.theme.boltSymbol) {
        const n = this.bolts++;
        const own = n >= 2 && this.buffers.boltLand3 ? 'boltLand3' : n >= 1 && this.buffers.boltLand2 ? 'boltLand2' : 'boltLand';
        const lift = own === 'boltLand' ? n : own === 'boltLand2' ? n - 1 : n - 2;
        cue(own, () => this.zap(), { rate: 1 + Math.min(4, lift) * 0.06, gain: 0.55 + Math.min(2, n) * 0.1 });
      }
      else if (/^[CK]/.test(symbol)) cue('coinLand', () => this.coinLand(this.coins++));
    });
    // a win of the bet or more gets the bigger crack, if there is one
    bus.on('winShow', ({ amountX }) => cue(amountX >= 1 && this.buffers.lineWinBig ? 'lineWinBig' : 'lineWin', () => this.win(amountX), { gain: 0.65 }));
    // the big-win screen: a hit as it opens (BIG), then a riser and hit for each step up
    // the risers are timed so their hit lands exactly as the next tier appears
    bus.on('winTier', ({ tier, stepSeconds, next }) => {
      if (tier === 'big' || !this.buffers.tierMega) cue(tier === 'big' && this.buffers.bigWinStart ? 'bigWinStart' : 'bigWin', () => this.bigWin(tier));
      if (!next || !stepSeconds) return;
      const riser: SoundCue = next === 'mega' ? 'tierMega' : 'tierEpic';
      this.riseInto(riser, stepSeconds, next === 'legendary' ? 0.94 : 1);
    });
    bus.on('bigWinLand', () => {
      this.loopStop('riser');
      cue('bigWinEnd', () => undefined);
    });
    // coins pour for as long as the big-win screen is up
    bus.on('bigWinScreen', ({ on }) => {
      if (on) this.loopStart('coinShower', 0.7);
      else {
        this.loopStop('riser');
        this.loopStop('coinShower');
      }
    });
    bus.on('featureTrigger', () => {
      this.feature = true;
      this.song('feature');
      cue('featureTrigger', () => this.trigger());
    });
    bus.on('bigWinScreen', ({ on }) => this.song(on ? 'bigwin' : this.feature ? 'feature' : 'base'));
    bus.on('featureEnd', () => {
      this.feature = false;
      this.song('base');
      cue('featureEnd', () => this.fanfare(0.8));
    });
    bus.on('strike', ({ power }) => cue('thunder', () => this.thunder(power), { gain: Math.min(0.7, 0.25 + power * 0.4), rate: 0.88 + Math.random() * 0.17 }));
    bus.on('wildExpand', () => cue('zap', () => this.zap()));
    bus.on('coinLand', () => cue('coinLand', () => this.coinLand(this.coins++, 1.2)));
    bus.on('coinCount', () => cue('countTick', () => this.tick()));
    bus.on('jackpot', ({ tier }) => cue('jackpot', () => this.jackpot(tier)));
    bus.on('collect', () => cue('collect', () => this.collect()));
  }

  // ---------------------------------------------------------------- recorded music

  private musicRaw = new Map<MusicKey, Promise<ArrayBuffer | null>>();
  private musicBuf = new Map<MusicKey, AudioBuffer>();
  private playing?: { key: MusicKey; src: AudioBufferSourceNode; gain: GainNode };
  private wanted: MusicKey = 'base';

  private ambRaw?: Promise<ArrayBuffer | null>;

  private decodeMusic() {
    void this.ambRaw?.then(async (ab) => {
      if (!ab || !this.ctx) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = trimLoop(this.ctx, await this.ctx.decodeAudioData(ab.slice(0)));
        src.loop = true;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0, this.ctx.currentTime);
        g.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 3);
        src.connect(g).connect(this.ambBus);
        src.start();
      } catch {
        /* unplayable file: no ambience */
      }
    });
    for (const [k, p] of this.musicRaw) {
      void p.then(async (ab) => {
        if (!ab || !this.ctx) return;
        try {
          this.musicBuf.set(k, trimLoop(this.ctx, await this.ctx.decodeAudioData(ab.slice(0))));
          if (k === this.wanted && !this.playing) this.song(k);
        } catch {
          /* unplayable file: no music */
        }
      });
    }
  }

  /** cross-fade to a music loop (stays on the current one if that loop isn't loaded) */
  private song(key: MusicKey) {
    this.wanted = key;
    const ctx = this.ctx;
    const b = this.musicBuf.get(key);
    if (!ctx || !b || this.playing?.key === key) return;
    const t = ctx.currentTime;
    const old = this.playing;
    if (old) {
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setValueAtTime(old.gain.gain.value, t);
      old.gain.gain.linearRampToValueAtTime(0, t + 1.2);
      old.src.stop(t + 1.3);
    }
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + (old ? 1.2 : 2.5));
    src.connect(gain).connect(this.musicBus);
    src.start(t);
    this.playing = { key, src, gain };
  }

  // ---------------------------------------------------------------- recorded sounds

  private urls: Partial<Record<SoundCue, string>> = {};
  private buffers: Partial<Record<SoundCue, AudioBuffer>> = {};
  private raw: Partial<Record<SoundCue, Promise<ArrayBuffer | null>>> = {};

  /** fetch now (so the first play is instant), decode once audio is unlocked */
  private loadSamples(map: Partial<Record<SoundCue, string>>) {
    this.urls = map;
    for (const [k, url] of Object.entries(map) as [SoundCue, string][]) {
      this.raw[k] = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    }
  }

  private decodeSamples() {
    for (const k of Object.keys(this.raw) as SoundCue[]) {
      void this.raw[k]!.then(async (ab) => {
        if (!ab || !this.ctx) return;
        try {
          const b = await this.ctx.decodeAudioData(ab.slice(0));
          // effects that loop (reel whirr, count, coin shower) lose any silent padding at their ends
          this.buffers[k] = k === 'reelSpin' || k === 'countLoop' || k === 'coinShower' ? trimLoop(this.ctx, b) : b;
        } catch {
          /* unsupported file: the cue falls back to the synth */
        }
      });
    }
  }

  /** play a recorded cue if there is one; true when it played */
  private bolts = 0;
  private hitAt = new Map<AudioBuffer, number>();

  /** where the loudest moment of a sound is (its hit), in seconds */
  private peakOf(b: AudioBuffer) {
    let at = this.hitAt.get(b);
    if (at !== undefined) return at;
    const d = b.getChannelData(0);
    let max = 0;
    let idx = 0;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.abs(d[i]!);
      if (v > max) (max = v), (idx = i);
    }
    at = idx / b.sampleRate;
    this.hitAt.set(b, at);
    return at;
  }

  /** play a riser so that its hit lands `inSeconds` from now (skipping its start if there isn't time) */
  private riseInto(name: SoundCue, inSeconds: number, rate = 1) {
    const b = this.buffers[name];
    if (!b || !this.ctx || !this.ready()) return;
    this.loopStop('riser');
    const t = this.ctx.currentTime;
    const hit = this.peakOf(b) / rate;
    const wait = inSeconds - hit;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = 1;
    src.connect(g).connect(this.sfxBus);
    if (wait >= 0) src.start(t + wait);
    else src.start(t, -wait * rate);
    this.loops.riser = { src, g };
  }
  private countTimer = 0;

  private countUp(seconds: number) {
    const buf = this.buffers.countLoop;
    if (!buf || !this.ctx || !this._sfx) return;
    clearTimeout(this.countTimer);
    this.loopStop('countLoop');
    this.loopStart('countLoop', 0.8);
    const l = this.loops.countLoop;
    if (!l) return;
    const t = this.ctx.currentTime;
    const dur = Math.max(0.25, seconds);
    l.src.playbackRate.setValueAtTime(1, t);
    l.src.playbackRate.linearRampToValueAtTime(1.4, t + dur);
    this.countTimer = window.setTimeout(() => {
      this.loopStop('countLoop');
      this.play('countEnd', { gain: 0.6 });
    }, dur * 1000);
  }
  private loops: Partial<Record<SoundCue, { src: AudioBufferSourceNode; g: GainNode }>> = {};

  /** a recorded loop under an action (reels spinning), faded in */
  private loopStart(name: SoundCue, gain = 1, loop = true) {
    const buf = this.buffers[name];
    if (!buf || !this.ctx || this.loops[name] || !this._sfx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.08);
    src.connect(g).connect(this.sfxBus);
    src.start(t, loop ? Math.random() * buf.duration : 0);
    if (!loop) src.onended = () => this.loops[name]?.src === src && delete this.loops[name];
    this.loops[name] = { src, g };
  }

  private spinTimer?: ReturnType<typeof setTimeout>;

  private loopGain(name: SoundCue, gain: number, fade = 0.1) {
    const l = this.loops[name];
    if (!l || !this.ctx) return;
    const t = this.ctx.currentTime;
    l.g.gain.cancelScheduledValues(t);
    l.g.gain.setValueAtTime(l.g.gain.value, t);
    l.g.gain.linearRampToValueAtTime(gain, t + fade);
  }

  private loopStop(name: SoundCue, fade = 0.15) {
    if (name === 'reelSpin') clearTimeout(this.spinTimer);
    const l = this.loops[name];
    if (!l || !this.ctx) return;
    const t = this.ctx.currentTime;
    l.g.gain.cancelScheduledValues(t);
    l.g.gain.setValueAtTime(l.g.gain.value, t);
    l.g.gain.linearRampToValueAtTime(0, t + fade);
    l.src.stop(t + fade + 0.05);
    delete this.loops[name];
  }

  private play(name: SoundCue, o: { gain?: number; rate?: number } = {}) {
    const buf = this.buffers[name];
    if (!buf || !this.ctx) return !!this.urls[name] && this.theme.synth === false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = o.rate ?? 1;
    const g = this.ctx.createGain();
    g.gain.value = o.gain ?? 1;
    src.connect(g).connect(this.sfxBus);
    src.start();
    return true;
  }

  /** sound effects + ambience on/off */
  set sfx(v: boolean) {
    this._sfx = v;
    this.apply();
  }
  /** soundtrack on/off */
  set music(v: boolean) {
    this._music = v;
    this.apply();
  }

  /** a soft UI click (shell buttons) */
  click() {
    if (!this.ready()) return;
    if (this.play('click', { gain: 0.7 })) return;
    if (this.theme.synth === false) return;
    this.tone(1800, 0.04, { type: 'sine', gain: 0.08, glide: 900 });
  }

  // ---------------------------------------------------------------- engine

  private start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(comp).connect(ctx.destination);
    this.sfxBus = this.bus(0.9);
    this.ambBus = this.bus(this.theme.ambienceLevel ?? 0.55);
    this.musicBus = this.bus(0.42);
    // shared reverb: a big wet space (prairie under a storm)
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(2.8, 2.2);
    this.verbSend = ctx.createGain();
    this.verbSend.gain.value = 0.5;
    this.verbSend.connect(this.verb).connect(this.out);
    // 3 s of white noise reused by every noisy sound
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.decodeSamples();
    this.decodeMusic();
    const synth = this.theme.synth !== false;
    if (this.theme.rain && synth) this.rainBed();
    this.apply();
    this.nextNote = ctx.currentTime + 0.2;
    if (synth) this.timer = window.setInterval(() => this.schedule(), 60);
  }

  private bus(gain: number) {
    const g = this.ctx!.createGain();
    g.gain.value = gain;
    g.connect(this.out);
    return g;
  }

  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this._sfx ? 0.9 : 0, t, 0.05);
    this.ambBus.gain.setTargetAtTime(this._sfx ? this.theme.ambienceLevel ?? 0.55 : 0, t, 0.2);
    this.verbSend.gain.setTargetAtTime(this._sfx || this._music ? 0.5 : 0, t, 0.1);
    this.musicBus.gain.setTargetAtTime(this._music ? 0.42 : 0, t, 0.3);
  }

  private ready() {
    return !!this.ctx && this.ctx.state === 'running' && this._sfx;
  }

  private impulse(sec: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  /** an enveloped oscillator */
  private tone(
    freq: number,
    dur: number,
    o: { type?: OscillatorType; gain?: number; attack?: number; glide?: number; at?: number; wet?: number; dest?: AudioNode; detune?: number; filter?: number } = {},
  ) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.at ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.detune) osc.detune.value = o.detune;
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glide), t + dur);
    const g = ctx.createGain();
    const a = o.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      node = node.connect(f);
    }
    node.connect(g).connect(o.dest ?? this.sfxBus);
    if (o.wet) {
      const s = ctx.createGain();
      s.gain.value = o.wet;
      g.connect(s).connect(this.verbSend);
    }
    osc.start(t);
    osc.stop(t + a + dur + 0.05);
  }

  /** an enveloped, filtered noise burst */
  private hiss(
    dur: number,
    o: { type?: BiquadFilterType; freq?: number; to?: number; q?: number; gain?: number; attack?: number; at?: number; wet?: number; dest?: AudioNode } = {},
  ) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.frequency.setValueAtTime(o.freq ?? 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q ?? 0.7;
    const g = ctx.createGain();
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
    src.connect(f).connect(g).connect(o.dest ?? this.sfxBus);
    if (o.wet) {
      const s = ctx.createGain();
      s.gain.value = o.wet;
      g.connect(s).connect(this.verbSend);
    }
    src.start(t, Math.random() * 2);
    src.stop(t + a + dur + 0.05);
  }

  // ---------------------------------------------------------------- ambience

  private rainBed() {
    const ctx = this.ctx!;
    const layer = (lo: number, hi: number, gain: number, lfo: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = lo;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = hi;
      const g = ctx.createGain();
      g.gain.value = gain;
      // slow gusts
      const mod = ctx.createOscillator();
      mod.frequency.value = lfo;
      const depth = ctx.createGain();
      depth.gain.value = gain * 0.35;
      mod.connect(depth).connect(g.gain);
      mod.start();
      src.connect(hp).connect(lp).connect(g).connect(this.ambBus);
      src.start(0, Math.random() * 2);
    };
    layer(500, 7000, 0.09, 0.07); // the hiss of rain
    layer(150, 900, 0.07, 0.045); // body / distant downpour
    layer(2500, 11000, 0.025, 0.11); // close drops
  }

  private thunder(power: number) {
    if (!this.ready()) return;
    const near = power > 0.85 && Math.random() < 0.6;
    const delay = near ? 0.02 : 0.15 + Math.random() * 0.5 + (1 - power) * 0.5;
    if (near) {
      // the crack of a close strike
      this.hiss(0.18, { type: 'highpass', freq: 1800, gain: 0.35 * power, at: delay, wet: 0.6 });
      this.hiss(0.5, { type: 'bandpass', freq: 900, to: 200, q: 0.6, gain: 0.3 * power, at: delay + 0.01, wet: 0.5 });
    }
    // the rolling rumble: a few overlapping low bursts
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const at = delay + 0.05 + i * (0.25 + Math.random() * 0.35);
      this.hiss(1.4 + Math.random() * 1.6, {
        freq: 260 + Math.random() * 200,
        to: 50,
        gain: (0.55 - i * 0.07) * power,
        attack: 0.04 + Math.random() * 0.1,
        at,
        wet: 0.7,
      });
    }
    this.tone(48, 1.8, { gain: 0.32 * power, attack: 0.06, glide: 30, at: delay + 0.05 });
  }

  // ---------------------------------------------------------------- reels

  private spinStart() {
    if (!this.ready()) return;
    this.hiss(0.32, { type: 'bandpass', freq: 400, to: 2400, q: 1.2, gain: 0.22, attack: 0.08, wet: 0.2 });
    this.tone(110, 0.16, { type: 'triangle', gain: 0.22, glide: 60 });
  }

  private reelStop(col: number) {
    if (!this.ready()) return;
    // a heavy wooden thud, a touch higher per reel
    this.tone(92 + col * 4, 0.16, { gain: 0.42, glide: 48 });
    this.tone(210 + col * 10, 0.07, { type: 'triangle', gain: 0.13, glide: 120 });
    this.hiss(0.04, { type: 'bandpass', freq: 2600, q: 1.5, gain: 0.08 });
  }

  /** a gold coin landing; pitch climbs with each one this spin (tension) */
  private coinLand(n: number, boost = 1) {
    if (!this.ready()) return;
    const base = 1250 * Math.pow(2, Math.min(n, 12) / 12);
    for (const [r, g] of [[1, 0.2], [2.76, 0.09], [5.4, 0.05], [8.93, 0.025]] as const) {
      this.tone(base * r, 0.5 - r * 0.03, { gain: g * boost, wet: 0.35 });
    }
    this.tone(150, 0.12, { gain: 0.3, glide: 70 });
  }

  private tick() {
    if (!this.ready()) return;
    this.tone(2400 + Math.random() * 300, 0.08, { gain: 0.07, type: 'triangle', wet: 0.1 });
  }

  private collect() {
    if (!this.ready()) return;
    this.hiss(0.45, { type: 'bandpass', freq: 600, to: 3200, q: 2, gain: 0.18, attack: 0.15, wet: 0.4 });
    for (let i = 0; i < 4; i++) this.tone(mtof(76 + PENTA[i * 2]!), 0.35, { type: 'triangle', gain: 0.1, at: 0.2 + i * 0.05, wet: 0.4 });
  }

  private zap() {
    if (!this.ready()) return;
    this.tone(70, 0.5, { type: 'sawtooth', gain: 0.18, glide: 40, filter: 900, wet: 0.4 });
    this.hiss(0.4, { type: 'bandpass', freq: 4000, to: 600, q: 2, gain: 0.2, wet: 0.5 });
  }

  // ---------------------------------------------------------------- wins

  private win(x: number) {
    if (!this.ready()) return;
    const notes = Math.max(3, Math.min(8, Math.round(3 + Math.log10(1 + x) * 3)));
    const root = 72;
    for (let i = 0; i < notes; i++) {
      const m = root + PENTA[i]!;
      this.tone(mtof(m), 0.55, { type: 'triangle', gain: 0.12, at: i * 0.065, wet: 0.45 });
      this.tone(mtof(m + 12), 0.4, { gain: 0.05, at: i * 0.065, wet: 0.45 });
    }
  }

  private bigWin(tier: string) {
    if (!this.ready()) return;
    const k = tier === 'epic' || tier === 'max' ? 1.4 : tier === 'mega' ? 1.2 : 1;
    this.fanfare(k);
    this.hiss(2.5, { type: 'highpass', freq: 5000, gain: 0.12, attack: 0.6, wet: 0.6 }); // cymbal swell
  }

  /** brass-ish chord + timpani */
  private fanfare(k = 1) {
    if (!this.ready()) return;
    const chord = [57, 64, 69, 73, 76];
    chord.forEach((m, i) => {
      this.tone(mtof(m), 1.6, { type: 'sawtooth', gain: 0.05 * k, attack: 0.05, filter: 2200, at: i * 0.02, wet: 0.5, detune: (i % 2 ? 6 : -6) });
    });
    for (let i = 0; i < 3; i++) this.tone(82, 0.6, { gain: 0.35 * k, glide: 55, at: i * 0.14, wet: 0.3 });
  }

  private trigger() {
    if (!this.ready()) return;
    // riser, then a big hit
    this.hiss(1.1, { type: 'bandpass', freq: 300, to: 5000, q: 3, gain: 0.25, attack: 0.9, wet: 0.5 });
    this.tone(55, 1.4, { gain: 0.5, glide: 32, at: 1.0, wet: 0.4 });
    this.hiss(1.2, { freq: 600, to: 80, gain: 0.4, at: 1.0, wet: 0.7 });
    [69, 72, 76, 81].forEach((m, i) => this.tone(mtof(m), 1.2, { type: 'triangle', gain: 0.1, at: 1.0 + i * 0.05, wet: 0.6 }));
  }

  private jackpot(tier: string) {
    if (!this.ready()) return;
    const steps = tier === 'grand' ? 8 : tier === 'major' ? 6 : tier === 'minor' ? 5 : 4;
    for (let i = 0; i < steps; i++) {
      const m = 76 + PENTA[i]!;
      this.tone(mtof(m), 0.9, { gain: 0.14, at: i * 0.09, wet: 0.6 });
      this.tone(mtof(m) * 2.76, 0.6, { gain: 0.04, at: i * 0.09, wet: 0.6 });
    }
    if (tier === 'grand' || tier === 'major') this.fanfare(1.2);
  }

  // ---------------------------------------------------------------- soundtrack

  /** look-ahead scheduler: tribal drums + a low string pad */
  private schedule() {
    const ctx = this.ctx!;
    if (ctx.state !== 'running') return;
    const bpm = this.feature ? this.theme.bpm * 1.18 : this.theme.bpm;
    const sixteenth = 60 / bpm / 4;
    while (this.nextNote < ctx.currentTime + 0.25) {
      if (this._music) this.musicStep(this.step, this.nextNote - ctx.currentTime, sixteenth);
      this.nextNote += sixteenth;
      this.step = (this.step + 1) % 128;
    }
  }

  private musicStep(step: number, at: number, len: number) {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const dest = this.musicBus;
    // drums
    const low = [0, 3, 8, 10];
    const mid = [6, 12, 14];
    if (low.includes(s)) this.drum(66, 0.5, at, dest, s === 0 ? 1 : 0.75);
    if (mid.includes(s)) this.drum(110, 0.32, at, dest, 0.6);
    if (this.feature && (s === 15 || s === 7)) this.drum(150, 0.2, at, dest, 0.5);
    if (s % 2 === 0) this.shaker(at, dest, s % 4 === 0 ? 0.035 : 0.022);
    // pad: change chord every 2 bars
    if (s === 0 && bar % 2 === 0) {
      const chord = this.theme.chords[(bar / 2) % this.theme.chords.length]!;
      const hold = len * 32;
      for (const m of chord) {
        for (const det of [-7, 7]) this.tone(mtof(m), hold, { type: 'sawtooth', gain: 0.022, attack: 1.2, filter: this.feature ? 1500 : 850, at, dest, detune: det, wet: 0.8 });
      }
      this.tone(mtof(chord[0]! - 12), hold, { gain: 0.09, attack: 0.4, at, dest });
    }
  }

  private drum(freq: number, dur: number, at: number, dest: AudioNode, k: number) {
    this.tone(freq, dur, { gain: 0.5 * k, glide: freq * 0.55, at, dest, wet: 0.35 });
    this.hiss(0.05, { freq: 1800, gain: 0.06 * k, at, dest });
  }

  private shaker(at: number, dest: AudioNode, g: number) {
    this.hiss(0.06, { type: 'highpass', freq: 6000, gain: g, attack: 0.012, at, dest });
  }
}
