/**
 * The coins: real 3D, built in CSS. Two struck faces sit either side of a gold edge made from thin layers, so a
 * coin turned edge-on shows its thickness. A toss lifts the coin towards you (perspective does the growing),
 * spins it end over end, drops it back and lands it with a bounce and a settling wobble, the way a real coin
 * rattles down. Its shadow stays on the table: it slides off, softens and thins as the coin rises and turns.
 * The faces darken as they turn away from you and catch a glint as they pass the light. One clock drives them all.
 *
 * At rest a coin is never a flat picture: it leans back a little so you see its edge, drifts and sways on its own
 * slow rhythm, and the light and the foil move across it as it does. A toss starts from wherever the drift is and
 * lets go of it as the coin leaves the table; after landing the drift eases back in.
 */
export type Face = 'heads' | 'tails';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rad = (d: number) => (d * Math.PI) / 180;
/** fast off the thumb, slowing as it falls: the face it lands on is readable a moment before it lands */
const spinEase = (u: number) => 1 - Math.pow(1 - u, 2.4);

type Toss = {
  t0: number; air: number; settle: number; lift: number; from: number; to: number;
  tilt0: number; tilt1: number; wob: number; landed: boolean; onLand?: () => void; done: () => void;
  /** how much of the resting drift it took off with */
  w0: number;
};
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

const live = new Set<Coin>();
let raf = 0;
function tick(now: number) {
  for (const c of live) if (!c.frame(now)) live.delete(c);
  raf = live.size ? requestAnimationFrame(tick) : 0;
}
function wake(c: Coin) {
  live.add(c);
  if (!raf) raf = requestAnimationFrame(tick);
}

export class Coin {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private spin: HTMLElement;
  private shadow: HTMLElement;
  private ring: HTMLElement;
  private layers = 0;
  size = 0;
  /** degrees about the coin's horizontal axis: 0 shows heads, 180 tails */
  angle = 0;
  /** how the coin lies on the table (a little turned, as coins land) */
  tilt = 0;
  private toss: Toss | null = null;
  /** the resting drift: its own phase, and how far in it is (it eases back in after a toss) */
  private ph = Math.random() * 100;
  private w0 = 1;
  private wFrom = 0;
  private gone = false;

  constructor(face: Face, size: number) {
    this.el = document.createElement('div');
    this.el.className = 'cf';
    this.el.innerHTML = `<i class="cf-shadow"></i><div class="cf-hover"><div class="cf-body"><div class="cf-spin"><i class="cf-face h"><b class="cf-glint"></b></i><i class="cf-face t"><b class="cf-glint"></b></i></div></div></div><i class="cf-ring"></i>`;
    this.shadow = this.el.querySelector('.cf-shadow')!;
    this.body = this.el.querySelector('.cf-body')!;
    this.spin = this.el.querySelector('.cf-spin')!;
    this.ring = this.el.querySelector('.cf-ring')!;
    this.angle = face === 'tails' ? 180 : 0;
    this.resize(size);
    if (!reduce()) wake(this);
  }

  /** taken off the table: stop drawing it */
  dispose() {
    this.gone = true;
    this.el.remove();
  }

  /** the resting drift at this moment: a lean back (so the edge shows), a slow sway and a gentle float */
  private pose(now: number, w: number) {
    const t = now / 1000 + this.ph;
    return { lean: w * (13 + 3 * Math.sin(t * 0.8)), sway: w * 10 * Math.sin(t * 0.52), float: w * this.size * 0.03 * (1 + Math.sin(t * 1.05)) };
  }

  get face(): Face {
    return Math.round((((this.angle % 360) + 360) % 360) / 180) % 2 ? 'tails' : 'heads';
  }

  /** size in px; the edge gets more layers on a bigger coin so it never looks stepped */
  resize(size: number) {
    this.size = size;
    const t = Math.max(3, size * 0.075);
    this.el.style.setProperty('--s', `${size}px`);
    this.el.style.setProperty('--t', `${t}px`);
    const want = Math.min(16, Math.max(6, Math.round(t / 1.4)));
    if (want !== this.layers) {
      this.spin.querySelectorAll('.cf-edge').forEach((e) => e.remove());
      const frag = document.createDocumentFragment();
      for (let i = 0; i < want; i++) {
        const e = document.createElement('i');
        e.className = 'cf-edge';
        e.style.setProperty('--z', ((i / (want - 1)) - 0.5).toFixed(4));
        frag.appendChild(e);
      }
      this.spin.prepend(frag);
      this.layers = want;
    }
    if (!this.toss) this.draw(this.angle, 0, 0, 0, this.pose(performance.now(), reduce() ? 0 : 1));
  }

  /** where the coin is this frame: its turn, how high it is (px towards you) and how far it has drifted up */
  private draw(angle: number, lift: number, rise: number, wob = 0, p = { lean: 0, sway: 0, float: 0 }) {
    const s = this.size;
    lift += p.float;
    this.body.style.transform = `translate3d(0, ${(-rise).toFixed(2)}px, ${lift.toFixed(2)}px) rotateZ(${(this.tilt + wob * 0.35).toFixed(2)}deg) rotateY(${p.sway.toFixed(2)}deg)`;
    this.spin.style.transform = `rotateX(${(angle + wob + p.lean).toFixed(2)}deg)`;
    const a = rad(angle + wob + p.lean), c = Math.cos(a), sw = p.sway / 10;
    // the light band and the foil travel across the face as it sways and turns
    this.spin.style.setProperty('--sw', sw.toFixed(3));
    this.spin.style.setProperty('--fp', `${(40 + sw * 26 + Math.sin(a) * 30).toFixed(1)}%`);
    // a face turned away is darker; each face catches the light (above you, a little forward) as it passes it
    this.spin.style.setProperty('--sh', ((1 - Math.abs(c)) * 0.62).toFixed(3));
    this.spin.style.setProperty('--gf', Math.pow(Math.max(0, Math.cos(a + 0.5)), 14).toFixed(3));
    this.spin.style.setProperty('--gb', Math.pow(Math.max(0, Math.cos(a + Math.PI + 0.5)), 14).toFixed(3));
    const h = Math.min(1.6, lift / s);
    this.shadow.style.transform = `translate(${(h * s * 0.22).toFixed(1)}px, ${(h * s * 0.34 + rise * 0.15).toFixed(1)}px) scale(${(1 - h * 0.22).toFixed(3)}, ${((1 - h * 0.22) * Math.max(0.14, Math.abs(c))).toFixed(3)})`;
    this.shadow.style.opacity = Math.max(0.12, 0.7 - h * 0.42).toFixed(3);
  }

  /**
   * Toss it and land on `face`. `turns` whole turns plus whatever it takes to land right; `onLand` fires at the
   * moment it touches the table (for the clink and the tally), the promise when it has settled.
   */
  flip(face: Face, o: { delay?: number; air?: number; settle?: number; lift?: number; turns?: number; onLand?: () => void } = {}) {
    return new Promise<void>((done) => {
      this.el.classList.remove('hit', 'miss', 'crouch', 'shine', 'land');
      const from = this.angle;
      const base = from - (((from % 360) + 360) % 360);
      const turns = o.turns ?? 4;
      const to = base + turns * 360 + (face === 'tails' ? 180 : 0);
      if (reduce()) {
        this.angle = ((to % 360) + 360) % 360;
        this.draw(this.angle, 0, 0);
        this.el.classList.add('land');
        o.onLand?.();
        return void setTimeout(done, 60);
      }
      const tilt1 = (Math.random() - 0.5) * 22;
      this.toss = {
        t0: performance.now() + (o.delay ?? 0), air: o.air ?? 820, settle: o.settle ?? 460, lift: o.lift ?? this.size * 1.5,
        from, to, tilt0: this.tilt, tilt1, wob: 10 + Math.random() * 8, landed: false, onLand: o.onLand, done, w0: this.weight(performance.now()),
      };
      wake(this);
    });
  }

  /** a quick hop that shows the other face (picking a side) */
  turnTo(face: Face) {
    if (this.toss || this.face === face) return Promise.resolve();
    return this.flip(face, { turns: 0, air: 380, settle: 260, lift: this.size * 0.45 });
  }

  /** gathers itself before the toss, while the result is on its way */
  crouch(on: boolean) {
    this.el.classList.toggle('crouch', on);
  }

  /** after the toss: on the player's side (a gold ring pulses out) or not (it dims) */
  mark(hit: boolean) {
    this.el.classList.toggle('hit', hit);
    this.el.classList.toggle('miss', !hit);
    this.el.classList.remove('shine');
    this.ring.classList.remove('go');
    if (hit) {
      void this.ring.offsetWidth;
      this.ring.classList.add('go');
      this.el.classList.add('shine');
    }
  }
  clearMark() {
    this.el.classList.remove('hit', 'miss', 'shine');
  }

  /** how much of the resting drift shows: all of it at rest, easing back in after a toss */
  private weight(now: number) {
    return this.w0 + (1 - this.w0) * smooth((now - this.wFrom) / 900);
  }

  frame(now: number): boolean {
    if (this.gone) return false;
    const k = this.toss;
    if (!k) {
      this.draw(this.angle, 0, 0, 0, this.pose(now, this.weight(now)));
      return true;
    }
    const t = now - k.t0;
    // it keeps drifting while it waits its turn, and lets go of the drift as it leaves the table
    const p = this.pose(now, k.w0 * (1 - smooth(t / 280)));
    if (t < 0) {
      this.draw(k.from, 0, 0, 0, p);
      return true;
    }
    if (t < k.air) {
      const u = t / k.air;
      const arc = 4 * u * (1 - u);
      this.tilt = k.tilt0 + (k.tilt1 - k.tilt0) * u;
      this.draw(k.from + (k.to - k.from) * spinEase(u), k.lift * arc, this.size * 0.16 * arc, 0, p);
      return true;
    }
    if (!k.landed) {
      k.landed = true;
      this.tilt = k.tilt1;
      this.el.classList.remove('land');
      void this.el.offsetWidth;
      this.el.classList.add('land');
      k.onLand?.();
    }
    const tau = (t - k.air) / 1000;
    if (t < k.air + k.settle) {
      // the settle: a little bounce and a wobble that dies away faster and faster, like a real coin
      const bounce = this.size * 0.12 * Math.abs(Math.sin(tau * 24)) * Math.exp(-tau * 11);
      const wob = k.wob * Math.exp(-tau * 8) * Math.sin(tau * (40 + 90 * tau));
      this.draw(k.to, bounce, 0, wob);
      return true;
    }
    this.angle = ((k.to % 360) + 360) % 360;
    this.draw(this.angle, 0, 0);
    this.toss = null;
    // the drift eases back in from flat
    this.w0 = 0;
    this.wFrom = now;
    k.done();
    return !reduce();
  }
}

/** the size and columns that fit n coins in a box, biggest first, with room between them */
export function fit(n: number, w: number, h: number, max: number) {
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min(w / (cols * 1.32), h / (rows * 1.42), max);
    if (size > best.size) best = { cols, size };
  }
  return { cols: best.cols, size: Math.floor(best.size) };
}
