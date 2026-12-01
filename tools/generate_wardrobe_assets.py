"""Generate all 4 outfit character atlases (224 frames), HUD portraits, and home-wardrobe.png.

Reads Bear's existing default 28 frames from public/art-v2/characters-atlas.png (preserving
original Ice Bear animations 100%) and synthesizes:
  - Yearning (Option B) 28 animated frames x 4 outfits (default, summer_cat, winter, christmas)
  - Bear 28 animated frames x 4 outfits (default + layered summer_cat, winter, christmas)
  - 8 crisp 32x32 HUD portraits under public/art-v2/characters/
  - 24x42 carved-oak coat rack at public/art-v2/home/home-wardrobe.png
"""
from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

from wardrobe_layers import (
    BEAR_OUTFITS, BEAR_PAL,
    HER_BH_F, HER_BH_R, HER_BODY_B, HER_BODY_F, HER_BODY_R,
    HER_BV_H, HER_FF_F, HER_FF_R, HER_HOLLY_F, HER_HOLLY_R,
    HER_OUTFITS, HER_PAL,
    build_wardrobe_rack, comp, paint,
)

REPO_ROOT = Path(__file__).resolve().parent.parent
ART_DIR = REPO_ROOT / "frontend" / "public" / "art-v2"
CHAR_DIR = ART_DIR / "characters"
HOME_DIR = ART_DIR / "home"
ATLAS_JSON = ART_DIR / "characters-atlas.json"

ATLAS_FILES = {
    "default": ART_DIR / "characters-atlas.png",
    "summer_cat": ART_DIR / "characters-summer-cat-atlas.png",
    "winter": ART_DIR / "characters-winter-atlas.png",
    "christmas": ART_DIR / "characters-christmas-atlas.png",
}


def mirror_x(im: Image.Image) -> Image.Image:
    return im.transpose(Image.FLIP_LEFT_RIGHT)


def shift_img(im: Image.Image, dx: int, dy: int) -> Image.Image:
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (dx, dy), im)
    return out


def crop_band(im: Image.Image, y0: int, y1: int) -> Image.Image:
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    box = (0, max(0, y0), im.width, min(im.height, y1))
    if box[1] < box[3]:
        out.paste(im.crop(box), (0, box[1]))
    return out


def make_her_walk_fb(idle: Image.Image, step_dir: int) -> Image.Image:
    """Smooth 4-frame Stardew front/back walk: 1px airy bounce + alternating lifted step."""
    upper = shift_img(crop_band(idle, 0, 25), 0, -1)
    legs = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    src = idle.load()
    dst = legs.load()
    # Left leg x=11..15, Right leg x=16..20; lift stepping foot by 2px for crisp readable stride
    lift_left = step_dir < 0
    for y in range(25, 30):
        for x in range(11, 21):
            px = src[x, y]
            if px[3] == 0:
                continue
            is_left = x < 16
            dy = -2 if (is_left == lift_left) else 0
            ny = y + dy
            if 24 <= ny < 30:
                dst[x, ny] = px
    return comp(legs, upper)


def make_her_walk_right(idle: Image.Image, step_dir: int) -> Image.Image:
    """Smooth Stardew profile walk: 1px body bounce + forward/back stride + gentle hair sway (zero seam)."""
    upper = shift_img(crop_band(idle, 0, 25), 0, -1)
    # Subtle 1px trailing hair breeze on back locks (x <= 12, y 12..21)
    u_px = upper.load()
    if step_dir > 0:
        for y in range(13, 21):
            for x in range(7, 12):
                if u_px[x + 1, y][3] and not u_px[x, y][3] and y >= 15:
                    u_px[x, y] = u_px[x + 1, y]
    legs = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    src = idle.load()
    dst = legs.load()
    dx_front = 1 if step_dir > 0 else -1
    dx_back = -1 if step_dir > 0 else 1
    for y in range(24, 30):
        for x in range(12, 20):
            px = src[x, y]
            if px[3] == 0:
                continue
            if y == 24:
                dst[x, y] = px
                continue
            nx1 = x + dx_front
            nx2 = x + dx_back
            if 11 <= nx2 < 21 and y < 29:
                dst[nx2, y] = px
            if 11 <= nx1 < 21:
                dst[nx1, y] = px
    return comp(legs, upper)


def make_her_sit(idle: Image.Image, direction: str) -> Image.Image:
    """Seated posture for living room sofa, study desk, seaside deck & grove mat (foot anchor y=29)."""
    upper = shift_img(crop_band(idle, 0, 24), 0, 3)
    feet = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    src = idle.load()
    dst = feet.load()
    # Tuck shoes neatly forward/down at y=27..29
    dx = 2 if direction == "right" else 0
    for y in range(27, 30):
        for x in range(12, 20):
            px = src[x, y]
            if px[3] and 10 <= x + dx < 22:
                dst[x + dx, y] = px
    return comp(feet, upper)


def make_lean_from_sit(sit_up: Image.Image, direction: str, step: int) -> Image.Image:
    """Gentle seaside shoulder-lean frame (matches ART-02 lean-left/right-0/1)."""
    out = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    src, dst = sit_up.load(), out.load()
    shift = (1 if direction == "right" else -1) * (step + 1)
    for y in range(32):
        dx = shift if y < 20 else ((1 if shift > 0 else -1) if y < 24 else 0)
        for x in range(32):
            px = src[x, y]
            if px[3] and 0 <= x + dx < 32:
                dst[x + dx, y] = px
    return out


def build_her_outfit_frames(outfit_id: str) -> dict[str, Image.Image]:
    bf, br, bb = paint(HER_BODY_F, HER_PAL), paint(HER_BODY_R, HER_PAL), paint(HER_BODY_B, HER_PAL)
    bh_f, ff_f = paint(HER_BH_F, HER_PAL), paint(HER_FF_F, HER_PAL)
    bh_r, ff_r = paint(HER_BH_R, HER_PAL), paint(HER_FF_R, HER_PAL)
    bv_h = paint(HER_BV_H, HER_PAL)
    od = HER_OUTFITS[outfit_id]
    of, or_, ob = paint(od["F"], HER_PAL), paint(od["R"], HER_PAL), paint(od["B"], HER_PAL)

    acc_f = [paint(HER_HOLLY_F, HER_PAL)] if outfit_id == "christmas" else []
    acc_r = [paint(HER_HOLLY_R, HER_PAL)] if outfit_id == "christmas" else []

    idle_down = comp(bh_f, bf, of, ff_f, *acc_f)
    idle_right = comp(bh_r, br, or_, ff_r, *acc_r)
    idle_up = comp(bb, ob, bv_h)
    idle_left = mirror_x(idle_right)

    w_d0, w_d2 = make_her_walk_fb(idle_down, -1), make_her_walk_fb(idle_down, 1)
    w_u0, w_u2 = make_her_walk_fb(idle_up, -1), make_her_walk_fb(idle_up, 1)
    w_r0, w_r2 = make_her_walk_right(idle_right, 1), make_her_walk_right(idle_right, -1)

    sit_down = make_her_sit(idle_down, "down")
    sit_up = make_her_sit(idle_up, "up")
    sit_right = make_her_sit(idle_right, "right")
    sit_left = mirror_x(sit_right)

    return {
        "idle-down": idle_down, "walk-down-0": w_d0, "walk-down-1": idle_down.copy(), "walk-down-2": w_d2, "walk-down-3": idle_down.copy(),
        "idle-up": idle_up, "walk-up-0": w_u0, "walk-up-1": idle_up.copy(), "walk-up-2": w_u2, "walk-up-3": idle_up.copy(),
        "idle-right": idle_right, "walk-right-0": w_r0, "walk-right-1": idle_right.copy(), "walk-right-2": w_r2, "walk-right-3": idle_right.copy(),
        "idle-left": idle_left, "walk-left-0": mirror_x(w_r0), "walk-left-1": idle_left.copy(), "walk-left-2": mirror_x(w_r2), "walk-left-3": idle_left.copy(),
        "sit-down": sit_down, "sit-up": sit_up, "sit-right": sit_right, "sit-left": sit_left,
        "lean-left-0": make_lean_from_sit(sit_up, "left", 0), "lean-left-1": make_lean_from_sit(sit_up, "left", 1),
        "lean-right-0": make_lean_from_sit(sit_up, "right", 0), "lean-right-1": make_lean_from_sit(sit_up, "right", 1),
    }


def extract_bear_default(atlas: Image.Image, meta: dict) -> dict[str, Image.Image]:
    out = {}
    for k, slot in meta["frames"].items():
        if k.startswith("bear-"):
            f = slot["frame"]
            out[k[5:]] = atlas.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
    return out


def build_bear_outfit_frames(base_frames: dict[str, Image.Image], outfit_id: str) -> dict[str, Image.Image]:
    if outfit_id == "default":
        return {k: v.copy() for k, v in base_frames.items()}
    od = BEAR_OUTFITS[outfit_id]
    ov_f, ov_r, ov_b = paint(od["F"], BEAR_PAL), paint(od["R"], BEAR_PAL), paint(od["B"], BEAR_PAL)
    ov_l = mirror_x(ov_r)

    out = {}
    for pose, base in base_frames.items():
        if pose.startswith("lean-"):
            continue
        # Detect vertical offset: bear walk-0/2 bounce -1px; bear sit shifts +3px
        dy = -1 if (pose.endswith("-0") or pose.endswith("-2")) else (3 if pose.startswith("sit-") else 0)
        if "-down" in pose:
            ov = shift_img(ov_f, 0, dy)
        elif "-up" in pose:
            ov = shift_img(ov_b, 0, dy)
        elif "-right" in pose:
            ov = shift_img(ov_r, 0, dy)
        else:
            ov = shift_img(ov_l, 0, dy)
        out[pose] = comp(base, ov)

    sit_up = out["sit-up"]
    out["lean-left-0"] = make_lean_from_sit(sit_up, "left", 0)
    out["lean-left-1"] = make_lean_from_sit(sit_up, "left", 1)
    out["lean-right-0"] = make_lean_from_sit(sit_up, "right", 0)
    out["lean-right-1"] = make_lean_from_sit(sit_up, "right", 1)
    return out


def blit_extruded(dst: Image.Image, src: Image.Image, ox: int, oy: int) -> None:
    dst.paste(src, (ox, oy), src)
    sp, dp = src.load(), dst.load()
    w, h = src.size
    for x in range(w):
        if sp[x, 0][3]:
            dp[ox + x, oy - 1] = sp[x, 0]
        if sp[x, h - 1][3]:
            dp[ox + x, oy + h] = sp[x, h - 1]
    for y in range(h):
        if sp[0, y][3]:
            dp[ox - 1, oy + y] = sp[0, y]
        if sp[w - 1, y][3]:
            dp[ox + w, oy + y] = sp[w - 1, y]


def main() -> None:
    meta = json.loads(ATLAS_JSON.read_text(encoding="utf-8"))
    orig_atlas = Image.open(ATLAS_FILES["default"]).convert("RGBA")
    bear_default = extract_bear_default(orig_atlas, meta)

    CHAR_DIR.mkdir(parents=True, exist_ok=True)
    HOME_DIR.mkdir(parents=True, exist_ok=True)

    for outfit_id, out_path in ATLAS_FILES.items():
        atlas = Image.new("RGBA", (meta["meta"]["size"]["w"], meta["meta"]["size"]["h"]), (0, 0, 0, 0))
        her_frames = build_her_outfit_frames(outfit_id)
        bear_frames = build_bear_outfit_frames(bear_default, outfit_id)

        for who, frames in (("bear", bear_frames), ("her", her_frames)):
            for pose, im in frames.items():
                slot = meta["frames"][f"{who}-{pose}"]["frame"]
                blit_extruded(atlas, im, slot["x"], slot["y"])

        atlas.save(out_path)
        # Save crisp 32x32 HUD portraits
        if outfit_id == "default":
            bear_frames["idle-down"].save(CHAR_DIR / "bear-idle-down.png")
            her_frames["idle-down"].save(CHAR_DIR / "her-idle-down.png")
        else:
            bear_frames["idle-down"].save(CHAR_DIR / f"bear-{outfit_id}.png")
            her_frames["idle-down"].save(CHAR_DIR / f"her-{outfit_id}.png")
        print(f"OUTFIT_ATLAS_OK: {outfit_id} -> {out_path.name}")

    rack = build_wardrobe_rack()
    rack_path = HOME_DIR / "home-wardrobe.png"
    rack.save(rack_path)
    print(f"WARDROBE_PROP_OK: {rack_path}")


if __name__ == "__main__":
    main()
