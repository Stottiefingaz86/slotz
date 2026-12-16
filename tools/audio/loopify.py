#!/usr/bin/env python3
"""
Make a music or ambience take loop seamlessly: the last X seconds are cross-faded (equal power) into the
first X seconds, and the file is shortened by X, so the end flows straight into the start with no seam.

    python3 tools/audio/loopify.py FILE.mp3 [--fade 1.5] [--out OUT.mp3]

Run it once on a prepared take (tools/audio/prep.py --loop). Rewrites FILE in place unless --out is given.
"""
import argparse
import subprocess
from pathlib import Path

import numpy as np

SR = 48000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('--fade', type=float, default=1.5)
    ap.add_argument('--out')
    a = ap.parse_args()
    src = Path(a.src)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    # trim digital silence at both ends first, so the cross-fade joins real sound to real sound
    loud = np.where(np.abs(x).max(axis=1) > 10 ** (-60 / 20))[0]
    x = x[loud[0]: loud[-1] + 1]
    n = int(a.fade * SR)
    if len(x) < n * 3:
        n = len(x) // 4
    u = np.linspace(0, 1, n, dtype=np.float32)[:, None]
    head, tail = x[:n], x[-n:]
    joined = head * np.sin(u * np.pi / 2) + tail * np.cos(u * np.pi / 2)
    y = np.concatenate([joined, x[n:-n]])
    peak = np.abs(y).max()
    if peak > 0.98:
        y *= 0.98 / peak
    out = Path(a.out) if a.out else src
    tmp = out.with_suffix('.tmp.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', str(tmp)], input=y.astype(np.float32).tobytes(), check=True)
    tmp.replace(out)
    print(f'{out}: loop {len(y) / SR:.2f} s (cross-fade {n / SR:.2f} s)')


if __name__ == '__main__':
    main()
