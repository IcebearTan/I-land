"""Phase 3E Winter & Christmas sub-scene 16-bit sprite builders.

Produces 11 cohesive binary-alpha 16-bit PNGs (0 #000000, 0 #4a3b55, 1:1 native pixel grid):
  Grove:   grove-oak-trunk-winter, grove-oak-canopy-winter, grove-mat-winter, grove-star-ornament
  Seaside: seaside-deck-winter, seaside-reed-winter, seaside-reed-small-winter
  Garden:  garden-pergola-winter, garden-pergola-garland, garden-hydrangea-winter
  Study:   study-window-garland
"""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image

from phase3c_winter_foliage import (
    OAK_WINTER_RAMP,
    SNOW_HI,
    SNOW_LIT,
    SNOW_MID,
    SNOW_RIM,
    SNOW_SHADE,
    _is_bark,
    _is_foliage,
    _luma,
    _quantize_ramp,
    _snow_blanket_canopy,
)

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "frontend" / "public" / "art-v2"

OAK_INK = (59, 33, 23)        # #3b2117 carved-oak outline
DEEP_INK = (43, 23, 16)       # #2b1710 deep roasted ink
PINE_DARK = (32, 62, 54)      # #203e36 winter evergreen dark
PINE_MID = (48, 88, 72)       # #305848 winter evergreen mid
PINE_LIT = (72, 118, 94)      # #48765e winter evergreen lit
PINE_HI = (104, 150, 122)     # #68967a frosted evergreen tip
RED_DARK = (116, 40, 38)      # #742826 winter crimson shadow
RED_MID = (176, 62, 54)       # #b03e36 winter crimson mid
RED_LIT = (218, 98, 84)       # #da6254 winter crimson highlight
RED_HI = (244, 168, 150)      # #f4a896 berry/ribbon glint
GOLD_DARK = (122, 86, 32)     # #7a5620 forged brass shadow
GOLD_MID = (186, 137, 53)     # #ba8935 forged brass mid
GOLD_LIT = (234, 192, 102)    # #eac066 forged brass lit
GOLD_HI = (255, 244, 198)     # #fff4c6 warm lantern star core
CREAM_SH = (210, 188, 154)    # #d2bc9a warm wool cream shadow
CREAM_MID = (236, 220, 190)   # #ecdcbE warm wool cream
CREAM_HI = (252, 244, 224)    # #fcf4e0 sunlit wool cream


def _put(px, w: int, h: int, x: int, y: int, col: tuple[int, int, int], a: int = 255) -> None:
    if 0 <= x < w and 0 <= y < h:
        px[x, y] = (col[0], col[1], col[2], a)


def _add_top_snow_crest(im: Image.Image, depth: int = 3, min_y: int = 0, max_y: int = 9999,
                        x_bounds: tuple[int, int] | None = None,
                        skip_fn=None) -> None:
    """Layer pillowy snow drift along upward-facing opaque ridges inside an existing sprite."""
    w, h = im.size
    px = im.load()
    x0, x1 = x_bounds if x_bounds else (0, w)
    orig = [[px[x, y] for x in range(w)] for y in range(h)]
    for x in range(max(0, x0), min(w, x1)):
        for y in range(max(1, min_y), min(h, max_y)):
            r, g, b, a = orig[y][x]
            if a < 255 or orig[y - 1][x][3] == 255:
                continue
            if skip_fn and skip_fn(x, y, r, g, b):
                continue
            # Require at least 2px of horizontal support so thin spikes don't get snow-capped
            supp = sum(1 for dx in (-1, 0, 1) if 0 <= x + dx < w and orig[y][x + dx][3] == 255)
            if supp < 2:
                continue
            thick = depth + (1 if int(round(math.sin(x * 0.42))) > 0 else 0)
            for dy in range(thick):
                ny = y + dy
                if ny >= h or orig[ny][x][3] < 255:
                    break
                if dy == 0:
                    col = SNOW_HI if (x + y) % 3 != 0 else SNOW_LIT
                elif dy == 1:
                    col = SNOW_LIT if dy < thick - 1 else SNOW_MID
                elif dy == thick - 1:
                    col = SNOW_SHADE
                else:
                    col = SNOW_MID
                px[x, ny] = (*col, 255)
            # Soft 1px rim directly above ridge if transparent and nicely supported
            if y - 1 >= 0 and orig[y - 1][x][3] == 0 and supp == 3:
                px[x, y - 1] = (*SNOW_RIM, 255)


def build_grove_oak_trunk_winter() -> Image.Image:
    """200x130 close-up ancient oak trunk with snow pillows tucked along upper branch forks & root backs."""
    im = Image.open(ART_DIR / "grove" / "grove-oak-trunk.png").convert("RGBA")
    w, h = im.size
    px = im.load()
    # Keep trunk bottom clean (no baked ground snow); add winter frost snow on upward ledges y=24..116
    orig = [[px[x, y] for x in range(w)] for y in range(h)]
    for x in range(6, w - 6):
        for y in range(18, 114):
            r, g, b, a = orig[y][x]
            if a < 255 or orig[y - 1][x][3] == 255:
                continue
            # Check horizontal span of upward-facing bark ledge
            span = sum(1 for dx in range(-2, 3) if 0 <= x + dx < w and orig[y][x + dx][3] == 255)
            if span < 3:
                continue
            thick = 2 + (1 if math.sin(x * 0.28 + y * 0.1) > 0.1 else 0)
            for dy in range(thick):
                ny = y + dy
                if ny >= 116 or orig[ny][x][3] < 255:
                    break
                col = SNOW_HI if dy == 0 else SNOW_LIT if dy == 1 else SNOW_SHADE
                px[x, ny] = (*col, 255)
            if y > 2 and orig[y - 1][x][3] == 0 and span >= 4:
                px[x, y - 1] = (*SNOW_RIM, 255)
    # Cool down any small green moss tufts on bark into frosty winter evergreen
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 255 and _is_foliage(r, g, b):
                lum = _luma((r, g, b))
                px[x, y] = (*_quantize_ramp(min(1.0, lum * 1.15), OAK_WINTER_RAMP), 255)
    return im


def build_grove_oak_canopy_winter() -> Image.Image:
    """640x238 overhanging close-up ancient oak canopy blanketed in lush sunlit winter snow."""
    return _snow_blanket_canopy(
        ART_DIR / "grove" / "grove-oak-canopy.png",
        OAK_WINTER_RAMP,
        snow_thresh=0.55,
        top_cap_depth=18,
        snow_luma_min=0.26,
        snow_luma_max=0.60,
    )


def build_grove_mat_winter() -> Image.Image:
    """76x36 winter plaid wool picnic blanket with crimson & pine-green knitted cushions."""
    im = Image.open(ART_DIR / "grove" / "grove-mat.png").convert("RGBA")
    w, h = im.size
    px = im.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            lum = _luma((r, g, b))
            # Preserve dark oak outlines, wooden tea tray & ceramic cups in lower-center (x=27..49, y>=21)
            if lum < 0.24 or (26 <= x <= 50 and y >= 21):
                continue
            # Left cushion (x=15..32, y=4..14): cozy winter crimson knitted cushion
            if 15 <= x <= 32 and 4 <= y <= 14:
                if r > g + 10 and lum > 0.35:
                    t = max(0.0, min(1.0, (lum - 0.36) / 0.56))
                    col = RED_HI if t > 0.84 else RED_LIT if t > 0.55 else RED_MID if t > 0.28 else RED_DARK
                    px[x, y] = (*col, 255)
                continue
            # Right cushion (x=44..61, y=4..14): deeper winter spruce cushion
            if 44 <= x <= 61 and 4 <= y <= 14:
                if _is_foliage(r, g, b):
                    t = max(0.0, min(1.0, (lum - 0.25) / 0.52))
                    col = PINE_HI if t > 0.78 else PINE_LIT if t > 0.50 else PINE_MID if t > 0.25 else PINE_DARK
                    px[x, y] = (*col, 255)
                continue
            # Main wool mat body (y=12..32, x=6..69): warm crimson/pine tartan weave
            if 6 <= x <= 69 and 12 <= y <= 32:
                # Re-tone bright green border stripes into deep winter pine
                if _is_foliage(r, g, b):
                    px[x, y] = (*(PINE_LIT if lum > 0.5 else PINE_MID if lum > 0.36 else PINE_DARK), 255)
                # Re-tone cream mat interior into cozy winter red/cream tartan plaid
                elif lum > 0.56 and r > 180 and g > 155:
                    h_band = (y in (16, 17, 25, 26))
                    v_band = ((x - 8) % 12 in (0, 1))
                    v_gold = ((x - 8) % 12 == 6)
                    if h_band and v_band:
                        px[x, y] = (*RED_DARK, 255)
                    elif h_band or v_band:
                        px[x, y] = (*(RED_MID if (x + y) % 2 == 0 else RED_LIT), 255)
                    elif v_gold and y % 2 == 0:
                        px[x, y] = (*GOLD_LIT, 255)
                    else:
                        px[x, y] = (*(CREAM_HI if lum > 0.80 else CREAM_MID if lum > 0.68 else CREAM_SH), 255)
    return im


def build_grove_star_ornament() -> Image.Image:
    """12x22 hanging forged-brass Christmas starlight ornament for the winter grove canopy."""
    w, h = 12, 22
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    # Fine brass hanging cord
    for y in range(0, 10):
        _put(px, w, h, 5, y, GOLD_DARK if y % 2 == 0 else GOLD_MID)
    # Small red ribbon bow at cord-star junction
    for dx, col in ((-2, RED_DARK), (-1, RED_MID), (0, RED_LIT), (1, RED_MID), (2, RED_DARK)):
        _put(px, w, h, 5 + dx, 9, col)
    _put(px, w, h, 4, 10, RED_LIT)
    _put(px, w, h, 6, 10, RED_MID)
    # 9x9 crisp forged-brass 4-point Christmas star (centered at 5, 15)
    star_rows = [
        "....o....",
        "...oGo...",
        "...oHo...",
        ".ooGHGoo.",
        "oGHHWHGGo",
        ".ooGHGoo.",
        "...oGo...",
        "...oMo...",
        "....o....",
    ]
    pal = {"o": OAK_INK, "M": GOLD_DARK, "G": GOLD_MID, "H": GOLD_LIT, "W": GOLD_HI}
    for ry, row in enumerate(star_rows):
        for rx, ch in enumerate(row):
            if ch != ".":
                _put(px, w, h, 1 + rx, 11 + ry, pal[ch])
    return im


def build_seaside_deck_winter() -> Image.Image:
    """124x32 carved-oak seaside deck with warm crimson winter tartan throw & frosted plank corners."""
    im = Image.open(ART_DIR / "seaside" / "seaside-deck.png").convert("RGBA")
    w, h = im.size
    px = im.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 255:
                continue
            lum = _luma((r, g, b))
            # Transform right teal cushion (x=64..84, y=9..18) into warm crimson berry wool cushion
            if 64 <= x <= 84 and 9 <= y <= 18 and b > r + 10 and lum > 0.25:
                t = max(0.0, min(1.0, (lum - 0.28) / 0.58))
                col = RED_HI if t > 0.82 else RED_LIT if t > 0.56 else RED_MID if t > 0.30 else RED_DARK
                px[x, y] = (*col, 255)
            # Re-tone teal blanket border strips (x=28..95, y=8..22) to winter pine green
            elif 28 <= x <= 95 and 8 <= y <= 22 and b > r + 12 and g > r + 8 and lum > 0.28:
                px[x, y] = (*(PINE_LIT if lum > 0.52 else PINE_MID if lum > 0.38 else PINE_DARK), 255)
    # Light snow dusting on outer wooden deck corners (x=6..24 and x=99..117, top plank y=6..10)
    for x in range(7, 25):
        if x < 18 or (x % 2 == 0):
            if px[x, 7][3] == 255:
                px[x, 7] = (*SNOW_HI, 255)
            if x < 16 and px[x, 8][3] == 255:
                px[x, 8] = (*SNOW_MID, 255)
    for x in range(100, 117):
        if x > 106 or (x % 2 == 0):
            if px[x, 7][3] == 255:
                px[x, 7] = (*SNOW_LIT, 255)
            if x > 108 and px[x, 8][3] == 255:
                px[x, 8] = (*SNOW_SHADE, 255)
    return im


def _winterize_reed(src_name: str) -> Image.Image:
    im = Image.open(ART_DIR / "seaside" / src_name).convert("RGBA")
    w, h = im.size
    px = im.load()
    # Warm golden-taupe winter coastal grass ramp
    reed_ramp = [
        (78, 56, 38),
        (114, 86, 56),
        (156, 126, 86),
        (196, 168, 124),
        (228, 210, 174),
    ]
    orig = [[px[x, y] for x in range(w)] for y in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = orig[y][x]
            if a < 255:
                continue
            lum = _luma((r, g, b))
            if lum < 0.22:
                continue
            if y > 0 and orig[y - 1][x][3] == 0 and y < h - 5 and (x + y) % 2 == 0:
                px[x, y] = (*(SNOW_HI if lum > 0.55 else SNOW_LIT), 255)
            else:
                t = max(0.0, min(1.0, (lum - 0.22) / 0.55))
                px[x, y] = (*_quantize_ramp(t, reed_ramp), 255)
    return im


def build_seaside_reed_winter() -> Image.Image:
    return _winterize_reed("seaside-reed.png")


def build_seaside_reed_small_winter() -> Image.Image:
    return _winterize_reed("seaside-reed-small.png")


def build_garden_pergola_winter() -> Image.Image:
    """176x62 carved-oak garden pergola with snow-blanketed winter evergreen vines & holly berries."""
    im = Image.open(ART_DIR / "garden" / "garden-pergola.png").convert("RGBA")
    w, h = im.size
    px = im.load()
    orig = [[px[x, y] for x in range(w)] for y in range(h)]

    # 1. Convert summer rose/wisteria petals into crimson winter holly berries or frosted evergreen
    for y in range(h):
        for x in range(w):
            r, g, b, a = orig[y][x]
            if a < 255:
                continue
            # Keep lower fairy-light string & bulbs untouched (y >= 34 and inner span 20..155)
            if y >= 34 and 20 <= x <= 155:
                continue
            lum = _luma((r, g, b))
            # Purple wisteria / pink roses -> frosty blue-white or winter holly berry clusters
            is_purple = b > g + 16 and r > 105
            is_pink = r > g + 35 and r > 165 and b > 90
            if is_purple:
                px[x, y] = (*(SNOW_LIT if lum > 0.55 else SNOW_MID if lum > 0.40 else SNOW_SHADE), 255)
            elif is_pink:
                px[x, y] = (*(RED_HI if lum > 0.65 else RED_LIT if lum > 0.48 else RED_MID), 255)
            elif _is_foliage(r, g, b):
                t = max(0.0, min(1.0, (lum - 0.16) / 0.55))
                px[x, y] = (*_quantize_ramp(t, OAK_WINTER_RAMP), 255)

    # 2. Blanket upper foliage lobes & beam tops in pillowy winter snow (y=0..24)
    _add_top_snow_crest(im, depth=4, min_y=1, max_y=26, x_bounds=(2, w - 2))
    # Subtle snow dust on side vine clusters along the two posts
    _add_top_snow_crest(im, depth=2, min_y=26, max_y=45, x_bounds=(4, 24))
    _add_top_snow_crest(im, depth=2, min_y=26, max_y=45, x_bounds=(w - 24, w - 4))
    return im


def build_garden_hydrangea_winter() -> Image.Image:
    """34x14 frosted winter evergreen holly bush with snow pillow & warm red berries."""
    im = Image.open(ART_DIR / "garden" / "garden-hydrangea-blue.png").convert("RGBA")
    w, h = im.size
    px = im.load()
    orig = [[px[x, y] for x in range(w)] for y in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = orig[y][x]
            if a < 255:
                continue
            lum = _luma((r, g, b))
            if lum < 0.22:
                continue
            # Blue hydrangea petals -> soft sunlit snow pillows
            if b > r + 14 and b > g - 6:
                px[x, y] = (*(SNOW_HI if lum > 0.72 else SNOW_LIT if lum > 0.56 else SNOW_MID if lum > 0.42 else SNOW_SHADE), 255)
            elif _is_foliage(r, g, b):
                t = max(0.0, min(1.0, (lum - 0.18) / 0.50))
                px[x, y] = (*_quantize_ramp(t, OAK_WINTER_RAMP), 255)
    # Add 3 delicate pairs of winter holly berries
    for bx, by in ((8, 6), (17, 5), (25, 7)):
        if px[bx, by][3] == 255:
            _put(px, w, h, bx, by, RED_LIT)
            _put(px, w, h, bx + 1, by, RED_MID)
            _put(px, w, h, bx, by - 1, RED_HI)
    return im


def _build_garland_banner(w: int, h: int, swags: int, ribbon_ends: bool = True) -> Image.Image:
    """Shared 16-bit carved-oak-ink evergreen garland with subtle frost, bows & warm amber bulbs."""
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    span = w - 12
    # 1. Organic evergreen garland swags (3-4px lush thickness with 1px oak outline)
    body = set()
    bulbs: list[tuple[int, int, str]] = []
    for x in range(6, w - 6):
        u = (x - 6) / max(1, span - 1)
        swag_u = (u * swags) % 1.0
        sag = math.sin(swag_u * math.pi) * (h * 0.34)
        cy = 5 + sag
        thick = 2.6 + math.sin(x * 0.7) * 0.55
        for y in range(int(cy - thick), int(cy + thick) + 1):
            if 1 <= y < h - 3:
                body.add((x, y))
        # Place warm amber/crimson bulbs evenly along swag troughs
        if swags > 0:
            for s in range(swags):
                for frac in (0.30, 0.50, 0.70):
                    bx = int(round(6 + ((s + frac) / swags) * (span - 1)))
                    if x == bx:
                        by = int(round(cy + 3))
                        kind = "gold" if frac == 0.50 else ("red" if (s + int(frac * 10)) % 2 == 0 else "amber")
                        bulbs.append((bx, by, kind))

    # Draw 1px deep oak outline around garland body
    for x, y in list(body):
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            if (x + dx, y + dy) not in body:
                _put(px, w, h, x + dx, y + dy, OAK_INK)
    # Fill shaded evergreen + top snow highlights
    for x, y in body:
        above = (x, y - 1) in body
        below = (x, y + 1) in body
        if not above and (x % 3 != 1):
            col = SNOW_LIT if x % 2 == 0 else PINE_HI
        elif not below:
            col = PINE_DARK
        else:
            col = PINE_LIT if (x + y) % 3 == 0 else PINE_MID
        _put(px, w, h, x, y, col)

    # 2. Small warm crimson ribbon bows at swag peaks
    peaks = [6 + int(round((i / swags) * (span - 1))) for i in range(swags + 1)]
    for i, px_c in enumerate(peaks):
        if not ribbon_ends and (i == 0 or i == swags):
            continue
        py_c = 5
        for dx, dy, col in (
            (-2, -1, RED_DARK), (-1, -1, RED_LIT), (0, -1, RED_HI), (1, -1, RED_LIT), (2, -1, RED_DARK),
            (-2, 0, RED_MID), (-1, 0, RED_MID), (0, 0, RED_LIT), (1, 0, RED_MID), (2, 0, RED_MID),
            (-1, 1, RED_DARK), (1, 1, RED_DARK), (-1, 2, RED_MID), (1, 2, RED_MID),
        ):
            _put(px, w, h, px_c + dx, py_c + dy, col)
        # Hanging ribbon tails on outer ends
        if i == 0 or i == swags:
            for ty in range(3, min(h - 3, 9)):
                _put(px, w, h, px_c - 1, py_c + ty, RED_MID if ty % 2 == 0 else RED_DARK)
                _put(px, w, h, px_c + 1, py_c + ty, RED_LIT if ty % 2 == 0 else RED_MID)

    # 3. Delicate hanging bulbs (2x3 crisp glass bulbs)
    for bx, by, kind in bulbs:
        if by + 2 >= h:
            continue
        _put(px, w, h, bx, by - 1, OAK_INK)
        rim = GOLD_MID if kind == "gold" else (RED_MID if kind == "red" else GOLD_LIT)
        core = GOLD_HI if kind != "red" else RED_HI
        _put(px, w, h, bx - 1, by, rim)
        _put(px, w, h, bx, by, core)
        _put(px, w, h, bx + 1, by, rim)
        _put(px, w, h, bx, by + 1, rim)
    return im


def build_garden_pergola_garland() -> Image.Image:
    """154x24 standalone Christmas evergreen & amber-bulb garland for the winter garden pergola."""
    return _build_garland_banner(154, 24, swags=3, ribbon_ends=True)


def build_study_window_garland() -> Image.Image:
    """140x20 cozy Christmas evergreen & warm amber fairy-light garland for the 2F attic bay window."""
    return _build_garland_banner(140, 20, swags=3, ribbon_ends=True)


PHASE3E_SPECS = [
    ("grove-oak-trunk-winter.png", "古树近景覆雪树干 (200x130)", build_grove_oak_trunk_winter),
    ("grove-oak-canopy-winter.png", "古树近景厚雪叶幕 (640x238)", build_grove_oak_canopy_winter),
    ("grove-mat-winter.png", "冬日格纹毛毯茶席 (76x36)", build_grove_mat_winter),
    ("grove-star-ornament.png", "圣诞古树星光吊饰 (12x22)", build_grove_star_ornament),
    ("seaside-deck-winter.png", "冬日海边露台绒毯 (124x32)", build_seaside_deck_winter),
    ("seaside-reed-winter.png", "霜雪海边芦苇·大 (36x26)", build_seaside_reed_winter),
    ("seaside-reed-small-winter.png", "霜雪海边芦苇·小 (24x18)", build_seaside_reed_small_winter),
    ("garden-pergola-winter.png", "覆雪常青玫瑰花棚 (176x62)", build_garden_pergola_winter),
    ("garden-pergola-garland.png", "圣诞花棚松枝彩灯 (154x24)", build_garden_pergola_garland),
    ("garden-hydrangea-winter.png", "霜雪冬青红果灌木 (34x14)", build_garden_hydrangea_winter),
    ("study-window-garland.png", "阁楼窗檐松枝灯饰 (140x20)", build_study_window_garland),
]
