"""Phase 3D 16-bit Pixel Art Generator: Animated Island Builder Dwarves / Forest Craftsmen.

Produces a 192x72 (8 cols x 3 rows of 24x24 frames) binary-alpha spritesheet + Phaser JSON Hash:
  Row 0 (red):   Red-hat Carpenter Dwarf  (walk, carry-crate, hammer, cheer)
  Row 1 (green): Pine-hat Decorator Dwarf (walk, hang-lights, roll-snow, cheer)
  Row 2 (gold):  Gold-hat Foreman Dwarf   (walk, inspect-plan, hammer, cheer)

Strict guardrails:
  - 100% binary alpha (0 or 255), zero semi-transparent fringe.
  - Zero #000000 and zero #4a3b55.
  - Unified foot anchor at (12, 22) inside each 24x24 cell.
"""
from __future__ import annotations

from PIL import Image

OUT = (43, 25, 22, 255)       # #2b1916 warm dark-roast ink (never #000000)
SKIN_HI = (252, 224, 194, 255)
SKIN_MID = (238, 194, 156, 255)
SKIN_SH = (210, 158, 122, 255)
CHEEK = (232, 134, 134, 255)
BEARD_HI = (250, 244, 232, 255)
BEARD_MID = (224, 214, 198, 255)
BEARD_SH = (188, 176, 162, 255)
FUR_HI = (252, 247, 236, 255)
FUR_SH = (214, 206, 194, 255)
BOOT_HI = (118, 76, 48, 255)
BOOT_DK = (76, 46, 30, 255)
WOOD_HI = (218, 166, 108, 255)
WOOD_MID = (164, 110, 66, 255)
WOOD_DK = (108, 66, 40, 255)
GOLD_HI = (255, 238, 148, 255)
GOLD_MID = (238, 186, 76, 255)
GOLD_DK = (182, 122, 42, 255)
RED_HI = (228, 78, 74, 255)
RED_MID = (184, 46, 48, 255)
RED_DK = (128, 30, 36, 255)
PINE_HI = (94, 158, 92, 255)
PINE_MID = (58, 114, 68, 255)
PINE_DK = (36, 74, 48, 255)
SNOW_HI = (250, 252, 255, 255)
SNOW_MID = (214, 230, 244, 255)
SNOW_SH = (168, 194, 220, 255)
PAPER_HI = (248, 234, 198, 255)
PAPER_DK = (204, 180, 140, 255)
BLUE_INK = (74, 124, 168, 255)

PALETTES = {
    "red": {
        "hat_hi": RED_HI, "hat_mid": RED_MID, "hat_dk": RED_DK,
        "coat_hi": (182, 124, 78, 255), "coat_mid": (142, 88, 52, 255), "coat_dk": (96, 56, 34, 255),
        "scarf_a": PINE_HI, "scarf_b": GOLD_HI,
        "beard": True,
    },
    "green": {
        "hat_hi": PINE_HI, "hat_mid": PINE_MID, "hat_dk": PINE_DK,
        "coat_hi": (212, 172, 120, 255), "coat_mid": (176, 134, 86, 255), "coat_dk": (128, 92, 56, 255),
        "scarf_a": RED_HI, "scarf_b": FUR_HI,
        "beard": False,
    },
    "gold": {
        "hat_hi": GOLD_HI, "hat_mid": GOLD_MID, "hat_dk": GOLD_DK,
        "coat_hi": RED_HI, "coat_mid": RED_MID, "coat_dk": RED_DK,
        "scarf_a": FUR_HI, "scarf_b": PINE_MID,
        "beard": True,
    },
}


def _px(img: Image.Image, x: int, y: int, c: tuple[int, int, int, int]) -> None:
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def _rect(img: Image.Image, x: int, y: int, w: int, h: int, c: tuple[int, int, int, int]) -> None:
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            _px(img, xx, yy, c)


def _outline_pass(img: Image.Image) -> Image.Image:
    """Add crisp 1px warm dark-roast outer outline around opaque pixels."""
    out = img.copy()
    src = img.load()
    dst = out.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 255:
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] == 255:
                    dst[x, y] = OUT
                    break
    return out


def _draw_dwarf_base(
    role: str,
    bob: int = 0,
    step: int = 0,
    arms: str = "rest",
    look_up: bool = False,
) -> Image.Image:
    """Draw a charming 24x24 Stardew-style builder dwarf (facing right by default)."""
    p = PALETTES[role]
    im = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    by = bob  # vertical bounce (0 or -1)

    # Boots (anchored on y=21; outline sits cleanly at y=22)
    lx = 9 + (-1 if step == 1 else (1 if step == -1 else 0))
    rx = 13 + (1 if step == 1 else (-1 if step == -1 else 0))
    _rect(im, lx, 20, 3, 2, BOOT_DK)
    _px(im, lx, 20, BOOT_HI)
    _rect(im, rx, 20, 3, 2, BOOT_DK)
    _px(im, rx, 20, BOOT_HI)

    # Round cozy winter coat torso
    _rect(im, 8, 14 + by, 8, 6, p["coat_mid"])
    _rect(im, 8, 14 + by, 3, 5, p["coat_hi"])
    _rect(im, 14, 15 + by, 2, 5, p["coat_dk"])
    # Belt & brass buckle
    _rect(im, 8, 17 + by, 8, 2, BOOT_DK)
    _rect(im, 11, 17 + by, 2, 2, GOLD_HI)
    # Fur coat hem
    _rect(im, 8, 19 + by, 8, 1, FUR_HI)
    _rect(im, 13, 19 + by, 3, 1, FUR_SH)

    # Cozy festive scarf around collar
    _rect(im, 8, 13 + by, 8, 2, p["scarf_a"])
    for sx in (9, 12, 15):
        _px(im, sx, 13 + by, p["scarf_b"])
    _rect(im, 9, 15 + by, 2, 2, p["scarf_a"])  # trailing scarf tail

    # Chubby face
    _rect(im, 8, 9 + by, 8, 4, SKIN_MID)
    _rect(im, 8, 9 + by, 4, 3, SKIN_HI)
    _rect(im, 15, 10 + by, 1, 3, SKIN_SH)
    # Eyes & rosy cheek (facing slightly right)
    eye_y = (9 if look_up else 10) + by
    _px(im, 10, eye_y, OUT)
    _px(im, 14, eye_y, OUT)
    _px(im, 9, 11 + by, CHEEK)
    _px(im, 15, 11 + by, CHEEK)

    # Fluffy craftsman beard (red & gold) or warm earmuff curls (green)
    if p["beard"]:
        _rect(im, 9, 12 + by, 7, 2, BEARD_HI)
        _rect(im, 10, 14 + by, 5, 2, BEARD_MID)
        _rect(im, 11, 15 + by, 3, 1, BEARD_SH)
        _px(im, 12, 11 + by, SKIN_HI)  # cute round button nose
    else:
        _px(im, 12, 11 + by, SKIN_HI)
        _px(im, 8, 11 + by, WOOD_MID)
        _px(im, 8, 12 + by, WOOD_DK)

    # Pointy knitted Christmas hat with fluffy white pom-pom & trim
    _rect(im, 7, 7 + by, 10, 2, FUR_HI)
    _rect(im, 14, 8 + by, 3, 1, FUR_SH)
    _rect(im, 8, 5 + by, 8, 2, p["hat_mid"])
    _rect(im, 8, 5 + by, 4, 2, p["hat_hi"])
    _rect(im, 14, 5 + by, 2, 2, p["hat_dk"])
    _rect(im, 9, 3 + by, 5, 2, p["hat_mid"])
    _rect(im, 9, 3 + by, 3, 2, p["hat_hi"])
    _rect(im, 8, 2 + by, 3, 2, p["hat_hi"])  # floppy hat tip tilting left
    # Fluffy pom-pom (or tiny gold bell for green)
    pom_c = GOLD_HI if role == "green" else FUR_HI
    _rect(im, 6, 3 + by, 2, 2, pom_c)
    _px(im, 7, 4 + by, GOLD_MID if role == "green" else FUR_SH)

    # Arms
    if arms == "rest":
        _rect(im, 7, 14 + by, 1, 3, p["coat_hi"])
        _rect(im, 16, 14 + by, 1, 3, p["coat_dk"])
        _px(im, 7, 17 + by, SKIN_MID)
        _px(im, 16, 17 + by, SKIN_MID)
    elif arms == "forward":
        _rect(im, 15, 14 + by, 3, 2, p["coat_hi"])
        _px(im, 17, 15 + by, SKIN_HI)
    elif arms == "raise_right":
        _rect(im, 7, 14 + by, 1, 3, p["coat_hi"])
        _rect(im, 16, 10 + by, 2, 4, p["coat_hi"])
        _px(im, 16, 9 + by, SKIN_HI)
    elif arms == "raise_both":
        _rect(im, 6, 10 + by, 2, 4, p["coat_hi"])
        _px(im, 6, 9 + by, SKIN_HI)
        _rect(im, 16, 10 + by, 2, 4, p["coat_hi"])
        _px(im, 17, 9 + by, SKIN_HI)
    elif arms == "push":
        _rect(im, 15, 13 + by, 3, 2, p["coat_hi"])
        _px(im, 17, 13 + by, SKIN_HI)
        _px(im, 17, 15 + by, SKIN_MID)

    return im


def _make_frame(role: str, action: str, idx: int) -> Image.Image:
    if action == "walk":
        im = _draw_dwarf_base(role, bob=-idx, step=1 if idx == 0 else -1, arms="rest")
        return _outline_pass(im)

    if action == "carry":
        im = _draw_dwarf_base(role, bob=-idx, step=1 if idx == 0 else -1, arms="forward")
        # Cute festive wood crate with peeking red/gold baubles carried in front
        cy = 11 - idx
        _rect(im, 15, cy, 7, 6, WOOD_MID)
        _rect(im, 15, cy, 7, 1, WOOD_HI)
        _rect(im, 15, cy + 3, 7, 1, WOOD_DK)
        _rect(im, 16, cy - 2, 2, 2, RED_HI)
        _rect(im, 19, cy - 2, 2, 2, GOLD_HI)
        _px(im, 18, cy - 1, PINE_HI)
        return _outline_pass(im)

    if action == "hammer":
        if idx == 0:
            im = _draw_dwarf_base(role, bob=-1, step=0, arms="raise_right")
            # Mallet raised high above right shoulder
            _rect(im, 17, 5, 1, 5, WOOD_HI)
            _rect(im, 15, 3, 5, 3, WOOD_MID)
            _rect(im, 15, 3, 3, 1, WOOD_HI)
            return _outline_pass(im)
        im = _draw_dwarf_base(role, bob=0, step=1, arms="forward")
        # Mallet swung down + golden impact sparks!
        _rect(im, 17, 14, 4, 1, WOOD_HI)
        _rect(im, 19, 11, 3, 4, WOOD_MID)
        _rect(im, 19, 11, 2, 1, WOOD_HI)
        out = _outline_pass(im)
        for sx, sy in ((21, 9), (22, 11), (20, 8)):
            _px(out, sx, sy, GOLD_HI)
        return out

    if action == "hang":
        im = _draw_dwarf_base(role, bob=-idx, step=0, arms="raise_both", look_up=True)
        # String of glowing festive bulbs held high overhead above hat brim
        ly = 2 if idx == 1 else 3
        _rect(im, 4, ly, 16, 1, PINE_DK)
        _rect(im, 5, ly + 1, 2, 2, RED_HI if idx == 0 else GOLD_HI)
        _rect(im, 11, ly + 1, 2, 2, GOLD_HI if idx == 0 else PINE_HI)
        _rect(im, 17, ly + 1, 2, 2, PINE_HI if idx == 0 else RED_HI)
        return _outline_pass(im)

    if action == "roll":
        im = _draw_dwarf_base(role, bob=0, step=1 if idx == 0 else -1, arms="push")
        # Rolling snowball right in front of dwarf
        sx = 17 + idx
        _rect(im, sx, 15, 5, 5, SNOW_MID)
        _rect(im, sx + 1, 14, 3, 1, SNOW_HI)
        _rect(im, sx, 15, 3, 3, SNOW_HI)
        _rect(im, sx + 1, 19, 3, 2, SNOW_SH)
        return _outline_pass(im)

    if action == "inspect":
        im = _draw_dwarf_base(role, bob=0, step=0, arms="forward", look_up=(idx == 1))
        if idx == 0:
            # Holding unrolled architectural blueprint scroll
            _rect(im, 16, 12, 6, 5, PAPER_HI)
            _rect(im, 16, 16, 6, 1, PAPER_DK)
            _rect(im, 17, 13, 4, 1, BLUE_INK)
            _rect(im, 17, 15, 3, 1, BLUE_INK)
        else:
            # Holding tiny warm brass inspection lantern
            _rect(im, 17, 12, 4, 5, GOLD_DK)
            _rect(im, 18, 13, 2, 3, GOLD_HI)
            _px(im, 18, 13, FUR_HI)
        return _outline_pass(im)

    # cheer (all roles)
    im = _draw_dwarf_base(role, bob=-idx, step=0, arms="raise_both" if idx == 1 else "raise_right")
    out = _outline_pass(im)
    if idx == 1:
        _px(out, 4, 7, GOLD_HI)
        _px(out, 19, 7, GOLD_HI)
        _px(out, 19, 6, RED_HI)
    return out


ROW_ACTIONS: dict[str, list[tuple[str, int]]] = {
    "red": [("walk", 0), ("walk", 1), ("carry", 0), ("carry", 1), ("hammer", 0), ("hammer", 1), ("cheer", 0), ("cheer", 1)],
    "green": [("walk", 0), ("walk", 1), ("hang", 0), ("hang", 1), ("roll", 0), ("roll", 1), ("cheer", 0), ("cheer", 1)],
    "gold": [("walk", 0), ("walk", 1), ("inspect", 0), ("inspect", 1), ("hammer", 0), ("hammer", 1), ("cheer", 0), ("cheer", 1)],
}


def build_decorator_crew_atlas() -> tuple[Image.Image, dict]:
    """Return (atlas_png, phaser_json_hash) for all 24 builder dwarf frames."""
    fw, fh = 24, 24
    roles = ["red", "green", "gold"]
    sheet = Image.new("RGBA", (fw * 8, fh * len(roles)), (0, 0, 0, 0))
    frames: dict[str, dict] = {}
    for row, role in enumerate(roles):
        for col, (action, idx) in enumerate(ROW_ACTIONS[role]):
            frame_img = _make_frame(role, action, idx)
            x0, y0 = col * fw, row * fh
            sheet.paste(frame_img, (x0, y0))
            name = f"{role}-{action}-{idx}"
            frames[name] = {
                "frame": {"x": x0, "y": y0, "w": fw, "h": fh},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": fw, "h": fh},
                "sourceSize": {"w": fw, "h": fh},
            }
    meta = {
        "image": "decorator-crew-atlas.png",
        "format": "RGBA8888",
        "size": {"w": sheet.width, "h": sheet.height},
        "scale": "1",
    }
    return sheet, {"frames": frames, "meta": meta}
