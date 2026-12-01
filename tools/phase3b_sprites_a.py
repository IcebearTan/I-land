"""Phase 3B 16-bit Stardew pixel sprites (Part A): Trunk, Parcels, Tree, Gifts, Reindeer.

All colors adhere strictly to PIXEL_ART_BIBLE.md:
- Deep roasted oak ink outlines (#2b1710 / #3b2117), zero #000000, zero #4a3b55
- 100% binary alpha (0 or 255), top-left 45deg warm daylight highlight
"""
from __future__ import annotations

from PIL import Image

PAL: dict[str, tuple[int, int, int, int]] = {
    ".": (0, 0, 0, 0),
    # Deep roasted oak ink
    "K": (43, 23, 16, 255),     # #2b1710 darkest outline
    "k": (59, 33, 23, 255),     # #3b2117 warm ink
    # Carved warm oak
    "O": (70, 42, 29, 255),     # #462a1d dark oak
    "o": (110, 69, 41, 255),    # #6e4529 shaded oak
    "M": (150, 97, 59, 255),    # #96613b mid oak
    "m": (190, 136, 86, 255),   # #be8856 warm oak
    "L": (221, 177, 122, 255),  # #ddb17a oak highlight
    # Forged brass & warm gold
    "B": (94, 62, 23, 255),     # #5e3e17 dark brass
    "b": (186, 137, 53, 255),   # #ba8935 mid brass
    "Y": (230, 189, 100, 255),  # #e6bd64 gold bright
    "y": (255, 242, 184, 255),  # #fff2b8 brass gleam
    # Pine foliage ramp (6 tones)
    "P": (29, 60, 43, 255),     # #1d3c2b deepest pine
    "p": (37, 70, 50, 255),     # #254632 dark pine
    "G": (51, 93, 60, 255),     # #335d3c mid-dark pine
    "g": (69, 122, 68, 255),    # #457a44 mid pine
    "E": (98, 157, 78, 255),    # #629d4e bright pine
    "e": (143, 195, 100, 255),  # #8fc364 top-left pine sheen
    # Festive cranberry / velvet red
    "R": (94, 29, 29, 255),     # #5e1d1d dark crimson
    "r": (140, 40, 40, 255),    # #8c2828 crimson shade
    "C": (184, 59, 54, 255),    # #b83b36 festive red
    "c": (218, 90, 76, 255),    # #da5a4c bright red
    "S": (242, 154, 132, 255),  # #f29a84 red highlight
    # Warm parchment / cream / snow / kraft
    "T": (185, 156, 116, 255),  # #b99c74 kraft shade
    "t": (212, 188, 148, 255),  # #d4bc94 kraft mid
    "W": (232, 213, 179, 255),  # #e8d5b3 warm cream
    "w": (243, 229, 199, 255),  # #f3e5c7 bright cream
    "X": (253, 246, 233, 255),  # #fdf6e9 snow white highlight
    # Candlelight / fairy light glow
    "A": (232, 156, 70, 255),   # #e89c46 amber glow
    "a": (255, 203, 116, 255),  # #ffcb74 warm light
    "F": (255, 245, 207, 255),  # #fff5cf lamp core
    # Snowglobe glass & frost blue
    "D": (91, 133, 156, 255),   # #5b859c deep glass
    "d": (130, 179, 204, 255),  # #82b3cc mid glass
    "I": (179, 217, 232, 255),  # #b3d9e8 frost glass
    "i": (228, 244, 250, 255),  # #e4f4fa glass specular
}


class Canvas:
    """Crisp binary-alpha 16-bit pixel painter."""

    def __init__(self, w: int, h: int) -> None:
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.px = self.im.load()

    def dot(self, x: int, y: int, ch: str) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = PAL[ch]

    def rect(self, x: int, y: int, w: int, h: int, ch: str) -> None:
        c = PAL[ch]
        for yy in range(max(0, y), min(self.h, y + h)):
            for xx in range(max(0, x), min(self.w, x + w)):
                self.px[xx, yy] = c

    def hline(self, x: int, y: int, w: int, ch: str) -> None:
        self.rect(x, y, w, 1, ch)

    def vline(self, x: int, y: int, h: int, ch: str) -> None:
        self.rect(x, y, 1, h, ch)

    def rows(self, x0: int, y0: int, grid: list[str]) -> None:
        for dy, row in enumerate(grid):
            for dx, ch in enumerate(row):
                if ch != ".":
                    self.dot(x0 + dx, y0 + dy, ch)

    def outline(self, ch: str = "K") -> None:
        """Add 1px 4-neighbor outer contour on transparent pixels."""
        src = self.im.copy().load()
        col = PAL[ch]
        for y in range(self.h):
            for x in range(self.w):
                if src[x, y][3] == 0:
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                        if 0 <= nx < self.w and 0 <= ny < self.h and src[nx, ny][3] == 255:
                            self.px[x, y] = col
                            break


def build_warehouse_chest() -> Image.Image:
    """32x24 carved-oak & forged-brass shared keepsake trunk."""
    c = Canvas(32, 24)
    # Domed lid top highlight & warm oak planks
    c.rect(3, 2, 26, 2, "L")
    c.rect(2, 4, 28, 3, "m")
    c.rect(2, 7, 28, 2, "M")
    c.hline(2, 9, 28, "O")  # lid seam shadow
    # Front body oak panels
    c.rect(2, 10, 28, 9, "M")
    c.rect(3, 11, 26, 2, "m")
    c.rect(2, 17, 28, 3, "o")
    c.hline(3, 20, 26, "O")
    # Plank seams
    for yy in (5, 13, 16):
        c.hline(3, yy, 26, "o")
    # Vertical forged-brass straps (left & right)
    for sx in (6, 23):
        c.rect(sx, 2, 3, 18, "b")
        c.vline(sx, 2, 18, "B")
        c.vline(sx + 1, 2, 7, "Y")
        c.dot(sx + 1, 3, "y")
        c.dot(sx + 1, 11, "Y")
        c.dot(sx + 1, 15, "Y")
        c.dot(sx + 1, 18, "B")
    # Corner brass brackets
    for bx in (2, 28):
        c.rect(bx, 10, 2, 3, "b")
        c.dot(bx, 10, "Y")
        c.rect(bx, 18, 2, 2, "B")
    # Center brass clasp & keyhole plate
    c.rect(13, 8, 6, 6, "B")
    c.rect(14, 8, 4, 5, "b")
    c.rect(14, 8, 3, 2, "Y")
    c.dot(14, 8, "y")
    c.dot(15, 11, "K")
    c.dot(16, 11, "K")
    c.dot(15, 12, "K")
    # Sturdy carved oak corner feet
    c.rect(3, 20, 4, 2, "O")
    c.rect(4, 20, 2, 1, "o")
    c.rect(25, 20, 4, 2, "O")
    c.rect(26, 20, 2, 1, "o")
    c.outline("K")
    return c.im


def build_parcel_kraft_red() -> Image.Image:
    """20x18 kraft holiday parcel with crimson ribbon, bow & holly tag."""
    c = Canvas(20, 18)
    # Top face (isometric-ish 3/4 cozy Stardew box)
    c.rect(3, 4, 14, 4, "w")
    c.rect(3, 4, 14, 2, "W")
    c.rect(4, 4, 10, 1, "X")
    # Front face
    c.rect(3, 8, 14, 8, "t")
    c.rect(3, 8, 14, 2, "W")
    c.rect(3, 14, 14, 2, "T")
    c.vline(15, 8, 8, "T")
    # Horizontal box lid seam
    c.hline(3, 8, 14, "o")
    # Crimson ribbon cross
    c.rect(9, 4, 2, 12, "C")
    c.vline(9, 4, 5, "c")
    c.vline(10, 9, 7, "r")
    c.rect(3, 11, 14, 2, "C")
    c.hline(3, 11, 14, "c")
    c.hline(3, 12, 14, "r")
    # Bow loops on top
    c.rows(5, 1, [
        ".cc..cc...",
        "cCSrcCcr..",
        ".rCRRCr...",
    ])
    # Tiny cream address tag + green holly leaf
    c.rect(12, 9, 4, 3, "X")
    c.dot(13, 10, "o")
    c.dot(14, 10, "o")
    c.dot(12, 5, "E")
    c.dot(13, 5, "g")
    c.dot(12, 4, "c")
    c.outline("K")
    return c.im


def build_parcel_pine_gold() -> Image.Image:
    """22x20 festive pine-green wooden gift crate with gold ribbon & red wax seal."""
    c = Canvas(22, 20)
    # Top lid
    c.rect(3, 5, 16, 4, "g")
    c.rect(3, 5, 16, 2, "E")
    c.hline(4, 5, 12, "e")
    # Front body
    c.rect(3, 9, 16, 9, "G")
    c.rect(3, 9, 16, 2, "g")
    c.rect(3, 16, 16, 2, "p")
    c.vline(17, 9, 9, "p")
    c.hline(3, 9, 16, "P")
    # Gold satin ribbon
    c.rect(10, 5, 2, 13, "Y")
    c.vline(10, 5, 6, "y")
    c.vline(11, 10, 8, "b")
    c.rect(3, 12, 16, 2, "Y")
    c.hline(3, 12, 16, "y")
    c.hline(3, 13, 16, "b")
    # Lush gold ribbon bow
    c.rows(6, 1, [
        "..yy..yy..",
        ".yYYbyYYb.",
        "..bYbbYb..",
        "...bYYb...",
    ])
    # Red wax seal on center knot
    c.rect(10, 12, 2, 2, "C")
    c.dot(10, 12, "c")
    # Corner brass studs
    for x, y in ((4, 10), (17, 10), (4, 16), (17, 16)):
        c.dot(x, y, "Y")
    c.outline("K")
    return c.im


def build_xmas_tree() -> Image.Image:
    """36x52 star-topped lush Stardew pine Christmas tree in carved-oak planter tub."""
    c = Canvas(36, 52)
    cx = 18
    # Tiered boughs (bottom-up so upper boughs overlap lower gracefully)
    tiers = [
        # (y_top, height, half_w_top, half_w_bot)
        (30, 12, 8, 15),
        (21, 11, 6, 13),
        (13, 10, 3, 10),
        (7, 8, 1, 6),
    ]
    for yt, h, wt, wb in tiers:
        for dy in range(h):
            y = yt + dy
            hw = round(wt + (wb - wt) * (dy / max(1, h - 1)))
            for dx in range(-hw, hw + 1):
                x = cx + dx
                # Scalloped bottom branch tips
                if dy == h - 1 and (dx % 3 == 0):
                    continue
                # Top-left warm sunlit shading
                if dy <= 1 and dx <= 0:
                    col = "e"
                elif dx < -hw // 3 and dy < h - 2:
                    col = "E"
                elif dx < hw // 4 and dy < h - 2:
                    col = "g"
                elif dy >= h - 2 or dx > hw // 2:
                    col = "p"
                else:
                    col = "G"
                # Subtle needle dither
                if (x + y) % 5 == 0 and col == "g":
                    col = "E"
                elif (x * 3 + y) % 7 == 0 and col == "G":
                    col = "p"
                c.dot(x, y, col)
        # Underside cast shadow beneath each tier
        y_sh = yt + h - 1
        for dx in range(-wb + 2, wb - 1):
            if (dx % 3) != 0:
                c.dot(cx + dx, y_sh, "P")

    # Carved-oak trunk & brass-banded wooden planter tub
    c.rect(16, 41, 4, 4, "o")
    c.vline(16, 41, 4, "M")
    c.rect(12, 44, 12, 6, "M")
    c.rect(11, 44, 14, 2, "m")
    c.hline(12, 44, 10, "L")
    c.rect(12, 48, 12, 2, "o")
    c.hline(12, 46, 12, "b")  # brass hoop
    c.hline(12, 46, 5, "Y")
    c.hline(13, 49, 10, "O")

    # Draped warm gold garland swags across tiers
    garlands = [
        [(15, 13), (16, 14), (18, 15), (20, 14), (21, 13)],
        [(11, 21), (13, 22), (15, 23), (18, 24), (21, 23), (23, 22), (25, 21)],
        [(8, 31), (10, 32), (13, 33), (16, 34), (19, 34), (22, 33), (25, 32), (27, 31)],
        [(6, 38), (9, 39), (13, 40), (18, 40), (23, 39), (26, 38), (29, 37)],
    ]
    for swag in garlands:
        for gx, gy in swag:
            c.dot(gx, gy, "Y")
            if (gx + gy) % 2 == 0:
                c.dot(gx, gy - 1, "y")

    # Glass baubles (crimson, gold, frost blue)
    red_baubles = [(16, 11), (13, 18), (22, 19), (10, 27), (19, 28), (25, 29), (11, 36), (23, 36), (28, 39)]
    for bx, by in red_baubles:
        c.rect(bx, by, 2, 2, "C")
        c.dot(bx, by, "S")
        c.dot(bx + 1, by + 1, "r")
    blue_baubles = [(20, 16), (15, 25), (27, 35), (8, 35), (17, 37)]
    for bx, by in blue_baubles:
        c.rect(bx, by, 2, 2, "d")
        c.dot(bx, by, "i")
        c.dot(bx + 1, by + 1, "D")

    # Warm fairy light bulbs (bright cores)
    lights = [(18, 10), (14, 15), (21, 14), (12, 23), (18, 22), (24, 24), (9, 31), (15, 32), (22, 31), (26, 33), (13, 39), (20, 39)]
    for lx, ly in lights:
        c.dot(lx, ly, "F")
        c.dot(lx + 1, ly, "a")

    # Glowing 5-point brass tree-topper star
    c.rows(15, 1, [
        "...y...",
        "..yFy..",
        "yYFFFYy",
        ".bYFYb.",
        "..Y.Y..",
    ])

    c.outline("K")
    return c.im


def build_gift_pile() -> Image.Image:
    """28x22 cozy cluster of 3 holiday gift boxes with bows."""
    c = Canvas(28, 22)
    # Back-right tall pine-green box
    c.rect(14, 4, 11, 15, "G")
    c.rect(14, 4, 11, 3, "E")
    c.hline(14, 7, 11, "P")
    c.vline(23, 7, 12, "p")
    c.rect(19, 4, 2, 15, "Y")
    c.vline(19, 4, 5, "y")
    c.rect(14, 11, 11, 2, "Y")
    c.rows(16, 1, [".yy.yy.", "yYYbYYb", "..bYb.."])

    # Left medium crimson box
    c.rect(3, 9, 12, 11, "C")
    c.rect(3, 9, 12, 3, "c")
    c.hline(3, 12, 12, "R")
    c.vline(13, 12, 8, "r")
    c.rect(8, 9, 2, 11, "W")
    c.vline(8, 9, 5, "X")
    c.rect(3, 15, 12, 2, "W")
    c.rows(6, 6, [".XX.XX.", "XWWtWWt", "..tWt.."])

    # Front-center small cream-kraft box with red bow
    c.rect(11, 13, 9, 7, "w")
    c.rect(11, 13, 9, 2, "X")
    c.hline(11, 15, 9, "T")
    c.rect(15, 13, 2, 7, "C")
    c.dot(15, 13, "c")
    c.rows(13, 11, [".c.c.", "cCSrc"])
    c.outline("K")
    return c.im


def build_reindeer_lamp() -> Image.Image:
    """24x28 Scandinavian carved-wood reindeer figurine with red scarf & warm lantern."""
    c = Canvas(24, 28)
    # Antlers (forged oak/cream tips)
    c.rows(7, 1, [
        "L...L.",
        "mL.Lm.",
        ".m.m..",
        "..oo..",
    ])
    # Head & gentle nose
    c.rect(6, 5, 7, 5, "m")
    c.rect(7, 5, 5, 2, "L")
    c.rect(4, 7, 2, 2, "M")
    c.dot(4, 7, "C")  # cute crimson Rudolph nose
    c.dot(8, 7, "K")  # gentle dark eye
    c.dot(12, 5, "m") # ear
    c.dot(13, 5, "M")
    # Neck & cozy crimson knit scarf
    c.rect(9, 10, 4, 5, "m")
    c.vline(12, 10, 5, "M")
    c.rect(8, 11, 6, 3, "C")
    c.hline(8, 11, 5, "c")
    c.rect(12, 13, 2, 3, "C")
    c.dot(13, 16, "W")  # trailing scarf tassel
    # Carved wooden body & fluffy cream tail
    c.rect(9, 14, 10, 6, "m")
    c.rect(10, 14, 7, 2, "L")
    c.rect(9, 18, 10, 2, "M")
    c.rect(19, 13, 2, 2, "w")
    # Four slender separated legs on oak plinth
    for lx, col in ((9, "M"), (12, "o"), (16, "M"), (18, "o")):
        c.rect(lx, 20, 2, 4, col)
        c.vline(lx, 20, 3, "m" if col == "M" else "M")
    c.rect(7, 24, 14, 2, "o")
    c.hline(8, 24, 12, "M")
    # Mini brass hook + hanging warm glowing lantern cleanly clear of chest
    c.hline(4, 11, 4, "B")
    c.vline(4, 11, 2, "B")
    c.rect(2, 13, 5, 6, "B")
    c.hline(3, 13, 3, "Y")
    c.rect(3, 14, 3, 4, "a")
    c.rect(3, 15, 3, 2, "F")
    c.hline(3, 18, 3, "b")
    c.outline("K")
    return c.im
