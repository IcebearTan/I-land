"""Generate & preview Phase 3D Christmas Main Island Makeover & Builder Crew.

Usage:
  python tools/generate_phase3d_assets.py            # Preview board ONLY (no frontend/public writes)
  python tools/generate_phase3d_assets.py --write    # Write approved PNGs & atlas to frontend/public/art-v2/winter/
"""
from __future__ import annotations

import argparse
import json
import math
import os
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

from generate_phase3c_assets import (
    ANCIENT,
    ART_DIR,
    GARDEN_ARCH,
    H,
    HOME,
    ISLAND_TREES,
    LAMPS,
    MAIL,
    REPO_ROOT,
    TOWER,
    W,
    WINTER_DIR,
    _hash2,
    load_font,
    paint_winter_terrain,
    validate_sprite,
)
from phase3d_crew_sprites import ROW_ACTIONS, build_decorator_crew_atlas
from phase3d_festive_props import PROP_SPECS
from phase3d_garlands_and_ring import (
    AMBER_CORE,
    AMBER_MID,
    BULB_CYCLE,
    GARLAND_AND_RING_SPECS,
    ISLAND_RING_LANTERNS,
    ISLAND_RING_LOW_ACCENTS,
)

EMISSIVE_RGB = {c[:3] for c in (*BULB_CYCLE, AMBER_CORE, AMBER_MID)}

ALL_PROP_SPECS = [*PROP_SPECS, *GARLAND_AND_RING_SPECS]

ARTIFACT_BOARD = Path(
    "/mnt/c/Users/61494/.gemini/antigravity/brain/f139a10a-85ec-4e4a-99de-e33e14e1f5bb/phase3d_christmas_island_preview_board.png"
    if os.name != "nt"
    else r"C:\Users\61494/.gemini/antigravity/brain/f139a10a-85ec-4e4a-99de-e33e14e1f5bb\phase3d_christmas_island_preview_board.png"
)
ARCHIVE_BOARD = REPO_ROOT / "docs" / "art-previews" / "phase3-winter-christmas" / "3d-christmas-crew-and-decor.png"


def _crop_frame(sheet: Image.Image, atlas: dict, name: str, flip: bool = False) -> Image.Image:
    f = atlas["frames"][name]["frame"]
    im = sheet.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip else im


def _draw_pixel_bubble(im: Image.Image, cx: int, bottom_y: int, text: str, font) -> None:
    dr = ImageDraw.Draw(im)
    bbox = dr.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    pw, ph = tw + 10, th + 6
    x0, y0 = cx - pw // 2, bottom_y - ph - 3
    dr.rectangle((x0, y0, x0 + pw, y0 + ph), fill=(248, 232, 198, 255), outline=(82, 49, 28, 255), width=1)
    dr.rectangle((cx - 2, y0 + ph, cx + 2, y0 + ph + 2), fill=(248, 232, 198, 255))
    dr.point((cx - 2, y0 + ph + 1), fill=(82, 49, 28, 255))
    dr.point((cx + 2, y0 + ph + 1), fill=(82, 49, 28, 255))
    dr.point((cx, y0 + ph + 2), fill=(82, 49, 28, 255))
    dr.text((x0 + 5, y0 + 2), text, fill=(59, 33, 23, 255), font=font)


def compose_phase3d_scene(
    props: dict[str, Image.Image],
    crew_sheet: Image.Image,
    crew_atlas: dict,
    mode: str,
    night: bool,
) -> Image.Image:
    """Compose full 640x480 Main Island with standalone PNG garlands & full island-ring decor."""
    base = paint_winter_terrain()
    draw_list: list[tuple[float, int, int, Image.Image]] = []
    emissive_overlays: list[tuple[int, int, Image.Image]] = []

    def add_shadow(cx: int, cy: int, w: int, h: int, alpha: int = 68) -> None:
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse((cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2), fill=(98, 132, 168, alpha))
        draw_list.append((1.0, 0, 0, sh))

    def place(im: Image.Image, x: int, y: int, depth: float, ox: float = 0.5, oy: float = 1.0, emissive: bool = False) -> None:
        px0 = int(round(x - im.width * ox))
        py0 = int(round(y - im.height * oy))
        draw_list.append((depth, px0, py0, im))
        if emissive:
            emissive_overlays.append((px0, py0, im))

    # Load existing 3C winter base sprites
    w_sprites = {p.name: Image.open(p).convert("RGBA") for p in WINTER_DIR.glob("*.png")}
    add_shadow(HOME[0] + 4, HOME[1] + 1, 116, 12, 74)
    place(w_sprites["cottage-winter.png"], HOME[0], HOME[1], HOME[1], 0.5, 122 / 134)
    place(w_sprites["garden-arch-winter.png"], GARDEN_ARCH[0], GARDEN_ARCH[1], GARDEN_ARCH[1])
    add_shadow(TOWER[0] + 4, TOWER[1] + 1, 50, 10, 74)
    place(w_sprites["lighthouse-winter.png"], TOWER[0], TOWER[1], TOWER[1], 0.5, 108 / 116)
    add_shadow(MAIL[0] + 2, MAIL[1] + 1, 20, 6, 68)
    place(w_sprites["mailbox-winter.png"], MAIL[0], MAIL[1], MAIL[1])
    add_shadow(398 + 3, 242, 42, 8, 68)
    place(w_sprites["bench-winter.png"], 398, 241, 241)
    for lx, ly in LAMPS:
        add_shadow(lx + 2, ly + 1, 14, 5, 68)
        place(w_sprites["lantern-winter.png"], lx, ly, ly)
        if mode == "christmas":
            place(props["xmas-lamp-bow.png"], lx, ly - 12, ly + 0.5, 0.5, 1.0)

    # Ancient Oak & 18 regular trees
    add_shadow(ANCIENT[0] + 2, ANCIENT[1] - 1, 124, 38, 62)
    place(w_sprites["ancient-oak-trunk-winter.png"], ANCIENT[0], ANCIENT[1], ANCIENT[1], 0.5, 114 / 124)
    place(w_sprites["ancient-oak-canopy-winter.png"], ANCIENT[0], ANCIENT[1] - 48, ANCIENT[1] + 22, 0.5, 66 / 124)
    oak_trunk = Image.open(ART_DIR / "trees" / "oak-trunk.png").convert("RGBA")
    olive_trunk = Image.open(ART_DIR / "trees" / "olive-trunk.png").convert("RGBA")
    for tx, ty, kind in ISLAND_TREES:
        add_shadow(tx + 4, ty + 1, 38, 10, 62)
        place(oak_trunk if kind == "oak" else olive_trunk, tx, ty, ty, 0.5, 67 / 72)
        place(w_sprites["oak-canopy-winter.png" if kind == "oak" else "olive-canopy-winter.png"], tx, ty - 23, ty + 14, 0.5, 44 / 72)

    # Island-ring cohesive shoreline winter/Christmas decorations (0 tree clipping!)
    ring_lights: list[tuple[int, int, int, tuple[int, int, int]]] = []
    for rx, ry, in_prep, fl in ISLAND_RING_LANTERNS:
        if mode == "christmas" or in_prep:
            add_shadow(rx + 1, ry + 1, 12, 4, 68)
            sp = props["xmas-shore-lantern.png"]
            if fl:
                sp = sp.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            place(sp, rx, ry, ry, 0.5, 1.0, emissive=(mode == "christmas"))
            if mode == "christmas":
                lx_off = -3 if fl else 3
                ring_lights.append((rx + lx_off, ry - 11, 28, (118, 84, 36)))
    if mode == "christmas":
        for ax, ay, kind in ISLAND_RING_LOW_ACCENTS:
            if kind == "snow":
                add_shadow(ax + 1, ay + 1, 11, 4, 66)
                place(props["xmas-snow-lantern.png"], ax, ay, ay, 0.5, 1.0, emissive=True)
                ring_lights.append((ax, ay - 5, 22, (112, 78, 34)))
            else:
                add_shadow(ax + 1, ay + 1, 16, 5, 68)
                place(props["xmas-holly-bush.png"], ax, ay, ay, 0.5, 1.0, emissive=True)
                ring_lights.append((ax, ay - 6, 20, (92, 70, 32)))

    # Standalone 16-bit PNG Garlands + Core Landmark Props + Builder Crew
    eave_y = HOME[1] - 44
    if mode == "winter_prep":
        place(props["xmas-eaves-garland-prep.png"], HOME[0], eave_y, HOME[1] + 3, 0.5, 0.0)
        place(props["xmas-arch-garland.png"], GARDEN_ARCH[0], GARDEN_ARCH[1] - 20, GARDEN_ARCH[1] + 2, 0.5, 0.0)
        place(props["xmas-door-wreath.png"], HOME[0], HOME[1] - 29, HOME[1] + 2, 0.5, 0.5)
        add_shadow(HOME[0] + 41, HOME[1] + 4, 14, 5, 70)
        place(props["xmas-ladder.png"], HOME[0] + 41, HOME[1] + 4, HOME[1] + 4)
        add_shadow(HOME[0] - 42, HOME[1] + 13, 22, 6, 70)
        place(props["xmas-decor-crate.png"], HOME[0] - 42, HOME[1] + 13, HOME[1] + 13)
        add_shadow(290, 319, 18, 6, 70)
        place(props["xmas-snowman-prep.png"], 290, 319, 319)
        for name, dx, dy, fl in (
            ("red-carry-0", 242, 246, False),
            ("green-roll-1", 274, 321, False),
            ("gold-inspect-0", 300, 245, False),
        ):
            add_shadow(dx, dy - 1, 11, 4, 72)
            place(_crop_frame(crew_sheet, crew_atlas, name, fl), dx, dy, dy, 0.5, 22 / 24)
    else:
        place(props["xmas-eaves-garland-full.png"], HOME[0], eave_y, HOME[1] + 3, 0.5, 0.0, emissive=True)
        place(props["xmas-gable-garland.png"], HOME[0], HOME[1] - 107, HOME[1] + 3, 0.5, 0.0, emissive=True)
        place(props["xmas-arch-garland.png"], GARDEN_ARCH[0], GARDEN_ARCH[1] - 20, GARDEN_ARCH[1] + 2, 0.5, 0.0, emissive=True)
        place(props["xmas-tower-garland.png"], TOWER[0], TOWER[1] - 75, TOWER[1] + 2, 0.5, 0.0, emissive=True)
        place(props["xmas-door-wreath.png"], HOME[0], HOME[1] - 29, HOME[1] + 2, 0.5, 0.5)
        add_shadow(364 + 2, 246, 28, 8, 72)
        place(props["xmas-outdoor-tree.png"], 364, 246, 246)
        add_shadow(290, 319, 18, 6, 70)
        place(props["xmas-snowman-full.png"], 290, 319, 319)
        add_shadow(HOME[0] - 46, HOME[1] + 15, 24, 6, 70)
        place(props["xmas-gift-sled.png"], HOME[0] - 46, HOME[1] + 15, HOME[1] + 15)
        for px0 in (298, 342):
            add_shadow(px0, 366, 13, 5, 70)
            place(props["xmas-pier-post.png"], px0, 366, 366, 0.5, 1.0, emissive=True)
        for sx, sy in (
            (ANCIENT[0] - 32, ANCIENT[1] - 58),
            (ANCIENT[0] + 10, ANCIENT[1] - 74),
            (ANCIENT[0] + 34, ANCIENT[1] - 50),
            (ANCIENT[0] - 8, ANCIENT[1] - 44),
        ):
            place(props["xmas-oak-star.png"], sx, sy, ANCIENT[1] + 25, 0.5, 0.2, emissive=True)
        for name, dx, dy, fl in (
            ("red-cheer-1", 342, 256, False),
            ("green-cheer-1", 273, 322, False),
        ):
            add_shadow(dx, dy - 1, 11, 4, 72)
            place(_crop_frame(crew_sheet, crew_atlas, name, fl), dx, dy, dy, 0.5, 22 / 24)

    # Bear & Yearning strolling in their 3A outfits
    outfit_suffix = "christmas" if mode == "christmas" else "winter"
    for fn, px0, py0 in ((f"bear-{outfit_suffix}.png", 296, 272), (f"her-{outfit_suffix}.png", 316, 274)):
        p = ART_DIR / "characters" / fn
        if p.exists():
            add_shadow(px0, py0 - 1, 12, 4, 68)
            place(Image.open(p).convert("RGBA"), px0, py0, py0, 0.5, 29 / 32)

    draw_list.sort(key=lambda item: item[0])
    for _, x, y, im in draw_list:
        base.alpha_composite(im, (x, y))

    # Day vs Night lighting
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
        glow_lamps = [
            (HOME[0], HOME[1] - 18, 86, (142, 98, 46)),
            (HOME[0], HOME[1] - 68, 58, (124, 92, 44)),
            (TOWER[0], TOWER[1] - 84, 66, (150, 124, 60)),
            (ANCIENT[0], ANCIENT[1] - 44, 82, (118, 92, 46)),
            (343, 326, 54, (124, 90, 42)),
            (307, 242, 54, (124, 90, 42)),
            (443, 254, 54, (124, 90, 42)),
            (GARDEN_ARCH[0], GARDEN_ARCH[1] - 12, 44, (112, 82, 40)),
        ]
        if mode == "christmas":
            glow_lamps += [
                (364, 228, 60, (148, 108, 48)),
                (298, 348, 38, (128, 94, 44)),
                (342, 348, 38, (128, 94, 44)),
            ]
            # Cohesive shoreline lantern & Nordic snow-lantern warm glow pools!
            glow_lamps += ring_lights
        glow = Image.new("RGB", (W, H), (0, 0, 0))
        gpx = glow.load()
        for gx, gy, rad, rgb in glow_lamps:
            for yy in range(max(0, gy - rad), min(H, gy + rad + 1)):
                dy = (yy - gy) / (rad * 0.78)
                for xx in range(max(0, gx - rad), min(W, gx + rad + 1)):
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
        nd = ImageDraw.Draw(lit)
        for wx, wy, ww, wh in ((HOME[0] - 39, HOME[1] - 29, 12, 12), (HOME[0] + 27, HOME[1] - 29, 12, 12), (HOME[0] - 13, HOME[1] - 77, 26, 14)):
            nd.rectangle((wx, wy, wx + ww - 1, wy + wh - 1), fill=(255, 222, 142, 255))
        nd.rectangle((TOWER[0] - 7, TOWER[1] - 91, TOWER[0] + 6, TOWER[1] - 77), fill=(255, 232, 158, 255))
        # ONLY true bulb/flame pixels glow cleanly in night preview (NEVER snow caps or white paint, and NEVER punch through front trees!)
        base_px = base.load()
        for ox0, oy0, eim in emissive_overlays:
            epx = eim.load()
            for ey in range(eim.height):
                for ex in range(eim.width):
                    r, g, b, a = epx[ex, ey]
                    if a == 255 and (r, g, b) in EMISSIVE_RGB:
                        wx, wy = ox0 + ex, oy0 + ey
                        if 0 <= wx < W and 0 <= wy < H and base_px[wx, wy][:3] == (r, g, b):
                            lit.putpixel((wx, wy), (r, g, b, 255))

    # Pixel snow overlay + cute sample pixel speech bubble
    sd = ImageDraw.Draw(lit)
    for i in range(90):
        fx = int(_hash2(i, 211) * (W - 4))
        fy = int(_hash2(i, 223) * (H - 4))
        near = i % 4 == 0
        col = (255, 242, 206, 255) if (night and math.hypot(fx - HOME[0], fy - (HOME[1] - 24)) < 68) else ((252, 251, 248, 255) if near else (218, 234, 248, 255))
        if near:
            sd.rectangle((fx, fy, fx + 1, fy + 1), fill=col)
        else:
            sd.point((fx, fy), fill=col)

    bfont = load_font(12)
    if mode == "winter_prep":
        _draw_pixel_bubble(lit, 242, 222, "挂彩灯中!", bfont)
        _draw_pixel_bubble(lit, 274, 297, "雪人快堆好啦~", bfont)
    else:
        _draw_pixel_bubble(lit, 273, 298, "圣诞快乐! 环岛灯全亮啦~", bfont)
    return lit


def render_preview_board(
    props: dict[str, Image.Image],
    crew_sheet: Image.Image,
    crew_atlas: dict,
) -> None:
    font_title, font_sub, font_lbl = load_font(20), load_font(14), load_font(12)
    bw, bh = 1360, 1520
    board = Image.new("RGBA", (bw, bh), (38, 28, 24, 255))
    dr = ImageDraw.Draw(board)

    dr.rectangle((16, 14, bw - 16, 60), fill=(62, 42, 32, 255), outline=(186, 137, 53, 255), width=2)
    dr.text(
        (30, 24),
        "I-land 阶段 3D 升级预览板 · 建筑小矮人(24帧) + 独立彩灯PNG(5件) + 环岛与布景(13件) + 双态实景",
        fill=(253, 246, 233, 255),
        font=font_title,
    )

    # Section 1: Builder Dwarf Crew Showcase
    dr.rectangle((20, 72, bw - 20, 368), fill=(48, 35, 29, 255), outline=(112, 76, 46, 255), width=2)
    dr.text((34, 80), "一、建筑小矮人装修队精灵图集（原生 24x24 · 3x 放大展示 · 100% 二值 Alpha）", fill=(246, 214, 150, 255), font=font_sub)
    row_titles = [
        ("red", "红帽木匠小矮人 · 搬箱/挥锤/欢呼"),
        ("green", "松绿帽挂灯矮人 · 挂彩灯/推雪球"),
        ("gold", "金帽工头小矮人 · 看图纸/巡检敲钉"),
    ]
    for r, (role, rtitle) in enumerate(row_titles):
        ry = 106 + r * 86
        dr.text((34, ry + 32), rtitle, fill=(235, 224, 206, 255), font=font_lbl)
        for c, (act, idx) in enumerate(ROW_ACTIONS[role]):
            cx = 266 + c * 132
            dr.rectangle((cx, ry, cx + 118, ry + 78), fill=(212, 228, 242, 255), outline=(112, 76, 46, 255), width=1)
            dr.rectangle((cx + 1, ry + 1, cx + 117, ry + 16), fill=(58, 39, 30, 255))
            dr.text((cx + 6, ry + 2), f"{act}-{idx}", fill=(246, 232, 206, 255), font=font_lbl)
            fr = _crop_frame(crew_sheet, crew_atlas, f"{role}-{act}-{idx}")
            z = fr.resize((72, 72), Image.Resampling.NEAREST)
            sh = Image.new("RGBA", (118, 78), (0, 0, 0, 0))
            ImageDraw.Draw(sh).ellipse((41, 67, 77, 75), fill=(100, 134, 172, 72))
            board.alpha_composite(sh, (cx, ry))
            board.alpha_composite(z, (cx + 23, ry + 6))

    # Section 2: All 18 Standalone 16-bit PNGs (3 rows x 6 cols)
    y_prop = 380
    cw, ch, gap = 210, 184, 12
    no_shadow = {
        "xmas-door-wreath.png", "xmas-lamp-bow.png", "xmas-oak-star.png",
        "xmas-eaves-garland-full.png", "xmas-eaves-garland-prep.png",
        "xmas-gable-garland.png", "xmas-arch-garland.png", "xmas-tower-garland.png",
    }
    for idx, (fname, label, _) in enumerate(ALL_PROP_SPECS):
        r, c = divmod(idx, 6)
        cx, cy = 20 + c * (cw + gap), y_prop + r * (ch + gap)
        dr.rectangle((cx, cy, cx + cw, cy + ch), fill=(214, 229, 242, 255), outline=(112, 76, 46, 255), width=2)
        dr.rectangle((cx + 2, cy + ch - 26, cx + cw - 2, cy + ch - 2), fill=(52, 34, 26, 255))
        im = props[fname]
        zoom = max(1, min(3, (cw - 14) // im.width, (ch - 42) // im.height))
        scaled = im.resize((im.width * zoom, im.height * zoom), Image.Resampling.NEAREST)
        px = cx + (cw - scaled.width) // 2
        py = cy + 8 + (ch - 38 - scaled.height) // 2
        if fname not in no_shadow:
            sh = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
            sw = int(scaled.width * 0.78)
            ImageDraw.Draw(sh).ellipse(
                ((cw - sw) // 2, py - cy + scaled.height - 8, (cw + sw) // 2, py - cy + scaled.height + 2),
                fill=(100, 134, 172, 76),
            )
            board.alpha_composite(sh, (cx, cy))
        board.alpha_composite(scaled, (px, py))
        dr.text((cx + 6, cy + ch - 22), f"{label}", fill=(246, 232, 206, 255), font=font_lbl)

    # Section 3: Full 640x480 Main Island Comparisons (winter_prep Day vs christmas Night)
    y_scene = 972
    prep_img = compose_phase3d_scene(props, crew_sheet, crew_atlas, mode="winter_prep", night=False)
    xmas_img = compose_phase3d_scene(props, crew_sheet, crew_atlas, mode="christmas", night=True)

    for idx, (title, comp) in enumerate([
        ("筹备施工态 (winter_prep · 白昼)：半挂彩灯PNG + 环岛原木提灯搭建中 + 3位小矮人施工", prep_img),
        ("圣诞盛装态 (christmas · 星夜)：独立彩灯全亮 + 环岛原木弯臂提灯/雪球暖烛灯/冬青丛", xmas_img),
    ]):
        sx = 20 + idx * 676
        dr.rectangle((sx, y_scene, sx + 644, y_scene + 516), fill=(52, 34, 26, 255), outline=(186, 137, 53, 255), width=2)
        dr.text((sx + 10, y_scene + 8), title, fill=(253, 246, 233, 255), font=font_sub)
        board.alpha_composite(comp, (sx + 2, y_scene + 32))

    ARTIFACT_BOARD.parent.mkdir(parents=True, exist_ok=True)
    board.save(ARTIFACT_BOARD)
    ARCHIVE_BOARD.parent.mkdir(parents=True, exist_ok=True)
    board.save(ARCHIVE_BOARD)
    print(f"Preview board saved -> {ARTIFACT_BOARD}")
    print(f"Archive board saved  -> {ARCHIVE_BOARD}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true", help="Write approved Phase 3D assets into frontend/public/art-v2/winter/")
    args = parser.parse_args()

    crew_sheet, crew_atlas = build_decorator_crew_atlas()
    validate_sprite("decorator-crew-atlas.png", crew_sheet)
    props: dict[str, Image.Image] = {}
    for fname, _, fn in ALL_PROP_SPECS:
        im = fn()
        validate_sprite(fname, im)
        props[fname] = im

    render_preview_board(props, crew_sheet, crew_atlas)

    if args.write:
        WINTER_DIR.mkdir(parents=True, exist_ok=True)
        crew_sheet.save(WINTER_DIR / "decorator-crew-atlas.png")
        (WINTER_DIR / "decorator-crew-atlas.json").write_text(
            json.dumps(crew_atlas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        for fname, im in props.items():
            im.save(WINTER_DIR / fname)
        print(f"Wrote decorator-crew-atlas + {len(props)} festive props to {WINTER_DIR}")
    else:
        print("Dry preview mode complete (no frontend/public files modified).")


if __name__ == "__main__":
    main()
