/**
 * The roulette wheel as a real 3D model (three.js): a turned bowl with a sloped ball track and chrome
 * deflectors, a rotor with the numbers in true European order, recessed pockets with raised chrome
 * frets, a domed cone and a chrome turret, lit by a studio environment so metal reflects and parts
 * cast soft shadows.
 *
 * Coordinates follow the old 2D wheel so the spin maths is unchanged: angles in degrees with
 * 0 = 3 o'clock and positive = clockwise as seen from above, radii in wheel units (1 unit = 0.01).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ROULETTE_WHEEL, rouletteColour } from '../../../packages/platform/src/roulette';

const U = 0.01; // wheel units → world
const STEP = (Math.PI * 2) / 37;
const COL = { red: '#c8161f', black: '#17181b', green: '#13a02c' } as const;
const POCKET_COL = { red: '#a3121a', black: '#111214', green: '#0f8a25' } as const;

// radii (world)
const R_CONE = 0.96, R_POCKET_OUT = 1.2, R_RING_OUT = 1.47, R_TRACK_IN = 1.5, R_TRACK_OUT = 1.84, R_RIM = 1.98;
const Y_POCKET = -0.07, Y_RING = 0, Y_TRACK_IN = 0.03, Y_TRACK_OUT = 0.2, BALL = 0.065;

/** a top-down picture of the rotor face (number ring and pocket floors), mapped flat onto it */
function rotorTexture() {
  const S = 2048, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const k = S / 2 / R_RING_OUT;
  g.translate(S / 2, S / 2);
  ROULETTE_WHEEL.forEach((n, i) => {
    const col = rouletteColour(n) as keyof typeof COL;
    const a0 = i * STEP - STEP / 2 - Math.PI / 2, a1 = a0 + STEP;
    const wedge = (r0: number, r1: number, fill: string) => {
      g.beginPath();
      g.arc(0, 0, r1 * k, a0, a1);
      g.arc(0, 0, r0 * k, a1, a0, true);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    wedge(R_POCKET_OUT, R_RING_OUT, COL[col]);
    wedge(R_CONE - 0.02, R_POCKET_OUT, POCKET_COL[col]);
    g.save();
    g.rotate(i * STEP - STEP / 2);
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -R_POCKET_OUT * k);
    g.lineTo(0, -R_RING_OUT * k);
    g.stroke();
    g.restore();
    g.save();
    g.rotate(i * STEP);
    g.fillStyle = '#fff';
    g.font = `800 ${Math.round(0.135 * k)}px "Montserrat", "Inter", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 0, -((R_POCKET_OUT + R_RING_OUT) / 2) * k);
    g.restore();
  });
  // a soft shade into each pocket from the ring's lip
  const sh = g.createRadialGradient(0, 0, R_CONE * k, 0, 0, R_POCKET_OUT * k);
  sh.addColorStop(0, 'rgba(0,0,0,.45)');
  sh.addColorStop(0.35, 'rgba(0,0,0,0)');
  sh.addColorStop(0.85, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = sh;
  g.beginPath();
  g.arc(0, 0, R_POCKET_OUT * k, 0, Math.PI * 2);
  g.arc(0, 0, (R_CONE - 0.02) * k, 0, Math.PI * 2, true);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** a flat ring whose UVs sample the top-down rotor texture */
function faceRing(r0: number, r1: number, mat: THREE.Material) {
  const geo = new THREE.RingGeometry(r0, r1, 222, 1);
  const p = geo.attributes.position!, uv = geo.attributes.uv!;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * R_RING_OUT), 0.5 + p.getY(i) / (2 * R_RING_OUT));
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

const lathe = (pts: [number, number][], mat: THREE.Material, seg = 160) => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** a holo studio to reflect: dark, with white softboxes for the silver shine and rainbow bands for the colour */
function holoStudio(silver = false) {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#101114';
  g.fillRect(0, 0, W, H);
  const rainbow = (x: number, y: number, w: number, h: number, a: number, tilt = 0) => {
    const gr = g.createLinearGradient(x, y, x + w, y + h * tilt);
    ['#ff5fa2', '#ffb35c', '#fff07a', '#6dffb0', '#5cd6ff', '#7a7bff', '#d86bff', '#ff5fa2'].forEach((col, i, arr) => gr.addColorStop(i / (arr.length - 1), col));
    g.globalAlpha = a;
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.globalAlpha = 1;
  };
  if (silver) {
    // the rim: a bright silver sky with soft rainbow streaks round it, so the colour changes along the rim
    const sk = g.createLinearGradient(0, 0, 0, 256);
    sk.addColorStop(0, '#d9dde3');
    sk.addColorStop(1, '#6d727a');
    g.fillStyle = sk;
    g.fillRect(0, 0, W, 256);
    for (let x = 0; x < W; x += 128) rainbow(x, 0, 90, 256, 0.42, 1);
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let x = 60; x < W; x += 256) g.fillRect(x, 0, 18, 256);
    const fl2 = g.createLinearGradient(0, 256, 0, H);
    fl2.addColorStop(0, '#3a3d44');
    fl2.addColorStop(1, '#0b0b0d');
    g.fillStyle = fl2;
    g.fillRect(0, 256, W, H - 256);
    const t2 = new THREE.CanvasTexture(c);
    t2.mapping = THREE.EquirectangularReflectionMapping;
    t2.colorSpace = THREE.SRGBColorSpace;
    return t2;
  }
  // sky and horizon: wide rainbow bands that wrap all the way round
  rainbow(0, 40, W, 70, 0.85);
  rainbow(0, 150, W, 40, 0.65);
  rainbow(0, 215, W, 22, 0.5);
  // white softboxes: the silver highlights
  g.fillStyle = '#ffffff';
  for (const [x, y, w, h] of [[120, 10, 180, 26], [560, 12, 240, 22], [380, 120, 90, 18], [860, 118, 110, 16], [40, 196, 60, 12], [690, 200, 70, 10]]) g.fillRect(x!, y!, w!, h!);
  // a couple of vertical colour streaks
  for (const x of [260, 610, 930]) rainbow(x, 0, 26, 260, 0.55, 1);
  // floor: dark with a faint warm/cool glow
  const fl = g.createLinearGradient(0, 256, 0, H);
  fl.addColorStop(0, '#2a2c33');
  fl.addColorStop(1, '#070709');
  g.fillStyle = fl;
  g.fillRect(0, 256, W, H - 256);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type Wheel3D = { setRotor(deg: number): void; setBall(deg: number, r: number): void; setLight(on: boolean): void; render(): void };

export function mountWheel(host: HTMLElement): Wheel3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 6.85, 5.55);
  camera.lookAt(0, -0.25, 0.08);

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-2.6, 6, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 14 });
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xdfe6f0, 0x0a0b0d, 0.5));

  // materials
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ebef, metalness: 1, roughness: 0.16 });
  const satin = new THREE.MeshStandardMaterial({ color: 0x9aa1aa, metalness: 1, roughness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.55, roughness: 0.42 });
  // holographic chrome: thin-film iridescence, so the handle throws rainbow colour as it turns
  const holoEnv = pmrem.fromEquirectangular(holoStudio()).texture;
  const holo = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08, envMap: holoEnv, envMapIntensity: 1.1 });
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.2, roughness: 0.6 });
  // the rim: glossy black lacquer that catches clean white highlights
  const rimTop = new THREE.MeshPhysicalMaterial({ color: 0x1b1c20, metalness: 0.15, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.4 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.3, roughness: 0.38 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.2, roughness: 0.6 });
  const face = new THREE.MeshStandardMaterial({ map: rotorTexture(), metalness: 0.05, roughness: 0.38 });

  // ---- the bowl (static): outer rim, ball track sloping in, a lip down to the rotor
  const bowl = new THREE.Group();
  bowl.add(lathe([[1.5, -0.5], [2.06, -0.5], [2.1, -0.36], [2.1, 0.22], [2.1, 0.27]], bowlMat));
  bowl.add(lathe([[2.1, 0.27], [R_TRACK_OUT + 0.04, 0.27], [R_TRACK_OUT + 0.02, 0.255]], rimTop));
  bowl.add(lathe([[R_TRACK_OUT + 0.02, 0.255], [R_TRACK_OUT, Y_TRACK_OUT]], bowlMat));
  bowl.add(lathe([[R_TRACK_OUT, Y_TRACK_OUT], [R_TRACK_IN + 0.08, Y_TRACK_IN + 0.025], [R_TRACK_IN, Y_TRACK_IN], [R_TRACK_IN - 0.005, -0.12]], trackMat));
  // a thin chrome bead along the top of the rim
  const bead = new THREE.Mesh(new THREE.TorusGeometry(R_RIM + 0.02, 0.005, 12, 200), new THREE.MeshStandardMaterial({ color: 0x4a4c52, metalness: 0.8, roughness: 0.5 }));
  bead.rotation.x = Math.PI / 2;
  bead.position.y = 0.27;
  bowl.add(bead);
  // four flat white diamonds on the track, at the quarters
  const dGeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, -0.075), new THREE.Vector2(0.026, 0), new THREE.Vector2(0, 0.075), new THREE.Vector2(-0.026, 0)]));
  const dMat = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, r = 1.7;
    const slope = Math.atan2(Y_TRACK_OUT - Y_TRACK_IN, R_TRACK_OUT - R_TRACK_IN);
    const d = new THREE.Mesh(dGeo, dMat);
    const g = new THREE.Group();
    g.position.set(r * Math.cos(a), Y_TRACK_IN + ((r - R_TRACK_IN) / (R_TRACK_OUT - R_TRACK_IN)) * (Y_TRACK_OUT - Y_TRACK_IN) + 0.004, r * Math.sin(a));
    g.rotation.y = -a;
    d.rotation.x = -Math.PI / 2;
    d.rotation.z = Math.PI / 2;
    const tilt = new THREE.Group();
    tilt.rotation.z = slope;
    tilt.add(d);
    g.add(tilt);
    bowl.add(g);
  }
  scene.add(bowl);

  // ---- the rotor (turns): number ring, pockets with frets, cone, turret
  const rotor = new THREE.Group();
  rotor.add(faceRing(R_POCKET_OUT, R_RING_OUT, face).translateY(Y_RING));
  const floor = faceRing(R_CONE - 0.02, R_POCKET_OUT, face);
  floor.position.y = Y_POCKET;
  rotor.add(floor);
  // the ring's inner wall down into the pockets, and its outer edge
  rotor.add(lathe([[R_POCKET_OUT, Y_RING], [R_POCKET_OUT, Y_POCKET]], wallMat));
  rotor.add(lathe([[R_RING_OUT, Y_RING], [R_RING_OUT + 0.01, -0.02], [R_RING_OUT + 0.01, -0.16]], darkMetal));
  // chrome rims on the ring
  for (const [r, y] of [[R_POCKET_OUT, Y_RING], [R_RING_OUT, Y_RING]] as const) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 10, 222), chrome);
    t.rotation.x = Math.PI / 2;
    t.position.y = y + 0.002;
    rotor.add(t);
  }
  // frets between pockets
  const fretGeo = new THREE.BoxGeometry(R_POCKET_OUT - R_CONE + 0.02, 0.05, 0.008);
  for (let i = 0; i < 37; i++) {
    const a = i * STEP - STEP / 2 - Math.PI / 2, r = (R_CONE + R_POCKET_OUT) / 2;
    const f = new THREE.Mesh(fretGeo, chrome);
    f.position.set(r * Math.cos(a), Y_POCKET + 0.03, r * Math.sin(a));
    f.rotation.y = -a;
    f.castShadow = true;
    rotor.add(f);
  }
  // the cone: a low dome rising from the pockets
  const cone: [number, number][] = [[R_CONE, Y_POCKET], [R_CONE, 0.0]];
  for (let i = 1; i <= 24; i++) {
    const t = i / 24, r = R_CONE * (1 - t);
    cone.push([r, 0.0 + 0.1 * Math.sin((t * Math.PI) / 2) ** 1.4]);
  }
  // the cone: grey metal that catches the same rainbow reflections as the turret, turning with the rotor
  const centre = new THREE.Group();
  centre.add(lathe(cone, new THREE.MeshStandardMaterial({ color: 0x5a5b61, metalness: 0.35, roughness: 0.22 })));
  const coneBead = new THREE.Mesh(new THREE.TorusGeometry(R_CONE, 0.014, 10, 200), satin);
  coneBead.rotation.x = Math.PI / 2;
  centre.add(coneBead);
  scene.add(centre);
  // the turret: base, stem, collar, cross arms with ball ends, knob
  const turret = new THREE.Group();
  const H = 0.1; // top of the cone
  turret.add(lathe([[0, H], [0.2, H], [0.2, H + 0.035], [0.16, H + 0.045], [0.16, H + 0.08], [0.12, H + 0.09], [0.08, H + 0.1], [0.075, H + 0.16], [0, H + 0.16]], holo, 64));
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.04, 0.5, 20), holo);
    arm.rotation.z = Math.PI / 2;
    arm.position.x = 0.27;
    g.add(arm);
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 20), holo);
    end.position.x = 0.54;
    g.add(end);
    g.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    g.position.y = H + 0.17;
    g.traverse((o) => void ((o as THREE.Mesh).castShadow = true));
    turret.add(g);
  }
  turret.add(lathe([[0, H + 0.16], [0.15, H + 0.16], [0.16, H + 0.18], [0.16, H + 0.25], [0.15, H + 0.27], [0, H + 0.27]], holo, 64));
  // the cap's face: a glossy black inset with our RC mark on it in holo chrome
  const inset = new THREE.Mesh(new THREE.CircleGeometry(0.128, 64), new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }));
  inset.rotation.x = -Math.PI / 2;
  inset.position.y = H + 0.2712;
  turret.add(inset);
  const markMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, alphaTest: 0.4 });
  // the mark is printed in our holo foil, which drifts slowly so it shimmers
  const markFoil = new THREE.TextureLoader().load('./art/holo.jpg', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    markMat.map = t;
    markMat.needsUpdate = true;
  });
  new THREE.TextureLoader().load('./art/rc-mark.png', (t) => {
    // alphaMap reads the green channel: turn the mark's alpha into a white-on-black mask
    const im = t.image as HTMLImageElement, c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const src = document.createElement('canvas');
    src.width = im.width;
    src.height = im.height;
    const sg = src.getContext('2d')!;
    sg.drawImage(im, 0, 0);
    const a = sg.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < a.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = a[i + 3]!;
    g.putImageData(d, 0, 0);
    markMat.alphaMap = new THREE.CanvasTexture(c);
    markMat.needsUpdate = true;
    api.render();
  });
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), markMat);
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = H + 0.2722;
  turret.add(mark);
  scene.add(turret);
  scene.add(rotor);

  // ---- the ball
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xf6f7f9, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  ball.castShadow = true;
  scene.add(ball);

  // ---- a blue-white light running round the inside of the rim while bets are open
  const lightArc = new THREE.Mesh(
    new THREE.TorusGeometry(R_TRACK_OUT - 0.005, 0.012, 8, 120, Math.PI * 0.55),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { o: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform float o; varying vec2 vUv; void main(){ float t = vUv.x; vec3 c = mix(vec3(.25,.55,1.), vec3(1.), smoothstep(.75,1.,t)); gl_FragColor = vec4(c, t*t*o); }',
    }),
  );
  lightArc.rotation.x = Math.PI / 2;
  lightArc.position.y = Y_TRACK_OUT + 0.012;
  scene.add(lightArc);
  let lightOn = false, lightO = 0, last = performance.now();

  const trackY = (r: number) => {
    if (r >= R_TRACK_IN) return Y_TRACK_IN + ((r - R_TRACK_IN) / (R_TRACK_OUT - R_TRACK_IN)) * (Y_TRACK_OUT - Y_TRACK_IN);
    const lo = R_POCKET_OUT - 0.03, hi = R_POCKET_OUT + 0.02;
    if (r >= hi) return Y_RING;
    if (r <= lo) return Y_POCKET;
    return Y_POCKET + ((r - lo) / (hi - lo)) * (Y_RING - Y_POCKET);
  };

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    api.render();
  };
  const api: Wheel3D = {
    setRotor(deg) {
      rotor.rotation.y = (-deg * Math.PI) / 180;
      // the turret spins on its own spindle, slower than the number ring, so the two visibly slip past each other
      turret.rotation.y = centre.rotation.y = (-deg * 0.45 * Math.PI) / 180;
    },
    setBall(deg, r) {
      const a = (deg * Math.PI) / 180, rr = r * U;
      ball.position.set(rr * Math.cos(a), trackY(rr) + BALL, rr * Math.sin(a));
    },
    setLight(on) {
      lightOn = on;
    },
    render() {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      lightO += ((lightOn ? 1 : 0) - lightO) * Math.min(1, dt * 5);
      (lightArc.material as THREE.ShaderMaterial).uniforms.o!.value = lightO;
      lightArc.visible = lightO > 0.01;
      lightArc.rotation.z -= dt * 1.6;
      // the foil's colours run across the mark as the turret turns (and drift a touch at rest)
      markFoil.offset.set((-turret.rotation.y * 0.16 + now / 60000) % 1, (-turret.rotation.y * 0.07) % 1);
      renderer.render(scene, camera);
    },
  };
  new ResizeObserver(resize).observe(host);
  resize();
  return api;
}
