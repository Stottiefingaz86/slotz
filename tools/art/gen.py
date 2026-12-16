#!/usr/bin/env python3
"""Generate an image with Gemini (Nano Banana). Usage: gen.py OUT.png "prompt" [--ref ref.png] [--model M]
Reads GEMINI_API_KEY from ~/.config/slotmaker/gemini.env. Never prints the key."""
import base64, json, os, sys, urllib.request, argparse
ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('prompt'); ap.add_argument('--ref', action='append', default=[])
ap.add_argument('--model', default='gemini-3-pro-image-preview'); ap.add_argument('--aspect', default=None)
a = ap.parse_args()
key = ''
for line in open(os.path.expanduser('~/.config/slotmaker/gemini.env')):
    if line.startswith('GEMINI_API_KEY='): key = line.split('=', 1)[1].strip()
parts = [{'text': a.prompt}]
for r in a.ref:
    parts.append({'inline_data': {'mime_type': 'image/png' if r.endswith('png') else 'image/jpeg', 'data': base64.b64encode(open(r, 'rb').read()).decode()}})
body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE']}}
if a.aspect: body['generationConfig']['imageConfig'] = {'aspectRatio': a.aspect}
req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{a.model}:generateContent', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
try:
    res = json.load(urllib.request.urlopen(req, timeout=180))
except urllib.error.HTTPError as e:
    print('HTTP', e.code, e.read().decode()[:400]); sys.exit(1)
for c in res.get('candidates', []):
    for p in c.get('content', {}).get('parts', []):
        d = p.get('inline_data') or p.get('inlineData')
        if d:
            open(a.out, 'wb').write(base64.b64decode(d['data'])); print('ok', a.out); sys.exit(0)
print('no image', json.dumps(res)[:400]); sys.exit(1)
