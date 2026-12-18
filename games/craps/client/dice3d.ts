/**
 * The dice tray in 3D (three.js): a dark felt tray with a padded back wall, two glossy white dice with
 * black oval pips, studio light and soft shadows. `roll()` throws both dice in from the front, bounces
 * them off the felt and tumbles them to rest showing the faces the seeds rolled.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gsap } from 'gsap';
import * as CANNON from 'cannon-es';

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

const NORMALS = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
/** which local face (index into NORMALS) points up after a turn q */
function upFace(q: THREE.Quaternion) {
  let best = 0, y = -2;
  NORMALS.forEach((n, i) => {
    const w = n.clone().applyQuaternion(q).y;
    if (w > y) (y = w), (best = i);
  });
  return best;
}
type Frame = { p: THREE.Vector3; q: THREE.Quaternion }[];
/**
 * A throw in real physics (cannon-es): both dice dropped in from above and behind with a random
 * spin, bouncing off the felt, invisible rails and each other until they come to rest.
 * Returns every frame at 60 a second, plus when each die first lands and when they clash.
 */
function simulateOnce() {
  const R = (x: number, y: number) => x + Math.random() * (y - x);
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -26, 0) });
  world.allowSleep = true;
  const felt = new CANNON.Material('felt'), dieM = new CANNON.Material('die');
  world.addContactMaterial(new CANNON.ContactMaterial(felt, dieM, { friction: 0.28, restitution: 0.34, contactEquationStiffness: 1e8, contactEquationRelaxation: 3 }));
  world.addContactMaterial(new CANNON.ContactMaterial(dieM, dieM, { friction: 0.45, restitution: 0.18, contactEquationStiffness: 1e8, contactEquationRelaxation: 3 }));
  const plane = (pos: CANNON.Vec3, axis: CANNON.Vec3, ang: number) => {
    const b = new CANNON.Body({ mass: 0, material: felt, shape: new CANNON.Plane() });
    b.position.copy(pos);
    b.quaternion.setFromAxisAngle(axis, ang);
    world.addBody(b);
    return b;
  };
  const ground = plane(new CANNON.Vec3(0, 0, 0), new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
  const rails: CANNON.Body[] = [];
  rails.push(plane(new CANNON.Vec3(-1.7, 0, 0), new CANNON.Vec3(0, 1, 0), Math.PI / 2));
  rails.push(plane(new CANNON.Vec3(1.7, 0, 0), new CANNON.Vec3(0, 1, 0), -Math.PI / 2));
  rails.push(plane(new CANNON.Vec3(0, 0, -1.0), new CANNON.Vec3(0, 1, 0), 0));
  rails.push(plane(new CANNON.Vec3(0, 0, 0.95), new CANNON.Vec3(0, 1, 0), Math.PI));
  const h = S / 2;
  const side = Math.random() < 0.5 ? -1 : 1;
  const throwV = new CANNON.Vec3(-side * R(0.8, 2.4), R(-2.2, 0), R(1.0, 2.6));
  const bodies = [0, 1].map((i) => {
    const b = new CANNON.Body({ mass: 1, material: dieM, shape: new CANNON.Box(new CANNON.Vec3(h * 0.96, h * 0.96, h * 0.96)), linearDamping: 0.08, angularDamping: 0.1, sleepSpeedLimit: 0.08, sleepTimeLimit: 0.35 });
    b.position.set(side * R(0.1, 0.4) + (i ? 0.65 : -0.65), R(2.9, 3.5) + i * R(0, 0.3), R(-0.4, -0.2) + (i ? R(0.05, 0.2) : 0));
    b.quaternion.setFromEuler(R(0, 6.28), R(0, 6.28), R(0, 6.28));
    // one throw: both dice share the hand's velocity, with a little difference each
    b.velocity.set(throwV.x + R(-0.35, 0.35), throwV.y + R(-0.4, 0.4), throwV.z + R(-0.35, 0.35));
    b.angularVelocity.set(R(-16, 16), R(-12, 12), R(-16, 16));
    world.addBody(b);
    return b;
  });
  const events: { t: number; kind: 'land' | 'clash' | 'wall'; die: number; v: number; at?: THREE.Vector3 }[] = [];
  const landed = new Set<number>();
  let lastClash = -1;
  const lastHit: number[] = [];
  const lastWall: number[] = [];
  let now = 0;
  bodies.forEach((b, i) =>
    b.addEventListener('collide', (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (e.body === ground) {
        // a knock for every real bounce (a die settling flat makes many tiny contacts: skip those)
        if (v > 0.9 && now - (lastHit[i] ?? -1) > 0.07) (lastHit[i] = now), events.push({ t: now, kind: 'land', die: i, v });
        landed.add(i);
      }
      else if (bodies.includes(e.body) && v > 1.2 && now - lastClash > 0.12) {
        lastClash = now;
        const o2 = bodies[1 - i]!;
        const c = e.contact, at = c.bi.position.vadd(c.ri);
        void o2;
        events.push({ t: now, kind: 'clash', die: i, v, at: new THREE.Vector3(at.x, at.y, at.z) });
      } else if (rails.includes(e.body) && v > 1.4 && now - (lastWall[i] ?? -1) > 0.15) {
        lastWall[i] = now;
        events.push({ t: now, kind: 'wall', die: i, v, at: new THREE.Vector3(b.position.x, b.position.y, b.position.z) });
      }
    }),
  );
  const frames: Frame[] = [];
  const dt = 1 / 240;
  for (let step = 0; step < 240 * 4; step++) {
    world.step(dt);
    now += dt;
    if (step % 4 === 0) frames.push(bodies.map((b) => ({ p: new THREE.Vector3(b.position.x, b.position.y, b.position.z), q: new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w) })));
    if (now > 0.6 && bodies.every((b) => b.sleepState === CANNON.Body.SLEEPING)) break;
  }
  return { frames, events };
}

/** a natural throw: both dice resting flat on a face, a clear gap apart, in view; otherwise throw again */
function simulate() {
  let best: ReturnType<typeof simulateOnce> | null = null;
  for (let k = 0; k < 40; k++) {
    const sim = simulateOnce();
    const last = sim.frames[sim.frames.length - 1]!;
    const flat = last.every((d) => NORMALS[upFace(d.q)]!.clone().applyQuaternion(d.q).y > 0.995 && d.p.y < S / 2 + 0.02);
    const gap = Math.hypot(last[0]!.p.x - last[1]!.p.x, last[0]!.p.z - last[1]!.p.z) > S * 1.7;
    const inView = last.every((d) => Math.abs(d.p.x) < 1.45 && d.p.z > -0.8 && d.p.z < 0.75);
    best = sim;
    if (flat && gap && inView) break;
  }
  return best!;
}

export type Dice3D = { roll(a: number, b: number, opts?: { fast?: boolean; calm?: boolean; onHit?: (die: number, speed: number) => void; onClash?: (speed: number) => void }): Promise<void>; show(a: number, b: number): void; glow(on: boolean): void };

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
  // impacts: a quick flash where the dice clash or strike the rail, and a small shake of the view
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
  const flashes: { sp: THREE.Sprite; age: number; life: number; size: number }[] = [];
  const flash = (p: THREE.Vector3, k: number) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    sp.position.copy(p);
    scene.add(sp);
    flashes.push({ sp, age: 0, life: 0.16, size: S * (0.35 + k * 0.5) });
  };
  let shakeK = 0;
  const shake = (k: number) => void (shakeK = Math.max(shakeK, k));
  const camBase = new THREE.Vector3();
  const stepFx = (dt: number) => {
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]!;
      f.age += dt;
      const u = f.age / f.life;
      if (u >= 1) {
        scene.remove(f.sp);
        f.sp.material.dispose();
        flashes.splice(i, 1);
        continue;
      }
      f.sp.scale.setScalar(f.size * (0.7 + u * 0.6));
      f.sp.material.opacity = 0.6 * (1 - u) ** 2;
    }
    camera.position.copy(camBase);
    if (shakeK > 0.002) {
      const t = performance.now() / 1000;
      camera.position.x += Math.sin(t * 91) * shakeK * 0.05;
      camera.position.y += Math.sin(t * 77 + 1.3) * shakeK * 0.04;
      shakeK *= Math.exp(-dt * 9);
    }
  };
  const rest = (i: number) => new THREE.Vector3(i ? 0.5 : -0.45, S / 2, i ? 0.15 : -0.1);

  let glowOn = false, glowO = 0, last = performance.now(), raf = 0;
  const frame = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    glowO += ((glowOn ? 1 : 0) - glowO) * Math.min(1, dt * 4);
    void glowO;
    stepFx(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  // the canvas reaches up past the tray to the top of the stage, so the dice drop in from the top of the
  // screen instead of appearing cut off at the tray's edge; the tray itself stays framed exactly as before
  const cv = renderer.domElement;
  Object.assign(cv.style, { position: 'absolute', left: '0', bottom: '0', pointerEvents: 'none' });
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const stage = host.closest('.stage') ?? host.parentElement!;
    const up = Math.max(0, Math.round(host.getBoundingClientRect().top - stage.getBoundingClientRect().top));
    const H = h + up;
    cv.style.setProperty('height', `${H}px`, 'important');
    cv.style.setProperty('width', `${w}px`, 'important');
    renderer.setSize(w, H, false);
    camera.aspect = w / h;
    // keep the whole tray in view on narrow hosts
    camera.position.set(0, 4.3, 4.4).multiplyScalar(Math.max(1, 1.3 / camera.aspect));
    camera.lookAt(0, 0, 0.15);
    // phones: a short, wide tray, so come in closer and frame just where the dice come to rest
    if (camera.aspect > 1.6) {
      camera.position.set(0, 4.3, 4.38).multiplyScalar(0.66);
      camera.lookAt(0, 0, -0.02);
    }
    // the tray's view is the bottom h pixels of a taller picture
    camera.setViewOffset(w, h, 0, -up, w, H);
    camera.updateProjectionMatrix();
    camBase.copy(camera.position);
  };
  new ResizeObserver(resize).observe(host);
  const st = host.closest('.stage');
  if (st) new ResizeObserver(resize).observe(st);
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
        const sim = simulate();
        // the physics decides how they land; a quarter or half turn of the die inside its own
        // body (the cube looks the same) then puts the rolled faces on top
        const fix = [a, b].map((v, i) => {
          const qEnd = sim.frames[sim.frames.length - 1]![i]!.q;
          const upLocal = upFace(qEnd);
          return new THREE.Quaternion().setFromUnitVectors(NORMALS[FACE_VALUES.indexOf(v)]!, NORMALS[upLocal]!);
        });
        const place = (f: number) => {
          const fr = sim.frames[Math.min(sim.frames.length - 1, Math.floor(f))]!;
          fr.forEach((d, i) => {
            dice[i]!.position.copy(d.p);
            dice[i]!.quaternion.copy(d.q).multiply(fix[i]!);
          });
        };
        if (o.calm) {
          place(sim.frames.length - 1);
          return done();
        }
        const speed = o.fast ? 1.7 : 1.15; // a touch quicker than real time
        const fired = new Set<number>();
        const t0 = performance.now();
        const tick = () => {
          const t = ((performance.now() - t0) / 1000) * speed;
          place(t * 60);
          for (const [k, e] of sim.events.entries()) {
            if (!fired.has(k) && t >= e.t) {
              fired.add(k);
              if (e.kind === 'land') o.onHit?.(e.die, e.v);
              else {
                o.onClash?.(e.v);
                const k = Math.min(1, e.v / 6);
                void flash; // no glow on impact: just the shake
                shake(e.kind === 'clash' ? 0.5 + k * 0.6 : 0.3 + k * 0.5);
              }
            }
          }
          if (t * 60 >= sim.frames.length - 1) {
            gsap.ticker.remove(tick);
            place(sim.frames.length - 1);
            done();
          }
        };
        gsap.ticker.add(tick);
      });
    },
  };
  api.show(3, 4);
  return api;
}
