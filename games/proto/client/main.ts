import { Game, SPEEDS, type DemoData, type ForceOption } from '../../../packages/engine/src/index.js';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function start() {
  const data = (await (await fetch('./demo.json')).json()) as DemoData;
  const game = new Game({ host: $('stage'), data, title: 'MOTION V2' });
  await game.init();
  (window as unknown as { game: Game }).game = game;

  const spinBtn = $<HTMLButtonElement>('spin');
  const buyBtn = $<HTMLButtonElement>('buy');
  const refresh = () => {
    $('balance').textContent = game.money(game.balance);
    $('bet').textContent = game.money(game.bet);
    $('buyPrice').textContent = game.money((data.modes.bonusBuy?.cost ?? 100) * game.bet);
    $('hash').textContent = game.rgs.serverSeedHash;
    $('rounds').textContent = String(game.rgs.history.length);
    spinBtn.classList.toggle('busy', game.busy);
    for (const id of ['betUp', 'betDown', 'buy']) $<HTMLButtonElement>(id).disabled = game.busy;
  };
  game.bus.on('balance', refresh);
  game.bus.on('roundStart', refresh);
  game.bus.on('roundEnd', () => setTimeout(refresh));

  const run = async (mode: 'base' | 'bonusBuy') => {
    if (game.busy) return;
    const p = game.spin(mode);
    refresh();
    await p;
    refresh();
  };
  spinBtn.onclick = () => run('base');
  const modal = $('modal');
  buyBtn.onclick = () => {
    $('mText').textContent = `10 free spins with multipliers for ${game.money((data.modes.bonusBuy?.cost ?? 100) * game.bet)}`;
    modal.classList.add('open');
  };
  $('cancel').onclick = () => modal.classList.remove('open');
  $('ok').onclick = () => { modal.classList.remove('open'); run('bonusBuy'); };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && (e.target as HTMLElement).tagName !== 'INPUT') {
      e.preventDefault();
      run('base');
    }
  });
  $('betUp').onclick = () => { game.betIndex = Math.min(game.betLevels.length - 1, game.betIndex + 1); refresh(); };
  $('betDown').onclick = () => { game.betIndex = Math.max(0, game.betIndex - 1); refresh(); };

  const order = ['normal', 'turbo', 'superTurbo'] as const;
  const labels = { normal: '⚡ NORMAL', turbo: '⚡ TURBO', superTurbo: '⚡ SUPER' };
  $('speed').onclick = () => {
    const i = (order.indexOf(game.speed.id) + 1) % order.length;
    const next = order[i]!;
    game.speed = SPEEDS[next];
    $('speed').textContent = labels[next];
    $('speed').className = `pill ${i ? 'on' + i : ''}`;
  };
  $<HTMLSelectElement>('force').onchange = (e) => (game.force = (e.target as HTMLSelectElement).value as ForceOption);

  const clientSeed = $<HTMLInputElement>('clientSeed');
  clientSeed.value = game.rgs.clientSeed;
  clientSeed.onchange = () => (game.rgs.clientSeed = clientSeed.value || 'seed');
  $('fair').onclick = () => { $('fairPanel').classList.toggle('open'); refresh(); };
  $('reveal').onclick = async () => {
    const out = $('fairResult');
    const { revealed, revealedHash, rounds } = await game.rgs.rotate();
    const res = await game.rgs.verify(revealed, revealedHash, rounds);
    const forced = rounds.filter((r) => r.forced).length;
    out.className = res.ok ? 'ok' : 'bad';
    out.innerHTML = res.ok
      ? `✓ Verified ${res.checked} round${res.checked === 1 ? '' : 's'} against revealed seed<code>${revealed}</code>${forced ? `<span class="label">${forced} review-mode round(s) skipped (not fair draws)</span>` : ''}New seed committed.`
      : `✗ ${res.reason}`;
    refresh();
  };
  refresh();
}

start().catch((e) => {
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#ff8a80;padding:16px;position:fixed;top:0">${String(e?.stack ?? e)}</pre>`);
});
