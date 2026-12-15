/** Small synthesised cues until recorded sound arrives: soft, mine-like clinks and pops. */
export class Sound {
  private ctx: AudioContext | null = null;
  on = true;
  private ensure() {
    if (!this.on) return null;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 1, delay = 0) {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  private noise(dur: number, vol: number, hp = 800, delay = 0) {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = c.createBufferSource();
    s.buffer = b;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = c.createGain();
    g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
  }
  play(k: string, v = 0) {
    if (!this.on) return;
    switch (k) {
      case 'spin': this.noise(0.18, 0.12, 300); break;
      case 'land': this.tone(180, 0.12, 'triangle', 0.12, 0.6); this.noise(0.08, 0.06, 1200); break;
      case 'win': [0, 1, 2].forEach((i) => this.tone(660 * Math.pow(1.26, i + Math.min(3, Math.floor(v))), 0.22, 'sine', 0.09, 1, i * 0.06)); break;
      case 'shatter': this.noise(0.22, 0.14, 2500); this.tone(2400, 0.12, 'sine', 0.05, 1.4); break;
      case 'hop': this.tone(520, 0.16, 'sine', 0.1, 1.8); break;
      case 'nugget': this.tone(1500, 0.09, 'square', 0.04, 1.2); this.tone(2200, 0.18, 'sine', 0.06, 1, 0.05); break;
      case 'cart': this.tone(900, 0.2, 'triangle', 0.08, 0.8); this.noise(0.1, 0.05, 3000); break;
      case 'burst': this.noise(0.4, 0.22, 150); this.tone(90, 0.35, 'sawtooth', 0.12, 0.5); break;
      case 'trigger': [0, 1, 2, 3, 4].forEach((i) => this.tone(440 * Math.pow(1.19, i), 0.3, 'triangle', 0.09, 1, i * 0.09)); break;
      case 'big': [0, 1, 2, 3].forEach((i) => this.tone(330 * Math.pow(1.335, i), 0.5, 'triangle', 0.1, 1, i * 0.12)); break;
      case 'tick': this.tone(1800, 0.03, 'square', 0.02); break;
    }
  }
}
