#!/usr/bin/env python3
"""Render Ember Ice's screenshots with headless Chromium from the game's
own code. Serves game/ locally, screenshots each ?shot= frame at
1280x720, converts to JPEG, and refuses any file over the 256 KiB cap.
Never draws a screenshot by hand; every pixel comes from the game.
"""
import json
import os
import shutil
import subprocess
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME_DIR = HERE / "game"
SHOTS_DIR = HERE / "screenshots"
SHOTS_JSON = HERE / "shots.json"
CHROME = Path.home() / ".cache/ms-playwright/chromium-1187/chrome-linux/chrome"
MAX_BYTES = 262144
WIDTH, HEIGHT = 1280, 720
# Headless Chromium's viewport is 87 px shorter than --window-size, so ask
# for a taller window to get an exact 1280x720 viewport (and screenshot).
WINDOW_HEIGHT = HEIGHT + 87

MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8"}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(GAME_DIR), **kwargs)

    def guess_type(self, path):
        for ext, mime in MIME.items():
            if path.endswith(ext):
                return mime
        return super().guess_type(path)

    def log_message(self, *args):
        pass


def find_chrome():
    if CHROME.is_file():
        return str(CHROME)
    for name in ("chromium", "chromium-browser", "google-chrome"):
        found = shutil.which(name)
        if found:
            return found
    return None


def to_jpeg(png_path, jpg_path):
    from PIL import Image

    img = Image.open(png_path).convert("RGB")
    if img.size != (WIDTH, HEIGHT):
        img = img.resize((WIDTH, HEIGHT))
    for quality in (85, 75, 65, 55, 45):
        img.save(jpg_path, "JPEG", quality=quality, optimize=True)
        if jpg_path.stat().st_size <= MAX_BYTES:
            return quality
    raise SystemExit(f"{jpg_path.name} still over {MAX_BYTES} bytes at quality 45")


def main():
    chrome = find_chrome()
    if not chrome:
        print("no headless Chromium found; refusing to fake screenshots", file=sys.stderr)
        return 1
    shots = json.loads(SHOTS_JSON.read_text())
    SHOTS_DIR.mkdir(exist_ok=True)

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        for shot in shots:
            url = f"http://127.0.0.1:{port}/index.html{shot['query']}"
            png = Path(f"/tmp/ember-{shot['name']}.png")
            cmd = [
                chrome, "--headless=new", "--disable-gpu", "--no-sandbox",
                "--hide-scrollbars", f"--window-size={WIDTH},{WINDOW_HEIGHT}",
                "--virtual-time-budget=8000", f"--screenshot={png}", url,
            ]
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
            if result.returncode != 0 or not png.is_file():
                print(f"chromium failed for {shot['name']}: {result.stderr.strip()}", file=sys.stderr)
                return 1
            jpg = SHOTS_DIR / shot["name"]
            quality = to_jpeg(png, jpg)
            size = jpg.stat().st_size
            print(f"{shot['name']}: {size} bytes, quality {quality} ({shot['query']})")
            png.unlink(missing_ok=True)
    finally:
        server.shutdown()
    print("all screenshots rendered from the game's own code")
    return 0


if __name__ == "__main__":
    sys.exit(main())
