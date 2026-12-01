"""Phase 3B 16-bit Stardew pixel sprites (Part B): 7 additional Christmas home decors.

Nutcracker, Gingerbread Stand, Snowglobe Stand, Candy Cane Basket,
Tartan Cozy Mat, Holly Bell Wreath, Fireplace Stockings Garland.
"""
from __future__ import annotations

from PIL import Image

from phase3b_sprites_a import Canvas


def build_nutcracker() -> Image.Image:
    """16x30 classic wooden nutcracker toy soldier in crimson tunic & tall shako hat."""
    c = Canvas(16, 30)
    # Tall dark-oak/mahogany shako hat with brass band & white plume
    c.rect(7, 1, 2, 2, "X")
    c.rect(4, 3, 8, 7, "O")
    c.rect(5, 3, 3, 6, "o")
    c.hline(4, 8, 8, "Y")
    c.dot(7, 5, "y")
    c.dot(8, 5, "Y")
    c.hline(3, 10, 10, "K")  # hat visor
    # Face, rosy cheeks, snowy mustache & beard
    c.rect(5, 11, 6, 4, "w")
    c.dot(6, 12, "K")
    c.dot(9, 12, "K")
    c.dot(5, 13, "S")
    c.dot(10, 13, "S")
    c.rect(4, 14, 8, 2, "X")
    c.rect(6, 16, 4, 2, "w")
    # Crimson tunic with gold epaulets & brass buttons
    c.rect(4, 16, 8, 7, "C")
    c.rect(5, 16, 3, 6, "c")
    c.rect(3, 16, 2, 2, "Y")
    c.rect(11, 16, 2, 2, "Y")
    c.rect(3, 18, 2, 4, "r")
    c.rect(11, 18, 2, 4, "r")
    for by in (17, 19):
        c.hline(6, by, 4, "Y")
    c.hline(4, 21, 8, "K")  # belt
    c.rect(7, 21, 2, 1, "y")
    # Cream trousers & dark boots on round oak base
    c.rect(5, 23, 2, 3, "W")
    c.rect(9, 23, 2, 3, "W")
    c.rect(4, 25, 3, 2, "O")
    c.rect(9, 25, 3, 2, "O")
    c.rect(3, 27, 10, 2, "M")
    c.hline(4, 27, 8, "L")
    c.outline("K")
    return c.im


def build_gingerbread_stand() -> Image.Image:
    """24x28 carved-oak pedestal stool holding a frosting gingerbread house."""
    c = Canvas(24, 28)
    # Gingerbread house roof with snowy scalloped frosting
    for dy in range(7):
        hw = 2 + dy
        c.hline(12 - hw, 3 + dy, hw * 2, "X" if dy % 2 == 0 else "w")
        if dy >= 2:
            c.hline(12 - hw + 2, 3 + dy, (hw - 2) * 2, "M")
    # Gumdrop candies along roof ridge
    c.dot(11, 3, "c")
    c.dot(12, 3, "E")
    c.dot(8, 6, "c")
    c.dot(15, 6, "E")
    c.dot(6, 8, "Y")
    c.dot(17, 8, "c")
    # Gingerbread walls & frosting trim
    c.rect(5, 10, 14, 8, "m")
    c.rect(5, 10, 14, 2, "L")
    c.vline(17, 10, 8, "M")
    # Frosting eaves
    for x in range(5, 19, 2):
        c.dot(x, 10, "X")
    # Arched chocolate door, tiny candy heart & glowing warm amber windows
    c.dot(11, 11, "c")
    c.dot(12, 11, "c")
    c.rect(10, 13, 4, 5, "o")
    c.rect(11, 13, 2, 4, "O")
    c.dot(12, 15, "Y")
    c.rect(6, 12, 3, 3, "a")
    c.dot(7, 13, "F")
    c.rect(15, 12, 3, 3, "a")
    c.dot(16, 13, "F")
    # Icing base plate
    c.rect(4, 18, 16, 2, "X")
    c.hline(4, 19, 16, "W")
    # Carved-oak pedestal stool underneath
    c.rect(3, 20, 18, 2, "m")
    c.hline(4, 20, 16, "L")
    c.hline(5, 22, 14, "O")
    c.rect(6, 22, 2, 5, "o")
    c.vline(6, 22, 4, "M")
    c.rect(16, 22, 2, 5, "o")
    c.vline(16, 22, 4, "M")
    c.hline(8, 25, 8, "M")
    c.outline("K")
    return c.im


def build_snowglobe_stand() -> Image.Image:
    """18x24 turned-oak side stand topped with a miniature winter snowglobe."""
    c = Canvas(18, 24)
    # Glass dome (12x11 rounded pixel dome)
    dome_widths = [4, 8, 10, 12, 12, 12, 12, 10, 8]
    for i, w in enumerate(dome_widths):
        x0 = 9 - w // 2
        c.hline(x0, 2 + i, w, "d" if i < 5 else "I")
    # Specular highlight arc top-left
    c.dot(6, 3, "i")
    c.dot(5, 4, "i")
    c.dot(5, 5, "i")
    c.dot(7, 3, "X")
    # Miniature pine & snowy cottage inside globe
    c.rect(5, 9, 8, 2, "X")
    c.dot(7, 6, "E")
    c.rect(6, 7, 3, 2, "G")
    c.rect(10, 7, 3, 2, "C")
    c.dot(11, 8, "F")
    # Floating snowflakes inside
    for sx, sy in ((8, 4), (11, 5), (6, 6), (12, 6)):
        c.dot(sx, sy, "X")
    # Brass rim & wooden globe plinth
    c.rect(5, 11, 8, 2, "b")
    c.hline(5, 11, 5, "Y")
    c.rect(4, 13, 10, 2, "O")
    c.hline(5, 13, 8, "M")
    # Turned-oak pedestal stand
    c.rect(3, 15, 12, 2, "m")
    c.hline(4, 15, 10, "L")
    c.rect(7, 17, 4, 4, "o")
    c.vline(7, 17, 4, "M")
    c.rect(5, 21, 8, 2, "o")
    c.hline(6, 21, 6, "M")
    c.outline("K")
    return c.im


def build_candy_cane_basket() -> Image.Image:
    """20x22 woven wicker basket brimming with striped candy canes & pine sprigs."""
    c = Canvas(20, 22)
    # Peppermint candy canes poking out top
    # Left cane
    c.rows(4, 2, [
        ".cX.",
        "X..c",
        "c..X",
        "...c",
        "...X",
        "...c",
        "...X",
    ])
    # Right cane (mirrored hook)
    c.rows(11, 3, [
        ".Xc.",
        "c..X",
        "X..c",
        "c...",
        "X...",
        "c...",
    ])
    # Pine sprigs & red holly berries peeking over rim
    c.rect(3, 9, 14, 3, "G")
    for px in (4, 6, 9, 12, 14):
        c.dot(px, 8, "E")
        c.dot(px + 1, 9, "e")
    for bx, by in ((6, 10), (10, 9), (13, 10)):
        c.dot(bx, by, "c")
    # Woven wicker basket body (basketweave dither!)
    c.rect(3, 11, 14, 2, "L")
    c.hline(3, 12, 14, "m")
    for y in range(13, 20):
        inset = 1 if y >= 18 else 0
        for x in range(3 + inset, 17 - inset):
            weave = ((x // 2) + y) % 2
            c.dot(x, y, "m" if weave == 0 else "M")
            if x >= 14 - inset or y >= 18:
                c.dot(x, y, "o")
    # Cute crimson ribbon bow on basket front
    c.rows(7, 13, [
        "cCSrcC",
        ".rCRr.",
        ".c..c.",
    ])
    c.outline("K")
    return c.im


def build_tartan_mat() -> Image.Image:
    """36x20 cozy Scottish cranberry & pine woven tartan rug with cream fringe."""
    c = Canvas(36, 20)
    # Cream woven fringe on left & right edges
    for y in range(3, 17, 2):
        c.hline(1, y, 2, "w")
        c.hline(33, y, 2, "W")
    # Outer oak/crimson border
    c.rect(3, 2, 30, 16, "r")
    c.rect(4, 3, 28, 14, "C")
    # Scottish tartan plaid stripes (pine green + cream + gold accents)
    for x in range(4, 32):
        if x in (8, 9, 17, 18, 26, 27):
            c.vline(x, 3, 14, "G")
        elif x in (13, 22):
            c.vline(x, 3, 14, "Y")
    for y in range(3, 17):
        if y in (6, 7, 12, 13):
            for x in range(4, 32):
                c.dot(x, y, "P" if x in (8, 9, 17, 18, 26, 27) else "g")
        elif y == 10:
            for x in range(4, 32):
                c.dot(x, y, "y" if x in (13, 22) else "W")
    # Inner stitch highlights
    for x in range(5, 31, 3):
        c.dot(x, 3, "S")
        c.dot(x, 16, "R")
    c.outline("k")
    return c.im


def build_holly_wreath() -> Image.Image:
    """22x22 lush evergreen pine wall wreath with twin brass bells & velvet bow."""
    c = Canvas(22, 22)
    cx, cy = 10.5, 10.5
    for y in range(2, 20):
        for x in range(2, 20):
            d2 = (x - cx) ** 2 + (y - cy) ** 2
            if 18 <= d2 <= 72:
                # Organic spiky edge
                if d2 > 60 and (x + y) % 3 == 0:
                    continue
                if x < cx and y < cy:
                    col = "e" if (x + y) % 3 == 0 else "E"
                elif y < cy + 2:
                    col = "g"
                else:
                    col = "G" if (x + y) % 2 == 0 else "p"
                c.dot(x, y, col)
    # Red holly berries & tiny gold ornaments around ring
    for bx, by in ((6, 6), (15, 6), (5, 12), (16, 12), (8, 16), (13, 16)):
        c.dot(bx, by, "c")
        c.dot(bx + 1, by, "C")
    for gx, gy in ((10, 4), (4, 9), (17, 9)):
        c.dot(gx, gy, "Y")
    # Twin brass bells in lower-center opening
    c.rect(8, 11, 3, 3, "Y")
    c.dot(8, 11, "y")
    c.dot(9, 14, "b")
    c.rect(11, 12, 3, 3, "b")
    c.dot(11, 12, "Y")
    c.dot(12, 15, "B")
    # Crimson velvet bow at top
    c.rows(7, 2, [
        "cCS.SCc",
        "rCRCRCr",
        ".r.C.r.",
    ])
    c.outline("K")
    return c.im


def build_stockings_garland() -> Image.Image:
    """46x18 fireplace mantel pine garland with 3 cozy knitted stockings & bells."""
    c = Canvas(46, 18)
    # Pine bough swag curving gently across top
    for x in range(2, 44):
        dip = 0 if (x < 8 or x > 37) else (1 if (x < 16 or x > 29) else 2)
        y0 = 2 + dip
        c.dot(x, y0, "e" if x % 3 == 0 else "E")
        c.dot(x, y0 + 1, "g")
        c.dot(x, y0 + 2, "G" if x % 2 == 0 else "p")
        if x % 4 == 0:
            c.dot(x, y0 + 3, "p")
    # Gold fairy beads & red berries along garland
    for gx in (5, 11, 17, 23, 29, 35, 40):
        gy = 3 if (gx < 8 or gx > 37) else (4 if (gx < 16 or gx > 29) else 5)
        c.dot(gx, gy, "F" if gx % 2 == 1 else "c")
    # End velvet bows
    for bx in (2, 40):
        c.rect(bx, 3, 4, 2, "C")
        c.dot(bx + 1, 3, "c")

    # 3 hanging knitted stockings (crimson, cream-snowflake, pine-green)
    def stocking(sx: int, sy: int, body: str, shade: str, cuff: str, accent: str) -> None:
        c.rect(sx + 1, sy, 5, 2, cuff)
        c.hline(sx + 1, sy, 4, "X")
        c.rect(sx + 1, sy + 2, 5, 5, body)
        c.vline(sx + 5, sy + 2, 5, shade)
        c.rect(sx, sy + 6, 6, 3, body)
        c.dot(sx, sy + 6, cuff)   # toe cap
        c.dot(sx, sy + 7, cuff)
        c.dot(sx + 5, sy + 7, shade)
        c.dot(sx + 3, sy + 4, accent)  # tiny knit pattern

    stocking(9, 6, "C", "r", "w", "Y")
    stocking(20, 7, "w", "t", "C", "c")
    stocking(31, 6, "g", "p", "w", "Y")
    c.outline("K")
    return c.im
