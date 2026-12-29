#!/usr/bin/env python3
"""Take the curling screenshots with headless Chromium, convert to JPEG."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path('/home/hatch/workspace/make-fun/curling-game')
HS = Path('/home/hatch/.cache/ms-playwright/chromium_headless_shell-1187/chrome-linux/headless_shell')
TMP = Path('/tmp/curling-shots')
TMP.mkdir(exist_ok=True)

shots = json.loads((ROOT / 'shots.json').read_text())
for shot in shots:
    name = shot['name']
    url = f"http://localhost:8123/index.html{shot['query']}"
    png = TMP / (name + '.png')
    cmd = [str(HS), '--headless', '--disable-gpu', '--no-sandbox',
           f'--window-size=1280,720', f'--screenshot={png}',
           '--virtual-time-budget=15000', url]
    r = subprocess.run(cmd, capture_output=True, timeout=120)
    if r.returncode != 0 or not png.exists():
        print(f'FAIL {name}: rc={r.returncode}')
        print(r.stderr.decode()[-500:])
        sys.exit(1)
    from PIL import Image
    img = Image.open(png).convert('RGB')
    out = ROOT / 'screenshots' / name
    img.save(out, 'JPEG', quality=88)
    size = out.stat().st_size
    print(f'{name}: {img.size} {size} bytes')
    if size > 262144:
        img.save(out, 'JPEG', quality=70)
        print(f'  recompressed to {out.stat().st_size} bytes')
