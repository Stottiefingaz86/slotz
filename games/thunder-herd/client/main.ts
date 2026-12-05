import '@fontsource-variable/outfit';
import { Game, type DemoData } from '../../../packages/engine/src/index.js';
import { Shell } from '../../../packages/shell/src/index.js';

async function start() {
  const res = await fetch('./demo.json');
  const data = (await res.json()) as DemoData;
  await Promise.all([document.fonts.load('800 40px "Outfit Variable"'), document.fonts.load('600 16px "Outfit Variable"')]).catch(() => {});
  const game = new Game({
    host: document.getElementById('stage')!,
    data,
    title: 'THUNDER HERD',
    // storm-lit prairie at night; Hold & Win charges the sky electric
    palette: { bg: [0x14305e, 0x03060f], bgFeature: [0x0b4f8a, 0x020a1c], ambient: [0x4cc9ff, 0xffc23d], title: 0xffd166 },
  });
  await game.init();
  document.getElementById('boot')?.remove();
  const shell = new Shell(game, { review: location.hash === '#review', theme: { '--sm-accent': '#f59e0b', '--sm-accent-2': '#ffd166', '--sm-accent-ink': '#1a0f00' } });
  shell.mount();
  (window as unknown as { game: Game }).game = game;
}

start().catch((e) => {
  const b = document.getElementById('boot');
  if (b) b.textContent = `Could not start: ${String(e?.message ?? e)}`;
});
