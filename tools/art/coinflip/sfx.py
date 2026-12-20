"""
Coin Flip's own coin sounds, synthesised so they match the animation, into games/coinflip/client/sfx-src/:
  land.mp3  the coin hits the table, rings short, then rattles faster and faster as it settles (like a real coin)
  clink.mp3 a lighter landing for many coins at once
The toss (toss.mp3) is Chris's ElevenLabs coin flip, through tools/audio/prep.py. The rest of the pack comes from our other games (Blackjack's chips and stings, Dice's tink, Lantern Lode's gold).
    python3 tools/art/coinflip/sfx.py && python3 tools/audio/pack.py games/coinflip/client
"""
import pathlib, subprocess, tempfile, wave
import numpy as np

SR = 48000
out = pathlib.Path(__file__).resolve().parents[3] / 'games/coinflip/client/sfx-src'
out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)
# the partials of a struck metal disc (ratios of a free circular plate), and how fast each dies away
MODES = [(1.0, 1.0, 0.55), (1.73, 0.55, 0.38), (2.33, 0.42, 0.30), (2.98, 0.30, 0.22), (3.91, 0.22, 0.16), (4.95, 0.12, 0.11)]


def ring(f0, dur, decay=1.0, bright=1.0, n=None):
    t = np.arange(int(SR * (n or dur))) / SR
    y = np.zeros_like(t)
    for r, a, d in MODES:
        f = f0 * r * (1 + rng.uniform(-0.004, 0.004))
        y += a * (bright ** (r - 1)) * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / (d * decay))
    # a tiny click on the strike
    click = rng.normal(0, 1, len(t)) * np.exp(-t / 0.0015) * 0.35
    return (y + click) * np.minimum(1, t / 0.0008)


def place(buf, y, at, gain=1.0):
    i = int(at * SR)
    end = min(len(buf), i + len(y))
    buf[i:end] += y[: end - i] * gain


def thud(dur=0.08, f=140):
    t = np.arange(int(SR * dur)) / SR
    return np.sin(2 * np.pi * f * t * (1 - 0.4 * t / dur)) * np.exp(-t / 0.018)


def norm(y, peak=0.89):
    y = y - np.mean(y)
    return y / (np.max(np.abs(y)) + 1e-9) * peak


def save(name, y, peak=0.4):
    # pitched to sit with the other games' effects (about −26 dB on average), not on top of them
    y = norm(y, peak)
    with tempfile.TemporaryDirectory() as tmp:
        w = pathlib.Path(tmp) / 'a.wav'
        with wave.open(str(w), 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
            f.writeframes((y * 32767).astype(np.int16).tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(w), '-ac', '2', '-c:a', 'libmp3lame', '-q:a', '2', str(out / f'{name}.mp3')], check=True)
    print('wrote', name, f'{len(y) / SR:.2f}s')


# land: the hit, then the settle: each hit closer to the last and quieter, rising a touch in pitch
buf = np.zeros(int(SR * 0.7))
place(buf, thud(), 0, 0.5)
place(buf, ring(2100, 0.5, decay=0.45, bright=0.75), 0, 1.0)
at, gap, g = 0.09, 0.075, 0.55
for k in range(11):
    place(buf, ring(2100 * (1 + k * 0.012), 0.12, decay=0.12, bright=0.72), at, g)
    at += gap; gap *= 0.8; g *= 0.8
save('land', buf)

# clink: lighter and shorter, for a table full of coins
buf = np.zeros(int(SR * 0.4))
place(buf, ring(2500, 0.3, decay=0.3, bright=0.72), 0, 1.0)
at, gap, g = 0.06, 0.05, 0.4
for k in range(6):
    place(buf, ring(2500 * (1 + k * 0.015), 0.08, decay=0.1, bright=0.7), at, g)
    at += gap; gap *= 0.78; g *= 0.75
save('clink', buf)
