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
function faceTexture(v: number) {
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f7f8fb';
  g.fillRect(0, 0, N, N);
  // a faint shade toward the rounded edges
  const sh = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N * 0.75);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(40,50,80,.12)');
  g.fillStyle = sh;
  g.fillRect(0, 0, N, N);
  g.fillStyle = '#0b0c0f';
  const r = v === 1 ? 0.12 : 0.085;
  for (const [x, y] of PIPS[v]!) {
    g.beginPath();
    g.ellipse(x * N, y * N, r * N * 1.08, r * N * 0.92, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 4.3, 4.4);
  camera.lookAt(0, 0, 0.15);
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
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
  const mats = FACE_VALUES.map((v) => new THREE.MeshPhysicalMaterial({ map: faceTexture(v), roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }));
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
          const end = new THREE.Vector3((i ? 0.42 : -0.5) + (Math.random() - 0.5) * 0.7, S / 2, (Math.random() - 0.5) * 0.9 - 0.1);
          const start = new THREE.Vector3((i ? 1.4 : 0.9) + Math.random() * 0.4, 1.6, 2.6);
          const qEnd = settle(m, v, (Math.random() - 0.5) * 1.2);
          // the tumble: spin about a random axis, unwinding to exactly the final face
          const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize();
          const turns = (o.calm ? 0.5 : 2.2 + Math.random()) * Math.PI * 2;
          const o2 = { t: 0 };
          const tmp = new THREE.Quaternion();
          const bounce = (t: number) => {
            // in the air, a hit, two smaller hops, then rolling flat
            const hits = [0.22, 0.5, 0.7, 0.82];
            if (t < hits[0]!) return 1.6 * (1 - t / hits[0]!) ** 1.6 + S / 2 * (t / hits[0]!);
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
              const t = o2.t, e = 1 - (1 - t) ** 2.4; // travel slows as it rolls out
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
