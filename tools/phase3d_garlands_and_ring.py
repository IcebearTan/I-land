"""Phase 3D 16-bit Pixel Art Generator: Standalone PNG Light Garlands & Cohesive Shoreline Decor.

Upgrades all festive light garlands to true standalone binary-alpha 16-bit PNGs and crafts
Stardew-native shoreline winter/Christmas ring accents (warm carved-oak crook lanterns,
Nordic snow-ball candle lanterns, and frosted fairy-lit holly bushes — zero jarring stripes,
zero tree-canopy clipping).

Zero #000000, zero #4a3b55, 100% binary alpha (0 or 255).
"""
from __future__ import annotations

import math
from PIL import Image

from phase3d_festive_props import (
    CREAM,
    GOLD_DK,
    GOLD_HI,
    GOLD_MID,
    INK,
    PINE_DK,
    PINE_HI,
    PINE_LIT,
    PINE_MID,
    RED_DK,
    RED_HI,
    RED_MID,
    SKY_BALL,
    SNOW_HI,
    SNOW_LIT,
    SNOW_MID,
    SNOW_SH,
    WOOD_DK,
    WOOD_HI,
    WOOD_MID,
    WOOD_SH,
    _outline,
    _px,
    _rect,
)

BULB_CYCLE = (RED_HI, GOLD_HI, PINE_HI, CREAM, SKY_BALL)
BULB_OFF = (122, 110, 104, 255)
AMBER_CORE = (255, 244, 188, 255)
AMBER_MID = (248, 198, 92, 255)
IRON_HI = (114, 118, 114, 255)
IRON_DK = (70, 68, 66, 255)


def _draw_pine_swag(
    im: Image.Image,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    sag: float = 3.0,
    bulb_step: int = 7,
    lit: bool = True,
    bow_at_ends: bool = True,
    phase: int = 0,
) -> None:
    """Draw a lush 16-bit evergreen pine garland swag with 2x2 glowing pixel bulbs & bows."""
    dist = max(1, int(math.hypot(x1 - x0, y1 - y0)))
    bi = phase
    for k in range(dist + 1):
        t = k / dist
        x = int(round(x0 + (x1 - x0) * t))
        y = int(round(y0 + (y1 - y0) * t + math.sin(t * math.pi) * sag))
        _px(im, x, y, PINE_LIT if (x + y) % 2 == 0 else PINE_MID)
        _px(im, x, y + 1, PINE_DK if k % 3 == 0 else PINE_MID)
        if k % 2 == 0:
            _px(im, x, y - 1, PINE_HI if t < 0.5 else PINE_LIT)
        if k >= 3 and k <= dist - 3 and k % bulb_step == 0:
            c = BULB_CYCLE[bi % len(BULB_CYCLE)] if lit else BULB_OFF
            _px(im, x, y + 2, GOLD_DK)
            _rect(im, x, y + 3, 2, 2, c)
            if lit:
                _px(im, x, y + 3, CREAM if c != CREAM else GOLD_HI)
            bi += 1
    if bow_at_ends:
        for bx, by in ((x0, y0), (x1, y1)):
            _rect(im, bx - 1, by, 3, 2, RED_MID)
            _px(im, bx, by, RED_HI)
            _px(im, bx - 1, by + 2, RED_DK)
            _px(im, bx + 1, by + 2, RED_DK)


def build_eaves_garland_full() -> Image.Image:
    """116x14 full cottage main-eave festive garland (3 lush swags + glowing bulbs)."""
    im = Image.new("RGBA", (116, 14), (0, 0, 0, 0))
    _draw_pine_swag(im, 3, 3, 39, 3, sag=3.2, bulb_step=7, lit=True, bow_at_ends=True, phase=0)
    _draw_pine_swag(im, 39, 3, 76, 3, sag=3.2, bulb_step=7, lit=True, bow_at_ends=True, phase=2)
    _draw_pine_swag(im, 76, 3, 112, 3, sag=3.2, bulb_step=7, lit=True, bow_at_ends=True, phase=4)
    return _outline(im)


def build_eaves_garland_prep() -> Image.Image:
    """116x24 half-hung cottage main-eave garland (left 2 swags lit, right tail dangling)."""
    im = Image.new("RGBA", (116, 24), (0, 0, 0, 0))
    _draw_pine_swag(im, 3, 3, 39, 3, sag=3.2, bulb_step=7, lit=True, bow_at_ends=True, phase=0)
    _draw_pine_swag(im, 39, 3, 70, 3, sag=2.8, bulb_step=7, lit=True, bow_at_ends=True, phase=2)
    _draw_pine_swag(im, 70, 3, 102, 18, sag=4.2, bulb_step=8, lit=False, bow_at_ends=False, phase=1)
    return _outline(im)


def build_gable_garland() -> Image.Image:
    """60x30 attic gable pitched-roof festive pine & bulb garland."""
    im = Image.new("RGBA", (60, 30), (0, 0, 0, 0))
    _draw_pine_swag(im, 3, 23, 29, 3, sag=1.4, bulb_step=7, lit=True, bow_at_ends=False, phase=0)
    _draw_pine_swag(im, 29, 3, 56, 23, sag=1.4, bulb_step=7, lit=True, bow_at_ends=False, phase=3)
    _rect(im, 27, 2, 5, 3, RED_MID)
    _rect(im, 28, 2, 3, 1, RED_HI)
    _rect(im, 29, 4, 2, 2, GOLD_HI)
    return _outline(im)


def build_arch_garland() -> Image.Image:
    """44x12 garden pergola festive pine garland with colorful bulbs."""
    im = Image.new("RGBA", (44, 12), (0, 0, 0, 0))
    _draw_pine_swag(im, 3, 3, 21, 3, sag=2.6, bulb_step=6, lit=True, bow_at_ends=True, phase=1)
    _draw_pine_swag(im, 21, 3, 40, 3, sag=2.6, bulb_step=6, lit=True, bow_at_ends=True, phase=3)
    return _outline(im)


def build_tower_garland() -> Image.Image:
    """36x10 lighthouse gallery festive garland & warm bulbs."""
    im = Image.new("RGBA", (36, 10), (0, 0, 0, 0))
    _draw_pine_swag(im, 3, 2, 32, 2, sag=2.2, bulb_step=6, lit=True, bow_at_ends=True, phase=0)
    return _outline(im)


def build_shore_lantern() -> Image.Image:
    """14x22 Stardew-native carved-oak crook post with hanging amber glass lantern & holly sprig."""
    im = Image.new("RGBA", (14, 22), (0, 0, 0, 0))
    # Warm oak post matching island lantern-winter & dock posts
    _rect(im, 4, 5, 3, 15, WOOD_MID)
    _rect(im, 4, 5, 1, 15, WOOD_HI)
    _rect(im, 6, 6, 1, 14, WOOD_DK)
    # Little snow puff perched on post cap
    _rect(im, 3, 4, 5, 2, SNOW_LIT)
    _rect(im, 3, 4, 3, 1, SNOW_HI)
    # Subtle pine & crimson berry knot near top
    _rect(im, 3, 8, 5, 2, PINE_MID)
    _px(im, 4, 8, PINE_HI)
    _px(im, 5, 9, RED_MID)
    _px(im, 6, 8, RED_HI)
    # Wrought-iron crook arm extending right + hanging warm amber lantern
    _rect(im, 7, 6, 4, 1, IRON_HI)
    _px(im, 10, 7, IRON_DK)
    _rect(im, 8, 8, 4, 1, IRON_DK)      # lantern cap
    _rect(im, 8, 9, 4, 4, AMBER_MID)    # warm amber glass
    _rect(im, 9, 10, 2, 2, AMBER_CORE)  # bright flame core
    _rect(im, 8, 13, 4, 1, IRON_DK)     # lantern base
    return _outline(im)


def build_snow_lantern() -> Image.Image:
    """12x12 Nordic stacked-snowball candle lantern (low, cozy, blends organically into snow)."""
    im = Image.new("RGBA", (12, 12), (0, 0, 0, 0))
    # Rounded snow-dome ring
    _rect(im, 2, 7, 8, 3, SNOW_MID)
    _rect(im, 2, 7, 5, 2, SNOW_LIT)
    _rect(im, 3, 4, 6, 3, SNOW_LIT)
    _rect(im, 3, 4, 4, 2, SNOW_HI)
    _rect(im, 4, 3, 4, 1, SNOW_HI)
    _rect(im, 7, 8, 3, 2, SNOW_SH)
    # Cozy arched alcove glowing with warm candlelight inside
    _rect(im, 5, 6, 2, 3, AMBER_MID)
    _rect(im, 5, 7, 2, 1, AMBER_CORE)
    # Tiny pine sprig tucked beside snow lantern
    _px(im, 9, 9, PINE_MID)
    _px(im, 10, 8, PINE_HI)
    _px(im, 9, 8, RED_HI)
    return _outline(im)


def build_holly_bush() -> Image.Image:
    """18x14 natural snow-dusted coastal holly bush with subtle warm fairy lights."""
    im = Image.new("RGBA", (18, 14), (0, 0, 0, 0))
    # Organic rounded evergreen foliage mound
    for y in range(4, 12):
        for x in range(2, 16):
            dx = (x - 8.5) / 6.8
            dy = (y - 8.5) / 4.2
            if dx * dx + dy * dy <= 1.0:
                if y <= 6 and (x + y) % 3 != 0:
                    c = SNOW_HI if x < 9 else SNOW_LIT
                elif x < 7:
                    c = PINE_HI if y < 9 else PINE_LIT
                elif x < 12:
                    c = PINE_LIT if y < 9 else PINE_MID
                else:
                    c = PINE_MID if y < 9 else PINE_DK
                _px(im, x, y, c)
    # Crimson holly berries + 3 tiny warm golden fairy lights
    for bx, by in ((4, 8), (9, 10), (13, 8)):
        _px(im, bx, by, RED_HI)
    for lx, ly in ((6, 7), (11, 6), (8, 9)):
        _px(im, lx, ly, AMBER_CORE)
    return _outline(im)


GARLAND_AND_RING_SPECS = [
    ("xmas-eaves-garland-full.png", "主屋檐彩灯花环 (116x14 · 圣诞)", build_eaves_garland_full),
    ("xmas-eaves-garland-prep.png", "半挂屋檐彩灯 (116x24 · 施工)", build_eaves_garland_prep),
    ("xmas-gable-garland.png", "阁楼人字坡彩灯 (60x30 · 圣诞)", build_gable_garland),
    ("xmas-arch-garland.png", "花棚松枝彩灯 (44x12)", build_arch_garland),
    ("xmas-tower-garland.png", "灯塔廊檐彩灯 (36x10 · 圣诞)", build_tower_garland),
    ("xmas-shore-lantern.png", "环岛原木弯臂提灯 (14x22 · 围岛)", build_shore_lantern),
    ("xmas-snow-lantern.png", "北欧雪球暖烛灯 (12x12 · 围岛)", build_snow_lantern),
    ("xmas-holly-bush.png", "微灯覆雪冬青丛 (18x14 · 围岛)", build_holly_bush),
]

# Open-clearing perimeter positions verified >= 28px away from EVERY tree trunk/canopy & path!
# Format: (x, y, present_in_prep, flip_x)
ISLAND_RING_LANTERNS: list[tuple[int, int, bool, bool]] = [
    (254, 366, True, False),   # South-west lawn left of dock
    (154, 348, False, False),  # South-west open snow clearing (clear of 海风花圃 label)
    (118, 294, True, False),   # West shore clearing
    (168, 174, False, False),  # North-west clearing between trees & house
    (418, 152, True, True),    # North-east clearing east of Ancient Oak
    (492, 186, False, True),   # East-north slope clearing
    (490, 326, True, True),    # South-east coastal slope south of lighthouse
    (404, 362, False, True),   # South-east lawn east of seaside path
]

# Low cozy Nordic snow-ball candle lanterns & frosted fairy-lit holly bushes along shore edge
# Format: (x, y, kind: 'snow' | 'holly')
ISLAND_RING_LOW_ACCENTS: list[tuple[int, int, str]] = [
    (282, 366, "snow"),
    (228, 366, "holly"),
    (184, 354, "snow"),
    (142, 332, "holly"),
    (128, 236, "snow"),
    (286, 134, "snow"),
    (332, 134, "holly"),
    (468, 168, "snow"),
    (508, 224, "holly"),
    (504, 286, "snow"),
    (464, 342, "holly"),
    (382, 366, "snow"),
]
