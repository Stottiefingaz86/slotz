import '@fontsource-variable/outfit';
import { Game, type DemoData } from '../../../packages/engine/src/index.js';
import { Shell } from '../../../packages/shell/src/index.js';

async function start() {
  const res = await fetch('./demo.json');
  const data = (await res.json()) as DemoData;
  await Promise.all([document.fonts.load('800 40px "Outfit Variable"'), document.fonts.load('600 16px "Outfit Variable"')]).catch(() => {});
  const game = new Game({ host: document.getElementById('stage')!, data, title: 'PROTOTYPE' });
  await game.init();
  document.getElementById('boot')?.remove();
  // review mode (forced outcomes for design gates) only via #review
  const shell = new Shell(game, { review: location.hash === '#review', theme: { '--sm-accent': '#ff6a1a', '--sm-accent-2': '#ff9248' } });
  shell.mount();
  (window as unknown as { game: Game }).game = game;
}

start().catch((e) => {
  const b = document.getElementById('boot');
  if (b) b.textContent = `Could not start: ${String(e?.message ?? e)}`;
});
