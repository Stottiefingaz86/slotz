import '@fontsource-variable/outfit';
import '@fontsource/luckiest-guy';
import '@fontsource/unbounded/600.css';
import '@fontsource/unbounded/800.css';
import '@fontsource/unbounded/900.css';
import { Game, type DemoData } from '../../../packages/engine/src/index.js';
import { Shell } from '../../../packages/shell/src/index.js';
import { platformFromUrl } from '../../../packages/platform/src/gameRgs.js';

async function start() {
  const res = await fetch('./demo.json');
  const data = (await res.json()) as DemoData;
  // launched from a lobby/operator: play through the platform wallet
  const pf = await platformFromUrl('thunder-wheel', data);
  await Promise.all([document.fonts.load('800 40px "Outfit Variable"'), document.fonts.load('600 16px "Outfit Variable"'), document.fonts.load('400 40px "Luckiest Guy"'), document.fonts.load('800 40px Unbounded'), document.fonts.load('900 40px Unbounded'), document.fonts.load('600 40px Unbounded')]).catch(() => {});
  const game = new Game({
    host: document.getElementById('stage')!,
    data,
    rgs: pf.rgs,
    title: 'POWER MONGER',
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
    spinStyle: 'reels',
    winFlight: 'coins',
    displayFont: '"Luckiest Guy"',
    numberFont: 'Unbounded',
    // painted art (Nano Banana Pro); anything not listed uses the placeholder
    // recorded sounds only; cues without a file stay silent until one is supplied
    sound: {
      synth: false,
      boltSymbol: 'B',
      samples: { reelStop: './sfx/reel_stop.mp3', spinStart: './sfx/spin_start.mp3', reelSpin: './sfx/reel_spin_loop.mp3', boltLand: './sfx/skull_land_1.mp3', boltLand2: './sfx/skull_land_2.mp3', boltLand3: './sfx/skull_land_3.mp3', anticipation: './sfx/anticipation.mp3', lineWin: './sfx/line_win.mp3', lineWinBig: './sfx/line_win_big.mp3', coinFly: './sfx/coin_fly.mp3', coinHit: './sfx/coin_land.mp3', countLoop: './sfx/count_loop.mp3', countEnd: './sfx/count_end.mp3', thunder: './sfx/thunder_1.mp3', boltToWheel: './sfx/bolt_to_wheel.mp3', wheelStrain: './sfx/wheel_strain.mp3', featureTrigger: './sfx/feature_trigger.mp3', wheelOpen: './sfx/wheel_open.mp3', meterFill: './sfx/meter_fill.mp3', tierUp: './sfx/tier_up.mp3', wheelTick: './sfx/wheel_tick.mp3', wheelStop: './sfx/wheel_stop.mp3', prizeSmall: './sfx/prize_small.mp3', prizeBig: './sfx/prize_big.mp3', valueSlam: './sfx/multiplier_slam.mp3', featureEnd: './sfx/feature_end.mp3', bigWinStart: './sfx/bigwin_start.mp3', tierMega: './sfx/tier_mega.mp3', tierEpic: './sfx/tier_epic.mp3', coinShower: './sfx/coin_shower.mp3', bigWinEnd: './sfx/bigwin_end.mp3' },
      music: { base: './sfx/music_base.mp3', feature: './sfx/music_feature.mp3', bigwin: './sfx/music_bigwin.mp3' },
      ambience: './sfx/amb_storm.mp3', ambienceLevel: 0.15,
    },
    art: {
      tiles: ['H1', 'H2', 'H3'],
      sparkle: ['L1', 'L2', 'L3'],
      shine: ['H1'],
      fit: { L1: 0.96, L2: 0.94, L3: 0.92, B: 1.06 },
      colors: { H1: 0x4cc9ff, H2: 0xb388ff, H3: 0x4fd1c5, L1: 0xdff4ff, L2: 0xff4d5e, L3: 0x4d8bff, B: 0xffd23f },
      symbols: { H1: './art/H1.png', H2: './art/H2.png', H3: './art/H3.png', L1: './art/L1.png', L2: './art/L2.png', L3: './art/L3.png', B: './art/B.png', C: './art/C.png?v=rc' },
      frameGilded: true,
      frameOrnament: './art/bracket.png',
      frameOrnamentAnchor: [0.4612, 0.4206],
      frameOrnamentArm: 90,
      logo: './art/logo.png',
      wheelRim: './art/wheel_rim.png',
      wheelRimInner: 0.66,
      wheelRimMark: -0.52,
      wheelHub: './art/B.png',
      wheelPointer: './art/ticker.png',
      bigWinHero: './art/bigwin.png',
      meterBand: './art/key_band.png',
      // just the stepped gold corner block of the frame bracket (no flourishes, no arms)
      meterCorner: './art/meter_corner.png',
      meterCornerAnchor: [0.763, 0.646],
      meterCornerArm: 145,
      wheelPointerTip: [0.504, 0.96],
      background: './art/bg.jpg',
      backgroundPortrait: './art/bg_tall.jpg',
    },
  });
  await game.init();
  const shell = new Shell(game, { onHome: pf.onHome, noIntro: pf.replay, logo: './art/logo.png', review: location.hash === '#review', theme: { '--sm-accent': '#f2b630', '--sm-accent-2': '#ffd36e', '--sm-accent-ink': '#1d1100', '--sm-spin-a': '#7c3aed', '--sm-spin-b': '#e11d8f' } });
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
