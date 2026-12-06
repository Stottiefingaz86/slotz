import '@fontsource-variable/outfit';
import '@fontsource/alfa-slab-one';
import { Game, type DemoData } from '../../../packages/engine/src/index.js';
import { Shell } from '../../../packages/shell/src/index.js';
import { platformFromUrl } from '../../../packages/platform/src/gameRgs.js';

async function start() {
  const res = await fetch('./demo.json');
  const data = (await res.json()) as DemoData;
  // launched from a lobby/operator: play through the platform wallet
  const pf = await platformFromUrl('thunder-herd', data);
  await Promise.all([document.fonts.load('800 40px "Outfit Variable"'), document.fonts.load('600 16px "Outfit Variable"'), document.fonts.load('400 40px "Alfa Slab One"')]).catch(() => {});
  const game = new Game({
    host: document.getElementById('stage')!,
    data,
    rgs: pf.rgs,
    title: 'THUNDER HERD',
    // storm-lit prairie at night; Hold & Win charges the sky electric
    palette: { bg: [0x14305e, 0x03060f], bgFeature: [0x0b4f8a, 0x020a1c], ambient: [0x4cc9ff, 0xffc23d], title: 0xffd166 },
    backdrop: {
      sky: [0x17407a, 0x050b1c],
      skyFeature: [0x1d6bbd, 0x061229],
      cloud: 0x030814,
      hills: [0x0f2547, 0x0a1832, 0x050c1a],
      bolt: 0x8fdcff,
    },
    coinValues: 'multiplier',
    displayFont: '"Alfa Slab One"',
    // painted art (Nano Banana Pro); anything not listed uses the placeholder
    sound: false,
    art: { tiles: ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'L5'], fit: { L1: 0.9, L2: 0.9, L3: 0.9, L4: 0.9, L5: 0.9 },
      colors: { H1: 0x4cc9ff, H2: 0xb388ff, H3: 0x4fd1c5, H4: 0xffb347, L1: 0x6fa8ff, L2: 0xb07cff, L3: 0x5fd38d, L4: 0xff6b6b, L5: 0xd8dee8, W: 0x4cc9ff }, symbols: { H1: './art/H1.png', H2: './art/H2.png', H3: './art/H3.png', H4: './art/H4.png', L1: './art/L1.png', L2: './art/L2.png', L3: './art/L3.png', L4: './art/L4.png', W: './art/W.png', K: './art/K.png', 'C:mini': './art/C_mini.png', 'C:minor': './art/C_minor.png', 'C:major': './art/C_major.png', C: './art/C.png', L5: './art/L5.png' }, logo: './art/logo.png', frameBeam: './art/beam.png', frameCorner: './art/corner.png', background: './art/bg.jpg', backgroundPortrait: './art/bg_tall.jpg' },
  });
  await game.init();
  document.getElementById('boot')?.remove();
  const shell = new Shell(game, { onHome: pf.onHome, noIntro: pf.replay, logo: './art/logo.png', review: location.hash === '#review', theme: { '--sm-accent': '#f59e0b', '--sm-accent-2': '#ffd166', '--sm-accent-ink': '#1a0f00' } });
  shell.mount();
  if (pf.notify) game.bus.on('balance', ({ balance }) => pf.notify!(balance));
  // replays start straight away; spin again to watch it again
  if (game.replay) {
    game.bus.emit('notice', { message: 'Replay of a recorded round. Spin to watch it again' });
    setTimeout(() => void game.spin(game.replay!.mode), 600);
  }
  (window as unknown as { game: Game }).game = game;
}

start().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = `Could not start: ${String(e?.message ?? e)}`;
});
