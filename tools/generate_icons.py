"""Draw the NivasOS app icons from the logo geometry (no SVG renderer needed), then rebuild the launch images.

    python tools/generate_icons.py frontend      # needs Pillow

The mark: a doorway arch that is also the "n" of Nivas, ink on marigold, on a 64-unit grid:
outer arch x 18-46, spring line y 30, foot y 50; 8-unit legs; inner opening x 26-38.
Keep in sync with frontend/public/favicon.svg and BrandMark in src/components/ui/misc.tsx.
"""

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

MARIGOLD = (0xF5, 0xB3, 0x1F)
INK = (0x1C, 0x19, 0x17)
WHITE = (0xFF, 0xFF, 0xFF)
CLEAR = (0, 0, 0, 0)
SS = 8  # supersampling for smooth edges


def draw_mark(
    size: int,
    *,
    rounded: bool,
    mark_scale: float = 1.0,
    tile: tuple = MARIGOLD,
    mark: tuple = INK,
) -> Image.Image:
    """`mark_scale` < 1 shrinks the arch inside the tile (maskable icons need a safe zone). `tile=CLEAR` draws the
    arch alone on transparency (Android themed icons and notification badges use only the shape)."""
    big = size * SS
    u = big / 64  # one grid unit
    img = Image.new("RGBA", (big, big), CLEAR)
    d = ImageDraw.Draw(img)
    if tile != CLEAR:
        if rounded:
            d.rounded_rectangle((0, 0, big - 1, big - 1), radius=14 * u, fill=tile)
        else:
            d.rectangle((0, 0, big, big), fill=tile)

    def p(x: float, y: float) -> tuple[float, float]:
        cx = 32 + (x - 32) * mark_scale
        cy = 32 + (y - 32) * mark_scale
        return cx * u, cy * u

    def r(v: float) -> float:
        return v * mark_scale * u

    # outer arch: leg block + half disc
    d.rectangle((*p(18, 30), *p(46, 50)), fill=mark)
    cx, cy = p(32, 30)
    d.ellipse((cx - r(14), cy - r(14), cx + r(14), cy + r(14)), fill=mark)
    # doorway opening: cut out, so it shows the tile (or transparency)
    hole = Image.new("L", (big, big), 0)
    h = ImageDraw.Draw(hole)
    h.rectangle((*p(26, 30), *p(38, 50)), fill=255)
    h.ellipse((cx - r(6), cy - r(6), cx + r(6), cy + r(6)), fill=255)
    if tile == CLEAR:
        img.paste(Image.new("RGBA", (big, big), CLEAR), (0, 0), hole)
    else:
        img.paste(Image.new("RGBA", (big, big), (*tile, 255)), (0, 0), hole)
    # the disc's lower half pokes below the spring line only inside the leg block / opening, so nothing to trim
    return img.resize((size, size), Image.LANCZOS)


def main(frontend: Path) -> None:
    public = frontend / "public"
    draw_mark(192, rounded=True).save(public / "pwa-192x192.png", optimize=True)
    draw_mark(512, rounded=True).save(public / "pwa-512x512.png", optimize=True)
    # Android adaptive icon: full bleed, mark inside the 80% safe circle
    maskable = draw_mark(512, rounded=False, mark_scale=0.78).convert("RGB")
    maskable.save(public / "pwa-maskable-512x512.png", optimize=True)
    # iOS rounds the corners itself and shows transparency as black: full bleed, no alpha
    draw_mark(180, rounded=False, mark_scale=0.9).convert("RGB").save(public / "apple-touch-icon.png", optimize=True)
    # Android 13+ themed icons (Material You): the shape alone, recoloured by the phone; inside the safe circle
    draw_mark(512, rounded=False, mark_scale=1.0, tile=CLEAR, mark=WHITE).save(
        public / "pwa-monochrome-512x512.png", optimize=True
    )
    # Notification badge (Android status bar): only the alpha is used, so a full tile would show as a white square
    draw_mark(96, rounded=False, mark_scale=1.5, tile=CLEAR, mark=WHITE).save(public / "badge-96x96.png", optimize=True)
    splash = Path(__file__).with_name("generate_splash.py")
    subprocess.run([sys.executable, str(splash), str(frontend)], check=True, stdout=subprocess.DEVNULL)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
