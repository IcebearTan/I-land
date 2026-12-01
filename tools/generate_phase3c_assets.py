"""Generate & preview Phase 3C Winter Main Island sprites & full Day/Night composites.

Usage:
  python tools/generate_phase3c_assets.py            # Preview board ONLY (no frontend/public writes)
  python tools/generate_phase3c_assets.py --write    # Write approved PNGs into frontend/public/art-v2/winter/
"""
from __future__ import annotations

import argparse
import os
import math
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont

from phase3c_winter_buildings import (
    build_cottage_winter,
    build_garden_arch_winter,
    build_lighthouse_winter,
)
from phase3c_winter_foliage import (
    build_ancient_oak_canopy_winter,
    build_ancient_oak_trunk_winter,
    build_bench_winter,
    build_lantern_winter,
    build_mailbox_winter,
    build_oak_canopy_winter,
    build_olive_canopy_winter,
)

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "frontend" / "public" / "art-v2"
WINTER_DIR = ART_DIR / "winter"
ARTIFACT_BOARD = Path(
    "/mnt/c/Users/61494/.gemini/antigravity/brain/f139a10a-85ec-4e4a-99de-e33e14e1f5bb/phase3c_winter_island_preview_board.png"
    if os.name != "nt"
    else r"C:\Users\61494\.gemini\antigravity\brain\f139a10a-85ec-4e4a-99de-e33e14e1f5bb\phase3c_winter_island_preview_board.png"
)
ARCHIVE_BOARD = REPO_ROOT / "docs" / "art-previews" / "phase3-winter-christmas" / "3c-winter-island-overhaul.png"

FORBIDDEN_RGB = {(0, 0, 0), (74, 59, 85)}

SPRITE_SPECS = [
    ("ancient-oak-trunk-winter.png", "古橡树积雪树干 (132x124)", build_ancient_oak_trunk_winter),
    ("ancient-oak-canopy-winter.png", "古橡树厚雪树冠 (132x124)", build_ancient_oak_canopy_winter),
    ("oak-canopy-winter.png", "覆雪橡树冠 (64x72)", build_oak_canopy_winter),
    ("olive-canopy-winter.png", "霜雪橄榄树冠 (64x72)", build_olive_canopy_winter),
    ("cottage-winter.png", "覆雪星光小屋 (136x134)", build_cottage_winter),
    ("lighthouse-winter.png", "覆雪灯语灯塔 (56x116)", build_lighthouse_winter),
    ("garden-arch-winter.png", "冬日松枝花棚 (46x25)", build_garden_arch_winter),
    ("mailbox-winter.png", "积雪小屋信箱 (24x32)", build_mailbox_winter),
    ("bench-winter.png", "落雪观海长椅 (46x28)", build_bench_winter),
    ("lantern-winter.png", "雪帽暖光路灯 (16x42)", build_lantern_winter),
]

# Exact Main Island world geometry mirrored from island.ts & islandTerrain.ts
W, H, CX, CY, RX, RY = 640, 480, 320, 236, 252, 167
HOME = (266, 230)
TOWER = (471, 253)
MAIL = (316, 244)
ANCIENT = (382, 182)
GARDEN_ARCH = (168, 251)
LAMPS = [(343, 354), (307, 269), (443, 281)]
ISLAND_TREES = [
    (139, 194, "olive"), (155, 151, "oak"), (184, 128, "oak"), (224, 121, "oak"),
    (265, 106, "oak"), (305, 111, "olive"), (346, 105, "oak"), (384, 119, "oak"),
    (446, 146, "oak"), (106, 229, "oak"), (112, 263, "olive"), (172, 206, "oak"),
    (456, 204, "oak"), (526, 256, "oak"), (508, 204, "olive"), (208, 354, "oak"),
    (123, 321, "oak"), (520, 301, "oak"),
]
ISLAND_PATHS = [
    [(320, 384), (320, 303), (285, 272), (266, 245), (266, 226)],
    [(285, 272), (379, 271), (424, 280), (471, 268), (471, 252)],
    [(281, 271), (234, 276), (208, 280)],
    [(373, 271), (385, 313), (422, 341)],
]
BAYER4 = (0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5)


def validate_sprite(name: str, im: Image.Image) -> None:
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a not in (0, 255):
                raise ValueError(f"{name} ({x},{y}) non-binary alpha={a}")
            if a == 255 and (r, g, b) in FORBIDDEN_RGB:
                raise ValueError(f"{name} ({x},{y}) forbidden color={(r, g, b)}")


def _hash2(x: int, y: int) -> float:
    n = math.sin(x * 127.1 + y * 311.7) * 43758.5453123
    return n - math.floor(n)


def _snoise(x: float, y: float, scale: float, seed: int) -> float:
    sx, sy = x / scale, y / scale
    ix, iy = math.floor(sx), math.floor(sy)
    fx, fy = sx - ix, sy - iy
    ux, uy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = _hash2(ix + seed * 17, iy + seed * 31)
    b = _hash2(ix + 1 + seed * 17, iy + seed * 31)
    c = _hash2(ix + seed * 17, iy + 1 + seed * 31)
    d = _hash2(ix + 1 + seed * 17, iy + 1 + seed * 31)
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy


def _coast(angle: float) -> float:
    return 1.0 + math.sin(angle * 3 + 0.5) * 0.045 + math.sin(angle * 7 - 0.8) * 0.025 + math.cos(angle * 11) * 0.012


def _path_dist(x: float, y: float) -> float:
    best = 999.0
    for path in ISLAND_PATHS:
        for i in range(len(path) - 1):
            ax, ay = path[i]
            bx, by = path[i + 1]
            dx, dy = bx - ax, by - ay
            t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
            d = math.hypot(x - ax - dx * t, y - ay - dy * t)
            if d < best:
                best = d
    return best


def paint_winter_terrain() -> Image.Image:
    """Render 640x480 4x4 Bayer winter snow terrain, frosty shore, crisp ice-teal sea & zones."""
    im = Image.new("RGBA", (W, H), (34, 68, 106, 255))
    px = im.load()

    sea_abyss, sea_deep, sea_mid = (34, 68, 106), (46, 86, 128), (64, 110, 152)
    sea_shoal, sea_shallow, sea_rim = (90, 142, 180), (124, 176, 206), (180, 218, 234)
    sand_wet, sand_mid, sand_warm, sand_hi = (164, 170, 174), (196, 194, 186), (222, 218, 206), (242, 240, 232)
    snow_rim, snow_shade, snow_cool, snow_base, snow_sun = (
        (164, 190, 216), (191, 213, 232), (217, 232, 244), (238, 244, 250), (252, 250, 245)
    )
    path_edge, path_mid, path_worn, path_hi = (176, 156, 130), (206, 186, 156), (224, 206, 178), (238, 224, 200)

    for y in range(H):
        dy = (y - CY) / RY
        for x in range(W):
            dx = (x - CX) / RX
            angle = math.atan2(dy, dx)
            d = math.hypot(dx, dy) / _coast(angle)
            bayer = (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16.0
            n_macro = _snoise(x, y, 28, 1)
            n_mid = _snoise(x, y, 12, 2)
            n_fine = _snoise(x, y, 5.5, 3)
            edge = 0.838 + math.sin(x * 0.068 + y * 0.028) * 0.008 + (n_mid - 0.5) * 0.018

            if d < edge:
                north_cool = max(0.0, (192 - y) / 170.0) * 0.16
                tone = n_macro * 0.60 + n_mid * 0.32 + n_fine * 0.08 - north_cool
                if tone < 0.28 + (bayer - 0.5) * 0.09:
                    rgb = snow_shade
                elif tone < 0.54 + (bayer - 0.5) * 0.10:
                    rgb = snow_cool
                elif tone < 0.78 + (bayer - 0.5) * 0.10:
                    rgb = snow_base
                else:
                    rgb = snow_sun
                if d > edge - 0.016:
                    rgb = snow_rim if (d > edge - 0.008 or bayer > 0.62) else snow_shade
            elif d < edge + 0.012:
                t = (d - edge) / 0.012
                rgb = snow_rim if bayer > t else sand_hi
            elif d < 0.966:
                ripple = math.sin((x * 0.15 + y * 0.21) + n_mid * 2.8) * 0.5 + 0.5
                sval = ripple * 0.55 + n_fine * 0.45
                if d > 0.936:
                    rgb = sand_mid if bayer < (d - 0.936) / 0.030 else sand_warm
                elif sval > 0.64 + (bayer - 0.5) * 0.16:
                    rgb = sand_hi
                elif sval < 0.26 + (bayer - 0.5) * 0.14:
                    rgb = sand_mid
                else:
                    rgb = sand_warm
            elif d < 0.999:
                rgb = sand_wet if bayer < ((d - 0.966) / 0.033) * 0.82 else sand_mid
            else:
                sd = d + (n_macro - 0.5) * 0.042 + math.sin(angle * 4 - 0.6) * 0.018
                if sd < 1.015:
                    rgb = sea_rim if bayer < 0.74 else sea_shallow
                elif sd < 1.062:
                    rgb = sea_shoal if bayer < (sd - 1.015) / 0.047 else sea_shallow
                elif sd < 1.135:
                    rgb = sea_mid if bayer < (sd - 1.062) / 0.073 else sea_shoal
                elif sd < 1.245:
                    rgb = sea_deep if bayer < (sd - 1.135) / 0.11 else sea_mid
                else:
                    rgb = sea_abyss if bayer < min(1.0, (sd - 1.245) / 0.18) * 0.72 else sea_deep

            # Swept warm footpath with powdery snow edges
            if d < 0.955:
                pd = _path_dist(x, y) + (n_mid - 0.5) * 1.6 + (n_fine - 0.5) * 0.9
                if pd < 8.4:
                    wear = n_mid * 0.6 + n_fine * 0.4
                    if pd < 3.4:
                        rgb = path_hi if (wear > 0.62 and bayer > 0.42) else path_worn
                    elif pd < 6.0:
                        t = (pd - 3.4) / 2.6
                        rgb = path_worn if bayer > t + (wear - 0.5) * 0.25 else path_mid
                    elif pd < 7.5:
                        rgb = path_edge if bayer < ((pd - 6.0) / 1.5) * 0.75 else path_mid
                    elif bayer > (pd - 7.5) / 0.9:
                        rgb = snow_cool
            px[x, y] = (*rgb, 255)

    dr = ImageDraw.Draw(im)
    # Winter sunlit sea shimmer & frosty shoreline wave
    for i in range(420):
        sx = int(_hash2(i, 4) * W)
        sy = int(_hash2(i, 8) * H)
        dx, dy = (sx - CX) / RX, (sy - CY) / RY
        d = math.hypot(dx, dy) / _coast(math.atan2(dy, dx))
        if d > 1.06 and i % 5 == 0:
            col = (255, 243, 210, 255) if i % 15 == 0 else ((184, 224, 240, 255) if d < 1.16 else (120, 174, 206, 255))
            dr.rectangle((sx, sy, sx + 4 + (i % 5), sy), fill=col)
        elif d < 0.80 and _path_dist(sx, sy) > 13:
            if i % 19 == 0:
                # Subtle snowdrift sparkle shadow + crest
                dr.rectangle((sx, sy + 1, sx + 4, sy + 1), fill=(182, 206, 228, 255))
                dr.rectangle((sx + 1, sy, sx + 3, sy), fill=(252, 251, 246, 255))
            elif i % 41 == 0:
                # Tiny winter holly sprig + red berry peeking through snow
                dr.rectangle((sx, sy, sx + 2, sy + 1), fill=(46, 86, 72, 255))
                dr.rectangle((sx + 1, sy, sx + 1, sy), fill=(217, 72, 72, 255))

    # Swept cottage courtyard + winter garden + cozy tartan picnic corner + frosted dock
    dr.rectangle((219, 229, 313, 256), fill=(198, 204, 210, 255))
    dr.rectangle((223, 232, 309, 253), fill=(224, 220, 210, 255))
    dr.rectangle((HOME[0] - 12, HOME[1] + 2, HOME[0] + 12, HOME[1] + 8), fill=(168, 72, 64, 255))
    # Garden base & frosted timber beds
    dr.rectangle((129, 246, 204, 309), fill=(210, 224, 238, 255))
    dr.rectangle((135, 254, 199, 303), fill=(224, 226, 224, 255))
    for bx, by in ((148, 265), (168, 265), (188, 265), (148, 289), (168, 289), (188, 289)):
        dr.rectangle((bx - 9, by - 7, bx + 8, by + 6), fill=(86, 51, 27, 255))
        dr.rectangle((bx - 8, by - 6, bx + 7, by + 5), fill=(208, 166, 114, 255))
        dr.rectangle((bx - 7, by - 5, bx + 6, by + 3), fill=(88, 56, 38, 255))
        dr.rectangle((bx - 8, by - 6, bx + 7, by - 6), fill=(244, 248, 252, 255))
    # Winter wool tartan picnic throw (353..400, 295..324) + wicker basket + cocoa mugs
    for fx in range(353, 399, 3):
        dr.rectangle((fx, 293, fx, 294), fill=(245, 235, 214, 255))
        dr.rectangle((fx, 325, fx, 326), fill=(245, 235, 214, 255))
    dr.rectangle((353, 295, 400, 324), fill=(168, 52, 54, 255))
    for gy in range(4):
        for gx in range(7):
            rx0, ry0 = 355 + gx * 6, 297 + gy * 6
            col = (40, 84, 62, 255) if (gx + gy) % 2 == 0 else (238, 224, 196, 255)
            dr.rectangle((rx0, ry0, rx0 + 4, ry0 + 4), fill=col)
    # Wicker picnic basket + snow dusting & steaming cocoa mugs
    dr.rectangle((360, 300, 373, 308), fill=(94, 57, 32, 255))
    dr.rectangle((361, 301, 372, 307), fill=(199, 146, 88, 255))
    dr.rectangle((362, 300, 371, 301), fill=(244, 248, 252, 255))
    dr.rectangle((379, 303, 387, 308), fill=(255, 250, 240, 255))
    dr.rectangle((381, 305, 385, 306), fill=(194, 118, 66, 255))
    for cx0 in (381, 391):
        dr.rectangle((cx0, 312, cx0 + 4, 315), fill=(255, 250, 240, 255))
        dr.rectangle((cx0 + 1, 313, cx0 + 3, 314), fill=(116, 68, 42, 255))
    # Frosted wooden dock + snow-capped mooring posts
    for yy in range(361, 439, 5):
        dr.rectangle((302, yy, 337, yy + 4), fill=(89, 54, 30, 255))
        dr.rectangle((303, yy, 336, yy + 3), fill=(184, 152, 116, 255))
        dr.rectangle((303, yy, 336, yy), fill=(232, 238, 244, 255))
    for px0 in (300, 336):
        for py0 in (364, 398, 430):
            dr.rectangle((px0, py0, px0 + 4, py0 + 11), fill=(74, 43, 24, 255))
            dr.rectangle((px0 + 1, py0 + 1, px0 + 3, py0 + 10), fill=(163, 110, 66, 255))
            dr.rectangle((px0, py0 - 1, px0 + 4, py0 + 1), fill=(244, 248, 252, 255))
    # Snow-capped coastal rocks
    for rx0, ry0, big in ((98, 296, True), (514, 306, True), (228, 374, True), (404, 378, True), (486, 338, True)):
        rrx, rry = (8, 4) if big else (5, 3)
        dr.rectangle((rx0 - rrx, ry0 - rry + 2, rx0 + rrx, ry0 + rry), fill=(112, 114, 116, 255))
        dr.rectangle((rx0 - rrx + 1, ry0 - rry + 1, rx0 + rrx - 1, ry0 + rry - 1), fill=(166, 168, 166, 255))
        dr.rectangle((rx0 - rrx + 2, ry0 - rry, rx0 + rrx - 2, ry0 - 1), fill=(244, 248, 252, 255))
    return im


def compose_winter_island(sprites: dict[str, Image.Image], night: bool) -> Image.Image:
    base = paint_winter_terrain()
    draw_list: list[tuple[float, int, int, Image.Image]] = []

    def add_shadow(cx: int, cy: int, w: int, h: int, alpha: int = 66) -> None:
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse((cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2), fill=(98, 132, 168, alpha))
        draw_list.append((1.0, 0, 0, sh))

    def place(im: Image.Image, x: int, y: int, depth: float, ox: float = 0.5, oy: float = 1.0) -> None:
        draw_list.append((depth, int(round(x - im.width * ox)), int(round(y - im.height * oy)), im))

    # Grounded shadows + Winter Cottage, Lighthouse, Garden Arch, Props
    add_shadow(HOME[0] + 4, HOME[1] + 1, 116, 12, 74)
    place(sprites["cottage-winter.png"], HOME[0], HOME[1], HOME[1], 0.5, 122 / 134)
    place(sprites["garden-arch-winter.png"], GARDEN_ARCH[0], GARDEN_ARCH[1], GARDEN_ARCH[1], 0.5, 1.0)
    add_shadow(TOWER[0] + 4, TOWER[1] + 1, 50, 10, 74)
    place(sprites["lighthouse-winter.png"], TOWER[0], TOWER[1], TOWER[1], 0.5, 108 / 116)
    add_shadow(MAIL[0] + 2, MAIL[1] + 1, 20, 6, 68)
    place(sprites["mailbox-winter.png"], MAIL[0], MAIL[1], MAIL[1])
    add_shadow(398 + 3, 242, 42, 8, 68)
    place(sprites["bench-winter.png"], 398, 241, 241)
    for lx, ly in LAMPS:
        add_shadow(lx + 2, ly + 1, 14, 5, 68)
        place(sprites["lantern-winter.png"], lx, ly, ly)

    # Winter Ancient Oak (grounded snow shadow + trunk + snow canopy)
    add_shadow(ANCIENT[0] + 2, ANCIENT[1] - 1, 124, 38, 62)
    place(sprites["ancient-oak-trunk-winter.png"], ANCIENT[0], ANCIENT[1], ANCIENT[1], 0.5, 114 / 124)
    place(sprites["ancient-oak-canopy-winter.png"], ANCIENT[0], ANCIENT[1] - 48, ANCIENT[1] + 22, 0.5, 66 / 124)

    # All 18 regular oak & olive winter trees
    oak_trunk = Image.open(ART_DIR / "trees" / "oak-trunk.png").convert("RGBA")
    olive_trunk = Image.open(ART_DIR / "trees" / "olive-trunk.png").convert("RGBA")
    for tx, ty, kind in ISLAND_TREES:
        add_shadow(tx + 4, ty + 1, 38, 10, 62)
        trunk = oak_trunk if kind == "oak" else olive_trunk
        canopy = sprites["oak-canopy-winter.png" if kind == "oak" else "olive-canopy-winter.png"]
        place(trunk, tx, ty, ty, 0.5, 67 / 72)
        place(canopy, tx, ty - 23, ty + 14, 0.5, 44 / 72)

    # Bear & Yearning strolling in their 3A Winter coats near cottage!
    for fn, px0, py0 in (("bear-winter.png", 292, 268), ("her-winter.png", 312, 270)):
        p = ART_DIR / "characters" / fn
        if p.exists():
            add_shadow(px0, py0 - 1, 12, 4, 68)
            place(Image.open(p).convert("RGBA"), px0, py0, py0, 0.5, 29 / 32)

    draw_list.sort(key=lambda item: item[0])
    for _, x, y, im in draw_list:
        base.alpha_composite(im, (x, y))

    # Daytime warm winter sunlight wash OR Cozy Starry Winter Night lighting
    if not night:
        sun = Image.new("RGB", (W, H), (0, 0, 0))
        spx = sun.load()
        for yy in range(H):
            for xx in range(W):
                f = max(0.0, 1.0 - math.hypot(xx + 40, yy + 30) / 520.0) ** 1.35
                spx[xx, yy] = (int(28 * f), int(20 * f), int(8 * f))
        lit = ImageChops.add(base.convert("RGB"), sun).convert("RGBA")
    else:
        tint = Image.new("RGB", (W, H), (104, 116, 170))
        dark = ImageChops.multiply(base.convert("RGB"), tint)
        glow_lamps = (
            (HOME[0], HOME[1] - 18, 78, (132, 92, 42)),
            (HOME[0], HOME[1] - 68, 48, (112, 82, 40)),
            (TOWER[0], TOWER[1] - 84, 64, (150, 124, 60)),
            (ANCIENT[0], ANCIENT[1] - 32, 74, (96, 74, 38)),
            (343, 326, 52, (118, 86, 38)),
            (307, 242, 52, (118, 86, 38)),
            (443, 254, 52, (118, 86, 38)),
            (GARDEN_ARCH[0], GARDEN_ARCH[1] - 12, 38, (92, 68, 34)),
        )
        glow = Image.new("RGB", (W, H), (0, 0, 0))
        gpx = glow.load()
        for gx, gy, rad, rgb in glow_lamps:
            x_min, x_max = max(0, gx - rad), min(W, gx + rad + 1)
            y_min, y_max = max(0, gy - rad), min(H, gy + rad + 1)
            for yy in range(y_min, y_max):
                dy = (yy - gy) / (rad * 0.78)
                for xx in range(x_min, x_max):
                    dist = math.hypot((xx - gx) / rad, dy)
                    if dist >= 1.0:
                        continue
                    f = (1.0 - dist) ** 1.85
                    r0, g0, b0 = gpx[xx, yy]
                    gpx[xx, yy] = (
                        min(255, r0 + int(rgb[0] * f)),
                        min(255, g0 + int(rgb[1] * f)),
                        min(255, b0 + int(rgb[2] * f)),
                    )
        lit = ImageChops.add(dark, glow).convert("RGBA")
        # Crisp night emissive windows on cottage & lighthouse
        nd = ImageDraw.Draw(lit)
        for wx, wy, ww, wh in ((HOME[0] - 39, HOME[1] - 29, 12, 12), (HOME[0] + 27, HOME[1] - 29, 12, 12), (HOME[0] - 13, HOME[1] - 77, 26, 14)):
            nd.rectangle((wx, wy, wx + ww - 1, wy + wh - 1), fill=(255, 222, 142, 255))
        nd.rectangle((TOWER[0] - 7, TOWER[1] - 91, TOWER[0] + 6, TOWER[1] - 77), fill=(255, 232, 158, 255))

    # Gentle dual-depth pixel snowfall overlay!
    sd = ImageDraw.Draw(lit)
    for i in range(95):
        fx = int(_hash2(i, 211) * (W - 4))
        fy = int(_hash2(i, 223) * (H - 4))
        near = i % 4 == 0
        # Warm golden kiss on snowflakes floating near cottage/lamps at night
        warm_kiss = night and (
            math.hypot(fx - HOME[0], fy - (HOME[1] - 24)) < 58
            or math.hypot(fx - TOWER[0], fy - (TOWER[1] - 80)) < 48
            or any(math.hypot(fx - lx, fy - (ly - 26)) < 36 for lx, ly in LAMPS)
        )
        col = (255, 242, 206, 255) if warm_kiss else ((252, 251, 248, 255) if near else (218, 234, 248, 255))
        if near:
            sd.rectangle((fx, fy, fx + 1, fy + 1), fill=col)
        else:
            sd.point((fx, fy), fill=col)
    return lit


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        REPO_ROOT / "frontend" / "public" / "fonts" / "ark-pixel-12px-proportional-zh_cn.ttf",
        Path("/mnt/c/Windows/Fonts/msyh.ttc"),
        Path(r"C:\Windows\Fonts\msyh.ttc"),
    ]
    for p in candidates:
        if p.exists():
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def render_preview_board(sprites: dict[str, Image.Image]) -> None:
    font_title, font_sub, font_lbl = load_font(20), load_font(14), load_font(12)
    bw, bh = 1360, 1140
    board = Image.new("RGBA", (bw, bh), (38, 28, 24, 255))
    dr = ImageDraw.Draw(board)

    dr.rectangle((16, 14, bw - 16, 60), fill=(62, 42, 32, 255), outline=(186, 137, 53, 255), width=2)
    dr.text((30, 24), "I-land 阶段 3C 美术预览板 · 凛冬初雪主岛大换肤（10 件覆雪精灵 + 昼/夜全岛实景 + 微雪氛围）", fill=(253, 246, 233, 255), font=font_title)

    # Top: 10 sprite cards in 2 rows x 5 cols (integer zoom fitting cleanly inside each card)
    cw, ch, gap = 254, 252, 12
    x0, y0 = 20, 74
    for idx, (fn, label, _) in enumerate(SPRITE_SPECS):
        r, c = divmod(idx, 5)
        cx, cy = x0 + c * (cw + gap), y0 + r * (ch + gap)
        dr.rectangle((cx, cy, cx + cw, cy + ch), fill=(214, 229, 242, 255), outline=(110, 69, 41, 255), width=2)
        im = sprites[fn]
        max_w, max_h = cw - 16, ch - 42
        scale = 1
        for s in (4, 3, 2, 1):
            if im.width * s <= max_w and im.height * s <= max_h:
                scale = s
                break
        zoom = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
        px0 = cx + (cw - zoom.width) // 2
        py0 = cy + 8 + ((ch - 38) - zoom.height) // 2
        board.alpha_composite(zoom, (px0, py0))
        dr.rectangle((cx + 2, cy + ch - 28, cx + cw - 2, cy + ch - 2), fill=(62, 42, 32, 255))
        dr.text((cx + 8, cy + ch - 22), f"{label} ({scale}x)", fill=(253, 246, 233, 255), font=font_lbl)

    # Bottom: Full 640x480 Daytime & Cozy Starry Night Winter Main Island
    day_img = compose_winter_island(sprites, night=False)
    night_img = compose_winter_island(sprites, night=True)
    y_map = 626
    for rx, title, img in (
        (24, "主岛实景 · 凛冬暖阳白昼（4x4 Bayer 粉雪地 + 冰海暖阳 + 18棵雪树/雪古树 + 微雪）", day_img),
        (696, "主岛实景 · 凛冬星夜灯火（蓝靛雪夜 + 暖窗/灯塔/古树星灯 + 暖光染雪）", night_img),
    ):
        dr.rectangle((rx - 2, y_map - 28, rx + 642, y_map + 482), fill=(62, 42, 32, 255), outline=(186, 137, 53, 255), width=2)
        dr.text((rx + 8, y_map - 22), title, fill=(255, 242, 184, 255), font=font_sub)
        board.alpha_composite(img, (rx, y_map))

    ARTIFACT_BOARD.parent.mkdir(parents=True, exist_ok=True)
    ARCHIVE_BOARD.parent.mkdir(parents=True, exist_ok=True)
    board.save(ARTIFACT_BOARD)
    board.save(ARCHIVE_BOARD)
    print(f"PREVIEW_SAVED: {ARTIFACT_BOARD}")
    print(f"ARCHIVE_SAVED: {ARCHIVE_BOARD}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true", help="Write approved PNGs into frontend/public/art-v2/winter/")
    args = parser.parse_args()

    sprites: dict[str, Image.Image] = {}
    for fn, _, builder in SPRITE_SPECS:
        im = builder()
        validate_sprite(fn, im)
        sprites[fn] = im

    render_preview_board(sprites)

    if args.write:
        WINTER_DIR.mkdir(parents=True, exist_ok=True)
        for fn, im in sprites.items():
            im.save(WINTER_DIR / fn)
        print(f"WROTE_{len(sprites)}_WINTER_SPRITES_TO: {WINTER_DIR}")


if __name__ == "__main__":
    main()
