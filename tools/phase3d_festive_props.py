"""Phase 3D 16-bit Pixel Art Generator: Outdoor Christmas & Construction Props.

Generates 10 handcrafted binary-alpha 16-bit PNGs for winter_prep & christmas main island:
  - xmas-snowman-prep.png   (24x28): Half-built snowman + loose carrot & scarf roll
  - xmas-snowman-full.png   (24x30): Completed festive red-scarf top-hat snowman
  - xmas-ladder.png         (16x30): Carved-oak leaning stepladder with draped bulb wire
  - xmas-decor-crate.png    (22x18): Open workshop crate packed with ornaments & garlands
  - xmas-outdoor-tree.png   (32x44): Outdoor snow-frosted Christmas pine + ribbon gifts
  - xmas-door-wreath.png    (14x14): Cottage entrance holly wreath with red bow & bells
  - xmas-lamp-bow.png       (14x16): Streetlamp pine-sprig & crimson ribbon wrap
  - xmas-pier-post.png      (16x22): Pier candy-ribbon evergreen festive pillar w/ lantern
  - xmas-gift-sled.png      (26x20): Vintage red wooden sleigh loaded with holiday parcels
  - xmas-oak-star.png       (11x13): Hanging warm-gold star ornament for Ancient Oak

Zero #000000, zero #4a3b55, 100% binary alpha (0 or 255).
"""
from __future__ import annotations

from PIL import Image

INK = (51, 29, 20, 255)        # #331d14 deep-roast oak ink
WOOD_HI = (224, 178, 122, 255)
WOOD_MID = (176, 124, 76, 255)
WOOD_DK = (122, 78, 46, 255)
WOOD_SH = (84, 52, 32, 255)
SNOW_HI = (252, 252, 248, 255)
SNOW_LIT = (234, 242, 250, 255)
SNOW_MID = (204, 222, 238, 255)
SNOW_SH = (164, 190, 216, 255)
PINE_HI = (112, 168, 98, 255)
PINE_LIT = (74, 132, 76, 255)
PINE_MID = (48, 96, 62, 255)
PINE_DK = (32, 66, 46, 255)
RED_HI = (236, 92, 86, 255)
RED_MID = (192, 48, 52, 255)
RED_DK = (134, 30, 38, 255)
GOLD_HI = (255, 242, 166, 255)
GOLD_MID = (242, 194, 82, 255)
GOLD_DK = (188, 130, 44, 255)
CARROT = (238, 132, 48, 255)
CARROT_SH = (190, 88, 32, 255)
CREAM = (252, 244, 224, 255)
HAT_HI = (84, 72, 74, 255)
HAT_DK = (54, 44, 48, 255)
SKY_BALL = (126, 194, 228, 255)


def _px(im: Image.Image, x: int, y: int, c: tuple[int, int, int, int]) -> None:
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), c)


def _rect(im: Image.Image, x: int, y: int, w: int, h: int, c: tuple[int, int, int, int]) -> None:
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            _px(im, xx, yy, c)


def _disc(im: Image.Image, cx: float, cy: float, rx: float, ry: float, c: tuple[int, int, int, int]) -> None:
    for y in range(im.height):
        for x in range(im.width):
            dx = (x - cx) / rx
            dy = (y - cy) / ry
            if dx * dx + dy * dy <= 1.0:
                _px(im, x, y, c)


def _outline(im: Image.Image, color=INK) -> Image.Image:
    out = im.copy()
    src = im.load()
    dst = out.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 255:
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] == 255:
                    dst[x, y] = color
                    break
    return out


def _shade_snowball(im: Image.Image, cx: float, cy: float, rx: float, ry: float) -> None:
    for y in range(im.height):
        for x in range(im.width):
            dx = (x - cx) / rx
            dy = (y - cy) / ry
            d2 = dx * dx + dy * dy
            if d2 <= 1.0:
                light = -dx * 0.55 - dy * 0.65
                if light > 0.35:
                    c = SNOW_HI
                elif light > -0.05:
                    c = SNOW_LIT
                elif light > -0.45:
                    c = SNOW_MID
                else:
                    c = SNOW_SH
                _px(im, x, y, c)


def build_snowman_prep() -> Image.Image:
    """24x28 half-built snowman with tilted torso & spare scarf/carrot beside it."""
    im = Image.new("RGBA", (24, 28), (0, 0, 0, 0))
    _shade_snowball(im, 10.5, 20.5, 6.4, 5.2)
    _shade_snowball(im, 11.2, 13.0, 4.4, 3.8)  # still missing head!
    # Two little coal buttons already pressed in
    _px(im, 11, 13, INK)
    _px(im, 11, 16, INK)
    # Spare twig sticking out one side
    _rect(im, 15, 13, 3, 1, WOOD_DK)
    _px(im, 18, 12, WOOD_MID)
    # Rolled red scarf & carrot waiting on the snow beside base
    _rect(im, 16, 23, 5, 3, RED_MID)
    _rect(im, 16, 23, 3, 1, RED_HI)
    _px(im, 18, 24, CREAM)
    _rect(im, 18, 21, 3, 1, CARROT)
    _px(im, 21, 21, PINE_HI)
    return _outline(im)


def build_snowman_full() -> Image.Image:
    """24x30 completed festive snowman with red scarf, carrot nose & holly top hat."""
    im = Image.new("RGBA", (24, 30), (0, 0, 0, 0))
    # Twig arms
    for x, y in ((4, 15), (5, 16), (6, 17), (3, 14), (18, 16), (19, 15), (20, 14), (20, 16)):
        _px(im, x, y, WOOD_DK)
    # 3 stacked snowballs
    _shade_snowball(im, 12.0, 22.5, 6.4, 5.2)
    _shade_snowball(im, 12.0, 15.2, 4.7, 3.9)
    _shade_snowball(im, 12.0, 9.2, 3.6, 3.2)
    # Coal eyes & buttons + bright carrot nose
    _px(im, 10, 8, INK)
    _px(im, 13, 8, INK)
    _rect(im, 12, 9, 3, 1, CARROT)
    _px(im, 14, 9, CARROT_SH)
    _px(im, 12, 16, INK)
    _px(im, 12, 19, INK)
    # Festive crimson-and-cream scarf
    _rect(im, 8, 12, 9, 2, RED_MID)
    _rect(im, 8, 12, 5, 1, RED_HI)
    for sx in (9, 12, 15):
        _px(im, sx, 13, CREAM)
    _rect(im, 14, 14, 2, 4, RED_MID)
    _px(im, 14, 14, RED_HI)
    _px(im, 15, 16, CREAM)
    # Jaunty charcoal top hat with red ribbon & holly berry
    _rect(im, 7, 5, 10, 2, HAT_DK)
    _rect(im, 8, 5, 6, 1, HAT_HI)
    _rect(im, 9, 2, 6, 3, HAT_DK)
    _rect(im, 9, 2, 3, 2, HAT_HI)
    _rect(im, 9, 4, 6, 1, RED_MID)
    _px(im, 13, 4, PINE_HI)
    _px(im, 14, 4, RED_HI)
    return _outline(im)


def build_ladder() -> Image.Image:
    """16x30 carved-oak leaning stepladder with coiled holiday lights draped over a rung."""
    im = Image.new("RGBA", (16, 30), (0, 0, 0, 0))
    # Two slightly leaning rails (bottom wider, tilting gently toward cottage)
    for i in range(26):
        y = 2 + i
        lx = 5 - i // 9
        rx = 12 - i // 9
        _rect(im, lx, y, 2, 1, WOOD_MID)
        _px(im, lx, y, WOOD_HI)
        _rect(im, rx, y, 2, 1, WOOD_DK)
        _px(im, rx, y, WOOD_MID)
    # 5 sturdy rungs
    for r in range(5):
        y = 5 + r * 5
        lx = 5 - (y - 2) // 9
        _rect(im, lx + 1, y, 7, 2, WOOD_MID)
        _rect(im, lx + 1, y, 6, 1, WOOD_HI)
    # Draped festive bulb coil over 2nd rung
    _rect(im, 5, 10, 6, 1, PINE_DK)
    _px(im, 6, 11, RED_HI)
    _px(im, 8, 11, GOLD_HI)
    _px(im, 10, 11, SKY_BALL)
    _px(im, 11, 12, PINE_DK)
    _px(im, 11, 13, GOLD_HI)
    return _outline(im)


def build_decor_crate() -> Image.Image:
    """22x18 open wooden crate brimming with ornaments, pine garland & string bulbs."""
    im = Image.new("RGBA", (22, 18), (0, 0, 0, 0))
    # Peeking festive contents on top
    _rect(im, 4, 4, 14, 4, PINE_MID)
    _rect(im, 5, 3, 12, 2, PINE_HI)
    _rect(im, 5, 2, 3, 3, RED_HI)
    _px(im, 5, 2, CREAM)
    _rect(im, 10, 1, 3, 3, GOLD_MID)
    _px(im, 10, 1, GOLD_HI)
    _rect(im, 14, 2, 3, 3, RED_MID)
    _px(im, 14, 2, RED_HI)
    # Sturdy planked crate body
    _rect(im, 2, 7, 18, 9, WOOD_MID)
    _rect(im, 2, 7, 18, 2, WOOD_HI)
    _rect(im, 2, 11, 18, 1, WOOD_DK)
    _rect(im, 2, 15, 18, 1, WOOD_SH)
    # Vertical corner battens
    _rect(im, 2, 7, 2, 9, WOOD_HI)
    _rect(im, 18, 7, 2, 9, WOOD_DK)
    # Small draped bulb strand over crate lip
    _rect(im, 6, 9, 10, 1, PINE_DK)
    _px(im, 7, 10, GOLD_HI)
    _px(im, 11, 10, RED_HI)
    _px(im, 15, 10, SKY_BALL)
    return _outline(im)


def build_outdoor_tree() -> Image.Image:
    """32x44 outdoor snow-frosted Christmas pine with gold star, ornaments & gift boxes."""
    im = Image.new("RGBA", (32, 44), (0, 0, 0, 0))
    # Trunk & sturdy stand
    _rect(im, 14, 34, 4, 6, WOOD_DK)
    _rect(im, 14, 34, 2, 5, WOOD_MID)
    # 4 tiered pine boughs (bottom to top)
    tiers = [
        (33, 13, 7),
        (26, 11, 7),
        (19, 8, 7),
        (12, 5, 7),
    ]
    for base_y, half_w, h in tiers:
        for row in range(h):
            y = base_y - row
            w = max(2, int(half_w * (1.0 - row / (h + 1.2))))
            for x in range(16 - w, 16 + w):
                if row >= h - 2 and (x + row) % 3 != 0:
                    c = SNOW_HI if x < 16 else SNOW_MID
                elif x < 14:
                    c = PINE_HI if row > 2 else PINE_LIT
                elif x < 19:
                    c = PINE_LIT if row > 1 else PINE_MID
                else:
                    c = PINE_MID if row > 2 else PINE_DK
                _px(im, x, y, c)
    # Golden tinsel swags
    for gy, gx0, gx1 in ((31, 8, 23), (24, 10, 21), (17, 12, 19)):
        for x in range(gx0, gx1 + 1, 2):
            _px(im, x, gy + ((x // 2) % 2), GOLD_MID)
    # Festive baubles (red, gold, warm cream, sky)
    baubles = [
        (11, 31, RED_HI), (20, 30, GOLD_HI), (15, 29, RED_MID),
        (12, 23, GOLD_HI), (19, 23, RED_HI), (16, 21, SKY_BALL),
        (14, 16, RED_HI), (18, 15, GOLD_HI), (15, 11, CREAM),
    ]
    for bx, by, bc in baubles:
        _rect(im, bx, by, 2, 2, bc)
        _px(im, bx, by, CREAM if bc != CREAM else GOLD_HI)
    # Shining gold topper star
    _rect(im, 15, 3, 2, 4, GOLD_MID)
    _rect(im, 14, 4, 4, 2, GOLD_HI)
    _px(im, 15, 2, GOLD_HI)
    # Ribbon-wrapped gifts nestled at the snowy base
    _rect(im, 7, 36, 6, 5, RED_MID)
    _rect(im, 7, 36, 3, 4, RED_HI)
    _rect(im, 9, 36, 2, 5, GOLD_HI)
    _rect(im, 7, 38, 6, 1, GOLD_HI)
    _rect(im, 19, 37, 6, 4, PINE_LIT)
    _rect(im, 21, 37, 2, 4, RED_HI)
    _rect(im, 19, 38, 6, 1, RED_HI)
    _rect(im, 13, 38, 5, 3, GOLD_MID)
    _rect(im, 15, 38, 1, 3, RED_HI)
    return _outline(im)


def build_door_wreath() -> Image.Image:
    """14x14 evergreen holly wreath with bright red bow & golden bells."""
    im = Image.new("RGBA", (14, 14), (0, 0, 0, 0))
    for y in range(1, 13):
        for x in range(1, 13):
            d = ((x - 6.5) ** 2 + (y - 6.5) ** 2) ** 0.5
            if 2.6 <= d <= 5.2:
                c = PINE_HI if (x + y) < 12 else (PINE_LIT if y < 8 else PINE_MID)
                _px(im, x, y, c)
    # Red holly berries
    for bx, by in ((3, 5), (10, 5), (4, 9), (9, 9)):
        _px(im, bx, by, RED_HI)
    # Top crimson bow + twin golden bells
    _rect(im, 5, 2, 4, 2, RED_HI)
    _px(im, 4, 3, RED_MID)
    _px(im, 9, 3, RED_MID)
    _px(im, 6, 4, GOLD_HI)
    _px(im, 7, 4, GOLD_MID)
    return _outline(im)


def build_lamp_bow() -> Image.Image:
    """14x16 pine-sprig & crimson ribbon wrap overlay for island streetlamps."""
    im = Image.new("RGBA", (14, 16), (0, 0, 0, 0))
    # Evergreen collar hug
    _rect(im, 4, 4, 6, 3, PINE_MID)
    _rect(im, 4, 4, 4, 2, PINE_HI)
    _px(im, 3, 5, PINE_LIT)
    _px(im, 10, 5, PINE_DK)
    # Crimson festive bow & fluttering tails
    _rect(im, 3, 5, 3, 3, RED_HI)
    _rect(im, 8, 5, 3, 3, RED_MID)
    _rect(im, 6, 5, 2, 3, GOLD_HI)
    _rect(im, 4, 8, 2, 5, RED_MID)
    _px(im, 4, 8, RED_HI)
    _rect(im, 8, 8, 2, 5, RED_DK)
    _px(im, 8, 8, RED_MID)
    return _outline(im)


def build_pier_post() -> Image.Image:
    """16x22 warm carved-oak festive pier pillar with diagonal red ribbon, holly wreath & amber lantern."""
    im = Image.new("RGBA", (16, 22), (0, 0, 0, 0))
    # Sturdy carved-oak post matching island dock & shore lanterns
    _rect(im, 5, 9, 6, 11, WOOD_MID)
    _rect(im, 5, 9, 2, 11, WOOD_HI)
    _rect(im, 9, 9, 2, 11, WOOD_DK)
    # Subtle warm crimson ribbon crisscrossed diagonally around oak timber
    for dy in range(0, 8, 3):
        _rect(im, 5, 11 + dy, 3, 1, RED_HI)
        _rect(im, 8, 12 + dy, 3, 1, RED_MID)
    # Lush evergreen collar with red berries
    _rect(im, 3, 8, 10, 3, PINE_MID)
    _rect(im, 3, 8, 6, 2, PINE_HI)
    _px(im, 5, 9, RED_HI)
    _px(im, 10, 9, RED_HI)
    # Warm amber lantern crown + soft snow cap
    _rect(im, 5, 3, 6, 5, WOOD_SH)
    _rect(im, 6, 4, 4, 3, GOLD_MID)
    _rect(im, 7, 4, 2, 2, GOLD_HI)
    _rect(im, 4, 2, 8, 1, SNOW_HI)
    return _outline(im)


def build_gift_sled() -> Image.Image:
    """26x20 vintage red wooden sleigh loaded with holiday parcels & pine sprigs."""
    im = Image.new("RGBA", (26, 20), (0, 0, 0, 0))
    # Curved gold/oak runners
    _rect(im, 3, 17, 19, 2, GOLD_DK)
    _rect(im, 3, 17, 17, 1, GOLD_MID)
    _rect(im, 21, 15, 2, 3, GOLD_HI)
    _px(im, 22, 14, GOLD_HI)
    # Runner struts
    _rect(im, 6, 15, 2, 2, WOOD_DK)
    _rect(im, 17, 15, 2, 2, WOOD_DK)
    # Red sleigh deck & curled back
    _rect(im, 4, 11, 16, 4, RED_MID)
    _rect(im, 4, 11, 14, 2, RED_HI)
    _rect(im, 4, 14, 16, 1, RED_DK)
    _rect(im, 3, 8, 3, 5, RED_HI)
    _rect(im, 5, 12, 14, 1, GOLD_HI)  # gold trim stripe
    # Stacked festive gifts inside sleigh
    _rect(im, 7, 5, 6, 6, PINE_LIT)
    _rect(im, 9, 5, 2, 6, RED_HI)
    _rect(im, 7, 7, 6, 1, RED_HI)
    _rect(im, 13, 6, 6, 5, GOLD_MID)
    _rect(im, 15, 6, 2, 5, RED_MID)
    _rect(im, 13, 8, 6, 1, RED_HI)
    _rect(im, 9, 3, 4, 2, SNOW_HI)  # cute dusting of snow on top parcel
    return _outline(im)


def build_oak_star() -> Image.Image:
    """11x13 hanging warm-gold star ornament for the Ancient Oak boughs."""
    im = Image.new("RGBA", (11, 13), (0, 0, 0, 0))
    # Hanging red ribbon thread
    _rect(im, 5, 1, 1, 3, RED_HI)
    # Crisp 16-bit 5-point pixel star
    _px(im, 5, 4, GOLD_HI)
    _rect(im, 4, 5, 3, 2, GOLD_HI)
    _rect(im, 2, 6, 7, 2, GOLD_MID)
    _rect(im, 3, 6, 4, 1, GOLD_HI)
    _rect(im, 3, 8, 5, 2, GOLD_MID)
    _px(im, 5, 7, CREAM)
    _rect(im, 3, 10, 2, 2, GOLD_DK)
    _rect(im, 6, 10, 2, 2, GOLD_DK)
    return _outline(im)


PROP_SPECS = [
    ("xmas-snowman-prep.png", "半完工雪人 (24x28 · 施工态)", build_snowman_prep),
    ("xmas-snowman-full.png", "红围巾大雪人 (24x30 · 圣诞态)", build_snowman_full),
    ("xmas-ladder.png", "挂灯原木梯 (16x30 · 施工态)", build_ladder),
    ("xmas-decor-crate.png", "彩灯装饰箱 (22x18 · 施工态)", build_decor_crate),
    ("xmas-outdoor-tree.png", "户外圣诞松树 (32x44 · 圣诞态)", build_outdoor_tree),
    ("xmas-door-wreath.png", "大门冬青花环 (14x14)", build_door_wreath),
    ("xmas-lamp-bow.png", "路灯红丝带结 (14x16 · 圣诞态)", build_lamp_bow),
    ("xmas-pier-post.png", "码头圣诞花柱 (16x22 · 圣诞态)", build_pier_post),
    ("xmas-gift-sled.png", "礼盒小红橇 (26x20 · 圣诞态)", build_gift_sled),
    ("xmas-oak-star.png", "古树暖金星饰 (11x13 · 圣诞态)", build_oak_star),
]
