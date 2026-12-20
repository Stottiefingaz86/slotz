/** Synthesised sound: scratching hiss that follows the stroke, a reveal tick, a match chime, a win jingle. */
export class Sound {
  private ctx: AudioContext | null = null;
  private hiss: GainNode | null = null;
  private filt: BiquadFilterNode | null = null;
  private level = 0;
  private t = 0;
  on = false;

  constructor() {
    // phones only let audio start when a touch ends, so (re)start it there: scratching alone never counts
    const wake = () => {
      if (this.on) void this.ensure()?.resume();
    };
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
  }

  private ensure() {
    if (this.ctx || !this.on) return this.ctx;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    // two seconds of grainy noise, looped, through a band-pass: latex under a coin
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b = 0.86 * b + 0.14 * w;
      d[i] = (w * 0.55 + b * 0.8) * (Math.random() < 0.06 ? 1.8 : 1);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 2600;
    filt.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start();
    this.ctx = ctx;
    this.hiss = g;
    this.filt = filt;
    return ctx;
  }
  setOn(on: boolean) {
    this.on = on;
    if (on) void this.ensure()?.resume();
    else if (this.hiss) this.hiss.gain.value = 0;
  }
  /** called for every scratch stamp: amount = latex freed, speed = stroke speed */
  scratch(amount: number, speed: number) {
    const ctx = this.ensure();
    if (!ctx || !this.hiss || !this.filt) return;
    const now = ctx.currentTime;
    const target = amount ? Math.min(0.32, 0.06 + amount * 0.004 + speed * 0.01) : 0;
    this.level = target;
    this.hiss.gain.cancelScheduledValues(now);
    this.hiss.gain.setTargetAtTime(this.level, now, 0.015);
    this.filt.frequency.setTargetAtTime(1900 + Math.min(2400, speed * 260), now, 0.03);
    clearTimeout(this.t);
    this.t = window.setTimeout(() => this.hiss?.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.04), 70);
  }
  private tone(freq: number, at: number, dur: number, vol = 0.15, type: OscillatorType = 'sine') {
    const ctx = this.ensure();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    const t = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  reveal() {
    this.tone(880, 0, 0.08, 0.04, 'triangle');
  }
  match() {
    this.tone(1046.5, 0, 0.5, 0.12);
    this.tone(1568, 0.07, 0.6, 0.08);
  }
  win(big: boolean) {
    const notes = big ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568] : [659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, i * 0.09, 0.5, 0.12, 'triangle'));
  }
  lose() {
    this.tone(330, 0, 0.18, 0.05, 'triangle');
    this.tone(262, 0.12, 0.25, 0.05, 'triangle');
  }
}
