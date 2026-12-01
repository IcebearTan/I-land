"""Phase 3C winter foliage & prop sprite builders (derived from Tier-S base PNGs).

Preserves 100% of the exact silhouette, trunk alignment, and 16-bit Stardew craft
of the original Tier-S trees & props while transforming them into cozy sunlit
winter snow-blanketed sprites (pure binary alpha, 0 #000000, 0 #4a3b55).
"""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "frontend" / "public" / "art-v2"

# Master winter snow ramp (warm sunlit ivory -> powder -> sky-cool -> periwinkle shade)
SNOW_HI = (252, 250, 244)      # #fcfaf4 sunlit snow crest
SNOW_LIT = (238, 245, 252)     # #eef5fc soft powder
SNOW_MID = (209, 227, 242)     # #d1e3f2 cool snow mid
SNOW_SHADE = (164, 191, 218)   # #a4bfda snow pillow under-curve
SNOW_RIM = (106, 138, 168)     # #6a8aa8 soft winter snow outline

# Winter evergreen foliage ramps (deep cool spruce-oak & frosty silver-sage olive)
OAK_WINTER_RAMP = [
    (25, 48, 46),     # deep spruce shadow
    (36, 68, 60),     # dark winter pine-oak
    (52, 94, 80),     # mid winter oak
    (74, 122, 102),   # sunlit frosted oak
    (106, 152, 130),  # frost-tipped leaf
]

OLIVE_WINTER_RAMP = [
    (34, 52, 54),     # deep frosty sage shadow
    (50, 74, 73),     # dark winter olive
    (74, 104, 99),    # mid frosty olive
    (106, 138, 129),  # sunlit silver-sage
    (144, 174, 164),  # frosted silver tip
]


def _luma(rgb: tuple[int, int, int]) -> float:
    return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255.0


def _is_foliage(r: int, g: int, b: int) -> bool:
    # Greenish leaves vs warm reddish-brown bark
    return g >= r - 6 and g >= b + 4


def _is_bark(r: int, g: int, b: int) -> bool:
    return r > g + 8 and r > b + 12


def _quantize_ramp(t: float, ramp: list[tuple[int, int, int]]) -> tuple[int, int, int]:
    idx = max(0, min(len(ramp) - 1, int(round(t * (len(ramp) - 1)))))
    return ramp[idx]


def _snow_blanket_canopy(
    src_path: Path,
    ramp: list[tuple[int, int, int]],
    snow_thresh: float,
    top_cap_depth: int,
    snow_luma_min: float,
    snow_luma_max: float,
) -> Image.Image:
    im = Image.open(src_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    # 1. Classify foliage pixels & compute distance from exposed top edge
    foliage = [[False] * w for _ in range(h)]
    luma_grid = [[0.0] * w for _ in range(h)]
    top_dist = [[99] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            luma_grid[y][x] = _luma((r, g, b))
            if _is_foliage(r, g, b):
                foliage[y][x] = True

    for x in range(w):
        dist = 99
        for y in range(h):
            if px[x, y][3] == 255:
                dist = 0 if (y == 0 or px[x, y - 1][3] == 0) else min(99, dist + 1)
                top_dist[y][x] = dist
            else:
                dist = 99

    # 2. Build raw snow affinity field: upper-left sunlit lobe domes + outer top rim
    raw_score = [[0.0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if not foliage[y][x]:
                continue
            lum = luma_grid[y][x]
            norm_lum = max(0.0, min(1.0, (lum - snow_luma_min) / max(0.05, snow_luma_max - snow_luma_min)))
            # Top-edge bonus + gentle vertical falloff (upper clusters hold thicker snow)
            td = top_dist[y][x]
            top_bonus = max(0.0, 1.0 - td / max(1, top_cap_depth)) * 0.72
            vert_bias = max(0.0, 1.0 - (y / max(1, h)) * 0.55) * 0.20
            # Subtle organic scallop wave so snow drifts curve naturally
            scallop = math.sin(x * 0.38 + y * 0.14) * 0.06
            raw_score[y][x] = norm_lum * 0.88 + top_bonus + vert_bias + scallop

    # 3. Smooth the snow affinity field (3x3 box filter x2) for cohesive pillowy drifts
    smooth = raw_score
    for _ in range(2):
        nxt = [[0.0] * w for _ in range(h)]
        for y in range(h):
            for x in range(w):
                if not foliage[y][x]:
                    continue
                acc, cnt = 0.0, 0
                for dy in (-1, 0, 1):
                    ny = y + dy
                    if 0 <= ny < h:
                        for dx in (-1, 0, 1):
                            nx = x + dx
                            if 0 <= nx < w and foliage[ny][nx]:
                                acc += smooth[ny][nx]
                                cnt += 1
                nxt[y][x] = acc / max(1, cnt)
        smooth = nxt

    snow = [[foliage[y][x] and smooth[y][x] >= snow_thresh for x in range(w)] for y in range(h)]

    # Remove single isolated 1px snow specks to keep drifts crisp & pillowy
    clean_snow = [row[:] for row in snow]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if snow[y][x]:
                nbrs = int(snow[y - 1][x]) + int(snow[y + 1][x]) + int(snow[y][x - 1]) + int(snow[y][x + 1])
                if nbrs <= 1:
                    clean_snow[y][x] = False
    snow = clean_snow

    # 4. Paint final binary-alpha winter canopy
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            if _is_bark(r, g, b):
                # Keep warm oak boughs; add crisp 1px frost highlight if directly facing top
                if y > 0 and (px[x, y - 1][3] == 0 or snow[y - 1][x]):
                    opx[x, y] = (*SNOW_MID, 255)
                else:
                    opx[x, y] = (r, g, b, 255)
                continue

            if snow[y][x]:
                above_empty = y == 0 or px[x, y - 1][3] == 0
                left_empty = x == 0 or px[x - 1, y][3] == 0
                below_snow = y + 1 < h and snow[y + 1][x]
                below2_snow = y + 2 < h and snow[y + 2][x]
                right_snow = x + 1 < w and snow[y][x + 1]
                s_val = smooth[y][x]

                if above_empty and top_dist[y][x] == 0:
                    # Sunlit outer snow outline (soft sky-slate on right, crisp light on left)
                    col = SNOW_LIT if (x < w * 0.62 or left_empty) else SNOW_RIM
                elif not below_snow:
                    # Overhanging pillow bottom lip
                    col = SNOW_SHADE
                elif not below2_snow or (not right_snow and x > w * 0.55):
                    col = SNOW_MID
                elif s_val > snow_thresh + 0.26 or (top_dist[y][x] <= 2 and x < w * 0.68):
                    col = SNOW_HI
                elif s_val > snow_thresh + 0.11:
                    col = SNOW_LIT
                else:
                    col = SNOW_MID
                opx[x, y] = (*col, 255)
            else:
                # Winter evergreen foliage with crisp cast shadow directly below snow overhangs
                above_snow = y > 0 and snow[y - 1][x]
                lum = luma_grid[y][x]
                norm = max(0.0, min(1.0, (lum - 0.14) / 0.44))
                if above_snow:
                    col = ramp[0]
                else:
                    col = _quantize_ramp(norm, ramp)
                opx[x, y] = (*col, 255)

    return out


def build_ancient_oak_canopy_winter() -> Image.Image:
    return _snow_blanket_canopy(
        ART_DIR / "ancient-oak-canopy.png",
        OAK_WINTER_RAMP,
        snow_thresh=0.58,
        top_cap_depth=8,
        snow_luma_min=0.20,
        snow_luma_max=0.62,
    )


def build_oak_canopy_winter() -> Image.Image:
    return _snow_blanket_canopy(
        ART_DIR / "trees" / "oak-canopy.png",
        OAK_WINTER_RAMP,
        snow_thresh=0.58,
        top_cap_depth=7,
        snow_luma_min=0.20,
        snow_luma_max=0.62,
    )


def build_olive_canopy_winter() -> Image.Image:
    return _snow_blanket_canopy(
        ART_DIR / "trees" / "olive-canopy.png",
        OLIVE_WINTER_RAMP,
        snow_thresh=0.62,
        top_cap_depth=6,
        snow_luma_min=0.24,
        snow_luma_max=0.68,
    )


def build_ancient_oak_trunk_winter() -> Image.Image:
    """Transform mossy root pillows into powdery winter snowdrifts & add snow along upper boughs."""
    im = Image.open(ART_DIR / "ancient-oak-trunk.png").convert("RGBA")
    w, h = im.size
    px = im.load()
    out = im.copy()
    opx = out.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            # Mossy green pillows around the roots -> soft layered winter snowdrifts
            if _is_foliage(r, g, b):
                lum = _luma((r, g, b))
                below_empty = y + 1 >= h or px[x, y + 1][3] == 0
                above_empty = y == 0 or px[x, y - 1][3] == 0
                if below_empty:
                    col = SNOW_RIM
                elif above_empty and lum > 0.34:
                    col = SNOW_HI
                elif lum > 0.45:
                    col = SNOW_HI
                elif lum > 0.34:
                    col = SNOW_LIT
                elif lum > 0.25:
                    col = SNOW_MID
                else:
                    col = SNOW_SHADE
                opx[x, y] = (*col, 255)
            # Upper bare oak boughs & root tops catching a thin dusting of snow
            elif _is_bark(r, g, b) and y > 48 and y < 106:
                if px[x, y - 1][3] == 0 and (x < 96):
                    # Gentle 1-2px snow dusting resting along top edges of horizontal limbs
                    above_open = y >= 2 and px[x, y - 2][3] == 0
                    if above_open and (x % 9 not in (0, 8)):
                        opx[x, y - 1] = (*SNOW_LIT, 255)
                        if y >= 55 and y < 82 and (x % 4 != 0):
                            opx[x, y] = (*SNOW_SHADE, 255)
    return out


def _apply_snow_cap(src_path: Path, cap_spans: list[tuple[int, int, int, int]]) -> Image.Image:
    """Stamp crisp sculpted 4-tone winter snow pillows onto a prop PNG.

    cap_spans: list of (x0, x1_excl, y_top, thickness) snow pillows.
    """
    im = Image.open(src_path).convert("RGBA")
    out = im.copy()
    opx = out.load()
    w, h = out.size
    for x0, x1, y_top, thick in cap_spans:
        for x in range(max(0, x0), min(w, x1)):
            edge = (x == x0) or (x == x1 - 1)
            local_h = max(1, thick - (1 if edge else 0))
            start_y = y_top + (1 if edge and thick >= 3 else 0)
            for dy in range(local_h):
                yy = start_y + dy
                if not (0 <= yy < h):
                    continue
                if dy == 0:
                    col = SNOW_HI if x < (x0 + x1) * 0.65 else SNOW_LIT
                elif dy == local_h - 1:
                    col = SNOW_SHADE
                else:
                    col = SNOW_MID
                opx[x, yy] = (*col, 255)
            # Soft winter rim outline above snow crest
            if start_y - 1 >= 0 and out.getpixel((x, start_y - 1))[3] == 0:
                opx[x, start_y - 1] = (*SNOW_RIM, 255)
    return out


def build_mailbox_winter() -> Image.Image:
    # mailbox.png is 24x32; arched roof spans roughly x=4..18, y=2..5
    return _apply_snow_cap(
        ART_DIR / "props" / "mailbox.png",
        [
            (5, 17, 2, 3),
            (3, 6, 4, 2),
            (19, 23, 1, 2),  # tiny frost cap on raised brass flag
        ],
    )


def build_bench_winter() -> Image.Image:
    # bench.png is 46x28; top oak backrest spans x=3..43, y=3..5; armrests at sides
    return _apply_snow_cap(
        ART_DIR / "props" / "bench.png",
        [
            (4, 24, 3, 3),
            (26, 42, 3, 2),
            (2, 6, 12, 2),
            (40, 44, 12, 2),
            (7, 19, 15, 2),  # light snow patch on seat corner
        ],
    )


def build_lantern_winter() -> Image.Image:
    # lantern.png is 16x42; lantern hood spans x=2..14, y=3..7
    return _apply_snow_cap(
        ART_DIR / "props" / "lantern.png",
        [
            (3, 13, 3, 3),
            (5, 11, 2, 2),
        ],
    )
