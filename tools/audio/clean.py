#!/usr/bin/env python3
"""
Clean and mix every recorded effect in one pass, so the set sounds like one game and every sound is tight
to its moment.

    python3 tools/audio/clean.py [--dry]

For each effect (shared lobby sounds, Power Monger, and every game's sfx-src/):
  1. start: cut to the first real sound (3 ms before the attack), so it fires on the frame it's cued
  2. artifacts: generated takes often carry a second hit, a click or a noise burst after the sound has
     died away; once the sound has fallen 24 dB below its peak, anything that rises again is cut off
  3. end: cut where the sound has decayed 40 dB below its peak, capped at the effect's maximum length,
     with a short fade so nothing ends on a click
  4. level: set by its role in the mix (loudest 50 ms, not the single peak), peaks kept under -1 dBFS

Music, ambience and seamless loops are left alone (tools/audio/loopify.py handles those).
"""
import argparse
import re
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SR = 48000

# role → (loudest-50ms target dBFS, default max seconds)
ROLE = {
    'tick': (-27, 0.25),
    'voice': (-27, 1.6),
    'whoosh': (-30, 0.6),  # the spin press: heard every spin, so it sits low
    'ui': (-24, 0.6),
    'small': (-21, 0.8),
    'mid': (-18, 1.6),
    'big': (-15, 3.5),
    'bed': (-20, None),  # timed or stoppable: cleaned but never shortened
}

# (pattern on "game:name", role, max seconds or None for the role's default)
SPEC = [
    # Wheel: a precise clicker, a soft stop, clean chimes
    (r'wheel:tick_', 'tick', 0.15),
    (r'wheel:spin_start', 'small', 0.6),
    (r'wheel:stop', 'small', 0.4),
    (r'wheel:lose', 'small', 0.6),
    (r'wheel:win_small', 'mid', 1.0),
    (r'wheel:win_big', 'mid', 2.0),
    # Plinko: many balls at once, so pegs are a light patter and only the big buckets speak up
    (r'plinko:peg_hit', 'tick', 0.2),
    (r'plinko:drop', 'tick', 0.3),
    (r'plinko:land$', 'small', 1.2),
    (r'plinko:land_low', 'small', 0.5),
    (r'plinko:land_mid', 'small', 1.0),
    (r'plinko:land_high', 'mid', 2.0),
    (r'plinko:land_top', 'big', 3.0),
    # Power Monger: these fire many times a spin (a skull per symbol, a coin per hit, a win per line), so each
    # one sits low and the pile-up stays a texture instead of a wall
    (r'thunder-wheel:skull_land', 'small', 1.2),
    (r'thunder-wheel:coin_land', 'tick', 0.3),
    (r'thunder-wheel:(line_win|coin_fly|count_end|prize_small|bolt_to_wheel|meter_fill)$', 'small', 1.4),
    (r'thunder-wheel:(line_win_big|prize_big|wheel_open|multiplier_slam|wheel_stop|tier_up)$', 'mid', 2.5),
    (r'pack_reel_tick|wheel_tick|countdown_tick|gem_land|chip_\d|chalk_mark', 'tick', None),
    (r'digby_|cluck', 'voice', None),
    (r'spin_start', 'whoosh', 0.6),
    (r'car_brake', 'voice', 1.2),
    (r'bet_up|bet_down|panel_|error|bet_placed', 'ui', None),
    (r'pack_reel_tension|anticipation|takeoff|wind_rise', 'bed', None),
    (r'shuffle', 'small', 1.4),
    (r'goldrush_respin|respins_reset', 'small', 1.2),
    (r'nugget_fly', 'small', 1.4),
    (r'car_pass', 'small', 1.8),
    (r'reel_stop', 'mid', 0.5),
    (r'coin_land|deal_|flip_|hop$|land_cover|:coin$|gem_pop|cart_add|goldrush_coin|goldrush_collect|meter_fill|lantern_hop|pack_crinkle|pack_tear|pack_reel_start|pack_start|push|lose|chips_stack|wheel_strain', 'small', None),
    (r'milestone', 'mid', 1.2),
    (r'lantern_up', 'mid', 1.4),
    (r'prize_epic|giant_gem|nugget_land', 'mid', 2.0),
    (r'line_win$|cluster_win|prize_small|:win$|cashout|balance_win|skull_land|bolt_to_wheel|coin_fly|count_end|wheel_stop|tumble_|gems_drop|lantern_land|multiplier_slam|barrier_slam|pack_land|tier_up|wheel_open', 'mid', None),
    (r'thunder_1|cart_full|freespins_trigger|bigwin_start', 'big', 3.0),
    (r'bigwin_end', 'big', 2.5),
    (r'tier_epic|crash:crash', 'big', 4.0),
    (r'jackpot_full', 'big', 4.5),
    (r'hit$', 'big', 1.6),
    (r'feature_trigger|feature_end|tier_mega|prize_big|line_win_big|blackjack:blackjack', 'big', None),
]

SKIP = re.compile(r'music_|amb_|_loop|coin_shower|pack\.mp3')
# melodic stings: several notes in a row, so a later note is not an artifact (only decay and length apply)
MELODIC = re.compile(r'line_win|prize_|bigwin_|cluster_win|:win$|blackjack:blackjack|milestone|count_end|balance_win|tier_|freespins_trigger|feature_|jackpot_full|cart_full|lantern_up|cashout|bet_up|bet_down|error|panel_|push|lose|pack_start|wheel_open')


def files():
    for p in sorted((ROOT / 'apps/web/public/sfx/shared').glob('*.mp3')):
        yield f'shared:{p.stem}', p
    for p in sorted((ROOT / 'games/thunder-wheel/client/public/sfx').glob('*.mp3')):
        yield f'thunder-wheel:{p.stem}', p
    for p in sorted(ROOT.glob('games/*/client/sfx-src/*.mp3')):
        yield f'{p.parts[-4]}:{p.stem}', p


def spec(key):
    for pat, role, mx in SPEC:
        if re.search(pat, key):
            return role, mx if mx is not None else ROLE[role][1]
    return 'mid', ROLE['mid'][1]


def env_db(x, win):
    m = np.abs(x).max(axis=1)
    e = np.sqrt(np.convolve(m * m, np.ones(win) / win, 'same'))
    return 20 * np.log10(e + 1e-9)


def clean(x, mx, melodic=False):
    e = env_db(x, int(0.01 * SR))
    pk = e.max()
    loud = np.where(e > pk - 36)[0]
    a = max(0, loud[0] - int(0.003 * SR))
    ipk = int(np.argmax(e))
    end = len(x)
    why = 'decay'
    # walk the decay after the peak: stop at the 40 dB floor, or before anything that rises again
    lo = pk
    lo_at = ipk
    hop = int(0.005 * SR)
    for i in range(ipk, len(e), hop):
        v = e[i]
        if v < lo:
            lo, lo_at = v, i
        # a later rise counts as an artifact only once the sound proper has had 120 ms to speak
        if not melodic and lo < pk - 24 and v > lo + 12 and v > pk - 30 and (lo_at - a) / SR > 0.12:
            end, why = lo_at, 'artifact'
            break
        if v < pk - 40 and e[i: i + int(0.06 * SR)].max() < pk - 40:
            end, why = i, 'decay'
            break
    if mx and (end - a) / SR > mx:
        end, why = a + int(mx * SR), 'max'
    y = x[a:end].copy()
    # fade: 25 % of the length, 12–150 ms, a little longer when the cut is mid-sound
    n = len(y)
    f = int(min(0.15 if why != 'max' else 0.3, max(0.012, 0.25 * n / SR)) * SR)
    f = min(f, n // 2)
    if f > 0:
        y[-f:] *= (np.linspace(1, 0, f) ** 2)[:, None]
    fi = min(int(0.002 * SR), n // 4)
    if fi > 0:
        y[:fi] *= np.linspace(0, 1, fi)[:, None]
    return y, a / SR, len(x) / SR, n / SR, why


def level(y, target):
    e = env_db(y, int(0.05 * SR))
    g = target - e.max()
    peak = 20 * np.log10(np.abs(y).max() + 1e-9)
    g = min(g, -1 - peak)
    return y * (10 ** (g / 20)), g


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry', action='store_true')
    ap.add_argument('--only', help='regex on game:name: process just these')
    a = ap.parse_args()
    for key, p in files():
        if SKIP.search(p.name):
            continue
        if a.only and not re.search(a.only, key):
            continue
        role, mx = spec(key)
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
        if len(x) < SR * 0.02:
            continue
        y, start, was, now, why = clean(x, mx, bool(MELODIC.search(key)))
        y, g = level(y, ROLE[role][0])
        print(f'{key:34s} {role:5s} {was:5.2f}s → {now:5.2f}s  start +{start * 1000:3.0f}ms  end:{why:8s} gain {g:+5.1f} dB')
        if a.dry:
            continue
        tmp = p.with_suffix('.tmp.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', str(tmp)], input=y.astype(np.float32).tobytes(), check=True)
        tmp.replace(p)


if __name__ == '__main__':
    main()
