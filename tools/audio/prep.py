"""
Get a generated sound ready for the games: cut the silence off both ends, a tiny fade in and out so it
never clicks, and level it so every sound sits at the same loudness.
    python3 tools/audio/prep.py IN.mp3 OUT.mp3 [--peak -6] [--tail 0.03] [--loop]
Loops are only levelled (their ends must stay as generated so they still join up).
"""
import argparse
import re
import subprocess


def detect(path, thresh):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=n={thresh}dB:d=0.01', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    dur = float(re.search(r'Duration: (\d+):(\d+):([\d.]+)', out).groups()[2]) + 60 * float(re.search(r'Duration: (\d+):(\d+)', out).groups()[1])
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
    head = ends[0] if starts and starts[0] == 0 and ends else 0.0
    tail = dur
    if starts and starts[-1] > head and (len(ends) < len(starts) or ends[-1] >= dur - 0.06):
        tail = starts[-1]
    return head, tail, dur


def peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'max_volume: (-?[\d.]+) dB', out).group(1))


def lufs(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('dst')
    ap.add_argument('--peak', type=float, default=-6.0, help='target peak in dBFS')
    ap.add_argument('--tail', type=float, default=0.03, help='fade-out length in seconds')
    ap.add_argument('--thresh', type=float, default=-50.0)
    ap.add_argument('--loop', action='store_true')
    ap.add_argument('--lufs', type=float, help='level by loudness instead (music): target integrated LUFS, peak kept under -1 dB')
    a = ap.parse_args()
    gain = a.peak - peak(a.src)
    if a.lufs is not None:
        gain = min(a.lufs - lufs(a.src), -1.0 - peak(a.src))
    if a.loop:
        af = f'volume={gain:.2f}dB'
    else:
        head, tail, dur = detect(a.src, a.thresh)
        start = max(0.0, head - 0.004)
        end = min(dur, tail + a.tail)
        length = end - start
        af = (f'atrim=start={start:.4f}:end={end:.4f},asetpts=PTS-STARTPTS,'
              f'afade=t=in:st=0:d=0.003,afade=t=out:st={max(0, length - a.tail):.4f}:d={a.tail:.4f},volume={gain:.2f}dB')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', a.src, '-af', af, '-ar', '48000', '-b:a', '160k', a.dst], check=True)
    print(f'{a.dst}: gain {gain:+.1f} dB' + ('' if a.loop else f', kept {start:.3f}–{end:.3f} s of {dur:.3f} s'))


if __name__ == '__main__':
    main()
