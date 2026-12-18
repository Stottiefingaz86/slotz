/**
 * The dice tray in 3D (three.js): a dark felt tray with a padded back wall, two glossy white dice with
 * black oval pips, studio light and soft shadows. `roll()` throws both dice in from the front, bounces
 * them off the felt and tumbles them to rest showing the faces the seeds rolled.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gsap } from 'gsap';

const S = 0.62; // die size
// faces in BoxGeometry order (+x, −x, +y, −y, +z, −z); opposite faces add up to 7
const FACE_VALUES = [3, 4, 1, 6, 2, 5];
const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};
function faceTexture(v: number, mask = false) {
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  g.fillStyle = mask ? '#fff' : '#f7f8fb';
  g.fillRect(0, 0, N, N);
  // a faint shade toward the rounded edges
  if (!mask) {
  const sh = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N * 0.75);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(40,50,80,.12)');
  g.fillStyle = sh;
  g.fillRect(0, 0, N, N);
  }
  // the mask keeps the pips matt black: no gloss, no holo in them
  g.fillStyle = mask ? '#000' : '#0b0c0f';
  const r = v === 1 ? 0.12 : 0.085;
  for (const [x, y] of PIPS[v]!) {
    g.beginPath();
    g.ellipse(x * N, y * N, r * N * 1.08, r * N * 0.92, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  if (!mask) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** a soft rainbow studio for the dice to reflect: the holo sheen along their edges */
function holoSky() {
  const W = 512, H = 256, c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9aa0aa';
  g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, W, 0);
  ['#ff8fc0', '#ffd08a', '#fff59a', '#8affc8', '#8ad8ff', '#9c9cff', '#e59cff', '#ff8fc0'].forEach((col, i, a) => gr.addColorStop(i / (a.length - 1), col));
  g.globalAlpha = 0.85;
  g.fillStyle = gr;
  g.fillRect(0, 20, W, 150);
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  g.fillRect(60, 30, 90, 26);
  g.fillRect(300, 44, 120, 18);
  const fl = g.createLinearGradient(0, 128, 0, H);
  fl.addColorStop(0, '#3a3d44');
  fl.addColorStop(1, '#0c0c0e');
  g.fillStyle = fl;
  g.fillRect(0, 170, W, H - 170);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** the turn that brings face `v` to the top */
function faceUp(v: number) {
  const e = new THREE.Euler();
  if (v === 6) e.set(Math.PI, 0, 0);
  else if (v === 2) e.set(-Math.PI / 2, 0, 0);
  else if (v === 5) e.set(Math.PI / 2, 0, 0);
  else if (v === 3) e.set(0, 0, Math.PI / 2);
  else if (v === 4) e.set(0, 0, -Math.PI / 2);
  return new THREE.Quaternion().setFromEuler(e);
}

export type Dice3D = { roll(a: number, b: number, opts?: { fast?: boolean; calm?: boolean; onHit?: (strength: number, rolling?: boolean) => void }): Promise<void>; show(a: number, b: number): void; glow(on: boolean): void };

export function mountDice(host: HTMLElement): Dice3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap; // soft, blurred shadows
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 4.3, 4.4);
  camera.lookAt(0, 0, 0.15);
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(-2.4, 6, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 14;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0008;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(key, new THREE.HemisphereLight(0xdfe6f0, 0x0a0b0d, 0.45));

  // no tray: the dice roll on the table itself; an invisible floor only catches their shadows
  const W = 4.4, D = 2.7;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  void W; void D;

  // the dice
  const holoEnv = pmrem.fromEquirectangular(holoSky()).texture;
  const mats = FACE_VALUES.map((v) => (() => {
    // glossy white body with a faint holo film on it; the pips stay matt black
    const m = faceTexture(v, true);
    return new THREE.MeshPhysicalMaterial({ map: faceTexture(v), roughness: 0.38, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.22, clearcoatMap: m, envMap: holoEnv, envMapIntensity: 0.6,
      iridescence: 0.7, iridescenceMap: m, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 700] });
  })());
  const geo = new RoundedBoxGeometry(S, S, S, 6, 0.1);
  const dice = [0, 1].map(() => {
    const m = new THREE.Mesh(geo, mats);
    m.castShadow = true;
    scene.add(m);
    return m;
  });
  // a soft light trail behind each die while it's in the air
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(200,215,255,.45)');
    gr.addColorStop(1, 'rgba(200,215,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const TRAIL = 16;
  const trails = dice.map(() => {
    const pts = Array.from({ length: TRAIL }, () => new THREE.Vector3(0, -10, 0));
    const sprites = pts.map((_, k) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      sp.scale.setScalar(S * (1.1 - (k / TRAIL) * 0.75));
      scene.add(sp);
      return sp;
    });
    return { pts, sprites, a: 0 };
  });
  const stepTrails = (dt: number) => {
    dice.forEach((m, i) => {
      const tr = trails[i]!;
      const airborne = m.position.y > S / 2 + 0.12;
      tr.a += ((airborne ? 1 : 0) - tr.a) * Math.min(1, dt * (airborne ? 12 : 5));
      tr.pts.pop();
      tr.pts.unshift(m.position.clone());
      tr.sprites.forEach((sp, k) => {
        sp.position.copy(tr.pts[k]!);
        (sp.material as THREE.SpriteMaterial).opacity = tr.a * 0.34 * (1 - k / TRAIL) ** 1.5;
      });
    });
  };
  const rest = (i: number) => new THREE.Vector3(i ? 0.5 : -0.45, S / 2, i ? 0.15 : -0.1);

  let glowOn = false, glowO = 0, last = performance.now(), raf = 0;
  const frame = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    glowO += ((glowOn ? 1 : 0) - glowO) * Math.min(1, dt * 4);
    void glowO;
    stepTrails(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole tray in view on narrow hosts
    camera.position.set(0, 4.3, 4.4).multiplyScalar(Math.max(1, 1.3 / camera.aspect));
    camera.lookAt(0, 0, 0.15);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();
  raf = requestAnimationFrame(frame);
  void raf;

  const settle = (m: THREE.Mesh, v: number, yaw: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(faceUp(v));
  const api: Dice3D = {
    show(a, b) {
      [a, b].forEach((v, i) => {
        const m = dice[i]!;
        m.position.copy(rest(i));
        m.quaternion.copy(settle(m, v, (i ? 0.35 : -0.25)));
      });
    },
    glow(on) {
      glowOn = on;
    },
    roll(a, b, o = {}) {
      return new Promise<void>((done) => {
        let left = 2;
        const R = (x: number, y: number) => x + Math.random() * (y - x);
        // somewhere new each roll, near the middle; the two dice always a die's width or more apart
        const cx = R(-0.55, 0.55), cz = R(-0.3, 0.3), ang = R(-0.6, 0.6) + (Math.random() < 0.5 ? 0 : Math.PI), gap = R(0.95, 1.25);
        const ends = [-1, 1].map((sg) => new THREE.Vector3(cx + (sg * gap * Math.cos(ang)) / 2, S / 2, cz + (sg * gap * Math.sin(ang)) / 2));
        [a, b].forEach((v, i) => {
          const m = dice[i]!;
          const end = ends[i]!;
          const qEnd = settle(m, v, R(-0.7, 0.7));
          if (o.calm) {
            gsap.to(m.position, { x: end.x, y: end.y, z: end.z, duration: 0.3, onComplete: () => void (--left === 0 && done()) });
            m.quaternion.copy(qEnd);
            return;
          }
          // a fresh throw every time: drop height, how many bounces and how high, where it drifts, how it tumbles
          const h0 = R(2.6, 3.6);
          const hops = [R(0.35, 0.6)];
          const n = Math.random() < 0.45 ? 3 : 2;
          for (let k = 1; k < n; k++) hops.push(hops[k - 1]! * R(0.3, 0.5));
          // fall, then hop up and down, then a short roll on the felt
          const seg: { dur: number; h: number; kind: 'fall' | 'hop' | 'roll' }[] = [{ dur: Math.sqrt(h0), h: h0, kind: 'fall' }];
          for (const h of hops) seg.push({ dur: 2 * Math.sqrt(h), h, kind: 'hop' });
          seg.push({ dur: R(0.45, 0.8), h: 0, kind: 'roll' });
          const target = (o.fast ? R(0.8, 0.95) : R(1.05, 1.35)) + i * R(0, 0.08);
          const k = target / seg.reduce((t, x) => t + x.dur, 0);
          seg.forEach((x) => (x.dur *= k));
          // the path in plan: starts a little behind and to the middle, drifts out to the rest spot
          const dir = new THREE.Vector3(R(-0.6, 0.6), 0, R(-1.1, -0.5)).normalize();
          const travel = R(0.6, 1.3);
          const start = end.clone().addScaledVector(dir, travel);
          start.y = S / 2 + h0;
          // how much of the drift happens in each part (most while airborne, the last bit rolling)
          const share = seg.map((x, j) => (x.kind === 'roll' ? 0.18 : x.kind === 'fall' ? 0.42 : 0.4 / hops.length) * (j >= 0 ? 1 : 0));
          // tumbling: a new random axis each part, unwinding into the final face (the roll part turns like a die rolling)
          const rollAxis = new THREE.Vector3(0, 1, 0).cross(dir.clone().negate()).normalize();
          const spin = seg.map((x) => ({
            axis: x.kind === 'roll' ? rollAxis : new THREE.Vector3(R(-1, 1), R(-0.4, 0.4), R(-1, 1)).normalize(),
            angle: x.kind === 'roll' ? (Math.PI / 2) * (Math.random() < 0.5 ? 1 : 2) : R(2.2, 4.4) * (x.kind === 'fall' ? 1.3 : 1),
          }));
          const tmp = new THREE.Quaternion(), acc = new THREE.Quaternion();
          const t0s: number[] = [];
          seg.reduce((t, x) => (t0s.push(t), t + x.dur), 0);
          const total = seg.reduce((t, x) => t + x.dur, 0);
          const delay = i * R(0.02, 0.09);
          // the sound of each landing, louder the higher it fell
          o.onHit && seg.forEach((x, j) => {
            if (j === 0) return;
            const fell = seg[j - 1]!.kind === 'fall' ? h0 : seg[j - 1]!.h;
            gsap.delayedCall(delay + t0s[j]!, () => {
              o.onHit!(Math.min(0.62, 0.18 + Math.sqrt(fell) * 0.26));
              // the last landing rolls out along the felt
              if (x.kind === 'roll') o.onHit!(0, true);
            });
          });
          const st = { t: 0 };
          gsap.to(st, {
            t: total,
            duration: total,
            delay,
            ease: 'none',
            onUpdate: () => {
              const t = st.t;
              let j = seg.length - 1;
              while (j > 0 && t < t0s[j]!) j--;
              const x = seg[j]!, u = Math.min(1, (t - t0s[j]!) / x.dur);
              // height
              let y = S / 2;
              if (x.kind === 'fall') y = S / 2 + h0 * (1 - u * u);
              else if (x.kind === 'hop') y = S / 2 + x.h * 4 * u * (1 - u);
              // drift: done shares plus this part's share (eased out while rolling)
              const doneShare = share.slice(0, j).reduce((a2, b2) => a2 + b2, 0);
              const sum = share.reduce((a2, b2) => a2 + b2, 0);
              const f = (doneShare + share[j]! * (x.kind === 'roll' ? 1 - (1 - u) ** 2 : u)) / sum;
              m.position.set(start.x + (end.x - start.x) * f, y, start.z + (end.z - start.z) * f);
              // rotation: what's left of this part's turn, then every later part's, then the final face
              acc.identity();
              for (let q = seg.length - 1; q > j; q--) acc.premultiply(tmp.setFromAxisAngle(spin[q]!.axis, spin[q]!.angle));
              const left2 = x.kind === 'roll' ? (1 - u) ** 2 : 1 - u;
              acc.premultiply(tmp.setFromAxisAngle(spin[j]!.axis, spin[j]!.angle * left2));
              m.quaternion.copy(acc).multiply(qEnd);
            },
            onComplete: () => {
              m.position.copy(end);
              m.quaternion.copy(qEnd);
              if (--left === 0) done();
            },
          });
        });
      });
    },
  };
  api.show(3, 4);
  return api;
}
