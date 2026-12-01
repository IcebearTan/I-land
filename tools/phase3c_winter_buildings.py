"""Phase 3C winter building & garden arch 16-bit PNG builders.

Produces pixel-aligned winter snow-blanketed versions of:
  - cottage-winter.png (136x134, exact COTTAGE_META window/door/chimney alignment)
  - lighthouse-winter.png (56x116, exact TOWER lantern/door alignment)
  - garden-arch-winter.png (46x25, exact GARDEN_ARCH 3-bulb alignment)

100% binary alpha, 0 #000000, 0 #4a3b55.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "frontend" / "public" / "art-v2"


def hex_rgba(h: str) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


P = {
    "ink": hex_rgba("#3b2117"),
    "woodOut": hex_rgba("#523221"),
    "woodDark": hex_rgba("#6e4529"),
    "woodMid": hex_rgba("#99643d"),
    "woodLit": hex_rgba("#c28b58"),
    "woodHi": hex_rgba("#dfb47c"),
    "wallHi": hex_rgba("#f7e8c8"),
    "wallBase": hex_rgba("#ead2a0"),
    "wallShade": hex_rgba("#d2b280"),
    "wallDeep": hex_rgba("#b48f63"),
    "roofOut": hex_rgba("#5c3b3a"),
    "roofDeep": hex_rgba("#7d4240"),
    "roofMid": hex_rgba("#a8584d"),
    "roofLit": hex_rgba("#c9725c"),
    "roofHi": hex_rgba("#e59c76"),
    "stoneDark": hex_rgba("#6c7076"),
    "stoneMid": hex_rgba("#999ea2"),
    "stoneLight": hex_rgba("#c8cdc9"),
    "stoneHi": hex_rgba("#eaece6"),
    "brickDark": hex_rgba("#6e5a55"),
    "brickMid": hex_rgba("#917a70"),
    "brickLit": hex_rgba("#b8a28d"),
    "shutterDark": hex_rgba("#2b4d44"),
    "shutterMid": hex_rgba("#3d685c"),
    "shutterLit": hex_rgba("#588678"),
    "glassDeep": hex_rgba("#4c7990"),
    "glassMid": hex_rgba("#76aec4"),
    "glassHi": hex_rgba("#d2edf4"),
    "curtain": hex_rgba("#f5ead2"),
    "pineDark": hex_rgba("#24453c"),
    "pineMid": hex_rgba("#366353"),
    "pineLit": hex_rgba("#50826d"),
    "berry": hex_rgba("#d94848"),
    "berryHi": hex_rgba("#f78b82"),
    "cream": hex_rgba("#fdf6e9"),
    "warm": hex_rgba("#ffd98a"),
    "terra": hex_rgba("#b86d52"),
    "terraHi": hex_rgba("#d99370"),
    "iron": hex_rgba("#454b57"),
    # Winter snow & ice ramp
    "snowHi": hex_rgba("#fcfaf4"),
    "snowLit": hex_rgba("#eef5fc"),
    "snowMid": hex_rgba("#cfe1f2"),
    "snowShade": hex_rgba("#a2bdd8"),
    "snowRim": hex_rgba("#6988a8"),
    "iceHi": hex_rgba("#e6f7ff"),
    "iceMid": hex_rgba("#a6d6ee"),
    "iceShade": hex_rgba("#6ca4c4"),
}


class Canvas:
    def __init__(self, w: int, h: int) -> None:
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.px = self.im.load()
        self.w = w
        self.h = h

    def rect(self, x: int, y: int, w: int, h: int, col: tuple[int, int, int, int]) -> None:
        for yy in range(max(0, y), min(self.h, y + h)):
            for xx in range(max(0, x), min(self.w, x + w)):
                self.px[xx, yy] = col

    def ellipse(self, cx: int, cy: int, rx: int, ry: int, col: tuple[int, int, int, int]) -> None:
        for dy in range(-ry, ry + 1):
            half = int(rx * math.sqrt(max(0.0, 1.0 - (dy * dy) / max(1, ry * ry))))
            self.rect(cx - half, cy + dy, half * 2 + 1, 1, col)

    def poly(self, pts: list[tuple[int, int]], col: tuple[int, int, int, int]) -> None:
        d = ImageDraw.Draw(self.im)
        d.polygon(pts, fill=col)

    def snow_scallop_band(self, x0: int, x1: int, y_top: int, base_h: int, seed: float = 0.0) -> None:
        """Draw a thick, organic scalloped snowdrift with warm sunlit top & cool bottom."""
        for x in range(x0, x1):
            wave = int(round(math.sin(x * 0.42 + seed) * 1.1 + math.cos(x * 0.19 - seed) * 0.6))
            hh = max(2, base_h + wave)
            for dy in range(hh):
                yy = y_top + dy
                if not (0 <= yy < self.h and 0 <= x < self.w):
                    continue
                if dy == 0:
                    col = P["snowHi"] if x < (x0 + x1) * 0.68 else P["snowLit"]
                elif dy == hh - 1:
                    col = P["snowShade"]
                elif dy >= hh - 2:
                    col = P["snowMid"]
                else:
                    col = P["snowLit"] if x < (x0 + x1) * 0.72 else P["snowMid"]
                self.px[x, yy] = col

    def icicles(self, xs: list[int], y: int) -> None:
        for idx, x in enumerate(xs):
            length = 2 + (idx % 3)
            for dy in range(length):
                if 0 <= x < self.w and 0 <= y + dy < self.h:
                    self.px[x, y + dy] = P["iceHi"] if dy == 0 else (P["iceMid"] if dy < length - 1 else P["iceShade"])


def _draw_winter_window(c: Canvas, x: int, y: int) -> None:
    for sx in (x - 3, x + 16):
        c.rect(sx, y, 3, 15, P["shutterDark"])
        c.rect(sx + 1, y + 1, 1, 13, P["shutterMid"])
        for ly in range(y + 2, y + 14, 3):
            c.rect(sx + 1, ly, 1, 1, P["shutterLit"])
    c.rect(x, y - 1, 16, 16, P["woodOut"])
    c.rect(x + 1, y, 14, 14, P["woodMid"])
    c.rect(x + 1, y, 14, 1, P["woodHi"])
    # 12x12 frosted-corner glass pane
    c.rect(x + 2, y + 1, 12, 12, P["glassMid"])
    c.rect(x + 2, y + 1, 12, 2, P["glassDeep"])
    c.rect(x + 3, y + 2, 3, 9, P["glassHi"])
    c.rect(x + 7, y + 1, 2, 12, P["cream"])
    c.rect(x + 2, y + 6, 12, 2, P["cream"])
    # Tiny snow cap along top window lintel
    c.rect(x, y - 2, 16, 2, P["snowLit"])
    c.rect(x + 1, y - 2, 10, 1, P["snowHi"])
    c.rect(x + 1, y - 1, 14, 1, P["snowMid"])
    # Evergreen holly windowbox dusted with snow & red winter berries
    c.rect(x - 2, y + 14, 20, 5, P["woodOut"])
    c.rect(x - 1, y + 15, 18, 3, P["woodMid"])
    c.rect(x - 1, y + 14, 18, 1, P["woodHi"])
    c.rect(x, y + 12, 16, 3, P["pineDark"])
    c.rect(x + 1, y + 12, 14, 2, P["pineMid"])
    c.rect(x + 2, y + 11, 5, 2, P["snowLit"])
    c.rect(x + 9, y + 11, 5, 2, P["snowHi"])
    for bx in (x + 2, x + 7, x + 13):
        c.rect(bx, y + 12, 2, 2, P["berry"])
        c.rect(bx, y + 12, 1, 1, P["berryHi"])


def build_cottage_winter() -> Image.Image:
    c = Canvas(136, 134)

    # 1. Chimney + snow-crowned brickwork
    c.rect(103, 5, 6, 3, P["brickDark"])
    c.rect(104, 5, 3, 2, P["brickLit"])
    c.rect(97, 8, 18, 4, P["brickDark"])
    c.rect(98, 8, 16, 2, P["snowHi"])
    c.rect(98, 10, 16, 1, P["snowMid"])
    c.rect(99, 12, 14, 34, P["brickDark"])
    c.rect(100, 12, 12, 34, P["brickMid"])
    c.rect(100, 12, 4, 34, P["brickLit"])
    for row in range(8):
        by = 15 + row * 4
        c.rect(100, by, 12, 1, P["brickDark"])
        c.rect(103 + (row % 2) * 4, by - 3, 1, 3, P["brickDark"])
    # Cozy snow pillow on chimney ledge left of flue
    c.rect(97, 6, 6, 3, P["snowHi"])
    c.rect(98, 8, 5, 1, P["snowShade"])

    # 2. 1F warm timber walls & cobblestone foundation
    c.rect(19, 82, 98, 41, P["woodOut"])
    c.rect(20, 83, 96, 31, P["wallBase"])
    c.rect(105, 83, 11, 31, P["wallShade"])
    for y in range(89, 114, 6):
        c.rect(20, y, 85, 1, P["wallShade"])
        c.rect(105, y, 11, 1, P["wallDeep"])
        c.rect(21, y + 1, 83, 1, P["wallHi"])
    c.rect(20, 83, 96, 3, P["wallDeep"])
    c.rect(20, 83, 4, 31, P["woodDark"])
    c.rect(21, 83, 1, 31, P["woodLit"])
    c.rect(112, 83, 4, 31, P["woodDark"])
    c.rect(113, 83, 1, 31, P["woodMid"])
    # Cobblestone foundation + steps
    c.rect(19, 114, 98, 9, P["stoneDark"])
    c.rect(20, 114, 56, 2, P["stoneHi"])
    c.rect(76, 114, 40, 2, P["stoneLight"])
    for row in range(2):
        sy = 116 + row * 3
        for sx in range(20 + row * 5, 114, 10):
            c.rect(sx, sy, 9, 2, P["stoneMid"] if (sx + row) % 3 == 0 else P["stoneLight"])
    c.rect(49, 122, 38, 4, P["stoneDark"])
    c.rect(50, 122, 36, 2, P["stoneHi"])
    c.rect(46, 126, 44, 5, P["stoneDark"])
    c.rect(47, 126, 42, 3, P["stoneLight"])
    c.rect(47, 126, 42, 1, P["stoneHi"])
    c.rect(61, 127, 1, 3, P["stoneDark"])
    c.rect(77, 127, 1, 3, P["stoneDark"])
    # Snow dusted on step corners
    c.rect(47, 126, 5, 2, P["snowLit"])
    c.rect(84, 126, 5, 2, P["snowMid"])

    # Ground-floor winter windows + frosted climbing ivy
    _draw_winter_window(c, 27, 92)
    _draw_winter_window(c, 93, 92)
    for ix, iy in ((19, 88), (21, 93), (18, 99), (20, 105), (19, 111), (21, 116)):
        c.rect(ix, iy, 3, 3, P["pineDark"])
        c.rect(ix + 1, iy, 2, 2, P["pineLit"])
        c.rect(ix + 1, iy, 1, 1, P["snowLit"])

    # 3. Main pitched roof: warm terracotta peeking under thick pillowy snow blanket!
    c.poly([(10, 79), (31, 26), (105, 26), (126, 79), (126, 83), (10, 83)], P["roofOut"])
    c.poly([(12, 78), (32, 27), (103, 27), (124, 78)], P["roofMid"])
    c.poly([(12, 78), (32, 27), (68, 27), (64, 78)], P["roofLit"])
    c.poly([(98, 27), (104, 27), (124, 78), (112, 78)], P["roofDeep"])
    # Exposed lower shingle peek near eaves for warm visual contrast
    for row in (6, 7):
        y = 31 + row * 6
        t = (y - 26) / 53
        left, right = round(32 - t * 20), round(104 + t * 20)
        c.rect(left - 1, y + 4, right - left + 2, 1, P["roofDeep"])
    # Thick multi-tone snow blanket covering top 82% of main roof
    for y in range(25, 76):
        t = max(0.0, (y - 26) / 53)
        left = round(31 - t * 20)
        right = round(105 + t * 20)
        for x in range(left, right + 1):
            scallop_bottom = 72 + int(round(math.sin(x * 0.36) * 2.5 + math.cos(x * 0.17) * 1.4))
            if y > scallop_bottom:
                continue
            if y == 25:
                col = P["snowRim"] if x > 92 else P["snowHi"]
            elif y <= 30:
                col = P["snowHi"] if x < 82 else P["snowLit"]
            elif y >= scallop_bottom - 1:
                col = P["snowShade"]
            elif y >= scallop_bottom - 3:
                col = P["snowMid"]
            else:
                # Soft pillow contour shading across slope
                if x < 68 and y < 56:
                    col = P["snowHi"] if ((x + y) % 5 != 0) else P["snowLit"]
                elif x > 102:
                    col = P["snowMid"] if y < 55 else P["snowShade"]
                else:
                    col = P["snowLit"] if y < 60 else P["snowMid"]
            c.px[x, y] = col
    # Eave timber fascia + hanging sparkling ice-blue icicles!
    c.rect(10, 79, 116, 4, P["woodDark"])
    c.rect(11, 80, 114, 2, P["woodLit"])
    c.snow_scallop_band(10, 126, 77, 3, seed=1.2)
    c.icicles([14, 20, 26, 36, 42, 95, 102, 110, 118, 123], 82)

    # Left roof round skylight (with snow halo on top rim)
    c.ellipse(30, 52, 6, 6, P["woodOut"])
    c.ellipse(30, 52, 5, 5, P["woodMid"])
    c.ellipse(29, 51, 4, 4, P["woodHi"])
    c.ellipse(30, 52, 3, 3, P["glassMid"])
    c.rect(28, 50, 2, 2, P["glassHi"])
    c.rect(30, 49, 1, 7, P["woodDark"])
    c.rect(27, 52, 7, 1, P["woodDark"])
    c.rect(27, 45, 7, 2, P["snowHi"])
    c.rect(28, 47, 5, 1, P["snowMid"])

    # 4. Grand 2F Starlight Attic Study gable (snow-blanketed roof + snowy balcony)
    c.rect(91, 41, 5, 33, P["roofOut"])
    c.rect(43, 72, 51, 4, P["roofOut"])
    c.rect(44, 38, 48, 34, P["woodOut"])
    c.rect(46, 39, 44, 32, P["wallHi"])
    c.rect(84, 39, 6, 32, P["wallBase"])
    c.rect(46, 41, 44, 2, P["wallShade"])
    c.rect(46, 39, 3, 32, P["woodDark"])
    c.rect(47, 39, 1, 32, P["woodLit"])
    c.rect(87, 39, 3, 32, P["woodDark"])
    c.rect(46, 39, 44, 2, P["woodDark"])
    # Attic gable pitched roof blanketed in plump snow
    c.poly([(36, 41), (68, 15), (100, 41), (100, 44), (36, 44)], P["roofOut"])
    c.poly([(38, 40), (68, 16), (98, 40)], P["snowMid"])
    c.poly([(39, 39), (68, 16), (70, 39)], P["snowHi"])
    c.poly([(70, 18), (97, 39), (86, 39)], P["snowLit"])
    # Scalloped snow eaves on attic gable + tiny icicles
    c.snow_scallop_band(36, 100, 39, 3, seed=2.4)
    c.icicles([38, 43, 93, 98], 43)
    # Gable stucco triangle + exposed beams
    c.poly([(45, 41), (68, 22), (91, 41)], P["woodOut"])
    c.poly([(47, 40), (68, 24), (89, 40)], P["wallHi"])
    c.rect(67, 24, 2, 16, P["woodDark"])
    c.rect(55, 34, 26, 2, P["woodDark"])
    c.rect(66, 29, 4, 4, P["woodDark"])
    c.rect(67, 30, 2, 2, P["warm"])
    # Brass star finial
    c.rect(67, 10, 2, 6, P["woodOut"])
    c.rect(67, 11, 2, 4, P["warm"])
    c.rect(66, 12, 4, 1, P["warm"])
    # 3-bay panoramic attic study window
    c.rect(52, 43, 32, 19, P["woodOut"])
    c.rect(53, 44, 30, 17, P["woodMid"])
    c.rect(53, 44, 30, 1, P["woodHi"])
    c.rect(55, 45, 26, 14, P["glassMid"])
    c.rect(55, 45, 26, 2, P["glassDeep"])
    c.rect(57, 46, 4, 10, P["glassHi"])
    c.rect(66, 46, 3, 9, P["glassHi"])
    c.rect(55, 45, 4, 6, P["curtain"])
    c.rect(55, 51, 2, 3, P["curtain"])
    c.rect(77, 45, 4, 6, P["curtain"])
    c.rect(79, 51, 2, 3, P["curtain"])
    c.rect(63, 45, 1, 14, P["woodDark"])
    c.rect(72, 45, 1, 14, P["woodDark"])
    c.rect(55, 51, 26, 1, P["woodDark"])
    c.rect(50, 60, 36, 3, P["woodOut"])
    c.rect(51, 60, 34, 1, P["snowHi"])
    # Carved-oak Juliet balcony dusted with snow
    c.rect(42, 69, 52, 4, P["woodOut"])
    c.rect(43, 70, 50, 2, P["woodMid"])
    c.rect(43, 69, 50, 1, P["snowLit"])
    for bx in (46, 67, 88):
        c.rect(bx, 73, 3, 3, P["woodOut"])
        c.rect(bx + 1, 73, 1, 2, P["woodLit"])
    c.rect(43, 63, 50, 2, P["woodOut"])
    c.rect(44, 62, 48, 2, P["snowLit"])
    c.rect(44, 62, 32, 1, P["snowHi"])
    for x in range(44, 93, 6):
        c.rect(x, 65, 2, 5, P["woodDark"])
        c.rect(x, 65, 1, 4, P["woodLit"])

    # 5. Front porch columns, snow-capped entry pediment & brass sconce
    for px0 in (49, 84):
        c.rect(px0, 86, 4, 36, P["woodOut"])
        c.rect(px0 + 1, 86, 2, 33, P["woodMid"])
        c.rect(px0 + 1, 86, 1, 33, P["woodHi"])
        c.rect(px0, 119, 4, 3, P["stoneLight"])
    c.poly([(45, 86), (68, 76), (91, 86), (91, 89), (45, 89)], P["roofOut"])
    c.poly([(47, 85), (68, 76), (89, 85)], P["snowMid"])
    c.poly([(48, 84), (68, 76), (70, 84)], P["snowHi"])
    c.snow_scallop_band(45, 91, 84, 3, seed=0.6)
    c.icicles([48, 87], 88)
    c.poly([(55, 86), (68, 80), (81, 86)], P["wallHi"])
    c.rect(47, 86, 42, 2, P["woodLit"])
    c.rect(84, 95, 4, 5, P["woodOut"])
    c.rect(85, 96, 2, 3, P["warm"])

    # Evergreen winter pots flanking steps + snowdrifts tucked around foundation (zero summer grass!)
    for px0 in (36, 92):
        c.rect(px0, 119, 8, 7, P["terra"])
        c.rect(px0 - 1, 118, 10, 2, P["terraHi"])
        c.rect(px0 + 1, 115, 6, 3, P["pineDark"])
        c.rect(px0 + 2, 114, 4, 2, P["pineMid"])
        c.rect(px0 + 2, 114, 3, 1, P["snowHi"])
        c.rect(px0 + 5, 116, 1, 1, P["berry"])
    for sx, sy, sw in ((16, 121, 10), (108, 121, 11)):
        c.rect(sx, sy + 1, sw, 2, P["snowShade"])
        c.rect(sx + 1, sy, sw - 2, 2, P["snowLit"])
        c.rect(sx + 2, sy, sw - 5, 1, P["snowHi"])

    # Stamp crisp ART-02 oak entrance door from home-atlas.png flush onto porch threshold
    atlas = Image.open(ART_DIR / "home-atlas.png").convert("RGBA")
    meta = json.loads((ART_DIR / "home-atlas.json").read_text(encoding="utf-8"))["frames"]["door-day"]["frame"]
    door = atlas.crop((meta["x"], meta["y"], meta["x"] + meta["w"], meta["y"] + meta["h"]))
    # Clip to (53, 88, 30, 35) drawn at (53, 84) just like cottage.ts!
    door_crop = door.crop((0, 4, 30, 39))
    c.im.paste(door_crop, (53, 88), door_crop)
    return c.im


def build_lighthouse_winter() -> Image.Image:
    c = Canvas(56, 116)

    # Cobblestone foundation pedestal + snowy coastal drifts
    c.ellipse(28, 108, 25, 6, P["stoneDark"])
    c.ellipse(28, 105, 24, 6, P["stoneMid"])
    c.ellipse(27, 103, 22, 4, P["stoneLight"])
    c.rect(11, 103, 14, 1, P["snowHi"])
    for x in (12, 20, 35, 43):
        c.rect(x, 104, 1, 4, P["stoneDark"])
    # Snow pillows replacing summer grass tufts at base
    for sx, sy, sw in ((5, 106, 9), (42, 106, 10)):
        c.rect(sx, sy + 2, sw, 2, P["snowShade"])
        c.rect(sx + 1, sy + 1, sw - 2, 2, P["snowLit"])
        c.rect(sx + 2, sy, sw - 5, 1, P["snowHi"])

    # Tapered cylindrical red & warm-cream masonry tower (y=36..102)
    c.poly([(12, 102), (19, 36), (37, 36), (44, 102)], hex_rgba("#5e4f55"))
    for y in range(37, 102):
        half = 8 + int((y - 37) / 8.2)
        red = ((y - 37) // 14) % 2 == 0
        base = hex_rgba("#c66559" if red else "#f1e1be")
        lit = hex_rgba("#e18b73" if red else "#fdf6e9")
        shade = hex_rgba("#9a4948" if red else "#c9b698")
        deep = hex_rgba("#7c3a40" if red else "#a99781")
        c.rect(28 - half, y, half * 2, 1, base)
        c.rect(29 - half, y, 3, 1, lit)
        c.rect(25 + half - 3, y, 3, 1, shade)
        c.rect(28 + half - 2, y, 2, 1, deep)
        if (y - 37) % 7 == 0:
            c.rect(28 - half + 2, y, half * 2 - 4, 1, hex_rgba("#b0554d" if red else "#decba6"))
    c.rect(12, 99, 32, 3, P["stoneDark"])
    c.rect(13, 99, 24, 2, P["snowLit"])

    # Arched stone doorway + walnut door + snow-dusted steps
    c.rect(23, 79, 10, 2, P["stoneDark"])
    c.rect(22, 80, 12, 2, P["stoneDark"])
    c.rect(21, 82, 14, 18, P["stoneDark"])
    c.rect(23, 80, 10, 2, P["stoneLight"])
    c.rect(22, 82, 12, 18, P["stoneLight"])
    c.rect(22, 82, 2, 18, P["stoneHi"])
    # Snow cap over stone door arch
    c.rect(23, 78, 10, 2, P["snowHi"])
    c.rect(22, 79, 12, 1, P["snowMid"])
    c.rect(24, 82, 8, 2, P["woodOut"])
    c.rect(23, 84, 10, 16, P["woodOut"])
    c.rect(25, 83, 6, 1, P["woodMid"])
    c.rect(24, 84, 8, 15, P["woodMid"])
    c.rect(24, 84, 2, 15, P["woodLit"])
    c.rect(27, 84, 1, 15, P["woodDark"])
    c.rect(30, 84, 1, 15, P["woodDark"])
    c.rect(26, 86, 4, 4, P["woodOut"])
    c.rect(27, 87, 2, 2, hex_rgba("#9ad0d6"))
    c.rect(24, 92, 3, 1, P["iron"])
    c.rect(24, 96, 3, 1, P["iron"])
    c.rect(30, 93, 2, 2, P["warm"])
    c.rect(20, 100, 16, 3, P["stoneDark"])
    c.rect(21, 100, 14, 2, P["snowHi"])
    c.rect(19, 103, 18, 3, P["stoneDark"])
    c.rect(20, 103, 16, 2, P["stoneLight"])
    c.rect(20, 103, 5, 1, P["snowLit"])
    c.rect(31, 103, 5, 1, P["snowMid"])
    c.rect(36, 84, 3, 4, P["iron"])
    c.rect(37, 85, 1, 2, P["warm"])

    # Upper porthole window
    c.rect(25, 54, 6, 8, P["iron"])
    c.rect(26, 55, 4, 6, hex_rgba("#5c8396"))
    c.rect(26, 55, 2, 4, hex_rgba("#b8dce0"))
    c.rect(25, 62, 6, 1, P["snowLit"])

    # Gallery balcony + snow-blanketed iron railing + icicles
    c.rect(12, 36, 32, 2, P["stoneDark"])
    c.rect(10, 33, 36, 4, P["iron"])
    c.rect(11, 33, 34, 2, hex_rgba("#d6b485"))
    c.rect(11, 27, 34, 1, P["iron"])
    for x in range(11, 45, 5):
        c.rect(x, 27, 1, 7, P["iron"])
    c.rect(10, 32, 36, 2, P["snowLit"])
    c.rect(11, 32, 24, 1, P["snowHi"])
    c.rect(11, 26, 10, 1, P["snowHi"])
    c.rect(34, 26, 10, 1, P["snowLit"])
    c.icicles([12, 18, 37, 43], 37)

    # Lantern glass house + snow-capped conical copper dome + golden finial
    c.rect(19, 15, 18, 18, P["iron"])
    c.rect(21, 16, 14, 16, hex_rgba("#8fc7cf"))
    c.rect(22, 17, 4, 13, hex_rgba("#e2eed8"))
    c.rect(27, 16, 2, 16, P["iron"])
    c.rect(21, 24, 14, 1, hex_rgba("#5d7c86"))
    # Red-copper roof base with thick layered snow cap
    c.poly([(13, 15), (28, 3), (43, 15)], hex_rgba("#9e4f49"))
    c.poly([(15, 14), (28, 3), (41, 14)], P["snowMid"])
    c.poly([(16, 13), (28, 3), (29, 13)], P["snowHi"])
    c.poly([(29, 5), (40, 13), (34, 13)], P["snowLit"])
    c.snow_scallop_band(13, 43, 13, 3, seed=1.9)
    c.icicles([15, 40], 16)
    c.rect(27, 0, 2, 5, P["warm"])
    c.rect(26, 2, 4, 1, P["warm"])
    return c.im


def build_garden_arch_winter() -> Image.Image:
    c = Canvas(46, 25)
    for lx in (3, 39):
        c.rect(lx, 6, 4, 18, hex_rgba("#4a2918"))
        c.rect(lx + 1, 6, 2, 17, hex_rgba("#9f693d"))
        c.rect(lx + 1, 6, 1, 16, hex_rgba("#d19b60"))
        c.rect(lx - 1, 22, 6, 3, hex_rgba("#52311c"))
        c.rect(lx, 22, 4, 2, hex_rgba("#c5925d"))
    c.rect(0, 3, 46, 5, hex_rgba("#4a2918"))
    c.rect(1, 4, 44, 3, hex_rgba("#a86e40"))
    c.rect(1, 4, 44, 1, hex_rgba("#dfa96c"))
    for gx in range(9, 36, 6):
        c.rect(gx, 8, 1, 3, hex_rgba("#6e4124"))
    # Frosted evergreen pine vines + winter red berries
    for vx, vy, w in ((4, 3, 10), (16, 2, 14), (32, 3, 10), (3, 9, 4), (39, 9, 4)):
        c.rect(vx, vy + 1, w, 3, P["pineDark"])
        c.rect(vx + 1, vy, max(2, w - 2), 3, P["pineMid"])
        c.rect(vx + 2, vy, max(1, w // 2), 1, P["pineLit"])
    # Plump snow pillow resting across top pergola beam
    c.snow_scallop_band(1, 45, 1, 3, seed=0.8)
    for bx, by in ((8, 5), (19, 4), (28, 5), (37, 4), (4, 11), (40, 12)):
        c.rect(bx, by, 2, 2, P["berry"])
        c.rect(bx, by, 1, 1, P["berryHi"])
    # 3 warm string bulbs matching GARDEN_ARCH.y - 15
    for bx in (13, 23, 33):
        c.rect(bx, 8, 1, 1, hex_rgba("#52321e"))
        c.rect(bx - 1, 9, 3, 2, hex_rgba("#ffe394"))
        c.rect(bx, 9, 1, 1, hex_rgba("#fffaf0"))
    return c.im
