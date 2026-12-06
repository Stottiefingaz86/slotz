import '@fontsource-variable/outfit';
import { Game, type DemoData } from '../../../packages/engine/src/index.js';
import { Shell } from '../../../packages/shell/src/index.js';
import { platformFromUrl } from '../../../packages/platform/src/gameRgs.js';

async function start() {
  const res = await fetch('./demo.json');
  const data = (await res.json()) as DemoData;
  // launched from a lobby/operator: play through the platform wallet
  const pf = await platformFromUrl('proto', data);
  await Promise.all([document.fonts.load('800 40px "Outfit Variable"'), document.fonts.load('600 16px "Outfit Variable"')]).catch(() => {});
  const game = new Game({ host: document.getElementById('stage')!, data, title: 'PROTOTYPE', rgs: pf.rgs });
  await game.init();
  document.getElementById('boot')?.remove();
  // review mode (forced outcomes for design gates) only via #review
  const shell = new Shell(game, { onHome: pf.onHome, noIntro: pf.replay, review: location.hash === '#review', theme: { '--sm-accent': '#ff6a1a', '--sm-accent-2': '#ff9248' } });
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
