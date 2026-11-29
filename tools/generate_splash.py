"""Rebuild the iPhone launch images in frontend/public/splash after the app icon changes.

python tools/generate_splash.py frontend > /dev/null   # needs Pillow; prints the <link> tags for index.html
"""

import sys
from pathlib import Path

from PIL import Image

root = Path(sys.argv[1])
icon = Image.open(root / "public" / "pwa-512x512.png").convert("RGBA")
out = root / "public" / "splash"
out.mkdir(exist_ok=True)
# (css width, css height, pixel ratio)
DEVICES = [
    (440, 956, 3),
    (402, 874, 3),
    (430, 932, 3),
    (393, 852, 3),
    (428, 926, 3),
    (390, 844, 3),
    (375, 812, 3),
    (414, 896, 3),
    (414, 896, 2),
    (414, 736, 3),
    (375, 667, 2),
    (320, 568, 2),
]
THEMES = {"light": (0xFA, 0xF7, 0xF0), "dark": (0x0F, 0x0E, 0x0D)}
links = []
for w, h, r in DEVICES:
    pw, ph = w * r, h * r
    size = int(min(pw, ph) * 0.28)
    ic = icon.resize((size, size), Image.LANCZOS)
    for theme, rgb in THEMES.items():
        img = Image.new("RGB", (pw, ph), rgb)
        img.paste(ic, ((pw - size) // 2, (ph - size) // 2), ic)
        name = f"splash-{pw}x{ph}-{theme}.png"
        img.save(out / name, optimize=True)
        media = (
            f"(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {r}) "
            f"and (orientation: portrait) and (prefers-color-scheme: {theme})"
        )
        links.append(f'    <link rel="apple-touch-startup-image" media="{media}" href="/splash/{name}" />')
print("\n".join(links))
