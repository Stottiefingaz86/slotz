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

export type Dice3D = { roll(a: number, b: number, opts?: { fast?: boolean; calm?: boolean }): Promise<void>; show(a: number, b: number): void; glow(on: boolean): void };

export function mountDice(host: HTMLElement): Dice3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(key, new THREE.HemisphereLight(0xdfe6f0, 0x0a0b0d, 0.45));

  // no tray: the dice roll on the table itself; an invisible floor only catches their shadows
  const W = 4.4, D = 2.7;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.45 }));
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
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  });
  const rest = (i: number) => new THREE.Vector3(i ? 0.5 : -0.45, S / 2, i ? 0.15 : -0.1);

  let glowOn = false, glowO = 0, last = performance.now(), raf = 0;
  const frame = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    glowO += ((glowOn ? 1 : 0) - glowO) * Math.min(1, dt * 4);
    void glowO;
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
        const dur = o.calm ? 0.35 : o.fast ? 0.95 : 1.25;
        let left = 2;
        [a, b].forEach((v, i) => {
          const m = dice[i]!;
          // each die keeps to its own side, so they never land in each other
          const end = new THREE.Vector3((i ? 1 : -1) * (0.5 + Math.random() * 0.35), S / 2, (Math.random() - 0.5) * 0.7);
          // dropped from above, drifting a little as they fall
          const start = new THREE.Vector3(end.x * 0.4 + (Math.random() - 0.5) * 0.4, 3.4, end.z - 0.6 - Math.random() * 0.4);
          const qEnd = settle(m, v, (Math.random() - 0.5) * 1.2);
          // the tumble: spin about a random axis, unwinding to exactly the final face
          const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize();
          const turns = (o.calm ? 0.5 : 2.2 + Math.random()) * Math.PI * 2;
          const o2 = { t: 0 };
          const tmp = new THREE.Quaternion();
          const bounce = (t: number) => {
            // in the air, a hit, two smaller hops, then rolling flat
            const hits = [0.22, 0.5, 0.7, 0.82];
            if (t < hits[0]!) return S / 2 + (start.y - S / 2) * (1 - (t / hits[0]!) ** 2);
            const hop = (a0: number, a1: number, h: number) => S / 2 + h * Math.sin(((t - a0) / (a1 - a0)) * Math.PI);
            if (t < hits[1]!) return hop(hits[0]!, hits[1]!, 0.5);
            if (t < hits[2]!) return hop(hits[1]!, hits[2]!, 0.18);
            if (t < hits[3]!) return hop(hits[2]!, hits[3]!, 0.05);
            return S / 2;
          };
          gsap.to(o2, {
            t: 1,
            duration: dur + i * 0.06,
            delay: i * 0.04,
            ease: 'none',
            onUpdate: () => {
              const t = o2.t, e = 1 - (1 - t) ** 3; // drifts in as it falls, then rolls out a little
              m.position.set(start.x + (end.x - start.x) * e, bounce(t), start.z + (end.z - start.z) * e);
              tmp.setFromAxisAngle(axis, turns * (1 - t) ** 2);
              m.quaternion.copy(tmp).multiply(qEnd);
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
