#!/usr/bin/env python3
"""
Pack a game's short sound effects into one file, so the game loads a couple of files instead of dozens.

    python3 tools/audio/pack.py games/<id>/client

Reads every .mp3 in <client>/sfx-src/ (the prepared effects, as tools/audio/prep.py writes them) and writes
<client>/public/sfx/pack.mp3 plus pack.json: { name: [start seconds, duration seconds] }.
Each effect sits in 0.25 s of silence so GameAudio can cut it back out cleanly after decoding.
Music, ambience and seamless loops stay as their own files in public/sfx/ (a loop must not carry silence).
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

SR = 48000
GAP = 0.25


def decode(src: Path, dst: Path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-ac', '2', '-ar', str(SR), '-c:a', 'pcm_s16le', str(dst)], check=True)


def frames(wav: Path) -> int:
    return (wav.stat().st_size - 44) // 4


def main():
    client = Path(sys.argv[1])
    src = client / 'sfx-src'
    out = client / 'public' / 'sfx'
    names = sorted(p for p in src.glob('*.mp3'))
    if not names:
        print('nothing to pack')
        return
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        silence = t / 'gap.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'anullsrc=r={SR}:cl=stereo', '-t', str(GAP), '-c:a', 'pcm_s16le', str(silence)], check=True)
        gap = frames(silence)
        index = {}
        parts = [silence]
        at = gap
        for p in names:
            w = t / (p.stem + '.wav')
            decode(p, w)
            n = frames(w)
            index[p.stem] = [round(at / SR, 5), round(n / SR, 5)]
            parts += [w, silence]
            at += n + gap
        lst = t / 'list.txt'
        lst.write_text(''.join(f"file '{x}'\n" for x in parts))
        whole = t / 'pack.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c:a', 'pcm_s16le', str(whole)], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(whole), '-c:a', 'libmp3lame', '-b:a', '160k', str(out / 'pack.mp3')], check=True)
    (out / 'pack.json').write_text(json.dumps(index, separators=(',', ':')))
    print(f'{client}: packed {len(index)} effects, {at / SR:.1f} s, {(out / "pack.mp3").stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
