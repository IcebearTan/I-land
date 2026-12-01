"""Generate & preview Phase 3E Winter & Christmas sub-scene sprites & 6-scene composites.

Usage:
  python tools/generate_phase3e_assets.py            # Preview board ONLY (no frontend/public writes)
  python tools/generate_phase3e_assets.py --write    # Write approved PNGs into frontend/public/art-v2/winter/
"""
from __future__ import annotations

import argparse
import math
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

from phase3e_subscene_sprites import ART_DIR, PHASE3E_SPECS, REPO_ROOT

WINTER_DIR = ART_DIR / "winter"
ARTIFACT_BOARD = Path(
    "/mnt/c/Users/61494/.gemini/antigravity/brain/f139a10a-85ec-4e4a-99de-e33e14e1f5bb/phase3e_subscenes_winter_preview_board.png"
    if os.name != "nt"
    else r"C:\Users\61494\.gemini\antigravity\brain\f139a10a-85ec-4e4a-99de-e33e14e1f5bb\phase3e_subscenes_winter_preview_board.png"
)
ARCHIVE_BOARD = REPO_ROOT / "docs" / "art-previews" / "phase3-winter-christmas" / "3e-subscenes-winter-cohesion.png"
FORBIDDEN_RGB = {(0, 0, 0), (74, 59, 85)}
BAYER4 = (0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5)


def validate_sprite(name: str, im: Image.Image) -> None:
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a not in (0, 255):
                raise ValueError(f"{name} ({x},{y}) non-binary alpha={a}")
            if a == 255 and (r, g, b) in FORBIDDEN_RGB:
                raise ValueError(f"{name} ({x},{y}) forbidden rgb={(r, g, b)}")


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (
        REPO_ROOT / "frontend" / "public" / "fonts" / "ark-pixel-12px-monospaced-zh_cn.otf.woff2",
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
        Path(r"C:\Windows\Fonts\msyh.ttc"),
    ):
        if path.exists():
            try:
                return ImageFont.truetype(str(path), size)
            except OSError:
                pass
    return ImageFont.load_default()


def _bayer_grad(w: int, h: int, stops: list[tuple[int, int, int]]) -> Image.Image:
    im = Image.new("RGBA", (w, h))
    px = im.load()
    n = len(stops) - 1
    for y in range(h):
        t = (y / max(1, h - 1)) * n
        idx = min(n - 1, int(t))
        frac = t - idx
        c0, c1 = stops[idx], stops[idx + 1]
        for x in range(w):
            bv = (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16.0
            px[x, y] = (*(c1 if frac > bv else c0), 255)
    return im


def _paste_snow_dots(im: Image.Image, count: int, seed: int = 1, rect: tuple[int, int, int, int] | None = None) -> None:
    px = im.load()
    x0, y0, x1, y1 = rect if rect else (0, 0, im.width, im.height)
    rw, rh = max(1, x1 - x0 - 2), max(1, y1 - y0 - 2)
    for i in range(count):
        sx = x0 + (i * 47 + seed * 31) % rw
        sy = y0 + (i * 29 + seed * 17) % rh
        col = (252, 250, 245, 255) if i % 3 == 0 else (228, 241, 250, 255)
        px[sx, sy] = col
        if i % 4 == 0 and sx + 1 < x1 and sy + 1 < y1:
            px[sx + 1, sy] = col
            px[sx, sy + 1] = col


def _mock_grove(sprites: dict[str, Image.Image]) -> Image.Image:
    w, h = 320, 210
    im = Image.new("RGBA", (w, h))
    im.paste(_bayer_grad(w, 126, [(92, 134, 174), (132, 172, 206), (186, 214, 232), (226, 238, 246)]), (0, 0))
    im.paste(_bayer_grad(w, h - 122, [(190, 212, 232), (218, 232, 244), (238, 245, 250), (206, 224, 240)]), (0, 122))
    dr = ImageDraw.Draw(im, "RGBA")
    dr.ellipse((46, 126, 274, 178), fill=(150, 178, 208, 150))
    trunk = sprites["grove-oak-trunk-winter.png"]
    canopy = sprites["grove-oak-canopy-winter.png"]
    mat = sprites["grove-mat-winter.png"]
    star = sprites["grove-star-ornament.png"]
    tea = Image.open(ART_DIR / "grove" / "grove-tea-stump.png").convert("RGBA")
    jar = Image.open(ART_DIR / "grove" / "grove-jar-lantern.png").convert("RGBA")
    im.alpha_composite(trunk, (w // 2 - trunk.width // 2, 136 - 114))
    im.alpha_composite(mat, (w // 2 - mat.width // 2, 160 - 20))
    im.alpha_composite(tea, (w // 2 + 52 - tea.width // 2, 168 - 20))
    im.alpha_composite(jar, (w // 2 - 54 - jar.width // 2, 168 - 16))
    can_crop = canopy.crop((canopy.width // 2 - w // 2, 108, canopy.width // 2 + w // 2, canopy.height))
    im.alpha_composite(can_crop, (0, -28))
    for ox, oy in ((34, 48), (88, 38), (144, 34), (192, 38), (242, 42), (282, 48)):
        im.alpha_composite(star, (ox, oy))
    _paste_snow_dots(im, 42, seed=3)
    return im


def _mock_seaside(sprites: dict[str, Image.Image]) -> Image.Image:
    w, h = 320, 210
    im = Image.new("RGBA", (w, h))
    im.paste(_bayer_grad(w, 76, [(96, 138, 178), (144, 182, 212), (218, 232, 240)]), (0, 0))
    im.paste(_bayer_grad(w, 52, [(42, 82, 124), (62, 108, 150), (104, 156, 192), (176, 214, 232)]), (0, 76))
    im.paste(_bayer_grad(w, h - 128, [(168, 182, 196), (208, 218, 228), (234, 240, 246), (214, 224, 236)]), (0, 128))
    deck = sprites["seaside-deck-winter.png"]
    reed = sprites["seaside-reed-winter.png"]
    reed_s = sprites["seaside-reed-small-winter.png"]
    post = Image.open(ART_DIR / "seaside" / "seaside-post.png").convert("RGBA")
    lantern = Image.open(ART_DIR / "seaside" / "seaside-lantern-lit.png").convert("RGBA")
    cups = Image.open(ART_DIR / "seaside" / "seaside-cups.png").convert("RGBA")
    basket = Image.open(ART_DIR / "seaside" / "seaside-basket.png").convert("RGBA")
    cx, sy = w // 2, 154
    im.alpha_composite(deck, (cx - deck.width // 2, sy - 12))
    im.alpha_composite(post, (cx - 58 - post.width // 2, sy - 34))
    im.alpha_composite(post.transpose(Image.FLIP_LEFT_RIGHT), (cx + 58 - post.width // 2, sy - 34))
    im.alpha_composite(lantern, (cx - 47 - lantern.width // 2, sy - 16))
    im.alpha_composite(cups, (cx + 37 - cups.width // 2, sy - 7))
    im.alpha_composite(basket, (cx + 47 - basket.width // 2, sy - 8))
    im.alpha_composite(reed, (4, h - reed.height - 4))
    im.alpha_composite(reed_s, (36, h - reed_s.height - 2))
    im.alpha_composite(reed.transpose(Image.FLIP_LEFT_RIGHT), (w - reed.width - 4, h - reed.height - 4))
    im.alpha_composite(reed_s.transpose(Image.FLIP_LEFT_RIGHT), (w - reed_s.width - 36, h - reed_s.height - 2))
    _paste_snow_dots(im, 36, seed=7)
    return im


def _mock_garden(sprites: dict[str, Image.Image]) -> Image.Image:
    w, h = 320, 210
    im = Image.new("RGBA", (w, h))
    im.paste(_bayer_grad(w, 34, [(96, 138, 178), (156, 192, 220), (222, 236, 244)]), (0, 0))
    im.paste(_bayer_grad(w, 24, [(46, 86, 128), (74, 122, 164), (124, 174, 204)]), (0, 34))
    im.paste(_bayer_grad(w, h - 58, [(196, 218, 236), (226, 238, 248), (242, 246, 252), (212, 228, 242)]), (0, 58))
    dr = ImageDraw.Draw(im)
    for fx in range(6, w - 6, 14):
        dr.rectangle((fx, 50, fx + 4, 66), fill=(110, 74, 46))
        dr.rectangle((fx + 1, 49, fx + 3, 52), fill=(246, 248, 252))
    dr.rectangle((78, 79, 245, 193), fill=(214, 210, 198), outline=(168, 176, 188))
    for bx in (112, 162, 212):
        for by in (112, 158):
            dr.rectangle((bx - 20, by - 14, bx + 20, by + 14), fill=(92, 58, 36), outline=(59, 33, 23))
            dr.rectangle((bx - 17, by - 11, bx + 17, by + 11), fill=(122, 82, 54))
    hyd = sprites["garden-hydrangea-winter.png"]
    for hx in (12, 46, 254, 286):
        im.alpha_composite(hyd, (hx, 57))
    im.alpha_composite(sprites["garden-pergola-winter.png"], (72, 14))
    im.alpha_composite(sprites["garden-pergola-garland.png"], (83, 26))
    im.alpha_composite(Image.open(ART_DIR / "garden" / "garden-workbench.png").convert("RGBA"), (17, 98))
    im.alpha_composite(Image.open(ART_DIR / "garden" / "garden-bouquet-table.png").convert("RGBA"), (252, 104))
    _paste_snow_dots(im, 34, seed=11)
    return im


def _mock_study(sprites: dict[str, Image.Image]) -> Image.Image:
    w, h = 320, 210
    im = Image.new("RGBA", (w, h), (222, 200, 166, 255))
    dr = ImageDraw.Draw(im)
    dr.rectangle((0, 0, w, 46), fill=(112, 72, 44))
    dr.rectangle((0, 148, w, h), fill=(176, 128, 84))
    im.paste(_bayer_grad(128, 48, [(32, 46, 84), (48, 70, 114), (72, 102, 148)]), (96, 56))
    im.paste(_bayer_grad(128, 34, [(28, 46, 78), (44, 72, 110), (66, 104, 142)]), (96, 104))
    dr.polygon([(102, 104), (112, 99), (124, 104)], fill=(214, 228, 244))
    dr.polygon([(184, 104), (202, 96), (220, 104)], fill=(214, 228, 244))
    _paste_snow_dots(im, 18, seed=19, rect=(96, 56, 224, 138))
    im.alpha_composite(Image.open(ART_DIR / "study" / "study-window-frame.png").convert("RGBA"), (84, 46))
    im.alpha_composite(sprites["study-window-garland.png"], (90, 45))
    im.alpha_composite(Image.open(ART_DIR / "study" / "study-bookshelf.png").convert("RGBA"), (13, 68))
    im.alpha_composite(Image.open(ART_DIR / "study" / "study-clock.png").convert("RGBA"), (256, 84))
    im.alpha_composite(Image.open(ART_DIR / "study" / "study-desk.png").convert("RGBA"), (75, 158))
    return im


def _mock_interior() -> Image.Image:
    w, h = 320, 210
    im = Image.open(ART_DIR / "home" / "shell-day.png").convert("RGBA").crop((0, 0, w, h))
    # Replace window-view (242, 36, 39x49) with crisp winter snowy sea window
    im.paste(_bayer_grad(39, 22, [(92, 136, 178), (138, 178, 212), (214, 232, 244)]), (242, 36))
    im.paste(_bayer_grad(39, 27, [(42, 82, 124), (66, 114, 156), (110, 160, 194)]), (242, 58))
    dr = ImageDraw.Draw(im)
    dr.polygon([(243, 58), (250, 55), (257, 58)], fill=(238, 246, 252))
    dr.polygon([(265, 58), (272, 54), (279, 58)], fill=(238, 246, 252))
    dr.rectangle((271, 50, 273, 56), fill=(242, 235, 220))
    dr.rectangle((271, 53, 273, 53), fill=(201, 94, 84))
    _paste_snow_dots(im, 14, seed=23, rect=(242, 36, 281, 85))
    im.alpha_composite(Image.open(ART_DIR / "home" / "window-frame-day.png").convert("RGBA"), (231, 24))
    im.alpha_composite(Image.open(ART_DIR / "home" / "wall-calendar.png").convert("RGBA"), (202, 43))
    im.alpha_composite(Image.open(ART_DIR / "home" / "attic-ladder.png").convert("RGBA"), (113, 17))
    im.alpha_composite(Image.open(ART_DIR / "home" / "decor-xmas-tree.png").convert("RGBA"), (246, 108))
    return im


def _mock_login() -> Image.Image:
    w, h = 320, 210
    im = _bayer_grad(w, h, [(102, 144, 184), (144, 182, 212), (188, 214, 232), (226, 238, 246)])
    dr = ImageDraw.Draw(im)
    # Far snowy mountain silhouette
    for x in range(0, w, 4):
        y_far = int(94 + math.sin(x * 0.025 + 1.1) * 18 + math.sin(x * 0.06) * 6)
        dr.rectangle((x, y_far, x + 3, h), fill=(154, 182, 210))
        dr.rectangle((x, y_far, x + 3, y_far + 2), fill=(232, 242, 250))
    # Near snowy mountain ridge + frosted pines + winter-outfit bear
    near_h = []
    for x in range(0, w, 4):
        y_near = int(138 + math.sin(x * 0.022 + 3.2) * 20 + math.sin(x * 0.055) * 7)
        near_h.append(y_near)
        dr.rectangle((x, y_near, x + 3, h), fill=(214, 230, 244))
        dr.rectangle((x, y_near, x + 3, y_near + 2), fill=(252, 250, 245))
    for tx in (36, 98, 178, 272):
        sy = near_h[tx // 4]
        dr.rectangle((tx, sy - 5, tx + 2, sy), fill=(93, 70, 50))
        dr.rectangle((tx - 4, sy - 13, tx + 6, sy - 5), fill=(48, 88, 72))
        dr.rectangle((tx - 3, sy - 14, tx + 5, sy - 11), fill=(242, 248, 252))
    # Bear in winter coat from Phase 3A atlas
    atlas = Image.open(ART_DIR / "characters-winter-atlas.png").convert("RGBA")
    bear_idle = atlas.crop((0, 0, 32, 32))
    bx = 224
    im.alpha_composite(bear_idle, (bx - 16, near_h[bx // 4] - 29))
    im.alpha_composite(Image.open(ART_DIR / "login" / "sun.png").convert("RGBA"), (252, 18))
    im.alpha_composite(Image.open(ART_DIR / "login" / "cloud-med.png").convert("RGBA"), (38, 28))
    _paste_snow_dots(im, 40, seed=29)
    return im


def build_preview_board(sprites: dict[str, Image.Image]) -> Image.Image:
    W, H = 1480, 1920
    board = Image.new("RGBA", (W, H), (242, 232, 212, 255))
    dr = ImageDraw.Draw(board)
    f_title = _font(22)
    f_sub = _font(14)
    f_lbl = _font(13)

    dr.rectangle((0, 0, W, 56), fill=(72, 44, 28))
    dr.text((24, 14), "I-land Phase 3E · 6-Sub-Scene Winter & Christmas Cohesion Preview (11 New 16-bit PNGs)", fill=(253, 246, 233), font=f_title)

    # Top Gallery: 11 new sprites cleanly spaced
    dr.rectangle((20, 70, W - 20, 488), fill=(230, 218, 196), outline=(110, 69, 41), width=2)
    dr.text((34, 80), "11 New Binary-Alpha 16-bit Winter & Christmas Sub-Scene PNGs (Integer Nearest Scaling · 0 #000000 · 0 #4a3b55)", fill=(59, 33, 23), font=f_sub)

    slots = [
        ("grove-oak-trunk-winter.png", 36, 112, 1, "grove-oak-trunk-winter (1x)"),
        ("grove-oak-canopy-winter.png", 254, 112, 1, "grove-oak-canopy-winter (center crop 1x)"),
        ("grove-mat-winter.png", 632, 112, 2, "grove-mat-winter (2x)"),
        ("grove-star-ornament.png", 808, 112, 4, "grove-star-ornament (4x)"),
        ("seaside-deck-winter.png", 904, 112, 2, "seaside-deck-winter (2x)"),
        ("seaside-reed-winter.png", 1184, 112, 3, "seaside-reed-winter (3x)"),
        ("seaside-reed-small-winter.png", 1326, 112, 3, "seaside-reed-small (3x)"),
        ("garden-pergola-winter.png", 36, 288, 2, "garden-pergola-winter (2x)"),
        ("garden-pergola-garland.png", 422, 288, 2, "garden-pergola-garland (2x)"),
        ("garden-hydrangea-winter.png", 764, 288, 3, "garden-hydrangea-winter (3x)"),
        ("study-window-garland.png", 968, 288, 2, "study-window-garland (2x)"),
    ]
    for name, x, y, scale, cap in slots:
        im = sprites[name]
        if name == "grove-oak-canopy-winter.png":
            im = im.crop((150, 76, 510, 218))
        sw, sh = im.width * scale, im.height * scale
        pad_bg = (212, 224, 236) if "winter" in name or "canopy" in name else (220, 206, 184)
        dr.rectangle((x - 4, y - 4, x + sw + 4, y + sh + 4), fill=pad_bg, outline=(120, 82, 52), width=1)
        board.alpha_composite(im.resize((sw, sh), Image.NEAREST), (x, y))
        dr.text((x, y + sh + 8), cap, fill=(59, 33, 23), font=f_lbl)

    # Bottom 2x3 Full-Height Scene Composites (exact 2x nearest integer scale: 640x420 each!)
    mocks = [
        ("1. GroveScene · Winter Ancient Oak + Tartan Mat + Christmas Stars", _mock_grove(sprites), 40, 510),
        ("2. SeasideScene · Winter Ice-Teal Sea + Frosted Shore + Crimson Deck", _mock_seaside(sprites), 780, 510),
        ("3. GardenScene · Snowy Pergola + Christmas Garland + Active Flowerbeds", _mock_garden(sprites), 40, 975),
        ("4. StudyScene · Winter Snowy 3-Bay Sea Window + Christmas Garland", _mock_study(sprites), 780, 975),
        ("5. InteriorScene · Winter Snowy Sea Window (Clipped Snowfall Behind Frame)", _mock_interior(), 40, 1440),
        ("6. LoginScene · Winter Bayer Snow Mountains + Frosted Pines + Winter Bear", _mock_login(), 780, 1440),
    ]
    for title, mock, mx, my in mocks:
        dr.text((mx, my), title, fill=(59, 33, 23), font=f_sub)
        scaled = mock.resize((mock.width * 2, mock.height * 2), Image.NEAREST)
        dr.rectangle((mx - 2, my + 20, mx + scaled.width + 2, my + 22 + scaled.height + 2), outline=(70, 42, 29), width=2)
        board.paste(scaled, (mx, my + 22))

    return board


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true", help="Write approved PNGs into frontend/public/art-v2/winter/")
    args = ap.parse_args()

    sprites: dict[str, Image.Image] = {}
    for filename, _desc, builder in PHASE3E_SPECS:
        im = builder()
        validate_sprite(filename, im)
        sprites[filename] = im
        print(f"OK {filename}: {im.size}")

    board = build_preview_board(sprites)
    ARTIFACT_BOARD.parent.mkdir(parents=True, exist_ok=True)
    board.save(ARTIFACT_BOARD)
    ARCHIVE_BOARD.parent.mkdir(parents=True, exist_ok=True)
    board.save(ARCHIVE_BOARD)
    print(f"Preview board saved -> {ARTIFACT_BOARD}")
    print(f"Archive board saved -> {ARCHIVE_BOARD}")

    if args.write:
        WINTER_DIR.mkdir(parents=True, exist_ok=True)
        for filename, im in sprites.items():
            out = WINTER_DIR / filename
            im.save(out, optimize=True)
            print(f"WROTE {out}")


if __name__ == "__main__":
    main()
