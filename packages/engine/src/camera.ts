import { gsap } from 'gsap';
import { Container, type Ticker } from 'pixi.js';

/**
 * Camera rig. Three independent layers combined every frame, so they never
 * fight each other:
 *  - push: smooth zoom/focus moves (anticipation), owned by one tween
 *  - punch: short additive zoom kicks that always decay back to 0
 *  - shake: trauma-based smooth-noise shake that decays over time
 */
export class Camera extends Container {
  readonly content = new Container();
  private trauma = 0;
  private t = 0;
  private view = { zoom: 1, x: 0, y: 0 };
  private kick = { z: 0 };
  private pushTween?: gsap.core.Tween;
  /** reduced motion: no shake or punches */
  calm = false;

  constructor(ticker: Ticker, private w: number, private h: number) {
    super();
    this.addChild(this.content);
    this.view.x = w / 2;
    this.view.y = h / 2;
    ticker.add((tk) => this.update(tk.deltaMS / 1000));
    this.update(0);
  }

  setSize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.pushTween?.kill();
    this.view.zoom = 1;
    this.view.x = w / 2;
    this.view.y = h / 2;
  }

  /** Add shake trauma (0–1). Shake ∝ trauma², decays ~0.6s from full. */
  shake(amount: number) {
    if (this.calm) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Additive zoom kick that always returns to zero. */
  punch(amount = 0.04, duration = 0.4) {
    if (this.calm) return;
    gsap.killTweensOf(this.kick);
    gsap.timeline()
      .to(this.kick, { z: amount, duration: duration * 0.22, ease: 'power2.out' })
      .to(this.kick, { z: 0, duration: duration * 0.78, ease: 'elastic.out(1, 0.5)' });
  }

  /** Smooth push toward a point (anticipation); the point drifts partly toward screen centre. */
  push(x: number, y: number, zoom = 1.07, duration = 0.6) {
    this.pushTween?.kill();
    this.pushTween = gsap.to(this.view, { zoom, x, y, duration, ease: 'power2.inOut' });
    return this.pushTween;
  }

  release(duration = 0.5) {
    return this.push(this.w / 2, this.h / 2, 1, duration);
  }

  private update(dt: number) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const z = this.view.zoom + this.kick.z;
    this.content.pivot.set(this.view.x, this.view.y);
    this.content.position.set(this.w / 2 + (this.view.x - this.w / 2) * 0.35, this.h / 2 + (this.view.y - this.h / 2) * 0.35);
    this.content.scale.set(z);
    const s = this.trauma * this.trauma;
    const n = (seed: number) => Math.sin(this.t * 47 + seed) * 0.6 + Math.sin(this.t * 83 + seed * 2) * 0.4;
    this.x = 26 * s * n(1);
    this.y = 22 * s * n(7);
    this.rotation = 0.016 * s * n(13);
  }
}
